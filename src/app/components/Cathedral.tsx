'use client';

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import createCathedralAudio, { type CathedralAudio } from './cathedralAudio';
import CathedralFlat from './CathedralFlat';
import type { CathedralScene } from './cathedralScene';
import {
  BELL_AT, CATCH, CLOCK_AT, RINGS, START_PEARLS, START_TURNS, STRING_AT, TUNED, UNWIND, aligned, detune, type Phase,
} from './cathedralRules';
import './cathedral.css';

type Props = { active: boolean; muted: boolean; onComplete: () => void };

const pc = (n: number) => n * 100 + '%';
const lines = [
  'The arches have fallen out of step. Ring the bells.',
  'The water remembers a staircase. Slide the pearls until the strings go still.',
  'Time runs forward here. Wind the clock back.',
  'The window is open.',
  'The window is open.',
];
const bellNames = ['Small bell, turns the first arch', 'Middle bell, turns the first and second arches', 'Large bell, turns the second and third arches'];
const facing = ['upright', 'on its side', 'upside down', 'on its side'];

export default function Cathedral({ active, muted, onComplete }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<CathedralScene | null>(null);
  const audio = useRef<CathedralAudio | null>(null);
  const drag = useRef<{ id: number; from: number; last: number; value: number; moved: number } | null>(null);
  const viaKeys = useRef(false);
  const complete = useRef(onComplete);
  const [mode, setMode] = useState<'loading' | 'gl' | 'flat'>('loading');
  const [phase, setPhase] = useState<Phase>(0);
  const [turns, setTurns] = useState(START_TURNS);
  const [pearls, setPearls] = useState(START_PEARLS);
  const [angle, setAngle] = useState(0);
  const [hover, setHover] = useState(-1);
  const upright = aligned(turns);
  const tuned = pearls.every((p, i) => p === TUNED[i]);

  useEffect(() => { complete.current = onComplete; }, [onComplete]);

  useEffect(() => {
    let gone = false;
    import('./cathedralScene').then(({ createCathedral }) => {
      if (gone || !host.current) return;
      scene.current = createCathedral(host.current, matchMedia('(prefers-reduced-motion: reduce)').matches, () => {
        scene.current?.dispose();
        scene.current = null;
        setMode('flat');
      });
      setMode('gl');
    }).catch(() => {
      if (gone) return;
      host.current?.replaceChildren();
      setMode('flat');
    });
    return () => { gone = true; scene.current?.dispose(); scene.current = null; };
  }, []);

  useEffect(() => { scene.current?.set({ phase, turns, pearls, angle, hover, active }); },
    [phase, turns, pearls, angle, hover, active, mode]);

  useEffect(() => {
    if (muted) return;
    audio.current = createCathedralAudio();
    return () => { audio.current?.dispose(); audio.current = null; };
  }, [muted]);
  useEffect(() => { audio.current?.pause(!active); }, [active, muted]);

  // Each solved step holds for a moment before the room moves on.
  useEffect(() => {
    if (!active) return;
    const quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const next = phase === 0 && upright ? 2100 : phase === 1 && tuned ? 1500 : phase === 4 ? (quick ? 900 : 4300) : 0;
    if (!next) return;
    const timer = setTimeout(() => {
      if (phase === 4) complete.current();
      else setPhase(phase === 0 ? 1 : 2);
    }, next);
    return () => clearTimeout(timer);
  }, [active, phase, upright, tuned]);

  // Keyboard players land on whatever the room offers next.
  useEffect(() => {
    if (phase && viaKeys.current) root.current?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true });
  }, [phase]);

  function ring(i: number) {
    if (upright || !active) return;
    const next = turns.map((t, k) => RINGS[i].includes(k) ? t + 1 : t);
    setTurns(next);
    scene.current?.strike(i);
    audio.current?.bell(i, aligned(next));
  }

  function slide(i: number, to: number, release: boolean) {
    const value = release && Math.abs(to - TUNED[i]) < CATCH ? TUNED[i] : Math.max(.08, Math.min(.92, to));
    const next = pearls.map((p, k) => k === i ? value : p);
    setPearls(next);
    if (value === TUNED[i] && release) audio.current?.lock(next.every((p, k) => p === TUNED[k]));
    else if (release) audio.current?.rest();
    else audio.current?.tune(detune(value, i));
  }

  function wind(degrees: number) {
    if (!active) return;
    const next = Math.min(40, angle + degrees);
    audio.current?.wind(next - angle);
    setAngle(next);
    if (next <= -UNWIND) {
      audio.current?.drain();
      setPhase(3);
    }
  }

  function begin(e: PointerEvent, value: number, at: number) {
    if (!e.isPrimary || e.button !== 0 || drag.current || !active) return false;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, from: at, last: at, value, moved: 0 };
    return true;
  }
  const bearing = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.atan2(e.clientX - r.left - r.width / 2, r.top + r.height / 2 - e.clientY) * 180 / Math.PI;
  };

  const spot = ([x, y]: number[]): CSSProperties => ({ left: pc(x), top: pc(y) });
  const back = Math.max(0, Math.min(1, -angle / UNWIND));

  return (
    <div ref={root} className="cathedral" data-mode={mode} data-phase={phase} role="group" aria-label="The flooded cathedral"
      onKeyDownCapture={() => { viaKeys.current = true; }} onPointerDownCapture={() => { viaKeys.current = false; }}>
      <div ref={host} className="cathedral-view" aria-hidden />
      {mode === 'flat' && <CathedralFlat phase={phase} turns={turns} pearls={pearls} angle={angle} hover={hover} />}
      <div className="cathedral-shade" aria-hidden />

      {phase === 0 && BELL_AT.map((at, i) => (
        <button key={i} type="button" className="cathedral-bell" style={spot(at)} aria-label={bellNames[i]} aria-disabled={upright}
          onClick={() => ring(i)} onPointerEnter={e => { if (e.pointerType === 'mouse') setHover(i); }} onPointerLeave={() => setHover(-1)}
          onFocus={e => { if (e.currentTarget.matches(':focus-visible')) setHover(i); }} onBlur={() => setHover(-1)} />
      ))}

      {phase === 1 && STRING_AT.map((y, i) => {
        const locked = pearls[i] === TUNED[i];
        return (
          <div key={i} className="cathedral-pearl" style={spot([pearls[i], y])} role="slider" tabIndex={0} data-first={i ? undefined : ''}
            data-locked={locked || undefined} aria-label={i ? 'Lower pearl' : 'Upper pearl'} aria-valuemin={8} aria-valuemax={92}
            aria-valuenow={Math.round(pearls[i] * 100)} aria-disabled={locked}
            aria-valuetext={locked ? 'Still' : ['Almost still', 'Trembling', 'Shaking', 'Shaking hard'][Math.min(3, Math.floor(detune(pearls[i], i) * 4))]}
            onKeyDown={e => {
              const step = { ArrowLeft: -.03, ArrowDown: -.03, ArrowRight: .03, ArrowUp: .03 }[e.key];
              if (!step || drag.current || !active) return;
              e.preventDefault();
              if (!locked) slide(i, pearls[i] + step, true);
            }}
            onPointerDown={e => { if (!locked) begin(e, pearls[i], e.clientX); }}
            onPointerMove={e => {
              if (drag.current?.id !== e.pointerId) return;
              slide(i, drag.current.value + (e.clientX - drag.current.from) / root.current!.clientWidth, false);
            }}
            onPointerUp={e => {
              if (drag.current?.id !== e.pointerId) return;
              const to = drag.current.value + (e.clientX - drag.current.from) / root.current!.clientWidth;
              drag.current = null;
              slide(i, to, true);
            }}
            onLostPointerCapture={e => {
              if (drag.current?.id !== e.pointerId) return;
              drag.current = null;
              audio.current?.rest();
            }} />
        );
      })}

      {phase === 2 && (
        <div className="cathedral-clock" style={spot(CLOCK_AT)} role="slider" tabIndex={0} data-first="" aria-label="Tide clock"
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(back * 100)}
          aria-valuetext={back ? Math.round(back * 100) + '% wound back' : 'Running forward'}
          onKeyDown={e => {
            const step = { ArrowLeft: -20, ArrowDown: -20, ArrowRight: 20, ArrowUp: 20 }[e.key];
            if (!step || drag.current) return;
            e.preventDefault();
            wind(step);
          }}
          onPointerDown={e => begin(e, 0, bearing(e))}
          onPointerMove={e => {
            const d = drag.current;
            if (d?.id !== e.pointerId) return;
            const now = bearing(e);
            const by = ((now - d.last + 540) % 360) - 180;
            d.last = now;
            if (Math.abs(by) < 100) wind(by);
          }}
          onPointerUp={() => { drag.current = null; }} onLostPointerCapture={() => { drag.current = null; }}>
          <svg viewBox="0 0 200 200" aria-hidden style={{ opacity: back > .15 ? 0 : 1 }}>
            <path d="M164 8A112 112 0 0 0 36 8m0 0 15 0m-15 0 5-14" />
          </svg>
        </div>
      )}

      {phase === 3 && <button type="button" className="cathedral-rose" aria-label="Climb through the rose window"
        onClick={() => { audio.current?.climb(); setPhase(4); }} />}

      <div className="cathedral-caption">
        <h2>High <em>Water</em></h2>
        <p role="status" key={phase}>{lines[phase]}</p>
        {phase === 0 && <span className="cathedral-quiet" role="status">
          {turns.map((t, i) => `${['First', 'Second', 'Third'][i]} arch ${facing[((t % 4) + 4) % 4]}`).join('. ')}
        </span>}
        {phase === 3 && <button type="button" data-first="" onClick={() => { audio.current?.climb(); setPhase(4); }}>Climb the stairs</button>}
      </div>
      <div className="cathedral-light" aria-hidden />
    </div>
  );
}
