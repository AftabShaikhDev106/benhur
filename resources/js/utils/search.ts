import type { Product } from '@/types';

/**
 * Checks whether a fragrance matches a search query across name, collection,
 * descriptions, fragrance family, concentration, and olfactory note tiers.
 */
export function matchesFragranceSearch(product: Product, rawQuery: string): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return true;

  const searchable = [
    product.name,
    product.collectionName,
    product.shortDescription,
    product.fullDescription,
    product.fragranceFamily,
    product.concentration,
    ...product.topNotes,
    ...product.heartNotes,
    ...product.baseNotes,
  ]
    .join(' ')
    .toLowerCase();

  return searchable.includes(query);
}

/**
 * Centralized search across published products only, returning deduplicated matches.
 */
export function searchPublishedFragrances(products: Product[], rawQuery: string): Product[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];

  const seenIds = new Set<string>();
  const results: Product[] = [];

  for (const product of products) {
    if (product.status !== 'published') continue;
    if (seenIds.has(product.id)) continue;
    if (matchesFragranceSearch(product, trimmed)) {
      seenIds.add(product.id);
      results.push(product);
    }
  }

  return results;
}

/**
 * Returns curated published fragrances to display when the search input is empty.
 */
export function getSuggestedFragrances(products: Product[], limit = 4): Product[] {
  const seenIds = new Set<string>();
  const published: Product[] = [];

  for (const product of products) {
    if (product.status !== 'published') continue;
    if (seenIds.has(product.id)) continue;
    seenIds.add(product.id);
    published.push(product);
  }

  return published
    .sort((a, b) => {
      const featuredDiff = Number(b.featured) - Number(a.featured);
      if (featuredDiff !== 0) return featuredDiff;
      return Number(b.bestseller) - Number(a.bestseller);
    })
    .slice(0, limit);
}
