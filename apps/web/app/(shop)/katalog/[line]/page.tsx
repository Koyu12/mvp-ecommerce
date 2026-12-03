import type { Category, OptionType, ProductPage } from '@mvp/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CatalogView } from '../../../../components/catalog/catalog-view';
import { api } from '../../../../lib/api';
import { PAGE, parseFilters, toApiQuery, toSearchParams } from '../../../../lib/catalog';
import '../../../../styles/pages/catalog.css';

const SIZE_TYPE = 'Ukuran (EU)';
const ALL_DESCRIPTION = 'Semua sepatu Raku, dari ketiga lini.';

export async function generateMetadata({ params }: { params: Promise<{ line: string }> }): Promise<Metadata> {
  const { line } = await params;
  const name = line === 'semua' ? 'Semua sepatu' : ((await api<Category[]>('/categories')).data?.find((c) => c.slug === line)?.name ?? 'Katalog');
  return { title: `${name} — Raku` };
}

export default async function CatalogPage({
  params,
  searchParams,
}: {
  params: Promise<{ line: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { line } = await params;
  const lines = (await api<Category[]>('/categories')).data ?? [];
  const current = line === 'semua' ? null : lines.find((l) => l.slug === line);
  if (line !== 'semua' && !current) notFound();

  const filters = parseFilters(await searchParams);
  const sizeType = ((await api<OptionType[]>('/option-types')).data ?? []).find((t) => t.name === SIZE_TYPE);
  const sizes = [...(sizeType?.values ?? [])].sort((a, b) => a.value.localeCompare(b.value, undefined, { numeric: true }));
  const base: Record<string, string> = current ? { categorySlug: current.slug } : {};
  const query = toApiQuery(filters, new Map(sizes.map((s) => [s.value, s.id])), base).toString();
  // The types in view: those of every Product of this Line (or of the Store), before any filter.
  const [first, everything] = await Promise.all([
    api<ProductPage>(`/products?${query}&pageSize=${PAGE}`),
    api<ProductPage>(`/products?${new URLSearchParams({ ...base, pageSize: '50' })}`),
  ]);
  const types = [...new Set((everything.data?.items ?? []).map((p) => p.type))].sort();

  return (
    <div className="pg-catalog">
      <CatalogView
        key={toSearchParams(filters).toString() + line}
        slug={line}
        lines={lines}
        title={current?.name ?? 'Semua sepatu'}
        description={current ? current.description : ALL_DESCRIPTION}
        sizes={sizes.map((s) => s.value)}
        types={types}
        filters={filters}
        query={query}
        initial={first.data ?? { items: [], total: 0, page: 1, pageSize: PAGE }}
      />
    </div>
  );
}
