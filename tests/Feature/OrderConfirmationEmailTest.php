<?php

namespace Tests\Feature;

use App\Actions\Checkout\PlaceOrder;
use App\Exceptions\CheckoutException;
use App\Jobs\SendOrderConfirmation;
use App\Mail\OrderConfirmation;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Mail\Events\MessageSending;
use Illuminate\Queue\Middleware\WithoutOverlapping;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Tests\TestCase;

class OrderConfirmationEmailTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private ProductVariant $variant;

    private array $address = ['fullName' => 'Camille Laurent', 'line1' => '14 Marine Drive', 'city' => 'Mumbai', 'state' => 'Maharashtra', 'postalCode' => '400020', 'country' => 'India', 'phone' => '+91 98201 55148'];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->user = User::where('email', 'camille.laurent@example.com')->firstOrFail();
        $this->variant = ProductVariant::whereHas('product', fn ($q) => $q->published())->orderBy('id')->firstOrFail();
        $this->variant->update(['stock' => 5, 'price' => '8000.00']);
        CartItem::create(['user_id' => $this->user->id, 'product_variant_id' => $this->variant->id, 'quantity' => 2]);
    }

    public function test_checkout_queues_one_confirmation_job_after_commit(): void
    {
        Queue::fake();
        $this->actingAs($this->user)->post('/checkout', ['address' => $this->address, 'giftNote' => 'Joyeux', 'expectedTotal' => 16000])
            ->assertRedirectContains('/checkout/confirmation/');
        $order = Order::whereNull('legacy_id')->sole();

        Queue::assertPushed(SendOrderConfirmation::class, fn ($job) => $job->orderId === $order->id);
        Queue::assertPushed(SendOrderConfirmation::class, 1);
    }

    public function test_failed_checkout_queues_nothing(): void
    {
        Queue::fake();
        $this->variant->update(['price' => '9000.00']); // total changed → refused inside the transaction
        $this->actingAs($this->user)->post('/checkout', ['address' => $this->address, 'expectedTotal' => 16000])->assertRedirect('/cart');
        Queue::assertNothingPushed();

        $this->expectException(CheckoutException::class);
        app(PlaceOrder::class)->handle($this->user, $this->address, null, '1.00');
    }

    public function test_email_contains_order_details_and_is_sent_only_once_across_retries(): void
    {
        Mail::fake();
        $order = app(PlaceOrder::class)->handle($this->user, $this->address, 'Joyeux anniversaire', '16000.00');

        // QUEUE_CONNECTION=sync in tests: the afterCommit job ran when the transaction committed.
        Mail::assertSent(OrderConfirmation::class, 1);
        $this->assertNotNull($order->fresh()->confirmation_sent_at);

        // A retried / duplicated job is a no-op.
        (new SendOrderConfirmation($order->id))->handle();
        (new SendOrderConfirmation($order->id))->handle();
        Mail::assertSent(OrderConfirmation::class, 1);

        Mail::assertSent(OrderConfirmation::class, function (OrderConfirmation $mail) use ($order) {
            $html = $mail->render();

            return $mail->hasTo('camille.laurent@example.com')
                && str_contains($mail->envelope()->subject, $order->order_number)
                && str_contains($html, $order->order_number)
                && str_contains($html, $order->items->first()->product_name)
                && str_contains($html, '× 2')
                && str_contains($html, '₹16,000')
                && str_contains($html, '14 Marine Drive')
                && str_contains($html, 'Joyeux anniversaire')
                && str_contains($html, 'no payment has been taken')
                && ! str_contains(strtolower($html), 'payment received');
        });
    }

    public function test_email_escapes_customer_supplied_text(): void
    {
        $order = app(PlaceOrder::class)->handle($this->user, ['fullName' => '<script>alert(1)</script>'] + $this->address, '<img src=x onerror=alert(1)>', '16000.00');
        $html = (new OrderConfirmation($order))->render();
        $this->assertStringNotContainsString('<script>alert(1)</script>', $html);
        $this->assertStringNotContainsString('<img src=x', $html);
    }

    public function test_mail_is_sent_outside_any_transaction_or_row_lock(): void
    {
        // Real (array) mailer, not Mail::fake(), so MessageSending fires.
        $order = app(PlaceOrder::class)->handle($this->user, $this->address, null, '16000.00');
        $order->forceFill(['confirmation_sent_at' => null])->save();

        $baseline = DB::transactionLevel(); // RefreshDatabase wraps each test in one transaction
        $levels = [];
        Event::listen(MessageSending::class, function () use (&$levels) {
            $levels[] = DB::transactionLevel();
        });

        (new SendOrderConfirmation($order->id))->handle();

        $this->assertSame([$baseline], $levels, 'SMTP hand-off must not happen inside a transaction');
        $this->assertNotNull($order->fresh()->confirmation_sent_at);
    }

    public function test_failed_send_leaves_order_unstamped_so_the_job_retries(): void
    {
        $order = app(PlaceOrder::class)->handle($this->user, $this->address, null, '16000.00');
        $order->forceFill(['confirmation_sent_at' => null])->save();
        Event::listen(MessageSending::class, fn () => throw new \RuntimeException('SMTP down'));

        try {
            (new SendOrderConfirmation($order->id))->handle();
            $this->fail('Expected the send to fail');
        } catch (\RuntimeException $e) {
            $this->assertSame('SMTP down', $e->getMessage());
        }
        $this->assertNull($order->fresh()->confirmation_sent_at);
    }

    public function test_stamp_written_by_another_attempt_during_the_send_is_kept(): void
    {
        $order = app(PlaceOrder::class)->handle($this->user, $this->address, null, '16000.00');
        $order->forceFill(['confirmation_sent_at' => null])->save();
        $other = now()->subMinutes(3)->startOfSecond();
        // Another attempt stamps the order while this one is talking to SMTP.
        Event::listen(MessageSending::class, fn () => Order::whereKey($order->id)->update(['confirmation_sent_at' => $other]));

        (new SendOrderConfirmation($order->id))->handle();

        $this->assertTrue($other->equalTo($order->fresh()->confirmation_sent_at), 'conditional stamp must not overwrite');
    }

    public function test_jobs_for_the_same_order_do_not_overlap(): void
    {
        $middleware = (new SendOrderConfirmation(42))->middleware();
        $this->assertInstanceOf(WithoutOverlapping::class, $middleware[0]);
        $this->assertSame('order-confirmation:42', $middleware[0]->key);
        $this->assertSame(600, $middleware[0]->expiresAfter);
    }
}
