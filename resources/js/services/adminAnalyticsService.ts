import type { Customer, Order, OrderStatus, Product } from '@/types';
import { getTotalProductStock } from '@/utils/catalogue';

export type DashboardDateRange = 'today' | '7d' | '30d' | '90d' | 'year';

export interface DateRangeOption {
  key: DashboardDateRange;
  label: string;
}

export const DASHBOARD_DATE_RANGES: DateRangeOption[] = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: '90d', label: 'Last 90 days' },
  { key: 'year', label: 'This year' },
];

export const REVENUE_QUALIFYING_STATUSES: OrderStatus[] = [
  'Pending',
  'Processing',
  'Dispatched',
  'Delivered',
];

export const ALL_ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Processing',
  'Dispatched',
  'Delivered',
  'Cancelled',
];

export interface DateRangeBounds {
  key: DashboardDateRange;
  label: string;
  currentStart: Date;
  currentEnd: Date;
  previousStart: Date;
  previousEnd: Date;
  previousLabel: string;
  granularity: 'day' | 'month';
}

export interface PeriodComparison {
  percentageChange: number | null;
  direction: 'up' | 'down' | 'neutral';
  baselineAvailable: boolean;
}

export interface DashboardMetrics {
  totalRevenue: number;
  qualifyingOrdersCount: number;
  totalOrdersCount: number;
  averageOrderValue: number;
  totalCustomers: number;
  newCustomersInPeriod: number;
  revenueComparison: PeriodComparison;
  ordersComparison: PeriodComparison;
  aovComparison: PeriodComparison;
  customersComparison: PeriodComparison;
}

export interface RevenueSeriesPoint {
  key: string;
  label: string;
  revenue: number;
  orders: number;
}

export interface OrderStatusCount {
  status: OrderStatus;
  count: number;
  sharePercent: number;
}

export interface TopSellingFragrance {
  productId: string;
  productName: string;
  image?: string;
  unitsSold: number;
  revenueGenerated: number;
}

export interface InventoryAlertItem {
  productId: string;
  productName: string;
  sku: string;
  currentStock: number;
  severity: 'out-of-stock' | 'low-stock';
  affectedVariantLabel?: string;
}

export interface CustomerActivitySummary {
  totalRegisteredCustomers: number;
  newCustomersInPeriod: number;
  recentCustomers: Customer[];
}

function toLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function getDateRangeBounds(
  range: DashboardDateRange,
  referenceDate: Date = new Date(),
): DateRangeBounds {
  const currentEnd = endOfDay(referenceDate);
  const todayStart = startOfDay(referenceDate);

  switch (range) {
    case 'today': {
      const currentStart = todayStart;
      const previousStart = new Date(todayStart);
      previousStart.setDate(previousStart.getDate() - 1);
      const previousEnd = endOfDay(previousStart);
      return {
        key: range,
        label: 'Today',
        currentStart,
        currentEnd,
        previousStart,
        previousEnd,
        previousLabel: 'vs. yesterday',
        granularity: 'day',
      };
    }
    case '7d': {
      const currentStart = new Date(todayStart);
      currentStart.setDate(currentStart.getDate() - 6);
      const previousEnd = new Date(currentStart.getTime() - 1);
      const previousStart = startOfDay(previousEnd);
      previousStart.setDate(previousStart.getDate() - 6);
      return {
        key: range,
        label: 'Last 7 days',
        currentStart,
        currentEnd,
        previousStart,
        previousEnd,
        previousLabel: 'vs. prior 7 days',
        granularity: 'day',
      };
    }
    case '30d': {
      const currentStart = new Date(todayStart);
      currentStart.setDate(currentStart.getDate() - 29);
      const previousEnd = new Date(currentStart.getTime() - 1);
      const previousStart = startOfDay(previousEnd);
      previousStart.setDate(previousStart.getDate() - 29);
      return {
        key: range,
        label: 'Last 30 days',
        currentStart,
        currentEnd,
        previousStart,
        previousEnd,
        previousLabel: 'vs. prior 30 days',
        granularity: 'day',
      };
    }
    case 'year': {
      const currentStart = new Date(referenceDate.getFullYear(), 0, 1, 0, 0, 0, 0);
      const previousStart = new Date(referenceDate.getFullYear() - 1, 0, 1, 0, 0, 0, 0);
      const previousEnd = new Date(
        referenceDate.getFullYear() - 1,
        referenceDate.getMonth(),
        referenceDate.getDate(),
        23,
        59,
        59,
        999,
      );
      return {
        key: range,
        label: 'This year',
        currentStart,
        currentEnd,
        previousStart,
        previousEnd,
        previousLabel: 'vs. prior year-to-date',
        granularity: 'month',
      };
    }
    case '90d':
    default: {
      const currentStart = new Date(todayStart);
      currentStart.setDate(currentStart.getDate() - 89);
      const previousEnd = new Date(currentStart.getTime() - 1);
      const previousStart = startOfDay(previousEnd);
      previousStart.setDate(previousStart.getDate() - 89);
      return {
        key: '90d',
        label: 'Last 90 days',
        currentStart,
        currentEnd,
        previousStart,
        previousEnd,
        previousLabel: 'vs. prior 90 days',
        granularity: 'day',
      };
    }
  }
}

