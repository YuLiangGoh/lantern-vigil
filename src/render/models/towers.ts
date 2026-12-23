import { hash } from '../../core/math.ts';
import type { MasteryId, TowerId } from '../../data/types.ts';
import type { Pose } from '../crowd.ts';
import type { Kit, V3 } from '../kit.ts';
import { blow, lathe, SIDES } from './kin.ts';

const Q = Math.PI / 2;
const STONE = '#b7ae9c', STONE_L = '#dcd4c2', STONE_D = '#8b8377', WOOD = '#9a6236', WOOD_L = '#c08a50', WOOD_D = '#5e3822', RED = '#cf3b2b', GOLD = '#f0b848', GLOW = '#ffc25a', PLASTER = '#f6ead4', PAPER = '#ffe07a', SKIN = '#f2c096', HAIR = '#2b2430';

/** What a tower is doing. */
export interface Job {
  t: number;
  /** Which way it points, relative to the camera side. */
  aim: number;
  /** Seconds since it last fired. */
  since: number;
  /** Beats of the drum, heat of the mirror. */
  heat: number;
  beat: number;
  id: number;
}
export interface TowerModel {
  build: (k: Kit) => void;
  pose: (p: Pose, j: Job) => void;
  tall: number;
  /** Lamps on the building: x, y, z, radius, strength. */
  lamps?: readonly (readonly [number, number, number, number, number])[];
}

const plinth = (k: Kit, w: number, h: number, c = STONE, top = STONE_L): void => {
  k.box(w, h + 0.1, w, c, { at: [0, h / 2 - 0.05, 0], b: 0.07, grad: [0.62, 1.02] });
  k.box(w * 0.92, 0.05, w * 0.92, top, { at: [0, h + 0.015, 0], b: 0.02 });
  k.box(0.62, h * 0.55, 0.3, top, { at: [0, h * 0.24, w / 2 + 0.1], b: 0.03 });
};
const corners = (w: number, f: (x: number, z: number, i: number) => void): void => {
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([x, z], i) => f(x! * w, z! * w, i));
};
/** A roof like a collar around the building. */
const skirt = (k: Kit, y: number, w0: number, w1: number, h: number, color: string, ridge: string, o: { edge?: string; lift?: number } = {}): void => {
  k.roof([[-w0, w0], [w0, w0], [w0, -w0], [-w0, -w0]], [[-w1, w1], [w1, w1], [w1, -w1], [-w1, -w1]], h, color, { at: [0, y, 0], lift: o.lift ?? 0.2, sag: 1.45, tiles: 5, edge: o.edge ?? '#5a2a20', ridge });
};
const rail = (k: Kit, w: number, y: number, color: string, h = 0.26, post = 5): void => {
  for (let s = 0; s < 4; s++) k.group({ rot: [0, s * Q, 0] }, () => {
    k.box(w * 2 + 0.06, 0.055, 0.06, color, { at: [0, y + h, w], b: 0.016 });
    k.box(w * 2, 0.035, 0.04, color, { at: [0, y + h * 0.5, w], b: 0.01 });
    for (let i = 0; i < post; i++) k.box(0.05, h, 0.05, color, { at: [-w + (i / (post - 1)) * w * 2, y + h / 2, w], b: 0.01 });
  });
};
const glassWindow = (k: Kit, at: V3, w: number, h: number, turn = 0, emit = 1.2): void => {
  k.group({ at, rot: [0, turn, 0] }, () => {
    k.box(w + 0.08, h + 0.08, 0.06, WOOD_D, { b: 0.015 });
    k.box(w, h, 0.04, GLOW, { at: [0, 0, 0.02], b: 0.008, emit, grad: [0.9, 1.08] });
    k.box(0.024, h, 0.02, WOOD_D, { at: [0, 0, 0.045], b: 0.004 });
    k.box(w, 0.024, 0.02, WOOD_D, { at: [0, 0, 0.045], b: 0.004 });
  });
};
const flag = (k: Kit, at: V3, h: number, color: string, mark = GOLD): void => {
  k.cyl(0.02, 0.026, h, WOOD_D, { at: [at[0], at[1] + h / 2, at[2]], seg: 5 });
  k.ball(0.04, GOLD, { at: [at[0], at[1] + h, at[2]], seg: 6 });
  k.sheet(4, 4, (u, v) => [at[0] + 0.02 + u * 0.34, at[1] + h - 0.06 - v * 0.5 - u * 0.04, at[2] + Math.sin(u * 4) * 0.03], color, { sway: 0.1 });
  k.box(0.13, 0.13, 0.02, mark, { at: [at[0] + 0.19, at[1] + h - 0.32, at[2] + 0.02], rot: [0, 0, Math.PI / 4], b: 0.02, sway: 0.07 });
};
/** Fine paper strip with red writing. */
const charm = (k: Kit, at: V3, s = 1, turn = 0): void => {
  k.group({ at, s, rot: [0, turn, 0] }, () => {
    k.box(0.15, 0.36, 0.014, PAPER, { b: 0.004, emit: 0.75 });
    k.box(0.028, 0.24, 0.02, '#d8352a', { b: 0.004, emit: 0.3 });
    for (const y of [-0.08, 0, 0.08]) k.box(0.09, 0.022, 0.02, '#d8352a', { at: [0, y, 0], b: 0.004, emit: 0.3 });
  });
};

/** An archer who turns with their target. Parts i (body) and i+1 (bow arm). */
const bowman = (k: Kit, i: number, at: V3, cloth: string, hat: string, s = 1): void => {
  k.part(i, -1, at, () => k.group({ s }, () => {
    lathe(k, [[0.17, 0], [0.175, 0.05], [0.13, 0.2], [0.145, 0.32], [0.07, 0.42]], cloth, { seg: 10, grad: [0.75, 1.08] });
    k.cyl(0.142, 0.146, 0.05, GOLD, { at: [0, 0.19, 0], seg: 10 });
    k.ball(0.165, SKIN, { at: [0, 0.54, 0], seg: 10 });
    for (const q of SIDES) k.ball(0.02, '#2a1a1c', { at: [q * 0.06, 0.55, 0.15], s: [0.8, 1.2, 0.5], seg: 5 });
    k.ball(0.18, HAIR, { at: [0, 0.55, -0.02], from: 0.5, rot: [-0.35, 0, 0], seg: 10 });
    if (hat === 'straw') {
      lathe(k, [[0.29, 0.6], [0.295, 0.612], [0.13, 0.71], [0.01, 0.8]], '#e2bd6c', { seg: 12 });
      lathe(k, [[0.01, 0.72], [0.13, 0.67], [0.29, 0.6]], '#8f6d3a', { seg: 12 });
    } else if (hat === 'band') {
      k.cyl(0.176, 0.178, 0.045, '#f4d68c', { at: [0, 0.6, -0.008], rot: [-0.12, 0, 0], seg: 12 });
      k.ball(0.062, HAIR, { at: [0, 0.74, -0.03], seg: 7 });
    } else {
      k.ball(0.19, hat, { at: [0, 0.555, -0.01], from: 0.54, seg: 11 });
      k.ball(0.045, '#e2402c', { at: [0, 0.77, -0.02], seg: 6 });
    }
    // Quiver.
    k.cyl(0.055, 0.045, 0.28, '#8a4a2c', { at: [-0.09, 0.3, -0.15], rot: [0.15, 0, 0.35], seg: 7 });
    for (let j = 0; j < 3; j++) k.cyl(0.018, 0.018, 0.08, '#fff6e2', { at: [-0.155 + j * 0.025, 0.47, -0.17], rot: [0.15, 0, 0.35], seg: 4 });
  }));
  k.part(i + 1, i, [0, 0.31 * s, 0], () => k.group({ s }, () => {
    k.limb([0.14, 0, 0.02], [0.05, 0.01, 0.29], 0.04, cloth, { seg: 6 });
    k.limb([-0.14, 0, 0.02], [-0.06, 0.02, 0.13], 0.04, cloth, { seg: 6 });
    k.ball(0.042, SKIN, { at: [0.045, 0.01, 0.31], seg: 6 });
    // The bow stands upright in front.
    k.tube([[0.05, 0.36, 0.2], [0.05, 0.24, 0.31], [0.05, 0, 0.35], [0.05, -0.24, 0.31], [0.05, -0.36, 0.2]], 0.018, 0.018, '#7a3a22', { seg: 5 });
    k.tube([[0.05, 0.36, 0.2], [0.02, 0.01, 0.14], [0.05, -0.36, 0.2]], 0.005, 0.005, '#fff6e2', { seg: 3 });
    k.cyl(0.009, 0.009, 0.38, '#d8b070', { at: [0.035, 0.01, 0.26], rot: [Q, 0, 0], seg: 4 });
    k.cyl(0.001, 0.02, 0.06, '#dfe8f0', { at: [0.035, 0.01, 0.47], rot: [Q, 0, 0], seg: 5 });
  }));
};
const aimBow = (p: Pose, i: number, j: Job, lag: number): void => {
  const u = j.since - lag, kick = u >= 0 && u < 0.35 ? 1 - u / 0.35 : 0;
  p.ry[i] = j.aim + Math.sin(j.t * 0.7 + i) * 0.03;
  p.rx[i] = -kick * 0.12;
  p.z[i + 1] = -kick * 0.05;
  p.y[i] = Math.sin(j.t * 2 + i + j.id) * 0.006;
};

// Archer Pavilion -------------------------------------------------------------

