import { clamp, lerp, TAU } from '../core/math.ts';
import { Rng } from '../core/rng.ts';

/** Every sound in the game, computed sample by sample. Pure functions: rate in, samples out. */
export type Wave = Float32Array;

const buf = (sr: number, secs: number): Wave => new Float32Array(Math.max(1, Math.ceil(sr * secs)));

/** The usual two-pole filters. */
class Biquad {
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  set(kind: 'low' | 'high' | 'band', sr: number, f: number, q = 0.7): this {
    const w = (TAU * clamp(f, 10, sr * 0.47)) / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), a0 = 1 + al;
    if (kind === 'low') {
      this.b1 = (1 - c) / a0;
      this.b0 = this.b2 = this.b1 / 2;
    } else if (kind === 'high') {
      this.b1 = -(1 + c) / a0;
      this.b0 = this.b2 = -this.b1 / 2;
    } else {
      this.b0 = al / a0;
      this.b1 = 0;
      this.b2 = -this.b0;
    }
    this.a1 = (-2 * c) / a0;
    this.a2 = (1 - al) / a0;
    return this;
  }
  run(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}
const filt = (w: Wave, kind: 'low' | 'high' | 'band', sr: number, f: number, q = 0.7): Wave => {
  const b = new Biquad().set(kind, sr, f, q);
  for (let i = 0; i < w.length; i++) w[i] = b.run(w[i]!);
  return w;
};
const peak = (w: Wave): number => {
  let m = 0;
  for (const v of w) m = Math.max(m, Math.abs(v));
  return m;
};
/** Bring to a fixed peak and fade the last bit so nothing clicks. */
export const finish = (w: Wave, sr: number, to = 0.9, tail = 0.02): Wave => {
  const k = to / (peak(w) || 1), n = Math.min(w.length, Math.floor(sr * tail));
  for (let i = 0; i < w.length; i++) w[i]! *= k;
  for (let i = 0; i < n; i++) w[w.length - 1 - i]! *= i / n;
  return w;
};
const mixIn = (to: Wave, from: Wave, at: number, gain = 1): Wave => {
  for (let i = 0; i < from.length && at + i < to.length; i++) to[at + i]! += from[i]! * gain;
  return to;
};
/** Several sounds one after another or on top of each other. */
const stack = (sr: number, secs: number, parts: [wave: Wave, at: number, gain: number][]): Wave => {
  const o = buf(sr, secs);
  for (const [w, at, g] of parts) mixIn(o, w, Math.floor(at * sr), g);
  return o;
};

// Strings -------------------------------------------------------------------

export interface PluckLook {
  secs?: number;
  /** 0 dull, 1 bright. */
  bright?: number;
  /** Where the finger is: near 0 thin and nasal, 0.5 round. */
  pick?: number;
  /** Seconds until it has faded by 60 dB. */
  t60?: number;
  /** Starts this many semitones away and settles. */
  bend?: number;
  seed?: number;
}
/** A plucked string: a burst of noise going round a loop that is exactly one period long. */
export const pluck = (sr: number, f: number, o: PluckLook = {}): Wave => {
  const secs = o.secs ?? 1.8, out = buf(sr, secs), bright = o.bright ?? 0.6, r = new Rng((o.seed ?? 1) * 101 + Math.round(f));
  const damp0 = lerp(0.42, 0.06, bright), period = sr / f - damp0, n = Math.floor(period), frac = period - n, loss = 10 ** ((-3 * (sr / f)) / (sr * (o.t60 ?? 2.2)));
  const line = new Float32Array(n + 2);
  const soft = new Biquad().set('low', sr, lerp(1400, 9000, bright), 0.6);
  for (let i = 0; i < n; i++) line[i] = soft.run(r.range(-1, 1));
  // A pick at one spot silences the overtones that have a node there.
  const gap = Math.max(1, Math.round(n * (o.pick ?? 0.16))), copy = line.slice();
  for (let i = 0; i < n; i++) line[i] = copy[i]! - 0.85 * copy[(i + n - gap) % n]!;
  let p = 0, last = 0, ap = 0, apx = 0;
  const c = (1 - frac) / (1 + frac), body = [new Biquad().set('band', sr, 290, 2.2), new Biquad().set('band', sr, 620, 2.4), new Biquad().set('band', sr, 1480, 1.8)];
  for (let i = 0; i < out.length; i++) {
    const x = line[p]!;
    const low = (1 - damp0) * x + damp0 * last;
    last = x;
    // The all-pass fills in the part of a sample that the loop length can't express.
    const y = c * low + apx - c * ap;
    apx = low;
    ap = y;
    line[p] = y * loss;
    p = (p + 1) % n;
    out[i] = x * 0.8 + body[0]!.run(x) * 0.7 + body[1]!.run(x) * 0.55 + body[2]!.run(x) * 0.3;
  }
  let w = out;
  if (o.bend) {
    // Pressing the string behind the bridge: play it back at a slightly gliding speed.
    w = buf(sr, secs);
    let q = 0;
    for (let i = 0; i < w.length; i++) {
      const j = Math.floor(q), k = q - j;
      w[i] = lerp(out[j] ?? 0, out[j + 1] ?? 0, k);
      q += 2 ** ((o.bend * Math.exp(-i / (sr * 0.07))) / 12);
    }
  }
  for (let i = 0; i < 40; i++) w[i]! *= i / 40;
  return finish(w, sr, 0.9, Math.min(0.3, secs * 0.25));
};
/** Fast repeated plucks on one note, the way a pipa holds a long one. */
export const roll = (sr: number, f: number, secs: number): Wave => {
  const o = buf(sr, secs + 0.5), one = pluck(sr, f, { secs: 0.5, bright: 0.85, pick: 0.1, t60: 0.7, seed: 3 }), step = 0.072;
  for (let k = 0; k * step < secs; k++) mixIn(o, one, Math.floor(k * step * sr), 0.55 + 0.25 * Math.sin((k * step) / secs * Math.PI) + (k % 2 ? 0 : 0.08));
  return finish(o, sr, 0.85, 0.3);
};

