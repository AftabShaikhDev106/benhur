<?php

namespace App\Actions\Legacy;

use App\Models\Address;
use App\Models\Collection;
use App\Models\Order;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

/**
 * Imports Phase 1 storefront data (the mock dataset or a browser localStorage
 * export with the same shapes) into PostgreSQL.
 *
 * - Idempotent: every record is matched on `legacy_id` (or order number / setting key),
 *   so re-running updates rather than duplicating.
 * - Never silently discards: invalid or unmappable records are listed in the report.
 * - Data-URL images are written to the `public` disk and replaced by their URL.
 * - Orders keep their historical price snapshot exactly as recorded.
 */
class ImportLegacyStorefrontData
{
    /** @var array{created: array<string,int>, updated: array<string,int>, skipped: list<string>, warnings: list<string>} */
    private array $report;

    /**
     * @param  array{collections?: array, products?: array, customers?: array, orders?: array, homepage?: array, settings?: array}  $data
     * @return array{created: array<string,int>, updated: array<string,int>, skipped: list<string>, warnings: list<string>}
     */
    public function handle(array $data, bool $overwriteSettings = false): array
    {
        $this->report = ['created' => [], 'updated' => [], 'skipped' => [], 'warnings' => []];

        DB::transaction(function () use ($data, $overwriteSettings) {
            $collectionIds = $this->importCollections($data['collections'] ?? []);
            $this->importProducts($data['products'] ?? [], $collectionIds);
            $this->importCustomers($data['customers'] ?? []);
            $this->importOrders($data['orders'] ?? []);
            $this->importSetting(Setting::STORE, $data['settings'] ?? null, $overwriteSettings);
            $this->importSetting(Setting::HOMEPAGE, $data['homepage'] ?? null, $overwriteSettings);
        });

        return $this->report;
    }

    /** @return array<string,int> legacy id => db id */
    private function importCollections(array $collections): array
    {
        $map = [];
        foreach ($collections as $row) {
            $v = Validator::make($row, [
                'id' => 'required|string',
                'name' => 'required|string|max:255',
                'slug' => 'required|string|max:255',
                'description' => 'nullable|string',
                'status' => 'nullable|in:published,draft',
            ]);
            if ($v->fails()) {
                $this->skip('collection', $row['id'] ?? '?', $v->errors()->first());

                continue;
            }

            $model = $this->upsert(Collection::class, 'collection', $row['id'], [
                'name' => $row['name'],
                'slug' => $row['slug'],
                'subtitle' => $row['subtitle'] ?? '',
                'description' => $row['description'] ?? '',
                'editorial_story' => $row['editorialStory'] ?? '',
                'hero_image' => $this->storeImage($row['heroImage'] ?? '', 'collections'),
                'accent_tone' => $row['accentTone'] ?? '#9E7B4F',
                'featured' => (bool) ($row['featured'] ?? false),
                'sort_order' => (int) ($row['sortOrder'] ?? 1),
                'status' => ($row['status'] ?? 'published') === 'draft' ? 'draft' : 'published',
            ], $row['updatedAt'] ?? null);
            $map[$row['id']] = $model->id;
        }

        // Include collections imported previously so product links resolve on partial imports.
        return $map + Collection::query()->whereNotNull('legacy_id')->pluck('id', 'legacy_id')->all();
    }

