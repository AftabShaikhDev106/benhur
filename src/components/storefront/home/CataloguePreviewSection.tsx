import { ArrowRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { ProductCard } from '@/components/common/ProductCard';
import type { HomepageSectionProps } from './types';

export function CataloguePreviewSection({ products, onQuickView }: HomepageSectionProps) {
  const [activeFamily, setActiveFamily] = useState<string>('All');

  const families = useMemo(() => {
    const unique = Array.from(new Set(products.map((p) => p.fragranceFamily)));
    return ['All', ...unique];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const list =
      activeFamily === 'All'
        ? products
        : products.filter((p) => p.fragranceFamily === activeFamily);
    return list.slice(0, 8);
  }, [products, activeFamily]);

  if (products.length === 0) return null;

  return (
    <section className="border-b border-sand-200 bg-ivory-50 py-20 lg:py-28">
      <div className="editorial-container">
        <EditorialHeading
          eyebrow="L’Index Olfactif"
          title="The Fragrance Catalogue"
          description="Filter our current Grasse repertoire by olfactory family, or step into the complete catalogue for concentration, volume, and note exploration."
        />

        {/* Subtle Olfactory Family Tabs */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-2 border-y border-sand-200 py-4">
          {families.map((family) => {
            const isActive = activeFamily === family;
            return (
              <button
                key={family}
                type="button"
                onClick={() => setActiveFamily(family)}
                className={`px-4 py-2 font-sans text-[11px] uppercase tracking-editorial transition-colors ${
                  isActive
                    ? 'bg-ink-950 text-ivory-50'
                    : 'text-ink-700 hover:bg-ivory-200 hover:text-ink-950'
                }`}
              >
                {family}
              </button>
            );
          })}
        </div>

        <div className="mt-12 grid grid-cols-1 gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} onQuickView={onQuickView} />
          ))}
        </div>

        <div className="mt-14 flex justify-center">
          <Link to="/fragrances">
            <Button variant="outline" size="lg">
              Explore Full Catalogue
              <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </div>
      </div>
    </section>
  );
}
