import { ArrowLeft, ArrowRight, AlertCircle, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from '@/lib/navigation';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { settingsService } from '@/services/settingsService';
import { useCartStore } from '@/stores/cartStore';
import { useProductStore } from '@/stores/productStore';
import { resolveCartItemAvailability } from '@/utils/catalogue';
import { formatPrice } from '@/utils/format';

export function CartPage() {
  const {
    items,
    updateQuantity,
    removeItem,
    clearCart,
    getSubtotal,
    getShippingFee,
    getEstimatedTax,
    getTotal,
    getItemCount,
  } = useCartStore();
  const products = useProductStore((s) => s.products);

  const [confirmClear, setConfirmClear] = useState(false);
  const [checkoutNoticeOpen, setCheckoutNoticeOpen] = useState(false);

  const settings = settingsService.get();
  const subtotal = getSubtotal();
  const shippingFee = getShippingFee();
  const estimatedTax = getEstimatedTax();
  const total = getTotal();
  const itemCount = getItemCount();

  const remainingForFreeShipping = Math.max(0, settings.complimentaryShippingThreshold - subtotal);
  const shippingProgress = Math.min(
    100,
    (subtotal / settings.complimentaryShippingThreshold) * 100,
  );

  const enrichedItems = useMemo(
    () =>
      items.map((item) => ({
        item,
        availability: resolveCartItemAvailability(item, products),
      })),
    [items, products],
  );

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
                  : 'Review selected flacons, complimentary discovery vials, and courier privileges.'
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
                <Link to="/fragrances">
                  <Button variant="primary" size="lg">
                    Explore Fragrances
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
                <Link to="/collections">
                  <Button variant="outline" size="lg">
                    View Collections
                  </Button>
                </Link>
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
                        ? `Your order qualifies for complimentary courier delivery & ${settings.complimentarySamplesCount} discovery vials.`
                        : `Add ${formatPrice(remainingForFreeShipping, settings.currency)} more to unlock complimentary courier delivery (threshold ${formatPrice(settings.complimentaryShippingThreshold, settings.currency)}).`}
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
                                  src={item.image}
                                  alt={item.name}
                                  className="h-full w-full object-cover"
                                />
                              </Link>
                            ) : (
                              <img
                                src={item.image}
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
                    All selections are saved locally in your browser.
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
                          setCheckoutNoticeOpen(false);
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

                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-ink-600">
                        Estimated Tax
                        <span className="block text-[10px] text-ink-400">
                          Phase 1 demo estimate (not an official GST calculation)
                        </span>
                      </dt>
                      <dd className="font-medium text-ink-950">
                        {formatPrice(estimatedTax, settings.currency)}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-5 flex items-baseline justify-between">
                    <span className="font-sans text-xs uppercase tracking-editorial text-ink-700">
                      Estimated Total
                    </span>
                    <span className="font-serif text-3xl text-ink-950">
                      {formatPrice(total, settings.currency)}
                    </span>
                  </div>

                  <p className="mt-2 font-sans text-[11px] text-ink-500">
                    Includes {settings.complimentarySamplesCount} complimentary 2 ml discovery vials and signature gift wrapping.
                  </p>

                  {hasUnavailableItems && (
                    <p className="mt-4 border border-maison-burgundy/30 bg-maison-burgundy/5 p-3 font-sans text-xs text-maison-burgundy">
                      Please remove or adjust unavailable items before proceeding to checkout.
                    </p>
                  )}

                  <div className="mt-6">
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      fullWidth
                      disabled={hasUnavailableItems}
                      onClick={() => setCheckoutNoticeOpen((prev) => !prev)}
                    >
                      Proceed to Checkout
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  {checkoutNoticeOpen && !hasUnavailableItems && (
                    <div className="mt-4 border border-gold-400/50 bg-ivory-50 p-4">
                      <p className="font-sans text-[10px] font-medium uppercase tracking-editorial text-gold-600">
                        Phase 1 Frontend Preview
                      </p>
                      <p className="mt-1.5 font-sans text-xs leading-relaxed text-ink-700">
                        Online payment gateways and live order submission are not enabled in Phase 1. Your bag and variant selections remain safely preserved locally.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
