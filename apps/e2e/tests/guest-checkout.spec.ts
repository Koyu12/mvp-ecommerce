import { expect, test } from '@playwright/test';

// Needs the Product seeded by `pnpm --filter @mvp/api seed:e2e`. A Guest has no account: the first Cart write gives them an
// anonymous session (ADR 0005), checkout takes the Address inline, and Track order finds the Order again without a session.
const PRODUCT_ID = 'e2e-product';
const hasSandboxKey = process.env.MIDTRANS_SERVER_KEY?.startsWith('SB-Mid-server-') ?? false;

test('a Guest checks out with an inline address and tracks the Order from a fresh browser', async ({ page, browser }) => {
  const email = `guest-${Date.now()}@example.com`;

  // Browsing makes no session; the first Cart write does.
  await page.goto(`/produk/${PRODUCT_ID}`);
  expect((await page.context().cookies()).some((c) => c.name.includes('session_token'))).toBe(false);
  await page.getByRole('button', { name: 'Tambah ke keranjang' }).click();
  await expect(page.getByRole('link', { name: 'E2E Tee' })).toBeVisible();
  expect((await page.context().cookies()).some((c) => c.name.includes('session_token'))).toBe(true);

  await page.getByRole('link', { name: 'Checkout' }).click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Nomor HP (WhatsApp)').fill('081234567890');
  await page.getByRole('button', { name: 'Lanjut ke alamat' }).click();
  await page.getByLabel('Nama penerima').fill('Guest Buyer');
  await page.getByLabel('Alamat lengkap').fill('Jl. Testing No. 1, RT 01/RW 02');
  await page.getByLabel('Provinsi').selectOption('DKI Jakarta');
  await page.getByLabel('Kota / kabupaten').selectOption('Jakarta Selatan');
  await page.getByLabel('Kecamatan').fill('Mampang Prapatan');
  await page.getByLabel('Kode pos').fill('12730');
  await page.getByRole('button', { name: 'Lanjut ke pembayaran' }).click();
  await page.getByRole('button', { name: /^Bayar Rp/ }).click();

  // The Order exists now. With no Midtrans key the payment cannot start, and the payment page still opens with "Bayar sekarang".
  await page.waitForURL('**/pembayaran/**');
  await expect(page.getByRole('heading', { name: 'Tinggal bayar.' })).toBeVisible();
  const number = (await page.getByText(/^Pesanan RK-\d{6}-\d{4}$/).textContent())!.replace('Pesanan ', '');

  // A fresh browser has no session: Track order finds the Order by number and contact.
  const fresh = await browser.newContext();
  const track = await fresh.newPage();
  await track.goto(`/cek-pesanan?number=${number}`);
  await track.getByLabel('Email atau nomor HP').fill(email);
  await track.getByRole('button', { name: 'Cek pesanan' }).click();
  await expect(track.getByRole('heading', { name: 'Menunggu pembayaran.' })).toBeVisible();
  await fresh.close();

  test.skip(!hasSandboxKey, 'MIDTRANS_SERVER_KEY is not a Midtrans sandbox key (SB-Mid-server-…); set it in the root .env or the shell.');
  await page.getByRole('button', { name: 'Bayar sekarang' }).click();
  await page.waitForURL(/^https:\/\/app\.sandbox\.midtrans\.com\//);
});
