import { hash } from '../../core/math.ts';
import type { PropKind } from '../../data/types.ts';
import type { Kit, V3 } from '../kit.ts';

/** Buildings and things of the river towns, the desert and the snow mountains. */

const WOOD = '#8a5638', WOOD_D = '#5c3726', WHITE = '#f2ebe0', TILE = '#4a5568', TILE_L = '#7c8aa0', RED = '#c8352a', GOLD = '#e8b34a', STONE = '#b8b0a4', STONE_D = '#8d867e', GLOW = '#ffb648', SAND = '#d9a871', SAND_D = '#b07f50';
const TAU = Math.PI * 2;
const TWO = [-1, 1] as const;

const pane = (k: Kit, x: number, y: number, z: number, w: number, h: number, turn = 0): void => {
  k.group({ at: [x, y, z], rot: [0, turn, 0] }, () => {
    k.box(w + 0.1, h + 0.1, 0.08, WOOD_D, { b: 0.02 });
    k.box(w, h, 0.05, GLOW, { at: [0, 0, 0.03], b: 0.01, emit: 1.05, grad: [0.85, 1.1] });
    for (const s of [-0.25, 0.25]) k.box(0.03, h, 0.03, WOOD_D, { at: [s * w, 0, 0.06], b: 0.005 });
    k.box(w, 0.03, 0.03, WOOD_D, { at: [0, h * 0.18, 0.06], b: 0.005 });
  });
};
/** Lanterns on a sagging cord. */
const garland = (k: Kit, a: V3, b: V3, n: number, sag: number, r = 0.11): void => {
  const p = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t];
  k.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map(p), 0.014, 0.014, '#4a2f28', { seg: 3 });
  for (let i = 0; i < n; i++) {
    const [x, y, z] = p((i + 0.5) / n);
    k.lantern(r, { at: [x, y - r * 1.5, z], glow: 1.7, color: i % 2 ? '#ffb13a' : '#f0482c' });
  }
};

/** Two floors, white walls, a signboard and a cloth over the counter. */
const shop = (k: Kit, v: number): void => {
  const c = ['#c23a2c', '#2f6f86', '#3f7a4e'][v % 3]!, w = 3.1, d = 2.3;
  k.box(w + 0.5, 0.26, d + 0.7, STONE, { at: [0, 0.05, 0.1], b: 0.05 });
  k.box(w, 1.35, d, WHITE, { at: [0, 0.85, 0], b: 0.04, grad: [0.75, 1.02] });
  for (const x of [-1, -0.34, 0.34, 1]) k.cyl(0.075, 0.085, 1.4, WOOD, { at: [x * (w / 2 - 0.02), 0.85, d / 2 + 0.03], seg: 7 });
  k.box(w * 0.94, 0.5, 0.42, WOOD, { at: [0, 0.44, d / 2 + 0.12], b: 0.03 });
  k.box(w * 0.86, 0.62, 0.05, GLOW, { at: [0, 1.05, d / 2 + 0.01], b: 0.01, emit: 0.95, grad: [0.8, 1.1] });
  // Goods on the counter.
  for (let i = 0; i < 9; i++) k.blob(0.1, ['#e8792c', '#f3c94e', '#c8352a', '#8fb04a'][(i + v) % 4]!, { at: [-1.2 + i * 0.3, 0.76, d / 2 + 0.16 + 0.06 * Math.sin(i * 4)], rough: 0.1, seed: i, seg: 6 });
  // Striped cloth.
  k.sheet(12, 3, (u, t) => [(u - 0.5) * (w + 0.3), 1.72 - t * 0.42 - 0.05 * Math.sin(u * 12.5) * t, d / 2 + 0.05 + t * 0.85], c, { sway: 0.03, tint: (u) => (Math.floor(u * 11.99) % 2 ? 1 : 1.9), grad: [1, 1] });
  k.box(w + 0.2, 0.14, d + 0.2, WOOD, { at: [0, 1.56, 0], b: 0.02 });
  k.box(w - 0.3, 1.05, d - 0.3, WHITE, { at: [0, 2.12, 0], b: 0.04, grad: [0.8, 1.02] });
  for (const x of [-0.85, 0, 0.85]) pane(k, x, 2.12, d / 2 - 0.13, 0.62, 0.62);
  pane(k, -w / 2 + 0.14, 2.12, 0, 0.8, 0.6, -Math.PI / 2);
  pane(k, w / 2 - 0.14, 2.12, 0, 0.8, 0.6, Math.PI / 2);
  k.hip(w + 0.8, d + 0.9, 1.0, TILE, { at: [0, 2.62, 0], len: w * 0.7, ridge: TILE_L, edge: WOOD_D, lift: 0.36 });
  // Hanging signs.
  k.box(0.08, 0.06, 0.7, WOOD_D, { at: [w / 2 + 0.05, 2.2, d / 2 + 0.2], b: 0.01 });
  k.box(0.07, 0.86, 0.36, c, { at: [w / 2 + 0.05, 1.72, d / 2 + 0.36], b: 0.02 });
  for (let i = 0; i < 2; i++) k.box(0.09, 0.22, 0.22, GOLD, { at: [w / 2 + 0.05, 1.92 - i * 0.36, d / 2 + 0.36], b: 0.03, emit: 0.3 });
  garland(k, [-w / 2 - 0.1, 1.62, d / 2 + 0.86], [w / 2 + 0.1, 1.62, d / 2 + 0.86], 5, 0.16);
};

