<?php

namespace App\Support;

/**
 * Money arithmetic in integer minor units (paise) so totals are exact.
 * Database columns are DECIMAL(12,2); convert at the edges only.
 */
final class Money
{
    /** "12500.50" | 12500.5 | 12500 → 1250050 */
    public static function toMinor(string|int|float $amount): int
    {
        $string = is_string($amount) ? trim($amount) : number_format((float) $amount, 2, '.', '');
        if (! preg_match('/^(-?)(\d+)(?:\.(\d{1,2}))?\d*$/', $string, $m)) {
            throw new \InvalidArgumentException("Invalid money amount [{$string}].");
        }
        $minor = ((int) $m[2]) * 100 + (int) str_pad($m[3] ?? '0', 2, '0');

        return $m[1] === '-' ? -$minor : $minor;
    }

    /** 1250050 → "12500.50" */
    public static function toDecimal(int $minor): string
    {
        $sign = $minor < 0 ? '-' : '';
        $minor = abs($minor);

        return $sign.intdiv($minor, 100).'.'.str_pad((string) ($minor % 100), 2, '0', STR_PAD_LEFT);
    }
}
