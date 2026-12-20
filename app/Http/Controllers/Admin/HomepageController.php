<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\HomepageRequest;
use App\Models\HomepageRevision;
use App\Models\Setting;
use App\Services\AuditTrail;
use App\Services\Catalogue;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/** Homepage Editorial Studio: edits the `settings.homepage` document the storefront renders. */
class HomepageController extends Controller
{
    public function edit(Request $request, Catalogue $catalogue): Response
    {
        return Inertia::render('admin/AdminHomepageStudioPage', [
            'homepageDocument' => $catalogue->homepage(),
            'revisions' => HomepageRevision::query()->with('publisher:id,first_name,last_name')
                ->orderByDesc('published_at')->orderByDesc('id')->get(['id', 'published_by', 'label', 'published_at'])
                ->map(fn (HomepageRevision $r) => [
                    'id' => (string) $r->id,
                    'publishedAt' => $r->published_at?->toISOString(),
                    'publishedBy' => $r->publisher ? trim($r->publisher->first_name.' '.$r->publisher->last_name) : null,
                    'label' => $r->label,
                ])->all(),
            // Loaded on demand (partial reload with ?revision=) to put an older version back in the editor.
            'loadedRevision' => Inertia::optional(function () use ($request) {
                $revision = HomepageRevision::query()->find((int) $request->query('revision'));

                return $revision ? ['id' => (string) $revision->id, 'document' => $revision->document] : null;
            }),
        ]);
    }

    public function update(HomepageRequest $request, Catalogue $catalogue, AuditTrail $audit): RedirectResponse
    {
        DB::transaction(function () use ($request, $catalogue, $audit) {
            $before = $catalogue->homepage();
            $document = $request->document();
            $setting = Setting::putValue(Setting::HOMEPAGE, $document);
            HomepageRevision::record($before, $document, $request->user()->id);
            // One entry per publish, listing the top-level parts that changed (the document is large).
            $changed = array_keys(AuditTrail::diff($before, $document));
            $audit->record('homepage.published', $setting, ['sections' => $changed], 'Homepage');
        });

        return back()->with('success', 'Homepage published. The storefront now shows these changes.');
    }
}
