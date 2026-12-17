import type { StoreSettings } from '@/types';
import { DEFAULT_CURRENCY } from '@/utils/currency';

export const MOCK_SETTINGS: StoreSettings = {
  brandName: 'Maison Benhur',
  tagline: 'Haute Parfumerie · Paris & Grasse',
  contactEmail: 'concierge@maisonbenhur.example',
  conciergePhone: '+91 22 6128 1924',
  currency: DEFAULT_CURRENCY,
  complimentaryShippingThreshold: 15000,
  standardShippingFee: 450,
  complimentarySamplesCount: 2,
  lowStockThreshold: 10,
  giftWrappingEnabled: true,
};
