'use client';

import Image from 'next/image';
import DemoFrame from './DemoFrame';
import { createPortal } from 'react-dom';
import { useLayoutEffect, useRef, useState } from 'react';

let front = 10;
const raise = (el: HTMLElement) => {
  el.style.zIndex = String(++front);
};

export default function Photo({
  image,
  sizes,
  tall = false,
}: {
  image: { src: string; alt: string; caption: string };
  sizes: string;
  tall?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [compare, setCompare] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  function close() {
    setCompare(false);
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }
  useLayoutEffect(() => {
    const el = panel.current;
    if (!open || !el) return;
    raise(el);
    el.focus({ preventScroll: true });
    const reset = () => {
      const windows = Array.from(document.querySelectorAll('.preview'));
      const index = windows.indexOf(el);
      const paired = innerWidth > 760 && (compare || windows.length > 1);
      el.classList.toggle('compact', paired);
      el.classList.toggle('paired', windows.length > 1);
      const inset = Math.min(24, innerWidth * 0.03);
      const left = paired
        ? index % 2
          ? innerWidth - el.offsetWidth - inset
          : inset
        : (innerWidth - el.offsetWidth) / 2;
      const offset = Math.floor(index / (paired ? 2 : 1)) * 40;
      el.style.left = left + 'px';
      el.style.top =
        Math.max(4, Math.min(innerHeight - el.offsetHeight - 4, (innerHeight - el.offsetHeight) / 2 + offset)) +
        'px';
    };
    const layout = () => window.dispatchEvent(new Event('layout-previews'));
    window.addEventListener('layout-previews', reset);
    layout();
    const outside = (e: PointerEvent) => {
      if (!el.classList.contains('compact') && e.target instanceof Node && !el.contains(e.target)) close();
    };
    document.addEventListener('pointerdown', outside);
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const windows = Array.from(document.querySelectorAll<HTMLElement>('.preview'));
      if (windows.every((w) => Number(w.style.zIndex) <= Number(el.style.zIndex))) close();
    };
    window.addEventListener('keydown', escape);
    window.addEventListener('resize', reset);
    window.addEventListener('arrange-windows', reset);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('layout-previews', reset);
      queueMicrotask(layout);
      window.removeEventListener('keydown', escape);
      window.removeEventListener('resize', reset);
      window.removeEventListener('arrange-windows', reset);
    };
  }, [open, compare]);

  return (
    <DemoFrame src={image.src}>
      <button
        ref={trigger}
        type="button"
        className={tall ? 'plane tall' : 'plane'}
        data-fx-plane={image.src}
        aria-label={'Preview ' + image.alt}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => {
          if (panel.current) {
            raise(panel.current);
            panel.current.focus({ preventScroll: true });
          } else setOpen(true);
        }}
      >
        <Image className="fallback" src={image.src} alt="" fill sizes={sizes} />
      </button>
      {open &&
        createPortal(
          <div
            role="dialog"
            aria-label={image.caption}
            tabIndex={-1}
            ref={panel}
            className={image.src.includes('absolution-') ? 'preview classic' : 'preview'}
            onPointerDown={(e) => raise(e.currentTarget)}
            onFocus={(e) => raise(e.currentTarget)}
          >
            <header>
              <span
                className="handle"
                onPointerDown={(e) => {
                  if (e.button !== 0 || !e.isPrimary) return;
                  const bounds = panel.current!.getBoundingClientRect();
                  drag.current = { x: e.clientX - bounds.left, y: e.clientY - bounds.top };
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  const el = panel.current;
                  if (!drag.current || !el) return;
                  el.style.left =
                    Math.max(4, Math.min(innerWidth - el.offsetWidth - 4, e.clientX - drag.current.x)) + 'px';
                  el.style.top =
                    Math.max(4, Math.min(innerHeight - el.offsetHeight - 4, e.clientY - drag.current.y)) + 'px';
                }}
                onLostPointerCapture={() => (drag.current = null)}
              >
                <span>{image.caption}</span>
              </span>
              <button
                type="button"
                className="compare"
                aria-pressed={compare}
                onClick={() => setCompare(!compare)}
              >
                {compare ? 'Expand' : 'Compare'}
              </button>
              <button type="button" aria-label="Close preview" onClick={close}>
                ×
              </button>
            </header>
            <div
              className="preview-image"
              style={{ aspectRatio: image.src.includes('absolution-') ? '4/3' : '16/9' }}
            >
              <Image unoptimized src={image.src} alt={image.alt} fill draggable={false} />
            </div>
          </div>,
          document.body,
        )}
    </DemoFrame>
  );
}
