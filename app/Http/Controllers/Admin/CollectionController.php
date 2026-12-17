<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Catalogue\SaveCollection;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\CollectionRequest;
use App\Models\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CollectionController extends Controller
{
    public function store(CollectionRequest $request, SaveCollection $save): RedirectResponse
    {
        $collection = $save->handle($request->validated(), null, $request->validated('assignedProductIds', []));

        return redirect()->route('admin.collections.edit', $collection)
            ->with('success', $this->statusMessage($collection, 'Created'));
    }

    public function update(CollectionRequest $request, Collection $collection, SaveCollection $save): RedirectResponse
    {
        $assigned = $request->has('assignedProductIds') ? $request->validated('assignedProductIds', []) : null;
        $save->handle($request->validated(), $collection, $assigned);

        return back()->with('success', $this->statusMessage($collection, 'Saved'));
    }

    public function updateStatus(Request $request, Collection $collection): RedirectResponse
    {
        $data = $request->validate(['status' => ['required', Rule::in([Collection::STATUS_PUBLISHED, Collection::STATUS_DRAFT])]]);
        $collection->update($data);

        return back()->with('success', $this->statusMessage($collection, 'Updated'));
    }

    /** Products are preserved (unassigned via FK nullOnDelete); orders are untouched. */
    public function destroy(Collection $collection): RedirectResponse
    {
        $name = $collection->name;
        $count = $collection->products()->count();
        $collection->delete();
        \App\Services\Catalogue::flush();

        return redirect()->route('admin.collections.index')
            ->with('success', "Collection “{$name}” deleted. {$count} fragrance(s) kept and moved to the Atelier Archive.");
    }

    private function statusMessage(Collection $collection, string $verb): string
    {
        return $collection->status === Collection::STATUS_PUBLISHED
            ? "{$verb} “{$collection->name}” — published on the storefront."
            : "{$verb} “{$collection->name}” — saved as draft (hidden from the storefront).";
    }
}
