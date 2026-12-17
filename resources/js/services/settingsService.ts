import { getServerSnapshot } from '@/lib/serverData';
import type { StoreSettings } from '@/types';

/** Storefront settings as configured on the server (read-only on the client). */
export const settingsService = {
  get(): StoreSettings {
    return getServerSnapshot().settings;
  },
};
