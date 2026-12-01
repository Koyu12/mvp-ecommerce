import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { Category, OptionType, ProductPage, StorefrontProduct, StorefrontQuery } from '@mvp/shared';
import { parseBody } from '../common/parse-body';
import { ApiErrors, ApiQueryOf, zodSchema } from '../common/zod-schema';
import { CategoriesService } from './categories.service';
import { OptionTypesService } from './option-types.service';
import { StorefrontService } from './storefront.service';

// Public browsing for Guests and Customers.
@ApiTags('Storefront')
@Controller()
export class StorefrontController {
  constructor(
    private readonly storefront: StorefrontService,
    private readonly categoriesService: CategoriesService,
    private readonly optionTypesService: OptionTypesService,
  ) {}

  @ApiOperation({ summary: 'Every Category (Line) by name, with its slug and description. Public' })
  @ApiOkResponse({ schema: zodSchema(z.array(Category)) })
  @Get('categories')
  categories(): Promise<Category[]> {
    return this.categoriesService.list();
  }

  // What the size and colour filters pick from.
  @ApiOperation({ summary: 'Every Option type with its values, for the filters. Public' })
  @ApiOkResponse({ schema: zodSchema(z.array(OptionType)) })
  @Get('option-types')
  optionTypes(): Promise<OptionType[]> {
    return this.optionTypesService.list();
  }

  @ApiOperation({ summary: 'A page of Products on sale, filtered by Category (id or Line slug), type, name, price and Option values (optionValueIds is comma-separated), sorted newest (default), price_asc, price_desc or relevance (names starting with q first, then names containing it; newest without q). Public' })
  @ApiQueryOf(StorefrontQuery)
  @ApiOkResponse({ schema: zodSchema(ProductPage) })
  @ApiErrors(400)
  @Get('products')
  list(@Query() query: unknown): Promise<ProductPage> {
    return this.storefront.list(parseBody(StorefrontQuery, query));
  }

  @ApiOperation({ summary: 'One Product on sale with its Variants on sale, by id or slug. Public' })
  @ApiOkResponse({ schema: zodSchema(StorefrontProduct) })
  @ApiErrors(404)
  @Get('products/:idOrSlug')
  get(@Param('idOrSlug') idOrSlug: string): Promise<StorefrontProduct> {
    return this.storefront.get(idOrSlug);
  }
}
