<?php

use App\Actions\Orders\ChangeOrderStatus;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\User;
use App\Models\WishlistItem;
use App\Services\ConsistencyCheck;
use App\Services\OperationsHealth;
use App\Services\OrphanedImages;
use App\Services\ProductionConfigCheck;
use App\Services\ResponsiveImages;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
| Guest bags/wishlists are keyed by a session token; once the session is gone
| the rows are unreachable. Remove guest rows untouched for 30 days.
*/
Artisan::command('benhur:prune-guest-carts {--days=30}', function () {
    $cutoff = now()->subDays((int) $this->option('days'));
    $carts = CartItem::whereNotNull('guest_token')->where('updated_at', '<', $cutoff)->delete();
    $wishes = WishlistItem::whereNotNull('guest_token')->where('updated_at', '<', $cutoff)->delete();
    $this->info("Pruned {$carts} guest bag lines and {$wishes} guest wishlist entries.");
})->purpose('Delete abandoned guest bag and wishlist rows');

Schedule::command('benhur:prune-guest-carts')->daily();

/*
| Unpaid checkout orders hold stock. When `storefront.unpaid_reservation_hours`
| is set, Pending + unpaid orders older than that are cancelled by the system
| (audited) and their stock returned. Disabled (no-op) until configured.
*/
Artisan::command('benhur:release-expired-reservations', function () {
    $hours = config('storefront.unpaid_reservation_hours');
    if (! $hours || $hours < 1) {
        $this->info('Unpaid reservation expiry is disabled (UNPAID_RESERVATION_HOURS not set).');

        return;
    }
    $change = app(ChangeOrderStatus::class);
    $released = 0;
    Order::query()
        ->where('status', 'Pending')->where('payment_status', 'unpaid')
        ->where('stock_reserved', true)->whereNull('stock_released_at')
        ->where('created_at', '<', now()->subHours($hours))
        ->orderBy('id')
        ->each(function (Order $order) use ($change, $hours, &$released) {
            try {
                $change->handle($order, 'Cancelled', null, "Reservation expired: unpaid after {$hours} h");
                $released++;
            } catch (ValidationException) {
                // Status changed concurrently (e.g. an admin moved it on) — leave it.
            }
        });
    $this->info("Released {$released} expired unpaid reservation(s).");
})->purpose('Cancel unpaid Pending orders past the reservation window and return their stock');

Schedule::command('benhur:release-expired-reservations')->hourly()->withoutOverlapping();

/*
| Read-only integrity report over orders and inventory (exit code 1 when
| problems are found, so it can gate a deploy or alert from cron).
*/
Artisan::command('benhur:check-consistency', function (ConsistencyCheck $check) {
    $issues = $check->run();
    if ($issues === []) {
        $this->info('No inconsistencies found ('.count(ConsistencyCheck::CHECKS).' checks).');

        return 0;
    }
    $this->table(['Check', 'Reference', 'Detail'], array_map(fn ($i) => [
        ConsistencyCheck::CHECKS[$i['check']], $i['reference'], $i['detail'],
    ], $issues));
    $this->error(count($issues).' inconsistency(ies) found. Nothing was changed.');

    return 1;
})->purpose('Report order/inventory inconsistencies (read-only)');

/*
| Operations health (audit D7/H2): database, queue worker, failed jobs,
| scheduler heartbeat. Exit 1 on errors (cron/uptime hook). --log writes each
| problem to the application log at error level instead of only printing it.
*/
Artisan::command('benhur:health {--log : Also write problems to the application log} {--queue-lag=10 : Minutes a job may wait}', function (OperationsHealth $health) {
    $issues = $health->run((int) $this->option('queue-lag'));
    foreach ($issues as $i) {
        $this->line(strtoupper($i['level'])." {$i['check']}: {$i['detail']}");
        if ($this->option('log')) {
            Log::log($i['level'] === 'error' ? 'error' : 'warning', "Operations health: {$i['check']} — {$i['detail']}");
        }
    }
    $errors = count(array_filter($issues, fn ($i) => $i['level'] === 'error'));
    if ($errors === 0) {
        $this->info('Operations healthy'.($issues ? ' ('.count($issues).' warning(s)).' : '.'));
    }

    return $errors ? 1 : 0;
})->purpose('Check database, queue worker, failed jobs and scheduler (read-only)');

// The scheduler proves it is alive every minute; benhur:health reads the heartbeat.
Schedule::call(fn () => Cache::forever(OperationsHealth::HEARTBEAT_KEY, now()->getTimestamp()))
    ->everyMinute()->name('ops-heartbeat');
Schedule::command('benhur:health --log')->everyFiveMinutes()->withoutOverlapping();

