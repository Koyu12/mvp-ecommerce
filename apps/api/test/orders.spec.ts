import { randomUUID } from 'node:crypto';
import { formatOrderNumber, MAX_CART_QUANTITY, orderTotal, PAYMENT_WINDOW_MS } from '@mvp/shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { seedAdmin } from '../src/auth/seed';
import { PrismaService } from '../src/infra/prisma.service';
import { COMPLETION_WINDOW_MS, OrderCompletionProcessor } from '../src/jobs/order-completion.processor';
import { OrderExpiryProcessor } from '../src/jobs/order-expiry.processor';
import { OrdersService } from '../src/orders/orders.service';
import { notificationSignature } from '../src/payments/midtrans';
import { FakeGoogle } from './fakes';
import { createTestApp, TestApp } from './test-app';

const ORIGIN = 'http://localhost:3000';
const PASSWORD = 'correct-horse-battery';

describe('Order total', () => {
  it('is the sum of unit price times quantity plus the Shipping fee', () => {
    expect(orderTotal([{ unitPrice: 100_000, quantity: 3 }, { unitPrice: 120_000, quantity: 1 }], 15_000)).toBe(435_000);
    expect(orderTotal([], 15_000)).toBe(15_000);
  });
});

describe('Order number', () => {
  it('is RK-YYMMDD-NNNN on the Jakarta date, padded to four digits', () => {
    expect(formatOrderNumber(new Date('2026-11-25T03:00:00Z'), 1)).toBe('RK-261125-0001');
    // 18:00 UTC is already the next day in Jakarta (UTC+7).
    expect(formatOrderNumber(new Date('2026-11-25T18:00:00Z'), 42)).toBe('RK-261126-0042');
    expect(formatOrderNumber(new Date('2026-11-25T03:00:00Z'), 12345)).toBe('RK-261125-12345');
  });
});

