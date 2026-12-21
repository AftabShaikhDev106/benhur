import type { Collection, Product, ProductStatus } from '@/types';

export type AdminCollectionSortOption =
  | 'order-asc'
  | 'updated-desc'
  | 'name-asc'
  | 'name-desc'
  | 'products-desc'
  | 'products-asc';

export interface AdminCollectionFilters {
  search: string;
  status: 'all' | ProductStatus;
  featured: 'all' | 'featured' | 'standard';
}

export const INITIAL_ADMIN_COLLECTION_FILTERS: AdminCollectionFilters = {
  search: '',
  status: 'all',
  featured: 'all',
};

export const ACCENT_TONE_PRESETS = [
  { label: 'Antique Gold', hex: '#9E7B4F' },
  { label: 'Nocturnal Emerald', hex: '#23382F' },
  { label: 'Smoked Amber', hex: '#7B4624' },
  { label: 'Bordeaux Reserve', hex: '#4B1F24' },
  { label: 'Benhur Obsidian', hex: '#141210' },
] as const;

export function countProductsInCollection(products: Product[], collectionId: string): number {
  return products.filter((p) => p.collectionId === collectionId).length;
}

export function countPublishedProductsInCollection(
  products: Product[],
  collectionId: string,
): number {
  return products.filter((p) => p.collectionId === collectionId && p.status === 'published')
    .length;
}

export function filterAndSortAdminCollections(
  collections: Collection[],
  products: Product[],
  filters: AdminCollectionFilters,
  sortBy: AdminCollectionSortOption,
): Collection[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = collections.filter((col) => {
    if (query) {
      const searchable = `${col.name} ${col.slug} ${col.subtitle}`.toLowerCase();
      if (!searchable.includes(query)) return false;
    }

    if (filters.status !== 'all' && col.status !== filters.status) {
      return false;
    }

    if (filters.featured === 'featured' && !col.featured) {
      return false;
    }
    if (filters.featured === 'standard' && col.featured) {
      return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (sortBy) {
      case 'name-asc':
        return a.name.localeCompare(b.name);
      case 'name-desc':
        return b.name.localeCompare(a.name);
      case 'products-desc':
        return (
          countProductsInCollection(products, b.id) -
          countProductsInCollection(products, a.id)
        );
      case 'products-asc':
        return (
          countProductsInCollection(products, a.id) -
          countProductsInCollection(products, b.id)
        );
      case 'updated-desc': {
        const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
        const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
        return bTime - aTime;
      }
      case 'order-asc':
      default:
        return a.sortOrder - b.sortOrder || a.name.localeCompare(b.name);
    }
  });
}

export function isCollectionSlugUnique(
  collections: Collection[],
  slug: string,
  excludeCollectionId?: string,
): boolean {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return false;
  return !collections.some(
    (c) => c.id !== excludeCollectionId && c.slug.trim().toLowerCase() === normalized,
  );
}

export function getNextCollectionSortOrder(collections: Collection[]): number {
  if (collections.length === 0) return 1;
  return Math.max(...collections.map((c) => c.sortOrder || 0)) + 1;
}
