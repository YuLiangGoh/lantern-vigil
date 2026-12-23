import { lerp } from '../../core/math.ts';
import type { HeroId } from '../../data/types.ts';
import type { ManKind } from '../../sim/types.ts';
import type { Kit } from '../kit.ts';
import { arm, blow, eyes, folk, hump, lathe, legs, type Model, SIDES, stride } from './kin.ts';

const SKIN = '#f2c096', HAIR = '#2b2430', GOLD = '#eab64a', STEEL = '#c9d2dc', WOOD = '#8a5a34';
const Q = Math.PI / 2;

/** A round, friendly head. Its bottom sits at the origin of the part. */
const face = (k: Kit, r: number, skin = SKIN, o: { brow?: string; cheek?: string; eye?: string } = {}): void => {
  k.ball(r, skin, { at: [0, r * 0.92, 0], s: [1.05, 1, 1], seg: 14, grad: [0.88, 1.04] });
  for (const q of SIDES) {
    k.ball(r * 0.14, o.eye ?? '#2a1a1c', { at: [q * r * 0.37, r * 0.96, r * 0.89], s: [0.8, 1.3, 0.5], seg: 6, grad: [1, 1] });
    k.ball(r * 0.18, o.cheek ?? '#ee8f74', { at: [q * r * 0.6, r * 0.66, r * 0.74], s: [1, 0.7, 0.4], seg: 6, grad: [1, 1] });
    if (o.brow) k.box(r * 0.36, r * 0.11, r * 0.1, o.brow, { at: [q * r * 0.4, r * 1.24, r * 0.9], rot: [-0.3, 0, q * 0.16], b: 0.01 });
  }
  k.ball(r * 0.11, skin, { at: [0, r * 0.78, r * 1.0], seg: 6, grad: [0.94, 0.98] });
};
/** Hair like a cap, open at the face. */
const hair = (k: Kit, r: number, color = HAIR): void => {
  k.ball(r * 1.08, color, { at: [0, r * 0.98, -r * 0.08], from: 0.5, s: [1.05, 1.02, 1.02], seg: 14, rot: [-0.42, 0, 0], grad: [0.9, 1.25] });
  k.ball(r * 0.98, color, { at: [0, r * 0.86, -r * 0.2], s: [1.05, 0.95, 0.86], seg: 12, grad: [0.85, 1.1] });
};

/** Blades and poles point along +z from the hand, so a raised arm points them up. */
const blade = (k: Kit, len: number, wide: number, color = STEEL, curve = 0.05): void => {
  k.cyl(0.024, 0.024, 0.17, '#4a2c26', { at: [0, 0, -0.01], rot: [Q, 0, 0], seg: 6 });
  k.box(0.05, 0.13, 0.035, GOLD, { at: [0, 0, 0.085], b: 0.012 });
  k.slab([[0, -wide * 0.4], [len * 0.66, -wide * 0.7 - curve * 0.3], [len * 0.9, -wide * 0.35 + curve * 0.2], [len, wide * 0.55 + curve], [len * 0.6, wide * 0.42 + curve * 0.3], [0, wide * 0.4]], 0.02, color, { at: [0, 0, 0.1], rot: [0, -Q, 0], grad: [1.08, 0.95] });
};
const pole = (k: Kit, back: number, front: number, r: number, color = WOOD): void => {
  k.cyl(r, r, back + front, color, { at: [0, 0, (front - back) / 2], rot: [Q, 0, 0], seg: 6, grad: [0.95, 1.05] });
};
const spear = (k: Kit, back: number, front: number, tassel = '#d8402c'): void => {
  pole(k, back, front, 0.02);
  k.cyl(0.001, 0.045, 0.2, STEEL, { at: [0, 0, front + 0.1], rot: [Q, 0, 0], s: [1, 1, 0.45], seg: 6 });
  k.ball(0.05, tassel, { at: [0, 0, front - 0.03], s: [1, 1, 1.2], seg: 7 });
};

const GUARD = [
  { cloth: '#3f6cb4', trim: '#f0cf7a', pants: '#34405e', shoe: '#2c2430' },
  { cloth: '#d14a30', trim: '#f4d68c', pants: '#3b3450', shoe: '#2c2028' },
  { cloth: '#b93428', trim: '#f0bd48', pants: '#40303c', shoe: '#33242a' },
] as const;

