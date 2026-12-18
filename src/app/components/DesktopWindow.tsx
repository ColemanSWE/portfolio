'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

const arrange = () => window.dispatchEvent(new Event('arrange-windows'));
export function Arrange() {
  return (
    <button className="btn arrange" onClick={arrange}>
      Arrange windows
    </button>
  );
}

export default function DesktopWindow({
  id,
  title,
  hint,
  children,
}: {
  id: string;
  title: string;
  hint: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const [mode, setMode] = useState<'normal' | 'small' | 'large'>('normal');
  function reset() {
    drag.current = null;
    box.current?.style.removeProperty('translate');
    box.current?.style.removeProperty('z-index');
    setMode('normal');
  }
  useEffect(() => {
    function navigate() {
      if (location.hash === '#' + id) {
        reset();
        requestAnimationFrame(() => box.current?.scrollIntoView());
      }
    }
    function escape(e: KeyboardEvent) {
      if (e.key === 'Escape' && !document.querySelector('.preview')) reset();
    }
    window.addEventListener('keydown', escape);
    window.addEventListener('resize', reset);
    window.addEventListener('hashchange', navigate);
    window.addEventListener('arrange-windows', reset);
    const link = document.querySelector('nav a[href="#' + id + '"]');
    link?.addEventListener('click', arrange);
    return () => {
      window.removeEventListener('keydown', escape);
      window.removeEventListener('resize', reset);
      window.removeEventListener('hashchange', navigate);
      window.removeEventListener('arrange-windows', reset);
      link?.removeEventListener('click', arrange);
    };
  }, [id]);
  function toggle(next: 'small' | 'large') {
    reset();
    if (mode !== next) setMode(next);
    requestAnimationFrame(() => box.current?.scrollIntoView({ block: 'nearest' }));
  }
  return (
    <section
      ref={box}
      id={id}
      className={'box ' + id + ' ' + mode}
      onPointerDown={(e) => {
        const el = e.currentTarget;
        el.parentElement
          ?.querySelectorAll<HTMLElement>('.box')
          .forEach((item) => item.style.removeProperty('z-index'));
        el.style.zIndex = '2';
      }}
      onPointerMove={(e) => {
        const el = e.currentTarget;
        const rect = el.getBoundingClientRect();
        if (drag.current) {
          const dx =
            Math.min(innerWidth - rect.width - 8, Math.max(8, e.clientX - drag.current.x)) -
            el.offsetLeft -
            el.offsetParent!.getBoundingClientRect().left;
          const column = el.parentElement!;
          const top = column.getBoundingClientRect().top + el.offsetTop;
          const dy = Math.max(
            Math.max(48, column.getBoundingClientRect().top) - top,
            Math.min(
              innerHeight - 40 - top,
              column.clientHeight - el.offsetTop - el.offsetHeight,
              e.clientY - drag.current.y,
            ),
          );
          el.style.translate = dx + 'px ' + dy + 'px';
        }
        el.style.setProperty('--light-x', ((e.clientX - rect.left) / rect.width) * 100 + '%');
        el.style.setProperty('--light-y', ((e.clientY - rect.top) / rect.height) * 100 + '%');
      }}
    >
      <header>
        <span
          className="handle"
          onDoubleClick={() => {
            if (matchMedia('(min-width:761px) and (pointer:fine)').matches) toggle('large');
          }}
          onPointerDown={(e) => {
            if (e.button !== 0 || mode === 'large' || !matchMedia('(min-width:761px) and (pointer:fine)').matches)
              return;
            const el = box.current!;
            drag.current = {
              x: e.clientX - el.getBoundingClientRect().left,
              y:
                e.clientY -
                (el.getBoundingClientRect().top - el.offsetTop - el.offsetParent!.getBoundingClientRect().top),
            };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onLostPointerCapture={() => (drag.current = null)}
        >
          <span>
            <span className="grip" aria-hidden="true">
              ⠿{' '}
            </span>
            {title}
          </span>
          <small>{hint}</small>
        </span>
        <button
          aria-label={(mode === 'small' ? 'Restore ' : 'Minimize ') + title}
          aria-expanded={mode !== 'small'}
          onClick={() => toggle('small')}
        >
          {mode === 'small' ? '+' : '−'}
        </button>
        <button
          aria-label={(mode === 'large' ? 'Restore ' : 'Maximize ') + title}
          aria-pressed={mode === 'large'}
          onClick={() => toggle('large')}
        >
          {mode === 'large' ? '❐' : '□'}
        </button>
      </header>
      {children}
    </section>
  );
}
