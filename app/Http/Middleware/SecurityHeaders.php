<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Baseline browser hardening for every web response (TD-042). A Content
 * Security Policy is deliberately not set yet: the Vite dev server, inline
 * Inertia page data and a future payment provider's scripts/frames need to be
 * known first, and a wrong CSP silently breaks checkout.
 */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        $headers = $response->headers;
        $headers->set('X-Content-Type-Options', 'nosniff');
        $headers->set('X-Frame-Options', 'SAMEORIGIN');
        $headers->set('Referrer-Policy', 'strict-origin-when-cross-origin');
        $headers->set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), usb=(), interest-cohort=()');
        $headers->set('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');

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
