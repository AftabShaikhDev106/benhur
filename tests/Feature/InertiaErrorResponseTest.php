<?php

namespace Tests\Feature;

use App\Mail\NewsletterConfirmation;
use App\Models\NewsletterSubscriber;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Session\TokenMismatchException;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Route;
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
            ->assertStatus(303)->assertRedirect('/')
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

    public function test_put_and_delete_are_redirected_with_303_so_the_browser_follows_with_get(): void
    {
        // A 302 after PUT/PATCH/DELETE is repeated by the browser with the same method.
        $customer = User::where('role', 'customer')->firstOrFail();
        $this->actingAs($customer);
        $profile = ['firstName' => 'Camille', 'lastName' => 'Laurent', 'email' => $customer->email, 'phone' => $customer->phone];
        for ($i = 0; $i < 10; $i++) {
            $this->from('/account/profile')->put('/account/profile', $profile);
        }
        $this->from('/account/profile')->withHeaders(self::INERTIA)->put('/account/profile', $profile)
            ->assertStatus(303)->assertRedirect('/account/profile')
            ->assertSessionHasErrors(['request']);

        Route::middleware('web')->delete('/__refused', fn () => abort(403));
        $this->from('/cart')->withHeaders(self::INERTIA)->delete('/__refused')
            ->assertStatus(303)->assertRedirect('/cart')
            ->assertSessionHasErrors(['request' => 'This action is not permitted.']);
    }

    public function test_expired_csrf_token_returns_to_the_form(): void
    {
        // CSRF is not enforced in tests, so raise the same exception the middleware throws.
        Route::middleware('web')->patch('/__expired', fn () => throw new TokenMismatchException);
        $this->from('/account/addresses')->withHeaders(self::INERTIA)->patch('/__expired')
            ->assertStatus(303)->assertRedirect('/account/addresses')
            ->assertSessionHasErrors(['request' => 'Your session expired. Please try again.']);
        $this->flushHeaders()->patch('/__expired')->assertStatus(419);
    }
}
