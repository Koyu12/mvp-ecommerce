import { Injectable, NotFoundException } from '@nestjs/common';
import { effectivePrice, type ProductPage, type StorefrontProduct, StorefrontQuery } from '@mvp/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../infra/prisma.service';

const ON_SALE = { archived: false } satisfies Prisma.VariantWhereInput;

// Public browsing for Guests and Customers. Archived Products and Variants never appear, and neither
// does a Product with no Variant on sale, since it is sold only through its Variants.
@Injectable()
export class StorefrontService {
  constructor(private readonly prisma: PrismaService) {}

  async list({ categoryId, categorySlug, type, sort, q, minPrice, maxPrice, optionValueIds, page, pageSize }: ReturnType<typeof StorefrontQuery.parse>): Promise<ProductPage> {
    // One Variant on sale must match every filter at once: price, and one of the picked values of each Option type.
    const variant: Prisma.VariantWhereInput = { ...ON_SALE, AND: [] };
    if (optionValueIds?.length) {
      const values = await this.prisma.optionValue.findMany({ where: { id: { in: optionValueIds } }, select: { id: true, optionTypeId: true } });
      const typeOf = new Map(values.map((v) => [v.id, v.optionTypeId]));
      const groups = new Map<string, string[]>();
      // An unknown id is its own group, so it matches nothing rather than being ignored.
      for (const id of optionValueIds) {
        const key = typeOf.get(id) ?? id;
        groups.set(key, [...(groups.get(key) ?? []), id]);
      }
      for (const ids of groups.values()) (variant.AND as Prisma.VariantWhereInput[]).push({ optionValues: { some: { id: { in: ids } } } });
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      const range = { gte: minPrice, lte: maxPrice };
      (variant.AND as Prisma.VariantWhereInput[]).push({ OR: [{ price: range }, { price: null, product: { price: range } }] });
    }

    const where: Prisma.ProductWhereInput = {
      archived: false,
      categoryId,
      category: categorySlug ? { slug: categorySlug } : undefined,
      type: type ? { equals: type, mode: 'insensitive' } : undefined,
      // ILIKE, served by the trigram index on product.name.
      name: q ? { contains: q, mode: 'insensitive' } : undefined,
      variants: { some: variant },
    };
    const select = {
      id: true,
      name: true,
      slug: true,
      type: true,
      categoryId: true,
      category: { select: { name: true, slug: true } },
      price: true,
      images: true,
      // The "from" price counts only Variants matching the filters; Stock counts every Variant on sale.
      variants: { where: variant, select: { price: true } },
      _count: { select: { variants: { where: { ...ON_SALE, stock: { gt: 0 } } } } },
    } satisfies Prisma.ProductSelect;
    const newest: Prisma.ProductOrderByWithRelationInput[] = [{ createdAt: 'desc' }, { id: 'desc' }];
    const skip = (page - 1) * pageSize;
    const total = await this.prisma.product.count({ where });
    let rows;
    if (sort === 'relevance' && q) {
      // Names starting with q come first, then the others, newest first in each. The page is a window over the two lists joined.
      const starts: Prisma.ProductWhereInput = { name: { startsWith: q, mode: 'insensitive' } };
      const first = await this.prisma.product.count({ where: { ...where, ...starts } });
      const fromFirst = Math.max(0, Math.min(pageSize, first - skip));
      const [a, b] = await Promise.all([
        fromFirst ? this.prisma.product.findMany({ where: { ...where, ...starts }, orderBy: newest, skip, take: fromFirst, select }) : [],
        fromFirst < pageSize
          ? this.prisma.product.findMany({ where: { ...where, NOT: starts }, orderBy: newest, skip: Math.max(0, skip - first), take: pageSize - fromFirst, select })
          : [],
      ]);
      rows = [...a, ...b];
    } else {
      // shortcut: price sorts use the Product's base price, so a Variant's own price can reorder it against fromPrice; sort by fromPrice in SQL if that shows up.
      const orderBy: Prisma.ProductOrderByWithRelationInput[] =
        sort === 'price_asc' ? [{ price: 'asc' }, ...newest] : sort === 'price_desc' ? [{ price: 'desc' }, ...newest] : newest;
      rows = await this.prisma.product.findMany({ where, orderBy, skip, take: pageSize, select });
    }
    const items = rows.map(({ variants, _count, price, images, ...p }) => ({
      ...p,
      image: images[0] ?? null,
      fromPrice: Math.min(...variants.map((v) => effectivePrice(v, { price }))),
      inStock: _count.variants > 0,
    }));
    return { items, total, page, pageSize };
  }

  async get(idOrSlug: string): Promise<StorefrontProduct> {
    const byIdOrSlug = { OR: [{ id: idOrSlug }, { slug: idOrSlug }] } satisfies Prisma.ProductWhereInput;
    const row = await this.prisma.product.findFirst({
      where: { ...byIdOrSlug, archived: false, variants: { some: ON_SALE } },
      select: {
        id: true,
        name: true,
        slug: true,
        type: true,
        description: true,
        specs: true,
        price: true,
        images: true,
        category: { select: { id: true, name: true, slug: true, description: true } },
        optionTypes: {
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            name: true,
            values: {
              where: { variants: { some: { ...ON_SALE, product: byIdOrSlug } } },
              orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
              select: { id: true, value: true },
            },
          },
        },
        variants: {
          where: ON_SALE,
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: { id: true, price: true, stock: true, image: true, optionValues: { select: { id: true } } },
        },
      },
    });
    if (!row) throw new NotFoundException();
    const { price, variants, ...product } = row;
    return {
      ...product,
      variants: variants.map((v) => ({
        id: v.id,
        optionValueIds: v.optionValues.map((o) => o.id).sort(),
        effectivePrice: effectivePrice(v, { price }),
        stock: v.stock,
        image: v.image,
      })),
    };
  }
}
