<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SecurityHeadersTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_baseline_headers_on_storefront_pages(): void
    {
        $response = $this->get('/');
        $response->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        $this->assertStringContainsString('camera=()', $response->headers->get('Permissions-Policy'));
        $this->assertStringNotContainsString('no-store', (string) $response->headers->get('Cache-Control'));
        // HSTS only over HTTPS in production.
        $response->assertHeaderMissing('Strict-Transport-Security');
    }

    public function test_private_pages_are_not_cacheable(): void
    {
        $admin = User::where('role', 'admin')->firstOrFail();
        $customer = User::where('role', 'customer')->firstOrFail();

        $this->assertStringContainsString('no-store', $this->actingAs($admin)->get('/admin')->headers->get('Cache-Control'));
        $this->assertStringContainsString('no-store', $this->actingAs($customer)->get('/account')->headers->get('Cache-Control'));
        // Redirects and errors from private areas carry the headers too.
        auth()->logout();
        $guest = $this->get('/admin/orders');
        $guest->assertRedirect('/login?mode=admin')->assertHeader('X-Frame-Options', 'SAMEORIGIN');
        $this->assertStringContainsString('no-store', $guest->headers->get('Cache-Control'));
        $this->get('/admin/../nowhere-'.uniqid())->assertHeader('X-Content-Type-Options', 'nosniff');
    }

    public function test_sensitive_user_fields_never_reach_page_props(): void
    {
        $customer = User::where('role', 'customer')->firstOrFail();
        $html = $this->actingAs($customer)->get('/account')->getContent();
        foreach (['"password":', '"remember_token"', '"password_hash"', $customer->getAuthPassword()] as $needle) {
            if ($needle) {
                $this->assertStringNotContainsString($needle, html_entity_decode($html), "{$needle} leaked");
            }
        }
    }
}
