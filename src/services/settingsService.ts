import { MOCK_SETTINGS } from '@/data/mockSettings';
import type { StoreSettings } from '@/types';
import { initializeStorageKey, STORAGE_KEYS, writeToStorage } from '@/utils/storage';

export const settingsService = {
  get(): StoreSettings {
    return initializeStorageKey<StoreSettings>(STORAGE_KEYS.SETTINGS, MOCK_SETTINGS);
  },

  save(next: StoreSettings): StoreSettings {
    writeToStorage(STORAGE_KEYS.SETTINGS, next);
    return next;
  },

  resetDefaults(): StoreSettings {
    writeToStorage(STORAGE_KEYS.SETTINGS, MOCK_SETTINGS);
    return MOCK_SETTINGS;
  },
};
