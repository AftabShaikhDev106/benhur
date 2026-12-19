<?php

namespace App\Jobs;

use App\Mail\OrderConfirmation;
use App\Models\Order;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Queue\Middleware\WithoutOverlapping;
use Illuminate\Support\Facades\Mail;

/**
 * Sends the order-confirmation email at most once per order.
 *
 * - Dispatched with afterCommit(): an order whose transaction rolls back never
 *   produces a job, so no email for an order that does not exist.
 * - ShouldBeUnique (per order id) stops duplicate jobs being queued.
 * - WithoutOverlapping (per order id, atomic cache lock) stops two workers
 *   handling the same order at once.
 * - `confirmation_sent_at` is checked before sending and stamped right after a
 *   successful send with a conditional update, so a retry after success is a
 *   no-op. The SMTP call is made *outside* any database transaction or row
 *   lock (audit E5): a slow mail server no longer blocks admin status changes
 *   on the order. A failed send leaves the stamp empty, so the job retries.
 *   (If the process dies between the SMTP hand-off and the stamp, one
 *   duplicate is possible — the unavoidable at-least-once edge of email.)
 */
class SendOrderConfirmation implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    public array $backoff = [60, 300, 900];

    public function __construct(public int $orderId) {}

    public function uniqueId(): string
    {
        return (string) $this->orderId;
    }

    /** @return array<int, object> */
    public function middleware(): array
    {
        // Lock expires after 10 minutes so a crashed worker cannot block retries forever.
        return [(new WithoutOverlapping('order-confirmation:'.$this->orderId))->releaseAfter(30)->expireAfter(600)];
    }

    public function handle(): void
    {
        $order = Order::find($this->orderId);
        if (! $order || $order->confirmation_sent_at !== null) {
            return;
        }

        Mail::to($order->customer_email, $order->customer_name)->send(new OrderConfirmation($order));

        // Conditional stamp: never overwrites a stamp written by another attempt.
        Order::whereKey($order->id)->whereNull('confirmation_sent_at')->update(['confirmation_sent_at' => now()]);
    }
}
