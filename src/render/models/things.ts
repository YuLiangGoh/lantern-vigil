import type { ShotKind } from '../../sim/types.ts';
import type { Kit } from '../kit.ts';
import { lathe, SIDES } from './kin.ts';

const Q = Math.PI / 2;
const STONE = '#b7ae9c', WOOD_D = '#5e3822', RED = '#cf3b2b', GOLD = '#f0b848', STEEL = '#dfe8f0';

const shaft = (k: Kit, len: number, r: number, wood: string, tip: string, feather: string, glow = 0): void => {
  k.cyl(r, r, len, wood, { at: [0, 0, 0], rot: [Q, 0, 0], seg: 5, emit: glow });
  k.cyl(0.001, r * 3, r * 9, tip, { at: [0, 0, len / 2 + r * 4], rot: [Q, 0, 0], seg: 5, emit: glow });
  for (let i = 0; i < 3; i++) k.box(r * 5, 0.008, len * 0.22, feather, { at: [0, 0, -len * 0.42], rot: [0, 0, (i * Math.PI) / 3], b: 0.002, emit: glow });
};

/** Everything that flies, pointing along +z. */
export const SHOTS: Record<ShotKind, (k: Kit) => void> = {
  arrow: (k) => shaft(k, 0.62, 0.016, '#d8b070', STEEL, '#ffffff'),
  bolt: (k) => shaft(k, 0.56, 0.021, '#c08a50', STEEL, '#e8543a'),
  moon: (k) => shaft(k, 0.95, 0.026, '#dcecff', '#ffffff', '#a8d0ff', 2.4),
  sun: (k) => shaft(k, 1.25, 0.045, '#ffd45a', '#fff2b0', '#ff9a2e', 3),
  charm: (k) => {
    k.box(0.17, 0.4, 0.014, '#ffe07a', { rot: [Q, 0, 0], b: 0.004, emit: 1.3 });
    k.box(0.03, 0.27, 0.02, '#e0352a', { rot: [Q, 0, 0], b: 0.004, emit: 0.7 });
    for (const z of [-0.09, 0, 0.09]) k.box(0.1, 0.02, 0.025, '#e0352a', { at: [0, 0, z], b: 0.004, emit: 0.7 });
  },
  seal: (k) => {
    k.box(1.0, 0.5, 1.0, '#d8352a', { b: 0.07, emit: 0.5 });
    k.box(1.08, 0.11, 1.08, GOLD, { at: [0, 0.26, 0], b: 0.03, emit: 0.5 });
    k.ball(0.27, GOLD, { at: [0, 0.48, 0], seg: 10, emit: 0.5 });
    k.box(0.72, 0.03, 0.72, '#ffe48a', { at: [0, -0.26, 0], b: 0.01, emit: 2.2 });
  },
  cracker: (k) => {
    k.group({ rot: [Q, 0, 0] }, () => {
      k.cyl(0.13, 0.13, 0.46, '#ee3a2a', { seg: 10, emit: 0.25 });
      for (const q of SIDES) k.cyl(0.136, 0.136, 0.07, GOLD, { at: [0, q * 0.18, 0], seg: 10 });
      k.cyl(0.012, 0.012, 0.14, '#f6ead0', { at: [0, -0.29, 0], seg: 4 });
      k.ball(0.05, '#ffe48a', { at: [0, -0.37, 0], seg: 6, emit: 4 });
    });
  },
  rocket: (k) => {
    k.cyl(0.016, 0.016, 0.72, '#c08a50', { rot: [Q, 0, 0], seg: 4 });
    k.cyl(0.058, 0.058, 0.26, '#ee3a2a', { at: [0, 0.05, 0.16], rot: [Q, 0, 0], seg: 8 });
    k.cyl(0.002, 0.062, 0.12, GOLD, { at: [0, 0.05, 0.35], rot: [Q, 0, 0], seg: 8 });
    k.ball(0.05, '#ffd060', { at: [0, 0.05, 0.0], s: [1, 1, 1.8], seg: 6, emit: 4 });
  },
  crow: (k) => {
    k.ball(0.2, '#3a2430', { s: [0.9, 0.8, 1.7], seg: 10 });
    k.ball(0.13, '#3a2430', { at: [0, 0.09, 0.34], seg: 9 });
    k.cyl(0.002, 0.05, 0.18, GOLD, { at: [0, 0.07, 0.5], rot: [Q, 0, 0], seg: 6 });
    for (const q of SIDES) {
      k.ball(0.03, '#ffe04a', { at: [q * 0.08, 0.13, 0.42], seg: 5, emit: 3 });
      k.sheet(5, 2, (u, v) => [q * u * 0.75, 0.05 + Math.sin(u * 2.6) * 0.14, 0.14 - v * 0.36 - u * 0.12], '#8a2a24', {});
      k.cyl(0.045, 0.045, 0.34, '#ee3a2a', { at: [q * 0.2, -0.08, -0.06], rot: [Q, 0, 0], seg: 7 });
      k.ball(0.06, '#ffc040', { at: [q * 0.2, -0.08, -0.28], s: [1, 1, 1.8], seg: 6, emit: 4 });
    }
  },
  sky: (k) => {
    lathe(k, [[0.15, -0.2], [0.21, 0], [0.225, 0.16], [0.17, 0.3], [0.04, 0.35]], '#ff9a4a', { seg: 11, emit: 2.1, top: '#ff5a2e', grad: [1.1, 0.9] });
    k.ball(0.05, '#fff0b0', { at: [0, -0.18, 0], s: [1, 1.4, 1], seg: 6, emit: 4 });
  },
  moth: (k) => {
    k.ball(0.075, '#ffd45a', { s: [0.8, 0.8, 1.6], seg: 7, emit: 3 });
    for (const q of SIDES) k.sheet(3, 2, (u, v) => [q * u * 0.24, u * 0.13, 0.08 - v * 0.2 * (1 - u * 0.4)], '#ff7a2e', { emit: 2.4 });
  },
  pill: (k) => { k.ball(0.11, '#bff5d8', { seg: 9, emit: 2 }); },
  mooncake: (k) => {
    k.cyl(0.26, 0.26, 0.17, '#d8903a', { seg: 14, b: 0.04, emit: 0.4 });
    for (let i = 0; i < 12; i++) k.ball(0.055, '#e8a84e', { at: [Math.sin(i * 0.5236) * 0.25, 0, Math.cos(i * 0.5236) * 0.25], s: [1, 1.4, 1], seg: 6, emit: 0.4 });
    k.ring(0.13, 0.022, '#fff0b8', { at: [0, 0.085, 0], seg: 14, emit: 1.6 });
  },
  sword: (k) => {
    k.slab([[-0.3, -0.045], [0.42, -0.034], [0.58, 0], [0.42, 0.034], [-0.3, 0.045]], 0.02, '#e6f4ff', { rot: [Q, 0, Q], emit: 2 });
    k.box(0.17, 0.035, 0.035, GOLD, { at: [0, 0, -0.32], b: 0.01, emit: 0.4 });
    k.cyl(0.02, 0.02, 0.15, '#3a5a8c', { at: [0, 0, -0.4], rot: [Q, 0, 0], seg: 5 });
  },
  hex: (k) => { k.ball(0.13, '#c07aff', { seg: 9, emit: 2.4 }); k.ball(0.07, '#ffffff', { seg: 7, emit: 3 }); },
  ice: (k) => { for (let i = 0; i < 3; i++) k.cyl(0.002, 0.06, 0.34, '#c8f4ff', { at: [(i - 1) * 0.07, 0, i === 1 ? 0.08 : 0], rot: [Q, 0, (i - 1) * 0.2], seg: 5, emit: 1.6 }); },
  oil: (k) => { k.ball(0.15, '#e8442a', { seg: 9, emit: 1.2 }); k.ball(0.09, '#ffb040', { at: [0, 0.05, -0.12], seg: 7, emit: 1.6 }); },
};

