<?php

namespace App\Mail;

use App\Models\NewsletterSubscriber;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Double opt-in confirmation (transactional, not marketing). Queued after commit by Subscribe. */
class NewsletterConfirmation extends Mailable implements ShouldQueue
{
    use Queueable, SerializesModels;

    public int $tries = 5;

    public function __construct(public NewsletterSubscriber $subscriber, public string $confirmUrl) {}

    public function envelope(): Envelope
    {
        $brand = app(\App\Services\Catalogue::class)->settings()['brandName'] ?? 'Maison Benhur';

        return new Envelope(subject: "Confirm your {$brand} Private Salon subscription");
    }

    public function content(): Content
    {
        $settings = app(\App\Services\Catalogue::class)->settings();

        return new Content(
            view: 'mail.newsletter-confirmation',
            text: 'mail.newsletter-confirmation-text',
            with: [
                'url' => $this->confirmUrl,
                'brand' => $settings['brandName'] ?? 'Maison Benhur',
                'tagline' => $settings['tagline'] ?? '',
                'concierge' => $settings['contactEmail'] ?? null,
                'hours' => max(1, (int) config('newsletter.confirmation_hours', 48)),
            ],
        );
    }
}
