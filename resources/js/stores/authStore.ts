import { router } from '@inertiajs/react';
import { create } from 'zustand';
import type { UserSession } from '@/types';

/**
 * Mirror of the authenticated Laravel session (shared Inertia prop `auth.user`).
 * The server is the only authority: this store is hydrated by <ServerStateSync />
 * on every visit and its actions call Laravel endpoints.
 */
interface AuthState {
  session: UserSession | null;
  setSession: (session: UserSession | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  setSession: (session) => set({ session }),
  logout: () => {
    router.post('/logout');
  },
}));
