import { hash } from '../../core/math.ts';
import type { PropKind } from '../../data/types.ts';
import type { Kit, V3 } from '../kit.ts';

/** One-of-a-kind things that give a single night its landmark. */

const WOOD = '#8a5638', WOOD_D = '#5c3726', RED = '#c8352a', RED_D = '#8a2a20', GOLD = '#e8b34a', STONE = '#b8b0a4', STONE_D = '#8d867e', GLOW = '#ffb648';
const TAU = Math.PI * 2;
const TWO = [-1, 1] as const;

/** The bronze cauldron that nobody will admit to having lit. */
const ding = (k: Kit): void => {
  const c = '#5f8f7c', d = '#3c6458', e = '#8fc0a4';
  for (let i = 0; i < 3; i++) k.cyl(2.7 - i * 0.42, 2.8 - i * 0.42, 0.24, i % 2 ? '#c9a274' : '#b88a5e', { at: [0, 0.08 + i * 0.2, 0], seg: 8, b: 0.04 });
  for (let i = 0; i < 3; i++) {
    const a = i * (TAU / 3) + Math.PI / 6, x = Math.cos(a), z = Math.sin(a);
    k.limb([x * 0.98, 1.4, z * 0.98], [x * 1.12, 0.62, z * 1.12], 0.24, d, { r2: 0.17 });
    k.ball(0.25, c, { at: [x * 1.02, 1.36, z * 1.02], seg: 8 });
  }
  k.cyl(1.32, 0.86, 1.1, c, { at: [0, 1.86, 0], seg: 28, b: 0.16, grad: [0.62, 1.1] });
  k.ring(1.34, 0.13, e, { at: [0, 2.42, 0], seg: 28 });
  k.ring(1.2, 0.045, e, { at: [0, 1.66, 0], seg: 28 });
  // The face on the side: two eyes, a brow and too many teeth.
  for (let q = 0; q < 4; q++) k.group({ at: [0, 1.96, 0], rot: [0, (q * Math.PI) / 2, 0] }, () => {
    for (const s of TWO) {
      k.ball(0.15, '#ffcf5c', { at: [s * 0.36, 0.1, 1.17], s: [1.1, 0.85, 0.5], seg: 8, emit: 1.2 });
      k.limb([s * 0.12, 0.26, 1.24], [s * 0.66, 0.36, 1.08], 0.07, e, { r2: 0.03 });
      k.ring(0.17, 0.035, e, { at: [s * 0.66, -0.12, 1.04], rot: [Math.PI / 2, 0, s * 0.5], seg: 10 });
    }
    k.box(0.12, 0.5, 0.1, e, { at: [0, 0.02, 1.2], b: 0.03 });
    for (let i = 0; i < 5; i++) k.cyl(0.05, 0.005, 0.16, '#d6ead8', { at: [(i - 2) * 0.17, -0.27, 1.05], seg: 4 });
  });
  for (const s of TWO) {
    k.ring(0.34, 0.09, c, { at: [s * 1.24, 2.74, 0], rot: [Math.PI / 2, 0, Math.PI / 2], seg: 14 });
  }
  k.cyl(1.2, 1.2, 0.05, '#ff8a2c', { at: [0, 2.34, 0], seg: 24, emit: 1.5, top: '#ffd45a' });
  for (let i = 0; i < 9; i++) k.blob(0.2 + 0.12 * hash(i, 2), i % 3 ? '#ff9a3c' : '#c0562a', { at: [Math.cos(i * 2.4) * 0.8 * Math.sqrt(hash(i, 1)), 2.4, Math.sin(i * 2.4) * 0.8 * Math.sqrt(hash(i, 1))], seed: i, seg: 6, emit: i % 3 ? 1.4 : 0.2 });
};

