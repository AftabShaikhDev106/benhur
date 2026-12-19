<?php

namespace Tests\Feature;

use App\Actions\Checkout\PlaceOrder;
use App\Actions\Orders\ChangeOrderStatus;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Validation\ValidationException;
use Tests\TestCase;

/**
 * Approved provisional order lifecycle (owner decision 3, 2026-12-19) and
 * unpaid-reservation policy (decision 2). Every from → to pair is checked.
 */
class OrderLifecyclePolicyTest extends TestCase
{
    use RefreshDatabase;

    /** Exactly the approved policy. Returns/refunds are separate future workflows. */
    private const APPROVED = [
        'Pending' => ['Processing', 'Cancelled'],
        'Processing' => ['Dispatched', 'Cancelled'],
        'Dispatched' => ['Delivered'],
        'Delivered' => [],
        'Cancelled' => [],
    ];

    private User $customer;

    private User $admin;

    private ProductVariant $variant;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->customer = User::where('email', 'camille.laurent@example.com')->firstOrFail();
        $this->admin = User::where('role', 'admin')->firstOrFail();
        $this->variant = ProductVariant::whereHas('product', fn ($q) => $q->published())->orderBy('id')->firstOrFail();
        $this->variant->update(['stock' => 50, 'price' => '8000.00']);
    }

    private function orderIn(string $status): Order
    {
        CartItem::create(['user_id' => $this->customer->id, 'product_variant_id' => $this->variant->id, 'quantity' => 1]);
        $address = ['fullName' => 'C', 'line1' => '14 Marine Drive', 'city' => 'Mumbai', 'state' => 'MH', 'postalCode' => '400020', 'country' => 'India', 'phone' => '9820155148'];
        $order = app(PlaceOrder::class)->handle($this->customer, $address, null, '8450.00');
        $path = ['Pending' => [], 'Processing' => ['Processing'], 'Dispatched' => ['Processing', 'Dispatched'],
            'Delivered' => ['Processing', 'Dispatched', 'Delivered'], 'Cancelled' => ['Cancelled']][$status];
        foreach ($path as $step) {
            app(ChangeOrderStatus::class)->handle($order, $step, $this->admin);
        }

        return $order->fresh();
    }

    public function test_model_transition_map_is_exactly_the_approved_policy(): void
    {
        $this->assertSame(self::APPROVED, Order::TRANSITIONS);
        $this->assertSame(array_keys(self::APPROVED), Order::STATUSES);
    }

    public function test_every_transition_is_allowed_or_refused_per_policy(): void
    {
        foreach (Order::STATUSES as $from) {
            foreach (Order::STATUSES as $to) {
                $order = $this->orderIn($from);
                $events = $order->statusEvents()->count();
                $stock = $this->variant->fresh()->stock;
                $allowed = in_array($to, self::APPROVED[$from], true);

                try {
                    app(ChangeOrderStatus::class)->handle($order, $to, $this->admin, 'matrix');
                    $this->assertTrue($allowed, "{$from} → {$to} should be refused");
                    $this->assertSame($to, $order->fresh()->status);
                    $this->assertSame($events + 1, $order->statusEvents()->count(), "{$from} → {$to} audited");
                    $expectedStock = $to === 'Cancelled' ? $stock + 1 : $stock;
                    $this->assertSame($expectedStock, $this->variant->fresh()->stock, "{$from} → {$to} stock");
                } catch (ValidationException) {
                    $this->assertFalse($allowed, "{$from} → {$to} should be allowed");
                    $this->assertSame($from, $order->fresh()->status);
                    $this->assertSame($events, $order->statusEvents()->count(), "refused {$from} → {$to} leaves no event");
                    $this->assertSame($stock, $this->variant->fresh()->stock, "refused {$from} → {$to} leaves stock");
                }
            }
        }
    }

    public function test_no_cancellation_after_dispatch_through_the_admin_endpoint(): void
    {
        foreach (['Dispatched', 'Delivered'] as $status) {
            $order = $this->orderIn($status);
            $this->actingAs($this->admin)->patch("/admin/orders/{$order->order_number}/status", ['status' => 'Cancelled'])
                ->assertSessionHasErrors('status');
            $this->assertSame($status, $order->fresh()->status);
            $this->assertNull($order->fresh()->stock_released_at);
        }
        // Customers can never change status.
        $order = $this->orderIn('Pending');
        $this->actingAs($this->customer)->patch("/admin/orders/{$order->order_number}/status", ['status' => 'Cancelled'])->assertForbidden();
        $this->assertSame('Pending', $order->fresh()->status);
    }

    public function test_unpaid_reservation_expiry_stays_disabled(): void
    {
        $this->assertNull(config('storefront.unpaid_reservation_hours'), 'UNPAID_RESERVATION_HOURS must stay unset');
        $this->assertMatchesRegularExpression('/^UNPAID_RESERVATION_HOURS=\s*$/m', file_get_contents(base_path('.env.example')));

        $order = $this->orderIn('Pending');
        $order->forceFill(['created_at' => now()->subYear()])->save();
        $stock = $this->variant->fresh()->stock;

        $this->artisan('benhur:release-expired-reservations')
            ->expectsOutputToContain('disabled')->assertSuccessful();
        $this->assertSame('Pending', $order->fresh()->status, 'no automatic cancellation');
        $this->assertSame($stock, $this->variant->fresh()->stock, 'no automatic stock release');
        $this->assertNull($order->fresh()->stock_released_at);
    }
}
