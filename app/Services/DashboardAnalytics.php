<?php

namespace App\Services;

use App\Http\Resources\OrderResource;
use App\Models\Order;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Admin dashboard figures aggregated in PostgreSQL (roadmap step 12).
 *
 * Mirrors the approved Phase 1 rules (formerly the pure functions in
 * resources/js/services/adminAnalyticsService.ts):
 * - revenue, average order value and top sellers count Order::REVENUE_STATUSES
 *   only (Cancelled excluded); order counts include every status;
 * - each range is compared with the immediately preceding period of the same
 *   length (year = prior year-to-date); no baseline → no percentage;
 * - day/month boundaries use the reporting calendar
 *   (`storefront.reporting_timezone`, Asia/Kolkata), not the admin's browser.
 *
 * Periods are half-open [start, end) in SQL; `end` is the start of the day
 * after the reference date. Stored timestamps are UTC (timestamp without tz).
 */
class DashboardAnalytics
{
    public const RANGES = ['today', '7d', '30d', '90d', 'year'];

    public const DEFAULT_RANGE = '90d';

    /** @return array<string, mixed> */
    public function report(string $range, ?CarbonImmutable $now = null): array
    {
        $b = $this->bounds($range, $now);

        return [
            'range' => [
                'key' => $b['key'],
                'label' => $b['label'],
                'previousLabel' => $b['previousLabel'],
                'granularity' => $b['granularity'],
                'timezone' => $b['tz'],
                'currentStart' => $b['currentStart']->toIso8601String(),
                'currentEnd' => $b['currentEnd']->subSecond()->toIso8601String(),
                'generatedAt' => $b['now']->toIso8601String(),
            ],
            'metrics' => $this->metrics($b),
            'revenueSeries' => $this->revenueSeries($b),
            'statusDistribution' => $this->statusDistribution($b),
            'recentOrders' => OrderResource::collection(
                Order::with('items')
                    ->where('created_at', '>=', $this->utc($b['currentStart']))->where('created_at', '<', $this->utc($b['currentEnd']))
                    ->orderByDesc('created_at')->orderByDesc('id')->limit(5)->get()
            )->resolve(),
            'topSelling' => $this->topSelling($b),
            'customerActivity' => $this->customerActivity($b),
        ];
    }

    /**
     * @return array{key: string, label: string, previousLabel: string, granularity: string, tz: string,
     *   now: CarbonImmutable, currentStart: CarbonImmutable, currentEnd: CarbonImmutable,
     *   previousStart: CarbonImmutable, previousEnd: CarbonImmutable}
     */
    public function bounds(string $range, ?CarbonImmutable $now = null): array
    {
        $tz = (string) config('storefront.reporting_timezone', 'Asia/Kolkata');
        $now = ($now ?? CarbonImmutable::now())->setTimezone($tz);
        $today = $now->startOfDay();
        $end = $today->addDay();

        if (! in_array($range, self::RANGES, true)) {
            $range = self::DEFAULT_RANGE;
        }

        if ($range === 'year') {
            return [
                'key' => 'year', 'label' => 'This year', 'previousLabel' => 'vs. prior year-to-date',
                'granularity' => 'month', 'tz' => $tz, 'now' => $now,
                'currentStart' => $today->startOfYear(), 'currentEnd' => $end,
                'previousStart' => $today->subYearNoOverflow()->startOfYear(),
                // Same calendar day last year (29 Feb → 28 Feb), inclusive.
                'previousEnd' => $today->subYearNoOverflow()->addDay(),
            ];
        }

        $days = ['today' => 1, '7d' => 7, '30d' => 30, '90d' => 90][$range];
        $start = $today->subDays($days - 1);
        [$label, $previousLabel] = match ($range) {
            'today' => ['Today', 'vs. yesterday'],
            '7d' => ['Last 7 days', 'vs. prior 7 days'],
            '30d' => ['Last 30 days', 'vs. prior 30 days'],
            default => ['Last 90 days', 'vs. prior 90 days'],
        };

        return [
            'key' => $range, 'label' => $label, 'previousLabel' => $previousLabel,
            'granularity' => 'day', 'tz' => $tz, 'now' => $now,
            'currentStart' => $start, 'currentEnd' => $end,
            'previousStart' => $start->subDays($days), 'previousEnd' => $start,
        ];
    }

