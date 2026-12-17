import type { Customer, UserSession } from '@/types';
import { readFromStorage, removeFromStorage, STORAGE_KEYS, writeToStorage } from '@/utils/storage';
import { customerService } from './customerService';

interface StoredRegisteredUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
}

const DEMO_CUSTOMER_SESSION: UserSession = {
  id: 'cust-01',
  firstName: 'Camille',
  lastName: 'Laurent',
  email: 'camille.laurent@example.com',
  phone: '+91 98201 55148',
  role: 'customer',
  tier: 'Collector',
  isAuthenticated: true,
};

const DEMO_ADMIN_SESSION: UserSession = {
  id: 'admin-01',
  firstName: 'Henri',
  lastName: 'Benhur',
  email: 'atelier-admin@maisonbenhur.example',
  role: 'admin',
  isAuthenticated: true,
};

export interface AuthResult {
  success: boolean;
  session?: UserSession;
  error?: string;
}

function normalizePhoneDigits(value: string): string {
  return value.replace(/[^0-9]/g, '');
}

export const authService = {
  getSession(): UserSession | null {
    return readFromStorage<UserSession | null>(STORAGE_KEYS.AUTH, null);
  },

  /**
   * Simulated frontend-only login supporting email or phone lookup.
   * Passwords are never persisted or verified on a server.
   */
  loginCustomer(identifier: string, _password: string): AuthResult {
    const trimmed = identifier.trim();
    if (!trimmed) {
      return { success: false, error: 'Please enter your email address or phone number.' };
    }

    const normalizedEmail = trimmed.toLowerCase();
    const normalizedPhone = normalizePhoneDigits(trimmed);
    const isEmailInput = trimmed.includes('@');

    const registered = readFromStorage<StoredRegisteredUser[]>(STORAGE_KEYS.REGISTERED_USERS, []);
    const matchedRegistered = registered.find((u) =>
      isEmailInput
        ? u.email.toLowerCase() === normalizedEmail
        : Boolean(normalizedPhone && u.phone && normalizePhoneDigits(u.phone) === normalizedPhone),
    );

    if (matchedRegistered) {
      const session: UserSession = {
        id: matchedRegistered.id,
        firstName: matchedRegistered.firstName,
        lastName: matchedRegistered.lastName,
        email: matchedRegistered.email,
        phone: matchedRegistered.phone,
        role: 'customer',
        tier: 'Private Client',
        isAuthenticated: true,
      };
      writeToStorage(STORAGE_KEYS.AUTH, session);
      return { success: true, session };
    }

    const matchedCustomer = customerService.getAll().find((c) =>
      isEmailInput
        ? c.email.toLowerCase() === normalizedEmail
        : Boolean(normalizedPhone && c.phone && normalizePhoneDigits(c.phone) === normalizedPhone),
    );

    const session: UserSession = matchedCustomer
      ? {
          id: matchedCustomer.id,
          firstName: matchedCustomer.firstName,
          lastName: matchedCustomer.lastName,
          email: matchedCustomer.email,
          phone: matchedCustomer.phone,
          role: 'customer',
          tier: matchedCustomer.tier,
          isAuthenticated: true,
        }
      : {
          ...DEMO_CUSTOMER_SESSION,
          email: isEmailInput ? normalizedEmail : DEMO_CUSTOMER_SESSION.email,
          phone: !isEmailInput ? trimmed : DEMO_CUSTOMER_SESSION.phone,
        };

    writeToStorage(STORAGE_KEYS.AUTH, session);
    return { success: true, session };
  },

  loginDemoCustomer(): AuthResult {
    writeToStorage(STORAGE_KEYS.AUTH, DEMO_CUSTOMER_SESSION);
    return { success: true, session: DEMO_CUSTOMER_SESSION };
  },

  loginDemoAdmin(): AuthResult {
    writeToStorage(STORAGE_KEYS.AUTH, DEMO_ADMIN_SESSION);
    return { success: true, session: DEMO_ADMIN_SESSION };
  },

  /**
   * Simulated frontend-only registration. Passwords are intentionally excluded from storage.
   */
  registerCustomer(input: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    password: string;
  }): AuthResult {
    const normalizedEmail = input.email.trim().toLowerCase();
    const cleanPhone = input.phone?.trim() || undefined;
    const registered = readFromStorage<StoredRegisteredUser[]>(STORAGE_KEYS.REGISTERED_USERS, []);

    const newUser: StoredRegisteredUser = {
      id: `cust-${Date.now()}`,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      email: normalizedEmail,
      phone: cleanPhone,
    };

    writeToStorage(STORAGE_KEYS.REGISTERED_USERS, [
      newUser,
      ...registered.filter((u) => u.email.toLowerCase() !== normalizedEmail),
    ]);

    const newCustomer: Customer = {
      id: newUser.id,
      firstName: newUser.firstName,
      lastName: newUser.lastName,
      email: newUser.email,
      phone: cleanPhone,
      preferredLanguage: 'English',
      tier: 'Private Client',
      totalOrders: 0,
      totalSpent: 0,
      createdAt: new Date().toISOString(),
    };
    customerService.upsert(newCustomer);

    const session: UserSession = {
      id: newUser.id,
      firstName: newUser.firstName,
      lastName: newUser.lastName,
      email: newUser.email,
      phone: cleanPhone,
      role: 'customer',
      tier: 'Private Client',
      isAuthenticated: true,
    };
    writeToStorage(STORAGE_KEYS.AUTH, session);
    return { success: true, session };
  },

  updateProfile(patch: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
  }): UserSession | null {
    const current = this.getSession();
    if (!current) return null;
    const updated: UserSession = {
      ...current,
      firstName: patch.firstName,
      lastName: patch.lastName,
      email: patch.email,
      phone: patch.phone,
    };
    writeToStorage(STORAGE_KEYS.AUTH, updated);
    return updated;
  },

  logout(): void {
    removeFromStorage(STORAGE_KEYS.AUTH);
  },
};
