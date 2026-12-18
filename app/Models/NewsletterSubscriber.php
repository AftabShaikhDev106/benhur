<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\URL;

/**
 * A Private Salon (newsletter) list entry. Single opt-in: the address is
 * recorded as given; no marketing email is sent by this application yet
 * (provider and double opt-in are owner decisions, TD-037).
 */
class NewsletterSubscriber extends Model
{
    public const SUBSCRIBED = 'subscribed';

    public const UNSUBSCRIBED = 'unsubscribed';

    public const STATUSES = [self::SUBSCRIBED, self::UNSUBSCRIBED];

    public const SOURCES = ['homepage', 'footer'];

    protected $fillable = ['email', 'status', 'source', 'subscribed_at', 'unsubscribed_at'];

    protected function casts(): array
    {
        return [
            'subscribed_at' => 'datetime',
            'unsubscribed_at' => 'datetime',
        ];
    }

    /** Permanent signed link for the footer of any future dispatch. */
    public function unsubscribeUrl(): string
    {
        return URL::signedRoute('newsletter.unsubscribe', ['subscriber' => $this->id]);
    }
}
