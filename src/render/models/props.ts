import { hash } from '../../core/math.ts';
import type { Biome, PropKind } from '../../data/types.ts';
import type { Kit, V3 } from '../kit.ts';
import { extra } from './extra.ts';
import { far } from './far.ts';

const WOOD = '#7a4a2e', WOOD_D = '#54301f', PLASTER = '#f0e4cf', TILE = '#46586e', TILE_R = '#6b7f92', RED = '#c8352a', GOLD = '#e8b34a', STONE = '#a9a092', STONE_D = '#857d74', GLOW = '#ffb648';

/** Red paper couplets beside a door. */
const couplets = (k: Kit, x: number, y: number, z: number, h: number): void => {
  for (const s of [-1, 1]) {
    k.box(0.13, h, 0.02, '#d9382a', { at: [s * x, y, z], b: 0.004, emit: 0.12 });
    for (let i = 0; i < 3; i++) k.box(0.05, 0.05, 0.02, '#f6c65a', { at: [s * x, y + (i - 1) * h * 0.28, z + 0.012], b: 0.004, emit: 0.1 });
  }
  k.box(x * 1.5, 0.13, 0.02, '#d9382a', { at: [0, y + h / 2 + 0.14, z], b: 0.004, emit: 0.12 });
};

const window = (k: Kit, at: V3, w: number, h: number, turn = 0): void => {
  k.group({ at, rot: [0, turn, 0] }, () => {
    k.box(w + 0.12, h + 0.12, 0.08, WOOD_D, { b: 0.02 });
    k.box(w, h, 0.05, GLOW, { at: [0, 0, 0.03], b: 0.01, emit: 1.05, grad: [0.85, 1.1] });
    k.box(0.035, h, 0.03, WOOD_D, { at: [0, 0, 0.06], b: 0.005 });
    for (const s of [-0.25, 0.25]) k.box(w, 0.03, 0.03, WOOD_D, { at: [0, s * h, 0.06], b: 0.005 });
  });
};

const smoke = (k: Kit, at: V3): void => {
  k.box(0.26, 0.6, 0.26, '#8d7f74', { at, b: 0.03 });
  k.box(0.34, 0.1, 0.34, '#6c6058', { at: [at[0], at[1] + 0.3, at[2]], b: 0.02 });
};

