import { BELL_AT, RINGS, STRING_AT, TUNED, UNWIND, detune, type Snapshot } from './cathedralRules';

const POINTED = 'M-100 116V-20Q-94-92 0-140Q94-92 100-20V116Z';
const jitter = (n: number) => { const x = Math.sin(n * 91.7) * 43758.5; return (x - Math.floor(x)) * 2 - 1; };

/** The same rooms and rules as a drawing, for browsers without WebGL. */
export default function CathedralFlat({ phase, turns, pearls, angle, hover }: Omit<Snapshot, 'active'>) {
  const off = pearls.map((p, i) => phase > 1 ? 0 : detune(p, i));
  const back = phase > 2 ? 1 : phase === 2 ? Math.max(-.08, Math.min(1, -angle / UNWIND)) : 0;
  const bays = [1, .74, .54, .39, .28];
  return (
    <div className="cathedral-flat" aria-hidden>
      <svg viewBox="-500 -400 1000 800" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="cath-air"><stop stopColor="#c7e5ff" /><stop offset=".3" stopColor="#4d86f2" /><stop offset="1" stopColor="#1420a0" /></radialGradient>
          <linearGradient id="cath-chrome" x2="0" y2="1"><stop stopColor="#1739c4" /><stop offset=".42" stopColor="#f4fbff" /><stop offset=".5" stopColor="#ff9fd2" /><stop offset=".56" stopColor="#24206b" /><stop offset="1" stopColor="#bfe6ff" /></linearGradient>
          <linearGradient id="cath-stone"><stop stopColor="#2a37b8" /><stop offset=".45" stopColor="#c9d6ff" /><stop offset="1" stopColor="#4a3dc0" /></linearGradient>
          <linearGradient id="cath-sea" x2="0" y2="1"><stop stopColor="#7cc4ff" stopOpacity=".85" /><stop offset="1" stopColor="#0a2fae" stopOpacity=".95" /></linearGradient>
          <pattern id="cath-check" width="40" height="40" patternUnits="userSpaceOnUse"><path fill="#eceaff" d="M0 0h40v40H0z" /><path fill="#1a1550" d="M0 0h20v20H0zm20 20h20v20H20z" /></pattern>
        </defs>
        <path fill="url(#cath-air)" d="M-900-500H900V500H-900z" />
        <g transform="translate(0 -20)">
          <circle r="62" fill="#1a1a6e" stroke="#ffd890" strokeWidth="4" />
          {Array.from({ length: 12 }, (_, i) => <ellipse key={i} cy="-37" rx="8" ry="19" fill={i % 2 ? '#ff74b8' : '#71e2ff'} transform={`rotate(${i * 30})`} />)}
          <circle r={phase > 2 ? 40 : 12} fill="#fff4df" className="cathedral-ease" />
        </g>
        <path fill="url(#cath-check)" d="M-60 90H60L620 420H-620z" />
        {[...bays].reverse().map(s => (
          <g key={s} transform={`scale(${s})`}>
            {[-1, 1].map(x => <g key={x} transform={`scale(${x} 1)`}>
              <path fill="url(#cath-stone)" d="M380-160h64v640h-64z" /><path fill="url(#cath-check)" d="M368-170h88v36h-88zM368 230h88v36h-88z" />
            </g>)}
            <path d="M-412-170Q-330-430 0-520Q330-430 412-170" fill="none" stroke="#dfe7ff" strokeWidth="26" />
          </g>
        ))}
        {phase > 0 && Array.from({ length: 16 }, (_, i) => {
          const t = i / 15, w = 190 - 150 * t;
          return <rect key={i} x={-w} y={0} width={w * 2} height={20 - 14 * t} fill="url(#cath-check)" stroke="#ff9fd2"
            opacity={1 - .6 * Math.max(...off)}
            transform={`translate(${jitter(i + 3) * off[0] * 420} ${290 - 270 * Math.pow(t, .7) + jitter(i + 40) * off[1] * 240}) rotate(${jitter(i + 9) * off[1] * 80})`} />;
        })}
        {[[.62, 2], [.86, 1], [1.2, 0]].map(([s, i]) => (
          <g key={i} transform={`scale(${s})`} opacity={phase > 1 ? .5 : 1}>
            <path className="cathedral-ease" d={POINTED} fill="none" stroke={hover >= 0 && RINGS[hover].includes(i) ? '#ff5cae' : 'url(#cath-chrome)'} strokeWidth="19"
              style={{ transform: `rotate(${turns[i] * 90}deg)` }} />
          </g>
        ))}
        <path className="cathedral-ease" fill="url(#cath-sea)" d="M-900 105H900V950H-900z" style={{ transform: `translateY(${back * 330}px)` }} />
      </svg>
      {phase === 0 && BELL_AT.map(([x, y], i) => (
        <svg key={i} className="cathedral-flat-bell" viewBox="-50 -50 100 100" style={{ left: x * 100 + '%', top: y * 100 + '%' }}>
          <path d="M0-300V-38" stroke="#dff" /><path d="M-10-38Q-28-32-30 0Q-32 22-46 34H46Q32 22 30 0Q28-32 10-38Z" fill="url(#cath-chrome)" /><circle cy="38" r="9" fill="#ed3c92" />
        </svg>
      ))}
      {phase === 1 && STRING_AT.map((y, i) => (
        <svg key={i} className="cathedral-flat-string" viewBox="0 -50 1000 100" preserveAspectRatio="none" style={{ top: y * 100 + '%' }}>
          <path fill="none" stroke="#fff" strokeWidth="2" vectorEffect="non-scaling-stroke"
            d={'M' + Array.from({ length: 101 }, (_, n) => `${n * 10} ${(Math.sin(n / 100 * Math.PI) * Math.sin(n * (.2 + off[i] * .7)) * off[i] * 42).toFixed(1)}`).join('L')} />
        </svg>
      ))}
      {phase === 1 && pearls.map((p, i) => <i key={i} data-tuned={p === TUNED[i] || undefined} style={{ left: p * 100 + '%', top: STRING_AT[i] * 100 + '%' }} />)}
      {phase === 2 && (
        <svg className="cathedral-flat-clock" viewBox="-110 -110 220 220">
          <g transform={`rotate(${angle})`}>
            <circle r="96" fill="none" stroke="url(#cath-chrome)" strokeWidth="14" />
            <circle r="83" fill="none" stroke="#fff" strokeWidth="9" strokeDasharray="21.73" />
            <path d="M0 0V-66" stroke="#fff" strokeWidth="4" /><circle cy="-66" r="8" fill="#ed3c92" />
          </g>
          <g transform={`rotate(${angle / 12 + 120})`}><path d="M0 0V-46" stroke="#fff" strokeWidth="5" /><circle cy="-46" r="8" fill="#ed3c92" /></g>
        </svg>
      )}
    </div>
  );
}
