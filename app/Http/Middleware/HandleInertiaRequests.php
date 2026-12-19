<?php

namespace App\Http\Middleware;

use App\Services\Cart;
use App\Services\Catalogue;
use App\Services\Shopper;
use App\Services\Wishlist;
use Illuminate\Http\Request;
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
            // Drafts are only ever serialised for administrators inside the atelier.
            'catalog' => fn () => $request->user()?->isAdmin() && $request->is('admin', 'admin/*')
                ? app(Catalogue::class)->forAdmin()
                : app(Catalogue::class)->forStorefront(),
            'settings' => fn () => app(Catalogue::class)->settings(),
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
