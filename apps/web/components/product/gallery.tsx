'use client';

import { useState } from 'react';

// What the five photo slots are for; shown on the placeholders.
const CAPTIONS = ['foto 1 · samping (hero)', 'foto 2 · atas', 'foto 3 · sol', 'foto 4 · belakang', 'foto 5 · detail'];

// The API's images in order, else five Mist placeholders. A swipe strip with a counter on mobile, a grid with a wide first photo from 768px.
export function Gallery({ images, name }: { images: string[]; name: string }) {
  const [current, setCurrent] = useState(1);
  const total = images.length || CAPTIONS.length;
  return (
    <div className="gallery" aria-label="Foto produk">
      <div
        className="shots"
        onScroll={(e) => setCurrent(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth) + 1)}
      >
        {images.length
          ? images.map((url, i) => (
              <div className="shot" key={url}>
                <img src={url} alt={`${name}, foto ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} />
              </div>
            ))
          : CAPTIONS.map((caption) => (
              <div className="shot" key={caption}>
                {caption}
              </div>
            ))}
      </div>
      <span className="counter" aria-live="polite">
        {current} / {total}
      </span>
    </div>
  );
}
