<?php

namespace Tests\Feature;

use App\Models\Collection;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\Catalogue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CatalogueTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function admin(): User
    {
        return User::where('role', 'admin')->firstOrFail();
    }

    private function payload(array $overrides = []): array
    {
        return array_replace_recursive([
            'name' => 'Santal Lumière',
            'slug' => 'santal-lumiere',
            'sku' => 'MB-SL-100',
            'brand' => 'Maison Benhur',
            'collectionId' => (string) Collection::where('slug', 'l-art-botanique')->value('id'),
            'shortDescription' => 'Creamy Mysore sandalwood, warm and luminous.',
            'fullDescription' => 'A luminous study of Mysore sandalwood wrapped in cardamom and milky fig leaves.',
            'salePrice' => '',
            'fragranceFamily' => 'Woody',
            'audience' => 'Unisex',
            'concentration' => 'Eau de Parfum',
            'topNotes' => ['Cardamom'],
            'heartNotes' => ['Fig Leaf'],
            'baseNotes' => ['Mysore Sandalwood'],
            'longevity' => 'Long-Lasting (8–10 hrs)',
            'sillage' => 'Moderate',
            'variants' => [
                ['id' => 'var-new-1', 'volume' => '50 ml', 'sku' => 'MB-SL-050', 'price' => 16500, 'stock' => 8],
                ['id' => 'var-new-2', 'volume' => '100 ml', 'sku' => 'MB-SL-100', 'price' => 24500, 'stock' => 5],
            ],
            'mainImage' => '/images/flacon-vetiver-atelier.jpg',
            'additionalImages' => [],
            'featured' => false,
            'bestseller' => false,
            'newArrival' => true,
            'status' => 'published',
        ], $overrides);
    }

    public function test_storefront_receives_published_catalogue_in_frontend_shape(): void
    {
        Product::where('slug', 'oud-celeste')->update(['status' => 'draft']);
        Catalogue::flush();

        $this->get('/fragrances')->assertInertia(fn (Assert $page) => $page
            ->component('storefront/CataloguePage')
            ->has('catalog.products', 5)
            ->where('catalog.products', fn ($products) => collect($products)->every(fn ($p) => $p['status'] === 'published'))
            ->has('catalog.products.0', fn (Assert $p) => $p
                ->hasAll(['id', 'name', 'slug', 'sku', 'collectionId', 'collectionName', 'regularPrice', 'stockQuantity', 'variants', 'mainImage', 'topNotes'])
                ->etc())
            ->where('settings.complimentaryShippingThreshold', 15000)
            ->has('homepage.sections'));
    }

    public function test_derived_price_and_stock_come_from_variants(): void
    {
        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('catalog.products', function ($products) {
            $ambre = collect($products)->firstWhere('slug', 'ambre-imperial');

            return (float) $ambre['regularPrice'] === 19500.0 && $ambre['stockQuantity'] === 40 && count($ambre['variants']) === 3;
        }));
    }

    public function test_draft_collections_are_hidden_from_the_storefront_and_their_products_unlinked(): void
    {
        $collection = Collection::where('slug', 'archives-1924')->firstOrFail();
        $collection->update(['status' => 'draft']);

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('catalog.collections', fn ($cs) => ! collect($cs)->contains('slug', 'archives-1924'))
            ->where('catalog.products', fn ($ps) => collect($ps)->firstWhere('slug', 'ambre-imperial')['collectionName'] === 'Atelier Archive'));
    }

    public function test_drafts_are_shared_only_with_admins_inside_the_atelier(): void
    {
        Product::where('slug', 'oud-celeste')->update(['status' => 'draft']);
        Catalogue::flush();

        $this->actingAs($this->admin())->get('/admin/products')
            ->assertInertia(fn (Assert $page) => $page->has('adminCatalog.products', 6)->missing('catalog'));
        $this->actingAs($this->admin())->get('/')
            ->assertInertia(fn (Assert $page) => $page->has('catalog.products', 5)->missing('adminCatalog'));
        $customer = User::where('role', 'customer')->firstOrFail();
        $this->actingAs($customer)->get('/fragrances')
            ->assertInertia(fn (Assert $page) => $page->has('catalog.products', 5));
    }

    public function test_admin_can_create_a_product_with_variants(): void
    {
        $this->actingAs($this->admin())->post('/admin/products', $this->payload())
            ->assertSessionHasNoErrors()
            ->assertSessionHas('success');

        $product = Product::where('slug', 'santal-lumiere')->with('variants')->firstOrFail();
        $this->assertSame(['50 ml', '100 ml'], $product->variants->pluck('volume')->all());
        $this->assertSame(['MB-SL-050', 'MB-SL-100'], $product->variants->pluck('sku')->all());
        $this->assertSame('published', $product->status);

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('catalog.products', fn ($ps) => collect($ps)->contains('slug', 'santal-lumiere')));
    }

    public function test_customers_and_guests_cannot_write_the_catalogue(): void
    {
        $customer = User::where('role', 'customer')->firstOrFail();
        $product = Product::firstOrFail();

        $this->actingAs($customer)->post('/admin/products', $this->payload())->assertForbidden();
        $this->actingAs($customer)->delete("/admin/products/{$product->id}")->assertForbidden();
        $this->actingAs($customer)->patch("/admin/products/{$product->id}/status", ['status' => 'draft'])->assertForbidden();
        auth()->logout();
        $this->post('/admin/products', $this->payload())->assertRedirect('/login?mode=admin');
        $this->assertSame(6, Product::count());
    }

    public function test_publishing_requires_a_complete_fragrance_but_drafts_may_be_incomplete(): void
    {
        $incomplete = $this->payload(['shortDescription' => '', 'mainImage' => '']);
        $incomplete['variants'] = [];
        $incomplete['topNotes'] = [];

        $this->actingAs($this->admin())->post('/admin/products', $incomplete)
            ->assertSessionHasErrors(['shortDescription', 'topNotes', 'variants', 'mainImage']);

        $this->post('/admin/products', ['status' => 'draft'] + $incomplete)->assertSessionHasNoErrors();
        $this->assertSame('draft', Product::where('slug', 'santal-lumiere')->value('status'));
    }

    public function test_skus_are_unique_across_products_and_variants(): void
    {
        $this->actingAs($this->admin())->post('/admin/products', $this->payload([
            'sku' => 'MB-AB-050', // another product's variant SKU
            'variants' => [1 => ['sku' => 'MB-IB-050']], // another product's variant SKU
        ]))->assertSessionHasErrors(['sku', 'variants.1.sku']);

        $this->post('/admin/products', $this->payload([
            'variants' => [1 => ['sku' => 'MB-SL-050', 'volume' => ' 50ML']],
        ]))->assertSessionHasErrors(['variants.1.sku', 'variants.1.volume']);
    }

    public function test_data_urls_and_unknown_image_schemes_are_rejected(): void
    {
        $this->actingAs($this->admin())->post('/admin/products', $this->payload([
            'mainImage' => 'data:image/png;base64,AAAA',
            'additionalImages' => ['javascript:alert(1)'],
        ]))->assertSessionHasErrors(['mainImage', 'additionalImages.0']);
    }

    public function test_update_syncs_variants_by_id(): void
    {
        $product = Product::where('slug', 'ambre-imperial')->with('variants')->firstOrFail();
        [$v50, $v100, $v200] = $product->variants->all();

        $payload = $this->payload([
            'name' => 'Ambre Impérial',
            'slug' => 'ambre-imperial',
            'sku' => 'MB-AB-100',
            'variants' => [
                ['id' => (string) $v100->id, 'volume' => '100 ml', 'sku' => 'MB-AB-100', 'price' => 29000, 'stock' => 16, 'originalStock' => 16],
                ['id' => (string) $v50->id, 'volume' => '50 ml', 'sku' => 'MB-AB-050', 'price' => 19500, 'stock' => 18, 'originalStock' => 18],
                ['id' => 'var-123', 'volume' => '30 ml', 'sku' => 'MB-AB-030', 'price' => 12000, 'stock' => 4],
            ],
        ]);

        $this->actingAs($this->admin())->put("/admin/products/{$product->id}", $payload)->assertSessionHasNoErrors();

        $variants = $product->fresh()->variants;
        $this->assertSame(['100 ml', '50 ml', '30 ml'], $variants->pluck('volume')->all(), 'order follows the form');
        $this->assertSame($v100->id, $variants[0]->id, 'existing variant kept its id');
        $this->assertSame('29000.00', $variants[0]->price);
        $this->assertNull(ProductVariant::find($v200->id), 'removed variant deleted');
    }

    public function test_swapping_skus_between_variants_does_not_violate_uniqueness(): void
    {
        $product = Product::where('slug', 'iris-blanc-de-toscane')->with('variants')->firstOrFail();
        [$a, $b] = $product->variants->all();

        $this->actingAs($this->admin())->put("/admin/products/{$product->id}", $this->payload([
            'name' => $product->name, 'slug' => $product->slug, 'sku' => $product->sku,
            'variants' => [
                ['id' => (string) $a->id, 'volume' => $b->volume, 'sku' => $b->sku, 'price' => 1000, 'stock' => 1],
                ['id' => (string) $b->id, 'volume' => $a->volume, 'sku' => $a->sku, 'price' => 2000, 'stock' => 2],
            ],
        ]))->assertSessionHasNoErrors();

        $this->assertSame($b->sku, $a->fresh()->sku);
        $this->assertSame($a->sku, $b->fresh()->sku);
    }

    public function test_stock_edits_are_applied_as_deltas_so_concurrent_sales_are_not_lost(): void
    {
        $product = Product::where('slug', 'ambre-imperial')->with('variants')->firstOrFail();
        $variant = $product->variants->first(); // 18 in stock when the editor loaded
        $loaded = $product->variants->map(fn ($v) => clone $v);

        // Three units sell while the admin has the form open.
        ProductVariant::whereKey($variant->id)->decrement('stock', 3);

        $variants = $loaded->map(fn ($v) => [
            'id' => (string) $v->id, 'volume' => $v->volume, 'sku' => $v->sku, 'price' => (float) $v->price,
            'stock' => $v->id === $variant->id ? 20 : $v->stock, 'originalStock' => $v->stock,
        ])->all();

        $this->actingAs($this->admin())->put("/admin/products/{$product->id}", $this->payload([
            'name' => $product->name, 'slug' => $product->slug, 'sku' => $product->sku, 'variants' => $variants,
        ]))->assertSessionHasNoErrors();

        // Admin intended +2 on top of 18; the 3 sold units are preserved: 15 + 2 = 17.
        $this->assertSame(17, $variant->fresh()->stock);
    }

    public function test_status_toggle_refuses_to_publish_incomplete_products(): void
    {
        $draftPayload = ['status' => 'draft', 'variants' => [], 'mainImage' => ''] + $this->payload();
        $this->actingAs($this->admin())->post('/admin/products', $draftPayload)->assertSessionHasNoErrors();
        $draft = Product::where('slug', 'santal-lumiere')->firstOrFail();

        $this->patch("/admin/products/{$draft->id}/status", ['status' => 'published'])->assertSessionHas('error');
        $this->assertSame('draft', $draft->fresh()->status);

        $ambre = Product::where('slug', 'ambre-imperial')->firstOrFail();
        $this->patch("/admin/products/{$ambre->id}/status", ['status' => 'draft'])->assertSessionHas('success');
        $this->assertSame('draft', $ambre->fresh()->status);
    }

    public function test_flags_can_be_toggled(): void
    {
        $product = Product::where('slug', 'ambre-imperial')->firstOrFail();
        $this->actingAs($this->admin())->patch("/admin/products/{$product->id}/flags", ['flag' => 'newArrival', 'value' => true]);
        $this->assertTrue($product->fresh()->new_arrival);
        $this->patch("/admin/products/{$product->id}/flags", ['flag' => 'status', 'value' => true])->assertSessionHasErrors('flag');
    }

    public function test_duplicate_creates_an_unpublished_copy_with_fresh_identifiers_and_no_stock(): void
    {
        $product = Product::where('slug', 'ambre-imperial')->firstOrFail();

        $this->actingAs($this->admin())->post("/admin/products/{$product->id}/duplicate")->assertRedirect();
        $this->post("/admin/products/{$product->id}/duplicate");

        $copies = Product::where('slug', 'like', 'ambre-imperial-copy%')->with('variants')->orderBy('id')->get();
        $this->assertSame(['ambre-imperial-copy', 'ambre-imperial-copy-2'], $copies->pluck('slug')->all());
        $this->assertTrue($copies->every(fn ($c) => $c->status === 'draft' && $c->variants->sum('stock') === 0 && $c->legacy_id === null));
        $this->assertSame('MB-AB-050-C1', $copies[0]->variants[0]->sku);
    }

    public function test_deleting_a_product_keeps_order_history(): void
    {
        $product = Product::where('slug', 'ambre-imperial')->firstOrFail();

        $this->actingAs($this->admin())->delete("/admin/products/{$product->id}")->assertRedirect('/admin/products');

        $this->assertSoftDeleted($product);
        $item = OrderItem::where('sku', 'MB-AB-100')->firstOrFail();
        $this->assertSame('Ambre Impérial', $item->product_name);
        $this->assertSame('28500.00', $item->unit_price);
        $this->get('/')->assertInertia(fn (Assert $page) => $page->has('catalog.products', 5));
    }

    public function test_collections_crud_and_assignment_never_deletes_products(): void
    {
        $admin = $this->admin();
        $ids = Product::whereIn('slug', ['ambre-imperial', 'oud-celeste'])->pluck('id')->map(fn ($id) => (string) $id)->all();
        $collectionPayload = [
            'name' => 'Nuit Blanche', 'slug' => 'nuit-blanche', 'subtitle' => 'Nocturnal resins',
            'description' => 'Smoky resins and night-blooming florals.', 'editorialStory' => 'Composed for evenings that never end.',
            'heroImage' => '/images/campaign-maceration.jpg', 'accentTone' => '#23382F', 'featured' => true,
            'sortOrder' => 5, 'status' => 'published', 'assignedProductIds' => $ids,
        ];

        $this->actingAs($admin)->post('/admin/collections', $collectionPayload)->assertSessionHasNoErrors();
        $collection = Collection::where('slug', 'nuit-blanche')->firstOrFail();
        $this->assertEqualsCanonicalizing($ids, $collection->products()->pluck('id')->map(fn ($id) => (string) $id)->all());

        // Unassign one product.
        $this->put("/admin/collections/{$collection->id}", ['assignedProductIds' => [$ids[0]]] + $collectionPayload)->assertSessionHasNoErrors();
        $this->assertSame(1, $collection->products()->count());
        $this->assertNull(Product::find($ids[1])->collection_id);

        // Delete the collection: products survive, unassigned.
        $this->delete("/admin/collections/{$collection->id}")->assertRedirect('/admin/collections');
        $this->assertSame(6, Product::count());
        $this->assertNull(Product::find($ids[0])->collection_id);
    }

    public function test_collection_validation_mirrors_the_editor(): void
    {
        $this->actingAs($this->admin())->post('/admin/collections', [
            'name' => 'X', 'slug' => 'l-art-botanique', 'accentTone' => 'gold', 'sortOrder' => 0,
            'status' => 'published', 'description' => 'short', 'assignedProductIds' => ['999999'],
        ])->assertSessionHasErrors(['name', 'slug', 'accentTone', 'sortOrder', 'subtitle', 'description', 'editorialStory', 'heroImage', 'assignedProductIds.0']);
    }

    public function test_image_upload_is_validated_reencoded_and_admin_only(): void
    {
        Storage::fake('public');
        $file = UploadedFile::fake()->image('flacon.jpg', 1200, 1600);

        $this->actingAs(User::where('role', 'customer')->firstOrFail())
            ->postJson('/admin/uploads/images', ['image' => $file, 'folder' => 'products'])->assertForbidden();

        $response = $this->actingAs($this->admin())
            ->postJson('/admin/uploads/images', ['image' => $file, 'folder' => 'products'])
            ->assertCreated();

        $url = $response->json('url');
        $this->assertMatchesRegularExpression('#^/storage/products/\d{4}/\d{2}/[0-9a-f-]{36}-full-1200\.webp$#', $url);
        $path = substr($url, strlen('/storage/'));
        $stored = Storage::disk('public')->get($path);
        $this->assertSame('image/webp', getimagesizefromstring($stored)['mime']);
        $this->assertSame([1200, 1600], array_slice(getimagesizefromstring($stored), 0, 2));
        // Responsive siblings for srcset (audit D2): only widths below the original's.
        $base = substr($path, 0, -strlen('-full-1200.webp'));
        foreach ([480 => 640, 960 => 1280] as $w => $h) {
            $variant = getimagesizefromstring(Storage::disk('public')->get("{$base}-{$w}.webp"));
            $this->assertSame(['image/webp', $w, $h], [$variant['mime'], $variant[0], $variant[1]], "{$w}w");
        }
        Storage::disk('public')->assertMissing("{$base}-1600.webp");

        $this->postJson('/admin/uploads/images', ['image' => UploadedFile::fake()->create('x.php', 10, 'application/x-php'), 'folder' => 'products'])
            ->assertUnprocessable();
        $this->postJson('/admin/uploads/images', ['image' => UploadedFile::fake()->image('tiny.png', 50, 50), 'folder' => 'products'])
            ->assertUnprocessable();
        $this->postJson('/admin/uploads/images', ['image' => $file, 'folder' => '../../etc'])->assertUnprocessable();
    }

    public function test_catalogue_cache_is_invalidated_on_changes(): void
    {
        $this->get('/'); // warm cache
        Product::where('slug', 'ambre-imperial')->firstOrFail()->update(['name' => 'Ambre Impérial II']);

        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('catalog.products', fn ($ps) => collect($ps)->contains('name', 'Ambre Impérial II')));
    }
}
