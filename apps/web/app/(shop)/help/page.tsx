import type { Metadata } from 'next';
import Link from 'next/link';
import '../../../styles/pages/help.css';

export const metadata: Metadata = { title: 'Bantuan — Raku' };

const SIZES = [
  ['39', '6', '6', '24,5 cm'],
  ['40', '7', '7', '25,5 cm'],
  ['41', '7,5', '7,5', '26 cm'],
  ['42', '8,5', '8,5', '27 cm'],
  ['43', '9,5', '9,5', '28 cm'],
  ['44', '10', '10', '28,5 cm'],
];

export default function HelpPage() {
  return (
    <div className="pg-help">
      <main className="wrap">
        {/* DRAFT: seluruh isi kebijakan di halaman ini (hari tukar, jam potong kirim, kurir, tempat produksi) masih draf dan belum dikonfirmasi. */}
        <div className="help">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/">Beranda</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">Bantuan</span>
          </nav>
          <h1>Bantuan.</h1>
          <p className="lede" style={{ marginTop: 'var(--space-sm)' }}>
            Jawaban cepat soal ukuran, pengiriman, dan tukar. Belum ketemu? Chat kami.
          </p>
          <nav className="help-tabs" aria-label="Topik bantuan">
            <a href="#ukuran">Ukuran</a>
            <a href="#pengiriman">Pengiriman</a>
            <a href="#tukar">Tukar ukuran</a>
            <a href="#pembayaran">Pembayaran</a>
            <a href="#faq">FAQ</a>
            <a href="#kontak">Hubungi</a>
          </nav>
          <section id="ukuran">
            <h2>Panduan ukuran</h2>
            <p className="lede">Ukur kakimu sore hari, saat kaki paling lebar.</p>
            <ol className="steps">
              <li>
                <span>Berdiri di atas kertas, dengan tumit menempel ke dinding.</span>
              </li>
              <li>
                <span>Tandai ujung jari kaki yang paling panjang.</span>
              </li>
              <li>
                <span>Ukur jarak dari dinding ke tanda itu, lalu cocokkan dengan tabel.</span>
              </li>
            </ol>
            <table className="tbl">
              <thead>
                <tr>
                  <th>EU</th>
                  <th>US (pria)</th>
                  <th>UK</th>
                  <th>Panjang kaki</th>
                </tr>
              </thead>
              <tbody>
                {SIZES.map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, i) => (
                      <td key={i}>{cell}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            {/* placeholder: tabel ukuran umum, belum ukuran sungguhan produk Raku */}
            <p className="note">Kalau di antara dua ukuran, pilih yang lebih besar.</p>
          </section>
          <section id="pengiriman">
            <h2>Pengiriman</h2>
            {/* Drift (issue #25, decision 3): one flat Shipping fee, so the courier table with estimates is gone. */}
            <p>Pesanan dikirim dari Jakarta di hari yang sama untuk pembayaran sebelum 15:00. Ongkir flat, sama untuk semua pesanan, dan muncul saat checkout.</p>
            <p className="note">Nomor resi dikirim lewat email dan muncul di halaman pesananmu.</p>
          </section>
          <section id="tukar">
            <h2>Tukar ukuran</h2>
            <p>Ukuran nggak pas? Tukar dalam 7 hari setelah sepatu sampai. Sepatu masih baru dan box lengkap.</p>
            <ol className="steps">
              <li>
                <span>Chat kami di WhatsApp dan sebut nomor pesanan (contoh: RK-261127-0042).</span>
              </li>
              <li>
                <span>Kirim sepatu ke alamat yang kami berikan.</span>
              </li>
              <li>
                <span>Begitu sepatu kami terima, kami kirim ukuran yang baru.</span>
              </li>
            </ol>
            {/* TODO: siapa yang menanggung ongkir tukar belum diputuskan */}
            <p className="note">Kalau ukuran yang kamu mau sedang habis, kami kabari.</p>
          </section>
          <section id="pembayaran">
            <h2>Pembayaran</h2>
            <p>Bayar dengan QRIS, GoPay, OVO, DANA, ShopeePay, Virtual Account, atau kartu. Selesaikan pembayaran sebelum batas waktu yang tampil di halaman pembayaran.</p>
          </section>
          <section id="faq">
            <h2>Pertanyaan yang sering muncul</h2>
            <details>
              <summary>Bagaimana cek pesananku?</summary>
              <div>
                <p style={{ margin: 0 }}>
                  Masuk ke <Link href="/akun">akunmu</Link> lalu buka Pesanan. Belanja tanpa akun? Pakai <Link href="/cek-pesanan">Cek pesanan</Link> dengan nomor pesanan dan email atau nomor HP. Di sana kamu bisa lihat status pembayaran, pengiriman, dan nomor resi.
                </p>
              </div>
            </details>
            <details>
              <summary>Kapan sepatuku dikirim?</summary>
              <div>
                <p style={{ margin: 0 }}>Pembayaran sebelum 15:00 dikirim di hari yang sama. Setelah itu, keesokan harinya.</p>
              </div>
            </details>
            <details>
              <summary>Aku ragu di antara dua ukuran.</summary>
              <div>
                <p style={{ margin: 0 }}>Pilih yang lebih besar. Kalau masih ragu, chat kami dan sebut ukuran kakimu. Kalau tetap nggak pas, kamu bisa tukar dalam 7 hari.</p>
              </div>
            </details>
            <details>
              <summary>Sepatunya dirancang dan dibuat di mana?</summary>
              <div>
                <p style={{ margin: 0 }}>Raku merancang sepatunya sendiri, dan dibuat di Indonesia. Kalau ada yang mau kamu tahu soal bahan atau pembuatannya, tanya saja.</p>
              </div>
            </details>
            <details>
              <summary>Kenapa nggak ada diskon?</summary>
              <div>
                <p style={{ margin: 0 }}>Kami pilih satu harga yang jujur. Tanpa hitung mundur, tanpa promo yang bikin buru-buru.</p>
              </div>
            </details>
          </section>
          <section id="kontak" style={{ paddingBottom: 'var(--space-2xl)' }}>
            <div className="contact">
              <h2>Belum ketemu jawabannya?</h2>
              <p style={{ margin: 0 }} className="muted">
                Kami bisa dihubungi lewat WhatsApp, Instagram, atau email.
              </p>
              <div className="row">
                <a className="btn btn-primary" href="#">
                  <i className="ti ti-brand-whatsapp" aria-hidden="true" style={{ marginRight: 8 }} />
                  Chat WhatsApp
                </a>
                <a href="#">Instagram</a>
                <a href="#">Email</a>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
