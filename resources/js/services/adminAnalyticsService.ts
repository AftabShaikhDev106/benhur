/**
 * Admin dashboard types. Since roadmap step 12 the figures are aggregated in
 * PostgreSQL by App\Services\DashboardAnalytics (same rules as the former
 * client-side functions); only inventory alerts are derived here from the
 * admin catalogue prop.
 */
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

export const DEFAULT_DASHBOARD_RANGE: DashboardDateRange = '90d';

/** Period description returned by the server for the selected range. */
export interface DashboardRangeInfo {
  key: DashboardDateRange;
  label: string;
  previousLabel: string;
  granularity: 'day' | 'month';
  timezone: string;
  currentStart: string;
  currentEnd: string;
  generatedAt: string;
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

export interface DashboardReport {
  range: DashboardRangeInfo;
  metrics: DashboardMetrics;
  revenueSeries: RevenueSeriesPoint[];
  statusDistribution: OrderStatusCount[];
  recentOrders: Order[];
  topSelling: TopSellingFragrance[];
  customerActivity: CustomerActivitySummary;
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
