import { usePage } from '@inertiajs/react';
import { useLayoutEffect } from 'react';
import { useAuthStore } from '@/stores/authStore';
import type { SharedProps } from '@/types/inertia';

/**
 * Copies authoritative server state from shared Inertia props into the
 * client stores that existing components read. Runs before paint on every visit.
 */
export function ServerStateSync() {
  const { auth } = usePage<SharedProps>().props;
  const setSession = useAuthStore((s) => s.setSession);

  useLayoutEffect(() => {
    setSession(auth.user);
  }, [auth.user, setSession]);

  return null;
}

/** Synchronous first-render hydration so guarded UI never flashes a signed-out state. */
export function hydrateFromInitialPage(props: SharedProps) {
  useAuthStore.setState({ session: props.auth.user });
}