const stall = (k: Kit, v: number): void => {
  const c = ['#e0523a', '#3b7d8e', '#d99a2e', '#7a4f9a'][v % 4]!;
  for (const x of TWO) for (const z of TWO) k.cyl(0.045, 0.05, 1.5 + (z < 0 ? 0.3 : 0), WOOD, { at: [x * 0.92, 0.72 + (z < 0 ? 0.15 : 0), z * 0.56], seg: 6 });
  k.box(2.0, 0.09, 1.1, WOOD, { at: [0, 0.66, 0], b: 0.02 });
  k.box(1.96, 0.54, 0.05, WOOD_D, { at: [0, 0.38, 0.52], b: 0.02 });
  k.sheet(10, 3, (u, t) => [(u - 0.5) * 2.3, 1.84 - t * 0.44 - 0.06 * Math.sin(u * Math.PI * 5) ** 2 * t, -0.74 + t * 1.6], c, { sway: 0.03, tint: (u) => (Math.floor(u * 9.99) % 2 ? 1 : 1.85), grad: [1, 1] });
  for (let i = 0; i < 12; i++) {
    const x = -0.78 + (i % 6) * 0.31, z = i < 6 ? 0.25 : -0.12;
    if (v % 2) {
      // Steamers with buns.
      if (i < 6 && i % 2 === 0) {
        k.cyl(0.2, 0.2, 0.16, '#d8b06a', { at: [x + 0.12, 0.79, 0.12], seg: 10 });
        for (let j = 0; j < 4; j++) k.ball(0.075, '#fff6ea', { at: [x + 0.12 + 0.09 * Math.cos(j * 1.57), 0.89, 0.12 + 0.09 * Math.sin(j * 1.57)], seg: 6 });
      }
    } else k.blob(0.12, ['#e8792c', '#f3c94e', '#d23a2c', '#9cc255'][i % 4]!, { at: [x, 0.8, z], rough: 0.1, seed: i, seg: 6 });
  }
  for (const s of TWO) k.lantern(0.15, { at: [s * 0.98, 1.2, 0.72], glow: 1.8, color: s > 0 ? '#ffb13a' : '#f0482c' });
};

/** A tall tower of roofs, seen from everywhere on the map. */
const pagoda = (k: Kit, v: number): void => {
  const tiers = 5 + (v % 2) * 2, sides = 8;
  k.cyl(1.9, 2.05, 0.4, STONE, { at: [0, 0.12, 0], seg: 8, b: 0.06 });
  k.cyl(1.6, 1.7, 0.24, STONE_D, { at: [0, 0.4, 0], seg: 8, b: 0.04 });
  let y = 0.5;
  for (let i = 0; i < tiers; i++) {
    const r = 1.25 * (1 - i * (0.55 / tiers)), h = 1.0 - i * 0.05;
    k.cyl(r * 0.94, r, h, '#e9ddc8', { at: [0, y + h / 2, 0], seg: sides, grad: [0.7, 1.02] });
    for (let s = 0; s < sides; s++) {
      const a = ((s + 0.5) / sides) * TAU;
      k.cyl(0.055, 0.06, h, RED, { at: [Math.cos(a) * r * 1.0, y + h / 2, Math.sin(a) * r * 1.0], seg: 5 });
      const b = (s / sides) * TAU;
      k.box(r * 0.34, h * 0.5, 0.06, GLOW, { at: [Math.cos(b) * r * 0.93, y + h * 0.48, Math.sin(b) * r * 0.93], rot: [0, Math.PI / 2 - b, 0], b: 0.02, emit: 0.9 });
    }
    y += h;
    k.spire(sides, r + 0.62, 0.62, TILE, { at: [0, y - 0.06, 0], lift: 0.22, ridge: TILE_L, edge: '#7a2a20', turn: Math.PI / 8 });
    y += 0.3;
  }
  k.cyl(0.05, 0.14, 0.9, GOLD, { at: [0, y + 0.55, 0], seg: 8, emit: 0.15 });
  for (let i = 0; i < 4; i++) k.ring(0.2 - i * 0.03, 0.035, GOLD, { at: [0, y + 0.42 + i * 0.17, 0], seg: 10, emit: 0.15 });
  k.ball(0.11, '#ffd77a', { at: [0, y + 1.1, 0], seg: 8, emit: 0.9 });
};

