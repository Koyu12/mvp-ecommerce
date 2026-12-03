import type { Category, ProductPage, ProductSummary } from '@mvp/shared';
import Link from 'next/link';
import { HeroCarousel } from '../../components/home/hero-carousel';
import { Picks } from '../../components/home/picks';
import { Statement } from '../../components/home/statement';
import { Stepline } from '../../components/home/stepline';
import { api } from '../../lib/api';

const PICKS_PER_LINE = 4;
// Tile areas in styles/pages.css: Calm, Flow and Pulse.
const TILES = ['t-a', 't-b', 't-c'];

// Round-robin over the Lines, so the rail starts Calm 1, Flow 1, Pulse 1, Calm 2 as designed.
const interleave = (lists: ProductSummary[][]) =>
  Array.from({ length: Math.max(0, ...lists.map((l) => l.length)) }, (_, i) => lists.flatMap((l) => l[i] ?? [])).flat();

export default async function Home() {
  const lines = (await api<Category[]>('/categories')).data ?? [];
  const perLine = await Promise.all(
    lines.map(async (line) => (await api<ProductPage>(`/products?categorySlug=${line.slug}&sort=newest&pageSize=${PICKS_PER_LINE}`)).data?.items ?? []),
  );

  return (
    <main>
      <HeroCarousel />
      <Stepline />

      <section className="wrap" id="lines">
        <div className="bento-head">
          <h2>
            Tiga lini, <em>satu</em> tempo.
          </h2>
          <p>Pilih sepatu dari tempo kamu, bukan dari raknya.</p>
        </div>
        <div className="bento">
          {lines.slice(0, 3).map((line, i) => (
            <Link key={line.slug} className={`tile ${TILES[i]}`} href={`/katalog/${line.slug}`}>
              <span className="tile-label">{line.name}</span>
              {line.description && <span className="tile-sub">{line.description}</span>}
            </Link>
          ))}
          <div className="tile feat">
            <h3>
              Dirancang
              <br />
              sendiri.
            </h3>
            <div className="feat-copy">
              <p>Dari kampus sampai kondangan, dari lari pagi sampai nongkrong malam. Sepatu yang pas buat setiap momen.</p>
              <Link className="btn btn-light" href="/katalog/semua">
                Lihat semua sepatu
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Picks lines={lines} products={interleave(perLine)} />
      <Statement />
    </main>
  );
}
