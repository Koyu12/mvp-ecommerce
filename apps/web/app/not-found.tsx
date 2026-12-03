import Link from 'next/link';
import { Shell } from '../components/shell';
import '../styles/pages/not-found.css';

export default function NotFound() {
  return (
    <Shell>
      <div className="pg-404">
        <main className="wrap nf">
          <p className="eyebrow">404</p>
          <h1>Jalannya buntu.</h1>
          <p className="lead">Halaman ini nggak ada atau sudah pindah. Yuk balik pilih sepatu.</p>
          <div className="actions">
            <Link className="btn btn-primary" href="/katalog/semua">
              Lihat koleksi
            </Link>
            <Link href="/" style={{ textDecoration: 'none' }}>
              Ke beranda
            </Link>
          </div>
        </main>
      </div>
    </Shell>
  );
}