/** A black-awning boat, low in the water. */
const boat = (k: Kit, v: number): void => {
  k.sheet(14, 8, (u, t) => {
    const a = (u - 0.5) * 2, w = 0.62 * (1 - Math.abs(a) ** 2.6) + 0.06, s = (t - 0.5) * 2, up = 0.42 * Math.abs(a) ** 2.4;
    return [a * 2.0, -0.2 + 0.46 * s * s + up, s * w];
  }, '#6a4630', { grad: [0.6, 1.05] });
  k.box(2.9, 0.05, 0.86, WOOD, { at: [0, 0.08, 0], b: 0.02 });
  k.sheet(10, 8, (u, t) => {
    const a = Math.PI * t;
    return [(u - 0.5) * 1.7 + 0.1, 0.12 + Math.sin(a) * 0.66, Math.cos(a) * 0.52];
  }, '#3a3f4c', { tint: (u) => (Math.floor(u * 10) % 2 ? 0.9 : 1.25), grad: [0.8, 1.05] });
  for (const s of [-0.75, 0.95]) k.ring(0.54, 0.035, '#b98a52', { at: [s, 0.12, 0], rot: [Math.PI / 2, 0, Math.PI / 2], seg: 16, arc: Math.PI });
  k.lantern(0.15, { at: [-1.35, 0.72, 0], glow: 1.9, color: v % 2 ? '#ffb13a' : '#f0482c' });
  k.cyl(0.02, 0.025, 0.9, WOOD_D, { at: [-1.35, 0.52, 0.0], rot: [0, 0, 0.1], seg: 5 });
  k.cyl(0.022, 0.022, 2.3, WOOD, { at: [1.5, 0.55, 0.32], rot: [0.5, 0, -1.05], seg: 5 });
};

const jetty = (k: Kit): void => {
  for (let i = 0; i < 9; i++) k.box(0.27, 0.07, 1.15, i % 2 ? WOOD : '#9a6644', { at: [-1.2 + i * 0.3, 0.42, 0], rot: [0, 0.02 * Math.sin(i * 3), 0], b: 0.015 });
  for (const x of [-1.2, 0, 1.2]) for (const z of TWO) k.cyl(0.06, 0.07, 1.5, WOOD_D, { at: [x, 0.1, z * 0.52], seg: 6 });
  k.ring(0.15, 0.035, '#d9c39a', { at: [1.2, 0.56, 0.52], seg: 10 });
  k.box(0.42, 0.3, 0.36, '#9a6a3e', { at: [-0.8, 0.6, -0.24], b: 0.03 });
  k.lantern(0.13, { at: [1.2, 1.0, -0.52], glow: 1.8 });
};

const lotus = (k: Kit, v: number): void => {
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + v, d = 0.28 + 1.05 * Math.sqrt(hash(i, v)), r = 0.2 + 0.17 * hash(i, v, 2), x = Math.cos(a) * d, z = Math.sin(a) * d * 0.8;
    k.cyl(r, r * 0.92, 0.025, '#5f9a52', { at: [x, 0.03 + 0.05 * (i % 3), z], seg: 12, top: '#8cc06a', grad: [0.9, 1.05], sway: 0.01 });
  }
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2 + v * 1.7, x = Math.cos(a) * 0.55, z = Math.sin(a) * 0.42, y = 0.34 + 0.1 * i;
    k.cyl(0.014, 0.018, y, '#6f9a4a', { at: [x, y / 2, z], seg: 4, sway: 0.03 });
    for (const [n, r, t] of [[7, 0.15, 0.75], [5, 0.1, 0.3]] as const) for (let j = 0; j < n; j++) {
      const b = (j / n) * TAU + r * 9;
      k.ball(0.075, '#ff9fbc', { at: [x + Math.cos(b) * r * 0.62, y + 0.06, z + Math.sin(b) * r * 0.62], s: [0.55, 1.35, 0.55], rot: [Math.sin(b) * t, 0, -Math.cos(b) * t], seg: 6, top: '#fff0f4', sway: 0.03 });
    }
    k.ball(0.045, '#f3c94e', { at: [x, y + 0.09, z], seg: 6, sway: 0.03 });
  }
};

/** A stone memorial arch across the road; the road runs through it along z. */
const arch = (k: Kit): void => {
  for (const s of TWO) for (const [x, h] of [[1.55, 3.0], [2.75, 2.2]] as const) {
    k.box(0.62, 0.4, 0.8, STONE_D, { at: [s * x, 0.15, 0], b: 0.06 });
    k.box(0.32, h, 0.36, STONE, { at: [s * x, 0.3 + h / 2, 0], b: 0.05, grad: [0.72, 1.04] });
    k.blob(0.2, STONE, { at: [s * x, 0.52, 0.42], rough: 0.2, seed: x * 3, seg: 7 });
  }
  k.box(3.5, 0.34, 0.3, STONE, { at: [0, 2.75, 0], b: 0.05 });
  k.box(3.5, 0.26, 0.28, STONE, { at: [0, 3.28, 0], b: 0.05 });
  k.box(1.3, 0.34, 0.2, '#6f7f8f', { at: [0, 3.02, 0.03], b: 0.03 });
  for (const x of [-0.34, 0, 0.34]) k.box(0.2, 0.2, 0.03, GOLD, { at: [x, 3.02, 0.14], b: 0.03, emit: 0.35 });
  for (const s of TWO) {
    k.box(1.2, 0.26, 0.26, STONE, { at: [s * 2.15, 2.1, 0], b: 0.04 });
    k.hip(1.9, 1.1, 0.46, '#7f8b98', { at: [s * 2.2, 2.52, 0], len: 0.9, ridge: '#aab4be', lift: 0.26 });
    k.lantern(0.2, { at: [s * 1.0, 2.36, 0.05], glow: 1.7 });
  }
  k.hip(3.9, 1.4, 0.66, '#7f8b98', { at: [0, 3.44, 0], len: 2.3, ridge: '#aab4be', lift: 0.36 });
};

