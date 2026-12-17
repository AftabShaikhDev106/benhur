import { router } from '@inertiajs/react';
import { create } from 'zustand';
import type { CartSummary, Product, ProductVariant, ServerCartItem } from '@/types';

/**
 * Client mirror of the server bag (shared `cart` prop, hydrated by
 * <ServerStateSync />). Laravel owns prices, stock and totals; actions send
 * only a variant id and a quantity. Quantity edits are applied optimistically
 * so rapid +/- clicks feel instant, then replaced by the server's answer.
 */
interface CartState {
  items: ServerCartItem[];
  summary: CartSummary;
  isDrawerOpen: boolean;
  isSyncing: boolean;
  setSummary: (summary: CartSummary) => void;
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

const EMPTY: CartSummary = {
  items: [],
  itemCount: 0,
  subtotal: 0,
  shippingFee: 0,
  tax: 0,
  total: 0,
  hasUnavailableItems: false,
};

const visit = { preserveScroll: true, preserveState: true } as const;

export const useCartStore = create<CartState>((set, get) => {
  const track = {
    onStart: () => set({ isSyncing: true }),
    onFinish: () => set({ isSyncing: false }),
  };

  return {
    items: [],
    summary: EMPTY,
    isDrawerOpen: false,
    isSyncing: false,

    setSummary: (summary) => set({ summary, items: summary.items }),

    openDrawer: () => set({ isDrawerOpen: true }),
    closeDrawer: () => set({ isDrawerOpen: false }),

    addItem: (product, variant, quantity = 1) => {
      const selected = variant ?? product.variants[0];
      if (!selected || product.status !== 'published') return;
      router.post(
        '/cart/items',
        { variantId: Number(selected.id), quantity: Math.max(1, Math.floor(quantity)) },
        { ...visit, ...track },
      );
    },

    removeItem: (variantId) => {
      set({ items: get().items.filter((i) => i.variantId !== variantId) });
      router.delete(`/cart/items/${variantId}`, { ...visit, ...track });
    },

    updateQuantity: (variantId, quantity) => {
      const next = Math.max(0, Math.floor(quantity));
      if (next === 0) {
        get().removeItem(variantId);
        return;
      }
      set({
        items: get().items.map((i) =>
          i.variantId === variantId
            ? { ...i, quantity: i.isAvailable ? Math.min(next, i.availableStock) : Math.min(next, i.quantity) }
            : i,
        ),
      });
      router.patch(`/cart/items/${variantId}`, { quantity: next }, { ...visit, ...track });
    },

    clearCart: () => {
      set({ items: [] });
      router.delete('/cart', { ...visit, ...track });
    },

    // Totals are always Laravel's. While an optimistic edit is in flight the
    // previous server totals are shown until the response arrives.
    getSubtotal: () => get().summary.subtotal,
    getShippingFee: () => get().summary.shippingFee,
    getEstimatedTax: () => get().summary.tax,
    getTotal: () => get().summary.total,
    getItemCount: () => get().items.reduce((sum, item) => sum + item.quantity, 0),
  };
});