const house = (k: Kit, v: number): void => {
  const w = v === 1 ? 3.6 : 3, d = v === 2 ? 2.2 : 2.5, h = 1.35;
  k.box(w + 0.5, 0.26, d + 0.5, STONE, { at: [0, 0.05, 0], b: 0.05 });
  k.box(w, h, d, PLASTER, { at: [0, 0.18 + h / 2, 0], b: 0.05, grad: [0.72, 1.02] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl(0.09, 0.1, h + 0.05, WOOD, { at: [x * (w / 2 - 0.02), 0.18 + h / 2, z * (d / 2 - 0.02)], seg: 8 });
  k.box(w + 0.1, 0.12, d + 0.1, WOOD, { at: [0, 0.18 + h - 0.02, 0], b: 0.02 });
  k.box(0.72, 1.0, 0.08, '#8a3a26', { at: [0, 0.68, d / 2 + 0.02], b: 0.02 });
  k.box(0.03, 0.96, 0.03, WOOD_D, { at: [0, 0.68, d / 2 + 0.07], b: 0.005 });
  couplets(k, 0.52, 0.72, d / 2 + 0.03, 0.72);
  window(k, [-w * 0.34, 0.85, d / 2 + 0.01], 0.5, 0.46);
  window(k, [w * 0.34, 0.85, d / 2 + 0.01], 0.5, 0.46);
  window(k, [-w / 2 - 0.01, 0.85, 0.1], 0.6, 0.46, -Math.PI / 2);
  k.hip(w + 1.1, d + 1.1, 1.15, TILE, { at: [0, 0.18 + h, 0], len: w * 0.62, ridge: TILE_R, edge: WOOD_D, lift: 0.26 });
  if (v !== 2) smoke(k, [w * 0.3, 2.25, -d * 0.18]);
  if (v === 1) {
    k.box(1.6, 0.9, 1.4, PLASTER, { at: [0, 2.4, 0], b: 0.04, grad: [0.8, 1.02] });
    window(k, [0, 2.45, 0.71], 0.7, 0.42);
    k.hip(2.5, 2.2, 0.85, TILE, { at: [0, 2.84, 0], len: 0.9, ridge: TILE_R, edge: WOOD_D, lift: 0.24 });
  }
  for (const s of [-1, 1]) k.lantern(0.17, { at: [s * 0.95, 1.52, d / 2 + 0.42], glow: 1.5 });
};

/** The village gate where the road ends. The road runs along x. */
const gate = (k: Kit): void => {
  k.group({ rot: [0, Math.PI / 2, 0] }, () => {
    for (const s of [-1, 1]) {
      for (const [x, h] of [[1.75, 3.1], [3.05, 2.3]] as const) {
        k.box(0.62, 0.36, 0.72, STONE, { at: [s * x, 0.12, 0], b: 0.06 });
        k.cyl(0.17, 0.19, h, RED, { at: [s * x, 0.3 + h / 2, 0], seg: 10, grad: [0.8, 1.05] });
        k.cyl(0.24, 0.2, 0.16, GOLD, { at: [s * x, 0.3 + h, 0], seg: 10 });
      }
      k.box(1.5, 0.22, 0.24, '#2f6b66', { at: [s * 2.4, 2.35, 0], b: 0.03 });
      k.box(1.5, 0.08, 0.28, GOLD, { at: [s * 2.4, 2.2, 0], b: 0.02 });
      k.hip(2.1, 1.35, 0.62, '#2f7a70', { at: [s * 2.55, 2.62, 0], len: 0.9, ridge: '#7fc4a8', edge: '#7a2a20', lift: 0.3 });
      k.lantern(0.27, { at: [s * 1.22, 2.92, 0.12], glow: 1.7 });
      k.lantern(0.2, { at: [s * 2.42, 2.1, 0.12], glow: 1.6 });
    }
    k.box(3.7, 0.3, 0.26, '#2f6b66', { at: [0, 3.2, 0], b: 0.04 });
    k.box(3.7, 0.08, 0.3, GOLD, { at: [0, 3.0, 0], b: 0.02 });
    k.box(1.5, 0.62, 0.16, '#1f2440', { at: [0, 3.62, 0.08], b: 0.04 });
    k.box(1.66, 0.76, 0.1, GOLD, { at: [0, 3.62, 0.04], b: 0.04 });
    for (const x of [-0.36, 0.36]) k.box(0.4, 0.4, 0.03, '#ffd77a', { at: [x, 3.62, 0.17], b: 0.05, emit: 0.7 });
    k.box(0.12, 0.7, 0.2, RED, { at: [-1.1, 3.6, 0], b: 0.02 });
    k.box(0.12, 0.7, 0.2, RED, { at: [1.1, 3.6, 0], b: 0.02 });
    k.hip(4.7, 1.8, 0.95, '#2f7a70', { at: [0, 3.98, 0], len: 2.6, ridge: '#8fd0b2', edge: '#7a2a20', lift: 0.42 });
    k.ball(0.17, '#ffd77a', { at: [0, 5.12, 0], emit: 0.9 });
  });
};

const terrace = (k: Kit, _v: number, pool: (pts: [number, number][], y: number) => void): void => {
  // Stacked fields that follow the hill, each a mud wall holding a sheet of water.
  const rows: [number, number, number][] = [[4.7, 2.5, 0.1], [4.0, 2.05, 0.55], [3.2, 1.6, 1.0], [2.35, 1.15, 1.45], [1.45, 0.7, 1.9]];
  rows.forEach(([rx, rz, y], i) => {
    const pts: [number, number][] = [], n = 30;
    for (let a = 0; a < n; a++) {
      const t = -(a / n) * Math.PI * 2, wob = 1 + 0.09 * Math.sin(t * 3 + i * 0.8) + 0.05 * Math.sin(t * 5 + i * 2);
      pts.push([Math.cos(t) * rx * wob + i * 0.12, Math.sin(t) * rz * wob - i * 0.55]);
    }
    const wall: V3[] = pts.map(([x, z]) => [x, y + 0.44, z]);
    wall.push(wall[0]!);
    k.sheet(n, 1, (u, h) => {
      const [x, z] = pts[Math.round(u * n) % n]!;
      const f = 1 + (1 - h) * 0.045;
      return [x * f, y - 0.35 + h * 0.8, z * f];
    }, '#8d6b45', { top: '#7f9a4a', grad: [0.7, 1.05], oneSided: true });
    k.tube(wall, 0.09, 0.09, '#86a14c', { seg: 5, grad: [0.9, 1.1] });
    pool(pts, y + 0.36);
    // Young rice in rows, skipping where the next field stands.
    const next = rows[i + 1];
    for (let a = -rx; a < rx; a += 0.36) for (let b = -rz; b < rz; b += 0.3) {
      const x = a + 0.1 * hash(a * 50, b * 50, i), z = b - i * 0.55, q = (x / rx) ** 2 + ((z + i * 0.55) / rz) ** 2;
      if (q > 0.76) continue;
      if (next && (x / (next[0] * 1.12)) ** 2 + ((z + (i + 1) * 0.55) / (next[1] * 1.18)) ** 2 < 1) continue;
      for (const s of [-0.5, 0, 0.5]) k.cyl(0.001, 0.028, 0.26, '#8fbf4a', { at: [x + s * 0.09, y + 0.46, z], rot: [0, 0, -s * 0.6], seg: 3, sway: 0.1, top: '#c3dd6a' });
    }
  });
};

/** A soft ball of leaves: dark inside, light on top. */
const clump = (k: Kit, r: number, at: V3, squash: number, inner: string, leaf: string, top: string, seed: number, o: { n?: number; size?: number; long?: number; hang?: number; sway?: number } = {}): void => {
  const sway = o.sway ?? 0.08;
  k.blob(r * 0.84, inner, { at, s: [1, squash, 0.96], rough: 0.36, seed, seg: 8, sway, top: leaf, grad: [0.5, 0.96] });
  k.leaves(r, o.n ?? 44, leaf, { at, s: [1, squash, 0.96], seed: seed + 3, size: o.size ?? 0.12, long: o.long ?? 1.15, hang: o.hang ?? 0, sway: sway * 1.3, top });
};

const bamboo = (k: Kit, v: number): void => {
  const n = 15;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = 0.28 + 1.15 * Math.sqrt(hash(i, v, 1)), h = 3.1 + 1.7 * hash(i, v, 2);
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8, lean = 0.12 + 0.14 * hash(i, v, 3);
    const pts: V3[] = [0, 0.35, 0.7, 1].map((t) => [x + Math.cos(a) * lean * h * t * t, h * t, z + Math.sin(a) * lean * h * t * t]);
    k.tube(pts, 0.055, 0.025, '#7ea547', { seg: 5, sway: 0.12, top: '#b9d56c', grad: [0.7, 1.1] });
    for (let j = 1; j < 6; j++) {
      const t = j / 6;
      k.cyl(0.062, 0.062, 0.03, '#d4e29a', { at: [x + Math.cos(a) * lean * h * t * t, h * t, z + Math.sin(a) * lean * h * t * t], seg: 5, sway: 0.12 * t });
    }
    for (let j = 0; j < 4; j++) {
      const t = 0.55 + j * 0.14;
      k.leaves(0.36, 13, j % 2 ? '#86b24a' : '#659a45', { at: [x + Math.cos(a) * lean * h * t * t + 0.2 * Math.cos(i + j * 2), h * t, z + Math.sin(a) * lean * h * t * t + 0.2 * Math.sin(i + j * 2)], seed: i * 9 + j, size: 0.12, long: 2.6, hang: 0.5, sway: 0.2, top: '#c0da72' });
    }
  }
};

/** A pine in the old painters' manner: a crooked trunk and flat clouds of needles. */
const pine = (k: Kit, v: number): void => {
  const h = 2.5 + 1.0 * hash(v, 1), bend = (hash(v, 2) - 0.5) * 1.5, snow = v >= 10;
  const at = (t: number): V3 => [Math.sin(t * 2.6 + v) * bend * 0.6 * t, h * t, Math.cos(t * 2 + v * 2) * 0.3 * t];
  k.tube([0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map(at), 0.19, 0.05, '#7a5440', { seg: 7, grad: [0.6, 1] });
  for (let i = 0; i < 3; i++) k.limb([0, 0.1, 0], [Math.cos(i * 2.1 + v) * 0.34, 0, Math.sin(i * 2.1 + v) * 0.34], 0.07, '#6a4634', { r2: 0.03, seg: 5 });
  const pads = 8;
  for (let i = 0; i < pads; i++) {
    const t = 0.36 + (i / (pads - 1)) * 0.68, [x, y, z] = at(Math.min(1, t));
    const a = i * 2.4 + v, out = i === pads - 1 ? 0 : 0.86 * (1.22 - t), r = (0.62 - 0.26 * (t - 0.36)) * (0.85 + 0.3 * hash(i, v, 5));
    const px = x + Math.cos(a) * out, pz = z + Math.sin(a) * out;
    if (out > 0.2) k.tube([[x, y - 0.16, z], [x + (px - x) * 0.5, y - 0.02, z + (pz - z) * 0.5], [px, y, pz]], 0.05, 0.025, '#7a5440', { seg: 5 });
    k.blob(r * 0.86, snow ? '#28544f' : '#25573f', { at: [px, y + 0.06, pz], s: [1, 0.3, 0.94], rough: 0.34, seed: i + v * 7, seg: 9, sway: 0.05, top: snow ? '#e4edf8' : '#43804a', grad: [0.55, 1.02] });
    k.leaves(r, 54, snow ? '#3c6f66' : '#3d7a4b', { at: [px, y + 0.1, pz], s: [1, 0.34, 0.94], seed: i + v * 11, size: 0.1, long: 2.5, hang: -0.35, sway: 0.06, top: snow ? '#ffffff' : '#7fb35c' });
  }
};

/** Dark crooked branches with cushions of blossom along them. */
const blossom = (k: Kit, v: number, trunk: string, inner: string, leaf: string, top: string, size = 0.1): void => {
  const arms = 6;
  k.tube([[0, 0, 0], [0.12, 0.45, 0.04], [-0.08, 0.95, 0.02], [0.1, 1.4, 0.05], [0.02, 1.8, 0]], 0.19, 0.08, trunk, { seg: 7, grad: [0.65, 1] });
  for (let i = 0; i < 3; i++) k.limb([0, 0.08, 0], [Math.cos(i * 2.2 + v) * 0.34, 0, Math.sin(i * 2.2 + v) * 0.34], 0.07, trunk, { r2: 0.03, seg: 5 });
  let n = 0;
  for (let i = 0; i < arms; i++) {
    const t = i * 1.05 + hash(v, i) * 0.6, l = 1.0 + 0.42 * hash(v, i, 2), y0 = 0.85 + 0.13 * i, up = 0.5 + 0.5 * hash(v, i, 3);
    const p = (q: number): V3 => [Math.cos(t + q * 0.25) * l * q, y0 + up * Math.sin(q * 1.7) , Math.sin(t + q * 0.25) * l * q * 0.88];
    k.tube([0, 0.33, 0.66, 1].map(p), 0.075, 0.025, trunk, { seg: 5 });
    for (const q of [0.62, 1.0]) {
      const [x, y, z] = p(q);
      clump(k, 0.3 + 0.13 * hash(v, i, 5 + q), [x, y + 0.1, z], 0.72, inner, leaf, top, v * 13 + n++, { n: 40, size, long: 1 });
    }
  }
  for (let i = 0; i < 4; i++) clump(k, 0.36, [Math.cos(i * 1.7 + v) * 0.34, 1.95 + 0.16 * Math.sin(i * 2.3), Math.sin(i * 1.7 + v) * 0.32], 0.74, inner, leaf, top, v * 13 + 60 + i, { n: 44, size, long: 1 });
};

/** A round, friendly shade tree. */
const broad = (k: Kit, v: number, tones: readonly [string, string, string] = ['#3c6f3c', '#6ea04a', '#b4d472']): void => {
  const h = 1.15 + 0.35 * hash(v, 1);
  k.tube([[0, 0, 0], [0.06, h * 0.5, 0.03], [-0.05, h, 0], [0.04, h + 0.5, 0]], 0.17, 0.08, '#7d5a40', { seg: 7, grad: [0.62, 1] });
  for (let i = 0; i < 3; i++) k.limb([0, 0.08, 0], [Math.cos(i * 2.1 + v) * 0.32, 0, Math.sin(i * 2.1 + v) * 0.32], 0.06, '#6d4b36', { r2: 0.03, seg: 5 });
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39996 + v, r = i === 0 ? 0 : 0.58 + 0.16 * hash(v, i), y = h + 0.42 + (i === 0 ? 0.68 : 0.36 * hash(v, i, 2) + (i < 4 ? 0.3 : 0));
    clump(k, 0.5 + 0.12 * hash(v, i, 4), [Math.cos(a) * r, y, Math.sin(a) * r * 0.92], 0.78, tones[0], tones[1], tones[2], v * 19 + i, { n: 74, size: 0.092, long: 1.5 });
  }
};

/** Long green hair over the water. */
const willow = (k: Kit, v: number): void => {
  k.tube([[0, 0, 0], [0.16, 0.6, 0.05], [0.02, 1.3, 0], [-0.14, 2.0, 0.05], [0, 2.5, 0]], 0.24, 0.1, '#6f5540', { seg: 7, grad: [0.62, 1] });
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4 + v, l = 0.75 + 0.75 * hash(i, v), y0 = 1.75 + 0.75 * hash(i, v, 2), e: V3 = [Math.cos(a) * l, y0 + 0.62, Math.sin(a) * l * 0.9];
    k.tube([[0, y0, 0], [e[0] * 0.5, y0 + 0.5, e[2] * 0.5], e], 0.05, 0.02, '#6f5540', { seg: 4 });
    clump(k, 0.34, [e[0], e[1] + 0.05, e[2]], 0.6, '#5d8a45', '#93bb5a', '#cfe38a', i + v * 9, { n: 22, size: 0.11, long: 1.6, sway: 0.12 });
    for (let j = 0; j < 4; j++) {
      const b = a + (j - 1.5) * 0.36, f = 0.86 + 0.24 * hash(i, j, v), len = 1.15 + 0.85 * hash(i, j, v + 4), x = Math.cos(b) * l * f * 1.12, z = Math.sin(b) * l * f, top = e[1] - 0.02;
      const pts: V3[] = [[x, top, z], [x + Math.cos(b) * 0.14, top - len * 0.5, z + Math.sin(b) * 0.14], [x + Math.cos(b) * 0.12, top - len, z + Math.sin(b) * 0.12]];
      k.tube(pts, 0.012, 0.008, '#86ab4e', { seg: 3, sway: 0.34 });
      for (let q = 0; q < 7; q++) {
        const t = (q + 0.6) / 7;
        k.leaves(0.05, 3, q % 2 ? '#a2c763' : '#7fa94b', { at: [x + Math.cos(b) * 0.13 * Math.min(1, t * 2), top - len * t, z + Math.sin(b) * 0.13 * Math.min(1, t * 2)], seed: i * 31 + j * 7 + q, size: 0.085, long: 2.4, hang: 0.9, sway: 0.16 + 0.24 * t, top: '#cde58a' });
      }
    }
  }
};

