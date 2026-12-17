<?php

namespace App\Http\Middleware;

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
        return [
            ...parent::share($request),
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
