import { router } from '@inertiajs/react';
import { Pencil } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { Select } from '@/components/common/Select';
import { Link } from '@/lib/navigation';
import { settingsService } from '@/services/settingsService';
import { formatDate } from '@/utils/format';

interface InventoryVariant {
  id: string;
  productId: string;
  productName: string;
  productStatus: string;
  volume: string;
  sku: string;
  stock: number;
}

interface Movement {
  id: string;
  variantId: string;
  label: string;
  sku: string | null;
  delta: number;
  stockAfter: number;
  reason: 'sale' | 'cancellation' | 'adjustment' | 'initial';
  orderNumber: string | null;
  by: string | null;
  note: string | null;
  at: string;
}

const REASON_LABEL: Record<Movement['reason'], string> = {
  sale: 'Sale',
  cancellation: 'Cancellation restock',
  adjustment: 'Atelier adjustment',
  initial: 'Initial stock',
};

type StockFilter = 'all' | 'out' | 'low' | 'healthy';

/** Read-only stock overview + ledger. Edit stock in the product editor (recorded as an adjustment). */
export function AdminInventoryPage({ variants, movements, variantFilter }: { variants: InventoryVariant[]; movements: Movement[]; variantFilter: string }) {
  const threshold = settingsService.get().lowStockThreshold;
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');

  const level = (stock: number): Exclude<StockFilter, 'all'> => (stock <= 0 ? 'out' : stock <= threshold ? 'low' : 'healthy');
  const counts = useMemo(
    () => variants.reduce((acc, v) => ({ ...acc, [level(v.stock)]: acc[level(v.stock)] + 1 }), { out: 0, low: 0, healthy: 0 }),
    [variants, threshold],
  );
  const rows = variants.filter((v) => stockFilter === 'all' || level(v.stock) === stockFilter);

  return (
    <div className="space-y-8">
      <div>
        <p className="editorial-eyebrow">Catalogue</p>
        <h1 className="mt-1 font-serif text-4xl text-ink-950">Inventory Ledger</h1>
        <p className="mt-2 font-sans text-xs text-ink-500">
          Live flacon stock and every recorded movement. Low-stock threshold: {threshold} units (storefront settings).
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {(['out', 'low', 'healthy'] as const).map((key) => (
          <button key={key} type="button" onClick={() => setStockFilter(stockFilter === key ? 'all' : key)}
            className={`border p-4 text-left transition-colors ${stockFilter === key ? 'border-ink-950 bg-ivory-50' : 'border-sand-200 bg-ivory-100 hover:border-ink-400'}`}>
            <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">{key === 'out' ? 'Sold out' : key === 'low' ? 'Low stock' : 'Healthy'}</p>
            <p className="mt-1 font-serif text-3xl text-ink-950">{counts[key]}</p>
          </button>
        ))}
      </div>

      <div className="overflow-x-auto border border-sand-200 bg-ivory-100">
        <table className="w-full min-w-[680px] text-left font-sans text-xs">
          <thead className="border-b border-sand-200 text-[10px] uppercase tracking-editorial text-ink-500">
            <tr>
              <th className="px-5 py-3 font-medium">Flacon</th>
              <th className="px-5 py-3 font-medium">SKU</th>
              <th className="px-5 py-3 font-medium">Stock</th>
              <th className="px-5 py-3 font-medium">Ledger</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-200">
            {rows.map((v) => (
              <tr key={v.id} className="hover:bg-ivory-50">
                <td className="px-5 py-3.5 text-ink-950">{v.productName} · {v.volume}{v.productStatus !== 'published' && <span className="ml-2 text-ink-400">(draft)</span>}</td>
                <td className="px-5 py-3.5 text-ink-600">{v.sku}</td>
                <td className="px-5 py-3.5">
                  <Badge variant={level(v.stock) === 'out' ? 'burgundy' : level(v.stock) === 'low' ? 'gold' : 'emerald'}>{v.stock} units</Badge>
                </td>
                <td className="px-5 py-3.5">
                  <button type="button" className="uppercase tracking-editorial text-ink-700 hover:text-gold-600"
                    onClick={() => router.get('/admin/inventory', { variant: v.id }, { preserveScroll: true, preserveState: true })}>
                    History
                  </button>
                </td>
                <td className="px-5 py-3.5 text-right">
                  <Link to={`/admin/products/${v.productId}/edit`} className="inline-flex items-center gap-1 uppercase tracking-editorial text-ink-800 hover:text-gold-600">
                    <Pencil className="h-3 w-3" /> Adjust
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="border border-sand-200 bg-ivory-100 p-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="editorial-eyebrow">Stock Movements</p>
            <p className="mt-1 font-sans text-xs text-ink-500">Most recent 100{variantFilter ? ' for the selected flacon' : ''}.</p>
          </div>
          <div className="w-64">
            <Select label="Flacon" name="variant" value={variantFilter}
              onChange={(e) => router.get('/admin/inventory', e.target.value ? { variant: e.target.value } : {}, { preserveScroll: true, preserveState: true })}>
              <option value="">All flacons</option>
              {variants.map((v) => <option key={v.id} value={v.id}>{v.productName} · {v.volume}</option>)}
            </Select>
          </div>
        </div>
        {movements.length === 0 ? (
          <p className="mt-6 font-sans text-xs text-ink-500">No movements recorded yet. Movements are logged from this release onward (sales, cancellations, atelier edits).</p>
        ) : (
          <ul className="mt-5 divide-y divide-sand-200 border-t border-sand-200">
            {movements.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3 font-sans text-xs">
                <div>
                  <p className="text-ink-950">{m.label}</p>
                  <p className="text-ink-500">
                    {REASON_LABEL[m.reason]}
                    {m.orderNumber && <> · <Link to={`/admin/orders/${m.orderNumber}`} className="underline underline-offset-2">{m.orderNumber}</Link></>}
                    {m.by && ` · ${m.by}`} · {formatDate(m.at)}
                  </p>
                </div>
                <div className="text-right">
                  <p className={m.delta > 0 ? 'text-maison-emerald' : 'text-maison-burgundy'}>{m.delta > 0 ? `+${m.delta}` : m.delta}</p>
                  <p className="text-ink-500">→ {m.stockAfter}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
