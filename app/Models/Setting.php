<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** JSON key/value store for storefront settings and homepage CMS documents. */
class Setting extends Model
{
    public const STORE = 'store';

    public const HOMEPAGE = 'homepage';

    protected $fillable = ['key', 'value'];

    protected function casts(): array
    {
        return ['value' => 'array'];
    }

    public static function getValue(string $key, array $default = []): array
    {
        $row = static::query()->where('key', $key)->first();

        return $row ? (array) $row->value : $default;
    }

    public static function putValue(string $key, array $value): self
    {
        return static::query()->updateOrCreate(['key' => $key], ['value' => $value]);
    }
}