function isWithinRange(isoDate: string, start: Date, end: Date): boolean {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed >= start && parsed <= end;
}

export function isQualifyingRevenueOrder(order: Order): boolean {
  return REVENUE_QUALIFYING_STATUSES.includes(order.status);
}

function computeComparison(currentValue: number, previousValue: number): PeriodComparison {
  if (previousValue <= 0) {
    return {
      percentageChange: null,
      direction: 'neutral',
      baselineAvailable: false,
    };
  }
  const pct = Number((((currentValue - previousValue) / previousValue) * 100).toFixed(1));
  return {
    percentageChange: pct,
    direction: pct > 0 ? 'up' : pct < 0 ? 'down' : 'neutral',
    baselineAvailable: true,
  };
}

export function getDashboardMetrics(
  orders: Order[],
  customers: Customer[],
  range: DashboardDateRange,
  referenceDate: Date = new Date(),
): DashboardMetrics {
  const bounds = getDateRangeBounds(range, referenceDate);

  const currentOrders = orders.filter((o) =>
    isWithinRange(o.createdAt, bounds.currentStart, bounds.currentEnd),
  );
  const previousOrders = orders.filter((o) =>
    isWithinRange(o.createdAt, bounds.previousStart, bounds.previousEnd),
  );

  const currentQualifying = currentOrders.filter(isQualifyingRevenueOrder);
  const previousQualifying = previousOrders.filter(isQualifyingRevenueOrder);

  const totalRevenue = currentQualifying.reduce((sum, o) => sum + o.total, 0);
  const prevRevenue = previousQualifying.reduce((sum, o) => sum + o.total, 0);

  const averageOrderValue =
    currentQualifying.length > 0 ? totalRevenue / currentQualifying.length : 0;
  const prevAov =
    previousQualifying.length > 0 ? prevRevenue / previousQualifying.length : 0;

  const newCustomersInPeriod = customers.filter((c) =>
    isWithinRange(c.createdAt, bounds.currentStart, bounds.currentEnd),
  ).length;
  const prevNewCustomers = customers.filter((c) =>
    isWithinRange(c.createdAt, bounds.previousStart, bounds.previousEnd),
  ).length;

  return {
    totalRevenue,
    qualifyingOrdersCount: currentQualifying.length,
    totalOrdersCount: currentOrders.length,
    averageOrderValue,
    totalCustomers: customers.length,
    newCustomersInPeriod,
    revenueComparison: computeComparison(totalRevenue, prevRevenue),
    ordersComparison: computeComparison(currentOrders.length, previousOrders.length),
    aovComparison: computeComparison(averageOrderValue, prevAov),
    customersComparison: computeComparison(newCustomersInPeriod, prevNewCustomers),
  };
}

export function getRevenueSeries(
  orders: Order[],
  range: DashboardDateRange,
  referenceDate: Date = new Date(),
): RevenueSeriesPoint[] {
  const bounds = getDateRangeBounds(range, referenceDate);
  const inRangeOrders = orders.filter((o) =>
    isWithinRange(o.createdAt, bounds.currentStart, bounds.currentEnd),
  );

  if (inRangeOrders.length === 0) {
    return [];
  }

  const buckets = new Map<string, RevenueSeriesPoint>();

  if (bounds.granularity === 'month') {
    const cursor = new Date(bounds.currentStart.getFullYear(), bounds.currentStart.getMonth(), 1);
    const endMonth = new Date(bounds.currentEnd.getFullYear(), bounds.currentEnd.getMonth(), 1);
    while (cursor <= endMonth) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('en-IN', { month: 'short' }).format(cursor);
      buckets.set(key, { key, label, revenue: 0, orders: 0 });
      cursor.setMonth(cursor.getMonth() + 1);
    }

    for (const order of inRangeOrders) {
      const d = new Date(order.createdAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const bucket = buckets.get(key);
      if (!bucket) continue;
      bucket.orders += 1;
      if (isQualifyingRevenueOrder(order)) {
        bucket.revenue += order.total;
      }
    }
    return Array.from(buckets.values());
  }

  // Day-level buckets grouped cleanly across all days in range
  const cursor = new Date(bounds.currentStart);
  while (cursor <= bounds.currentEnd) {
    const key = toLocalDateKey(cursor);
    const label = new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
    }).format(cursor);
    buckets.set(key, { key, label, revenue: 0, orders: 0 });
    cursor.setDate(cursor.getDate() + 1);
  }

  for (const order of inRangeOrders) {
    const d = new Date(order.createdAt);
    const key = toLocalDateKey(d);
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.orders += 1;
    if (isQualifyingRevenueOrder(order)) {
      bucket.revenue += order.total;
    }
  }

  return Array.from(buckets.values());
}

