import { expect, test } from '@playwright/test';

// Seeded by `pnpm --filter @mvp/api seed:e2e` (apps/api/test/e2e-seed.mts).
const EMAIL = 'e2e-customer@example.com';
const PASSWORD = 'e2e-password-123';
const PRODUCT_ID = 'e2e-product';

const hasSandboxKey = process.env.MIDTRANS_SERVER_KEY?.startsWith('SB-Mid-server-') ?? false;

test('a Customer checks out and reaches the Midtrans sandbox payment page', async ({ page }) => {
  await page.goto('/masuk');
  await page.getByLabel('Email').fill(EMAIL);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  await page.waitForURL('**/akun');

  // The Product page resolves a Product by id or slug; adding opens the Cart drawer.
  await page.goto(`/produk/${PRODUCT_ID}`);
  await page.getByRole('button', { name: 'Tambah ke keranjang' }).click();
  await expect(page.getByRole('link', { name: 'E2E Tee' })).toBeVisible();

  await page.getByRole('link', { name: 'Checkout' }).click();
  // Contact is prefilled from the account; the profile has no phone yet.
  await expect(page.getByLabel('Email')).toHaveValue(EMAIL);
  await page.getByLabel('Nomor HP (WhatsApp)').fill('081234567890');
  await page.getByRole('button', { name: 'Lanjut ke alamat' }).click();
  await expect(page.getByRole('radio', { name: /E2E Customer/ }).first()).toBeChecked();
  await page.getByRole('button', { name: 'Lanjut ke pembayaran' }).click();

  // Without a sandbox key the API cannot create the payment, so stop before placing the Order.
  test.skip(!hasSandboxKey, 'MIDTRANS_SERVER_KEY is not a Midtrans sandbox key (SB-Mid-server-…); set it in the root .env or the shell.');
  await page.getByRole('button', { name: /^Bayar Rp/ }).click();
  await page.waitForURL('**/pembayaran/**');
  await page.getByRole('button', { name: 'Bayar sekarang' }).click();
  await page.waitForURL(/^https:\/\/app\.sandbox\.midtrans\.com\//);
});
