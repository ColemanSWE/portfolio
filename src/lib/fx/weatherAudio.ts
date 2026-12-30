export type WeatherAudio = {
  /** Absolute drag speed, 0..1. Zero lets go; static also relaxes by itself if calls stop. */
  drag(speed: number): void;
  /** A slice clicks home. `final` also brings the surf in. */
  lock(final: boolean): void;
  splash(): void;
  dispose(): void;
};

const silent: WeatherAudio = { drag() {}, lock() {}, splash() {}, dispose() {} };

// Pink noise, with its tail blended into its head so the loop has no seam.
function softNoise(context: AudioContext, seconds: number) {
  const rate = context.sampleRate;
  const length = Math.floor(rate * seconds);
  const fade = Math.floor(rate * .25);
  const buffer = context.createBuffer(2, length, rate);
  for (let channel = 0; channel < 2; channel++) {
    const out = buffer.getChannelData(channel);
    let a = 0, b = 0, c = 0;
    for (let i = 0; i < length + fade; i++) {
      const white = Math.random() * 2 - 1;
      a = .99765 * a + white * .099046;
      b = .963 * b + white * .2965164;
      c = .57 * c + white * 1.0526913;
      const pink = (a + b + c + white * .1848) * .11;
      if (i < length) out[i] = pink;
      else {
        const mix = (i - length) / fade * Math.PI / 2;
        out[i - length] = out[i - length] * Math.sin(mix) + pink * Math.cos(mix);
      }
    }
  }
  return buffer;
}

// Thin hiss with irregular, decaying crackles: a radio between stations.
function radioNoise(context: AudioContext) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, rate * 3, rate);
  const out = buffer.getChannelData(0);
  const decay = Math.exp(-1 / (rate * .0012));
  let crackle = 0;
  for (let i = 0; i < out.length; i++) {
    if (Math.random() < 70 / rate) crackle = .25 + Math.random() * .75;
    out[i] = (Math.random() * 2 - 1) * (.13 + crackle);
    crackle *= decay;
  }
  return buffer;
}

