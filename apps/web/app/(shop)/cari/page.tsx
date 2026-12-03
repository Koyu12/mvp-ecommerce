import type { Category, ProductPage } from '@mvp/shared';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ProductCard } from '../../../components/product-card';
import { SearchBox, SortSelect } from '../../../components/search/search-controls';
import { api } from '../../../lib/api';
import { parseFilters, SORTS } from '../../../lib/catalog';
import '../../../styles/pages/search.css';

export const metadata: Metadata = { title: 'Cari — Raku' };

// shortcut: one page of 48 results, no paging; the API maximum is 50. Add "Muat lebih banyak" like the catalog if a search ever passes it.
const LIMIT = 48;

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const q = String(Array.isArray(sp.q) ? sp.q[0] : (sp.q ?? '')).trim();
  const lines = (await api<Category[]>('/categories')).data ?? [];
  const { urut } = parseFilters(sp, ['relevance', 'new', 'low', 'high']);
  const lini = lines.find((l) => l.slug === sp.lini)?.slug;

  // One count request per Line, so each tab can show how many it holds.
  const counts = q
    ? await Promise.all(
        lines.map(async (l) => ({
          line: l,
          total: (await api<ProductPage>(`/products?${new URLSearchParams({ q, categorySlug: l.slug, pageSize: '1' })}`)).data?.total ?? 0,
        })),
      )
    : [];
  const all = counts.reduce((n, c) => n + c.total, 0);
  const results = q
    ? ((await api<ProductPage>(`/products?${new URLSearchParams({ q, sort: SORTS[urut], pageSize: String(LIMIT), ...(lini ? { categorySlug: lini } : {}) })}`)).data?.items ?? [])
    : [];
  const shown = lini ? (counts.find((c) => c.line.slug === lini)?.total ?? 0) : all;
  const tabHref = (slug?: string) => `/cari?${new URLSearchParams({ q, ...(slug ? { lini: slug } : {}), ...(urut !== 'relevance' ? { urut } : {}) })}`;

  return (
    <div className="pg-search">
      <main className="wrap search">
        <SearchBox q={q} lini={lini} urut={urut !== 'relevance' ? urut : undefined} />
        {q && (
          <>
            <div className="results-head">
              <h1>
                {shown} hasil <em>untuk “{q}”</em>
              </h1>
            </div>
            {all > 0 ? (
              <>
                <div className="tabs-row">
                  <nav className="line-tabs" aria-label="Lini">
                    <Link href={tabHref()} aria-current={lini ? undefined : 'page'}>
                      Semua <span className="n">{all}</span>
                    </Link>
                    {counts
                      .filter((c) => c.total > 0)
                      .map((c) => (
                        <Link key={c.line.slug} href={tabHref(c.line.slug)} aria-current={lini === c.line.slug ? 'page' : undefined}>
                          {c.line.name} <span className="n">{c.total}</span>
                        </Link>
                      ))}
                  </nav>
                  <SortSelect
                    value={urut}
                    base={`/cari?${new URLSearchParams({ q, ...(lini ? { lini } : {}) })}`}
                    options={[
                      ['relevance', 'Paling cocok'],
                      ['new', 'Terbaru'],
                      ['low', 'Harga terendah'],
                      ['high', 'Harga tertinggi'],
                    ]}
                  />
                </div>
                <div className="cards grid">
                  {results.map((p) => (
                    <ProductCard key={p.id} product={p} label={`${p.category.name} · ${p.type}`} />
                  ))}
                </div>
              </>
            ) : (
              <div className="empty">
                <h2>Belum ketemu “{q}”.</h2>
                <p className="muted">Coba kata lain.</p>
                <Link className="btn btn-secondary" href="/katalog/semua">
                  Lihat koleksi
                </Link>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
