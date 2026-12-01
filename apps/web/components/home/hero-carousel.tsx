'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Slides are text over a dark block until the photos exist (the design's own fallback colour is Ink).
const SLIDES = [
  { title: ['Pilih pas.', 'Jalan santai.'], text: 'Sepatu rancangan sendiri, dibuat di Indonesia.' }, // DRAFT: klaim 'rancangan sendiri, dibuat di Indonesia' belum dikonfirmasi
  { title: ['Banyak pilihan,', 'satu yang pas.'], text: 'Tiga lini, satu tempo: Calm, Flow, Pulse.' },
  { title: ['Gerak lebih', 'ringan.'], text: 'Ringan di kaki, tenang di mata.' },
  { title: ['Dari kafe', 'sampai kantor.'], text: 'Satu gaya santai yang tetap rapi, buat setiap momen.' },
];
const DELAY = 6000;

// Autoplay every 6s (off for reduced motion), pause button, progress lines, arrow keys and swipe.
// Keyboard focus and a hidden tab hold the timer in place; the pause button stops it.
export function HeroCarousel() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [focusHold, setFocusHold] = useState(false);
  const [hiddenHold, setHiddenHold] = useState(false);
  const held = focusHold || hiddenHold;
  const remaining = useRef(DELAY);
  const startedAt = useRef(0);
  const restart = useRef(false);
  const swipe = useRef<{ x: number; t: number } | null>(null);

  const go = useCallback((n: number) => {
    restart.current = true;
    setIndex((n + SLIDES.length) % SLIDES.length);
  }, []);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) setPaused(true);
    const onVisibility = () => setHiddenHold(document.hidden);
    const onUp = (e: PointerEvent) => {
      const s = swipe.current;
      if (!s) return;
      swipe.current = null;
      const dx = e.clientX - s.x;
      const v = Math.abs(dx) / Math.max(1, performance.now() - s.t);
      // A quick flick counts even when short; a slow drag needs real distance.
      if (Math.abs(dx) > 50 || (Math.abs(dx) > 20 && v > 0.11)) {
        restart.current = true;
        setIndex((i) => (i + (dx < 0 ? 1 : -1) + SLIDES.length) % SLIDES.length);
      }
    };
    const onCancel = () => (swipe.current = null);
    document.addEventListener('visibilitychange', onVisibility);
    addEventListener('pointerup', onUp);
    addEventListener('pointercancel', onCancel);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      removeEventListener('pointerup', onUp);
      removeEventListener('pointercancel', onCancel);
    };
  }, []);

  // The timer keeps the time left, so a hold pauses the progress line in place instead of restarting it.
  useEffect(() => {
    if (paused || held) return;
    startedAt.current = performance.now();
    const timer = setTimeout(() => go(index + 1), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = restart.current ? DELAY : Math.max(0, remaining.current - (performance.now() - startedAt.current));
      restart.current = false;
    };
  }, [index, paused, held, go]);

  const togglePause = () => {
    restart.current = true;
    setPaused(!paused);
  };

  return (
    <section
      className={`hero hero-carousel${held ? ' is-held' : ''}${paused ? ' is-paused' : ''}`}
      aria-roledescription="carousel"
      aria-label="Sorotan Raku"
      style={{ padding: 0, ['--hero-delay' as string]: `${DELAY}ms` }}
      onFocus={(e) => e.target.matches(':focus-visible') && setFocusHold(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setFocusHold(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(index + 1);
        if (e.key === 'ArrowLeft') go(index - 1);
      }}
      onPointerDown={(e) => {
        if (e.button > 0 || (e.target as HTMLElement).closest('button')) return;
        swipe.current = { x: e.clientX, t: performance.now() };
      }}
    >
      <div className="hero-track">
        {SLIDES.map((slide, k) => (
          <div
            key={k}
            className={`hero-slide${k === index ? ' is-active' : ''}`}
            role="group"
            aria-roledescription="slide"
            aria-label={`${k + 1} dari ${SLIDES.length}`}
            aria-hidden={k === index ? undefined : true}
          >
            <div className="wrap hero-copy">
              {k === 0 ? (
                <h1 className="hero-title">
                  {slide.title[0]}
                  <br />
                  {slide.title[1]}
                </h1>
              ) : (
                <p className="hero-title">
                  {slide.title[0]}
                  <br />
                  {slide.title[1]}
                </p>
              )}
              <p>{slide.text}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="wrap hero-ctrl">
        <div className="hero-dots">
          {SLIDES.map((_, k) => (
            <button
              key={k}
              className="hero-dot"
              aria-label={`Slide ${k + 1} dari ${SLIDES.length}`}
              aria-current={k === index ? 'true' : undefined}
              onClick={() => k !== index && go(k)}
            >
              <span />
            </button>
          ))}
        </div>
        <button className="hero-pause" aria-label={paused ? 'Putar slide' : 'Jeda slide'} aria-pressed={paused} onClick={togglePause}>
          <i className={`ti ti-player-${paused ? 'play' : 'pause'}`} aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
