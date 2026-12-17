import { MOCK_PRODUCTS } from '@/data/mockProducts';
import type { Product, ProductStatus } from '@/types';
import { initializeStorageKey, STORAGE_KEYS, writeToStorage } from '@/utils/storage';

export interface ProductService {
  getAll(): Product[];
  getPublished(): Product[];
  getBySlug(slug: string): Product | undefined;
  getById(id: string): Product | undefined;
  create(product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>): Product;
  update(id: string, patch: Partial<Product>): Product | null;
  remove(id: string): boolean;
  setStatus(id: string, status: ProductStatus): Product | null;
  resetDefaults(): Product[];
}

export const productService: ProductService = {
  getAll() {
    return initializeStorageKey<Product[]>(STORAGE_KEYS.PRODUCTS, MOCK_PRODUCTS);
  },

  getPublished() {
    return this.getAll().filter((p) => p.status === 'published');
  },

  getBySlug(slug) {
    return this.getAll().find((p) => p.slug === slug);
  },

  getById(id) {
    return this.getAll().find((p) => p.id === id);
  },

  create(input) {
    const products = this.getAll();
    const now = new Date().toISOString();
    const uniqueSuffix = Math.random().toString(36).slice(2, 6);
    const created: Product = {
      ...input,
      id: `prod-${Date.now()}-${uniqueSuffix}`,
      createdAt: now,
      updatedAt: now,
    };
    const next = [created, ...products];
    writeToStorage(STORAGE_KEYS.PRODUCTS, next);
    return created;
  },

  update(id, patch) {
    const products = this.getAll();
    let updatedProduct: Product | null = null;
    const next = products.map((product) => {
      if (product.id !== id) return product;
      updatedProduct = {
        ...product,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      return updatedProduct;
    });
    if (updatedProduct) {
      writeToStorage(STORAGE_KEYS.PRODUCTS, next);
    }
    return updatedProduct;
  },

  remove(id) {
    const products = this.getAll();
    const next = products.filter((p) => p.id !== id);
    if (next.length === products.length) return false;
    writeToStorage(STORAGE_KEYS.PRODUCTS, next);
    return true;
  },

  setStatus(id, status) {
    return this.update(id, { status });
  },

  resetDefaults() {
    writeToStorage(STORAGE_KEYS.PRODUCTS, MOCK_PRODUCTS);
    return MOCK_PRODUCTS;
  },
};
