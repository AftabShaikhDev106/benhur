<?php

namespace Tests\Feature;

use App\Contracts\NewsletterProvider;
use App\Http\Controllers\Admin\NewsletterController;
use App\Mail\NewsletterConfirmation;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/** Private Salon newsletter — double opt-in (owner decision 2026-12-19, TD-049). */
class NewsletterTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        Mail::fake();
    }

    /** The confirmation URL from the most recent email to $email. */
    private function confirmationUrl(string $email): string
    {
        $url = null;
        Mail::assertQueued(NewsletterConfirmation::class, function (NewsletterConfirmation $m) use ($email, &$url) {
            if ($m->hasTo($email)) {
                $url = $m->confirmUrl;
            }

            return true;
        });
        $this->assertNotNull($url, "no confirmation email to {$email}");

        return $url;
    }

    private function subscribeAndConfirm(string $email): NewsletterSubscriber
    {
        $this->post('/newsletter', ['email' => $email]);
        $url = $this->confirmationUrl($email);
        $this->post($url)->assertOk();

        return NewsletterSubscriber::where('email', $email)->sole();
    }

    public function test_submission_creates_a_pending_row_and_queues_one_confirmation_email(): void
    {
        $this->from('/')->post('/newsletter', ['email' => '  Reader@Example.COM ', 'source' => 'footer'])
            ->assertRedirect('/')->assertSessionHasNoErrors();

        $row = NewsletterSubscriber::sole();
        $this->assertSame('reader@example.com', $row->email);
        $this->assertSame('pending', $row->status, 'not subscribed until confirmed');
        $this->assertNull($row->subscribed_at);
        $this->assertNull($row->confirmed_at);
        $this->assertSame('footer', $row->source);
        $this->assertNotNull($row->confirmation_token_hash);
        Mail::assertQueued(NewsletterConfirmation::class, 1);
        Mail::assertQueued(NewsletterConfirmation::class, fn ($m) => $m->hasTo('reader@example.com'));

        // The plain token travels only in the email; the database keeps a hash.
        $url = $this->confirmationUrl('reader@example.com');
        preg_match('#/newsletter/confirm/\d+/([A-Za-z0-9]{64})\?#', $url, $m);
        $this->assertNotEmpty($m);
        $this->assertNotSame($m[1], $row->confirmation_token_hash);
        $this->assertSame(hash('sha256', $m[1]), $row->confirmation_token_hash);
        $this->assertStringContainsString('expires=', $url);
        $this->assertStringContainsString('signature=', $url);
    }

    public function test_confirmation_requires_a_post_and_activates_the_subscription_once(): void
    {
        $this->post('/newsletter', ['email' => 'reader@example.com']);
        $url = $this->confirmationUrl('reader@example.com');
        $row = NewsletterSubscriber::sole();

        // GET (as a mail scanner would) changes nothing.
        $this->get($url)->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('storefront/NewsletterConfirmPage')->where('state', 'ready')
            ->where('email', 'reader@example.com')->where('action', $url));
        $this->assertSame('pending', $row->fresh()->status);

        $this->post($url)->assertOk()->assertInertia(fn (Assert $p) => $p->where('state', 'confirmed'));
        $fresh = $row->fresh();
        $this->assertSame('subscribed', $fresh->status);
        $this->assertNotNull($fresh->confirmed_at);
        $this->assertNotNull($fresh->subscribed_at);
        $this->assertNull($fresh->confirmation_token_hash, 'token consumed');

        // Replay: single use.
        $this->post($url)->assertOk()->assertInertia(fn (Assert $p) => $p->where('state', 'subscribed')->where('action', null));
        $this->get($url)->assertInertia(fn (Assert $p) => $p->where('state', 'subscribed'));
    }

    public function test_expired_link_does_not_confirm(): void
    {
        config(['newsletter.confirmation_hours' => 48]);
        $this->post('/newsletter', ['email' => 'late@example.com']);
        $url = $this->confirmationUrl('late@example.com');

        $this->travel(49)->hours();
        $this->get($url)->assertOk()->assertInertia(fn (Assert $p) => $p->where('state', 'expired')->where('email', null)->where('action', null));
        $this->post($url)->assertOk()->assertInertia(fn (Assert $p) => $p->where('state', 'expired'));
        $this->assertSame('pending', NewsletterSubscriber::sole()->status);
    }

    public function test_tampered_or_forged_links_are_refused(): void
    {
        $this->post('/newsletter', ['email' => 'a@example.com']);
        $this->post('/newsletter', ['email' => 'b@example.com']);
        $urlA = $this->confirmationUrl('a@example.com');
        [$a, $b] = NewsletterSubscriber::orderBy('id')->get()->all();

        $this->post(preg_replace('/signature=[0-9a-f]+/', 'signature=deadbeef', $urlA))->assertForbidden();
        $this->post(preg_replace('/expires=\d+/', 'expires=9999999999', $urlA))->assertForbidden();
        $this->post(str_replace("/confirm/{$a->id}/", "/confirm/{$b->id}/", $urlA))->assertForbidden();
        $this->post("/newsletter/confirm/{$b->id}/".str_repeat('a', 64))->assertForbidden();
        $this->assertSame(['pending', 'pending'], NewsletterSubscriber::orderBy('id')->pluck('status')->all());
    }

    public function test_a_new_link_replaces_the_old_one_after_the_cooldown(): void
    {
        config(['newsletter.resend_cooldown_minutes' => 10]);
        $this->post('/newsletter', ['email' => 'twice@example.com']);
        $first = $this->confirmationUrl('twice@example.com');

        // Within the cooldown: no second email (prevents inbox flooding), same response.
        $this->from('/')->post('/newsletter', ['email' => 'twice@example.com'])->assertRedirect('/')->assertSessionHasNoErrors();
        Mail::assertQueued(NewsletterConfirmation::class, 1);

        $this->travel(11)->minutes();
        $this->post('/newsletter', ['email' => 'twice@example.com']);
        Mail::assertQueued(NewsletterConfirmation::class, 2);
        $second = $this->confirmationUrl('twice@example.com');
        $this->assertNotSame($first, $second);

        $this->post($first)->assertInertia(fn (Assert $p) => $p->where('state', 'used'));
        $this->assertSame('pending', NewsletterSubscriber::sole()->status);
        $this->post($second)->assertInertia(fn (Assert $p) => $p->where('state', 'confirmed'));
    }

    public function test_responses_do_not_reveal_list_membership(): void
    {
        $this->subscribeAndConfirm('member@example.com');
        Mail::fake(); // reset the counter

        $member = $this->from('/')->post('/newsletter', ['email' => 'member@example.com']);
        $stranger = $this->from('/')->post('/newsletter', ['email' => 'stranger@example.com']);
        $this->assertSame($member->getStatusCode(), $stranger->getStatusCode());
        $this->assertSame($member->headers->get('Location'), $stranger->headers->get('Location'));
        $member->assertSessionHasNoErrors();
        // An active subscriber gets no further email.
        Mail::assertQueued(NewsletterConfirmation::class, 1);
        Mail::assertQueued(NewsletterConfirmation::class, fn ($m) => $m->hasTo('stranger@example.com'));
    }

    public function test_unsubscribed_address_is_not_silently_resubscribed(): void
    {
        $subscriber = $this->subscribeAndConfirm('leave@example.com');
        $this->travel(1)->minutes(); // real requests are not in the same second
        $unsubscribe = $subscriber->unsubscribeUrl();
        $this->get($unsubscribe)->assertOk()->assertInertia(fn (Assert $p) => $p
            ->component('storefront/NewsletterUnsubscribePage')->where('unsubscribed', false));
        $this->assertSame('subscribed', $subscriber->fresh()->status, 'GET changes nothing');
        $this->from($unsubscribe)->post($unsubscribe)->assertRedirect($unsubscribe);
        $this->assertSame('unsubscribed', $subscriber->fresh()->status);
        $this->assertNotNull($subscriber->fresh()->unsubscribed_at);

        // Someone submits the address again: it stays unsubscribed…
        $this->travel(15)->minutes();
        Mail::fake();
        $this->post('/newsletter', ['email' => 'leave@example.com'])->assertSessionHasNoErrors();
        $this->assertSame('unsubscribed', $subscriber->fresh()->status);
        // …and only the owner, through the emailed link, can rejoin.
        $url = $this->confirmationUrl('leave@example.com');
        $this->post($url)->assertInertia(fn (Assert $p) => $p->where('state', 'confirmed'));
        $this->assertSame('subscribed', $subscriber->fresh()->status);
        $this->assertNull($subscriber->fresh()->unsubscribed_at);
    }

    public function test_unsubscribing_a_pending_address_cancels_its_confirmation_link(): void
    {
        $this->post('/newsletter', ['email' => 'nope@example.com']);
        $confirm = $this->confirmationUrl('nope@example.com');
        $row = NewsletterSubscriber::sole();

        $this->post($row->unsubscribeUrl());
        $this->assertSame('unsubscribed', $row->fresh()->status);
        $this->post($confirm)->assertInertia(fn (Assert $p) => $p->where('state', 'used'));
        $this->assertSame('unsubscribed', $row->fresh()->status);
    }

    public function test_unsubscribe_link_cannot_be_forged(): void
    {
        $this->post('/newsletter', ['email' => 'a@example.com']);
        $this->post('/newsletter', ['email' => 'b@example.com']);
        [$a, $b] = NewsletterSubscriber::orderBy('id')->get()->all();

        $this->get("/newsletter/unsubscribe/{$b->id}")->assertForbidden();
        $this->post("/newsletter/unsubscribe/{$b->id}")->assertForbidden();
        $forged = str_replace("/unsubscribe/{$a->id}?", "/unsubscribe/{$b->id}?", $a->unsubscribeUrl());
        $this->post($forged)->assertForbidden();
        $this->assertSame('pending', $b->fresh()->status);
    }

    public function test_confirmation_email_renders_branded_html_and_text_without_marketing(): void
    {
        $this->post('/newsletter', ['email' => 'mail@example.com']);
        Mail::assertQueued(NewsletterConfirmation::class, function (NewsletterConfirmation $m) {
            $html = $m->render();
            $this->assertStringContainsString('Confirm your subscription', $html);
            $this->assertStringContainsString('valid for 48 hours and can be used once', $html);
            $this->assertStringContainsString(e($m->confirmUrl), $html);
            $text = view('mail.newsletter-confirmation-text', $m->content()->with)->render();
            $this->assertStringContainsString($m->confirmUrl, $text, 'unescaped URL in the text part');
            $this->assertSame('Confirm your Maison Benhur Private Salon subscription', $m->envelope()->subject);

            return true;
        });
    }

    public function test_unsubscribed_address_cannot_be_used_to_pester_its_owner(): void
    {
        $subscriber = $this->subscribeAndConfirm('optout@example.com');
        $this->travel(1)->minutes();
        $this->post($subscriber->unsubscribeUrl());
        Mail::fake();

        // Strangers resubmit the address all day: one confirmation per 24 h at most.
        for ($i = 0; $i < 30; $i++) {
            $this->post('/newsletter', ['email' => 'optout@example.com']);
            $this->travel(30)->minutes();
        }
        Mail::assertQueued(NewsletterConfirmation::class, 1);
        $this->assertSame('unsubscribed', $subscriber->fresh()->status);
    }

    public function test_any_address_gets_at_most_three_confirmations_per_rolling_day(): void
    {
        config(['newsletter.resend_cooldown_minutes' => 10, 'newsletter.max_confirmations_per_day' => 3]);
        for ($i = 0; $i < 10; $i++) {
            $this->post('/newsletter', ['email' => 'flood@example.com']);
            $this->travel(11)->minutes();
        }
        Mail::assertQueued(NewsletterConfirmation::class, 3);

        $this->travel(1)->days();
        $this->post('/newsletter', ['email' => 'flood@example.com']);
        Mail::assertQueued(NewsletterConfirmation::class, 4);
    }

    public function test_expiry_is_enforced_server_side_too(): void
    {
        $this->post('/newsletter', ['email' => 'short@example.com']);
        $url = $this->confirmationUrl('short@example.com');
        // The signature would still be valid for 48 h, but the policy is now shorter.
        config(['newsletter.confirmation_hours' => 1]);
        $this->travel(2)->hours();
        $this->get($url)->assertInertia(fn (Assert $p) => $p->where('state', 'expired'));
        $this->post($url)->assertInertia(fn (Assert $p) => $p->where('state', 'expired'));
        $this->assertSame('pending', NewsletterSubscriber::sole()->status);
    }

    public function test_unknown_subscriber_id_looks_like_a_bad_signature(): void
    {
        $this->get('/newsletter/confirm/999999/'.str_repeat('a', 64))->assertForbidden();
        $this->post('/newsletter/confirm/999999/'.str_repeat('a', 64))->assertForbidden();
    }

    public function test_confirmation_email_lets_a_stranger_decline_and_is_encrypted_on_the_queue(): void
    {
        $this->post('/newsletter', ['email' => 'notme@example.com']);
        $row = NewsletterSubscriber::sole();
        Mail::assertQueued(NewsletterConfirmation::class, function (NewsletterConfirmation $m) use ($row) {
            $this->assertInstanceOf(ShouldBeEncrypted::class, $m);
            $this->assertTrue($m->deleteWhenMissingModels);
            $this->assertStringContainsString(e($row->unsubscribeUrl()), $m->render());

            return true;
        });
        // Declining through that link stops the pending confirmation.
        $confirm = $this->confirmationUrl('notme@example.com');
        $this->post($row->unsubscribeUrl());
        $this->post($confirm)->assertInertia(fn (Assert $p) => $p->where('state', 'used'));
    }

    public function test_csv_export_defaults_to_confirmed_subscribers(): void
    {
        $this->subscribeAndConfirm('yes@example.com');
        $this->post('/newsletter', ['email' => 'maybe@example.com']);
        $admin = User::where('role', 'admin')->firstOrFail();

        $body = $this->actingAs($admin)->get('/admin/newsletter/export')->streamedContent();
        $this->assertStringContainsString('yes@example.com', $body);
        $this->assertStringNotContainsString('maybe@example.com', $body);
        $pending = $this->actingAs($admin)->get('/admin/newsletter/export?status=pending')->streamedContent();
        $this->assertStringContainsString('maybe@example.com', $pending);
        $this->assertStringNotContainsString('yes@example.com', $pending);
    }

    public function test_unknown_newsletter_provider_is_refused(): void
    {
        config(['newsletter.provider' => 'invented']);
        $this->expectException(\RuntimeException::class);
        app(NewsletterProvider::class);
    }

    public function test_invalid_input_is_refused(): void
    {
        foreach ([['email' => ''], ['email' => 'not-an-email'], ['email' => str_repeat('a', 250).'@x.com'], ['email' => 'a@b.com', 'source' => 'admin']] as $payload) {
            $this->from('/')->post('/newsletter', $payload)->assertRedirect('/')->assertSessionHasErrors();
        }
        $this->assertSame(0, NewsletterSubscriber::count());
    }

    public function test_subscribe_endpoint_is_rate_limited(): void
    {
        for ($i = 1; $i <= 6; $i++) {
            $this->post('/newsletter', ['email' => "r{$i}@example.com"])->assertRedirect();
        }
        $this->post('/newsletter', ['email' => 'r7@example.com'])->assertStatus(429);
        $this->assertSame(6, NewsletterSubscriber::count());
    }

    public function test_newsletter_limit_is_not_consumed_by_other_throttled_routes(): void
    {
        for ($i = 0; $i < 8; $i++) {
            $this->delete('/wishlist'); // throttled bag/wishlist group
        }
        $this->post('/newsletter', ['email' => 'separate@example.com'])->assertRedirect()->assertSessionHasNoErrors();
        $this->assertSame(1, NewsletterSubscriber::count());
    }

    public function test_admin_list_is_admin_only_filterable_and_exports_csv(): void
    {
        $this->subscribeAndConfirm('alpha@example.com');
        $this->subscribeAndConfirm('=cmd@example.com');
        $this->post('/newsletter', ['email' => 'gone@example.com']);
        NewsletterSubscriber::where('email', 'gone@example.com')->first()->forceFill(['status' => 'unsubscribed', 'unsubscribed_at' => now()])->save();
        $this->post('/newsletter', ['email' => 'waiting@example.com']);

        $this->get('/admin/newsletter')->assertRedirect('/login?mode=admin');
        $customer = User::where('role', 'customer')->firstOrFail();
        $this->actingAs($customer)->get('/admin/newsletter')->assertForbidden();
        $this->actingAs($customer)->get('/admin/newsletter/export')->assertForbidden();

        $admin = User::where('role', 'admin')->firstOrFail();
        $this->actingAs($admin)->get('/admin/newsletter')->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminNewsletterPage')
            ->has('subscribers', 4)->where('pagination.total', 4)
            ->where('statusCounts.subscribed', 2)->where('statusCounts.unsubscribed', 1)->where('statusCounts.pending', 1)
            ->where('subscribers', fn ($rows) => collect($rows)->every(fn ($r) => ! array_key_exists('confirmation_token_hash', (array) $r))));
        $this->actingAs($admin)->get('/admin/newsletter?status=pending')->assertInertia(fn (Assert $page) => $page
            ->has('subscribers', 1)->where('subscribers.0.email', 'waiting@example.com')->where('subscribers.0.confirmedAt', null));
        $this->actingAs($admin)->get('/admin/newsletter?status=unsubscribed')->assertInertia(fn (Assert $page) => $page
            ->has('subscribers', 1)->where('subscribers.0.email', 'gone@example.com'));
        $this->actingAs($admin)->get('/admin/newsletter?search=ALP')->assertInertia(fn (Assert $page) => $page
            ->has('subscribers', 1)->where('subscribers.0.email', 'alpha@example.com'));
        // LIKE wildcards are literal.
        $this->actingAs($admin)->get('/admin/newsletter?search=%25')->assertInertia(fn (Assert $page) => $page->has('subscribers', 0));
        $this->actingAs($admin)->get('/admin/newsletter?status=bogus')->assertSessionHasErrors('status');

        $csv = $this->actingAs($admin)->get('/admin/newsletter/export?status=subscribed');
        $csv->assertOk();
        $this->assertStringContainsString('text/csv', $csv->headers->get('Content-Type'));
        $body = $csv->streamedContent();
        $lines = array_values(array_filter(explode("\n", trim($body))));
        $this->assertSame('email,status,source,confirmed_at,subscribed_at,unsubscribed_at', $lines[0]);
        $this->assertCount(3, $lines, 'header + 2 subscribed');
        $this->assertStringContainsString("'=cmd@example.com", $body, 'formula prefix neutralised');
        $this->assertStringNotContainsString('gone@example.com', $body);
        $this->assertStringNotContainsString('waiting@example.com', $body, 'unconfirmed addresses are not exported as subscribed');
    }

    public function test_csv_export_includes_every_row_beyond_one_chunk(): void
    {
        $now = now();
        $rows = [];
        for ($i = 1; $i <= 1203; $i++) {
            // Shuffled subscribed_at so id order and date order differ.
            $rows[] = ['email' => "bulk{$i}@example.com", 'status' => 'subscribed', 'source' => 'homepage',
                'subscribed_at' => $now->copy()->subMinutes(($i * 37) % 1203), 'created_at' => $now, 'updated_at' => $now];
        }
        foreach (array_chunk($rows, 400) as $chunk) {
            NewsletterSubscriber::insert($chunk);
        }

        $admin = User::where('role', 'admin')->firstOrFail();
        $body = $this->actingAs($admin)->get('/admin/newsletter/export')->streamedContent();
        $emails = array_map(fn ($l) => str_getcsv($l)[0], array_slice(array_values(array_filter(explode("\n", trim($body)))), 1));
        $this->assertCount(1203, $emails);
        $this->assertCount(1203, array_unique($emails), 'no duplicates');
    }

    public function test_csv_cell_neutralises_formula_prefixes(): void
    {
        foreach (['=1+1', '+1', '-1', '@SUM(A1)', "\tx", "\rx", '|cmd', ' =1+1'] as $v) {
            $this->assertSame("'".$v, NewsletterController::csvCell($v));
        }
        $this->assertSame('plain@example.com', NewsletterController::csvCell('plain@example.com'));
    }
}