/** A seated guardian, weathered. */
const statue = (k: Kit, v: number): void => {
  const c = v % 2 ? '#c9a274' : STONE;
  k.box(1.5, 0.4, 1.3, STONE_D, { at: [0, 0.14, 0], b: 0.07 });
  k.cyl(0.62, 0.72, 0.26, c, { at: [0, 0.46, 0], seg: 12, b: 0.06 });
  k.blob(0.62, c, { at: [0, 0.8, 0.04], s: [1.15, 0.5, 0.95], rough: 0.12, seed: 3, seg: 10, grad: [0.7, 1.04] });
  k.blob(0.46, c, { at: [0, 1.28, 0], s: [0.95, 1.2, 0.8], rough: 0.1, seed: 5, seg: 10, grad: [0.75, 1.04] });
  for (const s of TWO) {
    k.limb([s * 0.42, 1.5, 0], [s * 0.5, 1.08, 0.2], 0.13, c, { r2: 0.11 });
    k.limb([s * 0.5, 1.06, 0.22], [s * 0.1, 0.98, 0.42], 0.11, c, { r2: 0.08 });
    k.ball(0.07, c, { at: [s * 0.27, 1.95, 0], s: [0.5, 1.6, 0.7], seg: 6 });
  }
  k.ball(0.28, c, { at: [0, 1.98, 0.02], s: [1, 1.14, 1], grad: [0.8, 1.04] });
  k.ball(0.13, c, { at: [0, 2.3, 0], seg: 7 });
  k.ring(0.52, 0.045, GOLD, { at: [0, 1.96, -0.2], rot: [Math.PI / 2, 0, 0], seg: 20, emit: 0.25 });
};

const ruin = (k: Kit, v: number): void => {
  const c = '#cba57a', d = '#a87c54';
  k.box(3.2, 0.24, 2.0, d, { at: [0, 0.04, 0], b: 0.05 });
  for (let i = 0; i < 4; i++) {
    const h = [2.1, 1.3, 0.7, 1.7][(i + v) % 4]!, x = -1.2 + i * 0.8;
    k.cyl(0.19, 0.22, h, c, { at: [x, 0.14 + h / 2, -0.5], seg: 9, grad: [0.7, 1.05] });
    k.cyl(0.27, 0.25, 0.14, d, { at: [x, 0.2, -0.5], seg: 9 });
    if (h > 1.6) k.box(0.52, 0.16, 0.52, d, { at: [x, 0.2 + h, -0.5], b: 0.03 });
  }
  k.cyl(0.2, 0.2, 1.4, c, { at: [0.5, 0.32, 0.55], rot: [0.1, 0.5, Math.PI / 2 - 0.08], seg: 9, grad: [0.8, 1.05] });
  k.blob(0.3, d, { at: [-0.9, 0.3, 0.6], rough: 0.4, seed: v + 2, seg: 7, flat: true });
  k.blob(0.2, c, { at: [-0.3, 0.24, 0.8], rough: 0.4, seed: v + 5, seg: 6, flat: true });
};

/** A caravan tent. */
const tent = (k: Kit, v: number): void => {
  const c = ['#d9563a', '#e0a23c', '#3f7f8c'][v % 3]!;
  k.sheet(16, 5, (u, t) => {
    const a = u * TAU + 0.4, r = 1.35 * (1 - t) ** 0.75 + 0.02, w = 1 + 0.06 * Math.cos(u * TAU * 8);
    return [Math.cos(a) * r * w, 0.02 + 1.95 * t ** 0.9, Math.sin(a) * r * w];
  }, c, { tint: (u) => (Math.floor(u * 15.99) % 2 ? 1 : 1.7), grad: [0.72, 1.05] });
  k.cyl(0.035, 0.035, 0.5, WOOD_D, { at: [0, 2.1, 0], seg: 5 });
  k.slab([[0, 0], [0.5, 0.1], [0, 0.26]], 0.02, '#ffd06a', { at: [0, 2.08, 0], sway: 0.12 });
  k.box(0.6, 0.9, 0.05, '#4a2c22', { at: [0, 0.45, 1.02], rot: [-0.5, 0, 0], b: 0.02 });
  k.box(0.4, 0.7, 0.05, GLOW, { at: [0, 0.38, 1.07], rot: [-0.5, 0, 0], b: 0.02, emit: 0.8 });
  k.lantern(0.14, { at: [0.7, 0.8, 1.05], glow: 1.7 });
  for (let i = 0; i < 3; i++) k.blob(0.2, ['#a8693a', '#8c5a38', '#c98d4e'][i]!, { at: [-1.25 + i * 0.24, 0.16, 0.86 + 0.2 * i], s: [1, 0.85, 1], rough: 0.14, seed: i, seg: 7 });
};

