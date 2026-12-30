'use client';

import { useEffect, useEffectEvent, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import createMachineAudio, { type Ending, type MachineAudio, type MachineSound } from './weather-machine-audio';
import './weather-machine.css';

type Props = { active: boolean; muted: boolean; onFinish: (ending: Ending) => void };
type Vars = CSSProperties & Record<`--${string}`, string | number>;

// Each glass reads its own control plus two, minus the control that eats it, so they always share six measures:
// wind cools the sun, sun drinks the sea, sea drowns the wind.
const marks: Record<Ending, [number, number, number]> = { clear: [5, 0, 1], storm: [0, 3, 3], bloom: [3, 3, 0] };
const kinds: Ending[] = ['clear', 'storm', 'bloom'];
const names = { clear: 'sun', storm: 'bolt', bloom: 'flower' };
const tubes = ['Warmth', 'Wet', 'Unrest'];
const inks = ['#ff3f9f', '#2bb5ff', '#a774ff'];
const controls = ['Sun', 'Sea', 'Wind'];
const turns = 8;
const forks = [
  'M90 -420L40 -290L74 -262L-14 -120L28 -92L-62 64L-8 88L-96 240L-58 262L-150 470L-128 498L-190 940',
  'M-14 -120L-120 -40L-104 -8L-240 70L-228 104L-370 180',
  'M-8 88L90 150L78 186L210 260L196 300L330 420',
  'M560 -420L500 -250L532 -226L440 -60L470 -34L400 110L424 140L350 330',
  'M-520 -420L-560 -260L-528 -230L-610 -60L-570 -30L-640 160',
];
const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));
const surface = (level: number) => 188 - level * 24;

const wide = {
  view: '0 0 1200 660', cabinet: [122, 362, 956, 224], eyes: ['translate(238 76)', 'translate(962 76)'],
  dome: 'translate(600 186)', rack: 'translate(140 144)', controls: 'translate(140 384)', plate: 'translate(480 384)',
  drawer: 'translate(600 538)', crank: 'translate(828 470)', lever: 'translate(985 474)', lamp: 'translate(806 364)',
  gauge: 'translate(965 262)', cups: 'translate(886 362)', tape: 'translate(600 588)',
};
const tall: typeof wide = {
  view: '0 0 620 1060', cabinet: [18, 336, 584, 652], eyes: ['translate(92 72) scale(.68)', 'translate(528 72) scale(.68)'],
  dome: 'translate(310 146)', rack: 'translate(34 352)', controls: 'translate(34 592)', plate: 'translate(46 752)',
  drawer: 'translate(166 930)', crank: 'translate(462 866)', lever: 'translate(478 640)', lamp: 'translate(530 340)',
  gauge: 'translate(478 440)', cups: 'translate(86 338)', tape: 'translate(310 990)',
};

function Glyph({ kind, size = 1 }: { kind: Ending; size?: number }) {
  return (
    <g transform={`scale(${size})`} fill="currentColor">
      {kind === 'clear' && <>
        <circle r="5" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map(a => <path key={a} d="M-1.6 -7.5L0 -12.5L1.6 -7.5Z" transform={`rotate(${a})`} />)}
      </>}
      {kind === 'storm' && <path d="M3 -13L-8 2H-1L-4 13L8 -3H1Z" />}
      {kind === 'bloom' && <>
        {[0, 72, 144, 216, 288].map(a => <ellipse key={a} cy="-7.4" rx="4.1" ry="5.4" transform={`rotate(${a})`} />)}
        <circle r="2.6" />
      </>}
    </g>
  );
}

function Ball({ r, pink }: { r: number; pink?: boolean }) {
  return (
    <g>
      <circle r={r} fill={pink ? 'url(#wm-pink)' : 'url(#wm-world)'} />
      <circle r={r} fill="url(#wm-round)" />
      <ellipse cx={-r * .32} cy={-r * .42} rx={r * .27} ry={r * .16} fill="#fff" opacity=".93" transform={`rotate(-35 ${-r * .32} ${-r * .42})`} />
    </g>
  );
}

function Flower() {
  return (
    <g>
      {[0, 60, 120, 180, 240, 300].map(a => <ellipse key={a} cy="-15" rx="9" ry="14" fill="url(#wm-petal)" transform={`rotate(${a})`} />)}
      <circle r="7" fill="url(#wm-gold)" /><circle cx="-2" cy="-3" r="2" fill="#fff" />
    </g>
  );
}

function Press({ label, at, box, className = '', onPress, children, ...rest }: {
  label: string; at?: string; box: [number, number, number, number]; className?: string; onPress: () => void; children: ReactNode; 'aria-pressed'?: boolean;
}) {
  return (
    <g transform={at} className={`wm-control ${className}`} role="button" tabIndex={0} aria-label={label} {...rest}
      onClick={onPress} onKeyDown={e => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        e.preventDefault();
        if (!e.repeat) onPress();
      }}>
      <rect className="wm-hit" x={box[0]} y={box[1]} width={box[2]} height={box[3]} rx="12" />
      {children}
    </g>
  );
}

