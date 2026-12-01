import { betterAuth } from 'better-auth';
import { prismaAdapter } from 'better-auth/adapters/prisma';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import type { ModuleRef } from '@nestjs/core';
import { admin, anonymous, openAPI } from 'better-auth/plugins';
import { createAccessControl } from 'better-auth/plugins/access';
import { ADMIN, isAdmin, normaliseEmail } from '@mvp/shared';
import { docsEnabled } from '../common/docs';
import { windowLimiter } from '../common/window-limiter';
import { Clock } from '../infra/clock';
import { EmailQueue } from '../email/email.queue';
import { PrismaService } from '../infra/prisma.service';
import { OrdersService } from '../orders/orders.service';

export const AUTH = Symbol('AUTH');

// Admins may only list users and promote them (spec #1); every other /admin/* route answers 403.
const ac = createAccessControl({ user: ['list', 'set-role'] } as const);
const roles = { admin: ac.newRole({ user: ['list', 'set-role'] }), customer: ac.newRole({ user: [] }) };

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Better Auth owns signup, login, verification and password reset under /api/auth/*.
// `modules` finds OrdersService when a Guest signs in: OrdersModule imports this module, so it can't be injected here.
export function createAuth(prisma: PrismaService, emails: EmailQueue, clock: Clock, modules: ModuleRef) {
  // IP limits alone fall to a spoofed X-Forwarded-For or many IPs; these cap guesses per account.
  const loginPerEmail = windowLimiter(clock, 10, FIFTEEN_MINUTES);
  const resetRequestPerEmail = windowLimiter(clock, 3, FIFTEEN_MINUTES);

  return betterAuth({
    // The web origin: email links and cookies go through the Next.js /api proxy (ADR 0001).
    baseURL: process.env.BETTER_AUTH_URL ?? 'http://localhost:3000',
    database: prismaAdapter(prisma, { provider: 'postgresql' }),
    plugins: [
      // Adds `role` and the /admin/* routes, open to Admins only and limited by `roles` above.
      admin({ ac, roles, defaultRole: 'customer', adminRoles: [ADMIN] }),
      // Guests (ADR 0005): POST /sign-in/anonymous gives a visitor a session with a placeholder email, so the Cart and
      // checkout work without an account. On sign-in or sign-up the Guest's Cart and Orders move to the account, then
      // the plugin deletes the anonymous user (which fails, and is only logged, if an Order is still on it).
      // shortcut: anonymous users with no Orders are never deleted; add a job removing those idle for weeks when the user table grows.
      anonymous({
        onLinkAccount: ({ anonymousUser, newUser }) =>
          modules.get(OrdersService, { strict: false }).adoptGuest(anonymousUser.user.id, newUser.user.id),
      }),
      // Describes /api/auth/* for /docs-json. Off with the docs; its own Scalar page is off always.
      ...(docsEnabled() ? [openAPI({ disableDefaultReference: true })] : []),
    ],
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      sendResetPassword: ({ user, url }) =>
        emails.enqueue({ to: user.email, subject: 'Reset your password', text: `Reset your password: ${url}` }),
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        // Guests are not Customers, so the Admin's user list leaves them out. This replaces any filter the client sent.
        if (ctx.path === '/admin/list-users') {
          return { context: { query: { ...ctx.query, filterField: 'isAnonymous', filterValue: false, filterOperator: 'eq' } } };
        }
        const email: unknown = ctx.body?.email;
        if (typeof email !== 'string') return;
        const key = normaliseEmail(email);

        if (ctx.path === '/sign-in/email') {
          if (!loginPerEmail(key)) throw new APIError('TOO_MANY_REQUESTS', { message: 'Too many login attempts' });
          // Admins sign in with Google only (ADR 0004); answer as for a wrong password so this doesn't reveal Admin emails.
          const user = await prisma.user.findUnique({ where: { email: key }, select: { role: true } });
          if (isAdmin(user)) {
            throw new APIError('UNAUTHORIZED', { code: 'INVALID_EMAIL_OR_PASSWORD', message: 'Invalid email or password' });
          }
        }
        if (ctx.path === '/request-password-reset' && !resetRequestPerEmail(key)) {
          throw new APIError('TOO_MANY_REQUESTS', { message: 'Too many reset requests' });
        }
      }),
    },
    advanced: {
      // The client IP for the limits below. The edge proxy in front of the web app must overwrite this
      // header with the real client address: Next.js keeps a client-sent value, so without that edge
      // a client can pick its own IP and only the per-email limits above still hold.
      ipAddress: { ipAddressHeaders: ['x-forwarded-for'] },
    },
    rateLimit: {
      // On in every environment (Better Auth's default is production only), so tests see real limits.
      enabled: true,
      // shortcut: in-memory counters reset on restart and are per process; move to `customStorage` on Redis or `storage: 'database'` when the API runs more than one instance.
      storage: 'memory',
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/sign-up/email': { window: 60, max: 5 },
        '/request-password-reset': { window: 60, max: 3 },
        '/reset-password': { window: 60, max: 5 },
        // Each call makes a user row.
        '/sign-in/anonymous': { window: 60, max: 10 },
      },
    },
    account: {
      // Better Auth's default refuses to link Google to an unverified password account (see
      // docs/notes/4-google-linking.md). We link instead, and the hook below drops that password.
      accountLinking: { requireLocalEmailVerified: false },
    },
    databaseHooks: {
      user: {
        update: {
          // An anonymous user is never an Admin (ADR 0005). The database refuses it too; this answers 400 instead of 500.
          // Runs after the admin plugin checked the caller is an Admin, so it reveals nothing to anyone else.
          before: async (data, ctx) => {
            if (ctx?.path !== '/admin/set-role' || !isAdmin({ role: data.role })) return;
            const target = await prisma.user.findUnique({ where: { id: String(ctx.body?.userId) }, select: { isAnonymous: true } });
            if (target?.isAnonymous) throw new APIError('BAD_REQUEST', { message: 'A Guest cannot be an Admin' });
          },
          // A session made by password sign-in must not become an Admin session (ADR 0004): promotion
          // signs the user out everywhere, so their next session comes from Google.
          after: async (user, ctx) => {
            if (ctx?.path === '/admin/set-role' && isAdmin({ role: user.role })) {
              await prisma.session.deleteMany({ where: { userId: user.id } });
            }
          },
        },
      },
      account: {
        create: {
          // Pre-account takeover: a password set on an email nobody verified may belong to someone else,
          // so it stops working once the real owner proves the email through Google. Runs before
          // Better Auth marks the user verified, so `emailVerified: false` still identifies that case.
          after: async (account) => {
            if (account.providerId === 'credential') return;
            await prisma.account.deleteMany({
              where: { userId: account.userId, providerId: 'credential', user: { emailVerified: false } },
            });
          },
        },
      },
    },
    socialProviders: {
      // Google reports email_verified, so a new user arrives verified and links by email to an existing one.
      google: { clientId: process.env.GOOGLE_CLIENT_ID ?? '', clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '' },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendVerificationEmail: ({ user, url }) =>
        emails.enqueue({ to: user.email, subject: 'Verify your email', text: `Verify your email: ${url}` }),
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;
