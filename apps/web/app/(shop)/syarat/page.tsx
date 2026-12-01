import type { Metadata } from 'next';
import { LegalPage, Placeholder } from '../../../components/legal-page';

export const metadata: Metadata = { title: 'Syarat & ketentuan — Raku' };

export default function TermsPage() {
  return (
    <LegalPage current="syarat" title="Syarat & ketentuan.">
      {/* DRAFT: struktur saja, ditulis dari keputusan sejauh ini. Isi akhir perlu ditinjau ahli hukum; semua [TANDA KURUNG] harus diisi sebelum rilis. */}
      <h2>Pemesanan</h2>
      <p>Kamu bisa belanja dengan akun atau tanpa akun. Pesanan dibuat saat kamu menekan bayar di checkout, dan sepatu kami tahan selama 24 jam sampai pembayaran selesai.</p>
      <h2>Harga dan pembayaran</h2>
      <p>Harga dalam rupiah dan sudah termasuk pajak. Pembayaran dilakukan online lewat Midtrans. Pesanan yang tidak dibayar sebelum batas waktu dibatalkan otomatis.</p>
      <h2>Pengiriman</h2>
      <p>
        Ongkir flat dan muncul saat checkout. Nomor resi dikirim lewat email dan muncul di halaman pesanan. <Placeholder>JAM POTONG KIRIM DAN HARI KERJA</Placeholder>
      </p>
      <h2>Tukar ukuran</h2>
      <p>
        Ukuran nggak pas bisa ditukar dalam 7 hari setelah sepatu sampai, dengan kondisi baru dan box lengkap. <Placeholder>SIAPA YANG MENANGGUNG ONGKIR TUKAR</Placeholder>
      </p>
      <h2>Hubungi kami</h2>
      <p>
        Pertanyaan soal syarat ini bisa dikirim ke <Placeholder>EMAIL</Placeholder>.
      </p>
    </LegalPage>
  );
}