const GREEN = '#4f8f6a', GREEN_R = '#9fd0a4';
const archer1 = (k: Kit): void => {
  plinth(k, 1.7, 0.12, '#a59a82', '#c9bfa4');
  corners(0.62, (x, z) => k.cyl(0.075, 0.1, 1.5, WOOD, { at: [x * 0.96, 0.8, z * 0.96], rot: [z * 0.09, 0, -x * 0.09], seg: 7 }));
  for (let s = 0; s < 4; s++) k.group({ rot: [0, s * Q, 0] }, () => {
    k.cyl(0.035, 0.035, 1.5, WOOD_D, { at: [0, 0.72, 0.61], rot: [0, 0, 0.9], seg: 5 });
    k.cyl(0.035, 0.035, 1.5, WOOD_D, { at: [0, 0.72, 0.6], rot: [0, 0, -0.9], seg: 5 });
  });
  skirt(k, 1.08, 0.98, 0.64, 0.38, '#d6ab54', '#b98a3a', { edge: '#8a6230', lift: 0.05 });
  k.box(1.36, 0.1, 1.36, WOOD_L, { at: [0, 1.52, 0], b: 0.03 });
  rail(k, 0.62, 1.56, WOOD, 0.25, 4);
  flag(k, [-0.6, 1.56, -0.6], 1.15, '#5da36a');
  bowman(k, 1, [0, 1.57, 0], '#5f8f4a', 'straw', 1.18);
};
const archer2 = (k: Kit): void => {
  plinth(k, 1.86, 0.24);
  k.box(1.34, 1.3, 1.34, WOOD_L, { at: [0, 0.86, 0], b: 0.05, tx: 0.92, tz: 0.92, grad: [0.62, 1.02] });
  corners(0.65, (x, z) => k.cyl(0.085, 0.1, 1.36, WOOD_D, { at: [x * 0.97, 0.88, z * 0.97], rot: [z * 0.06, 0, -x * 0.06], seg: 7 }));
  for (const y of [0.62, 1.05]) k.box(1.36, 0.06, 1.36, WOOD_D, { at: [0, y, 0], b: 0.02 });
  k.box(0.42, 0.6, 0.06, '#7a3524', { at: [0, 0.54, 0.665], b: 0.02 });
  glassWindow(k, [0, 1.24, 0.62], 0.26, 0.2);
  glassWindow(k, [-0.64, 0.9, 0], 0.26, 0.26, -Q);
  skirt(k, 1.42, 1.08, 0.7, 0.42, GREEN, GREEN_R);
  k.box(1.5, 0.1, 1.5, WOOD_L, { at: [0, 1.86, 0], b: 0.03 });
  rail(k, 0.69, 1.9, WOOD_D, 0.24, 5);
  flag(k, [0.66, 1.9, -0.66], 1.25, '#3f8f62');
  bowman(k, 1, [-0.28, 1.91, 0.18], '#3f8f62', 'band', 1.15);
  bowman(k, 3, [0.3, 1.91, -0.16], '#4a9a6c', 'band', 1.15);
};
const archer3 = (k: Kit): void => {
  plinth(k, 2.0, 0.34);
  k.box(1.5, 0.75, 1.5, STONE_L, { at: [0, 0.72, 0], b: 0.06, grad: [0.66, 1.02] });
  for (let i = 0; i < 10; i++) k.box(0.24, 0.1, 0.03, STONE, { at: [-0.55 + (i % 4) * 0.36 + (i > 3 ? 0.12 : 0), 0.52 + Math.floor(i / 4) * 0.2, 0.75], b: 0.015 });
  k.box(0.46, 0.62, 0.08, '#7a3524', { at: [0, 0.68, 0.75], b: 0.02 });
  skirt(k, 1.06, 1.12, 0.74, 0.34, GREEN, GREEN_R);
  k.box(1.18, 0.7, 1.18, PLASTER, { at: [0, 1.66, 0], b: 0.04, grad: [0.75, 1.02] });
  corners(0.6, (x, z) => k.cyl(0.08, 0.08, 0.74, RED, { at: [x, 1.66, z], seg: 8 }));
  glassWindow(k, [0, 1.68, 0.6], 0.5, 0.32);
  for (const q of SIDES) glassWindow(k, [q * 0.6, 1.68, 0], 0.5, 0.32, q * Q);
  skirt(k, 1.98, 1.06, 0.72, 0.4, GREEN, GREEN_R);
  k.box(1.52, 0.1, 1.52, WOOD_L, { at: [0, 2.4, 0], b: 0.03 });
  rail(k, 0.7, 2.44, RED, 0.24, 6);
  corners(0.7, (x, z) => k.ball(0.06, GOLD, { at: [x, 2.76, z], seg: 7 }));
  flag(k, [-0.66, 2.44, -0.66], 1.3, '#3f8f62');
  flag(k, [0.66, 2.44, -0.66], 1.3, '#3f8f62');
  for (const q of SIDES) k.lantern(0.13, { at: [q * 1.0, 2.0, 1.0], glow: 1.8 });
  bowman(k, 1, [-0.3, 2.45, 0.2], '#2f7f56', GOLD, 1.15);
  bowman(k, 3, [0.3, 2.45, 0.05], '#2f7f56', GOLD, 1.15);
};
const repeater = (k: Kit): void => {
  plinth(k, 2.0, 0.34, '#8f8a86', '#c4bdb4');
  k.box(1.6, 0.95, 1.6, '#7a4f34', { at: [0, 0.8, 0], b: 0.06, tx: 0.94, tz: 0.94, grad: [0.62, 1.05] });
  corners(0.76, (x, z) => k.box(0.2, 1.05, 0.2, '#4d4a52', { at: [x, 0.84, z], b: 0.03 }));
  for (let i = 0; i < 3; i++) k.box(0.2, 0.2, 0.05, '#2a2026', { at: [-0.42 + i * 0.42, 0.86, 0.79], b: 0.02 });
  skirt(k, 1.22, 1.16, 0.78, 0.36, GREEN, GREEN_R);
  k.box(1.62, 0.1, 1.62, WOOD_L, { at: [0, 1.6, 0], b: 0.03 });
  corners(0.76, (x, z) => k.box(0.24, 0.36, 0.24, '#4d4a52', { at: [x, 1.8, z], b: 0.04 }));
  k.cyl(0.42, 0.5, 0.16, '#4d4a52', { at: [0, 1.72, 0], seg: 14 });
  // The machine: a great crossbow with a box of bolts on top.
  k.part(1, -1, [0, 1.8, 0], () => {
    k.cyl(0.14, 0.18, 0.36, '#4d4a52', { at: [0, 0.14, 0], seg: 10 });
    k.box(0.26, 0.2, 1.36, WOOD, { at: [0, 0.42, 0.1], b: 0.04 });
    k.box(0.32, 0.4, 0.62, RED, { at: [0, 0.7, -0.08], b: 0.04 });
    k.box(0.35, 0.06, 0.66, GOLD, { at: [0, 0.88, -0.08], b: 0.02 });
    k.tube([[-0.86, 0.46, 0.22], [-0.5, 0.46, 0.6], [0, 0.46, 0.72], [0.5, 0.46, 0.6], [0.86, 0.46, 0.22]], 0.055, 0.055, '#c08a50', { seg: 6 });
    for (const q of SIDES) k.ball(0.075, GOLD, { at: [q * 0.86, 0.46, 0.22], seg: 7 });
    for (let i = -2; i <= 2; i++) {
      k.cyl(0.018, 0.018, 0.6, '#e8c88a', { at: [i * 0.055, 0.55, 0.52], rot: [Q, 0, 0], seg: 4 });
      k.cyl(0.001, 0.034, 0.11, '#dfe8f0', { at: [i * 0.055, 0.55, 0.86], rot: [Q, 0, 0], seg: 5 });
    }
    for (const q of SIDES) k.ring(0.13, 0.022, '#4d4a52', { at: [q * 0.2, 0.42, -0.42], rot: [0, 0, Q], seg: 12 });
  });
  k.part(2, 1, [0, 0.46, 0.0], () => {
    k.tube([[-0.84, 0, 0.22], [0, 0, 0.02], [0.84, 0, 0.22]], 0.012, 0.012, '#fff6e2', { seg: 4 });
    k.box(0.12, 0.08, 0.12, '#4d4a52', { at: [0, 0.02, 0], b: 0.02 });
  });
};
const moonbow = (k: Kit): void => {
  const marble = '#e6ebf4', blue = '#4a6aa8', blueR = '#a8c4ec', moon = '#e4f0ff';
  plinth(k, 1.9, 0.3, '#9aa3b8', '#dfe5f0');
  k.cyl(0.62, 0.76, 1.1, marble, { at: [0, 0.86, 0], seg: 8, grad: [0.68, 1.02] });
  k.spire(8, 1.08, 0.42, blue, { at: [0, 1.32, 0], ridge: blueR, lift: 0.18, tiles: 5 });
  k.cyl(0.5, 0.56, 0.95, marble, { at: [0, 1.98, 0], seg: 8 });
  for (let i = 0; i < 8; i++) k.box(0.13, 0.36, 0.03, '#9fd0ff', { at: [Math.sin(i * 0.785) * 0.52, 2.02, Math.cos(i * 0.785) * 0.52], rot: [0, i * 0.785, 0], b: 0.01, emit: 1.1 });
  k.spire(8, 0.92, 0.36, blue, { at: [0, 2.34, 0], ridge: blueR, lift: 0.18, tiles: 5 });
  k.cyl(0.72, 0.62, 0.13, marble, { at: [0, 2.72, 0], seg: 16 });
  k.ring(0.7, 0.035, GOLD, { at: [0, 2.79, 0], seg: 22 });
  // The moon behind the archer.
  k.part(5, -1, [0, 3.45, -0.12], () => {
    const n = 22, outer: [number, number][] = [], inner: [number, number][] = [];
    for (let i = 0; i <= n; i++) {
      const a = -2.35 + (i / n) * 4.7;
      outer.push([Math.sin(a) * 0.78, -Math.cos(a) * 0.78]);
      inner.push([Math.sin(a * 0.97) * 0.62, -Math.cos(a * 0.97) * 0.62 + 0.13]);
    }
    k.slab([...outer, ...inner.reverse()], 0.09, moon, { emit: 1.5 });
  });
  bowman(k, 1, [0, 2.79, 0.12], '#dfe9fa', '#8fb0e0', 1.42);
};

