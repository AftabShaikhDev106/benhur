import { ArrowRight } from 'lucide-react';
import { Link } from '@/lib/navigation';
import { EditorialHeading } from '@/components/common/EditorialHeading';
import { ProductCard } from '@/components/common/ProductCard';
import type { Product } from '@/types';

interface ProductShelfSectionProps {
  eyebrow: string;
  title: string;
  ctaLabel: string;
  ctaHref: string;
  products: Product[];
  onQuickView: (product: Product) => void;
  tone?: 'ivory' | 'alabaster' | 'cream';
}

const TONE_CLASSES: Record<NonNullable<ProductShelfSectionProps['tone']>, string> = {
  ivory: 'bg-ivory-100',
  alabaster: 'bg-ivory-50',
  cream: 'bg-ivory-200/55',
};

export function ProductShelfSection({
  eyebrow,
  title,
  ctaLabel,
  ctaHref,
  products,
  onQuickView,
  tone = 'alabaster',
}: ProductShelfSectionProps) {
  if (products.length === 0) {
    return null;
  }

  return (
    <section className={`border-b border-sand-200 py-20 lg:py-24 ${TONE_CLASSES[tone]}`}>
      <div className="editorial-container">
        <div className="flex flex-col items-start justify-between gap-4 border-b border-sand-200 pb-8 sm:flex-row sm:items-end">
          <EditorialHeading align="left" eyebrow={eyebrow} title={title} />
          <Link to={ctaHref} className="editorial-link">
            {ctaLabel}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-x-7 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} onQuickView={onQuickView} />
          ))}
        </div>
      </div>
    </section>
  );
}
