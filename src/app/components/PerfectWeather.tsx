'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import createWeatherAudio, { type WeatherAudio } from '../../lib/fx/weatherAudio';
import WeatherPearls, { disturbWater } from './WeatherPearls';
import Forecast, { type Ending } from './Forecast';
import './weather.css';
import './shore.css';

function Passage() {
  return <div className="weather-passage" role="status">Below the <em>surface…</em></div>;
}
const Cathedral = dynamic(() => import('./Cathedral'), { loading: Passage });
const Machine = dynamic(() => import('./WeatherMachine'), { loading: Passage });
const initial = [-.12, .16, -.08];
const labels = ['Upper', 'Middle', 'Lower'];
const limit = (v: number) => Math.max(-.22, Math.min(.22, v));
type Stage = 'shore' | 'cathedral' | 'machine' | Ending;
const memory = 'perfect-weather-v1';

export default function PerfectWeather() {
  const section = useRef<HTMLElement>(null);
  const audio = useRef<WeatherAudio | null>(null);
  const drag = useRef<{ id: number; x: number; start: number; last: number; time: number } | null>(null);
  const [offsets, setOffsets] = useState(initial);
  const [moving, setMoving] = useState(-1);
  const [muted, setMuted] = useState(true);
  const [active, setActive] = useState(false);
  const [touched, setTouched] = useState(false);
  const [stage, setStage] = useState<Stage>('shore');
  const [saved, setSaved] = useState<Stage>('shore');
  const [found, setFound] = useState<Ending[]>([]);
  const [full, setFull] = useState(false);
  const [curtain, setCurtain] = useState(false);
  const transition = useRef(0);
  const count = offsets.filter(x => x === 0).length;
  const solved = count === 3 && moving < 0;
  const shore = stage === 'shore';
  const inner = stage === 'machine' || stage === 'cathedral';

  useEffect(() => {
    const node = section.current!;
    let visible = false;
    const visibility = () => setActive(visible && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      visibility();
    });
    observer.observe(node);
    const sync = () => setFull(document.fullscreenElement === node);
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setFull(false); };
    document.addEventListener('visibilitychange', visibility);
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('keydown', escape);
    const id = requestAnimationFrame(() => {
      try {
        const data = JSON.parse(localStorage.getItem(memory) || '{}');
        if (['machine','cathedral','clear','storm','bloom'].includes(data.stage)) setSaved(data.stage);
        if (Array.isArray(data.found)) setFound(data.found.filter((x: string) => ['clear','storm','bloom'].includes(x)));
      } catch { /* Play normally without storage. */ }
    });
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(transition.current);
      observer.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('keydown', escape);
    };
  }, []);

  useEffect(() => {
    if (inner || muted || !active) return;
    audio.current ??= createWeatherAudio(stage);
    return () => {
      audio.current?.dispose();
      audio.current = null;
    };
  }, [inner, muted, active, stage]);

  function toggleSound() {
    if (muted && !inner) audio.current ??= createWeatherAudio(stage);
    setMuted(!muted);
  }

  async function expand() {
    const node = section.current!;
    if (full) {
      if (document.fullscreenElement === node) await document.exitFullscreen();
      setFull(false);
    } else {
      try { await node.requestFullscreen(); }
      catch { setFull(true); } // Inline immersive view for browsers without element fullscreen.
    }
  }

  function go(next: Stage) {
    if (curtain) return;
    const node = section.current!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setCurtain(true);
    audio.current?.lock(true);
    const endings = next === 'clear' || next === 'storm' || next === 'bloom'
      ? Array.from(new Set([...found,next])) : found;
    if (!full) node.scrollIntoView({ block: 'center', behavior: reduced ? 'instant' : 'smooth' });
    transition.current = window.setTimeout(() => {
      setStage(next);
      setFound(endings);
      setSaved(next);
      try { localStorage.setItem(memory,JSON.stringify({stage:next,found:endings})); } catch {}
      if (next === 'shore') {
        setOffsets(initial);
        setTouched(false);
        setMoving(-1);
        drag.current = null;
      }
      node.focus({ preventScroll:true });
      transition.current = window.setTimeout(() => setCurtain(false), reduced ? 0 : 240);
    }, reduced ? 0 : 560);
  }

  function disturb(e: PointerEvent<HTMLElement>) {
    if (!shore || !e.isPrimary || (e.target as Element).closest('button,[role=slider]')) return;
    const el = e.currentTarget;
    const box = el.getBoundingClientRect();
    const x = (e.clientX-box.left)/box.width, y = (e.clientY-box.top)/box.height;
    if (e.type === 'pointerdown') {
      if (y > .63) disturbWater(el,x,y,audio.current);
      el.setPointerCapture(e.pointerId);
    }
    if (!el.hasPointerCapture(e.pointerId)) return;
    el.dataset.tear = 'true';
    el.dataset.tearX = String((x-.5)*Math.min(box.width/box.height,2));
    el.dataset.tearY = String(y);
    if (e.type === 'pointermove') audio.current?.drag(Math.min(1,Math.abs(e.movementX)/24));
  }

  function place(index: number, x: number, release: boolean) {
    const value = release && Math.abs(x) < .024 ? 0 : limit(x);
    const next = offsets.map((n, i) => i === index ? value : n);
    setOffsets(next);
    if (release && !value) audio.current?.lock(next.every(n => n === 0));
  }

  function move(e: PointerEvent, index: number, release = false) {
    const state = drag.current;
    if (!state || e.pointerId !== state.id) return;
    const rect = section.current!.getBoundingClientRect();
    const scale = Math.max(rect.height, rect.width / 2);
    const distance = e.clientX - state.x;
    // A tap on either half also steps the strip, for people who can't drag.
    const tap = release && Math.abs(distance) < 3 && Math.abs(state.last - state.x) < 3;
    const delta = tap ? (e.clientX < rect.left + rect.width / 2 ? -.04 : .04) : distance / scale;
    if (release) {
      audio.current?.drag(0);
      setMoving(-1);
      drag.current = null;
    } else {
      const dt = Math.max(8, e.timeStamp - state.time);
      audio.current?.drag(Math.min(1, Math.abs(e.clientX - state.last) / dt));
      state.time = e.timeStamp;
      state.last = e.clientX;
    }
    place(index, state.start + delta, release);
  }

  return (
    <section ref={section} id="perfect-weather" tabIndex={-1} aria-label="Perfect Weather"
      data-weather="" data-top={offsets[0]} data-middle={offsets[1]} data-bottom={offsets[2]}
      data-solved={solved || undefined} data-drag={moving} data-away={!shore || undefined}
      data-full={full || undefined} data-stage={stage}
      onPointerDown={disturb} onPointerMove={disturb}
      onLostPointerCapture={e => {
        if (e.currentTarget.dataset.tear) {
          delete e.currentTarget.dataset.tear;
          audio.current?.drag(0);
        }
      }}>
      <div className="weather-actions">
        {!shore && <button type="button" onClick={() => go('shore')}>Restart</button>}
        {shore && !touched && saved !== 'shore' && <button type="button" onClick={() => go(saved)}>Resume</button>}
        <button type="button" aria-pressed={!muted} onClick={toggleSound}>
          <svg viewBox="0 0 24 16" width="24" height="16" stroke="currentColor" aria-hidden>
            <path d={muted ? 'M2 8h20' : 'M2 6v4m4-8v12m4-10v8m4-12v16m4-12v8m4-6v4'} />
          </svg>
          Sound {muted ? 'off' : 'on'}
        </button>
        <button type="button" aria-label={full ? 'Exit fullscreen' : 'Enter fullscreen'} onClick={expand}>
          <svg width="16" height="16" stroke="currentColor" fill="none" aria-hidden>
            <path d={full ? 'M1 5h4V1m6 0v4h4m0 6h-4v4M5 15v-4H1' : 'M1 6V1h5m4 0h5v5m0 4v5h-5m-4 0H1v-5'}/>
          </svg>
        </button>
      </div>
      {shore && <>
      <div className="weather-print" aria-hidden>
        {offsets.map((v, i) => <i key={i} style={{
          clipPath: `inset(${19+i*11}% 0 ${70-i*11}%)`,
          backgroundPosition: `calc(50% + ${v} * max(100cqh, 50cqw)) center`,
        }} />)}
      </div>
      {solved ? <WeatherPearls audio={audio} descend={() => go('cathedral')} /> : <>
      {offsets.map((v,i) => {
        const locked = !v && moving !== i;
        return (
          <div className="weather-band" style={{ top: (19 + i * 11) + '%' }} key={i} role="slider"
            aria-label={labels[i] + ' strip'} aria-valuemin={-22} aria-valuemax={22}
            aria-valuenow={Math.round(v*100)} aria-valuetext={locked ? 'Aligned' : Math.round(Math.abs(v)*100) + (v<0?' left':' right')}
            aria-disabled={locked} tabIndex={locked ? -1 : 0}
            onKeyDown={e => {
              if (locked || drag.current || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
              e.preventDefault();
              setTouched(true);
              place(i, v + (e.key === 'ArrowLeft' ? -.02 : .02), true);
            }}
            onPointerDown={e => {
              if (!e.isPrimary || e.button !== 0 || drag.current || locked) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { id: e.pointerId, x: e.clientX, start: v, last: e.clientX, time: e.timeStamp };
              setMoving(i);
              setTouched(true);
            }}
            onPointerMove={e => move(e,i)} onPointerUp={e => move(e,i,true)}
            onLostPointerCapture={e => {
              if (drag.current?.id !== e.pointerId) return;
              place(i, drag.current.start, false);
              drag.current = null;
              setMoving(-1);
              audio.current?.drag(0);
            }}>
            {!locked && <span aria-hidden>↔</span>}
          </div>
        );
      })}
      <div className="weather-caption">
        <h2>Perfect <em>Weather</em></h2>
        <p role="status">{touched ? `${count} / 3 aligned · Slide the broken strips` : 'Something is wrong with the sky.'}</p>
        {!touched && <small>Drag the strips sideways</small>}
      </div>
      </>}
      </>}
      {stage === 'cathedral' && <Cathedral active={active} muted={muted} onComplete={() => go('machine')} />}
      {stage === 'machine' && <Machine active={active} muted={muted} onFinish={go} />}
      {!shore && !inner && <Forecast ending={stage} found={found} active={active}
        revisit={() => go('machine')} />}
      <div className="weather-curtain" data-closed={curtain} aria-hidden />
    </section>
  );
}