const guard = (lv: 0 | 1 | 2) => (k: Kit): void => {
  const c = GUARD[lv]!;
  legs(k, 0.1, 0.3, 0.075, c.pants, c.shoe);
  k.part(0, -1, [0, 0.28, 0], () => {
    lathe(k, [[0.225, -0.12], [0.235, -0.07], [0.18, 0.09], [0.2, 0.24], [0.175, 0.34], [0.08, 0.4]], c.cloth, { grad: [0.78, 1.08] });
    k.cyl(0.196, 0.2, 0.085, c.trim, { at: [0, 0.09, 0], seg: 12 });
    k.box(0.075, 0.19, 0.03, c.trim, { at: [0.11, -0.03, 0.2], rot: [-0.22, 0.4, 0.06], b: 0.012 });
    for (const q of SIDES) k.box(0.05, 0.25, 0.03, c.trim, { at: [q * 0.05, 0.27, 0.168], rot: [-0.28, 0, q * 0.42], b: 0.012 });
    if (lv >= 1) for (const q of SIDES) k.ball(0.115, lv === 2 ? '#d9a13a' : '#7c3a30', { at: [q * 0.215, 0.34, 0], s: [1, 0.85, 1.05], seg: 9 });
    if (lv === 2) {
      k.ball(0.17, '#d9a13a', { at: [0, 0.22, 0.05], s: [1.02, 0.95, 0.95], seg: 11, grad: [0.8, 1.1] });
      k.cyl(0.055, 0.055, 0.03, '#fff0b8', { at: [0, 0.24, 0.205], rot: [Q - 0.15, 0, 0], seg: 10 });
      for (let i = 0; i < 7; i++) {
        const a = -0.95 + i * 0.317;
        k.box(0.1, 0.16, 0.03, i % 2 ? '#a8792c' : '#d9a13a', { at: [Math.sin(a) * 0.235, -0.07, Math.cos(a) * 0.235], rot: [-0.15, a, 0], b: 0.012 });
      }
    }
  });
  k.part(1, 0, [0, 0.36, 0], () => {
    face(k, 0.225, SKIN, { brow: HAIR });
    if (lv < 2) {
      hair(k, 0.225);
      k.ball(0.085, HAIR, { at: [0, 0.475, -0.03], seg: 8, grad: [1, 1.25] });
      k.cyl(0.05, 0.05, 0.035, c.trim, { at: [0, 0.425, -0.03], seg: 8 });
      if (lv === 1) {
        k.cyl(0.238, 0.242, 0.055, '#f4d68c', { at: [0, 0.29, -0.012], rot: [-0.14, 0, 0], seg: 14 });
        k.box(0.05, 0.2, 0.02, '#f4d68c', { at: [0.05, 0.24, -0.25], rot: [0.5, 0, 0.3], b: 0.008, sway: 0.03 });
      }
    } else {
      k.ball(0.25, '#d9a13a', { at: [0, 0.23, -0.02], from: 0.52, seg: 14, grad: [0.85, 1.15] });
      k.cyl(0.262, 0.272, 0.05, '#a8792c', { at: [0, 0.25, -0.02], seg: 14 });
      for (const q of SIDES) k.box(0.035, 0.17, 0.16, '#a8792c', { at: [q * 0.25, 0.16, -0.02], b: 0.014 });
      k.cyl(0.02, 0.035, 0.1, '#fff0b8', { at: [0, 0.5, -0.02], seg: 7 });
      k.ball(0.075, '#e2402c', { at: [0, 0.57, -0.05], s: [1, 1.1, 1.3], seg: 8, sway: 0.04 });
    }
  });
  arm(k, 2, 0, [0.215, 0.32, 0], 0.27, 0.052, c.cloth, SKIN, () => {
    if (lv === 1) {
      k.cyl(0.16, 0.16, 0.035, '#8a5a34', { at: [0.035, 0.03, 0.05], rot: [0, 0, Q], seg: 14 });
      k.cyl(0.1, 0.1, 0.045, '#d8553a', { at: [0.037, 0.03, 0.05], rot: [0, 0, Q], seg: 12 });
      k.ball(0.045, GOLD, { at: [0.06, 0.03, 0.05], s: [0.6, 1, 1], seg: 8 });
    } else if (lv === 2) {
      k.box(0.045, 0.42, 0.29, '#b93428', { at: [0.05, 0.02, 0.05], b: 0.03 });
      k.box(0.055, 0.34, 0.035, GOLD, { at: [0.052, 0.02, 0.05], b: 0.01 });
      k.ball(0.07, GOLD, { at: [0.07, 0.02, 0.05], s: [0.6, 1, 1], seg: 9 });
    }
  });
  arm(k, 3, 0, [-0.215, 0.32, 0], 0.27, 0.052, c.cloth, SKIN, () => {
    if (lv === 0) {
      pole(k, 0.12, 0.5, 0.027, '#a8703c');
      k.cyl(0.036, 0.03, 0.16, '#7d4c28', { at: [0, 0, 0.5], rot: [Q, 0, 0], seg: 7 });
    } else if (lv === 1) blade(k, 0.52, 0.11);
    else spear(k, 0.42, 0.72);
  });
};

const monk = (k: Kit): void => {
  legs(k, 0.1, 0.31, 0.08, '#e9dcb6', '#5a3a2a');
  k.part(0, -1, [0, 0.29, 0], () => {
    lathe(k, [[0.23, -0.12], [0.24, -0.06], [0.19, 0.09], [0.215, 0.25], [0.185, 0.35], [0.08, 0.41]], '#ef8a28', { grad: [0.78, 1.08] });
    // Bare right shoulder.
    k.ball(0.17, SKIN, { at: [-0.075, 0.27, 0.035], s: [0.9, 0.85, 0.9], seg: 11 });
    k.cyl(0.21, 0.212, 0.08, '#7a2f22', { at: [0, 0.09, 0], seg: 12 });
    // Prayer beads.
    for (let i = 0; i < 13; i++) {
      const a = (i / 13) * 6.283;
      k.ball(0.032, '#6b3520', { at: [Math.sin(a) * 0.14, 0.3 - Math.cos(a) * 0.09, 0.13 + Math.cos(a) * 0.075], seg: 6 });
    }
  });
  k.part(1, 0, [0, 0.37, 0], () => {
    face(k, 0.225, '#eab88c', { brow: '#3a2a26' });
    for (let i = 0; i < 6; i++) k.ball(0.016, '#7d3f2c', { at: [(i % 2 ? 1 : -1) * 0.045, 0.425 - Math.floor(i / 2) * 0.012, 0.09 - Math.floor(i / 2) * 0.065], seg: 5 });
  });
  arm(k, 2, 0, [0.22, 0.32, 0], 0.28, 0.055, '#ef8a28', '#eab88c');
  arm(k, 3, 0, [-0.22, 0.32, 0], 0.28, 0.055, '#eab88c', '#eab88c', () => {
    pole(k, 0.58, 0.72, 0.026, '#b07a40');
    for (const z of [-0.54, 0.68]) k.cyl(0.034, 0.034, 0.1, GOLD, { at: [0, 0, z], rot: [Q, 0, 0], seg: 7 });
  });
};

