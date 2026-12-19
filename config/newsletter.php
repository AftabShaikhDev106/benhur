<?php

return [
    /*
    | Mailing-list provider for marketing dispatches. No provider has been
    | chosen (owner decision pending): "none" keeps the list in PostgreSQL only
    | (admin CSV export). A provider is added by implementing
    | App\Contracts\NewsletterProvider and registering it in
    | App\Providers\AppServiceProvider. No campaigns are sent by this app.
    */
    'provider' => env('NEWSLETTER_PROVIDER', 'none'),

    /*
    | Double opt-in. Confirmation links expire after this many hours and can
    | be used once. A new link for the same address is issued at most once per
    | resend_cooldown_minutes (prevents using the form to flood an inbox).
    | Transactional confirmation mail goes through the application mailer
    | (MAIL_MAILER; `log` in development).
    */
    'confirmation_hours' => (int) env('NEWSLETTER_CONFIRMATION_HOURS', 48),
    'resend_cooldown_minutes' => (int) env('NEWSLETTER_RESEND_COOLDOWN_MINUTES', 10),

    /*
    | Someone who unsubscribed should not be mailed by strangers re-entering
    | their address: their cooldown is longer, and every address receives at
    | most max_confirmations_per_day confirmation emails in a rolling 24 h.
    */
    'unsubscribed_cooldown_hours' => (int) env('NEWSLETTER_UNSUBSCRIBED_COOLDOWN_HOURS', 24),
    'max_confirmations_per_day' => (int) env('NEWSLETTER_MAX_CONFIRMATIONS_PER_DAY', 3),
];
