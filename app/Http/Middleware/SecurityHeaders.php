<?php

namespace App\Http\Middleware;

use App\Support\ContentSecurityPolicy;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

/**
 * Baseline browser hardening for every web response (TD-042), including the
 * nonce-based Content-Security-Policy (TD-057, report-only unless CSP_MODE=enforce).
 */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $csp = ContentSecurityPolicy::header();
        if ($csp) {
            Vite::useCspNonce(); // before the view renders: @vite tags get the nonce
        }

        $response = $next($request);

        $headers = $response->headers;
        $headers->set('X-Content-Type-Options', 'nosniff');
        $headers->set('X-Frame-Options', 'SAMEORIGIN');
        $headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), usb=(), interest-cohort=()');
        $headers->set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
        if ($csp) {
            $headers->set($csp, ContentSecurityPolicy::policy(Vite::cspNonce()));
        }

        if ($request->isSecure() && app()->isProduction()) {
            $headers->set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        }

        if ($request->is('admin', 'admin/*', 'account', 'account/*', 'checkout', 'checkout/*')) {
            // Personal and order data must not be kept by shared caches or the back/forward cache of a shared device.
            $headers->set('Cache-Control', 'no-store, private');
        }

        return $response;
    }
}
