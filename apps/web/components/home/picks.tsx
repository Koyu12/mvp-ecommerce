'use client';

import type { CategoryRef, ProductSummary } from '@mvp/shared';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { ProductCard } from '../product-card';

const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// "Pilihan kami": one rail of the newest Products, filtered by Line tabs. A mouse can grab and drag the rail;
// a drag never counts as a click on a card, and on release the rail snaps to the nearest card (or the next one after a flick).
export function Picks({ lines, products }: { lines: CategoryRef[]; products: ProductSummary[] }) {
  const [tab, setTab] = useState('semua');
  const rail = useRef<HTMLDivElement>(null);

  const pick = (slug: string) => {
    setTab(slug);
    rail.current?.scrollTo({ left: 0, behavior: 'instant' });
  };

  // Cards enter with a short non-uniform stagger after a tab change.
  useEffect(() => {
    if (reduceMotion()) return;
    const delays = [0, 40, 70, 90, 105, 115];
    [...(rail.current?.querySelectorAll<HTMLElement>('.card:not([hidden])') ?? [])].slice(0, delays.length).forEach((card, k) =>
      card.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], {
        duration: 280,
        delay: delays[k],
        easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
        fill: 'backwards',
      }),
    );
  }, [tab]);

  useEffect(() => {
    const el = rail.current!;
    let x0 = 0, left0 = 0, px = 0, pt = 0, vel = 0;
    let down = false, moved = false;
    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true;
      moved = false;
      x0 = px = e.clientX;
      pt = performance.now();
      vel = 0;
      left0 = el.scrollLeft;
    };
    const onMove = (e: PointerEvent) => {
      if (!down) return;
      const dx = e.clientX - x0;
      const now = performance.now();
      if (!moved && Math.abs(dx) > 5) {
        moved = true;
        el.classList.add('is-dragging');
      }
      if (!moved) return;
      el.scrollLeft = left0 - dx;
      vel = 0.7 * vel + 0.3 * ((e.clientX - px) / Math.max(1, now - pt)); // only the end of the gesture should count
      px = e.clientX;
      pt = now;
    };
    const onUp = () => {
      if (!down) return;
      down = false;
      el.classList.remove('is-dragging');
      if (!moved) return;
      if (performance.now() - pt > 100) vel = 0; // held still before letting go: not a flick
      const base = el.getBoundingClientRect().left;
      const cur = el.scrollLeft;
      const lefts = [...el.querySelectorAll('.card:not([hidden])')].map((c) => c.getBoundingClientRect().left - base + cur);
      const nearest = lefts.reduce((best, x) => (Math.abs(x - cur) < Math.abs(best - cur) ? x : best), 0);
      const to =
        Math.abs(vel) > 0.11
          ? vel < 0
            ? (lefts.find((x) => x > cur + 1) ?? lefts.at(-1) ?? 0)
            : ([...lefts].reverse().find((x) => x < cur - 1) ?? 0)
          : nearest;
      // Next tick: a scrollTo in the same task that re-enables snap is ignored.
      setTimeout(() => el.scrollTo({ left: to, behavior: reduceMotion() ? 'auto' : 'smooth' }), 0);
    };
    const onClick = (e: MouseEvent) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        moved = false;
      }
    };
    const noDrag = (e: Event) => e.preventDefault();
    el.addEventListener('dragstart', noDrag);
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('click', onClick, true);
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onUp);
    return () => {
      el.removeEventListener('dragstart', noDrag);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('click', onClick, true);
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onUp);
    };
  }, []);

  return (
    <section className="wrap" id="picks">
      <div className="sec-head picks-head">
        <div>
          <h2>Pilihan kami.</h2>
          <p className="muted">Mulai dari sini, dari tiap lini.</p>
        </div>
        <Link href={`/katalog/${tab}`}>
          Lihat semua <i className="ti ti-arrow-right" aria-hidden="true" />
        </Link>
      </div>
      <div className="picks-bar">
        <div className="picks-chips" role="group" aria-label="Pilih lini">
          {[{ name: 'Semua', slug: 'semua' }, ...lines].map((line) => (
            <button key={line.slug} className="fchip" aria-pressed={tab === line.slug} onClick={() => pick(line.slug)}>
              {line.name}
            </button>
          ))}
        </div>
      </div>
      <div className="rail rail-x" id="picks-rail" ref={rail} tabIndex={0} aria-label="Pilihan sepatu">
        {products.map((p) => (
          <ProductCard key={p.id} product={p} label={p.category.name} hidden={tab !== 'semua' && p.category.slug !== tab} />
        ))}
      </div>
    </section>
  );
}
