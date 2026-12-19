import { ArrowLeft } from 'lucide-react';
import { Badge } from '@/components/common/Badge';
import { Link } from '@/lib/navigation';
import { settingsService } from '@/services/settingsService';
import { formatDate, formatPrice } from '@/utils/format';
import { orderStatusBadge, paymentLabel } from '@/utils/orderStatus';
import { Pagination, type PaginationMeta } from '@/components/common/Pagination';

interface CustomerDossier {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  tier: string;
  preferredLanguage: string | null;
  dateOfBirth: string | null;
  hasPassword: boolean;
  createdAt: string;
}

interface DossierAddress {
  id: string;
  isDefault: boolean;
  fullName?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  phone?: string;
}

interface DossierOrder {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  total: number;
  units: number;
  createdAt: string;
}

interface AdminCustomerDetailPageProps {
  customer: CustomerDossier;
  addresses: DossierAddress[];
  orders: DossierOrder[];
  pagination: PaginationMeta;
  summary: { orders: number; lifetimeValue: number; averageOrderValue: number; wishlistItems: number; bagItems: number };
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="border border-sand-200 bg-ivory-100 p-4">
      <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">{label}</p>
      <p className="mt-1 font-serif text-2xl text-ink-950">{value}</p>
    </div>
  );
}

/** Read-only client dossier (PostgreSQL). Lifetime value excludes cancelled orders. */
export function AdminCustomerDetailPage({ customer, addresses, orders, pagination, summary }: AdminCustomerDetailPageProps) {
  const currency = settingsService.get().currency;

  return (
    <div className="space-y-8">
      <div>
        <Link to="/admin/customers" className="editorial-link">
          <ArrowLeft className="h-3.5 w-3.5" /> All clients
        </Link>
        <p className="editorial-eyebrow mt-6">Client Dossier</p>
        <h1 className="mt-1 font-serif text-4xl text-ink-950">
          {customer.firstName} {customer.lastName}
        </h1>
        <p className="mt-2 flex flex-wrap items-center gap-2 font-sans text-xs text-ink-500">
          <Badge variant={customer.tier === 'Collector' ? 'gold' : 'neutral'}>{customer.tier}</Badge>
          <span>Client since {formatDate(customer.createdAt)}</span>
          {!customer.hasPassword && <span className="uppercase tracking-editorial text-gold-600">Imported · no password set</span>}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Orders" value={summary.orders} />
        <Stat label="Lifetime value" value={formatPrice(summary.lifetimeValue, currency)} />
        <Stat label="Average order" value={formatPrice(summary.averageOrderValue, currency)} />
        <Stat label="Wishlist" value={summary.wishlistItems} />
        <Stat label="In bag" value={summary.bagItems} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="border border-sand-200 bg-ivory-100 p-6">
          <h2 className="font-serif text-2xl text-ink-950">Contact</h2>
          <dl className="mt-4 space-y-3 font-sans text-xs">
            {[
              ['Email', customer.email],
              ['Phone', customer.phone || '—'],
              ['Language', customer.preferredLanguage || '—'],
              ['Date of birth', customer.dateOfBirth ? formatDate(customer.dateOfBirth) : '—'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-[10px] uppercase tracking-editorial text-ink-500">{k}</dt>
                <dd className="mt-0.5 break-words text-ink-950">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="border border-sand-200 bg-ivory-100 p-6 lg:col-span-2">
          <h2 className="font-serif text-2xl text-ink-950">Addresses</h2>
          {addresses.length === 0 ? (
            <p className="mt-4 font-sans text-xs text-ink-500">No saved addresses.</p>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              {addresses.map((a) => (
                <div key={a.id} className="border border-sand-200 bg-ivory-50 p-4 font-sans text-xs leading-relaxed text-ink-700">
                  <p className="flex items-center justify-between gap-2 font-serif text-lg text-ink-950">
                    {a.fullName}
                    {a.isDefault && <Badge variant="gold">Default</Badge>}
                  </p>
                  <p>{a.line1}{a.line2 ? `, ${a.line2}` : ''}</p>
                  <p>{a.city}, {a.state} {a.postalCode}</p>
                  <p>{a.country}{a.phone ? ` · ${a.phone}` : ''}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="overflow-x-auto border border-sand-200 bg-ivory-100">
        <h2 className="px-5 pt-5 font-serif text-2xl text-ink-950">Order History</h2>
        <table className="mt-4 w-full min-w-[640px] text-left font-sans text-xs">
          <thead className="border-y border-sand-200 text-[10px] uppercase tracking-editorial text-ink-500">
            <tr>
              <th className="px-5 py-3 font-medium">Order</th>
              <th className="px-5 py-3 font-medium">Placed</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Payment</th>
              <th className="px-5 py-3 font-medium">Flacons</th>
              <th className="px-5 py-3 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-200">
            {orders.length === 0 ? (
              <tr><td colSpan={6} className="px-5 py-10 text-center text-ink-500">No orders yet.</td></tr>
            ) : (
              orders.map((o) => (
                <tr key={o.orderNumber} className="hover:bg-ivory-50">
                  <td className="px-5 py-3.5">
                    <Link to={`/admin/orders/${o.orderNumber}`} className="text-ink-950 hover:text-gold-600">{o.orderNumber}</Link>
                  </td>
                  <td className="px-5 py-3.5 text-ink-700">{formatDate(o.createdAt)}</td>
                  <td className="px-5 py-3.5"><Badge variant={orderStatusBadge(o.status)}>{o.status}</Badge></td>
                  <td className="px-5 py-3.5 text-ink-700">{paymentLabel(o.paymentStatus)}</td>
                  <td className="px-5 py-3.5 text-ink-700">{o.units}</td>
                  <td className="px-5 py-3.5 text-right text-ink-950">{formatPrice(o.total, currency)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </section>
      <Pagination pagination={pagination} path={`/admin/customers/${customer.id}`} noun="orders" />
    </div>
  );
}
