<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/** Per-IP throttles on sign-in and registration (PRE_LAUNCH_AUDIT S1). */
class AuthRateLimitTest extends TestCase
{
    use RefreshDatabase;

    private function attempt(string $identifier, string $password = 'wrong-password', string $ip = '203.0.113.7')
    {
        return $this->withServerVariables(['REMOTE_ADDR' => $ip])
            ->post('/login', ['identifier' => $identifier, 'password' => $password]);
    }

    private function register(int $i, string $ip = '203.0.113.7')
    {
        return $this->withServerVariables(['REMOTE_ADDR' => $ip])->post('/register', [
            'firstName' => 'Test', 'lastName' => "Client{$i}", 'email' => "client{$i}@example.com",
            'password' => 'grasse-rose-7', 'password_confirmation' => 'grasse-rose-7', 'acceptTerms' => true,
        ]);
    }

    public function test_one_ip_cannot_try_many_accounts(): void
    {
        // 20 different accounts (each under its own 5-failure limit) from one IP…
        for ($i = 1; $i <= 20; $i++) {
            $this->attempt("victim{$i}@example.com")->assertSessionHasErrors('identifier');
        }
        // …then the IP bucket closes, even for a fresh identifier.
        $this->attempt('victim21@example.com')->assertStatus(429);

        // Another IP is unaffected.
        $this->attempt('victim21@example.com', 'wrong', '198.51.100.9')->assertSessionHasErrors('identifier');

        // The bucket reopens after a minute.
        $this->travel(61)->seconds();
        $this->attempt('victim22@example.com')->assertSessionHasErrors('identifier');
    }

    public function test_a_legitimate_customer_with_a_few_typos_still_signs_in(): void
    {
        $user = User::factory()->create(['email' => 'camille@example.com']);
        $this->attempt('camille@example.com', 'typo-1');
        $this->attempt('camille@example.com', 'typo-2');
        $this->attempt('camille@example.com', 'password')->assertRedirect('/account');
        $this->assertAuthenticatedAs($user);
    }

    public function test_registration_is_limited_per_ip(): void
    {
        for ($i = 1; $i <= 10; $i++) {
            $this->register($i)->assertRedirect('/account');
            auth()->logout();
        }
        $this->register(11)->assertStatus(429);
        $this->assertSame(10, User::count());

        $this->register(12, '198.51.100.9')->assertRedirect('/account');
        $this->travel(11)->minutes();
        auth()->logout();
        $this->register(13)->assertRedirect('/account');
    }

    public function test_login_and_registration_use_separate_buckets(): void
    {
        for ($i = 1; $i <= 20; $i++) {
            $this->attempt("someone{$i}@example.com");
        }
        $this->attempt('someone21@example.com')->assertStatus(429);
        // Exhausting sign-in does not block creating an account (or the reset form).
        $this->register(1)->assertRedirect('/account');
        auth()->logout();
        $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.7'])
            ->post('/forgot-password', ['email' => 'client1@example.com'])->assertSessionHas('success');
    }
}
