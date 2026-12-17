import { getServerSnapshot } from '@/lib/serverData';
import type { Collection } from '@/types';

/** Read-only view of server collections (already ordered by sortOrder, name). */
export const collectionService = {
  getAll(): Collection[] {
    return getServerSnapshot().collections;
  },

  getPublished(): Collection[] {
    return this.getAll().filter((c) => c.status === 'published');
  },

  getById(id: string): Collection | undefined {
    return this.getAll().find((c) => c.id === id);
  },

  getBySlug(slug: string): Collection | undefined {
    return this.getAll().find((c) => c.slug === slug);
  },
};
