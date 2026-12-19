<?php

namespace App\Models;

use App\Services\Catalogue;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use SoftDeletes;

    public const STATUS_PUBLISHED = 'published';

    public const STATUS_DRAFT = 'draft';

    protected $fillable = [
        'legacy_id', 'collection_id', 'name', 'slug', 'sku', 'brand', 'short_description',
        'full_description', 'currency', 'sale_price', 'fragrance_family', 'audience', 'concentration',
        'top_notes', 'heart_notes', 'base_notes', 'longevity', 'sillage', 'main_image',
        'additional_images', 'featured', 'bestseller', 'new_arrival', 'status',
    ];

    /** Fields compared for the audit trail (stock is tracked by the inventory ledger). */
    public function auditSnapshot(): array
    {
        $this->loadMissing('variants');

        return [
            ...$this->only([
                'name', 'slug', 'sku', 'status', 'collection_id', 'short_description', 'full_description',
                'sale_price', 'fragrance_family', 'audience', 'concentration', 'top_notes', 'heart_notes',
                'base_notes', 'longevity', 'sillage', 'main_image', 'additional_images', 'featured',
                'bestseller', 'new_arrival',
            ]),
            'variants' => $this->variants->sortBy('position')
                ->map(fn ($v) => "{$v->volume} {$v->sku} ₹".number_format((float) $v->price, 2, '.', ''))->values()->all(),
        ];
    }

    protected function casts(): array
    {
        return [
            'sale_price' => 'decimal:2',
            'top_notes' => 'array',
            'heart_notes' => 'array',
            'base_notes' => 'array',
            'additional_images' => 'array',
            'featured' => 'boolean',
            'bestseller' => 'boolean',
            'new_arrival' => 'boolean',
        ];
    }

    public function collection(): BelongsTo
    {
        return $this->belongsTo(Collection::class);
    }

    public function variants(): HasMany
    {
        return $this->hasMany(ProductVariant::class)->orderBy('position')->orderBy('id');
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_PUBLISHED);
    }

    public function isPublished(): bool
    {
        return $this->status === self::STATUS_PUBLISHED;
    }

    protected static function booted(): void
    {
        // Keep the cached storefront catalogue in step with the database.
        static::saved(fn () => Catalogue::flush());
        static::deleted(fn () => Catalogue::flush());
    }
}