/** A desert poplar: silver bark, gold leaves. */
const poplar = (k: Kit, v: number): void => {
  k.tube([[0, 0, 0], [0.22, 0.5, 0], [0.04, 1.05, 0.08], [0.3, 1.6, 0], [0.16, 2.1, 0]], 0.23, 0.09, '#a08a72', { seg: 7, grad: [0.62, 1.02] });
  for (let i = 0; i < 6; i++) {
    const a = i * 2.1 + v, l = 0.55 + 0.4 * hash(i, v), y = 1.2 + i * 0.2, e: V3 = [0.14 + Math.cos(a) * l, y + 0.5, Math.sin(a) * l];
    k.tube([[0.14, y, 0], [0.14 + (e[0] - 0.14) * 0.6, y + 0.2, e[2] * 0.6], e], 0.06, 0.025, '#a08a72', { seg: 5 });
    clump(k, 0.36 + 0.1 * hash(i, v, 3), [e[0], e[1] + 0.12, e[2]], 0.82, '#a8691f', '#dc9f30', '#ffdc70', i + v * 7, { n: 44, size: 0.105, long: 1 });
  }
  clump(k, 0.44, [0.18, 2.42, 0], 0.86, '#a8691f', '#dc9f30', '#ffdc70', 50 + v, { n: 50, size: 0.105, long: 1 });
};

