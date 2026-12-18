<?php

namespace App\Actions\Newsletter;

use App\Models\NewsletterSubscriber;
use Illuminate\Support\Str;

/**
 * Adds an address to the Private Salon list. Idempotent and race-safe
 * (unique email + createOrFirst).
 *
 * An address that was explicitly unsubscribed is NOT re-subscribed from the
 * public form: without a confirmation email (double opt-in, owner decision 8)
 * anyone could otherwise override another person's opt-out. The response is
 * the same either way (no list enumeration).
 */
class Subscribe
{
    public function __invoke(string $email, string $source): NewsletterSubscriber
    {
        return NewsletterSubscriber::query()->createOrFirst(['email' => Str::lower(trim($email))], [
            'status' => NewsletterSubscriber::SUBSCRIBED,
            'source' => $source,
            'subscribed_at' => now(),
        ]);
    }
}
