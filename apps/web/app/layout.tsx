import type { Metadata } from 'next';
import { DM_Sans } from 'next/font/google';
import type { ReactNode } from 'react';

// The only face of the brand: DM Sans 400 and 500 (styles/tokens.css reads --font-dm-sans).
const dmSans = DM_Sans({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-dm-sans', display: 'swap' });

export const metadata: Metadata = { title: 'Raku — Pilih pas. Jalan santai.', icons: { icon: '/logo/logo-mark.svg' } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id" className={dmSans.variable}>
      <body>{children}</body>
    </html>
  );
}
