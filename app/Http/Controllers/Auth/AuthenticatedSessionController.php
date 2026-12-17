<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class AuthenticatedSessionController extends Controller
{
    public function create(Request $request): Response
    {
        return Inertia::render('auth/LoginPage', [
            'adminMode' => $request->query('mode') === 'admin',
            // One-click local development accounts; never exposed outside `local`.
            'demoAccounts' => app()->environment('local') ? [
                'customer' => ['identifier' => 'camille.laurent@example.com', 'password' => 'password'],
                'admin' => ['identifier' => 'atelier-admin@maisonbenhur.example', 'password' => 'password'],
            ] : null,
        ]);
    }

    public function store(LoginRequest $request): RedirectResponse
    {
        $user = $request->authenticate();
        $request->session()->regenerate();

        $default = $user->isAdmin() ? route('admin.dashboard') : route('account.overview');
        $intended = $request->session()->pull('url.intended');

        // Admins return only to intended atelier URLs; customers never into the atelier.
        $intendedIsAdmin = $intended && str_starts_with(parse_url($intended, PHP_URL_PATH) ?? '', '/admin');
        if ($intended && $intendedIsAdmin === $user->isAdmin()) {
            return redirect()->to($intended);
        }

        return redirect()->to($default);
    }

    public function destroy(Request $request): RedirectResponse
    {
        Auth::guard('web')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('home');
    }
}
