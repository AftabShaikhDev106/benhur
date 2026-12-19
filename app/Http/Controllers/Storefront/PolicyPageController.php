<?php

namespace App\Http\Controllers\Storefront;

use App\Http\Controllers\Controller;
use App\Models\PolicyPage;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/** Public policy page; 404 until the owner publishes it. */
class PolicyPageController extends Controller
{
    public function show(Request $request, string $slug): Response
    {
        $page = PolicyPage::query()->published()->where('slug', $slug)->first();

        return Inertia::render('storefront/PolicyPage', [
            'page' => $page ? [
                'slug' => $page->slug,
                'title' => $page->title,
                'body' => $page->body,
                'updatedAt' => $page->updated_at?->toISOString(),
            ] : null,
        ])->toResponse($request)->setStatusCode($page ? 200 : 404);
    }
}
