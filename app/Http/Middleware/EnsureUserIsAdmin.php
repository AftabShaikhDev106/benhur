<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Server-side authorisation for the admin atelier. */
class EnsureUserIsAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if (! $user) {
            $request->session()->put('url.intended', $request->fullUrl());

            return redirect()->route('login', ['mode' => 'admin']);
        }

        abort_unless($user->isAdmin(), 403, 'This area is reserved for the Benhur atelier.');

        return $next($request);
    }
}
