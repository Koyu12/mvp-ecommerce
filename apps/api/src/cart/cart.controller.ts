import { Body, Controller, Delete, Get, HttpCode, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Cart, CartItemInput, CartQuantity } from '@mvp/shared';
import { CurrentUser, SessionGuard, type SessionUser } from '../auth/session.guard';
import { parseBody } from '../common/parse-body';
import { ApiErrors, ApiSession, zodSchema } from '../common/zod-schema';
import { CartService } from './cart.service';

// The signed-in Customer's one Cart.
@ApiTags('Cart')
@ApiSession()
@Controller('cart')
@UseGuards(SessionGuard)
export class CartController {
  constructor(private readonly cart: CartService) {}

  @ApiOperation({ summary: 'The Cart, with live prices and Stock' })
  @ApiOkResponse({ schema: zodSchema(Cart) })
  @Get()
  get(@CurrentUser() user: SessionUser): Promise<Cart> {
    return this.cart.get(user.id);
  }

  @ApiOperation({ summary: 'Add to the quantity of a Variant already in the Cart (up to 99); answers the Cart' })
  @ApiBody({ schema: zodSchema(CartItemInput, 'input') })
  @ApiOkResponse({ schema: zodSchema(Cart) })
  @ApiErrors(400, 404)
  @Post('items')
  @HttpCode(200)
  add(@CurrentUser() user: SessionUser, @Body() body: unknown): Promise<Cart> {
    return this.cart.add(user.id, parseBody(CartItemInput, body));
  }

  @ApiOperation({ summary: 'Set the quantity of a Variant in the Cart; answers the Cart' })
  @ApiBody({ schema: zodSchema(CartQuantity, 'input') })
  @ApiOkResponse({ schema: zodSchema(Cart) })
  @ApiErrors(400, 404)
  @Put('items/:variantId')
  set(@CurrentUser() user: SessionUser, @Param('variantId') variantId: string, @Body() body: unknown): Promise<Cart> {
    return this.cart.set(user.id, variantId, parseBody(CartQuantity, body).quantity);
  }

  @ApiOperation({ summary: 'Remove a Variant from the Cart; answers the Cart' })
  @ApiOkResponse({ schema: zodSchema(Cart) })
  @ApiErrors(404)
  @Delete('items/:variantId')
  remove(@CurrentUser() user: SessionUser, @Param('variantId') variantId: string): Promise<Cart> {
    return this.cart.remove(user.id, variantId);
  }
}
