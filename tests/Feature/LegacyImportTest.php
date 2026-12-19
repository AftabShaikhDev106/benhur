<?php

namespace Tests\Feature;

use App\Actions\Legacy\ImportLegacyStorefrontData;
use App\Models\Collection;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class LegacyImportTest extends TestCase
{
    use RefreshDatabase;

    private function fixture(): array
    {
        return json_decode(file_get_contents(database_path('seeders/data/phase1.json')), true);
    }

    public function test_phase1_dataset_imports_completely(): void
    {
        $report = app(ImportLegacyStorefrontData::class)->handle($this->fixture());

        $this->assertSame([], $report['skipped']);
        $this->assertSame(4, Collection::count());
        $this->assertSame(6, Product::count());
        $this->assertSame(13, ProductVariant::count());
        $this->assertSame(3, User::where('role', 'customer')->count());
        $this->assertSame(3, Order::count());
        $this->assertTrue(Setting::query()->whereIn('key', ['store', 'homepage'])->count() === 2);

        $ambre = Product::where('slug', 'ambre-imperial')->with('variants', 'collection')->firstOrFail();
        $this->assertSame('Archives 1924', $ambre->collection->name);
        $this->assertSame(['50 ml', '100 ml', '200 ml'], $ambre->variants->pluck('volume')->all());
        $this->assertSame('19500.00', $ambre->variants->first()->price);
    }

    public function test_homepage_curated_rows_are_remapped_to_database_ids(): void
    {
        app(ImportLegacyStorefrontData::class)->handle($this->fixture());

        $homepage = Setting::getValue('homepage');
        $ambreId = (string) Product::where('legacy_id', 'prod-ambre-imperial')->value('id');
        $this->assertContains($ambreId, $homepage['featuredProductIds']);
        $this->assertNotContains('prod-ambre-imperial', $homepage['bestsellerProductIds']);
        $this->assertSame(count($this->fixture()['homepage']['featuredProductIds']), count($homepage['featuredProductIds']));
    }

    public function test_import_is_idempotent(): void
    {
        $import = app(ImportLegacyStorefrontData::class);
        $import->handle($this->fixture());
        $second = $import->handle($this->fixture());

        $this->assertSame(6, Product::count());
        $this->assertSame(13, ProductVariant::count());
        $this->assertSame(3, Order::count());
        $this->assertSame(4, OrderItem::count());
        $this->assertArrayNotHasKey('product', $second['created']);
        $this->assertSame(6, $second['updated']['product']);
    }

    public function test_historical_order_snapshot_and_timestamps_are_preserved(): void
    {
        app(ImportLegacyStorefrontData::class)->handle($this->fixture());

        $order = Order::where('order_number', 'MB-2026-0841')->with('items')->firstOrFail();
        $this->assertSame('46440.00', $order->total);
        $this->assertSame('3440.00', $order->tax);
        $this->assertSame('Delivered', $order->status);
        $this->assertSame('2026-11-12 15:20:00', $order->created_at->utc()->format('Y-m-d H:i:s'));
        $this->assertSame('camille.laurent@example.com', $order->user->email);
        $this->assertEqualsCanonicalizing(['MB-AB-100', 'MB-NO-050'], $order->items->pluck('sku')->all());
        $this->assertTrue($order->items->every(fn ($i) => $i->product_variant_id !== null));
    }

    public function test_reseeding_does_not_overwrite_admin_edited_settings(): void
    {
        $import = app(ImportLegacyStorefrontData::class);
        $import->handle($this->fixture());
        Setting::putValue('store', ['brandName' => 'Edited']);

        $report = $import->handle($this->fixture());

        $this->assertSame('Edited', Setting::getValue('store')['brandName']);
        $this->assertNotEmpty(array_filter($report['warnings'], fn ($w) => str_contains($w, "setting 'store'")));
    }

    public function test_invalid_records_are_reported_not_silently_dropped(): void
    {
        $data = ['products' => [['id' => 'broken', 'name' => '', 'slug' => 'x', 'sku' => 'X', 'variants' => []]]];

        $report = app(ImportLegacyStorefrontData::class)->handle($data);

        $this->assertCount(1, $report['skipped']);
        $this->assertStringContainsString('product broken', $report['skipped'][0]);
        $this->assertSame(0, Product::count());
    }

    public function test_variantless_products_get_a_standard_variant(): void
    {
        $product = $this->fixture()['products'][0];
        $product['id'] = 'solo';
        $product['slug'] = 'solo';
        $product['sku'] = 'MB-SOLO';
        $product['variants'] = [];
        $product['regularPrice'] = 9900;
        $product['stockQuantity'] = 4;

        $report = app(ImportLegacyStorefrontData::class)->handle(['products' => [$product]]);

        $variant = Product::where('slug', 'solo')->firstOrFail()->variants()->sole();
        $this->assertSame(['Standard', 'MB-SOLO', '9900.00', 4], [$variant->volume, $variant->sku, $variant->price, $variant->stock]);
        $this->assertNotEmpty($report['warnings']);
    }

    public function test_data_url_images_are_moved_to_file_storage(): void
    {
        Storage::fake('public');
        $png = base64_encode(file_get_contents(base_path('tests/fixtures/pixel.png')));
        $product = $this->fixture()['products'][0];
        $product['mainImage'] = "data:image/png;base64,{$png}";
        $product['additionalImages'] = ["data:image/png;base64,{$png}", 'data:image/png;base64,not-an-image'];

        $report = app(ImportLegacyStorefrontData::class)->handle(['products' => [$product]]);

        $stored = Product::firstOrFail();
        $this->assertStringStartsWith('/storage/legacy/products/', $stored->main_image);
        $this->assertCount(1, $stored->additional_images, 'invalid image dropped from list');
        $this->assertSame($stored->main_image, $stored->additional_images[0], 'identical bytes are stored once');
        $this->assertCount(1, Storage::disk('public')->allFiles('legacy/products'));
        $this->assertNotEmpty(array_filter($report['warnings'], fn ($w) => str_contains($w, 'invalid Data URL')));
    }

    public function test_command_imports_a_raw_local_storage_dump_and_supports_dry_run(): void
    {
        Storage::fake('local');
        $fixture = $this->fixture();
        $dump = [
            'maison_benhur_v2_collections' => json_encode($fixture['collections']),
            'maison_benhur_v2_products' => json_encode($fixture['products']),
            'maison_benhur_v2_cart' => '[]',
        ];
        $path = tempnam(sys_get_temp_dir(), 'mb').'.json';
        file_put_contents($path, json_encode($dump));

        $this->artisan('benhur:import-legacy', ['path' => $path, '--dry-run' => true])->assertSuccessful();
        $this->assertSame(0, Product::count());

        $this->artisan('benhur:import-legacy', ['path' => $path])->assertSuccessful();
        $this->assertSame(6, Product::count());
        $this->assertCount(2, Storage::disk('local')->allFiles('legacy-backups'));
    }
}