const jar = (k: Kit, v: number): void => {
  for (let i = 0; i < 4; i++) {
    const a = i * 1.9 + v, x = Math.cos(a) * 0.45 * (i ? 1 : 0), z = Math.sin(a) * 0.45 * (i ? 1 : 0), s = 0.75 + 0.4 * hash(i, v), c = ['#a8573a', '#7d4a38', '#c07a4a', '#5f6f78'][(i + v) % 4]!;
    k.cyl(0.2 * s, 0.13 * s, 0.22 * s, c, { at: [x, 0.11 * s, z], seg: 12, grad: [0.7, 1] });
    k.cyl(0.13 * s, 0.22 * s, 0.24 * s, c, { at: [x, 0.34 * s, z], seg: 12 });
    k.ring(0.13 * s, 0.03 * s, c, { at: [x, 0.47 * s, z], seg: 12 });
    if (i % 2 === 0) k.box(0.2 * s, 0.14 * s, 0.02, '#d9382a', { at: [x, 0.3 * s, z + 0.215 * s], b: 0.01 });
  }
};

/** The great hall. */
const temple = (k: Kit): void => {
  const w = 6, d = 3.4;
  for (let i = 0; i < 3; i++) k.box(w + 2.2 - i * 0.6, 0.26, d + 2.2 - i * 0.6, i % 2 ? STONE_D : STONE, { at: [0, 0.08 + i * 0.24, 0.2 - i * 0.05], b: 0.05 });
  for (let i = 0; i < 4; i++) k.box(1.6, 0.18, 0.34, STONE, { at: [0, 0.06 + i * 0.16, d / 2 + 1.6 - i * 0.26], b: 0.03 });
  const y = 0.7;
  k.box(w, 1.7, d, '#d9cdb8', { at: [0, y + 0.85, 0], b: 0.04, grad: [0.72, 1.02] });
  for (let i = 0; i < 7; i++) k.cyl(0.13, 0.14, 1.8, RED, { at: [-w / 2 + (i * w) / 6, y + 0.9, d / 2 + 0.42], seg: 9, grad: [0.78, 1.04] });
  for (const x of [-2, -1, 1, 2]) pane(k, x, y + 0.9, d / 2 + 0.02, 0.72, 1.0);
  k.box(0.9, 1.35, 0.08, '#8a2a20', { at: [0, y + 0.7, d / 2 + 0.02], b: 0.02 });
  k.box(0.68, 1.15, 0.06, GLOW, { at: [0, y + 0.64, d / 2 + 0.05], b: 0.02, emit: 1.1 });
  k.box(w + 1.0, 0.2, d + 1.0, '#2f6b66', { at: [0, y + 1.78, 0.1], b: 0.03 });
  k.box(w + 1.1, 0.07, d + 1.1, GOLD, { at: [0, y + 1.66, 0.1], b: 0.02 });
  k.hip(w + 2.6, d + 2.6, 1.0, '#c98a2c', { at: [0, y + 1.86, 0.1], len: w * 0.95, ridge: '#f0c25a', edge: '#7a2a20', lift: 0.5 });
  k.box(w * 0.86, 0.6, d * 0.62, '#b8402f', { at: [0, y + 2.75, 0], b: 0.04 });
  k.box(1.3, 0.5, 0.1, '#1f2b52', { at: [0, y + 2.78, d * 0.31 + 0.06], b: 0.03 });
  for (const x of [-0.36, 0, 0.36]) k.box(0.24, 0.24, 0.03, '#ffd77a', { at: [x, y + 2.78, d * 0.31 + 0.13], b: 0.03, emit: 0.7 });
  k.hip(w + 1.6, d + 0.9, 1.35, '#c98a2c', { at: [0, y + 3.02, 0], len: w * 0.86, ridge: '#f0c25a', edge: '#7a2a20', lift: 0.62 });
  for (const s of TWO) {
    k.lantern(0.24, { at: [s * 1.5, y + 1.3, d / 2 + 0.72], glow: 1.7 });
    k.lantern(0.24, { at: [s * 2.9, y + 1.3, d / 2 + 0.72], glow: 1.7 });
    k.ball(0.14, '#f0c25a', { at: [s * w * 0.43, y + 4.4, 0], s: [0.8, 1.5, 0.6], seg: 7 });
  }
  k.cyl(0.34, 0.26, 0.4, '#8a6a3a', { at: [0, 0.5, d / 2 + 2.1], seg: 10 });
  k.blob(0.14, '#ff9a3c', { at: [0, 0.74, d / 2 + 2.1], seg: 6, emit: 1.4 });
};

/** Strings of paper flags from a mast. */
const banner = (k: Kit, v: number): void => {
  const c = ['#d9382a', '#3b6fb0', '#e8b34a', '#f2ebe0', '#3f8a5a'];
  k.cyl(0.06, 0.08, 3.2, WOOD_D, { at: [0, 1.5, 0], seg: 6 });
  k.ball(0.11, GOLD, { at: [0, 3.16, 0], seg: 7, emit: 0.2 });
  for (let q = 0; q < 4; q++) {
    const a = q * 1.57 + 0.5 + v, e: V3 = [Math.cos(a) * 2.1, 0.5, Math.sin(a) * 1.8], p = (t: number): V3 => [e[0] * t, 3.0 + (e[1] - 3.0) * t - Math.sin(t * Math.PI) * 0.34, e[2] * t];
    k.tube([0, 0.25, 0.5, 0.75, 1].map(p), 0.012, 0.012, '#e8dcc8', { seg: 3 });
    k.cyl(0.04, 0.05, 0.6, WOOD_D, { at: [e[0], 0.26, e[2]], seg: 5 });
    for (let i = 0; i < 7; i++) {
      const [x, y, z] = p((i + 0.7) / 7.6);
      k.slab([[-0.11, 0], [0.11, 0], [0.11, -0.24], [0, -0.3], [-0.11, -0.24]], 0.012, c[(i + q) % 5]!, { at: [x, y, z], rot: [0, -a, 0], sway: 0.16 });
    }
  }
};

