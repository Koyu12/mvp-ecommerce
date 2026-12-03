import { PrismaClient } from '@prisma/client';

// Demo catalog for developing the Raku storefront: the three Lines, the "Ukuran (EU)" Option type and a few Products with sizes 39-44.
// Names and prices are the design's sample data. Safe to run again. Never part of a migration.
const SIZES = ['39', '40', '41', '42', '43', '44'];
const LINES = [
  { name: 'Calm', slug: 'calm', description: 'Tiap hari, ringan dan tenang.', prices: [389000, 399000, 429000, 369000, 349000] },
  { name: 'Flow', slug: 'flow', description: 'Serbaguna, dari pagi sampai malam.', prices: [429000, 449000, 459000, 479000] },
  { name: 'Pulse', slug: 'pulse', description: 'Lebih berani, untuk yang suka tampil.', prices: [459000, 479000, 499000, 489000] },
];
const DESCRIPTION = 'Sneakers harian dengan siluet bersih, dirancang sendiri dan dibuat di Indonesia. Warnanya mudah dipadu, dari kampus sampai kondangan santai.';
const specs = (line: string) => `Lini: ${line}\nWarna: Off white (contoh)\nUpper: Canvas (contoh)\nSol: Karet (contoh)\nIsi box: Sepasang sepatu, box, tag`;

export async function seedDemo(prisma: PrismaClient) {
  const size = await prisma.optionType.upsert({ where: { name: 'Ukuran (EU)' }, create: { name: 'Ukuran (EU)' }, update: {} });
  const values = new Map<string, string>();
  for (const value of SIZES) {
    const row = await prisma.optionValue.upsert({
      where: { optionTypeId_value: { optionTypeId: size.id, value } },
      create: { optionTypeId: size.id, value },
      update: {},
    });
    values.set(value, row.id);
  }

  for (const line of LINES) {
    const category = await prisma.category.upsert({
      where: { slug: line.slug },
      create: { name: line.name, slug: line.slug, description: line.description },
      update: { description: line.description },
    });
    for (const [i, price] of line.prices.entries()) {
      const n = String(i + 1).padStart(2, '0');
      const slug = `raku-${line.slug}-${n}`;
      const soldOut = line.slug === 'pulse' && n === '03';
      const data = {
        name: `Raku ${line.name} ${n}`,
        type: i === 2 && line.slug === 'calm' ? 'Slip-on' : 'Sneakers',
        description: DESCRIPTION,
        specs: specs(line.name),
        categoryId: category.id,
        price,
        archived: false,
        // 01 is the newest, so the storefront's newest-first lists read 01, 02, 03 as designed.
        createdAt: new Date(Date.now() - (i + 1) * 60_000),
      };
      const product = await prisma.product.upsert({
        where: { slug },
        create: { slug, ...data, optionTypes: { connect: { id: size.id } } },
        update: data,
      });
      for (const value of SIZES) {
        // Size 42 of the first Calm shoe, and every size of the sold-out Pulse shoe, are out of stock.
        const stock = soldOut || (line.slug === 'calm' && n === '01' && value === '42') ? 0 : { '39': 3, '40': 5, '41': 2 }[value] ?? 4;
        const sku = `${slug}-${value}`.toUpperCase();
        await prisma.variant.upsert({
          where: { sku },
          create: { sku, productId: product.id, stock, optionValues: { connect: { id: values.get(value) } } },
          update: { stock, archived: false },
        });
      }
    }
  }
}

// `pnpm --filter @mvp/api seed:demo` (Node runs this TypeScript directly), with DATABASE_URL pointing at the database to fill.
if (import.meta.main) {
  const prisma = new PrismaClient();
  seedDemo(prisma)
    .then(() => console.log('Demo catalog ready'))
    .finally(() => prisma.$disconnect());
}
