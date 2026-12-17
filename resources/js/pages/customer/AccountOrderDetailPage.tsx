import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from '@/lib/navigation';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { settingsService } from '@/services/settingsService';
import { useAuthStore } from '@/stores/authStore';
import type { Order } from '@/types';
import { formatDate, formatPrice } from '@/utils/format';

export function AccountOrderDetailPage({ order }: { order: (Order & { paymentStatus?: string }) | null }) {
  const { orderId } = useParams();
  const session = useAuthStore((s) => s.session);
  const settings = settingsService.get();

  if (!session) return null;


  if (!order) {
    return (
      <div className="border border-sand-200 bg-ivory-100 p-10 text-center">
        <p className="editorial-eyebrow">Order Dossier</p>
        <h2 className="mt-2 font-serif text-3xl text-ink-950">Order Not Found</h2>
        <p className="mt-3 font-sans text-xs text-ink-500 sm:text-sm">
          We could not locate an order matching reference “{orderId}” in your client history.
        </p>
        <div className="mt-7">
          <Link to="/account/orders">
            <Button variant="primary">
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Order History
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="border border-sand-200 bg-ivory-100 p-7 sm:p-10">
        <Link
          to="/account/orders"
          className="inline-flex items-center gap-1.5 font-sans text-[11px] uppercase tracking-editorial text-ink-600 hover:text-gold-600"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Orders
        </Link>

        <div className="mt-5 flex flex-wrap items-start justify-between gap-4 border-b border-sand-200 pb-6">
          <div>
            <p className="editorial-eyebrow">Order Reference</p>
            <h2 className="mt-1 font-serif text-3xl text-ink-950">{order.orderNumber}</h2>
            <p className="mt-1 font-sans text-xs text-ink-500">
              Placed on {formatDate(order.createdAt)}
            </p>
          </div>
          <Badge
            variant={
              order.status === 'Delivered'
                ? 'emerald'
                : order.status === 'Cancelled'
                  ? 'burgundy'
                  : 'gold'
            }
          >
            {order.status}
          </Badge>
        </div>

        {/* Ordered Fragrances */}
        <div className="mt-6">
          <h3 className="font-sans text-[11px] font-medium uppercase tracking-editorial text-gold-600">
            Ordered Fragrances
          </h3>
          <ul className="mt-4 divide-y divide-sand-200 border border-sand-200 bg-ivory-50">
            {order.items.map((item) => (
              <li
                key={`${order.id}-${item.sku}`}
                className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-4">
                  <img
                    src={item.image}
                    alt={item.productName}
                    className="h-20 w-16 border border-sand-200 object-cover"
                  />
                  <div>
                    <p className="font-serif text-xl text-ink-950">{item.productName}</p>
                    <p className="mt-0.5 font-sans text-xs text-ink-500">
                      Bottle Volume: {item.variantVolume} · SKU: {item.sku}
                    </p>
                    <p className="mt-1 font-sans text-xs text-ink-700">
                      Unit Price: {formatPrice(item.unitPrice, settings.currency)} × {item.quantity}
                    </p>
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <span className="block font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                    Line Total
                  </span>
                  <span className="font-serif text-2xl text-ink-950">
                    {formatPrice(item.unitPrice * item.quantity, settings.currency)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Totals & Shipping Address */}
        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {order.shippingAddress && (
            <div className="border border-sand-200 bg-ivory-50 p-6">
              <p className="editorial-eyebrow">Shipping Destination</p>
              <div className="mt-3 space-y-1 font-sans text-xs leading-relaxed text-ink-700">
                <p className="font-medium text-ink-950">{order.shippingAddress.fullName}</p>
                <p>{order.shippingAddress.line1}</p>
                {order.shippingAddress.line2 && <p>{order.shippingAddress.line2}</p>}
                <p>
                  {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
                  {order.shippingAddress.postalCode}
                </p>
                <p>{order.shippingAddress.country}</p>
                <p className="pt-1 text-ink-500">{order.shippingAddress.phone}</p>
              </div>
              {order.giftNote && (
                <div className="mt-4 border-t border-sand-200 pt-3">
                  <span className="block font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                    Gift Note
                  </span>
                  <p className="mt-1 font-serif text-base italic text-ink-800">
                    “{order.giftNote}”
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="border border-sand-200 bg-ivory-50 p-6">
            <p className="editorial-eyebrow">Summary</p>
            <dl className="mt-4 space-y-2.5 border-b border-sand-200 pb-4 font-sans text-xs">
              <div className="flex justify-between">
                <dt className="text-ink-600">Subtotal</dt>
                <dd className="font-medium text-ink-950">
                  {formatPrice(order.subtotal, settings.currency)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-600">Shipping Fee</dt>
                <dd className="font-medium text-ink-950">
                  {order.shippingFee === 0
                    ? 'Complimentary'
                    : formatPrice(order.shippingFee, settings.currency)}
                </dd>
              </div>
              {order.tax > 0 && (
                <div className="flex justify-between">
                  <dt className="text-ink-600">Tax</dt>
                  <dd className="font-medium text-ink-950">
                    {formatPrice(order.tax, settings.currency)}
                  </dd>
                </div>
              )}
              {order.paymentStatus && (
                <div className="flex justify-between">
                  <dt className="text-ink-600">Payment</dt>
                  <dd className="font-medium text-ink-950">
                    {order.paymentStatus === 'paid' ? 'Received' : 'Pending'}
                  </dd>
                </div>
              )}
            </dl>
            <div className="mt-4 flex items-baseline justify-between">
              <span className="font-sans text-xs uppercase tracking-editorial text-ink-700">
                Total
              </span>
              <span className="font-serif text-3xl text-ink-950">
                {formatPrice(order.total, settings.currency)}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