const steps = (k: Kit): void => {
  for (let i = 0; i < 7; i++) k.box(2.4, 0.3, 0.52, i % 2 ? STONE : '#c6beb2', { at: [0, 0.02 + i * 0.2, 1.5 - i * 0.48], b: 0.04 });
  for (const s of TWO) for (let i = 0; i < 4; i++) {
    k.box(0.26, 0.8, 0.26, STONE_D, { at: [s * 1.35, 0.36 + i * 0.4, 1.4 - i * 0.96], b: 0.04 });
    k.ball(0.15, STONE, { at: [s * 1.35, 0.86 + i * 0.4, 1.4 - i * 0.96], seg: 7 });
  }
};

const bell = (k: Kit): void => {
  k.box(2.1, 0.36, 2.1, STONE, { at: [0, 0.1, 0], b: 0.06 });
  for (const x of TWO) for (const z of TWO) k.cyl(0.1, 0.12, 2.1, RED, { at: [x * 0.78, 1.25, z * 0.78], seg: 8, grad: [0.78, 1.04] });
  k.box(1.9, 0.16, 1.9, '#2f6b66', { at: [0, 2.3, 0], b: 0.03 });
  k.cyl(0.24, 0.5, 0.86, '#8a7434', { at: [0, 1.5, 0], seg: 16, b: 0.08, grad: [0.7, 1.15] });
  k.ring(0.46, 0.05, '#b79a4a', { at: [0, 1.14, 0], seg: 18 });
  k.ring(0.36, 0.03, '#b79a4a', { at: [0, 1.56, 0], seg: 18 });
  k.cyl(0.03, 0.03, 0.4, WOOD_D, { at: [0, 2.08, 0], seg: 5 });
  k.cyl(0.08, 0.08, 1.1, WOOD, { at: [0.95, 1.3, 0], rot: [0, 0, Math.PI / 2], seg: 7 });
  k.spire(4, 2.05, 0.95, '#c98a2c', { at: [0, 2.4, 0], lift: 0.42, ridge: '#f0c25a', edge: '#7a2a20', turn: Math.PI / 4 });
  k.ball(0.13, '#ffd77a', { at: [0, 3.42, 0], seg: 7, emit: 0.6 });
};

const ice = (k: Kit, v: number): void => {
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + v, d = 0.55 * Math.sqrt(hash(i, v)) * (i ? 1 : 0), h = (i ? 0.5 + 0.8 * hash(i, v, 2) : 1.7), t = 0.42 * d;
    k.cyl(0.005, 0.13 + 0.07 * (i ? 0 : 1), h, '#a8dcf4', { at: [Math.cos(a) * d * 1.3, h * 0.42, Math.sin(a) * d], rot: [Math.sin(a) * t * 1.4, 0, -Math.cos(a) * t * 1.4], seg: 5, top: '#f2fbff', grad: [0.7, 1.15], emit: 0.12 });
  }
};

/** A white dagoba with prayer rings. */
const stupa = (k: Kit): void => {
  k.box(2.4, 0.4, 2.4, STONE, { at: [0, 0.12, 0], b: 0.06 });
  k.box(1.9, 0.34, 1.9, WHITE, { at: [0, 0.46, 0], b: 0.05 });
  k.box(1.5, 0.3, 1.5, WHITE, { at: [0, 0.76, 0], b: 0.05 });
  k.blob(0.78, WHITE, { at: [0, 1.36, 0], s: [1, 0.86, 1], rough: 0.02, seed: 1, seg: 14, grad: [0.76, 1.04] });
  k.box(0.34, 0.44, 0.06, '#8a2a20', { at: [0, 1.3, 0.76], b: 0.04 });
  k.box(0.2, 0.3, 0.05, GLOW, { at: [0, 1.28, 0.79], b: 0.03, emit: 1.1 });
  k.box(0.46, 0.26, 0.46, GOLD, { at: [0, 2.06, 0], b: 0.04 });
  for (let i = 0; i < 8; i++) k.cyl(0.26 - i * 0.024, 0.28 - i * 0.024, 0.09, i % 2 ? '#c98a2c' : GOLD, { at: [0, 2.26 + i * 0.12, 0], seg: 12 });
  k.cyl(0.32, 0.36, 0.05, GOLD, { at: [0, 3.26, 0], seg: 12 });
  k.ball(0.1, '#ffd77a', { at: [0, 3.42, 0], seg: 8, emit: 0.8 });
};

