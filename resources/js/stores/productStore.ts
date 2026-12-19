import { router } from '@inertiajs/react';
import { create } from 'zustand';
import type { Collection, Product, ProductStatus } from '@/types';

/**
 * Client mirror of the server catalogue (hydrated by <ServerStateSync /> from the
 * shared `catalog` prop) plus admin actions that call Laravel. Every write is
 * an Inertia visit: Laravel validates, persists and responds with fresh props,
 * which re-hydrate this store. Nothing here is authoritative.
 */
interface ProductState {
  products: Product[];
  collections: Collection[];
  setCatalog: (catalog: { products: Product[]; collections: Collection[] }) => void;
  /** Re-fetches shared props from the server (e.g. dashboard "Refresh"). */
  hydrate: () => void;
  deleteProduct: (id: string) => void;
  duplicateProduct: (id: string) => void;
  setProductStatus: (id: string, status: ProductStatus) => void;
  toggleFlag: (id: string, flag: 'featured' | 'bestseller' | 'newArrival') => void;
  setCollectionStatus: (id: string, status: ProductStatus) => void;
  deleteCollection: (id: string) => void;
}

const preserve = { preserveScroll: true, preserveState: true } as const;

export const useProductStore = create<ProductState>((set, get) => ({
  products: [],
  collections: [],

  setCatalog: ({ products, collections }) => set({ products, collections }),

  // Laravel shares whichever of catalog / adminCatalog applies to the current area.
  hydrate: () => router.reload({ only: ['catalog', 'adminCatalog', 'settings', 'homepage'] }),

  deleteProduct: (id) => router.delete(`/admin/products/${id}`, preserve),

  duplicateProduct: (id) => router.post(`/admin/products/${id}/duplicate`),

  setProductStatus: (id, status) => router.patch(`/admin/products/${id}/status`, { status }, preserve),

  toggleFlag: (id, flag) => {
    const current = get().products.find((p) => p.id === id);
    if (!current) return;
    router.patch(`/admin/products/${id}/flags`, { flag, value: !current[flag] }, preserve);
  },

  setCollectionStatus: (id, status) =>
    router.patch(`/admin/collections/${id}/status`, { status }, preserve),

  deleteCollection: (id) => router.delete(`/admin/collections/${id}`, preserve),
}));
