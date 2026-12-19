<?php

namespace App\Http\Controllers\Newsletter;

use App\Actions\Newsletter\ConfirmSubscription;
use App\Actions\Newsletter\Subscribe;
use App\Contracts\NewsletterProvider;
use App\Http\Controllers\Controller;
use App\Models\NewsletterSubscriber;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class NewsletterController extends Controller
{
    /**
     * Starts double opt-in. Always answers the same way (new, pending,
     * subscribed or unsubscribed address, email sent or within cooldown), so
     * the form cannot be used to learn who is on the list.
     */
    public function store(Request $request, Subscribe $subscribe): RedirectResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);
        $data = $request->validate([
            'email' => ['required', 'string', 'email:rfc', 'max:255'],
            'source' => ['nullable', Rule::in(NewsletterSubscriber::SOURCES)],
        ]);

        $subscribe($data['email'], $data['source'] ?? 'homepage');

        return back();
    }

    /**
     * Signed, time-limited link from the confirmation email. Shows a confirm
     * button only — mail scanners prefetch links, and a GET must not consume
     * the single-use token.
     */
    public function showConfirm(Request $request, NewsletterSubscriber $subscriber, string $token): Response
    {
        return $this->confirmPage($request, $subscriber, $token, $this->linkState($request, $subscriber, $token));
    }

    public function confirm(Request $request, NewsletterSubscriber $subscriber, string $token, ConfirmSubscription $confirm): Response|RedirectResponse
    {
        $state = $this->linkState($request, $subscriber, $token);
        if ($state === 'ready') {
            $state = $confirm($subscriber, $token) ? 'confirmed' : 'used';
        }

        return $this->confirmPage($request, $subscriber->fresh(), $token, $state);
    }

    /** ready | expired | used (already used or replaced by a newer link) | subscribed (already active) */
    private function linkState(Request $request, NewsletterSubscriber $subscriber, string $token): string
    {
        // A wrong signature is a forged/altered link: refuse outright.
        abort_unless(URL::hasCorrectSignature($request), 403);
        $lifetime = max(1, (int) config('newsletter.confirmation_hours', 48));
        if (! URL::signatureHasNotExpired($request)
            || ($subscriber->confirmation_token_hash && $subscriber->confirmation_sent_at?->lt(now()->subHours($lifetime)))) {
            return 'expired';
        }
        $valid = $subscriber->confirmation_token_hash
            && hash_equals($subscriber->confirmation_token_hash, NewsletterSubscriber::hashToken($token));
        if ($valid) {
            return 'ready';
        }

        return $subscriber->status === NewsletterSubscriber::SUBSCRIBED ? 'subscribed' : 'used';
    }

    private function confirmPage(Request $request, NewsletterSubscriber $subscriber, string $token, string $state): Response
    {
        return Inertia::render('storefront/NewsletterConfirmPage', [
            'state' => $state,
            'email' => in_array($state, ['ready', 'confirmed', 'subscribed'], true) ? $subscriber->email : null,
            'action' => $state === 'ready' ? $request->fullUrl() : null,
        ]);
    }

    /** Signed link: shows a confirmation step (link scanners must not unsubscribe anyone). */
    public function confirmUnsubscribe(Request $request, NewsletterSubscriber $subscriber): Response
    {
        return Inertia::render('storefront/NewsletterUnsubscribePage', [
            'email' => $subscriber->email,
            // Pending (never confirmed) addresses can also refuse here.
            'unsubscribed' => $subscriber->status === NewsletterSubscriber::UNSUBSCRIBED,
            'action' => $request->fullUrl(),
        ]);
    }

    /** Also invalidates any outstanding confirmation link. */
    public function unsubscribe(NewsletterSubscriber $subscriber, NewsletterProvider $provider): RedirectResponse
    {
        $wasSubscribed = $subscriber->status === NewsletterSubscriber::SUBSCRIBED;
        if ($subscriber->status !== NewsletterSubscriber::UNSUBSCRIBED || $subscriber->confirmation_token_hash) {
            $subscriber->forceFill([
                'status' => NewsletterSubscriber::UNSUBSCRIBED,
                'unsubscribed_at' => $subscriber->unsubscribed_at ?? now(),
                'confirmation_token_hash' => null,
            ])->save();
            if ($wasSubscribed) {
                $provider->unsubscribed($subscriber);
            }
        }

        return back();
    }
}
