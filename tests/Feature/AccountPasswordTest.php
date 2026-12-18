<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AccountPasswordTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->user = User::where('email', 'camille.laurent@example.com')->firstOrFail();
    }

    public function test_requires_sign_in(): void
    {
        $this->put('/account/password', ['password' => 'x'])->assertRedirect('/login');
    }

    public function test_changes_password_and_signs_out_other_devices(): void
    {
        DB::table('sessions')->insert(['id' => 'other-device', 'user_id' => $this->user->id, 'payload' => '', 'last_activity' => time()]);
        $oldRemember = $this->user->remember_token;

        $this->actingAs($this->user)->get('/account/profile')->assertInertia(fn (Assert $p) => $p->where('hasPassword', true));
        $this->actingAs($this->user)->from('/account/profile')->put('/account/password', [
            'currentPassword' => 'password', 'password' => 'grasse-rose-7', 'password_confirmation' => 'grasse-rose-7',
        ])->assertRedirect('/account/profile')->assertSessionHasNoErrors()->assertSessionHas('success');

        $fresh = $this->user->fresh();
        $this->assertTrue(Hash::check('grasse-rose-7', $fresh->password));
        $this->assertNotSame($oldRemember, $fresh->remember_token);
        $this->assertSame(0, DB::table('sessions')->where('id', 'other-device')->count());
        $this->assertAuthenticatedAs($fresh);
    }

    public function test_refuses_wrong_current_password_weak_mismatched_and_unchanged(): void
    {
        $cases = [
            [['currentPassword' => 'wrong', 'password' => 'grasse-rose-7', 'password_confirmation' => 'grasse-rose-7'], 'currentPassword'],
            [['currentPassword' => '', 'password' => 'grasse-rose-7', 'password_confirmation' => 'grasse-rose-7'], 'currentPassword'],
            [['currentPassword' => 'password', 'password' => 'short', 'password_confirmation' => 'short'], 'password'],
            [['currentPassword' => 'password', 'password' => 'grasse-rose-7', 'password_confirmation' => 'grasse-rose-8'], 'password'],
            [['currentPassword' => 'password', 'password' => 'password', 'password_confirmation' => 'password'], 'password'],
        ];
        foreach ($cases as [$payload, $field]) {
            $this->actingAs($this->user)->from('/account/profile')->put('/account/password', $payload)
                ->assertSessionHasErrorsIn('password', $field);
        }
        $this->assertTrue(Hash::check('password', $this->user->fresh()->password));
    }

    public function test_imported_client_without_password_can_set_one(): void
    {
        $imported = User::factory()->create(['role' => User::ROLE_CUSTOMER]);
        $imported->forceFill(['password' => null])->save();

        $this->actingAs($imported)->get('/account/profile')->assertInertia(fn (Assert $p) => $p->where('hasPassword', false));
        $this->actingAs($imported)->put('/account/password', ['password' => 'grasse-rose-7', 'password_confirmation' => 'grasse-rose-7'])
            ->assertSessionHasNoErrors();
        $this->assertTrue(Hash::check('grasse-rose-7', $imported->fresh()->password));
    }

    public function test_is_rate_limited(): void
    {
        for ($i = 0; $i < 6; $i++) {
            $this->actingAs($this->user)->put('/account/password', ['currentPassword' => 'wrong', 'password' => 'grasse-rose-7', 'password_confirmation' => 'grasse-rose-7']);
        }
        $this->actingAs($this->user)->put('/account/password', ['currentPassword' => 'wrong', 'password' => 'grasse-rose-7', 'password_confirmation' => 'grasse-rose-7'])
            ->assertStatus(429);
    }
}
