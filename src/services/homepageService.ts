import { MOCK_HOMEPAGE_CONFIG } from '@/data/mockHomepage';
import type { HomepageConfig } from '@/types';
import { initializeStorageKey, STORAGE_KEYS, writeToStorage } from '@/utils/storage';

export interface HomepageService {
  getConfig(): HomepageConfig;
  saveConfig(config: HomepageConfig): HomepageConfig;
  resetDefaults(): HomepageConfig;
}

export const homepageService: HomepageService = {
  getConfig() {
    return initializeStorageKey<HomepageConfig>(STORAGE_KEYS.HOMEPAGE, MOCK_HOMEPAGE_CONFIG);
  },

  saveConfig(config) {
    writeToStorage(STORAGE_KEYS.HOMEPAGE, config);
    return config;
  },

  resetDefaults() {
    writeToStorage(STORAGE_KEYS.HOMEPAGE, MOCK_HOMEPAGE_CONFIG);
    return MOCK_HOMEPAGE_CONFIG;
  },
};
