import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseFilters, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { NameInput, OptionType, OptionValue, OptionValueInput } from '@mvp/shared';
import { AdminGuard } from '../auth/admin.guard';
import { parseBody } from '../common/parse-body';
import { ApiAdmin, ApiErrors, zodSchema } from '../common/zod-schema';
import { OptionTypesService } from './option-types.service';
import { PrismaErrorFilter } from './prisma-error.filter';

// Admin management of Option types and their Option values.
@ApiTags('Admin catalog')
@ApiAdmin()
@Controller('admin')
@UseGuards(AdminGuard)
@UseFilters(PrismaErrorFilter)
export class OptionTypesController {
  constructor(private readonly optionTypes: OptionTypesService) {}

  @ApiOperation({ summary: 'Every Option type with its values' })
  @ApiOkResponse({ schema: zodSchema(z.array(OptionType)) })
  @Get('option-types')
  list(): Promise<OptionType[]> {
    return this.optionTypes.list();
  }

  @ApiOperation({ summary: 'Add an Option type' })
  @ApiBody({ schema: zodSchema(NameInput, 'input') })
  @ApiCreatedResponse({ schema: zodSchema(OptionType) })
  @ApiErrors(400, 409)
  @Post('option-types')
  create(@Body() body: unknown): Promise<OptionType> {
    return this.optionTypes.create(parseBody(NameInput, body));
  }

  @ApiOperation({ summary: 'Rename an Option type' })
  @ApiBody({ schema: zodSchema(NameInput, 'input') })
  @ApiOkResponse({ schema: zodSchema(OptionType) })
  @ApiErrors(400, 404, 409)
  @Patch('option-types/:id')
  update(@Param('id') id: string, @Body() body: unknown): Promise<OptionType> {
    return this.optionTypes.update(id, parseBody(NameInput, body));
  }

  @ApiOperation({ summary: 'Delete an Option type no Product uses, with its values' })
  @ApiNoContentResponse()
  @ApiErrors(404, 409)
  @Delete('option-types/:id')
  @HttpCode(204)
  remove(@Param('id') id: string): Promise<void> {
    return this.optionTypes.remove(id);
  }

  @ApiOperation({ summary: 'Add a value to an Option type' })
  @ApiBody({ schema: zodSchema(OptionValueInput, 'input') })
  @ApiCreatedResponse({ schema: zodSchema(OptionValue) })
  @ApiErrors(400, 404, 409)
  @Post('option-types/:id/values')
  addValue(@Param('id') id: string, @Body() body: unknown): Promise<OptionValue> {
    return this.optionTypes.addValue(id, parseBody(OptionValueInput, body));
  }

  @ApiOperation({ summary: 'Rename an Option value' })
  @ApiBody({ schema: zodSchema(OptionValueInput, 'input') })
  @ApiOkResponse({ schema: zodSchema(OptionValue) })
  @ApiErrors(400, 404, 409)
  @Patch('option-values/:id')
  updateValue(@Param('id') id: string, @Body() body: unknown): Promise<OptionValue> {
    return this.optionTypes.updateValue(id, parseBody(OptionValueInput, body));
  }

  @ApiOperation({ summary: 'Delete an Option value no Variant uses' })
  @ApiNoContentResponse()
  @ApiErrors(404, 409)
  @Delete('option-values/:id')
  @HttpCode(204)
  removeValue(@Param('id') id: string): Promise<void> {
    return this.optionTypes.removeValue(id);
  }
}
