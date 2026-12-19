<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\URL;

/**
 * A Private Salon (newsletter) list entry — double opt-in (TD-049).
 *
 * pending       address submitted, confirmation email sent, NOT subscribed
 * subscribed    owner confirmed through the signed single-use link
 * unsubscribed  owner opted out; stays so unless they confirm a new link
 *
 * No marketing email is sent by this application.
 */
class NewsletterSubscriber extends Model
{
    public const PENDING = 'pending';

    public const SUBSCRIBED = 'subscribed';

    public const UNSUBSCRIBED = 'unsubscribed';

    public const STATUSES = [self::PENDING, self::SUBSCRIBED, self::UNSUBSCRIBED];

    public const SOURCES = ['homepage', 'footer'];

    protected $fillable = ['email', 'status', 'source', 'subscribed_at', 'unsubscribed_at'];

    protected $hidden = ['confirmation_token_hash'];

    protected function casts(): array
    {
        return [
            'subscribed_at' => 'datetime',
            'unsubscribed_at' => 'datetime',
            'confirmation_sent_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'confirmation_window_started_at' => 'datetime',
            'confirmations_in_window' => 'integer',
        ];
    }

    /** Permanent signed link for the footer of any future dispatch. */
    public function unsubscribeUrl(): string
    {
        return URL::signedRoute('newsletter.unsubscribe', ['subscriber' => $this->id]);
    }

    /** Signed, time-limited confirmation link carrying the plain single-use token. */
    public function confirmationUrl(string $plainToken): string
    {
        return URL::temporarySignedRoute(
            'newsletter.confirm',
            now()->addHours(max(1, (int) config('newsletter.confirmation_hours', 48))),
            ['subscriber' => $this->id, 'token' => $plainToken],
        );
    }

    public static function hashToken(string $plainToken): string
    {
        return hash('sha256', $plainToken);
    }
}