/** A bridal sedan chair, put down for a moment. */
const sedan = (k: Kit): void => {
  for (const s of TWO) k.cyl(0.05, 0.05, 3.7, WOOD_D, { at: [0, 0.72, s * 0.52], rot: [0, 0, Math.PI / 2], seg: 6 });
  k.box(1.15, 0.14, 1.1, WOOD_D, { at: [0, 0.34, 0], b: 0.03 });
  k.box(1.05, 1.2, 1.0, RED, { at: [0, 0.98, 0], b: 0.05, grad: [0.72, 1.06] });
  for (const x of TWO) for (const z of TWO) k.cyl(0.05, 0.05, 1.32, GOLD, { at: [x * 0.53, 1.0, z * 0.5], seg: 6 });
  k.box(0.66, 0.92, 0.04, RED_D, { at: [0, 0.92, 0.51], b: 0.02 });
  k.ring(0.2, 0.03, GOLD, { at: [0, 1.02, 0.55], rot: [Math.PI / 2, 0, 0], seg: 16, emit: 0.4 });
  for (const s of TWO) k.box(0.05, 0.26, 0.03, GOLD, { at: [s * 0.07, 1.02, 0.55], b: 0.01, emit: 0.4 });
  k.box(1.24, 0.12, 1.2, GOLD, { at: [0, 1.62, 0], b: 0.03 });
  k.spire(4, 1.0, 0.62, RED, { at: [0, 1.68, 0], lift: 0.24, ridge: GOLD, edge: GOLD, turn: Math.PI / 4 });
  k.ball(0.13, '#ffd77a', { at: [0, 2.36, 0], seg: 8, emit: 0.8 });
  for (const x of TWO) k.lantern(0.13, { at: [x * 0.74, 1.4, 0.7], glow: 1.8 });
};

