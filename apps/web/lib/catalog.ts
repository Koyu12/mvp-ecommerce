// The catalog filters live in the URL (?ukuran=40,41&jenis=Sneakers&harga=p1&urut=low), so every result page can be linked to.
export const PAGE = 8;
// The price boxes of the design. The API takes one min and one max, so ticked boxes become their outer bounds.
export const PRICES = [
  { id: 'p1', label: 'Di bawah Rp 500 rb', min: 0, max: 499_999 },
  { id: 'p2', label: 'Rp 500 rb – 1 jt', min: 500_000, max: 999_999 },
  { id: 'p3', label: 'Rp 1 – 2 jt', min: 1_000_000, max: 1_999_999 },
  { id: 'p4', label: 'Di atas Rp 2 jt', min: 2_000_000, max: Infinity },
] as const;
export const SORTS = { new: 'newest', low: 'price_asc', high: 'price_desc', relevance: 'relevance' } as const;
export type SortKey = keyof typeof SORTS;

export type Filters = { ukuran: string[]; jenis: string[]; harga: string[]; urut: SortKey };

const list = (value: string | string[] | undefined) => (Array.isArray(value) ? value.join(',') : (value ?? '')).split(',').filter(Boolean);

export function parseFilters(sp: Record<string, string | string[] | undefined>, sorts: SortKey[] = ['new', 'low', 'high']): Filters {
  const urut = String(sp.urut ?? '') as SortKey;
  return {
    ukuran: list(sp.ukuran),
    // The API filters by one type at a time.
    jenis: list(sp.jenis).slice(0, 1),
    harga: list(sp.harga).filter((id) => PRICES.some((p) => p.id === id)),
    urut: sorts.includes(urut) ? urut : sorts[0],
  };
}

export function toSearchParams(f: Filters, defaultSort: SortKey = 'new') {
  const qs = new URLSearchParams();
  if (f.ukuran.length) qs.set('ukuran', f.ukuran.join(','));
  if (f.jenis.length) qs.set('jenis', f.jenis.join(','));
  if (f.harga.length) qs.set('harga', f.harga.join(','));
  if (f.urut !== defaultSort) qs.set('urut', f.urut);
  return qs;
}

// The API query for these filters, without paging. `sizeValueIds` maps a size label ("41") to its Option value id.
export function toApiQuery(f: Filters, sizeValueIds: Map<string, string>, base: Record<string, string> = {}) {
  const qs = new URLSearchParams(base);
  const ids = f.ukuran.flatMap((s) => sizeValueIds.get(s) ?? []);
  // An unknown size matches nothing, rather than being ignored.
  if (f.ukuran.length) qs.set('optionValueIds', ids.length ? ids.join(',') : 'none');
  if (f.jenis[0]) qs.set('type', f.jenis[0]);
  const ranges = PRICES.filter((p) => f.harga.includes(p.id));
  if (ranges.length) {
    qs.set('minPrice', String(Math.min(...ranges.map((r) => r.min))));
    const max = Math.max(...ranges.map((r) => r.max));
    if (Number.isFinite(max)) qs.set('maxPrice', String(max));
  }
  qs.set('sort', SORTS[f.urut]);
  return qs;
}
