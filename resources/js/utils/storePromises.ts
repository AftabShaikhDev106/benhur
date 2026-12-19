import type { StoreSettings } from '@/types';
import { formatPrice } from '@/utils/format';

/**
 * Customer-facing service lines, derived ONLY from configured storefront
 * settings (PRE_LAUNCH_AUDIT E3). Anything a setting does not control
 * (courier brand/city, sample size, whether wrapping is free) is not promised.
 */

/** "Complimentary delivery above ₹15,000" — mirrors App\Services\Pricing. */
export function deliveryLine(settings: StoreSettings): string {
  if (settings.standardShippingFee <= 0) return 'Complimentary delivery';
  return `Complimentary delivery above ${formatPrice(settings.complimentaryShippingThreshold, settings.currency)}`;
}

/** "2 complimentary discovery vials", or null when the boutique offers none. */
export function samplesLine(settings: StoreSettings): string | null {
  const n = Math.max(0, Math.floor(settings.complimentarySamplesCount || 0));
  if (n === 0) return null;
  return `${n} complimentary discovery ${n === 1 ? 'vial' : 'vials'}`;
}

/** Mentions gift wrapping only when it is enabled; makes no price claim. */
export function giftWrapLine(settings: StoreSettings): string | null {
  return settings.giftWrappingEnabled ? 'signature gift wrapping available' : null;
}

/** Joins the optional extras: "2 complimentary discovery vials · signature gift wrapping available". */
export function extrasLine(settings: StoreSettings): string | null {
  const parts = [samplesLine(settings), giftWrapLine(settings)].filter(Boolean) as string[];
  if (parts.length === 0) return null;
  const text = parts.join(' · ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}
