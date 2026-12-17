import { create } from 'zustand';
import { homepageService } from '@/services/homepageService';
import type { HomepageConfig, HomepageSectionConfig } from '@/types';

interface HomepageState {
  config: HomepageConfig;
  updateConfig: (next: HomepageConfig) => void;
  updateSectionOrder: (sections: HomepageSectionConfig[]) => void;
  toggleSection: (id: HomepageSectionConfig['id']) => void;
  resetHomepage: () => void;
}

export const useHomepageStore = create<HomepageState>((set, get) => ({
  config: homepageService.getConfig(),

  updateConfig: (next) => {
    const saved = homepageService.saveConfig(next);
    set({ config: saved });
  },

  updateSectionOrder: (sections) => {
    const current = get().config;
    const normalized = sections.map((section, idx) => ({
      ...section,
      order: idx + 1,
    }));
    const saved = homepageService.saveConfig({
      ...current,
      sections: normalized,
    });
    set({ config: saved });
  },

  toggleSection: (id) => {
    const current = get().config;
    const updatedSections = current.sections.map((section) =>
      section.id === id ? { ...section, enabled: !section.enabled } : section,
    );
    const saved = homepageService.saveConfig({
      ...current,
      sections: updatedSections,
    });
    set({ config: saved });
  },

  resetHomepage: () => {
    const defaults = homepageService.resetDefaults();
    set({ config: defaults });
  },
}));
