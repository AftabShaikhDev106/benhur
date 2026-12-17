import { router } from '@inertiajs/react';
import { readFromStorage, STORAGE_KEYS } from '@/utils/storage';

interface LegacyCartLine {
  variantId?: unknown;
  quantity?: unknown;
}

let attempted = false;

/**
 * One-time hand-over of a Phase 1 bag/wishlist kept in this browser's
 * localStorage. Only variant/product references and quantities are sent;
 * Laravel re-validates them against the live catalogue (legacy ids map via
 * `legacy_id`) and ignores any stored price. Keys are removed afterwards so it
 * never runs twice.
 */
export function importLegacyBagAndWishlist(): void {
  if (attempted || typeof window === 'undefined') return;
  attempted = true;

  let cart: LegacyCartLine[] = [];
  let wishlist: unknown[] = [];
  try {
    cart = readFromStorage<LegacyCartLine[]>(STORAGE_KEYS.CART, []);
    wishlist = readFromStorage<unknown[]>(STORAGE_KEYS.WISHLIST, []);
  } catch {
    return;
  }

  const items = (Array.isArray(cart) ? cart : [])
    .filter((l) => (typeof l?.variantId === 'string' || typeof l?.variantId === 'number') && Number(l.quantity) > 0)
    .slice(0, 50)
    .map((l) => ({ variantId: String(l.variantId), quantity: Math.min(99, Math.floor(Number(l.quantity))) }));
  const productIds = (Array.isArray(wishlist) ? wishlist : [])
    .filter((id): id is string | number => typeof id === 'string' || typeof id === 'number')
    .slice(0, 200)
    .map(String);

  const forget = () => {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.CART);
      window.localStorage.removeItem(STORAGE_KEYS.WISHLIST);
    } catch {
      /* storage unavailable: nothing to clean up */
    }
  };

  if (items.length === 0 && productIds.length === 0) {
    forget();
    return;
  }

  const visit = { preserveScroll: true, preserveState: true } as const;
  const importWishlist = () => {
    if (productIds.length === 0) return forget();
    router.post('/wishlist/import', { productIds }, { ...visit, onSuccess: forget });
  };
  if (items.length > 0) {
    router.post('/cart/import', { items }, { ...visit, onSuccess: importWishlist });
  } else {
    importWishlist();
  }
}
