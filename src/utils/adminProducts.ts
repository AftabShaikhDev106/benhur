import type {
  FragranceConcentration,
  FragranceFamily,
  LongevityRating,
  Product,
  ProductStatus,
  ProductVariant,
  SillageRating,
} from '@/types';
import {
  getLowestProductPrice,
  getTotalProductStock,
  isProductInStock,
  isProductLowStock,
} from '@/utils/catalogue';
import { slugify } from '@/utils/format';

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

export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
] as const;

export const MAX_IMAGE_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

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

export function createDuplicateProductPayload(
  source: Product,
  existingProducts: Product[],
): Omit<Product, 'id' | 'createdAt' | 'updatedAt'> {
  const usedSlugs = new Set(existingProducts.map((p) => p.slug.toLowerCase()));
  const usedSkus = collectExternalSkus(existingProducts);

  let copySlug = `${source.slug}-copy`;
  let slugCounter = 2;
  while (usedSlugs.has(copySlug.toLowerCase())) {
    copySlug = `${source.slug}-copy-${slugCounter}`;
    slugCounter += 1;
  }

  const nextUniqueSku = (baseSku: string): string => {
    const clean = baseSku.trim().toUpperCase() || 'MB-SKU';
    let candidate = `${clean}-COPY`;
    let counter = 2;
    while (usedSkus.has(candidate)) {
      candidate = `${clean}-COPY-${counter}`;
      counter += 1;
    }
    usedSkus.add(candidate);
    return candidate;
  };

  const parentSku = nextUniqueSku(source.sku);
  const ts = Date.now();
  const variants: ProductVariant[] = source.variants.map((v, idx) => ({
    ...v,
    id: `var-${ts}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
    sku: nextUniqueSku(v.sku),
  }));

  return {
    name: `${source.name} (Copy)`,
    slug: slugify(copySlug),
    sku: parentSku,
    brand: source.brand,
    collectionId: source.collectionId,
    collectionName: source.collectionName,
    shortDescription: source.shortDescription,
    fullDescription: source.fullDescription,
    regularPrice: source.regularPrice,
    salePrice: source.salePrice,
    currency: source.currency,
    stockQuantity: variants.length > 0 ? variants.reduce((s, v) => s + v.stock, 0) : source.stockQuantity,
    fragranceFamily: source.fragranceFamily,
    audience: source.audience,
    concentration: source.concentration,
    topNotes: [...source.topNotes],
    heartNotes: [...source.heartNotes],
    baseNotes: [...source.baseNotes],
    longevity: source.longevity,
    sillage: source.sillage,
    variants,
    mainImage: source.mainImage,
    additionalImages: [...source.additionalImages],
    featured: false,
    bestseller: false,
    newArrival: false,
    status: 'draft',
  };
}

export interface ImageValidationResult {
  valid: boolean;
  error?: string;
}

export function validateImageFile(file: File): ImageValidationResult {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: `Unsupported format (${file.type || 'unknown'}). Please upload JPG, PNG, WebP, or AVIF.`,
    };
  }
  if (file.size > MAX_IMAGE_FILE_BYTES) {
    return {
      valid: false,
      error: `Image exceeds 2 MB limit (${(file.size / (1024 * 1024)).toFixed(2)} MB).`,
    };
  }
  return { valid: true };
}

/**
 * Generates a temporary browser Object URL for preview, compresses/resizes
 * the image via Canvas to keep localStorage usage small, and revokes the
 * temporary Object URL when done.
 */
export async function compressImageForLocalStorage(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image file.'));
      el.src = objectUrl;
    });

    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable.');
    }
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
