<?php

namespace App\Http\Middleware;

use App\Services\Seo;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\View;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/** Makes the page's SEO metadata available to the Blade shell and as the `seo` Inertia prop. */
class ShareSeo
{
    public function __construct(private Seo $seo) {}

    public function handle(Request $request, Closure $next): Response
    {
        if ($request->isMethod('GET') && $request->route()) {
            $meta = $this->seo->for($request);
            View::share('seo', $meta);
            Inertia::share('seo', $meta);
        }

        return $next($request);
    }
}
