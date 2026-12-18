<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Product;
use App\Models\User;
use App\Services\DashboardAnalytics;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class DashboardAnalyticsTest extends TestCase
{
    use RefreshDatabase;

    /** 19 Dec 2026, 10:00 IST = 04:30 UTC. */
    private CarbonImmutable $now;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        Order::query()->delete();
        User::where('role', 'customer')->update(['created_at' => '2020-01-01 00:00:00']);
        $this->now = CarbonImmutable::parse('2026-12-19 04:30:00', 'UTC');
        $this->travelTo($this->now);
    }

    private function order(string $createdAtUtc, float $total, string $status = 'Pending', array $lines = []): Order
    {
        $order = Order::create([
            'order_number' => 'MB-T-'.Str::upper(Str::random(8)), 'customer_name' => 'Test Client',
            'customer_email' => 'client@example.com', 'status' => $status, 'payment_status' => 'unpaid',
            'subtotal' => $total, 'total' => $total, 'shipping_address' => ['city' => 'Mumbai'],
        ]);
        $order->forceFill(['created_at' => $createdAtUtc, 'updated_at' => $createdAtUtc])->save();
        foreach ($lines as [$product, $qty, $price]) {
            $order->items()->create([
                'product_id' => $product?->id, 'product_name' => $product?->name ?? 'Retired Flacon',
                'variant_volume' => '50 ml', 'sku' => 'SKU-'.Str::random(5), 'unit_price' => $price,
                'quantity' => $qty, 'line_total' => $price * $qty, 'image' => '/images/legacy.webp',
            ]);
        }

        return $order;
    }

    private function report(string $range): array
    {
        return app(DashboardAnalytics::class)->report($range, $this->now);
    }

    public function test_day_boundaries_follow_the_reporting_timezone(): void
    {
        // 18 Dec 18:29 UTC = 18 Dec 23:59 IST (yesterday); 18 Dec 18:31 UTC = 19 Dec 00:01 IST (today).
        $this->order('2026-12-18 18:29:00', 1000);
        $this->order('2026-12-18 18:31:00', 2000);

        $today = $this->report('today');
        $this->assertSame(2000.0, $today['metrics']['totalRevenue']);
        $this->assertSame(1, $today['metrics']['totalOrdersCount']);
        // Yesterday is the comparison baseline: (2000 - 1000) / 1000 = +100 %.
        $this->assertSame(['percentageChange' => 100.0, 'direction' => 'up', 'baselineAvailable' => true], $today['metrics']['revenueComparison']);
        $this->assertSame('2026-12-19T00:00:00+05:30', $today['range']['currentStart']);
        $this->assertSame('2026-12-19T23:59:59+05:30', $today['range']['currentEnd']);
        $this->assertSame([['key' => '2026-12-19', 'label' => '19 Dec', 'revenue' => 2000.0, 'orders' => 1]], $today['revenueSeries']);
    }

    public function test_revenue_excludes_cancelled_orders_but_counts_include_them(): void
    {
        $this->order('2026-12-10 06:00:00', 5000, 'Delivered');
        $this->order('2026-12-11 06:00:00', 3000, 'Pending');
        $this->order('2026-12-12 06:00:00', 9000, 'Cancelled');

        $m = $this->report('30d')['metrics'];
        $this->assertSame(8000.0, $m['totalRevenue']);
        $this->assertSame(2, $m['qualifyingOrdersCount']);
        $this->assertSame(3, $m['totalOrdersCount']);
        $this->assertSame(4000.0, (float) $m['averageOrderValue']);
        $this->assertFalse($m['revenueComparison']['baselineAvailable'], 'no orders in the prior 30 days');
        $this->assertNull($m['revenueComparison']['percentageChange']);

        $dist = collect($this->report('30d')['statusDistribution'])->keyBy('status');
        $this->assertSame(Order::STATUSES, collect($this->report('30d')['statusDistribution'])->pluck('status')->all());
        $this->assertSame(1, $dist['Cancelled']['count']);
        $this->assertSame(33, $dist['Cancelled']['sharePercent']);
        $this->assertSame(0, $dist['Processing']['count']);
    }

    public function test_series_has_a_bucket_per_day_and_per_month_and_is_empty_without_orders(): void
    {
        $this->assertSame([], $this->report('7d')['revenueSeries']);

        $this->order('2026-12-15 06:00:00', 1200, 'Processing');
        $this->order('2026-12-15 07:00:00', 800, 'Cancelled');
        $series = $this->report('7d')['revenueSeries'];
        $this->assertCount(7, $series);
        $this->assertSame('2026-12-13', $series[0]['key']);
        $this->assertSame('2026-12-19', $series[6]['key']);
        $dec15 = collect($series)->firstWhere('key', '2026-12-15');
        $this->assertSame(['key' => '2026-12-15', 'label' => '15 Dec', 'revenue' => 1200.0, 'orders' => 2], $dec15);

        $year = $this->report('year')['revenueSeries'];
        $this->assertCount(12, $year);
        $this->assertSame(['key' => '2026-01', 'label' => 'Jan', 'revenue' => 0.0, 'orders' => 0], $year[0]);
        $this->assertSame(1200.0, $year[11]['revenue']);
    }

    public function test_prior_period_comparison_and_new_clients(): void
    {
        // 7d = 13–19 Dec IST; prior = 6–12 Dec IST.
        $this->order('2026-12-14 06:00:00', 3000);
        $this->order('2026-12-08 06:00:00', 2000);
        $this->order('2026-12-07 06:00:00', 2000, 'Cancelled');
        User::where('role', 'customer')->orderBy('id')->first()->forceFill(['created_at' => '2026-12-16 06:00:00'])->save();

        $m = $this->report('7d')['metrics'];
        $this->assertSame(['percentageChange' => 50.0, 'direction' => 'up', 'baselineAvailable' => true], $m['revenueComparison']);
        $this->assertSame(['percentageChange' => -50.0, 'direction' => 'down', 'baselineAvailable' => true], $m['ordersComparison']);
        $this->assertSame(1, $m['newCustomersInPeriod']);
        $this->assertFalse($m['customersComparison']['baselineAvailable']);
        $this->assertSame(User::where('role', 'customer')->count(), $m['totalCustomers']);
    }

    public function test_year_to_date_compares_with_the_same_span_last_year(): void
    {
        $b = app(DashboardAnalytics::class)->bounds('year', $this->now);
        $this->assertSame('2026-01-01 00:00', $b['currentStart']->format('Y-m-d H:i'));
        $this->assertSame('2025-01-01 00:00', $b['previousStart']->format('Y-m-d H:i'));
        $this->assertSame('2025-12-20 00:00', $b['previousEnd']->format('Y-m-d H:i'), 'through 19 Dec 2025 inclusive');

        $leap = app(DashboardAnalytics::class)->bounds('year', CarbonImmutable::parse('2028-02-29 12:00', 'Asia/Kolkata'));
        $this->assertSame('2027-03-01 00:00', $leap['previousEnd']->format('Y-m-d H:i'), '29 Feb → through 28 Feb');
    }

    public function test_top_selling_ranks_revenue_status_lines_and_keeps_deleted_products(): void
    {
        [$a, $b] = Product::orderBy('id')->take(2)->get()->all();
        $this->order('2026-12-15 06:00:00', 0, 'Delivered', [[$a, 1, 10000], [$b, 3, 2000]]);
        $this->order('2026-12-16 06:00:00', 0, 'Pending', [[$b, 1, 2000], [null, 2, 7000]]);
        $this->order('2026-12-17 06:00:00', 0, 'Cancelled', [[$b, 50, 2000]]);

        $top = $this->report('30d')['topSelling'];
        // Retired line ₹14,000 > A ₹10,000 > B ₹8,000 (B's cancelled 50 units ignored).
        $this->assertSame(['line:Retired Flacon', (string) $a->id, (string) $b->id], array_column($top, 'productId'));
        $this->assertSame([14000.0, 10000.0, 8000.0], array_column($top, 'revenueGenerated'));
        $this->assertSame([2, 1, 4], array_column($top, 'unitsSold'));
        $this->assertSame($a->name, $top[1]['productName']);
        $this->assertSame('Retired Flacon', $top[0]['productName']);
    }

    public function test_recent_orders_are_the_latest_five_in_range_with_items(): void
    {
        foreach (range(1, 7) as $i) {
            $this->order(sprintf('2026-12-%02d 06:00:00', 10 + $i), 100 * $i, 'Pending', [[Product::first(), 1, 100 * $i]]);
        }
        $this->order('2026-01-01 06:00:00', 99);

        $recent = $this->report('7d')['recentOrders'];
        $this->assertCount(5, $recent);
        $this->assertSame([700.0, 600.0, 500.0, 400.0, 300.0], array_column($recent, 'total'));
        $this->assertNotEmpty($recent[0]['items']);
    }

    public function test_range_parameter_is_validated_and_drives_the_report(): void
    {
        $admin = User::where('role', 'admin')->firstOrFail();
        $this->order('2026-12-19 01:00:00', 4500, 'Processing');

        $this->actingAs($admin)->get('/admin?range=today')->assertInertia(fn (Assert $page) => $page
            ->component('admin/AdminDashboardPage')
            ->where('dashboard.range.key', 'today')
            ->where('dashboard.range.label', 'Today')
            ->where('dashboard.range.timezone', 'Asia/Kolkata')
            ->where('dashboard.metrics.totalRevenue', 4500)
            ->has('dashboard.recentOrders', 1));
        $this->actingAs($admin)->get('/admin?range=forever')->assertSessionHasErrors('range');
    }
}
