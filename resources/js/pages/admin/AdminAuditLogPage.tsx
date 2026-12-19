import { router } from '@inertiajs/react';
import { ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Select } from '@/components/common/Select';
import { Link } from '@/lib/navigation';

type Change = { from: unknown; to: unknown };

interface AuditEntry {
  id: string;
  action: string;
  actorEmail: string | null;
  subjectType: string | null;
  subjectId: string | null;
  subjectLabel: string | null;
  changes: Record<string, Change | unknown>;
  createdAt: string;
}

interface Filters {
  area: string;
  search: string;
}

interface AdminAuditLogPageProps {
  entries: AuditEntry[];
  pagination: { currentPage: number; lastPage: number; total: number; perPage: number };
  filters: Filters;
}

const ACTION_LABELS: Record<string, string> = {
  'settings.updated': 'Settings updated',
  'homepage.published': 'Homepage published',
  'product.created': 'Fragrance created',
  'product.updated': 'Fragrance edited',
  'product.status': 'Fragrance status',
  'product.flag': 'Fragrance flag',
  'product.duplicated': 'Fragrance duplicated',
  'product.deleted': 'Fragrance removed',
  'collection.created': 'Collection created',
  'collection.updated': 'Collection edited',
  'collection.status': 'Collection status',
  'collection.deleted': 'Collection deleted',
};

const dateTime = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

function show(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value)) return value.join(', ') || '—';
  return String(value);
}

function subjectLink(e: AuditEntry): string | null {
  if (!e.subjectId || e.action.endsWith('.deleted')) return null;
  if (e.subjectType === 'product') return `/admin/products/${e.subjectId}/edit`;
  if (e.subjectType === 'collection') return `/admin/collections/${e.subjectId}/edit`;
  if (e.action.startsWith('homepage')) return '/admin/homepage';
  if (e.action.startsWith('settings')) return '/admin/settings';
  return null;
}

function ChangeList({ entry }: { entry: AuditEntry }) {
  const changes = Object.entries(entry.changes ?? {});
  if (entry.action === 'homepage.published') {
    const sections = (entry.changes.sections as string[] | undefined) ?? [];
    return <p className="text-ink-600">{sections.length ? `Changed: ${sections.join(', ')}` : 'Republished without changes'}</p>;
  }
  if (changes.length === 0) return <p className="text-ink-500">—</p>;
  return (
    <ul className="space-y-1">
      {changes.map(([field, change]) => {
        const c = change as Change;
        return (
          <li key={field} className="break-words">
            <span className="text-ink-950">{field}</span>{' '}
            <span className="text-ink-500">{show(c?.from)}</span> <span className="text-gold-600">→</span>{' '}
            <span className="text-ink-800">{show(c?.to)}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Who changed what in the atelier, newest first (PostgreSQL `audit_logs`). Stock and order status have their own ledgers. */
export function AdminAuditLogPage({ entries, pagination, filters }: AdminAuditLogPageProps) {
  const [draft, setDraft] = useState<Filters>(filters);

  const visit = (next: Partial<Filters>, page?: number) => {
    const merged = { ...draft, ...next };
    setDraft(merged);
    const query = Object.fromEntries(Object.entries({ ...merged, page }).filter(([, v]) => v !== '' && v !== undefined));
    router.get('/admin/audit', query, { preserveState: true, preserveScroll: true, replace: true });
  };

  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    visit({});
  };

  return (
    <div className="space-y-8">
      <div>
        <p className="editorial-eyebrow">Configuration</p>
        <h1 className="mt-1 font-serif text-4xl text-ink-950">Audit Trail</h1>
        <p className="mt-2 max-w-2xl font-sans text-xs text-ink-500">
          Every change to storefront settings, the homepage, fragrances and collections, with the administrator who made it.
          Stock movements are in <Link to="/admin/inventory" className="underline">Inventory</Link>; order status history is on
          each order.
        </p>
      </div>

      <form onSubmit={onSearch} className="grid grid-cols-1 gap-4 border border-sand-200 bg-ivory-100 p-5 md:grid-cols-3">
        <div className="md:col-span-2">
          <label htmlFor="audit-search" className="mb-1.5 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700">
            Search
          </label>
          <div className="flex">
            <input
              id="audit-search"
              value={draft.search}
              onChange={(e) => setDraft((d) => ({ ...d, search: e.target.value }))}
              placeholder="Fragrance, collection or administrator email"
              className="w-full border border-sand-200 bg-ivory-50 px-3.5 py-2.5 font-sans text-sm text-ink-950 placeholder:text-ink-400 focus:border-ink-950 focus:outline-none"
            />
            <button type="submit" aria-label="Search audit trail" className="border border-l-0 border-ink-950 bg-ink-950 px-3 text-ivory-50">
              <Search className="h-4 w-4" />
            </button>
          </div>
        </div>
        <Select label="Area" name="area" value={draft.area} onChange={(e) => visit({ area: e.target.value })}>
          <option value="">All areas</option>
          <option value="product">Fragrances</option>
          <option value="collection">Collections</option>
          <option value="homepage">Homepage</option>
          <option value="settings">Settings</option>
          <option value="policy">Policies</option>
        </Select>
      </form>

      <div className="overflow-x-auto border border-sand-200 bg-ivory-100">
        <table className="w-full min-w-[820px] text-left font-sans text-xs">
          <thead className="border-b border-sand-200 text-[10px] uppercase tracking-editorial text-ink-500">
            <tr>
              <th className="px-5 py-3 font-medium">When</th>
              <th className="px-5 py-3 font-medium">Administrator</th>
              <th className="px-5 py-3 font-medium">Action</th>
              <th className="px-5 py-3 font-medium">Subject</th>
              <th className="w-[40%] px-5 py-3 font-medium">Changes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-200 align-top">
            {entries.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-14 text-center text-ink-500">No changes recorded yet.</td>
              </tr>
            ) : (
              entries.map((e) => {
                const href = subjectLink(e);
                return (
                  <tr key={e.id} className="hover:bg-ivory-50">
                    <td className="whitespace-nowrap px-5 py-4 text-ink-700">{dateTime.format(new Date(e.createdAt))}</td>
                    <td className="px-5 py-4 text-ink-700">{e.actorEmail ?? 'System'}</td>
                    <td className="px-5 py-4">
                      <Badge variant={e.action.endsWith('.deleted') ? 'burgundy' : 'neutral'}>{ACTION_LABELS[e.action] ?? e.action}</Badge>
                    </td>
                    <td className="px-5 py-4 text-ink-950">
                      {href ? <Link to={href} className="hover:text-gold-600">{e.subjectLabel ?? '—'}</Link> : (e.subjectLabel ?? '—')}
                    </td>
                    <td className="px-5 py-4 text-ink-700"><ChangeList entry={e} /></td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {pagination.lastPage > 1 && (
        <div className="flex items-center justify-between font-sans text-xs text-ink-500">
          <p>Page {pagination.currentPage} of {pagination.lastPage} · {pagination.total} entries</p>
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
