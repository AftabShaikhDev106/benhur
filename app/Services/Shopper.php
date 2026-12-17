<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Contracts\Session\Session;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

/**
 * Who owns a bag/wishlist row: the signed-in client, or a guest identified by
 * a random token stored once in their session. Only the token lives in the
 * session — the rows themselves are in the database, so concurrent requests
 * that rewrite the session can never lose a guest's bag lines.
 */
final class Shopper
{
    public const GUEST_TOKEN_KEY = 'shopper.guest_token';

    public function __construct(public readonly ?User $user, private readonly Session $session) {}

    /** The guest token, created on first write only (reads never create one). */
    public function guestToken(bool $create = false): ?string
    {
        $token = $this->session->get(self::GUEST_TOKEN_KEY);
        if (! is_string($token) && $create) {
            $token = Str::random(40);
            $this->session->put(self::GUEST_TOKEN_KEY, $token);
        }

        return is_string($token) ? $token : null;
    }

    /** Owner columns for an insert. */
    public function owner(): array
    {
        return $this->user
            ? ['user_id' => $this->user->id, 'guest_token' => null]
            : ['user_id' => null, 'guest_token' => $this->guestToken(true)];
    }

    /** Constrains a query to this shopper's rows (matches nothing for a token-less guest). */
    public function scope(Builder $query): Builder
    {
        if ($this->user) {
            return $query->where('user_id', $this->user->id);
        }
        $token = $this->guestToken();

        return $token === null ? $query->whereRaw('1 = 0') : $query->where('guest_token', $token);
    }

    public function uniqueBy(string $column): array
    {
        return [$this->user ? 'user_id' : 'guest_token', $column];
    }
}
