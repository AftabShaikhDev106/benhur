<?php

namespace Tests\Feature;

use App\Http\Controllers\Admin\NewsletterController;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\URL;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class NewsletterTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_subscription_is_persisted_normalised_and_idempotent(): void
    {
        $this->from('/')->post('/newsletter', ['email' => '  Reader@Example.COM ', 'source' => 'footer'])
            ->assertRedirect('/')->assertSessionHasNoErrors();

        $row = NewsletterSubscriber::sole();
        $this->assertSame('reader@example.com', $row->email);
        $this->assertSame('subscribed', $row->status);
        $this->assertSame('footer', $row->source);
        $this->assertNotNull($row->subscribed_at);

        // Repeat (different case, other form): same single row, unchanged.
        $first = $row->subscribed_at;
        $this->travel(5)->minutes();
        $this->from('/')->post('/newsletter', ['email' => 'READER@example.com', 'source' => 'homepage'])
            ->assertRedirect('/')->assertSessionHasNoErrors();
        $this->assertSame(1, NewsletterSubscriber::count());
        $this->assertTrue($row->fresh()->subscribed_at->equalTo($first));
        $this->assertSame('footer', $row->fresh()->source);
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

    public function test_signed_unsubscribe_requires_confirmation_and_is_not_overridden_by_the_form(): void
    {
        $this->post('/newsletter', ['email' => 'leave@example.com']);
        $subscriber = NewsletterSubscriber::sole();
        $url = $subscriber->unsubscribeUrl();

        // Visiting the link changes nothing (mail scanners prefetch links).
        $this->get($url)->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('storefront/NewsletterUnsubscribePage')
            ->where('email', 'leave@example.com')->where('unsubscribed', false)->where('action', $url));
        $this->assertSame('subscribed', $subscriber->fresh()->status);

        $this->from($url)->post($url)->assertRedirect($url);
        $this->assertSame('unsubscribed', $subscriber->fresh()->status);
        $this->assertNotNull($subscriber->fresh()->unsubscribed_at);
        $this->get($url)->assertInertia(fn (Assert $page) => $page->where('unsubscribed', true));

        // The public form cannot override an opt-out (anyone could type the address).
        $this->from('/')->post('/newsletter', ['email' => 'leave@example.com'])->assertRedirect('/')->assertSessionHasNoErrors();
        $this->assertSame(1, NewsletterSubscriber::count());
        $this->assertSame('unsubscribed', $subscriber->fresh()->status);
        $this->assertNotNull($subscriber->fresh()->unsubscribed_at);
    }

    public function test_unsubscribe_link_cannot_be_forged(): void
    {
        $this->post('/newsletter', ['email' => 'a@example.com']);
        $this->post('/newsletter', ['email' => 'b@example.com']);
        [$a, $b] = NewsletterSubscriber::orderBy('id')->get()->all();

        $this->get("/newsletter/unsubscribe/{$b->id}")->assertForbidden();
        $this->post("/newsletter/unsubscribe/{$b->id}")->assertForbidden();
        // A's signature does not work for B's id.
        $forged = str_replace("/unsubscribe/{$a->id}?", "/unsubscribe/{$b->id}?", $a->unsubscribeUrl());
        $this->post($forged)->assertForbidden();
        $this->assertSame('subscribed', $b->fresh()->status);
    }

    public function test_admin_list_is_admin_only_filterable_and_exports_csv(): void
    {
        $this->post('/newsletter', ['email' => 'alpha@example.com']);
        $this->post('/newsletter', ['email' => '=cmd@example.com']);
        $this->post('/newsletter', ['email' => 'gone@example.com']);
        NewsletterSubscriber::where('email', 'gone@example.com')->first()->forceFill(['status' => 'unsubscribed', 'unsubscribed_at' => now()])->save();

        $this->get('/admin/newsletter')->assertRedirect('/login?mode=admin');
        $customer = User::where('role', 'customer')->firstOrFail();
        $this->actingAs($customer)->get('/admin/newsletter')->assertForbidden();
        $this->actingAs($customer)->get('/admin/newsletter/export')->assertForbidden();

        $admin = User::where('role', 'admin')->firstOrFail();
        $this->actingAs($admin)->get('/admin/newsletter')->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminNewsletterPage')
            ->has('subscribers', 3)->where('pagination.total', 3)
            ->where('statusCounts.subscribed', 2)->where('statusCounts.unsubscribed', 1));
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
        $this->assertSame('email,status,source,subscribed_at,unsubscribed_at', $lines[0]);
        $this->assertCount(3, $lines, 'header + 2 subscribed');
        $this->assertStringContainsString("'=cmd@example.com", $body, 'formula prefix neutralised');
        $this->assertStringNotContainsString('gone@example.com', $body);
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
