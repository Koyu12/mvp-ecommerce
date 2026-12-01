'use client';

import { useEffect, useRef, useState } from 'react';

// The pills are photo crops in the design; until there are photos they are Mist pills.
const PILL = Symbol('pill');
const PARTS: (string | typeof PILL)[] = [
  'Melangkah ke kota',
  PILL,
  'dengan sepatu yang kami rancang sendiri. Trendy hari ini',
  PILL,
  'tetap klasik besok, dan selalu',
  PILL,
  'nyaman.',
];

// Words turn from grey to ink one by one as the pinned section scrolls, like footsteps. Reduced motion shows it all in ink.
export function Stepline() {
  const section = useRef<HTMLElement>(null);
  const [armed, setArmed] = useState(false);
  const [lit, setLit] = useState(0);
  const steps = PARTS.reduce((n, part) => n + (part === PILL ? 1 : part.split(/\s+/).length), 0);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setArmed(true);
    let ticking = false;
    const update = () => {
      ticking = false;
      const r = section.current!.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, -r.top / ((r.height - innerHeight) * 0.85)));
      setLit(Math.round(progress * steps));
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(update);
      }
    };
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', update);
    update();
    return () => {
      removeEventListener('scroll', onScroll);
      removeEventListener('resize', update);
    };
  }, [steps]);

  let step = 0;
  const on = () => (step++ < lit ? ' on' : '');
  return (
    <section className={`stepline${armed ? ' armed' : ''}`} ref={section} aria-label="Tentang Raku">
      <div className="stepline-pin wrap">
        <p>
          {PARTS.map((part, i) =>
            part === PILL ? (
              <span key={i}>
                <span className={`pill${on()}`} aria-hidden="true" />{' '}
              </span>
            ) : (
              <span key={i}>
                {part.split(/\s+/).map((word, w) => (
                  <span key={w}>
                    <span className={`w${on()}`}>{word}</span>{' '}
                  </span>
                ))}
              </span>
            ),
          )}
        </p>
      </div>
    </section>
  );
}