// Guard Hall ------------------------------------------------------------------

const SLATE = '#5a6d84', SLATE_R = '#a9bccb';
const rack = (k: Kit, at: V3, turn: number): void => {
  k.group({ at, rot: [0, turn, 0] }, () => {
    for (const q of SIDES) k.cyl(0.026, 0.03, 0.55, WOOD_D, { at: [q * 0.26, 0.27, 0], seg: 5 });
    for (const y of [0.22, 0.46]) k.cyl(0.02, 0.02, 0.58, WOOD_D, { at: [0, y, 0], rot: [0, 0, Q], seg: 5 });
    for (let i = -1; i <= 1; i++) {
      k.cyl(0.014, 0.014, 0.85, WOOD_L, { at: [i * 0.15, 0.42, 0.05], rot: [-0.12, 0, 0.03 * i], seg: 5 });
      k.cyl(0.001, 0.034, 0.14, '#dfe8f0', { at: [i * 0.145, 0.9, -0.01], rot: [-0.12, 0, 0], s: [1, 1, 0.5], seg: 5 });
    }
  });
};
const dummy = (k: Kit, at: V3): void => {
  k.cyl(0.035, 0.04, 0.6, WOOD_D, { at: [at[0], at[1] + 0.3, at[2]], seg: 6 });
  k.cyl(0.12, 0.12, 0.36, WOOD_L, { at: [at[0], at[1] + 0.46, at[2]], seg: 9 });
  for (const [a, y] of [[0.6, 0.52], [-0.6, 0.52], [0, 0.38]] as const) k.cyl(0.02, 0.02, 0.24, WOOD_D, { at: [at[0] + Math.sin(a) * 0.17, at[1] + y, at[2] + Math.cos(a) * 0.17], rot: [Q, a, 0], seg: 5 });
};
/** 武 on a disc is only hinted: red round, two gold bars. */
const crest = (k: Kit, at: V3, r: number): void => {
  k.cyl(r, r, 0.05, GOLD, { at, rot: [Q, 0, 0], seg: 16 });
  k.cyl(r * 0.84, r * 0.84, 0.06, RED, { at: [at[0], at[1], at[2] + 0.004], rot: [Q, 0, 0], seg: 16 });
  k.box(r * 1.0, r * 0.16, 0.03, '#ffe08a', { at: [at[0], at[1] + r * 0.28, at[2] + 0.034], b: 0.006 });
  k.box(r * 0.16, r * 0.9, 0.03, '#ffe08a', { at: [at[0] + r * 0.1, at[1] - r * 0.02, at[2] + 0.034], rot: [0, 0, 0.3], b: 0.006 });
  k.box(r * 0.7, r * 0.14, 0.03, '#ffe08a', { at: [at[0] - r * 0.1, at[1] - r * 0.36, at[2] + 0.034], b: 0.006 });
};
const guard1 = (k: Kit): void => {
  plinth(k, 1.9, 0.14, '#a59a82', '#cbbf9f');
  k.box(1.36, 0.82, 1.05, PLASTER, { at: [0, 0.58, -0.22], b: 0.04, grad: [0.72, 1.02] });
  for (const x of [-0.68, 0, 0.68]) for (const z of [-0.74, 0.31]) if (x || z < 0) k.cyl(0.06, 0.065, 0.86, WOOD, { at: [x, 0.58, z], seg: 7 });
  k.box(0.56, 0.62, 0.06, WOOD_D, { at: [0, 0.48, 0.3], b: 0.02 });
  k.box(0.46, 0.54, 0.05, '#3a2420', { at: [0, 0.46, 0.32], b: 0.02 });
  k.hip(1.9, 1.62, 0.62, SLATE, { at: [0, 0.98, -0.2], len: 0.95, ridge: SLATE_R, lift: 0.14 });
  crest(k, [0, 1.06, 0.62], 0.2);
  rack(k, [-0.62, 0.16, 0.66], 0.25);
  dummy(k, [0.66, 0.16, 0.66]);
};
const guard2 = (k: Kit): void => {
  plinth(k, 2.02, 0.26);
  k.box(1.54, 0.95, 1.2, PLASTER, { at: [0, 0.75, -0.2], b: 0.04, grad: [0.72, 1.02] });
  for (const x of [-0.77, -0.33, 0.33, 0.77]) for (const z of [-0.8, 0.4]) k.cyl(0.075, 0.08, 1.0, RED, { at: [x, 0.76, z], seg: 8 });
  k.box(0.58, 0.74, 0.06, '#8a2a20', { at: [0, 0.66, 0.41], b: 0.02 });
  for (const q of SIDES) for (let i = 0; i < 6; i++) k.ball(0.024, GOLD, { at: [q * (0.08 + (i % 2) * 0.12), 0.46 + Math.floor(i / 2) * 0.19, 0.445], seg: 5 });
  for (const q of SIDES) glassWindow(k, [q * 0.55, 0.78, 0.4], 0.28, 0.34);
  k.hip(2.2, 1.9, 0.76, SLATE, { at: [0, 1.22, -0.18], len: 1.1, ridge: SLATE_R, lift: 0.22 });
  crest(k, [0, 1.4, 0.72], 0.25);
  rack(k, [-0.7, 0.28, 0.76], 0.2);
  dummy(k, [0.72, 0.28, 0.76]);
  for (const q of SIDES) k.lantern(0.11, { at: [q * 0.5, 1.2, 0.82], glow: 1.8 });
};
const guard3 = (k: Kit): void => {
  plinth(k, 2.1, 0.34);
  k.box(1.64, 0.85, 1.3, PLASTER, { at: [0, 0.78, -0.16], b: 0.04, grad: [0.72, 1.02] });
  for (const x of [-0.82, -0.36, 0.36, 0.82]) for (const z of [-0.8, 0.5]) k.cyl(0.08, 0.085, 0.9, RED, { at: [x, 0.8, z], seg: 8 });
  k.box(0.64, 0.7, 0.06, '#8a2a20', { at: [0, 0.7, 0.5], b: 0.02 });
  for (const q of SIDES) glassWindow(k, [q * 0.59, 0.82, 0.49], 0.3, 0.32);
  skirt(k, 1.18, 1.2, 0.78, 0.44, SLATE, SLATE_R, { lift: 0.26 });
  k.box(1.3, 0.56, 1.1, PLASTER, { at: [0, 1.82, -0.08], b: 0.04, grad: [0.8, 1.02] });
  corners(0.6, (x, z) => k.cyl(0.07, 0.07, 0.6, RED, { at: [x * 1.06, 1.82, z * 0.9 - 0.08], seg: 8 }));
  glassWindow(k, [0, 1.8, 0.48], 0.66, 0.3);
  k.hip(1.95, 1.75, 0.76, SLATE, { at: [0, 2.1, -0.08], len: 0.95, ridge: GOLD, lift: 0.28 });
  crest(k, [0, 2.24, 0.76], 0.25);
  rack(k, [-0.76, 0.36, 0.82], 0.2);
  flag(k, [0.86, 0.36, 0.84], 1.3, RED);
  for (const q of SIDES) k.lantern(0.12, { at: [q * 1.06, 1.28, 0.95], glow: 1.8 });
};
const monks = (k: Kit): void => {
  const wall = '#e8a83e', tile = '#8a4a2a', tileR = '#e2b060';
  plinth(k, 2.1, 0.3, '#b3a184', '#e2d2ac');
  k.box(1.6, 0.9, 1.2, wall, { at: [0, 0.78, -0.22], b: 0.04, grad: [0.72, 1.05] });
  for (const x of [-0.8, -0.34, 0.34, 0.8]) for (const z of [-0.82, 0.38]) k.cyl(0.08, 0.085, 0.94, '#a83224', { at: [x, 0.8, z], seg: 8 });
  k.cyl(0.3, 0.3, 0.06, '#5a2018', { at: [0, 0.72, 0.39], rot: [Q, 0, 0], seg: 18 });
  k.cyl(0.24, 0.24, 0.07, GLOW, { at: [0, 0.72, 0.39], rot: [Q, 0, 0], seg: 18, emit: 1.1 });
  skirt(k, 1.18, 1.22, 0.72, 0.46, tile, tileR, { lift: 0.34 });
  k.box(1.12, 0.4, 0.95, wall, { at: [0, 1.78, -0.06], b: 0.03 });
  k.hip(1.85, 1.6, 0.78, tile, { at: [0, 1.96, -0.06], len: 0.85, ridge: tileR, lift: 0.36 });
  k.ball(0.13, GOLD, { at: [0, 2.94, -0.06], seg: 9, emit: 0.4 });
  k.ball(0.075, GOLD, { at: [0, 3.1, -0.06], seg: 7, emit: 0.4 });
  // Incense burner, and a bell on a frame.
  k.cyl(0.19, 0.12, 0.2, '#b98a34', { at: [-0.66, 0.44, 0.82], seg: 10 });
  k.ring(0.18, 0.03, '#e2b84e', { at: [-0.66, 0.54, 0.82], seg: 12 });
  for (let i = -1; i <= 1; i++) k.cyl(0.01, 0.01, 0.26, '#d8402c', { at: [-0.66 + i * 0.05, 0.68, 0.82], seg: 4, emit: 0.5 });
  for (const q of SIDES) k.cyl(0.03, 0.035, 0.85, '#a83224', { at: [0.66 + q * 0.26, 0.72, 0.82], seg: 6 });
  k.box(0.7, 0.06, 0.08, '#a83224', { at: [0.66, 1.14, 0.82], b: 0.02 });
  k.part(1, -1, [0.66, 1.1, 0.82], () => {
    lathe(k, [[0.19, -0.42], [0.175, -0.36], [0.14, -0.2], [0.12, -0.08], [0.02, -0.02]], '#c79a3e', { seg: 12, grad: [0.75, 1.15] });
    k.ball(0.04, '#7a5a20', { at: [0, -0.42, 0], seg: 6 });
  });
};
const clay = (k: Kit): void => {
  const earth = '#b07a4e', dark = '#7e5234', pot = '#c98d62';
  k.blob(1.12, earth, { at: [0, 0.02, -0.12], s: [1.0, 0.72, 0.95], rough: 0.16, seed: 5, seg: 16, grad: [0.66, 1.05], top: '#c99a62' });
  k.box(1.3, 0.2, 0.75, '#c4ad8a', { at: [0, 0.08, 0.72], b: 0.04 });
  // Tomb gate.
  for (const q of SIDES) k.box(0.24, 0.95, 0.34, '#cdbb9c', { at: [q * 0.42, 0.56, 0.56], b: 0.04, tx: 0.88 });
  k.box(1.24, 0.22, 0.44, '#cdbb9c', { at: [0, 1.1, 0.55], b: 0.04 });
  k.box(1.4, 0.1, 0.52, dark, { at: [0, 1.24, 0.55], b: 0.03 });
  k.box(0.6, 0.8, 0.1, '#1f1614', { at: [0, 0.52, 0.52], b: 0.02 });
  k.box(0.56, 0.1, 0.06, '#ff8a3a', { at: [0, 0.2, 0.58], b: 0.02, emit: 1.2 });
  k.ring(0.13, 0.03, '#5fae94', { at: [0, 1.11, 0.79], rot: [Q, 0, 0], seg: 14 });
  // Soldiers half out of the ground.
  const head = (x: number, y: number, z: number, s: number, turn: number): void => {
    k.group({ at: [x, y, z], s, rot: [0, turn, 0] }, () => {
      lathe(k, [[0.24, -0.1], [0.22, 0.08], [0.1, 0.2]], '#a3683f', { seg: 9 });
      k.ball(0.17, pot, { at: [0, 0.33, 0], seg: 9 });
      k.ball(0.18, '#8a5636', { at: [0, 0.35, -0.02], from: 0.52, rot: [-0.4, 0, 0], seg: 9 });
      k.ball(0.06, '#8a5636', { at: [0.05, 0.54, -0.02], seg: 6 });
      for (const q of SIDES) k.ball(0.022, '#3a2016', { at: [q * 0.065, 0.33, 0.15], seg: 5 });
    });
  };
  head(-0.52, 0.72, -0.12, 0.92, -0.3);
  head(0.55, 0.7, -0.05, 0.92, 0.35);
  head(0.02, 0.9, -0.35, 0.95, 0.05);
  // A bronze chariot wheel stuck in the slope.
  k.ring(0.34, 0.045, '#5fae94', { at: [-0.95, 0.42, 0.38], rot: [Q, 0, 0.5], seg: 18 });
  for (let i = 0; i < 4; i++) k.box(0.64, 0.04, 0.04, '#5fae94', { at: [-0.95, 0.42, 0.38], rot: [0, 0, i * 0.785], b: 0.01 });
  for (const [x, z] of [[0.86, 0.5], [0.72, 0.62]] as const) {
    k.cyl(0.018, 0.018, 1.3, dark, { at: [x, 0.7, z], rot: [-0.1, 0, -0.1], seg: 5 });
    k.cyl(0.001, 0.045, 0.2, '#9fd0bc', { at: [x + 0.07, 1.42, z - 0.07], rot: [-0.1, 0, -0.1], s: [1, 1, 0.5], seg: 5 });
  }
  flag(k, [-0.86, 0.3, -0.62], 1.5, '#8e3a2c');
};

