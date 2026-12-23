import { hash } from '../../core/math.ts';
import type { PropKind } from '../../data/types.ts';
import type { Kit, V3 } from '../kit.ts';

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

const bamboo = (k: Kit, v: number): void => {
  const n = 15;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, r = 0.28 + 1.15 * Math.sqrt(hash(i, v, 1)), h = 3.1 + 1.7 * hash(i, v, 2);
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8, lean = 0.12 + 0.14 * hash(i, v, 3);
    const pts: V3[] = [0, 0.35, 0.7, 1].map((t) => [x + Math.cos(a) * lean * h * t * t, h * t, z + Math.sin(a) * lean * h * t * t]);
    k.tube(pts, 0.055, 0.025, '#6f9a3c', { seg: 5, sway: 0.12, top: '#a8c85a', grad: [0.7, 1.1] });
    for (let j = 1; j < 6; j++) {
      const t = j / 6;
      k.cyl(0.062, 0.062, 0.03, '#c8d88a', { at: [x + Math.cos(a) * lean * h * t * t, h * t, z + Math.sin(a) * lean * h * t * t], seg: 5, sway: 0.12 * t });
    }
    for (let j = 0; j < 4; j++) {
      const t = 0.55 + j * 0.14;
      k.leaves(0.36, 13, j % 2 ? '#7fae3e' : '#5f9238', { at: [x + Math.cos(a) * lean * h * t * t + 0.2 * Math.cos(i + j * 2), h * t, z + Math.sin(a) * lean * h * t * t + 0.2 * Math.sin(i + j * 2)], seed: i * 9 + j, size: 0.12, long: 2.6, hang: 0.5, sway: 0.2, top: '#b8d464' });
    }
  }
};

/** A pine in the old painters' manner: a crooked trunk and flat clouds of needles. */
const pine = (k: Kit, v: number): void => {
  const h = 2.3 + 0.9 * hash(v, 1), bend = (hash(v, 2) - 0.5) * 1.1, snow = v >= 10;
  const at = (t: number): V3 => [Math.sin(t * 2.4 + v) * bend * 0.5 * t, h * t, Math.cos(t * 2 + v * 2) * 0.24 * t];
  k.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map(at), 0.17, 0.05, '#6d4a35', { seg: 7, grad: [0.65, 1] });
  const pads = 6;
  for (let i = 0; i < pads; i++) {
    const t = 0.42 + (i / (pads - 1)) * 0.62, [x, y, z] = at(Math.min(1, t));
    const a = i * 2.2 + v, out = i === pads - 1 ? 0 : 0.62 * (1.25 - t), r = (0.82 - 0.4 * (t - 0.42)) * (0.85 + 0.3 * hash(i, v, 5));
    const px = x + Math.cos(a) * out, pz = z + Math.sin(a) * out;
    if (out > 0.2) k.limb([x, y - 0.12, z], [px, y, pz], 0.04, '#6d4a35', { r2: 0.025, seg: 5 });
    k.blob(r, snow ? '#2f5d5c' : '#2f6440', { at: [px, y + 0.08, pz], s: [1, 0.36, 0.92], rough: 0.3, seed: i + v * 7, seg: 10, sway: 0.05, top: snow ? '#eef4ff' : '#6d9c4c', grad: [0.62, 1.08] });
    k.leaves(r, 34, snow ? '#d9e6f2' : '#4a8146', { at: [px, y + 0.1, pz], s: [1, 0.38, 0.92], seed: i + v * 11, size: 0.15, long: 1.3, sway: 0.06, top: snow ? '#ffffff' : '#8db658' });
  }
};

