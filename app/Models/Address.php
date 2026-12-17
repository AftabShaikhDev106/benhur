<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Address extends Model
{
    protected $fillable = [
        'legacy_id', 'user_id', 'full_name', 'line1', 'line2', 'city', 'state',
        'postal_code', 'country', 'phone', 'is_default',
    ];

    protected function casts(): array
    {
        return ['is_default' => 'boolean'];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** Shipping-address shape used by orders and the frontend `ShippingAddress` type. */
    public function toShippingArray(): array
    {
        return array_filter([
            'fullName' => $this->full_name,
            'line1' => $this->line1,
            'line2' => $this->line2,
            'city' => $this->city,
            'state' => $this->state,
            'postalCode' => $this->postal_code,
            'country' => $this->country,
            'phone' => $this->phone,
        ], fn ($v) => $v !== null);
    }
}