/** A lantern post, lit or cold. Part 1 is the lantern, hanging from the arm. */
export const post = (lit: boolean) => (k: Kit): void => {
  k.cyl(0.24, 0.3, 0.16, STONE, { at: [0, 0.06, 0], seg: 10, b: 0.04 });
  k.cyl(0.05, 0.07, 1.75, WOOD_D, { at: [0, 0.98, 0], seg: 7, grad: [0.75, 1.1] });
  k.box(0.62, 0.07, 0.08, WOOD_D, { at: [0.2, 1.78, 0], b: 0.02 });
  k.tube([[0.02, 1.42, 0], [0.16, 1.66, 0], [0.34, 1.75, 0]], 0.022, 0.018, WOOD_D, { seg: 5 });
  k.cyl(0.004, 0.09, 0.14, RED, { at: [0, 1.92, 0], seg: 7 });
  k.part(1, -1, [0.42, 1.74, 0], () => {
    if (lit) k.lantern(0.23, { glow: 2.5, color: '#ff6a30' });
    else k.lantern(0.23, { glow: 0, color: '#8a5a5a' });
  });
};

/** An empty building plot. Part 1 is the little sign. */
export const plot = (k: Kit): void => {
  k.cyl(0.98, 1.04, 0.1, '#b9a47c', { at: [0, 0.0, 0], seg: 20, b: 0.03, grad: [0.8, 1.02] });
  k.cyl(0.82, 0.84, 0.05, '#cdbb92', { at: [0, 0.055, 0], seg: 20 });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.2;
    k.blob(0.13, '#c9c0ae', { at: [Math.sin(a) * 0.98, 0.05, Math.cos(a) * 0.98], s: [1.2, 0.75, 0.9], rot: [0, a, 0], rough: 0.3, seed: i, seg: 7, flat: true });
  }
  k.part(1, -1, [0.0, 0.06, 0], () => {
    k.cyl(0.032, 0.036, 0.62, WOOD_D, { at: [0, 0.3, 0], seg: 6 });
    k.box(0.46, 0.3, 0.05, '#d8a868', { at: [0, 0.56, 0.03], b: 0.02 });
    k.box(0.5, 0.05, 0.07, WOOD_D, { at: [0, 0.73, 0.03], b: 0.015 });
    // A hammer.
    k.cyl(0.018, 0.018, 0.22, '#7a3a22', { at: [0, 0.54, 0.065], rot: [0, 0, 0.7], seg: 5 });
    k.box(0.12, 0.065, 0.05, '#4d4a52', { at: [-0.07, 0.625, 0.07], rot: [0, 0, 0.7], b: 0.012 });
  });
};

