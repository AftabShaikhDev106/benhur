<?php

namespace App\Http\Middleware;

use App\Models\PolicyPage;
use App\Services\Cart;
use App\Services\Catalogue;
use App\Services\Shopper;
use App\Services\Wishlist;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    /**
     * The catalogue (audit D1). The storefront copy is a once-prop: the browser
     * keeps it between Inertia visits and the server sends it again only when
     * the catalogue version changes (any product, variant/stock or collection
     * write) or after 10 minutes. Drafts are only ever serialised for
     * administrators inside the atelier, under a separate, always-fresh
     * `adminCatalog` prop — never in the `catalog` slot the browser keeps.
     *
     * @return array<string, mixed>
     */
    private function catalogue(Request $request): array
    {
        $atelier = $request->user()?->isAdmin() && $request->is('admin', 'admin/*');
        $this->forgetShared($atelier ? 'catalog' : 'adminCatalog');

        if ($atelier) {
            return ['adminCatalog' => fn () => app(Catalogue::class)->forAdmin()];
        }

        return [
            'catalog' => Inertia::once(fn () => app(Catalogue::class)->forStorefront())
                ->as('catalog:'.app(Catalogue::class)->version())
                ->until(600),
        ];
    }

    /**
     * Shared props live on a singleton: a long-lived worker (Octane, or several
     * requests in one test) would otherwise carry the previous request's
     * catalogue variant into this one.
     */
    private function forgetShared(string $key): void
    {
        $shared = Inertia::getShared();
        if (array_key_exists($key, $shared)) {
            unset($shared[$key]);
            Inertia::flushShared();
            Inertia::share($shared);
        }
    }

    public function share(Request $request): array
    {
        // Give guests their bag token on the first page view, so later
        // concurrent bag writes can never race to create two different tokens.
        if (! $request->user() && $request->hasSession()) {
            (new Shopper(null, $request->session()))->guestToken(true);
        }

        return [
            ...parent::share($request),
            'auth' => [
                'user' => fn () => $request->user() ? [
                    'id' => (string) $request->user()->id,
                    'firstName' => $request->user()->first_name,
                    'lastName' => $request->user()->last_name,
                    'email' => $request->user()->email,
                    'phone' => $request->user()->phone,
                    'role' => $request->user()->role,
                    'tier' => $request->user()->tier,
                    'isAuthenticated' => true,
                ] : null,
            ],
            ...$this->catalogue($request),
            'settings' => fn () => app(Catalogue::class)->settings(),
            'checkoutEnabled' => (bool) config('storefront.checkout_enabled'),
            // Published policy pages [{slug, title}] for the footer and registration (audit C2).
            'policies' => fn () => PolicyPage::navigation(),
            'homepage' => fn () => app(Catalogue::class)->homepage(),
            // Bag and wishlist are server-authoritative; shared so the header,
            // drawer and pages always show live prices and stock.
            'cart' => fn () => Cart::for($request->user(), $request->session())->summary(),
            'wishlist' => fn () => Wishlist::for($request->user(), $request->session())->visibleIds(),
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            // Route parameters for the useParams() navigation helper.
            'routeParams' => function () use ($request): array {
                $route = $request->route();
                if (! $route) {
                    return [];
                }
                $params = [];
                foreach ($route->parameterNames() as $name) {
                    $value = $route->parameter($name);
                    $params[$name] = is_object($value) && method_exists($value, 'getRouteKey')
                        ? (string) $value->getRouteKey()
                        : (string) $value;
                }

                return $params;
            },
        ];
    }
}