    private function importProducts(array $products, array $collectionIds): void
    {
        foreach ($products as $row) {
            $v = Validator::make($row, [
                'id' => 'required|string',
                'name' => 'required|string|max:255',
                'slug' => 'required|string|max:255',
                'sku' => 'required|string|max:255',
                'variants' => 'present|array',
                'variants.*.volume' => 'required|string|max:32',
                'variants.*.sku' => 'required|string|max:255',
                'variants.*.price' => 'required|numeric|min:0',
                'variants.*.stock' => 'required|integer|min:0',
            ]);
            if ($v->fails()) {
                $this->skip('product', $row['id'] ?? '?', $v->errors()->first());

                continue;
            }

            $collectionId = null;
            if (! empty($row['collectionId'])) {
                $collectionId = $collectionIds[$row['collectionId']] ?? null;
                if ($collectionId === null) {
                    $this->warn("product {$row['id']}: collection {$row['collectionId']} not found; imported unassigned");
                }
            }

            $images = array_values(array_filter(array_map(
                fn ($img) => $this->storeImage((string) $img, 'products'),
                $row['additionalImages'] ?? [],
            )));

            $product = $this->upsert(Product::class, 'product', $row['id'], [
                'collection_id' => $collectionId,
                'name' => $row['name'],
                'slug' => $row['slug'],
                'sku' => $row['sku'],
                'brand' => $row['brand'] ?? 'Maison Benhur',
                'short_description' => $row['shortDescription'] ?? '',
                'full_description' => $row['fullDescription'] ?? '',
                'currency' => $row['currency'] ?? 'INR',
                'sale_price' => isset($row['salePrice']) && $row['salePrice'] > 0 ? $row['salePrice'] : null,
                'fragrance_family' => $row['fragranceFamily'] ?? 'Floral',
                'audience' => $row['audience'] ?? 'Unisex',
                'concentration' => $row['concentration'] ?? 'Eau de Parfum',
                'top_notes' => array_values($row['topNotes'] ?? []),
                'heart_notes' => array_values($row['heartNotes'] ?? []),
                'base_notes' => array_values($row['baseNotes'] ?? []),
                'longevity' => $row['longevity'] ?? 'Long-Lasting (8–10 hrs)',
                'sillage' => $row['sillage'] ?? 'Moderate',
                'main_image' => $this->storeImage($row['mainImage'] ?? '', 'products'),
                'additional_images' => $images,
                'featured' => (bool) ($row['featured'] ?? false),
                'bestseller' => (bool) ($row['bestseller'] ?? false),
                'new_arrival' => (bool) ($row['newArrival'] ?? false),
                'status' => ($row['status'] ?? 'draft') === 'published' ? 'published' : 'draft',
            ], $row['updatedAt'] ?? null, $row['createdAt'] ?? null);

            $variants = $row['variants'];
            if ($variants === []) {
                // Phase 1 allowed variant-less products priced at product level. Variants are the
                // sellable unit now, so synthesise a "Standard" variant from the product-level fields.
                $price = ! empty($row['salePrice']) ? $row['salePrice'] : ($row['regularPrice'] ?? 0);
                $variants = [[
                    'id' => "{$row['id']}-default",
                    'volume' => 'Standard',
                    'sku' => $row['sku'],
                    'price' => $price,
                    'stock' => (int) ($row['stockQuantity'] ?? 0),
                ]];
                $this->warn("product {$row['id']}: had no variants; created a 'Standard' variant from product-level price/stock");
            }

            foreach (array_values($variants) as $position => $variant) {
                $this->upsert(ProductVariant::class, 'variant', $variant['id'] ?? "{$row['id']}-{$variant['sku']}", [
                    'product_id' => $product->id,
                    'volume' => $variant['volume'],
                    'sku' => $variant['sku'],
                    'price' => $variant['price'],
                    'stock' => (int) $variant['stock'],
                    'position' => $position,
                ]);
            }
        }
    }

    private function importCustomers(array $customers): void
    {
        foreach ($customers as $row) {
            $v = Validator::make($row, [
                'id' => 'required|string',
                'firstName' => 'required|string|max:255',
                'lastName' => 'nullable|string|max:255',
                'email' => 'required|email',
            ]);
            if ($v->fails()) {
                $this->skip('customer', $row['id'] ?? '?', $v->errors()->first());

                continue;
            }

            $email = Str::lower(trim($row['email']));
            $existingByEmail = User::query()->where('email', $email)->first();
            if ($existingByEmail && $existingByEmail->legacy_id !== $row['id']) {
                $this->skip('customer', $row['id'], "email {$email} already belongs to another account");

                continue;
            }

            $user = $this->upsert(User::class, 'customer', $row['id'], [
                'first_name' => $row['firstName'],
                'last_name' => $row['lastName'] ?? '',
                'email' => $email,
                'phone' => $row['phone'] ?? null,
                'date_of_birth' => $row['dateOfBirth'] ?? null,
                'preferred_language' => $row['preferredLanguage'] ?? null,
                'preferred_family' => $row['preferredFamily'] ?? null,
            ], null, $row['createdAt'] ?? null);

            // Trusted attributes: assigned explicitly, never mass-assigned.
            $user->forceFill([
                'tier' => $row['tier'] ?? 'Private Client',
                'role' => $user->role ?: User::ROLE_CUSTOMER,
            ])->save();

            if (! empty($row['defaultAddress']) && is_array($row['defaultAddress'])) {
                $a = $row['defaultAddress'];
                $this->upsert(Address::class, 'address', "addr-{$row['id']}-default", [
                    'user_id' => $user->id,
                    'full_name' => $a['fullName'] ?? $user->fullName(),
                    'line1' => $a['line1'] ?? '',
                    'line2' => $a['line2'] ?? null,
                    'city' => $a['city'] ?? '',
                    'state' => $a['state'] ?? '',
                    'postal_code' => $a['postalCode'] ?? '',
                    'country' => $a['country'] ?? 'India',
                    'phone' => $a['phone'] ?? ($row['phone'] ?? ''),
                    'is_default' => true,
                ]);
            }

            if (isset($row['totalOrders']) || isset($row['totalSpent'])) {
                // Lifetime aggregates are derived from orders in the database, not imported.
                $orders = $row['totalOrders'] ?? '?';
                $spent = $row['totalSpent'] ?? '?';
                $this->warn("customer {$row['id']}: Phase 1 lifetime totals (orders={$orders}, spent={$spent}) are not imported; they are now derived from stored orders");
            }
        }
    }

