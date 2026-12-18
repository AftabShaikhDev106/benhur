<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Services\AuditTrail;
use App\Services\Catalogue;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Storefront settings document (`settings.store`). Values are the boutique's
 * own configuration — shipping fee/threshold feed App\Services\Pricing, so a
 * change applies to bags immediately and to checkouts via the total check.
 * Currency is fixed to INR: pricing and order records assume it.
 */
class SettingsController extends Controller
{
    public function edit(Catalogue $catalogue): Response
    {
        return Inertia::render('admin/AdminSettingsPage', [
            'storeSettings' => array_replace(config('storefront.defaults'), $catalogue->settings()),
        ]);
    }

    public function update(Request $request, AuditTrail $audit): RedirectResponse
    {
        $data = $request->validate([
            'brandName' => ['required', 'string', 'min:2', 'max:80'],
            'tagline' => ['nullable', 'string', 'max:120'],
            'contactEmail' => ['required', 'email', 'max:255'],
            'conciergePhone' => ['nullable', 'string', 'max:32', 'regex:/^[+()\-\s0-9]{7,20}$/'],
            'complimentaryShippingThreshold' => ['required', 'numeric', 'min:0', 'max:10000000', 'decimal:0,2'],
            'standardShippingFee' => ['required', 'numeric', 'min:0', 'max:100000', 'decimal:0,2'],
            'complimentarySamplesCount' => ['required', 'integer', 'min:0', 'max:10'],
            'lowStockThreshold' => ['required', 'integer', 'min:0', 'max:1000'],
            'giftWrappingEnabled' => ['required', 'boolean'],
        ]);

        $values = [
            'brandName' => trim($data['brandName']),
            'tagline' => trim((string) ($data['tagline'] ?? '')),
            'contactEmail' => strtolower(trim($data['contactEmail'])),
            'conciergePhone' => trim((string) ($data['conciergePhone'] ?? '')),
            'currency' => 'INR',
            'complimentaryShippingThreshold' => (float) $data['complimentaryShippingThreshold'],
            'standardShippingFee' => (float) $data['standardShippingFee'],
            'complimentarySamplesCount' => (int) $data['complimentarySamplesCount'],
            'lowStockThreshold' => (int) $data['lowStockThreshold'],
            'giftWrappingEnabled' => (bool) $data['giftWrappingEnabled'],
        ];

        DB::transaction(function () use ($values, $audit) {
            $before = array_replace(config('storefront.defaults'), Setting::getValue(Setting::STORE) ?? []);
            $setting = Setting::putValue(Setting::STORE, $values);
            if ($changes = AuditTrail::diff($before, $values)) {
                $audit->record('settings.updated', $setting, $changes, 'Storefront settings');
            }
        });

        return back()->with('success', 'Storefront settings saved.');
    }
}