const rock = (k: Kit, v: number, moss: string, stone: string): void => {
  k.blob(0.56, stone, { at: [0, 0.16, 0], s: [1.2, 0.68, 0.95], rough: 0.42, seed: v * 3 + 1, seg: 8, flat: true, top: moss, grad: [0.62, 1.08] });
  k.blob(0.3, stone, { at: [0.6, 0.07, 0.24], s: [1.1, 0.7, 1], rough: 0.42, seed: v * 3 + 2, seg: 7, flat: true, top: moss, grad: [0.62, 1.08] });
  if (v % 2) k.blob(0.19, stone, { at: [-0.5, 0.04, 0.42], rough: 0.42, seed: v * 3 + 3, seg: 6, flat: true, grad: [0.62, 1.08] });
};

const bush = (k: Kit, v: number, inner: string, leaf: string, top: string, dots?: string): void => {
  const n = 4 + (v % 2);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + v, d = i === 0 ? 0 : 0.34 + 0.1 * hash(v, i, 7), r = (i === 0 ? 0.36 : 0.25) + 0.07 * hash(v, i);
    clump(k, r, [Math.cos(a) * d * 1.15, r * 0.52, Math.sin(a) * d], 0.82, inner, leaf, top, v * 5 + i, { n: 30, size: 0.085, long: 1.5, sway: 0.04 });
  }
  if (dots) for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + v, d = 0.42 * Math.sqrt(hash(v, i, 9));
    k.ball(0.042, dots, { at: [Math.cos(a) * d, 0.5 - d * 0.42, Math.sin(a) * d + 0.05], seg: 5, sway: 0.05, grad: [0.9, 1.1] });
  }
};