/** The rally flag of a Guard Hall. */
export const banner = (k: Kit): void => {
  k.cyl(0.02, 0.028, 1.25, WOOD_D, { at: [0, 0.62, 0], seg: 6 });
  k.ball(0.055, GOLD, { at: [0, 1.28, 0], seg: 7 });
  k.sheet(5, 3, (u, v) => [0.02 + u * 0.5, 1.2 - v * 0.42 - u * 0.1 * (1 - v * 2), Math.sin(u * 5) * 0.04], '#e8432f', { sway: 0.1, emit: 0.3 });
  k.ball(0.075, '#ffe08a', { at: [0.2, 0.98, 0.035], s: [1, 1, 0.3], seg: 9, emit: 0.4, sway: 0.05 });
};

/** Dancing lion: the head runs in front, body pieces follow. Bigger than life. */
export const danceHead = (k: Kit): void => {
  lionHead(k);
  for (const q of SIDES) k.part(q > 0 ? 2 : 3, -1, [q * 0.16, 0.36, 0], () => {
    k.limb([0, 0, 0], [0, -0.26, 0], 0.09, '#f2b233', { r2: 0.085, seg: 8 });
    for (const y of [-0.12, -0.22, -0.3]) k.ring(0.085, 0.036, y === -0.22 ? '#e0412f' : '#fff4e0', { at: [0, y, 0], seg: 10 });
    k.box(0.16, 0.09, 0.27, '#d8402c', { at: [0, -0.32, 0.06], b: 0.035 });
  });
};
/** The head alone: part 0 is the mask, part 1 the jaw. */
export const lionHead = (k: Kit): void => {
  k.part(0, -1, [0, 0.72, 0], () => {
    k.ball(0.5, '#e8432f', { at: [0, 0.16, 0], s: [1.12, 0.9, 1], seg: 18, grad: [0.85, 1.12], emit: 0.12 });
    k.ball(0.29, '#ffc53a', { at: [0, 0.34, 0.27], s: [1.25, 0.75, 0.9], seg: 13, emit: 0.15 });
    k.cyl(0.04, 0.12, 0.28, '#fff4e0', { at: [0, 0.63, 0.07], rot: [-0.25, 0, 0], seg: 9 });
    k.cyl(0.13, 0.13, 0.04, '#dff2ff', { at: [0, 0.42, 0.45], rot: [1.15, 0, 0], seg: 14, emit: 1.0 });
    for (const q of SIDES) {
      k.ball(0.165, '#fffaf0', { at: [q * 0.28, 0.3, 0.4], s: [1, 1.05, 0.7], seg: 12, emit: 0.6 });
      k.ball(0.08, '#241a20', { at: [q * 0.27, 0.29, 0.515], s: [1, 1.1, 0.5], seg: 8 });
      k.ball(0.03, '#ffffff', { at: [q * 0.24, 0.33, 0.55], seg: 5, emit: 2 });
      for (let i = 0; i < 7; i++) k.ball(0.07, i % 2 ? '#fff4e0' : '#ffd45a', { at: [q * (0.12 + i * 0.06), 0.48 + Math.sin(i * 0.55) * 0.07, 0.43 - i * 0.05], seg: 7 });
      k.ball(0.15, '#e8432f', { at: [q * 0.58, 0.46, -0.02], s: [0.6, 1.1, 0.8], rot: [0, 0, -q * 0.6], seg: 9 });
      k.ball(0.08, '#ffd45a', { at: [q * 0.61, 0.46, 0.06], s: [0.6, 1, 0.8], seg: 8 });
      k.ball(0.11, '#ffd45a', { at: [q * 0.41, 0.0, 0.32], seg: 9, emit: 0.3 });
    }
    k.ball(0.13, '#ffd45a', { at: [0, 0.16, 0.52], s: [1.2, 0.85, 0.8], seg: 10 });
    for (let i = 0; i < 17; i++) {
      const a = -2.6 + (i / 16) * 5.2;
      k.ball(0.105, i % 2 ? '#fff4e0' : '#ffd45a', { at: [Math.sin(a) * 0.52, 0.12 + Math.cos(a) * 0.43, -0.18], seg: 8, sway: 0.02 });
    }
    k.box(0.64, 0.1, 0.34, '#c2382c', { at: [0, 0.0, 0.32], b: 0.04 });
  });
  k.part(1, 0, [0, -0.08, 0.1], () => {
    k.box(0.58, 0.09, 0.4, '#ffc53a', { at: [0, -0.02, 0.22], b: 0.04 });
    k.box(0.46, 0.05, 0.3, '#8a1f22', { at: [0, 0.035, 0.22], b: 0.02 });
    for (let i = -4; i <= 4; i++) k.ball(0.062, '#fff4e0', { at: [i * 0.068, -0.09, 0.38 - Math.abs(i) * 0.014], s: [1, 1.6, 0.8], seg: 6, sway: 0.03 });
  });
};
export const danceBody = (tail: boolean) => (k: Kit): void => {
  for (const q of SIDES) k.part(q > 0 ? 2 : 3, -1, [q * 0.17, 0.36, 0], () => {
    if (tail) return;
    k.limb([0, 0, 0], [0, -0.26, 0], 0.085, '#f2b233', { r2: 0.08, seg: 7 });
    k.ring(0.085, 0.034, '#fff4e0', { at: [0, -0.2, 0], seg: 9 });
    k.box(0.15, 0.09, 0.25, '#d8402c', { at: [0, -0.32, 0.05], b: 0.03 });
  });
  k.part(0, -1, [0, 0.66, 0], () => {
    const r = tail ? 0.27 : 0.36;
    k.ball(r, '#e8432f', { s: [1.1, 0.72, 1.15], seg: 13, grad: [0.75, 1.12], emit: 0.1 });
    k.ball(r * 0.6, '#ffc53a', { at: [0, r * 0.42, 0], s: [0.8, 0.5, 1.4], seg: 9, emit: 0.15 });
    for (let i = 0; i < 9; i++) {
      const a = -1.9 + (i / 8) * 3.8;
      k.ball(0.075, i % 2 ? '#fff4e0' : '#ffd45a', { at: [Math.sin(a) * r * 1.12, Math.cos(a) * r * 0.74, -r * 0.7], seg: 7, sway: 0.02 });
    }
    if (tail) k.tube([[0, 0.1, -0.25], [0, 0.4, -0.5], [0, 0.66, -0.52]], 0.1, 0.16, '#fff4e0', { seg: 8, sway: 0.06 });
  });
};

