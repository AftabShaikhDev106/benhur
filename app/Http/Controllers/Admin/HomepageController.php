<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\HomepageRequest;
use App\Models\Setting;
use App\Services\Catalogue;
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

    public function update(HomepageRequest $request): RedirectResponse
    {
        Setting::putValue(Setting::HOMEPAGE, $request->document());

        return back()->with('success', 'Homepage published. The storefront now shows these changes.');
    }
}
