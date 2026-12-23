import type { CameraRig } from './camera.ts';
import { F, type Fx } from './fx.ts';

type RGB = [number, number, number];
type Kind = 'ball' | 'willow' | 'ring' | 'palm' | 'flower' | 'word';
interface Shell {
  k: Kind;
  x: number;
  y: number;
  z: number;
  t: number;
  up: number;
  /** Height in the last picture. */
  was: number;
  size: number;
  c: RGB;
  d: RGB;
  ch: string;
}

const RED: RGB = [2.9, 0.42, 0.2], GOLD: RGB = [3, 1.9, 0.6], JADE: RGB = [0.6, 2.7, 1.7], VIOLET: RGB = [1.8, 1, 3.1], PINK: RGB = [3, 0.95, 1.8], ICE: RGB = [0.9, 1.8, 3.2];
const COLORS: readonly RGB[] = [RED, GOLD, JADE, VIOLET, PINK, ICE];
/** What the sparks write. The font script reads this line. */
const MARKS = '新年快乐';

/** Points spread evenly over the strokes of a brush character, -1..1. */
const dots = (ch: string, want: number): [number, number][] => {
  const S = 72, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.font = `${S * 0.94}px "Vigil Brush", "Ma Shan Zheng", "Kaiti SC", STKaiti, KaiTi, serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(ch, S / 2, S / 2 + 3);
  const d = g.getImageData(0, 0, S, S).data, all: [number, number][] = [], out: [number, number][] = [];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (d[(y * S + x) * 4 + 3]! > 120) all.push([(x / S) * 2 - 1, 1 - (y / S) * 2]);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  const gap = Math.sqrt(all.length / Math.max(1, want)) * (1.55 / S);
  for (const p of all) if (out.length < want && !out.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < gap)) out.push(p);
  return out;
};

/** Fireworks over the summit when the last night is won. Some of them can write. */
export class Party {
  t = 0;
  private shells: Shell[] = [];
  private next = 0.7;
  private word = 0;
  private done = false;
  private fx: Fx;
  private rig: CameraRig;
  private light: (x: number, z: number, r: number, c: RGB, p: number, life: number) => void;
  /** Tells the sound that something went up or burst. */
  private ear: (k: 'rise' | 'burst' | 'word', x: number) => void;
  /** Nothing new goes up. */
  over = false;

  constructor(fx: Fx, rig: CameraRig, light: Party['light'], ear: Party['ear']) {
    this.fx = fx;
    this.rig = rig;
    this.light = light;
    this.ear = ear;
    void document.fonts?.load('40px "Vigil Brush"', MARKS);
  }

  /** Up from behind the land to a spot on the screen (0..1 from the left and the top). */
  private launch(k: Kind, sx: number, sy: number, far: number, size: number, c: RGB, d: RGB, ch = ''): void {
    const [x, y, z] = this.rig.at(sx * innerWidth, sy * innerHeight, far);
    this.shells.push({ k, x, y, z, t: 0, was: -3, up: 0.75 + Math.random() * 0.35, size, c, d, ch });
    this.ear('rise', x);
  }

  update(dt: number): void {
    const R = Math.random, tall = innerWidth < innerHeight * 0.92;
    this.t += dt;
    // Four characters, one after the other, then everything that is left in the boxes.
    const words = [...MARKS];
    if (!this.over && this.word < words.length && this.t > 3.4 + this.word * 1.05) {
      const i = this.word++;
      if (tall) this.launch('word', i % 2 ? 0.72 : 0.28, i < 2 ? 0.13 : 0.31, 54, 4.6, i % 2 ? GOLD : RED, GOLD, words[i]!);
      else this.launch('word', 0.17 + i * 0.22, 0.25 + (i % 2 ? 0.05 : 0), 54, 4.4, i % 2 ? GOLD : RED, GOLD, words[i]!);
      this.next = Math.max(this.next, this.t + 0.5);
    }
    if (!this.over && this.t > this.next) {
      const wild = this.t > 8.2 && this.t < 12, writing = this.t > 3.2 && this.t < 7.8, q = R();
      const c = COLORS[Math.floor(R() * COLORS.length)]!, d = COLORS[Math.floor(R() * COLORS.length)]!;
      this.next = this.t + (wild ? 0.16 + R() * 0.16 : writing ? 0.9 + R() * 0.6 : 0.42 + R() * 0.5);
      const k: Kind = q < 0.36 ? 'ball' : q < 0.54 ? 'willow' : q < 0.7 ? 'ring' : q < 0.84 ? 'flower' : 'palm';
      this.launch(k, 0.08 + R() * 0.84, writing ? 0.44 + R() * 0.08 : 0.1 + R() * (tall ? 0.34 : 0.3), 54 + R() * 16, writing ? 2.6 + R() : 4.8 + R() * 2.6, c, d);
    }
    // The last box: all of them at once.
    if (!this.over && !this.done && this.t > 12.6) {
      this.done = true;
      this.next = this.t + 1.6;
      for (let i = 0; i < 7; i++) this.launch(i % 2 ? 'ball' : 'willow', 0.08 + i * 0.14, (tall ? 0.16 : 0.2) + (i % 2) * 0.13 + R() * 0.05, 56 + R() * 8, 6 + R() * 1.6, COLORS[i % COLORS.length]!, GOLD);
    }
    this.shells = this.shells.filter((s) => {
      s.t += dt;
      const u = Math.min(1, s.t / s.up), y = s.y - (1 - u) ** 2 * (s.y + 3), sway = Math.sin(s.t * 13 + s.x) * 0.1;
      const way = Math.max(0, y - s.was), steps = Math.min(14, Math.ceil(way / 0.22));
      for (let i = 0; i < steps; i++) {
        const q = i / steps, fade = 1 - u * 0.6;
        this.fx.add({ x: s.x + sway + (R() - 0.5) * 0.12, y: y - way * q + (R() - 0.5) * 0.1, z: s.z, vx: (R() - 0.5) * 0.5, vy: -0.7, s: 0.17 * fade, s1: 0.02, life: 0.35 + R() * 0.45, r: 2.6, g: 1.5, b: 0.55, add: 1, f: F.glow });
      }
      this.fx.now({ x: s.x + sway, y, z: s.z, s: 0.34, r: 3, g: 2.3, b: 1.3, add: 1, f: F.glow });
      s.was = y;
      if (u < 1) return true;
      this.burst(s);
      return false;
    });
  }

  private burst(s: Shell): void {
    const { fx } = this, R = Math.random, { x, y, z, c, d } = s, e = this.rig.cam.matrixWorld.elements;
    fx.add({ x, y, z, s: s.size * 1.2, s1: s.size * 2.4, life: 0.34, r: c[0] * 0.3, g: c[1] * 0.3, b: c[2] * 0.3, a: 0.55, add: 1, f: F.glow });
    fx.add({ x, y, z, s: s.size * 0.42, s1: 0.1, life: 0.2, r: 3, g: 2.8, b: 2.4, add: 1, f: F.glow });
    this.light(x * 0.8, Math.max(-11, z * 0.5), 26, [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4], 0.55, 0.9);
    this.ear(s.k === 'word' ? 'word' : 'burst', x);
    if (s.k === 'word') {
      // Each spark is thrown just hard enough to stop where the brush would have been.
      const drag = 4.2;
      for (const [px, py] of dots(s.ch, fx.amount < 0.7 ? 130 : 230)) {
        const w = s.size * drag, a = px * w, b = py * w;
        fx.add({ x, y, z, vx: e[0]! * a + e[4]! * b, vy: e[1]! * a + e[5]! * b, vz: e[2]! * a + e[6]! * b, drag, grav: 0.5, s: 0.27, s1: 0.1, life: 2.7 + R() * 0.8, r: c[0], g: c[1], b: c[2], add: 1, f: F.glow });
      }
      this.ball(s, 60, s.size * 4.2, d, 1, 2.6, 1.4, 0.13);
      return;
    }
    if (s.k === 'ball') {
      this.ball(s, 130, s.size * 2.5, c, 1.9, 2.3, 1.2, 0.2, true);
      this.ball(s, 60, s.size * 1.25, d, 1.6, 2.3, 1, 0.18, true);
      // Crackling at the end.
      fx.many(38, () => {
        const a = R() * 6.283, h = R() * 2 - 1, q = Math.sqrt(1 - h * h), w = s.size * (0.4 + R() * 0.75);
        return { x: x + Math.cos(a) * q * w, y: y + h * w - 0.7, z: z + Math.sin(a) * q * w, vy: -0.8, s: 0.55, s1: 0, life: 0.3 + R() * 0.25, wait: 1.1 + R() * 0.8, r: 2.8, g: 2.4, b: 1.7, add: 1, f: F.star, rot: R() * 3 };
      });
    } else if (s.k === 'willow') this.arms(s, 44, 12, s.size * 2.1, 1.5, 2.1, 0.24, 1.5);
    else if (s.k === 'palm') this.arms(s, 15, 16, s.size * 2.7, 1.9, 1.6, 0.42, 0.75);
    else if (s.k === 'ring') {
      const tilt = (R() - 0.5) * 1.4, ct = Math.cos(tilt), st = Math.sin(tilt);
      fx.many(64, (_r, i) => {
        const a = (i / 64) * 6.283, v = s.size * 2.7, a0 = Math.cos(a) * v, b0 = Math.sin(a) * v;
        return { x, y, z, vx: a0 * ct - b0 * 0.42 * st, vy: a0 * st + b0 * 0.42 * ct, vz: b0 * 0.9, drag: 2.3, grav: 0.8, s: 0.34, s1: 0.1, life: 1.9, r: c[0], g: c[1], b: c[2], add: 1, f: F.glow };
      });
      this.ball(s, 70, s.size * 1.35, d, 1.6, 2.3, 1, 0.18, true);
    } else {
      // Flowers: every star of the first ball opens into a small one of its own.
      const n = 14, drag = 2.2, open = 0.72, k = (1 - Math.exp(-drag * open)) / drag;
      this.ball(s, 44, s.size * 1.1, c, 1.2, 2.3, 1, 0.18, true);
      for (let i = 0; i < n; i++) {
        const h = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, q = Math.sqrt(1 - h * h), v = s.size * 2.4, col = i % 2 ? c : d;
        const vx = Math.cos(a) * q * v, vy = h * v, vz = Math.sin(a) * q * v;
        fx.add({ x, y, z, vx, vy, vz, drag, s: 0.42, s1: 0.3, life: open + 0.25, r: 2.6, g: 2, b: 1.2, add: 1, f: F.glow });
        this.ball({ ...s, x: x + vx * k, y: y + vy * k, z: z + vz * k }, 26, s.size * 0.95, col, 1.15, 2.6, 1.2, 0.15, false, open);
      }
    }
  }

  /** Sparks spread evenly over a sphere. With `heads`, each one also carries a bright dot. */
  private ball(o: { x: number; y: number; z: number }, n: number, v: number, c: RGB, life: number, drag: number, grav: number, size: number, heads = false, wait = 0): void {
    const R = Math.random, { x, y, z } = o, m = Math.max(1, Math.round(n * this.fx.amount));
    for (let i = 0; i < m; i++) {
      const h = 1 - (2 * (i + 0.5)) / m, a = i * 2.39996 + R() * 0.2, q = Math.sqrt(1 - h * h), w = v * (0.93 + R() * 0.14), last = life * (0.8 + R() * 0.4);
      const p = { x, y, z, vx: Math.cos(a) * q * w, vy: h * w, vz: Math.sin(a) * q * w, drag, grav, wait, r: c[0], g: c[1], b: c[2], add: 1 };
      this.fx.add({ ...p, s: size, s1: size * 0.4, long: 0.11, life: last, f: F.spark });
      if (heads) this.fx.add({ ...p, s: size * 1.35, s1: size * 0.5, life: last, f: F.glow });
    }
  }
  /** Long arms that leave gold hanging in the air behind them. */
  private arms(s: Shell, n: number, dots: number, v: number, drag: number, grav: number, size: number, hang: number): void {
    const R = Math.random, { fx } = this, end = grav / drag;
    fx.many(n, (_r, i) => {
      const h = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + R() * 0.2, q = Math.sqrt(1 - h * h), w = v * (0.9 + R() * 0.2), vx = Math.cos(a) * q * w, vy = h * w + 0.6, vz = Math.sin(a) * q * w;
      for (let j = 1; j <= dots; j++) {
        // Where the head is at that moment.
        const t = (j / dots) ** 1.35 * 1.9, k = (1 - Math.exp(-drag * t)) / drag;
        fx.add({ x: s.x + vx * k, y: s.y + (vy + end) * k - end * t, z: s.z + vz * k, vy: -0.25, grav: 0.3, s: size * (1.1 - (j / dots) * 0.45), s1: 0.03, life: hang * (0.7 + R() * 0.7), wait: t, r: 2.7, g: 1.6 - (j / dots) * 0.35, b: 0.55 - (j / dots) * 0.3, add: 1, f: F.glow });
      }
      return { x: s.x, y: s.y, z: s.z, vx, vy, vz, drag, grav, s: size * 1.2, s1: size * 0.4, life: 2.1, r: 3, g: 2.2, b: 1.1, add: 1, f: F.glow };
    });
  }
}
