import type { Metadata } from 'next';
import { DM_Sans } from 'next/font/google';
import type { ReactNode } from 'react';

// The only face of the brand: DM Sans with its optical-size axis, as the handoff loads it (opsz 9..40). CSS picks the 400 and 500 weights.
const dmSans = DM_Sans({ subsets: ['latin'], axes: ['opsz'], variable: '--font-dm-sans', display: 'swap' });

export const metadata: Metadata = { title: 'Raku — Pilih pas. Jalan santai.', icons: { icon: '/logo/logo-mark.svg' } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={dmSans.variable}>
      <body>{children}</body>
    </html>
  );
}
