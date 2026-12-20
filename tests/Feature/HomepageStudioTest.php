<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\HomepageRevision;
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

    public function test_each_publish_is_kept_and_an_earlier_version_can_be_loaded_and_republished(): void
    {
        $original = $this->document();
        $doc = $original;
        $doc['hero']['heading'] = 'First change';
        $this->actingAs($this->admin())->put('/admin/homepage', $doc)->assertSessionHasNoErrors();
        $doc['hero']['heading'] = 'Second change';
        $this->put('/admin/homepage', $doc)->assertSessionHasNoErrors();

        // Baseline (the pre-history document) + one revision per publish, newest first.
        $this->assertSame(3, HomepageRevision::count());
        $baseline = HomepageRevision::where('label', 'Before revision history')->sole();
        $this->assertSame($original['hero']['heading'], $baseline->document['hero']['heading']);

        $this->get('/admin/homepage')->assertInertia(fn (Assert $page) => $page
            ->has('revisions', 3)
            ->where('revisions.0.publishedBy', fn ($name) => $name !== null)
            ->missing('loadedRevision')); // optional prop: only on request

        $first = HomepageRevision::where('document->hero->heading', 'First change')->sole();
        $this->withHeaders([
            'X-Inertia' => 'true',
            'X-Inertia-Version' => (string) app(HandleInertiaRequests::class)->version(request()),
            'X-Inertia-Partial-Component' => 'admin/AdminHomepageStudioPage',
            'X-Inertia-Partial-Data' => 'loadedRevision',
        ])->get('/admin/homepage?revision='.$first->id)->assertOk()
            ->assertJsonPath('props.loadedRevision.document.hero.heading', 'First change');
        $this->assertSame('Second change', $this->document()['hero']['heading'], 'loading changes nothing until published');

        // Restoring = publishing that document through the normal validation.
        $this->flushHeaders()->put('/admin/homepage', $first->document)->assertSessionHasNoErrors();
        $this->assertSame('First change', $this->document()['hero']['heading']);
        $this->assertSame(4, HomepageRevision::count());
    }

    public function test_history_keeps_the_newest_fifty_and_is_admin_only(): void
    {
        $doc = $this->document();
        $this->actingAs($this->admin());
        for ($i = 1; $i <= HomepageRevision::KEEP + 3; $i++) {
            $doc['hero']['heading'] = "Version {$i}";
            $this->put('/admin/homepage', $doc);
        }
        $this->assertSame(HomepageRevision::KEEP, HomepageRevision::count());
        $this->assertSame('Version '.(HomepageRevision::KEEP + 3), HomepageRevision::orderByDesc('id')->first()->document['hero']['heading']);

        $customer = User::where('role', 'customer')->firstOrFail();
        $this->actingAs($customer)->get('/admin/homepage?revision=1')->assertForbidden();
    }
}
