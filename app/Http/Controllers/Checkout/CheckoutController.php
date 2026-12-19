<?php

namespace App\Http\Controllers\Checkout;

use App\Actions\Checkout\PlaceOrder;
use App\Exceptions\CheckoutException;
use App\Http\Controllers\Controller;
use App\Http\Resources\AddressResource;
use App\Http\Resources\OrderResource;
use App\Models\Address;
use App\Models\Order;
use App\Services\Cart;
use App\Support\AddressRules;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CheckoutController extends Controller
{
    public const PAUSED_MESSAGE = 'Online ordering is paused for the moment. Your bag is saved.';

    private function paused(): ?RedirectResponse
    {
        return config('storefront.checkout_enabled')
            ? null
            : redirect()->route('cart')->with('error', self::PAUSED_MESSAGE);
    }

    public function create(Request $request): Response|RedirectResponse
    {
        if ($paused = $this->paused()) {
            return $paused;
        }
        $summary = Cart::for($request->user(), $request->session())->summary();
        if ($summary['items'] === []) {
            return redirect()->route('cart')->with('error', 'Your bag is empty.');
        }

        return Inertia::render('storefront/CheckoutPage', [
            'addresses' => AddressResource::collection($request->user()->addresses)->resolve(),
        ]);
    }

    public function store(Request $request, PlaceOrder $placeOrder): RedirectResponse
    {
        if ($paused = $this->paused()) {
            return $paused; // refused before validation: nothing is reserved
        }
        $user = $request->user();
        $useSaved = $request->filled('addressId');

        $rules = [
            'addressId' => ['nullable', 'integer'],
            'saveAddress' => ['sometimes', 'boolean'],
            'giftNote' => ['nullable', 'string', 'max:500'],
            'expectedTotal' => ['required', 'numeric', 'min:0'],
        ];
        $data = $request->validate($useSaved ? $rules : $rules + AddressRules::rules('address.'));

        if ($useSaved) {
            $saved = Address::where('user_id', $user->id)->find($data['addressId']);
            if (! $saved) {
                throw ValidationException::withMessages(['addressId' => 'Please choose one of your saved addresses.']);
            }
            $address = $saved->toShippingArray();
        } else {
            if ($pinError = AddressRules::withIndianPin($data['address'])) {
                throw ValidationException::withMessages(['address.postalCode' => $pinError]);
            }
            $columns = AddressRules::toColumns($data['address']);
            $address = (new Address($columns))->toShippingArray();
        }

        try {
            $order = $placeOrder->handle(
                $user,
                $address,
                isset($data['giftNote']) ? trim($data['giftNote']) : null,
                number_format((float) $data['expectedTotal'], 2, '.', ''),
            );
        } catch (CheckoutException $e) {
            return redirect()->route('cart')->with('error', $e->getMessage());
        }

        if (! $useSaved && $request->boolean('saveAddress')) {
            DB::transaction(function () use ($user, $columns) {
                $isFirst = ! $user->addresses()->exists();
                $user->addresses()->create($columns + ['is_default' => $isFirst]);
            });
        }

        return redirect()->route('checkout.confirmation', $order->order_number);
    }

    public function confirmation(Request $request, string $orderNumber): Response
    {
        $order = Order::with('items')->where('order_number', $orderNumber)
            ->where('user_id', $request->user()->id)->firstOrFail();

        return Inertia::render('storefront/OrderConfirmationPage', [
            'order' => (new OrderResource($order))->resolve(),
        ]);
    }
}
