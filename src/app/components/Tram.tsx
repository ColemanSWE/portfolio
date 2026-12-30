'use client';

import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import './tram.css';

// Unikaupunki's own server: it follows HSL's public feed and allows any origin (../unikaupunki/server/feed.ts).
const ARRIVALS = 'https://unikaupunki-vercel.vercel.app/api/arrivals';
const PLACES: Record<string, string> = {
  sornainen: 'Sörnäinen',
  hakaniemi: 'Hakaniemi',
  senaatintori: 'Senaatintori',
};
const MODES: Record<string, string> = { tram: 'Tram', bus: 'Bus', metro: 'Metro', ferry: 'Ferry' };
// Lines that call at the real Sörnäinen stops, for the trams you send yourself.
const LINES = ['8', '1', '6', '7'];
/** The server ends each stream after about five minutes and we reconnect; only a longer gap counts as offline. */
const GRACE = 8000;
/** An arrival older than this isn't news, even if the stream or this tab was held up. */
const STALE = 120_000;

// The scene is drawn in the screenshot's own pixels, 1600 by 900. x is the tram's left end.
const RAIL = 706;
const START = -900;
const END = 1640;
const STOP = (START + END) / 2;

type Feed = 'connecting' | 'listening' | 'offline';
type Mode = 'away' | 'arriving' | 'stopped' | 'leaving' | 'manual';
interface Arrival {
  place: string;
  mode: string;
  route: string;
  at: number;
}
interface Run {
  line: string;
  place: string;
  live: boolean;
}
interface Driver {
  call: () => void;
  depart: () => void;
  drive: (x: number) => void;
  position: () => number;
}

const helsinki = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Helsinki',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

function readArrival(data: string): Arrival | undefined {
  try {
    const a = JSON.parse(data) as Partial<Arrival> | null;
    if (!a || !Object.hasOwn(PLACES, a.place ?? '') || !Object.hasOwn(MODES, a.mode ?? '')) return;
    const at = Number(a.at);
    if (!(Math.abs(Date.now() - at) < STALE)) return;
    return { place: a.place!, mode: a.mode!, route: String(a.route ?? '').slice(0, 5), at };
  } catch {
    return;
  }
}

