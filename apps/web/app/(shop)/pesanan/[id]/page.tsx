'use client';

import type { Order } from '@mvp/shared';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { OrderView } from '../../../../components/order/order-view';
import { api } from '../../../../lib/api';
import { authClient } from '../../../../lib/auth-client';
import { useOrder } from '../../../../lib/use-order';
import '../../../../styles/pages/order.css';

// One Order of the visitor's, by id. A Customer comes from "Pesanan saya", a Guest from the payment page or an email link.
export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const session = authClient.useSession();
  const guest = !session.data || session.data.user.isAnonymous;
  const { order, state, reload } = useOrder(id);

  if (state === 'ready' && order) {
    return (
      <OrderView
        order={order}
        back={guest ? { href: '/cek-pesanan', label: 'Cek pesanan' } : { href: '/akun?tab=pesanan', label: 'Pesanan saya' }}
        onReceived={async () => {
          await api<Order>(`/orders/${id}/received`, 'POST');
          await reload();
        }}
      />
    );
  }
  return (
    <div className="pg-order">
      <main className="wrap od" aria-busy={state === 'loading'}>
        <div className="full">
          {state === 'missing' ? (
            <>
              <h1 style={{ fontSize: 'var(--text-h1)' }}>Pesanan tidak ketemu.</h1>
              <p className="muted">Pesanan ini tidak ada di akun atau sesi ini. Masuk ke akunmu, atau cek pesanan pakai nomor pesanan dan email.</p>
              <div style={{ display: 'flex', gap: 'var(--space-md)', flexWrap: 'wrap' }}>
                <Link className="btn btn-primary" href={`/masuk?next=/pesanan/${id}`} style={{ textDecoration: 'none' }}>
                  Masuk
                </Link>
                <Link className="btn btn-secondary" href="/cek-pesanan">
                  Cek pesanan
                </Link>
              </div>
            </>
          ) : (
            <>
              <div className="skel" style={{ width: '40%', height: 40 }} />
              <div className="skel" style={{ width: '25%', marginTop: 'var(--space-md)' }} />
            </>
          )}
        </div>
      </main>
    </div>
  );
}
