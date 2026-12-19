<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    public const STATUSES = ['Pending', 'Processing', 'Dispatched', 'Delivered', 'Cancelled'];

    /**
     * Allowed admin transitions — owner-approved provisional policy
     * (2026-12-19, decision 5): no ordinary cancellation after dispatch;
     * Delivered and Cancelled are final. Returns and refunds are separate
     * future workflows with their own approved policy — no refund or return
     * rules are implied here. Locked by OrderLifecyclePolicyTest.
     */
    public const TRANSITIONS = [
        'Pending' => ['Processing', 'Cancelled'],
        'Processing' => ['Dispatched', 'Cancelled'],
        'Dispatched' => ['Delivered'],
        'Delivered' => [],
        'Cancelled' => [],
    ];

    /** Statuses that count towards revenue (Phase 1 dashboard rule). */
    public const REVENUE_STATUSES = ['Pending', 'Processing', 'Dispatched', 'Delivered'];

    protected $fillable = [
        'legacy_id', 'order_number', 'user_id', 'customer_name', 'customer_email', 'status',
        'payment_status', 'payment_provider', 'payment_reference', 'currency', 'subtotal',
        'discount_total', 'shipping_fee', 'tax', 'total', 'shipping_address', 'gift_note', 'paid_at',
        'stock_reserved', 'stock_released_at', 'cancelled_at', 'confirmation_sent_at',
    ];

    protected function casts(): array
    {
        return [
            'subtotal' => 'decimal:2',
            'discount_total' => 'decimal:2',
            'shipping_fee' => 'decimal:2',
            'tax' => 'decimal:2',
            'total' => 'decimal:2',
            'shipping_address' => 'array',
            'paid_at' => 'datetime',
            'stock_reserved' => 'boolean',
            'stock_released_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'confirmation_sent_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(OrderItem::class);
    }

    public function statusEvents(): HasMany
    {
        return $this->hasMany(OrderStatusEvent::class)->orderBy('id');
    }

    /** @return list<string> */
    public function allowedTransitions(): array
    {
        return self::TRANSITIONS[$this->status] ?? [];
    }
}
