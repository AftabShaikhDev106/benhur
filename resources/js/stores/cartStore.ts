import { create } from 'zustand';
import { productService } from '@/services/productService';
import { settingsService } from '@/services/settingsService';
import type { CartItem, Product, ProductVariant } from '@/types';
import { readFromStorage, STORAGE_KEYS, writeToStorage } from '@/utils/storage';

interface CartState {
  items: CartItem[];
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (product: Product, variant?: ProductVariant, quantity?: number) => void;
  removeItem: (variantId: string) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  clearCart: () => void;
  getSubtotal: () => number;
  getShippingFee: () => number;
  getEstimatedTax: () => number;
  getTotal: () => number;
  getItemCount: () => number;
}

function resolveAvailableStock(productId: string, variantId: string): number {
  const product = productService.getById(productId);
  if (!product || product.status !== 'published') return 0;
  if (product.variants.length > 0) {
    const matched = product.variants.find((v) => v.id === variantId);
    return matched ? matched.stock : 0;
  }
  return product.stockQuantity;
}

export const useCartStore = create<CartState>((set, get) => ({
  items: readFromStorage<CartItem[]>(STORAGE_KEYS.CART, []),
  isDrawerOpen: false,

  openDrawer: () => set({ isDrawerOpen: true }),
  closeDrawer: () => set({ isDrawerOpen: false }),

  addItem: (product, variant, quantity = 1) => {
    if (product.status !== 'published') return;

    const fallbackPrice =
      product.salePrice && product.salePrice > 0 ? product.salePrice : product.regularPrice;
    const selectedVariant: ProductVariant = variant ??
      product.variants[0] ?? {
        id: `${product.id}-default`,
        volume: 'Standard',
        sku: product.sku,
        price: fallbackPrice,
        stock: product.stockQuantity,
      };

    const maxStock = selectedVariant.stock;
    if (maxStock <= 0) return;

    const safeIncrement = Math.max(1, Math.floor(quantity));
    const unitPrice = selectedVariant.price ?? fallbackPrice;

    const existing = get().items;
    const existingItem = existing.find((item) => item.variantId === selectedVariant.id);

    const nextItems = existingItem
      ? existing.map((item) =>
          item.variantId === selectedVariant.id
            ? { ...item, quantity: Math.min(maxStock, item.quantity + safeIncrement) }
            : item,
        )
      : [
          ...existing,
          {
            productId: product.id,
            variantId: selectedVariant.id,
            name: product.name,
            slug: product.slug,
            collectionName: product.collectionName,
            concentration: product.concentration,
            volume: selectedVariant.volume,
            sku: selectedVariant.sku,
            unitPrice,
            quantity: Math.min(maxStock, safeIncrement),
            image: product.mainImage,
          },
        ];

    writeToStorage(STORAGE_KEYS.CART, nextItems);
    set({ items: nextItems });
  },

  removeItem: (variantId) => {
    const nextItems = get().items.filter((item) => item.variantId !== variantId);
    writeToStorage(STORAGE_KEYS.CART, nextItems);
    set({ items: nextItems });
  },

  updateQuantity: (variantId, quantity) => {
    if (quantity <= 0) {
      get().removeItem(variantId);
      return;
    }

    const currentItem = get().items.find((item) => item.variantId === variantId);
    if (!currentItem) return;

    const maxStock = resolveAvailableStock(currentItem.productId, variantId);
    const clampedQuantity =
      maxStock > 0
        ? Math.min(Math.floor(quantity), maxStock)
        : Math.min(Math.floor(quantity), currentItem.quantity);

    const nextItems = get().items.map((item) =>
      item.variantId === variantId ? { ...item, quantity: clampedQuantity } : item,
    );
    writeToStorage(STORAGE_KEYS.CART, nextItems);
    set({ items: nextItems });
  },

  clearCart: () => {
    writeToStorage(STORAGE_KEYS.CART, []);
    set({ items: [] });
  },

  getSubtotal: () =>
    get().items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0),

  getShippingFee: () => {
    const subtotal = get().getSubtotal();
    if (subtotal === 0) return 0;
    const settings = settingsService.get();
    return subtotal >= settings.complimentaryShippingThreshold ? 0 : settings.standardShippingFee;
  },

  getEstimatedTax: () => {
    const subtotal = get().getSubtotal();
    return Number((subtotal * 0.08).toFixed(2));
  },

  getTotal: () => {
    return Number((get().getSubtotal() + get().getShippingFee() + get().getEstimatedTax()).toFixed(2));
  },

  getItemCount: () => get().items.reduce((sum, item) => sum + item.quantity, 0),
}));
