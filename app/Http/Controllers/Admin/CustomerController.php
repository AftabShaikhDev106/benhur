<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\User;
use App\Models\WishlistItem;
use App\Services\CustomerDirectory;
use Inertia\Inertia;
use Inertia\Response;

/** Read-only client directory (tier rules are an open owner decision — no edits yet). */
class CustomerController extends Controller
{
    public function index(CustomerDirectory $customers): Response
    {
        return Inertia::render('admin/AdminCustomersPage', [
            'customers' => $customers->all(),
        ]);
    }

    /** Read-only client dossier: profile, addresses, wishlist size and order history. */
    public function show(User $customer): Response
    {
        abort_unless($customer->role === User::ROLE_CUSTOMER, 404);
        $orders = $customer->orders()->withSum('items as units', 'quantity')->orderByDesc('created_at')->orderByDesc('id')->get();
        $revenue = $orders->whereIn('status', Order::REVENUE_STATUSES);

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
            'orders' => $orders->map(fn (Order $o) => [
                'orderNumber' => $o->order_number,
                'status' => $o->status,
                'paymentStatus' => $o->payment_status,
                'total' => (float) $o->total,
                'units' => (int) $o->units,
                'createdAt' => $o->created_at?->toISOString(),
            ])->all(),
            'summary' => [
                'orders' => $orders->count(),
                'lifetimeValue' => (float) $revenue->sum('total'),
                'averageOrderValue' => $revenue->count() ? (float) $revenue->avg('total') : 0.0,
                'wishlistItems' => $customer->hasMany(WishlistItem::class)->count(),
                'bagItems' => (int) $customer->hasMany(CartItem::class)->sum('quantity'),
            ],
        ]);
    }
}
