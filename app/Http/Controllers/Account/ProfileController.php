<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Notifications\EmailAddressChanged;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    public function edit(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('customer/AccountProfilePage', [
            'profile' => [
                'firstName' => $user->first_name,
                'lastName' => $user->last_name,
                'email' => $user->email,
                'phone' => $user->phone ?? '',
                'dateOfBirth' => $user->date_of_birth?->toDateString() ?? '',
                'preferredLanguage' => $user->preferred_language ?? 'English',
            ],
            'hasPassword' => $user->password !== null,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $user = $request->user();
        $request->merge(['email' => Str::lower(trim((string) $request->input('email')))]);

        $validated = $request->validate([
            'firstName' => ['required', 'string', 'min:2', 'max:100'],
            'lastName' => ['required', 'string', 'min:2', 'max:100'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'phone' => ['nullable', 'string', 'max:32', 'regex:/^[+()\-\s0-9]{7,20}$/'],
            'dateOfBirth' => ['nullable', 'date', 'before_or_equal:today'],
            'preferredLanguage' => ['required', Rule::in(['English', 'Français', 'हिन्दी'])],
        ]);

        // Changing the sign-in email is a security action (audit S2): it needs the
        // current password, so a hijacked session cannot redirect password resets.
        $emailChanging = $validated['email'] !== $user->email;
        if ($emailChanging) {
            if ($user->password === null) {
                throw ValidationException::withMessages([
                    'email' => 'Please set a password (below) before changing your email address.',
                ]);
            }
            $request->validate(
                ['currentPassword' => ['required', 'string', 'current_password']],
                [
                    'currentPassword.required' => 'Enter your current password to change your email address.',
                    'currentPassword.current_password' => 'The current password is incorrect.',
                ],
            );
        }
        $previousEmail = $user->email;

        $user->fill([
            'first_name' => $validated['firstName'],
            'last_name' => $validated['lastName'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?: null,
            'date_of_birth' => $validated['dateOfBirth'] ?: null,
            'preferred_language' => $validated['preferredLanguage'],
        ]);
        if ($user->isDirty('email')) {
            // The new address is unverified; rotating the token ends remember-me elsewhere.
            $user->email_verified_at = null;
            $user->remember_token = Str::random(60);
        }
        $user->save();

        if ($emailChanging) {
            // Sign out every other device; keep this one (fresh session id).
            DB::table(config('session.table') ?: 'sessions')->where('user_id', $user->id)
                ->where('id', '<>', $request->session()->getId())->delete();
            $guard = Auth::guard('web');
            $guard->login($user, $request->hasCookie($guard->getRecallerName()));
            $request->session()->regenerate();
            Notification::route('mail', $previousEmail)->notify(new EmailAddressChanged(EmailAddressChanged::mask($user->email)));

            return back()->with('success', 'Profile updated. Your email address has changed and other devices have been signed out.');
        }

        return back()->with('success', 'Profile updated.');
    }
}
