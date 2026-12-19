<?php

namespace Tests\Feature;

use App\Actions\Checkout\PlaceOrder;
use App\Actions\Orders\ChangeOrderStatus;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminOrderTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $customer;

    private ProductVariant $variant;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->admin = User::where('role', 'admin')->firstOrFail();
        $this->customer = User::where('email', 'camille.laurent@example.com')->firstOrFail();
        $this->variant = ProductVariant::whereHas('product', fn ($q) => $q->published())->orderBy('id')->firstOrFail();
        $this->variant->update(['stock' => 5, 'price' => '8000.00']);
    }

    private function placeOrder(int $quantity = 2): Order
    {
        CartItem::create(['user_id' => $this->customer->id, 'product_variant_id' => $this->variant->id, 'quantity' => $quantity]);
        $total = $quantity * 8000 + ($quantity * 8000 >= 15000 ? 0 : 450);
        $address = ['fullName' => 'C', 'line1' => '14 Marine Drive', 'city' => 'Mumbai', 'state' => 'MH', 'postalCode' => '400020', 'country' => 'India', 'phone' => '9820155148'];

        return app(PlaceOrder::class)->handle($this->customer, $address, null, number_format($total, 2, '.', ''));
    }

    public function test_only_admins_can_reach_order_management(): void
    {
        $order = $this->placeOrder();

        $this->get('/admin/orders')->assertRedirect('/login?mode=admin');
        $this->actingAs($this->customer)->get('/admin/orders')->assertForbidden();
        $this->actingAs($this->customer)->get("/admin/orders/{$order->order_number}")->assertForbidden();
        $this->actingAs($this->customer)->patch("/admin/orders/{$order->order_number}/status", ['status' => 'Cancelled'])->assertForbidden();
        $this->assertSame('Pending', $order->fresh()->status);
        $this->assertSame(3, $this->variant->fresh()->stock);
    }

    public function test_lists_searches_filters_and_paginates_orders(): void
    {
        $order = $this->placeOrder();
        $this->actingAs($this->admin);

        $this->get('/admin/orders')->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminOrdersPage')
            ->where('pagination.total', 4) // 3 imported + 1 new
            ->where('orders.0.orderNumber', $order->order_number)
            ->where('orders.0.units', 2)
            ->where('statusCounts.Pending', fn ($c) => $c >= 1));

        $this->get('/admin/orders?search='.strtolower($order->order_number))->assertInertia(fn (Assert $page) => $page
            ->where('pagination.total', 1));
        $this->get('/admin/orders?search=CAMILLE')->assertInertia(fn (Assert $page) => $page
            ->where('orders', fn ($orders) => collect($orders)->every(fn ($o) => str_contains(strtolower($o['customerName'].$o['customerEmail']), 'camille'))));
        $this->get('/admin/orders?payment=unpaid')->assertInertia(fn (Assert $page) => $page->where('pagination.total', 1));
        $this->get('/admin/orders?status=Cancelled')->assertInertia(fn (Assert $page) => $page
            ->where('orders', fn ($orders) => collect($orders)->every(fn ($o) => $o['status'] === 'Cancelled')));
        $this->get('/admin/orders?search=%25')->assertInertia(fn (Assert $page) => $page->where('pagination.total', 0)); // LIKE wildcards escaped
        $this->get('/admin/orders?status=Bogus')->assertSessionHasErrors('status');
        $this->get('/admin/orders?sort=total-desc')->assertInertia(fn (Assert $page) => $page
            ->where('orders', fn ($o) => collect($o)->pluck('total')->values()->all() === collect($o)->pluck('total')->sortDesc()->values()->all()));
    }

    public function test_detail_shows_order_items_events_and_allowed_transitions(): void
    {
        $order = $this->placeOrder();

        $this->actingAs($this->admin)->get("/admin/orders/{$order->order_number}")->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminOrderDetailPage')
            ->where('order.orderNumber', $order->order_number)
            ->where('order.stockReserved', true)
            ->has('order.items', 1)
            ->where('allowedTransitions', ['Processing', 'Cancelled'])
            ->where('events.0.to', 'Pending'));

        $this->actingAs($this->admin)->get('/admin/orders/MB-0000-NOPE')->assertNotFound();
    }

    public function test_forward_transitions_are_recorded_and_invalid_ones_refused(): void
    {
        $order = $this->placeOrder();
        $this->actingAs($this->admin);
        $url = "/admin/orders/{$order->order_number}/status";

        $this->patch($url, ['status' => 'Delivered'])->assertSessionHasErrors('status');
        $this->patch($url, ['status' => 'Processing', 'note' => 'Packed in Grasse'])->assertSessionHas('success');
        $this->patch($url, ['status' => 'Dispatched']);
        $this->patch($url, ['status' => 'Cancelled'])->assertSessionHasErrors('status'); // not after dispatch (provisional rule)
        $this->patch($url, ['status' => 'Delivered']);
        $this->patch($url, ['status' => 'Processing'])->assertSessionHasErrors('status'); // terminal

        $order->refresh();
        $this->assertSame('Delivered', $order->status);
        $this->assertSame(['Pending', 'Processing', 'Dispatched', 'Delivered'], $order->statusEvents->pluck('to_status')->all());
        $this->assertSame('Packed in Grasse', $order->statusEvents[1]->note);
        $this->assertSame($this->admin->id, $order->statusEvents[1]->user_id);
        $this->assertSame(3, $this->variant->fresh()->stock, 'fulfilment does not touch stock');
    }

    public function test_cancellation_restores_reserved_stock_exactly_once(): void
    {
        $order = $this->placeOrder(2);
        $this->assertSame(3, $this->variant->fresh()->stock);
        $this->actingAs($this->admin);

        $this->patch("/admin/orders/{$order->order_number}/status", ['status' => 'Cancelled', 'note' => 'Client request'])
            ->assertSessionHas('success');
        $this->assertSame(5, $this->variant->fresh()->stock);
        $this->assertNotNull($order->fresh()->stock_released_at);
        $this->assertNotNull($order->fresh()->cancelled_at);

        // Second cancel is refused (terminal) and stock is not added twice.
        $this->patch("/admin/orders/{$order->order_number}/status", ['status' => 'Cancelled'])->assertSessionHasErrors('status');
        $this->assertSame(5, $this->variant->fresh()->stock);
    }

    public function test_cancelling_a_processing_order_also_restores_stock(): void
    {
        $order = $this->placeOrder(1);
        $this->actingAs($this->admin)->patch("/admin/orders/{$order->order_number}/status", ['status' => 'Processing']);
        $this->actingAs($this->admin)->patch("/admin/orders/{$order->order_number}/status", ['status' => 'Cancelled']);
        $this->assertSame(5, $this->variant->fresh()->stock);
    }

    public function test_cancelling_an_imported_order_does_not_invent_stock(): void
    {
        $legacy = Order::whereNotNull('legacy_id')->where('status', 'Pending')->first()
            ?? tap(Order::whereNotNull('legacy_id')->firstOrFail())->update(['status' => 'Pending']);
        $before = ProductVariant::pluck('stock', 'id')->all();

        $this->actingAs($this->admin)->patch("/admin/orders/{$legacy->order_number}/status", ['status' => 'Cancelled'])
            ->assertSessionHas('success');

        $this->assertSame($before, ProductVariant::pluck('stock', 'id')->all());
        $this->assertNull($legacy->fresh()->stock_released_at);
    }

    public function test_cancellation_tolerates_a_deleted_variant(): void
    {
        $order = $this->placeOrder(1);
        $this->variant->delete(); // order_items.product_variant_id → null

        $this->actingAs($this->admin)->patch("/admin/orders/{$order->order_number}/status", ['status' => 'Cancelled'])
            ->assertSessionHas('success');
        $this->assertSame('Cancelled', $order->fresh()->status);
    }

    public function test_reservation_expiry_is_disabled_by_default(): void
    {
        $order = $this->placeOrder(1);
        $order->forceFill(['created_at' => now()->subDays(30)])->save();

        $this->artisan('benhur:release-expired-reservations')->assertSuccessful();
        $this->assertSame('Pending', $order->fresh()->status);
        $this->assertSame(4, $this->variant->fresh()->stock);
    }

    public function test_expired_unpaid_reservations_are_cancelled_and_stock_returned_when_configured(): void
    {
        config(['storefront.unpaid_reservation_hours' => 48]);
        $old = $this->placeOrder(1);
        $old->forceFill(['created_at' => now()->subHours(49)])->save();
        $fresh = $this->placeOrder(1);
        $processing = $this->placeOrder(1);
        $processing->forceFill(['created_at' => now()->subHours(72)])->save();
        app(ChangeOrderStatus::class)->handle($processing, 'Processing', $this->admin);
        $this->assertSame(2, $this->variant->fresh()->stock);

        $this->artisan('benhur:release-expired-reservations')->assertSuccessful();

        $this->assertSame('Cancelled', $old->fresh()->status);
        $this->assertNull($old->fresh()->statusEvents->last()->user_id, 'recorded as a system change');
        $this->assertStringContainsString('Reservation expired', $old->fresh()->statusEvents->last()->note);
        $this->assertSame('Pending', $fresh->fresh()->status);
        $this->assertSame('Processing', $processing->fresh()->status, 'orders an admin moved on are never expired');
        $this->assertSame(3, $this->variant->fresh()->stock);

        // Idempotent
        $this->artisan('benhur:release-expired-reservations')->assertSuccessful();
        $this->assertSame(3, $this->variant->fresh()->stock);
    }
}
