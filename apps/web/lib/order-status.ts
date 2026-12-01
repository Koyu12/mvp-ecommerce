import type { OrderStatus } from '@mvp/shared';

// The storefront groups the Order statuses the way the design's status tabs do: `paid` reads "Dikemas",
// `cancelled` and `expired` both read "Dibatalkan" (decision 17).
export type OrderGroup = 'unpaid' | 'packed' | 'shipped' | 'done' | 'cancelled';
export const GROUP: Record<OrderStatus, OrderGroup> = {
  pending_payment: 'unpaid',
  paid: 'packed',
  shipped: 'shipped',
  completed: 'done',
  cancelled: 'cancelled',
  expired: 'cancelled',
};
export const GROUPS: Record<OrderGroup, { label: string; icon: string; cls: string }> = {
  unpaid: { label: 'Belum bayar', icon: 'clock', cls: '' },
  packed: { label: 'Dikemas', icon: 'package', cls: '' },
  shipped: { label: 'Dikirim', icon: 'truck', cls: '' },
  done: { label: 'Selesai', icon: 'circle-check', cls: 'done' },
  cancelled: { label: 'Dibatalkan', icon: 'circle-x', cls: 'muted-s' },
};
// What the payment kind is called on screen.
export const METHOD_LABEL = { qris: 'QRIS', ewallet: 'E-wallet', va: 'Virtual Account', card: 'Kartu' } as const;
