<?php

namespace App\Http\Controllers\Admin;

use App\Actions\Catalogue\SaveCollection;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\CollectionRequest;
use App\Models\Collection;
use App\Services\AuditTrail;
use App\Services\Catalogue;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class CollectionController extends Controller
{
    public function store(CollectionRequest $request, SaveCollection $save, AuditTrail $audit): RedirectResponse
    {
        $collection = DB::transaction(function () use ($request, $save, $audit) {
            $collection = $save->handle($request->validated(), null, $request->validated('assignedProductIds', []));
            $audit->record('collection.created', $collection, [], $collection->name);

            return $collection;
        });

        return redirect()->route('admin.collections.edit', $collection)
            ->with('success', $this->statusMessage($collection, 'Created'));
    }

    public function update(CollectionRequest $request, Collection $collection, SaveCollection $save, AuditTrail $audit): RedirectResponse
    {
        $assigned = $request->has('assignedProductIds') ? $request->validated('assignedProductIds', []) : null;
        DB::transaction(function () use ($request, $collection, $save, $audit, $assigned) {
            $before = $collection->auditSnapshot();
            $save->handle($request->validated(), $collection, $assigned);
            if ($changes = AuditTrail::diff($before, $collection->fresh()->auditSnapshot())) {
                $audit->record('collection.updated', $collection, $changes, $collection->name);
            }
        });

        return back()->with('success', $this->statusMessage($collection, 'Saved'));
    }

    public function updateStatus(Request $request, Collection $collection, AuditTrail $audit): RedirectResponse
    {
        $data = $request->validate(['status' => ['required', Rule::in([Collection::STATUS_PUBLISHED, Collection::STATUS_DRAFT])]]);
        DB::transaction(function () use ($collection, $data, $audit) {
            $from = $collection->status;
            $collection->update($data);
            if ($from !== $collection->status) {
                $audit->record('collection.status', $collection, ['status' => ['from' => $from, 'to' => $collection->status]], $collection->name);
            }
        });

        return back()->with('success', $this->statusMessage($collection, 'Updated'));
    }

    /** Products are preserved (unassigned via FK nullOnDelete); orders are untouched. */
    public function destroy(Collection $collection, AuditTrail $audit): RedirectResponse
    {
        $name = $collection->name;
        $count = $collection->products()->count();
        DB::transaction(function () use ($collection, $count, $audit) {
            $collection->delete();
            $audit->record('collection.deleted', $collection, ['products' => ['from' => $count, 'to' => 0]], $collection->name);
        });
        Catalogue::flush();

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
