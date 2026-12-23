import { clamp, fbm, lerp, noise2, TAU } from '../core/math.ts';
import { Rng } from '../core/rng.ts';

/** Size of the painted scroll in its own units. */
export const PAPER = { w: 2640, h: 1100 };

type G = CanvasRenderingContext2D;
const GOLD = '#f0c46a';
const mix = (a: string, b: string, k: number): string => {
  const p = (s: string, i: number): number => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2].map((i) => Math.round(lerp(p(a, i), p(b, i), k)).toString(16).padStart(2, '0')).join('')}`;
};
const veil = (c: string, a: number): string => `${c}${Math.round(clamp(a, 0, 1) * 255).toString(16).padStart(2, '0')}`;

interface PeakLook {
  top: string;
  mid: string;
  foot: string;
  /** Strength of the gold lines. */
  line?: number;
  rough?: number;
  /** How pointed: 1 is a soft hill, 2 a needle. */
  sharp?: number;
  snow?: number;
  seed: number;
}

/** Draw on a spare sheet, rub out the foot, and lay the result on the page. */
let spare: HTMLCanvasElement | null = null;
const fading = (g: G, x0: number, y0: number, x1: number, y1: number, from: number, draw: (g: G) => void): void => {
  const k = g.getTransform().a, w = Math.ceil((x1 - x0) * k), h = Math.ceil((y1 - y0) * k);
  spare ??= document.createElement('canvas');
  spare.width = w;
  spare.height = h;
  const t = spare.getContext('2d')!;
  t.scale(k, k);
  t.translate(-x0, -y0);
  draw(t);
  t.globalCompositeOperation = 'destination-out';
  const f = t.createLinearGradient(0, from, 0, y1);
  f.addColorStop(0, 'rgba(0,0,0,0)');
  f.addColorStop(0.55, 'rgba(0,0,0,.6)');
  f.addColorStop(0.95, 'rgba(0,0,0,1)');
  t.fillStyle = f;
  t.fillRect(x0, from, x1 - x0, y1 - from);
  g.drawImage(spare, 0, 0, w, h, x0, y0, w / k, h / k);
};

/** One mountain in the old blue-and-green manner: colour laid on thick at the top, thinning to mist, with gold contour lines. */
const peak = (page: G, x: number, base: number, w: number, h: number, o: PeakLook): void => fading(page, x - w * 0.56, base - h * 1.5, x + w * 0.56, base + 40, base - h * 0.42, (g) => {
  const r = new Rng(o.seed * 7919 + 13), n = 64, rough = o.rough ?? 0.07, sharp = o.sharp ?? 1.25, xs: number[] = [], ys: number[] = [];
  const bumps = Array.from({ length: 3 }, () => ({ t: r.range(-0.7, 0.7), a: r.range(0.08, 0.22), s: r.range(0.1, 0.2) })), lean = r.range(-0.14, 0.14);
  for (let i = 0; i <= n; i++) {
    const t = (i / n) * 2 - 1, q = Math.max(0, 1 - Math.abs(t - lean * (1 - t * t)) ** 1.35) ** sharp;
    let y = q;
    for (const b of bumps) y += b.a * Math.exp(-(((t - b.t) / b.s) ** 2)) * (1 - Math.abs(t)) ** 0.6;
    y += (fbm(i * 0.21 + o.seed * 3.1, o.seed, 3) - 0.5) * rough * 2.4 * (1 - t * t);
    xs.push(x + t * w * 0.5);
    ys.push(base - h * Math.max(0, y));
  }
  const top = Math.min(...ys), path = new Path2D();
  path.moveTo(xs[0]!, base + 40);
  xs.forEach((px, i) => path.lineTo(px, ys[i]!));
  path.lineTo(xs[n]!, base + 40);
  const f = g.createLinearGradient(0, top, 0, base + 20);
  f.addColorStop(0, o.top);
  f.addColorStop(0.36, o.mid);
  f.addColorStop(0.78, o.foot);
  f.addColorStop(1, veil(o.foot, 0));
  g.save();
  g.fillStyle = f;
  g.fill(path);
  g.clip(path);
  // The lit side.
  const side = g.createLinearGradient(x - w * 0.5, 0, x + w * 0.5, 0);
  side.addColorStop(0, 'rgba(6,10,34,.42)');
  side.addColorStop(0.5, 'rgba(6,10,34,0)');
  side.addColorStop(1, 'rgba(255,226,160,.13)');
  g.fillStyle = side;
  g.fillRect(x - w, top - 10, w * 2, h * 1.6);
  if (o.snow) {
    const s = g.createLinearGradient(0, top, 0, top + h * o.snow);
    s.addColorStop(0, 'rgba(244,248,255,.96)');
    s.addColorStop(0.55, 'rgba(206,222,250,.7)');
    s.addColorStop(1, 'rgba(180,204,246,0)');
    g.fillStyle = s;
    g.fillRect(x - w, top - 10, w * 2, h);
  }
  // Folds: lines that leave the ridge and run down with it.
  const line = o.line ?? 0.5;
  g.lineCap = 'round';
  const folds = Math.round(6 + w / 26);
  for (let k = 0; k < folds; k++) {
    const i0 = Math.floor(r.range(0.14, 0.86) * n), side2 = Math.sign(xs[i0]! - x) || 1, len = r.range(0.25, 0.72) * h * (1 - Math.abs((i0 / n) * 2 - 1) * 0.6);
    let px = xs[i0]!, py = ys[i0]! + r.range(0, h * 0.12);
    g.beginPath();
    g.moveTo(px, py);
    for (let q = 0; q < 12; q++) {
      py += len / 12;
      px += side2 * (w * 0.017 * (1 + q * 0.12)) + (noise2(q * 0.7 + k * 9, o.seed) - 0.5) * w * 0.035;
      g.lineTo(px, py);
    }
    g.strokeStyle = r.chance(0.55) ? veil(GOLD, 0.3 * line) : `rgba(8,14,46,${0.4 * line})`;
    g.lineWidth = r.range(1, 2.6);
    g.stroke();
  }
  // Moss dots.
  for (let k = 0; k < folds * 4; k++) {
    const i0 = Math.floor(r.range(0.08, 0.92) * n), py = ys[i0]! + r.range(2, h * 0.42);
    g.fillStyle = o.snow ? `rgba(26,44,96,${0.35 * line})` : `rgba(10,34,42,${0.5 * line})`;
    g.beginPath();
    g.ellipse(xs[i0]! + r.range(-6, 6), py, r.range(1.5, 4), r.range(1, 2.4), 0, 0, TAU);
    g.fill();
  }
  g.restore();
  // Contour, brightest at the top.
  const c = g.createLinearGradient(0, top, 0, base);
  c.addColorStop(0, veil(o.snow ? '#fff3cf' : GOLD, 0.95 * line + 0.1));
  c.addColorStop(0.6, veil(GOLD, 0.45 * line));
  c.addColorStop(1, veil(GOLD, 0));
  g.strokeStyle = c;
  g.lineWidth = 2.2;
  g.lineJoin = 'round';
  g.beginPath();
  xs.forEach((px, i) => (i ? g.lineTo(px, ys[i]!) : g.moveTo(px, ys[i]!)));
  g.stroke();
});

/** A bank of mist across the page. */
const mist = (g: G, x: number, y: number, w: number, h: number, c: string, a: number): void => {
  g.save();
  g.translate(x, y);
  g.scale(1, h / w);
  const f = g.createRadialGradient(0, 0, 0, 0, 0, w);
  for (let i = 0; i <= 10; i++) f.addColorStop(i / 10, veil(c, a * (0.5 + 0.5 * Math.cos((i / 10) * Math.PI)) ** 1.35));
  g.fillStyle = f;
  g.fillRect(-w, -w, w * 2, w * 2);
  g.restore();
};

/** A lucky cloud: a row of curls with a long tail, drawn in gold line over a pale fill. */
const cloud = (g: G, x: number, y: number, s: number, dir: 1 | -1, a = 0.85): void => {
  g.save();
  g.translate(x, y);
  g.scale(s * dir, s);
  const body = new Path2D('M-150 22C-96 22-86 8-66 8C-66-18-32-26-18-8C-8-40 40-40 46-6C62-22 92-10 88 12C108 6 122 20 112 32C60 42-60 40-150 22Z');
  const f = g.createLinearGradient(0, -36, 0, 40);
  f.addColorStop(0, `rgba(94,120,196,${0.85 * a})`);
  f.addColorStop(1, `rgba(30,42,98,${0.35 * a})`);
  g.fillStyle = f;
  g.fill(body);
  g.strokeStyle = veil(GOLD, 0.9 * a);
  g.lineWidth = 2;
  g.stroke(body);
  g.lineWidth = 1.6;
  const curl = (cx: number, cy: number, r: number, from: number): void => {
    g.beginPath();
    for (let k = 0; k <= 26; k++) {
      const t = k / 26, q = from + t * TAU * 1.25, rr = r * (1 - t * 0.82);
      const px = cx + Math.cos(q) * rr, py = cy + Math.sin(q) * rr;
      if (k) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.stroke();
  };
  curl(-40, 4, 16, Math.PI);
  curl(16, -8, 21, Math.PI);
  curl(72, 8, 14, Math.PI);
  g.restore();
};

const house = (g: G, x: number, y: number, s: number, lit = true, wall = '#e8dcc4'): void => {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = wall;
  g.fillRect(-17, -16, 34, 16);
  g.fillStyle = lit ? '#ffb84a' : '#6b4a35';
  if (lit) {
    g.shadowColor = '#ff9a2e';
    g.shadowBlur = 14 * s;
  }
  g.fillRect(-11, -11, 6, 7);
  g.fillRect(5, -11, 6, 7);
  g.shadowBlur = 0;
  g.fillStyle = '#7d2a20';
  g.fillRect(-3, -12, 6, 12);
  const roof = new Path2D('M-27 -13C-19 -16-14 -21-12 -29H12C14 -21 19 -16 27 -13C27 -12 26 -11 24 -11H-24C-26 -11-27 -12-27 -13Z');
  const f = g.createLinearGradient(0, -29, 0, -11);
  f.addColorStop(0, '#41528f');
  f.addColorStop(1, '#212c5e');
  g.fillStyle = f;
  g.fill(roof);
  g.strokeStyle = veil(GOLD, 0.95);
  g.lineWidth = 1.5;
  g.stroke(roof);
  g.beginPath();
  g.moveTo(-14, -30);
  g.lineTo(14, -30);
  g.lineWidth = 2.6;
  g.stroke();
  g.restore();
};
const tierTower = (g: G, x: number, y: number, s: number, tiers: number, wall = '#c8503a', roof = '#2c6b68'): void => {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  for (let i = 0; i < tiers; i++) {
    const w = 30 - i * (18 / tiers), by = -i * 21;
    g.fillStyle = wall;
    g.fillRect(-w * 0.62, by - 15, w * 1.24, 15);
    g.fillStyle = '#ffc25a';
    g.shadowColor = '#ff9a2e';
    g.shadowBlur = 10 * s;
    g.fillRect(-w * 0.2, by - 11, w * 0.4, 8);
    g.shadowBlur = 0;
    const p = new Path2D(`M${-w} ${by - 13}C${-w * 0.7} ${by - 15} ${-w * 0.55} ${by - 19} ${-w * 0.5} ${by - 23}H${w * 0.5}C${w * 0.55} ${by - 19} ${w * 0.7} ${by - 15} ${w} ${by - 13}Z`);
    g.fillStyle = roof;
    g.fill(p);
    g.strokeStyle = veil(GOLD, 0.95);
    g.lineWidth = 1.5;
    g.stroke(p);
  }
  g.beginPath();
  g.moveTo(0, -tiers * 21 - 1);
  g.lineTo(0, -tiers * 21 - 17);
  g.lineWidth = 2.4;
  g.stroke();
  g.restore();
};
/** Soft round tree or a layered pine. */
const tree = (g: G, x: number, y: number, s: number, kind: 'round' | 'pine' | 'plum' | 'willow' | 'bare', r: Rng): void => {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.strokeStyle = '#3a2430';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(-3, -12, 1, -24);
  g.stroke();
  const leaf = (cx: number, cy: number, a: number, b: number, c: string): void => {
    g.beginPath();
    g.ellipse(cx, cy, a, b, 0, 0, TAU);
    g.fillStyle = c;
    g.fill();
    g.strokeStyle = veil(GOLD, 0.5);
    g.lineWidth = 1.1;
    g.stroke();
  };
  if (kind === 'round') for (const [cx, cy, a] of [[-9, -24, 10], [9, -25, 10], [0, -34, 12]] as const) leaf(cx, cy, a, a * 0.8, mix('#1f6a5c', '#3a9478', r.next()));
  else if (kind === 'pine') for (let i = 0; i < 3; i++) leaf((i % 2 ? 5 : -5), -16 - i * 10, 15 - i * 3.4, 5, mix('#185a56', '#2c8070', r.next()));
  else if (kind === 'plum') {
    for (let i = 0; i < 16; i++) {
      const a = r.range(0, TAU), q = Math.sqrt(r.next()) * 14;
      g.fillStyle = r.chance(0.5) ? '#ff9db0' : '#ffd0d6';
      g.beginPath();
      g.arc(Math.cos(a) * q, -29 + Math.sin(a) * q * 0.75, r.range(1.8, 3.4), 0, TAU);
      g.fill();
    }
  } else if (kind === 'willow') {
    g.lineWidth = 1.5;
    for (let i = 0; i < 15; i++) {
      const a = (i / 14 - 0.5) * 34;
      g.strokeStyle = i % 3 ? '#4fa07a' : veil(GOLD, 0.6);
      g.beginPath();
      g.moveTo(a * 0.3, -30);
      g.quadraticCurveTo(a, -36, a * 1.05, -8 - Math.abs(a) * 0.2 + r.range(-4, 4));
      g.stroke();
    }
  }
  g.restore();
};
const bamboo = (g: G, x: number, y: number, s: number, r: Rng): void => {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  for (let i = 0; i < 9; i++) {
    const bx = (i - 4) * 6.5 + r.range(-2, 2), h = r.range(48, 82), bend = r.range(-9, 9);
    g.strokeStyle = mix('#2c7a5c', '#6bb87c', r.next());
    g.lineWidth = 2.6;
    g.beginPath();
    g.moveTo(bx, 0);
    g.quadraticCurveTo(bx, -h * 0.6, bx + bend, -h);
    g.stroke();
    for (let k = 0; k < 7; k++) {
      const t = 0.42 + k * 0.09, px = bx + bend * t * t, py = -h * t, a = r.range(-0.9, 0.9) + (r.chance(0.5) ? 0 : Math.PI);
      g.fillStyle = r.chance(0.25) ? veil(GOLD, 0.75) : mix('#2f8a66', '#7cc98a', r.next());
      g.beginPath();
      g.ellipse(px + Math.cos(a) * 7, py + Math.sin(a) * 4 + 2, 7, 1.7, a * 0.6 + 0.2, 0, TAU);
      g.fill();
    }
  }
  g.restore();
};
const boat = (g: G, x: number, y: number, s: number): void => {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = '#4a2a22';
  g.strokeStyle = veil(GOLD, 0.9);
  g.lineWidth = 1.3;
  const hull = new Path2D('M-30 -4C-20 7 20 7 31 -5C20 -1-18 -1-30 -4Z');
  g.fill(hull);
  g.stroke(hull);
  g.fillStyle = '#8a5a34';
  const roof = new Path2D('M-10 -1C-10 -15 11 -15 11 -1Z');
  g.fill(roof);
  g.stroke(roof);
  g.fillStyle = '#ffb24a';
  g.shadowColor = '#ff8c2a';
  g.shadowBlur = 16 * s;
  g.beginPath();
  g.arc(20, -10, 3.4, 0, TAU);
  g.fill();
  g.restore();
};
const arch = (g: G, x: number, y: number, s: number): void => {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const p = new Path2D('M-62 8C-40 2-26 -24 0 -24C26 -24 40 2 62 8H40C32 4 24 8 21 8C20 -8-20 -8-21 8C-24 8-32 4-40 8Z');
  const f = g.createLinearGradient(0, -24, 0, 8);
  f.addColorStop(0, '#d8cdb4');
  f.addColorStop(1, '#8b8794');
  g.fillStyle = f;
  g.fill(p);
  g.strokeStyle = veil(GOLD, 0.95);
  g.lineWidth = 1.6;
  g.stroke(p);
  g.beginPath();
  g.moveTo(-58, 0);
  g.bezierCurveTo(-38, -8, -24, -33, 0, -33);
  g.bezierCurveTo(24, -33, 38, -8, 58, 0);
  g.stroke();
  g.restore();
};
/** Water in the old pattern of overlapping scales. */
const waves = (g: G, area: Path2D, x0: number, y0: number, x1: number, y1: number): void => {
  const f = g.createLinearGradient(0, y0, 0, y1);
  f.addColorStop(0, '#3b6bb4');
  f.addColorStop(0.5, '#27509a');
  f.addColorStop(1, '#16306e');
  g.save();
  g.fillStyle = f;
  g.fill(area);
  g.clip(area);
  g.lineWidth = 1.2;
  const step = 34;
  for (let y = y0, k = 0; y < y1 + step; y += step * 0.42, k++) for (let x = x0 + (k % 2 ? step / 2 : 0); x < x1 + step; x += step) {
    const a = 0.1 + 0.34 * fbm(x * 0.006, y * 0.013, 2);
    for (let q = 0; q < 3; q++) {
      g.strokeStyle = veil(q ? '#a8c8f0' : GOLD, a * (1 - q * 0.22));
      g.beginPath();
      g.arc(x, y + step * 0.4, step * 0.5 - q * 5, Math.PI, TAU);
      g.stroke();
    }
  }
  g.restore();
  g.strokeStyle = veil(GOLD, 0.65);
  g.lineWidth = 2;
  g.stroke(area);
};
const dune = (page: G, x: number, y: number, w: number, h: number, seed: number, a: string, b: string): void => fading(page, x - w * 0.52, y - h * 1.4, x + w * 0.52, y + 56, y - h * 0.1, (g) => {
  const crest = (t: number): [number, number] => [x + (t - 0.5) * w, y - h * Math.sin(Math.PI * t) ** 1.5 - (fbm(t * 4, seed, 2) - 0.5) * h * 0.25];
  const lit = new Path2D(), dark = new Path2D();
  lit.moveTo(x - w / 2, y + 60);
  for (let i = 0; i <= 40; i++) lit.lineTo(...crest(i / 40));
  lit.lineTo(x + w / 2, y + 60);
  const f = g.createLinearGradient(0, y - h, 0, y + 50);
  f.addColorStop(0, a);
  f.addColorStop(0.7, b);
  f.addColorStop(1, veil(b, 0));
  g.fillStyle = f;
  g.fill(lit);
  // The steep side falls away from the crest in one curve.
  const [mx, my] = crest(0.52);
  dark.moveTo(mx, my);
  for (let i = 21; i <= 40; i++) dark.lineTo(...crest(i / 40));
  dark.lineTo(x + w / 2, y + 50);
  dark.bezierCurveTo(x + w * 0.2, y + 34, x + w * 0.12, y - h * 0.2, mx, my);
  const q = g.createLinearGradient(0, y - h, 0, y + 50);
  q.addColorStop(0, 'rgba(48,22,48,.55)');
  q.addColorStop(1, 'rgba(48,22,48,0)');
  g.fillStyle = q;
  g.fill(dark);
  g.strokeStyle = veil(GOLD, 0.8);
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 1; i < 40; i++) g.lineTo(...crest(i / 40));
  g.stroke();
  g.lineWidth = 1;
  for (let k = 1; k < 6; k++) {
    g.strokeStyle = veil('#ffe2a0', 0.2 - k * 0.025);
    g.beginPath();
    for (let i = 4; i < 21; i++) {
      const [px, py] = crest(i / 40);
      g.lineTo(px + k * 3, py + k * 11 + Math.sin(i * 0.9 + k) * 1.6);
    }
    g.stroke();
  }
});
/** The long wall with its watch towers, following a line. */
const wall = (g: G, pts: [number, number][], s: number): void => {
  g.save();
  g.lineJoin = 'round';
  for (const [c, w, dy] of [['#5b3424', 22, 0], ['#a8703f', 17, -3]] as const) {
    g.strokeStyle = c;
    g.lineWidth = w * s;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y + dy) : g.moveTo(x, y + dy)));
    g.stroke();
  }
  g.strokeStyle = veil(GOLD, 0.9);
  g.lineWidth = 3.4 * s;
  g.setLineDash([6 * s, 5 * s]);
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y - 12 * s) : g.moveTo(x, y - 12 * s)));
  g.stroke();
  g.restore();
};
const camel = (g: G, x: number, y: number, s: number): void => {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.fillStyle = '#4a2622';
  g.strokeStyle = veil(GOLD, 0.7);
  g.lineWidth = 1;
  const p = new Path2D('M-15 0V-13C-17 -17-13 -21-9 -18C-8 -25-3 -25-2 -18C0 -24 5 -24 6 -17C9 -14 11 -18 13 -26C13 -31 20 -31 21 -27L17 -25C16 -16 13 -11 9 -10V0H6V-9H-10V0Z');
  g.fill(p);
  g.stroke(p);
  g.restore();
};

const sheet = (k: number): [HTMLCanvasElement, G] => {
  const c = document.createElement('canvas');
  c.width = Math.round(PAPER.w * k);
  c.height = Math.round(PAPER.h * k);
  const g = c.getContext('2d')!;
  g.scale(k, k);
  return [c, g];
};

/** Smooth line through the pins. */
export const roadThrough = (pts: readonly (readonly [number, number])[], from: number, to: number): string => {
  let d = '';
  for (let i = from; i < to; i++) {
    const p0 = pts[Math.max(0, i - 1)]!, p1 = pts[i]!, p2 = pts[i + 1]!, p3 = pts[Math.min(pts.length - 1, i + 2)]!, t = 0.2;
    if (i === from) d += `M${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`;
    d += `C${(p1[0] + (p2[0] - p0[0]) * t).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) * t + 14).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) * t).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) * t + 14).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
};

