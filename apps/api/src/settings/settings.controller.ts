import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { StoreSettings } from '@mvp/shared';
import { AdminGuard } from '../auth/admin.guard';
import { parseBody } from '../common/parse-body';
import { ApiAdmin, ApiErrors, zodSchema } from '../common/zod-schema';
import { SettingsService } from './settings.service';

// Admins read and edit the Store settings, such as the Shipping fee the Cart and checkout read.
@ApiTags('Admin settings')
@ApiAdmin()
@Controller('admin/settings')
@UseGuards(AdminGuard)
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @ApiOperation({ summary: 'The Store settings' })
  @ApiOkResponse({ schema: zodSchema(StoreSettings) })
  @Get()
  get(): Promise<StoreSettings> {
    return this.settings.read();
  }

  @ApiOperation({ summary: 'Replace the Store settings' })
  @ApiBody({ schema: zodSchema(StoreSettings, 'input') })
  @ApiOkResponse({ schema: zodSchema(StoreSettings) })
  @ApiErrors(400)
  @Put()
  update(@Body() body: unknown): Promise<StoreSettings> {
    return this.settings.update(parseBody(StoreSettings, body));
  }
}
