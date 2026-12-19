import { ArrowRight } from 'lucide-react';
import { Link } from '@/lib/navigation';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import type { HomepageSectionProps } from './types';
import { responsiveImage } from '@/utils/responsiveImage';

export function CollectionShowcaseSection({ collections, products }: HomepageSectionProps) {
  if (collections.length === 0) return null;

  const sorted = [...collections].sort((a, b) => a.sortOrder - b.sortOrder);
  const leadCollection = sorted[0];
  const secondaryCollections = sorted.slice(1, 4);

  const countFor = (collectionId: string) =>
    products.filter((p) => p.collectionId === collectionId).length;

  return (
    <section className="border-b border-sand-200 bg-ivory-100 py-20 lg:py-28">
      <div className="editorial-container">
        <div className="flex flex-col items-start justify-between gap-4 border-b border-sand-200 pb-8 sm:flex-row sm:items-end">
          <EditorialHeading
            align="left"
            eyebrow="Les Univers de la Maison"
            title="Curated Collections"
          />
          <Link to="/collections" className="editorial-link">
            Explore All Collections
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Lead Editorial Collection Feature */}
          {leadCollection && (
            <Link
              to={`/collections/${leadCollection.slug}`}
              className="group relative flex min-h-[420px] flex-col justify-end overflow-hidden border border-sand-200 bg-ink-950 lg:col-span-6 lg:min-h-[540px]"
            >
              <img
                {...responsiveImage(leadCollection.heroImage, '(min-width: 1024px) 50vw, 100vw')}
                alt={leadCollection.name}
                className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-luxury group-hover:scale-[1.03]"
                loading="lazy"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink-950/85 via-ink-950/25 to-transparent" />
              <div className="relative z-10 p-8 sm:p-10">
                <p className="font-sans text-[10px] uppercase tracking-widest-luxury text-gold-300">
                  {leadCollection.subtitle} · {countFor(leadCollection.id)} Creations
                </p>
                <h3 className="mt-2 font-serif text-3xl text-ivory-50 sm:text-4xl">
                  {leadCollection.name}
                </h3>
                <p className="mt-3 max-w-md font-sans text-xs leading-relaxed text-ivory-200/90">
                  {leadCollection.description}
                </p>
                <span className="mt-5 inline-flex items-center gap-2 font-sans text-[11px] uppercase tracking-editorial text-gold-300 transition-transform duration-300 group-hover:translate-x-1">
                  Enter Collection
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </Link>
          )}

          {/* Secondary Collections Stack */}
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:col-span-6 lg:grid-cols-1">
            {secondaryCollections.map((col) => (
              <Link
                key={col.id}
                to={`/collections/${col.slug}`}
                className="group grid grid-cols-1 border border-sand-200 bg-ivory-50 transition-colors hover:border-sand-300 sm:grid-cols-12"
              >
                <div className="aspect-[4/3] overflow-hidden bg-ivory-200 sm:col-span-5 sm:aspect-auto">
                  <img
                    {...responsiveImage(col.heroImage, '(min-width: 1024px) 20vw, (min-width: 640px) 40vw, 100vw')}
                    alt={col.name}
                    className="h-full w-full object-cover object-center transition-transform duration-700 ease-luxury group-hover:scale-[1.04]"
                    loading="lazy"
                  />
                </div>
                <div className="flex flex-col justify-between p-6 sm:col-span-7">
                  <div>
                    <p className="font-sans text-[10px] uppercase tracking-editorial text-gold-600">
                      {col.subtitle}
                    </p>
                    <h3 className="mt-1.5 font-serif text-2xl text-ink-950 transition-colors group-hover:text-gold-600">
                      {col.name}
                    </h3>
                    <p className="mt-2 line-clamp-2 font-sans text-xs leading-relaxed text-ink-500">
                      {col.description}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-sand-200 pt-3">
                    <span className="font-sans text-[11px] text-ink-500">
                      {countFor(col.id)} {countFor(col.id) === 1 ? 'Composition' : 'Compositions'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-sans text-[10px] uppercase tracking-editorial text-ink-950">
                      Discover
                      <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
