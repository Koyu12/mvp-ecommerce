import { BadRequestException } from '@nestjs/common';

// The slug a name gives: lowercase, accents dropped, anything else between words becomes one hyphen. The migration that backfilled old rows used the same rule without the accent folding.
export const slugify = (name: string): string =>
  name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
    .replace(/-+$/g, '');

// The slug to store: the one given, else one derived from the name. A clash with another row answers 409 through the Prisma error filter.
export function slugFor(name: string, slug?: string): string {
  const result = slug ?? slugify(name);
  if (!result) throw new BadRequestException('slug: give a slug; none can be derived from the name');
  return result;
}
