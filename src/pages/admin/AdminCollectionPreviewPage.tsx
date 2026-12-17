import { ArrowLeft, CheckCircle2, Edit3, ExternalLink, EyeOff } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Badge } from '@/components/common/Badge';
import { Button } from '@/components/common/Button';
import { useProductStore } from '@/stores/productStore';
import { getLowestProductPrice } from '@/utils/catalogue';
import { formatDate, formatPrice } from '@/utils/format';

export function AdminCollectionPreviewPage() {
  const { collectionId } = useParams<{ collectionId: string }>();
  const { collections, products } = useProductStore();

  const collection = collections.find((c) => c.id === collectionId);

  if (!collection) {
    return (
      <div className="border border-sand-200 bg-alabaster px-6 py-16 text-center">
        <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
          Preview Unavailable
        </p>
        <h1 className="mt-2 font-display text-3xl font-light text-ink-950">
          Collection Not Found
        </h1>
        <p className="mx-auto mt-2 max-w-md font-sans text-xs text-ink-600">
          No collection matching this identifier exists in the local directory.
        </p>
        <div className="mt-6">
          <Link to="/admin/collections">
            <Button variant="primary" size="md">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Collections
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const assignedProducts = products.filter((p) => p.collectionId === collection.id);
  const publishedAssignedCount = assignedProducts.filter((p) => p.status === 'published').length;

  return (
    <div className="space-y-8">
      {/* Preview Context Banner */}
      <div className="flex flex-col gap-4 border border-sand-200 bg-alabaster p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={collection.status === 'published' ? 'emerald' : 'neutral'}>
              {collection.status === 'published' ? 'Published' : 'Draft'}
            </Badge>
            <span className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
              Admin Collection Preview
            </span>
          </div>
          <p className="flex items-center gap-2 font-sans text-xs text-ink-600">
            {collection.status === 'draft' ? (
              <>
                <EyeOff className="h-3.5 w-3.5 text-ink-500" />
                <span>
                  Draft preview only — hidden from /collections, navigation menus, and /collections/{collection.slug}.
                </span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-maison-emerald" />
                <span>
                  Live on storefront at /collections/{collection.slug}.
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/admin/collections">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-3.5 w-3.5" />
              Collections
            </Button>
          </Link>
          <Link to={`/admin/collections/${collection.id}/edit`}>
            <Button variant="primary" size="sm">
              <Edit3 className="h-3.5 w-3.5" />
              Edit Collection
            </Button>
          </Link>
          {collection.status === 'published' && (
            <Link to={`/collections/${collection.slug}`}>
              <Button variant="outline" size="sm">
                <ExternalLink className="h-3.5 w-3.5" />
                Storefront Page
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Storefront-Aligned Hero */}
      <section className="relative overflow-hidden border border-sand-200 bg-ink-950 text-ivory-50">
        {collection.heroImage && (
          <img
            src={collection.heroImage}
            alt={collection.name}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-50"
          />
        )}
        <div className="relative z-10 max-w-2xl p-8 sm:p-12 lg:p-16">
          <div
            className="mb-4 h-0.5 w-12"
            style={{ backgroundColor: collection.accentTone || '#9E7B4F' }}
          />
          <p className="font-sans text-[11px] font-medium uppercase tracking-widest-luxury text-gold-300">
            {collection.subtitle || 'Editorial Collection'}
          </p>
          <h1 className="mt-3 font-display text-4xl font-light text-ivory-50 sm:text-5xl">
            {collection.name}
          </h1>
          {collection.description && (
            <p className="mt-4 font-sans text-sm leading-relaxed text-ivory-200">
              {collection.description}
            </p>
          )}
        </div>
      </section>

      {/* Editorial Story & Meta */}
      <section className="grid gap-6 border border-sand-200 bg-alabaster p-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <p className="font-sans text-[10px] uppercase tracking-[0.22em] text-gold-600">
            The Perfumer’s Note
          </p>
          <p className="mt-3 font-display text-2xl italic leading-relaxed text-ink-900">
            “{collection.editorialStory || 'Editorial narrative not yet composed.'}”
          </p>
        </div>
        <div className="space-y-2 border-t border-sand-200 pt-4 font-sans text-xs text-ink-600 lg:col-span-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <p>Slug: /collections/{collection.slug}</p>
          <p>Display Order: #{collection.sortOrder}</p>
          <p>Featured Spotlight: {collection.featured ? 'Yes' : 'No'}</p>
          <p>
            Assigned Scents: {assignedProducts.length} total ({publishedAssignedCount} published)
          </p>
          <p>Updated: {collection.updatedAt ? formatDate(collection.updatedAt) : '—'}</p>
        </div>
      </section>

      {/* Assigned Creations */}
      <section className="border border-sand-200 bg-alabaster p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-sand-200 pb-4">
          <h2 className="font-display text-2xl font-light text-ink-950">
            Assigned Fragrances ({assignedProducts.length})
          </h2>
          <p className="font-sans text-xs text-ink-500">
            Draft fragrances appear here for admin review but stay hidden on the public page.
          </p>
        </div>

        {assignedProducts.length === 0 ? (
          <p className="border border-sand-200 bg-ivory-50 px-6 py-10 text-center font-sans text-xs text-ink-500">
            No fragrances are assigned to this collection yet.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {assignedProducts.map((product) => (
              <div
                key={product.id}
                className="flex items-center gap-3.5 border border-sand-200 bg-ivory-50 p-3.5"
              >
                <div className="h-16 w-12 shrink-0 overflow-hidden border border-sand-200 bg-ivory-200">
                  {product.mainImage && (
                    <img
                      src={product.mainImage}
                      alt={product.name}
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link
                      to={`/admin/products/${product.id}`}
                      className="truncate font-display text-base font-medium text-ink-950 hover:text-gold-600"
                    >
                      {product.name}
                    </Link>
                    <Badge variant={product.status === 'published' ? 'emerald' : 'neutral'}>
                      {product.status === 'published' ? 'Published' : 'Draft'}
                    </Badge>
                  </div>
                  <p className="mt-0.5 font-sans text-xs text-ink-600">
                    From {formatPrice(getLowestProductPrice(product), product.currency)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
