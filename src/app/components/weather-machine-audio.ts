export type Ending = 'clear' | 'storm' | 'bloom';
export type MachineSound = 'ratchet' | 'wake' | 'knob' | 'stuck' | 'chain' | 'pearl' | 'glass' | 'slam';
export type MachineAudio = {
  /** Levels are 0..6. */
  weather(awake: boolean, warmth: number, wet: number, unrest: number): void;
  play(sound: MachineSound): void;
  ending(kind: Ending): void;
  dispose(): void;
};

function build(ac: AudioContext): MachineAudio {
  const master = ac.createGain();
  const limiter = ac.createDynamicsCompressor();
  master.gain.value = .75;
  limiter.threshold.value = -16;
  limiter.ratio.value = 9;
  master.connect(limiter).connect(ac.destination);

  const noise = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate);
  const data = noise.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    brown = (brown + .03 * white) / 1.03;
    data[i] = brown * 1.8 + white * .22;
  }
  const gain = (value: number, to: AudioNode = master) => {
    const node = ac.createGain();
    node.gain.value = value;
    node.connect(to);
    return node;
  };
  const filter = (type: BiquadFilterType, frequency: number, q: number, to: AudioNode) => {
    const node = ac.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    node.connect(to);
    return node;
  };
  const hiss = (to: AudioNode, at = ac.currentTime, stop?: number) => {
    const node = ac.createBufferSource();
    node.buffer = noise;
    node.loop = true;
    node.connect(to);
    node.start(at, Math.random() * 3.5);
    if (stop) node.stop(stop);
  };
  const lfo = (type: OscillatorType, rate: number, depth: number, to: AudioParam) => {
    const osc = ac.createOscillator();
    osc.type = type;
    osc.frequency.value = rate;
    const amount = ac.createGain();
    amount.gain.value = depth;
    osc.connect(amount).connect(to);
    osc.start();
  };

  // Beds: a chuffing motor, a leaning wind and rain on glass.
  const motor = gain(0);
  const chuff = gain(.5, motor);
  lfo('triangle', 6.3, .45, chuff.gain);
  hiss(filter('lowpass', 210, 1.2, chuff));
  const wind = gain(0);
  const whistle = filter('bandpass', 420, 2.4, wind);
  lfo('sine', .13, 150, whistle.frequency);
  lfo('sine', .31, 60, whistle.frequency);
  hiss(whistle);
  const rain = gain(0);
  hiss(filter('highpass', 2600, .4, rain));

  const knock = (at: number, frequency: number, level: number, tail: number, q = 1.2) => {
    const env = gain(0);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + .002);
    env.gain.setTargetAtTime(0, at + .003, tail);
    hiss(filter('bandpass', frequency, q, env), at, at + tail * 9);
  };
  const thud = (at: number, from: number, to: number, level: number, tail: number) => {
    const osc = ac.createOscillator();
    const env = gain(0);
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + tail * 2);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + .004);
    env.gain.setTargetAtTime(0, at + .01, tail);
    osc.connect(env);
    osc.start(at);
    osc.stop(at + tail * 9);
  };
  // Air pockets climbing the tubes: short upward chirps, scattered in time.
  const gurgle = (at: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const t = at + i * .07 + Math.random() * .06;
      const f = 170 + Math.random() * 260;
      thud(t, f, f * 1.9, .1, .018);
    }
  };
  const swell = (at: number, type: BiquadFilterType, from: number, to: number, level: number, length: number) => {
    const env = gain(0);
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(level, at + length * .55);
    env.gain.linearRampToValueAtTime(0, at + length);
    const f = filter(type, from, .6, env);
    f.frequency.setValueAtTime(from, at);
    f.frequency.exponentialRampToValueAtTime(to, at + length * .7);
    hiss(f, at, at + length);
  };

  let disposed = false;
  if (ac.state !== 'running') void ac.resume().catch(() => {});
  return {
    weather(awake, warmth, wet, unrest) {
      if (disposed) return;
      const t = ac.currentTime;
      motor.gain.setTargetAtTime(awake ? .3 + warmth * .025 : 0, t, .4);
      wind.gain.setTargetAtTime(awake ? unrest * .16 : 0, t, .5);
      rain.gain.setTargetAtTime(awake && wet > 1 ? (wet - 1) * .045 : 0, t, .5);
    },
    play(sound) {
      if (disposed) return;
      if (ac.state !== 'running') void ac.resume().catch(() => {});
      const t = ac.currentTime + .005;
      if (sound === 'ratchet') [0, .045, .09].forEach((d, i) => knock(t + d, 2100 + i * 350, 1.3, .006, 3));
      if (sound === 'wake') {
        thud(t, 95, 34, .55, .16);
        knock(t, 700, 1.4, .03);
        swell(t + .1, 'lowpass', 120, 1500, .7, 1.8);
        gurgle(t + .5, 14);
      }
      if (sound === 'knob') { knock(t, 1500, 1.5, .009, 2); thud(t, 150, 70, .2, .03); gurgle(t + .06, 6); }
      if (sound === 'stuck') { thud(t, 110, 60, .35, .035); knock(t + .07, 480, 1, .02); }
      if (sound === 'chain') {
        for (let i = 0; i < 7; i++) knock(t + i * .022, 4200 + Math.random() * 1800, .8, .004, 5);
        knock(t + .2, 1300, 1.5, .01);
      }
      if (sound === 'pearl') [0, .19, .32, .4, .45, .48].forEach((d, i) => knock(t + d, 3300 + i * 90, 2.4 / (i + 1), .012, 9));
      if (sound === 'glass') { knock(t, 5200, 1.2, .03, 14); knock(t + .13, 2300, 1, .01, 3); }
      if (sound === 'slam') { thud(t, 120, 28, .8, .2); knock(t, 900, 2, .035); knock(t + .09, 2600, 1.1, .02, 3); }
    },
    ending(kind) {
      if (disposed) return;
      const t = ac.currentTime + .25;
      if (kind === 'clear') { swell(t, 'lowpass', 220, 5200, 1.3, 3.4); swell(t + .8, 'highpass', 6000, 2500, .3, 2.6); }
      if (kind === 'storm') {
        swell(t, 'highpass', 5000, 900, .7, 3.4);
        [.35, 1.5].forEach(d => { knock(t + d, 1800, 3, .05, .4); thud(t + d, 85, 24, .8, .32); swell(t + d, 'lowpass', 500, 60, 1.6, 1.9); });
      }
      if (kind === 'bloom') {
        swell(t, 'bandpass', 200, 2400, 1.4, 3.3);
        for (let i = 0; i < 34; i++) knock(t + .2 + i * .07 + Math.random() * .05, 700 + Math.random() * 2400, .9, .012, 5);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      master.gain.setTargetAtTime(0, ac.currentTime, .025);
      setTimeout(() => void ac.close().catch(() => {}), 140);
    },
  };
}

/** Synthesised machinery. Null where Web Audio is unavailable. */
export default function createMachineAudio(): MachineAudio | null {
  let ac: AudioContext | undefined;
  try {
    ac = new AudioContext();
    return build(ac);
  } catch {
    void ac?.close().catch(() => {});
    return null;
  }
}
