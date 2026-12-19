<?php

namespace App\Services\Newsletter;

use App\Contracts\NewsletterProvider;
use App\Models\NewsletterSubscriber;

/** Default while no provider is chosen: the list lives only in PostgreSQL. */
class NullNewsletterProvider implements NewsletterProvider
{
    public function confirmed(NewsletterSubscriber $subscriber): void {}

    public function unsubscribed(NewsletterSubscriber $subscriber): void {}
}