const well = (k: Kit): void => {
  k.cyl(0.62, 0.68, 0.56, STONE, { at: [0, 0.24, 0], seg: 14, b: 0.06 });
  k.cyl(0.46, 0.46, 0.04, '#16303c', { at: [0, 0.52, 0], seg: 14 });
  for (const s of [-1, 1]) k.cyl(0.05, 0.06, 1.5, WOOD, { at: [s * 0.62, 0.85, 0], seg: 6 });
  k.cyl(0.045, 0.045, 1.4, WOOD_D, { at: [0, 1.32, 0], rot: [0, 0, Math.PI / 2], seg: 6 });
  k.hip(1.9, 1.3, 0.5, TILE, { at: [0, 1.58, 0], len: 1.1, ridge: TILE_R, lift: 0.14 });
  k.cyl(0.13, 0.1, 0.2, WOOD, { at: [0.1, 1.0, 0], seg: 8 });
};

const haystack = (k: Kit): void => {
  k.cyl(0.34, 0.78, 1.0, '#d8b04e', { at: [0, 0.48, 0], seg: 12, b: 0.1, grad: [0.66, 1.05] });
  k.cyl(0.001, 0.4, 0.42, '#e8c765', { at: [0, 1.16, 0], seg: 12 });
  k.ring(0.44, 0.03, '#a8782e', { at: [0, 0.86, 0] });
};