// Wind and bow --------------------------------------------------------------

const swell = (t: number, secs: number, a: number, r: number): number => Math.min(1, t / a) * Math.min(1, Math.max(0, (secs - t) / r));

/** Bamboo flute. `low` is the soft vertical one. */
export const flute = (sr: number, f: number, secs: number, low = false): Wave => {
  const o = buf(sr, secs + 0.06), r = new Rng(Math.round(f * 7)), amps = low ? [1, 0.3, 0.16, 0.04] : [1, 0.62, 0.42, 0.16, 0.1, 0.05], breath = new Biquad().set('band', sr, f * 2.02, 1.6), air = new Biquad().set('high', sr, 2600, 0.7);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / sr, vib = Math.sin(TAU * 5.1 * t) * 0.0065 * clamp((t - 0.16) * 3.5, 0, 1), scoop = -0.035 * Math.exp(-t / 0.03);
    ph += (f * (1 + vib + scoop)) / sr;
    let s = 0;
    for (let h = 0; h < amps.length; h++) if (f * (h + 1) < sr * 0.45) s += amps[h]! * Math.sin(TAU * ph * (h + 1) + h);
    const n = r.range(-1, 1), env = swell(t, secs + 0.05, low ? 0.09 : 0.045, low ? 0.16 : 0.09), chiff = Math.exp(-t / 0.035);
    // The paper membrane of a dizi buzzes along.
    const buzz = low ? s : Math.tanh(s * 1.5) * 0.85;
    o[i] = env * (buzz * (1 + vib * 14) + breath.run(n) * (0.5 + chiff * 1.6) + air.run(n) * (low ? 0.02 : 0.035));
  }
  return finish(o, sr, 0.85, 0.02);
};

/** Two-string fiddle. Slides in from `from`. */
export const erhu = (sr: number, f: number, secs: number, from = f): Wave => {
  const o = buf(sr, secs + 0.08), r = new Rng(Math.round(f * 3)), res = [new Biquad().set('band', sr, 620, 1.5), new Biquad().set('band', sr, 1250, 2.2), new Biquad().set('band', sr, 2700, 2.4)], bow = new Biquad().set('band', sr, 3400, 1.2);
  let ph = 0;
  const top = Math.min(18, Math.floor((sr * 0.42) / f));
  for (let i = 0; i < o.length; i++) {
    const t = i / sr, vib = Math.sin(TAU * 5.9 * t) * 0.0105 * clamp((t - 0.2) * 3, 0, 1);
    ph += (lerp(f, from, Math.exp(-t / 0.045)) * (1 + vib)) / sr;
    let s = 0;
    for (let h = 1; h <= top; h++) s += Math.sin(TAU * ph * h) / (h ** 1.05);
    s = s * 0.32 + res[0]!.run(s) * 0.7 + res[1]!.run(s) * 0.85 + res[2]!.run(s) * 0.4;
    o[i] = swell(t, secs + 0.07, 0.1, 0.13) * (s + bow.run(r.range(-1, 1)) * 0.11);
  }
  return finish(o, sr, 0.8, 0.02);
};

