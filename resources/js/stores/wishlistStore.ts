import { create } from 'zustand';
import { readFromStorage, STORAGE_KEYS, writeToStorage } from '@/utils/storage';

interface WishlistState {
  productIds: string[];
  toggle: (productId: string) => void;
  has: (productId: string) => boolean;
  remove: (productId: string) => void;
  clear: () => void;
}

export const useWishlistStore = create<WishlistState>((set, get) => ({
  productIds: readFromStorage<string[]>(STORAGE_KEYS.WISHLIST, []),

  toggle: (productId) => {
    const current = get().productIds;
    const next = current.includes(productId)
      ? current.filter((id) => id !== productId)
      : [productId, ...current];
    writeToStorage(STORAGE_KEYS.WISHLIST, next);
    set({ productIds: next });
  },

  has: (productId) => get().productIds.includes(productId),

  remove: (productId) => {
    const next = get().productIds.filter((id) => id !== productId);
    writeToStorage(STORAGE_KEYS.WISHLIST, next);
    set({ productIds: next });
  },

  clear: () => {
    writeToStorage(STORAGE_KEYS.WISHLIST, []);
    set({ productIds: [] });
  },
}));
