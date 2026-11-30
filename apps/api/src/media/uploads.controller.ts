import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UploadRequest, UploadTarget } from '@mvp/shared';
import { AdminGuard } from '../auth/admin.guard';
import { parseBody } from '../common/parse-body';
import { ApiAdmin, ApiErrors, zodSchema } from '../common/zod-schema';
import { UploadsService } from './uploads.service';

@ApiTags('Admin uploads')
@ApiAdmin()
@Controller('admin/uploads')
@UseGuards(AdminGuard)
export class UploadsController {
  constructor(private readonly uploads: UploadsService) {}

  @ApiOperation({ summary: 'A presigned URL to PUT an image to. Then save the returned `url` on a Product or Variant' })
  @ApiBody({ schema: zodSchema(UploadRequest, 'input') })
  @ApiCreatedResponse({ schema: zodSchema(UploadTarget) })
  @ApiErrors(400)
  @Post()
  create(@Body() body: unknown): Promise<UploadTarget> {
    return this.uploads.create(parseBody(UploadRequest, body));
  }
}