    private function importOrders(array $orders): void
    {
        $users = User::query()->whereNotNull('legacy_id')->pluck('id', 'legacy_id');
        $products = Product::withTrashed()->whereNotNull('legacy_id')->pluck('id', 'legacy_id');
        $variantsBySku = ProductVariant::query()->pluck('id', 'sku');

        foreach ($orders as $row) {
            $v = Validator::make($row, [
                'id' => 'required|string',
                'orderNumber' => 'required|string|max:32',
                'customerEmail' => 'required|email',
                'items' => 'required|array|min:1',
                'items.*.productName' => 'required|string',
                'items.*.unitPrice' => 'required|numeric|min:0',
                'items.*.quantity' => 'required|integer|min:1',
                'total' => 'required|numeric|min:0',
                'status' => 'required|in:'.implode(',', Order::STATUSES),
            ]);
            if ($v->fails()) {
                $this->skip('order', $row['id'] ?? '?', $v->errors()->first());

                continue;
            }

            $userId = $users[$row['customerId'] ?? ''] ?? User::query()->where('email', Str::lower($row['customerEmail']))->value('id');

            $order = Order::query()->where('legacy_id', $row['id'])->first()
                ?? Order::query()->where('order_number', $row['orderNumber'])->first();
            $isNew = $order === null;
            $order ??= new Order(['legacy_id' => $row['id']]);

            $order->fill([
                'legacy_id' => $row['id'],
                'order_number' => $row['orderNumber'],
                'user_id' => $userId,
                'customer_name' => $row['customerName'] ?? '',
                'customer_email' => Str::lower($row['customerEmail']),
                'status' => $row['status'],
                // Phase 1 had no payments; historical orders are recorded as such.
                'payment_status' => 'legacy',
                'currency' => 'INR',
                'subtotal' => $row['subtotal'],
                'shipping_fee' => $row['shippingFee'] ?? 0,
                'tax' => $row['tax'] ?? 0,
                'total' => $row['total'],
                'shipping_address' => $row['shippingAddress'] ?? [],
                'gift_note' => $row['giftNote'] ?? null,
            ]);
            $this->applyTimestamps($order, $row['createdAt'] ?? null, $row['updatedAt'] ?? null);
            $order->save();

            // Rebuild the item snapshot exactly as recorded (idempotent).
            $order->items()->delete();
            foreach ($row['items'] as $item) {
                $variantId = $variantsBySku[$item['sku'] ?? ''] ?? null;
                if ($variantId === null) {
                    $this->warn("order {$row['orderNumber']}: SKU ".($item['sku'] ?? '?').' not matched to a variant; snapshot kept without variant link');
                }
                $order->items()->create([
                    'product_id' => $products[$item['productId'] ?? ''] ?? null,
                    'product_variant_id' => $variantId,
                    'product_name' => $item['productName'],
                    'variant_volume' => $item['variantVolume'] ?? '',
                    'sku' => $item['sku'] ?? '',
                    'unit_price' => $item['unitPrice'],
                    'quantity' => (int) $item['quantity'],
                    'line_total' => round($item['unitPrice'] * $item['quantity'], 2),
                    'image' => $this->storeImage($item['image'] ?? '', 'orders'),
                ]);
            }

            $this->count($isNew ? 'created' : 'updated', 'order');
        }
    }