    private function utc(CarbonImmutable $t): string
    {
        return $t->utc()->format('Y-m-d H:i:s');
    }

    /** @return array{0: string, 1: list<string>} SQL fragment + bindings for "status is a revenue status". */
    private function revenueCase(): array
    {
        $statuses = Order::REVENUE_STATUSES;

        return ['status in ('.implode(',', array_fill(0, count($statuses), '?')).')', $statuses];
    }

    /** @return array{orders: int, qualifying: int, revenue: float} */
    private function orderTotals(CarbonImmutable $from, CarbonImmutable $to): array
    {
        [$isRevenue, $statuses] = $this->revenueCase();
        $row = DB::table('orders')
            ->where('created_at', '>=', $this->utc($from))->where('created_at', '<', $this->utc($to))
            ->selectRaw(
                "count(*) as orders, count(*) filter (where $isRevenue) as qualifying, coalesce(sum(total) filter (where $isRevenue), 0) as revenue",
                [...$statuses, ...$statuses]
            )->first();

        return ['orders' => (int) $row->orders, 'qualifying' => (int) $row->qualifying, 'revenue' => (float) $row->revenue];
    }

    private function newCustomers(CarbonImmutable $from, CarbonImmutable $to): int
    {
        return User::query()->where('role', User::ROLE_CUSTOMER)
            ->where('created_at', '>=', $this->utc($from))->where('created_at', '<', $this->utc($to))->count();
    }

    /** @return array{percentageChange: float|null, direction: string, baselineAvailable: bool} */
    public static function comparison(float $current, float $previous): array
    {
        if ($previous <= 0) {
            return ['percentageChange' => null, 'direction' => 'neutral', 'baselineAvailable' => false];
        }
        $pct = round((($current - $previous) / $previous) * 100, 1);

        return [
            'percentageChange' => $pct,
            'direction' => $pct > 0 ? 'up' : ($pct < 0 ? 'down' : 'neutral'),
            'baselineAvailable' => true,
        ];
    }

    private function metrics(array $b): array
    {
        $cur = $this->orderTotals($b['currentStart'], $b['currentEnd']);
        $prev = $this->orderTotals($b['previousStart'], $b['previousEnd']);
        $aov = $cur['qualifying'] > 0 ? $cur['revenue'] / $cur['qualifying'] : 0.0;
        $prevAov = $prev['qualifying'] > 0 ? $prev['revenue'] / $prev['qualifying'] : 0.0;
        $newCustomers = $this->newCustomers($b['currentStart'], $b['currentEnd']);
        $prevNewCustomers = $this->newCustomers($b['previousStart'], $b['previousEnd']);

        return [
            'totalRevenue' => $cur['revenue'],
            'qualifyingOrdersCount' => $cur['qualifying'],
            'totalOrdersCount' => $cur['orders'],
            'averageOrderValue' => $aov,
            'totalCustomers' => User::query()->where('role', User::ROLE_CUSTOMER)->count(),
            'newCustomersInPeriod' => $newCustomers,
            'revenueComparison' => self::comparison($cur['revenue'], $prev['revenue']),
            'ordersComparison' => self::comparison($cur['orders'], $prev['orders']),
            'aovComparison' => self::comparison($aov, $prevAov),
            'customersComparison' => self::comparison($newCustomers, $prevNewCustomers),
        ];
    }

