import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  IndianRupee,
  Minus,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from '@/lib/navigation';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Drawer } from '@/components/common/Drawer';
import { Select } from '@/components/common/Select';
import {
  DASHBOARD_DATE_RANGES,
  getCustomerActivity,
  getDashboardMetrics,
  getDateRangeBounds,
  getInventoryAlerts,
  getOrderStatusDistribution,
  getRecentOrders,
  getRevenueSeries,
  getTopSellingProducts,
  type DashboardDateRange,
  type PeriodComparison,
} from '@/services/adminAnalyticsService';
import { router } from '@inertiajs/react';
import { settingsService } from '@/services/settingsService';
import { useAuthStore } from '@/stores/authStore';
import { useProductStore } from '@/stores/productStore';
import type { Customer, Order, OrderStatus } from '@/types';
import { formatDate, formatPrice } from '@/utils/format';

function getOrderBadgeVariant(status: OrderStatus): 'emerald' | 'burgundy' | 'gold' | 'neutral' {
  switch (status) {
    case 'Delivered':
      return 'emerald';
    case 'Cancelled':
      return 'burgundy';
    case 'Processing':
    case 'Dispatched':
      return 'gold';
    default:
      return 'neutral';
  }
}

function ComparisonIndicator({
  comparison,
  previousLabel,
}: {
  comparison: PeriodComparison;
  previousLabel: string;
}) {
  if (!comparison.baselineAvailable || comparison.percentageChange === null) {
    return (
      <span className="inline-flex items-center gap-1 font-sans text-[11px] text-ink-500">
        <Minus className="h-3 w-3" />
        No prior-period baseline ({previousLabel})
      </span>
    );
  }

  const isPositive = comparison.direction === 'up';
  const isNegative = comparison.direction === 'down';
  const sign = comparison.percentageChange > 0 ? '+' : '';

  return (
    <span
      className={`inline-flex items-center gap-1 font-sans text-[11px] font-medium ${
        isPositive
          ? 'text-maison-emerald'
          : isNegative
            ? 'text-maison-burgundy'
            : 'text-ink-500'
      }`}
    >
      {isPositive && <ArrowUpRight className="h-3.5 w-3.5" />}
      {isNegative && <ArrowDownRight className="h-3.5 w-3.5" />}
      {!isPositive && !isNegative && <Minus className="h-3 w-3" />}
      {sign}
      {comparison.percentageChange}% {previousLabel}
    </span>
  );
}

interface AdminDashboardPageProps {
  orders: Order[];
  customers: Customer[];
}

