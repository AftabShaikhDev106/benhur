<?php

namespace Tests\Feature;

use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class HomepageStudioTest extends TestCase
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

    private function document(): array
    {
        return Setting::getValue(Setting::HOMEPAGE);
    }

    public function test_studio_is_admin_only(): void
    {
        $this->get('/admin/homepage')->assertRedirect('/login?mode=admin');
        $customer = User::where('role', 'customer')->firstOrFail();
        $this->actingAs($customer)->get('/admin/homepage')->assertForbidden();
        $doc = $this->document();
        $doc['hero']['heading'] = 'Hijacked';
        $this->actingAs($customer)->put('/admin/homepage', $doc)->assertForbidden();
        $this->assertNotSame('Hijacked', $this->document()['hero']['heading']);
    }

    public function test_studio_page_receives_the_saved_document(): void
    {
        $this->actingAs($this->admin())->get('/admin/homepage')->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminHomepageStudioPage')
            ->where('homepageDocument.hero.heading', $this->document()['hero']['heading'])
            ->has('homepageDocument.sections', 10));
    }

    public function test_admin_edits_reorders_and_toggles_sections_and_the_storefront_renders_them(): void
    {
        $doc = $this->document();
        $doc['hero']['heading'] = '  Nuit de Grasse  ';
        $doc['announcementBar']['enabled'] = false;
        $doc['brandPhilosophy']['pillars'] = [['title' => 'Provenance', 'description' => 'Single-origin harvests.']];
        // Move the newsletter to the top and hide the bestsellers shelf.
        foreach ($doc['sections'] as &$section) {
            if ($section['id'] === 'newsletter') {
                $section['order'] = 1;
            } elseif ($section['order'] < 10) {
                $section['order']++;
            }
            if ($section['id'] === 'bestsellers') {
                $section['enabled'] = false;
            }
        }
        unset($section);
        $published = Product::published()->orderBy('id')->pluck('id')->take(2)->all();
        $doc['featuredProductIds'] = array_map('strval', array_reverse($published));
        $doc['unknownKey'] = 'dropped';

        $this->actingAs($this->admin())->put('/admin/homepage', $doc)->assertSessionHasNoErrors()->assertSessionHas('success');

        $saved = $this->document();
        $this->assertSame('Nuit de Grasse', $saved['hero']['heading']);
        $this->assertFalse($saved['announcementBar']['enabled']);
        $this->assertSame('newsletter', $saved['sections'][0]['id']);
        $this->assertSame(range(1, 10), array_column($saved['sections'], 'order'));
        $this->assertFalse(collect($saved['sections'])->firstWhere('id', 'bestsellers')['enabled']);
        $this->assertSame(array_map('strval', array_reverse($published)), $saved['featuredProductIds']);
        $this->assertArrayNotHasKey('unknownKey', $saved);

        auth()->logout();
        $this->get('/')->assertInertia(fn (Assert $page) => $page
            ->component('storefront/HomePage')
            ->where('homepage.hero.heading', 'Nuit de Grasse')
            ->where('homepage.sections.0.id', 'newsletter')
            ->where('homepage.announcementBar.enabled', false));
    }

    public function test_rejects_unsafe_links_and_images_and_invalid_structure(): void
    {
        $base = $this->document();
        $cases = [
            'hero.ctaHref' => fn (&$d) => $d['hero']['ctaHref'] = 'javascript:alert(1)',
            'editorialCampaign.ctaHref' => fn (&$d) => $d['editorialCampaign']['ctaHref'] = '//evil.example/x',
            'hero.desktopImage' => fn (&$d) => $d['hero']['desktopImage'] = 'data:image/png;base64,AAAA',
            'editorialCampaign.image' => fn (&$d) => $d['editorialCampaign']['image'] = 'http://insecure.example/a.jpg',
            'hero.heading' => fn (&$d) => $d['hero']['heading'] = '',
            'sections' => fn (&$d) => array_pop($d['sections']),
            'sections.1.id' => fn (&$d) => $d['sections'][1]['id'] = $d['sections'][0]['id'],
            'brandPhilosophy.pillars' => fn (&$d) => $d['brandPhilosophy']['pillars'] = [],
        ];
        foreach ($cases as $field => $mutate) {
            $doc = $base;
            $mutate($doc);
            $this->actingAs($this->admin())->put('/admin/homepage', $doc)->assertSessionHasErrors($field);
        }

        $doc = $base;
        $doc['sections'][0]['order'] = $doc['sections'][1]['order'];
        $this->actingAs($this->admin())->put('/admin/homepage', $doc)->assertSessionHasErrors('sections');

        $this->assertEquals($base, $this->document(), 'nothing persisted from invalid submissions');
    }

    public function test_only_published_fragrances_can_be_curated(): void
    {
        $draft = Product::published()->firstOrFail();
        $draft->update(['status' => 'draft']);
        $doc = $this->document();
        $doc['newArrivalProductIds'] = [(string) $draft->id];

        $this->actingAs($this->admin())->put('/admin/homepage', $doc)->assertSessionHasErrors('newArrivalProductIds.0');
        $doc['newArrivalProductIds'] = ['999999'];
        $this->actingAs($this->admin())->put('/admin/homepage', $doc)->assertSessionHasErrors('newArrivalProductIds.0');
    }
}
