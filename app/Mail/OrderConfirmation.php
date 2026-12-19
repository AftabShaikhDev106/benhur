<?php

namespace App\Mail;

use App\Models\Order;
use App\Services\Catalogue;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/** Sent by App\Jobs\SendOrderConfirmation (which owns queuing and de-duplication). */
class OrderConfirmation extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Order $order) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: "Your Maison Benhur order {$this->order->order_number}");
    }

    public function content(): Content
    {
        $settings = app(Catalogue::class)->settings();

        return new Content(view: 'mail.order-confirmation', with: [
            'order' => $this->order->loadMissing('items'),
            'brand' => $settings['brandName'] ?? 'Maison Benhur',
            'tagline' => $settings['tagline'] ?? '',
            'concierge' => $settings['contactEmail'] ?? null,
            'orderUrl' => route('account.orders.show', $this->order->order_number),
        ]);
    }
}
