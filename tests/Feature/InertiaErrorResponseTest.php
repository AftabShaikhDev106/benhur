<?php

namespace Tests\Feature;

use App\Mail\NewsletterConfirmation;
use App\Models\NewsletterSubscriber;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/** Audit F4: throttled / refused Inertia form posts return to the form with a readable message. */
class InertiaErrorResponseTest extends TestCase
{
    use RefreshDatabase;

    private const INERTIA = ['X-Inertia' => 'true', 'X-Requested-With' => 'XMLHttpRequest'];

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        Mail::fake();
    }

    public function test_throttled_inertia_post_redirects_back_with_a_message(): void
    {
        for ($i = 1; $i <= 6; $i++) {
            $this->from('/')->withHeaders(self::INERTIA)->post('/newsletter', ['email' => "r{$i}@example.com"]);
        }
        $this->from('/')->withHeaders(self::INERTIA)->post('/newsletter', ['email' => 'r7@example.com'])
            ->assertRedirect('/')
            ->assertSessionHasErrors(['request']);
        $this->assertMatchesRegularExpression('/^Too many attempts\. Please try again in \d+ seconds?\.$/', session('errors')->first('request'));
        $this->assertSame(6, NewsletterSubscriber::count());
    }

    public function test_refused_confirmation_post_redirects_back_with_a_message(): void
    {
        $this->post('/newsletter', ['email' => 'reader@example.com']);
        $url = null;
        Mail::assertQueued(NewsletterConfirmation::class, function (NewsletterConfirmation $m) use (&$url) {
            $url = $m->confirmUrl;

            return true;
        });
        $forged = preg_replace('/signature=[0-9a-f]+/', 'signature=deadbeef', $url);

        $this->from($url)->withHeaders(self::INERTIA)->post($forged)
            ->assertRedirect($url)
            ->assertSessionHasErrors(['request' => 'This action is not permitted.']);
        $this->assertSame(NewsletterSubscriber::PENDING, NewsletterSubscriber::sole()->status);
    }

    public function test_plain_requests_and_inertia_gets_keep_their_status_codes(): void
    {
        for ($i = 1; $i <= 6; $i++) {
            $this->post('/newsletter', ['email' => "p{$i}@example.com"]);
        }
        $this->post('/newsletter', ['email' => 'p7@example.com'])->assertStatus(429);
        $this->withHeaders(self::INERTIA)->get('/newsletter/confirm/999999/'.str_repeat('a', 64))->assertForbidden();
    }
}
