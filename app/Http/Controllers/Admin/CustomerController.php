<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\User;
use App\Models\WishlistItem;
use App\Services\CustomerDirectory;
use App\Support\Paginated;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

/** Read-only client directory (tier rules are an open owner decision — no edits yet). */
class CustomerController extends Controller
{
    public const DOSSIER_ORDERS_PER_PAGE = 15;

    public function index(CustomerDirectory $customers): Response
    {
        return Inertia::render('admin/AdminCustomersPage', [
            'customers' => $customers->all(),
        ]);
    }

    /** Read-only client dossier: profile, addresses, wishlist size and order history. */
    public function show(User $customer): Response|RedirectResponse
    {
        abort_unless($customer->role === User::ROLE_CUSTOMER, 404);
        // Totals in SQL; the order list itself is paginated (audit D3).
        $totals = $customer->orders()->reorder()
            ->selectRaw('count(*) as orders')
            ->selectRaw('coalesce(sum(total) filter (where status in ('.implode(',', array_fill(0, count(Order::REVENUE_STATUSES), '?')).')), 0) as revenue', Order::REVENUE_STATUSES)
            ->selectRaw('count(*) filter (where status in ('.implode(',', array_fill(0, count(Order::REVENUE_STATUSES), '?')).')) as revenue_orders', Order::REVENUE_STATUSES)
            ->first();
        $page = $customer->orders()->reorder()->withSum('items as units', 'quantity')
            ->orderByDesc('created_at')->orderByDesc('id')
            ->paginate(self::DOSSIER_ORDERS_PER_PAGE)->withQueryString();
        if ($beyond = Paginated::beyondLast($page)) {
            return $beyond;
        }

        return Inertia::render('admin/AdminCustomerDetailPage', [
            'customer' => [
                'id' => (string) $customer->id,
                'firstName' => $customer->first_name,
                'lastName' => $customer->last_name,
                'email' => $customer->email,
                'phone' => $customer->phone,
                'tier' => $customer->tier,
                'preferredLanguage' => $customer->preferred_language,
                'dateOfBirth' => $customer->date_of_birth?->toDateString(),
                'hasPassword' => $customer->password !== null,
                'createdAt' => $customer->created_at?->toISOString(),
            ],
            'addresses' => $customer->addresses()->orderByDesc('is_default')->orderBy('id')->get()
                ->map(fn ($a) => ['id' => (string) $a->id, 'isDefault' => (bool) $a->is_default] + $a->toShippingArray())->all(),
            'orders' => collect($page->items())->map(fn (Order $o) => [
                'orderNumber' => $o->order_number,
                'status' => $o->status,
                'paymentStatus' => $o->payment_status,
                'total' => (float) $o->total,
                'units' => (int) $o->units,
                'createdAt' => $o->created_at?->toISOString(),
            ])->all(),
            'pagination' => Paginated::meta($page),
            'summary' => [
                'orders' => (int) $totals->orders,
                'lifetimeValue' => (float) $totals->revenue,
                'averageOrderValue' => $totals->revenue_orders > 0 ? (float) $totals->revenue / $totals->revenue_orders : 0.0,
                'wishlistItems' => $customer->hasMany(WishlistItem::class)->count(),
                'bagItems' => (int) $customer->hasMany(CartItem::class)->sum('quantity'),
            ],
        ]);
    }
}
