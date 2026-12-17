<?php

namespace App\Services;

use App\Http\Resources\CollectionResource;
use App\Http\Resources\ProductResource;
use App\Models\Collection;
use App\Models\Product;
use App\Models\Setting;
use Illuminate\Support\Facades\Cache;

/**
 * Read model for the storefront and atelier. The catalogue of a haute
 * parfumerie is small (tens of fragrances), so it is shared with every page
 * and cached; the cache is flushed whenever catalogue rows change.
 */
class Catalogue
{
    private const PUBLIC_KEY = 'catalogue:public';

    /** @return array{products: list<array>, collections: list<array>} */
    public function forStorefront(): array
    {
        return Cache::rememberForever(self::PUBLIC_KEY, function () {
            $products = Product::query()->published()
                ->with(['variants', 'collection'])
                ->orderByDesc('created_at')->orderBy('id')
                ->get()
                ->map(fn (Product $p) => ProductResource::forPublic($p)->resolve())
                ->values()->all();

            $collections = Collection::query()->published()->ordered()->get()
                ->map(fn ($c) => (new CollectionResource($c))->resolve())
                ->values()->all();

            return ['products' => $products, 'collections' => $collections];
        });
    }

    /** Full catalogue including drafts — only ever shared with admins. */
    public function forAdmin(): array
    {
        $products = Product::query()
            ->with(['variants', 'collection'])
            ->orderByDesc('created_at')->orderBy('id')
            ->get()
            ->map(fn (Product $p) => (new ProductResource($p))->resolve())
            ->values()->all();

        $collections = Collection::query()->ordered()->get()
            ->map(fn ($c) => (new CollectionResource($c))->resolve())
            ->values()->all();

        return ['products' => $products, 'collections' => $collections];
    }

    public function settings(): array
    {
        return Setting::getValue(Setting::STORE, config('storefront.defaults'));
    }

    public function homepage(): array
    {
        return Setting::getValue(Setting::HOMEPAGE, []);
    }

    public static function flush(): void
    {
        Cache::forget(self::PUBLIC_KEY);
    }
}
