import { Body, Controller, Delete, ForbiddenException, Get, HttpCode, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Address, AddressInput, AddressUpdate } from '@mvp/shared';
import { parseBody } from '../common/parse-body';
import { ApiErrors, ApiSession, zodSchema } from '../common/zod-schema';
import { CurrentUser, SessionGuard, type SessionUser } from '../auth/session.guard';
import { AddressesService } from './addresses.service';

// The signed-in Customer's address book; AddressesService scopes every lookup to them.
@ApiTags('Account')
@ApiSession()
@Controller('addresses')
@UseGuards(SessionGuard)
export class AddressesController {
  constructor(private readonly addresses: AddressesService) {}

  @ApiOperation({ summary: "The Customer's saved Addresses, oldest first" })
  @ApiOkResponse({ schema: zodSchema(z.array(Address)) })
  @Get()
  list(@CurrentUser() user: SessionUser): Promise<Address[]> {
    return this.addresses.list(user.id);
  }

  @ApiOperation({ summary: 'Save an Address. A Guest cannot: they type the Address in at checkout' })
  @ApiBody({ schema: zodSchema(AddressInput, 'input') })
  @ApiCreatedResponse({ schema: zodSchema(Address) })
  @ApiErrors(400, 403)
  @Post()
  create(@CurrentUser() user: SessionUser, @Body() body: unknown): Promise<Address> {
    if (user.isAnonymous) throw new ForbiddenException('Create an account to save Addresses');
    return this.addresses.create(user.id, parseBody(AddressInput, body));
  }

  @ApiOperation({ summary: "One of the Customer's Addresses; another Customer's answers 404" })
  @ApiOkResponse({ schema: zodSchema(Address) })
  @ApiErrors(404)
  @Get(':id')
  get(@CurrentUser() user: SessionUser, @Param('id') id: string): Promise<Address> {
    return this.addresses.get(user.id, id);
  }

  @ApiOperation({ summary: 'Change some fields of an Address' })
  @ApiBody({ schema: zodSchema(AddressUpdate, 'input') })
  @ApiOkResponse({ schema: zodSchema(Address) })
  @ApiErrors(400, 404)
  @Patch(':id')
  update(@CurrentUser() user: SessionUser, @Param('id') id: string, @Body() body: unknown): Promise<Address> {
    return this.addresses.update(user.id, id, parseBody(AddressUpdate, body));
  }

  @ApiOperation({ summary: 'Delete an Address. Past Orders keep their own copy' })
  @ApiNoContentResponse()
  @ApiErrors(404)
  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: SessionUser, @Param('id') id: string): Promise<void> {
    return this.addresses.remove(user.id, id);
  }
}
