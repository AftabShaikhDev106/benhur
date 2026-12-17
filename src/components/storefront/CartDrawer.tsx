import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { Drawer } from '@/components/common/Drawer';
import { settingsService } from '@/services/settingsService';
import { useCartStore } from '@/stores/cartStore';
import { useProductStore } from '@/stores/productStore';
import { resolveCartItemAvailability } from '@/utils/catalogue';
import { formatPrice } from '@/utils/format';

export function CartDrawer() {
  const { items, isDrawerOpen, closeDrawer, updateQuantity, removeItem, getSubtotal } =
    useCartStore();
  const products = useProductStore((s) => s.products);
  const settings = settingsService.get();
  const subtotal = getSubtotal();
  const remainingForFreeShipping = Math.max(0, settings.complimentaryShippingThreshold - subtotal);

  return (
    <Drawer open={isDrawerOpen} onClose={closeDrawer} title="Your Shopping Bag" side="right">
      <div className="flex min-h-full flex-col justify-between p-6">
        <div>
          {/* Complimentary shipping threshold indicator */}
          <div className="mb-6 border border-sand-200 bg-ivory-200/70 p-4">
            <p className="font-sans text-xs text-ink-700">
              {remainingForFreeShipping === 0
                ? 'Your order qualifies for complimentary Parisian courier delivery & 2 discovery vials.'
                : `Add ${formatPrice(remainingForFreeShipping, settings.currency)} more for complimentary delivery.`}
            </p>
            <div className="mt-2.5 h-1 w-full bg-sand-200">
              <div
                className="h-full bg-gold-500 transition-all duration-500"
                style={{
                  width: `${Math.min(100, (subtotal / settings.complimentaryShippingThreshold) * 100)}%`,
                }}
              />
            </div>
          </div>

          {items.length === 0 ? (
            <div className="py-16 text-center">
              <ShoppingBag className="mx-auto h-8 w-8 stroke-[1.1] text-ink-400" />
              <p className="mt-4 font-serif text-2xl text-ink-950">Your bag is currently empty</p>
              <p className="mt-2 font-sans text-xs text-ink-500">
                Explore our Grasse extraits and botanical infusions.
              </p>
              <div className="mt-8">
                <Link to="/fragrances" onClick={closeDrawer}>
                  <Button variant="primary">Explore Fragrances</Button>
                </Link>
              </div>
            </div>
          ) : (
            <ul className="divide-y divide-sand-200">
              {items.map((item) => {
                const status = resolveCartItemAvailability(item, products);
                const maxReached = !status.isAvailable || item.quantity >= status.availableStock;
                return (
                <li key={item.variantId} className="flex gap-4 py-5">
                  <Link
                    to={`/fragrances/${item.slug}`}
                    onClick={closeDrawer}
                    className="h-24 w-20 shrink-0 border border-sand-200 bg-ivory-200 overflow-hidden"
                  >
                    <img
                      src={item.image}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  </Link>
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/fragrances/${item.slug}`}
                          onClick={closeDrawer}
                          className="font-serif text-lg text-ink-950 hover:text-gold-600"
                        >
                          {item.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeItem(item.variantId)}
                          aria-label={`Remove ${item.name}`}
                          className="text-ink-400 transition-colors hover:text-maison-burgundy"
                        >
                          <Trash2 className="h-3.5 w-3.5 stroke-[1.4]" />
                        </button>
                      </div>
                      <p className="font-sans text-[11px] uppercase tracking-editorial text-ink-500">
                        {item.concentration} · {item.volume}
                      </p>
                      {status.unavailableReason && (
                        <p className="mt-1 font-sans text-[11px] text-maison-burgundy">
                          {status.unavailableReason}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-sand-200 bg-ivory-50">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="p-1.5 text-ink-700 hover:bg-ivory-200"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[2rem] text-center font-sans text-xs text-ink-950">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={maxReached}
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="p-1.5 text-ink-700 hover:bg-ivory-200 disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <p className="font-sans text-xs font-medium text-ink-950">
                        {formatPrice(item.unitPrice * item.quantity, settings.currency)}
                      </p>
                    </div>
                  </div>
                </li>
                );
              })}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-sand-200 pt-5">
            <div className="flex items-center justify-between">
              <span className="font-sans text-xs uppercase tracking-editorial text-ink-500">
                Subtotal
              </span>
              <span className="font-serif text-xl text-ink-950">
                {formatPrice(subtotal, settings.currency)}
              </span>
            </div>
            <p className="mt-1 font-sans text-[11px] text-ink-500">
              Complimentary signature gift wrapping & 2 discovery vials included.
            </p>
            <div className="mt-5 grid gap-2.5">
              <Link to="/cart" onClick={closeDrawer}>
                <Button variant="primary" fullWidth>
                  View Bag & Checkout
                </Button>
              </Link>
            </div>
          </div>
        )}
      </div>
    </Drawer>
  );
}
