<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Throwable;

/**
 * Provider-neutral operations check (audit D7/H2): is the database reachable,
 * is a queue worker draining jobs, is the scheduler running, have any jobs
 * failed? Read-only. Exposed as `benhur:health`; scheduled every five minutes
 * with --log so problems reach the application log at error level, where any
 * log shipping / error tracker chosen later will pick them up.
 */
class OperationsHealth
{
    public const HEARTBEAT_KEY = 'ops:scheduler-heartbeat';

    /** @return list<array{level: 'error'|'warning', check: string, detail: string}> */
    public function run(int $queueLagMinutes = 10, int $heartbeatMinutes = 5): array
    {
        $issues = [];
        $add = function (string $level, string $check, string $detail) use (&$issues) {
            $issues[] = ['level' => $level, 'check' => $check, 'detail' => $detail];
        };

        try {
            DB::select('select 1');
        } catch (Throwable $e) {
            $add('error', 'database', 'not reachable ('.class_basename($e).').');

            return $issues; // nothing else can be checked
        }

        if (config('queue.default') === 'database') {
            $table = config('queue.connections.database.table', 'jobs');
            $stale = DB::table($table)->whereNull('reserved_at')
                ->where('available_at', '<', now()->subMinutes($queueLagMinutes)->getTimestamp())->count();
            if ($stale > 0) {
                $add('error', 'queue', "{$stale} job(s) waiting more than {$queueLagMinutes} min — is `php artisan queue:work` running? (emails are not being sent)");
            }
        } elseif (config('queue.default') === 'sync') {
            $add('warning', 'queue', 'QUEUE_CONNECTION=sync: jobs run inside web requests; no worker to monitor.');
        }

        $failedTable = config('queue.failed.table', 'failed_jobs');
        $failed = DB::table($failedTable)->count();
        if ($failed > 0) {
            $oldest = DB::table($failedTable)->min('failed_at');
            $add('error', 'failed jobs', "{$failed} failed job(s) since {$oldest}. Inspect with `php artisan queue:failed`; retry with `queue:retry`.");
        }

        $beat = Cache::get(self::HEARTBEAT_KEY);
        if ($beat === null) {
            $add('warning', 'scheduler', 'no heartbeat yet — `php artisan schedule:run` must run every minute (cron or `schedule:work`).');
        } elseif ((int) $beat < now()->subMinutes($heartbeatMinutes)->getTimestamp()) {
            $add('error', 'scheduler', 'last heartbeat '.now()->setTimestamp((int) $beat)->diffForHumans().' — the scheduler has stopped.');
        }

        return $issues;
    }
}
