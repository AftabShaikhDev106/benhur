import type { Collection, HomepageConfig, Product } from '@/types';

export interface HomepageSectionProps {
  config: HomepageConfig;
  products: Product[];
  collections: Collection[];
  onQuickView: (product: Product) => void;
}