const cart = (k: Kit): void => {
  k.box(1.3, 0.1, 0.8, WOOD, { at: [0, 0.55, 0] });
  for (const s of [-1, 1]) {
    k.box(1.3, 0.24, 0.06, WOOD, { at: [0, 0.7, s * 0.38] });
    k.ring(0.4, 0.05, WOOD_D, { at: [0.1, 0.42, s * 0.5], rot: [Math.PI / 2, 0, 0], seg: 14 });
    for (let i = 0; i < 3; i++) k.box(0.76, 0.045, 0.04, WOOD_D, { at: [0.1, 0.42, s * 0.5], rot: [0, 0, (i * Math.PI) / 3], b: 0.01 });
    k.box(1.2, 0.06, 0.06, WOOD_D, { at: [-1.0, 0.5, s * 0.3], rot: [0, 0, 0.12] });
  }
  for (let i = 0; i < 5; i++) k.blob(0.2, i % 2 ? '#e0873a' : '#7fa24a', { at: [-0.42 + i * 0.21, 0.72, 0.12 * Math.sin(i * 3)], rough: 0.15, seed: i, seg: 8 });
};

const fence = (k: Kit): void => {
  for (let i = 0; i < 6; i++) k.cyl(0.045, 0.055, 0.72, WOOD, { at: [(i - 2.5) * 0.5, 0.32, 0.03 * Math.sin(i * 5)], rot: [0, 0, 0.06 * Math.sin(i * 7)], seg: 5 });
  for (const y of [0.28, 0.52]) k.cyl(0.03, 0.03, 2.8, WOOD_D, { at: [0, y, 0.05], rot: [0, 0, Math.PI / 2 + 0.02], seg: 5 });
};

