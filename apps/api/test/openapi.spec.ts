import { createHash, randomUUID } from 'node:crypto';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { ModulesContainer } from '@nestjs/core';
import type { OpenAPIObject } from '@nestjs/swagger';
import { Ajv } from 'ajv';
import addFormats from 'ajv-formats';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { seedAdmin } from '../src/auth/seed';
import { PrismaService } from '../src/infra/prisma.service';
import { RedisService } from '../src/infra/redis.service';
import { FakeGoogle } from './fakes';
import { createTestApp, TestApp } from './test-app';

const ORIGIN = 'http://localhost:3000';
const PASSWORD = 'correct-horse-battery';
type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

// One real request to a documented route. `route` is "METHOD /api/path/{param}" exactly as the document spells it.
// The test checks that the response status is documented and that the body fits the schema documented for that status.
// A feature adds its routes by returning more cases from a function like `ordersCases` below.
interface Case {
  route: string;
  run: () => PromiseLike<request.Response>;
}

// The routes the app really serves, as "METHOD /api/path/{param}", found from the controllers' own route metadata.
function servedRoutes(t: TestApp): string[] {
  const routes: string[] = [];
  for (const { controllers } of t.app.get(ModulesContainer).values()) {
    for (const { metatype } of controllers.values()) {
      if (!metatype) continue;
      const base: string = Reflect.getMetadata(PATH_METADATA, metatype);
      for (const name of Object.getOwnPropertyNames(metatype.prototype)) {
        const handler = metatype.prototype[name];
        const method: number | undefined = Reflect.getMetadata(METHOD_METADATA, handler);
        if (method === undefined) continue;
        const path = [base, Reflect.getMetadata(PATH_METADATA, handler)].filter((p) => p && p !== '/').join('/');
        routes.push(`${['GET', 'POST', 'PUT', 'DELETE', 'PATCH'][method]} /api/${path.replace(/:(\w+)/g, '{$1}')}`);
      }
    }
  }
  return routes;
}

