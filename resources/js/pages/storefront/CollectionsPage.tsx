import { ArrowRight } from 'lucide-react';
import { Link } from '@/lib/navigation';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { useProductStore } from '@/stores/productStore';
import { responsiveImage } from '@/utils/responsiveImage';

export function CollectionsPage() {
  const allCollections = useProductStore((s) => s.collections);
  const products = useProductStore((s) => s.products).filter((p) => p.status === 'published');

  const sortedCollections = [...allCollections]
    .filter((c) => c.status === 'published')
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const featured = sortedCollections.filter((c) => c.featured);

  const countScents = (collectionId: string) =>
    products.filter((p) => p.collectionId === collectionId).length;

  return (
    <div>
      {/* Editorial Header */}
      <section className="border-b border-sand-200 bg-ivory-100 py-16 lg:py-24">
        <div className="editorial-container">
          <EditorialHeading
            eyebrow="Les Univers de la Maison"
            title="Haute Parfumerie Collections"
            description="Four distinct olfactory territories—from single-harvest Grasse infusions to aged nocturnal extraits preserved from our 1924 Paris ledger."
          />
        </div>
      </section>

      {/* Featured Spotlight */}
      {featured[0] && (
        <section className="border-b border-sand-200 bg-ivory-50 py-16 lg:py-20">
          <div className="editorial-container grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <Link
              to={`/collections/${featured[0].slug}`}
              className="group aspect-[16/10] overflow-hidden border border-sand-200 bg-ivory-200 lg:col-span-7"
            >
              <img
                {...responsiveImage(featured[0].heroImage, '(min-width: 1024px) 58vw, 100vw')}
                alt={featured[0].name}
                className="h-full w-full object-cover object-center transition-transform duration-700 ease-luxury group-hover:scale-[1.03]"
              />
            </Link>

            <div className="lg:col-span-5">
              <div
                className="mb-4 h-px w-12"
                style={{ backgroundColor: featured[0].accentTone }}
              />
              <p className="editorial-eyebrow">Featured Universe · {featured[0].subtitle}</p>
              <h2 className="mt-2 font-serif text-3xl text-ink-950 sm:text-4xl">
                {featured[0].name}
              </h2>
              <p className="mt-4 font-sans text-sm leading-relaxed text-ink-700">
                {featured[0].editorialStory}
              </p>
              <p className="mt-3 font-sans text-xs text-ink-500">
                {countScents(featured[0].id)} published creations in this collection
              </p>
              <div className="mt-7">
                <Link to={`/collections/${featured[0].slug}`} className="editorial-link">
                  Discover {featured[0].name}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Full Collections Directory */}
      <section className="bg-ivory-100 py-16 lg:py-24">
        <div className="editorial-container">
          {sortedCollections.length === 0 ? (
            <div className="border border-sand-200 bg-ivory-50 px-6 py-16 text-center">
              <p className="font-serif text-3xl text-ink-950">Collections Coming Soon</p>
              <p className="mx-auto mt-3 max-w-md font-sans text-xs text-ink-500">
                Our house collections are currently undergoing seasonal curation.
              </p>
              <Link
                to="/fragrances"
                className="editorial-link mt-6 inline-flex"
              >
                Explore All Fragrances
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
              {sortedCollections.map((collection) => {
              const scentCount = countScents(collection.id);
              return (
                <article
                  key={collection.id}
                  className="group flex flex-col border border-sand-200 bg-ivory-50"
                >
                  <Link
                    to={`/collections/${collection.slug}`}
                    className="relative aspect-[16/10] overflow-hidden border-b border-sand-200 bg-ivory-200"
                  >
                    <img
                      {...responsiveImage(collection.heroImage, '(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw')}
                      alt={collection.name}
                      className="h-full w-full object-cover object-center transition-transform duration-700 ease-luxury group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                  </Link>

                  <div className="flex flex-1 flex-col justify-between p-7 sm:p-9">
                    <div>
                      <div className="flex items-center justify-between gap-4">
                        <p className="font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                          {collection.subtitle}
                        </p>
                        <span className="font-sans text-[10px] uppercase tracking-editorial text-ink-500">
                          {scentCount} {scentCount === 1 ? 'Scent' : 'Scents'}
                        </span>
                      </div>
                      <Link to={`/collections/${collection.slug}`}>
                        <h3 className="mt-2 font-serif text-3xl text-ink-950 transition-colors group-hover:text-gold-600">
                          {collection.name}
                        </h3>
                      </Link>
                      <p className="mt-3 font-sans text-xs leading-relaxed text-ink-700 sm:text-sm">
                        {collection.description}
                      </p>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-sand-200 pt-5">
                      <span
                        className="inline-block h-2 w-8"
                        style={{ backgroundColor: collection.accentTone }}
                        aria-hidden="true"
                      />
                      <Link
                        to={`/collections/${collection.slug}`}
                        className="editorial-link"
                      >
                        Explore Collection
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
