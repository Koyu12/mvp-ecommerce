'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

// One big sentence that reveals once when it scrolls into view. The hidden start state applies only after hydration, so no-JS shows everything.
// DRAFT: klaim "didesain sendiri, diproduksi di Indonesia" belum dikonfirmasi
export function Statement() {
  const root = useRef<HTMLDivElement>(null);
  const [armed, setArmed] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    setArmed(true);
    const observer = new IntersectionObserver(([e]) => e.isIntersecting && (setShown(true), observer.disconnect()), { threshold: 0.4 });
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="wrap">
      <div className={`statement${armed ? ' armed' : ''}${shown ? ' in' : ''}`} ref={root}>
        <p className="statement-text">
          <span className="l1">Kami merancang sepatu sendiri, dan membuatnya di Indonesia.</span>{' '}
          <span className="l2">Tanpa ribet, tanpa buru-buru.</span>
        </p>
        <div className="statement-foot">
          <Link href="/story">Rancangan sendiri</Link>
          <Link href="/story">Dibuat di Indonesia</Link>
          <Link href="/story">Baca cerita kami</Link>
        </div>
      </div>
    </section>
  );
}
