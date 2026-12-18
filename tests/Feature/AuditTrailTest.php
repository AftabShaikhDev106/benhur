<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Collection;
use App\Models\Product;
use App\Models\Setting;
use App\Models\User;
use App\Services\AuditTrail;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AuditTrailTest extends TestCase
{
    use RefreshDatabase;

    private User $admin;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->admin = User::where('role', 'admin')->firstOrFail();
    }

    private function settingsPayload(array $overrides = []): array
    {
        return array_merge(array_replace(config('storefront.defaults'), Setting::getValue(Setting::STORE) ?? []), $overrides);
    }

    private function productPayload(Product $product, array $overrides = []): array
    {
        $product->load('variants');

        return array_replace([
            'name' => $product->name, 'slug' => $product->slug, 'sku' => $product->sku, 'brand' => $product->brand,
            'collectionId' => (string) $product->collection_id, 'shortDescription' => $product->short_description,
            'fullDescription' => $product->full_description, 'salePrice' => '', 'fragranceFamily' => $product->fragrance_family,
            'audience' => $product->audience, 'concentration' => $product->concentration,
            'topNotes' => $product->top_notes, 'heartNotes' => $product->heart_notes, 'baseNotes' => $product->base_notes,
            'longevity' => $product->longevity, 'sillage' => $product->sillage,
            'variants' => $product->variants->map(fn ($v) => [
                'id' => (string) $v->id, 'volume' => $v->volume, 'sku' => $v->sku, 'price' => (float) $v->price,
                'stock' => $v->stock, 'originalStock' => $v->stock,
            ])->all(),
            'mainImage' => $product->main_image, 'additionalImages' => $product->additional_images ?? [],
            'featured' => $product->featured, 'bestseller' => $product->bestseller, 'newArrival' => $product->new_arrival,
            'status' => $product->status,
        ], $overrides);
    }

    public function test_settings_change_records_who_changed_which_fields(): void
    {
        $before = $this->settingsPayload();
        $this->actingAs($this->admin)->put('/admin/settings', $this->settingsPayload(['standardShippingFee' => 725, 'brandName' => 'Maison Benhur Paris']))
            ->assertSessionHasNoErrors();

        $entry = AuditLog::sole();
        $this->assertSame('settings.updated', $entry->action);
        $this->assertSame($this->admin->id, $entry->actor_id);
        $this->assertSame($this->admin->email, $entry->actor_email);
        $this->assertSame('127.0.0.1', $entry->ip_address);
        $this->assertSame(['brandName', 'standardShippingFee'], array_keys($entry->changes));
        $this->assertEquals(['from' => $before['standardShippingFee'], 'to' => 725], $entry->changes['standardShippingFee']);

        // Saving identical values records nothing.
        $this->actingAs($this->admin)->put('/admin/settings', $this->settingsPayload())->assertSessionHasNoErrors();
        $this->assertSame(1, AuditLog::count());
    }

    public function test_refused_and_unauthorised_writes_record_nothing(): void
    {
        $this->actingAs($this->admin)->put('/admin/settings', $this->settingsPayload(['standardShippingFee' => -1]))->assertSessionHasErrors();
        $customer = User::where('role', 'customer')->firstOrFail();
        $this->actingAs($customer)->put('/admin/settings', $this->settingsPayload(['standardShippingFee' => 1]))->assertForbidden();
        $product = Product::firstOrFail();
        $this->actingAs($customer)->delete("/admin/products/{$product->id}")->assertForbidden();
        $this->assertSame(0, AuditLog::count());
    }

    public function test_homepage_publish_lists_changed_sections(): void
    {
        $doc = Setting::getValue(Setting::HOMEPAGE);
        $doc['hero']['heading'] = 'A New Season in Grasse';
        $this->actingAs($this->admin)->put('/admin/homepage', $doc)->assertSessionHasNoErrors();

        $entry = AuditLog::sole();
        $this->assertSame('homepage.published', $entry->action);
        $this->assertContains('hero', $entry->changes['sections']);
        $this->assertNotContains('announcement', $entry->changes['sections']);
    }

    public function test_product_lifecycle_is_audited_without_stock_noise(): void
    {
        $product = Product::where('slug', 'ambre-imperial')->firstOrFail();
        $payload = $this->productPayload($product, ['shortDescription' => 'Amber, labdanum and smoked vanilla — revised.']);
        $payload['variants'][0]['stock'] += 5; // stock belongs to the inventory ledger
        $this->actingAs($this->admin)->put("/admin/products/{$product->id}", $payload)->assertSessionHasNoErrors();

        $edit = AuditLog::where('action', 'product.updated')->sole();
        $this->assertSame(['short_description'], array_keys($edit->changes));
        $this->assertSame('product', $edit->subject_type);
        $this->assertSame($product->id, $edit->subject_id);
        $this->assertSame($product->name, $edit->subject_label);

        $priced = $this->productPayload($product->fresh());
        $priced['variants'][0]['price'] = 99999;
        $this->actingAs($this->admin)->put("/admin/products/{$product->id}", $priced)->assertSessionHasNoErrors();
        $this->assertArrayHasKey('variants', AuditLog::where('action', 'product.updated')->latest('id')->first()->changes);

        $this->actingAs($this->admin)->patch("/admin/products/{$product->id}/status", ['status' => 'draft']);
        $this->actingAs($this->admin)->patch("/admin/products/{$product->id}/flags", ['flag' => 'bestseller', 'value' => ! $product->bestseller]);
        $this->actingAs($this->admin)->post("/admin/products/{$product->id}/duplicate");
        $this->actingAs($this->admin)->delete("/admin/products/{$product->id}");

        $this->assertEquals(['status' => ['from' => 'published', 'to' => 'draft']], AuditLog::where('action', 'product.status')->sole()->changes);
        $this->assertSame(['bestseller'], array_keys(AuditLog::where('action', 'product.flag')->sole()->changes));
        $dup = AuditLog::where('action', 'product.duplicated')->sole();
        $this->assertStringContainsString('(Copy)', $dup->subject_label);
        $this->assertSame($product->id, AuditLog::where('action', 'product.deleted')->sole()->subject_id);
    }

    public function test_collection_changes_are_audited(): void
    {
        $collection = Collection::firstOrFail();
        $this->actingAs($this->admin)->patch("/admin/collections/{$collection->id}/status", ['status' => 'draft'])->assertSessionHasNoErrors();
        $this->actingAs($this->admin)->delete("/admin/collections/{$collection->id}");

        $this->assertSame(['collection.status', 'collection.deleted'], AuditLog::orderBy('id')->pluck('action')->all());
        $this->assertSame($collection->name, AuditLog::where('action', 'collection.deleted')->sole()->subject_label);
    }

    public function test_audit_page_is_admin_only_and_filters(): void
    {
        $this->actingAs($this->admin)->put('/admin/settings', $this->settingsPayload(['standardShippingFee' => 725]));
        $product = Product::where('slug', 'oud-celeste')->firstOrFail();
        $this->actingAs($this->admin)->patch("/admin/products/{$product->id}/status", ['status' => 'draft']);

        auth()->logout();
        $this->get('/admin/audit')->assertRedirect('/login?mode=admin');
        $this->actingAs(User::where('role', 'customer')->firstOrFail())->get('/admin/audit')->assertForbidden();

        $this->actingAs($this->admin)->get('/admin/audit')->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminAuditLogPage')->has('entries', 2)
            ->where('entries.0.action', 'product.status')->where('entries.0.actorEmail', $this->admin->email));
        $this->actingAs($this->admin)->get('/admin/audit?area=settings')->assertInertia(fn (Assert $page) => $page
            ->has('entries', 1)->where('entries.0.action', 'settings.updated'));
        $this->actingAs($this->admin)->get('/admin/audit?search=oud')->assertInertia(fn (Assert $page) => $page
            ->has('entries', 1)->where('entries.0.subjectLabel', $product->name));
        $this->actingAs($this->admin)->get('/admin/audit?area=orders')->assertSessionHasErrors('area');
    }

    public function test_diff_ignores_numeric_formatting_and_clips_long_values(): void
    {
        $this->assertSame([], AuditTrail::diff(['fee' => '450.00', 'on' => true], ['fee' => 450, 'on' => true]));
        $this->assertSame([], AuditTrail::diff(['price' => '24500.00'], ['price' => '24500.0']));
        $this->assertArrayHasKey('sku', AuditTrail::diff(['sku' => '0012'], ['sku' => '12']), 'string identifiers compared exactly');
        $this->assertArrayHasKey('fee', AuditTrail::diff(['fee' => '450.00'], ['fee' => 451]));
        $diff = AuditTrail::diff(['text' => 'a'], ['text' => str_repeat('x', 500)]);
        $this->assertSame(AuditTrail::MAX_VALUE_LENGTH + 1, mb_strlen($diff['text']['to']));
        $this->assertSame(['added' => ['from' => null, 'to' => 'y']], AuditTrail::diff([], ['added' => 'y']));
    }
}