const CLAY = '#bd8259', CLAY2 = '#96603c', CLAY3 = '#cf9b70';
const clay = (big: boolean) => (k: Kit): void => {
  legs(k, 0.105, 0.31, 0.085, CLAY2, '#7e4c2e');
  k.part(0, -1, [0, 0.29, 0], () => {
    lathe(k, [[0.25, -0.13], [0.255, -0.07], [0.2, 0.09], [0.225, 0.25], [0.2, 0.36], [0.09, 0.42]], CLAY, { grad: [0.74, 1.06] });
    // Armor plates in rows.
    for (let r = 0; r < 3; r++) for (let i = -2; i <= 2; i++) {
      const a = i * 0.42;
      k.box(0.082, 0.085, 0.026, (i + r) % 2 ? CLAY2 : CLAY3, { at: [Math.sin(a) * 0.212, 0.09 + r * 0.09, Math.cos(a) * 0.212], rot: [-0.05, a, 0], b: 0.01 });
    }
    k.cyl(0.215, 0.218, 0.05, '#7e4c2e', { at: [0, 0.03, 0], seg: 12 });
    for (const q of SIDES) k.ball(0.125, CLAY3, { at: [q * 0.235, 0.35, 0], s: [1, 0.8, 1.05], seg: 9 });
    if (big) k.sheet(5, 5, (u, v) => [(u - 0.5) * (0.36 + v * 0.3), 0.36 - v * 0.6, -0.2 - v * 0.16 + Math.sin(u * 9) * 0.02], '#8e3a2c', { sway: 0.05 });
  });
  k.part(1, 0, [0, 0.38, 0], () => {
    face(k, 0.225, CLAY3, { brow: '#7e4c2e', cheek: CLAY, eye: '#4a2a1c' });
    hair(k, 0.225, '#8a5636');
    k.ball(0.09, CLAY2, { at: [-0.06, 0.46, -0.04], seg: 8 });
    for (const q of SIDES) k.box(0.1, 0.03, 0.03, '#7e4c2e', { at: [q * 0.055, 0.125, 0.225], rot: [0, 0, -q * 0.3], b: 0.01 });
    if (big) {
      k.box(0.34, 0.07, 0.28, '#7e4c2e', { at: [0, 0.44, -0.02], b: 0.02 });
      for (const q of SIDES) k.cyl(0.008, 0.04, 0.34, '#d8553a', { at: [q * 0.12, 0.6, -0.04], rot: [-0.3, 0, -q * 0.35], seg: 6, sway: 0.03 });
    }
  });
  arm(k, 2, 0, [0.23, 0.33, 0], 0.28, 0.06, CLAY, CLAY3, () => {
    if (!big) k.box(0.05, 0.36, 0.27, CLAY2, { at: [0.05, 0.02, 0.05], b: 0.03 });
  });
  arm(k, 3, 0, [-0.23, 0.33, 0], 0.28, 0.06, CLAY, CLAY3, () => {
    if (big) {
      spear(k, 0.5, 0.86, '#d8553a');
      k.slab([[0, 0], [0.14, 0.08], [0.24, 0], [0.16, -0.08], [0.12, 0]], 0.022, STEEL, { at: [0, 0, 0.72], rot: [0, -Q, 0] });
    } else blade(k, 0.46, 0.075, '#8fae9c', 0);
  });
};

const militia = (k: Kit): void => {
  legs(k, 0.095, 0.29, 0.07, '#6d5a48', '#3a2c26');
  k.part(0, -1, [0, 0.27, 0], () => {
    lathe(k, [[0.215, -0.11], [0.22, -0.06], [0.18, 0.09], [0.195, 0.23], [0.17, 0.33], [0.08, 0.39]], '#8f9c6a', { grad: [0.78, 1.08] });
    k.cyl(0.192, 0.196, 0.07, '#c9a35c', { at: [0, 0.07, 0], seg: 12 });
    k.box(0.05, 0.3, 0.03, '#6f7a50', { at: [0.02, 0.22, 0.18], rot: [-0.16, 0, 0.1], b: 0.01 });
  });
  k.part(1, 0, [0, 0.35, 0], () => {
    face(k, 0.215, '#e8b184', { brow: '#4a3a30' });
    // Straw hat.
    lathe(k, [[0.4, 0.25], [0.41, 0.265], [0.2, 0.4], [0.02, 0.53]], '#e2bd6c', { seg: 16, grad: [0.82, 1.1] });
    lathe(k, [[0.02, 0.42], [0.2, 0.33], [0.4, 0.25]], '#8f6d3a', { seg: 16 });
    k.cyl(0.205, 0.24, 0.045, '#c4442e', { at: [0, 0.375, 0], seg: 14 });
  });
  // A torch in the left hand, a hoe in the right.
  arm(k, 2, 0, [0.205, 0.31, 0], 0.26, 0.05, '#8f9c6a', '#e8b184', () => {
    pole(k, 0.12, 0.3, 0.024, '#6b4526');
    k.cyl(0.05, 0.038, 0.12, '#4a2e1e', { at: [0, 0, 0.33], rot: [Q, 0, 0], seg: 7 });
    k.ball(0.085, '#ffb03a', { at: [0, 0.01, 0.45], s: [0.85, 0.85, 1.5], seg: 8, emit: 2.4, grad: [1, 1] });
    k.ball(0.05, '#fff0a8', { at: [0, 0.01, 0.42], s: [0.9, 0.9, 1.4], seg: 7, emit: 3, grad: [1, 1] });
  });
  arm(k, 3, 0, [-0.205, 0.31, 0], 0.26, 0.05, '#8f9c6a', '#e8b184', () => {
    pole(k, 0.36, 0.52, 0.022, '#9a6a3a');
    for (const q of [-1, 0, 1]) k.cyl(0.004, 0.014, 0.2, STEEL, { at: [q * 0.065, 0, 0.62], rot: [Q, 0, 0], seg: 5 });
    k.box(0.17, 0.03, 0.03, STEEL, { at: [0, 0, 0.52], b: 0.01 });
  });
};

const warden = (k: Kit): void => {
  legs(k, 0.09, 0.28, 0.065, '#24262e', '#15161c');
  k.part(0, -1, [0, 0.26, 0], () => {
    lathe(k, [[0.27, -0.2], [0.26, -0.14], [0.17, 0.1], [0.19, 0.28], [0.165, 0.38], [0.08, 0.44]], '#e9edf2', { grad: [0.7, 1.08] });
    k.cyl(0.185, 0.19, 0.07, '#23252e', { at: [0, 0.1, 0], seg: 12 });
    k.box(0.09, 0.42, 0.03, '#23252e', { at: [0, 0.06, 0.2], rot: [-0.16, 0, 0], b: 0.012 });
    k.ring(0.17, 0.022, '#7f8a9c', { at: [0, 0.3, 0.02], rot: [0.5, 0, 0.35], seg: 14 });
  });
  k.part(1, 0, [0, 0.39, 0], () => {
    face(k, 0.2, '#dfe9ee', { brow: '#20222a', cheek: '#a9c4d6' });
    k.cyl(0.13, 0.2, 0.5, '#f4f6f8', { at: [0, 0.55, -0.03], seg: 12, grad: [0.85, 1.05] });
    k.cyl(0.26, 0.26, 0.035, '#f4f6f8', { at: [0, 0.31, -0.03], seg: 14 });
    k.box(0.09, 0.3, 0.02, '#d8402c', { at: [0, 0.54, 0.14], rot: [-0.14, 0, 0], b: 0.008, emit: 0.5 });
    k.box(0.05, 0.17, 0.02, '#e0503a', { at: [0, 0.02, 0.19], b: 0.008 });
    eyes(k, 0.075, 0.195, 0.175, 0.024, '#9ff0ff', 2.2);
  });
  arm(k, 2, 0, [0.205, 0.34, 0], 0.27, 0.055, '#e9edf2', '#dfe9ee');
  arm(k, 3, 0, [-0.205, 0.34, 0], 0.27, 0.055, '#e9edf2', '#dfe9ee', () => {
    pole(k, 0.2, 0.36, 0.024, '#30323c');
    for (let i = 0; i < 5; i++) k.ring(0.042, 0.013, '#a6b2c4', { at: [0, -0.02, 0.42 + i * 0.075], rot: [i % 2 ? Q : 0, 0, i % 2 ? 0 : Q], seg: 8 });
    k.ball(0.075, '#7f8a9c', { at: [0, -0.02, 0.84], seg: 8 });
  });
};