export function getOrderStatusDistribution(
  orders: Order[],
  range: DashboardDateRange,
  referenceDate: Date = new Date(),
): OrderStatusCount[] {
  const bounds = getDateRangeBounds(range, referenceDate);
  const inRangeOrders = orders.filter((o) =>
    isWithinRange(o.createdAt, bounds.currentStart, bounds.currentEnd),
  );
  const total = inRangeOrders.length;

  return ALL_ORDER_STATUSES.map((status) => {
    const count = inRangeOrders.filter((o) => o.status === status).length;
    return {
      status,
      count,
      sharePercent: total > 0 ? Math.round((count / total) * 100) : 0,
    };
  });
}

export function getRecentOrders(
  orders: Order[],
  range: DashboardDateRange,
  limit = 5,
  referenceDate: Date = new Date(),
): Order[] {
  const bounds = getDateRangeBounds(range, referenceDate);
  return orders
    .filter((o) => isWithinRange(o.createdAt, bounds.currentStart, bounds.currentEnd))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);
}

export function getTopSellingProducts(
  orders: Order[],
  products: Product[],
  range: DashboardDateRange,
  limit = 5,
  referenceDate: Date = new Date(),
): TopSellingFragrance[] {
  const bounds = getDateRangeBounds(range, referenceDate);
  const qualifyingOrders = orders.filter(
    (o) =>
      isWithinRange(o.createdAt, bounds.currentStart, bounds.currentEnd) &&
      isQualifyingRevenueOrder(o),
  );

  const productById = new Map(products.map((p) => [p.id, p]));
  const aggregated = new Map<string, TopSellingFragrance>();

  for (const order of qualifyingOrders) {
    for (const item of order.items) {
      const existing = aggregated.get(item.productId);
      const matchedProduct = productById.get(item.productId);
      const lineRevenue = item.unitPrice * item.quantity;

      if (existing) {
        existing.unitsSold += item.quantity;
        existing.revenueGenerated += lineRevenue;
      } else {
        aggregated.set(item.productId, {
          productId: item.productId,
          productName: matchedProduct?.name ?? item.productName,
          image: matchedProduct?.mainImage ?? item.image,
          unitsSold: item.quantity,
          revenueGenerated: lineRevenue,
        });
      }
    }
  }

  return Array.from(aggregated.values())
    .sort((a, b) => {
      if (b.revenueGenerated !== a.revenueGenerated) {
        return b.revenueGenerated - a.revenueGenerated;
      }
      return b.unitsSold - a.unitsSold;
    })
    .slice(0, limit);
}

export function getInventoryAlerts(
  products: Product[],
  lowStockThreshold: number,
): InventoryAlertItem[] {
  const alerts: InventoryAlertItem[] = [];

  for (const product of products) {
    const totalStock = getTotalProductStock(product);
    const outOfStockVariant = product.variants.find((v) => v.stock <= 0);
    const lowStockVariant = product.variants.find(
      (v) => v.stock > 0 && v.stock <= lowStockThreshold,
    );

    if (totalStock <= 0 || outOfStockVariant) {
      alerts.push({
        productId: product.id,
        productName: product.name,
        sku: outOfStockVariant ? outOfStockVariant.sku : product.sku,
        currentStock: outOfStockVariant ? 0 : totalStock,
        severity: 'out-of-stock',
        affectedVariantLabel: outOfStockVariant
          ? `${outOfStockVariant.volume} variant out of stock`
          : 'All stock depleted',
      });
    } else if (totalStock <= lowStockThreshold || lowStockVariant) {
      const reportedStock =
        totalStock <= lowStockThreshold ? totalStock : (lowStockVariant?.stock ?? totalStock);
      alerts.push({
        productId: product.id,
        productName: product.name,
        sku: lowStockVariant && totalStock > lowStockThreshold ? lowStockVariant.sku : product.sku,
        currentStock: reportedStock,
        severity: 'low-stock',
        affectedVariantLabel:
          lowStockVariant && totalStock > lowStockThreshold
            ? `${lowStockVariant.volume} low (${lowStockVariant.stock} left)`
            : `${totalStock} total units remaining`,
      });
    }
  }

  return alerts.sort((a, b) => {
    if (a.severity !== b.severity) {
      return a.severity === 'out-of-stock' ? -1 : 1;
    }
    return a.currentStock - b.currentStock;
  });
}

export function getCustomerActivity(
  customers: Customer[],
  range: DashboardDateRange,
  limit = 5,
  referenceDate: Date = new Date(),
): CustomerActivitySummary {
  const bounds = getDateRangeBounds(range, referenceDate);
  const newCustomers = customers.filter((c) =>
    isWithinRange(c.createdAt, bounds.currentStart, bounds.currentEnd),
  );
  const recentCustomers = [...customers]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit);

  return {
    totalRegisteredCustomers: customers.length,
    newCustomersInPeriod: newCustomers.length,
    recentCustomers,
  };
}
