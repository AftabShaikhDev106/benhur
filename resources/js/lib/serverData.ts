import type { Collection, HomepageConfig, Product, StoreSettings } from '@/types';
import { catalogOf, type SharedProps } from '@/types/inertia';

/**
 * Latest authoritative data received from Laravel (shared Inertia props).
 * Read-only services (productService, collectionService, settingsService,
 * homepageService) read from here so existing components keep their API.
 * Updated before every render by <ServerStateSync />.
 */
interface ServerSnapshot {
  products: Product[];
  collections: Collection[];
  settings: StoreSettings;
  homepage: HomepageConfig;
}

let snapshot: ServerSnapshot | null = null;

export function setServerSnapshot(props: SharedProps): ServerSnapshot {
  const catalog = catalogOf(props);
  snapshot = {
    products: catalog.products,
    collections: catalog.collections,
    settings: props.settings,
    homepage: props.homepage,
  };
  return snapshot;
}

export function getServerSnapshot(): ServerSnapshot {
  if (!snapshot) {
    throw new Error('Server data accessed before the first Inertia page was hydrated.');
  }
  return snapshot;
}
