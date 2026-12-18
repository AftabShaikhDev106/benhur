<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

/**
 * Change password while signed in. The current password is required (imported
 * Phase 1 clients without one may set a first password). Other sessions of the
 * account are signed out (database session driver — the configured default and
 * the production setting in DEPLOYMENT_RUNBOOK.md; remember-me cookies on other
 * devices stop working with any driver); this browser stays signed in.
 */
class PasswordController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $user = $request->user();
        $request->validateWithBag('password', [
            'currentPassword' => $user->password !== null ? ['required', 'string', 'current_password'] : ['nullable'],
            'password' => ['required', 'string', 'confirmed', Password::min(8), 'different:currentPassword'],
        ], [
            'currentPassword.current_password' => 'The current password is incorrect.',
            'password.different' => 'Choose a password different from the current one.',
        ]);

        $user->forceFill(['password' => $request->input('password'), 'remember_token' => Str::random(60)])->save();

        // Sign out every other device: their sessions are deleted and their
        // remember-me cookies no longer match the rotated token.
        DB::table(config('session.table') ?: 'sessions')->where('user_id', $user->id)
            ->where('id', '<>', $request->session()->getId())->delete();
        // Refresh this session's password hash; keep remember-me on this browser
        // if it was in use (the rotated token invalidated the old cookie).
        $guard = Auth::guard('web');
        $guard->login($user, $request->hasCookie($guard->getRecallerName()));
        $request->session()->regenerate();

        return back()->with('success', 'Your password has been changed. Other devices have been signed out.');
    }
}