// Talisman Shrine -------------------------------------------------------------

const JADE = '#7fd8c0', VIOLET = '#6f5aa8', VIOLET_R = '#c4b0f0';
const ringOfCharms = (k: Kit, i: number, y: number, n: number, r: number, s: number): void => {
  k.part(i, -1, [0, y, 0], () => {
    for (let c = 0; c < n; c++) {
      const a = (c / n) * Math.PI * 2;
      charm(k, [Math.sin(a) * r, 0.05 * Math.sin(c * 2.1), Math.cos(a) * r], s, a);
    }
  });
};
const altar = (k: Kit, y: number, s: number): void => {
  k.group({ at: [0, y, 0], s }, () => {
    k.box(0.72, 0.34, 0.42, '#8a2f3a', { at: [0, 0.17, 0], b: 0.03 });
    k.box(0.8, 0.05, 0.5, WOOD_D, { at: [0, 0.36, 0], b: 0.015 });
    k.box(0.3, 0.3, 0.02, GOLD, { at: [0, 0.19, 0.215], rot: [0, 0, Math.PI / 4], b: 0.01 });
    k.cyl(0.09, 0.07, 0.12, '#b98a34', { at: [0, 0.44, 0.02], seg: 9 });
    for (const q of [-1, 0, 1]) k.cyl(0.008, 0.008, 0.2, '#ff7a4a', { at: [q * 0.03, 0.58, 0.02], seg: 4, emit: 0.8 });
    for (const q of SIDES) {
      k.cyl(0.03, 0.035, 0.16, '#e8443a', { at: [q * 0.28, 0.46, 0.02], seg: 7 });
      k.ball(0.036, '#ffd45a', { at: [q * 0.28, 0.58, 0.02], s: [0.8, 1.5, 0.8], seg: 6, emit: 2.6 });
    }
  });
};
const shrine1 = (k: Kit): void => {
  k.cyl(0.98, 1.04, 0.2, STONE, { at: [0, 0.06, 0], seg: 18, b: 0.05, grad: [0.7, 1] });
  k.cyl(0.76, 0.8, 0.18, STONE_L, { at: [0, 0.24, 0], seg: 18, b: 0.04 });
  k.ring(0.62, 0.028, VIOLET, { at: [0, 0.34, 0], seg: 22, emit: 0.4 });
  altar(k, 0.33, 1.15);
  k.cyl(0.05, 0.06, 1.35, WOOD_D, { at: [-0.62, 0.95, -0.42], seg: 6 });
  k.sheet(2, 6, (u, v) => [-0.44 + (u - 0.5) * 0.28, 1.6 - v * 0.85, -0.4 + Math.sin(v * 5) * 0.03], '#7a5ac0', { sway: 0.08 });
  k.cyl(0.02, 0.02, 0.4, WOOD_D, { at: [-0.45, 1.6, -0.42], rot: [0, 0, Q], seg: 5 });
  ringOfCharms(k, 1, 1.42, 4, 0.62, 1);
  k.part(2, -1, [0, 1.55, 0], () => {
    k.ball(0.12, JADE, { seg: 10, emit: 1.6 });
    k.ring(0.19, 0.014, GOLD, { seg: 16, emit: 0.4 });
  });
};
const shrine2 = (k: Kit): void => {
  k.cyl(1.02, 1.08, 0.26, STONE, { at: [0, 0.08, 0], seg: 8, b: 0.05, grad: [0.7, 1] });
  k.cyl(0.84, 0.88, 0.22, STONE_L, { at: [0, 0.3, 0], seg: 8, b: 0.04 });
  k.ring(0.7, 0.03, VIOLET, { at: [0, 0.42, 0], seg: 24, emit: 0.5 });
  altar(k, 0.41, 1.15);
  corners(0.66, (x, z) => {
    k.cyl(0.06, 0.075, 1.25, '#5a4a8a', { at: [x, 1.0, z], seg: 8 });
    k.spire(4, 0.3, 0.24, VIOLET, { at: [x, 1.6, z], ridge: VIOLET_R, lift: 0.08, tiles: 6 });
    k.ball(0.075, '#c8a4ff', { at: [x, 1.52, z], seg: 8, emit: 1.8 });
  });
  for (const q of SIDES) k.tube([[q * 0.66, 1.42, 0.66], [q * 0.3, 1.26, 0.7], [0, 1.2, 0.7]], 0.014, 0.014, RED, { seg: 4 });
  ringOfCharms(k, 1, 1.78, 6, 0.7, 1.05);
  k.part(2, -1, [0, 1.98, 0], () => {
    k.ball(0.16, JADE, { seg: 12, emit: 1.7 });
    k.ring(0.26, 0.018, GOLD, { seg: 18, emit: 0.5 });
    k.ring(0.26, 0.018, GOLD, { rot: [Q, 0, 0], seg: 18, emit: 0.5 });
  });
};
const bagua = (k: Kit, r: number, face: string): void => {
  k.cyl(r, r, 0.07, GOLD, { seg: 8, rot: [0, Math.PI / 8, 0] });
  k.cyl(r * 0.9, r * 0.9, 0.085, '#3a2f66', { seg: 8, rot: [0, Math.PI / 8, 0] });
  for (let i = 0; i < 8; i++) k.group({ rot: [0, i * 0.785, 0] }, () => {
    for (let j = 0; j < 3; j++) {
      const solid = ((i >> j) & 1) === 0, z = r * (0.52 + j * 0.115), w = r * (0.3 + j * 0.05);
      if (solid) k.box(w, 0.02, r * 0.06, '#ffe48a', { at: [0, 0.048, z], b: 0.003, emit: 1.3 });
      else for (const q of SIDES) k.box(w * 0.42, 0.02, r * 0.06, '#ffe48a', { at: [q * w * 0.29, 0.048, z], b: 0.003, emit: 1.3 });
    }
  });
  k.cyl(r * 0.36, r * 0.36, 0.1, '#fbf6ea', { seg: 18, emit: 0.4 });
  k.ball(r * 0.17, '#2a2440', { at: [r * 0.16, 0.05, 0], s: [1, 0.2, 1], seg: 10 });
  k.ball(r * 0.11, face, { at: [-r * 0.14, 0.055, 0], s: [1, 0.2, 1], seg: 8, emit: 1.5 });
};
const shrine3 = (k: Kit): void => {
  k.cyl(1.08, 1.14, 0.3, STONE, { at: [0, 0.1, 0], seg: 8, b: 0.05, grad: [0.7, 1] });
  k.cyl(0.92, 0.96, 0.24, STONE_L, { at: [0, 0.36, 0], seg: 8, b: 0.04 });
  k.ring(0.8, 0.035, '#a07ae8', { at: [0, 0.49, 0], seg: 26, emit: 0.8 });
  altar(k, 0.47, 1.2);
  corners(0.7, (x, z) => {
    k.cyl(0.075, 0.09, 1.5, '#5a4a8a', { at: [x, 1.2, z], seg: 8 });
    k.cyl(0.1, 0.1, 0.08, GOLD, { at: [x, 1.9, z], seg: 8 });
    k.spire(4, 0.42, 0.36, VIOLET, { at: [x, 1.95, z], ridge: VIOLET_R, lift: 0.12, tiles: 6 });
    k.ball(0.055, GOLD, { at: [x, 2.42, z], seg: 7 });
    charm(k, [x * 1.02, 1.5, z + 0.1], 0.95);
  });
  for (let s = 0; s < 4; s++) k.group({ rot: [0, s * Q, 0] }, () => k.box(1.3, 0.09, 0.1, '#5a4a8a', { at: [0, 1.82, 0.7], b: 0.02 }));
  ringOfCharms(k, 1, 2.35, 8, 0.86, 1.05);
  k.part(2, -1, [0, 2.2, 0], () => k.group({ rot: [0.42, 0, 0] }, () => bagua(k, 0.6, JADE)));
};
const thunder = (k: Kit): void => {
  const cu = '#d9863f', cuL = '#ffb86a', deep = '#3f3a78';
  k.cyl(1.08, 1.14, 0.3, '#77809c', { at: [0, 0.1, 0], seg: 8, b: 0.05, grad: [0.7, 1] });
  k.cyl(0.9, 0.96, 0.3, '#9aa4c0', { at: [0, 0.4, 0], seg: 8, b: 0.04 });
  k.cyl(0.7, 0.76, 0.3, '#b8c2dc', { at: [0, 0.68, 0], seg: 8, b: 0.04 });
  k.ring(0.6, 0.03, '#8fd0ff', { at: [0, 0.85, 0], seg: 22, emit: 1.4 });
  corners(0.62, (x, z) => {
    k.cyl(0.035, 0.05, 1.15, cu, { at: [x * 1.1, 1.05, z * 1.1], seg: 6 });
    k.ball(0.075, cuL, { at: [x * 1.1, 1.66, z * 1.1], seg: 8 });
    k.ring(0.07, 0.02, cuL, { at: [x * 1.1, 1.35, z * 1.1], seg: 9 });
  });
  // A copper mast wound with wire.
  k.cyl(0.09, 0.2, 2.1, deep, { at: [0, 1.85, 0], seg: 8 });
  for (let i = 0; i < 9; i++) k.ring(0.2 - i * 0.011, 0.028, i % 2 ? cu : cuL, { at: [0, 1.0 + i * 0.19, 0], seg: 12 });
  // The thunder god's drums, in a ring.
  k.part(1, -1, [0, 2.75, 0], () => {
    k.ring(0.66, 0.028, GOLD, { rot: [Q, 0, 0], seg: 28 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.group({ at: [Math.sin(a) * 0.66, Math.cos(a) * 0.66, 0] }, () => {
        k.cyl(0.125, 0.125, 0.16, '#c2382c', { rot: [Q, 0, 0], seg: 11 });
        k.cyl(0.105, 0.105, 0.18, '#fff0cc', { rot: [Q, 0, 0], seg: 11 });
      });
    }
  });
  k.part(2, -1, [0, 3.05, 0], () => {
    k.ball(0.19, '#bfe8ff', { seg: 12, emit: 2.6 });
    k.cyl(0.003, 0.05, 0.3, cuL, { at: [0, 0.28, 0], seg: 6 });
  });
};
const pagoda = (k: Kit): void => {
  const wall = '#f3e6d0', tile = '#2f7f86', tileR = '#a4e0d6';
  k.cyl(1.0, 1.08, 0.3, STONE, { at: [0, 0.1, 0], seg: 8, b: 0.05, grad: [0.7, 1] });
  for (let i = 0; i < 5; i++) {
    const r = 0.74 - i * 0.105, y = 0.25 + i * 0.68;
    k.cyl(r * 0.94, r, 0.5, i % 2 ? wall : '#f8eedc', { at: [0, y + 0.25, 0], seg: 8, grad: [0.76, 1.02] });
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * Math.PI * 2 + Math.PI / 8;
      k.box(r * 0.36, 0.26, 0.03, GLOW, { at: [Math.sin(a) * r * 0.9, y + 0.24, Math.cos(a) * r * 0.9], rot: [0, a, 0], b: 0.02, emit: 1.35 });
      k.cyl(0.032, 0.032, 0.5, RED, { at: [Math.sin(a + 0.39) * r * 0.98, y + 0.25, Math.cos(a + 0.39) * r * 0.98], seg: 5 });
    }
    k.spire(8, r * 1.52, 0.3, tile, { at: [0, y + 0.48, 0], ridge: tileR, lift: 0.13, tiles: 6 });
  }
  k.cyl(0.02, 0.09, 0.7, GOLD, { at: [0, 4.0, 0], seg: 8, emit: 0.3 });
  for (let i = 0; i < 3; i++) k.ring(0.12 - i * 0.028, 0.026, GOLD, { at: [0, 3.86 + i * 0.13, 0], seg: 12, emit: 0.3 });
  k.ball(0.075, '#ffe48a', { at: [0, 4.4, 0], seg: 9, emit: 2 });
  // The seal it drops on people.
  k.part(1, -1, [0, 5.0, 0], () => {
    k.box(0.4, 0.2, 0.4, '#d8352a', { b: 0.03, emit: 0.35 });
    k.box(0.44, 0.05, 0.44, GOLD, { at: [0, 0.11, 0], b: 0.015, emit: 0.3 });
    k.ball(0.11, GOLD, { at: [0, 0.2, 0], seg: 8, emit: 0.3 });
  });
  ringOfCharms(k, 2, 2.0, 5, 1.12, 0.9);
};