// Skins, wood, metal --------------------------------------------------------

export const drum = (sr: number, f: number, secs: number, click = 0.4, seed = 1): Wave => {
  const o = buf(sr, secs), r = new Rng(seed * 31), lp = new Biquad().set('low', sr, 2600, 0.7), parts = [[1, 1, 1], [1.59, 0.5, 0.6], [2.14, 0.32, 0.45], [2.65, 0.2, 0.35]] as const, ph = parts.map(() => 0);
  for (let i = 0; i < o.length; i++) {
    const t = i / sr, bend = 1 + 0.55 * Math.exp(-t / 0.028);
    let s = 0;
    parts.forEach(([m, a, d], k) => {
      ph[k]! += (f * m * bend) / sr;
      s += a * Math.sin(TAU * ph[k]!) * Math.exp((-t * 5.2) / (secs * d));
    });
    o[i] = Math.tanh(s * 1.25) + lp.run(r.range(-1, 1)) * click * Math.exp(-t / 0.012);
  }
  return finish(o, sr, 0.95);
};
export const rim = (sr: number): Wave => {
  const o = buf(sr, 0.09), r = new Rng(5);
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    o[i] = (Math.sin(TAU * 1650 * t) * 0.6 + Math.sin(TAU * 2410 * t) * 0.4) * Math.exp(-t / 0.012) + r.range(-1, 1) * 0.35 * Math.exp(-t / 0.004);
  }
  return finish(o, sr, 0.8);
};
/** The watchman's clapper. */
export const clapper = (sr: number, f = 940): Wave => {
  const o = buf(sr, 0.22), r = new Rng(9);
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    o[i] = Math.sin(TAU * f * t) * Math.exp(-t / 0.032) + 0.5 * Math.sin(TAU * f * 2.63 * t) * Math.exp(-t / 0.014) + 0.24 * Math.sin(TAU * f * 4.1 * t) * Math.exp(-t / 0.007) + r.range(-1, 1) * 0.3 * Math.exp(-t / 0.002);
  }
  return finish(o, sr, 0.85);
};
/** Struck bronze. `glide` in semitones: big opera gongs fall, small ones rise. */
export const gong = (sr: number, f: number, secs: number, glide = 0, bright = 0.5, seed = 1): Wave => {
  const o = buf(sr, secs), r = new Rng(seed * 57), n = 26;
  const parts = Array.from({ length: n }, (_, k) => {
    const m = k === 0 ? 1 : k < 5 ? [1, 1.48, 1.93, 2.52, 2.97][k]! : 2.6 + k * r.range(0.32, 0.52);
    return { m, a: (k === 0 ? 1 : 0.75 / (1 + k * lerp(0.5, 0.16, bright))) * r.range(0.6, 1), d: secs * (k === 0 ? 0.42 : lerp(0.34, 0.07, k / n)) * r.range(0.8, 1.2), late: k * 0.0035 * secs, ph: r.range(0, TAU), w: r.range(0.4, 2.4) };
  });
  // Each partial is a turning pointer; pitch and loudness are only worked out every 32 samples.
  const step = 32;
  for (const p of parts) {
    if (f * p.m > sr * 0.45) continue;
    let x = Math.cos(p.ph), y = Math.sin(p.ph), amp = 0;
    for (let i = 0; i < o.length; i += step) {
      const t = (i + step) / sr, w = (TAU * f * p.m * 2 ** ((glide * (1 - Math.exp(-t / 0.16))) / 12)) / sr, c = Math.cos(w), q = Math.sin(w);
      // High partials bloom a moment after the strike.
      const to = p.a * Math.exp(-t / p.d) * (1 - Math.exp(-t / (0.0015 + p.late))) * (1 + 0.16 * Math.sin(TAU * p.w * t)), up = (to - amp) / step;
      for (let k = i; k < i + step && k < o.length; k++) {
        const nx = x * c - y * q;
        y = x * q + y * c;
        x = nx;
        amp += up;
        o[k]! += amp * y;
      }
      const g = 1.5 - 0.5 * (x * x + y * y);
      x *= g;
      y *= g;
    }
  }
  return finish(o, sr, 0.9, 0.2);
};
export const cymbal = (sr: number, secs: number, seed = 1): Wave => {
  const o = buf(sr, secs), r = new Rng(seed * 77), fs = Array.from({ length: 14 }, () => r.range(2100, 9200));
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    let s = r.range(-1, 1) * 1.1;
    for (const f of fs) s += Math.sign(Math.sin(TAU * f * t)) * 0.16;
    o[i] = s * (Math.exp(-t / (secs * 0.24)) + 0.6 * Math.exp(-t / 0.012));
  }
  return finish(filt(filt(o, 'high', sr, 3200, 0.7), 'low', sr, 11500, 0.7), sr, 0.8);
};
export const bell = (sr: number, f: number, secs: number, soft = false): Wave => {
  const o = buf(sr, secs), parts = soft ? [[1, 1, 1], [2.01, 0.22, 0.6], [3.9, 0.08, 0.3]] : [[1, 1, 1], [2.76, 0.48, 0.52], [5.4, 0.26, 0.28], [8.93, 0.12, 0.14]];
  for (const [m, a, d] of parts as [number, number, number][]) if (f * m < sr * 0.45) for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    o[i]! += a * Math.sin(TAU * f * m * t) * Math.exp((-t * 5) / (secs * d));
  }
  for (let i = 0; i < 60; i++) o[i]! *= i / 60;
  return finish(o, sr, 0.85);
};