// Heroes ----------------------------------------------------------------------

const mei = (k: Kit): void => {
  legs(k, 0.09, 0.28, 0.07, '#f4e6d0', '#c2382c');
  k.part(0, -1, [0, 0.26, 0], () => {
    lathe(k, [[0.25, -0.12], [0.255, -0.07], [0.18, 0.1], [0.19, 0.24], [0.16, 0.34], [0.08, 0.4]], '#e0412f', { grad: [0.78, 1.1] });
    k.ring(0.245, 0.042, '#fff6ea', { at: [0, -0.1, 0], seg: 16 });
    k.ring(0.13, 0.045, '#fff6ea', { at: [0, 0.35, 0.01], seg: 14 });
    k.cyl(0.19, 0.195, 0.06, GOLD, { at: [0, 0.09, 0], seg: 12 });
    for (const y of [0.17, 0.25]) k.ball(0.022, GOLD, { at: [0, y, 0.186], seg: 6 });
    for (const q of SIDES) k.sheet(3, 4, (u, v) => [q * 0.06 + (u - 0.5) * 0.09 + q * v * 0.07, 0.08 - v * 0.34, -0.2 - v * 0.07], '#f0c050', { sway: 0.06 });
  });
  k.part(1, 0, [0, 0.35, 0], () => {
    face(k, 0.235, '#f8cfa8');
    hair(k, 0.235);
    for (let i = -2; i <= 2; i++) k.ball(0.062, HAIR, { at: [i * 0.068, 0.335 - Math.abs(i) * 0.012, 0.19 - Math.abs(i) * 0.022], s: [1, 1.05, 0.55], seg: 8, grad: [0.95, 1.25] });
    for (const q of SIDES) {
      k.ball(0.105, HAIR, { at: [q * 0.19, 0.42, -0.03], seg: 9, grad: [0.95, 1.3] });
      k.ring(0.075, 0.026, '#e0412f', { at: [q * 0.155, 0.37, -0.02], rot: [0, 0, q * 0.75], seg: 10 });
      k.box(0.035, 0.17, 0.014, '#e0412f', { at: [q * 0.255, 0.28, -0.05], rot: [0.1, 0, q * 0.25], b: 0.006, sway: 0.04 });
    }
  });
  arm(k, 2, 0, [0.2, 0.31, 0], 0.26, 0.05, '#e0412f', '#f8cfa8', () => k.ring(0.052, 0.02, '#fff6ea', { at: [0, 0.07, -0.01], seg: 9 }));
  arm(k, 3, 0, [-0.2, 0.31, 0], 0.26, 0.05, '#e0412f', '#f8cfa8', () => {
    k.ring(0.052, 0.02, '#fff6ea', { at: [0, 0.07, -0.01], seg: 9 });
    pole(k, 0.42, 0.68, 0.02, '#7a4a2a');
    k.tube([[0, 0, 0.66], [0, 0.03, 0.76], [0, 0.01, 0.84], [0, -0.05, 0.86]], 0.018, 0.012, GOLD, { seg: 6 });
  });
  k.part(6, 3, [0, -0.31, 0.89], () => k.lantern(0.135, { glow: 2.6, color: '#ff6a2e' }));
};

const wok = (k: Kit): void => {
  legs(k, 0.12, 0.25, 0.085, '#5a6a86', '#33262a', 1.05);
  k.part(0, -1, [0, 0.24, 0], () => {
    lathe(k, [[0.32, -0.11], [0.33, -0.05], [0.285, 0.12], [0.265, 0.26], [0.21, 0.38], [0.09, 0.44]], '#3f9a78', { seg: 14, grad: [0.78, 1.08] });
    // Apron.
    k.sheet(6, 6, (u, v) => {
      const a = (u - 0.5) * 1.9 * (1 - Math.max(0, v - 0.55) * 0.9), r = 0.35 - v * 0.055 - Math.max(0, v - 0.6) * 0.03;
      return [Math.sin(a) * r, -0.12 + v * 0.4, Math.cos(a) * r + 0.006];
    }, '#fbf3e2', { oneSided: true });
    k.box(0.16, 0.1, 0.02, '#e0523a', { at: [0, 0.03, 0.338], rot: [-0.1, 0, 0], b: 0.01 });
    k.cyl(0.292, 0.298, 0.045, '#e0523a', { at: [0, 0.13, 0], seg: 14 });
  });
  k.part(1, 0, [0, 0.39, 0], () => {
    face(k, 0.24, '#f0b88c', { cheek: '#ee7a62' });
    for (const q of SIDES) k.box(0.085, 0.024, 0.024, '#4a3436', { at: [q * 0.095, 0.3, 0.218], rot: [-0.3, 0, -q * 0.14], b: 0.01 });
    hair(k, 0.24, '#4a3a44');
    k.ball(0.12, '#4a3a44', { at: [0, 0.5, -0.06], seg: 9, grad: [0.95, 1.25] });
    for (const q of SIDES) k.cyl(0.011, 0.016, 0.42, '#e8b34a', { at: [q * 0.03, 0.53, -0.06], rot: [0.2, 0, q * 0.85], seg: 5 });
    k.ball(0.05, '#a83a34', { at: [0, 0.115, 0.218], s: [1.1, 0.45, 0.5], seg: 8, grad: [1, 1] });
  });
  arm(k, 2, 0, [0.285, 0.34, 0], 0.28, 0.068, '#3f9a78', '#f0b88c', () => {
    pole(k, 0.06, 0.36, 0.018, '#8a5a34');
    k.ball(0.085, '#b9c2cc', { at: [0, 0.0, 0.42], to: 0.55, rot: [0.4, 0, 0], seg: 9 });
    k.ball(0.06, '#e2402c', { at: [0, 0.01, 0.42], s: [1, 0.5, 1], seg: 8, emit: 0.7 });
  });
  arm(k, 3, 0, [-0.285, 0.34, 0], 0.28, 0.068, '#3f9a78', '#f0b88c', () => {
    pole(k, 0.05, 0.14, 0.024, '#5a3a28');
    k.group({ at: [0, 0, 0.36], rot: [0, 0, Q] }, () => {
      lathe(k, [[0.02, -0.1], [0.13, -0.085], [0.21, -0.03], [0.245, 0.035], [0.25, 0.05]], '#4b5262', { seg: 16, grad: [0.8, 1.2] });
      lathe(k, [[0.24, 0.05], [0.2, -0.015], [0.12, -0.068], [0.01, -0.082]], '#2c303a', { seg: 16 });
    });
  });
};

