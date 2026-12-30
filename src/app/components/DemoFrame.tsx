'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import './demos.css';

const Darkroom = dynamic(() => import('./Darkroom'));
const Instrument = dynamic(() => import('./Instrument'));
const Tram = dynamic(() => import('./Tram'));

// Remove a line to revert that artwork to a plain preview.
const demos = {
  '/textures/absolution-loud-square.jpg': ['edges', 'Trace the Plaza'],
  '/textures/erosion-portrait.jpg': ['tear', 'Distort'],
  '/textures/erosion-regions.png': ['print', 'Dither'],
  '/textures/unikaupunki-sornainen.jpg': ['tram', 'Catch a tram'],
  '/textures/kielo-selected.jpg': ['pitch', 'Bend a note'],
  '/textures/rainchoir-scale.jpg': ['prism', 'Split a voice'],
  '/textures/formalin-held.jpg': ['tape', 'Stop the tape'],
} as const;

export default function DemoFrame({ src, children }: { src: string; children: ReactNode }) {
  const demo = demos[src as keyof typeof demos];
  const [active, setActive] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!active || !frame.current) return;
    const stop = () => setActive(false);
    const hide = () => { if (document.hidden) stop(); };
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (frame.current?.contains(document.activeElement)) toggle.current?.focus({ preventScroll: true });
      stop();
    };
    const observer = new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) stop(); });
    observer.observe(frame.current);
    window.addEventListener('keydown', escape);
    window.addEventListener('start-demo', stop);
    document.addEventListener('visibilitychange', hide);
    return () => {
      observer.disconnect();
      window.removeEventListener('keydown', escape);
      window.removeEventListener('start-demo', stop);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [active]);

  if (!demo) return children;
  const [mode, label] = demo;
  return (
    <div ref={frame} className="demo-frame" data-playing={active || undefined}>
      <div inert={active}>{children}</div>
      <button ref={toggle} className="demo-toggle" type="button" aria-expanded={active}
        aria-label={active ? 'Close demo' : label + ' · interactive demo'}
        onClick={() => {
          if (!active) window.dispatchEvent(new Event('start-demo'));
          setActive(!active);
        }}>
        {active ? '×' : <><span className="demo-star" aria-hidden>✦</span><span>{label}</span></>}
      </button>
      {active && (mode === 'tram' ? <Tram /> :
        mode === 'edges' || mode === 'tear' || mode === 'print' ?
          <Darkroom mode={mode} src={src} /> : <Instrument mode={mode} />)}
    </div>
  );
}
