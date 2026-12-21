import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from '@/lib/navigation';
import { ButtonLink } from '@/components/common/ButtonLink';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { ProductCard } from '@/components/common/ProductCard';
import { ProductQuickViewModal } from '@/components/storefront/ProductQuickViewModal';
import { useProductStore } from '@/stores/productStore';
import type { Product } from '@/types';
import { responsiveImage } from '@/utils/responsiveImage';

export function CollectionDetailPage() {
  const { slug } = useParams();
  const allCollections = useProductStore((s) => s.collections);
  const products = useProductStore((s) => s.products).filter((p) => p.status === 'published');
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  const publishedCollections = allCollections.filter((c) => c.status === 'published');
  const collection = publishedCollections.find((c) => c.slug === slug);

  if (!collection) {
    return (
      <section className="py-24 lg:py-32">
        <div className="editorial-container">
          <div className="mx-auto max-w-xl border border-sand-200 bg-ivory-50 p-10 text-center">
            <p className="editorial-eyebrow">Benhur Archives</p>
            <h1 className="mt-3 font-serif text-4xl text-ink-950">Collection Not Found</h1>
            <p className="mt-4 font-sans text-sm text-ink-500">
              The requested collection dossier could not be located in our current catalogue.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <ButtonLink to="/collections" variant="primary">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  All Collections
                </ButtonLink>
              <ButtonLink to="/fragrances" variant="outline">Browse Fragrances</ButtonLink>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const collectionProducts = products.filter(
    (p) => p.collectionId === collection.id,
  );
  const siblingCollections = publishedCollections
    .filter((c) => c.id !== collection.id)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <>
      <div>
        {/* Collection Editorial Hero */}
        <section className="relative overflow-hidden border-b border-sand-200 bg-ink-950 text-ivory-50">
          <img
            {...responsiveImage(collection.heroImage, '100vw')}
            alt={collection.name}
            className="absolute inset-0 h-full w-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-ink-950/85 via-ink-950/55 to-ink-950/25" />

          <div className="editorial-container relative z-10 py-24 lg:py-32">
            <Link
              to="/collections"
              className="inline-flex items-center gap-2 font-sans text-[11px] uppercase tracking-editorial text-gold-300 transition-colors hover:text-ivory-50"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Collections
            </Link>
            <div className="mt-6 max-w-2xl">
              <div
                className="mb-4 h-0.5 w-12"
                style={{ backgroundColor: collection.accentTone }}
              />
              <p className="font-sans text-[11px] font-medium uppercase tracking-widest-luxury text-gold-300">
                {collection.subtitle}
              </p>
              <h1 className="mt-3 font-serif text-4xl font-normal text-ivory-50 sm:text-5xl lg:text-6xl">
                {collection.name}
              </h1>
              <p className="mt-5 font-sans text-sm leading-relaxed text-ivory-200 sm:text-base">
                {collection.description}
              </p>
            </div>
          </div>
        </section>

        {/* Editorial Story */}
        <section className="border-b border-sand-200 bg-ivory-100 py-16 lg:py-20">
          <div className="editorial-container">
            <div className="mx-auto max-w-3xl text-center">
              <p className="editorial-eyebrow">The Perfumer’s Note</p>
              <p className="mt-4 font-serif text-2xl italic leading-relaxed text-ink-900 sm:text-3xl">
                “{collection.editorialStory}”
              </p>
            </div>
          </div>
        </section>

        {/* Fragrances in Collection */}
        <section className="border-b border-sand-200 bg-ivory-50 py-16 lg:py-24">
          <div className="editorial-container">
            <div className="flex flex-col items-start justify-between gap-4 border-b border-sand-200 pb-6 sm:flex-row sm:items-end">
              <EditorialHeading
                align="left"
                eyebrow="Collection Repertoire"
                title={`${collectionProducts.length} ${
                  collectionProducts.length === 1 ? 'Composition' : 'Compositions'
                }`}
              />
              <Link to="/fragrances" className="editorial-link">
                View Full Catalogue
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {collectionProducts.length === 0 ? (
              <div className="mt-12 border border-sand-200 bg-ivory-100 p-12 text-center">
                <p className="font-serif text-2xl text-ink-950">
                  Seasonal Maceration in Progress
                </p>
                <p className="mt-2 font-sans text-xs text-ink-500">
                  No published creations are currently assigned to this collection.
                </p>
              </div>
            ) : (
              <div className="mt-12 grid grid-cols-1 gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
                {collectionProducts.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    onQuickView={setQuickViewProduct}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Explore Other Collections */}
        <section className="bg-ivory-100 py-16">
          <div className="editorial-container">
            <p className="editorial-eyebrow mb-6">Continue Exploring</p>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {siblingCollections.map((sib) => (
                <Link
                  key={sib.id}
                  to={`/collections/${sib.slug}`}
                  className="group border border-sand-200 bg-ivory-50 p-6 transition-colors hover:border-ink-950"
                >
                  <p className="font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                    {sib.subtitle}
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <h3 className="font-serif text-2xl text-ink-950 group-hover:text-gold-600">
                      {sib.name}
                    </h3>
                    <ArrowRight className="h-4 w-4 text-ink-500 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              ))}
            </div>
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
