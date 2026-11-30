import { Body, Controller, Get, HttpCode, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AdminOrder, AdminOrderQuery, AdminOrderSummary, ShipInput } from '@mvp/shared';
import { AdminGuard } from '../auth/admin.guard';
import { parseBody } from '../common/parse-body';
import { ApiAdmin, ApiErrors, ApiQueryOf, zodSchema } from '../common/zod-schema';
import { OrdersService } from './orders.service';

// Admin management of every Customer's Orders.
@ApiTags('Admin orders')
@ApiAdmin()
@Controller('admin/orders')
@UseGuards(AdminGuard)
export class AdminOrdersController {
  constructor(private readonly orders: OrdersService) {}

  @ApiOperation({ summary: "Every Customer's Orders, newest first, optionally by status and placed date (Jakarta days, inclusive)" })
  @ApiQueryOf(AdminOrderQuery)
  @ApiOkResponse({ schema: zodSchema(z.array(AdminOrderSummary)) })
  @ApiErrors(400)
  @Get()
  list(@Query() query: unknown): Promise<AdminOrderSummary[]> {
    return this.orders.adminList(parseBody(AdminOrderQuery, query));
  }

  @ApiOperation({ summary: 'One Order, with its Customer' })
  @ApiOkResponse({ schema: zodSchema(AdminOrder) })
  @ApiErrors(404)
  @Get(':id')
  get(@Param('id') id: string): Promise<AdminOrder> {
    return this.orders.adminGet(id);
  }

  @ApiOperation({ summary: 'Ship a paid Order and email the Customer. A repeat returns the shipped Order unchanged' })
  @ApiBody({ schema: zodSchema(ShipInput, 'input') })
  @ApiOkResponse({ schema: zodSchema(AdminOrder) })
  @ApiErrors(400, 404, 409)
  @Post(':id/ship')
  @HttpCode(200)
  ship(@Param('id') id: string, @Body() body: unknown): Promise<AdminOrder> {
    return this.orders.ship(id, parseBody(ShipInput, body));
  }

  @ApiOperation({ summary: 'Cancel a pending_payment or paid Order and return its Stock. A repeat returns the cancelled Order' })
  @ApiOkResponse({ schema: zodSchema(AdminOrder) })
  @ApiErrors(404, 409)
  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@Param('id') id: string): Promise<AdminOrder> {
    return this.orders.adminCancel(id);
  }

  @ApiOperation({ summary: 'Complete a shipped Order. A repeat returns the completed Order' })
  @ApiOkResponse({ schema: zodSchema(AdminOrder) })
  @ApiErrors(404, 409)
  @Post(':id/complete')
  @HttpCode(200)
  complete(@Param('id') id: string): Promise<AdminOrder> {
    return this.orders.adminComplete(id);
  }
}
