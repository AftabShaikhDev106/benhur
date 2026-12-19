<?php

namespace App\Services;

use App\Models\AuditLog;
use Illuminate\Database\Eloquent\Model;

/**
 * Records atelier changes: settings, homepage, products and collections.
 * Call inside the same transaction as the change so a rolled-back write
 * leaves no entry. Stock is covered by the inventory ledger and order
 * status by order_status_events, so they are not duplicated here.
 */
class AuditTrail
{
    /** Values longer than this are stored truncated (the log is a trail, not a backup). */
    public const MAX_VALUE_LENGTH = 300;

    /** @param array<string, mixed> $changes */
    public function record(string $action, ?Model $subject = null, array $changes = [], ?string $label = null): AuditLog
    {
        $user = auth()->user();

        return AuditLog::create([
            'actor_id' => $user?->getKey(),
            'actor_email' => $user?->email,
            'action' => $action,
            'subject_type' => $subject ? strtolower(class_basename($subject)) : null,
            'subject_id' => $subject?->getKey(),
            'subject_label' => $label !== null ? mb_substr($label, 0, 255) : null,
            'changes' => $changes,
            'ip_address' => request()->ip(), // null for console/queue writes
        ]);
    }

    /**
     * Field-level difference of two flat snapshots: ['field' => ['from' => …, 'to' => …]].
     *
     * @param  array<string, mixed>  $before
     * @param  array<string, mixed>  $after
     * @return array<string, array{from: mixed, to: mixed}>
     */
    public static function diff(array $before, array $after): array
    {
        $changes = [];
        foreach (array_unique([...array_keys($before), ...array_keys($after)]) as $key) {
            $from = $before[$key] ?? null;
            $to = $after[$key] ?? null;
            if (! self::same($from, $to)) {
                $changes[$key] = ['from' => self::clip($from), 'to' => self::clip($to)];
            }
        }

        return $changes;
    }

    /**
     * Equal values, ignoring numeric formatting between a stored decimal and a
     * submitted number ("450.00" vs 450). Two strings are compared exactly, so
     * a SKU change such as "0012" → "12" is still recorded.
     */
    private static function same(mixed $a, mixed $b): bool
    {
        if (is_array($a) || is_array($b)) {
            return json_encode($a) === json_encode($b);
        }
        $numeric = fn ($v) => is_int($v) || is_float($v) || (is_string($v) && is_numeric($v));
        if ($numeric($a) && $numeric($b) && ! (is_string($a) && is_string($b) && ! str_contains($a.$b, '.'))) {
            return (float) $a === (float) $b;
        }

        return $a === $b;
    }

    private static function clip(mixed $v): mixed
    {
        if (is_array($v)) {
            $v = json_encode($v, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        }

        return is_string($v) && mb_strlen($v) > self::MAX_VALUE_LENGTH
            ? mb_substr($v, 0, self::MAX_VALUE_LENGTH).'…'
            : $v;
    }
}
