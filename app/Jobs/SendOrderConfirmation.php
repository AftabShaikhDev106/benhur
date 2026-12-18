<?php

namespace App\Jobs;

use App\Mail\OrderConfirmation;
use App\Models\Order;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;

/**
 * Sends the order-confirmation email at most once per order.
 *
 * - Dispatched with afterCommit(): an order whose transaction rolls back never
 *   produces a job, so no email for an order that does not exist.
 * - ShouldBeUnique (per order id) stops duplicate jobs being queued.
 * - On each attempt the order row is locked and `confirmation_sent_at` checked;
 *   it is stamped in the same transaction right after a successful send, so a
 *   retry after success is a no-op. (If the process dies between the SMTP
 *   hand-off and the commit, one duplicate is possible — the unavoidable
 *   at-least-once edge of email.)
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

    public function handle(): void
    {
        DB::transaction(function () {
            $order = Order::whereKey($this->orderId)->lockForUpdate()->first();
            if (! $order || $order->confirmation_sent_at !== null) {
                return;
            }
            Mail::to($order->customer_email, $order->customer_name)->send(new OrderConfirmation($order));
            $order->forceFill(['confirmation_sent_at' => now()])->save();
        });
    }
}
