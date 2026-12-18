'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { testimonial } from '../../lib/portfolio-data';
import './hero-desk.css';

function Float({
  name,
  title,
  close,
  children,
}: {
  name: string;
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const reset = () => box.current?.style.removeProperty('translate');
    window.addEventListener('resize', reset);
    return () => {
      window.removeEventListener('resize', reset);
    };
  }, []);
  const start = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0) return;
    const rect = box.current!.getBoundingClientRect();
    drag.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  return (
    <div
      ref={box}
      className={'toy ' + name}
      onPointerMove={(e) => {
        const el = e.currentTarget;
        if (!drag.current) return;
        const bounds = el.parentElement!.getBoundingClientRect();
        const x = Math.min(
          bounds.width - el.offsetWidth - 5,
          Math.max(5, e.clientX - bounds.left - drag.current.x),
        );
        const y = Math.min(
          bounds.height - el.offsetHeight - 5,
          Math.max(48, e.clientY - bounds.top - drag.current.y),
        );
        el.style.translate = x - el.offsetLeft + 'px ' + (y - el.offsetTop) + 'px';
      }}
      onLostPointerCapture={() => (drag.current = null)}
    >
      <div className="toy-bar">
        <span onPointerDown={start}>{title}</span>
        <button aria-label={'Close ' + title} onClick={close}>
          ×
        </button>
      </div>
      {children}
    </div>
  );
}

function PixelCat() {
  const [pose, setPose] = useState('walk');
  useEffect(() => {
    let timer = 0;
    function jump() {
      setPose('jump');
      clearTimeout(timer);
      timer = window.setTimeout(() => setPose('walk'), 700);
    }
    window.addEventListener('bubble-pop', jump);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('bubble-pop', jump);
    };
  }, []);
  return (
    <button
      className={'pixel-cat ' + pose}
      aria-label={pose === 'sleep' ? 'Wake Lulu' : 'Put Lulu to sleep'}
      onClick={() => setPose(pose === 'sleep' ? 'walk' : 'sleep')}
    >
      <svg viewBox="0 0 32 22" shapeRendering="crispEdges" aria-hidden="true">
        <g fill="#532f20">
          <path className="tail" d="M10 15H4v-2H2V9H0V4h3v4h2v3h5z" />
          <path d="M7 18v-6h2v-2h10V3h2v2h2v1h4V4h2V2h1v12h-2v2h-4v2Z" />
          <path className="paws" d="M8 16h3v4h2v1H8zm12 0h3v4h2v1h-5z" />
          <path className="feet" d="M12 16h3v4h2v1h-5zm11-2h3v6h2v1h-5z" />
        </g>
        <path fill="#965e3b" d="M10 11h7v1h-7zM20 6h2v2h-2z" />
        <path className="eyes" fill="#d9ffa4" d="M21 9h2v2h-2zm6 0h2v2h-2z" />
        <path fill="#ffb5cf" d="M24 12h2v1h-2z" />
      </svg>
    </button>
  );
}

export default function HeroDesk() {
  const [ad, show] = useState<'default' | 'open' | 'closed'>('default');
  const [variant, change] = useState(0);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') show((current) => (current === 'open' ? 'default' : current));
    };
    window.addEventListener('keydown', escape);
    return () => {
      window.removeEventListener('keydown', escape);
    };
  }, []);
  return (
    <div className="hero-desk">
      <div className="launchers">
        <button className="mobile-ad" onClick={() => show('open')}>
          ★ Lulu
        </button>
      </div>
      <div className="hero-gifs" aria-hidden="true">
        <Image unoptimized className="software" src="/images/softwaretitle.gif" alt="" width={256} height={192} />
        <Image unoptimized className="collage" src="/images/computer-kisser.gif" alt="" width={200} height={200} />
        <Image unoptimized className="meadow" src="/images/meadow.webp" alt="" width={320} height={320} />
        <Image unoptimized className="eyes" src="/images/blue-aesthetic.gif" alt="" width={640} height={360} />
        <Image unoptimized className="glitter" src="/images/chrome-glitter.gif" alt="" width={283} height={320} />
        <Image unoptimized className="skeleton" src="/images/skeleton.gif" alt="" width={332} height={373} />
      </div>
      <PixelCat />
      {ad !== 'closed' && (
        <Float
          name={'sponsor ' + (ad === 'open' ? 'opened' : '')}
          title="Sponsored by Lulu"
          close={() => show('closed')}
        >
          <div className="ad-copy">
            <Image src={testimonial.photos[variant].src} alt="Lulu" width={94} height={106} draggable={false} />
            <div>
              <b>★★★★★</b>
              <strong>{variant ? 'Cat food fund running low!' : 'Local engineer needs treats!'}</strong>
              <a href="#contact">Hire Pappa!</a>
            </div>
          </div>
          <button className="ad-foot" onClick={() => change((v) => 1 - v)}>
            Lulu Foundation · Ad {variant + 1}/2 ↻
          </button>
        </Float>
      )}
    </div>
  );
}
