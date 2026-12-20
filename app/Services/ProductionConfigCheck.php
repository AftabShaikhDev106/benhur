<?php

namespace App\Services;

/**
 * Read-only check of the *loaded* configuration against the production values
 * in DEPLOYMENT_RUNBOOK.md §2 (audit H6). Run it on the server after
 * `config:cache` and before opening the site.
 *
 * Reports names and non-secret facts only — never a key, password or DSN.
 * "error" = unsafe or broken in production; "warning" = needs a conscious
 * decision for the chosen host.
 */
class ProductionConfigCheck
{
    /** @return list<array{level: 'error'|'warning', setting: string, detail: string}> */
    public function run(): array
    {
        $issues = [];
        $add = function (string $level, string $setting, string $detail) use (&$issues) {
            $issues[] = ['level' => $level, 'setting' => $setting, 'detail' => $detail];
        };

        if (config('app.env') !== 'production') {
            $add('error', 'APP_ENV', 'is "'.config('app.env').'"; must be "production" (enables HSTS, hides demo seeding).');
        }
        if (config('app.debug')) {
            $add('error', 'APP_DEBUG', 'is on; stack traces and configuration would be shown to visitors.');
        }
        if (blank(config('app.key'))) {
            $add('error', 'APP_KEY', 'is empty; sessions, signed links and encrypted queue payloads cannot work.');
        }
        if (! str_starts_with((string) config('app.url'), 'https://')) {
            $add('error', 'APP_URL', 'does not start with https://; email and signed links would be insecure.');
        }
        if (! config('app.force_https')) {
            $add('error', 'APP_FORCE_HTTPS', 'is off; behind a TLS proxy, asset and form URLs could be generated as http://.');
        }
        if (config('session.secure') !== true) {
            $add('error', 'SESSION_SECURE_COOKIE', 'is not true; the session cookie could be sent over plain http.');
        }
        if (in_array(config('session.driver'), ['array', 'cookie'], true)) {
            $add('error', 'SESSION_DRIVER', 'is "'.config('session.driver').'"; use database (or redis).');
        }
        if (config('cache.default') === 'array') {
            $add('error', 'CACHE_STORE', 'is "array"; throttles and job locks would not persist between requests.');
        }
        if (in_array(config('mail.default'), ['log', 'array'], true)) {
            $add('error', 'MAIL_MAILER', 'is "'.config('mail.default').'"; password reset, order confirmations and newsletter confirmations would not be delivered.');
        }
        $from = (string) config('mail.from.address');
        if ($from === '' || str_ends_with(strtolower($from), '@example.com')) {
            $add('error', 'MAIL_FROM_ADDRESS', 'is unset or a placeholder (example.com).');
        }
        if (config('queue.default') === 'sync') {
            $add('warning', 'QUEUE_CONNECTION', 'is "sync"; emails are sent during the customer\'s request. Use database + a supervised queue:work.');
        }
        $channel = config('logging.default');
        $level = config("logging.channels.{$channel}.level")
            ?? config('logging.channels.'.(config("logging.channels.{$channel}.channels")[0] ?? 'single').'.level');
        if ($level === 'debug') {
            $add('warning', 'LOG_LEVEL', 'is "debug"; logs grow quickly and may contain request detail. Use warning or error.');
        }
        if (config('security.csp_mode') !== 'enforce') {
            $add('warning', 'CSP_MODE', 'is "'.config('security.csp_mode').'"; the Content-Security-Policy blocks nothing. Switch to enforce after a clean report-only period (TD-057).');
        }
        if (config('storefront.checkout_enabled')) {
            $add('warning', 'CHECKOUT_ENABLED', 'is on; with no payment gateway, checkout creates unpaid orders that hold stock until cancelled (audit C1). Set false to pause ordering.');
        }
        if (in_array(trim((string) config('trustedproxy.proxies')), ['*', '**'], true)) {
            $add('warning', 'TRUSTED_PROXIES', 'trusts every caller; only safe if PHP is unreachable except through the proxy. Prefer the proxy\'s IP range.');
        }
        if (blank(config('trustedproxy.proxies'))) {
            $add('warning', 'TRUSTED_PROXIES', 'is empty; correct only if PHP receives TLS directly (no load balancer/CDN in front).');
        }

        return $issues;
    }
}
