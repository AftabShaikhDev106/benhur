<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password as PasswordRule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Password reset over Laravel's password broker: tokens are random, stored
 * hashed in `password_reset_tokens`, expire after `auth.passwords.users.expire`
 * minutes (60), are deleted on use (single-use), and a new link can be
 * requested at most once per `throttle` seconds per account. The request
 * endpoint always answers the same way so it cannot be used to discover which
 * emails have accounts. Imported Phase 1 clients (no password) use this to set
 * their first password.
 */
class PasswordResetController extends Controller
{
    public const GENERIC_SENT = 'If an account exists for that email, a reset link is on its way. It expires in 60 minutes.';

    public function create(): Response
    {
        return Inertia::render('auth/ForgotPasswordPage');
    }

    public function store(Request $request): RedirectResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);
        $request->validate(['email' => ['required', 'email', 'max:255']]);

        // Status (sent / unknown user / throttled) is deliberately not disclosed.
        Password::sendResetLink($request->only('email'));

        return back()->with('success', self::GENERIC_SENT);
    }

    public function edit(Request $request, string $token): Response
    {
        return Inertia::render('auth/ResetPasswordPage', [
            'token' => $token,
            'email' => (string) $request->query('email', ''),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);
        $request->validate([
            'token' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'confirmed', PasswordRule::min(8)],
        ]);

        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password) {
                $user->forceFill(['password' => $password, 'remember_token' => Str::random(60)])->save();
                // Sign the account out everywhere else (database sessions).
                DB::table('sessions')->where('user_id', $user->id)->delete();
                event(new PasswordReset($user));
            },
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages([
                'email' => 'This reset link is invalid or has expired. Please request a new one.',
            ]);
        }

        return redirect()->route('login')->with('success', 'Your password has been reset. You may now sign in.');
    }
}
