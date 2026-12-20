<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Log;
use Tests\TestCase;

/** Audit S5 / TD-057: nonce-based CSP, report-only by default, and the report endpoint. */
class ContentSecurityPolicyTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_report_only_by_default_with_a_fresh_nonce_per_response(): void
    {
        $first = $this->get('/');
        $first->assertHeaderMissing('Content-Security-Policy');
        $policy = $first->headers->get('Content-Security-Policy-Report-Only');
        $this->assertNotNull($policy);
        foreach (["default-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'self'", 'report-uri /csp-report'] as $directive) {
            $this->assertStringContainsString($directive, $policy);
        }
        $this->assertStringNotContainsString('unsafe-eval', $policy);
        $this->assertMatchesRegularExpression("/script-src 'self' 'nonce-[A-Za-z0-9]{40}'/", $policy);

        // Each response gets its own nonce (SecurityHeaders calls Vite::useCspNonce() per request).
        $second = $this->get('/fragrances')->headers->get('Content-Security-Policy-Report-Only');
        preg_match('/nonce-([A-Za-z0-9]+)/', $policy, $a);
        preg_match('/nonce-([A-Za-z0-9]+)/', $second, $b);
        $this->assertNotSame($a[1], $b[1]);
    }

    public function test_enforce_and_off_modes(): void
    {
        config(['security.csp_mode' => 'enforce']);
        $this->get('/')->assertHeader('Content-Security-Policy')->assertHeaderMissing('Content-Security-Policy-Report-Only');
        config(['security.csp_mode' => 'off']);
        $this->get('/')->assertHeaderMissing('Content-Security-Policy')->assertHeaderMissing('Content-Security-Policy-Report-Only');
        config(['security.csp_mode' => 'nonsense']); // unknown value falls back to report-only, never to off
        $this->get('/')->assertHeader('Content-Security-Policy-Report-Only');
    }

    public function test_redirects_and_errors_carry_the_policy_too(): void
    {
        $this->get('/admin')->assertRedirect()->assertHeader('Content-Security-Policy-Report-Only');
        $this->get('/fragrances/does-not-exist')->assertNotFound()->assertHeader('Content-Security-Policy-Report-Only');
    }

    public function test_report_endpoint_logs_a_sanitised_summary_without_csrf(): void
    {
        Log::shouldReceive('warning')->once()->withArgs(function ($message, $context) {
            return $message === 'CSP violation'
                && $context['directive'] === 'script-src'
                && $context['blocked'] === 'https://evil.example/x.js'          // query string dropped
                && $context['page'] === 'http://localhost/reset-password/abc' // token in query dropped
                && $context['line'] === 3;
        });
        $report = ['csp-report' => [
            'effective-directive' => 'script-src', 'blocked-uri' => 'https://evil.example/x.js?token=secret',
            'document-uri' => 'http://localhost/reset-password/abc?email=a@b.c', 'line-number' => 3,
        ]];
        $this->call('POST', '/csp-report', [], [], [], ['CONTENT_TYPE' => 'application/csp-report'], json_encode($report))->assertNoContent();
    }

    public function test_report_endpoint_ignores_garbage_and_oversized_bodies_and_is_throttled(): void
    {
        Log::shouldReceive('warning')->never();
        $this->call('POST', '/csp-report', [], [], [], ['CONTENT_TYPE' => 'application/csp-report'], 'not json')->assertNoContent();
        $this->call('POST', '/csp-report', [], [], [], ['CONTENT_TYPE' => 'application/csp-report'], json_encode(['csp-report' => ['blocked-uri' => str_repeat('a', 20000)]]))->assertNoContent();
        for ($i = 0; $i < 28; $i++) {
            $this->call('POST', '/csp-report', [], [], [], [], '{}');
        }
        $this->call('POST', '/csp-report', [], [], [], [], '{}')->assertStatus(429);
    }
}
