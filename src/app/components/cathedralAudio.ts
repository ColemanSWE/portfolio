export type CathedralAudio = {
  bell(index: number, solved: boolean): void;
  /** How far a string is from still (0..1) while its pearl is being moved. */
  tune(detune: number): void;
  /** Let go of the string. */
  rest(): void;
  lock(final: boolean): void;
  /** Degrees just wound; negative runs time backwards. */
  wind(degrees: number): void;
  drain(): void;
  climb(): void;
  pause(paused: boolean): void;
  dispose(): void;
};

/** Synthesised water, struck metal and machinery. No samples and no tune. */
export default function createCathedralAudio(): CathedralAudio | null {
  let context: AudioContext;
  try { context = new AudioContext(); } catch { return null; }
  const ctx = context, rate = ctx.sampleRate;
  const master = ctx.createGain(), limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -15; limiter.ratio.value = 9;
  master.connect(limiter).connect(ctx.destination);

  const noise = ctx.createBuffer(1, rate * 5, rate), samples = noise.getChannelData(0);
  let low = 0;
  for (let i = 0; i < samples.length; i++) {
    const white = Math.random() * 2 - 1;
    low = low * .97 + white * .03;
    samples[i] = low * 2.6 + white * .13;
  }
  for (let i = 0; i < rate / 4; i++) { // seamless loop
    const k = i / (rate / 4), tail = samples.length - Math.floor(rate / 4) + i;
    samples[tail] = samples[tail] * (1 - k) + samples[i] * k;
  }
  // A long stone room, so everything in it sounds wet.
  const room = ctx.createConvolver(), impulse = ctx.createBuffer(2, rate * 3, rate);
  for (let c = 0; c < 2; c++) {
    const d = impulse.getChannelData(c);
    let smooth = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      smooth += ((Math.random() * 2 - 1) - smooth) * (.45 - t * .38);
      d[i] = smooth * Math.pow(1 - t, 3);
    }
  }
  room.buffer = impulse;
  const wet = ctx.createGain(); wet.gain.value = .55;
  room.connect(wet).connect(master);

  const gain = (value: number, to: AudioNode = master) => { const g = ctx.createGain(); g.gain.value = value; g.connect(to); return g; };
  const filter = (type: BiquadFilterType, frequency: number, q: number, to: AudioNode) => {
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = frequency; f.Q.value = q; f.connect(to); return f;
  };
  const hiss = (to: AudioNode, at = ctx.currentTime, end?: number) => {
    const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
    s.loopEnd = 4.75; s.loopStart = 0;
    s.connect(to); s.start(at, Math.random() * 4); if (end) s.stop(end);
    return s;
  };
  const out = () => { const g = gain(1); g.connect(room); return g; };
  const bus = out();

  const bed = gain(0); bed.gain.setTargetAtTime(.5, ctx.currentTime, 1.2);
  hiss(filter('lowpass', 210, .6, bed));
  const wash = gain(.13, bed), washTone = filter('bandpass', 620, .5, wash);
  hiss(washTone);
  const sway = ctx.createOscillator(), swayBy = ctx.createGain();
  sway.frequency.value = .09; swayBy.gain.value = 280;
  sway.connect(swayBy).connect(washTone.frequency); sway.start();

  // The string: a rough beating buzz that smooths into silence as it is tuned.
  const buzz = gain(0, bus), buzzTone = filter('bandpass', 500, 2.4, buzz), rough = gain(.5, buzzTone);
  hiss(rough);
  const shake = ctx.createOscillator(), shakeBy = ctx.createGain();
  shake.type = 'square'; shake.frequency.value = 20; shakeBy.gain.value = .5;
  shake.connect(shakeBy).connect(rough.gain); shake.start();
  const to = (p: AudioParam, value: number, time: number) => { p.cancelScheduledValues(ctx.currentTime); p.setTargetAtTime(value, ctx.currentTime, time); };

  const burst = (at: number, frequency: number, level: number, tail: number, q = 1) => {
    const g = gain(0, bus);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + .003); g.gain.setTargetAtTime(0, at + .004, tail);
    hiss(filter('bandpass', frequency, q, g), at, at + tail * 8 + .05);
  };
  const thud = (at: number, frequency: number, level: number, tail: number) => {
    const osc = ctx.createOscillator(), g = gain(0, bus);
    osc.frequency.setValueAtTime(frequency * 2, at); osc.frequency.exponentialRampToValueAtTime(frequency * .6, at + tail * 2);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(level, at + .005); g.gain.setTargetAtTime(0, at + .01, tail);
    osc.connect(g); osc.start(at); osc.stop(at + tail * 8);
  };
  const sweep = (from: number, peak: number, seconds: number, level: number) => {
    const t = ctx.currentTime, g = gain(0, bus), f = filter('lowpass', from, 1.1, g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + seconds * .75); g.gain.setTargetAtTime(0, t + seconds * .78, seconds * .1);
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(peak, t + seconds * .8);
    hiss(f, t, t + seconds * 1.7);
  };

  let ratchet = 0, disposed = false;
  void ctx.resume().catch(() => {});
  return {
    bell(i, solved) {
      const t = ctx.currentTime + .005, base = [231, 158, 97][i];
      // Uneven partials: a ship's hull, not a note.
      [1, 1.47, 2.09, 2.83, 3.91, 5.37].forEach((k, n) => {
        const osc = ctx.createOscillator(), g = gain(0, bus);
        osc.frequency.value = base * k * (1 + (Math.random() - .5) * .02);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.14 / (1 + n * .6), t + .004);
        g.gain.setTargetAtTime(0, t + .01, 1.1 / (1 + n * .7));
        osc.connect(g); osc.start(t); osc.stop(t + 6);
      });
      burst(t, 2600, .6, .02);
      thud(t, 60, .5, .16);
      // Stone grinding round as the arch turns
      burst(t + .15, 180, 1.5, .4, .7);
      thud(t + 1.05, 44, .55, .12);
      if (solved) { burst(t + 1.25, 900, .6, .5); thud(t + 1.3, 34, .8, .5); }
    },
    tune(d) {
      to(buzz.gain, .05 + d * .75, .04); to(buzzTone.frequency, 260 + d * 1500, .05);
      to(shake.frequency, 3 + d * 38, .05);
    },
    rest() { to(buzz.gain, 0, .12); },
    lock(final) {
      const t = ctx.currentTime + .005;
      to(buzz.gain, 0, .015);
      burst(t, 2400, .8, .012); burst(t + .05, 3600, .4, .008); thud(t, 70, .45, .05);
      if (final) for (let i = 0; i < 12; i++) { burst(t + .25 + i * .075, 420 + i * 60, .7, .03); thud(t + .25 + i * .075, 80, .16, .03); }
    },
    wind(degrees) {
      ratchet += Math.abs(degrees);
      if (ratchet < 15) return;
      ratchet %= 15;
      const t = ctx.currentTime + .003;
      burst(t, degrees < 0 ? 1500 : 800, .55, .011, 3); thud(t, degrees < 0 ? 105 : 62, .2, .025);
      // Backwards water: swells in, then stops dead.
      if (degrees < 0) {
        const g = gain(0, bus);
        g.gain.setValueAtTime(.001, t); g.gain.exponentialRampToValueAtTime(.4, t + .22); g.gain.linearRampToValueAtTime(0, t + .235);
        hiss(filter('bandpass', 1100, .8, g), t, t + .25);
      }
    },
    drain() { sweep(160, 2600, 2.6, 1.2); thud(ctx.currentTime + 2.1, 40, .9, .4); },
    climb() { sweep(300, 6500, 4, 1.1); },
    pause(paused) { void (paused ? ctx.suspend() : ctx.resume()).catch(() => {}); },
    dispose() {
      if (disposed) return;
      disposed = true;
      master.gain.setTargetAtTime(0, ctx.currentTime, .02);
      setTimeout(() => void ctx.close().catch(() => {}), 120);
    },
  };
}
