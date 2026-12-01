import { BadRequestException, Body, Controller, Get, Headers, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiHeader, ApiOkResponse, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { CheckoutInput, IdempotencyKey, Order, OrderSummary, ShortItemsConflict } from '@mvp/shared';
import { CurrentUser, SessionGuard, type SessionUser } from '../auth/session.guard';
import { parseBody } from '../common/parse-body';
import { ApiErrors, ApiSession, zodSchema } from '../common/zod-schema';
import { OrdersService } from './orders.service';

// Checkout and the session's own Orders: a Customer's, or a Guest's through their anonymous session (ADR 0005).
@ApiTags('Orders')
@ApiSession()
@Controller('orders')
@UseGuards(SessionGuard)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @ApiOperation({ summary: 'Check out the whole Cart as one pending_payment Order and start its payment. Ships to a saved Address or one typed in; a Guest types it in and gives a contact email and phone. Idempotent per user and Idempotency-Key.' })
  @ApiHeader({ name: 'Idempotency-Key', required: true, schema: zodSchema(IdempotencyKey, 'input') })
  @ApiBody({ schema: zodSchema(CheckoutInput, 'input') })
  @ApiCreatedResponse({ description: 'The Order; a repeat with the same key returns the first Order', schema: zodSchema(Order) })
  @ApiErrors(400, 404, 502)
  @ApiResponse({ status: 409, description: 'Some Cart lines are out of Stock or no longer sold', schema: zodSchema(ShortItemsConflict) })
  @Post()
  checkout(@CurrentUser() user: SessionUser, @Headers('idempotency-key') key: unknown, @Body() body: unknown): Promise<Order> {
    const parsed = IdempotencyKey.safeParse(key);
    if (!parsed.success) throw new BadRequestException('Idempotency-Key header is required (1 to 100 characters)');
    return this.orders.checkout(user, parsed.data, parseBody(CheckoutInput, body));
  }

  @ApiOperation({ summary: "The Customer's Orders, newest first" })
  @ApiOkResponse({ schema: zodSchema(z.array(OrderSummary)) })
  @Get()
  list(@CurrentUser() user: SessionUser): Promise<OrderSummary[]> {
    return this.orders.list(user.id);
  }

  @ApiOperation({ summary: "One of the Customer's Orders" })
  @ApiOkResponse({ schema: zodSchema(Order) })
  @ApiErrors(404)
  @Get(':id')
  get(@CurrentUser() user: SessionUser, @Param('id') id: string): Promise<Order> {
    return this.orders.get(user.id, id);
  }

  @ApiOperation({ summary: 'Cancel a pending_payment Order and return its Stock. A repeat returns the cancelled Order' })
  @ApiOkResponse({ schema: zodSchema(Order) })
  @ApiErrors(404, 409)
  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@CurrentUser() user: SessionUser, @Param('id') id: string): Promise<Order> {
    return this.orders.cancel(user.id, id);
  }

  @ApiOperation({ summary: 'Pay now: the pending Order with its payment page URL, starting the payment if checkout could not' })
  @ApiOkResponse({ schema: zodSchema(Order) })
  @ApiErrors(404, 409, 502)
  @Post(':id/pay')
  @HttpCode(200)
  pay(@CurrentUser() user: SessionUser, @Param('id') id: string): Promise<Order> {
    return this.orders.pay(user.id, id);
  }

  @ApiOperation({ summary: 'Confirm a shipped Order arrived. A repeat returns the completed Order' })
  @ApiOkResponse({ schema: zodSchema(Order) })
  @ApiErrors(404, 409)
  @Post(':id/received')
  @HttpCode(200)
  received(@CurrentUser() user: SessionUser, @Param('id') id: string): Promise<Order> {
    return this.orders.received(user.id, id);
  }
}