const fong = (k: Kit): void => {
  legs(k, 0.115, 0.36, 0.09, '#f2b233', '#d8402c', 1.1);
  k.part(4, -1, [0.115, 0.36, 0], () => {
    k.limb([0, 0, 0], [0, -0.28, 0], 0.095, '#f2b233', { r2: 0.085, seg: 9 });
    for (const y of [-0.12, -0.21, -0.29]) k.ring(0.09, 0.034, y === -0.21 ? '#e0412f' : '#fff4e0', { at: [0, y, 0], seg: 11 });
    k.box(0.16, 0.09, 0.26, '#d8402c', { at: [0, -0.315, 0.06], b: 0.035 });
  });
  k.part(5, -1, [-0.115, 0.36, 0], () => {
    k.limb([0, 0, 0], [0, -0.28, 0], 0.095, '#f2b233', { r2: 0.085, seg: 9 });
    for (const y of [-0.12, -0.21, -0.29]) k.ring(0.09, 0.034, y === -0.21 ? '#e0412f' : '#fff4e0', { at: [0, y, 0], seg: 11 });
    k.box(0.16, 0.09, 0.26, '#d8402c', { at: [0, -0.315, 0.06], b: 0.035 });
  });
  k.part(0, -1, [0, 0.34, 0], () => {
    lathe(k, [[0.2, -0.04], [0.21, 0.08], [0.2, 0.24], [0.15, 0.34]], '#c2382c', { grad: [0.8, 1.05] });
    // The lion's back: a cloth with rows of fur.
    k.sheet(8, 8, (u, v) => {
      const a = (u - 0.5) * 2.5, r = 0.26 + v * 0.1;
      return [Math.sin(a) * r, 0.36 - v * v * 0.5 + 0.02 * Math.sin(v * 20), -Math.cos(a) * r * 0.75 - v * 0.42];
    }, '#e0412f', { sway: 0.05, tint: (_u, v) => (Math.floor(v * 8) % 2 ? 1.1 : 0.85) });
    for (const v of [0.3, 0.62, 0.95]) for (let i = 0; i < 7; i++) {
      const a = (i / 6 - 0.5) * 2.4, r = 0.28 + v * 0.1;
      k.ball(0.055, i % 2 ? '#ffd45a' : '#fff4e0', { at: [Math.sin(a) * r, 0.37 - v * v * 0.5, -Math.cos(a) * r * 0.75 - v * 0.42], seg: 6, sway: 0.05 });
    }
    k.ball(0.09, '#fff4e0', { at: [0, 0.0, -0.76], s: [1, 1.5, 1], seg: 8, sway: 0.09 });
  });
  k.part(1, 0, [0, 0.34, 0.02], () => {
    // The lion's head, much bigger than his own.
    k.ball(0.35, '#e0412f', { at: [0, 0.3, 0], s: [1.12, 0.92, 1], seg: 16, grad: [0.85, 1.12] });
    k.ball(0.2, '#ffc53a', { at: [0, 0.42, 0.19], s: [1.25, 0.75, 0.9], seg: 12 });
    k.cyl(0.03, 0.085, 0.2, '#fff4e0', { at: [0, 0.62, 0.05], rot: [-0.25, 0, 0], seg: 9 });
    k.ball(0.05, '#e0412f', { at: [0, 0.73, 0.02], seg: 7, emit: 0.6 });
    for (const q of SIDES) {
      k.ball(0.115, '#fffaf0', { at: [q * 0.19, 0.4, 0.27], s: [1, 1.05, 0.7], seg: 11, emit: 0.35 });
      k.ball(0.058, '#241a20', { at: [q * 0.185, 0.395, 0.35], s: [1, 1.1, 0.5], seg: 8 });
      k.ball(0.022, '#ffffff', { at: [q * 0.165, 0.42, 0.375], seg: 5, emit: 1.2 });
      for (let i = 0; i < 6; i++) k.ball(0.05, i % 2 ? '#fff4e0' : '#ffd45a', { at: [q * (0.09 + i * 0.043), 0.52 + Math.sin(i * 0.62) * 0.05, 0.3 - i * 0.035], seg: 6 });
      k.ball(0.1, '#e0412f', { at: [q * 0.4, 0.5, -0.02], s: [0.6, 1.1, 0.8], rot: [0, 0, -q * 0.6], seg: 8 });
      k.ball(0.055, '#ffd45a', { at: [q * 0.42, 0.5, 0.04], s: [0.6, 1, 0.8], seg: 7 });
      k.ball(0.075, '#ffd45a', { at: [q * 0.29, 0.2, 0.22], seg: 8, emit: 0.2 });
    }
    k.ball(0.09, '#ffd45a', { at: [0, 0.3, 0.36], s: [1.2, 0.85, 0.8], seg: 9 });
    for (let i = 0; i < 13; i++) {
      const a = -2.5 + (i / 12) * 5;
      k.ball(0.075, i % 2 ? '#fff4e0' : '#ffd45a', { at: [Math.sin(a) * 0.36, 0.26 + Math.cos(a) * 0.3, -0.13], seg: 7, sway: 0.02 });
    }
    k.box(0.44, 0.07, 0.24, '#c2382c', { at: [0, 0.2, 0.22], b: 0.03 });
  });
  k.part(7, 1, [0, 0.14, 0.06], () => {
    k.box(0.4, 0.06, 0.28, '#ffc53a', { at: [0, -0.01, 0.16], b: 0.028 });
    k.box(0.32, 0.03, 0.2, '#8a1f22', { at: [0, 0.03, 0.16], b: 0.012 });
    for (let i = -3; i <= 3; i++) k.ball(0.045, '#fff4e0', { at: [i * 0.06, -0.06, 0.27 - Math.abs(i) * 0.012], s: [1, 1.5, 0.8], seg: 6, sway: 0.02 });
  });
  arm(k, 2, 0, [0.22, 0.26, 0.04], 0.26, 0.055, '#fff4e0', SKIN);
  arm(k, 3, 0, [-0.22, 0.26, 0.04], 0.26, 0.055, '#fff4e0', SKIN);
};

