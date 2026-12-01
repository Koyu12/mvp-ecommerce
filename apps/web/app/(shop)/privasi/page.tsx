import type { Metadata } from 'next';
import { LegalPage, Placeholder } from '../../../components/legal-page';

export const metadata: Metadata = { title: 'Kebijakan privasi — Raku' };

export default function PrivacyPage() {
  return (
    <LegalPage current="privasi" title="Kebijakan privasi.">
      {/* DRAFT: struktur saja. Isi akhir perlu ditinjau ahli hukum; semua [TANDA KURUNG] harus diisi sebelum rilis. */}
      <h2>Data yang kami kumpulkan</h2>
      <ul>
        <li>Kontak: nama, email, dan nomor HP untuk pesanan dan update pengiriman.</li>
        <li>Alamat pengiriman.</li>
        <li>Riwayat pesanan.</li>
        <li>Data pembayaran diproses oleh Midtrans. Kami tidak menyimpan data kartu.</li>
      </ul>
      <h2>Untuk apa datanya dipakai</h2>
      <p>Memproses dan mengirim pesanan, mengabari status pesanan, dan menjawab pertanyaan kamu.</p>
      <h2>Dengan siapa data dibagikan</h2>
      <p>
        Hanya dengan pihak yang dibutuhkan untuk menyelesaikan pesanan: penyedia pembayaran (Midtrans) dan kurir pengiriman. <Placeholder>DAFTAR LENGKAP PIHAK KETIGA</Placeholder>
      </p>
      <h2>Berapa lama data disimpan</h2>
      <p>
        <Placeholder>MASA SIMPAN DATA</Placeholder>
      </p>
      <h2>Hak kamu</h2>
      <p>
        Kamu bisa minta salinan, perbaikan, atau penghapusan data kamu. Hubungi kami di <Placeholder>EMAIL</Placeholder>.
      </p>
    </LegalPage>
  );
}
