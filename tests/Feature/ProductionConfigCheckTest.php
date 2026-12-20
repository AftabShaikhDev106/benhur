<?php

namespace Tests\Feature;

use Tests\TestCase;

/** Audit H6: development defaults are caught before a production deploy. */
class ProductionConfigCheckTest extends TestCase
{
    private function production(array $overrides = []): void
    {
        config(array_merge([
            'app.env' => 'production',
            'app.debug' => false,
            'app.url' => 'https://maison.example.in',
            'app.force_https' => true,
            'session.secure' => true,
            'session.driver' => 'database',
            'cache.default' => 'database',
            'mail.default' => 'smtp',
            'mail.from.address' => 'concierge@maison.example.in',
            'queue.default' => 'database',
            'logging.default' => 'stack',
            'logging.channels.stack.channels' => ['single'],
            'logging.channels.single.level' => 'warning',
            'trustedproxy.proxies' => '10.0.0.0/8',
            'storefront.checkout_enabled' => false,
            'security.csp_mode' => 'enforce',
        ], $overrides));
    }

    public function test_production_values_pass(): void
    {
        $this->production();
        $this->artisan('benhur:check-production-config')
            ->expectsOutputToContain('Production configuration OK.')
            ->assertExitCode(0);
    }

    public function test_development_defaults_fail_and_name_each_setting(): void
    {
        // The testing environment itself: APP_ENV=testing, array cache/session, array mail, sync queue.
        config(['app.debug' => true, 'app.url' => 'http://localhost:8000', 'mail.from.address' => 'hello@example.com']);
        $command = $this->artisan('benhur:check-production-config');
        foreach (['APP_ENV', 'APP_DEBUG', 'APP_URL', 'APP_FORCE_HTTPS', 'SESSION_SECURE_COOKIE', 'SESSION_DRIVER', 'CACHE_STORE', 'MAIL_MAILER', 'MAIL_FROM_ADDRESS', 'QUEUE_CONNECTION'] as $setting) {
            $command->expectsOutputToContain($setting);
        }
        $command->expectsOutputToContain('must be fixed')->assertExitCode(1);
    }

    public function test_warnings_alone_do_not_fail(): void
    {
        $this->production(['trustedproxy.proxies' => null, 'logging.channels.single.level' => 'debug']);
        $this->artisan('benhur:check-production-config')
            ->expectsOutputToContain('TRUSTED_PROXIES')
            ->expectsOutputToContain('LOG_LEVEL')
            ->expectsOutputToContain('2 warning(s) to review')
            ->assertExitCode(0);
    }

    public function test_open_checkout_without_payment_is_flagged(): void
    {
        $this->production(['storefront.checkout_enabled' => true]);
        $this->artisan('benhur:check-production-config')
            ->expectsOutputToContain('CHECKOUT_ENABLED')
            ->expectsOutputToContain('unpaid orders')
            ->assertExitCode(0);
    }

    public function test_trusting_every_proxy_is_flagged(): void
    {
        $this->production(['trustedproxy.proxies' => '*']);
        $this->artisan('benhur:check-production-config')
            ->expectsOutputToContain('trusts every caller')
            ->assertExitCode(0);
    }

    public function test_secret_values_are_never_printed(): void
    {
        $this->production(['app.debug' => true, 'database.connections.pgsql.password' => 'sup3r-s3cret-db']);
        $key = (string) config('app.key');
        $this->artisan('benhur:check-production-config')
            ->doesntExpectOutputToContain('sup3r-s3cret-db')
            ->doesntExpectOutputToContain($key)
            ->assertExitCode(1);
    }
}
