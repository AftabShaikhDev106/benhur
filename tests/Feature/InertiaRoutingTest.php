<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class InertiaRoutingTest extends TestCase
{
    use RefreshDatabase;

    public static function storefrontPages(): array
    {
        return [
            'home' => ['/', 'storefront/HomePage'],
            'catalogue' => ['/fragrances', 'storefront/CataloguePage'],
            'collections' => ['/collections', 'storefront/CollectionsPage'],
            'search' => ['/search', 'storefront/SearchPage'],
            'cart' => ['/cart', 'storefront/CartPage'],
            'wishlist' => ['/wishlist', 'storefront/WishlistPage'],
            'login' => ['/login', 'auth/LoginPage'],
            'register' => ['/register', 'auth/RegisterPage'],
        ];
    }

    #[DataProvider('storefrontPages')]
    public function test_storefront_pages_render_the_expected_inertia_component(string $uri, string $component): void
    {
        $this->get($uri)
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component($component));
    }

    public function test_route_parameters_are_shared_for_use_params(): void
    {
        $this->seed(); // detail pages return 404 for slugs that are not published fragrances
        $this->get('/fragrances/ambre-imperial')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('storefront/ProductDetailPage')
                ->where('routeParams.slug', 'ambre-imperial'));
    }

    public function test_legacy_account_auth_urls_redirect_to_canonical_routes(): void
    {
        $this->get('/account/login')->assertRedirect('/login');
        $this->get('/account/register')->assertRedirect('/register');
    }

    public function test_admin_dashboard_alias_redirects_for_admins(): void
    {
        $admin = User::factory()->admin()->create();
        $this->actingAs($admin)->get('/admin/dashboard')->assertRedirect('/admin');
    }

    public function test_unknown_urls_fall_back_to_home(): void
    {
        $this->get('/does-not-exist')->assertRedirect(route('home'));
    }
}
