<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Receives browser CSP violation reports (TD-057) and logs a short, bounded
 * summary at warning level. No body is stored; query strings are dropped from
 * URLs so tokens in links never reach the log.
 */
class CspReportController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $raw = (string) $request->getContent();
        if (strlen($raw) <= 16384) {
            $report = json_decode($raw, true)['csp-report'] ?? null;
            if (is_array($report)) {
                $clean = fn ($v) => Str::limit(strtok((string) $v, '?#') ?: '', 200, '');
                Log::warning('CSP violation', [
                    'directive' => Str::limit((string) ($report['effective-directive'] ?? $report['violated-directive'] ?? ''), 60, ''),
                    'blocked' => $clean($report['blocked-uri'] ?? ''),
                    'page' => $clean($report['document-uri'] ?? ''),
                    'source' => $clean($report['source-file'] ?? ''),
                    'line' => (int) ($report['line-number'] ?? 0),
                ]);
            }
        }

        return response()->noContent();
    }
}
