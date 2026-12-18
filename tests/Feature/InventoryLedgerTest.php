<?php

namespace Tests\Feature;

use App\Actions\Checkout\PlaceOrder;
use App\Actions\Orders\ChangeOrderStatus;
use App\Models\CartItem;
use App\Models\Collection;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class InventoryLedgerTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    private User $customer;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->admin = User::where('role', 'admin')->firstOrFail();
        $this->customer = User::where('email', 'camille.laurent@example.com')->firstOrFail();
    }

    public function test_sales_and_cancellations_are_recorded_with_running_stock(): void
    {
        $variant = ProductVariant::whereHas('product', fn ($q) => $q->published())->orderBy('id')->firstOrFail();
        $variant->update(['stock' => 5, 'price' => '8000.00']);
        CartItem::create(['user_id' => $this->customer->id, 'product_variant_id' => $variant->id, 'quantity' => 2]);
        $address = ['fullName' => 'C', 'line1' => 'x', 'city' => 'y', 'state' => 'z', 'postalCode' => '400001', 'country' => 'India', 'phone' => '9999999'];

        $order = app(PlaceOrder::class)->handle($this->customer, $address, null, '16000.00');
        $sale = StockMovement::where('reason', 'sale')->sole();
        $this->assertSame([-2, 3, $order->id, $this->customer->id], [$sale->delta, $sale->stock_after, $sale->order_id, $sale->user_id]);

        app(ChangeOrderStatus::class)->handle($order, 'Cancelled', $this->admin);
        $restock = StockMovement::where('reason', 'cancellation')->sole();
        $this->assertSame([2, 5, $order->id, $this->admin->id], [$restock->delta, $restock->stock_after, $restock->order_id, $restock->user_id]);
    }

    public function test_admin_edits_record_adjustments_and_initial_stock(): void
    {
        $product = Product::where('slug', 'ambre-imperial')->with('variants')->firstOrFail();
        $first = $product->variants->first();
        $variants = $product->variants->map(fn ($v) => [
            'id' => (string) $v->id, 'volume' => $v->volume, 'sku' => $v->sku, 'price' => (float) $v->price,
            'stock' => $v->id === $first->id ? $v->stock + 4 : $v->stock, 'originalStock' => $v->stock,
        ])->all();
        $variants[] = ['id' => 'new-1', 'volume' => '15 ml', 'sku' => 'MB-AI-015', 'price' => 52000, 'stock' => 3];

        $this->actingAs($this->admin)->put("/admin/products/{$product->id}", [
            'name' => $product->name, 'slug' => $product->slug, 'sku' => $product->sku, 'brand' => $product->brand,
            'collectionId' => (string) $product->collection_id, 'shortDescription' => $product->short_description,
            'fullDescription' => $product->full_description, 'salePrice' => '', 'fragranceFamily' => $product->fragrance_family,
            'audience' => $product->audience, 'concentration' => $product->concentration,
            'topNotes' => $product->top_notes, 'heartNotes' => $product->heart_notes, 'baseNotes' => $product->base_notes,
            'longevity' => $product->longevity, 'sillage' => $product->sillage, 'variants' => $variants,
            'mainImage' => $product->main_image, 'additionalImages' => [], 'featured' => false, 'bestseller' => false,
            'newArrival' => false, 'status' => 'published',
        ])->assertSessionHasNoErrors();

        $adjustment = StockMovement::where('reason', 'adjustment')->sole();
        $this->assertSame([$first->id, 4, $first->stock + 4, $this->admin->id], [$adjustment->product_variant_id, $adjustment->delta, $adjustment->stock_after, $adjustment->user_id]);
        $initial = StockMovement::where('reason', 'initial')->sole();
        $this->assertSame(3, $initial->delta);
        $this->assertSame(1, StockMovement::count() - 1, 'unchanged variants record nothing');
    }

    public function test_inventory_page_is_admin_only_and_filters_by_flacon(): void
    {
        $this->get('/admin/inventory')->assertRedirect('/login?mode=admin');
        $this->actingAs($this->customer)->get('/admin/inventory')->assertForbidden();

        $variant = ProductVariant::orderBy('id')->firstOrFail();
        StockMovement::create(['product_variant_id' => $variant->id, 'delta' => -1, 'stock_after' => 1, 'reason' => 'sale']);
        StockMovement::create(['product_variant_id' => ProductVariant::where('id', '!=', $variant->id)->value('id'), 'delta' => 1, 'stock_after' => 1, 'reason' => 'adjustment']);

        $this->actingAs($this->admin)->get('/admin/inventory')->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminInventoryPage')
            ->has('variants', ProductVariant::count())
            ->has('movements', 2));
        $this->actingAs($this->admin)->get("/admin/inventory?variant={$variant->id}")->assertInertia(fn (Assert $page) => $page
            ->has('movements', 1)
            ->where('movements.0.variantId', (string) $variant->id)
            ->where('variantFilter', (string) $variant->id));
    }
}
