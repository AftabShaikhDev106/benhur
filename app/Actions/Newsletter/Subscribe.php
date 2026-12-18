<?php

namespace App\Actions\Newsletter;

use App\Models\NewsletterSubscriber;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Adds an address to the Private Salon list. Idempotent and race-safe
 * (unique email + createOrFirst): repeating a subscription changes nothing,
 * and a previously unsubscribed address is re-subscribed because the person
 * has just asked for it again.
 */
class Subscribe
{
    public function __invoke(string $email, string $source): NewsletterSubscriber
    {
        $email = Str::lower(trim($email));

        return DB::transaction(function () use ($email, $source) {
            $subscriber = NewsletterSubscriber::query()->createOrFirst(['email' => $email], [
                'status' => NewsletterSubscriber::SUBSCRIBED,
                'source' => $source,
                'subscribed_at' => now(),
            ]);

            if (! $subscriber->wasRecentlyCreated && $subscriber->status !== NewsletterSubscriber::SUBSCRIBED) {
                $subscriber = NewsletterSubscriber::query()->lockForUpdate()->findOrFail($subscriber->id);
                $subscriber->forceFill([
                    'status' => NewsletterSubscriber::SUBSCRIBED,
                    'subscribed_at' => now(),
                    'unsubscribed_at' => null,
                ])->save();
            }

            return $subscriber;
        });
    }
}
