<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

/*
| Guest bags/wishlists are keyed by a session token; once the session is gone
| the rows are unreachable. Remove guest rows untouched for 30 days.
*/
Artisan::command('benhur:prune-guest-carts {--days=30}', function () {
    $cutoff = now()->subDays((int) $this->option('days'));
    $carts = \App\Models\CartItem::whereNotNull('guest_token')->where('updated_at', '<', $cutoff)->delete();
    $wishes = \App\Models\WishlistItem::whereNotNull('guest_token')->where('updated_at', '<', $cutoff)->delete();
    $this->info("Pruned {$carts} guest bag lines and {$wishes} guest wishlist entries.");
})->purpose('Delete abandoned guest bag and wishlist rows');

\Illuminate\Support\Facades\Schedule::command('benhur:prune-guest-carts')->daily();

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
    $change = app(\App\Actions\Orders\ChangeOrderStatus::class);
    $released = 0;
    \App\Models\Order::query()
        ->where('status', 'Pending')->where('payment_status', 'unpaid')
        ->where('stock_reserved', true)->whereNull('stock_released_at')
        ->where('created_at', '<', now()->subHours($hours))
        ->orderBy('id')
        ->each(function (\App\Models\Order $order) use ($change, $hours, &$released) {
            try {
                $change->handle($order, 'Cancelled', null, "Reservation expired: unpaid after {$hours} h");
                $released++;
            } catch (\Illuminate\Validation\ValidationException) {
                // Status changed concurrently (e.g. an admin moved it on) — leave it.
            }
        });
    $this->info("Released {$released} expired unpaid reservation(s).");
})->purpose('Cancel unpaid Pending orders past the reservation window and return their stock');

\Illuminate\Support\Facades\Schedule::command('benhur:release-expired-reservations')->hourly()->withoutOverlapping();

/*
| Read-only integrity report over orders and inventory (exit code 1 when
| problems are found, so it can gate a deploy or alert from cron).
*/
Artisan::command('benhur:check-consistency', function (\App\Services\ConsistencyCheck $check) {
    $issues = $check->run();
    if ($issues === []) {
        $this->info('No inconsistencies found ('.count(\App\Services\ConsistencyCheck::CHECKS).' checks).');

        return 0;
    }
    $this->table(['Check', 'Reference', 'Detail'], array_map(fn ($i) => [
        \App\Services\ConsistencyCheck::CHECKS[$i['check']], $i['reference'], $i['detail'],
    ], $issues));
    $this->error(count($issues).' inconsistency(ies) found. Nothing was changed.');

    return 1;
})->purpose('Report order/inventory inconsistencies (read-only)');

/*
| Creates (or promotes) an atelier administrator. The password is asked for
| interactively (hidden) — never passed on the command line, where it would
| land in shell history. Production has no seeded admin (DatabaseSeeder only
| creates demo accounts in local/testing).
*/
Artisan::command('benhur:create-admin {email} {--first-name=} {--last-name=}', function () {
    $email = \Illuminate\Support\Str::lower(trim($this->argument('email')));
    $validator = \Illuminate\Support\Facades\Validator::make(['email' => $email], ['email' => ['required', 'email:rfc', 'max:255']]);
    if ($validator->fails()) {
        $this->error('Enter a valid email address.');

        return 1;
    }

    $user = \App\Models\User::query()->firstOrNew(['email' => $email]);
    if ($user->exists && $user->isAdmin()) {
        $this->info("{$email} is already an administrator. Use the password reset page to change the password.");

        return 0;
    }
    if ($user->exists && ! $this->confirm("{$email} is a client account. Promote it to administrator?")) {
        return 1;
    }

    $password = $this->secret('Password (min 12 characters)');
    $rules = ['password' => ['required', 'string', \Illuminate\Validation\Rules\Password::min(12)->letters()->numbers()]];
    if (\Illuminate\Support\Facades\Validator::make(['password' => $password], $rules)->fails()) {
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
        'role' => \App\Models\User::ROLE_ADMIN,
        'password' => \Illuminate\Support\Facades\Hash::make($password),
    ])->save();
    $this->info("Administrator {$email} is ready. Sign in at /login?mode=admin.");

    return 0;
})->purpose('Create or promote an atelier administrator (password asked interactively)');

/*
| Lists uploaded images that nothing references (older than --grace-hours,
| default 7 days). Deletes only with --force. See TD-047.
*/
Artisan::command('benhur:prune-orphaned-images {--grace-hours=168} {--force : Delete the files (default: report only)}', function (\App\Services\OrphanedImages $images) {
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
    \Illuminate\Support\Facades\Storage::disk('public')->delete($orphans);
    $this->info('Deleted '.count($orphans).' orphaned upload(s).');

    return 0;
})->purpose('Report (or with --force delete) uploaded images no longer referenced');
