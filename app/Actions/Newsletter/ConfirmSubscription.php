<?php

namespace App\Actions\Newsletter;

use App\Contracts\NewsletterProvider;
use App\Models\NewsletterSubscriber;
use Illuminate\Support\Facades\DB;

/**
 * Completes double opt-in. The signed URL's expiry is checked by the caller;
 * here the token must match the current (unused, unreplaced) hash. Using it
 * clears the hash, so a link works once.
 */
class ConfirmSubscription
{
    public function __construct(private NewsletterProvider $provider) {}

    /** @return bool false when the token was already used or replaced */
    public function __invoke(NewsletterSubscriber $subscriber, string $plainToken): bool
    {
        $confirmed = DB::transaction(function () use ($subscriber, $plainToken) {
            $row = NewsletterSubscriber::query()->lockForUpdate()->findOrFail($subscriber->id);
            if (! $row->confirmation_token_hash || ! hash_equals($row->confirmation_token_hash, NewsletterSubscriber::hashToken($plainToken))) {
                return false;
            }
            $row->forceFill([
                'status' => NewsletterSubscriber::SUBSCRIBED,
                'confirmation_token_hash' => null,
                'confirmed_at' => now(),
                'subscribed_at' => now(),
                'unsubscribed_at' => null,
            ])->save();
            $subscriber->setRawAttributes($row->getAttributes(), true);

            return true;
        });

        if ($confirmed) {
            $this->provider->confirmed($subscriber);
        }

        return $confirmed;
    }
}
