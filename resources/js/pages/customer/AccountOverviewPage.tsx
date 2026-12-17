import { ArrowRight } from 'lucide-react';
import { Link } from '@/lib/navigation';
import { Badge } from '@/components/common/Badge';
import { accountService } from '@/services/accountService';
import { settingsService } from '@/services/settingsService';
import { useAuthStore } from '@/stores/authStore';
import { useCartStore } from '@/stores/cartStore';
import { useWishlistStore } from '@/stores/wishlistStore';
import { formatDate, formatPrice } from '@/utils/format';

export function AccountOverviewPage() {
  const session = useAuthStore((s) => s.session);
  const wishlistCount = useWishlistStore((s) => s.productIds.length);
  const cartCount = useCartStore((s) => s.getItemCount());
  const settings = settingsService.get();

  if (!session) return null;

  const customer = accountService.getCustomerProfile(session.id, session.email);
  const orders = accountService.getCustomerOrders(session.id, session.email);
  const recentOrders = orders.slice(0, 3);
  const addresses = accountService.getAddresses(session.id);
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];

  return (
    <div className="space-y-10">
      {/* Welcome Summary */}
      <div className="border border-sand-200 bg-ivory-100 p-7 sm:p-9">
        <p className="editorial-eyebrow">Welcome Back</p>
        <h2 className="mt-2 font-serif text-3xl text-ink-950">
          Bonjour, {session.firstName} {session.lastName}
        </h2>
        <p className="mt-2 max-w-2xl font-sans text-xs leading-relaxed text-ink-600 sm:text-sm">
          Manage your personal details, view your Maison Benhur order dossier, curate saved fragrances, and maintain delivery addresses.
        </p>

        {/* Summary Counters */}
        <div className="mt-8 grid grid-cols-2 gap-4 border-t border-sand-200 pt-6 sm:grid-cols-4">
          <Link
            to="/account/orders"
            className="border border-sand-200 bg-ivory-50 p-4 transition-colors hover:border-ink-950"
          >
            <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
              Orders
            </p>
            <p className="mt-1.5 font-serif text-3xl text-ink-950">{orders.length}</p>
          </Link>

          <Link
            to="/wishlist"
            className="border border-sand-200 bg-ivory-50 p-4 transition-colors hover:border-ink-950"
          >
            <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
              Saved Fragrances
            </p>
            <p className="mt-1.5 font-serif text-3xl text-ink-950">{wishlistCount}</p>
          </Link>

          <Link
            to="/cart"
            className="border border-sand-200 bg-ivory-50 p-4 transition-colors hover:border-ink-950"
          >
            <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
              Shopping Bag
            </p>
            <p className="mt-1.5 font-serif text-3xl text-ink-950">{cartCount}</p>
          </Link>

          <Link
            to="/account/addresses"
            className="border border-sand-200 bg-ivory-50 p-4 transition-colors hover:border-ink-950"
          >
            <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
              Addresses
            </p>
            <p className="mt-1.5 font-serif text-3xl text-ink-950">{addresses.length}</p>
          </Link>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="border border-sand-200 bg-ivory-100 p-7 sm:p-9">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-200 pb-4">
          <div>
            <p className="editorial-eyebrow">Order Dossier</p>
            <h3 className="mt-1 font-serif text-2xl text-ink-950">Recent Orders</h3>
          </div>
          <Link to="/account/orders" className="editorial-link">
            View All Orders
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentOrders.length === 0 ? (
          <div className="py-8 text-center">
            <p className="font-sans text-xs text-ink-500">
              No past orders are recorded under this client profile yet.
            </p>
            <Link to="/fragrances" className="editorial-link mt-4 inline-flex">
              Explore Fragrances
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : (
          <ul className="divide-y divide-sand-200">
            {recentOrders.map((order) => (
              <li
                key={order.id}
                className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-serif text-xl text-ink-950">
                      {order.orderNumber}
                    </span>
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
                  <p className="mt-1 font-sans text-xs text-ink-500">
                    {formatDate(order.createdAt)} ·{' '}
                    {order.items.reduce((sum, item) => sum + item.quantity, 0)} items
                  </p>
                </div>

                <div className="flex items-center justify-between gap-6 sm:justify-end">
                  <span className="font-sans text-sm font-medium text-ink-950">
                    {formatPrice(order.total, settings.currency)}
                  </span>
                  <Link
                    to={`/account/orders/${order.id}`}
                    className="editorial-link"
                  >
                    View Order
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Profile & Default Address Summaries */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="flex flex-col justify-between border border-sand-200 bg-ivory-100 p-7">
          <div>
            <p className="editorial-eyebrow">Identity</p>
            <h3 className="mt-1 font-serif text-2xl text-ink-950">Personal Profile</h3>
            <dl className="mt-5 space-y-2 font-sans text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-ink-500">Full Name</dt>
                <dd className="font-medium text-ink-950">
                  {session.firstName} {session.lastName}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-ink-500">Email</dt>
                <dd className="text-ink-900">{session.email}</dd>
              </div>
              {(customer?.phone || session.phone) && (
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-500">Phone</dt>
                  <dd className="text-ink-900">{customer?.phone ?? session.phone}</dd>
                </div>
              )}
              {customer?.preferredLanguage && (
                <div className="flex justify-between gap-2">
                  <dt className="text-ink-500">Preferred Language</dt>
                  <dd className="text-ink-900">{customer.preferredLanguage}</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="mt-6 border-t border-sand-200 pt-4">
            <Link to="/account/profile" className="editorial-link">
              Edit Personal Profile
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        <div className="flex flex-col justify-between border border-sand-200 bg-ivory-100 p-7">
          <div>
            <p className="editorial-eyebrow">Courier Destination</p>
            <h3 className="mt-1 font-serif text-2xl text-ink-950">Default Address</h3>
            {defaultAddress ? (
              <div className="mt-5 space-y-1 font-sans text-xs leading-relaxed text-ink-700">
                <p className="font-medium text-ink-950">{defaultAddress.fullName}</p>
                <p>{defaultAddress.line1}</p>
                {defaultAddress.line2 && <p>{defaultAddress.line2}</p>}
                <p>
                  {defaultAddress.city}, {defaultAddress.state} {defaultAddress.postalCode}
                </p>
                <p>{defaultAddress.country}</p>
                <p className="pt-1 text-ink-500">{defaultAddress.phone}</p>
              </div>
            ) : (
              <p className="mt-5 font-sans text-xs text-ink-500">
                No default delivery address saved yet.
              </p>
            )}
          </div>

          <div className="mt-6 border-t border-sand-200 pt-4">
            <Link to="/account/addresses" className="editorial-link">
              Manage Saved Addresses
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
