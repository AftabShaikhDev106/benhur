import { create } from 'zustand';
import { authService, type AuthResult } from '@/services/authService';
import type { UserSession } from '@/types';

interface AuthState {
  session: UserSession | null;
  loginCustomer: (identifier: string, password: string) => AuthResult;
  loginDemoCustomer: () => AuthResult;
  loginDemoAdmin: () => AuthResult;
  registerCustomer: (input: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    password: string;
  }) => AuthResult;
  updateProfile: (patch: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  }) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: authService.getSession(),

  loginCustomer: (identifier, password) => {
    const result = authService.loginCustomer(identifier, password);
    if (result.success && result.session) {
      set({ session: result.session });
    }
    return result;
  },

  loginDemoCustomer: () => {
    const result = authService.loginDemoCustomer();
    if (result.success && result.session) {
      set({ session: result.session });
    }
    return result;
  },

  loginDemoAdmin: () => {
    const result = authService.loginDemoAdmin();
    if (result.success && result.session) {
      set({ session: result.session });
    }
    return result;
  },

  registerCustomer: (input) => {
    const result = authService.registerCustomer(input);
    if (result.success && result.session) {
      set({ session: result.session });
    }
    return result;
  },

  updateProfile: (patch) => {
    const updated = authService.updateProfile(patch);
    if (updated) {
      set({ session: updated });
    }
  },

  logout: () => {
    authService.logout();
    set({ session: null });
  },
}));
