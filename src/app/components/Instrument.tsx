import { useEffect, useRef, useState } from 'react';

type Mode = 'pitch' | 'prism' | 'tape';
const hints = {
  pitch: 'Drag the bell up or down',
  prism: 'Drag to add voices',
  tape: 'Hold the orb to slow down',
};

// A single sustained synthetic vowel. No recording, microphone or plugin runtime.
function vowel(context: AudioContext, mode: Mode) {
  const voices = (mode === 'prism' ? [0, 4, 7, 12] : [0]).map(interval => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const frequency = 196 * 2 ** (interval / 12);
    const harmonics = new Float32Array(24);
    for (let i = 1; i < harmonics.length; i++) {
      const peak = (hz: number, width: number) => Math.exp(-(((i * frequency - hz) / width) ** 2));
      harmonics[i] = 1 / i + .55 * peak(740, 130) + .25 * peak(1190, 180) + .1 * peak(2500, 220);
    }
    oscillator.setPeriodicWave(context.createPeriodicWave(new Float32Array(24), harmonics));
    oscillator.frequency.value = frequency;
    gain.gain.value = 0;
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    return { oscillator, gain, frequency };
  });
  return {
    play(value: number) {
      const t = context.currentTime;
      voices.forEach(({ oscillator, gain, frequency }, i) => {
        gain.gain.cancelScheduledValues(t);
        oscillator.frequency.cancelScheduledValues(t);
        const audible = i === 0 || (mode === 'prism' && i <= value);
        gain.gain.setTargetAtTime(audible ? .105 / (1 + i * .35) : 0, t, .02);
        const ratio = mode === 'pitch' ? 2 ** (value / 12) : 1;
        oscillator.frequency.setTargetAtTime(frequency * ratio, t, .025);
        if (mode === 'tape') {
          oscillator.frequency.setTargetAtTime(1, t + .18, .35);
          gain.gain.setTargetAtTime(0, t + .85, .12);
        }
      });
    },
    release() {
      const t = context.currentTime;
      voices.forEach(({ oscillator, gain, frequency }) => {
        gain.gain.cancelScheduledValues(t);
        oscillator.frequency.cancelScheduledValues(t);
        if (mode === 'tape') {
          oscillator.frequency.setTargetAtTime(frequency, t, .07);
          gain.gain.setTargetAtTime(.08, t, .04);
        }
        gain.gain.setTargetAtTime(0, t + (mode === 'tape' ? .24 : 0), .04);
      });
    },
  };
}

export default function Instrument({ mode }: { mode: Mode }) {
  const [value, setValue] = useState(0);
  const [held, setHeld] = useState(false);
  const [silent, setSilent] = useState(false);
  const audio = useRef<AudioContext | null>(null);
  const voice = useRef<ReturnType<typeof vowel> | null>(null);
  const timeout = useRef(0);

  function release() {
    if (!timeout.current) return;
    clearTimeout(timeout.current);
    timeout.current = 0;
    setHeld(false);
    voice.current?.release();
  }

  useEffect(() => {
    window.addEventListener('blur', release);
    return () => {
      window.removeEventListener('blur', release);
      clearTimeout(timeout.current);
      void audio.current?.close();
      voice.current = audio.current = null;
    };
  }, []);

  function sound(v: number) {
    setHeld(true);
    clearTimeout(timeout.current);
    timeout.current = window.setTimeout(release, 8000);
    try {
      audio.current ??= new AudioContext();
      if (audio.current.state === 'suspended') void audio.current.resume().catch(() => setSilent(true));
      voice.current ??= vowel(audio.current, mode);
      voice.current.play(v);
    } catch { setSilent(true); }
  }

  const pitch = mode === 'pitch';
  const display = pitch ? (value > 0 ? '+' : '') + value + ' st' :
    mode === 'prism' ? (value + 1) + (value ? ' voices' : ' voice') : 'Tape brake';
  return (
    <div className={'demo-stage instrument ' + mode} data-held={held || undefined}>
      {pitch && <div className="note-grid" aria-hidden>
        <svg viewBox="0 0 300 100" preserveAspectRatio="none">
          <path d={`M0 50 C90 50 85 ${50 - value * 7} 150 ${50 - value * 7} S210 50 300 50`} />
        </svg>
        <span style={{ top: (50 - value * 7) + '%' }}>♧</span>
      </div>}
      {mode === 'prism' && <svg className="rays" viewBox="0 0 420 236" aria-hidden>
        {['#ffba61', '#f694fa', '#70ffde', '#83baff'].map((color, i) =>
          <path d={'M210 0 V100 L' + (55 + i * 104) + ' 236'} stroke={color} key={color}
            opacity={i <= value ? 1 : .16} />)}
      </svg>}
      {mode === 'tape' ?
        <button className="brake" aria-label={hints.tape}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            sound(0);
          }}
          onLostPointerCapture={release} onBlur={() => { if (held) release(); }}
          onKeyDown={e => { if (!e.repeat && [' ', 'Enter'].includes(e.key)) sound(0); }}
          onKeyUp={e => { if ([' ', 'Enter'].includes(e.key)) release(); }} /> :
        <input type="range" className="demo-scrub" min={pitch ? -6 : 0} max={pitch ? 6 : 3}
          value={value} aria-label={hints[mode]} aria-valuetext={display}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            sound(value);
          }}
          onPointerUp={release} onPointerCancel={release} onBlur={release}
          onKeyUp={release} onKeyDown={e => { if (e.key.startsWith('Arrow')) sound(value); }}
          onChange={e => { setValue(e.target.valueAsNumber); sound(e.target.valueAsNumber); }} />}
      <span className="demo-readout">{silent ? 'Audio unavailable' : held ? display : '♪ ' + hints[mode]}</span>
    </div>
  );
}