// Firecracker Works -----------------------------------------------------------

/** Red paper tubes with gold ends. */
const crackers = (k: Kit, at: V3, n: number, len = 0.3, r = 0.055, turn = 0): void => {
  k.group({ at, rot: [0, turn, 0] }, () => {
    for (let i = 0; i < n; i++) {
      const row = i < 4 ? 0 : i < 7 ? 1 : 2, j = row === 0 ? i - 1.5 : row === 1 ? i - 5 : i - 7.5;
      k.group({ at: [j * r * 2.05, r + row * r * 1.78, 0], rot: [Q, 0, 0] }, () => {
        k.cyl(r, r, len, '#e8392a', { seg: 8 });
        k.cyl(r * 1.04, r * 1.04, len * 0.16, GOLD, { at: [0, len * 0.4, 0], seg: 8 });
        k.cyl(r * 0.2, r * 0.2, 0.06, '#f6ead0', { at: [0, len * 0.55, 0], seg: 4 });
      });
    }
  });
};
/** A string of small firecrackers hanging down. */
const string = (k: Kit, x: number, y: number, z: number, n: number): void => {
  for (let i = 0; i < n; i++) for (const q of SIDES) k.cyl(0.026, 0.026, 0.12, i % 3 === 2 ? GOLD : '#ee3a2a', { at: [x + q * 0.04, y - i * 0.095, z], rot: [0, 0, q * 0.7], seg: 5, sway: 0.03 });
  k.box(0.09, 0.09, 0.02, GOLD, { at: [x, y + 0.07, z], rot: [0, 0, 0.785], b: 0.01 });
};
const mortar = (k: Kit, r: number, len: number, body: string, band: string, mouth: string): void => {
  k.cyl(r, r * 0.86, len, body, { at: [0, len * 0.36, 0], seg: 14, grad: [0.75, 1.05] });
  k.ball(r * 0.9, body, { at: [0, -len * 0.12, 0], seg: 12 });
  k.cyl(r * 1.12, r * 1.12, len * 0.14, band, { at: [0, len * 0.8, 0], seg: 14 });
  k.cyl(r * 1.02, r * 0.98, len * 0.1, band, { at: [0, len * 0.2, 0], seg: 14 });
  k.cyl(r * 0.8, r * 0.8, 0.03, mouth, { at: [0, len * 0.865, 0], seg: 14 });
};
const cracker1 = (k: Kit): void => {
  plinth(k, 1.86, 0.14, '#a0937e', '#c9bda0');
  // Shed behind.
  for (const q of SIDES) k.cyl(0.05, 0.055, 1.0, WOOD_D, { at: [q * 0.74, 0.62, -0.74], seg: 6 });
  for (const q of SIDES) k.cyl(0.05, 0.055, 0.8, WOOD_D, { at: [q * 0.74, 0.52, -0.1], seg: 6 });
  k.box(1.76, 0.07, 1.0, '#d6ab54', { at: [0, 1.06, -0.44], rot: [0.24, 0, 0], b: 0.02 });
  for (let i = 0; i < 8; i++) k.box(0.2, 0.03, 1.04, i % 2 ? '#c4963e' : '#e2bd6c', { at: [-0.77 + i * 0.22, 1.105, -0.43], rot: [0.24, 0, 0], b: 0.01 });
  crackers(k, [-0.38, 0.16, -0.55], 7, 0.4, 0.07);
  k.cyl(0.18, 0.16, 0.32, WOOD, { at: [0.45, 0.32, -0.55], seg: 10 });
  k.ring(0.175, 0.018, '#4d4a52', { at: [0.45, 0.32, -0.55], seg: 12 });
  k.cyl(0.42, 0.46, 0.14, WOOD_L, { at: [0, 0.22, 0.4], seg: 14 });
  k.part(1, -1, [0, 0.42, 0.4], () => k.group({ rot: [0.38, 0, 0] }, () => mortar(k, 0.26, 0.72, '#8a5a34', '#4d4a52', '#1c1416')));
  string(k, -0.74, 0.98, -0.02, 5);
};
const cracker2 = (k: Kit): void => {
  plinth(k, 2.0, 0.26);
  k.box(1.5, 0.75, 0.62, '#b5533c', { at: [0, 0.65, -0.58], b: 0.04, grad: [0.7, 1.02] });
  for (const x of [-0.75, 0.75]) for (const z of [-0.88, -0.27]) k.cyl(0.07, 0.075, 0.86, WOOD_D, { at: [x, 0.7, z], seg: 7 });
  k.hip(2.05, 1.2, 0.5, '#9a3a30', { at: [0, 1.06, -0.55], len: 1.2, ridge: '#e8a05a', lift: 0.16 });
  glassWindow(k, [-0.42, 0.68, -0.26], 0.3, 0.3);
  k.box(0.34, 0.56, 0.05, WOOD_D, { at: [0.36, 0.56, -0.26], b: 0.015 });
  k.cyl(0.52, 0.58, 0.16, STONE_D, { at: [0, 0.34, 0.36], seg: 16 });
  k.part(1, -1, [0, 0.62, 0.36], () => k.group({ rot: [0.36, 0, 0] }, () => {
    mortar(k, 0.32, 0.86, '#5b5560', '#e0a23c', '#140e10');
    for (const q of SIDES) k.cyl(0.09, 0.09, 0.12, '#e0a23c', { at: [q * 0.34, 0.1, 0], rot: [0, 0, Q], seg: 9 });
  }));
  crackers(k, [-0.7, 0.28, 0.6], 7, 0.36, 0.062, 0.4);
  crackers(k, [0.72, 0.28, 0.62], 7, 0.36, 0.062, -0.4);
  for (const q of SIDES) string(k, q * 0.84, 1.08, 0.06, 6);
};
const cracker3 = (k: Kit): void => {
  plinth(k, 2.1, 0.34);
  k.box(1.6, 0.85, 0.66, '#c2432f', { at: [0, 0.8, -0.62], b: 0.04, grad: [0.7, 1.05] });
  for (const x of [-0.8, 0, 0.8]) for (const z of [-0.95, -0.29]) k.cyl(0.075, 0.08, 0.95, GOLD, { at: [x, 0.84, z], seg: 8, grad: [0.75, 1.05] });
  k.hip(2.2, 1.35, 0.62, '#a8322a', { at: [0, 1.24, -0.58], len: 1.3, ridge: GOLD, lift: 0.26 });
  for (const q of SIDES) glassWindow(k, [q * 0.4, 0.82, -0.28], 0.36, 0.34);
  k.cyl(0.62, 0.68, 0.18, STONE_D, { at: [0, 0.44, 0.36], seg: 18 });
  k.ring(0.6, 0.035, GOLD, { at: [0, 0.54, 0.36], seg: 22 });
  // A dragon-headed cannon.
  k.part(1, -1, [0, 0.8, 0.36], () => k.group({ rot: [0.42, 0, 0] }, () => {
    const br = '#c98f2e', brL = '#ffd070';
    mortar(k, 0.34, 0.8, br, brL, '#140e10');
    k.box(0.5, 0.2, 0.24, br, { at: [0, 0.72, -0.3], b: 0.07 });
    for (const q of SIDES) {
      k.ball(0.095, '#fff2c0', { at: [q * 0.22, 0.74, -0.24], seg: 9, emit: 1.0 });
      k.ball(0.04, '#c2241c', { at: [q * 0.25, 0.8, -0.2], seg: 6 });
      k.tube([[q * 0.16, 0.68, -0.4], [q * 0.28, 0.6, -0.62], [q * 0.3, 0.72, -0.78]], 0.05, 0.012, brL, { seg: 6 });
      k.cyl(0.11, 0.11, 0.14, brL, { at: [q * 0.37, 0.12, 0], rot: [0, 0, Q], seg: 10 });
    }
    for (let i = 0; i < 5; i++) k.cyl(0.004, 0.06, 0.2, '#e0452f', { at: [0, 0.55 - i * 0.17, -0.36], rot: [-1.9, 0, 0], seg: 5 });
  }));
  crackers(k, [-0.76, 0.36, 0.68], 9, 0.36, 0.062, 0.4);
  crackers(k, [0.78, 0.36, 0.68], 9, 0.36, 0.062, -0.4);
  for (const q of SIDES) string(k, q * 0.92, 1.3, 0.08, 7);
};
const hive = (k: Kit): void => {
  plinth(k, 2.05, 0.32, '#8f8a86', '#c4bdb4');
  k.cyl(0.74, 0.82, 0.36, '#5b5560', { at: [0, 0.5, 0], seg: 12 });
  k.ring(0.75, 0.045, GOLD, { at: [0, 0.68, 0], seg: 24 });
  corners(0.86, (x, z) => { k.box(0.2, 0.62, 0.2, '#a8322a', { at: [x, 0.6, z], b: 0.03 }); k.ball(0.11, GOLD, { at: [x, 0.98, z], seg: 8 }); });
  k.part(1, -1, [0, 0.72, 0], () => {
    k.cyl(0.24, 0.32, 0.5, '#5b5560', { at: [0, 0.2, 0], seg: 10 });
    for (const q of SIDES) k.box(0.1, 0.8, 0.36, WOOD_D, { at: [q * 0.62, 0.55, 0], b: 0.03 });
  });
  k.part(2, 1, [0, 0.85, 0], () => k.group({ rot: [0.5, 0, 0] }, () => {
    // A six-sided box full of fire arrows, mouth up.
    k.cyl(0.55, 0.42, 0.95, '#c2382c', { at: [0, 0.12, 0], seg: 6, b: 0.04, grad: [0.7, 1.05] });
    k.cyl(0.58, 0.58, 0.1, GOLD, { at: [0, 0.55, 0], seg: 6 });
    k.cyl(0.49, 0.49, 0.06, '#5a1c18', { at: [0, 0.58, 0], seg: 6 });
    k.cyl(0.49, 0.49, 0.08, GOLD, { at: [0, -0.16, 0], seg: 6 });
    for (let r = 0; r < 3; r++) for (let i = 0; i < (r ? r * 6 : 1); i++) {
      const a = (i / Math.max(1, r * 6)) * Math.PI * 2, R = r * 0.17;
      k.cyl(0.05, 0.05, 0.24, '#ffce54', { at: [Math.sin(a) * R, 0.64, Math.cos(a) * R], seg: 6 });
      k.cyl(0.002, 0.055, 0.15, '#ff5a2e', { at: [Math.sin(a) * R, 0.83, Math.cos(a) * R], seg: 6, emit: 0.7 });
    }
    k.box(0.36, 0.36, 0.03, GOLD, { at: [0, 0.12, 0.46], rot: [-0.14, 0, 0.785], b: 0.02 });
  }));
  crackers(k, [-0.42, 0.34, 0.86], 4, 0.3, 0.055);
  crackers(k, [0.44, 0.34, 0.86], 4, 0.3, 0.055);
};
const drum = (k: Kit): void => {
  plinth(k, 2.1, 0.32);
  k.box(1.5, 0.7, 1.5, '#b5533c', { at: [0, 0.7, 0], b: 0.05, tx: 0.92, tz: 0.92, grad: [0.7, 1.02] });
  corners(0.74, (x, z) => k.cyl(0.085, 0.095, 0.86, '#7a1f1c', { at: [x, 0.74, z], seg: 8 }));
  skirt(k, 1.0, 1.14, 0.74, 0.34, '#8f3a34', '#f0b060', { lift: 0.22 });
  k.box(1.56, 0.1, 1.56, WOOD_L, { at: [0, 1.38, 0], b: 0.03 });
  rail(k, 0.72, 1.42, RED, 0.2, 5);
  // The great drum, tipped toward the viewer.
  for (const q of SIDES) k.box(0.12, 0.85, 0.2, '#7a1f1c', { at: [q * 0.68, 1.8, -0.06], b: 0.03 });
  k.part(1, -1, [0, 1.98, -0.06], () => k.group({ rot: [0.72, 0, 0] }, () => {
    lathe(k, [[0.52, -0.42], [0.62, -0.26], [0.655, 0], [0.62, 0.26], [0.52, 0.42]], '#d8392a', { seg: 20, grad: [0.72, 1.1] });
    k.cyl(0.53, 0.53, 0.03, '#fbeccb', { at: [0, 0.43, 0], seg: 20 });
    k.cyl(0.2, 0.2, 0.036, '#d8392a', { at: [0, 0.433, 0], seg: 16 });
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      k.ball(0.036, GOLD, { at: [Math.sin(a) * 0.56, 0.36, Math.cos(a) * 0.56], seg: 6 });
    }
    for (const q of SIDES) k.ring(0.09, 0.022, GOLD, { at: [q * 0.66, 0, 0], rot: [0, 0, Q], seg: 11 });
  }));
  // Two drummers' arms, without the drummers.
  for (const [i, q] of [[2, 1], [3, -1]] as const) k.part(i, -1, [q * 0.92, 2.25, 0.12], () => {
    k.limb([0, 0, 0], [-q * 0.22, 0.34, 0.24], 0.045, WOOD_D, { seg: 6 });
    k.cyl(0.03, 0.03, 0.6, WOOD_L, { at: [-q * 0.42, 0.42, 0.34], rot: [0.25, 0, q * 1.2], seg: 6 });
    k.ball(0.12, '#ffe6a8', { at: [-q * 0.68, 0.32, 0.42], seg: 9 });
  });
  for (const q of SIDES) k.lantern(0.12, { at: [q * 1.04, 1.12, 1.04], glow: 1.7 });
};

