<?php

namespace Tests\Feature;

use App\Models\Collection;
use App\Models\Product;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class SeoTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_product_page_html_carries_its_own_metadata(): void
    {
        $product = Product::published()->where('slug', 'oud-celeste')->firstOrFail();
        $html = $this->get('/fragrances/oud-celeste?utm_source=x')->assertOk()->getContent();

        $this->assertStringContainsString('<title inertia>'.e($product->name).' — MAISON BENHUR</title>', $html);
        $this->assertStringContainsString('content="'.e($product->short_description).'" inertia="description"', $html);
        $this->assertStringContainsString('<link rel="canonical" href="'.url('/fragrances/oud-celeste').'" inertia="canonical"', $html);
        $this->assertStringContainsString('content="product" inertia="og:type"', $html);
        $this->assertStringContainsString('content="index, follow" inertia="robots"', $html);
        $this->assertDoesNotMatchRegularExpression('/rel="canonical" href="[^"]*utm_source/', $html, 'canonical drops the query string');
    }

    public function test_seo_prop_matches_for_client_visits_and_escapes(): void
    {
        $product = Product::where('slug', 'oud-celeste')->firstOrFail();
        $product->update(['short_description' => 'Oud "noir" <script>alert(1)</script>']);
        $html = $this->get('/fragrances/oud-celeste')->getContent();
        $this->assertStringNotContainsString('<script>alert(1)</script>', $html);

        $this->get('/collections')->assertInertia(fn (Assert $page) => $page
            ->where('seo.fullTitle', 'Collections — MAISON BENHUR')->where('seo.robots', 'index, follow'));
        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->where('seo.fullTitle', 'MAISON BENHUR — Haute Parfumerie · Paris & Grasse'));
    }

    public function test_private_drafts_and_missing_pages_are_noindex(): void
    {
        $this->get('/cart')->assertInertia(fn (Assert $page) => $page->where('seo.robots', 'noindex, nofollow'));
        $this->get('/login')->assertInertia(fn (Assert $page) => $page->where('seo.robots', 'noindex, nofollow'));
        $admin = User::where('role', 'admin')->firstOrFail();
        $this->actingAs($admin)->get('/admin')->assertInertia(fn (Assert $page) => $page->where('seo.robots', 'noindex, nofollow'));
        auth()->logout();

        Product::where('slug', 'oud-celeste')->update(['status' => 'draft']);
        $this->get('/fragrances/oud-celeste')->assertInertia(fn (Assert $page) => $page
            ->where('seo.title', 'Fragrance not found')->where('seo.robots', 'noindex, nofollow'));
        $this->get('/fragrances/no-such-thing')->assertNotFound()
            ->assertInertia(fn (Assert $page) => $page->component('storefront/ProductDetailPage')->where('seo.robots', 'noindex, nofollow'));
        $this->get('/fragrances/oud-celeste')->assertNotFound(); // draft
        $this->get('/collections/no-such-collection')->assertNotFound()
            ->assertInertia(fn (Assert $page) => $page->component('storefront/CollectionDetailPage'));
        $this->get('/fragrances/ambre-imperial')->assertOk();
        $this->get('/collections/jardin-de-grasse')->assertOk();
    }

    public function test_sitemap_lists_only_published_pages_and_robots_points_to_it(): void
    {
        Product::where('slug', 'oud-celeste')->update(['status' => 'draft']);
        $published = Product::published()->count();
        $collections = Collection::published()->count();

        $xml = $this->get('/sitemap.xml')->assertOk()->assertHeader('Content-Type', 'application/xml; charset=UTF-8')->getContent();
        $doc = simplexml_load_string($xml);
        $this->assertNotFalse($doc);
        $this->assertCount(3 + $collections + $published, $doc->url);
        $this->assertStringNotContainsString('/fragrances/oud-celeste', $xml);
        $this->assertStringContainsString(url('/fragrances/'.Product::published()->value('slug')), $xml);

        $robots = $this->get('/robots.txt')->assertOk()->getContent();
        $this->assertStringContainsString('Disallow: /admin', $robots);
        $this->assertStringContainsString('Disallow: /checkout', $robots);
        $this->assertStringContainsString('Sitemap: '.url('/sitemap.xml'), $robots);
    }
}
