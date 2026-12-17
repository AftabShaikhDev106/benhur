import { usePage } from '@inertiajs/react';
import { useLayoutEffect } from 'react';
import { setServerSnapshot } from '@/lib/serverData';
import { useAuthStore } from '@/stores/authStore';
import { useHomepageStore } from '@/stores/homepageStore';
import { useProductStore } from '@/stores/productStore';
import type { SharedProps } from '@/types/inertia';

function applySharedProps(props: SharedProps) {
  setServerSnapshot(props);
  useAuthStore.setState({ session: props.auth.user });
  useProductStore.setState({
    products: props.catalog.products,
    collections: props.catalog.collections,
  });
  useHomepageStore.setState({ config: props.homepage });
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

  return null;
}

/** Synchronous hydration from the initial page, before the first render. */
export function hydrateFromInitialPage(props: SharedProps) {
  applySharedProps(props);
}
