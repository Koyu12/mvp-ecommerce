import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBody, ApiExtension, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { parseBody } from '../common/parse-body';
import { ApiErrors, zodSchema } from '../common/zod-schema';
import { MidtransNotification } from '../payments/notification.schema';
import { OrdersService } from './orders.service';

// Midtrans calls this with no session; the signature is the authentication.
@ApiTags('Webhooks')
@Controller('payments')
export class PaymentNotificationController {
  constructor(private readonly orders: OrdersService) {}

  // 200 for duplicates and statuses we ignore, so Midtrans stops retrying.
  @ApiOperation({
    summary: 'Midtrans payment notification (webhook, not for browsers)',
    description:
      'Called by Midtrans, with no session. The body is authenticated by `signature_key`, the SHA512 hex of `order_id + status_code + gross_amount + server key`, ' +
      'with `gross_amount` exactly as sent (for example "160000.00"). Answers 200 for duplicates and for statuses it ignores, so Midtrans stops retrying.',
  })
  @ApiExtension('x-webhook', true)
  @ApiBody({ schema: zodSchema(MidtransNotification, 'input') })
  @ApiOkResponse({ description: 'Accepted or ignored; empty body' })
  @ApiErrors(400, 401)
  @Post('notification')
  @HttpCode(200)
  async notification(@Body() body: unknown): Promise<void> {
    await this.orders.applyPaymentNotification(parseBody(MidtransNotification, body));
  }
}
