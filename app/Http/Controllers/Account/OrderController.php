<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Support\Paginated;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** A client's own orders. Ownership is by account (user_id), never by email. */
class OrderController extends Controller
{
    public const PER_PAGE = 10;

    /** Newest first, paginated (audit D3). */
    public function index(Request $request): Response|RedirectResponse
    {
        $page = $request->user()->orders()->orderByDesc('id')->with('items')->paginate(self::PER_PAGE)->withQueryString();
        if ($beyond = Paginated::beyondLast($page)) {
            return $beyond;
        }

        return Inertia::render('customer/AccountOrdersPage', [
            'orders' => OrderResource::collection(collect($page->items()))->resolve(),
            'pagination' => Paginated::meta($page),
        ]);
    }

    /** Accepts an order number (MB-2026-…) or, for old links, the numeric id. */
    public function show(Request $request, string $orderId): Response
    {
        $order = Order::with('items')
            ->where('user_id', $request->user()->id)
            ->where(fn ($q) => $q->where('order_number', $orderId)
                ->when(ctype_digit($orderId), fn ($q) => $q->orWhere('id', (int) $orderId)))
            ->first();

        return Inertia::render('customer/AccountOrderDetailPage', [
            'order' => $order ? (new OrderResource($order))->resolve() : null,
        ]);
    }
}