const rabbit = (k: Kit): void => {
  const fur = '#fbf7f4', pink = '#f4a6ac', robe = '#3fa9a0';
  SIDES.forEach((q, i) => k.part(4 + i, -1, [q * 0.1, 0.17, 0], () => k.ball(0.09, fur, { at: [0, -0.095, 0.075], s: [0.9, 0.75, 1.7], seg: 9 })));
  k.part(0, -1, [0, 0.13, 0], () => {
    lathe(k, [[0.225, -0.04], [0.235, 0.02], [0.19, 0.16], [0.17, 0.27], [0.08, 0.34]], robe, { grad: [0.78, 1.1] });
    k.cyl(0.205, 0.21, 0.055, '#f0d88a', { at: [0, 0.12, 0], seg: 12 });
    k.ball(0.055, '#f6ffd8', { at: [0, 0.22, 0.17], s: [1, 1, 0.4], seg: 9, emit: 1.6 });
    k.ball(0.085, fur, { at: [0, 0.03, -0.24], seg: 8 });
    // A gourd of medicine on its back.
    k.ball(0.09, '#d99a3c', { at: [0.06, 0.16, -0.2], seg: 9 });
    k.ball(0.06, '#d99a3c', { at: [0.075, 0.28, -0.2], seg: 8 });
    k.cyl(0.02, 0.02, 0.05, '#c2382c', { at: [0.08, 0.35, -0.2], seg: 6 });
  });
  k.part(1, 0, [0, 0.28, 0], () => {
    k.ball(0.235, fur, { at: [0, 0.21, 0], s: [1.08, 0.96, 1], seg: 14, grad: [0.9, 1.04] });
    for (const q of SIDES) {
      k.ball(0.04, '#c22c4a', { at: [q * 0.1, 0.235, 0.205], s: [0.85, 1.25, 0.5], seg: 7, emit: 0.5 });
      k.ball(0.014, '#ffffff', { at: [q * 0.09, 0.26, 0.226], seg: 5, emit: 1 });
      k.ball(0.055, '#f8c2c0', { at: [q * 0.15, 0.15, 0.17], s: [1, 0.7, 0.4], seg: 6 });
      k.ball(0.06, fur, { at: [q * 0.05, 0.135, 0.205], s: [1, 0.85, 0.8], seg: 7 });
    }
    k.ball(0.024, pink, { at: [0, 0.18, 0.245], seg: 6 });
  });
  SIDES.forEach((q, i) => k.part(6 + i, 1, [q * 0.085, 0.38, -0.03], () => {
    k.ball(0.075, fur, { at: [0, 0.2, 0], s: [0.85, 2.9, 0.5], seg: 9, grad: [0.95, 1.05] });
    k.ball(0.05, pink, { at: [0, 0.2, 0.026], s: [0.8, 3.2, 0.35], seg: 8, grad: [1, 1] });
  }));
  arm(k, 2, 0, [0.175, 0.24, 0.02], 0.2, 0.048, robe, fur);
  arm(k, 3, 0, [-0.175, 0.24, 0.02], 0.2, 0.048, robe, fur, () => {
    pole(k, 0.2, 0.26, 0.026, '#a8d8b8');
    for (const z of [-0.2, 0.28]) k.ball(0.06, '#d2f4dc', { at: [0, 0, z], s: [0.9, 0.9, 1.4], seg: 8, emit: 0.3 });
  });
};

const bai = (k: Kit): void => {
  legs(k, 0.075, 0.34, 0.06, '#e6edf8', '#5c78a8');
  k.part(0, -1, [0, 0.33, 0], () => {
    lathe(k, [[0.27, -0.27], [0.26, -0.2], [0.17, 0.02], [0.145, 0.1], [0.17, 0.25], [0.145, 0.34], [0.07, 0.4]], '#f7fafe', { grad: [0.74, 1.08], top: '#ffffff', seg: 14 });
    k.cyl(0.156, 0.16, 0.075, '#6fa2dc', { at: [0, 0.09, 0], seg: 12 });
    k.box(0.05, 0.34, 0.014, '#6fa2dc', { at: [0.05, -0.08, 0.215], rot: [-0.32, 0, 0.05], b: 0.006, sway: 0.03 });
    for (const q of SIDES) k.box(0.035, 0.25, 0.02, '#6fa2dc', { at: [q * 0.045, 0.27, 0.135], rot: [-0.25, 0, q * 0.42], b: 0.008 });
  });
  k.part(1, 0, [0, 0.36, 0], () => {
    face(k, 0.21, '#fbdcc0', { cheek: '#f2aa98' });
    hair(k, 0.21, '#23202c');
    k.ball(0.075, '#23202c', { at: [0, 0.45, -0.05], s: [1, 1.2, 1], seg: 8 });
    k.cyl(0.042, 0.048, 0.05, '#bcd6f4', { at: [0, 0.415, -0.04], seg: 8, emit: 0.4 });
    k.cyl(0.007, 0.012, 0.28, '#dfe9f6', { at: [0, 0.46, -0.05], rot: [0, 0, 1.35], seg: 5 });
  });
  k.part(6, 1, [0, 0.24, -0.15], () => {
    k.sheet(5, 7, (u, v) => [(u - 0.5) * (0.26 - v * 0.1), 0.06 - v * 0.62, -0.05 - 0.05 * Math.sin(v * 3) - (u - 0.5) ** 2 * -0.1], '#23202c', { sway: 0.1, grad: [0.9, 1.3] });
    for (const q of SIDES) k.sheet(1, 6, (u, v) => [q * (0.04 + u * 0.03 + v * 0.1), 0.17 - v * 0.6, -0.08 - v * 0.1], '#8fc0f0', { sway: 0.16 });
  });
  const sleeve = (q: number) => (): void => {
    lathe(k, [[0.1, -0.02], [0.105, 0.02], [0.05, 0.16]], '#f7fafe', { at: [0, 0.02, 0], grad: [0.82, 1.05] });
    if (q < 0) {
      k.cyl(0.018, 0.018, 0.14, '#3a5a8c', { rot: [Q, 0, 0], seg: 6 });
      k.box(0.11, 0.03, 0.03, GOLD, { at: [0, 0, 0.08], b: 0.01 });
      k.slab([[0, -0.024], [0.62, -0.018], [0.7, 0], [0.62, 0.018], [0, 0.024]], 0.014, '#e6f2ff', { at: [0, 0, 0.09], rot: [0, -Q, Q], emit: 0.55 });
    }
  };
  arm(k, 2, 0, [0.175, 0.32, 0], 0.27, 0.045, '#f7fafe', '#fbdcc0', sleeve(1));
  arm(k, 3, 0, [-0.175, 0.32, 0], 0.27, 0.045, '#f7fafe', '#fbdcc0', sleeve(-1));
  // The sword she stands on.
  k.part(7, -1, [0, 0.02, 0], () => {
    k.slab([[-0.42, -0.07], [0.62, -0.05], [0.86, 0], [0.62, 0.05], [-0.42, 0.07]], 0.03, '#d6ecff', { rot: [Q, 0, Q], emit: 1.5 });
    k.box(0.26, 0.05, 0.05, GOLD, { at: [0, 0, -0.44], b: 0.016 });
    k.cyl(0.028, 0.028, 0.22, '#3a5a8c', { at: [0, 0, -0.56], rot: [Q, 0, 0], seg: 6 });
  });
};