/** Mei's dragon of fire. */
export const dragonHead = (k: Kit): void => {
  const c = '#ff7a2a', y = '#ffd45a';
  k.part(0, -1, [0, 0, 0], () => {
    k.ball(0.4, c, { s: [0.95, 0.8, 1.15], seg: 13, emit: 1.7 });
    k.box(0.44, 0.22, 0.5, c, { at: [0, -0.02, 0.46], b: 0.09, emit: 1.7 });
    k.ball(0.12, y, { at: [0, 0.12, 0.68], s: [1.3, 0.8, 0.8], seg: 8, emit: 2.4 });
    for (const q of SIDES) {
      k.ball(0.1, '#fffbe0', { at: [q * 0.22, 0.2, 0.34], seg: 8, emit: 3.4 });
      k.tube([[q * 0.14, 0.26, 0.02], [q * 0.28, 0.6, -0.22], [q * 0.24, 0.8, -0.5]], 0.07, 0.015, y, { seg: 6, emit: 2.4 });
      k.tube([[q * 0.2, 0.04, 0.68], [q * 0.5, 0.2, 0.62], [q * 0.72, 0.06, 0.26]], 0.03, 0.008, y, { seg: 5, emit: 2.4 });
      for (let i = 0; i < 4; i++) k.cyl(0.004, 0.1, 0.42, y, { at: [q * 0.3, 0.12 - i * 0.12, -0.24], rot: [-1.5, 0, -q * (0.5 + i * 0.25)], seg: 5, emit: 2 });
    }
  });
};
export const dragonBody = (k: Kit): void => {
  k.ball(0.32, '#ff7a2a', { s: [0.95, 0.9, 1.25], seg: 11, emit: 1.6 });
  k.ball(0.24, '#ffc850', { at: [0, -0.1, 0], s: [0.9, 0.8, 1.2], seg: 9, emit: 2 });
  k.cyl(0.004, 0.1, 0.36, '#ffe48a', { at: [0, 0.4, -0.05], rot: [-0.6, 0, 0], s: [0.5, 1, 1], seg: 6, emit: 2.2 });
};

