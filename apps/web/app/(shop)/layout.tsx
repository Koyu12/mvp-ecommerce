import type { ReactNode } from 'react';
import { Shell } from '../../components/shell';

// Every page reads the live catalog, so none is prerendered at build (there is no API then).
export const dynamic = 'force-dynamic';

export default function ShopLayout({ children }: { children: ReactNode }) {
  return <Shell>{children}</Shell>;
}
