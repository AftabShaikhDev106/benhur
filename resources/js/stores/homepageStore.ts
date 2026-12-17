import { create } from 'zustand';
import type { HomepageConfig } from '@/types';

/** Mirror of the server homepage document, hydrated by <ServerStateSync />. */
interface HomepageState {
  config: HomepageConfig;
  setConfig: (config: HomepageConfig) => void;
}

export const useHomepageStore = create<HomepageState>((set) => ({
  config: {} as HomepageConfig, // replaced synchronously before first render
  setConfig: (config) => set({ config }),
}));
