import { ArrowRight, Package } from 'lucide-react';
import { Link } from '@/lib/navigation';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { accountService } from '@/services/accountService';
import { settingsService } from '@/services/settingsService';
import { useAuthStore } from '@/stores/authStore';
import type { OrderStatus } from '@/types';
import { formatDate, formatPrice } from '@/utils/format';

function getStatusBadgeVariant(status: OrderStatus): 'emerald' | 'burgundy' | 'gold' | 'neutral' {
  switch (status) {
    case 'Delivered':
      return 'emerald';
    case 'Cancelled':
      return 'burgundy';
    case 'Processing':
    case 'Dispatched':
      return 'gold';
    default:
      return 'neutral';
  }
}

export function AccountOrdersPage() {
  const session = useAuthStore((s) => s.session);
  const settings = settingsService.get();

  if (!session) return null;

  const orders = accountService.getCustomerOrders(session.id, session.email);

  return (
    <div className="border border-sand-200 bg-ivory-100 p-7 sm:p-10">
      <div className="border-b border-sand-200 pb-6">
        <p className="editorial-eyebrow">Client Dossier</p>
        <h2 className="mt-1 font-serif text-3xl text-ink-950">Order History</h2>
        <p className="mt-2 font-sans text-xs text-ink-500">
          Review orders associated with your Maison Benhur demonstration profile.
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="py-14 text-center">
          <Package className="mx-auto h-9 w-9 stroke-[1.1] text-ink-400" />
          <h3 className="mt-4 font-serif text-2xl text-ink-950">No Orders Found</h3>
          <p className="mt-2 font-sans text-xs text-ink-500 sm:text-sm">
            No orders are currently linked to this profile. Explore our Grasse extraits to begin curating your collection.
          </p>
          <div className="mt-7">
            <Link to="/fragrances">
              <Button variant="primary">
                Explore Fragrances
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {orders.map((order) => {
            const totalUnits = order.items.reduce((sum, item) => sum + item.quantity, 0);
            return (
              <article
                key={order.id}
                className="border border-sand-200 bg-ivory-50 p-6 transition-colors hover:border-sand-300"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-sand-200 pb-4 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-3">
                      <h3 className="font-serif text-2xl text-ink-950">
                        {order.orderNumber}
                      </h3>
                      <Badge variant={getStatusBadgeVariant(order.status)}>
                        {order.status}
                      </Badge>
                    </div>
                    <p className="mt-1 font-sans text-xs text-ink-500">
                      Placed on {formatDate(order.createdAt)} · {totalUnits}{' '}
                      {totalUnits === 1 ? 'item' : 'items'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-6 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <span className="block font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                        Order Total
                      </span>
                      <span className="font-serif text-2xl text-ink-950">
                        {formatPrice(order.total, settings.currency)}
                      </span>
                    </div>
                    <Link to={`/account/orders/${order.id}`}>
                      <Button variant="outline" size="sm">
                        View Order
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  </div>
                </div>

                {/* Compact Item Preview */}
                <div className="mt-4 flex flex-wrap gap-4">
                  {order.items.map((item) => (
                    <div key={`${order.id}-${item.sku}`} className="flex items-center gap-3">
                      <img
                        src={item.image}
                        alt={item.productName}
                        className="h-14 w-11 border border-sand-200 object-cover"
                      />
                      <div>
                        <p className="font-serif text-base text-ink-950">{item.productName}</p>
                        <p className="font-sans text-[11px] text-ink-500">
                          {item.variantVolume} × {item.quantity}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
