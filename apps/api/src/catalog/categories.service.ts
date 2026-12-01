import { ConflictException, Injectable } from '@nestjs/common';
import type { Category, CategoryInput, CategoryUpdate } from '@mvp/shared';
import { slugFor } from '../common/slug';
import { PrismaService } from '../infra/prisma.service';

const FIELDS = { id: true, name: true, slug: true, description: true } as const;

// One with Products can't be deleted, so no Product is left without one.
@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  // Every Category by name; the storefront lists the same.
  list(): Promise<Category[]> {
    return this.prisma.category.findMany({ orderBy: { name: 'asc' }, select: FIELDS });
  }

  create({ name, slug, description }: CategoryInput): Promise<Category> {
    return this.prisma.category.create({ data: { name, slug: slugFor(name, slug), description }, select: FIELDS });
  }

  // A rename keeps the slug unless one is given, so links to the Line don't break.
  update(id: string, { name, slug, description }: CategoryUpdate): Promise<Category> {
    return this.prisma.category.update({ where: { id }, data: { name, slug, description }, select: FIELDS });
  }

  async remove(id: string): Promise<void> {
    if (await this.prisma.product.count({ where: { categoryId: id } })) {
      throw new ConflictException('Category still has Products');
    }
    await this.prisma.category.delete({ where: { id } });
  }
}