const drumstand = (k: Kit): void => {
  k.box(1.7, 0.24, 1.2, STONE, { at: [0, 0.08, 0], b: 0.05 });
  for (const s of TWO) {
    k.limb([s * 0.7, 0.15, 0.34], [s * 0.6, 1.24, 0], 0.06, WOOD);
    k.limb([s * 0.7, 0.15, -0.34], [s * 0.6, 1.24, 0], 0.06, WOOD);
  }
  k.cyl(0.62, 0.62, 0.66, RED, { at: [0, 1.22, 0], rot: [Math.PI / 2, 0, 0], seg: 20, b: 0.1 });
  for (const s of TWO) {
    k.cyl(0.55, 0.55, 0.03, '#f0e2c0', { at: [0, 1.22, s * 0.34], rot: [Math.PI / 2, 0, 0], seg: 20 });
    k.ring(0.57, 0.03, GOLD, { at: [0, 1.22, s * 0.33], rot: [Math.PI / 2, 0, 0], seg: 20 });
  }
};

/** Racks of rockets, waiting for midnight. */
const firework = (k: Kit, v: number): void => {
  k.box(1.5, 0.08, 0.9, WOOD, { at: [0, 0.28, 0], b: 0.02 });
  for (const x of TWO) for (const z of TWO) k.cyl(0.04, 0.05, 0.36, WOOD_D, { at: [x * 0.66, 0.12, z * 0.36], seg: 5 });
  for (let i = 0; i < 12; i++) {
    const x = -0.55 + (i % 6) * 0.22, z = i < 6 ? 0.2 : -0.18, h = 0.5 + 0.22 * hash(i, v);
    k.cyl(0.085, 0.085, h, i % 3 ? '#d9382a' : '#e8a83a', { at: [x, 0.32 + h / 2, z], seg: 8 });
    k.ring(0.086, 0.016, '#ffd77a', { at: [x, 0.36 + h * 0.8, z], seg: 8 });
    k.cyl(0.006, 0.012, 0.16, '#f2e2c0', { at: [x, 0.4 + h, z], seg: 3 });
  }
};

/** A clay soldier up to the waist in sand. */
const clayman = (k: Kit, v: number): void => {
  for (let i = 0; i < 3; i++) {
    const x = (i - 1) * 0.72, z = 0.2 * Math.sin(i * 2 + v), y = -0.25 - 0.25 * hash(i, v), t = 0.16 * (hash(i, v, 3) - 0.5), c = '#b07a54';
    k.group({ at: [x, y, z], rot: [t, 0.3 * (hash(i, v, 4) - 0.5), t] }, () => {
      k.cyl(0.24, 0.3, 0.9, c, { at: [0, 0.5, 0], seg: 9, grad: [0.7, 1.02] });
      for (let r = 0; r < 3; r++) k.ring(0.27, 0.022, '#8f5f40', { at: [0, 0.42 + r * 0.17, 0], seg: 9 });
      for (const s of TWO) k.limb([s * 0.28, 0.86, 0], [s * 0.33, 0.5, 0.1], 0.08, c);
      k.ball(0.19, c, { at: [0, 1.12, 0], s: [0.95, 1.12, 1], seg: 9 });
      k.ball(0.09, '#8f5f40', { at: [0.05, 1.36, -0.03], seg: 6 });
    });
  }
};

/** Rammed earth, broken by the years. Runs along x. */
const wall = (k: Kit, v: number): void => {
  for (let i = 0; i < 5; i++) {
    const x = -2 + i, h = 1.5 + 0.75 * hash(i, v) * (i % 4 ? 1 : 0.4);
    k.box(1.04, h, 1.0, i % 2 ? SAND : '#d1a06a', { at: [x, h / 2 - 0.1, 0], tx: 0.96, tz: 0.72, b: 0.07, grad: [0.66, 1.05] });
    for (let j = 0; j < 3; j++) k.box(1.05, 0.03, 1.0 * (1 - 0.1 * j), SAND_D, { at: [x, 0.3 + j * 0.42, 0], b: 0.01 });
    if (h > 1.85) k.box(0.42, 0.3, 0.62, SAND, { at: [x + 0.15, h, 0], b: 0.06 });
  }
  k.blob(0.34, SAND_D, { at: [1.6, 0.1, 0.8], rough: 0.4, seed: v, seg: 7, flat: true });
  k.blob(0.24, SAND, { at: [-1.1, 0.08, 0.78], rough: 0.4, seed: v + 4, seg: 6, flat: true });
};