// Lantern House ---------------------------------------------------------------

const EMBER = '#e07a36', EMBER_R = '#ffc878';
/** A six-sided palace lantern with painted paper walls. */
const palace = (k: Kit, y: number, r: number, h: number, emit: number, frame = '#8a2a20'): void => {
  k.cyl(r * 0.94, r * 0.94, h, '#ff9a3a', { at: [0, y + h / 2, 0], seg: 6, emit, grad: [0.86, 1.1], b: 0.01, top: '#ffd06a' });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.box(0.07, h + 0.04, 0.07, frame, { at: [Math.cos(a) * r * 0.97, y + h / 2, Math.sin(a) * r * 0.97], rot: [0, -a, 0], b: 0.015 });
    // A dark cut-paper flower on each side.
    const b = a + Math.PI / 6, d = r * 0.835;
    k.group({ at: [Math.cos(b) * d, y + h / 2, Math.sin(b) * d], rot: [0, Q - b, 0] }, () => {
      for (let p = 0; p < 5; p++) k.ball(h * 0.085, '#c2321f', { at: [Math.sin(p * 1.257) * h * 0.115, Math.cos(p * 1.257) * h * 0.115, 0], s: [1, 1, 0.25], seg: 6, emit: emit * 0.35 });
      k.ball(h * 0.06, '#ffe48a', { s: [1, 1, 0.5], seg: 6, emit });
    });
  }
  for (const q of [0.02, 0.98]) k.cyl(r * 1.02, r * 1.02, 0.07, frame, { at: [0, y + h * q, 0], seg: 6 });
};
const lantern1 = (k: Kit): void => {
  plinth(k, 1.7, 0.16, '#a59a82', '#cfc3a4');
  for (const q of SIDES) k.cyl(0.075, 0.09, 1.95, RED, { at: [q * 0.56, 1.05, 0], seg: 8, grad: [0.75, 1.05] });
  k.box(1.56, 0.12, 0.16, '#8a2a20', { at: [0, 2.0, 0], b: 0.03 });
  for (const q of SIDES) k.ball(0.075, GOLD, { at: [q * 0.8, 2.02, 0], seg: 7 });
  k.hip(1.75, 0.8, 0.34, EMBER, { at: [0, 2.12, 0], len: 1.1, ridge: EMBER_R, lift: 0.14 });
  k.box(1.0, 0.1, 0.1, '#8a2a20', { at: [0, 0.62, 0], b: 0.02 });
  k.part(1, -1, [0, 2.0, 0], () => k.lantern(0.46, { glow: 2.3, color: '#ff5a2a' }));
  for (const q of SIDES) k.part(q > 0 ? 2 : 3, -1, [q * 0.72, 1.95, 0.02], () => k.lantern(0.11, { glow: 1.9, color: '#ff8a3a' }));
};
const lantern2 = (k: Kit): void => {
  plinth(k, 1.86, 0.28);
  k.cyl(0.66, 0.74, 0.5, STONE_L, { at: [0, 0.52, 0], seg: 6, grad: [0.7, 1.02] });
  palace(k, 0.8, 0.64, 0.92, 1.7);
  k.spire(6, 1.06, 0.5, EMBER, { at: [0, 1.76, 0], ridge: EMBER_R, lift: 0.24, turn: 0 });
  k.ball(0.12, GOLD, { at: [0, 2.38, 0], seg: 9, emit: 0.4 });
  k.cyl(0.005, 0.05, 0.26, GOLD, { at: [0, 2.56, 0], seg: 7, emit: 0.4 });
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + Math.PI / 2;
    k.part(1 + i, -1, [Math.cos(a) * 1.02, 1.84, Math.sin(a) * 1.02], () => k.lantern(0.13, { glow: 2, color: '#ff5a2a' }));
  }
};
const lantern3 = (k: Kit): void => {
  plinth(k, 2.0, 0.34);
  k.cyl(0.74, 0.82, 0.4, STONE_L, { at: [0, 0.54, 0], seg: 6, grad: [0.7, 1.02] });
  k.ring(0.75, 0.04, GOLD, { at: [0, 0.74, 0], seg: 6 });
  palace(k, 0.78, 0.7, 0.86, 1.8);
  k.spire(6, 1.14, 0.44, EMBER, { at: [0, 1.68, 0], ridge: EMBER_R, lift: 0.26, turn: 0 });
  palace(k, 1.98, 0.5, 0.68, 1.95);
  k.spire(6, 0.9, 0.52, EMBER, { at: [0, 2.7, 0], ridge: EMBER_R, lift: 0.26, turn: 0 });
  k.ball(0.13, GOLD, { at: [0, 3.34, 0], seg: 9, emit: 0.5 });
  k.cyl(0.005, 0.055, 0.32, GOLD, { at: [0, 3.55, 0], seg: 7, emit: 0.5 });
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047;
    k.part(1 + i, -1, [Math.cos(a) * 1.1, 1.78, Math.sin(a) * 1.1], () => k.lantern(0.125, { glow: 2, color: i % 2 ? '#ffb03a' : '#ff5a2a' }));
  }
};
/** A paper sky lantern: open below, a flame inside. */
const skyLantern = (k: Kit, s = 1): void => {
  k.group({ s }, () => {
    lathe(k, [[0.15, -0.2], [0.21, 0], [0.225, 0.16], [0.17, 0.3], [0.04, 0.35]], '#ff9a4a', { seg: 11, emit: 1.9, top: '#ff5a2e', grad: [1.1, 0.9] });
    k.ring(0.15, 0.014, '#7a4a22', { at: [0, -0.2, 0], seg: 11 });
    k.ball(0.05, '#fff0b0', { at: [0, -0.18, 0], s: [1, 1.4, 1], seg: 6, emit: 3 });
  });
};
const sky = (k: Kit): void => {
  plinth(k, 2.0, 0.34);
  k.box(1.3, 0.9, 1.3, '#f6e2ba', { at: [0, 0.8, 0], b: 0.04, tx: 0.92, tz: 0.92, grad: [0.72, 1.02] });
  corners(0.64, (x, z) => k.cyl(0.08, 0.09, 1.0, '#b5432c', { at: [x, 0.84, z], seg: 8 }));
  for (let s = 0; s < 4; s++) glassWindow(k, [Math.sin(s * Q) * 0.64, 0.84, Math.cos(s * Q) * 0.64], 0.5, 0.42, s * Q, 1.6);
  skirt(k, 1.22, 1.16, 0.72, 0.4, EMBER, EMBER_R, { lift: 0.28 });
  k.box(1.5, 0.1, 1.5, WOOD_L, { at: [0, 1.64, 0], b: 0.03 });
  rail(k, 0.69, 1.68, '#b5432c', 0.22, 5);
  k.cyl(0.24, 0.3, 0.2, '#b98a34', { at: [0, 1.78, 0], seg: 12 });
  k.ball(0.17, '#ffb03a', { at: [0, 1.94, 0], s: [1, 1.2, 1], seg: 9, emit: 2.6 });
  // Lanterns waiting to go up.
  const spots: V3[] = [[-0.5, 2.5, 0.3], [0.5, 2.75, 0.2], [0.05, 3.15, -0.35], [-0.35, 3.45, -0.1]];
  spots.forEach((s, i) => {
    k.part(1 + i, -1, s, () => {
      skyLantern(k, 0.95 + 0.15 * hash(i, 3));
      k.cyl(0.006, 0.006, s[1] - 1.95, '#7a4a22', { at: [0, -(s[1] - 1.95) / 2 - 0.2, 0], seg: 3 });
    });
  });
};
const mirror = (k: Kit): void => {
  const br = '#d99a3a', brL = '#ffd98a';
  plinth(k, 1.96, 0.32);
  k.cyl(0.78, 0.86, 0.34, '#f6e2ba', { at: [0, 0.5, 0], seg: 8 });
  k.spire(8, 1.1, 0.34, EMBER, { at: [0, 0.68, 0], ridge: EMBER_R, lift: 0.18, tiles: 5 });
  k.cyl(0.42, 0.56, 0.72, '#b5432c', { at: [0, 1.25, 0], seg: 8 });
  for (let i = 0; i < 8; i++) k.box(0.12, 0.42, 0.03, GLOW, { at: [Math.sin(i * 0.785) * 0.475, 1.25, Math.cos(i * 0.785) * 0.475], rot: [-0.14, i * 0.785, 0], b: 0.01, emit: 1.5 });
  k.cyl(0.58, 0.5, 0.12, br, { at: [0, 1.66, 0], seg: 14 });
  k.part(1, -1, [0, 1.72, 0], () => {
    k.cyl(0.16, 0.24, 0.3, br, { at: [0, 0.12, 0], seg: 10 });
    for (const q of SIDES) k.tube([[q * 0.12, 0.2, 0], [q * 0.55, 0.3, 0], [q * 0.8, 0.72, 0], [q * 0.76, 1.05, 0]], 0.075, 0.05, br, { seg: 7 });
  });
  k.part(2, 1, [0, 1.02, 0], () => {
    k.group({ rot: [Q, 0, 0] }, () => {
      k.cyl(0.74, 0.74, 0.12, br, { seg: 24 });
      k.ring(0.72, 0.075, brL, { seg: 28 });
      k.cyl(0.6, 0.6, 0.14, '#fff6d8', { seg: 24, emit: 1.6 });
      for (let i = 0; i < 8; i++) k.ball(0.055, '#e0452f', { at: [Math.sin(i * 0.785) * 0.73, 0.06, Math.cos(i * 0.785) * 0.73], seg: 7, emit: 0.7 });
    });
    k.ball(0.09, brL, { at: [0, 0.84, 0], seg: 8 });
    for (const q of SIDES) k.tube([[q * 0.08, 0.8, 0], [q * 0.3, 1.0, 0], [q * 0.44, 0.9, 0]], 0.04, 0.01, brL, { seg: 6 });
  });
};

