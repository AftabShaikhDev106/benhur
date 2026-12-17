import { useMemo, useState } from 'react';
import { getHomepageSectionComponent } from '@/components/storefront/home/sectionRegistry';
import { ProductQuickViewModal } from '@/components/storefront/ProductQuickViewModal';
import { useHomepageStore } from '@/stores/homepageStore';
import { useProductStore } from '@/stores/productStore';
import type { Product } from '@/types';

export function HomePage() {
  const config = useHomepageStore((s) => s.config);
  const allProducts = useProductStore((s) => s.products);
  const allCollections = useProductStore((s) => s.collections);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  const publishedProducts = useMemo(
    () => allProducts.filter((product) => product.status === 'published'),
    [allProducts],
  );
  const publishedCollections = useMemo(
    () => allCollections.filter((collection) => collection.status === 'published'),
    [allCollections],
  );

  const orderedEnabledSections = useMemo(
    () =>
      [...(config.sections ?? [])]
        .filter((section) => section.enabled)
        .sort((a, b) => a.order - b.order),
    [config.sections],
  );

  return (
    <>
      <div>
        {orderedEnabledSections.map((section) => {
          const SectionComponent = getHomepageSectionComponent(section.id);
          if (!SectionComponent) {
            return null;
          }
          return (
            <SectionComponent
              key={section.id}
              config={config}
              products={publishedProducts}
              collections={publishedCollections}
              onQuickView={setQuickViewProduct}
            />
          );
        })}
      </div>

      <ProductQuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
      />
    </>
  );
}
