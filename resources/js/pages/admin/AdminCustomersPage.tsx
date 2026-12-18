import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { Select } from '@/components/common/Select';
import { Link } from '@/lib/navigation';
import { settingsService } from '@/services/settingsService';
import type { Customer } from '@/types';
import { formatDate, formatPrice } from '@/utils/format';

type AdminCustomer = Customer & { lastOrderAt?: string; hasPassword?: boolean };

type SortKey = 'newest' | 'spent' | 'orders' | 'name';

/** Read-only directory of registered clients (PostgreSQL). Lifetime value excludes cancelled orders. */
export function AdminCustomersPage({ customers }: { customers: AdminCustomer[] }) {
  const settings = settingsService.get();
  const [search, setSearch] = useState('');
  const [tier, setTier] = useState('');
  const [sort, setSort] = useState<SortKey>('newest');

  const rows = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = customers.filter(
      (c) =>
        (!tier || c.tier === tier) &&
        (!term || `${c.firstName} ${c.lastName} ${c.email} ${c.phone ?? ''}`.toLowerCase().includes(term)),
    );
    const sorted = [...filtered];
    if (sort === 'spent') sorted.sort((a, b) => b.totalSpent - a.totalSpent);
    if (sort === 'orders') sorted.sort((a, b) => b.totalOrders - a.totalOrders);
    if (sort === 'name') sorted.sort((a, b) => `${a.lastName}${a.firstName}`.localeCompare(`${b.lastName}${b.firstName}`));
    return sorted;
  }, [customers, search, tier, sort]);

  const lifetime = customers.reduce((sum, c) => sum + c.totalSpent, 0);

  return (
    <div className="space-y-8">
      <div>
        <p className="editorial-eyebrow">Sales</p>
        <h1 className="mt-1 font-serif text-4xl text-ink-950">Private Clients</h1>
        <p className="mt-2 font-sans text-xs text-ink-500">
          {customers.length} registered clients · lifetime value {formatPrice(lifetime, settings.currency)} (cancelled orders excluded)
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 border border-sand-200 bg-ivory-100 p-5 md:grid-cols-4">
        <div className="md:col-span-2">
          <label htmlFor="client-search" className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700">Search</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input id="client-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Name, email or phone"
              className="w-full border border-sand-200 bg-ivory-50 py-2.5 pl-9 pr-3 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none" />
          </div>
        </div>
        <Select label="Tier" name="tier" value={tier} onChange={(e) => setTier(e.target.value)}>
          <option value="">All tiers</option>
          <option>Private Client</option>
          <option>Connoisseur</option>
          <option>Collector</option>
        </Select>
        <Select label="Sort" name="sort" value={sort} onChange={(e) => setSort(e.target.value as SortKey)}>
          <option value="newest">Newest clients</option>
          <option value="spent">Lifetime value</option>
          <option value="orders">Most orders</option>
          <option value="name">Name</option>
        </Select>
      </div>

      <div className="overflow-x-auto border border-sand-200 bg-ivory-100">
        <table className="w-full min-w-[760px] text-left font-sans text-xs">
          <thead className="border-b border-sand-200 text-[10px] uppercase tracking-editorial text-ink-500">
            <tr>
              <th className="px-5 py-3 font-medium">Client</th>
              <th className="px-5 py-3 font-medium">Tier</th>
              <th className="px-5 py-3 font-medium">Orders</th>
              <th className="px-5 py-3 font-medium">Lifetime value</th>
              <th className="px-5 py-3 font-medium">Last order</th>
              <th className="px-5 py-3 font-medium">Client since</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-200">
            {rows.length === 0 ? (
              <tr><td colSpan={7} className="px-5 py-14 text-center text-ink-500">No clients match.</td></tr>
            ) : (
              rows.map((c) => (
                <tr key={c.id} className="hover:bg-ivory-50">
                  <td className="px-5 py-4">
                    <Link to={`/admin/customers/${c.id}`} className="text-ink-950 hover:text-gold-600">{c.firstName} {c.lastName}</Link>
                    <p className="text-ink-500">{c.email}{c.phone ? ` · ${c.phone}` : ''}</p>
                    {c.hasPassword === false && <p className="text-[10px] uppercase tracking-editorial text-gold-600">Imported · no password set</p>}
                  </td>
                  <td className="px-5 py-4"><Badge variant={c.tier === 'Collector' ? 'gold' : 'neutral'}>{c.tier}</Badge></td>
                  <td className="px-5 py-4 text-ink-700">{c.totalOrders}</td>
                  <td className="px-5 py-4 text-ink-950">{formatPrice(c.totalSpent, settings.currency)}</td>
                  <td className="px-5 py-4 text-ink-700">{c.lastOrderAt ? formatDate(c.lastOrderAt) : '—'}</td>
                  <td className="px-5 py-4 text-ink-700">{formatDate(c.createdAt)}</td>
                  <td className="px-5 py-4 text-right">
                    {c.totalOrders > 0 && (
                      <Link to={`/admin/orders?search=${encodeURIComponent(c.email)}`} className="uppercase tracking-editorial text-ink-800 hover:text-gold-600">
                        Orders
                      </Link>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
