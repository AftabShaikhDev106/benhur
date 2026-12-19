<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PolicyPage;
use App\Services\AuditTrail;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/** Atelier editor for the fixed set of policy pages (audit C2). */
class PolicyPageController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/AdminPoliciesPage', [
            'pages' => PolicyPage::query()->orderBy('id')->get()->map(fn (PolicyPage $p) => [
                'slug' => $p->slug,
                'title' => $p->title,
                'published' => $p->isPublished(),
                'hasContent' => trim($p->body) !== '',
                'updatedAt' => $p->updated_at?->toISOString(),
            ])->all(),
        ]);
    }

    public function edit(PolicyPage $page): Response
    {
        return Inertia::render('admin/AdminPolicyEditorPage', [
            'page' => [
                'slug' => $page->slug,
                'title' => $page->title,
                'body' => $page->body,
                'published' => $page->isPublished(),
                'publishedAt' => $page->published_at?->toISOString(),
                'updatedAt' => $page->updated_at?->toISOString(),
            ],
        ]);
    }

    public function update(Request $request, PolicyPage $page, AuditTrail $audit): RedirectResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'min:2', 'max:120'],
            'body' => ['nullable', 'string', 'max:60000', 'required_if_accepted:published'],
            'published' => ['required', 'boolean'],
        ], ['body.required_if_accepted' => 'Write the page before publishing it.']);

        DB::transaction(function () use ($page, $data, $request, $audit) {
            $page = PolicyPage::query()->lockForUpdate()->findOrFail($page->id);
            $before = ['title' => $page->title, 'body' => $page->body, 'published' => $page->isPublished()];
            $after = ['title' => trim($data['title']), 'body' => trim((string) ($data['body'] ?? '')), 'published' => (bool) $data['published']];

            $page->fill([
                'title' => $after['title'],
                'body' => $after['body'],
                'published_at' => $after['published'] ? ($page->published_at ?? now()) : null,
                'updated_by' => $request->user()->id,
            ])->save();

            $changes = AuditTrail::diff($before, $after);
            if (isset($changes['body'])) {
                $changes['body'] = ['from' => mb_strlen($before['body']).' characters', 'to' => mb_strlen($after['body']).' characters (text changed)'];
            }
            if ($changes) {
                $audit->record('policy.updated', $page, $changes, $page->title);
            }
        });

        return back()->with('success', $data['published'] ? 'Page saved and published.' : 'Page saved as a draft (not shown to clients).');
    }
}
