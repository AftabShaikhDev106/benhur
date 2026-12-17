import { MOCK_COLLECTIONS } from '@/data/mockCollections';
import type { Collection, ProductStatus } from '@/types';
import { initializeStorageKey, STORAGE_KEYS, writeToStorage } from '@/utils/storage';

export interface CollectionService {
  getAll(): Collection[];
  getPublished(): Collection[];
  getById(id: string): Collection | undefined;
  getBySlug(slug: string): Collection | undefined;
  create(input: Omit<Collection, 'id' | 'updatedAt'>): Collection;
  update(id: string, patch: Partial<Collection>): Collection | null;
  setStatus(id: string, status: ProductStatus): Collection | null;
  remove(id: string): boolean;
  resetDefaults(): Collection[];
}

function normalizeCollection(collection: Collection): Collection {
  return {
    ...collection,
    status: collection.status === 'draft' ? 'draft' : 'published',
    sortOrder: Number.isFinite(collection.sortOrder) ? collection.sortOrder : 1,
  };
}

export const collectionService: CollectionService = {
  getAll() {
    const items = initializeStorageKey<Collection[]>(STORAGE_KEYS.COLLECTIONS, MOCK_COLLECTIONS);
    return items
      .map(normalizeCollection)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  },

  getPublished() {
    return this.getAll().filter((c) => c.status === 'published');
  },

  getById(id) {
    return this.getAll().find((c) => c.id === id);
  },

  getBySlug(slug) {
    return this.getAll().find((c) => c.slug === slug);
  },

  create(input) {
    const collections = this.getAll();
    const existingIds = new Set(collections.map((c) => c.id));
    let id = `col-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    while (existingIds.has(id)) {
      id = `col-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    }
    const created: Collection = normalizeCollection({
      ...input,
      id,
      updatedAt: new Date().toISOString(),
    });
    const next = [...collections, created];
    writeToStorage(STORAGE_KEYS.COLLECTIONS, next);
    return created;
  },

  update(id, patch) {
    const collections = this.getAll();
    let updated: Collection | null = null;
    const next = collections.map((col) => {
      if (col.id !== id) return col;
      updated = normalizeCollection({
        ...col,
        ...patch,
        updatedAt: new Date().toISOString(),
      });
      return updated;
    });
    if (updated) {
      writeToStorage(STORAGE_KEYS.COLLECTIONS, next);
    }
    return updated;
  },

  setStatus(id, status) {
    return this.update(id, { status });
  },

  remove(id) {
    const collections = this.getAll();
    const next = collections.filter((c) => c.id !== id);
    if (next.length === collections.length) return false;
    writeToStorage(STORAGE_KEYS.COLLECTIONS, next);
    return true;
  },

  resetDefaults() {
    writeToStorage(STORAGE_KEYS.COLLECTIONS, MOCK_COLLECTIONS);
    return MOCK_COLLECTIONS;
  },
};
