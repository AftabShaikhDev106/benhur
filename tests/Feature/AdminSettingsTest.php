<?php

namespace Tests\Feature;

use App\Models\ProductVariant;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AdminSettingsTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    private function payload(array $overrides = []): array
    {
        return array_merge([
            'brandName' => 'Maison Benhur', 'tagline' => 'Haute Parfumerie', 'contactEmail' => 'Concierge@Example.com ',
            'conciergePhone' => '+91 22 4000 1924', 'complimentaryShippingThreshold' => 20000, 'standardShippingFee' => 600,
            'complimentarySamplesCount' => 3, 'lowStockThreshold' => 5, 'giftWrappingEnabled' => false,
        ], $overrides);
    }

    private function admin(): User
    {
        return User::where('role', 'admin')->firstOrFail();
    }

    public function test_settings_are_admin_only(): void
    {
        $this->get('/admin/settings')->assertRedirect('/login?mode=admin');
        $customer = User::where('role', 'customer')->firstOrFail();
        $this->actingAs($customer)->get('/admin/settings')->assertForbidden();
        $this->actingAs($customer)->put('/admin/settings', $this->payload())->assertForbidden();
        $this->assertNotSame(600, (int) (Setting::getValue(Setting::STORE)['standardShippingFee'] ?? 0));
    }

    public function test_admin_saves_settings_and_storefront_pricing_uses_them(): void
    {
        $this->actingAs($this->admin())->get('/admin/settings')->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminSettingsPage')->has('storeSettings.brandName'));

        $this->actingAs($this->admin())->put('/admin/settings', $this->payload(['currency' => 'USD']))
            ->assertSessionHasNoErrors()->assertSessionHas('success');

        $stored = Setting::getValue(Setting::STORE);
        $this->assertSame('concierge@example.com', $stored['contactEmail']);
        $this->assertSame('INR', $stored['currency'], 'currency cannot be changed');
        $this->assertEquals(600, $stored['standardShippingFee']);

        // Bag pricing reads the new values: ₹8,000 < ₹20,000 threshold → ₹600 shipping.
        auth()->logout();
        $variant = ProductVariant::whereHas('product', fn ($q) => $q->published())->orderBy('id')->firstOrFail();
        $variant->update(['price' => '8000.00', 'stock' => 5]);
        $this->post('/cart/items', ['variantId' => $variant->id]);
        $this->get('/cart')->assertInertia(fn (Assert $page) => $page
            ->where('cart.shippingFee', 600)
            ->where('cart.total', 8600)
            ->where('settings.lowStockThreshold', 5));
    }

    public function test_settings_are_validated(): void
    {
        $this->actingAs($this->admin())->put('/admin/settings', $this->payload([
            'brandName' => '', 'contactEmail' => 'nope', 'standardShippingFee' => -1,
            'complimentarySamplesCount' => 1.5, 'conciergePhone' => 'call', 'complimentaryShippingThreshold' => '12.345',
        ]))->assertSessionHasErrors(['brandName', 'contactEmail', 'standardShippingFee', 'complimentarySamplesCount', 'conciergePhone', 'complimentaryShippingThreshold']);
    }
}
