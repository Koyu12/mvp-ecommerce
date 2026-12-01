import type { NextConfig } from 'next';

const apiUrl = process.env.API_URL ?? 'http://localhost:3001';

const nextConfig: NextConfig = {
  output: 'standalone',
  // Same-origin proxy to the API so auth cookies stay first-party (ADR 0001).
  // Set API_URL both when building and when running: the standalone server re-reads this config.
  // The storefront moved to Indonesian routes; the old ones redirect (the query string is kept, so verification and reset links still land).
  async redirects() {
    return [
      { source: '/products', destination: '/katalog/semua', permanent: true },
      { source: '/products/:id', destination: '/produk/:id', permanent: true },
      { source: '/cart', destination: '/keranjang', permanent: true },
      { source: '/login', destination: '/masuk', permanent: true },
      { source: '/signup', destination: '/masuk?mode=daftar', permanent: true },
      { source: '/account', destination: '/akun', permanent: true },
      { source: '/account/password', destination: '/akun?tab=profil', permanent: true },
      { source: '/orders', destination: '/akun', permanent: true },
      { source: '/orders/:id', destination: '/pesanan/:id', permanent: true },
    ];
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
