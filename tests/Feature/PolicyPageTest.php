<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\PolicyPage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Audit C2 groundwork: owner-written policy pages, hidden until published. */
class PolicyPageTest extends TestCase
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

    public function test_the_fixed_set_starts_empty_and_unpublished(): void
    {
        $this->assertSame(['terms-of-sale', 'privacy-policy', 'shipping', 'returns-and-refunds', 'contact'], PolicyPage::orderBy('id')->pluck('slug')->all());
        $this->assertSame(0, PolicyPage::published()->count());
        $this->assertSame('', PolicyPage::where('slug', 'terms-of-sale')->value('body'), 'no wording is invented');

        $this->get('/policies/terms-of-sale')->assertNotFound()
            ->assertInertia(fn (Assert $page) => $page->component('storefront/PolicyPage')->where('page', null));
        $this->assertStringContainsString('noindex, nofollow', $this->get('/policies/terms-of-sale')->getContent());
        $this->get('/policies/unknown')->assertNotFound();
        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('policies', []));
        $this->assertStringNotContainsString('/policies/', $this->get('/sitemap.xml')->getContent());
    }

    public function test_admin_writes_and_publishes_a_page(): void
    {
        $body = "## Orders\n\nEvery order is confirmed by email.\n\n- Item one\n- Item two";
        $this->actingAs($this->admin())->put('/admin/policies/terms-of-sale', ['title' => 'Terms of Sale', 'body' => $body, 'published' => true])
            ->assertRedirect()->assertSessionHas('success', 'Page saved and published.');

        auth()->logout();
        $this->get('/policies/terms-of-sale')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('storefront/PolicyPage')
            ->where('page.title', 'Terms of Sale')
            ->where('page.body', $body)
            ->where('policies', [['slug' => 'terms-of-sale', 'title' => 'Terms of Sale']]));
        $html = $this->get('/policies/terms-of-sale')->getContent();
        $this->assertStringContainsString('<title inertia>Terms of Sale', $html);
        $this->assertStringContainsString('index, follow', $html);
        $this->assertStringContainsString('/policies/terms-of-sale', $this->get('/sitemap.xml')->getContent());

        $log = AuditLog::where('action', 'policy.updated')->sole();
        $this->assertEquals(['from' => false, 'to' => true], $log->changes['published']);
        $this->assertStringContainsString('characters', $log->changes['body']['to'], 'the audit log records the length, not the whole text');
    }

    public function test_publish_requires_text_and_unpublishing_hides_the_page(): void
    {
        $this->actingAs($this->admin())->put('/admin/policies/privacy-policy', ['title' => 'Privacy Policy', 'body' => '  ', 'published' => true])
            ->assertSessionHasErrors(['body' => 'Write the page before publishing it.']);
        $this->assertFalse(PolicyPage::where('slug', 'privacy-policy')->first()->isPublished());

        $this->put('/admin/policies/privacy-policy', ['title' => 'Privacy Policy', 'body' => 'We protect your data.', 'published' => true])->assertSessionHasNoErrors();
        $first = PolicyPage::where('slug', 'privacy-policy')->first()->published_at;
        $this->travel(1)->days();
        $this->put('/admin/policies/privacy-policy', ['title' => 'Privacy Policy', 'body' => 'We protect your data carefully.', 'published' => true]);
        $this->assertTrue($first->equalTo(PolicyPage::where('slug', 'privacy-policy')->first()->published_at), 'first publication date kept');

        $this->put('/admin/policies/privacy-policy', ['title' => 'Privacy Policy', 'body' => 'Draft', 'published' => false])
            ->assertSessionHas('success', 'Page saved as a draft (not shown to clients).');
        auth()->logout();
        $this->get('/policies/privacy-policy')->assertNotFound();
        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('policies', []));
    }

    public function test_only_admins_can_edit_and_html_is_stored_as_text(): void
    {
        $customer = User::where('role', 'customer')->firstOrFail();
        $this->get('/admin/policies')->assertRedirect('/login?mode=admin');
        $this->actingAs($customer)->get('/admin/policies')->assertForbidden();
        $this->actingAs($customer)->put('/admin/policies/shipping', ['title' => 'x', 'body' => 'y', 'published' => true])->assertForbidden();
        $this->assertFalse(PolicyPage::where('slug', 'shipping')->first()->isPublished());

        $this->actingAs($this->admin())->get('/admin/policies')->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminPoliciesPage')->has('pages', 5)->where('pages.0.published', false));
        $this->get('/admin/policies/shipping')->assertInertia(fn (Assert $page) => $page->component('admin/AdminPolicyEditorPage')->where('page.slug', 'shipping'));
        $this->get('/admin/policies/nope')->assertNotFound();

        $this->put('/admin/policies/shipping', ['title' => 'Shipping', 'body' => '<script>alert(1)</script>', 'published' => true]);
        // Stored verbatim as text; the page renders it through React, which escapes it.
        $this->assertSame('<script>alert(1)</script>', PolicyPage::where('slug', 'shipping')->value('body'));
        $this->assertStringNotContainsString('<script>alert(1)</script>', $this->get('/policies/shipping')->getContent());
    }
}