export default function Tram() {
  const id = useId();
  const svg = useRef<SVGSVGElement>(null);
  const car = useRef<SVGGElement>(null);
  const slider = useRef<HTMLInputElement>(null);
  const driver = useRef<Driver>(null);
  const drag = useRef<{ from: number; x: number; scale: number; moved: boolean } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [feed, setFeed] = useState<Feed>('connecting');
  const [last, setLast] = useState<Arrival>();
  const [run, setRun] = useState<Run>({ line: LINES[0], place: PLACES.sornainen, live: false });
  const [callable, setCallable] = useState(true);
  const [doors, setDoors] = useState(false);
  const [bell, setBell] = useState(0);
  const [said, setSaid] = useState('');

  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(clock);
  }, []);

  useEffect(() => {
    if (!bell) return;
    const quiet = setTimeout(() => setBell(0), 1300);
    return () => clearTimeout(quiet);
  }, [bell]);

  useEffect(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    const tram = car.current!;
    const body = tram.querySelector<SVGGElement>('.tram-body')!;
    const wheels = tram.querySelectorAll<SVGGElement>('.tram-wheel');
    let mode: Mode = 'away';
    let x = START;
    let goal = STOP;
    let v = 0;
    let lean = 0;
    let dwell = 0;
    let frame = 0;
    let before = 0;
    let sent = 0;
    let open = false;
    let next: Run | undefined;

    function swing(to: boolean) {
      if (open === to) return;
      open = to;
      setDoors(to);
    }
    function draw() {
      tram.setAttribute('transform', `translate(${x.toFixed(2)} ${RAIL})`);
      tram.setAttribute('visibility', mode === 'away' ? 'hidden' : 'visible');
      body.setAttribute('transform', `skewX(${lean.toFixed(3)})`);
      // The wheels are 23 units in radius, so they roll rather than slip.
      wheels.forEach((w) => (w.style.transform = `rotate(${((x / 23) * 180) / Math.PI}deg)`));
      const input = slider.current;
      if (!input) return;
      const at = mode === 'away' ? 0 : ((x - START) / (END - START)) * 100;
      // While you drive, the handle is yours; the tram catches up with it.
      if (mode !== 'manual' || document.activeElement !== input) input.value = String(at);
      input.setAttribute(
        'aria-valuetext',
        mode === 'away' ? 'No tram' : Math.abs(x - STOP) < 30 ? 'At the stop' : `${Math.round(at)}% across`,
      );
    }
    function wake() {
      if (frame) return;
      before = performance.now();
      frame = requestAnimationFrame(step);
    }
    function begin(r: Run) {
      setRun(r);
      setCallable(false);
      setSaid(`${r.live ? 'Live arrival' : 'Your tram'}: line ${r.line}, ${r.place}`);
      mode = 'arriving';
      x = START;
      v = 480;
      wake();
    }
    function leave() {
      mode = 'leaving';
      swing(false);
      setCallable(true);
      wake();
    }
    function yours(): Run {
      return { line: LINES[sent++ % LINES.length], place: PLACES.sornainen, live: false };
    }
    function step(time: number) {
      const dt = Math.min(0.05, Math.max(0, (time - before) / 1000));
      before = time;
      frame = 0;
      const was = v;
      if (mode === 'arriving') {
        const left = STOP - x;
        v = Math.min(v + 300 * dt, 640, Math.sqrt(2 * 230 * Math.max(0, left)));
        x += v * dt;
        if (still.matches || STOP - x < 0.6) {
          x = STOP;
          v = 0;
          mode = 'stopped';
          dwell = still.matches ? 8 : 4;
        }
      } else if (mode === 'stopped') {
        dwell -= dt;
        swing(dwell > 0.7);
        if (dwell <= 0) leave();
      } else if (mode === 'leaving') {
        v = Math.min(v + 260 * dt, 760);
        x += v * dt;
        if (still.matches || x >= END) {
          mode = 'away';
          x = START;
          v = 0;
          const queued = next;
          next = undefined;
          if (queued) begin(queued);
        }
      } else if (mode === 'manual') {
        const to = still.matches ? goal : x + (goal - x) * (1 - Math.exp(-11 * dt));
        v = dt ? (to - x) / dt : 0;
        x = to;
        if (Math.abs(goal - x) < 0.5) {
          x = goal;
          v = 0;
        }
        swing(v === 0 && Math.abs(x - STOP) < 45);
      }
      const push = dt && !still.matches ? Math.max(-1.1, Math.min(1.1, (v - was) / dt / 420)) : 0;
      lean += (push - lean) * Math.min(1, dt * 7);
      if (Math.abs(lean) < 0.004) lean = 0;
      draw();
      const resting = mode === 'away' || (mode === 'manual' && x === goal && !lean);
      if (!resting) wake();
    }

    driver.current = {
      call() {
        if (mode === 'away') begin(yours());
        else if (mode === 'leaving') next = yours();
      },
      depart() {
        if (mode !== 'away' && mode !== 'leaving') leave();
      },
      drive(to) {
        if (mode === 'away') {
          setRun(yours());
          x = START;
        }
        mode = 'manual';
        // Whatever was waiting would be old news by the time you're done.
        next = undefined;
        setCallable(false);
        goal = Math.max(START, Math.min(END, to));
        wake();
      },
      position: () => x,
    };
    draw();
    // The first tram comes when the scene opens.
    const first = setTimeout(() => mode === 'away' && begin(yours()), 350);

    let source: EventSource | undefined;
    let lost: ReturnType<typeof setTimeout> | undefined;
    const lose = () => {
      lost ??= setTimeout(() => setFeed('offline'), GRACE);
    };
    if (typeof EventSource !== 'undefined') {
      source = new EventSource(ARRIVALS);
      source.onopen = () => {
        clearTimeout(lost);
        lost = undefined;
        setFeed('listening');
      };
      source.onerror = () => {
        if (source?.readyState === EventSource.CLOSED) setFeed('offline');
        else lose();
      };
      source.addEventListener('arrival', (e) => {
        const arrival = readArrival((e as MessageEvent<string>).data);
        if (!arrival) return;
        setLast(arrival);
        if (arrival.mode !== 'tram') return;
        const real = { line: arrival.route, place: PLACES[arrival.place], live: true };
        if (mode === 'away' && !document.hidden) begin(real);
        // Never take the controls from someone: it follows a tram that's passing, and only the newest waits.
        else if (mode !== 'manual' && mode !== 'away') next = real;
      });
    }
    lose();

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(first);
      clearTimeout(lost);
      source?.close();
      driver.current = null;
    };
  }, []);

  function grab(e: PointerEvent<SVGGElement>) {
    if (e.button !== 0 || !e.isPrimary) return;
    const scale = svg.current?.getScreenCTM()?.a || 1;
    drag.current = { from: e.clientX, x: driver.current?.position() ?? STOP, scale, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function pull(e: PointerEvent<SVGGElement>) {
    const d = drag.current;
    if (!d) return;
    const by = e.clientX - d.from;
    if (!d.moved && Math.abs(by) < 5) return;
    if (!d.moved) {
      // Pick it up where it is now, not where it was when the finger landed.
      d.moved = true;
      d.from = e.clientX;
      d.x = driver.current?.position() ?? d.x;
    }
    driver.current?.drive(d.x + (e.clientX - d.from) / d.scale);
  }
  function ring() {
    setBell((n) => n + 1);
  }

  const url = (name: string) => `url(#${id}${name})`;
  return (
    <div className="tram-demo" role="group" aria-label="Sörnäinen tram stop">
      <svg ref={svg} className="tram-scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id={id + 'glass'} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3d3684" />
            <stop offset="0.6" stopColor="#8a6bb0" />
            <stop offset="1" stopColor="#f6b9a0" />
          </linearGradient>
          <linearGradient id={id + 'shade'} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.28" />
            <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#2c1658" stopOpacity="0.45" />
          </linearGradient>
          <linearGradient id={id + 'beam'}>
            <stop offset="0" stopColor="#fff3b8" stopOpacity="0.55" />
            <stop offset="1" stopColor="#fff3b8" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id + 'fade'} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.04" />
          </linearGradient>
          <mask id={id + 'mirror'} maskUnits="userSpaceOnUse" x="-40" y="0" width="960" height="200">
            <rect x="-40" y="0" width="960" height="200" fill={url('fade')} />
          </mask>
          <clipPath id={id + 'shell'}>
            <path d="M285-20H14Q0-20 0-34V-58Q0-72 4-86L27-162Q35-188 60-188H277Q285-188 285-180Z" />
            <rect x="305" y="-188" width="250" height="168" rx="8" />
            <path d="M575-20H846Q860-20 860-34V-58Q860-72 856-86L833-162Q825-188 800-188H583Q575-188 575-180Z" />
          </clipPath>
        </defs>

        {/* overhead wire, rails and the stop */}
        <path d="M0 431H1600" stroke="#2b2358" strokeWidth="3" opacity="0.8" />
        <path d="M0 708H1600M0 724H1600" stroke="#241a45" strokeWidth="7" opacity="0.75" />
        <path d="M0 705H1600M0 721H1600" stroke="#ffe3d2" strokeWidth="2.5" />
        <g transform="translate(1296 700)">
          <path d="M0 0V-250" stroke="#e8e2f0" strokeWidth="7" />
          <rect x="-34" y="-306" width="68" height="68" rx="8" fill="#ffd21f" stroke="#17142b" strokeWidth="4" />
          <path d="M-18-258V-280Q-18-288-10-288H10Q18-288 18-280V-258Z" fill="#17142b" />
          <path d="M-12-281H12V-269H-12ZM-8-258L-14-249M8-258L14-249M-8-296H8M0-296V-288" fill="#ffd21f" stroke="#17142b" strokeWidth="3" />
        </g>

        <g
          ref={car}
          className={doors ? 'tram-car tram-doors' : 'tram-car'}
          visibility="hidden"
          onPointerDown={grab}
          onPointerMove={pull}
          onPointerUp={() => {
            if (drag.current && !drag.current.moved) ring();
          }}
          onLostPointerCapture={() => (drag.current = null)}
        >
          <g mask={url('mirror')}>
            <use href={`#${id}tram`} transform="translate(0 6) scale(1 -1)" />
          </g>
          <ellipse cx="430" cy="0" rx="440" ry="9" fill="#1a1138" opacity="0.55" />
          <g id={id + 'tram'}>
            {/* bogies */}
            {[92, 180, 385, 475, 680, 768].map((cx) => (
              <g key={cx} transform={`translate(${cx} -23)`}>
                <g className="tram-wheel">
                  <circle r="23" fill="#2a2440" />
                  <circle r="16" fill="#8f88a8" />
                  <path d="M-14 0H14M0-14V14" stroke="#4a4266" strokeWidth="4" />
                  <circle r="4.5" fill="#fff3cf" />
                </g>
              </g>
            ))}
            <g className="tram-body">
              <path d="M283-176H307V-24H283ZM553-176H577V-24H553Z" fill="#2a2440" />
              <path d="M289-176V-24M295-176V-24M301-176V-24M559-176V-24M565-176V-24M571-176V-24" stroke="#5b5280" strokeWidth="2" />
              {/* roof boxes and pantograph */}
              <path d="M90-188V-204Q90-208 94-208H236Q240-208 240-204V-188ZM610-188V-202H700V-188ZM325-188V-200H372V-188ZM492-188V-200H535V-188Z" fill="#c9c0dc" />
              <path d="M104-198H226M622-195H688" stroke="#8d84a8" strokeWidth="3" strokeDasharray="8 5" />
              <path d="M405-190H460M412-190L462-232L420-268M452-190L402-232L444-268" fill="none" stroke="#3a315f" strokeWidth="4" strokeLinejoin="round" />
              <path d="M396-268Q400-274 408-274H456Q464-274 468-268" fill="none" stroke="#17142b" strokeWidth="5" strokeLinecap="round" />
              <g clipPath={url('shell')}>
                <rect y="-188" width="860" height="168" fill="#0b965c" />
                <rect y="-166" width="860" height="100" fill="#fff0c4" />
                <path d="M0-60H860" stroke="#fff0c4" strokeWidth="3" />
                {/* windows, and who's aboard */}
                <path d="M0-154H76V-86H-4ZM144-154H274V-86H144ZM318-154H396V-86H318ZM464-154H542V-86H464ZM588-154H716V-86H588ZM784-154H860V-86H784Z" fill={url('glass')} />
                <g fill="#251c4a">
                  <path d="M160-86Q160-106 175-106T190-86ZM222-86Q222-104 237-104T252-86ZM486-86Q486-106 502-106T518-86ZM608-86Q608-105 623-105T638-86ZM802-86Q802-108 817-108T832-86Z" />
                  <circle cx="175" cy="-116" r="10" />
                  <circle cx="237" cy="-113" r="9" />
                  <circle cx="502" cy="-116" r="10" />
                  <circle cx="623" cy="-115" r="10" />
                  <path d="M806-116Q806-130 818-130Q829-130 829-120H835V-116Z" />
                  <circle cx="817" cy="-115" r="8" />
                </g>
                {/* one of the square's green spheres, going home */}
                <circle cx="357" cy="-108" r="22" fill="#45c7a7" />
                <path d="M341-116Q350-129 363-124" fill="none" stroke="#d8fff0" strokeWidth="5" strokeLinecap="round" />
                <path d="M210-154V-86M653-154V-86" stroke="#fff0c4" strokeWidth="5" />
                <path d="M154-154L176-154L152-108V-140ZM598-154L630-154L596-96V-140ZM318-148L330-154H346L318-112Z" fill="#fff" opacity="0.22" />
                <rect y="-188" width="860" height="168" fill={url('shade')} />
              </g>
              {/* doors: a warm inside behind two sliding leaves */}
              {[84, 404, 724].map((dx) => (
                <g key={dx} transform={`translate(${dx} -158)`}>
                  <rect width="52" height="132" rx="4" fill="#ffd98a" />
                  <path d="M26 6V126M4 126H48" stroke="#e08a3c" strokeWidth="3" />
                  {['l', 'r'].map((side, i) => (
                    <g key={side} transform={`translate(${i * 26} 0)`}>
                      <g className={'tram-leaf ' + side}>
                        <rect width="26" height="132" rx="3" fill="#087a4b" />
                        <rect x="4" y="7" width="18" height="98" rx="3" fill={url('glass')} />
                        <path d="M6 40L20 14V26L6 54Z" fill="#fff" opacity="0.25" />
                      </g>
                    </g>
                  ))}
                </g>
              ))}
              {/* side sign, lamps, mirror */}
              <rect x="588" y="-184" width="126" height="22" rx="3" fill="#17142b" />
              <text x="651" y="-167" textAnchor="middle" fontSize="16" fill="#ffbe3d">
                {run.line} {run.place}
              </text>
              <path d="M836-52Q850-54 855-50V-40Q848-36 836-38Z" fill="#fffbe0" />
              <path d="M5-50Q12-54 22-52V-38Q12-36 5-40Z" fill="#ff3b52" />
              <path d="M838-150L856-146V-122" fill="none" stroke="#17142b" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
              {/* the number stands on the roof, as it used to */}
              <g transform="translate(766 -188)">
                <path d="M-24 0V-8M24 0V-8" stroke="#17142b" strokeWidth="5" />
                <rect x="-46" y="-62" width="92" height="56" rx="8" fill="#fff8e7" stroke="#087a4b" strokeWidth="5" />
                <text y="-19" textAnchor="middle" fontSize={run.line.length > 3 ? 30 : 44} fill="#17142b">
                  {run.line}
                </text>
              </g>
            </g>
          </g>
          <path d="M856-46L1130-92V4H1000Z" fill={url('beam')} style={{ pointerEvents: 'none' }} />
          {bell > 0 && (
            <text key={bell} className="tram-bell" x="590" y="-232" textAnchor="middle">
              Kling kling!
            </text>
          )}
        </g>
      </svg>

      <div className="tram-board">
        <time dateTime={new Date(now).toISOString()}>
          {helsinki.format(now)} <small>Helsinki</small>
        </time>
        <p>
          <i className={feed === 'listening' ? 'on' : undefined} />
          {feed === 'offline'
            ? 'Live arrivals offline'
            : feed === 'connecting'
              ? 'Connecting to HSL arrivals'
              : last
                ? `${MODES[last.mode]} ${last.route}, ${PLACES[last.place]}, ${helsinki.format(last.at)}`
                : 'Listening for HSL arrivals'}
        </p>
        <p className="tram-credit">
          {run.live ? 'Live tram' : 'Your tram'} · {run.line} · HSL{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">CC BY 4.0</a>
        </p>
      </div>

      <div className="tram-controls">
        <button type="button" onClick={() => (callable ? driver.current?.call() : driver.current?.depart())}>
          {callable ? 'Call a tram' : 'Depart'}
        </button>
        <input
          ref={slider}
          type="range"
          min="0"
          max="100"
          step="any"
          defaultValue="0"
          aria-label="Drive the tram"
          onInput={(e) => driver.current?.drive(START + (Number(e.currentTarget.value) / 100) * (END - START))}
        />
        <button type="button" onClick={ring}>
          Bell
        </button>
      </div>
      <span className="sr" role="status">
        {bell > 0 ? 'Kling kling!' : said}
      </span>
    </div>
  );
}
