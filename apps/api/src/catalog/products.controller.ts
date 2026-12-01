import { Body, Controller, Get, Param, Patch, Post, Query, UseFilters, UseGuards } from '@nestjs/common';
import { ApiBody, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AdminProduct, AdminVariant, LowStockQuery, LowStockVariant, ProductInput, ProductUpdate, VariantInput, VariantUpdate } from '@mvp/shared';
import { AdminGuard } from '../auth/admin.guard';
import { parseBody } from '../common/parse-body';
import { ApiAdmin, ApiErrors, ApiQueryOf, zodSchema } from '../common/zod-schema';
import { PrismaErrorFilter } from './prisma-error.filter';
import { ProductsService } from './products.service';

// Admin management of Products and their Variants.
@ApiTags('Admin catalog')
@ApiAdmin()
@Controller('admin')
@UseGuards(AdminGuard)
@UseFilters(PrismaErrorFilter)
export class ProductsController {
  constructor(private readonly products: ProductsService) {}

  @ApiOperation({ summary: 'Every Product, archived ones included, newest first' })
  @ApiOkResponse({ schema: zodSchema(z.array(AdminProduct)) })
  @Get('products')
  list(): Promise<AdminProduct[]> {
    return this.products.list();
  }

  @ApiOperation({ summary: 'Add a Product. The slug is derived from the name when left out; a taken slug answers 409. Images must be uploaded through /admin/uploads first' })
  @ApiBody({ schema: zodSchema(ProductInput, 'input') })
  @ApiCreatedResponse({ schema: zodSchema(AdminProduct) })
  @ApiErrors(400, 409)
  @Post('products')
  create(@Body() body: unknown): Promise<AdminProduct> {
    return this.products.create(parseBody(ProductInput, body));
  }

  @ApiOperation({ summary: 'One Product with its Variants' })
  @ApiOkResponse({ schema: zodSchema(AdminProduct) })
  @ApiErrors(404)
  @Get('products/:id')
  get(@Param('id') id: string): Promise<AdminProduct> {
    return this.products.get(id);
  }

  @ApiOperation({ summary: "Change a Product, or archive it. Its Option types can't change once it has Variants" })
  @ApiBody({ schema: zodSchema(ProductUpdate, 'input') })
  @ApiOkResponse({ schema: zodSchema(AdminProduct) })
  @ApiErrors(400, 404, 409)
  @Patch('products/:id')
  update(@Param('id') id: string, @Body() body: unknown): Promise<AdminProduct> {
    return this.products.update(id, parseBody(ProductUpdate, body));
  }

  @ApiOperation({ summary: 'Add a Variant: one Option value per Option type of the Product' })
  @ApiBody({ schema: zodSchema(VariantInput, 'input') })
  @ApiCreatedResponse({ schema: zodSchema(AdminVariant) })
  @ApiErrors(400, 404, 409)
  @Post('products/:id/variants')
  addVariant(@Param('id') productId: string, @Body() body: unknown): Promise<AdminVariant> {
    return this.products.addVariant(productId, parseBody(VariantInput, body));
  }

  @ApiOperation({ summary: 'Change a Variant, or archive it. Setting stock needs expectedStock; a stale one answers 409' })
  @ApiBody({ schema: zodSchema(VariantUpdate, 'input') })
  @ApiOkResponse({ schema: zodSchema(AdminVariant) })
  @ApiErrors(400, 404, 409)
  @Patch('variants/:id')
  updateVariant(@Param('id') id: string, @Body() body: unknown): Promise<AdminVariant> {
    return this.products.updateVariant(id, parseBody(VariantUpdate, body));
  }

  @ApiOperation({ summary: 'Variants on sale with Stock below the threshold (default 5), lowest first, at most 200' })
  @ApiQueryOf(LowStockQuery)
  @ApiOkResponse({ schema: zodSchema(z.array(LowStockVariant)) })
  @ApiErrors(400)
  @Get('variants/low-stock')
  lowStock(@Query() query: unknown): Promise<LowStockVariant[]> {
    return this.products.lowStock(parseBody(LowStockQuery, query).below);
  }
}
