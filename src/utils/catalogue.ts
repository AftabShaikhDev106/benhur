import type {
  CartItem,
  FragranceAudience,
  FragranceConcentration,
  FragranceFamily,
  Product,
} from '@/types';
import { DEFAULT_CURRENCY, formatPrice } from '@/utils/currency';
import { matchesFragranceSearch } from '@/utils/search';

export type CatalogueSortOption = 'featured' | 'newest' | 'price-asc' | 'price-desc';

export type AvailabilityFilter = 'all' | 'in-stock' | 'low-stock';

export type PriceRangeKey = 'all' | 'under-17500' | '17500-to-22000' | 'above-22000';

export interface PriceRangeOption {
  key: PriceRangeKey;
  label: string;
  min?: number;
  max?: number;
}

export const FRAGRANCE_FAMILIES: FragranceFamily[] = [
  'Amber & Oriental',
  'Floral',
  'Woody',
  'Citrus & Fresh',
  'Leather & Oud',
  'Aromatic Chypre',
];

export const FRAGRANCE_CONCENTRATIONS: FragranceConcentration[] = [
  'Extrait de Parfum',
  'Eau de Parfum',
  'Eau de Toilette',
  'Eau de Cologne',
];

export const FRAGRANCE_AUDIENCES: FragranceAudience[] = ['Unisex', 'Feminine', 'Masculine'];

export const PRICE_RANGE_OPTIONS: PriceRangeOption[] = [
  { key: 'all', label: 'All Prices' },
  {
    key: 'under-17500',
    label: `Under ${formatPrice(17500, DEFAULT_CURRENCY)}`,
    max: 17499,
  },
  {
    key: '17500-to-22000',
    label: `${formatPrice(17500, DEFAULT_CURRENCY)} – ${formatPrice(22000, DEFAULT_CURRENCY)}`,
    min: 17500,
    max: 22000,
  },
  {
    key: 'above-22000',
    label: `Above ${formatPrice(22000, DEFAULT_CURRENCY)}`,
    min: 22001,
  },
];

export interface CatalogueFilterState {
  search: string;
  families: FragranceFamily[];
  concentrations: FragranceConcentration[];
  priceRange: PriceRangeKey;
  availability: AvailabilityFilter;
  audience: FragranceAudience | 'all';
  onlyFeatured: boolean;
  onlyBestseller: boolean;
  onlyNewArrival: boolean;
}

export const INITIAL_CATALOGUE_FILTERS: CatalogueFilterState = {
  search: '',
  families: [],
  concentrations: [],
  priceRange: 'all',
  availability: 'all',
  audience: 'all',
  onlyFeatured: false,
  onlyBestseller: false,
  onlyNewArrival: false,
};

export interface ActiveFilterChip {
  id: string;
  label: string;
  onRemove: () => CatalogueFilterState;
}

/**
 * Returns the lowest numeric retail price for a product across its variants,
 * falling back to salePrice / regularPrice if no variants exist.
 */
export function getLowestProductPrice(product: Product): number {
  if (product.variants.length > 0) {
    return Math.min(...product.variants.map((v) => v.price));
  }
  return product.salePrice && product.salePrice > 0 ? product.salePrice : product.regularPrice;
}

/**
 * Returns total available stock across variants (or top-level stockQuantity).
 */
export function getTotalProductStock(product: Product): number {
  if (product.variants.length > 0) {
    return product.variants.reduce((sum, v) => sum + v.stock, 0);
  }
  return product.stockQuantity;
}

export function isProductInStock(product: Product): boolean {
  if (product.variants.length > 0) {
    return product.variants.some((v) => v.stock > 0);
  }
  return product.stockQuantity > 0;
}

export function isProductLowStock(product: Product, threshold = 10): boolean {
  const total = getTotalProductStock(product);
  return total > 0 && total <= threshold;
}

export interface CartItemAvailability {
  product?: Product;
  availableStock: number;
  isPublished: boolean;
  isAvailable: boolean;
  exceedsStock: boolean;
  unavailableReason?: string;
}

export function resolveCartItemAvailability(
  item: CartItem,
  allProducts: Product[],
): CartItemAvailability {
  const product = allProducts.find((p) => p.id === item.productId);
  if (!product) {
    return {
      availableStock: 0,
      isPublished: false,
      isAvailable: false,
      exceedsStock: true,
      unavailableReason: 'This creation is no longer in the active repertoire.',
    };
  }
  if (product.status !== 'published') {
    return {
      product,
      availableStock: 0,
      isPublished: false,
      isAvailable: false,
      exceedsStock: true,
      unavailableReason: 'Currently unpublished and resting in private atelier.',
    };
  }

  let availableStock = product.stockQuantity;
  if (product.variants.length > 0) {
    const variant = product.variants.find((v) => v.id === item.variantId);
    if (!variant) {
      return {
        product,
        availableStock: 0,
        isPublished: true,
        isAvailable: false,
        exceedsStock: true,
        unavailableReason: `The ${item.volume} flacon is no longer available.`,
      };
    }
    availableStock = variant.stock;
  }

  if (availableStock <= 0) {
    return {
      product,
      availableStock: 0,
      isPublished: true,
      isAvailable: false,
      exceedsStock: true,
      unavailableReason: `${item.volume} is currently out of stock.`,
    };
  }

  const exceedsStock = item.quantity > availableStock;
  return {
    product,
    availableStock,
    isPublished: true,
    isAvailable: true,
    exceedsStock,
    unavailableReason: exceedsStock
      ? `Only ${availableStock} ${availableStock === 1 ? 'flacon' : 'flacons'} currently available.`
      : undefined,
  };
}