/** A beacon tower with a fire on top. */
const tower = (k: Kit): void => {
  k.box(2.5, 0.3, 2.5, SAND_D, { at: [0, 0.06, 0], b: 0.06 });
  k.box(2.1, 3.0, 2.1, SAND, { at: [0, 1.6, 0], tx: 0.76, tz: 0.76, b: 0.08, grad: [0.62, 1.05] });
  for (let j = 0; j < 6; j++) k.box(2.12 - j * 0.085, 0.03, 2.12 - j * 0.085, SAND_D, { at: [0, 0.5 + j * 0.46, 0], b: 0.01 });
  k.box(1.96, 0.2, 1.96, SAND_D, { at: [0, 3.14, 0], b: 0.04 });
  for (let i = 0; i < 12; i++) {
    const s = i % 3 - 1, e = Math.floor(i / 3), a = (e * Math.PI) / 2, x = s * 0.68, z = 0.86;
    k.box(0.36, 0.34, 0.2, SAND, { at: [x * Math.cos(a) + z * Math.sin(a), 3.4, -x * Math.sin(a) + z * Math.cos(a)], rot: [0, a, 0], b: 0.04 });
  }
  k.box(0.5, 0.8, 0.1, WOOD_D, { at: [0, 0.6, 1.0], b: 0.03 });
  k.cyl(0.34, 0.24, 0.34, '#4a3a34', { at: [0, 3.42, 0], seg: 9 });
  k.blob(0.28, '#ff8a2c', { at: [0, 3.72, 0], s: [1, 1.35, 1], seg: 8, emit: 2.2, top: '#ffd45a', sway: 0.2 });
  k.box(0.06, 1.0, 0.03, WOOD_D, { at: [0.85, 3.9, -0.7], b: 0.01 });
  k.slab([[0, 0], [0.8, 0.02], [0.8, 0.44], [0, 0.46]], 0.02, RED, { at: [0.88, 3.9, -0.7], sway: 0.16 });
};

/** A bridge along x, `len` long, whose deck rises `rise` in the middle. */
export const bridge = (k: Kit, len: number, rise: number, style: 'wood' | 'stone' | 'brick'): void => {
  const deck = (u: number): number => rise * Math.cos((u - 0.5) * Math.PI), c = style === 'wood' ? WOOD : style === 'stone' ? '#c4bcb0' : '#cf9f6c', d = style === 'wood' ? WOOD_D : style === 'stone' ? STONE_D : SAND_D, n = Math.round(len / 0.34);
  const slope = (u: number): number => Math.atan2(-rise * Math.PI * Math.sin((u - 0.5) * Math.PI), len);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    k.box(len / n - 0.02, 0.14, 2.5, i % 2 ? c : style === 'wood' ? '#9a6644' : style === 'stone' ? '#b5ada1' : '#c4935f', { at: [(u - 0.5) * len, deck(u) - 0.05, 0], rot: [0, 0, slope(u)], b: 0.02 });
  }
  const posts = Math.max(3, Math.round(len / 1.05));
  for (const s of TWO) {
    const z = s * 1.27;
    k.tube([0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((u) => [(u - 0.5) * len, deck(u) + 0.52, z] as V3), 0.055, 0.055, style === 'wood' ? RED : c, { seg: 6 });
    k.tube([0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map((u) => [(u - 0.5) * len, deck(u) - 0.02, z] as V3), 0.1, 0.1, d, { seg: 6 });
    for (let i = 0; i <= posts; i++) {
      const u = i / posts;
      if (style === 'wood') k.cyl(0.06, 0.07, 0.72, RED, { at: [(u - 0.5) * len, deck(u) + 0.28, z], seg: 6 });
      else k.box(0.18, 0.7, 0.18, c, { at: [(u - 0.5) * len, deck(u) + 0.28, z], b: 0.03 });
      k.ball(0.09, style === 'wood' ? GOLD : '#d8d0c4', { at: [(u - 0.5) * len, deck(u) + 0.68, z], seg: 7 });
    }
    if (style !== 'wood') {
      // The arch underneath, as a dark opening.
      k.sheet(18, 1, (u, t) => {
        const x = (u - 0.5) * len, y0 = deck(u) - 0.1, a = Math.max(0, 1 - (x / (len * 0.36)) ** 2), low = -1.3 + (deck(0.5) + 1.0) * Math.sqrt(a);
        return [x, t ? y0 : Math.min(y0, low), z * 0.99];
      }, d, { grad: [0.66, 1.02] });
    } else for (let i = 1; i < posts; i++) k.cyl(0.08, 0.09, 1.7, WOOD_D, { at: [(i / posts - 0.5) * len, deck(i / posts) - 0.9, z * 0.82], seg: 6 });
  }
};

/** Returns how much ground it shades. */
export const far = (k: Kit, kind: PropKind, v: number): number => {
  switch (kind) {
    case 'shop': shop(k, v); return 2.7;
    case 'stall': stall(k, v); return 1.4;
    case 'pagoda': pagoda(k, v); return 2.6;
    case 'boat': boat(k, v); return 0;
    case 'jetty': jetty(k); return 0;
    case 'lotus': lotus(k, v); return 0;
    case 'arch': arch(k); return 0;
    case 'statue': statue(k, v); return 1.4;
    case 'ruin': ruin(k, v); return 2;
    case 'tent': tent(k, v); return 1.7;
    case 'jar': jar(k, v); return 0.8;
    case 'temple': temple(k); return 4.6;
    case 'banner': banner(k, v); return 0.4;
    case 'steps': steps(k); return 0;
    case 'bell': bell(k); return 1.6;
    case 'ice': ice(k, v); return 0.6;
    case 'stupa': stupa(k); return 1.7;
    case 'drumstand': drumstand(k); return 1.1;
    case 'firework': firework(k, v); return 0.9;
    case 'clayman': clayman(k, v); return 1;
    case 'wall': wall(k, v); return 1.6;
    case 'tower': tower(k); return 1.9;
    default: return 0;
  }
};
