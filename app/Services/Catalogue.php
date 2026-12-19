<?php

namespace App\Services;

use App\Http\Resources\CollectionResource;
use App\Http\Resources\ProductResource;
use App\Models\Collection;
use App\Models\Product;
use App\Models\Setting;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Read model for the storefront and atelier. The catalogue of a haute
 * parfumerie is small (tens of fragrances), so it is shared with every page
 * and cached; the cache is flushed whenever catalogue rows change.
 */
class Catalogue
{
    private const PUBLIC_KEY = 'catalogue:public';

    private const VERSION_KEY = 'catalogue:version';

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

    /**
     * Opaque token that changes whenever the public catalogue may have changed.
     * Browsers keep the storefront catalogue between visits under this key
     * (Inertia once-prop) and receive it again only when the token moves.
     */
    public function version(): string
    {
        return Cache::rememberForever(self::VERSION_KEY, fn () => Str::random(16));
    }

    public static function flush(): void
    {
        $bump = function () {
            Cache::forget(self::PUBLIC_KEY);
            Cache::forever(self::VERSION_KEY, Str::random(16));
        };
        $bump();
        // Called inside write transactions: a request between this point and the
        // commit would re-cache the *old* rows under the new version. Bump again
        // once the data is committed so that copy is replaced.
        if (DB::transactionLevel() > 0) {
            DB::afterCommit($bump);
        }
    }
}
