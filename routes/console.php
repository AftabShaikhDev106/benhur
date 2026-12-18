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
