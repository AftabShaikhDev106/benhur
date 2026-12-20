<?php

namespace App\Support;

use Illuminate\Support\Facades\Vite;

/**
 * Content-Security-Policy for every response (audit S5, TD-057).
 *
 * Scripts: only this origin and the per-request nonce Laravel adds to the
 * Vite tags. Styles allow inline attributes because React/Framer Motion set
 * `style=""` (low risk; no inline <style> needed). Images allow https: since
 * homepage/catalogue fields accept external https image URLs. A future payment
 * gateway's script/frame origins go into PAYMENT_ORIGINS-style additions here.
 */
final class ContentSecurityPolicy
{
    public static function mode(): string
    {
        return in_array(config('security.csp_mode'), ['enforce', 'report', 'off'], true) ? config('security.csp_mode') : 'report';
    }

    public static function header(): ?string
    {
        return match (self::mode()) {
            'enforce' => 'Content-Security-Policy',
            'report' => 'Content-Security-Policy-Report-Only',
            default => null,
        };
    }

    public static function policy(string $nonce): string
    {
        $script = ["'self'", "'nonce-{$nonce}'"];
        $connect = ["'self'"];
        if (Vite::isRunningHot()) { // local `npm run dev` only
            $hot = rtrim((string) file_get_contents(Vite::hotFile()));
            $script[] = $hot;
            $connect[] = $hot;
            $connect[] = preg_replace('#^http#', 'ws', $hot);
        }

        return implode('; ', [
            "default-src 'self'",
            'script-src '.implode(' ', $script),
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob: https:",
            "font-src 'self' data:",
            'connect-src '.implode(' ', $connect),
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'self'",
            'report-uri '.route('csp.report', [], false),
        ]);
    }
}
