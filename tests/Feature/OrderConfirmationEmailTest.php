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
}