describe('OpenAPI document', () => {
  let t: TestApp;
  let prisma: PrismaService;
  let doc: OpenAPIObject;
  const google = new FakeGoogle();

  beforeAll(async () => {
    vi.stubGlobal('fetch', google.wrap(globalThis.fetch));
    t = await createTestApp();
    prisma = t.app.get(PrismaService);
    doc = (await t.http().get('/docs-json').expect(200)).body;
  });
  afterAll(async () => {
    await t.close();
    vi.unstubAllGlobals();
  });

  const operation = (route: string) => {
    const [method, path] = route.split(' ') as [string, string];
    return doc.paths[path]?.[method.toLowerCase() as Method];
  };

  it('serves Swagger UI at /docs', async () => {
    await t.http().get('/docs').expect(200).expect('Content-Type', /html/);
  });

  it('documents every controller route, with its tag', () => {
    const routes = servedRoutes(t);
    expect(routes.length).toBeGreaterThan(0);
    const missing = routes.filter((r) => !operation(r));
    expect(missing).toEqual([]);
    expect(routes.filter((r) => !operation(r)?.tags?.length)).toEqual([]);
  });

  it('documents the Better Auth routes under /api/auth', () => {
    expect(doc.paths['/api/auth/sign-in/email']?.post).toBeDefined();
  });

  it('describes the session cookie, and marks Admin routes', () => {
    expect(doc.components?.securitySchemes).toMatchObject({ cookie: { type: 'apiKey', in: 'cookie', name: 'better-auth.session_token' } });
    expect(operation('GET /api/orders')).toMatchObject({ security: [{ cookie: [] }] });
    expect(operation('GET /api/admin/orders')).toMatchObject({ security: [{ cookie: [] }], 'x-admin-only': true });
    expect(operation('POST /api/payments/notification')).toMatchObject({ 'x-webhook': true });
    expect(operation('POST /api/payments/notification')?.security).toBeUndefined();
  });

  // Fixtures and requests

  const ADDRESS = { recipientName: 'Ann', phone: '0812', line1: 'Jl. Merdeka 1', city: 'Jakarta', region: 'DKI Jakarta', postalCode: '10110' };
  const ip = () => `10.9.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`;

  // A verified, signed-in Customer with one saved Address.
  const customer = async () => {
    const email = `${randomUUID()}@example.com`;
    const a = request.agent(t.app.getHttpServer());
    const auth = (path: string, body: object) => a.post(`/api/auth${path}`).set('Origin', ORIGIN).set('X-Forwarded-For', ip()).send(body);
    const { body } = await auth('/sign-up/email', { name: 'Ann Customer', email, password: PASSWORD }).expect(200);
    await prisma.user.update({ where: { id: body.user.id }, data: { emailVerified: true } });
    await auth('/sign-in/email', { email, password: PASSWORD }).expect(200);
    const { body: address } = await a.post('/api/addresses').send(ADDRESS).expect(201);
    return { a, address };
  };
  const admin = async () => {
    const email = `${randomUUID()}@example.com`;
    await seedAdmin(prisma, email);
    const a = request.agent(t.app.getHttpServer());
    const start = await a.post('/api/auth/sign-in/social').set('Origin', ORIGIN).set('X-Forwarded-For', ip()).send({ provider: 'google', callbackURL: '/' }).expect(200);
    const state = new URL(start.body.url).searchParams.get('state')!;
    await a.get(`/api/auth/callback/google?code=${google.codeFor({ sub: randomUUID(), email })}&state=${state}`).expect(302);
    return a;
  };
  // A Product on sale with one Variant of one Option value, all fresh.
  const fixture = async (stock = 10) => {
    const category = await prisma.category.create({ data: { name: `Cat ${randomUUID()}`, slug: randomUUID() } });
    const size = await prisma.optionType.create({ data: { name: `Size ${randomUUID()}`, values: { create: { value: 'M' } } }, include: { values: true } });
    const product = await prisma.product.create({
      data: { slug: randomUUID(), type: 'Tee',
        name: 'Tee',
        description: 'A tee',
        categoryId: category.id,
        price: 100_000,
        optionTypes: { connect: { id: size.id } },
        variants: { create: { sku: `SKU-${randomUUID()}`, stock, optionValues: { connect: { id: size.values[0]!.id } } } },
      },
      include: { variants: true },
    });
    return { category, size, value: size.values[0]!, product, variant: product.variants[0]! };
  };
  const variant = async (stock = 10) => (await fixture(stock)).variant;

  // A Customer, and their Order for 2 units of a fresh Variant, moved straight to `status`.
  const order = async (status: 'pending_payment' | 'paid' | 'shipped' | 'completed' | 'cancelled' = 'pending_payment') => {
    const c = await customer();
    const tee = await variant();
    await c.a.post('/api/cart/items').send({ variantId: tee.id, quantity: 2 }).expect(200);
    const { body } = await c.a.post('/api/orders').set('Idempotency-Key', randomUUID()).send({ addressId: c.address.id, paymentMethod: 'qris' }).expect(201);
    if (status !== 'pending_payment') {
      const shipped = status === 'shipped' ? { courier: 'JNE', trackingNumber: 'JNE1', shippedAt: new Date() } : {};
      await prisma.order.update({ where: { id: body.id }, data: { status, ...shipped } });
    }
    return { ...c, id: body.id as string, number: body.number as string, total: body.total as number };
  };

  // One signed-in Admin and one Customer for the whole file, for the cases that only need a session.
  const once = <T>(make: () => Promise<T>) => {
    let value: Promise<T> | undefined;
    return () => (value ??= make());
  };
  // A Guest: an anonymous session (ADR 0005).
  const guestSession = async () => {
    const a = request.agent(t.app.getHttpServer());
    await a.post('/api/auth/sign-in/anonymous').set('Origin', ORIGIN).set('X-Forwarded-For', ip()).expect(200);
    return a;
  };
  const theAdmin = once(admin);
  const theCustomer = once(customer);

  const SHIP = { courier: 'JNE', trackingNumber: 'JNE123' };
  // A Midtrans notification signed with the test server key; `after` changes fields after signing.
  const notify = (n: { number: string; total: number }, after: Record<string, string> = {}) => {
    const body = { order_id: n.number, status_code: '200', gross_amount: `${n.total}.00`, transaction_status: 'settlement' };
    const signature_key = createHash('sha512').update(body.order_id + body.status_code + body.gross_amount + 'test-server-key').digest('hex');
    return t.http().post('/api/payments/notification').send({ ...body, signature_key, ...after });
  };

  // Cases, one function per feature

  const ordersCases = (): Case[] => {
    const guest = () => t.http();
    return [
      // Checkout
      { route: 'POST /api/orders', run: async () => { const c = await customer(); const v = await variant(); await c.a.post('/api/cart/items').send({ variantId: v.id, quantity: 1 }); return c.a.post('/api/orders').set('Idempotency-Key', randomUUID()).send({ addressId: c.address.id, paymentMethod: 'qris' }); } },
      { route: 'POST /api/orders', run: async () => { const c = await customer(); return c.a.post('/api/orders').send({ addressId: c.address.id, paymentMethod: 'qris' }); } },
      { route: 'POST /api/orders', run: async () => { const c = await customer(); return c.a.post('/api/orders').set('Idempotency-Key', randomUUID()).send({ addressId: 'nope', paymentMethod: 'qris' }); } },
      { route: 'POST /api/orders', run: async () => { const c = await customer(); const v = await variant(1); await c.a.post('/api/cart/items').send({ variantId: v.id, quantity: 1 }); await prisma.variant.update({ where: { id: v.id }, data: { stock: 0 } }); return c.a.post('/api/orders').set('Idempotency-Key', randomUUID()).send({ addressId: c.address.id, paymentMethod: 'qris' }); } },
      { route: 'POST /api/orders', run: async () => { const c = await customer(); const v = await variant(); await c.a.post('/api/cart/items').send({ variantId: v.id, quantity: 1 }); t.payments.failNext = 1; return c.a.post('/api/orders').set('Idempotency-Key', randomUUID()).send({ addressId: c.address.id, paymentMethod: 'qris' }); } },
      { route: 'POST /api/orders', run: async () => { const g = await guestSession(); const v = await variant(); await g.post('/api/cart/items').send({ variantId: v.id, quantity: 1 }); return g.post('/api/orders').set('Idempotency-Key', randomUUID()).send({ address: ADDRESS, email: 'guest@example.com', phone: '0812', paymentMethod: 'va' }); } },
      // Track order
      { route: 'POST /api/orders/track', run: async () => { const o = await order(); return guest().post('/api/orders/track').set('X-Forwarded-For', ip()).send({ number: o.number, contact: '0812' }); } },
      { route: 'POST /api/orders/track', run: () => guest().post('/api/orders/track').set('X-Forwarded-For', ip()).send({ number: 'RK-000000-0000' }) },
      { route: 'POST /api/orders/track', run: () => guest().post('/api/orders/track').set('X-Forwarded-For', ip()).send({ number: 'RK-000000-0000', contact: '0812' }) },
      {
        route: 'POST /api/orders/track',
        run: async () => {
          const from = ip();
          for (let i = 0; i < 10; i++) await guest().post('/api/orders/track').set('X-Forwarded-For', from).send({ number: `RK-${i}`, contact: '0812' });
          return guest().post('/api/orders/track').set('X-Forwarded-For', from).send({ number: 'RK-x', contact: '0812' });
        },
      },
      // The Customer's Orders
      { route: 'GET /api/orders', run: async () => (await order()).a.get('/api/orders') },
      { route: 'GET /api/orders/{id}', run: async () => { const o = await order('shipped'); return o.a.get(`/api/orders/${o.id}`); } },
      { route: 'GET /api/orders/{id}', run: async () => (await customer()).a.get('/api/orders/nope') },
      { route: 'POST /api/orders/{id}/cancel', run: async () => { const o = await order(); return o.a.post(`/api/orders/${o.id}/cancel`); } },
      { route: 'POST /api/orders/{id}/cancel', run: async () => { const o = await order('paid'); return o.a.post(`/api/orders/${o.id}/cancel`); } },
      { route: 'POST /api/orders/{id}/cancel', run: async () => (await customer()).a.post('/api/orders/nope/cancel') },
      { route: 'POST /api/orders/{id}/pay', run: async () => { const o = await order(); return o.a.post(`/api/orders/${o.id}/pay`); } },
      { route: 'POST /api/orders/{id}/pay', run: async () => { const o = await order('cancelled'); return o.a.post(`/api/orders/${o.id}/pay`); } },
      { route: 'POST /api/orders/{id}/pay', run: async () => { const o = await order(); await prisma.order.update({ where: { id: o.id }, data: { paymentUrl: null } }); t.payments.failNext = 1; return o.a.post(`/api/orders/${o.id}/pay`); } },
      { route: 'POST /api/orders/{id}/pay', run: async () => (await customer()).a.post('/api/orders/nope/pay') },
      { route: 'POST /api/orders/{id}/received', run: async () => { const o = await order('shipped'); return o.a.post(`/api/orders/${o.id}/received`); } },
      { route: 'POST /api/orders/{id}/received', run: async () => { const o = await order(); return o.a.post(`/api/orders/${o.id}/received`); } },
      { route: 'POST /api/orders/{id}/received', run: async () => (await customer()).a.post('/api/orders/nope/received') },
      // Admin
      { route: 'GET /api/admin/orders', run: async () => { await order(); return (await theAdmin()).get('/api/admin/orders'); } },
      { route: 'GET /api/admin/orders', run: async () => (await theAdmin()).get('/api/admin/orders?status=lost') },
      { route: 'GET /api/admin/orders/{id}', run: async () => { const o = await order('shipped'); return (await theAdmin()).get(`/api/admin/orders/${o.id}`); } },
      { route: 'GET /api/admin/orders/{id}', run: async () => (await theAdmin()).get('/api/admin/orders/nope') },
      { route: 'POST /api/admin/orders/{id}/ship', run: async () => { const o = await order('paid'); return (await theAdmin()).post(`/api/admin/orders/${o.id}/ship`).send(SHIP); } },
      { route: 'POST /api/admin/orders/{id}/ship', run: async () => { const o = await order('paid'); return (await theAdmin()).post(`/api/admin/orders/${o.id}/ship`).send({ courier: 'JNE' }); } },
      { route: 'POST /api/admin/orders/{id}/ship', run: async () => { const o = await order(); return (await theAdmin()).post(`/api/admin/orders/${o.id}/ship`).send(SHIP); } },
      { route: 'POST /api/admin/orders/{id}/ship', run: async () => (await theAdmin()).post('/api/admin/orders/nope/ship').send(SHIP) },
      { route: 'POST /api/admin/orders/{id}/cancel', run: async () => { const o = await order('paid'); return (await theAdmin()).post(`/api/admin/orders/${o.id}/cancel`); } },
      { route: 'POST /api/admin/orders/{id}/cancel', run: async () => { const o = await order('shipped'); return (await theAdmin()).post(`/api/admin/orders/${o.id}/cancel`); } },
      { route: 'POST /api/admin/orders/{id}/cancel', run: async () => (await theAdmin()).post('/api/admin/orders/nope/cancel') },
      { route: 'POST /api/admin/orders/{id}/complete', run: async () => { const o = await order('shipped'); return (await theAdmin()).post(`/api/admin/orders/${o.id}/complete`); } },
      { route: 'POST /api/admin/orders/{id}/complete', run: async () => { const o = await order('paid'); return (await theAdmin()).post(`/api/admin/orders/${o.id}/complete`); } },
      { route: 'POST /api/admin/orders/{id}/complete', run: async () => (await theAdmin()).post('/api/admin/orders/nope/complete') },
      // The Midtrans webhook
      { route: 'POST /api/payments/notification', run: async () => notify(await order()) },
      { route: 'POST /api/payments/notification', run: async () => guest().post('/api/payments/notification').send({}) },
      { route: 'POST /api/payments/notification', run: async () => notify(await order(), { signature_key: 'f'.repeat(128) }) },
    ];
  };

  const catalogCases = (): Case[] => {
    const name = () => ({ name: `N ${randomUUID().slice(0, 8)}` });
    const guest = () => t.http();
    const GET = async (url: string) => (await theAdmin()).get(url);
    const send = async (method: 'post' | 'patch', url: string, body: object = {}) => (await theAdmin())[method](url).send(body);
    const DELETE = async (url: string) => (await theAdmin()).delete(url);
    const newCategory = () => prisma.category.create({ data: { ...name(), slug: randomUUID() } });
    const newOptionType = () => prisma.optionType.create({ data: name() });
    const newProductBody = async () => {
      const f = await fixture();
      return { name: `Tee ${randomUUID()}`, type: 'Tee', description: 'x', categoryId: f.category.id, price: 5000, optionTypeIds: [f.size.id] };
    };
    const sku = () => `SKU-${randomUUID()}`;
    return [
      // Categories
      { route: 'GET /api/admin/categories', run: () => GET('/api/admin/categories') },
      { route: 'POST /api/admin/categories', run: () => send('post', '/api/admin/categories', name()) },
      { route: 'POST /api/admin/categories', run: () => send('post', '/api/admin/categories') },
      { route: 'POST /api/admin/categories', run: async () => send('post', '/api/admin/categories', await newCategory()) },
      { route: 'PATCH /api/admin/categories/{id}', run: async () => send('patch', `/api/admin/categories/${(await newCategory()).id}`, name()) },
      { route: 'PATCH /api/admin/categories/{id}', run: () => send('patch', '/api/admin/categories/nope', { slug: 'Bad Slug' }) },
      { route: 'PATCH /api/admin/categories/{id}', run: () => send('patch', '/api/admin/categories/nope', name()) },
      { route: 'PATCH /api/admin/categories/{id}', run: async () => send('patch', `/api/admin/categories/${(await newCategory()).id}`, await newCategory()) },
      { route: 'DELETE /api/admin/categories/{id}', run: async () => DELETE(`/api/admin/categories/${(await newCategory()).id}`) },
      { route: 'DELETE /api/admin/categories/{id}', run: () => DELETE('/api/admin/categories/nope') },
      { route: 'DELETE /api/admin/categories/{id}', run: async () => DELETE(`/api/admin/categories/${(await fixture()).category.id}`) },
      // Option types and values
      { route: 'GET /api/admin/option-types', run: () => GET('/api/admin/option-types') },
      { route: 'POST /api/admin/option-types', run: () => send('post', '/api/admin/option-types', name()) },
      { route: 'POST /api/admin/option-types', run: () => send('post', '/api/admin/option-types') },
      { route: 'POST /api/admin/option-types', run: async () => send('post', '/api/admin/option-types', await newOptionType()) },
      { route: 'PATCH /api/admin/option-types/{id}', run: async () => send('patch', `/api/admin/option-types/${(await newOptionType()).id}`, name()) },
      { route: 'PATCH /api/admin/option-types/{id}', run: () => send('patch', '/api/admin/option-types/nope') },
      { route: 'PATCH /api/admin/option-types/{id}', run: () => send('patch', '/api/admin/option-types/nope', name()) },
      { route: 'PATCH /api/admin/option-types/{id}', run: async () => send('patch', `/api/admin/option-types/${(await newOptionType()).id}`, await newOptionType()) },
      { route: 'DELETE /api/admin/option-types/{id}', run: async () => DELETE(`/api/admin/option-types/${(await newOptionType()).id}`) },
      { route: 'DELETE /api/admin/option-types/{id}', run: () => DELETE('/api/admin/option-types/nope') },
      { route: 'DELETE /api/admin/option-types/{id}', run: async () => DELETE(`/api/admin/option-types/${(await fixture()).size.id}`) },
      { route: 'POST /api/admin/option-types/{id}/values', run: async () => send('post', `/api/admin/option-types/${(await newOptionType()).id}/values`, { value: 'L' }) },
      { route: 'POST /api/admin/option-types/{id}/values', run: async () => send('post', `/api/admin/option-types/${(await newOptionType()).id}/values`) },
      { route: 'POST /api/admin/option-types/{id}/values', run: () => send('post', '/api/admin/option-types/nope/values', { value: 'L' }) },
      { route: 'POST /api/admin/option-types/{id}/values', run: async () => send('post', `/api/admin/option-types/${(await fixture()).size.id}/values`, { value: 'M' }) },
      { route: 'PATCH /api/admin/option-values/{id}', run: async () => send('patch', `/api/admin/option-values/${(await fixture()).value.id}`, { value: 'XL' }) },
      { route: 'PATCH /api/admin/option-values/{id}', run: async () => send('patch', `/api/admin/option-values/${(await fixture()).value.id}`) },
      { route: 'PATCH /api/admin/option-values/{id}', run: () => send('patch', '/api/admin/option-values/nope', { value: 'XL' }) },
      {
        route: 'PATCH /api/admin/option-values/{id}',
        run: async () => {
          const f = await fixture();
          const other = await prisma.optionValue.create({ data: { value: 'S', optionTypeId: f.size.id } });
          return send('patch', `/api/admin/option-values/${other.id}`, { value: 'M' });
        },
      },
      {
        route: 'DELETE /api/admin/option-values/{id}',
        run: async () => DELETE(`/api/admin/option-values/${(await prisma.optionValue.create({ data: { value: 'S', optionTypeId: (await newOptionType()).id } })).id}`),
      },
      { route: 'DELETE /api/admin/option-values/{id}', run: () => DELETE('/api/admin/option-values/nope') },
      { route: 'DELETE /api/admin/option-values/{id}', run: async () => DELETE(`/api/admin/option-values/${(await fixture()).value.id}`) },
      // Products and Variants
      { route: 'GET /api/admin/products', run: async () => { await fixture(); return GET('/api/admin/products'); } },
      { route: 'POST /api/admin/products', run: async () => send('post', '/api/admin/products', await newProductBody()) },
      { route: 'POST /api/admin/products', run: () => send('post', '/api/admin/products') },
      { route: 'POST /api/admin/products', run: async () => send('post', '/api/admin/products', { ...(await newProductBody()), slug: (await fixture()).product.slug }) },
      { route: 'GET /api/admin/products/{id}', run: async () => GET(`/api/admin/products/${(await fixture()).product.id}`) },
      { route: 'GET /api/admin/products/{id}', run: () => GET('/api/admin/products/nope') },
      { route: 'PATCH /api/admin/products/{id}', run: async () => send('patch', `/api/admin/products/${(await fixture()).product.id}`, { name: 'Renamed', archived: false }) },
      { route: 'PATCH /api/admin/products/{id}', run: async () => send('patch', `/api/admin/products/${(await fixture()).product.id}`, { price: -1 }) },
      { route: 'PATCH /api/admin/products/{id}', run: () => send('patch', '/api/admin/products/nope', { name: 'x' }) },
      { route: 'PATCH /api/admin/products/{id}', run: async () => send('patch', `/api/admin/products/${(await fixture()).product.id}`, { optionTypeIds: [] }) },
      {
        route: 'POST /api/admin/products/{id}/variants',
        run: async () => {
          const f = await fixture();
          const v = await prisma.optionValue.create({ data: { value: 'S', optionTypeId: f.size.id } });
          return send('post', `/api/admin/products/${f.product.id}/variants`, { sku: sku(), stock: 3, optionValueIds: [v.id] });
        },
      },
      { route: 'POST /api/admin/products/{id}/variants', run: async () => send('post', `/api/admin/products/${(await fixture()).product.id}/variants`, { sku: sku(), stock: 3, optionValueIds: [] }) },
      { route: 'POST /api/admin/products/{id}/variants', run: () => send('post', '/api/admin/products/nope/variants', { sku: sku(), stock: 3, optionValueIds: [] }) },
      {
        route: 'POST /api/admin/products/{id}/variants',
        run: async () => {
          const f = await fixture();
          return send('post', `/api/admin/products/${f.product.id}/variants`, { sku: sku(), stock: 3, optionValueIds: [f.value.id] });
        },
      },
      { route: 'PATCH /api/admin/variants/{id}', run: async () => send('patch', `/api/admin/variants/${(await fixture(10)).variant.id}`, { stock: 7, expectedStock: 10 }) },
      { route: 'PATCH /api/admin/variants/{id}', run: async () => send('patch', `/api/admin/variants/${(await fixture()).variant.id}`, { stock: 7 }) },
      { route: 'PATCH /api/admin/variants/{id}', run: () => send('patch', '/api/admin/variants/nope', { archived: true }) },
      { route: 'PATCH /api/admin/variants/{id}', run: async () => send('patch', `/api/admin/variants/${(await fixture(10)).variant.id}`, { stock: 7, expectedStock: 9 }) },
      { route: 'GET /api/admin/variants/low-stock', run: async () => { await fixture(1); return GET('/api/admin/variants/low-stock?below=2'); } },
      { route: 'GET /api/admin/variants/low-stock', run: () => GET('/api/admin/variants/low-stock?below=0') },
      // Storefront
      { route: 'GET /api/categories', run: async () => { await fixture(); return guest().get('/api/categories'); } },
      { route: 'GET /api/option-types', run: async () => { await fixture(); return guest().get('/api/option-types'); } },
      { route: 'GET /api/products', run: async () => guest().get(`/api/products?categoryId=${(await fixture()).category.id}`) },
      { route: 'GET /api/products', run: async () => guest().get(`/api/products?categorySlug=${(await fixture()).category.slug}&type=tee&sort=relevance&q=te`) },
      { route: 'GET /api/products', run: () => guest().get('/api/products?sort=cheapest') },
      { route: 'GET /api/products', run: () => guest().get('/api/products?page=0') },
      { route: 'GET /api/products/{idOrSlug}', run: async () => guest().get(`/api/products/${(await fixture()).product.id}`) },
      { route: 'GET /api/products/{idOrSlug}', run: async () => guest().get(`/api/products/${(await fixture()).product.slug}`) },
      { route: 'GET /api/products/{idOrSlug}', run: () => guest().get('/api/products/nope') },
    ];
  };

  const accountCases = (): Case[] => {
    const me = async () => (await theCustomer()).a;
    const newAddress = async () => (await (await me()).post('/api/addresses').send(ADDRESS).expect(201)).body.id as string;
    return [
      // Addresses
      { route: 'GET /api/addresses', run: async () => (await me()).get('/api/addresses') },
      { route: 'POST /api/addresses', run: async () => (await me()).post('/api/addresses').send(ADDRESS) },
      { route: 'POST /api/addresses', run: async () => (await me()).post('/api/addresses').send({}) },
      { route: 'POST /api/addresses', run: async () => (await guestSession()).post('/api/addresses').send(ADDRESS) },
      { route: 'GET /api/addresses/{id}', run: async () => (await me()).get(`/api/addresses/${await newAddress()}`) },
      { route: 'GET /api/addresses/{id}', run: async () => (await me()).get('/api/addresses/nope') },
      { route: 'PATCH /api/addresses/{id}', run: async () => (await me()).patch(`/api/addresses/${await newAddress()}`).send({ city: 'Bandung', line2: '' }) },
      { route: 'PATCH /api/addresses/{id}', run: async () => (await me()).patch(`/api/addresses/${await newAddress()}`).send({ city: '' }) },
      { route: 'PATCH /api/addresses/{id}', run: async () => (await me()).patch('/api/addresses/nope').send({ city: 'Bandung' }) },
      { route: 'DELETE /api/addresses/{id}', run: async () => (await me()).delete(`/api/addresses/${await newAddress()}`) },
      { route: 'DELETE /api/addresses/{id}', run: async () => (await me()).delete('/api/addresses/nope') },
      // Profile
      { route: 'GET /api/profile', run: async () => (await me()).get('/api/profile') },
      { route: 'PATCH /api/profile', run: async () => (await me()).patch('/api/profile').send({ name: 'Ann Renamed', phone: '' }) },
      { route: 'PATCH /api/profile', run: async () => (await me()).patch('/api/profile').send({ name: '' }) },
    ];
  };

  const cartCases = (): Case[] => {
    const me = async () => (await theCustomer()).a;
    // The Customer's Cart with one fresh Variant in it.
    const stocked = async () => {
      const v = await variant();
      await (await me()).post('/api/cart/items').send({ variantId: v.id, quantity: 1 }).expect(200);
      return v.id;
    };
    return [
      // Cart
      { route: 'GET /api/cart', run: async () => { await stocked(); return (await me()).get('/api/cart'); } },
      { route: 'POST /api/cart/items', run: async () => (await me()).post('/api/cart/items').send({ variantId: (await variant()).id, quantity: 2 }) },
      { route: 'POST /api/cart/items', run: async () => (await me()).post('/api/cart/items').send({}) },
      { route: 'POST /api/cart/items', run: async () => (await me()).post('/api/cart/items').send({ variantId: 'nope', quantity: 1 }) },
      { route: 'PUT /api/cart/items/{variantId}', run: async () => (await me()).put(`/api/cart/items/${await stocked()}`).send({ quantity: 3 }) },
      { route: 'PUT /api/cart/items/{variantId}', run: async () => (await me()).put(`/api/cart/items/${await stocked()}`).send({ quantity: 0 }) },
      { route: 'PUT /api/cart/items/{variantId}', run: async () => (await me()).put('/api/cart/items/nope').send({ quantity: 1 }) },
      { route: 'DELETE /api/cart/items/{variantId}', run: async () => (await me()).delete(`/api/cart/items/${await stocked()}`) },
      { route: 'DELETE /api/cart/items/{variantId}', run: async () => (await me()).delete('/api/cart/items/nope') },
      // Store settings
      { route: 'GET /api/admin/settings', run: async () => (await theAdmin()).get('/api/admin/settings') },
      // Writes back the current fee, so other test files see the Store as they expect.
      {
        route: 'PUT /api/admin/settings',
        run: async () => {
          const { shippingFee } = await prisma.storeSettings.findUniqueOrThrow({ where: { id: 1 } });
          return (await theAdmin()).put('/api/admin/settings').send({ shippingFee });
        },
      },
      { route: 'PUT /api/admin/settings', run: async () => (await theAdmin()).put('/api/admin/settings').send({ shippingFee: -1 }) },
    ];
  };

  const mediaCases = (): Case[] => [
    // Uploads
    { route: 'POST /api/admin/uploads', run: async () => (await theAdmin()).post('/api/admin/uploads').send({ contentType: 'image/png', size: 1000 }) },
    { route: 'POST /api/admin/uploads', run: async () => (await theAdmin()).post('/api/admin/uploads').send({ contentType: 'image/svg+xml', size: 1000 }) },
    // Health
    { route: 'GET /api/health', run: () => t.http().get('/api/health') },
    {
      route: 'GET /api/health',
      run: () => {
        vi.spyOn(t.app.get(RedisService), 'ping').mockRejectedValueOnce(new Error('down'));
        return t.http().get('/api/health');
      },
    },
  ];

  // The contract: each case's real response is documented, and fits the documented schema.
  const ajv = addFormats(new Ajv({ strict: false }));
  const cases = [...ordersCases(), ...catalogCases(), ...accountCases(), ...cartCases(), ...mediaCases()];
  const seen = new Map<string, Set<string>>();

  // The status is documented, and the body fits the schema documented for it.
  const check = (route: string, res: request.Response) => {
    const documented = operation(route)?.responses?.[String(res.status)] as { content?: Record<string, { schema?: object }> } | undefined;
    expect(documented, `${route} answered ${res.status}, which is not documented. Body: ${res.text}`).toBeDefined();
    const schema = documented!.content?.['application/json']?.schema;
    if (schema) {
      expect(res.headers['content-type']).toMatch(/json/);
      const validate = ajv.compile(schema);
      expect(validate(res.body), `${route} ${res.status}: ${ajv.errorsText(validate.errors)} in ${res.text}`).toBe(true);
    } else {
      expect(res.text, `${route} ${res.status} is documented without a body`).toBe('');
    }
    seen.set(route, (seen.get(route) ?? new Set()).add(String(res.status)));
  };

  it.each(cases)('$route answers with a documented status and body', async ({ route, run }) => check(route, await run()));

  // Every route that needs a session, found from the document: Guests get 401, and Customers get 403 on Admin routes.
  it('refuses Guests with 401 and Customers on Admin routes with 403', async () => {
    const customerAgent = (await theCustomer()).a;
    const secured = Object.entries(doc.paths)
      .filter(([path]) => !path.startsWith('/api/auth/'))
      .flatMap(([path, item]) =>
        (Object.entries(item) as [Method, { security?: unknown[]; 'x-admin-only'?: boolean }][])
          .filter(([, op]) => op.security)
          .map(([method, op]) => ({ route: `${method.toUpperCase()} ${path}`, method, url: path.replace(/\{\w+\}/g, 'x'), admin: op['x-admin-only'] === true })),
      );
    expect(secured.length).toBeGreaterThan(0);
    for (const { route, method, url, admin } of secured) {
      check(route, await t.http()[method](url).send({}));
      if (admin) check(route, await customerAgent[method](url).send({}));
    }
  });

  it('has a case for every route, and for every status each documents', () => {
    expect(servedRoutes(t).filter((r) => !seen.has(r)), 'routes no case exercises').toEqual([]);
    for (const [route, statuses] of seen) {
      const documented = Object.keys(operation(route)!.responses).filter((s) => s !== 'default');
      expect(documented.filter((s) => !statuses.has(s)), `${route} documents statuses no case covers`).toEqual([]);
    }
  });
});

describe('OpenAPI docs flag', () => {
  it('serves no docs when API_DOCS=false', async () => {
    vi.stubEnv('API_DOCS', 'false');
    const t = await createTestApp();
    try {
      await t.http().get('/docs').expect(404);
      await t.http().get('/docs-json').expect(404);
      await t.http().get('/api/auth/open-api/generate-schema').expect(404);
    } finally {
      await t.close();
      vi.unstubAllEnvs();
    }
  });
});