const zhong = (k: Kit): void => {
  legs(k, 0.14, 0.3, 0.1, '#33262e', '#1c1620', 1.05);
  k.part(0, -1, [0, 0.28, 0], () => {
    lathe(k, [[0.36, -0.2], [0.365, -0.13], [0.3, 0.08], [0.32, 0.27], [0.27, 0.42], [0.1, 0.5]], '#c22a26', { seg: 16, grad: [0.72, 1.08] });
    k.cyl(0.318, 0.322, 0.09, '#2a2026', { at: [0, 0.1, 0], seg: 16 });
    for (let i = -2; i <= 2; i++) k.box(0.075, 0.075, 0.03, GOLD, { at: [Math.sin(i * 0.42) * 0.322, 0.1, Math.cos(i * 0.42) * 0.322], rot: [0, i * 0.42, 0], b: 0.012 });
    k.cyl(0.13, 0.13, 0.03, GOLD, { at: [0, 0.27, 0.3], rot: [Q - 0.1, 0, 0], seg: 14 });
    k.cyl(0.085, 0.085, 0.04, '#7a1c1c', { at: [0, 0.27, 0.303], rot: [Q - 0.1, 0, 0], seg: 12 });
    k.ring(0.355, 0.03, GOLD, { at: [0, -0.17, 0], seg: 18 });
    // Wine gourd.
    k.ball(0.095, '#d08a2c', { at: [0.33, 0.0, 0.05], seg: 9 });
    k.ball(0.06, '#d08a2c', { at: [0.33, 0.125, 0.05], seg: 8 });
  });
  k.part(1, 0, [0, 0.43, 0.02], () => {
    face(k, 0.27, '#a85a42', { cheek: '#c84a34' });
    for (const q of SIDES) {
      k.ball(0.072, '#fff6e6', { at: [q * 0.105, 0.29, 0.225], s: [1, 1, 0.6], seg: 9, emit: 0.3 });
      k.ball(0.032, '#1c1216', { at: [q * 0.1, 0.285, 0.267], seg: 6 });
      k.box(0.17, 0.055, 0.05, '#1a141a', { at: [q * 0.12, 0.385, 0.235], rot: [-0.2, 0, q * 0.5], b: 0.02 });
      // Hat wings.
      k.box(0.34, 0.075, 0.03, '#1e1a22', { at: [q * 0.4, 0.45, -0.1], rot: [0, 0, q * 0.1], b: 0.014 });
      k.ball(0.06, '#1e1a22', { at: [q * 0.58, 0.47, -0.1], s: [1.1, 1, 0.4], seg: 8 });
    }
    k.ball(0.06, '#a85a42', { at: [0, 0.225, 0.275], s: [1.2, 0.9, 0.9], seg: 8 });
    // The beard.
    for (let i = 0; i < 11; i++) {
      const a = -1.35 + (i / 10) * 2.7;
      k.cyl(0.075, 0.012, 0.3 - Math.abs(a) * 0.05, '#1a141a', { at: [Math.sin(a) * 0.225, 0.03 - (1 - Math.abs(a) / 1.6) * 0.06, Math.cos(a) * 0.2], rot: [-0.35 * Math.cos(a), a, 0], seg: 6, grad: [0.8, 1.5] });
    }
    k.ball(0.2, '#1a141a', { at: [0, 0.08, 0.06], s: [1.15, 0.7, 0.95], seg: 11, grad: [0.8, 1.4] });
    k.box(0.14, 0.035, 0.03, '#c84a34', { at: [0, 0.135, 0.263], b: 0.014 });
    k.cyl(0.25, 0.27, 0.14, '#1e1a22', { at: [0, 0.46, -0.03], seg: 14 });
    k.cyl(0.17, 0.2, 0.15, '#1e1a22', { at: [0, 0.59, -0.07], seg: 12 });
    k.cyl(0.272, 0.276, 0.04, GOLD, { at: [0, 0.405, -0.03], seg: 14 });
    k.ball(0.045, '#ff5a3a', { at: [0, 0.47, 0.24], seg: 7, emit: 1.4 });
  });
  arm(k, 2, 0, [0.31, 0.39, 0], 0.33, 0.08, '#c22a26', '#a85a42', () => k.ring(0.095, 0.03, GOLD, { at: [0, 0.11, -0.01], seg: 11 }));
  arm(k, 3, 0, [-0.31, 0.39, 0], 0.33, 0.08, '#c22a26', '#a85a42', () => {
    k.ring(0.095, 0.03, GOLD, { at: [0, 0.11, -0.01], seg: 11 });
    k.group({ s: 1.35 }, () => blade(k, 0.68, 0.13, '#bfe6e0', 0.02));
  });
};

