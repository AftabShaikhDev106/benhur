import { router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Eye, FilterX, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Select } from '@/components/common/Select';
import { Link } from '@/lib/navigation';
import { settingsService } from '@/services/settingsService';
import { formatDate, formatPrice } from '@/utils/format';
import { ORDER_STATUSES, orderStatusBadge, paymentLabel } from '@/utils/orderStatus';

interface AdminOrderRow {
  id: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  status: string;
  paymentStatus: string;
  total: number;
  units: number;
  createdAt: string;
}

interface Filters {
  search: string;
  status: string;
  payment: string;
  from: string;
  to: string;
  sort: string;
}

interface AdminOrdersPageProps {
  orders: AdminOrderRow[];
  pagination: { currentPage: number; lastPage: number; total: number; perPage: number };
  filters: Filters;
  statusCounts: Record<string, number>;
}

const EMPTY_FILTERS: Filters = { search: '', status: '', payment: '', from: '', to: '', sort: 'newest' };

/** Orders are filtered, sorted and paginated by Laravel (query string), not in the browser. */
export function AdminOrdersPage({ orders, pagination, filters, statusCounts }: AdminOrdersPageProps) {
  const settings = settingsService.get();
  const [draft, setDraft] = useState<Filters>(filters);

  const visit = (next: Partial<Filters> & { page?: number }) => {
    const merged = { ...draft, ...next };
    const query = Object.fromEntries(
      Object.entries(merged).filter(([k, v]) => v !== '' && v !== undefined && !(k === 'sort' && v === 'newest')),
    );
    router.get('/admin/orders', query, { preserveState: true, preserveScroll: true, replace: true });
  };

  const update = (patch: Partial<Filters>) => {
    setDraft((d) => ({ ...d, ...patch }));
    visit({ ...patch, page: undefined });
  };

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    visit({});
  };

  const hasFilters = Object.entries(draft).some(([k, v]) => (k === 'sort' ? v !== 'newest' : v !== ''));
  const totalOrders = Object.values(statusCounts).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="editorial-eyebrow">Sales</p>
          <h1 className="mt-1 font-serif text-4xl text-ink-950">Order Management</h1>
          <p className="mt-2 font-sans text-xs text-ink-500">
            Every order recorded in the Maison database. Status changes are audited.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <button
          type="button"
          onClick={() => update({ status: '' })}
          className={`border p-4 text-left transition-colors ${draft.status === '' ? 'border-ink-950 bg-ivory-50' : 'border-sand-200 bg-ivory-100 hover:border-ink-400'}`}
        >
          <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">All</p>
          <p className="mt-1 font-serif text-3xl text-ink-950">{totalOrders}</p>
        </button>
        {ORDER_STATUSES.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => update({ status })}
            className={`border p-4 text-left transition-colors ${draft.status === status ? 'border-ink-950 bg-ivory-50' : 'border-sand-200 bg-ivory-100 hover:border-ink-400'}`}
          >
            <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">{status}</p>
            <p className="mt-1 font-serif text-3xl text-ink-950">{statusCounts[status] ?? 0}</p>
          </button>
        ))}
      </div>

      <form onSubmit={onSearch} className="grid grid-cols-1 gap-4 border border-sand-200 bg-ivory-100 p-5 md:grid-cols-6">
        <div className="md:col-span-2">
          <label htmlFor="search" className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700">
            Search
          </label>
          <div className="flex">
            <input
              id="search"
              name="search"
              value={draft.search}
              onChange={(e) => setDraft((d) => ({ ...d, search: e.target.value }))}
              placeholder="Order number, client name or email"
              className="w-full border border-sand-200 bg-ivory-50 px-3.5 py-2.5 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none"
            />
            <button type="submit" aria-label="Search orders" className="border border-l-0 border-ink-950 bg-ink-950 px-3 text-ivory-50">
              <Search className="h-4 w-4" />
            </button>
          </div>
        </div>
        <Select label="Payment" name="payment" value={draft.payment} onChange={(e) => update({ payment: e.target.value })}>
          <option value="">All</option>
          <option value="unpaid">Unpaid</option>
          <option value="paid">Paid</option>
          <option value="legacy">Imported</option>
        </Select>
        <div>
          <label htmlFor="from" className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700">From</label>
          <input id="from" type="date" value={draft.from} onChange={(e) => update({ from: e.target.value })}
            className="w-full border border-sand-200 bg-ivory-50 px-3 py-2.5 font-sans text-sm text-ink-950 focus:border-ink-950 focus:outline-none" />
        </div>
        <div>
          <label htmlFor="to" className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700">To</label>
          <input id="to" type="date" value={draft.to} onChange={(e) => update({ to: e.target.value })}
            className="w-full border border-sand-200 bg-ivory-50 px-3 py-2.5 font-sans text-sm text-ink-950 focus:border-ink-950 focus:outline-none" />
        </div>
        <Select label="Sort" name="sort" value={draft.sort} onChange={(e) => update({ sort: e.target.value })}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="total-desc">Highest total</option>
          <option value="total-asc">Lowest total</option>
        </Select>
        {hasFilters && (
          <div className="md:col-span-6">
            <Button type="button" variant="ghost" size="sm" onClick={() => { setDraft(EMPTY_FILTERS); visit(EMPTY_FILTERS); }}>
              <FilterX className="h-3.5 w-3.5" />
              Clear filters
            </Button>
          </div>
        )}
      </form>

      <div className="overflow-x-auto border border-sand-200 bg-ivory-100">
        <table className="w-full min-w-[760px] text-left font-sans text-xs">
          <thead className="border-b border-sand-200 text-[10px] uppercase tracking-editorial text-ink-500">
            <tr>
              <th className="px-5 py-3 font-medium">Order</th>
              <th className="px-5 py-3 font-medium">Client</th>
              <th className="px-5 py-3 font-medium">Placed</th>
              <th className="px-5 py-3 font-medium">Units</th>
              <th className="px-5 py-3 font-medium">Total</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Payment</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-200">
            {orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-5 py-14 text-center text-ink-500">No orders match these filters.</td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id} className="hover:bg-ivory-50">
                  <td className="px-5 py-4 font-medium text-ink-950">{order.orderNumber}</td>
                  <td className="px-5 py-4">
                    <p className="text-ink-950">{order.customerName}</p>
                    <p className="text-ink-500">{order.customerEmail}</p>
                  </td>
                  <td className="px-5 py-4 text-ink-700">{formatDate(order.createdAt)}</td>
                  <td className="px-5 py-4 text-ink-700">{order.units}</td>
                  <td className="px-5 py-4 text-ink-950">{formatPrice(order.total, settings.currency)}</td>
                  <td className="px-5 py-4"><Badge variant={orderStatusBadge(order.status)}>{order.status}</Badge></td>
                  <td className="px-5 py-4 text-ink-700">{paymentLabel(order.paymentStatus)}</td>
                  <td className="px-5 py-4 text-right">
                    <Link to={`/admin/orders/${order.orderNumber}`} className="inline-flex items-center gap-1 uppercase tracking-editorial text-ink-800 hover:text-gold-600">
                      <Eye className="h-3.5 w-3.5" />
                      View
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination.lastPage > 1 && (
        <div className="flex items-center justify-between font-sans text-xs text-ink-600">
          <span>
            Page {pagination.currentPage} of {pagination.lastPage} · {pagination.total} orders
          </span>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={pagination.currentPage <= 1} onClick={() => visit({ page: pagination.currentPage - 1 })}>
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={pagination.currentPage >= pagination.lastPage} onClick={() => visit({ page: pagination.currentPage + 1 })}>
              Next <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
