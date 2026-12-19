<?php

namespace App\Mail;

use App\Models\NewsletterSubscriber;
use App\Services\Catalogue;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Double opt-in confirmation (transactional, not marketing). Queued after
 * commit by Subscribe. Encrypted on the queue: the payload carries the live
 * single-use link, which must not sit in plain text in `jobs`/`failed_jobs`.
 */
class NewsletterConfirmation extends Mailable implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 5;

    /** Nothing to confirm if the row was deleted before the job ran. */
    public bool $deleteWhenMissingModels = true;

    public function __construct(public NewsletterSubscriber $subscriber, public string $confirmUrl, public string $unsubscribeUrl) {}

    public function envelope(): Envelope
    {
        $brand = app(Catalogue::class)->settings()['brandName'] ?? 'Maison Benhur';

        return new Envelope(subject: "Confirm your {$brand} Private Salon subscription");
    }

    public function content(): Content
    {
        $settings = app(Catalogue::class)->settings();

        return new Content(
            view: 'mail.newsletter-confirmation',
            text: 'mail.newsletter-confirmation-text',
            with: [
                'url' => $this->confirmUrl,
                'unsubscribeUrl' => $this->unsubscribeUrl,
                'brand' => $settings['brandName'] ?? 'Maison Benhur',
                'tagline' => $settings['tagline'] ?? '',
                'concierge' => $settings['contactEmail'] ?? null,
                'hours' => max(1, (int) config('newsletter.confirmation_hours', 48)),
            ],
        );
    }
}
