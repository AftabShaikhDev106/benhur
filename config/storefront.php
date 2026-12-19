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
    | Online checkout switch (audit C1 interim option). On by default — today's
    | behaviour: signed-in clients can place Pending/unpaid orders that hold
    | stock. Set CHECKOUT_ENABLED=false to pause ordering (e.g. before a payment
    | gateway exists) without taking the storefront down: the bag still works,
    | checkout pages and order placement are refused server-side.
    */
    // Unset or empty = on; only an explicit false/0/off/no pauses ordering.
    'checkout_enabled' => in_array(env('CHECKOUT_ENABLED'), [null, ''], true)
        ? true
        : filter_var(env('CHECKOUT_ENABLED'), FILTER_VALIDATE_BOOL),

    /*
    | Calendar used for admin reporting (dashboard day/month boundaries).
    | Timestamps are stored in UTC; the boutique reports in Indian time.
    */
    'reporting_timezone' => env('STORE_REPORTING_TIMEZONE', 'Asia/Kolkata'),
];
