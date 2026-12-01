import type { Order } from '@mvp/shared';
import { api } from './api';

// "Beli lagi" / "Coba lagi": puts an Order's items back in the Cart. An item that is gone or out of stock is skipped.
// Answers how many were added.
export async function reorder(order: Pick<Order, 'items'>) {
  let added = 0;
  for (const item of order.items) {
    const r = await api('/cart/items', 'POST', { variantId: item.variantId, quantity: Math.min(item.quantity, 99) });
    if (!r.error) added++;
  }
  return added;
}
