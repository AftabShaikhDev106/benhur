<?php

namespace App\Services;

use App\Models\Order;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Admin read model of clients in the frontend `Customer` shape. Order count and
 * lifetime value are aggregated in SQL from orders linked to the account;
 * lifetime value counts revenue statuses only (Order::REVENUE_STATUSES).
 */
class CustomerDirectory
{
    /**
     * Newest clients first; `$limit` returns only the most recent ones.
     *
     * @return list<array<string, mixed>>
     */
    public function all(?int $limit = null): array
    {
        $statuses = Order::REVENUE_STATUSES;
        $placeholders = implode(',', array_fill(0, count($statuses), '?'));

        $users = User::query()->where('role', User::ROLE_CUSTOMER)
            ->with(['addresses' => fn ($q) => $q->where('is_default', true)])
            ->orderByDesc('created_at')->orderByDesc('id')
            ->when($limit, fn ($q, $n) => $q->limit($n))
            ->get();

        $totals = DB::table('orders')->whereNotNull('user_id')
            ->when($limit, fn ($q) => $q->whereIn('user_id', $users->modelKeys()))
            ->groupBy('user_id')
            ->selectRaw("user_id, count(*) as orders_count, coalesce(sum(case when status in ($placeholders) then total else 0 end), 0) as spent, max(created_at) as last_order_at", $statuses)
            ->get()->keyBy('user_id');

        return $users
            ->map(function (User $u) use ($totals) {
                $t = $totals->get($u->id);
                $default = $u->addresses->first();

                return array_filter([
                    'id' => (string) $u->id,
                    'firstName' => $u->first_name,
                    'lastName' => $u->last_name,
                    'email' => $u->email,
                    'phone' => $u->phone,
                    'dateOfBirth' => $u->date_of_birth?->toDateString(),
                    'preferredLanguage' => $u->preferred_language,
                    'tier' => $u->tier,
                    'totalOrders' => (int) ($t->orders_count ?? 0),
                    'totalSpent' => (float) ($t->spent ?? 0),
                    'lastOrderAt' => $t?->last_order_at ? Carbon::parse($t->last_order_at)->toISOString() : null,
                    'hasPassword' => $u->password !== null,
                    'defaultAddress' => $default?->toShippingArray(),
                    'createdAt' => $u->created_at?->toISOString(),
                ], fn ($v) => $v !== null);
            })->values()->all();
    }
}
