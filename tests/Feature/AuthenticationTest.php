<?php

namespace Tests\Feature;

use App\Http\Requests\Auth\LoginRequest;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Hashing\HashManager;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AuthenticationTest extends TestCase
{
    use RefreshDatabase;

    private function customer(array $attributes = []): User
    {
        return User::factory()->create($attributes + ['phone' => '+91 98201 55148']);
    }

    public function test_guests_are_redirected_from_account_and_admin_areas(): void
    {
        $this->get('/account')->assertRedirect('/login');
        $this->get('/account/orders')->assertRedirect('/login');
        $this->get('/admin')->assertRedirect('/login?mode=admin');
        $this->get('/admin/products')->assertRedirect('/login?mode=admin');
    }

    public function test_customers_cannot_access_the_admin_area(): void
    {
        $this->actingAs($this->customer())->get('/admin')->assertForbidden();
        $this->actingAs($this->customer(['email' => 'b@example.com', 'phone' => null]))->get('/admin/orders')->assertForbidden();
    }

    public function test_admins_can_access_the_admin_area(): void
    {
        $admin = User::factory()->admin()->create();

        $this->actingAs($admin)->get('/admin')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('admin/AdminDashboardPage'));
    }

    public function test_customer_can_log_in_with_email_and_is_sent_to_account(): void
    {
        $user = $this->customer(['email' => 'camille@example.com']);

        $this->post('/login', ['identifier' => 'Camille@Example.com ', 'password' => 'password'])
            ->assertRedirect('/account');

        $this->assertAuthenticatedAs($user);
    }

    public function test_customer_can_log_in_with_phone_number_in_any_format(): void
    {
        $user = $this->customer();

        $this->post('/login', ['identifier' => '+91-9820155148', 'password' => 'password'])
            ->assertRedirect('/account');

        $this->assertAuthenticatedAs($user);
    }

    public function test_ambiguous_phone_numbers_do_not_authenticate(): void
    {
        $this->customer(['email' => 'one@example.com']);
        $this->customer(['email' => 'two@example.com']);

        $this->post('/login', ['identifier' => '+91 98201 55148', 'password' => 'password'])
            ->assertSessionHasErrors('identifier');
        $this->assertGuest();
    }

    public function test_wrong_password_is_rejected(): void
    {
        $user = $this->customer();

        $this->post('/login', ['identifier' => $user->email, 'password' => 'wrong-password'])
            ->assertSessionHasErrors('identifier');
        $this->assertGuest();
    }

    public function test_imported_accounts_without_password_cannot_log_in(): void
    {
        $user = $this->customer(['password' => null]);

        $this->post('/login', ['identifier' => $user->email, 'password' => ''])->assertSessionHasErrors();
        $this->post('/login', ['identifier' => $user->email, 'password' => 'anything'])->assertSessionHasErrors('identifier');
        $this->assertGuest();
    }

    public function test_login_is_rate_limited(): void
    {
        $user = $this->customer();
        foreach (range(1, 5) as $_) {
            $this->post('/login', ['identifier' => $user->email, 'password' => 'nope']);
        }

        // The remaining seconds can tick from 60 to 59 between requests: match the message, not the exact count.
        $this->post('/login', ['identifier' => $user->email, 'password' => 'password'])
            ->assertSessionHasErrors('identifier');
        $this->assertMatchesRegularExpression(
            '/^Too many sign-in attempts\. Please try again in (59|60) seconds\.$/',
            session('errors')->first('identifier'),
        );
        $this->assertGuest();
    }

    public function test_admin_returns_to_intended_admin_url_after_login(): void
    {
        $admin = User::factory()->admin()->create();

        $this->get('/admin/collections')->assertRedirect('/login?mode=admin');
        $this->post('/login', ['identifier' => $admin->email, 'password' => 'password'])
            ->assertRedirect(url('/admin/collections'));
    }

    public function test_admin_ignores_intended_storefront_urls(): void
    {
        $admin = User::factory()->admin()->create();

        $this->get('/account/orders');
        $this->post('/login', ['identifier' => $admin->email, 'password' => 'password'])
            ->assertRedirect('/admin');
    }

    public function test_customer_is_never_redirected_into_admin_after_login(): void
    {
        $user = $this->customer();

        $this->get('/admin/products');
        $this->post('/login', ['identifier' => $user->email, 'password' => 'password'])
            ->assertRedirect('/account');
    }

    public function test_registration_creates_a_customer_and_ignores_privilege_fields(): void
    {
        $this->post('/register', [
            'firstName' => 'Aanya',
            'lastName' => 'Rao',
            'email' => 'Aanya@Example.com',
            'phone' => '+91 90000 11111',
            'password' => 'secret-password',
            'password_confirmation' => 'secret-password',
            'acceptTerms' => true,
            'role' => 'admin',
            'tier' => 'Collector',
        ])->assertRedirect('/account');

        $user = User::where('email', 'aanya@example.com')->sole();
        $this->assertSame('customer', $user->fresh()->role);
        $this->assertSame('Private Client', $user->fresh()->tier);
        $this->assertAuthenticatedAs($user);
        $this->assertNotSame('secret-password', $user->password);
    }

    public function test_registration_validates_input(): void
    {
        $this->customer(['email' => 'taken@example.com']);

        $this->post('/register', [
            'firstName' => '',
            'lastName' => 'Rao',
            'email' => 'TAKEN@example.com',
            'password' => 'short',
            'password_confirmation' => 'different',
        ])->assertSessionHasErrors(['firstName', 'email', 'password', 'acceptTerms']);
        $this->assertGuest();
    }

    public function test_authenticated_users_are_redirected_away_from_guest_pages(): void
    {
        $this->actingAs($this->customer())->get('/login')->assertRedirect('/account');
        $this->actingAs(User::factory()->admin()->create())->get('/register')->assertRedirect('/admin');
    }

    public function test_logout_ends_the_session(): void
    {
        $this->actingAs($this->customer())->post('/logout')->assertRedirect('/');
        $this->assertGuest();
    }

    public function test_session_is_shared_with_the_frontend_without_secrets(): void
    {
        $user = $this->customer(['first_name' => 'Camille']);

        $this->actingAs($user)->get('/')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.firstName', 'Camille')
                ->where('auth.user.role', 'customer')
                ->where('auth.user.isAuthenticated', true)
                ->missing('auth.user.password')
                ->missing('auth.user.remember_token'));

        auth()->logout();
        $this->get('/')->assertInertia(fn (Assert $page) => $page->where('auth.user', null));
    }

    public function test_local_demo_accounts_are_not_exposed_outside_local(): void
    {
        $this->get('/login')->assertInertia(fn (Assert $page) => $page->where('demoAccounts', null));
    }

    public function test_profile_can_be_viewed_and_updated(): void
    {
        $user = $this->customer();

        $this->actingAs($user)->get('/account/profile')
            ->assertInertia(fn (Assert $page) => $page
                ->component('customer/AccountProfilePage')
                ->where('profile.email', $user->email));

        $this->actingAs($user)->put('/account/profile', [
            'firstName' => 'Camille',
            'lastName' => 'Laurent',
            'email' => 'NEW@example.com',
            'phone' => '',
            'dateOfBirth' => '1990-04-02',
            'preferredLanguage' => 'Français',
            'currentPassword' => 'password', // required because the email changes
        ])->assertRedirect()->assertSessionHas('success');

        $user->refresh();
        $this->assertSame(['Camille', 'new@example.com', null, 'Français', '1990-04-02'], [
            $user->first_name, $user->email, $user->phone, $user->preferred_language, $user->date_of_birth->toDateString(),
        ]);
    }

    public function test_profile_update_rejects_another_users_email_and_future_birth_dates(): void
    {
        $this->customer(['email' => 'other@example.com', 'phone' => null]);
        $user = $this->customer();

        $this->actingAs($user)->put('/account/profile', [
            'firstName' => 'Camille',
            'lastName' => 'Laurent',
            'email' => 'other@example.com',
            'dateOfBirth' => now()->addDay()->toDateString(),
            'preferredLanguage' => 'Klingon',
        ])->assertSessionHasErrors(['email', 'dateOfBirth', 'preferredLanguage']);
    }

    public function test_unknown_accounts_still_cost_one_password_hash(): void
    {
        // Audit S6: no fast path that reveals whether an account exists.
        $this->customer(['email' => 'known@example.com']);
        User::factory()->create(['email' => 'imported@example.com', 'password' => null, 'phone' => null]);
        $this->post('/login', ['identifier' => 'nobody@example.com', 'password' => 'x']); // warms the cached timing hash

        $hasher = new class($this->app) extends HashManager
        {
            public int $checks = 0;

            public function check($value, $hashedValue, array $options = []): bool
            {
                $this->checks++;

                return parent::check($value, $hashedValue, $options);
            }
        };
        $this->app->instance('hash', $hasher);
        Hash::clearResolvedInstance('hash');
        Auth::forgetGuards();

        foreach (['nobody2@example.com', 'imported@example.com', 'known@example.com', '+91 00000 00000'] as $identifier) {
            $hasher->checks = 0;
            $this->post('/login', ['identifier' => $identifier, 'password' => 'wrong-password'])
                ->assertSessionHasErrors(['identifier' => 'These credentials do not match our records.']);
            $this->assertSame(1, $hasher->checks, "exactly one hash check for {$identifier}");
            $this->assertGuest();
        }
    }

    public function test_phone_lookup_uses_the_digits_expression_index(): void
    {
        // Audit D4: the login query and the index must share one expression.
        DB::statement('SET LOCAL enable_seqscan = off');
        $plan = collect(DB::select('EXPLAIN SELECT id FROM users WHERE '.LoginRequest::PHONE_DIGITS.' = ?', ['919820155148']))
            ->map(fn ($row) => (array) $row)->flatten()->implode("\n");
        $this->assertStringContainsString('users_phone_digits_index', $plan);
    }
}
