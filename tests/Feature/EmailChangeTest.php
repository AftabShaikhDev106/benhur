<?php

namespace Tests\Feature;

use App\Models\User;
use App\Notifications\EmailAddressChanged;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

/** Email change requires the current password (PRE_LAUNCH_AUDIT S2). */
class EmailChangeTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        Notification::fake();
        $this->user = User::factory()->create(['email' => 'camille@example.com', 'email_verified_at' => now()]);
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'firstName' => 'Camille', 'lastName' => 'Laurent', 'email' => 'camille@example.com', 'phone' => '',
            'dateOfBirth' => '', 'preferredLanguage' => 'English',
        ], $overrides);
    }

    public function test_email_change_without_or_with_wrong_password_is_refused(): void
    {
        $this->actingAs($this->user)->put('/account/profile', $this->payload(['email' => 'thief@example.com']))
            ->assertSessionHasErrors(['currentPassword' => 'Enter your current password to change your email address.']);
        $this->actingAs($this->user)->put('/account/profile', $this->payload(['email' => 'thief@example.com', 'currentPassword' => 'guess']))
            ->assertSessionHasErrors(['currentPassword' => 'The current password is incorrect.']);

        $this->assertSame('camille@example.com', $this->user->fresh()->email);
        $this->assertNotNull($this->user->fresh()->email_verified_at);
        Notification::assertNothingSent();
    }

    public function test_other_profile_fields_still_save_without_a_password(): void
    {
        $this->actingAs($this->user)->put('/account/profile', $this->payload(['firstName' => 'Camilla', 'email' => ' CAMILLE@example.com ']))
            ->assertSessionHasNoErrors()->assertSessionHas('success', 'Profile updated.');
        $this->assertSame('Camilla', $this->user->fresh()->first_name);
        Notification::assertNothingSent();
    }

    public function test_successful_change_resets_verification_signs_out_other_devices_and_notifies_old_address(): void
    {
        DB::table('sessions')->insert(['id' => 'other-device', 'user_id' => $this->user->id, 'payload' => '', 'last_activity' => time()]);
        $oldToken = $this->user->remember_token;

        $this->actingAs($this->user)->put('/account/profile', $this->payload(['email' => 'New.Camille@Example.com', 'currentPassword' => 'password']))
            ->assertSessionHasNoErrors()->assertSessionHas('success');

        $fresh = $this->user->fresh();
        $this->assertSame('new.camille@example.com', $fresh->email);
        $this->assertNull($fresh->email_verified_at, 'new address is unverified');
        $this->assertNotSame($oldToken, $fresh->remember_token);
        $this->assertSame(0, DB::table('sessions')->where('id', 'other-device')->count());
        $this->assertAuthenticatedAs($fresh);

        Notification::assertSentOnDemand(EmailAddressChanged::class, function ($n, $channels, $notifiable) {
            return $notifiable->routes['mail'] === 'camille@example.com' && $n->newEmailMasked === 'n•••••••••e@example.com';
        });

        // Sign-in now works only with the new address; password reset goes to the new address.
        auth()->logout();
        $this->post('/login', ['identifier' => 'camille@example.com', 'password' => 'password'])->assertSessionHasErrors('identifier');
        $this->post('/login', ['identifier' => 'new.camille@example.com', 'password' => 'password'])->assertRedirect('/account');
    }

    public function test_cannot_take_an_address_already_in_use(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);
        $this->actingAs($this->user)->put('/account/profile', $this->payload(['email' => 'taken@example.com', 'currentPassword' => 'password']))
            ->assertSessionHasErrors('email');
        $this->assertSame('camille@example.com', $this->user->fresh()->email);
    }

    public function test_account_without_password_must_set_one_first(): void
    {
        $this->user->forceFill(['password' => null])->save();
        $this->actingAs($this->user)->put('/account/profile', $this->payload(['email' => 'new@example.com', 'currentPassword' => 'anything']))
            ->assertSessionHasErrors('email');
        $this->assertSame('camille@example.com', $this->user->fresh()->email);
    }

    public function test_guests_cannot_change_profiles_and_attempts_are_throttled(): void
    {
        $this->put('/account/profile', $this->payload(['email' => 'x@example.com']))->assertRedirect('/login');

        for ($i = 0; $i < 10; $i++) {
            $this->actingAs($this->user)->put('/account/profile', $this->payload(['email' => 'thief@example.com', 'currentPassword' => "guess{$i}"]));
        }
        $this->actingAs($this->user)->put('/account/profile', $this->payload(['email' => 'thief@example.com', 'currentPassword' => 'password']))
            ->assertStatus(429);
        $this->assertSame('camille@example.com', $this->user->fresh()->email);
    }

    public function test_mask_hides_most_of_the_new_address(): void
    {
        $this->assertSame('c•••••e@example.com', EmailAddressChanged::mask('camille@example.com'));
        $this->assertSame('a•@x.in', EmailAddressChanged::mask('ab@x.in'));
    }
}
