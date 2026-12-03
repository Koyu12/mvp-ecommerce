import type { Metadata } from 'next';
import Link from 'next/link';
import '../../../styles/pages/story.css';

export const metadata: Metadata = { title: 'Our Story — Raku' };

const VALUES = [
  ['01', 'Dirancang sendiri', 'Dari siluet sampai warna, kami rancang sendiri. Kalau belum pas, nggak kami jual.'],
  ['02', 'Dibuat di Indonesia', 'Diproduksi di Indonesia. Kalau ada yang mau kamu tahu soal bahan atau pembuatannya, tanya saja.'],
  ['03', 'Jalan santai', 'Tanpa hitung mundur, tanpa drama. Tukar ukuran gampang, info jelas, dan kami bisa dihubungi kapan saja.'],
];
const LINES = [
  ['Calm', 'Tiap hari, ringan dan tenang'],
  ['Flow', 'Serbaguna, dari pagi sampai malam'],
  ['Pulse', 'Lebih berani, untuk yang suka tampil'],
];

export default function StoryPage() {
  return (
    <div className="pg-story">
      <main>
        {/* DRAFT: cerita Raku ditulis dari keputusan sejauh ini. Klaim "rancangan sendiri, dibuat di Indonesia" dan janji layanan belum dikonfirmasi. */}
        <section className="hero hero-story" aria-label="Our Story" style={{ padding: 0 }}>
          <div className="wrap hero-copy">
            <p className="eyebrow">Our Story</p>
            <h1>Raku artinya nyaman.</h1>
            <p>Dalam bahasa Jepang, raku berarti mudah dan nyaman. Itu yang kami cari dari sepatu: trendy hari ini, tetap enak dipakai besok.</p>
          </div>
        </section>
        <section className="wrap">
          <div className="intro">
            <p className="lead">Raku lahir dari hal sederhana: memilih sepatu yang pas itu harusnya santai, bukan bikin ragu.</p>
            <div className="intro-body">
              <p>Terlalu banyak pilihan, terlalu banyak model yang mirip, terlalu banyak promo yang bikin buru-buru. Kami mau sepatu yang tenang. Yang kamu pilih tanpa banyak mikir, dan enak dipakai seharian.</p>
              <p>Jadi kami merancang sendiri. Siluet bersih, warna yang mudah dipadu, dan dibuat di Indonesia untuk dipakai tiap hari.</p>
            </div>
          </div>
        </section>
        <section className="wrap">
          <div className="sec-head">
            <h2>Yang kami pegang</h2>
          </div>
          <ol className="values">
            {VALUES.map(([n, title, text]) => (
              <li key={n}>
                <span className="n">{n}</span>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>
        <section className="wrap">
          <div className="split">
            <div className="split-img" role="img" aria-label="Proses pembuatan sepatu di lini produksi" />
            <div className="split-copy">
              <h2>Tiga lini, satu tempo.</h2>
              <p className="muted">Kami nggak mengelompokkan sepatu cuma dari jenisnya. Kami mulai dari tempo kamu: pelan, mengalir, atau berani.</p>
              <ul className="lines-list">
                {LINES.map(([name, text]) => (
                  <li key={name}>
                    <b>{name}</b>
                    <span>{text}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
        <section className="wrap">
          <blockquote className="manifesto">Sepatu yang pas bikin kamu lupa sedang pakai sepatu. Kamu cuma ingat perjalanannya.</blockquote>
        </section>
        <section className="wrap">
          <div className="cta">
            <h2>Mulai pilih yang pas.</h2>
            <div className="row" style={{ justifyContent: 'center' }}>
              <Link className="btn btn-primary" href="/#lines" style={{ textDecoration: 'none' }}>
                Lihat koleksi
              </Link>
              <Link className="btn btn-secondary" href="/help#tukar" style={{ textDecoration: 'none' }}>
                Cara tukar ukuran
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
