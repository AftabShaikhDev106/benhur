<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

/**
 * Enumerates EVERY registered route under /admin, so a new admin route that
 * forgets the `admin` middleware fails this test automatically.
 */
class AdminAuthorizationSweepTest extends TestCase
{
    use RefreshDatabase;

    /** @return list<array{0:string,1:string}> [method, uri with placeholder params] */
    private function adminRoutes(): array
    {
        $routes = [];
        foreach (Route::getRoutes() as $route) {
            if (! str_starts_with($route->uri(), 'admin')) {
                continue;
            }
            $uri = '/'.preg_replace('/\{[^}]+\}/', '1', $route->uri());
            foreach (array_diff($route->methods(), ['HEAD']) as $method) {
                $routes[] = [$method, $uri];
            }
        }

        return $routes;
    }

    public function test_every_admin_route_carries_the_admin_middleware(): void
    {
        $missing = collect(Route::getRoutes())
            ->filter(fn ($r) => str_starts_with($r->uri(), 'admin'))
            ->reject(fn ($r) => in_array('admin', $r->gatherMiddleware(), true))
            ->map(fn ($r) => implode('|', $r->methods()).' '.$r->uri())->values()->all();

        $this->assertSame([], $missing);
        $this->assertGreaterThan(20, count($this->adminRoutes()), 'sanity: admin routes discovered');
    }

    public function test_guests_and_customers_are_refused_on_every_admin_route(): void
    {
        $this->seed();
        $customer = User::where('role', 'customer')->firstOrFail();

        foreach ($this->adminRoutes() as [$method, $uri]) {
            $this->app['auth']->forgetGuards();
            $guest = $this->call($method, $uri);
            $this->assertContains($guest->getStatusCode(), [302, 401, 403, 419], "guest {$method} {$uri}");
            if ($guest->getStatusCode() === 302) {
                $this->assertStringContainsString('/login', (string) $guest->headers->get('Location'), "guest {$method} {$uri}");
            }

            $asCustomer = $this->actingAs($customer)->call($method, $uri);
            $this->assertSame(403, $asCustomer->getStatusCode(), "customer {$method} {$uri}");
        }
    }
}
