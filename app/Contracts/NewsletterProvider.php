<?php

namespace App\Contracts;

use App\Models\NewsletterSubscriber;

/**
 * Hook for a future mailing-list provider (none selected). Called after the
 * database change has committed. Implementations must not send campaigns on
 * these events — only keep the provider's list in step with consent.
 */
interface NewsletterProvider
{
    public function confirmed(NewsletterSubscriber $subscriber): void;

    public function unsubscribed(NewsletterSubscriber $subscriber): void;
}
