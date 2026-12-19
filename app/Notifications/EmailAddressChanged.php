<?php

namespace App\Notifications;

use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * Security notice sent to the PREVIOUS address after an account email change,
 * so the real owner learns about a change they did not make.
 */
class EmailAddressChanged extends Notification
{
    use Queueable;

    public function __construct(public string $newEmailMasked) {}

    public function via(object $notifiable): array
    {
        return ['mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $brand = app(\App\Services\Catalogue::class)->settings()['brandName'] ?? 'Maison Benhur';
        $concierge = app(\App\Services\Catalogue::class)->settings()['contactEmail'] ?? null;

        return (new MailMessage)
            ->subject("Your {$brand} account email was changed")
            ->line("The email address of your {$brand} account was changed to {$this->newEmailMasked}.")
            ->line('If you made this change, no action is needed.')
            ->line($concierge
                ? "If you did not, contact the concierge at {$concierge} immediately."
                : 'If you did not, contact the Maison concierge immediately.');
    }

    /** "camille@example.com" → "c•••••e@example.com" (the notice must not reveal the full new address). */
    public static function mask(string $email): string
    {
        [$local, $domain] = array_pad(explode('@', $email, 2), 2, '');
        $shown = mb_strlen($local) <= 2 ? mb_substr($local, 0, 1).'•' : mb_substr($local, 0, 1).str_repeat('•', max(1, mb_strlen($local) - 2)).mb_substr($local, -1);

        return $shown.'@'.$domain;
    }
}
