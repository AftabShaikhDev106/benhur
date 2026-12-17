import { ArrowLeft, ArrowRight, Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { ProductCard } from '@/components/common/ProductCard';
import { ProductQuickViewModal } from '@/components/storefront/ProductQuickViewModal';
import { useCartStore } from '@/stores/cartStore';
import { useProductStore } from '@/stores/productStore';
import { useWishlistStore } from '@/stores/wishlistStore';
import type { Product, ProductVariant } from '@/types';
import { isProductInStock } from '@/utils/catalogue';
import { formatPrice } from '@/utils/currency';

function getDefaultAvailableVariant(product: Product): ProductVariant | undefined {
  if (product.variants.length === 0) return undefined;
  return product.variants.find((v) => v.stock > 0) ?? product.variants[0];
}

export function WishlistPage() {
  const productIds = useWishlistStore((s) => s.productIds);
  const removeFromWishlist = useWishlistStore((s) => s.remove);
  const clearWishlist = useWishlistStore((s) => s.clear);
  const allProducts = useProductStore((s) => s.products);
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);

  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const savedEntries = useMemo(
    () =>
      productIds.map((id) => {
        const product = allProducts.find((p) => p.id === id);
        return {
          id,
          product,
          isPublished: Boolean(product && product.status === 'published'),
        };
      }),
    [productIds, allProducts],
  );

  const handleSelectVariant = (productId: string, variantId: string) => {
    setSelectedVariants((prev) => ({ ...prev, [productId]: variantId }));
  };

  const handleAddToCart = (product: Product) => {
    const chosenId = selectedVariants[product.id];
    const variant =
      product.variants.find((v) => v.id === chosenId) ?? getDefaultAvailableVariant(product);
    if (variant && variant.stock <= 0) return;
    if (!variant && product.stockQuantity <= 0) return;

    addItem(product, variant, 1);
    openDrawer();
  };

  return (
    <>
      <div>
        {/* Editorial Header */}
        <section className="border-b border-sand-200 bg-ivory-100 py-14 lg:py-20">
          <div className="editorial-container">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <EditorialHeading
                align="left"
                eyebrow="Curated Treasury"
                title="Your Saved Wishlist"
                description={
                  productIds.length > 0
                    ? `${productIds.length} saved ${productIds.length === 1 ? 'composition' : 'compositions'} in your private treasury.`
                    : 'Keep your preferred extracts and botanical creations close at hand.'
                }
              />

              <div className="flex flex-wrap items-center gap-4">
                {productIds.length > 0 && (
                  confirmClear ? (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          clearWishlist();
                          setConfirmClear(false);
                        }}
                      >
                        Confirm Clear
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
                      Clear Wishlist
                    </Button>
                  )
                )}
                <Link to="/fragrances" className="editorial-link shrink-0">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Explore Catalogue
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Wishlist Grid */}
        <section className="bg-ivory-50 py-14 lg:py-20">
          <div className="editorial-container">
            {savedEntries.length === 0 ? (
              <div className="mx-auto max-w-xl border border-sand-200 bg-ivory-100 p-10 text-center sm:p-14">
                <Heart className="mx-auto h-9 w-9 stroke-[1.1] text-ink-400" />
                <h2 className="mt-5 font-serif text-3xl text-ink-950">
                  Your Wishlist is Currently Empty
                </h2>
                <p className="mt-3 font-sans text-xs leading-relaxed text-ink-500 sm:text-sm">
                  Save fragrances as you explore the Maison catalogue to compare notes, bottle volumes, and collections.
                </p>
                <div className="mt-8 flex flex-wrap justify-center gap-3">
                  <Link to="/fragrances">
                    <Button variant="primary" size="lg">
                      Discover Fragrances
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                  <Link to="/collections">
                    <Button variant="outline" size="lg">
                      Explore Collections
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
                {savedEntries.map(({ id, product, isPublished }) => {
                  if (!product || !isPublished) {
                    return (
                      <article
                        key={id}
                        className="flex flex-col justify-between border border-sand-200 bg-ivory-100 p-6"
                      >
                        <div className="py-10 text-center">
                          <p className="editorial-eyebrow">Archive Notice</p>
                          <h3 className="mt-2 font-serif text-2xl text-ink-950">
                            {product ? product.name : 'Saved Fragrance'}
                          </h3>
                          <p className="mt-2 font-sans text-xs leading-relaxed text-ink-500">
                            This composition is currently unpublished or unavailable in the active repertoire.
                          </p>
                        </div>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          fullWidth
                          onClick={() => removeFromWishlist(id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove from Wishlist
                        </Button>
                      </article>
                    );
                  }

                  const hasVariants = product.variants.length > 0;
                  const activeVariant = hasVariants
                    ? product.variants.find((v) => v.id === selectedVariants[product.id]) ??
                      getDefaultAvailableVariant(product)
                    : undefined;
                  const inStock = isProductInStock(product);
                  const variantUnavailable = activeVariant ? activeVariant.stock <= 0 : !inStock;

                  return (
                    <div key={product.id} className="flex flex-col">
                      <ProductCard
                        product={product}
                        onQuickView={setQuickViewProduct}
                      />

                      {/* Inline Variant Selection + Add to Bag + Remove */}
                      <div className="mt-4 space-y-3 border-t border-sand-200 pt-4">
                        {hasVariants && (
                          <div>
                            <span className="mb-1.5 block font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                              Select Flacon Size
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                              {product.variants.map((variant) => {
                                const isSelected = activeVariant?.id === variant.id;
                                const soldOut = variant.stock <= 0;
                                return (
                                  <button
                                    key={variant.id}
                                    type="button"
                                    disabled={soldOut}
                                    onClick={() => handleSelectVariant(product.id, variant.id)}
                                    className={`border px-2.5 py-1.5 font-sans text-[11px] transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                                      isSelected
                                        ? 'border-ink-950 bg-ink-950 text-ivory-50'
                                        : 'border-sand-200 bg-ivory-100 text-ink-800 hover:border-ink-950'
                                    }`}
                                  >
                                    {variant.volume} · {formatPrice(variant.price, product.currency)}
                                    {soldOut ? ' (Out)' : ''}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="primary"
                            size="sm"
                            fullWidth
                            disabled={variantUnavailable}
                            onClick={() => handleAddToCart(product)}
                          >
                            <ShoppingBag className="h-3.5 w-3.5" />
                            {variantUnavailable ? 'Out of Stock' : 'Add Selected to Bag'}
                          </Button>
                          <button
                            type="button"
                            onClick={() => removeFromWishlist(product.id)}
                            aria-label={`Remove ${product.name} from wishlist`}
                            className="flex items-center justify-center border border-sand-200 bg-ivory-100 px-3 text-ink-600 transition-colors hover:border-ink-950 hover:text-maison-burgundy"
                          >
                            <Trash2 className="h-3.5 w-3.5 stroke-[1.4]" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      <ProductQuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />
    </>
  );
}