const blossom = (k: Kit, v: number, trunk: string, a: string, b: string, top: string): void => {
  const arms = 6;
  k.tube([[0, 0, 0], [0.1, 0.5, 0.04], [-0.06, 1.0, 0], [0.14, 1.5, 0.06]], 0.17, 0.09, trunk, { seg: 7, grad: [0.7, 1] });
  for (let i = 0; i < arms; i++) {
    const t = i * 1.05 + hash(v, i) * 0.7, l = 0.95 + 0.5 * hash(v, i, 2), y0 = 0.85 + 0.12 * i;
    const e: V3 = [Math.cos(t) * l, y0 + 0.6 + 0.55 * hash(v, i, 3), Math.sin(t) * l * 0.85];
    k.tube([[0, y0, 0], [e[0] * 0.5, y0 + 0.26, e[2] * 0.5 + 0.08], e], 0.075, 0.03, trunk, { seg: 5 });
    k.blob(0.5, a, { at: e, s: [1.1, 0.72, 1], rough: 0.35, seed: v * 13 + i, seg: 9, sway: 0.08, top, grad: [0.72, 1.04] });
    k.leaves(0.52, 40, b, { at: e, s: [1.12, 0.76, 1.02], seed: v * 17 + i, size: 0.12, long: 1, sway: 0.1, top });
  }
  k.blob(0.62, a, { at: [0.05, 2.15, 0], s: [1.15, 0.75, 1.05], rough: 0.35, seed: v + 40, seg: 9, sway: 0.1, top, grad: [0.75, 1.05] });
  k.leaves(0.64, 52, b, { at: [0.05, 2.17, 0], s: [1.15, 0.78, 1.05], seed: v + 41, size: 0.12, long: 1, sway: 0.12, top });
};

const rock = (k: Kit, v: number, moss: string, stone: string): void => {
  k.blob(0.62, stone, { at: [0, 0.22, 0], s: [1.15, 0.78, 0.95], rough: 0.5, seed: v * 3 + 1, seg: 8, flat: true, top: moss, grad: [0.6, 1.1] });
  k.blob(0.34, stone, { at: [0.62, 0.1, 0.24], s: [1.1, 0.75, 1], rough: 0.5, seed: v * 3 + 2, seg: 7, flat: true, grad: [0.6, 1.1] });
  if (v % 2) k.blob(0.22, stone, { at: [-0.5, 0.06, 0.42], rough: 0.5, seed: v * 3 + 3, seg: 6, flat: true, grad: [0.6, 1.1] });
};

const bush = (k: Kit, v: number, a: string, top: string): void => {
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.36, r = 0.32 + 0.12 * hash(v, i);
    k.blob(r, a, { at: [x, r * 0.62, 0.12 * Math.sin(i * 2 + v)], rough: 0.32, seed: v * 5 + i, seg: 8, top, sway: 0.04, grad: [0.62, 1.04] });
    k.leaves(r * 1.02, 22, top, { at: [x, r * 0.66, 0.12 * Math.sin(i * 2 + v)], seed: v * 5 + i, size: 0.1, sway: 0.05 });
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

export type PoolFn = (pts: [number, number][], y: number) => void;

/** Everything that stands still. Returns how much ground it shades. */
export const buildProp = (k: Kit, kind: PropKind, v: number, pool: PoolFn): number => {
  switch (kind) {
    case 'house': house(k, v % 3); return 2.7;
    case 'gate': gate(k); return 1.4;
    case 'terrace': terrace(k, v, pool); return 0;
    case 'bamboo': bamboo(k, v); return 1.7;
    case 'pine': pine(k, v); return 1.2;
    case 'plum': blossom(k, v, '#4b342e', '#f090a8', '#ffb3c4', '#ffe0e6'); return 1.5;
    case 'maple': blossom(k, v, '#5a3d2e', '#d9562c', '#f0803a', '#ffb454'); return 1.5;
    case 'rock': rock(k, v, '#8f9a6a', '#8b8378'); return 0.9;
    case 'well': well(k); return 1.1;
    case 'haystack': haystack(k); return 1.1;
    case 'cart': cart(k); return 1;
    case 'fence': fence(k); return 0;
    case 'scarecrow': scarecrow(k); return 0.6;
    case 'shrinelet': shrinelet(k); return 0.9;
    default: return 0;
  }
};

export { bush, pine, rock };
