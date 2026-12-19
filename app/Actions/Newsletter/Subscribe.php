<?php

namespace App\Actions\Newsletter;

use App\Mail\NewsletterConfirmation;
use App\Models\NewsletterSubscriber;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

/**
 * Starts (or restarts) double opt-in for an address. Nothing becomes
 * subscribed here: a confirmation email with a signed, single-use,
 * time-limited link is queued to the address, and only its owner can
 * complete the subscription (ConfirmSubscription).
 *
 * - new address         → pending row + confirmation email
 * - pending             → fresh link (old one stops working) + email
 * - unsubscribed        → stays unsubscribed; a fresh confirmation email lets
 *                         the owner (and only the owner) rejoin
 * - subscribed          → nothing
 * A new link is sent at most once per cooldown per address. The caller shows
 * the same message in every case (no list enumeration).
 *
 * @return bool whether a confirmation email was queued
 */
class Subscribe
{
    public function __invoke(string $email, string $source): bool
    {
        $email = Str::lower(trim($email));

        return DB::transaction(function () use ($email, $source) {
            $subscriber = NewsletterSubscriber::query()->createOrFirst(['email' => $email], [
                'status' => NewsletterSubscriber::PENDING,
                'source' => $source,
            ]);
            $subscriber = NewsletterSubscriber::query()->lockForUpdate()->findOrFail($subscriber->id);

            if ($subscriber->status === NewsletterSubscriber::SUBSCRIBED) {
                return false;
            }
            $cooldown = max(0, (int) config('newsletter.resend_cooldown_minutes', 10));
            if ($subscriber->confirmation_sent_at && $subscriber->confirmation_sent_at->gt(now()->subMinutes($cooldown))) {
                return false;
            }

            $token = Str::random(64);
            $subscriber->forceFill([
                'confirmation_token_hash' => NewsletterSubscriber::hashToken($token),
                'confirmation_sent_at' => now(),
            ])->save();

            Mail::to($subscriber->email)->queue(
                (new NewsletterConfirmation($subscriber, $subscriber->confirmationUrl($token)))->afterCommit()
            );

            return true;
        });
    }
}
