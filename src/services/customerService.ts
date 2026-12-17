import { MOCK_CUSTOMERS } from '@/data/mockCustomers';
import type { Customer } from '@/types';
import { initializeStorageKey, STORAGE_KEYS, writeToStorage } from '@/utils/storage';

export const customerService = {
  getAll(): Customer[] {
    return initializeStorageKey<Customer[]>(STORAGE_KEYS.CUSTOMERS, MOCK_CUSTOMERS);
  },

  getById(id: string): Customer | undefined {
    return this.getAll().find((c) => c.id === id);
  },

  upsert(customer: Customer): Customer {
    const customers = this.getAll();
    const exists = customers.some((c) => c.id === customer.id || c.email === customer.email);
    const next = exists
      ? customers.map((c) => (c.id === customer.id || c.email === customer.email ? { ...c, ...customer } : c))
      : [customer, ...customers];
    writeToStorage(STORAGE_KEYS.CUSTOMERS, next);
    return customer;
  },
};
