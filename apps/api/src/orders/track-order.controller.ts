import { Body, Controller, HttpCode, HttpException, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { IncomingMessage } from 'node:http';
import { Order, TrackOrderInput } from '@mvp/shared';
import { parseBody } from '../common/parse-body';
import { windowLimiter } from '../common/window-limiter';
import { ApiErrors, zodSchema } from '../common/zod-schema';
import { Clock } from '../infra/clock';
import { OrdersService } from './orders.service';

const FIFTEEN_MINUTES = 15 * 60 * 1000;

// Track order: no session, so a Guest finds their Order again with its number and contact.
@ApiTags('Orders')
@Controller('orders')
export class TrackOrderController {
  // Order numbers are sequential, so the contact is the secret: cap guesses per client IP and per Order number.
  private readonly perIp: (key: string) => boolean;
  private readonly perNumber: (key: string) => boolean;

  constructor(
    private readonly orders: OrdersService,
    clock: Clock,
  ) {
    this.perIp = windowLimiter(clock, 10, FIFTEEN_MINUTES);
    this.perNumber = windowLimiter(clock, 10, FIFTEEN_MINUTES);
  }

  @ApiOperation({ summary: 'Track order: the Order with this number, given its contact email or phone. Wrong contact and unknown number answer the same 404' })
  @ApiBody({ schema: zodSchema(TrackOrderInput, 'input') })
  @ApiOkResponse({ schema: zodSchema(Order) })
  @ApiErrors(400, 404, 429)
  @Post('track')
  @HttpCode(200)
  track(@Req() req: IncomingMessage, @Body() body: unknown): Promise<Order> {
    const input = parseBody(TrackOrderInput, body);
    // The client IP as Better Auth reads it (see advanced.ipAddress in auth.ts): the edge proxy must overwrite this header.
    const ip = String(req.headers['x-forwarded-for'] ?? req.socket.remoteAddress).split(',')[0]!.trim();
    if (!this.perIp(ip) || !this.perNumber(input.number)) throw new HttpException('Too many tracking attempts; try again later', HttpStatus.TOO_MANY_REQUESTS);
    return this.orders.track(input);
  }
}
