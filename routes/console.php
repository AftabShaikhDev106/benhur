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