    private function importSetting(string $key, ?array $value, bool $overwrite): void
    {
        if ($value === null) {
            return;
        }
        $existing = Setting::query()->where('key', $key)->first();
        if ($existing && ! $overwrite) {
            // Settings edited in the admin must not be clobbered by re-seeding.
            $this->warn("setting '{$key}' already exists; kept current value (use overwrite to replace)");

            return;
        }
        if ($key === Setting::HOMEPAGE) {
            $productIds = Product::withTrashed()->whereNotNull('legacy_id')->pluck('id', 'legacy_id');
            foreach (['featuredProductIds', 'bestsellerProductIds', 'newArrivalProductIds'] as $list) {
                $mapped = [];
                foreach ($value[$list] ?? [] as $legacyId) {
                    $id = $productIds[$legacyId] ?? (ctype_digit((string) $legacyId) ? (int) $legacyId : null);
                    if ($id === null) {
                        $this->warn("homepage {$list}: product {$legacyId} not found; removed from the curated row");

                        continue;
                    }
                    $mapped[] = (string) $id;
                }
                $value[$list] = $mapped;
            }
            foreach (['hero.desktopImage', 'hero.mobileImage', 'editorialCampaign.image'] as $path) {
                if (Arr::has($value, $path)) {
                    Arr::set($value, $path, $this->storeImage((string) Arr::get($value, $path), 'homepage'));
                }
            }
        }
        Setting::putValue($key, $value);
        $this->count($existing ? 'updated' : 'created', "setting:{$key}");
    }

    /**
     * @template T of \Illuminate\Database\Eloquent\Model
     *
     * @param  class-string<T>  $class
     * @return T
     */
    private function upsert(string $class, string $label, string $legacyId, array $attributes, ?string $updatedAt = null, ?string $createdAt = null)
    {
        $query = $class::query();
        if (in_array(SoftDeletes::class, class_uses_recursive($class), true)) {
            $query->withTrashed();
        }
        $model = $query->where('legacy_id', $legacyId)->first();
        $isNew = $model === null;
        $model ??= new $class;
        $model->forceFill(['legacy_id' => $legacyId] + $attributes);
        $this->applyTimestamps($model, $createdAt, $updatedAt);
        $model->save();
        $this->count($isNew ? 'created' : 'updated', $label);

        return $model;
    }

    private function applyTimestamps($model, ?string $createdAt, ?string $updatedAt): void
    {
        if ($createdAt && ! $model->exists) {
            $model->created_at = Carbon::parse($createdAt);
        }
        if ($updatedAt) {
            $model->updated_at = Carbon::parse($updatedAt);
            $model->timestamps = false;
            if (! $model->exists && ! $createdAt) {
                $model->created_at = Carbon::parse($updatedAt);
            }
        }
    }

    /** Moves `data:image/...;base64,` payloads to the public disk; other values pass through. */
    private function storeImage(string $value, string $folder): string
    {
        if (! str_starts_with($value, 'data:image/')) {
            return $value;
        }
        if (! preg_match('#^data:image/(jpeg|jpg|png|webp);base64,(.+)$#s', $value, $m)) {
            $this->warn("unsupported Data URL image in {$folder}; left empty");

            return '';
        }
        $bytes = base64_decode($m[2], true);
        if ($bytes === false || @getimagesizefromstring($bytes) === false) {
            $this->warn("invalid Data URL image in {$folder}; left empty");

            return '';
        }
        $ext = $m[1] === 'jpg' ? 'jpeg' : $m[1];
        // Content-addressed: re-imports reuse the same file instead of duplicating it.
        $path = "legacy/{$folder}/".hash('sha256', $bytes).".{$ext}";
        if (! Storage::disk('public')->exists($path)) {
            Storage::disk('public')->put($path, $bytes);
        }

        return Storage::disk('public')->url($path);
    }

    private function count(string $bucket, string $label): void
    {
        $this->report[$bucket][$label] = ($this->report[$bucket][$label] ?? 0) + 1;
    }

    private function skip(string $type, string $id, string $reason): void
    {
        $this->report['skipped'][] = "{$type} {$id}: {$reason}";
    }

    private function warn(string $message): void
    {
        $this->report['warnings'][] = $message;
    }
}
