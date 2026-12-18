'use client';

import { useEffect } from 'react';

// Drives the holographic foil (--mx / --my in globals.css) from the cursor and the scroll position.
export default function HoloCursor() {
  useEffect(() => {
    const root = document.documentElement;
    let px = 0.5;
    let py = 0.5;
    const update = () => {
      const scroll = window.scrollY / Math.max(1, root.scrollHeight - window.innerHeight);
      root.style.setProperty('--mx', px.toFixed(3));
      root.style.setProperty('--my', ((py * 0.6 + scroll * 0.4) % 1).toFixed(3));
    };
    // Measure the flat sleeve, not the tilted image, to keep pointer tracking stable.
    const photos = document.querySelectorAll<HTMLElement>('[data-fx-plane], .lulu .print');
    const light = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const photo = e.currentTarget as HTMLElement;
      const r = photo.getBoundingClientRect();
      const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      photo.style.setProperty('--tilt-x', (y - .5) * 13 + 'deg');
      photo.style.setProperty('--tilt-y', (.5 - x) * 13 + 'deg');
      photo.style.setProperty('--glow-x', (x - .5) * 26 + 'px');
      photo.style.setProperty('--glow-y', (y - .5) * 26 + 'px');
      photo.style.setProperty('--shine-x', x * 100 + '%');
      photo.style.setProperty('--shine-y', y * 100 + '%');
    };
    photos.forEach(photo => photo.addEventListener('pointermove', light));
    const move = (e: PointerEvent) => {
      px = e.clientX / window.innerWidth;
      py = e.clientY / window.innerHeight;
      update();
    };
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('scroll', update, { passive: true });
    return () => {
      photos.forEach(photo => photo.removeEventListener('pointermove', light));
      window.removeEventListener('pointermove', move);
      window.removeEventListener('scroll', update);
    };
  }, []);

  return null;
}
