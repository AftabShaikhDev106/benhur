import { getServerSnapshot } from '@/lib/serverData';
import type { Product } from '@/types';

/**
 * Read-only view of the server catalogue. Storefront visitors receive published
 * fragrances only; administrators inside /admin also receive drafts.
 * Writes go through Laravel (see stores/productStore.ts).
 */
export const productService = {
  getAll(): Product[] {
    return getServerSnapshot().products;
  },

  getPublished(): Product[] {
    return this.getAll().filter((p) => p.status === 'published');
  },

  getBySlug(slug: string): Product | undefined {
    return this.getAll().find((p) => p.slug === slug);
  },

  getById(id: string): Product | undefined {
    return this.getAll().find((p) => p.id === id);
  },
};
