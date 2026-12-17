const STORAGE_PREFIX = 'maison_benhur_v2_';

export const STORAGE_KEYS = {
  PRODUCTS: `${STORAGE_PREFIX}products`,
  COLLECTIONS: `${STORAGE_PREFIX}collections`,
  HOMEPAGE: `${STORAGE_PREFIX}homepage`,
  ORDERS: `${STORAGE_PREFIX}orders`,
  CUSTOMERS: `${STORAGE_PREFIX}customers`,
  SETTINGS: `${STORAGE_PREFIX}settings`,
  CART: `${STORAGE_PREFIX}cart`,
  WISHLIST: `${STORAGE_PREFIX}wishlist`,
  AUTH: `${STORAGE_PREFIX}auth`,
  REGISTERED_USERS: `${STORAGE_PREFIX}registered_users`,
  ACCOUNT_ADDRESSES: `${STORAGE_PREFIX}account_addresses`,
  NEWSLETTER: `${STORAGE_PREFIX}newsletter_subscribers`,
} as const;

export function readFromStorage<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return fallback;
    }
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeToStorage<T>(key: string, value: T): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return false;
    }
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeFromStorage(key: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage removal errors in restricted browser contexts
  }
}

export function initializeStorageKey<T>(key: string, defaultValue: T): T {
  const existing = readFromStorage<T | null>(key, null);
  if (existing !== null) {
    return existing;
  }
  writeToStorage(key, defaultValue);
  return defaultValue;
}
