<?php

namespace App\Http\Requests\Auth;

use App\Models\User;
use Illuminate\Auth\Events\Lockout;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class LoginRequest extends FormRequest
{
    /** Matches the expression index users_phone_digits_index. */
    public const PHONE_DIGITS = "regexp_replace(coalesce(phone, ''), '[^0-9]', '', 'g')";

    public function rules(): array
    {
        return [
            // Email address or phone number, as in the Phase 1 login form.
            'identifier' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string', 'max:255'],
            'remember' => ['sometimes', 'boolean'],
        ];
    }

    /** @throws ValidationException */
    public function authenticate(): User
    {
        $this->ensureIsNotRateLimited();

        $user = $this->findUser();

        $password = $this->string('password')->value();
        if (! $user || ! $user->password) {
            // Audit S6: hash anyway so an unknown account takes as long as a wrong password.
            Hash::check($password, $this->timingHash());
        }

        if (! $user || ! $user->password || ! Auth::getProvider()->validateCredentials($user, ['password' => $password])) {
            RateLimiter::hit($this->throttleKey(), 60);

            throw ValidationException::withMessages([
                'identifier' => 'These credentials do not match our records.',
            ]);
        }

        Auth::login($user, $this->boolean('remember'));
        RateLimiter::clear($this->throttleKey());

        return $user;
    }

    /** A throwaway hash at the current cost settings (created once, then cached). */
    private function timingHash(): string
    {
        $key = 'auth:timing-hash:'.config('hashing.driver').':'.config('hashing.bcrypt.rounds').':'.config('hashing.argon.time');

        return Cache::rememberForever($key, fn () => Hash::make(Str::random(40)));
    }

    private function findUser(): ?User
    {
        $identifier = trim($this->string('identifier')->value());

        if (str_contains($identifier, '@')) {
            return User::query()->where('email', Str::lower($identifier))->first();
        }

        $digits = preg_replace('/\D+/', '', $identifier);
        if (strlen($digits) < 7) {
            return null;
        }

        // Phone numbers are stored formatted ("+91 98201 55148"); compare digits only.
        // Keep this expression identical to users_phone_digits_index (audit D4).
        $matches = User::query()
            ->whereRaw(self::PHONE_DIGITS.' = ?', [$digits])
            ->limit(2)
            ->get();

        // An ambiguous phone number never authenticates.
        return $matches->count() === 1 ? $matches->first() : null;
    }

    /** @throws ValidationException */
    private function ensureIsNotRateLimited(): void
    {
        if (! RateLimiter::tooManyAttempts($this->throttleKey(), 5)) {
            return;
        }

        event(new Lockout($this));
        $seconds = RateLimiter::availableIn($this->throttleKey());

        throw ValidationException::withMessages([
            'identifier' => "Too many sign-in attempts. Please try again in {$seconds} seconds.",
        ]);
    }

    private function throttleKey(): string
    {
        return Str::transliterate(Str::lower(trim($this->string('identifier')->value())).'|'.$this->ip());
    }
}
