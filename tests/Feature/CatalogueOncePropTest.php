<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Services\Catalogue;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Audit D1: the storefront catalogue is sent once and again only when it changes. */
class CatalogueOncePropTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    /** An Inertia (XHR) visit, optionally telling the server which once-props the browser already holds. */
    private function visit(string $url, array $held = []): array
    {
        $this->flushHeaders(); // headers set by an earlier visit() must not carry over
        $headers = [
            'X-Inertia' => 'true',
            'X-Requested-With' => 'XMLHttpRequest',
            'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(request()),
        ];
        if ($held) {
            $headers['X-Inertia-Except-Once-Props'] = implode(',', $held);
        }

        return $this->withHeaders($headers)->get($url)->assertOk()->json();
    }

    private function key(): string
    {
        return 'catalog:'.app(Catalogue::class)->version();
    }

    public function test_first_visit_sends_the_catalogue_with_a_versioned_once_key(): void
    {
        $page = $this->visit('/');
        $this->assertCount(6, $page['props']['catalog']['products']);
        $this->assertSame('catalog', $page['onceProps'][$this->key()]['prop']);
        $this->assertGreaterThan(now()->getTimestampMs(), $page['onceProps'][$this->key()]['expiresAt']);
    }

    public function test_later_visits_skip_the_catalogue_while_it_is_unchanged(): void
    {
        $key = $this->key();
        $page = $this->visit('/fragrances', [$key]);
        $this->assertArrayNotHasKey('catalog', $page['props']);
        $this->assertArrayHasKey($key, $page['onceProps'], 'the browser keeps using its copy');
        $this->assertArrayHasKey('cart', $page['props'], 'other shared props are still sent');
    }

    public function test_any_catalogue_write_changes_the_version_and_resends_it(): void
    {
        $old = $this->key();
        $variant = ProductVariant::orderBy('id')->firstOrFail();
        $variant->update(['stock' => 1]);
        $this->assertNotSame($old, $this->key());

        $page = $this->visit('/fragrances', [$old]);
        $stocks = collect($page['props']['catalog']['products'])->flatMap(fn ($p) => $p['variants']);
        $this->assertSame(1, $stocks->firstWhere('id', (string) $variant->id)['stock'] ?? null);

        $before = $this->key();
        Product::where('slug', 'oud-celeste')->update(['status' => 'draft']); // bulk update: no model event
        Catalogue::flush();
        $this->assertNotSame($before, $this->key());
        $this->assertCount(5, $this->visit('/', [$before])['props']['catalog']['products']);
    }

    public function test_version_moves_only_once_the_write_commits(): void
    {
        $before = $this->key();
        $inside = null;
        DB::transaction(function () use (&$inside) {
            Catalogue::flush();
            // A concurrent request here still sees the old rows: it must keep the old version.
            $inside = $this->key();
        });
        $this->assertSame($before, $inside);
        $this->assertNotSame($inside, $this->key());

        $rolledBack = $this->key();
        try {
            DB::transaction(function () {
                Catalogue::flush();
                throw new \RuntimeException('rollback');
            });
        } catch (\RuntimeException) {
        }
        $this->assertSame($rolledBack, $this->key(), 'a rolled-back write does not invalidate browsers');
    }

    public function test_catalogue_cache_is_keyed_by_version(): void
    {
        $old = app(Catalogue::class)->forStorefront();
        DB::table('products')->where('slug', 'oud-celeste')->update(['name' => 'Raw Update']); // bypasses model events
        $this->assertSame($old, app(Catalogue::class)->forStorefront(), 'cached until flushed');
        Catalogue::flush();
        $this->assertContains('Raw Update', array_column(app(Catalogue::class)->forStorefront()['products'], 'name'));
    }

    public function test_explicit_reload_always_returns_the_catalogue(): void
    {
        $key = $this->key();
        $page = $this->withHeaders([
            'X-Inertia' => 'true',
            'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(request()),
            'X-Inertia-Partial-Component' => 'storefront/HomePage',
            'X-Inertia-Partial-Data' => 'catalog',
            'X-Inertia-Except-Once-Props' => $key,
        ])->get('/')->assertOk()->json();
        $this->assertCount(6, $page['props']['catalog']['products']);
    }

    public function test_admin_catalogue_with_drafts_never_uses_the_kept_storefront_slot(): void
    {
        Product::where('slug', 'oud-celeste')->update(['status' => 'draft']);
        Catalogue::flush();
        $admin = User::where('role', 'admin')->firstOrFail();
        $this->actingAs($admin);

        $atelier = $this->visit('/admin/products', [$this->key()]);
        $this->assertCount(6, $atelier['props']['adminCatalog']['products'], 'always sent, never skipped');
        $this->assertArrayNotHasKey('catalog', $atelier['props']);
        $this->assertArrayNotHasKey('adminCatalog', $atelier['onceProps'] ?? []);

        $storefront = $this->visit('/');
        $this->assertCount(5, $storefront['props']['catalog']['products']);
        $this->assertArrayNotHasKey('adminCatalog', $storefront['props']);
    }
}
