<?php

namespace App\Providers;

use App\Services\Cart;
use App\Services\Wishlist;
use Illuminate\Auth\Events\Login;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // A guest's bag and wishlist follow them into their account on sign-in
        // (login and registration both fire Login). Runs before the session is
        // regenerated, while the guest session data is still present.
        Event::listen(Login::class, function (Login $event) {
            if (! app()->bound('session.store') || ! request()->hasSession()) {
                return;
            }
            $session = request()->session();
            Cart::mergeGuestInto($event->user, $session);
            Wishlist::mergeGuestInto($event->user, $session);
        });
    }
}
