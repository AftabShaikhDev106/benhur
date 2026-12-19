<?php

namespace Tests\Feature;

use App\Providers\AppServiceProvider;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\URL;
use Tests\TestCase;

/** Audit H1: proxy trust and https URL generation are configurable and off by default. */
class TrustedProxyTest extends TestCase
{
    private const FORWARDED = [
        'X-Forwarded-Proto' => 'https',
        'X-Forwarded-For' => '203.0.113.9',
        'X-Forwarded-Host' => 'shop.example.test',
        'X-Forwarded-Port' => '443',
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Route::get('/__proxy-probe', fn (Request $request) => [
            'secure' => $request->isSecure(),
            'ip' => $request->ip(),
            'url' => url('/fragrances'),
        ]);
    }

    private function probe(): array
    {
        return $this->withServerVariables(['REMOTE_ADDR' => '10.1.2.3'])
            ->withHeaders(self::FORWARDED)
            ->get('/__proxy-probe')->assertOk()->json();
    }

    public function test_forwarded_headers_are_ignored_by_default(): void
    {
        config(['trustedproxy.proxies' => null]);
        $probe = $this->probe();

        $this->assertFalse($probe['secure']);
        $this->assertSame('10.1.2.3', $probe['ip'], 'a client must not be able to spoof its IP');
        $this->assertStringStartsWith('http://', $probe['url']);
    }

    public function test_configured_proxy_range_is_trusted(): void
    {
        config(['trustedproxy.proxies' => '10.0.0.0/8, 192.168.0.1']);
        $probe = $this->probe();

        $this->assertTrue($probe['secure']);
        $this->assertSame('203.0.113.9', $probe['ip']);
        $this->assertSame('https://shop.example.test/fragrances', $probe['url']);
    }

    public function test_proxy_outside_the_configured_range_is_not_trusted(): void
    {
        config(['trustedproxy.proxies' => '192.168.0.0/16']);
        $probe = $this->probe();

        $this->assertFalse($probe['secure']);
        $this->assertSame('10.1.2.3', $probe['ip']);
    }

    public function test_hsts_is_sent_in_production_behind_a_trusted_tls_proxy(): void
    {
        config(['trustedproxy.proxies' => '10.0.0.0/8']);
        $this->app['env'] = 'production';

        $this->withServerVariables(['REMOTE_ADDR' => '10.1.2.3'])->withHeaders(self::FORWARDED)
            ->get('/__proxy-probe')
            ->assertHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    public function test_force_https_generates_secure_urls(): void
    {
        $this->assertFalse(config('app.force_https'), 'off by default (local development is http)');

        config(['app.force_https' => true]);
        $this->app->getProvider(AppServiceProvider::class)->boot();
        $this->assertStringStartsWith('https://', url('/fragrances'));
        $this->assertStringStartsWith('https://', route('fragrances.index'));

        URL::forceScheme(null);
    }

    public function test_forced_https_ignores_a_forwarded_host(): void
    {
        // Even through a trusted proxy, links (e.g. password reset) use APP_URL's host.
        config(['trustedproxy.proxies' => '*', 'app.force_https' => true, 'app.url' => 'https://maison.example.in']);
        $this->app->getProvider(AppServiceProvider::class)->boot();

        $probe = $this->withServerVariables(['REMOTE_ADDR' => '10.1.2.3'])
            ->withHeaders(['X-Forwarded-Host' => 'evil.example', 'X-Forwarded-Proto' => 'https'])
            ->get('/__proxy-probe')->json();
        $this->assertSame('https://maison.example.in/fragrances', $probe['url']);

        URL::forceRootUrl(null);
        URL::forceScheme(null);
    }
}
