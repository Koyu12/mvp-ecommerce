import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, UseFilters, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Category, CategoryInput, CategoryUpdate } from '@mvp/shared';
import { AdminGuard } from '../auth/admin.guard';
import { parseBody } from '../common/parse-body';
import { ApiAdmin, ApiErrors, zodSchema } from '../common/zod-schema';
import { CategoriesService } from './categories.service';
import { PrismaErrorFilter } from './prisma-error.filter';

// Admin management of Categories.
@ApiTags('Admin catalog')
@ApiAdmin()
@Controller('admin/categories')
@UseGuards(AdminGuard)
@UseFilters(PrismaErrorFilter)
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @ApiOperation({ summary: 'Every Category by name' })
  @ApiOkResponse({ schema: zodSchema(z.array(Category)) })
  @Get()
  list(): Promise<Category[]> {
    return this.categories.list();
  }

  @ApiOperation({ summary: 'Add a Category (a Line). The slug is derived from the name when left out; a taken slug answers 409' })
  @ApiBody({ schema: zodSchema(CategoryInput, 'input') })
  @ApiCreatedResponse({ schema: zodSchema(Category) })
  @ApiErrors(400, 409)
  @Post()
  create(@Body() body: unknown): Promise<Category> {
    return this.categories.create(parseBody(CategoryInput, body));
  }

  @ApiOperation({ summary: 'Change a Category: name, slug or description. The slug stays as it is unless one is given' })
  @ApiBody({ schema: zodSchema(CategoryUpdate, 'input') })
  @ApiOkResponse({ schema: zodSchema(Category) })
  @ApiErrors(400, 404, 409)
  @Patch(':id')
  update(@Param('id') id: string, @Body() body: unknown): Promise<Category> {
    return this.categories.update(id, parseBody(CategoryUpdate, body));
  }

  @ApiOperation({ summary: 'Delete a Category that has no Products' })
  @ApiNoContentResponse()
  @ApiErrors(404, 409)
  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string): Promise<void> {
    return this.categories.remove(id);
  }
}