/** The great light at the top of the world. */
const beacon = (k: Kit): void => {
  for (let i = 0; i < 4; i++) k.cyl(3.1 - i * 0.42, 3.2 - i * 0.42, 0.34, i % 2 ? '#cfc8c0' : STONE, { at: [0, 0.1 + i * 0.3, 0], seg: 8, b: 0.05 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + TAU / 16, x = Math.cos(a), z = Math.sin(a);
    k.box(0.22, 0.6, 0.22, STONE_D, { at: [x * 2.72, 0.62, z * 2.72], rot: [0, -a, 0], b: 0.04 });
    k.ball(0.15, GOLD, { at: [x * 2.72, 1.02, z * 2.72], seg: 7, emit: 0.3 });
    k.cyl(0.11, 0.13, 2.1, RED, { at: [x * 1.42, 2.2, z * 1.42], seg: 8, grad: [0.76, 1.05] });
    k.cyl(0.09, 0.1, 1.7, RED, { at: [x * 1.16, 4.7, z * 1.16], seg: 8, grad: [0.8, 1.05] });
  }
  k.cyl(1.24, 1.3, 2.0, '#f2ebe0', { at: [0, 2.2, 0], seg: 8, grad: [0.72, 1.02] });
  for (let i = 0; i < 4; i++) k.group({ rot: [0, (i * Math.PI) / 2 + Math.PI / 8, 0] }, () => {
    k.box(0.56, 1.0, 0.06, GLOW, { at: [0, 2.0, 1.2], b: 0.04, emit: 1.1 });
    k.box(0.66, 0.1, 0.1, WOOD_D, { at: [0, 2.55, 1.2], b: 0.02 });
  });
  k.cyl(1.72, 1.72, 0.16, '#2f6b66', { at: [0, 3.26, 0], seg: 8, b: 0.03 });
  k.spire(8, 2.75, 0.9, '#c98a2c', { at: [0, 3.34, 0], lift: 0.4, ridge: '#f0c25a', edge: '#7a2a20' });
  // The lamp itself, too big for its house.
  k.lantern(1.02, { at: [0, 4.86, 0], glow: 2.3, color: '#ffb24a' });
  k.cyl(1.42, 1.42, 0.14, '#2f6b66', { at: [0, 5.6, 0], seg: 8, b: 0.03 });
  k.spire(8, 2.3, 1.15, '#c98a2c', { at: [0, 5.66, 0], lift: 0.42, ridge: '#f0c25a', edge: '#7a2a20' });
  k.cyl(0.05, 0.1, 0.7, GOLD, { at: [0, 6.95, 0], seg: 8 });
  k.ball(0.2, '#ffe08a', { at: [0, 7.3, 0], seg: 10, emit: 1.6 });
};

/** Two masts with a string of lanterns over the road between them. The road runs along z. */
const strand = (k: Kit, v: number): void => {
  const w = 1.95, h = 3.0;
  for (const s of TWO) {
    k.cyl(0.24, 0.3, 0.26, STONE_D, { at: [s * w, 0.08, 0], seg: 8 });
    k.cyl(0.055, 0.08, h, RED, { at: [s * w, h / 2, 0], seg: 6, grad: [0.74, 1.05] });
    k.ball(0.11, GOLD, { at: [s * w, h + 0.06, 0], seg: 7, emit: 0.4 });
    k.slab([[0, 0], [0.34, 0], [0.34, -1.0], [0.17, -1.16], [0, -1.0]], 0.02, v % 2 ? '#e8a83a' : RED, { at: [s > 0 ? w + 0.07 : -w - 0.41, h - 0.3, 0], sway: 0.12, emit: 0.4 });
  }
  const p = (t: number): V3 => [-w + 2 * w * t, h - 0.12 - Math.sin(t * Math.PI) * 0.62, 0];
  k.tube([0, 0.15, 0.3, 0.5, 0.7, 0.85, 1].map(p), 0.018, 0.018, '#4a2f28', { seg: 3 });
  for (let i = 0; i < 6; i++) {
    const [x, y, z] = p((i + 0.6) / 6.2), r = i === 2 || i === 3 ? 0.21 : 0.16;
    k.lantern(r, { at: [x, y - r * 1.5, z], glow: 1.7, color: (i + v) % 2 ? '#ffb13a' : '#f0482c' });
  }
};

/** Canal gates, a little open. The water runs along x. */
const lock = (k: Kit): void => {
  for (const s of TWO) {
    k.box(1.7, 1.5, 1.0, STONE, { at: [0, 0.0, s * 2.35], b: 0.08, grad: [0.6, 1.04] });
    k.box(1.9, 0.2, 1.2, STONE_D, { at: [0, 0.78, s * 2.35], b: 0.05 });
    k.group({ at: [0, 0.2, s * 1.95], rot: [0, s * 0.5, 0] }, () => {
      for (let i = 0; i < 5; i++) k.box(0.13, 1.5 - 0.05 * i, 0.36, i % 2 ? WOOD : '#7a4a30', { at: [0, -0.05, -s * (0.2 + i * 0.37)], b: 0.03 });
      for (const y of [-0.3, 0.35]) k.box(0.17, 0.12, 1.84, WOOD_D, { at: [0.02, y, -s * 0.94], b: 0.02 });
    });
    k.limb([0, 1.0, s * 2.2], [-0.5, 1.12, s * 0.6], 0.075, RED, { r2: 0.06 });
    k.cyl(0.05, 0.06, 1.1, WOOD_D, { at: [0.55, 1.3, s * 2.5], seg: 6 });
    k.lantern(0.16, { at: [0.55, 1.72, s * 2.5], glow: 1.8 });
  }
};

const snowman = (k: Kit, v: number): void => {
  const c = '#f6f9ff';
  k.ball(0.52, c, { at: [0, 0.36, 0], s: [1, 0.9, 1], seg: 14, grad: [0.78, 1.04] });
  k.ball(0.38, c, { at: [0, 0.98, 0], seg: 14, grad: [0.84, 1.04] });
  k.ball(0.27, c, { at: [0, 1.46, 0], seg: 14, grad: [0.88, 1.04] });
  for (const s of TWO) k.ball(0.035, '#2a2a34', { at: [s * 0.1, 1.52, 0.245], seg: 6 });
  k.cyl(0.005, 0.045, 0.24, '#e8792c', { at: [0, 1.45, 0.36], rot: [Math.PI / 2, 0, 0], seg: 6 });
  k.ring(0.27, 0.075, v % 2 ? '#d9382a' : '#e8a83a', { at: [0, 1.24, 0], seg: 14 });
  k.box(0.13, 0.4, 0.05, v % 2 ? '#d9382a' : '#e8a83a', { at: [0.17, 1.02, 0.34], rot: [-0.2, 0, 0.15], b: 0.02 });
  k.cyl(0.02, 0.4, 0.2, '#c99b45', { at: [0, 1.74, 0], seg: 12 });
  k.limb([0.34, 1.06, 0], [0.82, 1.34, 0.1], 0.03, WOOD_D);
  k.limb([-0.34, 1.06, 0], [-0.78, 1.2, 0.14], 0.03, WOOD_D);
  k.lantern(0.15, { at: [0.84, 1.06, 0.1], glow: 1.8 });
};

/** Two humps, one opinion. */
const camel = (k: Kit, v: number): void => {
  const c = '#c89058', d = '#9a6a3e';
  k.blob(0.6, c, { at: [0, 0.62, 0], s: [1.45, 0.82, 0.84], rough: 0.08, seed: 2 + v, seg: 12, grad: [0.7, 1.05] });
  for (const x of [-0.36, 0.34]) k.blob(0.28, d, { at: [x, 1.12, 0], s: [0.9, 1.25, 0.85], rough: 0.14, seed: x * 9 + 5, seg: 8 });
  k.box(0.5, 0.1, 0.94, '#c8352a', { at: [0, 1.02, 0], b: 0.04 });
  for (const s of TWO) {
    k.box(0.52, 0.52, 0.1, '#e8a83a', { at: [0, 0.74, s * 0.5], rot: [s * 0.14, 0, 0], b: 0.05 });
    k.limb([0.6, 0.34, s * 0.3], [0.98, 0.1, s * 0.32], 0.1, d, { r2: 0.08 });
    k.limb([-0.56, 0.36, s * 0.32], [-0.2, 0.09, s * 0.44], 0.11, d, { r2: 0.08 });
  }
  k.tube([[0.72, 0.66, 0], [1.08, 0.66, 0], [1.24, 1.02, 0], [1.26, 1.5, 0]], 0.2, 0.13, c, { seg: 8 });
  k.blob(0.19, c, { at: [1.42, 1.6, 0], s: [1.5, 0.86, 0.86], rough: 0.05, seed: 4, seg: 8 });
  k.blob(0.15, d, { at: [1.22, 1.72, 0], rough: 0.3, seed: 6, seg: 6 });
  for (const s of TWO) {
    k.ball(0.03, '#1c1614', { at: [1.44, 1.67, s * 0.15], seg: 5 });
    k.ball(0.05, d, { at: [1.24, 1.8, s * 0.13], s: [0.7, 1.5, 0.6], seg: 5 });
  }
  k.tube([[-0.82, 0.72, 0], [-1.0, 0.5, 0.04], [-1.0, 0.28, 0.06]], 0.045, 0.03, d, { seg: 5 });
};

/** Returns how much ground it shades, or -1 for a name it doesn't know. */
export const extra = (k: Kit, kind: PropKind, v: number): number => {
  switch (kind) {
    case 'ding': ding(k); return 2.6;
    case 'sedan': sedan(k); return 1.3;
    case 'beacon': beacon(k); return 3.2;
    case 'strand': strand(k, v); return 0;
    case 'lock': lock(k); return 0;
    case 'snowman': snowman(k, v); return 0.8;
    case 'camel': camel(k, v); return 1.2;
    default: return -1;
  }
};