const folkMei = folk({ right: -1.0, left: -0.2, up: -2.3, down: -0.2 });
const folkWok = folk({ left: -0.9, right: -0.75, stride: 0.75, bob: 0.06, lean: 0.05, wide: 0.25, up: -2.6, down: -0.5 });
const folkBai = folk({ right: -0.15, left: -0.2, up: -2.4, down: -0.3, lean: 0.28 });
const folkZhong = folk({ right: -0.65, left: -0.15, wide: 0.28, stride: 0.6, bob: 0.06, up: -2.8, down: -0.2 });

export const HERO_MODELS: Record<HeroId, Model> = {
  mei: {
    build: mei, size: 1.18, tall: 1.45, foot: 0.4,
    pose: (p, a) => {
      folkMei(p, a);
      // The lantern always hangs straight down.
      p.rx[6] = -p.rx[3]! - p.rx[0]! + Math.sin(a.t * 3 + 1) * 0.06 - a.go * 0.25;
      p.rz[6] = -p.rz[3]! + Math.sin(a.t * 2.3) * 0.08 + Math.sin(a.walk) * 0.14 * a.go;
    },
  },
  wok: { build: wok, size: 1.16, tall: 1.5, foot: 0.5, pose: folkWok },
  fong: {
    build: fong, size: 1.12, tall: 1.65, foot: 0.52,
    pose: (p, a) => {
      const s = Math.sin(a.walk) * a.go, beat = Math.sin(a.t * 5.2);
      stride(p, a, 1.05, 0.14);
      p.y[0] = Math.abs(s) * 0.09 + Math.max(0, beat) * 0.025;
      p.rx[0] = 0.12 * a.go;
      p.rx[2] = p.rx[3] = -2.5;
      p.rz[2] = 0.35;
      p.rz[3] = -0.35;
      p.rx[1] = -0.08 + beat * 0.07 + s * 0.12;
      p.rz[1] = Math.sin(a.t * 2.6) * 0.1 + s * 0.12;
      p.ry[1] = Math.sin(a.t * 1.3) * 0.16;
      p.rx[7] = 0.14 + Math.max(0, Math.sin(a.t * 10.4)) * 0.18;
      if (a.hit >= 0) {
        const w = blow(a.hit, 0, -1, 1);
        p.z[1] = w * 0.22;
        p.rx[1]! += w * 0.4;
        p.rx[7] = 0.2 + Math.max(0, -w) * 0.7;
      }
      if (a.cast >= 0) {
        const c = hump(a.cast);
        p.rx[1]! -= c * 0.6;
        p.y[1] = c * 0.14;
        p.rx[7] = 0.2 + c * 0.8;
      }
    },
  },
  rabbit: {
    build: rabbit, size: 1.34, tall: 1.45, foot: 0.36,
    pose: (p, a) => {
      const h = Math.abs(Math.sin(a.walk)) * a.go, breath = Math.sin(a.t * 2.6);
      p.up = h * 0.2;
      p.flat = 1 + (h - 0.4) * 0.12 * a.go + breath * 0.008;
      p.rx[4] = p.rx[5] = h * 0.8;
      p.rx[0] = 0.16 * a.go;
      p.rx[2] = -0.5 - h * 0.5;
      p.rz[2] = 0.18;
      p.rx[3] = blow(a.hit, -0.7 - h * 0.4, -2.6, -0.3);
      p.rz[3] = -0.18;
      p.rx[6] = -0.12 - h * 0.7 + Math.sin(a.t * 1.7) * 0.05;
      p.rx[7] = -0.16 - h * 0.7 + Math.sin(a.t * 1.3 + 2) * 0.05 + (Math.sin(a.t * 0.9) > 0.92 ? 0.35 : 0);
      p.rz[6] = -0.13;
      p.rz[7] = 0.16;
      p.rx[1] = -p.rx[0]! * 0.7 + breath * 0.02;
      if (a.cast >= 0) {
        const c = hump(a.cast);
        p.rx[2] = lerp(p.rx[2]!, -2.7, c);
        p.rx[3] = lerp(p.rx[3]!, -2.7, c);
        p.up += c * 0.16;
      }
    },
  },
  bai: {
    build: bai, size: 1.16, tall: 1.5, foot: 0.36,
    pose: (p, a) => {
      const ride = a.go;
      const b = { ...a, go: 0 };
      folkBai(p, b);
      p.up = ride * 0.34 + Math.sin(a.t * 4) * 0.03 * ride;
      p.rx[0]! += ride * 0.24;
      p.ry[0]! += ride * 0.5;
      p.rx[4] = -0.22 * ride;
      p.rx[5] = 0.3 * ride;
      p.rx[2]! += ride * 0.7;
      p.rz[2]! += ride * 0.35;
      p.rx[6] = 0.1 + ride * 0.75 + Math.sin(a.t * 2.1) * 0.05;
      p.s[7] = Math.max(0.001, ride);
    },
  },
  zhong: { build: zhong, size: 1.3, tall: 1.95, foot: 0.58, pose: folkZhong },
};

export const MAN_MODELS: Record<Exclude<ManKind, 'hero'>, Model> = {
  guard1: { build: guard(0), size: 1.08, tall: 1.3, foot: 0.36, pose: folk({ right: -0.85, up: -2.6 }) },
  guard2: { build: guard(1), size: 1.1, tall: 1.32, foot: 0.36, pose: folk({ right: -0.8, left: -0.7, up: -2.7 }) },
  guard3: { build: guard(2), size: 1.13, tall: 1.45, foot: 0.4, pose: folk({ right: -1.35, left: -0.75, swing: 0.35, up: -2.1, down: -0.9 }) },
  monk: { build: monk, size: 1.12, tall: 1.3, foot: 0.38, pose: folk({ right: -1.15, left: -0.9, swing: 0.4, up: -2.7, down: -0.5 }) },
  clay: { build: clay(false), size: 1.16, tall: 1.4, foot: 0.4, pose: folk({ right: -0.8, left: -0.7, stride: 0.6, bob: 0.03, swing: 0.4 }) },
  general: { build: clay(true), size: 1.42, tall: 1.9, foot: 0.5, pose: folk({ right: -1.35, stride: 0.6, bob: 0.03, swing: 0.35, up: -2.4, down: -0.4 }) },
  militia: { build: militia, size: 1.06, tall: 1.35, foot: 0.36, pose: folk({ left: -1.5, right: -1.0, swing: 0.3, up: -2.5, down: -0.5 }) },
  warden: { build: warden, size: 1.16, tall: 1.75, foot: 0.4, pose: folk({ right: -0.8, left: -0.4, stride: 0.5, bob: 0.03, up: -2.8, down: -0.3 }) },
};
