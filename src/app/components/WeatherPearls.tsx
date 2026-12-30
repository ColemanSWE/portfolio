import { useEffect, useRef, useState, type PointerEvent } from 'react';
import type { WeatherAudio } from '../../lib/fx/weatherAudio';

type PearlProps = {
  index: number;
  onLand: (index: number, x: number) => void;
};

export function disturbWater(section: HTMLElement, x: number, y: number, audio: WeatherAudio | null) {
  const box = section.getBoundingClientRect();
  section.dataset.splashX = String((x-.5)*Math.min(box.width/box.height,2));
  section.dataset.splashY = String(y);
  section.dataset.splash = String(performance.now());
  audio?.splash();
}

// Positions and velocities are relative to the shore, not the viewport.
function Pearl({ index, onLand }: PearlProps) {
  const ref = useRef<HTMLButtonElement>(null);
  const state = useRef<{ id: number; x: number; time: number; speed: number } | null>(null);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function release() {
    const el = ref.current;
    if (!el || frame.current) return;
    const rect = el.parentElement!.getBoundingClientRect();
    const x = el.offsetLeft / rect.width, y = el.offsetTop / rect.height;
    const speed = state.current?.speed ?? 0;
    state.current = null;
    const start = performance.now();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reduced ? 0 : Math.max(300, Math.sqrt(Math.max(0,.775-y))*840);
    const target = .5 + (index ? .082 : -.082) + Math.max(-.05,Math.min(.05,speed*.08));
    const advance = (now: number) => {
      const t = duration ? Math.min(1,(now-start)/duration) : 1;
      el.style.left = (x+(target-x)*t)*100+'%';
      el.style.top = (y+(.775-y)*t*t-.31*t*(1-t))*100+'%';
      if (t < 1) frame.current = requestAnimationFrame(advance);
      else onLand(index, target);
    };
    frame.current = requestAnimationFrame(advance);
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const prev = state.current;
    if (!prev || e.pointerId !== prev.id) return;
    const el = e.currentTarget;
    const rect = el.parentElement!.getBoundingClientRect();
    const speed = (e.clientX-prev.x)/Math.max(8,e.timeStamp-prev.time);
    el.style.left = Math.max(.06,Math.min(.94,(e.clientX-rect.left)/rect.width))*100+'%';
    el.style.top = Math.max(.14,Math.min(.73,(e.clientY-rect.top)/rect.height))*100+'%';
    state.current = { ...prev, x:e.clientX, time:e.timeStamp, speed };
  }
  return (
    <button type="button" ref={ref} data-pearl={index}
      aria-label={'Return the '+(index ? 'silver' : 'pink')+' pearl to the sea'}
      onPointerDown={e => {
        if (!e.isPrimary || e.button !== 0 || frame.current) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        state.current = { id:e.pointerId,x:e.clientX,time:e.timeStamp,speed:0 };
      }}
      onPointerMove={move}
      onPointerUp={e => { if (state.current?.id === e.pointerId) release(); }}
      onPointerCancel={() => { state.current = null; }}
      onClick={release} />
  );
}

export default function WeatherPearls({ audio, descend }: {
  audio: {current: WeatherAudio | null}; descend: () => void;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const [returned, setReturned] = useState(0);
  const [hint, setHint] = useState(false);
  const open = returned === 3;

  useEffect(() => {
    const surface = holder.current!.parentElement!;
    if (open) surface.dataset.open = 'true';
    return () => { delete surface.dataset.open; };
  }, [open]);

  function land(i: number, x: number) {
    disturbWater(holder.current!.parentElement!,x,.775,audio.current);
    setReturned(prev => prev | (1 << i));
  }

  return (
    <div className="weather-shore" ref={holder}>
      {[0,1].map(i => !(returned & (1 << i)) && <Pearl key={i} index={i} onLand={land} />)}
      <button className="weather-mouth" type="button" data-open={open}
        aria-label={open ? 'Descend the staircase' : 'Listen to the face'}
        onClick={() => open ? descend() : setHint(true)}>
        {open && <span className="weather-stairs" />}
      </button>
      <div className="weather-caption">
        <h2>{open ? <>Below the <em>surface</em></> : <>Perfect <em>Weather</em></>}</h2>
        <p role="status">{open ? 'There’s a tide behind its teeth.' : returned ? 'One more. The sea remembers.' :
          hint ? 'Drop both pearls into the water.' : 'The sea wants its pearls back.'}</p>
        {open && <button type="button" onClick={descend}>Descend ↓</button>}
      </div>
    </div>
  );
}
