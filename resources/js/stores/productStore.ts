import { create } from 'zustand';
import { collectionService } from '@/services/collectionService';
import { productService } from '@/services/productService';
import type { Collection, Product, ProductStatus } from '@/types';

const UNASSIGNED_COLLECTION_LABEL = 'Atelier Archive';

interface ProductState {
  products: Product[];
  collections: Collection[];
  hydrate: () => void;
  createProduct: (input: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => Product;
  updateProduct: (id: string, patch: Partial<Product>) => Product | null;
  deleteProduct: (id: string) => boolean;
  setProductStatus: (id: string, status: ProductStatus) => void;
  toggleFlag: (id: string, flag: 'featured' | 'bestseller' | 'newArrival') => void;
  createCollection: (
    input: Omit<Collection, 'id' | 'updatedAt'>,
    assignedProductIds?: string[],
  ) => Collection;
  updateCollection: (
    id: string,
    patch: Partial<Collection>,
    assignedProductIds?: string[],
  ) => Collection | null;
  setCollectionStatus: (id: string, status: ProductStatus) => void;
  deleteCollection: (id: string) => boolean;
  resetCatalog: () => void;
}

function syncCollectionProductAssignments(
  collection: Collection,
  assignedProductIds?: string[],
) {
  const allProducts = productService.getAll();
  const desiredSet = assignedProductIds ? new Set(assignedProductIds) : null;

  for (const product of allProducts) {
    const currentlyInCollection = product.collectionId === collection.id;

    if (desiredSet) {
      const shouldBeInCollection = desiredSet.has(product.id);
      if (shouldBeInCollection && (!currentlyInCollection || product.collectionName !== collection.name)) {
        productService.update(product.id, {
          collectionId: collection.id,
          collectionName: collection.name,
        });
      } else if (!shouldBeInCollection && currentlyInCollection) {
        productService.update(product.id, {
          collectionId: '',
          collectionName: UNASSIGNED_COLLECTION_LABEL,
        });
      }
    } else if (currentlyInCollection && product.collectionName !== collection.name) {
      productService.update(product.id, {
        collectionName: collection.name,
      });
    }
  }
}

export const useProductStore = create<ProductState>((set, get) => ({
  products: productService.getAll(),
  collections: collectionService.getAll(),

  hydrate: () => {
    set({
      products: productService.getAll(),
      collections: collectionService.getAll(),
    });
  },

  createProduct: (input) => {
    const created = productService.create(input);
    set({ products: productService.getAll() });
    return created;
  },

  updateProduct: (id, patch) => {
    const updated = productService.update(id, patch);
    set({ products: productService.getAll() });
    return updated;
  },

  deleteProduct: (id) => {
    const removed = productService.remove(id);
    if (removed) {
      set({ products: productService.getAll() });
    }
    return removed;
  },

  setProductStatus: (id, status) => {
    productService.setStatus(id, status);
    set({ products: productService.getAll() });
  },

  toggleFlag: (id, flag) => {
    const current = get().products.find((p) => p.id === id);
    if (!current) return;
    productService.update(id, { [flag]: !current[flag] });
    set({ products: productService.getAll() });
  },

  createCollection: (input, assignedProductIds) => {
    const created = collectionService.create(input);
    if (assignedProductIds && assignedProductIds.length > 0) {
      syncCollectionProductAssignments(created, assignedProductIds);
    }
    set({
      collections: collectionService.getAll(),
      products: productService.getAll(),
    });
    return created;
  },

  updateCollection: (id, patch, assignedProductIds) => {
    const updated = collectionService.update(id, patch);
    if (updated) {
      syncCollectionProductAssignments(updated, assignedProductIds);
    }
    set({
      collections: collectionService.getAll(),
      products: productService.getAll(),
    });
    return updated;
  },

  setCollectionStatus: (id, status) => {
    collectionService.setStatus(id, status);
    set({ collections: collectionService.getAll() });
  },

  deleteCollection: (id) => {
    // Delete safety: preserve all products and remove only the stale collection reference.
    const existingProducts = productService.getAll();
    for (const product of existingProducts) {
      if (product.collectionId === id) {
        productService.update(product.id, {
          collectionId: '',
          collectionName: UNASSIGNED_COLLECTION_LABEL,
        });
      }
    }
    const removed = collectionService.remove(id);
    set({
      collections: collectionService.getAll(),
      products: productService.getAll(),
    });
    return removed;
  },

  resetCatalog: () => {
    set({
      products: productService.resetDefaults(),
      collections: collectionService.resetDefaults(),
    });
  },
}));
