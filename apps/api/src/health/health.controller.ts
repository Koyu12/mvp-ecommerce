import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HealthResponse } from '@mvp/shared';
import { zodSchema } from '../common/zod-schema';
import { HealthService } from './health.service';

@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @ApiOperation({ summary: 'Whether the database and Redis answer. Public' })
  @ApiOkResponse({ schema: zodSchema(HealthResponse) })
  @ApiResponse({ status: 503, description: 'A dependency is down; the body names which', schema: zodSchema(HealthResponse) })
  @Get()
  async check(): Promise<HealthResponse> {
    const body = await this.health.check();
    if (body.status !== 'ok') throw new ServiceUnavailableException(body);
    return body;
  }
}
