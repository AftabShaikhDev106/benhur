<?php

namespace Tests\Feature;

use App\Http\Controllers\Auth\PasswordResetController;
use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Password;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->user = User::where('email', 'camille.laurent@example.com')->firstOrFail();
    }

    private function reset(string $token, string $password = 'N3w-secret-pass', ?string $email = null)
    {
        return $this->post('/reset-password', [
            'token' => $token, 'email' => $email ?? $this->user->email,
            'password' => $password, 'password_confirmation' => $password,
        ]);
    }

    public function test_pages_render_for_guests_only(): void
    {
        $this->get('/forgot-password')->assertInertia(fn (Assert $p) => $p->component('auth/ForgotPasswordPage'));
        $this->get('/reset-password/abc?email=a@b.c')->assertInertia(fn (Assert $p) => $p
            ->component('auth/ResetPasswordPage')->where('token', 'abc')->where('email', 'a@b.c'));
        $this->actingAs($this->user)->get('/forgot-password')->assertRedirect();
    }

    public function test_request_responds_identically_for_known_and_unknown_emails(): void
    {
        Notification::fake();

        $this->post('/forgot-password', ['email' => ' Camille.Laurent@Example.com '])
            ->assertSessionHas('success', PasswordResetController::GENERIC_SENT);
        $this->post('/forgot-password', ['email' => 'nobody@example.com'])
            ->assertSessionHas('success', PasswordResetController::GENERIC_SENT);
        $this->post('/forgot-password', ['email' => 'not-an-email'])->assertSessionHasErrors('email');

        Notification::assertSentTo($this->user, ResetPassword::class);
        Notification::assertSentTimes(ResetPassword::class, 1);
    }

    public function test_valid_token_resets_password_once_and_revokes_sessions(): void
    {
        $token = Password::createToken($this->user);
        $stored = DB::table('password_reset_tokens')->where('email', $this->user->email)->value('token');
        $this->assertNotSame($token, $stored, 'token is stored hashed, never in plaintext');
        $this->assertTrue(Hash::check($token, $stored));
        DB::table('sessions')->insert(['id' => 'other-device', 'user_id' => $this->user->id, 'payload' => '', 'last_activity' => time()]);

        $this->reset($token)->assertRedirect('/login')->assertSessionHas('success');
        $this->assertTrue(Hash::check('N3w-secret-pass', $this->user->fresh()->password));
        $this->assertSame(0, DB::table('sessions')->where('user_id', $this->user->id)->count());

        // Single use.
        $this->reset($token, 'An0ther-secret')->assertSessionHasErrors('email');
        $this->assertTrue(Hash::check('N3w-secret-pass', $this->user->fresh()->password));

        $this->post('/login', ['identifier' => $this->user->email, 'password' => 'N3w-secret-pass'])->assertRedirect();
        $this->assertAuthenticatedAs($this->user->fresh());
    }

    public function test_expired_wrong_or_mismatched_tokens_are_refused(): void
    {
        $token = Password::createToken($this->user);
        $this->reset('wrong-token')->assertSessionHasErrors('email');
        $this->reset($token, email: 'someone-else@example.com')->assertSessionHasErrors('email');

        $this->travel(61)->minutes();
        $this->reset($token)->assertSessionHasErrors('email');
        $this->assertFalse(Hash::check('N3w-secret-pass', (string) $this->user->fresh()->password));
    }

    public function test_password_rules_apply(): void
    {
        $token = Password::createToken($this->user);
        $this->post('/reset-password', ['token' => $token, 'email' => $this->user->email, 'password' => 'short', 'password_confirmation' => 'short'])
            ->assertSessionHasErrors('password');
        $this->post('/reset-password', ['token' => $token, 'email' => $this->user->email, 'password' => 'Long-enough-1', 'password_confirmation' => 'different'])
            ->assertSessionHasErrors('password');
    }

    public function test_imported_clients_without_a_password_can_set_one(): void
    {
        $this->user->forceFill(['password' => null])->save();
        $this->reset(Password::createToken($this->user))->assertRedirect('/login');
        $this->assertTrue(Hash::check('N3w-secret-pass', $this->user->fresh()->password));
    }

    public function test_endpoints_are_rate_limited(): void
    {
        Notification::fake();
        for ($i = 0; $i < 5; $i++) {
            $this->post('/forgot-password', ['email' => "x{$i}@example.com"]);
        }
        $this->post('/forgot-password', ['email' => 'x9@example.com'])->assertStatus(429);
    }

    public function test_reset_link_points_at_the_storefront_reset_page(): void
    {
        Notification::fake();
        $this->post('/forgot-password', ['email' => $this->user->email]);
        Notification::assertSentTo($this->user, ResetPassword::class, function (ResetPassword $n) {
            $url = $n->toMail($this->user)->actionUrl;

            return str_contains($url, '/reset-password/'.$n->token) && str_contains($url, 'email='.urlencode($this->user->email));
        });
    }

    public function test_reset_email_is_branded_and_escapes_the_name(): void
    {
        $this->user->forceFill(['first_name' => '<b>Camille</b>'])->save();
        Notification::fake();
        $this->post('/forgot-password', ['email' => $this->user->email]);
        Notification::assertSentTo($this->user, ResetPassword::class, function (ResetPassword $n) {
            $mail = $n->toMail($this->user);
            $html = (string) $mail->render();
            $text = view($mail->view['text'], $mail->viewData)->render();

            return $mail->subject === 'Reset your Maison Benhur password'
                && str_contains($html, 'Choose a new password')
                && str_contains($html, 'valid for 60 minutes')
                && str_contains($html, e($mail->actionUrl))
                && str_contains($html, '&lt;b&gt;Camille&lt;/b&gt;')
                && ! str_contains($html, '<b>Camille</b>')
                && str_contains($text, $mail->actionUrl) && ! str_contains($text, '<table');
        });
    }
}
