<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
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

        $user->fill([
            'first_name' => $validated['firstName'],
            'last_name' => $validated['lastName'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?: null,
            'date_of_birth' => $validated['dateOfBirth'] ?: null,
            'preferred_language' => $validated['preferredLanguage'],
        ]);
        if ($user->isDirty('email')) {
            $user->email_verified_at = null;
        }
        $user->save();

        return back()->with('success', 'Profile updated.');
    }
}