export function sortCatalogueProducts(
  products: Product[],
  sortBy: CatalogueSortOption,
): Product[] {
  return [...products].sort((a, b) => {
    switch (sortBy) {
      case 'price-asc':
        return getLowestProductPrice(a) - getLowestProductPrice(b);
      case 'price-desc':
        return getLowestProductPrice(b) - getLowestProductPrice(a);
      case 'newest':
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      case 'featured':
      default: {
        const featuredDiff = Number(b.featured) - Number(a.featured);
        if (featuredDiff !== 0) return featuredDiff;
        const bestsellerDiff = Number(b.bestseller) - Number(a.bestseller);
        if (bestsellerDiff !== 0) return bestsellerDiff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    }
  });
}

export function filterAndSortCatalogue(
  publishedProducts: Product[],
  filters: CatalogueFilterState,
  sortBy: CatalogueSortOption,
): Product[] {
  const query = filters.search.trim();
  const priceRule = PRICE_RANGE_OPTIONS.find((opt) => opt.key === filters.priceRange);

  const filtered = publishedProducts.filter((product) => {
    if (query && !matchesFragranceSearch(product, query)) {
      return false;
    }

    if (filters.families.length > 0 && !filters.families.includes(product.fragranceFamily)) {
      return false;
    }

    if (
      filters.concentrations.length > 0 &&
      !filters.concentrations.includes(product.concentration)
    ) {
      return false;
    }

    if (filters.audience !== 'all' && product.audience !== filters.audience) {
      return false;
    }

    if (filters.onlyFeatured && !product.featured) {
      return false;
    }
    if (filters.onlyBestseller && !product.bestseller) {
      return false;
    }
    if (filters.onlyNewArrival && !product.newArrival) {
      return false;
    }

    if (filters.availability === 'in-stock' && !isProductInStock(product)) {
      return false;
    }
    if (filters.availability === 'low-stock' && !isProductLowStock(product)) {
      return false;
    }

    if (priceRule && priceRule.key !== 'all') {
      const lowestPrice = getLowestProductPrice(product);
      if (priceRule.min !== undefined && lowestPrice < priceRule.min) {
        return false;
      }
      if (priceRule.max !== undefined && lowestPrice > priceRule.max) {
        return false;
      }
    }

    return true;
  });

  return sortCatalogueProducts(filtered, sortBy);
}

export function buildActiveFilterChips(filters: CatalogueFilterState): ActiveFilterChip[] {
  const chips: ActiveFilterChip[] = [];

  if (filters.search.trim()) {
    chips.push({
      id: 'search',
      label: `Search: “${filters.search.trim()}”`,
      onRemove: () => ({ ...filters, search: '' }),
    });
  }

  for (const family of filters.families) {
    chips.push({
      id: `family-${family}`,
      label: family,
      onRemove: () => ({
        ...filters,
        families: filters.families.filter((f) => f !== family),
      }),
    });
  }

  for (const concentration of filters.concentrations) {
    chips.push({
      id: `conc-${concentration}`,
      label: concentration,
      onRemove: () => ({
        ...filters,
        concentrations: filters.concentrations.filter((c) => c !== concentration),
      }),
    });
  }

  if (filters.priceRange !== 'all') {
    const match = PRICE_RANGE_OPTIONS.find((p) => p.key === filters.priceRange);
    chips.push({
      id: 'price-range',
      label: match ? match.label : filters.priceRange,
      onRemove: () => ({ ...filters, priceRange: 'all' }),
    });
  }

  if (filters.availability !== 'all') {
    chips.push({
      id: 'availability',
      label: filters.availability === 'in-stock' ? 'In Stock Only' : 'Limited Stock',
      onRemove: () => ({ ...filters, availability: 'all' }),
    });
  }

  if (filters.audience !== 'all') {
    chips.push({
      id: 'audience',
      label: filters.audience,
      onRemove: () => ({ ...filters, audience: 'all' }),
    });
  }

  if (filters.onlyNewArrival) {
    chips.push({
      id: 'newArrival',
      label: 'New Creations',
      onRemove: () => ({ ...filters, onlyNewArrival: false }),
    });
  }

  if (filters.onlyBestseller) {
    chips.push({
      id: 'bestseller',
      label: 'Bestsellers',
      onRemove: () => ({ ...filters, onlyBestseller: false }),
    });
  }

  if (filters.onlyFeatured) {
    chips.push({
      id: 'featured',
      label: 'Featured',
      onRemove: () => ({ ...filters, onlyFeatured: false }),
    });
  }

  return chips;
}
