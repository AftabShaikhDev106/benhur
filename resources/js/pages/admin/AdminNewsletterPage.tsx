import { router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Download, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { formatDate } from '@/utils/format';

interface SubscriberRow {
  id: string;
  email: string;
  status: 'pending' | 'subscribed' | 'unsubscribed';
  confirmedAt: string | null;
  source: string;
  subscribedAt: string | null;
  unsubscribedAt: string | null;
}

interface Filters {
  search: string;
  status: string;
}

interface AdminNewsletterPageProps {
  subscribers: SubscriberRow[];
  pagination: { currentPage: number; lastPage: number; total: number; perPage: number };
  filters: Filters;
  statusCounts: Record<string, number>;
}

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'subscribed', label: 'Subscribed' },
  { value: 'pending', label: 'Awaiting confirmation' },
  { value: 'unsubscribed', label: 'Unsubscribed' },
];

const queryFor = (filters: Filters, page?: number) =>
  Object.fromEntries(Object.entries({ ...filters, page }).filter(([, v]) => v !== '' && v !== undefined));

/** Private Salon list (PostgreSQL). Read-only; export feeds an external mailing tool once one is chosen. */
export function AdminNewsletterPage({ subscribers, pagination, filters, statusCounts }: AdminNewsletterPageProps) {
  const [draft, setDraft] = useState<Filters>(filters);

  const visit = (next: Partial<Filters>, page?: number) => {
    const merged = { ...draft, ...next };
    setDraft(merged);
    router.get('/admin/newsletter', queryFor(merged, page), { preserveState: true, preserveScroll: true, replace: true });
  };

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    visit({});
  };

  const total = Object.values(statusCounts).reduce((a, b) => a + b, 0);
  // Export is confirmed subscribers only unless a status tab is selected (server enforces the default).
  const exportLabel = `Export ${(STATUS_TABS.find((t) => t.value === (filters.status || 'subscribed'))?.label ?? 'subscribed').toLowerCase()} CSV`;
  const exportQuery = new URLSearchParams(queryFor(filters) as Record<string, string>).toString();

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="editorial-eyebrow">Sales</p>
          <h1 className="mt-1 font-serif text-4xl text-ink-950">Private Salon List</h1>
          <p className="mt-2 max-w-2xl font-sans text-xs text-ink-500">
            Addresses collected by the storefront newsletter forms (double opt-in). Only “Subscribed” addresses have confirmed by
            email — export those for a mailing tool. No campaigns are sent from the Maison.
          </p>
        </div>
        <a
          href={`/admin/newsletter/export${exportQuery ? `?${exportQuery}` : ''}`}
          className="inline-flex items-center gap-2 border border-ink-950 px-4 py-2.5 font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-950 hover:bg-ink-950 hover:text-ivory-50"
        >
          <Download className="h-3.5 w-3.5" />
          {exportLabel}
        </a>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.label}
            type="button"
            onClick={() => visit({ status: tab.value })}
            className={`border p-4 text-left transition-colors ${draft.status === tab.value ? 'border-ink-950 bg-ivory-50' : 'border-sand-200 bg-ivory-100 hover:border-ink-400'}`}
          >
            <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">{tab.label}</p>
            <p className="mt-1 font-serif text-3xl text-ink-950">{tab.value ? (statusCounts[tab.value] ?? 0) : total}</p>
          </button>
        ))}
      </div>

      <form onSubmit={onSearch} className="border border-sand-200 bg-ivory-100 p-5">
        <label htmlFor="newsletter-search" className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700">
          Search
        </label>
        <div className="flex max-w-md">
          <input
            id="newsletter-search"
            value={draft.search}
            onChange={(e) => setDraft((d) => ({ ...d, search: e.target.value }))}
            placeholder="Email address"
            className="w-full border border-sand-200 bg-ivory-50 px-3.5 py-2.5 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none"
          />
          <button type="submit" aria-label="Search subscribers" className="border border-l-0 border-ink-950 bg-ink-950 px-3 text-ivory-50">
            <Search className="h-4 w-4" />
          </button>
        </div>
      </form>

      <div className="overflow-x-auto border border-sand-200 bg-ivory-100">
        <table className="w-full min-w-[640px] text-left font-sans text-xs">
          <thead className="border-b border-sand-200 text-[10px] uppercase tracking-editorial text-ink-500">
            <tr>
              <th className="px-5 py-3 font-medium">Email</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Source</th>
              <th className="px-5 py-3 font-medium">Confirmed</th>
              <th className="px-5 py-3 font-medium">Unsubscribed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-200">
            {subscribers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-14 text-center text-ink-500">No subscribers match.</td>
              </tr>
            ) : (
              subscribers.map((s) => (
                <tr key={s.id} className="hover:bg-ivory-50">
                  <td className="px-5 py-4 text-ink-950">{s.email}</td>
                  <td className="px-5 py-4">
                    <Badge variant={s.status === 'subscribed' ? 'emerald' : s.status === 'pending' ? 'gold' : 'neutral'}>
                      {s.status === 'pending' ? 'awaiting confirmation' : s.status}
                    </Badge>
                  </td>
                  <td className="px-5 py-4 capitalize text-ink-700">{s.source}</td>
                  <td className="px-5 py-4 text-ink-700">{s.confirmedAt ? formatDate(s.confirmedAt) : s.subscribedAt ? `${formatDate(s.subscribedAt)} (pre-double opt-in)` : '—'}</td>
                  <td className="px-5 py-4 text-ink-700">{s.unsubscribedAt ? formatDate(s.unsubscribedAt) : '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pagination.lastPage > 1 && (
        <div className="flex items-center justify-between font-sans text-xs text-ink-500">
          <p>
            Page {pagination.currentPage} of {pagination.lastPage} · {pagination.total} addresses
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" disabled={pagination.currentPage <= 1} onClick={() => visit({}, pagination.currentPage - 1)}>
              <ChevronLeft className="h-3.5 w-3.5" /> Previous
            </Button>
            <Button type="button" variant="outline" size="sm" disabled={pagination.currentPage >= pagination.lastPage} onClick={() => visit({}, pagination.currentPage + 1)}>
              Next <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
