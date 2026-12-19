import { usePage } from '@inertiajs/react';
import { useEffect, useLayoutEffect } from 'react';
import { importLegacyBagAndWishlist } from '@/lib/legacyStorageImport';
import { setServerSnapshot } from '@/lib/serverData';
import { useAuthStore } from '@/stores/authStore';
import { useCartStore } from '@/stores/cartStore';
import { useHomepageStore } from '@/stores/homepageStore';
import { useProductStore } from '@/stores/productStore';
import { useWishlistStore } from '@/stores/wishlistStore';
import { catalogOf, type SharedProps } from '@/types/inertia';

function applySharedProps(props: SharedProps) {
  setServerSnapshot(props);
  useAuthStore.setState({ session: props.auth.user });
  const catalog = catalogOf(props);
  useProductStore.setState({ products: catalog.products, collections: catalog.collections });
  useHomepageStore.setState({ config: props.homepage });
  useCartStore.getState().setSummary(props.cart);
  useWishlistStore.getState().setProductIds(props.wishlist);
}

/**
 * Copies authoritative server state from shared Inertia props into the
 * client stores/services that existing components read. Runs before paint on
 * every visit, so the UI never renders stale catalogue or session data.
 */
export function ServerStateSync() {
  const props = usePage<SharedProps>().props;

  useLayoutEffect(() => {
    applySharedProps(props);
  }, [props]);

  // Hand any Phase 1 browser-stored bag/wishlist to Laravel once.
  useEffect(() => {
    void importLegacyBagAndWishlist();
  }, []);

  return null;
}

/** Synchronous hydration from the initial page, before the first render. */
export function hydrateFromInitialPage(props: SharedProps) {
  applySharedProps(props);
}
