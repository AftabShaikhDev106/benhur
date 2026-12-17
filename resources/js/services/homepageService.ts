import { getServerSnapshot } from '@/lib/serverData';
import type { HomepageConfig } from '@/types';

/** Homepage CMS document as stored on the server (read-only on the client). */
export const homepageService = {
  getConfig(): HomepageConfig {
    return getServerSnapshot().homepage;
  },
};
