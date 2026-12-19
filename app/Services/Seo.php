<?php

namespace App\Services;

use App\Models\Collection;
use App\Models\PolicyPage;
use App\Models\Product;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Per-page search/social metadata, rendered by Laravel into the HTML shell (so
 * crawlers without JavaScript see it) and shared as the `seo` prop so Inertia
 * visits update the head (TD-043). Text comes from the catalogue itself; no
 * marketing copy is invented here.
 */
class Seo
{
    public const SUFFIX = ' — MAISON BENHUR';

    public const DEFAULT_TITLE = 'MAISON BENHUR — Haute Parfumerie · Paris & Grasse';

    public const DEFAULT_DESCRIPTION = 'Maison Benhur — High perfumery composed in Grasse. Discover rare extracts, botanical infusions, and architectural flacons.';

    /** Areas that must not be indexed (personal, transactional or utility pages). */
    private const PRIVATE_PATTERNS = [
        'admin', 'admin/*', 'account', 'account/*', 'checkout', 'checkout/*', 'cart', 'wishlist',
        'login', 'register', 'forgot-password', 'reset-password/*', 'newsletter/*', 'search',
    ];

    /** @return array{title: string, fullTitle: string, description: string, canonical: string, image: string|null, type: string, robots: string} */
    public function for(Request $request): array
    {
        $name = $request->route()?->getName();
        $meta = ['title' => null, 'description' => self::DEFAULT_DESCRIPTION, 'image' => null, 'type' => 'website'];

        if ($name === 'fragrances.show') {
            $product = Product::query()->published()->where('slug', (string) $request->route('slug'))->first();
            $meta = $product
                ? ['title' => $product->name, 'description' => $product->short_description ?: Str::limit(strip_tags($product->full_description), 155),
                    'image' => $product->main_image ?: null, 'type' => 'product']
                : ['title' => 'Fragrance not found'] + $meta;
            $missing = ! $product;
        } elseif ($name === 'collections.show') {
            $collection = Collection::query()->published()->where('slug', (string) $request->route('slug'))->first();
            $meta = $collection
                ? ['title' => $collection->name, 'description' => $collection->subtitle ?: Str::limit(strip_tags($collection->description), 155),
                    'image' => $collection->hero_image ?: null, 'type' => 'website']
                : ['title' => 'Collection not found'] + $meta;
            $missing = ! $collection;
        } elseif ($name === 'policies.show') {
            $policy = PolicyPage::query()->published()->where('slug', (string) $request->route('slug'))->first();
            $meta = $policy
                ? ['title' => $policy->title, 'description' => Str::limit(preg_replace('/^## /m', '', $policy->body), 155)] + $meta
                : ['title' => 'Page not found'] + $meta;
            $missing = ! $policy;
        } else {
            $meta['title'] = match ($name) {
                'home' => null,
                'fragrances.index' => 'All Fragrances',
                'collections.index' => 'Collections',
                'search' => 'Search',
                'cart' => 'Shopping Bag',
                'wishlist' => 'Wishlist',
                'checkout' => 'Checkout',
                'login', 'account.login' => 'Sign In',
                'register', 'account.register' => 'Create an Account',
                'password.request', 'password.reset' => 'Reset Password',
                default => $request->is('admin', 'admin/*') ? 'Atelier' : ($request->is('account', 'account/*') ? 'My Account' : null),
            };
        }

        $private = $request->is(...self::PRIVATE_PATTERNS) || ($missing ?? false);
        $title = $meta['title'];

        return [
            'title' => $title ?? '',
            'fullTitle' => $title ? $title.self::SUFFIX : self::DEFAULT_TITLE,
            'description' => Str::limit(trim(preg_replace('/\s+/', ' ', (string) $meta['description'])), 160),
            // Canonical without query string (filters, tracking) — the page itself.
            'canonical' => url($request->path() === '/' ? '/' : '/'.$request->path()),
            'image' => $meta['image'] ? (Str::startsWith($meta['image'], ['http://', 'https://']) ? $meta['image'] : url($meta['image'])) : null,
            'type' => $meta['type'],
            'robots' => $private ? 'noindex, nofollow' : 'index, follow',
        ];
    }
}
