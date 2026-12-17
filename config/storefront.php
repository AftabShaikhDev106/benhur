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
];
