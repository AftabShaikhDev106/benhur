<?php

namespace App\Models;

use App\Services\Catalogue;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Collection extends Model
{
    public const STATUS_PUBLISHED = 'published';

    public const STATUS_DRAFT = 'draft';

    protected $fillable = [
        'legacy_id', 'name', 'slug', 'subtitle', 'description', 'editorial_story',
        'hero_image', 'accent_tone', 'featured', 'sort_order', 'status',
    ];

    /** Fields compared for the audit trail; product assignment is recorded separately. */
    public function auditSnapshot(): array
    {
        return $this->only([
            'name', 'slug', 'subtitle', 'description', 'editorial_story', 'hero_image', 'accent_tone',
            'featured', 'sort_order', 'status',
        ]) + ['products' => $this->products()->orderBy('id')->pluck('id')->all()];
    }

    protected function casts(): array
    {
        return [
            'featured' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function products(): HasMany
    {
        return $this->hasMany(Product::class);
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_PUBLISHED);
    }

    public function scopeOrdered(Builder $query): Builder
    {
        return $query->orderBy('sort_order')->orderBy('name');
    }

    protected static function booted(): void
    {
        // Keep the cached storefront catalogue in step with the database.
        static::saved(fn () => Catalogue::flush());
        static::deleted(fn () => Catalogue::flush());
    }
}