function build(context: AudioContext, climate: string): WeatherAudio {
  const master = context.createGain();
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 8;
  limiter.attack.value = .004;
  master.connect(limiter).connect(context.destination);

  const noise = softNoise(context, 7);
  const gain = (value: number, to: AudioNode = master) => {
    const node = context.createGain();
    node.gain.value = value;
    node.connect(to);
    return node;
  };
  const filter = (type: BiquadFilterType, frequency: number, q: number, to: AudioNode) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    node.connect(to);
    return node;
  };
  const source = (buffer: AudioBuffer, to: AudioNode, at = context.currentTime, stop?: number) => {
    const node = context.createBufferSource();
    node.buffer = buffer;
    node.loop = true;
    node.connect(to);
    node.start(at, Math.random() * buffer.duration);
    if (stop !== undefined) node.stop(stop);
    return node;
  };
  const drift = (rate: number, depth: number, param: AudioParam) => {
    const lfo = context.createOscillator();
    const amount = context.createGain();
    lfo.frequency.value = rate;
    amount.gain.value = depth;
    lfo.connect(amount).connect(param);
    lfo.start();
  };

  // Two washes breathing at unrelated rates, either side of centre, under a little air.
  const start = context.currentTime;
  const calm = .42;
  const bed = gain(0, filter('highpass', 110, .5, master));
  bed.gain.setTargetAtTime(calm, start, .7);
  [[-.45, .083, 480], [.45, .061, 760]].forEach(([side, rate, tone]) => {
    const pan = context.createStereoPanner();
    pan.pan.value = side;
    pan.connect(bed);
    const level = gain(.34, pan);
    const wash = filter('lowpass', tone, .3, level);
    drift(rate, .17, level.gain);
    drift(rate, tone * .4, wash.frequency);
    source(noise, wash);
  });
  const air = gain(.045, bed);
  drift(.047, .02, air.gain);
  source(noise, filter('bandpass', 2900, .35, air));
  if (climate === 'storm') {
    const rain = gain(.18, master);
    drift(.18,.06,rain.gain);
    source(noise,filter('highpass',2100,.45,rain));
    const thunder = gain(.24,master);
    drift(.077,.23,thunder.gain);
    source(noise,filter('lowpass',94,1.8,thunder));
  }
  if (climate === 'bloom') {
    const insects = filter('bandpass',4150,16,gain(.11,master));
    drift(.14,900,insects.frequency);
    const buzz = gain(.5,insects);
    drift(18,.4,buzz.gain);
    source(noise,buzz);
  }

  // The static's pitch-like colour lags its loudness, so it stretches and springs back.
  const staticGain = gain(0);
  const band = filter('bandpass', 700, .8, staticGain);
  const radio = source(radioNoise(context), filter('highpass', 350, .5, band));
  radio.playbackRate.value = .6;

  const wake = () => {
    if (context.state !== 'running') void context.resume().catch(() => {});
  };
  const relax = (at: number, time: number) => {
    staticGain.gain.setTargetAtTime(0, at, time);
    band.frequency.setTargetAtTime(700, at, .22);
    radio.playbackRate.setTargetAtTime(.6, at, .22);
    bed.gain.setTargetAtTime(calm, at, .5);
  };
  const hush = (time: number) => {
    const t = context.currentTime;
    [staticGain.gain, band.frequency, radio.playbackRate, bed.gain]
      .forEach(param => param.cancelScheduledValues(t));
    relax(t, time);
  };

  // A burst of filtered noise with a fast, percussive tail.
  const tick = (at: number, frequency: number, level: number, tail: number) => {
    const envelope = gain(0);
    envelope.gain.setValueAtTime(0, at);
    envelope.gain.linearRampToValueAtTime(level, at + .002);
    envelope.gain.setTargetAtTime(0, at + .002, tail);
    source(noise, filter('bandpass', frequency, .9, envelope), at, at + tail * 9);
  };

  // A wave gathers low, opens as it breaks, then drains away as foam.
  const surf = (at: number) => {
    const swell = gain(0);
    swell.gain.setValueAtTime(0, at);
    swell.gain.linearRampToValueAtTime(.35, at + .7);
    swell.gain.linearRampToValueAtTime(1.15, at + 1.7);
    swell.gain.setTargetAtTime(0, at + 1.8, 1.3);
    const wave = filter('lowpass', 260, .3, swell);
    wave.frequency.setValueAtTime(260, at);
    wave.frequency.exponentialRampToValueAtTime(3800, at + 1.75);
    wave.frequency.setTargetAtTime(420, at + 1.8, 1.1);
    source(noise, wave, at, at + 10);

    const foam = gain(0);
    foam.gain.setValueAtTime(0, at + 1.1);
    foam.gain.linearRampToValueAtTime(.3, at + 2.1);
    foam.gain.setTargetAtTime(0, at + 2.2, 1.7);
    source(noise, filter('highpass', 3200, .4, foam), at + 1.1, at + 13);
  };

  let disposed = false;
  wake();
  return {
    drag(speed) {
      if (disposed) return;
      const pull = Math.min(1, Math.max(0, speed || 0));
      if (!pull) return hush(.05);
      wake();
      const t = context.currentTime;
      const set = (param: AudioParam, value: number, time: number) => {
        param.cancelScheduledValues(t);
        param.setTargetAtTime(value, t, time);
      };
      set(staticGain.gain, .14 + .56 * Math.sqrt(pull), .025);
      set(band.frequency, 800 + 2300 * pull, .11);
      set(radio.playbackRate, .65 + .9 * pull, .11);
      set(bed.gain, calm * (1 - .35 * pull), .15);
      // Pointer moves stop arriving when a held slice rests.
      relax(t + .16, .09);
    },
    splash() {
      if (disposed) return;
      const t = context.currentTime;
      tick(t, 270, .72, .12);
      tick(t+.02, 1400, .66, .14);
      for (let i=0; i<6; i++) {
        const bubble = context.createOscillator();
        const level = gain(0);
        const at = t + .04 + Math.random()*.32;
        const hz = 290 + Math.random()*570;
        bubble.frequency.setValueAtTime(hz, at);
        bubble.frequency.exponentialRampToValueAtTime(hz*1.72,at+.075);
        level.gain.setTargetAtTime(.043,at,.005);
        level.gain.setTargetAtTime(0,at+.016,.014);
        bubble.connect(level);
        bubble.start(at);
        bubble.stop(at+.12);
      }
    },
    lock(final) {
      if (disposed) return;
      wake();
      hush(.012);
      const t = context.currentTime + .005;
      const body = context.createOscillator();
      const thud = gain(0);
      body.frequency.setValueAtTime(130, t);
      body.frequency.exponentialRampToValueAtTime(48, t + .07);
      thud.gain.setValueAtTime(0, t);
      thud.gain.linearRampToValueAtTime(final ? .4 : .28, t + .004);
      thud.gain.setTargetAtTime(0, t + .01, .032);
      body.connect(thud);
      body.start(t);
      body.stop(t + .35);
      tick(t, 1900, .9, .007);
      tick(t + .042, 3100, .45, .005);
      if (final) surf(t + .1);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      const t = context.currentTime;
      master.gain.setValueAtTime(1, t);
      master.gain.linearRampToValueAtTime(0, t + .06);
      setTimeout(() => void context.close().catch(() => {}), 90);
    },
  };
}

/** Synthesised surf, air and radio static. Call from a user gesture. */
export default function createWeatherAudio(climate = 'shore'): WeatherAudio {
  let context: AudioContext | undefined;
  try {
    context = new AudioContext();
    return build(context, climate);
  } catch {
    void context?.close().catch(() => {});
    return silent;
  }
}