describe('Checkout and Orders', () => {
  let t: TestApp;
  let prisma: PrismaService;
  const google = new FakeGoogle();

  beforeAll(async () => {
    vi.stubGlobal('fetch', google.wrap(globalThis.fetch));
    t = await createTestApp();
    prisma = t.app.get(PrismaService);
  });
  afterAll(async () => {
    await t.close();
    vi.unstubAllGlobals();
  });

  const ADDRESS = {
    recipientName: 'Ann',
    phone: '0812',
    line1: 'Jl. Merdeka 1',
    district: 'Menteng',
    city: 'Jakarta',
    region: 'DKI Jakarta',
    postalCode: '10110',
    note: 'Leave with the guard',
  };

  // A verified, signed-in Customer with one saved Address.
  const customer = async () => {
    const email = `${randomUUID()}@example.com`;
    const ip = `10.6.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
    const a = request.agent(t.app.getHttpServer());
    const auth = (path: string, body: object) => a.post(`/api/auth${path}`).set('Origin', ORIGIN).set('X-Forwarded-For', ip).send(body);
    const { body } = await auth('/sign-up/email', { name: 'Ann Customer', email, password: PASSWORD }).expect(200);
    await prisma.user.update({ where: { id: body.user.id }, data: { emailVerified: true } });
    await auth('/sign-in/email', { email, password: PASSWORD }).expect(200);
    const { body: address } = await a.post('/api/addresses').send(ADDRESS).expect(201);
    const addToCart = (variantId: string, quantity: number) => a.post('/api/cart/items').send({ variantId, quantity }).expect(200);
    const checkout = (key: string | null = randomUUID(), body: object = { addressId: address.id, paymentMethod: 'qris' }) => {
      const req = a.post('/api/orders');
      return key === null ? req.send(body) : req.set('Idempotency-Key', key).send(body);
    };
    const mails = () => t.mailbox.sent.filter((m) => m.to === email && String(m.subject).startsWith('Order'));
    return { a, email, address, addToCart, checkout, mails };
  };

  // Fixtures go straight to the database; the Admin API that writes them is covered in catalog.spec.ts.
  const variant = async (opts: { productPrice?: number; price?: number | null; stock?: number; name?: string; image?: string; productImage?: string } = {}) => {
    const category = await prisma.category.create({ data: { name: `Cat ${randomUUID()}`, slug: randomUUID() } });
    const size = await prisma.optionType.create({ data: { name: `Size ${randomUUID()}`, values: { create: { value: 'M' } } }, include: { values: true } });
    const product = await prisma.product.create({
      data: { slug: randomUUID(), type: 'Tee',
        name: opts.name ?? 'Tee',
        description: 'A tee',
        categoryId: category.id,
        price: opts.productPrice ?? 100_000,
        images: opts.productImage ? [opts.productImage] : [],
        optionTypes: { connect: { id: size.id } },
        variants: {
          create: { sku: `SKU-${randomUUID()}`, stock: opts.stock ?? 10, price: opts.price ?? null, image: opts.image, optionValues: { connect: { id: size.values[0]!.id } } },
        },
      },
      include: { variants: true },
    });
    return product.variants[0]!;
  };
  // A signed-in Admin (Google, ADR 0004).
  const signInAdmin = async () => {
    const email = `${randomUUID()}@example.com`;
    await seedAdmin(prisma, email);
    const a = request.agent(t.app.getHttpServer());
    const ip = `10.8.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
    const start = await a.post('/api/auth/sign-in/social').set('Origin', ORIGIN).set('X-Forwarded-For', ip).send({ provider: 'google', callbackURL: '/' }).expect(200);
    const state = new URL(start.body.url).searchParams.get('state')!;
    await a.get(`/api/auth/callback/google?code=${google.codeFor({ sub: randomUUID(), email })}&state=${state}`).expect(302);
    return a;
  };
  const stockOf = async (id: string) => (await prisma.variant.findUniqueOrThrow({ where: { id } })).stock;
  const shippingFee = async () => (await prisma.storeSettings.findUniqueOrThrow({ where: { id: 1 } })).shippingFee;

  it('creates a pending Order from the Cart at database prices, reserves Stock and empties the Cart', async () => {
    const c = await customer();
    const tee = await variant({ productPrice: 100_000, stock: 5, name: 'Basic tee', image: 'https://img.test/tee-red.webp', productImage: 'https://img.test/tee.webp' });
    const xl = await variant({ productPrice: 100_000, price: 120_000, stock: 2, productImage: 'https://img.test/xl.webp' });
    await c.addToCart(tee.id, 3);
    await c.addToCart(xl.id, 1);
    const fee = await shippingFee();

    // Prices sent by the client are ignored.
    const { body: order } = await c
      .checkout(randomUUID(), { addressId: c.address.id, paymentMethod: 'qris', total: 1, shippingFee: 0, items: [{ variantId: tee.id, unitPrice: 1 }] })
      .expect(201);
    expect(order).toMatchObject({
      status: 'pending_payment',
      subtotal: 420_000,
      shippingFee: fee,
      total: 420_000 + fee,
      address: { ...ADDRESS, line2: null },
      paymentMethod: 'qris',
      paidAt: null,
      payBefore: new Date(Date.parse(order.createdAt) + PAYMENT_WINDOW_MS).toISOString(),
    });
    expect(order.number).toMatch(/^RK-\d{6}-\d{4,}$/);
    // The image is the Variant's, else the Product's main one, copied at checkout.
    expect(order.items).toEqual([
      { variantId: tee.id, productName: 'Basic tee', sku: tee.sku, options: ['M'], image: 'https://img.test/tee-red.webp', unitPrice: 100_000, quantity: 3, lineTotal: 300_000 },
      { variantId: xl.id, productName: 'Tee', sku: xl.sku, options: ['M'], image: 'https://img.test/xl.webp', unitPrice: 120_000, quantity: 1, lineTotal: 120_000 },
    ]);
    expect(await stockOf(tee.id)).toBe(2);
    expect(await stockOf(xl.id)).toBe(1);
    await c.a.get('/api/cart').expect(200).expect((r) => expect(r.body.items).toEqual([]));

    // Later Product, Address and fee edits don't change the Order.
    await prisma.product.update({ where: { id: tee.productId }, data: { name: 'Renamed', price: 1 } });
    await prisma.variant.update({ where: { id: xl.id }, data: { price: 2, sku: `NEW-${randomUUID()}` } });
    await c.a.patch(`/api/addresses/${c.address.id}`).send({ city: 'Bandung' }).expect(200);
    await prisma.storeSettings.update({ where: { id: 1 }, data: { shippingFee: fee + 1 } });
    try {
      await c.a.get(`/api/orders/${order.id}`).expect(200, order);
      await c.a.delete(`/api/addresses/${c.address.id}`).expect(204);
      await c.a.get(`/api/orders/${order.id}`).expect(200, order);
    } finally {
      await prisma.storeSettings.update({ where: { id: 1 }, data: { shippingFee: fee } });
    }

    await vi.waitFor(() => {
      expect(c.mails()).toHaveLength(1);
      expect(String(c.mails()[0]!.subject)).toContain(order.number);
      // A Customer's email links to their Order page.
      expect(String(c.mails()[0]!.text)).toContain(`/pesanan/${order.id}`);
    }, { timeout: 15_000 });
  });

  it('requires an Idempotency-Key', async () => {
    const c = await customer();
    const tee = await variant({ stock: 3 });
    await c.addToCart(tee.id, 1);
    await c.checkout(null).expect(400);
    await c.checkout('').expect(400);
    await c.checkout('x'.repeat(101)).expect(400);
    expect(await stockOf(tee.id)).toBe(3);
  });

  it('returns the same Order for a repeated key, sequential or concurrent, reserving Stock and emailing once', async () => {
    const c = await customer();
    const tee = await variant({ stock: 10 });
    await c.addToCart(tee.id, 2);
    const key = randomUUID();
    const { body: first } = await c.checkout(key).expect(201);
    // The Cart is empty now, so a repeat that ran checkout again would fail; it must answer with the first Order.
    await c.addToCart(tee.id, 1);
    const { body: again } = await c.checkout(key).expect(201);
    expect(again).toEqual(first);
    expect(await stockOf(tee.id)).toBe(8);
    await c.a.get('/api/cart').expect(200).expect((r) => expect(r.body.items).toHaveLength(1));

    // Five concurrent requests with a fresh key: one Order, and all five get it.
    const key2 = randomUUID();
    const results = await Promise.all(Array.from({ length: 5 }, () => c.checkout(key2)));
    expect(results.map((r) => r.status)).toEqual([201, 201, 201, 201, 201]);
    expect(new Set(results.map((r) => r.body.id)).size).toBe(1);
    expect(await stockOf(tee.id)).toBe(7);
    const { body: orders } = await c.a.get('/api/orders').expect(200);
    expect(orders).toHaveLength(2);

    await vi.waitFor(() => expect(c.mails()).toHaveLength(2), { timeout: 15_000 });
    // Give any duplicate job time to arrive before asserting there is none.
    await new Promise((r) => setTimeout(r, 1_000));
    expect(c.mails()).toHaveLength(2);
  });

  it('sells the last unit to exactly one of ten concurrent checkouts', async () => {
    const last = await variant({ stock: 1 });
    const buyers = await Promise.all(Array.from({ length: 10 }, () => customer()));
    for (const b of buyers) await b.addToCart(last.id, 1);
    const results = await Promise.all(buyers.map((b) => b.checkout()));
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(9);
    expect(await stockOf(last.id)).toBe(0);
    expect(await prisma.orderItem.count({ where: { variantId: last.id } })).toBe(1);
    const loser = results.find((r) => r.status === 409)!;
    expect(loser.body.shortItems).toEqual([expect.objectContaining({ variantId: last.id, requested: 1, available: 0 })]);
  });

  it('refuses the whole Cart when any item is short or Archived, listing them and changing nothing', async () => {
    const c = await customer();
    const fine = await variant({ stock: 10 });
    const short = await variant({ stock: 5 });
    const archived = await variant({ stock: 5 });
    await c.addToCart(fine.id, 2);
    await c.addToCart(short.id, 4);
    await c.addToCart(archived.id, 1);
    await prisma.variant.update({ where: { id: short.id }, data: { stock: 3 } });
    await prisma.variant.update({ where: { id: archived.id }, data: { archived: true } });

    const { body } = await c.checkout().expect(409);
    expect(body.shortItems).toHaveLength(2);
    expect(body.shortItems).toEqual(
      expect.arrayContaining([
        { variantId: short.id, sku: short.sku, productName: 'Tee', requested: 4, available: 3, archived: false },
        { variantId: archived.id, sku: archived.sku, productName: 'Tee', requested: 1, available: 0, archived: true },
      ]),
    );
    expect([await stockOf(fine.id), await stockOf(short.id), await stockOf(archived.id)]).toEqual([10, 3, 5]);
    await c.a.get('/api/orders').expect(200, []);
    await c.a.get('/api/cart').expect(200).expect((r) => expect(r.body.items).toHaveLength(3));
  });

  it("refuses an empty Cart and another Customer's Address", async () => {
    const c = await customer();
    const other = await customer();
    await c.checkout().expect(400);
    const tee = await variant({ stock: 3 });
    await c.addToCart(tee.id, 1);
    await c.checkout(randomUUID(), { addressId: other.address.id, paymentMethod: 'qris' }).expect(404);
    await c.checkout(randomUUID(), {}).expect(400);
    expect(await stockOf(tee.id)).toBe(3);
  });

  it('lists a Customer their own Orders only, newest first', async () => {
    const ann = await customer();
    const bob = await customer();
    const tee = await variant({ stock: 10 });
    await ann.addToCart(tee.id, 1);
    const { body: older } = await ann.checkout().expect(201);
    t.clock.advance(60_000);
    await ann.addToCart(tee.id, 2);
    const { body: newer } = await ann.checkout().expect(201);

    const { body: list } = await ann.a.get('/api/orders').expect(200);
    expect(list).toEqual([
      {
        id: newer.id,
        number: newer.number,
        status: 'pending_payment',
        total: newer.total,
        createdAt: newer.createdAt,
        payBefore: new Date(Date.parse(newer.createdAt) + PAYMENT_WINDOW_MS).toISOString(),
        items: [{ productName: 'Tee', options: ['M'], quantity: 2, image: null }],
      },
      {
        id: older.id,
        number: older.number,
        status: 'pending_payment',
        total: older.total,
        createdAt: older.createdAt,
        payBefore: new Date(Date.parse(older.createdAt) + PAYMENT_WINDOW_MS).toISOString(),
        items: [{ productName: 'Tee', options: ['M'], quantity: 1, image: null }],
      },
    ]);
    expect(newer.number).not.toBe(older.number);

    await bob.a.get('/api/orders').expect(200, []);
    await bob.a.get(`/api/orders/${older.id}`).expect(404);
    const guest = request(t.app.getHttpServer());
    await guest.get('/api/orders').expect(401);
    await guest.get(`/api/orders/${older.id}`).expect(401);
    await guest.post('/api/orders').set('Idempotency-Key', randomUUID()).send({ addressId: ann.address.id, paymentMethod: 'qris' }).expect(401);
  });

  it('lets a Customer cancel their pending Order, returning Stock once however often they repeat it', async () => {
    const c = await customer();
    const tee = await variant({ stock: 10 });
    await c.addToCart(tee.id, 3);
    const { body: order } = await c.checkout().expect(201);
    expect(await stockOf(tee.id)).toBe(7);

    // A double click sends two at once.
    const [first, second] = await Promise.all([1, 2].map(() => c.a.post(`/api/orders/${order.id}/cancel`).expect(200)));
    expect(first!.body.status).toBe('cancelled');
    expect(second!.body.status).toBe('cancelled');
    await c.a.post(`/api/orders/${order.id}/cancel`).expect(200);
    expect(await stockOf(tee.id)).toBe(10);
    // Midtrans is told, so the payment page can't be paid later.
    expect(t.payments.expired).toContain(order.number);
    await vi.waitFor(() => expect(c.mails().filter((m) => String(m.subject).endsWith('cancelled'))).toHaveLength(1), { timeout: 15_000 });

    // The expiry job finds nothing to do with it.
    t.clock.advance(PAYMENT_WINDOW_MS + 60_000);
    await t.app.get(OrderExpiryProcessor).sweep();
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('cancelled');
    expect(await stockOf(tee.id)).toBe(10);
  });

  it("refuses to cancel a paid Order, and another Customer's Order is not found", async () => {
    const c = await customer();
    const other = await customer();
    const tee = await variant({ stock: 10 });
    await c.addToCart(tee.id, 2);
    const { body: order } = await c.checkout().expect(201);
    await other.a.post(`/api/orders/${order.id}/cancel`).expect(404);
    await prisma.order.update({ where: { id: order.id }, data: { status: 'paid' } });

    await c.a.post(`/api/orders/${order.id}/cancel`).expect(409).expect((r) => expect(r.body.message).toMatch(/contact the Store/));
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe('paid');
    expect(await stockOf(tee.id)).toBe(8);
  });

  it('releases Stock once when a Customer cancels as the expiry job runs', async () => {
    const c = await customer();
    const tee = await variant({ stock: 10 });
    await c.addToCart(tee.id, 4);
    const { body: order } = await c.checkout().expect(201);
    t.clock.advance(PAYMENT_WINDOW_MS + 60_000);
    const [cancel] = await Promise.all([c.a.post(`/api/orders/${order.id}/cancel`), t.app.get(OrderExpiryProcessor).sweep()]);
    const { status } = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    // Whichever moved first wins; the loser changes nothing.
    expect(cancel!.status).toBe(status === 'cancelled' ? 200 : 409);
    expect(['cancelled', 'expired']).toContain(status);
    expect(await stockOf(tee.id)).toBe(10);
  });

  describe('Admin', () => {
    let admin: request.Agent;
    beforeAll(async () => {
      admin = await signInAdmin();
    });

    // A Customer's Order of 2 units of a fresh Variant (Stock 10 before checkout), moved straight to `status`.
    const order = async (status: 'pending_payment' | 'paid' | 'completed' | 'cancelled' | 'expired' = 'paid') => {
      const c = await customer();
      const tee = await variant({ stock: 10 });
      await c.addToCart(tee.id, 2);
      const { body } = await c.checkout().expect(201);
      if (status !== 'pending_payment') await prisma.order.update({ where: { id: body.id }, data: { status } });
      return { c, tee, order: { ...body, status } };
    };
    const SHIP = { courier: 'JNE', trackingNumber: 'JNE123' };

    it('refuses every Admin Order route to Guests with 401 and to Customers with 403', async () => {
      const { c } = await order();
      const guest = request(t.app.getHttpServer());
      const routes = [
        ['get', '/api/admin/orders'],
        ['get', '/api/admin/orders/x'],
        ['post', '/api/admin/orders/x/ship'],
        ['post', '/api/admin/orders/x/cancel'],
        ['post', '/api/admin/orders/x/complete'],
      ] as const;
      for (const [method, path] of routes) {
        await guest[method](path).expect(401);
        await c.a[method](path).expect(403);
      }
    });

    it('lists Orders newest first, filtered by Order status and Jakarta date, with the Customer', async () => {
      t.clock.set(new Date('2026-03-10T05:00:00Z'));
      const a = await order('paid');
      // 18:00 UTC is already 11 March in Jakarta.
      t.clock.set(new Date('2026-03-10T18:00:00Z'));
      const b = await order('pending_payment');
      const c = await order('paid');

      const list = async (query: string) => (await admin.get(`/api/admin/orders?${query}`).expect(200)).body as { id: string }[];
      const ids = (rows: { id: string }[]) => rows.map((r) => r.id).filter((id) => [a, b, c].some((o) => o.order.id === id));

      expect(ids(await list(''))).toEqual([c.order.id, b.order.id, a.order.id]);
      expect(ids(await list('status=paid'))).toEqual([c.order.id, a.order.id]);
      expect(ids(await list('from=2026-03-11&to=2026-03-11'))).toEqual([c.order.id, b.order.id]);
      expect(ids(await list('to=2026-03-10'))).toEqual([a.order.id]);
      expect(ids(await list('status=paid&from=2026-03-11'))).toEqual([c.order.id]);
      const [row] = await list(`status=paid&from=2026-03-10&to=2026-03-10`);
      expect(row).toEqual({
        id: a.order.id,
        number: a.order.number,
        status: 'paid',
        total: a.order.total,
        createdAt: '2026-03-10T05:00:00.000Z',
        payBefore: null,
        items: [{ productName: 'Tee', options: ['M'], quantity: 2, image: null }],
        customer: { name: 'Ann Customer', email: a.c.email, guest: false },
      });
      await admin.get('/api/admin/orders?status=lost').expect(400);
      await admin.get('/api/admin/orders?from=10-03-2026').expect(400);
    });

    it('shows Order detail: Customer, items, Address and payment info', async () => {
      const { c, order: o } = await order('pending_payment');
      const { body } = await admin.get(`/api/admin/orders/${o.id}`).expect(200);
      expect(body).toEqual({
        ...o,
        customer: { name: 'Ann Customer', email: c.email, guest: false },
        shipment: null,
      });
      expect(body.paymentUrl).toBe(`https://pay.test/${o.number}`);
      await admin.get('/api/admin/orders/nope').expect(404);
    });

    const mailsAbout = (c: { email: string }, word: string) => t.mailbox.sent.filter((m) => m.to === c.email && String(m.subject).includes(word));
    // Waits for `n` emails, then gives any duplicate job time to arrive before asserting there is none.
    const expectMails = async (c: { email: string }, word: string, n: number) => {
      await vi.waitFor(() => expect(mailsAbout(c, word)).toHaveLength(n), { timeout: 15_000 });
      await new Promise((r) => setTimeout(r, 1_000));
      expect(mailsAbout(c, word)).toHaveLength(n);
    };

    it('ships a paid Order with courier and tracking number once, emailing the Customer once', async () => {
      const { c, order: o } = await order('paid');
      await admin.post(`/api/admin/orders/${o.id}/ship`).send({ courier: 'JNE' }).expect(400);
      await admin.post(`/api/admin/orders/${o.id}/ship`).send({ courier: ' ', trackingNumber: 'X' }).expect(400);

      t.clock.set(new Date('2026-04-01T02:00:00Z'));
      const { body: shipped } = await admin.post(`/api/admin/orders/${o.id}/ship`).send(SHIP).expect(200);
      expect(shipped).toMatchObject({ id: o.id, status: 'shipped', shipment: { ...SHIP, shippedAt: '2026-04-01T02:00:00.000Z' } });

      // A repeat answers with the current Order and changes nothing.
      t.clock.advance(60_000);
      await admin.post(`/api/admin/orders/${o.id}/ship`).send({ courier: 'SiCepat', trackingNumber: 'OTHER' }).expect(200, shipped);
      await admin.get(`/api/admin/orders/${o.id}`).expect(200, shipped);
      await c.a.get(`/api/orders/${o.id}`).expect(200).expect((r) => expect(r.body.shipment).toEqual(shipped.shipment));

      await expectMails(c, 'shipped', 1);
      expect(String(mailsAbout(c, 'shipped')[0]!.text)).toContain('JNE123');
    });

    it('refuses to ship an Order that is not paid', async () => {
      for (const status of ['pending_payment', 'expired'] as const) {
        const { c, order: o } = await order(status);
        await admin.post(`/api/admin/orders/${o.id}/ship`).send(SHIP).expect(409);
        await admin.get(`/api/admin/orders/${o.id}`).expect(200).expect((r) => expect(r.body).toMatchObject({ status, shipment: null }));
        expect(mailsAbout(c, 'shipped')).toHaveLength(0);
      }
      await admin.post('/api/admin/orders/nope/ship').send(SHIP).expect(404);
    });

    it('cancels a pending or paid Order once, returning its Stock and emailing the Customer once', async () => {
      for (const status of ['pending_payment', 'paid'] as const) {
        const { c, tee, order: o } = await order(status);
        expect(await stockOf(tee.id)).toBe(8);
        const { body: cancelled } = await admin.post(`/api/admin/orders/${o.id}/cancel`).expect(200);
        expect(cancelled).toMatchObject({ id: o.id, status: 'cancelled' });
        expect(await stockOf(tee.id)).toBe(10);

        // A repeat answers with the current Order and returns no more Stock.
        await admin.post(`/api/admin/orders/${o.id}/cancel`).expect(200, cancelled);
        expect(await stockOf(tee.id)).toBe(10);
        await admin.post(`/api/admin/orders/${o.id}/ship`).send(SHIP).expect(409);
        await expectMails(c, 'cancelled', 1);
        // Only an unpaid Order's payment is expired in Midtrans; a paid one is refunded by hand.
        expect(t.payments.expired.includes(o.number)).toBe(status === 'pending_payment');
      }
    });

    it('releases Stock exactly once when cancels race', async () => {
      const { tee, order: o } = await order('paid');
      const results = await Promise.all(Array.from({ length: 5 }, () => admin.post(`/api/admin/orders/${o.id}/cancel`)));
      expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
      expect(await stockOf(tee.id)).toBe(10);
    });

    it('refuses to cancel a shipped, completed or expired Order, keeping its Stock out', async () => {
      const { c, tee, order: o } = await order('paid');
      await admin.post(`/api/admin/orders/${o.id}/ship`).send(SHIP).expect(200);
      await admin.post(`/api/admin/orders/${o.id}/cancel`).expect(409);
      for (const status of ['completed', 'expired'] as const) {
        const other = await order(status);
        await admin.post(`/api/admin/orders/${other.order.id}/cancel`).expect(409);
        expect(await stockOf(other.tee.id)).toBe(8);
      }
      await admin.get(`/api/admin/orders/${o.id}`).expect(200).expect((r) => expect(r.body.status).toBe('shipped'));
      expect(await stockOf(tee.id)).toBe(8);
      expect(mailsAbout(c, 'cancelled')).toHaveLength(0);
      await admin.post('/api/admin/orders/nope/cancel').expect(404);
    });

    // A paid Order the Admin has shipped.
    const shippedOrder = async () => {
      const o = await order('paid');
      await admin.post(`/api/admin/orders/${o.order.id}/ship`).send(SHIP).expect(200);
      return o;
    };
    const statusOf = async (id: string) => (await prisma.order.findUniqueOrThrow({ where: { id } })).status;

    it("completes a Customer's own shipped Order when they confirm receipt, once", async () => {
      const { c, tee, order: o } = await shippedOrder();
      const other = await customer();
      await other.a.post(`/api/orders/${o.id}/received`).expect(404);
      await request(t.app.getHttpServer()).post(`/api/orders/${o.id}/received`).expect(401);
      expect(await statusOf(o.id)).toBe('shipped');

      const { body: completed } = await c.a.post(`/api/orders/${o.id}/received`).expect(200);
      expect(completed).toMatchObject({ id: o.id, status: 'completed', shipment: { ...SHIP } });
      // A repeat answers with the current Order and changes nothing.
      await c.a.post(`/api/orders/${o.id}/received`).expect(200, completed);
      await admin.post(`/api/admin/orders/${o.id}/complete`).expect(200).expect((r) => expect(r.body.status).toBe('completed'));
      expect(await stockOf(tee.id)).toBe(8);
    });

    it('refuses to complete an Order that is not shipped, for the Customer and the Admin', async () => {
      for (const status of ['pending_payment', 'paid', 'cancelled', 'expired'] as const) {
        const { c, order: o } = await order(status);
        await c.a.post(`/api/orders/${o.id}/received`).expect(409);
        await admin.post(`/api/admin/orders/${o.id}/complete`).expect(409);
        expect(await statusOf(o.id)).toBe(status);
      }
      await admin.post('/api/admin/orders/nope/complete').expect(404);
    });

    it('lets the Admin complete a shipped Order once', async () => {
      const { c, order: o } = await shippedOrder();
      const { body: completed } = await admin.post(`/api/admin/orders/${o.id}/complete`).expect(200);
      expect(completed).toMatchObject({ id: o.id, status: 'completed', customer: { email: c.email } });
      await admin.post(`/api/admin/orders/${o.id}/complete`).expect(200, completed);
      await c.a.post(`/api/orders/${o.id}/received`).expect(200).expect((r) => expect(r.body.status).toBe('completed'));
      await admin.post(`/api/admin/orders/${o.id}/cancel`).expect(409);
    });

    it('completes an Order once when the Customer, the Admin and the auto-complete job race', async () => {
      const { c, order: o } = await shippedOrder();
      t.clock.advance(COMPLETION_WINDOW_MS + 1);
      const job = t.app.get(OrderCompletionProcessor);
      const [received, completed] = await Promise.all([
        c.a.post(`/api/orders/${o.id}/received`),
        admin.post(`/api/admin/orders/${o.id}/complete`),
        job.sweep(),
        job.sweep(),
      ]);
      // Whichever moved it first wins; the others find it completed and answer it unchanged.
      expect([received!.status, completed!.status]).toEqual([200, 200]);
      expect(await statusOf(o.id)).toBe('completed');
    });
  });

  describe('Guests', () => {
    const orders = () => t.app.get(OrdersService);
    const randomIp = () => `10.5.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;
    const PHONE = '0812-3456-7890';

    // A Guest: an anonymous session, made the way the web makes one before the first Cart write.
    const guest = async () => {
      const ip = randomIp();
      const a = request.agent(t.app.getHttpServer());
      const { body } = await a.post('/api/auth/sign-in/anonymous').set('Origin', ORIGIN).set('X-Forwarded-For', ip).expect(200);
      const email = `${randomUUID()}@example.com`;
      const addToCart = (variantId: string, quantity: number) => a.post('/api/cart/items').send({ variantId, quantity }).expect(200);
      const checkout = (body: object = { address: ADDRESS, email: email.toUpperCase(), phone: PHONE, paymentMethod: 'qris' }, key = randomUUID()) =>
        a.post('/api/orders').set('Idempotency-Key', key).send(body);
      const signIn = (account: string) => a.post('/api/auth/sign-in/email').set('Origin', ORIGIN).set('X-Forwarded-For', ip).send({ email: account, password: PASSWORD });
      const mails = () => t.mailbox.sent.filter((m) => m.to === email);
      return { a, userId: body.user.id as string, placeholder: body.user.email as string, email, addToCart, checkout, signIn, mails };
    };
    // A Guest's placed Order of one unit of a fresh Variant.
    const guestOrder = async () => {
      const g = await guest();
      await g.addToCart((await variant()).id, 1);
      const { body: order } = await g.checkout().expect(201);
      return { g, order };
    };
    const userIdOf = async (email: string) => (await prisma.user.findUniqueOrThrow({ where: { email } })).id;
    const track = (body: object, ip = randomIp()) => t.http().post('/api/orders/track').set('X-Forwarded-For', ip).send(body);

    it('checks out with a typed-in Address and a contact, and emails the contact, never the placeholder', async () => {
      const g = await guest();
      expect(g.placeholder).toMatch(/@anonymous\.placeholder\.invalid$/);
      await g.addToCart((await variant()).id, 2);

      const { body: order } = await g.checkout().expect(201);

      expect(order).toMatchObject({ status: 'pending_payment', address: { ...ADDRESS, line2: null }, contact: { email: g.email, phone: PHONE } });
      expect(order.paymentUrl).toBeTruthy();
      expect(t.payments.requests.at(-1)?.customer).toMatchObject({ email: g.email, phone: PHONE });
      await vi.waitFor(() => expect(g.mails().map((m) => m.subject)).toEqual([`Order ${order.number} created`]), { timeout: 15_000 });
      expect(t.mailbox.sent.filter((m) => m.to === g.placeholder)).toEqual([]);
      // A Guest cannot sign in to open an Order page, so their email links to Track order with the number filled in.
      expect(String(g.mails()[0]!.text)).toContain(`/cek-pesanan?number=${order.number}`);
      await g.a.get('/api/orders').expect(200).expect((r) => expect(r.body.map((o: { id: string }) => o.id)).toEqual([order.id]));
    });

    it('requires a Guest to give a contact and an Address inline, and refuses saving Addresses', async () => {
      const g = await guest();
      await g.addToCart((await variant()).id, 1);

      await g.checkout({ address: ADDRESS, paymentMethod: 'qris' }).expect(400);
      await g.checkout({ address: ADDRESS, email: g.email, paymentMethod: 'qris' }).expect(400);
      await g.checkout({ email: g.email, phone: PHONE, paymentMethod: 'qris' }).expect(400);
      await g.checkout({ addressId: 'x', address: ADDRESS, email: g.email, phone: PHONE, paymentMethod: 'qris' }).expect(400);
      await g.checkout({ address: ADDRESS, email: 'not-an-email', phone: PHONE, paymentMethod: 'qris' }).expect(400);
      await g.a.post('/api/addresses').send(ADDRESS).expect(403);
      expect(await prisma.order.count({ where: { userId: g.userId } })).toBe(0);
    });

    it("defaults a Customer's contact to the account email and profile phone, else the recipient's phone", async () => {
      const c = await customer();
      await c.addToCart((await variant()).id, 1);
      const { body: first } = await c.checkout().expect(201);
      expect(first.contact).toEqual({ email: c.email, phone: ADDRESS.phone });

      await c.a.patch('/api/profile').send({ phone: '0813' }).expect(200);
      await c.addToCart((await variant()).id, 1);
      const { body: second } = await c.checkout(randomUUID(), { address: { ...ADDRESS, city: 'Bandung' }, paymentMethod: 'va' }).expect(201);
      expect(second).toMatchObject({ contact: { email: c.email, phone: '0813' }, address: { city: 'Bandung' } });

      await c.addToCart((await variant()).id, 1);
      const { body: third } = await c.checkout(randomUUID(), { addressId: c.address.id, email: 'Other@Example.com', phone: '0899', paymentMethod: 'qris' }).expect(201);
      expect(third.contact).toEqual({ email: 'other@example.com', phone: '0899' });
    });

    it("lets a Guest read, pay and cancel only their own Orders", async () => {
      const { g, order } = await guestOrder();
      const other = await guest();
      const c = await customer();

      for (const a of [other.a, c.a]) {
        await a.get(`/api/orders/${order.id}`).expect(404);
        await a.post(`/api/orders/${order.id}/pay`).expect(404);
        await a.post(`/api/orders/${order.id}/cancel`).expect(404);
      }
      await other.a.get('/api/orders').expect(200).expect((r) => expect(r.body).toEqual([]));
      await t.http().get(`/api/orders/${order.id}`).expect(401);

      await g.a.get(`/api/orders/${order.id}`).expect(200);
      await g.a.post(`/api/orders/${order.id}/pay`).expect(200);
      await g.a.post(`/api/orders/${order.id}/cancel`).expect(200).expect((r) => expect(r.body.status).toBe('cancelled'));
      await vi.waitFor(() => expect(g.mails().map((m) => m.subject)).toContain(`Order ${order.number} cancelled`), { timeout: 15_000 });
    });

    it("emails the contact when a Guest's Order is paid and shipped, and shows the Admin it is a Guest's", async () => {
      const { g, order } = await guestOrder();
      const n = { order_id: order.number, status_code: '200', gross_amount: `${order.total}.00`, transaction_status: 'settlement' };
      await orders().applyPaymentNotification({ ...n, signature_key: notificationSignature(n, process.env.MIDTRANS_SERVER_KEY ?? '') });
      const admin = await signInAdmin();

      const { body: shipped } = await admin.post(`/api/admin/orders/${order.id}/ship`).send({ courier: 'JNE', trackingNumber: 'JNE1' }).expect(200);

      const customerView = { name: ADDRESS.recipientName, email: g.email, guest: true };
      expect(shipped.customer).toEqual(customerView);
      const { body: list } = await admin.get('/api/admin/orders').expect(200);
      expect(list.find((o: { id: string }) => o.id === order.id).customer).toEqual(customerView);
      await vi.waitFor(() => expect(g.mails().map((m) => m.subject)).toEqual(expect.arrayContaining([`Payment received for Order ${order.number}`, `Order ${order.number} shipped`])), { timeout: 15_000 });
      expect(t.mailbox.sent.filter((m) => m.to === g.placeholder)).toEqual([]);
    });

    describe('Track order', () => {
      it('finds the Order by number and contact email in any case, or phone in any form', async () => {
        const { g, order } = await guestOrder();

        for (const contact of [g.email, g.email.toUpperCase(), ` ${g.email} `, PHONE, '081234567890', '+62 812 3456 7890', '62-812-3456-7890']) {
          const { body } = await track({ number: order.number, contact }).expect(200);
          expect(body).toEqual(order);
        }
        await track({ number: order.number.toLowerCase(), contact: g.email }).expect(200);
      });

      it('answers the same 404 for a wrong contact and an unknown number, and leaks no user', async () => {
        const { g, order } = await guestOrder();
        const other = await guestOrder();

        const wrongEmail = await track({ number: order.number, contact: other.g.email }).expect(404);
        const wrongPhone = await track({ number: order.number, contact: '0899' }).expect(404);
        const noDigits = await track({ number: order.number, contact: '+-' }).expect(404);
        const unknown = await track({ number: 'RK-000000-0000', contact: g.email }).expect(404);
        expect(new Set([wrongEmail.text, wrongPhone.text, noDigits.text, unknown.text]).size).toBe(1);
        await track({ number: order.number }).expect(400);

        const { body, text } = await track({ number: order.number, contact: g.email }).expect(200);
        expect(Object.keys(body).sort()).toEqual(Object.keys(order).sort());
        expect(text).not.toContain(g.userId);
        expect(text).not.toContain(other.order.number);
      });

      it('allows 10 tries per client IP and per Order number in 15 minutes, then answers 429', async () => {
        const ip = randomIp();
        for (let i = 0; i < 10; i++) await track({ number: `RK-000000-${i}`, contact: '0800' }, ip).expect(404);
        await track({ number: 'RK-000000-x', contact: '0800' }, ip).expect(429);

        const { g, order } = await guestOrder();
        for (let i = 0; i < 10; i++) await track({ number: order.number, contact: `0800${i}` }).expect(404);
        // From a fresh IP and with the right contact: the Order number itself is locked.
        await track({ number: order.number, contact: g.email }).expect(429);

        t.clock.advance(15 * 60 * 1000 + 1);
        await track({ number: order.number, contact: g.email }, ip).expect(200);
      });
    });

    describe('signing in', () => {
      it("moves the Guest's Cart and Orders into the account, merging quantities up to the cap, once", async () => {
        const c = await customer();
        const [sock, cap, tee] = await Promise.all([variant({ stock: 200 }), variant(), variant()]);
        await c.addToCart(sock.id, 5);
        const { g, order } = await guestOrder();
        await g.addToCart(sock.id, MAX_CART_QUANTITY - 1);
        await g.addToCart(cap.id, 2);
        await g.addToCart(tee.id, 1);
        await g.a.post('/api/cart/items').send({ variantId: tee.id, quantity: 1 }).expect(200);

        const login = await g.signIn(c.email).expect(200);

        const accountId = await userIdOf(c.email);
        expect(login.body.user.id).toBe(accountId);
        // The anonymous user is gone, and nothing is left on it.
        expect(await prisma.user.findUnique({ where: { id: g.userId } })).toBeNull();
        const quantities = async () =>
          Object.fromEntries((await c.a.get('/api/cart').expect(200)).body.items.map((i: { variantId: string; quantity: number }) => [i.variantId, i.quantity]));
        expect(await quantities()).toEqual({ [sock.id]: MAX_CART_QUANTITY, [cap.id]: 2, [tee.id]: 2 });
        const ids = async () => (await c.a.get('/api/orders').expect(200)).body.map((o: { id: string }) => o.id);
        expect(await ids()).toEqual([order.id]);
        await g.a.get(`/api/orders/${order.id}`).expect(200);

        // Signing in again on the same browser is no longer a Guest's sign-in: nothing moves twice.
        await g.signIn(c.email).expect(200);
        expect(await quantities()).toEqual({ [sock.id]: MAX_CART_QUANTITY, [cap.id]: 2, [tee.id]: 2 });
        expect(await ids()).toEqual([order.id]);
      });

      it('moves once when two sign-ins race, and a racing checkout buys the Cart before it moves or not at all', async () => {
        for (let i = 0; i < 3; i++) {
          const c = await customer();
          const accountId = await userIdOf(c.email);
          const g = await guest();
          const v = await variant();
          await g.addToCart(v.id, 2);

          const [checkout] = await Promise.all([g.checkout(), orders().adoptGuest(g.userId, accountId), orders().adoptGuest(g.userId, accountId)]);

          expect([201, 400]).toContain(checkout.status);
          const bought = await prisma.orderItem.aggregate({ where: { variantId: v.id }, _sum: { quantity: true } });
          const inCart = await prisma.cartItem.aggregate({ where: { variantId: v.id }, _sum: { quantity: true } });
          expect((bought._sum.quantity ?? 0) + (inCart._sum.quantity ?? 0)).toBe(2);
          expect(await prisma.order.count({ where: { userId: g.userId } })).toBe(0);
          expect(await prisma.cartItem.count({ where: { userId: g.userId } })).toBe(0);
          expect(await prisma.order.count({ where: { userId: accountId } })).toBe(checkout.status === 201 ? 1 : 0);
        }
      });

      it("keeps a moved Order's Idempotency-Key, so a checkout retried after sign-in returns it", async () => {
        const c = await customer();
        const key = randomUUID();
        const g = await guest();
        await g.addToCart((await variant()).id, 1);
        const { body: order } = await g.checkout(undefined, key).expect(201);

        await g.signIn(c.email).expect(200);
        await c.addToCart((await variant()).id, 1);
        const { body: retried } = await c.checkout(key).expect(201);
        expect(retried.id).toBe(order.id);

        // Another Guest's Order under the same key: the account already has it, so the moved one gets its id appended.
        const g2 = await guest();
        await g2.addToCart((await variant()).id, 1);
        const { body: other } = await g2.checkout(undefined, key).expect(201);
        await g2.signIn(c.email).expect(200);
        expect(await prisma.order.count({ where: { userId: await userIdOf(c.email) } })).toBe(2);
        expect((await prisma.order.findUniqueOrThrow({ where: { id: other.id } })).idempotencyKey).toBe(`${key}:${other.id}`);
      });
    });
  });
});
