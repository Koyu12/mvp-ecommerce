import { BadGatewayException, BadRequestException, ConflictException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import {
  type AdminOrder,
  type AdminOrderSummary,
  type CheckoutInput,
  effectivePrice,
  formatOrderNumber,
  jakartaDayStart,
  normaliseEmail,
  normalisePhone,
  type Order,
  type OrderCustomer,
  orderNumberDay,
  type OrderStatus,
  type OrderSummary,
  orderTotal,
  payBefore,
  PAYMENT_WINDOW_MS,
  type ShipInput,
  type ShortItem,
  type TrackOrderInput,
} from '@mvp/shared';
import { Prisma } from '@prisma/client';
import { AddressesService } from '../account/addresses.service';
import { ProfileService } from '../account/profile.service';
import { UsersService } from '../auth/users.service';
import { CartService } from '../cart/cart.service';
import { StockService } from '../catalog/stock.service';
import { webUrl } from '../common/web-url';
import { EmailQueue, orderEmailJobId } from '../email/email.queue';
import { Clock } from '../infra/clock';
import { PrismaService } from '../infra/prisma.service';
import { isPaidStatus, isValidSignature } from '../payments/midtrans';
import type { MidtransNotification } from '../payments/notification.schema';
import { PaymentGateway } from '../payments/payment-gateway';
import { SettingsService } from '../settings/settings.service';

const SUMMARY_FIELDS = {
  id: true,
  number: true,
  status: true,
  total: true,
  createdAt: true,
  items: { orderBy: { position: 'asc' }, select: { productName: true, options: true, quantity: true, image: true } },
} satisfies Prisma.OrderSelect;
const ORDER_FIELDS = {
  ...SUMMARY_FIELDS,
  subtotal: true,
  shippingFee: true,
  recipientName: true,
  phone: true,
  line1: true,
  line2: true,
  district: true,
  city: true,
  region: true,
  postalCode: true,
  note: true,
  contactEmail: true,
  contactPhone: true,
  paymentUrl: true,
  paymentMethod: true,
  paidAt: true,
  courier: true,
  trackingNumber: true,
  shippedAt: true,
  items: {
    orderBy: { position: 'asc' },
    select: { variantId: true, productName: true, sku: true, options: true, image: true, unitPrice: true, quantity: true, lineTotal: true },
  },
} satisfies Prisma.OrderSelect;
type OrderRow = Prisma.OrderGetPayload<{ select: typeof ORDER_FIELDS }>;

// The summary of an Order row; a full row's items are a superset of the summary's, so it fits both.
const toSummary = (o: Prisma.OrderGetPayload<{ select: typeof SUMMARY_FIELDS }>): OrderSummary => ({
  id: o.id,
  number: o.number,
  status: o.status,
  total: o.total,
  createdAt: o.createdAt.toISOString(),
  payBefore: o.status === 'pending_payment' ? payBefore(o.createdAt).toISOString() : null,
  items: o.items.map(({ productName, options, quantity, image }) => ({ productName, options, quantity, image })),
});
const toOrder = ({
  id,
  number,
  status,
  total,
  createdAt,
  subtotal,
  shippingFee,
  items,
  paymentUrl,
  paymentMethod,
  paidAt,
  courier,
  trackingNumber,
  shippedAt,
  contactEmail,
  contactPhone,
  ...address
}: OrderRow): Order => ({
  ...toSummary({ id, number, status, total, createdAt, items }),
  subtotal,
  shippingFee,
  items,
  address,
  contact: { email: contactEmail, phone: contactPhone },
  paymentUrl,
  paymentMethod,
  paidAt: paidAt?.toISOString() ?? null,
  shipment: courier && trackingNumber && shippedAt ? { courier, trackingNumber, shippedAt: shippedAt.toISOString() } : null,
});
const CUSTOMER_FIELDS = { user: { select: { name: true, email: true, isAnonymous: true } }, recipientName: true, contactEmail: true } satisfies Prisma.OrderSelect;
// A Guest's account has a placeholder email and name, so their Order shows the recipient and the contact email.
const toCustomer = ({ user, recipientName, contactEmail }: Prisma.OrderGetPayload<{ select: typeof CUSTOMER_FIELDS }>): OrderCustomer =>
  user.isAnonymous ? { name: recipientName, email: contactEmail, guest: true } : { name: user.name, email: user.email, guest: false };
const DAY_MS = 24 * 60 * 60 * 1000;
// Final failures. In Snap `deny` alone isn't final (the Customer may try another method), but past the deadline it is.
const FAILED = new Set(['expire', 'cancel', 'deny', 'failure']);

// Checkout and a Customer's or Guest's Orders. Every read is scoped to the session's user, so another's Order answers 404.
@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
    private readonly emails: EmailQueue,
    private readonly clock: Clock,
    private readonly gateway: PaymentGateway,
    private readonly cart: CartService,
    private readonly addresses: AddressesService,
    private readonly profiles: ProfileService,
    private readonly stock: StockService,
    private readonly users: UsersService,
  ) {}

  // Buys the Customer's whole Cart as one pending_payment Order and starts its payment. Idempotent per Customer and key:
  // a repeat, or a concurrent duplicate, returns the first Order and changes nothing, except starting a payment that failed.
  async checkout(user: { id: string; email: string; isAnonymous?: boolean | null }, idempotencyKey: string, input: CheckoutInput): Promise<Order> {
    const existing = await this.findByKey(user.id, idempotencyKey);
    if (existing) return this.withPayment(existing);
    const contact = await this.contact(user, input);
    let orderId: string;
    try {
      orderId = await this.prisma.$transaction((tx) => this.place(tx, user.id, idempotencyKey, input, contact), {
        // Concurrent checkouts queue on the same Variant rows, so give them room to wait their turn.
        maxWait: 10_000,
        timeout: 10_000,
      });
    } catch (error) {
      // A concurrent request with the same key won: its Order fails our insert on the unique key,
      // or its reservation leaves our Stock short. Either way, answer with its Order.
      const winner = await this.findByKey(user.id, idempotencyKey);
      if (winner) return this.withPayment(winner);
      throw error;
    }
    const order = await this.get(user.id, orderId);
    // The email carries the payment link, so it waits for it. If the gateway failed, it goes out with the Order page link only.
    const placed = await this.withPayment(order).catch(async (error: unknown) => {
      await this.queueCreatedEmail(order);
      throw error;
    });
    await this.queueCreatedEmail(placed);
    return placed;
  }

  // The Order's contact. A Guest's account email is a placeholder, so a Guest must give both; a Customer defaults to
  // their account email and profile phone. A null phone means the recipient's, taken in place().
  private async contact(user: { id: string; email: string; isAnonymous?: boolean | null }, { email, phone }: CheckoutInput) {
    if (user.isAnonymous && (!email || !phone)) throw new BadRequestException('email and phone: a Guest must give a contact email and phone');
    return {
      email: normaliseEmail(email ?? user.email),
      phone: phone ?? (user.isAnonymous ? null : (await this.profiles.get(user.id)).phone),
    };
  }

  // "Pay now": the user's pending Order with its payment page, starting the payment if checkout couldn't.
  async pay(userId: string, id: string): Promise<Order> {
    const order = await this.get(userId, id);
    const open = order.status === 'pending_payment' && this.clock.now().getTime() < Date.parse(order.createdAt) + PAYMENT_WINDOW_MS;
    if (!open) throw new ConflictException(`This Order can no longer be paid; it is ${order.status.replace('_', ' ')}`);
    return this.withPayment(order);
  }

  // A failed gateway call answers 502; retrying with the same key, or "Pay now", creates the payment then.
  private async withPayment(order: Order): Promise<Order> {
    if (order.status !== 'pending_payment' || order.paymentUrl) return order;
    return { ...order, paymentUrl: await this.startPayment(order) };
  }

  // Returns the Order's payment page URL, creating the Snap payment the first time. A second Snap payment for the
  // same order_id would invalidate the first, so the Order row stays locked while one request creates it.
  private async startPayment(order: Order): Promise<string> {
    return this.prisma.$transaction(
      async (tx) => {
        const [row] = await tx.$queryRaw<[{ paymentUrl: string | null }]>`SELECT "paymentUrl" FROM "order" WHERE id = ${order.id} FOR UPDATE`;
        if (row.paymentUrl) return row.paymentUrl;
        let paymentUrl: string;
        try {
          paymentUrl = await this.gateway.createPayment({
            orderNumber: order.number,
            total: order.total,
            items: [
              ...order.items.map((i) => ({ id: i.sku, name: [i.productName, ...i.options].join(' '), price: i.unitPrice, quantity: i.quantity })),
              { id: 'SHIPPING', name: 'Shipping fee', price: order.shippingFee, quantity: 1 },
            ],
            customer: { name: order.address.recipientName, email: order.contact.email, phone: order.contact.phone },
            method: order.paymentMethod ?? undefined,
            startTime: new Date(order.createdAt),
            expiryMinutes: PAYMENT_WINDOW_MS / 60_000,
            finishUrl: `${webUrl()}/pembayaran/${order.id}`,
          });
        } catch (error) {
          this.logger.error(`Could not start the payment for ${order.number}`, error);
          throw new BadGatewayException('The payment could not be started. Please try again.');
        }
        await tx.order.update({ where: { id: order.id }, data: { paymentUrl } });
        return paymentUrl;
      },
      // Midtrans answers within seconds; give concurrent duplicates room to wait for the lock.
      { maxWait: 20_000, timeout: 20_000 },
    );
  }

  // shortcut: every Order in one response; add paging when Customers have many Orders.
  async list(userId: string): Promise<OrderSummary[]> {
    const rows = await this.prisma.order.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: SUMMARY_FIELDS,
    });
    return rows.map(toSummary);
  }

  async get(userId: string, id: string): Promise<Order> {
    const row = await this.prisma.order.findFirst({ where: { id, userId }, select: ORDER_FIELDS });
    if (!row) throw new NotFoundException();
    return toOrder(row);
  }

  // Admin views of every Customer's Orders.
  // shortcut: every matching Order in one response; add paging when the Admin list grows past a few thousand.
  async adminList({ status, from, to }: { status?: Order['status']; from?: string; to?: string }): Promise<AdminOrderSummary[]> {
    const rows = await this.prisma.order.findMany({
      where: {
        status,
        createdAt: { gte: from ? jakartaDayStart(from) : undefined, lt: to ? new Date(jakartaDayStart(to).getTime() + DAY_MS) : undefined },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { ...SUMMARY_FIELDS, ...CUSTOMER_FIELDS },
    });
    return rows.map((row) => ({ ...toSummary(row), customer: toCustomer(row) }));
  }

  async adminGet(id: string): Promise<AdminOrder> {
    const row = await this.prisma.order.findUnique({ where: { id }, select: { ...ORDER_FIELDS, ...CUSTOMER_FIELDS } });
    if (!row) throw new NotFoundException();
    const { user, ...order } = row;
    return { ...toOrder(order), customer: toCustomer({ ...order, user }) };
  }

  // paid -> shipped, once: the status-guarded update ships an Order a single time, so a repeat returns it unchanged.
  async ship(id: string, { courier, trackingNumber }: ShipInput): Promise<AdminOrder> {
    const { count } = await this.prisma.order.updateMany({
      where: { id, status: 'paid' },
      data: { status: 'shipped', courier, trackingNumber, shippedAt: this.clock.now() },
    });
    const order = await this.guarded(count > 0, () => this.adminGet(id), 'shipped', (s) => `Only a paid Order can be shipped; this one is ${s}`);
    if (!count) return order;
    await this.emails.enqueueAfterCommit(
      {
        to: order.contact.email,
        subject: `Order ${order.number} shipped`,
        text: [
          `Your Order ${order.number} is on its way.`,
          `Courier: ${courier}`,
          `Tracking number: ${trackingNumber}`,
          `See your Order: ${await this.orderLink(order)}`,
        ].join('\n'),
      },
      orderEmailJobId(id, 'shipped'),
    );
    return order;
  }

  // The Admin cancels a pending_payment or paid Order through the same status-guarded end as the Customer, so a repeat
  // or a racing cancel or expiry returns Stock once. The refund of a paid Order is done by hand in Midtrans.
  async adminCancel(id: string): Promise<AdminOrder> {
    const before = await this.adminGet(id);
    const ended = await this.end(id, 'cancelled', { from: ['pending_payment', 'paid'] });
    const order = await this.guarded(ended, () => this.adminGet(id), 'cancelled', (s) => `Only a pending or paid Order can be cancelled; this one is ${s}`);
    if (!ended) return order;
    await this.queueEndedEmail(
      ended,
      'cancelled',
      `Your Order ${ended.number} has been cancelled by the Store. If you already paid, your payment will be refunded.\nSee your Order: ${await this.orderLink(ended)}`,
    );
    if (before.status === 'pending_payment') await this.expirePayment(ended.number);
    return order;
  }

  // The Admin completes a shipped Order. A repeat returns it unchanged; any other status is refused.
  async adminComplete(id: string): Promise<AdminOrder> {
    return this.guarded(await this.complete(id), () => this.adminGet(id), 'completed', (s) => `Only a shipped Order can be completed; this one is ${s}`);
  }

  // The Customer confirms their own shipped Order arrived ("Order received"). A repeat returns it unchanged.
  async received(userId: string, id: string): Promise<Order> {
    return this.guarded(await this.complete(id, userId), () => this.get(userId, id), 'completed', (s) => `A ${s.replace('_', ' ')} Order can't be marked received`);
  }

  // shipped -> completed, guarded by status so the Customer, the Admin and the auto-complete job complete it once.
  private async complete(id: string, userId?: string): Promise<boolean> {
    const { count } = await this.prisma.order.updateMany({ where: { id, userId, status: 'shipped' }, data: { status: 'completed' } });
    return count > 0;
  }

  // The auto-complete job: completes every Order shipped before `shippedBefore`, with the same status guard.
  async completeShippedBefore(shippedBefore: Date): Promise<void> {
    await this.prisma.order.updateMany({ where: { status: 'shipped', shippedAt: { lt: shippedBefore } }, data: { status: 'completed' } });
  }

  // After a status-guarded change: the Order as it is now. When the change moved nothing, a repeat that already
  // reached `target` returns it unchanged and any other status answers 409 with `refusal`.
  private async guarded<T extends { status: OrderStatus }>(
    moved: unknown,
    current: () => Promise<T>,
    target: OrderStatus,
    refusal: (status: OrderStatus) => string,
  ): Promise<T> {
    const order = await current();
    if (!moved && order.status !== target) throw new ConflictException(refusal(order.status));
    return order;
  }

  private async findByKey(userId: string, idempotencyKey: string): Promise<Order | null> {
    const row = await this.prisma.order.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey } }, select: ORDER_FIELDS });
    return row && toOrder(row);
  }

  // One transaction: reprice from the catalog, reserve Stock (ADR 0002), create the Order with its copies, clear the Cart.
  private async place(
    tx: Prisma.TransactionClient,
    userId: string,
    idempotencyKey: string,
    { addressId, address: typed, paymentMethod }: CheckoutInput,
    contact: { email: string; phone: string | null },
  ): Promise<string> {
    // Waits while a Guest's sign-in moves this Cart (adoptGuest), so the Cart is bought before it moves or not at all.
    await tx.$executeRaw`SELECT 1 FROM "user" WHERE id = ${userId} FOR SHARE`;
    const address = typed ?? (await this.addresses.getOwned(tx, userId, String(addressId)));
    if (!address) throw new NotFoundException('addressId: no such Address');

    const lines = await this.cart.checkoutLines(tx, userId);
    if (!lines.length) throw new BadRequestException('Your Cart is empty');

    // Archived Variants can't be bought, so they are not reserved and count as none left.
    const isArchived = (v: (typeof lines)[number]['variant']) => v.archived || v.product.archived;
    const toReserve = lines.filter((l) => !isArchived(l.variant)).map((l) => ({ variantId: l.variant.id, quantity: l.quantity }));
    const left = new Map((await this.stock.reserve(tx, toReserve)).map((s) => [s.variantId, s.available]));
    const short: ShortItem[] = lines
      .filter(({ variant: v }) => isArchived(v) || left.has(v.id))
      .map(({ quantity, variant: v }) => ({
        variantId: v.id,
        sku: v.sku,
        productName: v.product.name,
        requested: quantity,
        available: left.get(v.id) ?? 0,
        archived: isArchived(v),
      }));
    if (short.length) {
      // Throwing rolls back every reservation above.
      throw new ConflictException({ statusCode: 409, error: 'Conflict', message: 'Some items are not available in that quantity', shortItems: short });
    }

    const items = lines.map(({ quantity, variant: v }, position) => {
      const unitPrice = effectivePrice(v, v.product);
      return {
        position,
        variantId: v.id,
        productName: v.product.name,
        sku: v.sku,
        options: v.optionValues.map((o) => o.value),
        image: v.image ?? v.product.images[0] ?? null,
        unitPrice,
        quantity,
        lineTotal: unitPrice * quantity,
      };
    });
    const { shippingFee } = await this.settings.read(tx);
    const now = this.clock.now();
    const day = orderNumberDay(now);
    // Taken last, since it holds the day's counter row locked until commit.
    const [{ last }] = await tx.$queryRaw<[{ last: number }]>`
      INSERT INTO order_number_sequence (day, last) VALUES (${day}, 1)
      ON CONFLICT (day) DO UPDATE SET last = order_number_sequence.last + 1
      RETURNING last`;
    const order = await tx.order.create({
      data: {
        number: formatOrderNumber(now, last),
        userId,
        idempotencyKey,
        subtotal: orderTotal(items, 0),
        shippingFee,
        total: orderTotal(items, shippingFee),
        ...address,
        contactEmail: contact.email,
        contactPhone: contact.phone ?? address.phone,
        paymentMethod,
        createdAt: now,
        items: { create: items },
      },
      select: { id: true },
    });
    await this.cart.removeItems(tx, userId, items.map((i) => i.variantId));
    return order.id;
  }

  // The Customer cancels their own pending_payment Order. Repeating it changes nothing; any other status is refused.
  async cancel(userId: string, id: string): Promise<Order> {
    const ended = await this.end(id, 'cancelled', { userId });
    const order = await this.guarded(ended, () => this.get(userId, id), 'cancelled', (s) => `A ${s.replace('_', ' ')} Order can't be cancelled. Please contact the Store.`);
    if (!ended) return order;
    await this.queueEndedEmail(ended, 'cancelled', `Your Order ${ended.number} is cancelled and nothing will be charged.`);
    await this.expirePayment(ended.number);
    return order;
  }

  // So a cancelled Order's payment page or virtual account can't be paid later. Best effort: Midtrans may not know the Order yet (404).
  private async expirePayment(number: string): Promise<void> {
    try {
      await this.gateway.expire(number);
    } catch (error) {
      this.logger.warn(`Could not expire the payment for cancelled ${number}: ${String(error)}`);
    }
  }

  // The expiry job: pending_payment Orders placed before `createdBefore`, oldest first.
  unpaidCreatedBefore(createdBefore: Date): Promise<{ id: string; number: string }[]> {
    return this.prisma.order.findMany({
      where: { status: 'pending_payment', createdAt: { lt: createdBefore } },
      orderBy: { createdAt: 'asc' },
      select: { id: true, number: true },
    });
  }

  // The expiry job: settles one unpaid Order past its deadline against Midtrans Get Status (ADR 0003).
  async settleUnpaid({ id, number }: { id: string; number: string }): Promise<void> {
    const status = await this.gateway.getStatus(number);
    // Null: the Customer never picked a payment method.
    if (!status || FAILED.has(status.transaction_status)) return this.expire(id);
    // The notification may have been lost: pay the Order the same way the notification would.
    if (isPaidStatus(status)) return this.markPaid(number, Number(status.gross_amount));
    // Midtrans then reports `expire`, which the next run acts on.
    if (status.transaction_status === 'pending') return this.gateway.expire(number);
    // shortcut: a card `capture` held for a fraud `challenge` waits for the Admin in the Midtrans dashboard; add a rule if those pile up.
    this.logger.warn(`Unpaid Order ${number} has payment status ${status.transaction_status}; left pending`);
  }

  // Applies a Midtrans notification. Idempotent: the status-guarded update pays an Order once, so duplicates,
  // late `pending`s and a `settlement` after a card `capture` change nothing and queue no email.
  async applyPaymentNotification(n: MidtransNotification): Promise<void> {
    if (!isValidSignature(n, process.env.MIDTRANS_SERVER_KEY ?? '')) throw new UnauthorizedException('Invalid signature');
    if (isPaidStatus(n)) return this.markPaid(n.order_id, Number(n.gross_amount));
    // The payment ended for good: end the Order as the expiry job would. `deny` isn't final in Snap (the Customer may retry).
    if (n.transaction_status === 'expire' || n.transaction_status === 'cancel') {
      const order = await this.prisma.order.findUnique({ where: { number: n.order_id }, select: { id: true } });
      if (order) await this.expire(order.id);
    }
  }

  // Pays a pending Order whose total matches the amount Midtrans received, and queues the paid emails once.
  // Shared by the notification and the expiry job; a no-op for an Order already paid.
  private async markPaid(orderNumber: string, amount: number): Promise<void> {
    const [order] = await this.prisma.order.updateManyAndReturn({
      where: { number: orderNumber, status: 'pending_payment', total: amount },
      data: { status: 'paid', paidAt: this.clock.now() },
      select: { id: true, number: true, total: true, contactEmail: true },
    });
    if (!order) return this.refusedPayment(orderNumber, amount);

    const admins = await this.users.adminEmails();
    await this.emails.enqueueAfterCommit(
      {
        to: order.contactEmail,
        subject: `Payment received for Order ${order.number}`,
        text: `We received your payment of Rp${order.total} for Order ${order.number}. We will ship it soon.\nSee your Order: ${await this.orderLink(order)}`,
      },
      orderEmailJobId(order.id, 'paid'),
    );
    if (admins.length) {
      await this.emails.enqueueAfterCommit(
        { to: admins.join(', '), subject: `New paid Order ${order.number}`, text: `Order ${order.number} is paid (Rp${order.total}) and ready to ship.` },
        orderEmailJobId(order.id, 'paid-admin'),
      );
    }
  }

  // Money Midtrans took that didn't pay the Order: the Admin settles it by hand in the Midtrans dashboard.
  // A wrong amount leaves the Order pending; money for an ended Order is refunded. Duplicates for a paid Order are ignored.
  private async refusedPayment(orderNumber: string, amount: number): Promise<void> {
    const order = await this.prisma.order.findUnique({ where: { number: orderNumber }, select: { id: true, status: true, total: true } });
    if (order?.status === 'pending_payment') {
      await this.alertAdmins(order.id, 'payment-mismatch', {
        subject: `Check Order ${orderNumber}: paid amount does not match`,
        text: `Midtrans reports Rp${amount} paid for Order ${orderNumber}, but its total is Rp${order.total}. The Order was left pending; check the payment in the Midtrans dashboard.`,
      });
    } else if (order?.status === 'cancelled' || order?.status === 'expired') {
      await this.alertAdmins(order.id, 'paid-after-end', {
        subject: `Refund Order ${orderNumber}: paid after it was ${order.status}`,
        text: `Midtrans reports Rp${amount} paid for Order ${orderNumber}, which is ${order.status}. Refund the payment in the Midtrans dashboard.`,
      });
    }
  }

  // Logs and emails the Admins once per Order and event, however often the cause repeats.
  private async alertAdmins(orderId: string, event: 'payment-mismatch' | 'paid-after-end', { subject, text }: { subject: string; text: string }) {
    let first = true;
    try {
      const to = (await this.users.adminEmails()).join(', ');
      if (to) first = await this.emails.enqueueOnce({ to, subject, text }, orderEmailJobId(orderId, event));
    } catch (error) {
      this.logger.error(`Could not queue the Admin alert ${orderEmailJobId(orderId, event)}`, error);
    }
    if (first) this.logger.error(text);
  }

  // Ends an Order left unpaid: past its deadline (the expiry job) or whose payment Midtrans expired or cancelled.
  // A no-op unless it is still pending_payment.
  private async expire(id: string): Promise<void> {
    const ended = await this.end(id, 'expired');
    if (ended) await this.queueEndedEmail(ended, 'expired', `Your Order ${ended.number} expired because it was not paid in time.`);
  }

  // Moves an Order still in one of `from` (default pending_payment) to `status` and returns its Stock in one transaction.
  // The status guard makes a concurrent payment, cancel or expiry lose cleanly, so Stock comes back at most once.
  // Null when it already moved.
  private async end(id: string, status: 'cancelled' | 'expired', { userId, from = ['pending_payment'] }: { userId?: string; from?: OrderStatus[] } = {}) {
    return this.prisma.$transaction(async (tx) => {
      const [order] = await tx.order.updateManyAndReturn({
        where: { id, userId, status: { in: from } },
        data: { status },
        select: { id: true, number: true, contactEmail: true },
      });
      if (order) await this.releaseStock(tx, id);
      return order ?? null;
    });
  }

  // Returns an Order's reserved Stock. Call it in the transaction of the status-guarded update that ended the Order,
  // never on its own, or Stock could come back twice.
  private async releaseStock(tx: Prisma.TransactionClient, orderId: string): Promise<void> {
    const items = await tx.orderItem.findMany({ where: { orderId }, select: { variantId: true, quantity: true } });
    await this.stock.release(tx, items);
  }

  private async queueEndedEmail(order: { id: string; number: string; contactEmail: string }, event: 'cancelled' | 'expired', text: string) {
    await this.emails.enqueueAfterCommit({ to: order.contactEmail, subject: `Order ${order.number} ${event}`, text }, orderEmailJobId(order.id, event));
  }

  // After commit. If Redis is down the Order stands and only this email is lost (accepted in the spec).
  private async queueCreatedEmail(order: Order): Promise<void> {
    // The Store's customers read WIB (UTC+7, no DST).
    const deadline = new Date(Date.parse(order.createdAt) + PAYMENT_WINDOW_MS + 7 * 3600_000).toISOString().slice(0, 16).replace('T', ' ');
    const lines = order.items.map((i) => `${i.quantity} x ${i.productName} (${[i.sku, ...i.options].join(', ')}): Rp${i.lineTotal}`);
    const text = [
      `Thank you for your Order ${order.number}.`,
      ...lines,
      `Shipping: Rp${order.shippingFee}`,
      `Total: Rp${order.total}`,
      ...(order.paymentUrl ? [`Pay now: ${order.paymentUrl}`] : []),
      `Please pay by ${deadline} WIB, or the Order expires.`,
      `See your Order: ${await this.orderLink(order)}`,
    ].join('\n');
    await this.emails.enqueueAfterCommit({ to: order.contact.email, subject: `Order ${order.number} created`, text }, orderEmailJobId(order.id, 'created'));
  }

  // A Customer reads their Order at /pesanan/{id}. A Guest has no sign-in to open it, so their link goes to Track order with the number filled in.
  private async orderLink({ id, number }: { id: string; number: string }) {
    const row = await this.prisma.order.findUnique({ where: { id }, select: { user: { select: { isAnonymous: true } } } });
    return row?.user.isAnonymous ? `${webUrl()}/cek-pesanan?number=${number}` : `${webUrl()}/pesanan/${id}`;
  }

  // Track order: the Order with this number whose contact email (any case) or phone (normalised) is `contact`.
  // No such number and a wrong contact answer the same 404, so this can't tell which Order numbers exist.
  async track({ number, contact }: TrackOrderInput): Promise<Order> {
    const row = await this.prisma.order.findUnique({ where: { number }, select: ORDER_FIELDS });
    const matches = contact.includes('@')
      ? row?.contactEmail === normaliseEmail(contact)
      : !!normalisePhone(contact) && normalisePhone(row?.contactPhone ?? '') === normalisePhone(contact);
    if (!row || !matches) throw new NotFoundException();
    return toOrder(row);
  }

  // A Guest signed in or up (ADR 0005): their Cart merges into the account and their Orders move to it, in one
  // transaction. Locking the Guest's user row makes a checkout running at the same time finish first or find the Cart
  // empty, and makes a repeat move nothing. An Order keeps its Idempotency-Key, so a checkout retried after sign-in
  // finds it; only a key the account already used gets the Order id appended.
  async adoptGuest(guestId: string, userId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT 1 FROM "user" WHERE id = ${guestId} FOR UPDATE`;
      await this.cart.moveAll(tx, guestId, userId);
      await tx.$executeRaw`
        UPDATE "order" o SET "userId" = ${userId},
          "idempotencyKey" = CASE WHEN EXISTS (SELECT 1 FROM "order" WHERE "userId" = ${userId} AND "idempotencyKey" = o."idempotencyKey")
            THEN o."idempotencyKey" || ':' || o.id ELSE o."idempotencyKey" END
        WHERE o."userId" = ${guestId}`;
    });
  }
}