export default function WeatherMachine({ active, muted, onFinish }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const audio = useRef<MachineAudio | null>(null);
  const knob = useRef<{ id: number; x: number; from: number; moved: boolean } | null>(null);
  const turning = useRef<{ id: number; angle: number; wound: number; moved: boolean } | null>(null);
  const [tallLayout, setTall] = useState(false);
  const [wound, setWound] = useState(0);
  const [set, setSet] = useState([0, 4, 1]);
  const [touched, setTouched] = useState(false);
  const [dream, setDream] = useState(false);
  const [seed, setSeed] = useState(false);
  const [open, setOpen] = useState(false);
  const [stuck, setStuck] = useState(0);
  const [ending, setEnding] = useState<Ending | null>(null);

  const at = tallLayout ? tall : wide;
  const steps = Math.floor(wound / 90 + .001);
  const awake = steps >= turns;
  const [sun, sea, wind] = set;
  const levels = awake ? [clamp(sun - wind + 2, 6), clamp(sea - sun + 2, 6), clamp(wind - sea + 2, 6)] : [0, 0, 0];
  const [warmth, wet, unrest] = levels;
  const hits = (kind: Ending) => marks[kind].map((m, i) => awake && m === levels[i]);
  const matched = kinds.find(k => hits(k).every(Boolean)) ?? null;
  const ready = matched && (matched !== 'bloom' || seed) ? matched : null;
  const guard = open && !!ready;
  const best = Math.max(...kinds.filter(k => k !== 'bloom' || dream || seed).map(k => hits(k).filter(Boolean).length));

  const tape = ending ? { clear: 'Clearing. Please stand back from the sky.', storm: 'Breaking. This cannot be put back.', bloom: 'No such weather. Making it anyway.' }[ending]
    : !steps ? 'Asleep. The mainspring is slack. Turn the crank.'
    : !awake ? `It stirs. ${turns - steps} more quarter ${turns - steps === 1 ? 'turn' : 'turns'}.`
    : stuck ? 'The lever wants three glasses on one kind of mark.'
    : guard ? { clear: 'Pull for a perfect sky. Or change your mind.', storm: 'Pull to break it properly. Or change your mind.', bloom: 'Pull for weather nobody has had. Or don’t.' }[ready!]
    : ready ? `Three ${names[ready]}s agree. Lift the glass off the lever.`
    : matched ? 'Right weather for it, but nothing is planted.'
    : !touched && !dream ? 'Full of sea. Float the pearls level with one mark.'
    : dream && !seed ? 'Moonlight shows a third mark. The drawer is open.'
    : best === 2 ? 'Two glasses agree. The third is sulking.'
    : seed ? 'A seed. It asks for warm rain and no wind at all.'
    : wet >= 5 ? 'Flooded. The sun drinks the sea.'
    : warmth >= 5 ? 'Scorching. The wind cools the sun.'
    : unrest >= 5 ? 'Howling. The sea drowns the wind.'
    : !warmth ? 'Frost on the inside. Less wind, or more sun.'
    : 'Unsettled. Each control robs another glass.';

  const play = (sound: MachineSound) => audio.current?.play(sound);
  const sync = useEffectEvent(() => audio.current?.weather(awake, warmth, wet, unrest));
  const finish = useEffectEvent((kind: Ending) => onFinish(kind));

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setTall(width / Math.max(1, height - 85) < .95);
    });
    observer.observe(root.current!);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!active || muted) return;
    audio.current = createMachineAudio();
    sync();
    return () => { audio.current?.dispose(); audio.current = null; };
  }, [active, muted]);
  useEffect(() => { sync(); }, [awake, warmth, wet, unrest]);

  // Retiming running animations keeps the rotors from jumping when the wind changes.
  useEffect(() => {
    root.current!.querySelectorAll<SVGElement>('[data-spin]').forEach(el => {
      const rate = !awake ? 0 : ending ? 5 : el.dataset.spin === 'wind' ? unrest * .55 + .04 : .5 + warmth * .22;
      el.getAnimations?.().forEach(a => { a.playbackRate = rate; });
    });
  }, [awake, unrest, warmth, ending, active]);

  useEffect(() => {
    if (!ending || !active) return;
    const quick = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(() => finish(ending), quick ? 1500 : 4000);
    return () => clearTimeout(timer);
  }, [ending, active]);

  // Drags pass their own running total: several moves can land between renders.
  function crank(degrees: number, from = wound) {
    if (ending || from >= turns * 90) return from;
    const next = Math.min(turns * 90, from + degrees);
    if (Math.floor(next / 90 + .001) > Math.floor(from / 90 + .001)) play(next >= turns * 90 ? 'wake' : 'ratchet');
    setWound(next);
    return next;
  }
  function hubAngle(e: PointerEvent<SVGGElement>) {
    const box = e.currentTarget.querySelector('.wm-hub')!.getBoundingClientRect();
    return Math.atan2(e.clientY - box.top - box.height / 2, e.clientX - box.left - box.width / 2) * 180 / Math.PI;
  }
  function turn(index: number, value: number) {
    const next = clamp(value, 4);
    if (ending || next === set[index]) return;
    setSet(set.map((v, i) => i === index ? next : v));
    setTouched(true);
    setOpen(false);
    setStuck(0);
    play(awake ? 'knob' : 'stuck');
  }
  function knobKey(e: KeyboardEvent, i: number) {
    const to = { ArrowLeft: set[i] - 1, ArrowDown: set[i] - 1, ArrowRight: set[i] + 1, ArrowUp: set[i] + 1, Home: 0, End: 4 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    turn(i, to);
  }
  function pull() {
    if (ending) return;
    if (!ready) { setStuck(stuck + 1); play('stuck'); return; }
    if (!guard) { setOpen(true); play('glass'); return; }
    setEnding(ready);
    play('slam');
    audio.current?.ending(ready);
  }

  const wet01 = wet / 6, rough = unrest / 6;
  const gloom = awake ? Math.min(.72, rough * .75 + Math.max(0, wet - 3) * .1) : .8;
  const [cx, cy, cw, ch] = at.cabinet;
  const weather = (
    <>
      <image href="/textures/weather.jpg" x="-300" y="-150" width="600" height="300" preserveAspectRatio="none" />
      <image className="wm-dream" href="/textures/weather-night.jpg" x="-300" y="-150" width="600" height="300" preserveAspectRatio="none" />
      <rect className="wm-fade" x="-300" y="-150" width="600" height="300" fill="#150b45" style={{ opacity: gloom }} />
    </>
  );

  return (
    <div ref={root} className="wm" data-paused={!active || undefined} data-awake={awake || undefined} data-dream={dream || undefined}
      data-seed={seed || undefined} data-ending={ending ?? undefined}>
      <div className="wm-skull" aria-hidden><i /></div>
      <p className="sr" role="status">{tape}</p>
      <svg viewBox={at.view} role="group" aria-label="A chrome weather machine inside the head">
        <defs>
          <linearGradient id="wm-chrome" x2="0" y2="1">
            <stop stopColor="#eef4ff" /><stop offset=".22" stopColor="#7fa6ef" /><stop offset=".46" stopColor="#f8fbff" />
            <stop offset=".5" stopColor="#2c2163" /><stop offset=".68" stopColor="#9a76d6" /><stop offset=".86" stopColor="#ffd3f1" /><stop offset="1" stopColor="#6a55a5" />
          </linearGradient>
          <linearGradient id="wm-pipe"><stop stopColor="#443077" /><stop offset=".25" stopColor="#fff" /><stop offset=".45" stopColor="#89a9ee" /><stop offset=".7" stopColor="#33245f" /><stop offset=".88" stopColor="#d5bdf5" /><stop offset="1" stopColor="#5a4390" /></linearGradient>
          <linearGradient id="wm-enamel" x2=".5" y2="1"><stop stopColor="#fff3fb" /><stop offset=".3" stopColor="#f3c9e7" /><stop offset=".62" stopColor="#cbb8f0" /><stop offset="1" stopColor="#e79bca" /></linearGradient>
          <linearGradient id="wm-gold" x2="0" y2="1"><stop stopColor="#fff4c4" /><stop offset=".4" stopColor="#d8a03c" /><stop offset=".55" stopColor="#6d3d12" /><stop offset=".8" stopColor="#f3cd72" /><stop offset="1" stopColor="#8d5a1d" /></linearGradient>
          <linearGradient id="wm-glass"><stop stopColor="#fff" stopOpacity=".6" /><stop offset=".16" stopColor="#fff" stopOpacity=".08" /><stop offset=".26" stopColor="#fff" stopOpacity=".75" /><stop offset=".36" stopColor="#fff" stopOpacity=".05" /><stop offset=".82" stopColor="#bfa8ff" stopOpacity=".1" /><stop offset="1" stopColor="#fff" stopOpacity=".55" /></linearGradient>
          <linearGradient id="wm-dark" x2="0" y2="1"><stop stopColor="#1b0f45" /><stop offset="1" stopColor="#41257a" /></linearGradient>
          <radialGradient id="wm-pink" cx=".38" cy=".3" r=".8"><stop stopColor="#ffc4e6" /><stop offset=".35" stopColor="#ff4ba8" /><stop offset=".72" stopColor="#c0146f" /><stop offset=".9" stopColor="#ff8fd0" /><stop offset="1" stopColor="#7e1467" /></radialGradient>
          <radialGradient id="wm-petal" cx=".5" cy="1" r="1"><stop stopColor="#ff2f98" /><stop offset=".5" stopColor="#ff9dd6" /><stop offset="1" stopColor="#fff" /></radialGradient>
          <radialGradient id="wm-round" cx=".42" cy=".35" r=".66"><stop stopColor="#fff" stopOpacity=".15" /><stop offset=".62" stopColor="#24105c" stopOpacity="0" /><stop offset=".93" stopColor="#1c0b50" stopOpacity=".72" /><stop offset="1" stopColor="#c7b2ff" stopOpacity=".6" /></radialGradient>
          <radialGradient id="wm-globe" cx=".4" cy=".32" r=".68"><stop stopColor="#fff" stopOpacity=".12" /><stop offset=".68" stopColor="#6d8dff" stopOpacity="0" /><stop offset=".9" stopColor="#241465" stopOpacity=".55" /><stop offset="1" stopColor="#ffd8f5" stopOpacity=".85" /></radialGradient>
          <radialGradient id="wm-puff" cx=".4" cy=".28" r=".8"><stop stopColor="#fff" /><stop offset=".5" stopColor="#f6efff" /><stop offset="1" stopColor="#a9b9f2" /></radialGradient>
          <radialGradient id="wm-thunder" cx=".4" cy=".2" r=".85"><stop stopColor="#a99ae0" /><stop offset=".5" stopColor="#5d4aa2" /><stop offset="1" stopColor="#1d1052" /></radialGradient>
          <radialGradient id="wm-clear"><stop stopColor="#fff" /><stop offset=".45" stopColor="#dff3ff" /><stop offset="1" stopColor="#3b8df0" /></radialGradient>
          <radialGradient id="wm-storm"><stop stopColor="#8b7bd8" /><stop offset=".3" stopColor="#2a1a62" /><stop offset="1" stopColor="#0a0526" /></radialGradient>
          <radialGradient id="wm-bloom"><stop stopColor="#fff" /><stop offset=".4" stopColor="#ffb7e2" /><stop offset="1" stopColor="#f0449f" /></radialGradient>
          <radialGradient id="wm-halo"><stop stopColor="#fff" stopOpacity=".9" /><stop offset=".3" stopColor="#ff9fdc" stopOpacity=".5" /><stop offset="1" stopColor="#ff9fdc" stopOpacity="0" /></radialGradient>
          <pattern id="wm-world" width="1" height="1" viewBox="780 130 640 640" preserveAspectRatio="xMidYMid slice"><image href="/textures/weather.jpg" width="2200" height="1100" /></pattern>
          <pattern id="wm-frame" width="1" height="1" viewBox="0 330 2200 480" preserveAspectRatio="none"><image href="/textures/weather.jpg" width="2200" height="1100" /></pattern>
          <pattern id="wm-check" width="24" height="24" patternUnits="userSpaceOnUse"><path fill="#f4efff" d="M0 0h24v24H0z" /><path fill="#1e1147" d="M0 0h12v12H0zM12 12h12v12H12z" /></pattern>
          <clipPath id="wm-tube"><rect x="-19" y="26" width="38" height="176" rx="19" /></clipPath>
          <clipPath id="wm-ball"><circle r="138" /></clipPath>
          <clipPath id="wm-almond"><path d="M-138 4Q-70 -62 10 -58Q88 -52 138 6Q74 54 -8 54Q-84 52 -138 4Z" /></clipPath>
        </defs>

        {/* From in here, the head's eyes are windows. They open when the machine wakes. */}
        <g aria-hidden>
          {at.eyes.map((t, i) => (
            <g key={i} transform={t}><g transform={i ? undefined : 'scale(-1 1)'}>
              <path d="M-152 6Q-76 -78 12 -74Q98 -66 152 8Q82 70 -8 70Q-92 66 -152 6Z" fill="url(#wm-chrome)" stroke="#fff" strokeWidth="1.5" />
              <path d="M-138 4Q-70 -62 10 -58Q88 -52 138 6Q74 54 -8 54Q-84 52 -138 4Z" fill="#160a3c" />
              <g clipPath="url(#wm-almond)">
                <g transform={`translate(${i ? -80 : 80} 6)`}>{weather}</g>
                <g className="wm-fade" style={{ opacity: wet > 2 ? .7 : 0 }}><g className="wm-rain">
                  {Array.from({ length: 22 }, (_, n) => <path key={n} d={`M${-150 + n * 14} ${-70 + n * 53 % 120}l-5 22`} stroke="#d9f1ff" strokeWidth="1.4" />)}
                </g></g>
                <path className="wm-lid" d="M-160 -90H160V6Q74 66 -8 66Q-84 64 -160 4Z" fill="url(#wm-chrome)" stroke="#fff" />
              </g>
              <path d="M-138 4Q-70 -62 10 -58Q88 -52 138 6Q74 54 -8 54Q-84 52 -138 4Z" fill="none" stroke="url(#wm-gold)" strokeWidth="4" />
              <path d="M-104 -20Q-60 -48 -6 -48Q-58 -34 -92 -8Z" fill="#fff" opacity=".65" />
            </g></g>
          ))}
        </g>

        {/* Cabinet */}
        <g aria-hidden>
          <ellipse cx={cx + cw / 2} cy={cy + ch + 34} rx={cw * .53} ry="24" fill="#080222" opacity=".6" />
          {[.05, .95].map(f => <g key={f} transform={`translate(${cx + cw * f} ${cy + ch + 13})`}><Ball r={27} /></g>)}
          <rect x={cx} y={cy} width={cw} height={ch} rx="38" fill="url(#wm-frame)" />
          <rect x={cx} y={cy} width={cw} height={ch} rx="38" fill="url(#wm-chrome)" opacity=".48" stroke="#fff" strokeWidth="2" />
          <rect x={cx + 11} y={cy + 11} width={cw - 22} height={ch - 22} rx="28" fill="url(#wm-enamel)" stroke="#45276e" strokeWidth="2.5" />
          <rect x={cx + 15} y={cy + 15} width={cw - 30} height={ch - 30} rx="24" fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="1.5" />
          <path d={`M${cx + 34} ${cy + 24}H${cx + cw - 34}`} stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".6" />
        </g>
        {tallLayout && <g aria-hidden>
          <rect x="362" y="358" width="226" height="378" rx="22" fill="#ffffff2e" stroke="#7d5aa7" /><path d="M36 740H584" stroke="#7d5aa7" /><path d="M36 742H584" stroke="#fff" />
        </g>}

        {/* Glass globe */}
        <g transform={at.dome}>
          <g aria-hidden>
            <circle className="wm-halo" r="230" fill="url(#wm-halo)" />
            <path d="M-92 116Q-112 168 -128 190H128Q112 168 92 116Z" fill="url(#wm-pipe)" />
            <rect x="-134" y="154" width="268" height="22" rx="11" fill="url(#wm-gold)" />
            <rect x="-142" y="172" width="284" height="24" rx="8" fill="url(#wm-check)" stroke="#fff" />
            <g clipPath="url(#wm-ball)">
              {weather}
              <g className="wm-fade" style={{ transform: `translateY(${78 - warmth * 27}px)`, opacity: awake ? 1 : 0 }}>
                <g transform="translate(-76 0)"><circle r="62" fill="url(#wm-halo)" /><g data-spin="heat" className="wm-turn" style={{ color: '#ffd76a' }}><Glyph kind="clear" size={2.7} /></g><circle r="15" fill="url(#wm-gold)" /><circle cx="-5" cy="-6" r="4" fill="#fff" /></g>
              </g>
              <g className="wm-fade" style={{ transform: `translateY(${132 - wet * 21}px)`, opacity: awake ? .78 : 0 }}>
                <path className="wm-wave" d={`M-300 0${'q18 -11 36 0t36 0'.repeat(9)}V300H-300Z`} fill="#127ed8" stroke="#dffaff" strokeWidth="3" />
                <path className="wm-wave wm-wave2" d={`M-300 13${'q18 -9 36 0t36 0'.repeat(9)}V300H-300Z`} fill="#0b57b6" stroke="#8fd9ff" strokeWidth="2" />
              </g>
              {[[-48, -78, 1], [54, -94, 1.15], [8, -58, .8]].map(([x, y, s], i) => (
                <g key={i} className="wm-fade" style={{ opacity: awake ? clamp(wet01 * 1.9 - i * .25, 1) : 0, transform: `translateX(${rough * (i % 2 ? 24 : -24)}px)` }}>
                  <g transform={`translate(${x} ${y}) scale(${s})`}>
                    {[[-28, 6, 18], [-9, -6, 23], [15, -4, 20], [33, 8, 15], [2, 9, 22]].map(([a, b, r], n) => <circle key={n} cx={a} cy={b} r={r} fill={unrest > 2 ? 'url(#wm-thunder)' : 'url(#wm-puff)'} />)}
                    {[[-13, -13, 9], [12, -11, 8]].map(([a, b, r], n) => <circle key={n} cx={a} cy={b} r={r} fill={unrest > 2 ? '#a99ae0' : '#fff'} opacity=".8" />)}
                  </g>
                </g>
              ))}
              <g className="wm-fade" style={{ opacity: wet > 2 ? .35 + wet01 * .65 : 0, transform: `rotate(${unrest * 6}deg)` }}><g className="wm-rain">
                {Array.from({ length: 34 }, (_, n) => <path key={n} d={`M${-160 + n * 9.7} ${-160 + n * 67 % 300}v19`} stroke="#e5f7ff" strokeWidth="2" strokeLinecap="round" />)}
              </g></g>
              <g className="wm-fade" style={{ opacity: rough }}><g data-spin="wind" className="wm-turn">
                {[118, 96, 72].map((r, i) => <ellipse key={r} rx={r} ry={r * .82} fill="none" stroke="#f5ecff" strokeWidth={4 - i} strokeDasharray={`${r * 1.4} ${r}`} strokeLinecap="round" opacity=".7" />)}
              </g></g>
              {unrest >= 3 && <path className="wm-bolt" d="M22 -132L-26 -38L4 -42L-32 48L46 -62L14 -58L52 -132Z" fill="#fff" stroke="#ff8ddb" strokeWidth="3" />}
              <g className="wm-seed"><g transform="translate(0 112)">
                {[[-74, -8, .8], [-40, 6, 1], [0, -6, 1.25], [42, 4, 1], [78, -10, .85], [-20, -34, .7], [26, -38, .75]].map(([x, y, s], i) => (
                  <g key={i} transform={`translate(${x} ${y})`}><g className="wm-grow" style={{ transform: `scale(${s * (matched === 'bloom' ? 1 : hits('bloom').filter(Boolean).length * .28)})`, transitionDelay: `${i * 80}ms` }}><Flower /></g></g>
                ))}
                <Ball r={13} pink />
              </g></g>
            </g>
            <circle r="140" fill="url(#wm-globe)" stroke="#fff" strokeOpacity=".8" strokeWidth="2" />
            <path d="M-108 -48Q-88 -106 -32 -119Q-72 -86 -84 -34Z" fill="#fff" opacity=".72" /><path d="M66 106Q104 76 115 28" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".6" />
          </g>
        </g>

        {/* Three glasses */}
        <g transform={at.rack} aria-hidden>
          <rect x="1" y="4" width="318" height="216" rx="24" fill="url(#wm-dark)" opacity=".87" stroke="url(#wm-chrome)" strokeWidth="7" />
          <path d="M26 215H294" stroke="url(#wm-gold)" strokeWidth="9" strokeLinecap="round" />
          {tubes.map((name, i) => (
            <g key={name} transform={`translate(${55 + i * 105} 0)`}>
              <text className="wm-label wm-pale" y="21">{name}</text>
              <g clipPath="url(#wm-tube)">
                <path d="M-20 26h40v180h-40z" fill="#0a0428" />
                <g className="wm-liquid" style={{ transform: `translateY(${surface(levels[i])}px)`, opacity: awake ? 1 : .5 }}>
                  <path d="M-20 0h40v200h-40z" fill={inks[i]} /><ellipse rx="19" ry="4" fill="#fff" opacity=".65" />
                  {[0, 1, 2].map(n => <circle key={n} className="wm-bubble" cx={n * 9 - 9} cy="150" r={2 + n} fill="none" stroke="#fff" style={{ animationDelay: `${n * -1.3 - i * .7}s` }} />)}
                  <Ball r={13} pink={i !== 0} />
                </g>
              </g>
              <rect x="-20" y="25" width="40" height="178" rx="20" fill="url(#wm-glass)" stroke="#fff" strokeOpacity=".75" strokeWidth="1.5" />
              <rect x="-23" y="194" width="46" height="17" rx="5" fill="url(#wm-chrome)" />
              {[0, 1, 2, 3, 4, 5, 6].map(n => <path key={n} d={`M-26 ${surface(n)}h-5M26 ${surface(n)}h5`} stroke="#d8c9ff" strokeOpacity=".55" />)}
              {kinds.map(kind => {
                const hit = hits(kind)[i];
                return <g key={kind} className={`wm-mark wm-${kind}`} data-hit={hit || undefined} transform={`translate(${kind === 'bloom' ? 37 : -37} ${surface(marks[kind][i])})`}><circle r="11.5" /><Glyph kind={kind} size={.7} /></g>;
              })}
            </g>
          ))}
        </g>

        {/* Sun dial, sea valve and wind telegraph */}
        <g transform={at.controls}>
          {controls.map((name, i) => (
            <g key={name} transform={`translate(${55 + i * 105} 58)`} className="wm-control wm-knob" role="slider" tabIndex={0}
              aria-label={name} aria-valuemin={0} aria-valuemax={4} aria-valuenow={set[i]}
              aria-valuetext={`${set[i]} of 4. ${tubes.map((t, n) => `${t} ${levels[n]}`).join(', ')}`}
              onKeyDown={e => knobKey(e, i)}
              onPointerDown={e => {
                if (!e.isPrimary || e.button || ending) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                knob.current = { id: e.pointerId, x: e.clientX, from: set[i], moved: false };
              }}
              onPointerMove={e => {
                const k = knob.current;
                if (k?.id !== e.pointerId) return;
                const dx = e.clientX - k.x;
                if (Math.abs(dx) > 6) k.moved = true;
                // Render now, so the next event never starts from a stale setting.
                if (k.moved) flushSync(() => turn(i, k.from + Math.round(dx / 22)));
              }}
              onPointerUp={e => {
                const k = knob.current;
                knob.current = null;
                if (k?.id !== e.pointerId || k.moved) return;
                const box = e.currentTarget.getBoundingClientRect();
                turn(i, set[i] + (e.clientX < box.left + box.width / 2 ? -1 : 1));
              }}
              onPointerCancel={() => { knob.current = null; }}>
              <rect className="wm-hit" x="-51" y="-56" width="102" height="158" rx="12" />
              {[0, 1, 2, 3, 4].map(n => <circle key={n} r="4.4" cx={Math.sin((n - 2) * .72) * 46} cy={-Math.cos((n - 2) * .72) * 46} fill={n <= set[i] ? inks[i] : '#6d5594'} stroke="#fff" strokeWidth="1.3" />)}
              <ellipse cy="7" rx="37" ry="36" fill="#3b1c62" opacity=".32" />
              {i === 0 && <g className="wm-dial" style={{ transform: `rotate(${(sun - 2) * 41}deg)` }}>
                {Array.from({ length: 12 }, (_, n) => <path key={n} d="M-8 -26L0 -37L8 -26Z" fill="url(#wm-gold)" transform={`rotate(${n * 30})`} />)}
                <circle r="28" fill="url(#wm-chrome)" stroke="#fff" /><circle r="19" fill="url(#wm-gold)" /><path d="M-3 -4L0 -27L3 -4Z" fill="#e3127f" /><circle r="6" fill="url(#wm-pink)" />
              </g>}
              {i === 1 && <g className="wm-dial" style={{ transform: `rotate(${(sea - 2) * 72}deg)` }}>
                {[0, 72, 144, 216, 288].map(a => <path key={a} d="M-3.5 0V-29H3.5V0Z" fill="url(#wm-pipe)" transform={`rotate(${a})`} />)}
                <circle r="30" fill="none" stroke="#143f97" strokeWidth="11" /><circle r="30" fill="none" stroke="#3fb8ff" strokeWidth="7" /><circle r="28.5" fill="none" stroke="#e8fbff" strokeWidth="2" strokeDasharray="42 137" /><circle cy="-30" r="5" fill="#fff" /><Ball r={11} />
              </g>}
              {i === 2 && <>
                <path d="M-37 10A37 37 0 0 1 37 10L24 26H-24Z" fill="url(#wm-chrome)" stroke="#fff" />
                <path d="M-26 9A26 26 0 0 1 26 9Z" fill="url(#wm-dark)" />
                <g transform="translate(0 12)"><g className="wm-dial" style={{ transform: `rotate(${(wind - 2) * 32}deg)` }}><path d="M-4 0L-2.5 -40H2.5L4 0Z" fill="url(#wm-pipe)" /><g transform="translate(0 -40)"><Ball r={11} pink /></g></g><circle r="9" fill="url(#wm-gold)" /></g>
              </>}
              <text className="wm-label" y="68">{name}</text>
              <path d="M-42 62h13M29 62h13M35.500 55.500v13" stroke="#4e2a7c" strokeWidth="2.4" strokeLinecap="round" />
              <text className="wm-note" y="89">{['drinks sea', 'drowns wind', 'cools sun'][i]}</text>
            </g>
          ))}
        </g>

        {/* Engraved order plate */}
        <g transform={at.plate} aria-hidden>
          <rect width="240" height="124" rx="13" fill="url(#wm-gold)" /><rect x="5" y="5" width="230" height="114" rx="9" fill="url(#wm-dark)" stroke="#ffe7a5" />
          {kinds.map((kind, n) => {
            const secret = kind === 'bloom' && !dream && !seed;
            return (
              <g key={kind} transform={`translate(0 ${26 + n * 36})`} className={`wm-order wm-${kind}`} data-secret={secret || undefined}>
                <g transform="translate(27 0)">{secret ? <path d="M-9 -7L8 6M-7 6L9 -5M-10 1L6 -9M-5 9L10 0" stroke="currentColor" strokeWidth="1.6" /> : <Glyph kind={kind} size={.95} />}</g>
                <text x="49" y="6">{secret ? 'scratched out' : { clear: 'Clear', storm: 'Storm', bloom: 'Bloom' }[kind]}</text>
                {!secret && hits(kind).map((hit, i) => <g key={i} transform={`translate(${150 + i * 32} 0)`}><circle r="11" fill="url(#wm-chrome)" /><circle className="wm-jewel" data-hit={hit || undefined} r="7.5" /><circle cx="-2.5" cy="-3" r="2" fill="#fff" opacity=".85" /></g>)}
              </g>
            );
          })}
        </g>

        {/* Pearl drawer, unlocked by moonlight */}
        <g transform={at.drawer}>
          <rect x="-66" y="-17" width="132" height="36" rx="8" fill="#241048" stroke="url(#wm-chrome)" strokeWidth="4" />
          <g className="wm-drawer" aria-hidden>
            <rect x="-61" y="-13" width="122" height="28" rx="5" fill="url(#wm-chrome)" stroke="#fff" /><circle cy="1" r="6" fill="url(#wm-gold)" /><path d="M-46 1h26M20 1h26" stroke="#402066" strokeWidth="2" />
          </g>
          {dream && !ending && (
            <Press label={seed ? 'Take the pearl back out of the globe' : 'Plant the pearl from the drawer in the globe'} box={[-62, -26, 124, 50]} onPress={() => { setSeed(!seed); setOpen(false); setStuck(0); play('pearl'); }}>
              {seed ? <text className="wm-label wm-pale" y="7">take back</text> : <g className="wm-pearl"><circle r="30" fill="url(#wm-halo)" /><Ball r={14} pink /></g>}
            </Press>
          )}
        </g>

        {/* Mainspring */}
        <g transform={at.crank} className="wm-control wm-crank" role="button" tabIndex={0} aria-disabled={awake}
          aria-label={awake ? 'Mainspring, fully wound' : `Wind the mainspring, ${steps} of ${turns} quarter turns`}
          onClick={() => { if (!turning.current?.moved) crank(90); turning.current = null; }}
          onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') { e.preventDefault(); crank(90); } }}
          onPointerDown={e => {
            if (!e.isPrimary || e.button || awake) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            turning.current = { id: e.pointerId, angle: hubAngle(e), wound, moved: false };
          }}
          onPointerMove={e => {
            const state = turning.current;
            if (state?.id !== e.pointerId || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            const angle = hubAngle(e);
            const delta = ((angle - state.angle + 540) % 360) - 180;
            if (!state.moved && Math.abs(delta) < 6) return;
            state.moved = true;
            state.angle = angle;
            if (delta > 0) state.wound = crank(delta, state.wound);
          }}
          onPointerCancel={() => { turning.current = null; }}>
          <rect className="wm-hit" x="-82" y="-86" width="164" height="190" rx="16" />
          <g data-spin="heat" className="wm-turn" aria-hidden>
            {Array.from({ length: 16 }, (_, n) => <path key={n} d="M-7 -60L-5 -73H5L7 -60Z" fill="url(#wm-pipe)" transform={`rotate(${n * 22.5})`} />)}
            <circle r="63" fill="url(#wm-chrome)" stroke="#fff" strokeWidth="1.5" />
          </g>
          <circle r="51" fill="url(#wm-dark)" stroke="url(#wm-gold)" strokeWidth="5" />
          <circle r="41" fill="none" stroke="#6d4aa6" strokeWidth="7" /><circle r="41" fill="none" stroke="#ff55b0" strokeWidth="7" pathLength="100" strokeDasharray={`${wound / turns / .9} 100`} transform="rotate(-90)" className="wm-wind" />
          <circle className="wm-hub" r="8" fill="none" />
          <g className="wm-dial" style={{ transform: `rotate(${wound - 40}deg)` }}>
            <path d="M-10 5L-6 -58H6L10 5Z" fill="url(#wm-pipe)" stroke="#fff" strokeOpacity=".5" /><circle r="14" fill="url(#wm-gold)" /><g transform="translate(0 -58)"><Ball r={18} pink /></g>
          </g>
          {!awake && <path className="wm-invite" d="M-54 -61A81 81 0 0 1 54 -61M55 -78V-60H37" fill="none" stroke="#e3127f" strokeWidth="4" strokeLinecap="round" />}
          <text className="wm-label" y="96">{awake ? 'Wound' : 'Wind me'}</text>
        </g>

        {/* The irreversible lever */}
        <Press at={at.lever} className="wm-lever" box={[-72, -96, 144, 194]} onPress={pull}
          label={ending ? 'Lever pulled' : guard ? `Pull the lever: ${ready}` : ready ? 'Lift the glass guard off the lever' : 'Main lever, locked'}>
          <rect x="-46" y="-84" width="92" height="156" rx="18" fill="url(#wm-chrome)" stroke="#fff" /><rect x="-37" y="-75" width="74" height="138" rx="12" fill="url(#wm-dark)" />
          <rect x="-6" y="-62" width="12" height="92" rx="6" fill="#050114" stroke="#8a6bc4" />
          <g transform="translate(0 47)" className={ready ? `wm-${ready} wm-lit` : 'wm-lit wm-off'}><circle r="13" />{ready && <Glyph kind={ready} size={.8} />}</g>
          <g className="wm-handle" key={stuck} data-stuck={stuck > 0 || undefined}><path d="M-30 -7H30V7H-30Z" fill="url(#wm-chrome)" stroke="#fff" /><Ball r={21} pink /></g>
          <g className="wm-guard" data-open={guard || undefined}><rect x="-40" y="-78" width="80" height="106" rx="12" fill="#c9e4ff" fillOpacity=".2" stroke="#fff" strokeWidth="2.5" /><path d="M-28 -4L18 -70H31L-28 16Z" fill="#fff" opacity=".35" /><rect x="-22" y="-83" width="44" height="9" rx="4" fill="url(#wm-gold)" /></g>
          <text className="wm-label" y="92">{guard ? 'Pull' : ready ? 'Lift' : 'Forecast'}</text>
        </Press>

        {/* Moon lamp */}
        <Press at={at.lamp} className="wm-lamp" box={[-48, -184, 112, 184]} label="Moon lamp" aria-pressed={dream} onPress={() => { if (ending) return; setDream(!dream); setStuck(0); play('chain'); }}>
          <path d="M-26 0Q-22 -18 0 -18Q22 -18 26 0Z" fill="url(#wm-chrome)" stroke="#fff" /><path d="M-5 -14V-94H5V-14Z" fill="url(#wm-pipe)" /><circle cy="-52" r="9" fill="url(#wm-gold)" />
          <circle className="wm-moonglow" cy="-132" r="86" fill="url(#wm-halo)" />
          <circle className="wm-moon" cy="-132" r="39" /><path d="M6 -167A36 36 0 1 0 33 -117A29 29 0 1 1 6 -167Z" className="wm-crescent" />
          <circle cy="-132" r="39" fill="url(#wm-globe)" /><rect x="-20" y="-98" width="40" height="10" rx="4" fill="url(#wm-gold)" />
          <g className="wm-chain"><path d="M38 -112V-46" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeDasharray=".1 6" /><path d="M16 -93H38V-112" fill="none" stroke="url(#wm-pipe)" strokeWidth="3" /><g transform="translate(38 -38)"><Ball r={10} pink /></g></g>
        </Press>

        {/* Pressure gauge and cup anemometer */}
        <g transform={at.gauge} aria-hidden>
          {!tallLayout && <><path d="M-8 50V102H8V50Z" fill="url(#wm-pipe)" /><path d="M-24 102Q-20 84 0 84T24 102Z" fill="url(#wm-chrome)" /></>}
          <circle r="66" fill="url(#wm-chrome)" stroke="#fff" /><circle r="54" fill="#fff5fb" stroke="#4b2a77" strokeWidth="2" />
          {Array.from({ length: 13 }, (_, n) => <path key={n} d={`M0 -48V${n % 3 ? -42 : -37}`} stroke="#3c1b66" strokeWidth={n % 3 ? 1.3 : 2.6} transform={`rotate(${-120 + n * 20})`} />)}
          <path d="M24 -36A43 43 0 0 1 37 22" fill="none" stroke="#ff3f9f" strokeWidth="6" />
          <text className="wm-note" y="25">perfectly</text><text className="wm-note" y="39">normal</text>
          <g className="wm-dial wm-needle" style={{ transform: `rotate(${ending ? 150 : awake ? -70 + unrest * 27 : -120 + steps * 6}deg)` }}><g className="wm-shiver"><path d="M-4 10L0 -43L4 10Z" fill="#c80f6f" /></g></g><circle r="8" fill="url(#wm-gold)" />
          <path d="M-42 -22A48 48 0 0 1 4 -48Q-22 -32 -42 -22Z" fill="#fff" opacity=".8" />
        </g>
        <g transform={at.cups} aria-hidden>
          <path d="M-4 0V-112H4V0Z" fill="url(#wm-pipe)" /><path d="M-15 0Q-12 -12 0 -12T15 0Z" fill="url(#wm-gold)" />
          <g transform="translate(0 -112) scale(1 .42)"><g data-spin="wind" className="wm-turn">
            {[0, 120, 240].map((a, i) => <g key={a} transform={`rotate(${a})`}><path d="M0 -2H34V2H0Z" fill="#fff" /><g transform="translate(36 0)"><Ball r={12} pink={i === 0} /></g></g>)}
          </g></g><circle cy="-112" r="6" fill="url(#wm-gold)" />
        </g>

        {/* Its only voice is paper */}
        <g transform={at.tape} aria-hidden>
          <rect x="-284" y="-10" width="568" height="17" rx="8" fill="url(#wm-chrome)" stroke="#fff" /><rect x="-274" y="-4" width="548" height="6" rx="3" fill="#0b0325" />
          <g key={tape} className="wm-tape"><path d={`M-268 0H268V52${'l-8 6l-8 -6'.repeat(33)}L-268 52Z`} fill="#fffaf2" /><path d="M-268 0H268V9H-268Z" fill="#3f1e5e" opacity=".22" /><path d="M-260 14V50M260 14V50" stroke="#c9a5ba" strokeWidth="4" strokeLinecap="round" strokeDasharray=".1 9" /><text y="38">{tape}</text></g>
        </g>

        {ending && (
          <g transform={at.dome} className="wm-burst" aria-hidden>
            <circle className="wm-disc" r="140" fill={`url(#wm-${ending})`} />
            <image className="wm-outside" href={`/textures/weather-${ending}.jpg`} x="-2000" y="-900" width="4000" height="2000" />
            {ending === 'clear' && <g className="wm-rays">{Array.from({ length: 18 }, (_, n) => <path key={n} d="M-30 -1500L0 0L30 -1500Z" fill="#fff" opacity=".55" transform={`rotate(${n * 20})`} />)}</g>}
            {ending === 'storm' && <>
              <g className="wm-strike">{forks.map((d, i) => <g key={i} fill="none" strokeLinejoin="bevel"><path d={d} stroke="#ff63c8" strokeWidth={i ? 13 : 24} opacity=".5" /><path d={d} stroke="#fff" strokeWidth={i ? 4 : 9} /></g>)}</g>
              <g className="wm-downpour">{Array.from({ length: 90 }, (_, n) => <path key={n} d={`M${n * 397 % 2400 - 1200} ${n * 211 % 1500 - 500}l-26 105`} stroke="#cfe6ff" strokeWidth={1.5 + n % 3} opacity=".6" />)}</g>
            </>}
            {ending === 'bloom' && Array.from({ length: 46 }, (_, n) => {
              const a = n * 2.39996, d = 60 + Math.sqrt(n) * 112;
              return <g key={n} className="wm-fly" style={{ '--x': `${Math.round(Math.cos(a) * d)}px`, '--y': `${Math.round(Math.sin(a) * d + 90)}px`, '--s': 2 + n % 4 * .7, '--r': `${n * 47 % 360}deg`, animationDelay: `${(n * 45) % 1100}ms` } as Vars}><Flower /></g>;
            })}
          </g>
        )}
      </svg>
    </div>
  );
}