const scarecrow = (k: Kit): void => {
  k.cyl(0.05, 0.06, 1.5, WOOD, { at: [0, 0.7, 0], seg: 6 });
  k.cyl(0.04, 0.04, 1.2, WOOD, { at: [0, 1.05, 0], rot: [0, 0, Math.PI / 2], seg: 6 });
  k.cyl(0.2, 0.34, 0.66, '#3f6d8c', { at: [0, 0.94, 0], seg: 8, sway: 0.05 });
  for (const s of [-1, 1]) k.cyl(0.08, 0.13, 0.42, '#3f6d8c', { at: [s * 0.4, 1.05, 0], rot: [0, 0, s * 1.45], seg: 7, sway: 0.08 });
  k.ball(0.19, '#e2c27a', { at: [0, 1.46, 0] });
  k.cyl(0.02, 0.44, 0.22, '#c99b45', { at: [0, 1.66, 0], seg: 12 });
};

const shrinelet = (k: Kit): void => {
  k.box(1.0, 0.24, 0.9, STONE, { at: [0, 0.1, 0], b: 0.05 });
  k.box(0.66, 0.66, 0.56, STONE_D, { at: [0, 0.54, -0.05], b: 0.05 });
  k.box(0.36, 0.42, 0.06, '#ff9a3c', { at: [0, 0.5, 0.24], b: 0.03, emit: 1.1 });
  k.hip(1.15, 1.05, 0.46, '#5b6470', { at: [0, 0.86, -0.02], len: 0.3, ridge: '#8a94a0', lift: 0.16 });
  k.cyl(0.1, 0.08, 0.12, GOLD, { at: [0, 0.29, 0.36], seg: 8 });
  for (const s of [-0.04, 0, 0.04]) k.cyl(0.008, 0.008, 0.2, '#d9382a', { at: [s, 0.42, 0.36], seg: 4, emit: 0.4 });
};

/** Top and side of a stone in each land. */
export const ROCK: Record<Biome, readonly [string, string]> = { village: ['#a9ae88', '#aaa192'], river: ['#a3a883', '#a59b8c'], desert: ['#e2b688', '#c08a5e'], snow: ['#f0f5ff', '#949cb2'] };

export type PoolFn = (pts: [number, number][], y: number) => void;

/** Everything that stands still. Returns how much ground it shades. */
export const buildProp = (k: Kit, kind: PropKind, v: number, biome: Biome, pool: PoolFn): number => {
  switch (kind) {
    case 'house': house(k, v % 3); return 2.7;
    case 'gate': gate(k); return 1.4;
    case 'terrace': terrace(k, v, pool); return 0;
    case 'bamboo': bamboo(k, v); return 1.7;
    case 'pine': pine(k, v % 10 + (biome === 'snow' ? 10 : 0)); return 1.2;
    case 'plum': blossom(k, v, '#5a4038', '#d9708f', '#ffafc2', '#fff0f1'); return 1.5;
    case 'maple': blossom(k, v, '#64463a', '#a83a1c', '#e8702a', '#ffb84e', 0.12); return 1.5;
    case 'willow': willow(k, v); return 1.6;
    case 'poplar': poplar(k, v); return 1.3;
    case 'rock': rock(k, v, ...ROCK[biome]); return 0.9;
    case 'well': well(k); return 1.1;
    case 'haystack': haystack(k); return 1.1;
    case 'cart': cart(k); return 1;
    case 'fence': fence(k); return 0;
    case 'scarecrow': scarecrow(k); return 0.6;
    case 'shrinelet': shrinelet(k); return 0.9;
    default: {
      const r = extra(k, kind, v);
      return r >= 0 ? r : far(k, kind, v);
    }
  }
};

export { broad, bush, pine, poplar, rock, willow };
