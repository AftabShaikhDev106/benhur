<?php

namespace App\Providers;

use App\Contracts\NewsletterProvider;
use App\Services\Cart;
use App\Services\Catalogue;
use App\Services\Newsletter\NullNewsletterProvider;
use App\Services\Wishlist;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // No newsletter provider chosen yet (owner decision): list stays in PostgreSQL.
        $this->app->bind(NewsletterProvider::class, function () {
            return match (config('newsletter.provider')) {
                'none', null, '' => new NullNewsletterProvider,
                default => throw new \RuntimeException('Unknown NEWSLETTER_PROVIDER "'.config('newsletter.provider').'". Only "none" is implemented.'),
            };
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Behind a TLS-terminating proxy: asset, route and email links stay https (audit H1),
        // and are built from APP_URL rather than the request's (possibly forwarded) Host,
        // so a spoofed X-Forwarded-Host cannot put a password-reset token on another domain.
        if (config('app.force_https')) {
            URL::forceRootUrl(config('app.url'));
            URL::forceScheme('https');
        }

        // Branded password-reset email (same layout as the order confirmation).
        ResetPassword::toMailUsing(function ($user, string $token) {
            $url = url(route('password.reset', ['token' => $token, 'email' => $user->getEmailForPasswordReset()], false));
            $settings = app(Catalogue::class)->settings();
            $brand = $settings['brandName'] ?? 'Maison Benhur';

            return (new MailMessage)
                ->subject("Reset your {$brand} password")
                ->action('Choose a New Password', $url)
                ->view(['html' => 'mail.reset-password', 'text' => 'mail.reset-password-text'], [
                    'url' => $url,
                    'brand' => $brand,
                    'tagline' => $settings['tagline'] ?? '',
                    'concierge' => $settings['contactEmail'] ?? null,
                    'firstName' => $user->first_name ?? null,
                    'expires' => (int) config('auth.passwords.'.config('auth.defaults.passwords').'.expire', 60),
                ]);
        });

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
