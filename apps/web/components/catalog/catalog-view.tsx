'use client';

import type { CategoryRef, ProductPage } from '@mvp/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api } from '../../lib/api';
import { type Filters, PAGE, PRICES, type SortKey, toSearchParams } from '../../lib/catalog';
import { ProductCard } from '../product-card';

type Props = {
  slug: string;
  lines: CategoryRef[];
  title: string;
  description: string | null;
  sizes: string[];
  types: string[];
  filters: Filters;
  // The API query of these filters, without paging, for "Muat lebih banyak".
  query: string;
  initial: ProductPage;
};

// The catalog listing: filters (a bottom sheet on mobile, a sticky sidebar from 1024px), sort, grid and "Muat lebih banyak".
// Every filter change goes through the URL and the server answers the first page; the view appends the next pages itself.
export function CatalogView({ slug, lines, title, description, sizes, types, filters, query, initial }: Props) {
  const router = useRouter();
  const [items, setItems] = useState(initial.items);
  const [loading, setLoading] = useState(false);
  const [sheet, setSheet] = useState(false);
  const sidebar = useRef<HTMLElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const total = initial.total;
  const page = Math.ceil(items.length / PAGE);

  const go = (next: Filters) => {
    const qs = toSearchParams(next).toString();
    router.replace(`/katalog/${slug}${qs ? `?${qs}` : ''}`, { scroll: false });
  };
  const toggle = (group: 'ukuran' | 'harga' | 'jenis', value: string) => {
    const has = filters[group].includes(value);
    // The API takes one type at a time, so a ticked type replaces the last one.
    const next = has ? filters[group].filter((v) => v !== value) : group === 'jenis' ? [value] : [...filters[group], value];
    go({ ...filters, [group]: next });
  };
  const clearAll = () => go({ ...filters, ukuran: [], jenis: [], harga: [] });
  const count = filters.ukuran.length + filters.jenis.length + filters.harga.length;

  const more = async () => {
    setLoading(true);
    const r = await api<ProductPage>(`/products?${query}&pageSize=${PAGE}&page=${page + 1}`);
    if (r.data) setItems((prev) => [...prev, ...r.data!.items]);
    setLoading(false);
  };

  useEffect(() => {
    document.body.style.overflow = sheet ? 'hidden' : '';
    // Focus moves only when the sheet opens or closes, not on first render.
    if (sheet !== wasOpen.current) (sheet ? closeButton : openButton).current?.focus();
    wasOpen.current = sheet;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setSheet(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [sheet]);

  // Desktop sticky sidebar: keep the whole list visible. If it is taller than the screen, it scrolls with the page
  // until its bottom edge meets the screen bottom, then stays put (a negative sticky offset).
  useEffect(() => {
    const el = sidebar.current!;
    const place = () => {
      if (!matchMedia('(min-width: 1024px)').matches) return el.style.removeProperty('--filters-top');
      const top = 80;
      const gap = 16;
      const fits = el.offsetHeight + top + gap <= innerHeight;
      el.style.setProperty('--filters-top', `${fits ? top : innerHeight - el.offsetHeight - gap}px`);
    };
    const observer = new ResizeObserver(place);
    observer.observe(el);
    addEventListener('resize', place);
    place();
    return () => {
      observer.disconnect();
      removeEventListener('resize', place);
    };
  }, []);

  const chips = [
    ...filters.ukuran.map((v) => ({ group: 'ukuran' as const, value: v, text: `EU ${v}` })),
    ...filters.jenis.map((v) => ({ group: 'jenis' as const, value: v, text: v })),
    ...filters.harga.map((v) => ({ group: 'harga' as const, value: v, text: PRICES.find((p) => p.id === v)!.label })),
  ];

  return (
    <main className="wrap">
      <div className="cat-head">
        <nav className="crumbs" aria-label="Breadcrumb">
          <Link href="/">Beranda</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span>
        </nav>
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
        <nav className="line-tabs" aria-label="Lini">
          {lines.map((line) => (
            <Link key={line.slug} href={`/katalog/${line.slug}`} aria-current={line.slug === slug ? 'page' : undefined}>
              {line.name}
            </Link>
          ))}
          <Link href="/katalog/semua" aria-current={slug === 'semua' ? 'page' : undefined}>
            Semua
          </Link>
        </nav>
      </div>

      <div className="toolbar">
        <button className="fchip filter-open" ref={openButton} aria-controls="filters" aria-expanded={sheet} onClick={() => setSheet(true)}>
          <i className="ti ti-adjustments-horizontal" aria-hidden="true" />
          Filter {count > 0 && <span>({count})</span>}
        </button>
        <span className="caption" aria-live="polite">
          {total} sepatu
        </span>
        <label className="sort">
          <span className="sr">Urutkan</span>
          <select className="input" value={filters.urut} onChange={(e) => go({ ...filters, urut: e.target.value as SortKey })}>
            <option value="new">Terbaru</option>
            <option value="low">Harga terendah</option>
            <option value="high">Harga tertinggi</option>
          </select>
        </label>
      </div>
      <div className="active" id="active" aria-label="Filter aktif">
        {chips.length > 0 && (
          <>
            <span className="active-label">Hapus filter:</span>
            {chips.map((c) => (
              <button key={c.group + c.value} className="fchip is-active" aria-label={`Hapus filter ${c.text}`} onClick={() => toggle(c.group, c.value)}>
                {c.text}
              </button>
            ))}
            <button className="btn btn-text" style={{ fontSize: 'var(--text-small)', textDecoration: 'underline' }} onClick={clearAll}>
              Hapus semua
            </button>
          </>
        )}
      </div>

      <div className="cat">
        <aside className={`filters${sheet ? ' is-open' : ''}`} id="filters" ref={sidebar} aria-label="Filter" onClick={(e) => e.target === e.currentTarget && setSheet(false)}>
          <div className="filters-panel">
            <div className="filters-head">
              <b>Filter</b>
              <button className="btn btn-text" ref={closeButton} aria-label="Tutup filter" onClick={() => setSheet(false)}>
                <i className="ti ti-x" style={{ fontSize: 20 }} aria-hidden="true" />
              </button>
            </div>
            {sizes.length > 0 && (
              <fieldset>
                <legend>Ukuran (EU)</legend>
                <div className="size-checks">
                  {sizes.map((s) => (
                    <label className="size-check" key={s}>
                      <input type="checkbox" checked={filters.ukuran.includes(s)} onChange={() => toggle('ukuran', s)} />
                      <span>{s}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            {types.length > 0 && (
              <fieldset>
                <legend>Kategori</legend>
                <div className="checks" id="f-type">
                  {types.map((t) => (
                    <label className="check" key={t}>
                      <input type="checkbox" checked={filters.jenis.includes(t)} onChange={() => toggle('jenis', t)} />
                      <span>{t}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <fieldset>
              <legend>Harga</legend>
              <div className="checks">
                {PRICES.map((p) => (
                  <label className="check" key={p.id}>
                    <input type="checkbox" checked={filters.harga.includes(p.id)} onChange={() => toggle('harga', p.id)} />
                    <span>{p.label}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="filters-foot">
              <button className="btn btn-secondary" onClick={clearAll}>
                Hapus
              </button>
              <button className="btn btn-primary" onClick={() => setSheet(false)}>
                Lihat {total} sepatu
              </button>
            </div>
          </div>
        </aside>

        <div>
          {items.length > 0 && (
            <div className="cards grid">
              {items.map((p) => (
                <ProductCard key={p.id} product={p} label={slug === 'semua' ? p.category.name : p.type} />
              ))}
            </div>
          )}
          {total === 0 && (
            <div className="empty">
              <h2>Belum ada yang cocok.</h2>
              <p className="muted">Coba kurangi filter, atau lihat lini lain.</p>
              <button className="btn btn-secondary" onClick={clearAll}>
                Hapus filter
              </button>
            </div>
          )}
          {total > 0 && (
            <div className="more">
              <p className="caption">
                Menampilkan {items.length} dari {total}
              </p>
              {items.length < total && (
                <button className="btn btn-secondary" disabled={loading} onClick={more}>
                  Muat lebih banyak
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
