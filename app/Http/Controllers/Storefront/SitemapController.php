<?php

namespace App\Http\Controllers\Storefront;

use App\Http\Controllers\Controller;
use App\Models\Collection;
use App\Models\PolicyPage;
use App\Models\Product;
use Illuminate\Http\Response;

/** XML sitemap of public pages and robots.txt (private areas disallowed). */
class SitemapController extends Controller
{
    public function sitemap(): Response
    {
        $urls = [
            ['loc' => url('/'), 'lastmod' => null],
            ['loc' => url('/fragrances'), 'lastmod' => null],
            ['loc' => url('/collections'), 'lastmod' => null],
        ];
        foreach (Collection::query()->published()->orderBy('sort_order')->orderBy('id')->get(['slug', 'updated_at']) as $c) {
            $urls[] = ['loc' => url('/collections/'.rawurlencode($c->slug)), 'lastmod' => $c->updated_at];
        }
        foreach (PolicyPage::query()->published()->orderBy('id')->get(['slug', 'updated_at']) as $page) {
            $urls[] = ['loc' => url('/policies/'.rawurlencode($page->slug)), 'lastmod' => $page->updated_at];
        }
        foreach (Product::query()->published()->orderBy('id')->get(['slug', 'updated_at']) as $p) {
            $urls[] = ['loc' => url('/fragrances/'.rawurlencode($p->slug)), 'lastmod' => $p->updated_at];
        }

        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n".'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
        foreach ($urls as $u) {
            $xml .= '  <url><loc>'.htmlspecialchars($u['loc'], ENT_XML1).'</loc>'
                .($u['lastmod'] ? '<lastmod>'.$u['lastmod']->toAtomString().'</lastmod>' : '')."</url>\n";
        }

        return response($xml."</urlset>\n", 200, ['Content-Type' => 'application/xml; charset=UTF-8']);
    }

    public function robots(): Response
    {
        $lines = ['User-agent: *'];
        foreach (['/admin', '/account', '/checkout', '/cart', '/wishlist', '/login', '/register', '/forgot-password', '/reset-password', '/newsletter', '/search'] as $path) {
            $lines[] = "Disallow: {$path}";
        }
        $lines[] = '';
        $lines[] = 'Sitemap: '.url('/sitemap.xml');

        return response(implode("\n", $lines)."\n", 200, ['Content-Type' => 'text/plain; charset=UTF-8']);
    }
}
