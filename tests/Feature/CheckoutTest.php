<?php

namespace Tests\Feature;

use App\Actions\Checkout\PlaceOrder;
use App\Exceptions\CheckoutException;
use App\Http\Controllers\Checkout\CheckoutController;
use App\Models\Address;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CheckoutTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    private ProductVariant $variant;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->user = User::where('email', 'camille.laurent@example.com')->firstOrFail();
        $this->variant = ProductVariant::whereHas('product', fn ($q) => $q->published())->orderBy('id')->firstOrFail();
        $this->variant->update(['stock' => 5, 'price' => '8000.00']);
    }

    private function address(array $overrides = []): array
    {
        return array_merge([
            'fullName' => 'Camille Laurent',
            'line1' => '14 Marine Drive',
            'line2' => 'Apartment 7',
            'city' => 'Mumbai',
            'state' => 'Maharashtra',
            'postalCode' => '400020',
            'country' => 'India',
            'phone' => '+91 98201 55148',
        ], $overrides);
    }

    private function fillBag(int $quantity = 2): void
    {
        CartItem::create(['user_id' => $this->user->id, 'product_variant_id' => $this->variant->id, 'quantity' => $quantity]);
    }

    public function test_guests_are_sent_to_login_and_empty_bags_back_to_the_bag(): void
    {
        $this->get('/checkout')->assertRedirect('/login');
        $this->post('/checkout', [])->assertRedirect('/login');

        $this->actingAs($this->user)->get('/checkout')->assertRedirect('/cart')->assertSessionHas('error');
    }

    public function test_checkout_page_lists_saved_addresses(): void
    {
        $this->fillBag();
        $this->actingAs($this->user)->get('/checkout')->assertInertia(fn (Assert $page) => $page
            ->component('storefront/CheckoutPage')
            ->has('addresses')
            ->where('cart.total', 16000)); // 2 × 8000, complimentary shipping (≥ 15,000)
    }

    public function test_places_a_server_priced_order_and_decrements_stock(): void
    {
        $this->fillBag(2);
        // 2 × ₹8,000 = ₹16,000 ≥ ₹15,000 threshold → complimentary shipping, no tax line.
        $response = $this->actingAs($this->user)->post('/checkout', [
            'address' => $this->address(),
            'giftNote' => '  With love  ',
            'expectedTotal' => 16000,
            'saveAddress' => true,
            'total' => 1, 'unitPrice' => 1, // ignored
        ]);

        $order = Order::with('items')->latest('id')->firstOrFail();
        $response->assertRedirect("/checkout/confirmation/{$order->order_number}");

        $this->assertMatchesRegularExpression('/^MB-\d{4}-[2-9A-HJ-NP-Z]{6}$/', $order->order_number);
        $this->assertSame('Pending', $order->status);
        $this->assertSame('unpaid', $order->payment_status);
        $this->assertSame('16000.00', $order->subtotal);
        $this->assertSame('0.00', $order->shipping_fee);
        $this->assertSame('0.00', $order->tax);
        $this->assertSame('16000.00', $order->total);
        $this->assertSame('With love', $order->gift_note);
        $this->assertSame('400020', $order->shipping_address['postalCode']);
        $this->assertSame($this->user->id, $order->user_id);

        $item = $order->items->first();
        $this->assertSame($this->variant->id, $item->product_variant_id);
        $this->assertSame('8000.00', $item->unit_price);
        $this->assertSame(2, $item->quantity);
        $this->assertSame('16000.00', $item->line_total);

        $this->assertSame(3, $this->variant->fresh()->stock);
        $this->assertDatabaseCount('cart_items', 0);
        $this->assertDatabaseHas('addresses', ['user_id' => $this->user->id, 'postal_code' => '400020', 'line1' => '14 Marine Drive']);

        $this->get("/checkout/confirmation/{$order->order_number}")->assertInertia(fn (Assert $page) => $page
            ->component('storefront/OrderConfirmationPage')
            ->where('order.orderNumber', $order->order_number)
            ->where('order.total', 16000)
            ->where('order.paymentStatus', 'unpaid'));
    }

    /**
     * PRE_LAUNCH_AUDIT E2 / TD-053: the product-level "sale price" is not a
     * pricing rule. Customers are shown and charged the variant price; a
     * promotions feature must change this deliberately (with approval).
     */
    public function test_product_level_sale_price_does_not_change_what_the_customer_pays(): void
    {
        $this->variant->product->update(['sale_price' => '5000.00']);
        $this->fillBag(2);
        $before = Order::count();

        $this->actingAs($this->user)->get('/cart')->assertInertia(fn ($page) => $page
            ->where('cart.subtotal', 16000)->where('cart.total', 16000));
        // A client that "expects" the sale total is refused, nothing is created.
        $this->actingAs($this->user)->post('/checkout', ['address' => $this->address(), 'expectedTotal' => 10450])
            ->assertRedirect('/cart')->assertSessionHas('error');
        $this->assertSame($before, Order::count());

        $this->actingAs($this->user)->post('/checkout', ['address' => $this->address(), 'expectedTotal' => 16000])->assertRedirect();
        $order = Order::with('items')->latest('id')->first();
        $this->assertSame($before + 1, Order::count());
        $this->assertSame('8000.00', $order->items[0]->unit_price);
        $this->assertSame('16000.00', $order->total);
    }

    public function test_shipping_fee_applies_below_the_threshold(): void
    {
        $this->fillBag(1);
        $this->actingAs($this->user)->post('/checkout', ['address' => $this->address(), 'expectedTotal' => 8450])
            ->assertRedirectContains('/checkout/confirmation/');
        $this->assertSame('450.00', Order::latest('id')->first()->shipping_fee);
    }

    public function test_refuses_when_the_total_changed_since_the_client_saw_it(): void
    {
        $this->fillBag(1);
        $this->variant->update(['price' => '9000.00']);

        $this->actingAs($this->user)->post('/checkout', ['address' => $this->address(), 'expectedTotal' => 8450])
            ->assertRedirect('/cart')->assertSessionHas('error');

        $this->assertDatabaseCount('orders', 3); // seeded legacy orders only
        $this->assertSame(5, $this->variant->fresh()->stock);
        $this->assertDatabaseCount('cart_items', 1);
    }

    public function test_refuses_insufficient_stock_and_unpublished_items_without_side_effects(): void
    {
        $this->fillBag(4);
        $this->variant->update(['stock' => 3]);
        $this->actingAs($this->user)->post('/checkout', ['address' => $this->address(), 'expectedTotal' => 32000])
            ->assertRedirect('/cart')->assertSessionHas('error');
        $this->assertSame(3, $this->variant->fresh()->stock);

        $this->variant->update(['stock' => 10]);
        $this->variant->product->update(['status' => 'draft']);
        $this->actingAs($this->user)->post('/checkout', ['address' => $this->address(), 'expectedTotal' => 32000])
            ->assertRedirect('/cart')->assertSessionHas('error');

        $this->assertDatabaseCount('orders', 3);
        $this->assertDatabaseCount('order_items', 4);
    }

    public function test_a_second_submit_cannot_create_a_duplicate_order(): void
    {
        $this->fillBag(1);
        $payload = ['address' => $this->address(), 'expectedTotal' => 8450];
        $this->actingAs($this->user)->post('/checkout', $payload)->assertRedirectContains('/checkout/confirmation/');
        $this->actingAs($this->user)->post('/checkout', $payload)->assertRedirect('/cart')->assertSessionHas('error');

        $this->assertSame(1, Order::where('user_id', $this->user->id)->whereNull('legacy_id')->count());
        $this->assertSame(4, $this->variant->fresh()->stock);
    }

    public function test_concurrent_buyers_cannot_oversell_the_last_unit(): void
    {
        $this->variant->update(['stock' => 1]);
        $other = User::factory()->create();
        CartItem::create(['user_id' => $this->user->id, 'product_variant_id' => $this->variant->id, 'quantity' => 1]);
        CartItem::create(['user_id' => $other->id, 'product_variant_id' => $this->variant->id, 'quantity' => 1]);

        $action = app(PlaceOrder::class);
        $address = ['fullName' => 'A', 'line1' => 'x', 'city' => 'y', 'state' => 'z', 'postalCode' => '400001', 'country' => 'India', 'phone' => '9999999'];
        $action->handle($this->user, $address, null, '8450.00');

        $this->expectException(CheckoutException::class);
        try {
            $action->handle($other, $address, null, '8450.00');
        } finally {
            $this->assertSame(0, $this->variant->fresh()->stock);
            $this->assertDatabaseHas('cart_items', ['user_id' => $other->id]);
        }
    }

    public function test_can_ship_to_a_saved_address_but_not_someone_elses(): void
    {
        $mine = Address::create(['user_id' => $this->user->id] + ['full_name' => 'Camille', 'line1' => '1 Rue', 'city' => 'Pune', 'state' => 'MH', 'postal_code' => '411001', 'country' => 'India', 'phone' => '9820155148']);
        $theirs = Address::create(['user_id' => User::factory()->create()->id, 'full_name' => 'X', 'line1' => '2 Rue', 'city' => 'Pune', 'state' => 'MH', 'postal_code' => '411002', 'country' => 'India', 'phone' => '9820155149']);
        $this->fillBag(1);

        $this->actingAs($this->user)->post('/checkout', ['addressId' => $theirs->id, 'expectedTotal' => 8450])
            ->assertSessionHasErrors('addressId');
        $this->assertDatabaseCount('orders', 3);

        $this->actingAs($this->user)->post('/checkout', ['addressId' => $mine->id, 'expectedTotal' => 8450])
            ->assertRedirectContains('/checkout/confirmation/');
        $this->assertSame('411001', Order::latest('id')->first()->shipping_address['postalCode']);
    }

    public function test_validates_the_address(): void
    {
        $this->fillBag(1);
        $this->actingAs($this->user)->post('/checkout', [
            'address' => $this->address(['postalCode' => '12345', 'phone' => 'call me', 'fullName' => '']),
            'expectedTotal' => 8450,
        ])->assertSessionHasErrors(['address.phone', 'address.fullName']);

        $this->actingAs($this->user)->post('/checkout', [
            'address' => $this->address(['postalCode' => '12345']), 'expectedTotal' => 8450,
        ])->assertSessionHasErrors('address.postalCode');

        $this->assertDatabaseCount('orders', 3);
    }

    public function test_confirmation_is_private_to_the_buyer(): void
    {
        $this->fillBag(1);
        $this->actingAs($this->user)->post('/checkout', ['address' => $this->address(), 'expectedTotal' => 8450]);
        $order = Order::latest('id')->first();

        $this->actingAs(User::factory()->create())->get("/checkout/confirmation/{$order->order_number}")->assertNotFound();
    }

    public function test_paused_checkout_refuses_the_page_and_places_nothing(): void
    {
        // Audit C1 interim switch: CHECKOUT_ENABLED=false.
        config(['storefront.checkout_enabled' => false]);
        $this->fillBag(2);

        $this->actingAs($this->user)->get('/cart')->assertInertia(fn (Assert $page) => $page->where('checkoutEnabled', false));
        $this->get('/checkout')->assertRedirect('/cart')->assertSessionHas('error', CheckoutController::PAUSED_MESSAGE);
        $this->post('/checkout', ['address' => $this->address(), 'expectedTotal' => 16000])
            ->assertRedirect('/cart')->assertSessionHas('error', CheckoutController::PAUSED_MESSAGE);

        $this->assertSame(0, Order::whereNull('legacy_id')->count());
        $this->assertSame(5, $this->variant->fresh()->stock, 'nothing reserved');
        $this->assertSame(1, CartItem::where('user_id', $this->user->id)->count(), 'bag kept');

        config(['storefront.checkout_enabled' => true]);
        $this->get('/cart')->assertInertia(fn (Assert $page) => $page->where('checkoutEnabled', true));
        $this->get('/checkout')->assertOk();
    }
}
