import { ArrowLeft, CheckCircle2, Edit3, ExternalLink, EyeOff } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from '@/lib/navigation';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { ProductGallery } from '@/components/storefront/ProductGallery';
import { settingsService } from '@/services/settingsService';
import { useProductStore } from '@/stores/productStore';
import { getLowestProductPrice, getTotalProductStock } from '@/utils/catalogue';
import { formatDate, formatPrice } from '@/utils/format';

export function AdminProductPreviewPage() {
  const { productId } = useParams<{ productId: string }>();
  const products = useProductStore((s) => s.products);
  const settings = useMemo(() => settingsService.get(), []);

  const product = products.find((p) => p.id === productId);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');

  useEffect(() => {
    if (!product) return;
    const firstInStock = product.variants.find((v) => v.stock > 0);
    setSelectedVariantId(firstInStock?.id ?? product.variants[0]?.id ?? '');
  }, [product?.id]);

  if (!product) {
    return (
      <div className="border border-sand-200 bg-alabaster px-6 py-16 text-center">
        <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
          Preview Unavailable
        </p>
        <h1 className="mt-2 font-display text-3xl font-light text-ink-950">
          Fragrance Not Found
        </h1>
        <p className="mx-auto mt-2 max-w-md font-sans text-xs text-ink-600">
          No fragrance matching this identifier exists in the local admin catalogue.
        </p>
        <div className="mt-6">
          <Link to="/admin/products">
            <Button variant="primary" size="md">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Catalogue
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const displayPrice = activeVariant?.price ?? getLowestProductPrice(product);
  const activeStock = activeVariant?.stock ?? getTotalProductStock(product);
  const badgeText = product.featured
    ? 'Maison Selection'
    : product.newArrival
      ? 'New Creation'
      : product.bestseller
        ? 'Signature Icon'
        : undefined;

  return (
    <div className="space-y-8">
      {/* Preview Context Banner */}
      <div className="flex flex-col gap-4 border border-sand-200 bg-alabaster p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={product.status === 'published' ? 'emerald' : 'neutral'}>
              {product.status === 'published' ? 'Published' : 'Draft'}
            </Badge>
            <span className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
              Admin Product Preview
            </span>
          </div>
          <p className="flex items-center gap-2 font-sans text-xs text-ink-600">
            {product.status === 'draft' ? (
              <>
                <EyeOff className="h-3.5 w-3.5 text-ink-500" />
                <span>
                  Draft preview only — this creation remains hidden from public storefront catalogue, search, and PDP URLs.
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-maison-emerald" />
                <span>
                  Live on public storefront at /fragrances/{product.slug}.
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/admin/products">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              Catalogue
            </Button>
          </Link>
          <Link to={`/admin/products/${product.id}/edit`}>
            <Button variant="primary" size="sm">
              <Edit3 className="h-3.5 w-3.5" />
              Edit Formulation
            </Button>
          </Link>
          {product.status === 'published' && (
            <Link to={`/fragrances/${product.slug}`}>
              <Button variant="outline" size="sm">
                <ExternalLink className="h-3.5 w-3.5" />
                Storefront PDP
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Storefront-Aligned Product Presentation */}
      <div className="border border-sand-200 bg-ivory-100 p-6 sm:p-8 lg:p-10">
        <div className="grid gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-6">
            <ProductGallery
              productName={product.name}
              mainImage={product.mainImage}
              additionalImages={product.additionalImages}
              badgeText={badgeText}
            />
          </div>

          <div className="space-y-6 lg:col-span-6">
            <div className="border-b border-sand-200 pb-6">
              <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
                {product.collectionName} · {product.concentration}
              </p>
              <h1 className="mt-2 font-display text-4xl font-light tracking-tight text-ink-950">
                {product.name}
              </h1>
              <p className="mt-2 font-sans text-xs uppercase tracking-editorial text-ink-500">
                {product.fragranceFamily} · {product.audience}
              </p>

              <div className="mt-5 flex flex-wrap items-baseline gap-3">
                <span className="font-display text-3xl text-ink-950">
                  {formatPrice(displayPrice, product.currency)}
                </span>
                {product.salePrice && product.salePrice < displayPrice && (
                  <span className="font-sans text-xs text-gold-600">
                    Promotional offer from {formatPrice(product.salePrice, product.currency)}
                  </span>
                )}
                {activeStock <= 0 ? (
                  <Badge variant="burgundy">Out of Stock</Badge>
                ) : activeStock <= settings.lowStockThreshold ? (
                  <Badge variant="gold">Low Stock ({activeStock})</Badge>
                ) : (
                  <Badge variant="emerald">In Stock ({activeStock})</Badge>
                )}
              </div>

              {product.shortDescription && (
                <p className="mt-4 font-sans text-sm leading-relaxed text-ink-700">
                  {product.shortDescription}
                </p>
              )}
            </div>

            {/* Variants */}
            <div>
              <p className="mb-2.5 font-sans text-[10px] uppercase tracking-editorial text-ink-600">
                Configured Bottle Sizes ({product.variants.length})
              </p>
              {product.variants.length === 0 ? (
                <p className="border border-sand-200 bg-alabaster px-4 py-3 font-sans text-xs text-ink-500">
                  No bottle variants have been added to this draft yet.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  {product.variants.map((variant) => {
                    const isSelected = variant.id === activeVariant?.id;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => setSelectedVariantId(variant.id)}
                        className={`border px-4 py-2.5 text-left transition-colors ${
                          isSelected
                            ? 'border-ink-950 bg-ink-950 text-ivory-50'
                            : 'border-sand-200 bg-alabaster text-ink-900 hover:border-ink-950'
                        }`}
                      >
                        <span className="block font-sans text-xs font-medium">
                          {variant.volume}
                        </span>
                        <span
                          className={`block font-sans text-[10px] ${
                            isSelected ? 'text-ivory-200' : 'text-ink-500'
                          }`}
                        >
                          {formatPrice(variant.price, product.currency)} · {variant.stock} left
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              {activeVariant && (
                <p className="mt-2 font-sans text-[11px] text-ink-500">
                  Selected SKU: {activeVariant.sku}
                </p>
              )}
            </div>

            {/* Olfactory Notes */}
            <div className="grid gap-4 border-t border-sand-200 pt-6 sm:grid-cols-3">
              <div>
                <p className="font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                  Top Notes
                </p>
                <p className="mt-1.5 font-sans text-xs leading-relaxed text-ink-800">
                  {product.topNotes.length > 0
                    ? product.topNotes.join(', ')
                    : 'Not specified yet'}
                </p>
              </div>
              <div>
                <p className="font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                  Heart Notes
                </p>
                <p className="mt-1.5 font-sans text-xs leading-relaxed text-ink-800">
                  {product.heartNotes.length > 0
                    ? product.heartNotes.join(', ')
                    : 'Not specified yet'}
                </p>
              </div>
              <div>
                <p className="font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                  Base Notes
                </p>
                <p className="mt-1.5 font-sans text-xs leading-relaxed text-ink-800">
                  {product.baseNotes.length > 0
                    ? product.baseNotes.join(', ')
                    : 'Not specified yet'}
                </p>
              </div>
            </div>

            {/* Profile & Storytelling */}
            <div className="grid gap-4 border-t border-sand-200 pt-6 sm:grid-cols-2">
              <div>
                <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                  Longevity
                </p>
                <p className="mt-1 font-sans text-xs text-ink-900">{product.longevity}</p>
              </div>
              <div>
                <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                  Sillage
                </p>
                <p className="mt-1 font-sans text-xs text-ink-900">{product.sillage}</p>
              </div>
            </div>

            {product.fullDescription && (
              <div className="border-t border-sand-200 pt-6">
                <p className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                  Editorial Composition
                </p>
                <p className="mt-2 font-sans text-sm leading-relaxed text-ink-700">
                  {product.fullDescription}
                </p>
              </div>
            )}

            {/* Admin Record Metadata */}
            <div className="grid gap-2 border-t border-sand-200 pt-5 font-sans text-[11px] text-ink-500 sm:grid-cols-2">
              <p>Parent SKU: {product.sku}</p>
              <p>Slug: /fragrances/{product.slug}</p>
              <p>Total Stock: {getTotalProductStock(product)} units</p>
              <p>Updated: {formatDate(product.updatedAt)}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
