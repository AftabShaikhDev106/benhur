import type { ComponentType } from 'react';
import type { HomepageSectionKey, Product } from '@/types';
import { BrandIntroSection } from './BrandIntroSection';
import { BrandPhilosophySection } from './BrandPhilosophySection';
import { CataloguePreviewSection } from './CataloguePreviewSection';
import { CollectionShowcaseSection } from './CollectionShowcaseSection';
import { EditorialCampaignSection } from './EditorialCampaignSection';
import { HeroSection } from './HeroSection';
import { NewsletterSection } from './NewsletterSection';
import { ProductShelfSection } from './ProductShelfSection';
import type { HomepageSectionProps } from './types';

function resolveShelfProducts(
  publishedProducts: Product[],
  curatedIds: string[],
  fallbackFlag: 'featured' | 'newArrival' | 'bestseller',
): Product[] {
  const byId = new Map(publishedProducts.map((p) => [p.id, p]));
  const curated = curatedIds
    .map((id) => byId.get(id))
    .filter((item): item is Product => Boolean(item));

  if (curated.length > 0) {
    return curated;
  }
  return publishedProducts.filter((p) => p[fallbackFlag]).slice(0, 4);
}

function FeaturedFragrancesSection({ config, products, onQuickView }: HomepageSectionProps) {
  const items = resolveShelfProducts(products, config.featuredProductIds, 'featured');
  return (
    <ProductShelfSection
      eyebrow="L’Art de la Formulation"
      title="Featured Fragrances"
      ctaLabel="View All Fragrances"
      ctaHref="/fragrances"
      products={items}
      onQuickView={onQuickView}
      tone="alabaster"
    />
  );
}

function NewArrivalsSection({ config, products, onQuickView }: HomepageSectionProps) {
  const items = resolveShelfProducts(products, config.newArrivalProductIds, 'newArrival');
  return (
    <ProductShelfSection
      eyebrow="Nouveautés de Grasse"
      title="New Arrivals"
      ctaLabel="Discover New Creations"
      ctaHref="/fragrances?newArrival=true"
      products={items}
      onQuickView={onQuickView}
      tone="ivory"
    />
  );
}

function BestsellersSection({ config, products, onQuickView }: HomepageSectionProps) {
  const items = resolveShelfProducts(products, config.bestsellerProductIds, 'bestseller');
  return (
    <ProductShelfSection
      eyebrow="Les Iconiques de la Maison"
      title="Bestsellers"
      ctaLabel="Shop Iconics"
      ctaHref="/fragrances?bestseller=true"
      products={items}
      onQuickView={onQuickView}
      tone="cream"
    />
  );
}

export const HOMEPAGE_SECTION_REGISTRY: Record<
  HomepageSectionKey,
  ComponentType<HomepageSectionProps>
> = {
  hero: HeroSection,
  brandIntro: BrandIntroSection,
  featuredFragrances: FeaturedFragrancesSection,
  newArrivals: NewArrivalsSection,
  bestsellers: BestsellersSection,
  collectionShowcase: CollectionShowcaseSection,
  editorialCampaign: EditorialCampaignSection,
  cataloguePreview: CataloguePreviewSection,
  brandPhilosophy: BrandPhilosophySection,
  newsletter: NewsletterSection,
};

export function getHomepageSectionComponent(
  key: string,
): ComponentType<HomepageSectionProps> | null {
  if (Object.prototype.hasOwnProperty.call(HOMEPAGE_SECTION_REGISTRY, key)) {
    return HOMEPAGE_SECTION_REGISTRY[key as HomepageSectionKey];
  }
  return null;
}