/** The whole country on one night, left to right: rice hills, river town, desert, snow. Three sheets that slide at different speeds. */
export const paintScroll = (k = 1): { back: HTMLCanvasElement; mid: HTMLCanvasElement; front: HTMLCanvasElement } => {
  const { w: W, h: H } = PAPER, r = new Rng(88);
  const [back, b] = sheet(k * 0.75 > 0.6 ? k * 0.75 : k), [mid, m] = sheet(k), [front, f] = sheet(k * 0.7 > 0.5 ? k * 0.7 : k);
  // Indigo paper, still warm in the west.
  const sky = b.createLinearGradient(0, 0, W, 0);
  sky.addColorStop(0, '#5a3a66');
  sky.addColorStop(0.2, '#38346e');
  sky.addColorStop(0.5, '#1b2660');
  sky.addColorStop(1, '#0e1740');
  b.fillStyle = sky;
  b.fillRect(0, 0, W, H);
  const low = b.createLinearGradient(0, 0, 0, H);
  low.addColorStop(0, 'rgba(8,12,40,.55)');
  low.addColorStop(0.45, 'rgba(8,12,40,0)');
  low.addColorStop(1, 'rgba(12,18,54,.75)');
  b.fillStyle = low;
  b.fillRect(0, 0, W, H);
  mist(b, 60, 520, 760, 330, '#ff9a5c', 0.55);
  mist(b, 700, 560, 700, 220, '#c06a8c', 0.24);
  // Paper fibres and flecks of gold leaf.
  for (let i = 0; i < 2600; i++) {
    b.strokeStyle = `rgba(255,255,255,${r.range(0.006, 0.03)})`;
    b.beginPath();
    const x = r.range(0, W), y = r.range(0, H);
    b.moveTo(x, y);
    b.lineTo(x + r.range(-22, 22), y + r.range(-3, 3));
    b.stroke();
  }
  for (let i = 0; i < 420; i++) {
    const x = r.range(0, W), y = r.range(0, H * 0.62) ** 1, s = r.range(0.7, 2.3), a = r.range(0.2, 0.9) * clamp(x / 900, 0.12, 1) * (1 - y / (H * 0.66));
    b.fillStyle = veil(r.chance(0.7) ? '#ffe9b4' : '#ffffff', a);
    b.beginPath();
    b.arc(x, y, s, 0, TAU);
    b.fill();
  }
  // Moon.
  mist(b, 1600, 210, 620, 620, '#8f8ad8', 0.34);
  mist(b, 1600, 210, 300, 300, '#ffe6a8', 0.4);
  const moon = b.createRadialGradient(1580, 190, 20, 1600, 210, 118);
  moon.addColorStop(0, '#fffbe8');
  moon.addColorStop(1, '#f4d68c');
  b.fillStyle = moon;
  b.beginPath();
  b.arc(1600, 210, 116, 0, TAU);
  b.fill();
  b.fillStyle = 'rgba(214,170,92,.28)';
  for (const [x, y, q] of [[1560, 190, 26], [1630, 240, 34], [1640, 165, 15], [1585, 262, 14]] as const) {
    b.beginPath();
    b.arc(x, y, q, 0, TAU);
    b.fill();
  }
  // Distant ranges.
  for (let i = 0; i < 26; i++) {
    const x = (i / 25) * W + r.range(-50, 50), t = x / W, snow = t > 0.74 ? 0.5 : 0;
    peak(b, x, 640 + r.range(-20, 50), r.range(200, 420), r.range(150, 280) * (t > 0.72 ? 1.25 : t > 0.5 && t < 0.74 ? 0.6 : 1), { top: mix('#4a6cb0', '#6a7fc4', t), mid: mix('#33508e', '#31448c', t), foot: '#1d2a62', line: 0.34, snow, seed: 100 + i, sharp: 1.15 });
  }
  mist(b, 500, 690, 1100, 130, '#6f7fc0', 0.4);
  mist(b, 2000, 690, 1100, 130, '#5a74c4', 0.4);
  for (const [x, y, s, d] of [[330, 170, 1.05, 1], [900, 120, 0.8, -1], [1230, 300, 1.1, 1], [2010, 150, 1.15, -1], [2440, 90, 0.8, 1], [640, 330, 0.65, 1], [1850, 370, 0.7, -1]] as const) cloud(b, x, y, s, d, 0.75);

  // Region 1: rice hills.
  const green = { top: '#3f7fb4', mid: '#2f9a86', foot: '#2c5a5e' };
  for (const [x, y, w, h, s] of [[70, 720, 300, 330, 1], [250, 700, 260, 420, 2], [420, 690, 240, 300, 3], [560, 700, 300, 390, 4], [720, 690, 250, 270, 5], [160, 760, 260, 210, 6], [480, 750, 300, 190, 7]] as const) peak(m, x, y, w, h, { ...green, top: s % 2 ? '#3d78b8' : '#3a9a92', seed: s, line: 0.85 });
  mist(m, 380, 740, 560, 70, '#8f9fd0', 0.5);
  // Terraces: wet steps that hold the sky.
  for (let i = 0; i < 9; i++) {
    const y = 742 + i * 25, w = 250 + i * 38 + Math.sin(i * 2.1) * 26, x = 196 + Math.sin(i * 1.3) * 24;
    const p = new Path2D();
    for (let q = 0; q <= 30; q++) {
      const t = q / 30, px = x - w / 2 + t * w, py = y - Math.sin(Math.PI * t) * (30 - i * 1.6) + Math.sin(t * 9 + i) * 3.4;
      if (q) p.lineTo(px, py);
      else p.moveTo(px, py);
    }
    p.lineTo(x + w / 2, y + 42);
    p.lineTo(x - w / 2, y + 42);
    p.closePath();
    const c = m.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
    c.addColorStop(0, i % 2 ? '#3a8f7e' : '#6f93c8');
    c.addColorStop(0.6, i % 2 ? '#56a584' : '#c49ab0');
    c.addColorStop(1, i % 2 ? '#2f7a72' : '#5277b4');
    m.fillStyle = c;
    m.fill(p);
    m.strokeStyle = veil(GOLD, 0.8);
    m.lineWidth = 1.8;
    m.stroke(p);
  }
  /** A stretch of land. The ends slope into the water or behind the next stretch. */
  const ground = (g: G, y: (x: number) => number, x0: number, x1: number, c0: string, c1: string, left = 0, right = 0, floor = H + 10): void => {
    const p = new Path2D();
    p.moveTo(x0, floor);
    for (let x = x0; x <= x1; x += 6) {
      const a = left ? clamp((x - x0) / left, 0, 1) : 1, b = right ? clamp((x1 - x) / right, 0, 1) : 1, k = Math.sqrt(1 - (1 - a) ** 2) * Math.sqrt(1 - (1 - b) ** 2);
      p.lineTo(x, lerp(floor, y(x), k));
    }
    p.lineTo(x1, floor);
    const c = g.createLinearGradient(0, y((x0 + x1) / 2) - 30, 0, Math.min(H, floor + 60));
    c.addColorStop(0, c0);
    c.addColorStop(1, c1);
    g.fillStyle = c;
    g.fill(p);
    g.strokeStyle = veil(GOLD, 0.7);
    g.lineWidth = 2;
    g.stroke(p);
  };
  // Region 2 starts with its water, so that the village shore can lie in front of it.
  for (const [x, y, w, h, s] of [[860, 690, 270, 230, 11], [1010, 680, 230, 300, 12], [1150, 690, 280, 220, 13], [1300, 690, 260, 280, 14]] as const) peak(m, x, y, w, h, { ...green, top: s % 2 ? '#4a72c0' : '#3f8fa8', seed: s, line: 0.8, sharp: 1.05 });
  mist(m, 1070, 720, 480, 70, '#93a6d8', 0.6);
  const water = new Path2D('M690 1100C700 960 740 850 880 800C1010 742 1200 752 1330 790C1440 822 1500 900 1520 980C1530 1030 1536 1070 1540 1100Z');
  waves(m, water, 680, 740, 1540, 1100);
  ground(m, (x) => 908 + Math.sin(x * 0.011) * 20 + Math.sin(x * 0.031) * 7, -20, 800, '#2f7f6c', '#143c4c', 0, 150);
  for (const [x, y, s] of [[66, 900, 1], [118, 916, 1.15], [184, 922, 1], [540, 905, 1.05]] as const) house(m, x, y, s);
  for (const [x, y, s] of [[322, 906, 1.15], [382, 922, 1.3], [448, 911, 1.1], [352, 948, 1.2], [420, 955, 1.05]] as const) bamboo(m, x, y, s, r);
  for (const [x, y, s, t] of [[30, 925, 1.2, 'plum'], [248, 930, 1.2, 'round'], [510, 926, 1.2, 'plum'], [150, 960, 1.1, 'round'], [596, 958, 1.2, 'round'], [660, 962, 1, 'plum']] as const) tree(m, x, y, s, t, r);

  for (const [x, y, s] of [[602, 912, 1.2], [668, 908, 1]] as const) house(m, x, y, s);
  ground(m, (x) => 800 - Math.sin(((x - 740) / 330) * Math.PI) * 34 + Math.sin(x * 0.05) * 3, 730, 1080, '#33806f', '#1d4f66', 26, 26, 880);
  ground(m, (x) => 832 + Math.sin(x * 0.03) * 4, 1124, 1384, '#33806f', '#1d4f66', 30, 40, 890);
  waves(m, new Path2D('M742 872C820 836 990 836 1070 860C1160 838 1310 846 1400 890C1470 930 1500 1010 1510 1100H760C790 1000 770 920 742 872Z'), 740, 836, 1512, 1100);
  for (const [x, y, s] of [[776, 822, 1.05], [832, 808, 1.2], [896, 801, 1.05], [958, 803, 1.2], [1022, 818, 1.05]] as const) house(m, x, y, s, true, '#f2ece0');
  for (const [x, y, s] of [[1150, 838, 1.1], [1214, 828, 1.25], [1290, 838, 1.1], [1346, 856, 1]] as const) house(m, x, y, s, true, '#f2ece0');
  arch(m, 1088, 852, 1.12);
  tierTower(m, 925, 776, 0.95, 5);
  for (const [x, y, s] of [[800, 930, 1.15], [1010, 965, 1.35], [1205, 925, 1.1], [1320, 985, 1.3], [900, 1020, 1.4]] as const) boat(m, x, y, s);
  for (const [x, y, s, t] of [[742, 850, 1.3, 'willow'], [1060, 846, 1.15, 'willow'], [1248, 850, 1.3, 'willow'], [1118, 838, 1.05, 'plum'], [866, 836, 1, 'plum']] as const) tree(m, x, y, s, t, r);

  // Region 3: sand, the wall, a very old army.
  for (const [x, y, w, h, s] of [[1440, 700, 320, 230, 21], [1610, 690, 260, 180, 22], [1790, 690, 340, 260, 23], [1930, 700, 260, 200, 24]] as const) peak(m, x, y, w, h, { top: s % 2 ? '#b0623e' : '#c27f4c', mid: '#8f4c44', foot: '#503860', seed: s, line: 0.85, rough: 0.12, sharp: 0.75 });
  mist(m, 1690, 720, 520, 70, '#d09a7c', 0.42);
  wall(m, [[1396, 740], [1450, 712], [1520, 730], [1590, 696], [1660, 722], [1738, 690], [1810, 716], [1890, 690], [1960, 712]], 1.1);
  for (const [x, y] of [[1450, 716], [1590, 700], [1738, 694], [1890, 694]] as const) tierTower(m, x, y, 0.74, 2, '#a8703f', '#6d3a2a');
  for (const [x, y, w, h, s] of [[1520, 850, 420, 84, 31], [1780, 846, 460, 96, 32], [1400, 930, 360, 80, 33], [1660, 950, 520, 100, 34], [1930, 940, 400, 92, 35]] as const) dune(m, x, y, w, h, s, s % 2 ? '#e2a25a' : '#d18c4e', '#7a4a52');
  ground(m, (x) => 1002 + Math.sin(x * 0.013) * 16, 1372, 2060, '#b06a46', '#4a2c4c', 190, 0);
  for (let i = 0; i < 5; i++) camel(m, 1470 + i * 46, 1012 + Math.sin(i * 1.2) * 4, 0.95);
  // The clay army, rank on rank, up to the shoulders in sand.
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
    const x = 1610 + i * 21 + row * 9, y = 872 + row * 15;
    m.fillStyle = mix('#9a6a48', '#c99a66', row / 2);
    m.beginPath();
    m.arc(x, y - 13, 4.4, 0, TAU);
    m.fill();
    m.fillRect(x - 5.4, y - 9, 10.8, 13);
    m.fillRect(x - 2, y - 20, 4, 4);
    m.strokeStyle = veil(GOLD, 0.6);
    m.lineWidth = 0.9;
    m.strokeRect(x - 5.4, y - 9, 10.8, 13);
  }
  // Taotie's cave: a mouth in the rock.
  peak(m, 1862, 832, 230, 150, { top: '#8a4a3c', mid: '#6d3a44', foot: '#46305a', seed: 41, line: 0.9, sharp: 0.7 });
  m.fillStyle = '#1a0c1c';
  m.beginPath();
  m.ellipse(1862, 806, 44, 32, 0, 0, TAU);
  m.fill();
  m.strokeStyle = veil(GOLD, 0.9);
  m.lineWidth = 2;
  m.stroke();
  m.fillStyle = '#f0dcb0';
  for (let i = -3; i <= 3; i++) for (const s of [1, -1]) {
    const x = 1862 + i * 11, y = 806 - s * Math.sqrt(1 - ((i * 11) / 44) ** 2) * 32;
    m.beginPath();
    m.moveTo(x - 5, y);
    m.lineTo(x + 5, y);
    m.lineTo(x, y + s * 13);
    m.fill();
  }
  for (const [x, s] of [[1846, 1], [1878, 1]] as const) {
    m.fillStyle = '#ffb03a';
    m.shadowColor = '#ff7a1e';
    m.shadowBlur = 14;
    m.beginPath();
    m.arc(x, 803, 4 * s, 0, TAU);
    m.fill();
    m.shadowBlur = 0;
  }

  // Region 4: Kunlun, up to where the sky starts.
  const ice = { top: '#c8dcff', mid: '#5a86d2', foot: '#2a3f8c' };
  for (const [x, y, w, h, s] of [[2110, 700, 300, 400, 51], [2560, 640, 360, 430, 52], [2300, 660, 340, 440, 53], [2440, 700, 300, 400, 54], [2200, 800, 320, 330, 55], [2030, 830, 260, 260, 56], [2390, 830, 360, 300, 57], [2590, 830, 300, 330, 58]] as const) peak(m, x, y, w, h, { ...ice, seed: s, line: 0.95, snow: 0.62, sharp: 1.4, rough: 0.1 });
  mist(m, 2300, 850, 520, 90, '#b4c8f4', 0.62);
  ground(m, (x) => 962 + Math.sin(x * 0.012) * 24 - (x - 1980) * 0.05, 1900, W + 20, '#a8c4f0', '#2c4490', 230, 0);
  // The stair, cut in switchbacks.
  m.strokeStyle = '#eef4ff';
  m.lineCap = 'round';
  const steps: [number, number][] = [[2010, 940], [2092, 900], [2050, 862], [2136, 824], [2104, 788], [2180, 752], [2160, 716], [2226, 684]];
  for (const [c, w] of [['rgba(28,44,104,.75)', 15], ['#e6eeff', 9]] as const) {
    m.strokeStyle = c;
    m.lineWidth = w;
    m.lineJoin = 'round';
    m.beginPath();
    steps.forEach(([x, y], i) => (i ? m.lineTo(x, y) : m.moveTo(x, y)));
    m.stroke();
  }
  m.strokeStyle = 'rgba(70,96,170,.8)';
  m.lineWidth = 9;
  m.setLineDash([1.4, 5]);
  m.lineCap = 'butt';
  m.beginPath();
  steps.forEach(([x, y], i) => (i ? m.lineTo(x, y) : m.moveTo(x, y)));
  m.stroke();
  m.setLineDash([]);
  tierTower(m, 2252, 654, 1.05, 3, '#b8402e', '#2f7a76');
  house(m, 2204, 672, 1.05);
  house(m, 2306, 668, 1.15);
  for (const [x, y, s] of [[2020, 975, 1.4], [2150, 966, 1.2], [2330, 958, 1.5], [2470, 952, 1.3], [2590, 950, 1.5], [2400, 985, 1.2], [2090, 1000, 1.3]] as const) {
    tree(m, x, y, s, 'pine', r);
    m.fillStyle = 'rgba(244,248,255,.85)';
    for (let q = 0; q < 3; q++) {
      m.beginPath();
      m.ellipse(x + (q % 2 ? 5 : -5) * s, y - (19 + q * 10) * s, (11 - q * 2.6) * s, 2.6 * s, 0, 0, TAU);
      m.fill();
    }
  }
  // Something large sleeps at the very top.
  mist(m, 2470, 330, 170, 90, '#ff7a4a', 0.35);
  for (const [x, y, s, d] of [[2360, 560, 0.85, 1], [2570, 470, 0.9, -1], [2120, 600, 0.6, -1], [470, 610, 0.6, 1], [1240, 640, 0.55, -1]] as const) cloud(m, x, y, s, d, 0.95);
  mist(m, 1400, 1060, 1500, 90, '#0d1538', 0.5);

  // Front: the near edge of the page, dark against the rest.
  const near = (x: number): number => 1040 + Math.sin(x * 0.0052 + 1) * 34 + Math.sin(x * 0.019) * 10;
  ground(f, near, -20, W + 20, '#131b46', '#0a1030');
  for (let i = 0; i < 46; i++) {
    const x = r.range(0, W), kind = x < 760 ? (r.chance(0.5) ? 'plum' : 'round') : x < 1390 ? 'willow' : x < 2000 ? 'bare' : 'pine';
    if (kind !== 'bare') {
      f.save();
      f.globalAlpha = 0.95;
      f.filter = 'brightness(.42) saturate(.7)';
      tree(f, x, near(x) + 8, r.range(1.5, 2.6), kind, r);
      f.restore();
    }
  }
  for (const [x, y, s, d] of [[210, 1040, 1.5, 1], [1010, 1075, 1.7, -1], [1720, 1050, 1.5, 1], [2400, 1062, 1.7, -1]] as const) cloud(f, x, y, s, d, 0.9);
  return { back, mid, front };
};
