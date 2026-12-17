import type { Customer, Order, SavedAddress, ShippingAddress } from '@/types';
import { readFromStorage, STORAGE_KEYS, writeToStorage } from '@/utils/storage';
import { customerService } from './customerService';
import { orderService } from './orderService';

type AddressBookMap = Record<string, SavedAddress[]>;

function readAddressBook(): AddressBookMap {
  return readFromStorage<AddressBookMap>(STORAGE_KEYS.ACCOUNT_ADDRESSES, {});
}

function writeAddressBook(map: AddressBookMap): void {
  writeToStorage(STORAGE_KEYS.ACCOUNT_ADDRESSES, map);
}

export const accountService = {
  getCustomerProfile(customerId: string, fallbackEmail?: string): Customer | undefined {
    const all = customerService.getAll();
    return (
      all.find((c) => c.id === customerId) ??
      (fallbackEmail
        ? all.find((c) => c.email.toLowerCase() === fallbackEmail.toLowerCase())
        : undefined)
    );
  },

  updateCustomerProfile(
    customerId: string,
    patch: {
      firstName: string;
      lastName: string;
      email: string;
      phone?: string;
      dateOfBirth?: string;
      preferredLanguage?: Customer['preferredLanguage'];
    },
  ): Customer {
    const existing = customerService.getById(customerId);
    const updated: Customer = existing
      ? {
          ...existing,
          ...patch,
        }
      : {
          id: customerId,
          firstName: patch.firstName,
          lastName: patch.lastName,
          email: patch.email,
          phone: patch.phone,
          dateOfBirth: patch.dateOfBirth,
          preferredLanguage: patch.preferredLanguage ?? 'English',
          tier: 'Private Client',
          totalOrders: 0,
          totalSpent: 0,
          createdAt: new Date().toISOString(),
        };

    return customerService.upsert(updated);
  },

  getCustomerOrders(customerId: string, email: string): Order[] {
    const normalizedEmail = email.trim().toLowerCase();
    return orderService
      .getAll()
      .filter(
        (order) =>
          order.customerId === customerId ||
          order.customerEmail.toLowerCase() === normalizedEmail,
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  getCustomerOrderById(customerId: string, email: string, orderIdOrNumber: string): Order | undefined {
    const orders = this.getCustomerOrders(customerId, email);
    return orders.find((o) => o.id === orderIdOrNumber || o.orderNumber === orderIdOrNumber);
  },

  getAddresses(customerId: string): SavedAddress[] {
    const map = readAddressBook();
    if (Array.isArray(map[customerId])) {
      return map[customerId];
    }

    const customer = customerService.getById(customerId);
    if (customer?.defaultAddress) {
      const seeded: SavedAddress[] = [
        {
          ...customer.defaultAddress,
          id: `addr-${customerId}-default`,
          isDefault: true,
        },
      ];
      writeAddressBook({ ...map, [customerId]: seeded });
      return seeded;
    }

    return [];
  },

  saveAddress(
    customerId: string,
    input: Omit<SavedAddress, 'id'>,
    editingId?: string,
  ): SavedAddress[] {
    const current = this.getAddresses(customerId);
    const isFirst = current.length === 0;
    const shouldBeDefault = input.isDefault || isFirst;

    let next: SavedAddress[];
    if (editingId) {
      next = current.map((addr) => {
        if (addr.id === editingId) {
          return { ...input, id: editingId, isDefault: shouldBeDefault };
        }
        return shouldBeDefault ? { ...addr, isDefault: false } : addr;
      });
    } else {
      const created: SavedAddress = {
        ...input,
        id: `addr-${Date.now()}`,
        isDefault: shouldBeDefault,
      };
      next = [
        created,
        ...current.map((addr) => (shouldBeDefault ? { ...addr, isDefault: false } : addr)),
      ];
    }

    // Ensure at least one default if list is non-empty
    if (next.length > 0 && !next.some((a) => a.isDefault)) {
      next[0] = { ...next[0], isDefault: true };
    }

    const map = readAddressBook();
    writeAddressBook({ ...map, [customerId]: next });
    this.syncDefaultAddressToCustomer(customerId, next);
    return next;
  },

  removeAddress(customerId: string, addressId: string): SavedAddress[] {
    const current = this.getAddresses(customerId);
    const next = current.filter((a) => a.id !== addressId);
    if (next.length > 0 && !next.some((a) => a.isDefault)) {
      next[0] = { ...next[0], isDefault: true };
    }
    const map = readAddressBook();
    writeAddressBook({ ...map, [customerId]: next });
    this.syncDefaultAddressToCustomer(customerId, next);
    return next;
  },

  setDefaultAddress(customerId: string, addressId: string): SavedAddress[] {
    const current = this.getAddresses(customerId);
    const next = current.map((a) => ({ ...a, isDefault: a.id === addressId }));
    const map = readAddressBook();
    writeAddressBook({ ...map, [customerId]: next });
    this.syncDefaultAddressToCustomer(customerId, next);
    return next;
  },

  syncDefaultAddressToCustomer(customerId: string, addresses: SavedAddress[]): void {
    const customer = customerService.getById(customerId);
    if (!customer) return;
    const defaultAddr = addresses.find((a) => a.isDefault) ?? addresses[0];
    const cleanAddress: ShippingAddress | undefined = defaultAddr
      ? {
          fullName: defaultAddr.fullName,
          line1: defaultAddr.line1,
          line2: defaultAddr.line2,
          city: defaultAddr.city,
          state: defaultAddr.state,
          postalCode: defaultAddr.postalCode,
          country: defaultAddr.country,
          phone: defaultAddr.phone,
        }
      : undefined;
    customerService.upsert({ ...customer, defaultAddress: cleanAddress });
  },
};