// Movement --------------------------------------------------------------------

const none = (): void => undefined;
const swing = (n: number, amp = 0.07) => (p: Pose, j: Job): void => {
  for (let i = 1; i <= n; i++) {
    p.rz[i] = Math.sin(j.t * 1.5 + i * 1.3 + j.id) * amp;
    p.rx[i] = Math.sin(j.t * 1.1 + i * 2.1) * amp * 0.6;
  }
};
const orbit = (r: number, bob: number) => (p: Pose, j: Job): void => {
  const kick = j.since < 0.5 ? 1 - j.since / 0.5 : 0;
  p.ry[1] = j.t * r + kick * kick * 1.1;
  p.y[1] = Math.sin(j.t * 1.4) * bob;
  p.y[2] = Math.sin(j.t * 1.8 + 1) * bob * 1.2;
  p.ry[2] = -j.t * 0.8;
  p.rx[2] = 0;
  p.s[2] = 1 + kick * 0.4;
};
const recoil = (p: Pose, j: Job): void => {
  const u = j.since, kick = u < 0.6 ? Math.exp(-u * 7) : 0;
  p.ry[1] = j.aim;
  p.y[1] = -kick * 0.12;
  p.z[1] = -Math.cos(j.aim) * kick * 0.16;
  p.x[1] = -Math.sin(j.aim) * kick * 0.16;
  p.s[1] = 1 + kick * 0.12;
};

