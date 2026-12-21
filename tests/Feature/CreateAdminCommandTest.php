<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class CreateAdminCommandTest extends TestCase
{
    use RefreshDatabase;

    public function test_creates_an_admin_with_a_hidden_password(): void
    {
        $this->artisan('benhur:create-admin', ['email' => ' Owner@Benhur.Example '])
            ->expectsQuestion('Password (min 12 characters)', 'grasse2026atelier')
            ->expectsQuestion('Repeat the password', 'grasse2026atelier')
            ->expectsOutputToContain('Administrator owner@benhur.example is ready')
            ->assertExitCode(0);

        $user = User::where('email', 'owner@benhur.example')->sole();
        $this->assertTrue($user->isAdmin());
        $this->assertTrue(Hash::check('grasse2026atelier', $user->password));
    }

    public function test_refuses_weak_or_mismatched_passwords_and_bad_email(): void
    {
        $this->artisan('benhur:create-admin', ['email' => 'owner@benhur.example'])
            ->expectsQuestion('Password (min 12 characters)', 'short1')->assertExitCode(1);
        $this->artisan('benhur:create-admin', ['email' => 'owner@benhur.example'])
            ->expectsQuestion('Password (min 12 characters)', 'grasse2026atelier')
            ->expectsQuestion('Repeat the password', 'grasse2026ateliex')->assertExitCode(1);
        $this->artisan('benhur:create-admin', ['email' => 'not-an-email'])->assertExitCode(1);
        $this->assertSame(0, User::count());
    }

    public function test_promoting_a_client_requires_confirmation(): void
    {
        $client = User::factory()->create(['email' => 'client@benhur.example', 'role' => User::ROLE_CUSTOMER]);

        $this->artisan('benhur:create-admin', ['email' => 'client@benhur.example'])
            ->expectsConfirmation('client@benhur.example is a client account. Promote it to administrator?', 'no')
            ->assertExitCode(1);
        $this->assertFalse($client->fresh()->isAdmin());

        $this->artisan('benhur:create-admin', ['email' => 'client@benhur.example'])
            ->expectsConfirmation('client@benhur.example is a client account. Promote it to administrator?', 'yes')
            ->expectsQuestion('Password (min 12 characters)', 'grasse2026atelier')
            ->expectsQuestion('Repeat the password', 'grasse2026atelier')
            ->assertExitCode(0);
        $this->assertTrue($client->fresh()->isAdmin());
    }
}
