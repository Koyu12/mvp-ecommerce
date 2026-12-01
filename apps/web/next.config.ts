import type { NextConfig } from 'next';

const apiUrl = process.env.API_URL ?? 'http://localhost:3001';

const nextConfig: NextConfig = {
  output: 'standalone',
  // Same-origin proxy to the API so auth cookies stay first-party (ADR 0001).
  // Set API_URL both when building and when running: the standalone server re-reads this config.
  // The storefront moved to Indonesian routes; only the pages already replaced redirect.
  async redirects() {
    return [{ source: '/products/:id', destination: '/produk/:id', permanent: true }];
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};

export default nextConfig;
