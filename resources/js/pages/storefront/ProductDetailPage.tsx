import { ArrowLeft, Heart, Minus, Plus, ShoppingBag } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from '@/lib/navigation';
import { Button } from '@/components/common/Button';
import { ButtonLink } from '@/components/common/ButtonLink';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { ProductCard } from '@/components/common/ProductCard';
import { ProductGallery } from '@/components/storefront/ProductGallery';
import { ProductQuickViewModal } from '@/components/storefront/ProductQuickViewModal';
import { settingsService } from '@/services/settingsService';
import { useCartStore } from '@/stores/cartStore';
import { useProductStore } from '@/stores/productStore';
import { useWishlistStore } from '@/stores/wishlistStore';
import type { Product, ProductVariant } from '@/types';
import { formatPrice } from '@/utils/currency';
import { deliveryLine, extrasLine } from '@/utils/storePromises';

function getInitialVariant(product: Product): ProductVariant | undefined {
  if (product.variants.length === 0) return undefined;
  const preferred = product.variants[1];
  if (preferred && preferred.stock > 0) return preferred;
  return product.variants.find((v) => v.stock > 0) ?? product.variants[0];
}

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const allProducts = useProductStore((s) => s.products);
  const collections = useProductStore((s) => s.collections);
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const toggleWishlist = useWishlistStore((s) => s.toggle);
  const wishlistIds = useWishlistStore((s) => s.productIds);

  const settings = settingsService.get();

  const publishedProducts = useMemo(
    () => allProducts.filter((p) => p.status === 'published'),
    [allProducts],
  );

  const product = useMemo(
    () => publishedProducts.find((p) => p.slug === slug),
    [publishedProducts, slug],
  );

  const collection = useMemo(() => {
    if (!product || !product.collectionId) return undefined;
    return collections.find(
      (c) => c.status === 'published' && c.id === product.collectionId,
    );
  }, [collections, product]);

  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(undefined);
  const [quantity, setQuantity] = useState(1);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  // Related published products excluding current fragrance (called before early return)
  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const others = publishedProducts.filter((p) => p.id !== product.id);
    const sameCollectionOrFamily = others.filter(
      (p) =>
        p.collectionId === product.collectionId ||
        p.fragranceFamily === product.fragranceFamily,
    );
    const remaining = others.filter((p) => !sameCollectionOrFamily.includes(p));
    return [...sameCollectionOrFamily, ...remaining].slice(0, 4);
  }, [publishedProducts, product]);

  useEffect(() => {
    if (!product) return;
    const initial = getInitialVariant(product);
    setSelectedVariantId(initial?.id);
    setQuantity(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [product?.id]);

  // Not found or unpublished/draft product fallback
  if (!product) {
    return (
      <section className="py-24 lg:py-32">
        <div className="editorial-container">
          <div className="mx-auto max-w-xl border border-sand-200 bg-ivory-50 p-10 text-center sm:p-12">
            <p className="editorial-eyebrow">Maison Archives</p>
            <h1 className="mt-3 font-serif text-4xl text-ink-950">Composition Unavailable</h1>
            <p className="mt-4 font-sans text-sm leading-relaxed text-ink-500">
              This fragrance could not be located in our currently published repertoire, or is resting in private atelier preparation.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <ButtonLink to="/fragrances" variant="primary">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  Explore Catalogue
                </ButtonLink>
              <ButtonLink to="/collections" variant="outline">View Collections</ButtonLink>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const hasVariants = product.variants.length > 0;
  const activeVariant = hasVariants
    ? product.variants.find((v) => v.id === selectedVariantId) ?? getInitialVariant(product)
    : undefined;

  const fallbackPrice =
    product.salePrice && product.salePrice > 0 ? product.salePrice : product.regularPrice;
  const unitPrice = activeVariant ? activeVariant.price : fallbackPrice;
  const availableStock = activeVariant ? activeVariant.stock : product.stockQuantity;
  const isOutOfStock = availableStock <= 0;
  const isLowStock = availableStock > 0 && availableStock <= settings.lowStockThreshold;
  const clampedQuantity = isOutOfStock ? 1 : Math.min(Math.max(1, quantity), availableStock);
  const selectionTotal = unitPrice * clampedQuantity;
  const wishlisted = wishlistIds.includes(product.id);

  const badgeText = product.newArrival
    ? 'New Creation'
    : product.bestseller
      ? 'Maison Bestseller'
      : undefined;

  const noteTiers = [
    { tier: 'Top Notes', label: 'First Impression', notes: product.topNotes },
    { tier: 'Heart Notes', label: 'The Signature Core', notes: product.heartNotes },
    { tier: 'Base Notes', label: 'The Lingering Trail', notes: product.baseNotes },
  ].filter((t) => t.notes.length > 0);

  const olfactoryProfile = [
    { label: 'Fragrance Family', value: product.fragranceFamily },
    { label: 'Concentration', value: product.concentration },
    { label: 'Longevity', value: product.longevity },
    { label: 'Sillage', value: product.sillage },
    { label: 'Audience', value: product.audience },
  ].filter((entry) => Boolean(entry.value));

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate('/fragrances');
    }
  };

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addItem(product, activeVariant, clampedQuantity);
    openDrawer();
  };

  return (
    <>
      <div>
        {/* Breadcrumb & Return Navigation */}
        <div className="border-b border-sand-200 bg-ivory-50">
          <div className="editorial-container flex flex-wrap items-center justify-between gap-4 py-4">
            <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 font-sans text-[11px] uppercase tracking-editorial text-ink-500">
              <Link to="/" className="relative hit-area [--hit-x:0px] [--hit-y:4px] hover:text-ink-950">
                Home
              </Link>
              <span>/</span>
              <Link to="/fragrances" className="relative hit-area [--hit-x:0px] [--hit-y:4px] hover:text-ink-950">
                Fragrances
              </Link>
              {collection && (
                <>
                  <span>/</span>
                  <Link to={`/collections/${collection.slug}`} className="relative hit-area [--hit-x:0px] [--hit-y:4px] hover:text-ink-950">
                    {collection.name}
                  </Link>
                </>
              )}
              <span>/</span>
              <span className="text-ink-950">{product.name}</span>
            </nav>

            <button
              type="button"
              onClick={handleBack}
              className="relative hit-area [--hit-x:0px] [--hit-y:4px] inline-flex items-center gap-1.5 font-sans text-[11px] uppercase tracking-editorial text-ink-700 transition-colors hover:text-gold-600"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back
            </button>
          </div>
        </div>

        {/* Primary Two-Column Product Stage */}
        <section className="border-b border-sand-200 bg-ivory-100 py-12 lg:py-20">
          <div className="editorial-container grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
            {/* A. Product Gallery */}
            <div className="lg:col-span-6">
              <ProductGallery
                productName={product.name}
                mainImage={product.mainImage}
                additionalImages={product.additionalImages}
                badgeText={badgeText}
              />
            </div>

            {/* B, C, D. Product Info, Variants & Purchase Actions */}
            <div className="flex flex-col justify-start lg:col-span-6">
              <div className="border-b border-sand-200 pb-6">
                {collection ? (
                  <Link
                    to={`/collections/${collection.slug}`}
                    className="editorial-eyebrow relative hit-area [--hit-x:0px] [--hit-y:5px] hover:underline underline-offset-4"
                  >
                    {product.collectionName}
                  </Link>
                ) : (
                  <p className="editorial-eyebrow">{product.collectionName}</p>
                )}

                <h1 className="mt-2 font-serif text-4xl font-normal leading-tight text-ink-950 sm:text-5xl">
                  {product.name}
                </h1>

                <p className="mt-2 font-sans text-xs uppercase tracking-editorial text-ink-500">
                  {product.concentration} · {product.fragranceFamily}
                </p>

                <div className="mt-6 flex flex-wrap items-baseline justify-between gap-4">
                  <div className="flex items-baseline gap-3">
                    <span className="font-serif text-3xl text-ink-950">
                      {formatPrice(unitPrice, product.currency)}
                    </span>
                    {!hasVariants &&
                      product.salePrice &&
                      product.salePrice > 0 &&
                      product.salePrice < product.regularPrice && (
                        <span className="font-sans text-sm text-ink-500 line-through">
                          {formatPrice(product.regularPrice, product.currency)}
                        </span>
                      )}
                  </div>

                  <span
                    className={`font-sans text-[11px] uppercase tracking-editorial ${
                      isOutOfStock
                        ? 'text-maison-burgundy'
                        : isLowStock
                          ? 'text-gold-600'
                          : 'text-maison-emerald'
                    }`}
                  >
                    {isOutOfStock
                      ? 'Currently Unavailable'
                      : isLowStock
                        ? `Limited Stock · ${availableStock} Remaining`
                        : 'Available in Atelier'}
                  </span>
                </div>
              </div>

              <p className="mt-6 font-sans text-sm leading-relaxed text-ink-700 sm:text-[15px]">
                {product.shortDescription}
              </p>

              {/* C. Variant Selection */}
              {hasVariants && (
                <div className="mt-8">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700">
                      Flacon Size
                    </span>
                    {activeVariant && (
                      <span className="font-sans text-[11px] text-ink-500">
                        SKU: {activeVariant.sku}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {product.variants.map((variant) => {
                      const isSelected = activeVariant?.id === variant.id;
                      const variantUnavailable = variant.stock <= 0;
                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => {
                            setSelectedVariantId(variant.id);
                            setQuantity(1);
                          }}
                          aria-pressed={isSelected}
                          className={`border p-3.5 text-left transition-colors ${
                            isSelected
                              ? 'border-ink-950 bg-ink-950 text-ivory-50'
                              : variantUnavailable
                                ? 'border-sand-200 bg-ivory-200/60 text-ink-400'
                                : 'border-sand-200 bg-ivory-50 text-ink-950 hover:border-ink-950'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-sans text-xs font-medium">
                              {variant.volume}
                            </span>
                            {variantUnavailable && (
                              <span className="font-sans text-[9px] uppercase tracking-editorial text-maison-burgundy">
                                Sold Out
                              </span>
                            )}
                          </div>
                          <span
                            className={`mt-1 block font-sans text-xs ${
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

              {/* D. Quantity & Purchase Actions */}
              <div className="mt-8 space-y-5 border-t border-sand-200 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="mb-2 block font-sans text-[11px] font-medium uppercase tracking-editorial text-ink-700">
                      Quantity
                    </span>
                    <div className="inline-flex items-center border border-sand-200 bg-ivory-50">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        disabled={isOutOfStock || clampedQuantity <= 1}
                        aria-label="Decrease quantity"
                        className="p-3 text-ink-800 transition-colors hover:bg-ivory-200 disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span
                        aria-live="polite"
                        className="min-w-[3rem] text-center font-sans text-xs font-medium text-ink-950"
                      >
                        {clampedQuantity}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setQuantity((q) => Math.min(availableStock, q + 1))
                        }
                        disabled={isOutOfStock || clampedQuantity >= availableStock}
                        aria-label="Increase quantity"
                        className="p-3 text-ink-800 transition-colors hover:bg-ivory-200 disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="block font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                      Total for Selection
                    </span>
                    <span className="font-serif text-2xl text-ink-950">
                      {formatPrice(selectionTotal, product.currency)}
                    </span>
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant="primary"
                    size="lg"
                    fullWidth
                    disabled={isOutOfStock}
                    onClick={handleAddToCart}
                  >
                    <ShoppingBag className="h-4 w-4 stroke-[1.4]" />
                    {isOutOfStock ? 'Selected Volume Unavailable' : 'Add to Shopping Bag'}
                  </Button>

                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                    aria-pressed={wishlisted}
                    className="flex w-14 shrink-0 items-center justify-center border border-sand-200 bg-ivory-50 text-ink-950 transition-colors hover:border-ink-950"
                  >
                    <Heart
                      className={`h-4 w-4 stroke-[1.4] ${
                        wishlisted ? 'fill-gold-500 text-gold-600' : ''
                      }`}
                    />
                  </button>
                </div>

                <p className="font-sans text-xs text-ink-500">
                  {deliveryLine(settings)}
                  {extrasLine(settings) ? ` · ${extrasLine(settings)}` : ''}.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* E. Fragrance Notes Pyramid */}
        {noteTiers.length > 0 && (
          <section className="border-b border-sand-200 bg-ivory-50 py-16 lg:py-24">
            <div className="editorial-container">
              <EditorialHeading
                eyebrow="Pyramide Olfactive"
                title="Architecture of the Scent"
              />

              <div className="mt-12 grid grid-cols-1 divide-y divide-sand-200 border border-sand-200 bg-ivory-100 md:grid-cols-3 md:divide-x md:divide-y-0">
                {noteTiers.map((tier) => (
                  <div key={tier.tier} className="p-8 sm:p-10">
                    <p className="font-sans text-[10px] uppercase tracking-widest-luxury text-gold-600">
                      {tier.label}
                    </p>
                    <h3 className="mt-2 font-serif text-2xl text-ink-950">{tier.tier}</h3>
                    <ul className="mt-5 space-y-2.5">
                      {tier.notes.map((note) => (
                        <li
                          key={note}
                          className="border-b border-sand-200/70 pb-2 font-sans text-sm text-ink-800 last:border-b-0 last:pb-0"
                        >
                          {note}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* F & G. Olfactory Profile & Editorial Storytelling */}
        <section className="border-b border-sand-200 bg-ivory-100 py-16 lg:py-24">
          <div className="editorial-container grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
            {/* F. Olfactory Profile */}
            <div className="lg:col-span-5">
              <div className="border border-sand-200 bg-ivory-50 p-8">
                <p className="editorial-eyebrow">Olfactory Profile</p>
                <h2 className="mt-2 font-serif text-3xl text-ink-950">
                  Signature Specifications
                </h2>
                <dl className="mt-6 divide-y divide-sand-200">
                  {olfactoryProfile.map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between gap-4 py-3.5"
                    >
                      <dt className="font-sans text-[11px] uppercase tracking-editorial text-ink-500">
                        {item.label}
                      </dt>
                      <dd className="text-right font-sans text-xs font-medium text-ink-950 sm:text-sm">
                        {item.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            {/* G. Editorial Storytelling (grounded strictly in existing product & collection data) */}
            <div className="space-y-8 lg:col-span-7">
              {collection?.editorialStory && (
                <div className="border-b border-sand-200 pb-7">
                  <p className="editorial-eyebrow">Inspiration Behind the Fragrance</p>
                  <h3 className="mt-2 font-serif text-2xl text-ink-950">
                    {collection.name} · {collection.subtitle}
                  </h3>
                  <p className="mt-3 font-sans text-sm leading-relaxed text-ink-700">
                    {collection.editorialStory}
                  </p>
                </div>
              )}

              <div className="border-b border-sand-200 pb-7">
                <p className="editorial-eyebrow">Composition & Craftsmanship</p>
                <h3 className="mt-2 font-serif text-2xl text-ink-950">
                  {product.brand} · {product.concentration}
                </h3>
                <p className="mt-3 font-sans text-sm leading-relaxed text-ink-700">
                  {product.fullDescription}
                </p>
              </div>

              <div>
                <p className="editorial-eyebrow">Fragrance Character</p>
                <p className="mt-3 font-serif text-2xl italic leading-relaxed text-ink-900">
                  “{product.shortDescription}”
                </p>
                <p className="mt-3 font-sans text-xs uppercase tracking-editorial text-ink-500">
                  {product.fragranceFamily} · {product.longevity} · {product.sillage} Sillage
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* H. Related Fragrances */}
        {relatedProducts.length > 0 && (
          <section className="bg-ivory-50 py-16 lg:py-24">
            <div className="editorial-container">
              <EditorialHeading
                eyebrow="Accord & Harmony"
                title="Related Fragrances"
                description="Explore companion compositions from the House repertoire."
              />

              <div className="mt-12 grid grid-cols-1 gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
                {relatedProducts.map((item) => (
                  <ProductCard
                    key={item.id}
                    product={item}
                    onQuickView={setQuickViewProduct}
                  />
                ))}
              </div>
            </div>
          </section>
        )}
      </div>

      <ProductQuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />
    </>
  );
}
