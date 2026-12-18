import type { OrderStatus } from '@/types';

export const ORDER_STATUSES: OrderStatus[] = ['Pending', 'Processing', 'Dispatched', 'Delivered', 'Cancelled'];

export function orderStatusBadge(status: string): 'emerald' | 'burgundy' | 'gold' | 'neutral' {
  switch (status) {
    case 'Delivered':
      return 'emerald';
    case 'Cancelled':
      return 'burgundy';
    case 'Processing':
    case 'Dispatched':
      return 'gold';
    default:
      return 'neutral';
  }
}

export function paymentLabel(status: string): string {
  if (status === 'paid') return 'Paid';
  if (status === 'legacy') return 'Imported';
  return 'Unpaid';
}