/*
| Responsive JPEG variants of the bundled photography in public/images and the
| frontend manifest that drives srcset (audit D2). Commit the output. --check
| exits 1 when a source image changed without regenerating (CI).
*/
Artisan::command('benhur:image-variants {--check : Report stale variants without writing}', function () {
    $images = ResponsiveImages::default();
    if ($this->option('check')) {
        $stale = $images->stale();
        if ($stale === []) {
            $this->info('Responsive image variants are up to date.');

            return 0;
        }
        $this->error('Stale responsive image variants: '.implode(', ', $stale).'. Run `php artisan benhur:image-variants` and commit the result.');

        return 1;
    }
    $result = $images->generate();
    $this->info(count($result['written']).' variant(s) written for '.count($result['manifest']).' image(s).');

    return 0;
})->purpose('Generate responsive JPEG variants of public/images and the srcset manifest');

/*
| Read-only pre-launch check of the loaded configuration against the runbook's
| production values (audit H6). Exit 1 on any error, so it can gate a deploy.
| Prints setting names only, never their secret values.
*/
Artisan::command('benhur:check-production-config', function (ProductionConfigCheck $check) {
    $issues = $check->run();
    $errors = array_filter($issues, fn ($i) => $i['level'] === 'error');
    if ($issues !== []) {
        $this->table(['Level', 'Setting', 'Detail'], array_map(fn ($i) => [strtoupper($i['level']), $i['setting'], $i['detail']], $issues));
    }
    if ($errors !== []) {
        $this->error(count($errors).' production setting(s) must be fixed. Nothing was changed.');

        return 1;
    }
    $this->info('Production configuration OK'.($issues ? ' ('.count($issues).' warning(s) to review).' : '.'));

    return 0;
})->purpose('Check the loaded configuration against the production runbook (read-only)');

/*
| Creates (or promotes) an atelier administrator. The password is asked for
| interactively (hidden) — never passed on the command line, where it would
| land in shell history. Production has no seeded admin (DatabaseSeeder only
| creates demo accounts in local/testing).
*/
Artisan::command('benhur:create-admin {email} {--first-name=} {--last-name=}', function () {
    $email = Str::lower(trim($this->argument('email')));
    $validator = Validator::make(['email' => $email], ['email' => ['required', 'email:rfc', 'max:255']]);
    if ($validator->fails()) {
        $this->error('Enter a valid email address.');

        return 1;
    }

    $user = User::query()->firstOrNew(['email' => $email]);
    if ($user->exists && $user->isAdmin()) {
        $this->info("{$email} is already an administrator. Use the password reset page to change the password.");

        return 0;
    }
    if ($user->exists && ! $this->confirm("{$email} is a client account. Promote it to administrator?")) {
        return 1;
    }

    $password = $this->secret('Password (min 12 characters)');
    $rules = ['password' => ['required', 'string', Password::min(12)->letters()->numbers()]];
    if (Validator::make(['password' => $password], $rules)->fails()) {
        $this->error('The password must be at least 12 characters and contain letters and numbers.');

        return 1;
    }
    if ($this->secret('Repeat the password') !== $password) {
        $this->error('The passwords do not match.');

        return 1;
    }

    $user->forceFill([
        'first_name' => $this->option('first-name') ?: ($user->first_name ?: 'Atelier'),
        'last_name' => $this->option('last-name') ?: ($user->last_name ?: 'Administrator'),
        'role' => User::ROLE_ADMIN,
        'password' => Hash::make($password),
    ])->save();
    $this->info("Administrator {$email} is ready. Sign in at /login?mode=admin.");

    return 0;
})->purpose('Create or promote an atelier administrator (password asked interactively)');

/*
| Lists uploaded images that nothing references (older than --grace-hours,
| default 7 days). Deletes only with --force. See TD-047.
*/
Artisan::command('benhur:prune-orphaned-images {--grace-hours=168} {--force : Delete the files (default: report only)}', function (OrphanedImages $images) {
    $orphans = $images->find(max(1, (int) $this->option('grace-hours')));
    if ($orphans === []) {
        $this->info('No orphaned uploads found.');

        return 0;
    }
    foreach ($orphans as $path) {
        $this->line("  {$path}");
    }
    if (! $this->option('force')) {
        $this->warn(count($orphans).' orphaned upload(s). Nothing deleted — re-run with --force to delete them.');

        return 0;
    }
    Storage::disk('public')->delete($orphans);
    $this->info('Deleted '.count($orphans).' orphaned upload(s).');

    return 0;
})->purpose('Report (or with --force delete) uploaded images no longer referenced');
