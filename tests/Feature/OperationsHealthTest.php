<?php

namespace Tests\Feature;

use App\Services\OperationsHealth;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Tests\TestCase;

/** Audit D7/H2: a stopped worker, a stopped scheduler and failed jobs are detected. */
class OperationsHealthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['queue.default' => 'database']);
        Cache::forever(OperationsHealth::HEARTBEAT_KEY, now()->getTimestamp());
    }

    private function job(int $minutesAgo, bool $reserved = false): void
    {
        $at = now()->subMinutes($minutesAgo)->getTimestamp();
        DB::table('jobs')->insert(['queue' => 'default', 'payload' => '{}', 'attempts' => 0, 'reserved_at' => $reserved ? now()->getTimestamp() : null, 'available_at' => $at, 'created_at' => $at]);
    }

    public function test_healthy_system_passes(): void
    {
        $this->job(2); // recent job: a worker has time to take it
        $this->artisan('benhur:health')->expectsOutputToContain('Operations healthy.')->assertExitCode(0);
    }

    public function test_queue_backlog_means_no_worker(): void
    {
        $this->job(30);
        $this->job(30, reserved: true); // being processed: not a backlog
        $this->artisan('benhur:health')->expectsOutputToContain('1 job(s) waiting more than 10 min')->assertExitCode(1);
    }

    public function test_failed_jobs_are_reported(): void
    {
        DB::table('failed_jobs')->insert(['uuid' => (string) Str::uuid(), 'connection' => 'database', 'queue' => 'default', 'payload' => '{}', 'exception' => 'boom', 'failed_at' => now()]);
        $this->artisan('benhur:health')->expectsOutputToContain('1 failed job(s)')->assertExitCode(1);
    }

    public function test_scheduler_heartbeat(): void
    {
        Cache::forget(OperationsHealth::HEARTBEAT_KEY);
        $this->artisan('benhur:health')->expectsOutputToContain('no heartbeat yet')->assertExitCode(0);

        Cache::forever(OperationsHealth::HEARTBEAT_KEY, now()->subMinutes(20)->getTimestamp());
        $this->artisan('benhur:health')->expectsOutputToContain('the scheduler has stopped')->assertExitCode(1);

        // The scheduled heartbeat task refreshes it.
        $this->artisan('schedule:run');
        $this->assertGreaterThan(now()->subMinute()->getTimestamp(), Cache::get(OperationsHealth::HEARTBEAT_KEY));
    }

    public function test_log_option_writes_problems_at_error_level(): void
    {
        $this->job(30);
        Log::shouldReceive('log')->once()->withArgs(fn ($level, $message) => $level === 'error' && str_contains($message, 'Operations health: queue'));
        $this->artisan('benhur:health --log')->assertExitCode(1);
    }
}