// Air, powder and beasts ----------------------------------------------------

/** Noise through a band that moves from `a` to `b` Hz. */
export const whoosh = (sr: number, secs: number, a: number, b: number, q = 1.2, shape = 0.35, seed = 1): Wave => {
  const o = buf(sr, secs), r = new Rng(seed * 13), f = new Biquad();
  for (let i = 0; i < o.length; i++) {
    const t = i / o.length;
    if (i % 32 === 0) f.set('band', sr, a * (b / a) ** t, q);
    o[i] = f.run(r.range(-1, 1)) * (t < shape ? (t / shape) ** 1.6 : ((1 - t) / (1 - shape)) ** 1.5);
  }
  return finish(o, sr, 0.8);
};
export const boom = (sr: number, size: number, seed = 1): Wave => {
  const secs = 0.35 + size * 0.75, o = buf(sr, secs), r = new Rng(seed * 17 + 3), lp = new Biquad(), crack = new Biquad().set('high', sr, 1800, 0.7);
  let ph = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    if (i % 32 === 0) lp.set('low', sr, 220 + 5200 * Math.exp(-t / (0.035 + size * 0.03)), 0.7);
    ph += (lerp(34, 118, Math.exp(-t / (0.05 + size * 0.05))) * (1.3 - size * 0.3)) / sr;
    const n = r.range(-1, 1);
    o[i] = Math.tanh(lp.run(n) * 2.4 * Math.exp(-t / (secs * 0.24)) + Math.sin(TAU * ph) * 1.1 * Math.exp(-t / (secs * 0.32)) + crack.run(n) * 0.9 * Math.exp(-t / 0.006));
  }
  return finish(o, sr, 0.95);
};
/** One small firecracker. */
export const pop = (sr: number, seed: number): Wave => {
  const o = buf(sr, 0.16), r = new Rng(seed * 991), bp = new Biquad().set('band', sr, r.range(1100, 2600), 0.7), f = r.range(150, 260);
  for (let i = 0; i < o.length; i++) {
    const t = i / sr, n = r.range(-1, 1);
    o[i] = Math.tanh(bp.run(n) * 5 * Math.exp(-t / 0.018) + n * 1.2 * Math.exp(-t / 0.0022) + Math.sin(TAU * f * t * (1 + Math.exp(-t / 0.01))) * 0.7 * Math.exp(-t / 0.03));
  }
  return finish(o, sr, 0.9);
};
export const thunder = (sr: number, secs: number, seed = 1): Wave => {
  const o = buf(sr, secs), r = new Rng(seed * 41), lp = new Biquad(), hits = Array.from({ length: 7 }, (_, i) => (i ? r.range(0.02, secs * 0.6) : 0));
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    if (i % 32 === 0) lp.set('low', sr, 130 + 3600 * Math.exp(-t / 0.09), 0.6);
    let e = 0;
    hits.forEach((h, k) => {
      if (t >= h) e += (k ? 0.45 : 1.4) * Math.exp(-(t - h) / (k ? 0.16 : 0.24));
    });
    o[i] = Math.tanh(lp.run(r.range(-1, 1)) * e * 3);
  }
  return finish(o, sr, 0.9, 0.2);
};
/** A voice: pulses through a throat. */
const throat = (sr: number, secs: number, pitch: (t: number) => number, loud: (t: number) => number, formants: readonly (readonly [number, number, number])[], rough: number, air: number, seed: number): Wave => {
  const o = buf(sr, secs), r = new Rng(seed * 71), fs = formants.map(([f, q]) => new Biquad().set('band', sr, f, q));
  let ph = 0, jit = 0;
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    if (i % 160 === 0) jit = r.range(-1, 1) * rough;
    ph += (pitch(t) * (1 + jit)) / sr;
    const k = ph % 1, src = (1 - k) ** 3 * 2 - 0.5 + r.range(-1, 1) * air;
    let s = src * 0.1;
    fs.forEach((f, j) => {
      s += f.run(src) * formants[j]![2];
    });
    o[i] = Math.tanh(s * 2.2) * loud(t);
  }
  return o;
};
export const roar = (sr: number, f: number, secs: number, seed = 1): Wave => finish(throat(sr, secs, (t) => f * (1 + 0.5 * Math.sin((Math.PI * t) / secs)) * (1 + 0.1 * Math.sin(TAU * 23 * t)), (t) => swell(t, secs, 0.09, secs * 0.55), [[f * 5, 1.6, 1.2], [f * 11, 2, 0.8], [f * 24, 2, 0.35]], 0.16, 0.5, seed), sr, 0.95);
/** A small creature giving up. */
export const squeak = (sr: number, f: number, secs: number, seed = 1): Wave => finish(throat(sr, secs, (t) => f * (1.25 - 0.7 * (t / secs)), (t) => swell(t, secs, 0.012, secs * 0.7), [[f * 2.4, 2, 1], [f * 5, 2.4, 0.6]], 0.06, 0.25, seed), sr, 0.8);
/** Morning. */
export const rooster = (sr: number): Wave => {
  const call: [at: number, len: number, a: number, b: number][] = [[0, 0.17, 520, 640], [0.23, 0.13, 640, 690], [0.4, 0.3, 700, 880], [0.72, 1.15, 860, 480]], o = buf(sr, 2.1);
  for (const [at, len, a, b] of call) {
    const long = len > 0.8;
    mixIn(o, throat(sr, len, (t) => {
      const k = t / len;
      return long ? (k < 0.18 ? lerp(a, a * 1.08, k / 0.18) : lerp(a * 1.08, b, ((k - 0.18) / 0.82) ** 1.7)) : lerp(a, b, k);
    }, (t) => swell(t, len, 0.02, long ? 0.4 : 0.04) * (1 + 0.25 * Math.sin(TAU * 62 * t)), [[1150, 2.6, 1.2], [2350, 3, 1], [3600, 3, 0.4]], 0.02, 0.12, 4), Math.floor(at * sr), 1);
  }
  return finish(o, sr, 0.8);
};
export const coins = (sr: number, n: number, seed = 1): Wave => {
  const r = new Rng(seed * 19), parts: [Wave, number, number][] = [];
  for (let i = 0; i < n; i++) parts.push([bell(sr, r.range(2300, 3400), 0.24), i * r.range(0.035, 0.06), r.range(0.5, 1)]);
  return finish(stack(sr, 0.3 + n * 0.06, parts), sr, 0.7);
};
export const paper = (sr: number, up: boolean, seed = 1): Wave => {
  const w = whoosh(sr, 0.13, up ? 1500 : 4200, up ? 5200 : 1700, 0.8, 0.2, seed), r = new Rng(seed);
  for (let i = 0; i < w.length; i++) if (r.next() < 0.004) for (let k = 0; k < 30 && i + k < w.length; k++) w[i + k]! += r.range(-1, 1) * 0.5 * (1 - k / 30);
  return finish(w, sr, 0.6);
};
/** Notes in a row, for good news. */
export const run = (sr: number, fs: readonly number[], step: number, secs: number, kind: 'bell' | 'pluck' = 'bell'): Wave => finish(stack(sr, fs.length * step + secs, fs.map((f, i) => [kind === 'bell' ? bell(sr, f, secs) : pluck(sr, f, { secs, bright: 0.7, t60: secs }), i * step, 0.8 + i * 0.06])), sr, 0.85);
export const layer = (sr: number, secs: number, parts: [Wave, number, number][], to = 0.9): Wave => finish(stack(sr, secs, parts), sr, to);
/** The hall everything sounds in: a tail of noise, darker as it fades. */
export const hall = (sr: number, secs: number, seed: number): Wave => {
  const o = buf(sr, secs), r = new Rng(seed), lp = new Biquad();
  for (let i = 0; i < o.length; i++) {
    const t = i / sr;
    if (i % 64 === 0) lp.set('low', sr, 900 + 6200 * Math.exp(-t / (secs * 0.22)), 0.6);
    o[i] = lp.run(r.range(-1, 1)) * Math.exp((-t * 5.4) / secs) * (t < 0.012 ? t / 0.012 : 1);
  }
  return o;
};
