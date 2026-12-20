<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** One published version of the homepage document (newest = live). */
class HomepageRevision extends Model
{
    public const KEEP = 50;

    public $timestamps = false;

    protected $fillable = ['document', 'published_by', 'label', 'published_at'];

    protected function casts(): array
    {
        return ['document' => 'array', 'published_at' => 'datetime'];
    }

    public function publisher(): BelongsTo
    {
        return $this->belongsTo(User::class, 'published_by');
    }

    /** Records a publish; the first one also keeps the document it replaced. Keeps the newest KEEP. */
    public static function record(array $before, array $after, ?int $userId): self
    {
        if (! static::query()->exists() && $before !== []) {
            static::create(['document' => $before, 'label' => 'Before revision history', 'published_at' => now()->subSecond()]);
        }
        $revision = static::create(['document' => $after, 'published_by' => $userId, 'published_at' => now()]);

        $keep = static::query()->orderByDesc('published_at')->orderByDesc('id')->limit(self::KEEP)->pluck('id');
        static::query()->whereNotIn('id', $keep)->delete();

        return $revision;
    }
}