/** Zhong Kui's gate: a stone arch with cold fire in it. */
export const ghostGate = (k: Kit): void => {
  for (const q of SIDES) {
    k.box(0.44, 2.3, 0.5, '#5a6478', { at: [q * 1.05, 1.1, 0], b: 0.07, tx: 0.86, tz: 0.86 });
    k.box(0.6, 0.26, 0.66, '#444c5e', { at: [q * 1.05, 0.1, 0], b: 0.05 });
    k.ball(0.2, '#7dffd0', { at: [q * 1.05, 2.5, 0], s: [0.8, 1.4, 0.8], seg: 8, emit: 2.6 });
  }
  k.box(2.9, 0.34, 0.6, '#5a6478', { at: [0, 2.16, 0], b: 0.07 });
  k.hip(3.3, 1.2, 0.5, '#3c4a6a', { at: [0, 2.32, 0], len: 2.0, ridge: '#8fa4c8', lift: 0.3 });
  k.box(1.66, 1.9, 0.06, '#3affc0', { at: [0, 1.0, 0], b: 0.02, emit: 0.9 });
  k.box(0.72, 0.36, 0.1, '#1c2436', { at: [0, 2.18, 0.3], b: 0.03 });
  for (const q of SIDES) k.box(0.2, 0.2, 0.03, '#7dffd0', { at: [q * 0.17, 2.18, 0.355], b: 0.03, emit: 1.6 });
};

