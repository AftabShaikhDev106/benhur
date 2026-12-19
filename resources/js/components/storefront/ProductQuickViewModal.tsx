import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Heart, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from '@/lib/navigation';
import { Button } from '@/components/common/Button';
import { useCartStore } from '@/stores/cartStore';
import { useWishlistStore } from '@/stores/wishlistStore';
import type { Product, ProductVariant } from '@/types';
import { formatPrice } from '@/utils/format';
import { responsiveImage } from '@/utils/responsiveImage';

interface ProductQuickViewModalProps {
  product: Product | null;
  onClose: () => void;
}

export function ProductQuickViewModal({ product, onClose }: ProductQuickViewModalProps) {
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const toggleWishlist = useWishlistStore((s) => s.toggle);
  const wishlisted = useWishlistStore((s) =>
    product ? s.productIds.includes(product.id) : false,
  );

  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | undefined>(undefined);
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (!product) return;
    const defaultVariant = product.variants[1] ?? product.variants[0];
    setSelectedVariant(defaultVariant);
    setQuantity(1);
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const hasVariants = product.variants.length > 0;
  const activeVariant = selectedVariant ?? product.variants[0];
  const fallbackPrice =
    product.salePrice && product.salePrice > 0 ? product.salePrice : product.regularPrice;
  const unitPrice = activeVariant ? activeVariant.price : fallbackPrice;
  const availableStock = activeVariant ? activeVariant.stock : product.stockQuantity;
  const isOutOfStock = availableStock <= 0;
  const lineTotal = unitPrice * quantity;

  const handleAddToBag = () => {
    if (isOutOfStock) return;
    addItem(product, activeVariant, quantity);
    onClose();
    openDrawer();
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-view-title"
      >
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={onClose}
          className="fixed inset-0 bg-ink-950/45 backdrop-blur-[2px]"
        />

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 14 }}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="relative z-10 grid max-h-[92vh] w-full max-w-4xl grid-cols-1 overflow-y-auto border border-sand-200 bg-ivory-50 shadow-drawer md:grid-cols-12"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick view"
            className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center border border-sand-200 bg-ivory-50/90 text-ink-900 transition-colors hover:bg-ink-950 hover:text-ivory-50"
          >
            <X className="h-4 w-4 stroke-[1.4]" />
          </button>

          {/* Left Visual */}
          <div className="aspect-[3/4] bg-ivory-200 md:col-span-5 md:aspect-auto">
            <img
              {...responsiveImage(product.mainImage, '(min-width: 768px) 40vw, 100vw')}
              alt={product.name}
              className="h-full w-full object-cover object-center"
            />
          </div>

          {/* Right Specifications */}
          <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-7">
            <div>
              <p className="editorial-eyebrow">{product.collectionName}</p>
              <h2 id="quick-view-title" className="mt-2 font-serif text-3xl text-ink-950">
                {product.name}
              </h2>
              <p className="mt-1 font-sans text-xs text-ink-500">
                {product.concentration} · {product.fragranceFamily} · {product.audience}
              </p>

              <div className="mt-4 flex items-baseline gap-3 border-b border-sand-200 pb-4">
                <span className="font-serif text-2xl text-ink-950">
                  {formatPrice(unitPrice, product.currency)}
                </span>
                {!hasVariants && product.salePrice && product.salePrice < product.regularPrice && (
                  <span className="font-sans text-xs text-ink-500 line-through">
                    {formatPrice(product.regularPrice, product.currency)}
                  </span>
                )}
                <span className="ml-auto font-sans text-[11px] uppercase tracking-editorial text-ink-500">
                  {isOutOfStock ? 'Currently Out of Stock' : `${availableStock} in Atelier`}
                </span>
              </div>

              <p className="mt-4 font-sans text-xs leading-relaxed text-ink-700 sm:text-sm">
                {product.shortDescription}
              </p>

              {/* Olfactory Notes Summary */}
              <div className="mt-5 grid grid-cols-1 gap-2.5 border-y border-sand-200 py-4 text-xs sm:grid-cols-3">
                <div>
                  <span className="block font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                    Top Notes
                  </span>
                  <span className="mt-1 block font-sans text-ink-700">
                    {product.topNotes.join(', ')}
                  </span>
                </div>
                <div>
                  <span className="block font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                    Heart Notes
                  </span>
                  <span className="mt-1 block font-sans text-ink-700">
                    {product.heartNotes.join(', ')}
                  </span>
                </div>
                <div>
                  <span className="block font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                    Base Notes
                  </span>
                  <span className="mt-1 block font-sans text-ink-700">
                    {product.baseNotes.join(', ')}
                  </span>
                </div>
              </div>

              {/* Variant Selector */}
              {hasVariants && (
                <div className="mt-5">
                  <p className="mb-2.5 font-sans text-[10px] font-medium uppercase tracking-editorial text-ink-700">
                    Flacon Volume
                  </p>
                  <div className="flex flex-wrap gap-2.5">
                    {product.variants.map((variant) => {
                      const isSelected = activeVariant?.id === variant.id;
                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => {
                            setSelectedVariant(variant);
                            setQuantity(1);
                          }}
                          className={`border px-4 py-2 text-left transition-colors ${
                            isSelected
                              ? 'border-ink-950 bg-ink-950 text-ivory-50'
                              : 'border-sand-200 bg-ivory-100 text-ink-900 hover:border-ink-950'
                          }`}
                        >
                          <span className="block font-sans text-xs font-medium">
                            {variant.volume}
                          </span>
                          <span
                            className={`block font-sans text-[10px] ${
                              isSelected ? 'text-gold-300' : 'text-ink-500'
                            }`}
                          >
                            {formatPrice(variant.price, product.currency)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Quantity & Line Total */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="mb-1.5 font-sans text-[10px] font-medium uppercase tracking-editorial text-ink-700">
                    Quantity
                  </p>
                  <div className="inline-flex items-center border border-sand-200 bg-ivory-100">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="p-2.5 text-ink-700 hover:bg-ivory-200"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="min-w-[2.5rem] text-center font-sans text-xs text-ink-950">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))
                      }
                      disabled={isOutOfStock || quantity >= availableStock}
                      aria-label="Increase quantity"
                      className="p-2.5 text-ink-700 hover:bg-ivory-200 disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="text-right">
                  <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                    Selection Total
                  </p>
                  <p className="font-serif text-xl text-ink-950">
                    {formatPrice(lineTotal, product.currency)}
                  </p>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="mt-6 space-y-3 border-t border-sand-200 pt-5">
              <div className="flex gap-2.5">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  disabled={isOutOfStock}
                  onClick={handleAddToBag}
                >
                  <ShoppingBag className="h-3.5 w-3.5" />
                  {isOutOfStock ? 'Out of Stock' : 'Add to Shopping Bag'}
                </Button>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                  className="flex w-12 shrink-0 items-center justify-center border border-sand-200 bg-ivory-100 text-ink-900 transition-colors hover:border-ink-950"
                >
                  <Heart
                    className={`h-4 w-4 stroke-[1.4] ${
                      wishlisted ? 'fill-gold-500 text-gold-600' : ''
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="font-sans text-[11px] text-ink-500">
                  {product.longevity} · {product.sillage} Sillage
                </span>
                <Link
                  to={`/fragrances/${product.slug}`}
                  onClick={onClose}
                  className="editorial-link"
                >
                  Full Composition
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
