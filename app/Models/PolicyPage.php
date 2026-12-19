<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * An owner-written policy page (terms, privacy, shipping, returns, contact).
 * The set is fixed by migration; only title, body and publication change.
 * Body is plain text: blank lines separate paragraphs, "## " starts a heading.
 * It is never rendered as HTML.
 */
class PolicyPage extends Model
{
    private const NAV_CACHE = 'policy-pages:published';

    protected $fillable = ['title', 'body', 'published_at', 'updated_by'];

    protected function casts(): array
    {
        return ['published_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        // After commit: forgetting inside the write transaction lets a concurrent
        // request re-cache the old rows (same pattern as Catalogue::flush).
        static::saved(fn () => DB::afterCommit(fn () => Cache::forget(self::NAV_CACHE)));
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->whereNotNull('published_at');
    }

    public function isPublished(): bool
    {
        return $this->published_at !== null;
    }

    /** Published pages for the footer and registration form: [{slug, title}]. */
    public static function navigation(): array
    {
        return Cache::rememberForever(self::NAV_CACHE, fn () => static::query()->published()->orderBy('id')
            ->get(['slug', 'title'])->map(fn ($p) => ['slug' => $p->slug, 'title' => $p->title])->all());
    }
}