export const TOWER_MODELS: Record<TowerId, readonly [TowerModel, TowerModel, TowerModel]> = {
  archer: [
    { build: archer1, tall: 2.7, pose: (p, j) => aimBow(p, 1, j, 0) },
    { build: archer2, tall: 3.0, pose: (p, j) => { aimBow(p, 1, j, 0); aimBow(p, 3, j, 0.1); } },
    { build: archer3, tall: 3.6, pose: (p, j) => { aimBow(p, 1, j, 0); aimBow(p, 3, j, 0.1); }, lamps: [[0, 1.7, 1.2, 1.7, 0.5]] },
  ],
  guard: [
    { build: guard1, tall: 1.8, pose: none },
    { build: guard2, tall: 2.2, pose: none, lamps: [[0, 1.1, 1, 1.6, 0.5]] },
    { build: guard3, tall: 3.0, pose: none, lamps: [[0, 1.2, 1.1, 2, 0.6]] },
  ],
  shrine: [
    { build: shrine1, tall: 1.9, pose: orbit(0.5, 0.05), lamps: [[0, 1.4, 0, 1.6, 0.35]] },
    { build: shrine2, tall: 2.3, pose: orbit(0.55, 0.05), lamps: [[0, 1.8, 0, 1.8, 0.4]] },
    {
      build: shrine3, tall: 2.9, lamps: [[0, 2.2, 0, 2, 0.45]],
      pose: (p, j) => {
        orbit(0.6, 0.05)(p, j);
        p.ry[2] = Math.sin(j.t * 0.6) * 0.3;
      },
    },
  ],
  cracker: [
    { build: cracker1, tall: 1.6, pose: recoil },
    { build: cracker2, tall: 1.9, pose: recoil, lamps: [[-0.4, 0.7, 0.2, 1.3, 0.3]] },
    { build: cracker3, tall: 2.3, pose: recoil, lamps: [[0, 0.8, 0.3, 1.6, 0.35]] },
  ],
  lantern: [
    { build: lantern1, tall: 2.6, pose: swing(3, 0.05) },
    { build: lantern2, tall: 2.8, pose: swing(3) },
    { build: lantern3, tall: 3.8, pose: swing(6) },
  ],
};

export const MASTERY_MODELS: Record<MasteryId, TowerModel> = {
  repeater: {
    build: repeater, tall: 3.0, lamps: [[0, 1.8, 0, 1.4, 0.25]],
    pose: (p, j) => {
      const kick = j.since < 0.2 ? 1 - j.since / 0.2 : 0;
      p.ry[1] = j.aim;
      p.z[1] = -Math.cos(j.aim) * kick * 0.06;
      p.x[1] = -Math.sin(j.aim) * kick * 0.06;
      p.z[2] = 0.2 - (1 - kick) * 0.22;
    },
  },
  moonbow: {
    build: moonbow, tall: 4.4, lamps: [[0, 3.4, 0, 2, 0.3]],
    pose: (p, j) => {
      aimBow(p, 1, j, 0);
      p.ry[5] = j.aim * 0.4;
      p.y[5] = Math.sin(j.t * 0.9) * 0.03;
      p.rz[5] = Math.sin(j.t * 0.35) * 0.12;
    },
  },
  monks: { build: monks, tall: 3.2, lamps: [[0, 0.8, 0.9, 1.8, 0.5]], pose: (p, j) => { p.rz[1] = Math.sin(j.t * 1.3) * 0.12; } },
  clay: { build: clay, tall: 1.9, lamps: [[0, 0.4, 1, 1.4, 0.4]], pose: none },
  thunder: {
    build: thunder, tall: 3.8, lamps: [[0, 3, 0, 2.2, 0.35]],
    pose: (p, j) => {
      const kick = j.since < 0.35 ? 1 - j.since / 0.35 : 0;
      p.rz[1] = j.t * 0.7;
      p.y[1] = Math.sin(j.t * 1.3) * 0.05;
      p.s[1] = 1 + kick * 0.12;
      p.s[2] = 0.9 + 0.1 * Math.sin(j.t * 17) + kick * 0.8;
      p.y[2] = p.y[1]!;
    },
  },
  pagoda: {
    build: pagoda, tall: 5.3, lamps: [[0, 2, 0.6, 2.2, 0.5]],
    pose: (p, j) => {
      const gone = j.since < 0.62 ? 0.001 : Math.min(1, (j.since - 0.62) * 2);
      p.s[1] = Math.max(0.001, gone);
      p.y[1] = Math.sin(j.t * 1.5) * 0.08;
      p.ry[1] = j.t * 0.9;
      p.ry[2] = -j.t * 0.4;
      p.y[2] = Math.sin(j.t * 0.9) * 0.12;
    },
  },
  hive: {
    build: hive, tall: 2.4, lamps: [[0, 1.4, 0, 1.4, 0.25]],
    pose: (p, j) => {
      const kick = j.since < 0.5 ? Math.exp(-j.since * 6) : 0;
      p.ry[1] = j.aim;
      p.rx[2] = -kick * 0.22 + Math.sin(j.t * 1.2) * 0.02;
      p.y[2] = -kick * 0.08;
    },
  },
  drum: {
    build: drum, tall: 2.9, lamps: [[0, 1.2, 1.1, 1.8, 0.5]],
    pose: (p, j) => {
      const u = Math.min(1, j.since / 0.7), hit = blow(u < 1 ? 0.35 + u * 0.65 : -1, 0, 0.75, -0.42);
      const both = j.beat % 4 === 0;
      p.rx[2] = both || j.beat % 2 ? -hit : Math.sin(j.t * 2) * 0.04;
      p.rx[3] = both || !(j.beat % 2) ? -hit : Math.sin(j.t * 2 + 1) * 0.04;
      const k = Math.exp(-j.since * 9) * Math.cos(j.since * 60);
      p.s[1] = 1 + k * 0.05;
    },
  },
  sky: {
    build: sky, tall: 3.9,
    pose: (p, j) => {
      for (let i = 1; i <= 4; i++) {
        p.y[i] = Math.sin(j.t * 1.1 + i * 1.7) * 0.07;
        p.rx[i] = Math.sin(j.t * 0.9 + i) * 0.05;
        p.rz[i] = Math.sin(j.t * 0.8 + i * 2) * 0.06;
      }
      // One leaves with every shot and a new one grows.
      const w = 1 + (j.beat % 4);
      p.s[w] = Math.max(0.001, Math.min(1, j.since * 0.9));
    },
  },
  mirror: {
    build: mirror, tall: 3.8,
    pose: (p, j) => {
      p.ry[1] = j.aim;
      p.rx[2] = 0.32 + Math.sin(j.t * 0.9) * 0.02;
      p.s[2] = 1 + j.heat * 0.04 * Math.sin(j.t * 30);
    },
  },
};
