import { router } from '@inertiajs/react';
import { AlertCircle, ArrowLeft, Check } from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { Link } from '@/lib/navigation';
import { useFlashFeedback } from '@/lib/useFlashFeedback';
import { settingsService } from '@/services/settingsService';
import type { Order } from '@/types';
import { formatDate, formatPrice } from '@/utils/format';
import { orderStatusBadge, paymentLabel } from '@/utils/orderStatus';

interface AdminOrder extends Order {
  paymentStatus: string;
  stockReserved: boolean;
  stockReleasedAt: string | null;
  cancelledAt: string | null;
  paymentProvider: string | null;
  paymentReference: string | null;
  accountId: string | null;
}

interface StatusEvent {
  id: string;
  from: string | null;
  to: string;
  by: string;
  note: string | null;
  at: string;
}

interface AdminOrderDetailPageProps {
  order: AdminOrder;
  allowedTransitions: string[];
  events: StatusEvent[];
}

const ACTION_LABELS: Record<string, string> = {
  Processing: 'Begin Processing',
  Dispatched: 'Mark Dispatched',
  Delivered: 'Mark Delivered',
  Cancelled: 'Cancel Order',
};

export function AdminOrderDetailPage({ order, allowedTransitions, events }: AdminOrderDetailPageProps) {
  const settings = settingsService.get();
  const flash = useFlashFeedback();
  const [note, setNote] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changeStatus = (status: string) => {
    setSubmitting(true);
    setError(null);
    router.patch(
      `/admin/orders/${order.orderNumber}/status`,
      { status, note },
      {
        preserveScroll: true,
        onSuccess: () => {
          setNote('');
          setConfirmCancel(false);
        },
        onError: (errors) => setError(errors.status ?? errors.note ?? errors.request ?? 'The status could not be changed.'),
        onFinish: () => setSubmitting(false),
      },
    );
  };

  const address = order.shippingAddress;
  const forward = allowedTransitions.filter((s) => s !== 'Cancelled');
  const canCancel = allowedTransitions.includes('Cancelled');

  return (
    <div className="space-y-8">
      <Link to="/admin/orders" className="editorial-link">
        <ArrowLeft className="h-3.5 w-3.5" />
        All Orders
      </Link>

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-sand-200 pb-6">
        <div>
          <p className="editorial-eyebrow">Order Dossier</p>
          <h1 className="mt-1 font-serif text-4xl text-ink-950">{order.orderNumber}</h1>
          <p className="mt-2 font-sans text-xs text-ink-500">
            Placed {formatDate(order.createdAt)} by {order.customerName} · {order.customerEmail}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={orderStatusBadge(order.status)}>{order.status}</Badge>
          <Badge variant="neutral">{paymentLabel(order.paymentStatus)}</Badge>
        </div>
      </div>

      {flash.message && (
        <div className={`flex items-center gap-2 border px-4 py-3 font-sans text-xs ${flash.tone === 'error' ? 'border-maison-burgundy/30 bg-maison-burgundy/5 text-maison-burgundy' : 'border-maison-emerald/30 bg-maison-emerald/10 text-maison-emerald'}`}>
          {flash.tone === 'error' ? <AlertCircle className="h-4 w-4" /> : <Check className="h-4 w-4" />}
          <span>{flash.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-8">
          <div className="border border-sand-200 bg-ivory-100">
            <ul className="divide-y divide-sand-200">
              {order.items.map((item) => (
                <li key={`${item.sku}-${item.variantVolume}`} className="flex gap-4 p-5">
                  <div className="h-20 w-16 shrink-0 overflow-hidden border border-sand-200 bg-ivory-200">
                    {item.image && <img src={item.image} alt={item.productName} className="h-full w-full object-cover" />}
                  </div>
                  <div className="flex flex-1 flex-wrap items-start justify-between gap-3 font-sans text-xs">
                    <div>
                      <p className="font-serif text-xl text-ink-950">{item.productName}</p>
                      <p className="text-ink-500">{item.variantVolume} · SKU {item.sku}</p>
                      <p className="mt-1 text-ink-700">
                        {formatPrice(item.unitPrice, settings.currency)} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-serif text-xl text-ink-950">
                      {formatPrice(item.unitPrice * item.quantity, settings.currency)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
            <dl className="space-y-2 border-t border-sand-200 p-5 font-sans text-xs">
              <div className="flex justify-between"><dt className="text-ink-600">Subtotal</dt><dd>{formatPrice(order.subtotal, settings.currency)}</dd></div>
              <div className="flex justify-between"><dt className="text-ink-600">Courier Shipping</dt><dd>{order.shippingFee === 0 ? 'Complimentary' : formatPrice(order.shippingFee, settings.currency)}</dd></div>
              {order.tax > 0 && (
                <div className="flex justify-between"><dt className="text-ink-600">Tax (as recorded)</dt><dd>{formatPrice(order.tax, settings.currency)}</dd></div>
              )}
              <div className="flex justify-between pt-2 text-sm font-medium text-ink-950"><dt>Total</dt><dd className="font-serif text-2xl">{formatPrice(order.total, settings.currency)}</dd></div>
            </dl>
          </div>

          <div className="border border-sand-200 bg-ivory-100 p-6">
            <p className="editorial-eyebrow">Status History</p>
            {events.length === 0 ? (
              <p className="mt-3 font-sans text-xs text-ink-500">No recorded changes (imported order).</p>
            ) : (
              <ol className="mt-4 space-y-3 border-l border-sand-200 pl-5">
                {events.map((e) => (
                  <li key={e.id} className="font-sans text-xs">
                    <p className="text-ink-950">
                      {e.from ? `${e.from} → ${e.to}` : e.to}
                      <span className="text-ink-500"> · {e.by} · {formatDate(e.at)}</span>
                    </p>
                    {e.note && <p className="mt-0.5 italic text-ink-600">“{e.note}”</p>}
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <div className="border border-sand-200 bg-ivory-100 p-6">
            <p className="editorial-eyebrow">Fulfilment</p>
            {allowedTransitions.length === 0 ? (
              <p className="mt-3 font-sans text-xs text-ink-500">This order is {order.status.toLowerCase()}; no further changes are available.</p>
            ) : (
              <div className="mt-4 space-y-3">
                <label htmlFor="note" className="block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700">
                  Internal note (optional)
                </label>
                <textarea id="note" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)}
                  className="w-full border border-sand-200 bg-ivory-50 px-3 py-2 font-sans text-sm text-ink-950 focus:border-ink-950 focus:outline-none" />
                {error && <p className="font-sans text-xs text-maison-burgundy">{error}</p>}
                {forward.map((status) => (
                  <Button key={status} type="button" variant="primary" fullWidth disabled={submitting} onClick={() => changeStatus(status)}>
                    {ACTION_LABELS[status] ?? status}
                  </Button>
                ))}
                {canCancel && !confirmCancel && (
                  <Button type="button" variant="outline" fullWidth disabled={submitting} onClick={() => setConfirmCancel(true)}>
                    Cancel Order
                  </Button>
                )}
                {canCancel && confirmCancel && (
                  <div className="space-y-2 border border-maison-burgundy/30 bg-maison-burgundy/5 p-3">
                    <p className="font-sans text-xs text-maison-burgundy">
                      Cancel {order.orderNumber}?{' '}
                      {order.stockReserved && !order.stockReleasedAt
                        ? 'Its reserved units will be returned to inventory.'
                        : 'This imported order never reserved stock; inventory is unchanged.'}{' '}
                      This cannot be undone.
                    </p>
                    <div className="flex gap-2">
                      <Button type="button" variant="danger" size="sm" disabled={submitting} onClick={() => changeStatus('Cancelled')}>
                        Confirm Cancellation
                      </Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmCancel(false)}>Keep Order</Button>
                    </div>
                  </div>
                )}
              </div>
            )}
            <dl className="mt-5 space-y-1.5 border-t border-sand-200 pt-4 font-sans text-[11px] text-ink-600">
              <div className="flex justify-between"><dt>Payment</dt><dd className="text-ink-950">{paymentLabel(order.paymentStatus)}</dd></div>
              <div className="flex justify-between"><dt>Stock</dt><dd className="text-ink-950">{!order.stockReserved ? 'Not reserved (imported)' : order.stockReleasedAt ? `Returned ${formatDate(order.stockReleasedAt)}` : 'Reserved'}</dd></div>
            </dl>
          </div>

          {address && (
            <div className="border border-sand-200 bg-ivory-100 p-6 font-sans text-xs leading-relaxed text-ink-700">
              <p className="editorial-eyebrow">Courier Destination</p>
              <p className="mt-3 font-serif text-xl text-ink-950">{address.fullName}</p>
              <p>{address.line1}</p>
              {address.line2 && <p>{address.line2}</p>}
              <p>{address.city}, {address.state} {address.postalCode}</p>
              <p>{address.country}</p>
              <p className="text-ink-500">{address.phone}</p>
              {order.giftNote && <p className="mt-3 border-t border-sand-200 pt-3 font-serif text-base italic text-ink-800">“{order.giftNote}”</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
