<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Http\Resources\AddressResource;
use App\Models\Address;
use App\Models\User;
use App\Support\AddressRules;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Address book. Invariant (kept in a transaction on every write): a client
 * with any addresses has exactly one default.
 */
class AddressController extends Controller
{
    public const MAX_ADDRESSES = 20;

    public function index(Request $request): Response
    {
        return Inertia::render('customer/AccountAddressesPage', [
            'addresses' => AddressResource::collection($request->user()->addresses)->resolve(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        $data = $this->validated($request);
        if ($user->addresses()->count() >= self::MAX_ADDRESSES) {
            return back()->with('error', 'You can save up to '.self::MAX_ADDRESSES.' addresses.');
        }

        DB::transaction(function () use ($user, $data) {
            $address = $user->addresses()->create(AddressRules::toColumns($data) + ['is_default' => false]);
            $this->settleDefault($user, ($data['isDefault'] ?? false) ? $address->id : null);
        });

        return back()->with('success', 'New address added.');
    }

    public function update(Request $request, int $address): RedirectResponse
    {
        $user = $request->user();
        $model = $this->owned($request, $address);
        $data = $this->validated($request);

        DB::transaction(function () use ($user, $model, $data) {
            $model->update(AddressRules::toColumns($data));
            $this->settleDefault($user, ($data['isDefault'] ?? false) ? $model->id : null);
        });

        return back()->with('success', 'Address updated.');
    }

    public function destroy(Request $request, int $address): RedirectResponse
    {
        $user = $request->user();
        $model = $this->owned($request, $address);

        DB::transaction(function () use ($user, $model) {
            $model->delete();
            $this->settleDefault($user, null);
        });

        return back()->with('success', 'Address removed.');
    }

    public function makeDefault(Request $request, int $address): RedirectResponse
    {
        $user = $request->user();
        $model = $this->owned($request, $address);
        DB::transaction(fn () => $this->settleDefault($user, $model->id));

        return back()->with('success', 'Default delivery address updated.');
    }

    private function owned(Request $request, int $id): Address
    {
        return Address::where('user_id', $request->user()->id)->findOrFail($id);
    }

    private function validated(Request $request): array
    {
        $data = $request->validate(AddressRules::rules() + ['isDefault' => ['sometimes', 'boolean']]);
        if ($error = AddressRules::withIndianPin($data)) {
            throw ValidationException::withMessages(['postalCode' => $error]);
        }

        return $data;
    }

    /** Makes $defaultId the default, or keeps/assigns exactly one default. */
    private function settleDefault(User $user, ?int $defaultId): void
    {
        $rows = Address::where('user_id', $user->id)->lockForUpdate()->orderBy('id')->get();
        if ($rows->isEmpty()) {
            return;
        }
        $target = $defaultId
            ?? $rows->firstWhere('is_default', true)?->id
            ?? $rows->sortByDesc('id')->first()->id;

        Address::where('user_id', $user->id)->where('id', '!=', $target)->where('is_default', true)->update(['is_default' => false]);
        Address::whereKey($target)->update(['is_default' => true]);
    }
}
