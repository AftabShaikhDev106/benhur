import type {
  FragranceConcentration,
  FragranceFamily,
  LongevityRating,
  Product,
  ProductStatus,
  SillageRating,
} from '@/types';
import {
  getLowestProductPrice,
  getTotalProductStock,
  isProductInStock,
  isProductLowStock,
} from '@/utils/catalogue';

export type AdminProductSortOption =
  | 'updated-desc'
  | 'name-asc'
  | 'name-desc'
  | 'price-asc'
  | 'price-desc'
  | 'stock-asc'
  | 'stock-desc';

export type AdminAvailabilityFilter = 'all' | 'in-stock' | 'low-stock' | 'out-of-stock';

export interface AdminProductFilters {
  search: string;
  status: 'all' | ProductStatus;
  family: 'all' | FragranceFamily;
  concentration: 'all' | FragranceConcentration;
  availability: AdminAvailabilityFilter;
}

export const INITIAL_ADMIN_PRODUCT_FILTERS: AdminProductFilters = {
  search: '',
  status: 'all',
  family: 'all',
  concentration: 'all',
  availability: 'all',
};

export const LONGEVITY_OPTIONS: LongevityRating[] = [
  'Moderate (5–7 hrs)',
  'Long-Lasting (8–10 hrs)',
  'Eternal (12+ hrs)',
];

export const SILLAGE_OPTIONS: SillageRating[] = [
  'Intimate',
  'Moderate',
  'Enveloping',
  'Radiant',
];

export const STUDIO_IMAGE_PRESETS = [
  { label: 'Ambre Impérial Flacon', path: '/images/flacon-ambre-imperial.jpg' },
  { label: 'Iris Blanc Flacon', path: '/images/flacon-iris-blanc.jpg' },
  { label: 'Oud Céleste Flacon', path: '/images/flacon-oud-celeste.jpg' },
  { label: 'Néroli Solaire Flacon', path: '/images/flacon-neroli-solaire.jpg' },
  { label: 'Vétiver Atelier Flacon', path: '/images/flacon-vetiver-atelier.jpg' },
  { label: 'Rose Centifolia Flacon', path: '/images/flacon-rose-centifolia.jpg' },
  { label: 'Atelier Travertine Hero', path: '/images/hero-atelier.jpg' },
  { label: 'Jardin de Grasse Garden', path: '/images/collection-jardin-grasse.jpg' },
  { label: 'Nocturnal Maceration', path: '/images/campaign-maceration.jpg' },
] as const;

// Must match App\Http\Controllers\Admin\ImageUploadController validation.
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const MAX_IMAGE_FILE_BYTES = 8 * 1024 * 1024; // 8 MB

export function filterAndSortAdminProducts(
  products: Product[],
  filters: AdminProductFilters,
  sortBy: AdminProductSortOption,
  lowStockThreshold = 10,
): Product[] {
  const query = filters.search.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (query) {
      const searchable = [
        product.name,
        product.sku,
        product.collectionName,
        product.slug,
        ...product.variants.map((v) => v.sku),
      ]
        .join(' ')
        .toLowerCase();
      if (!searchable.includes(query)) return false;
    }

    if (filters.status !== 'all' && product.status !== filters.status) {
      return false;
    }

    if (filters.family !== 'all' && product.fragranceFamily !== filters.family) {
      return false;
    }

    if (
      filters.concentration !== 'all' &&
      product.concentration !== filters.concentration
    ) {
      return false;
    }

    if (filters.availability === 'in-stock' && !isProductInStock(product)) {
      return false;
    }
    if (
      filters.availability === 'low-stock' &&
      !isProductLowStock(product, lowStockThreshold)
    ) {
      return false;
    }
    if (filters.availability === 'out-of-stock' && isProductInStock(product)) {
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
      case 'price-asc':
        return getLowestProductPrice(a) - getLowestProductPrice(b);
      case 'price-desc':
        return getLowestProductPrice(b) - getLowestProductPrice(a);
      case 'stock-asc':
        return getTotalProductStock(a) - getTotalProductStock(b);
      case 'stock-desc':
        return getTotalProductStock(b) - getTotalProductStock(a);
      case 'updated-desc':
      default:
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    }
  });
}

export function isProductSlugUnique(
  products: Product[],
  slug: string,
  excludeProductId?: string,
): boolean {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return false;
  return !products.some(
    (p) => p.id !== excludeProductId && p.slug.trim().toLowerCase() === normalized,
  );
}

export function collectExternalSkus(
  products: Product[],
  excludeProductId?: string,
): Set<string> {
  const set = new Set<string>();
  for (const product of products) {
    if (product.id === excludeProductId) continue;
    if (product.sku.trim()) set.add(product.sku.trim().toUpperCase());
    for (const variant of product.variants) {
      if (variant.sku.trim()) set.add(variant.sku.trim().toUpperCase());
    }
  }
  return set;
}

export function normalizeVolumeKey(volume: string): string {
  return volume.trim().toLowerCase().replace(/\s+/g, '');
}


export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

export function validateImageFile(file: File): ImageValidationResult {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: `Unsupported format (${file.type || 'unknown'}). Please upload JPG, PNG or WebP.`,
    };
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    return {
      valid: false,
      error: `Image exceeds 8 MB limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`,
    };
  }
  return { valid: true };
}
