import { router } from '@inertiajs/react';
import { create } from 'zustand';

/**
 * Client mirror of the server wishlist (shared `wishlist` prop). Guests keep it
 * in their session, signed-in clients in their account; it merges on sign-in.
 */
interface WishlistState {
  productIds: string[];
  setProductIds: (ids: string[]) => void;
  toggle: (productId: string) => void;
  has: (productId: string) => boolean;
  remove: (productId: string) => void;
  clear: () => void;
}

const visit = { preserveScroll: true, preserveState: true } as const;

export const useWishlistStore = create<WishlistState>((set, get) => ({
  productIds: [],

  setProductIds: (productIds) => set({ productIds }),

  toggle: (productId) => {
    const saved = get().productIds.includes(productId);
    set({
      productIds: saved
        ? get().productIds.filter((id) => id !== productId)
        : [productId, ...get().productIds],
    });
    if (saved) router.delete(`/wishlist/${productId}`, visit);
    else router.post(`/wishlist/${productId}`, {}, visit);
  },

  has: (productId) => get().productIds.includes(productId),

  remove: (productId) => {
    set({ productIds: get().productIds.filter((id) => id !== productId) });
    router.delete(`/wishlist/${productId}`, visit);
  },

  clear: () => {
    set({ productIds: [] });
    router.delete('/wishlist', visit);
  },
}));