/** The one who ends every night. */
export const rooster = (k: Kit): void => {
  for (const q of SIDES) k.part(q > 0 ? 4 : 5, -1, [q * 0.1, 0.26, 0], () => {
    k.cyl(0.025, 0.03, 0.26, '#f0a830', { at: [0, -0.12, 0], seg: 6 });
    for (let j = -1; j <= 1; j++) k.cyl(0.004, 0.024, 0.15, '#f0a830', { at: [j * 0.04, -0.24, 0.07], rot: [Q, j * 0.4, 0], seg: 5 });
  });
  k.part(0, -1, [0, 0.45, 0], () => {
    k.ball(0.28, '#e8742c', { s: [0.9, 0.9, 1.2], seg: 14, grad: [0.8, 1.1] });
    k.ball(0.22, '#8a2f24', { at: [0, 0.02, 0.12], s: [0.95, 0.95, 1], seg: 11 });
    for (const q of SIDES) k.ball(0.19, '#b8431f', { at: [q * 0.2, 0.03, -0.04], s: [0.45, 0.8, 1.3], rot: [0.3, 0, 0], seg: 10 });
    const tones = ['#1f6a5a', '#2b8a74', '#184a58', '#3aa88a', '#1f5f78'];
    for (let i = 0; i < 7; i++) {
      const a = (i - 3) * 0.2;
      k.tube([[a * 0.2, 0.08, -0.22], [a * 0.55, 0.5, -0.42], [a * 0.95, 0.68, -0.68], [a * 1.15, 0.5, -0.92]], 0, 0, tones[i % 5]!, { r: (t) => 0.02 + 0.055 * Math.sin(Math.min(1, t + 0.15) * 2.8), seg: 6, sway: 0.05 });
    }
  });
  k.part(1, 0, [0, 0.16, 0.2], () => {
    k.tube([[0, 0, 0], [0, 0.18, 0.08], [0, 0.36, 0.1]], 0.15, 0.1, '#f0a03a', { seg: 9 });
    k.ball(0.125, '#f6b04a', { at: [0, 0.42, 0.12], seg: 10 });
    k.cyl(0.003, 0.045, 0.15, '#ffd060', { at: [0, 0.4, 0.28], rot: [Q + 0.1, 0, 0], seg: 6 });
    for (let i = 0; i < 4; i++) k.ball(0.06 - i * 0.004, '#e8302a', { at: [0, 0.56 + (i === 1 ? 0.03 : 0), 0.19 - i * 0.065], s: [0.45, 1.4, 1], seg: 7 });
    k.ball(0.05, '#e8302a', { at: [0, 0.3, 0.23], s: [0.5, 1.5, 0.8], seg: 7 });
    for (const q of SIDES) k.ball(0.022, '#2a1a1c', { at: [q * 0.085, 0.45, 0.2], seg: 6 });
  });
  for (const q of SIDES) k.part(q > 0 ? 2 : 3, 0, [q * 0.24, 0.1, 0.05], () => k.ball(0.1, '#b8431f', { at: [q * 0.03, -0.08, -0.1], s: [0.35, 1, 2], seg: 8 }));
};
