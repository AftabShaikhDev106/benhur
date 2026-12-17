<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProductVariant extends Model
{
    protected $fillable = ['legacy_id', 'product_id', 'volume', 'sku', 'price', 'stock', 'position'];

    protected function casts(): array
    {
        return [
            'price' => 'decimal:2',
            'stock' => 'integer',
            'position' => 'integer',
        ];
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    protected static function booted(): void
    {
        // Keep the cached storefront catalogue in step with the database.
        static::saved(fn () => \App\Services\Catalogue::flush());
        static::deleted(fn () => \App\Services\Catalogue::flush());
    }
}
