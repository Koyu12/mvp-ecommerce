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
import { FakeGoogle } from './fakes';
import { createTestApp, TestApp } from './test-app';

const ORIGIN = 'http://localhost:3000';
const PASSWORD = 'correct-horse-battery';
type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

const ADMIN_ROUTES = [
  ['GET', '/api/admin/orders'],
  ['GET', '/api/admin/orders/{id}'],
  ['POST', '/api/admin/orders/{id}/ship'],
  ['POST', '/api/admin/orders/{id}/cancel'],
  ['POST', '/api/admin/orders/{id}/complete'],
] as const;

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
  const variant = async (stock = 10) => {
    const category = await prisma.category.create({ data: { name: `Cat ${randomUUID()}` } });
    const size = await prisma.optionType.create({ data: { name: `Size ${randomUUID()}`, values: { create: { value: 'M' } } }, include: { values: true } });
    const product = await prisma.product.create({
      data: {
        name: 'Tee',
        description: 'A tee',
        categoryId: category.id,
        price: 100_000,
        optionTypes: { connect: { id: size.id } },
        variants: { create: { sku: `SKU-${randomUUID()}`, stock, optionValues: { connect: { id: size.values[0]!.id } } } },
      },
      include: { variants: true },
    });
    return product.variants[0]!;
  };

  // A Customer, and their Order for 2 units of a fresh Variant, moved straight to `status`.
  const order = async (status: 'pending_payment' | 'paid' | 'shipped' | 'completed' | 'cancelled' = 'pending_payment') => {
    const c = await customer();
    const tee = await variant();
    await c.a.post('/api/cart/items').send({ variantId: tee.id, quantity: 2 }).expect(200);
    const { body } = await c.a.post('/api/orders').set('Idempotency-Key', randomUUID()).send({ addressId: c.address.id }).expect(201);
    if (status !== 'pending_payment') {
      const shipped = status === 'shipped' ? { courier: 'JNE', trackingNumber: 'JNE1', shippedAt: new Date() } : {};
      await prisma.order.update({ where: { id: body.id }, data: { status, ...shipped } });
    }
    return { ...c, id: body.id as string, number: body.number as string, total: body.total as number };
  };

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
      { route: 'POST /api/orders', run: async () => { const c = await customer(); const v = await variant(); await c.a.post('/api/cart/items').send({ variantId: v.id, quantity: 1 }); return c.a.post('/api/orders').set('Idempotency-Key', randomUUID()).send({ addressId: c.address.id }); } },
      { route: 'POST /api/orders', run: async () => { const c = await customer(); return c.a.post('/api/orders').send({ addressId: c.address.id }); } },
      { route: 'POST /api/orders', run: async () => { const c = await customer(); return c.a.post('/api/orders').set('Idempotency-Key', randomUUID()).send({ addressId: 'nope' }); } },
      { route: 'POST /api/orders', run: async () => { const c = await customer(); const v = await variant(1); await c.a.post('/api/cart/items').send({ variantId: v.id, quantity: 1 }); await prisma.variant.update({ where: { id: v.id }, data: { stock: 0 } }); return c.a.post('/api/orders').set('Idempotency-Key', randomUUID()).send({ addressId: c.address.id }); } },
      { route: 'POST /api/orders', run: async () => { const c = await customer(); const v = await variant(); await c.a.post('/api/cart/items').send({ variantId: v.id, quantity: 1 }); t.payments.failNext = 1; return c.a.post('/api/orders').set('Idempotency-Key', randomUUID()).send({ addressId: c.address.id }); } },
      { route: 'POST /api/orders', run: async () => guest().post('/api/orders').send({}) },
      // The Customer's Orders
      { route: 'GET /api/orders', run: async () => (await order()).a.get('/api/orders') },
      { route: 'GET /api/orders', run: async () => guest().get('/api/orders') },
      { route: 'GET /api/orders/{id}', run: async () => { const o = await order('shipped'); return o.a.get(`/api/orders/${o.id}`); } },
      { route: 'GET /api/orders/{id}', run: async () => (await customer()).a.get('/api/orders/nope') },
      { route: 'GET /api/orders/{id}', run: async () => guest().get('/api/orders/x') },
      { route: 'POST /api/orders/{id}/cancel', run: async () => { const o = await order(); return o.a.post(`/api/orders/${o.id}/cancel`); } },
      { route: 'POST /api/orders/{id}/cancel', run: async () => { const o = await order('paid'); return o.a.post(`/api/orders/${o.id}/cancel`); } },
      { route: 'POST /api/orders/{id}/cancel', run: async () => (await customer()).a.post('/api/orders/nope/cancel') },
      { route: 'POST /api/orders/{id}/cancel', run: async () => guest().post('/api/orders/x/cancel') },
      { route: 'POST /api/orders/{id}/pay', run: async () => { const o = await order(); return o.a.post(`/api/orders/${o.id}/pay`); } },
      { route: 'POST /api/orders/{id}/pay', run: async () => { const o = await order('cancelled'); return o.a.post(`/api/orders/${o.id}/pay`); } },
      { route: 'POST /api/orders/{id}/pay', run: async () => { const o = await order(); await prisma.order.update({ where: { id: o.id }, data: { paymentUrl: null } }); t.payments.failNext = 1; return o.a.post(`/api/orders/${o.id}/pay`); } },
      { route: 'POST /api/orders/{id}/pay', run: async () => (await customer()).a.post('/api/orders/nope/pay') },
      { route: 'POST /api/orders/{id}/pay', run: async () => guest().post('/api/orders/x/pay') },
      { route: 'POST /api/orders/{id}/received', run: async () => { const o = await order('shipped'); return o.a.post(`/api/orders/${o.id}/received`); } },
      { route: 'POST /api/orders/{id}/received', run: async () => { const o = await order(); return o.a.post(`/api/orders/${o.id}/received`); } },
      { route: 'POST /api/orders/{id}/received', run: async () => (await customer()).a.post('/api/orders/nope/received') },
      { route: 'POST /api/orders/{id}/received', run: async () => guest().post('/api/orders/x/received') },
      // Admin
      ...ADMIN_ROUTES.map(([method, path]): Case => ({ route: `${method} ${path}`, run: async () => (await customer()).a[method.toLowerCase() as 'get' | 'post'](path.replace('{id}', 'x')) })),
      ...ADMIN_ROUTES.map(([method, path]): Case => ({ route: `${method} ${path}`, run: async () => guest()[method.toLowerCase() as 'get' | 'post'](path.replace('{id}', 'x')) })),
      { route: 'GET /api/admin/orders', run: async () => { await order(); return (await admin()).get('/api/admin/orders'); } },
      { route: 'GET /api/admin/orders', run: async () => (await admin()).get('/api/admin/orders?status=lost') },
      { route: 'GET /api/admin/orders/{id}', run: async () => { const o = await order('shipped'); return (await admin()).get(`/api/admin/orders/${o.id}`); } },
      { route: 'GET /api/admin/orders/{id}', run: async () => (await admin()).get('/api/admin/orders/nope') },
      { route: 'POST /api/admin/orders/{id}/ship', run: async () => { const o = await order('paid'); return (await admin()).post(`/api/admin/orders/${o.id}/ship`).send(SHIP); } },
      { route: 'POST /api/admin/orders/{id}/ship', run: async () => { const o = await order('paid'); return (await admin()).post(`/api/admin/orders/${o.id}/ship`).send({ courier: 'JNE' }); } },
      { route: 'POST /api/admin/orders/{id}/ship', run: async () => { const o = await order(); return (await admin()).post(`/api/admin/orders/${o.id}/ship`).send(SHIP); } },
      { route: 'POST /api/admin/orders/{id}/ship', run: async () => (await admin()).post('/api/admin/orders/nope/ship').send(SHIP) },
      { route: 'POST /api/admin/orders/{id}/cancel', run: async () => { const o = await order('paid'); return (await admin()).post(`/api/admin/orders/${o.id}/cancel`); } },
      { route: 'POST /api/admin/orders/{id}/cancel', run: async () => { const o = await order('shipped'); return (await admin()).post(`/api/admin/orders/${o.id}/cancel`); } },
      { route: 'POST /api/admin/orders/{id}/cancel', run: async () => (await admin()).post('/api/admin/orders/nope/cancel') },
      { route: 'POST /api/admin/orders/{id}/complete', run: async () => { const o = await order('shipped'); return (await admin()).post(`/api/admin/orders/${o.id}/complete`); } },
      { route: 'POST /api/admin/orders/{id}/complete', run: async () => { const o = await order('paid'); return (await admin()).post(`/api/admin/orders/${o.id}/complete`); } },
      { route: 'POST /api/admin/orders/{id}/complete', run: async () => (await admin()).post('/api/admin/orders/nope/complete') },
      // The Midtrans webhook
      { route: 'POST /api/payments/notification', run: async () => notify(await order()) },
      { route: 'POST /api/payments/notification', run: async () => guest().post('/api/payments/notification').send({}) },
      { route: 'POST /api/payments/notification', run: async () => notify(await order(), { signature_key: 'f'.repeat(128) }) },
    ];
  };

  // The contract: each case's real response is documented, and fits the documented schema.
  const ajv = addFormats(new Ajv({ strict: false }));
  const cases = [...ordersCases()];
  const seen = new Map<string, Set<string>>();

  it.each(cases)('$route answers with a documented status and body', async ({ route, run }) => {
    const res = await run();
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
  });

  it('has a case for every status each tested route documents', () => {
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
