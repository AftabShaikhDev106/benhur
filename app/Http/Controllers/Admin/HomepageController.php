<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\HomepageRequest;
use App\Models\Setting;
use App\Services\AuditTrail;
use App\Services\Catalogue;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

/** Homepage Editorial Studio: edits the `settings.homepage` document the storefront renders. */
class HomepageController extends Controller
{
    public function edit(Catalogue $catalogue): Response
    {
        return Inertia::render('admin/AdminHomepageStudioPage', [
            'homepageDocument' => $catalogue->homepage(),
        ]);
    }

    public function update(HomepageRequest $request, Catalogue $catalogue, AuditTrail $audit): RedirectResponse
    {
        DB::transaction(function () use ($request, $catalogue, $audit) {
            $before = $catalogue->homepage();
            $document = $request->document();
            $setting = Setting::putValue(Setting::HOMEPAGE, $document);
            // One entry per publish, listing the top-level parts that changed (the document is large).
            $changed = array_keys(AuditTrail::diff($before, $document));
            $audit->record('homepage.published', $setting, ['sections' => $changed], 'Homepage');
        });

        return back()->with('success', 'Homepage published. The storefront now shows these changes.');
    }
}