    /** One bucket per day (or month for "This year"); empty list when the period has no orders. */
    private function revenueSeries(array $b): array
    {
        $month = $b['granularity'] === 'month';
        [$isRevenue, $statuses] = $this->revenueCase();
        $format = $month ? 'YYYY-MM' : 'YYYY-MM-DD';

        $rows = DB::table('orders')
            ->where('created_at', '>=', $this->utc($b['currentStart']))->where('created_at', '<', $this->utc($b['currentEnd']))
            ->selectRaw(
                "to_char((created_at at time zone 'UTC') at time zone ?, '$format') as bucket, count(*) as orders, coalesce(sum(total) filter (where $isRevenue), 0) as revenue",
                [$b['tz'], ...$statuses]
            )
            ->groupBy('bucket')->get()->keyBy('bucket');

        if ($rows->isEmpty()) {
            return [];
        }

        $series = [];
        $cursor = $month ? $b['currentStart']->startOfMonth() : $b['currentStart'];
        while ($cursor < $b['currentEnd']) {
            $key = $cursor->format($month ? 'Y-m' : 'Y-m-d');
            $row = $rows->get($key);
            $series[] = [
                'key' => $key,
                'label' => $cursor->format($month ? 'M' : 'j M'),
                'revenue' => (float) ($row->revenue ?? 0),
                'orders' => (int) ($row->orders ?? 0),
            ];
            $cursor = $month ? $cursor->addMonthNoOverflow() : $cursor->addDay();
        }

        return $series;
    }

    private function statusDistribution(array $b): array
    {
        $counts = DB::table('orders')
            ->where('created_at', '>=', $this->utc($b['currentStart']))->where('created_at', '<', $this->utc($b['currentEnd']))
            ->selectRaw('status, count(*) as c')->groupBy('status')->pluck('c', 'status');
        $total = (int) $counts->sum();

        return array_map(fn (string $status) => [
            'status' => $status,
            'count' => (int) ($counts[$status] ?? 0),
            'sharePercent' => $total > 0 ? (int) round(((int) ($counts[$status] ?? 0) / $total) * 100) : 0,
        ], Order::STATUSES);
    }

    /** Top five fragrances by line revenue (units as tie-break) from revenue-status orders. */
    private function topSelling(array $b): array
    {
        [$isRevenue, $statuses] = $this->revenueCase();
        $isRevenue = str_replace('status in', 'o.status in', $isRevenue);

        return DB::table('order_items as oi')
            ->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->leftJoin('products as p', fn ($j) => $j->on('p.id', '=', 'oi.product_id')->whereNull('p.deleted_at'))
            ->where('o.created_at', '>=', $this->utc($b['currentStart']))->where('o.created_at', '<', $this->utc($b['currentEnd']))
            ->whereRaw($isRevenue, $statuses)
            // Lines of a deleted product (product_id null) are grouped by their snapshot name.
            ->groupByRaw("coalesce(oi.product_id::text, 'line:' || oi.product_name)")
            ->selectRaw("coalesce(oi.product_id::text, 'line:' || oi.product_name) as product_key")
            ->selectRaw('max(oi.product_id) as product_id')
            ->selectRaw('coalesce(max(p.name), max(oi.product_name)) as product_name')
            ->selectRaw("coalesce(nullif(max(p.main_image), ''), max(oi.image)) as image")
            ->selectRaw('sum(oi.quantity) as units, sum(oi.unit_price * oi.quantity) as revenue')
            ->orderByDesc('revenue')->orderByDesc('units')->orderBy('product_key')
            ->limit(5)->get()
            ->map(fn ($r) => [
                'productId' => $r->product_id !== null ? (string) $r->product_id : $r->product_key,
                'productName' => $r->product_name,
                'image' => $r->image ?: null,
                'unitsSold' => (int) $r->units,
                'revenueGenerated' => (float) $r->revenue,
            ])->all();
    }

    private function customerActivity(array $b): array
    {
        return [
            'totalRegisteredCustomers' => User::query()->where('role', User::ROLE_CUSTOMER)->count(),
            'newCustomersInPeriod' => $this->newCustomers($b['currentStart'], $b['currentEnd']),
            'recentCustomers' => app(CustomerDirectory::class)->all(limit: 5),
        ];
    }
}
