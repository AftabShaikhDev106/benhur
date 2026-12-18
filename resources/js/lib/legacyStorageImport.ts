import { router } from '@inertiajs/react';
import { readFromStorage, STORAGE_KEYS } from '@/utils/storage';

interface LegacyCartLine {
  variantId?: unknown;
  quantity?: unknown;
}

let attempted = false;

function xsrfToken(): string {
  const match = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

async function post(url: string, body: unknown): Promise<void> {
  const response = await fetch(url, {
    method: 'POST',
    credentials: 'same-origin',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/html, application/json',
      'X-Requested-With': 'XMLHttpRequest',
      'X-XSRF-TOKEN': xsrfToken(),
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Import failed: ${response.status}`);
}

/**
 * One-time hand-over of a Phase 1 bag/wishlist kept in this browser's
 * localStorage. Only variant/product references and quantities are sent;
 * Laravel re-validates them against the live catalogue (legacy ids map via
 * `legacy_id`) and ignores any stored price. Keys are removed afterwards so it
 * never runs twice.
 *
 * Sent as plain requests rather than Inertia visits: a visit can be cancelled
 * by an early click after the server already applied it, and re-sending a bag
 * import would add the quantities twice.
 */
export async function importLegacyBagAndWishlist(): Promise<void> {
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

  const forget = (...keys: string[]) => {
    try {
      keys.forEach((key) => window.localStorage.removeItem(key));
    } catch {
      /* storage unavailable: nothing to clean up */
    }
  };

  if (items.length === 0 && productIds.length === 0) {
    forget(STORAGE_KEYS.CART, STORAGE_KEYS.WISHLIST);
    return;
  }

  // Each key is dropped as soon as its own import succeeds, so a retry on the
  // next page load never re-sends a bag that was already imported.
  try {
    if (items.length > 0) await post('/cart/import', { items });
    forget(STORAGE_KEYS.CART);
    if (productIds.length > 0) await post('/wishlist/import', { productIds });
    forget(STORAGE_KEYS.WISHLIST);
  } catch {
    return; // remaining key is retried on the next page load
  }
  // `async` so this refresh never cancels a navigation the visitor started.
  router.reload({ only: ['cart', 'wishlist'], async: true });
}
