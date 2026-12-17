import { MOCK_ORDERS } from '@/data/mockOrders';
import type { Order, OrderStatus } from '@/types';
import { initializeStorageKey, STORAGE_KEYS, writeToStorage } from '@/utils/storage';

export interface OrderService {
  getAll(): Order[];
  getByCustomerEmail(email: string): Order[];
  create(input: Omit<Order, 'id' | 'orderNumber' | 'createdAt' | 'updatedAt'>): Order;
  updateStatus(id: string, status: OrderStatus): Order | null;
}

export const orderService: OrderService = {
  getAll() {
    return initializeStorageKey<Order[]>(STORAGE_KEYS.ORDERS, MOCK_ORDERS);
  },

  getByCustomerEmail(email) {
    return this.getAll().filter((o) => o.customerEmail.toLowerCase() === email.toLowerCase());
  },

  create(input) {
    const orders = this.getAll();
    const now = new Date().toISOString();
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const created: Order = {
      ...input,
      id: `ord-${Date.now()}`,
      orderNumber: `MB-2026-${randomNum}`,
      createdAt: now,
      updatedAt: now,
    };
    writeToStorage(STORAGE_KEYS.ORDERS, [created, ...orders]);
    return created;
  },

  updateStatus(id, status) {
    const orders = this.getAll();
    let updated: Order | null = null;
    const next = orders.map((order) => {
      if (order.id !== id) return order;
      updated = {
        ...order,
        status,
        updatedAt: new Date().toISOString(),
      };
      return updated;
    });
    if (updated) {
      writeToStorage(STORAGE_KEYS.ORDERS, next);
    }
    return updated;
  },
};
