import { ArrowRight, Check } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Link } from '@/lib/navigation';
import { settingsService } from '@/services/settingsService';
import type { Order } from '@/types';
import { formatPrice } from '@/utils/format';

interface OrderConfirmationPageProps {
  order: Order & { paymentStatus: string };
}

export function OrderConfirmationPage({ order }: OrderConfirmationPageProps) {
  const settings = settingsService.get();
  const address = order.shippingAddress;

  return (
    <section className="bg-ivory-50 py-14 lg:py-20">
      <div className="editorial-container max-w-3xl">
        <div className="border border-sand-200 bg-ivory-100 p-8 text-center sm:p-12">
          <span className="mx-auto flex h-12 w-12 items-center justify-center border border-gold-400 text-gold-600">
            <Check className="h-5 w-5" />
          </span>
          <p className="editorial-eyebrow mt-6">Order Reserved</p>
          <h1 className="mt-2 font-serif text-4xl text-ink-950">Merci, {order.customerName.split(' ')[0]}</h1>
          <p className="mt-3 font-sans text-sm text-ink-600">
            Your order <span className="font-medium text-ink-950">{order.orderNumber}</span> has been recorded and
            your selection is reserved.
          </p>
          {order.paymentStatus === 'unpaid' && (
            <p className="mx-auto mt-4 max-w-md border border-gold-400/50 bg-ivory-50 p-3 font-sans text-xs leading-relaxed text-ink-700">
              Payment pending — online payment is not yet available, and no payment has been taken.
            </p>
          )}
        </div>

        <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="border border-sand-200 bg-ivory-100 p-6">
            <p className="editorial-eyebrow">Courier Destination</p>
            <div className="mt-3 space-y-0.5 font-sans text-xs leading-relaxed text-ink-700">
              <p className="font-serif text-xl text-ink-950">{address.fullName}</p>
              <p>{address.line1}</p>
              {address.line2 && <p>{address.line2}</p>}
              <p>
                {address.city}, {address.state} {address.postalCode}
              </p>
              <p>{address.country}</p>
              <p className="text-ink-500">{address.phone}</p>
            </div>
            {order.giftNote && (
              <p className="mt-4 border-t border-sand-200 pt-3 font-serif text-lg italic text-ink-800">
                “{order.giftNote}”
              </p>
            )}
          </div>

          <div className="border border-sand-200 bg-ivory-100 p-6">
            <p className="editorial-eyebrow">Summary</p>
            <ul className="mt-3 space-y-2 font-sans text-xs text-ink-700">
              {order.items.map((item) => (
                <li key={item.sku} className="flex justify-between gap-3">
                  <span>
                    {item.productName} · {item.variantVolume} × {item.quantity}
                  </span>
                  <span className="text-ink-950">{formatPrice(item.unitPrice * item.quantity, settings.currency)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-1.5 border-t border-sand-200 pt-3 font-sans text-xs">
              <div className="flex justify-between">
                <dt className="text-ink-600">Subtotal</dt>
                <dd>{formatPrice(order.subtotal, settings.currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-600">Courier Shipping</dt>
                <dd>{order.shippingFee === 0 ? 'Complimentary' : formatPrice(order.shippingFee, settings.currency)}</dd>
              </div>
              <div className="flex justify-between pt-1 font-medium text-ink-950">
                <dt>Total</dt>
                <dd className="font-serif text-xl">{formatPrice(order.total, settings.currency)}</dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to={`/account/orders/${order.orderNumber}`}>
            <Button variant="primary" size="lg">
              View Order
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
          <Link to="/fragrances">
            <Button variant="outline" size="lg">
              Continue Exploring
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
