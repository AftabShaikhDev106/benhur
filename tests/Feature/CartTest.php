<?php

namespace Tests\Feature;

use App\Models\CartItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Models\WishlistItem;
use App\Services\Shopper;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CartTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function customer(): User
    {
        return User::where('email', 'camille.laurent@example.com')->firstOrFail();
    }

    private function variant(int $stock = 10, string $price = '12000.00'): ProductVariant
    {
        $variant = ProductVariant::whereHas('product', fn ($q) => $q->published())->orderBy('id')->firstOrFail();
        $variant->update(['stock' => $stock, 'price' => $price]);

        return $variant->fresh('product');
    }

    public function test_guest_can_add_to_bag_and_sees_server_priced_summary(): void
    {
        $variant = $this->variant(10, '12000.00');

        $this->from('/fragrances')->post('/cart/items', ['variantId' => $variant->id, 'quantity' => 2])
            ->assertRedirect('/fragrances')->assertSessionHas('success');

        $this->get('/cart')->assertInertia(fn (Assert $page) => $page
            ->component('storefront/CartPage')
            ->where('cart.itemCount', 2)
            ->where('cart.items.0.variantId', (string) $variant->id)
            ->where('cart.items.0.unitPrice', 12000)
            ->where('cart.subtotal', 24000)
            ->where('cart.shippingFee', 0)      // ≥ ₹15,000 complimentary threshold
            ->where('cart.tax', 0)              // no guessed GST line
            ->where('cart.total', 24000));
    }

    public function test_client_supplied_prices_are_ignored(): void
    {
        $variant = $this->variant(10, '12000.00');
        $this->post('/cart/items', ['variantId' => $variant->id, 'quantity' => 1, 'unitPrice' => 1, 'price' => 1]);

        $this->get('/cart')->assertInertia(fn (Assert $page) => $page
            ->where('cart.items.0.unitPrice', 12000)
            ->where('cart.subtotal', 12000)
            ->where('cart.shippingFee', 450)
            ->where('cart.total', 12450));
    }

    public function test_bag_uses_live_price_after_admin_changes_it(): void
    {
        $variant = $this->variant(10, '12000.00');
        $this->post('/cart/items', ['variantId' => $variant->id]);
        $variant->update(['price' => '13000.00']);

        $this->get('/cart')->assertInertia(fn (Assert $page) => $page->where('cart.items.0.unitPrice', 13000));
    }

    public function test_quantities_are_clamped_to_stock(): void
    {
        $variant = $this->variant(3);

        $this->post('/cart/items', ['variantId' => $variant->id, 'quantity' => 2]);
        $this->post('/cart/items', ['variantId' => $variant->id, 'quantity' => 5])->assertSessionHas('error');
        $this->get('/cart')->assertInertia(fn (Assert $page) => $page->where('cart.items.0.quantity', 3));

        $this->patch("/cart/items/{$variant->id}", ['quantity' => 50])->assertSessionHas('error');
        $this->get('/cart')->assertInertia(fn (Assert $page) => $page->where('cart.items.0.quantity', 3));

        $this->patch("/cart/items/{$variant->id}", ['quantity' => 1]);
        $this->get('/cart')->assertInertia(fn (Assert $page) => $page->where('cart.items.0.quantity', 1));

        $this->patch("/cart/items/{$variant->id}", ['quantity' => 0]);
        $this->get('/cart')->assertInertia(fn (Assert $page) => $page->where('cart.items', []));
    }

    public function test_sold_out_draft_and_unknown_variants_cannot_be_added(): void
    {
        $soldOut = $this->variant(0);
        $this->post('/cart/items', ['variantId' => $soldOut->id])->assertSessionHas('error');

        $other = ProductVariant::where('product_id', '!=', $soldOut->product_id)->firstOrFail();
        $other->product->update(['status' => 'draft']);
        $this->post('/cart/items', ['variantId' => $other->id])->assertSessionHas('error');

        $this->post('/cart/items', ['variantId' => 999999])->assertSessionHas('error');
        $this->post('/cart/items', ['variantId' => 'abc'])->assertSessionHasErrors('variantId');
        $this->post('/cart/items', ['variantId' => $soldOut->id, 'quantity' => 0])->assertSessionHasErrors('quantity');

        $this->get('/cart')->assertInertia(fn (Assert $page) => $page->where('cart.itemCount', 0));
    }

    public function test_line_becomes_unavailable_when_product_is_unpublished_or_stock_drops(): void
    {
        $variant = $this->variant(5);
        $this->post('/cart/items', ['variantId' => $variant->id, 'quantity' => 4]);

        $variant->update(['stock' => 2]);
        $this->get('/cart')->assertInertia(fn (Assert $page) => $page
            ->where('cart.items.0.exceedsStock', true)
            ->where('cart.items.0.isAvailable', true)
            ->where('cart.hasUnavailableItems', true));

        $variant->product->update(['status' => 'draft']);
        $this->get('/cart')->assertInertia(fn (Assert $page) => $page
            ->where('cart.items.0.isAvailable', false)
            ->where('cart.subtotal', 0)
            ->where('cart.hasUnavailableItems', true));

        // An unavailable line can still be reduced/removed but never increased.
        $this->patch("/cart/items/{$variant->id}", ['quantity' => 9]);
        $this->get('/cart')->assertInertia(fn (Assert $page) => $page->where('cart.items.0.quantity', 4));
        $this->delete("/cart/items/{$variant->id}");
        $this->get('/cart')->assertInertia(fn (Assert $page) => $page->where('cart.items', []));
    }

    public function test_signed_in_bag_is_persisted_and_survives_logout(): void
    {
        $user = $this->customer();
        $variant = $this->variant(10);

        $this->actingAs($user)->post('/cart/items', ['variantId' => $variant->id, 'quantity' => 2]);
        $this->assertDatabaseHas('cart_items', ['user_id' => $user->id, 'product_variant_id' => $variant->id, 'quantity' => 2]);

        $this->delete('/cart');
        $this->assertDatabaseCount('cart_items', 0);
    }

    public function test_guest_bag_and_wishlist_merge_into_account_on_login(): void
    {
        $user = $this->customer();
        $variant = $this->variant(4);
        CartItem::create(['user_id' => $user->id, 'product_variant_id' => $variant->id, 'quantity' => 3]);

        $other = ProductVariant::where('product_id', '!=', $variant->product_id)
            ->whereHas('product', fn ($q) => $q->published())->where('stock', '>', 0)->firstOrFail();

        $this->post('/cart/items', ['variantId' => $variant->id, 'quantity' => 3]);
        $this->post('/cart/items', ['variantId' => $other->id, 'quantity' => 1]);
        $this->post("/wishlist/{$other->product_id}");

        $this->post('/login', ['identifier' => $user->email, 'password' => 'password'])->assertRedirect();

        // 3 + 3 clamped to stock 4; the other line added.
        $this->assertDatabaseHas('cart_items', ['user_id' => $user->id, 'product_variant_id' => $variant->id, 'quantity' => 4]);
        $this->assertDatabaseHas('cart_items', ['user_id' => $user->id, 'product_variant_id' => $other->id, 'quantity' => 1]);
        $this->assertDatabaseHas('wishlist_items', ['user_id' => $user->id, 'product_id' => $other->product_id]);

        $this->get('/cart')->assertInertia(fn (Assert $page) => $page->where('cart.itemCount', 5));
    }

    public function test_registration_keeps_the_guest_bag(): void
    {
        $variant = $this->variant(4);
        $this->post('/cart/items', ['variantId' => $variant->id, 'quantity' => 2]);

        $this->post('/register', [
            'firstName' => 'Inès', 'lastName' => 'Moreau', 'email' => 'ines@example.com',
            'password' => 'Sup3r-secret-pass', 'password_confirmation' => 'Sup3r-secret-pass', 'acceptTerms' => true,
        ])->assertRedirect();

        $user = User::where('email', 'ines@example.com')->firstOrFail();
        $this->assertDatabaseHas('cart_items', ['user_id' => $user->id, 'quantity' => 2]);
    }

    public function test_bags_are_isolated_between_customers(): void
    {
        $variant = $this->variant(10);
        $a = $this->customer();
        $b = User::factory()->create();

        $this->actingAs($a)->post('/cart/items', ['variantId' => $variant->id]);
        $this->actingAs($b)->get('/cart')->assertInertia(fn (Assert $page) => $page->where('cart.itemCount', 0));
        $this->actingAs($b)->delete("/cart/items/{$variant->id}");
        $this->assertDatabaseHas('cart_items', ['user_id' => $a->id]);
    }

    public function test_wishlist_toggle_for_guests_and_users_exposes_published_ids_only(): void
    {
        $product = Product::published()->orderBy('id')->firstOrFail();

        $this->post("/wishlist/{$product->id}");
        $this->post("/wishlist/{$product->id}"); // idempotent
        $this->get('/wishlist')->assertInertia(fn (Assert $page) => $page
            ->component('storefront/WishlistPage')->where('wishlist', [(string) $product->id]));

        $product->update(['status' => 'draft']);
        $this->get('/wishlist')->assertInertia(fn (Assert $page) => $page->where('wishlist', []));
        $this->post("/wishlist/{$product->id}")->assertSessionHas('error');

        $product->update(['status' => 'published']);
        $this->delete("/wishlist/{$product->id}");
        $this->get('/wishlist')->assertInertia(fn (Assert $page) => $page->where('wishlist', []));

        $user = $this->customer();
        $this->actingAs($user)->post("/wishlist/{$product->id}");
        $this->assertSame(1, WishlistItem::where('user_id', $user->id)->count());
        $this->actingAs($user)->delete('/wishlist');
        $this->assertSame(0, WishlistItem::where('user_id', $user->id)->count());
    }

    public function test_phase1_local_storage_bag_and_wishlist_can_be_imported_by_legacy_id(): void
    {
        $variant = ProductVariant::whereNotNull('legacy_id')->whereHas('product', fn ($q) => $q->published())
            ->where('stock', '>', 1)->firstOrFail();

        $this->post('/cart/import', ['items' => [
            ['variantId' => $variant->legacy_id, 'quantity' => 1, 'unitPrice' => 1],
            ['variantId' => 'does-not-exist', 'quantity' => 1],
        ]])->assertRedirect();
        $this->post('/wishlist/import', ['productIds' => [$variant->product->legacy_id, 'nope']]);

        $this->get('/cart')->assertInertia(fn (Assert $page) => $page
            ->where('cart.itemCount', 1)
            ->where('cart.items.0.unitPrice', fn ($v) => (float) $v === (float) $variant->price)
            ->where('wishlist', [(string) $variant->product_id]));
    }

    public function test_guest_lines_are_stored_in_the_database_not_the_session_payload(): void
    {
        $variant = $this->variant(5);
        $this->post('/cart/items', ['variantId' => $variant->id]);

        $row = CartItem::firstOrFail();
        $this->assertNull($row->user_id);
        $this->assertNotNull($row->guest_token);
        $this->assertSame($row->guest_token, session(Shopper::GUEST_TOKEN_KEY));

        // Another guest (fresh session) cannot see it.
        $this->flushSession();
        $this->get('/cart')->assertInertia(fn (Assert $page) => $page->where('cart.itemCount', 0));
    }

    public function test_abandoned_guest_rows_are_pruned(): void
    {
        $variant = $this->variant(5);
        $this->post('/cart/items', ['variantId' => $variant->id]);
        CartItem::query()->update(['updated_at' => now()->subDays(31)]);
        CartItem::create(['user_id' => $this->customer()->id, 'product_variant_id' => $variant->id, 'quantity' => 1]);
        CartItem::where('user_id', $this->customer()->id)->update(['updated_at' => now()->subDays(90)]);

        $this->artisan('benhur:prune-guest-carts')->assertSuccessful();

        $this->assertSame(0, CartItem::whereNotNull('guest_token')->count());
        $this->assertSame(1, CartItem::whereNotNull('user_id')->count()); // account bags are kept
    }
}
