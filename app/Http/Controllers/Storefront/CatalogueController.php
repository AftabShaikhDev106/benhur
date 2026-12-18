<?php

namespace App\Http\Controllers\Storefront;

use App\Http\Controllers\Controller;
use App\Models\Collection;
use App\Models\Product;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * Fragrance and collection detail pages. The React pages read the shared
 * catalogue prop and render their own "not found" state; the server only adds
 * the correct HTTP status (404 for unknown or unpublished slugs) so search
 * engines do not index soft 404s.
 */
class CatalogueController extends Controller
{
    public function fragrance(Request $request, string $slug): Response
    {
        return $this->render($request, 'storefront/ProductDetailPage', Product::query()->published()->where('slug', $slug)->exists());
    }

    public function collection(Request $request, string $slug): Response
    {
        return $this->render($request, 'storefront/CollectionDetailPage', Collection::query()->published()->where('slug', $slug)->exists());
    }

    private function render(Request $request, string $component, bool $exists): Response
    {
        $response = Inertia::render($component)->toResponse($request);

        return $exists ? $response : $response->setStatusCode(404);
    }
}
