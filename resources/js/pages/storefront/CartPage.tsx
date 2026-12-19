import { ArrowLeft, ArrowRight, AlertCircle, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { usePage } from '@inertiajs/react';
import { useState } from 'react';
import { Link, useNavigate } from '@/lib/navigation';
import { Button } from '@/components/common/Button';
import { ButtonLink } from '@/components/common/ButtonLink';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { settingsService } from '@/services/settingsService';
import { useCartStore } from '@/stores/cartStore';
import { formatPrice } from '@/utils/format';
import { extrasLine } from '@/utils/storePromises';
import { responsiveImage } from '@/utils/responsiveImage';
import type { SharedProps } from '@/types/inertia';

export function CartPage() {
  const {
    items,
    updateQuantity,
    removeItem,
    clearCart,
    getSubtotal,
    getShippingFee,
    getTotal,
    getItemCount,
    isSyncing,
  } = useCartStore();
  const navigate = useNavigate();

  const [confirmClear, setConfirmClear] = useState(false);

  const settings = settingsService.get();
  const checkoutEnabled = usePage<SharedProps>().props.checkoutEnabled !== false;
  const subtotal = getSubtotal();
  const shippingFee = getShippingFee();
  const total = getTotal();
  const itemCount = getItemCount();

  const remainingForFreeShipping = Math.max(0, settings.complimentaryShippingThreshold - subtotal);
  const shippingProgress = Math.min(
    100,
    (subtotal / settings.complimentaryShippingThreshold) * 100,
  );

  // Availability is computed by Laravel against live stock for every line.
  const enrichedItems = items.map((item) => ({ item, availability: item }));

  const hasUnavailableItems = enrichedItems.some(
    ({ availability }) => !availability.isAvailable || availability.exceedsStock,
  );

  return (
    <div>
      {/* Editorial Header */}
      <section className="border-b border-sand-200 bg-ivory-100 py-14 lg:py-20">
        <div className="editorial-container">
          <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
            <EditorialHeading
              align="left"
              eyebrow="Client Concierge"
              title="Your Shopping Bag"
              description={
                itemCount > 0
                  ? `${itemCount} ${itemCount === 1 ? 'creation' : 'creations'} selected for your personal repertoire.`
                  : 'Your selected flacons will appear here.'
              }
            />
            <Link to="/fragrances" className="editorial-link shrink-0">
              <ArrowLeft className="h-3.5 w-3.5" />
              Continue Exploring
            </Link>
          </div>
        </div>
      </section>

      <section className="bg-ivory-50 py-14 lg:py-20">
        <div className="editorial-container">
          {items.length === 0 ? (
            <div className="mx-auto max-w-xl border border-sand-200 bg-ivory-100 p-10 text-center sm:p-14">
              <ShoppingBag className="mx-auto h-9 w-9 stroke-[1.1] text-ink-400" />
              <h2 className="mt-5 font-serif text-3xl text-ink-950">
                Your Shopping Bag is Empty
              </h2>
              <p className="mt-3 font-sans text-xs leading-relaxed text-ink-500 sm:text-sm">
                Discover our Grasse extraits and botanical compositions to begin curating your order.
              </p>
              <div className="mt-8 flex flex-wrap justify-center gap-3">
                <ButtonLink to="/fragrances" variant="primary" size="lg">
                    Explore Fragrances
                    <ArrowRight className="h-3.5 w-3.5" />
                  </ButtonLink>
                <ButtonLink to="/collections" variant="outline" size="lg">
                    View Collections
                  </ButtonLink>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
              {/* Left Column: Cart Items */}
              <div className="space-y-6 lg:col-span-8">
                {/* Complimentary Shipping Progress */}
                <div className="border border-sand-200 bg-ivory-100 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-sans text-xs text-ink-800">
                      {remainingForFreeShipping === 0
                        ? 'Your order qualifies for complimentary delivery.'
                        : `Add ${formatPrice(remainingForFreeShipping, settings.currency)} more to unlock complimentary delivery (threshold ${formatPrice(settings.complimentaryShippingThreshold, settings.currency)}).`}
                    </p>
                    <span className="font-sans text-[11px] uppercase tracking-editorial text-gold-600">
                      {Math.round(shippingProgress)}%
                    </span>
                  </div>
                  <div className="mt-3 h-1 w-full bg-sand-200">
                    <div
                      className="h-full bg-gold-500 transition-all duration-500"
                      style={{ width: `${shippingProgress}%` }}
                    />
                  </div>
                </div>

                {/* Items List */}
                <ul className="divide-y divide-sand-200 border border-sand-200 bg-ivory-100">
                  {enrichedItems.map(({ item, availability }) => {
                    const lineTotal = item.unitPrice * item.quantity;
                    const maxReached =
                      !availability.isAvailable || item.quantity >= availability.availableStock;

                    return (
                      <li key={item.variantId} className="p-5 sm:p-6">
                        <div className="flex flex-col gap-5 sm:flex-row">
                          {/* Product Image */}
                          <div className="h-32 w-24 shrink-0 overflow-hidden border border-sand-200 bg-ivory-200">
                            {availability.isPublished ? (
                              <Link to={`/fragrances/${item.slug}`}>
                                <img
                                  {...responsiveImage(item.image, '96px')}
                                  alt={item.name}
                                  className="h-full w-full object-cover"
                                />
                              </Link>
                            ) : (
                              <img
                                {...responsiveImage(item.image, '96px')}
                                alt={item.name}
                                className="h-full w-full object-cover opacity-60"
                              />
                            )}
                          </div>

                          {/* Item Metadata & Controls */}
                          <div className="flex flex-1 flex-col justify-between gap-4">
                            <div className="flex flex-wrap items-start justify-between gap-4">
                              <div>
                                <p className="font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                                  {item.collectionName}
                                </p>
                                {availability.isPublished ? (
                                  <Link
                                    to={`/fragrances/${item.slug}`}
                                    className="mt-1 block font-serif text-2xl text-ink-950 transition-colors hover:text-gold-600"
                                  >
                                    {item.name}
                                  </Link>
                                ) : (
                                  <p className="mt-1 font-serif text-2xl text-ink-700">
                                    {item.name}
                                  </p>
                                )}
                                <p className="mt-1 font-sans text-xs text-ink-500">
                                  {item.concentration} · {item.volume}
                                  {item.sku ? ` · SKU: ${item.sku}` : ''}
                                </p>
                                <p className="mt-1 font-sans text-xs text-ink-700">
                                  Unit Price: {formatPrice(item.unitPrice, settings.currency)}
                                </p>
                              </div>

                              <div className="text-left sm:text-right">
                                <span className="block font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                                  Line Total
                                </span>
                                <span className="font-serif text-2xl text-ink-950">
                                  {formatPrice(lineTotal, settings.currency)}
                                </span>
                              </div>
                            </div>

                            {availability.unavailableReason && (
                              <div className="flex flex-wrap items-center justify-between gap-3 border border-maison-burgundy/30 bg-maison-burgundy/5 px-3.5 py-2.5">
                                <div className="flex items-center gap-2 font-sans text-xs text-maison-burgundy">
                                  <AlertCircle className="h-4 w-4 shrink-0" />
                                  <span>{availability.unavailableReason}</span>
                                </div>
                                {availability.isAvailable && availability.exceedsStock && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateQuantity(item.variantId, availability.availableStock)
                                    }
                                    className="font-sans text-[11px] uppercase tracking-editorial text-ink-950 underline underline-offset-4"
                                  >
                                    Adjust to {availability.availableStock}
                                  </button>
                                )}
                              </div>
                            )}

                            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-sand-200 pt-4">
                              <div className="flex items-center gap-3">
                                <div className="inline-flex items-center border border-sand-200 bg-ivory-50">
                                  <button
                                    type="button"
                                    onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                                    aria-label={`Decrease quantity of ${item.name}`}
                                    className="p-2.5 text-ink-800 hover:bg-ivory-200"
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <span className="min-w-[2.5rem] text-center font-sans text-xs font-medium text-ink-950">
                                    {item.quantity}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={maxReached}
                                    onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                                    aria-label={`Increase quantity of ${item.name}`}
                                    className="p-2.5 text-ink-800 hover:bg-ivory-200 disabled:opacity-40"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                                {availability.isAvailable && (
                                  <span className="font-sans text-[11px] text-ink-500">
                                    {availability.availableStock} available
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => removeItem(item.variantId)}
                                className="inline-flex items-center gap-1.5 font-sans text-[11px] uppercase tracking-editorial text-ink-500 transition-colors hover:text-maison-burgundy"
                              >
                                <Trash2 className="h-3.5 w-3.5 stroke-[1.4]" />
                                Remove
                              </button>
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Clear Bag with Inline Confirmation */}
                <div className="flex flex-wrap items-center justify-between gap-4 border border-sand-200 bg-ivory-100 px-5 py-4">
                  <span className="font-sans text-xs text-ink-500">
                    Your bag is kept securely with the Maison — prices and availability are confirmed live.
                  </span>

                  {confirmClear ? (
                    <div className="flex items-center gap-3">
                      <span className="font-sans text-xs text-ink-800">Empty entire bag?</span>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          clearCart();
                          setConfirmClear(false);
                        }}
                      >
                        Confirm Clear Bag
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmClear(false)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmClear(true)}
                    >
                      Clear Bag
                    </Button>
                  )}
                </div>
              </div>

              {/* Right Column: Order Summary */}
              <div className="lg:col-span-4">
                <div className="border border-sand-200 bg-ivory-100 p-6 sm:p-8 lg:sticky lg:top-28">
                  <p className="editorial-eyebrow">Atelier Summary</p>
                  <h2 className="mt-2 font-serif text-3xl text-ink-950">Order Summary</h2>

                  <dl className="mt-6 space-y-3.5 border-b border-sand-200 pb-6 font-sans text-sm">
                    <div className="flex items-center justify-between">
                      <dt className="text-ink-600">Subtotal</dt>
                      <dd className="font-medium text-ink-950">
                        {formatPrice(subtotal, settings.currency)}
                      </dd>
                    </div>

                    <div className="flex items-center justify-between">
                      <dt className="text-ink-600">Courier Shipping</dt>
                      <dd className="font-medium text-ink-950">
                        {shippingFee === 0 ? (
                          <span className="text-maison-emerald">Complimentary</span>
                        ) : (
                          formatPrice(shippingFee, settings.currency)
                        )}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-5 flex items-baseline justify-between">
                    <span className="font-sans text-xs uppercase tracking-editorial text-ink-700">
                      Total
                    </span>
                    <span className="font-serif text-3xl text-ink-950">
                      {formatPrice(total, settings.currency)}
                    </span>
                  </div>

                  {extrasLine(settings) && (
                    <p className="mt-2 font-sans text-[11px] text-ink-500">{extrasLine(settings)}.</p>
                  )}

                  {hasUnavailableItems && (
                    <p className="mt-4 border border-maison-burgundy/30 bg-maison-burgundy/5 p-3 font-sans text-xs text-maison-burgundy">
                      Please remove or adjust unavailable items before proceeding to checkout.
                    </p>
                  )}

                  {!checkoutEnabled && (
                    <p role="status" className="mt-4 border border-sand-300 bg-ivory-50 p-3 font-sans text-xs text-ink-700">
                      Online ordering is paused for the moment. Your bag is saved.
                    </p>
                  )}

                  <div className="mt-6">
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      fullWidth
                      disabled={hasUnavailableItems || isSyncing || !checkoutEnabled}
                      onClick={() => navigate('/checkout')}
                    >
                      Proceed to Checkout
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                  <p className="mt-4 font-sans text-[11px] leading-relaxed text-ink-500">
                    Final totals are calculated and confirmed by the Maison at checkout.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