/** Orders and customers are PostgreSQL records supplied by Admin\\DashboardController. */
export function AdminDashboardPage({ orders, customers }: AdminDashboardPageProps) {
  const session = useAuthStore((s) => s.session);
  const products = useProductStore((s) => s.products);

  const [dateRange, setDateRange] = useState<DashboardDateRange>('90d');
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date>(() => new Date());
  const [inspectedOrder, setInspectedOrder] = useState<Order | null>(null);

  const settings = settingsService.get();


  const referenceNow = useMemo(() => lastRefreshedAt, [lastRefreshedAt]);
  const bounds = useMemo(
    () => getDateRangeBounds(dateRange, referenceNow),
    [dateRange, referenceNow],
  );

  const metrics = useMemo(
    () => getDashboardMetrics(orders, customers, dateRange, referenceNow),
    [orders, customers, dateRange, referenceNow],
  );

  const revenueSeries = useMemo(
    () => getRevenueSeries(orders, dateRange, referenceNow),
    [orders, dateRange, referenceNow],
  );

  const statusDistribution = useMemo(
    () => getOrderStatusDistribution(orders, dateRange, referenceNow),
    [orders, dateRange, referenceNow],
  );

  const recentOrders = useMemo(
    () => getRecentOrders(orders, dateRange, 5, referenceNow),
    [orders, dateRange, referenceNow],
  );

  const topSelling = useMemo(
    () => getTopSellingProducts(orders, products, dateRange, 5, referenceNow),
    [orders, products, dateRange, referenceNow],
  );

  const inventoryAlerts = useMemo(
    () => getInventoryAlerts(products, settings.lowStockThreshold),
    [products, settings.lowStockThreshold],
  );

  const customerActivity = useMemo(
    () => getCustomerActivity(customers, dateRange, 5, referenceNow),
    [customers, dateRange, referenceNow],
  );

  const handleRefresh = () => {
    router.reload({
      only: ['orders', 'customers', 'catalog', 'settings'],
      onSuccess: () => setLastRefreshedAt(new Date()),
    });
  };

  const formattedCurrentDate = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(referenceNow);

  return (
    <div className="space-y-8">
      {/* A. Dashboard Header */}
      <section className="border-b border-sand-200 pb-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div>
            <p className="editorial-eyebrow">Maison Atelier Overview</p>
            <h1 className="mt-1 font-serif text-4xl font-normal text-ink-950">Dashboard</h1>
            <p className="mt-2 font-sans text-xs text-ink-600 sm:text-sm">
              Welcome, {session?.firstName ?? 'Atelier Director'}. Today is {formattedCurrentDate}.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="w-48">
              <Select
                label="Date Range"
                aria-label="Dashboard date range"
                value={dateRange}
                onChange={(e) => setDateRange(e.target.value as DashboardDateRange)}
              >
                {DASHBOARD_DATE_RANGES.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </Select>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={handleRefresh}
              className="h-[42px]"
            >
              <RefreshCw className="h-3.5 w-3.5 stroke-[1.4]" />
              Refresh
            </Button>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border border-sand-200 bg-ivory-50 px-4 py-2.5">
          <p className="font-sans text-[11px] text-ink-600">
            <span className="font-medium text-ink-950">Revenue Rule:</span> Includes Pending, Processing, Dispatched & Delivered orders; Cancelled orders are excluded.
          </p>
          <span className="font-sans text-[11px] text-ink-500">
            Derived from Maison database records · Refreshed{' '}
            {lastRefreshedAt.toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
        </div>
      </section>

      {/* B. Four Primary KPI Cards */}
      <section aria-label="Key Performance Indicators" className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <article className="border border-sand-200 bg-ivory-50 p-6">
          <div className="flex items-center justify-between">
            <span className="font-sans text-[10px] font-medium uppercase tracking-editorial text-ink-500">
              Total Revenue
            </span>
            <IndianRupee className="h-4 w-4 stroke-[1.4] text-gold-600" />
          </div>
          <p className="mt-3 font-serif text-3xl text-ink-950">
            {formatPrice(metrics.totalRevenue, settings.currency)}
          </p>
          <div className="mt-3 border-t border-sand-200 pt-3">
            <ComparisonIndicator
              comparison={metrics.revenueComparison}
              previousLabel={bounds.previousLabel}
            />
          </div>
        </article>

        <article className="border border-sand-200 bg-ivory-50 p-6">
          <div className="flex items-center justify-between">
            <span className="font-sans text-[10px] font-medium uppercase tracking-editorial text-ink-500">
              Total Orders
            </span>
            <ShoppingBag className="h-4 w-4 stroke-[1.4] text-gold-600" />
          </div>
          <p className="mt-3 font-serif text-3xl text-ink-950">{metrics.totalOrdersCount}</p>
          <div className="mt-3 border-t border-sand-200 pt-3">
            <ComparisonIndicator
              comparison={metrics.ordersComparison}
              previousLabel={bounds.previousLabel}
            />
          </div>
        </article>

        <article className="border border-sand-200 bg-ivory-50 p-6">
          <div className="flex items-center justify-between">
            <span className="font-sans text-[10px] font-medium uppercase tracking-editorial text-ink-500">
              Average Order Value
            </span>
            <TrendingUp className="h-4 w-4 stroke-[1.4] text-gold-600" />
          </div>
          <p className="mt-3 font-serif text-3xl text-ink-950">
            {metrics.qualifyingOrdersCount > 0
              ? formatPrice(metrics.averageOrderValue, settings.currency)
              : formatPrice(0, settings.currency)}
          </p>
          <div className="mt-3 border-t border-sand-200 pt-3">
            <ComparisonIndicator
              comparison={metrics.aovComparison}
              previousLabel={bounds.previousLabel}
            />
          </div>
        </article>

        <article className="border border-sand-200 bg-ivory-50 p-6">
          <div className="flex items-center justify-between">
            <span className="font-sans text-[10px] font-medium uppercase tracking-editorial text-ink-500">
              Total Customers
            </span>
            <Users className="h-4 w-4 stroke-[1.4] text-gold-600" />
          </div>
          <p className="mt-3 font-serif text-3xl text-ink-950">{metrics.totalCustomers}</p>
          <div className="mt-3 border-t border-sand-200 pt-3">
            <span className="font-sans text-[11px] text-ink-600">
              {metrics.newCustomersInPeriod} acquired in {bounds.label.toLowerCase()}
            </span>
          </div>
        </article>
      </section>

      {/* C & D. Revenue Analytics + Order Analytics */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Revenue Over Time Chart */}
        <div className="border border-sand-200 bg-ivory-50 p-6 sm:p-7 xl:col-span-7">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-sand-200 pb-4">
            <div>
              <p className="editorial-eyebrow">Commercial Trajectory</p>
              <h2 className="mt-1 font-serif text-2xl text-ink-950">Revenue Over Time</h2>
            </div>
            <span className="font-sans text-[11px] uppercase tracking-editorial text-ink-500">
              {bounds.label} · {bounds.granularity === 'month' ? 'Monthly' : 'Daily'}
            </span>
          </div>

          {revenueSeries.length === 0 ? (
            <div className="flex h-72 flex-col items-center justify-center text-center">
              <p className="font-serif text-2xl text-ink-950">No Revenue Recorded</p>
              <p className="mt-2 max-w-sm font-sans text-xs text-ink-500">
                No qualifying orders fall within {bounds.label.toLowerCase()}. Select a wider date range such as Last 30 days or Last 90 days.
              </p>
            </div>
          ) : (
            <div className="mt-6 h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={revenueSeries}
                  margin={{ top: 10, right: 12, left: 6, bottom: 0 }}
                >
                  <CartesianGrid stroke="#E5DBCA" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#6E665E', fontSize: 11 }}
                    axisLine={{ stroke: '#E5DBCA' }}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    tick={{ fill: '#6E665E', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                    width={64}
                    tickFormatter={(val: number) =>
                      val >= 1000 ? `₹${Math.round(val / 1000)}k` : `₹${val}`
                    }
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FDFBF7',
                      border: '1px solid #E5DBCA',
                      borderRadius: 0,
                      fontSize: '12px',
                      color: '#141210',
                    }}
                    formatter={(value: number) => [
                      formatPrice(value, settings.currency),
                      'Revenue',
                    ]}
                  />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    stroke="#9E7B4F"
                    strokeWidth={2}
                    fill="#E5DBCA"
                    fillOpacity={0.45}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Order Analytics (Volume + Status Distribution) */}
        <div className="border border-sand-200 bg-ivory-50 p-6 sm:p-7 xl:col-span-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-sand-200 pb-4">
            <div>
              <p className="editorial-eyebrow">Fulfillment Mix</p>
              <h2 className="mt-1 font-serif text-2xl text-ink-950">Order Analytics</h2>
            </div>
            <span className="font-sans text-[11px] uppercase tracking-editorial text-ink-500">
              {metrics.totalOrdersCount} {metrics.totalOrdersCount === 1 ? 'Order' : 'Orders'}
            </span>
          </div>

          {revenueSeries.length === 0 ? (
            <div className="flex h-36 flex-col items-center justify-center border-b border-sand-200 text-center">
              <p className="font-sans text-xs text-ink-500">
                No order volume recorded during {bounds.label.toLowerCase()}.
              </p>
            </div>
          ) : (
            <div className="mt-5 h-36 w-full border-b border-sand-200 pb-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueSeries} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="#E5DBCA" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: '#6E665E', fontSize: 10 }}
                    axisLine={{ stroke: '#E5DBCA' }}
                    tickLine={false}
                    minTickGap={24}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#6E665E', fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FDFBF7',
                      border: '1px solid #E5DBCA',
                      borderRadius: 0,
                      fontSize: '12px',
                    }}
                    formatter={(value: number) => [value, 'Orders']}
                  />
                  <Bar dataKey="orders" fill="#141210" maxBarSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Status Breakdown */}
          <div className="mt-5 space-y-3">
            <p className="font-sans text-[10px] font-medium uppercase tracking-editorial text-ink-500">
              Status Distribution ({bounds.label})
            </p>
            {statusDistribution.map((entry) => (
              <div key={entry.status}>
                <div className="flex items-center justify-between font-sans text-xs">
                  <span className="text-ink-800">{entry.status}</span>
                  <span className="text-ink-600">
                    {entry.count} ({entry.sharePercent}%)
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full bg-ivory-200">
                  <div
                    className="h-full bg-gold-500 transition-all duration-300"
                    style={{ width: `${entry.sharePercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* E & F. Recent Orders + Top-Selling Fragrances */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Recent Orders Table */}
        <div className="border border-sand-200 bg-ivory-50 p-6 sm:p-7 xl:col-span-7">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-sand-200 pb-4">
            <div>
              <p className="editorial-eyebrow">Recent Activity</p>
              <h2 className="mt-1 font-serif text-2xl text-ink-950">Recent Orders</h2>
            </div>
            <Link to="/admin/orders" className="editorial-link">
              Order Queue (Milestone 5)
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-serif text-2xl text-ink-950">No Orders in Selected Period</p>
              <p className="mt-2 font-sans text-xs text-ink-500">
                No client orders were placed during {bounds.label.toLowerCase()}.
              </p>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[540px] text-left">
                <thead>
                  <tr className="border-b border-sand-200 font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                    <th className="py-3 pr-4 font-medium">Order</th>
                    <th className="py-3 pr-4 font-medium">Customer</th>
                    <th className="py-3 pr-4 font-medium">Date</th>
                    <th className="py-3 pr-4 font-medium">Status</th>
                    <th className="py-3 pr-4 text-right font-medium">Total</th>
                    <th className="py-3 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-sand-200 font-sans text-xs">
                  {recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-ivory-100/70">
                      <td className="py-3.5 pr-4 font-medium text-ink-950">
                        {order.orderNumber}
                      </td>
                      <td className="py-3.5 pr-4 text-ink-700">{order.customerName}</td>
                      <td className="py-3.5 pr-4 text-ink-500">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="py-3.5 pr-4">
                        <Badge variant={getOrderBadgeVariant(order.status)}>
                          {order.status}
                        </Badge>
                      </td>
                      <td className="py-3.5 pr-4 text-right font-medium text-ink-950">
                        {formatPrice(order.total, settings.currency)}
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setInspectedOrder(order)}
                          className="font-sans text-[11px] uppercase tracking-editorial text-gold-600 underline underline-offset-4 hover:text-ink-950"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Top-Selling Fragrances (Derived strictly from Order Items) */}
        <div className="border border-sand-200 bg-ivory-50 p-6 sm:p-7 xl:col-span-5">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-sand-200 pb-4">
            <div>
              <p className="editorial-eyebrow">Line-Item Performance</p>
              <h2 className="mt-1 font-serif text-2xl text-ink-950">
                Top-Selling Fragrances
              </h2>
            </div>
            <span className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
              {bounds.label}
            </span>
          </div>

          {topSelling.length === 0 ? (
            <div className="py-12 text-center">
              <p className="font-serif text-2xl text-ink-950">No Sales Data in Period</p>
              <p className="mt-2 font-sans text-xs text-ink-500">
                Top-selling compositions are calculated directly from qualifying order line items.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-sand-200">
              {topSelling.map((item) => (
                <li
                  key={item.productId}
                  className="flex items-center justify-between gap-4 py-3.5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.productName}
                        className="h-12 w-10 shrink-0 border border-sand-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-10 shrink-0 items-center justify-center border border-sand-200 bg-ivory-200">
                        <Package className="h-4 w-4 text-ink-400" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-serif text-lg text-ink-950">
                        {item.productName}
                      </p>
                      <p className="font-sans text-[11px] text-ink-500">
                        {item.unitsSold} {item.unitsSold === 1 ? 'flacon sold' : 'flacons sold'}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-sans text-xs font-medium text-ink-950">
                    {formatPrice(item.revenueGenerated, settings.currency)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* G & H. Inventory Alerts + Customer Activity */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Inventory Alerts */}
        <div className="border border-sand-200 bg-ivory-50 p-6 sm:p-7 xl:col-span-6">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-sand-200 pb-4">
            <div>
              <p className="editorial-eyebrow">Atelier Stock Monitor</p>
              <h2 className="mt-1 font-serif text-2xl text-ink-950">Inventory Alerts</h2>
            </div>
            <Link to="/admin/products" className="editorial-link">
              Products (Milestone 4B)
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <p className="mt-3 font-sans text-[11px] text-ink-500">
            Current threshold: ≤ {settings.lowStockThreshold} units (live catalogue stock).
          </p>

          {inventoryAlerts.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-serif text-xl text-ink-950">All Flacons Adequately Stocked</p>
              <p className="mt-1 font-sans text-xs text-ink-500">
                No low-stock or out-of-stock fragrances detected.
              </p>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-sand-200">
              {inventoryAlerts.map((alert) => (
                <li
                  key={`${alert.productId}-${alert.sku}`}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        alert.severity === 'out-of-stock'
                          ? 'text-maison-burgundy'
                          : 'text-gold-600'
                      }`}
                    />
                    <div>
                      <p className="font-serif text-lg text-ink-950">{alert.productName}</p>
                      <p className="font-sans text-[11px] text-ink-500">
                        SKU: {alert.sku}
                        {alert.affectedVariantLabel ? ` · ${alert.affectedVariantLabel}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-sans text-xs font-medium text-ink-950">
                      {alert.currentStock} left
                    </span>
                    <Badge
                      variant={alert.severity === 'out-of-stock' ? 'burgundy' : 'gold'}
                    >
                      {alert.severity === 'out-of-stock' ? 'Out of Stock' : 'Low Stock'}
                    </Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Customer Activity */}
        <div className="border border-sand-200 bg-ivory-50 p-6 sm:p-7 xl:col-span-6">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-sand-200 pb-4">
            <div>
              <p className="editorial-eyebrow">Client Registry</p>
              <h2 className="mt-1 font-serif text-2xl text-ink-950">Customer Activity</h2>
            </div>
            <Link to="/admin/customers" className="editorial-link">
              Clients (Milestone 5)
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-4 border-b border-sand-200 pb-5">
            <div className="border border-sand-200 bg-ivory-100 p-4">
              <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                Registered Clients
              </p>
              <p className="mt-1 font-serif text-2xl text-ink-950">
                {customerActivity.totalRegisteredCustomers}
              </p>
            </div>
            <div className="border border-sand-200 bg-ivory-100 p-4">
              <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                New in {bounds.label}
              </p>
              <p className="mt-1 font-serif text-2xl text-ink-950">
                {customerActivity.newCustomersInPeriod}
              </p>
            </div>
          </div>

          <div className="mt-4">
            <p className="mb-2 font-sans text-[10px] font-medium uppercase tracking-editorial text-ink-500">
              Recent Client Registrations
            </p>
            {customerActivity.recentCustomers.length === 0 ? (
              <p className="py-6 text-center font-sans text-xs text-ink-500">
                No registered clients recorded.
              </p>
            ) : (
              <ul className="divide-y divide-sand-200">
                {customerActivity.recentCustomers.map((cust) => (
                  <li
                    key={cust.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <p className="font-sans text-xs font-medium text-ink-950">
                        {cust.firstName} {cust.lastName}
                      </p>
                      <p className="font-sans text-[11px] text-ink-500">{cust.email}</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="neutral">{cust.tier}</Badge>
                      <span className="font-sans text-[11px] text-ink-500">
                        {formatDate(cust.createdAt)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Read-only Order Inspection Drawer (no route invention or fulfillment mutations) */}
      <Drawer
        open={Boolean(inspectedOrder)}
        onClose={() => setInspectedOrder(null)}
        title={inspectedOrder ? `Order ${inspectedOrder.orderNumber}` : 'Order Preview'}
        side="right"
      >
        {inspectedOrder && (
          <div className="space-y-6 p-6">
            <div className="flex items-center justify-between border-b border-sand-200 pb-4">
              <div>
                <p className="font-sans text-xs font-medium text-ink-950">
                  {inspectedOrder.customerName}
                </p>
                <p className="font-sans text-[11px] text-ink-500">
                  {inspectedOrder.customerEmail} · {formatDate(inspectedOrder.createdAt)}
                </p>
              </div>
              <Badge variant={getOrderBadgeVariant(inspectedOrder.status)}>
                {inspectedOrder.status}
              </Badge>
            </div>

            <div className="space-y-3">
              <p className="editorial-eyebrow">Line Items</p>
              <ul className="divide-y divide-sand-200 border border-sand-200 bg-ivory-50">
                {inspectedOrder.items.map((item) => (
                  <li key={`${inspectedOrder.id}-${item.sku}`} className="flex gap-3 p-3.5">
                    <img
                      src={item.image}
                      alt={item.productName}
                      className="h-16 w-12 shrink-0 border border-sand-200 object-cover"
                    />
                    <div className="flex-1">
                      <p className="font-serif text-lg text-ink-950">{item.productName}</p>
                      <p className="font-sans text-[11px] text-ink-500">
                        {item.variantVolume} · SKU: {item.sku} · Qty {item.quantity}
                      </p>
                      <p className="mt-1 font-sans text-xs font-medium text-ink-950">
                        {formatPrice(item.unitPrice * item.quantity, settings.currency)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-sand-200 pt-4 space-y-2 font-sans text-xs">
              <div className="flex justify-between">
                <span className="text-ink-600">Subtotal</span>
                <span>{formatPrice(inspectedOrder.subtotal, settings.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-600">Shipping</span>
                <span>
                  {inspectedOrder.shippingFee === 0
                    ? 'Complimentary'
                    : formatPrice(inspectedOrder.shippingFee, settings.currency)}
                </span>
              </div>
              {inspectedOrder.tax > 0 && (
                <div className="flex justify-between">
                  <span className="text-ink-600">Tax (as recorded)</span>
                  <span>{formatPrice(inspectedOrder.tax, settings.currency)}</span>
                </div>
              )}
              <div className="flex justify-between border-t border-sand-200 pt-2 text-sm font-medium text-ink-950">
                <span>Total</span>
                <span>{formatPrice(inspectedOrder.total, settings.currency)}</span>
              </div>
            </div>

            <p className="border border-sand-200 bg-ivory-50 p-3 font-sans text-[11px] text-ink-500">
              Read-only order preview. Full order fulfillment and status updates arrive in Milestone 5.
            </p>
          </div>
        )}
      </Drawer>
    </div>
  );
}
