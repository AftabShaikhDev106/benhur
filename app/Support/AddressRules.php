<?php

namespace App\Support;

/** Validation for a postal address (checkout and the account address book). */
final class AddressRules
{
    public static function rules(string $prefix = ''): array
    {
        return [
            $prefix.'fullName' => ['required', 'string', 'min:2', 'max:120'],
            $prefix.'line1' => ['required', 'string', 'min:3', 'max:200'],
            $prefix.'line2' => ['nullable', 'string', 'max:200'],
            $prefix.'city' => ['required', 'string', 'min:2', 'max:100'],
            $prefix.'state' => ['required', 'string', 'min:2', 'max:100'],
            $prefix.'postalCode' => ['required', 'string', 'max:16', 'regex:/^[A-Za-z0-9][A-Za-z0-9 \-]{2,14}$/'],
            $prefix.'country' => ['required', 'string', 'min:2', 'max:64'],
            $prefix.'phone' => ['required', 'string', 'max:32', 'regex:/^[+()\-\s0-9]{7,20}$/'],
        ];
    }

    /** Indian PIN codes are exactly six digits. */
    public static function withIndianPin(array $data, string $prefix = ''): ?string
    {
        $country = strtolower(trim((string) ($data[$prefix.'country'] ?? '')));
        $pin = trim((string) ($data[$prefix.'postalCode'] ?? ''));
        if ($country === 'india' && ! preg_match('/^[1-9]\d{5}$/', $pin)) {
            return 'Please enter a valid 6-digit PIN code.';
        }

        return null;
    }

    /** Request keys → `addresses` columns. */
    public static function toColumns(array $data): array
    {
        return [
            'full_name' => trim($data['fullName']),
            'line1' => trim($data['line1']),
            'line2' => isset($data['line2']) && trim((string) $data['line2']) !== '' ? trim($data['line2']) : null,
            'city' => trim($data['city']),
            'state' => trim($data['state']),
            'postal_code' => trim($data['postalCode']),
            'country' => trim($data['country']),
            'phone' => trim($data['phone']),
        ];
    }
}
