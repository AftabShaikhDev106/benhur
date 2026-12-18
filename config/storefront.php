<?php

return [
    /*
    | Fallback storefront settings used before an administrator saves the
    | `store` settings document (mirrors the Phase 1 StoreSettings defaults).
    */
    'defaults' => [
        'brandName' => 'Maison Benhur',
        'tagline' => 'Haute Parfumerie · Paris & Grasse',
        'contactEmail' => env('STORE_CONTACT_EMAIL', 'concierge@maisonbenhur.example'),
        'conciergePhone' => '',
        'currency' => 'INR',
        'complimentaryShippingThreshold' => 15000,
        'standardShippingFee' => 450,
        'complimentarySamplesCount' => 2,
        'lowStockThreshold' => 10,
        'giftWrappingEnabled' => true,
    ],

    /*
    | Unpaid-order stock reservation (PROPOSAL — owner review pending).
    | Hours an unpaid, Pending checkout order may hold stock before
    | `benhur:release-expired-reservations` (scheduled hourly) cancels it and
    | returns the units. null/empty = disabled (orders hold stock until an
    | admin cancels them). See TECHNICAL_DECISIONS.md TD-027.
    */
    'unpaid_reservation_hours' => env('UNPAID_RESERVATION_HOURS') !== null && env('UNPAID_RESERVATION_HOURS') !== ''
        ? (int) env('UNPAID_RESERVATION_HOURS')
        : null,

    /*
    | Calendar used for admin reporting (dashboard day/month boundaries).
    | Timestamps are stored in UTC; the boutique reports in Indian time.
    */
    'reporting_timezone' => env('STORE_REPORTING_TIMEZONE', 'Asia/Kolkata'),
];
