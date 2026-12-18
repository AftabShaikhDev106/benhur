<?php

namespace App\Http\Controllers\Newsletter;

use App\Actions\Newsletter\Subscribe;
use App\Http\Controllers\Controller;
use App\Models\NewsletterSubscriber;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class NewsletterController extends Controller
{
    /**
     * Always answers the same way (new, existing or re-subscribed address),
     * so the form cannot be used to learn who is on the list.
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

    /** Signed link: shows a confirmation step (link scanners must not unsubscribe anyone). */
    public function confirmUnsubscribe(Request $request, NewsletterSubscriber $subscriber): Response
    {
        return Inertia::render('storefront/NewsletterUnsubscribePage', [
            'email' => $subscriber->email,
            'unsubscribed' => $subscriber->status === NewsletterSubscriber::UNSUBSCRIBED,
            'action' => $request->fullUrl(),
        ]);
    }

    public function unsubscribe(NewsletterSubscriber $subscriber): RedirectResponse
    {
        if ($subscriber->status !== NewsletterSubscriber::UNSUBSCRIBED) {
            $subscriber->forceFill([
                'status' => NewsletterSubscriber::UNSUBSCRIBED,
                'unsubscribed_at' => now(),
            ])->save();
        }

        return back();
    }
}
