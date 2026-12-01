'use client';

import { useRouter } from 'next/navigation';
import { useRef } from 'react';

// The big search field. Enter searches (a plain GET form), the cross clears it, Esc goes back.
export function SearchBox({ q, lini, urut }: { q: string; lini?: string; urut?: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  return (
    <form
      role="search"
      action="/cari"
      onKeyDown={(e) => e.key === 'Escape' && router.back()}
    >
      <div className="search-box">
        <i className="ti ti-search" aria-hidden="true" />
        <input ref={input} name="q" type="search" defaultValue={q} placeholder="Cari sepatu" aria-label="Cari sepatu" autoComplete="off" autoFocus />
        {lini && <input type="hidden" name="lini" value={lini} />}
        {urut && <input type="hidden" name="urut" value={urut} />}
        <button
          type="button"
          aria-label="Hapus"
          onClick={() => {
            if (input.current) input.current.value = '';
            input.current?.focus();
          }}
        >
          <i className="ti ti-x" aria-hidden="true" />
        </button>
      </div>
      <p className="caption search-hint">Enter untuk cari, Esc untuk tutup.</p>
    </form>
  );
}

// Changes the sort through the URL.
export function SortSelect({ value, options, base }: { value: string; options: [string, string][]; base: string }) {
  const router = useRouter();
  return (
    <label className="sort">
      <span className="sr">Urutkan</span>
      <select
        className="input"
        value={value}
        onChange={(e) => router.replace(`${base}${base.includes('?') ? '&' : '?'}urut=${e.target.value}`, { scroll: false })}
      >
        {options.map(([key, label]) => (
          <option key={key} value={key}>
            {label}
          </option>
        ))}
      </select>
    </label>
  );
}
