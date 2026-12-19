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
 * Sending is limited per address: one link per cooldown (10 min; 24 h for
 * an unsubscribed address) and at most N per rolling 24 h, so the form cannot
 * be used to flood an inbox or pester someone who opted out. The caller shows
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
            $cooldownMinutes = $subscriber->status === NewsletterSubscriber::UNSUBSCRIBED
                ? 60 * max(0, (int) config('newsletter.unsubscribed_cooldown_hours', 24))
                : max(0, (int) config('newsletter.resend_cooldown_minutes', 10));
            // For an unsubscribed address only emails sent since the opt-out count,
            // so its owner can rejoin once, and strangers can trigger at most one
            // email per cooldown after that.
            $lastSend = $subscriber->confirmation_sent_at;
            if ($subscriber->status === NewsletterSubscriber::UNSUBSCRIBED && $lastSend && $subscriber->unsubscribed_at && $lastSend->lt($subscriber->unsubscribed_at)) {
                $lastSend = null;
            }
            if ($lastSend && $lastSend->gt(now()->subMinutes($cooldownMinutes))) {
                return false;
            }
            $windowOpen = $subscriber->confirmation_window_started_at
                && $subscriber->confirmation_window_started_at->gt(now()->subDay());
            $sentInWindow = $windowOpen ? (int) $subscriber->confirmations_in_window : 0;
            if ($sentInWindow >= max(1, (int) config('newsletter.max_confirmations_per_day', 3))) {
                return false;
            }

            $token = Str::random(64);
            $subscriber->forceFill([
                'confirmation_token_hash' => NewsletterSubscriber::hashToken($token),
                'confirmation_sent_at' => now(),
                'confirmations_in_window' => $sentInWindow + 1,
                'confirmation_window_started_at' => $windowOpen ? $subscriber->confirmation_window_started_at : now(),
            ])->save();

            Mail::to($subscriber->email)->queue(
                (new NewsletterConfirmation($subscriber, $subscriber->confirmationUrl($token), $subscriber->unsubscribeUrl()))->afterCommit()
            );

            return true;
        });
    }
}
