import { clamp01, lerp } from '../../core/math.ts';
import type { Pose } from '../crowd.ts';
import type { Kit, Opt, V3 } from '../kit.ts';

/** What a figure is doing, as far as the picture cares. */
export interface Act {
  /** Seconds since it appeared, for breathing and flapping. */
  t: number;
  /** Radians of stride. Grows with the distance walked, so feet don't slide. */
  walk: number;
  /** 0 standing, 1 full stride. */
  go: number;
  /** Progress of a blow, 0..1. Below 0 when there is none. */
  hit: number;
  /** Progress of a spell or a throw, 0..1. Below 0 when there is none. */
  cast: number;
  /** 0..1, how much it is in a fight. */
  fight: number;
  /** Where a hopper is in its jump: 0..1 in the air, below 0 on the ground. */
  hop: number;
  /** Cracked, charging, enraged: means something different to everyone. */
  n: number;
  id: number;
}
export const still = (): Act => ({ t: 0, walk: 0, go: 0, hit: -1, cast: -1, fight: 0, hop: -1, n: 0, id: 0 });

export interface Model {
  build: (k: Kit) => void;
  pose: (p: Pose, a: Act) => void;
  /** World size of one model unit. */
  size: number;
  /** Height in world units, for bars and hits. */
  tall: number;
  /** Shadow blob radius on the ground. */
  foot: number;
}

export const SIDES = [1, -1] as const;

/** A smooth turned shape from [radius, height] pairs, bottom to top. */
export const lathe = (k: Kit, pts: readonly (readonly [number, number])[], color: string, o: Opt = {}): Kit => {
  const n = pts.length;
  return k.spin(pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)]!, b = pts[Math.min(n - 1, i + 1)]!;
    const dr = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dr, dy) || 1;
    return [p[0], p[1], dy / l, -dr / l] as const;
  }), color, { seg: 12, ...o });
};

/** Two eyes that shine at night. */
export const eyes = (k: Kit, x: number, y: number, z: number, r: number, color: string, emit = 1.2, s: V3 = [1, 1, 0.6]): void => {
  for (const q of SIDES) k.ball(r, color, { at: [q * x, y, z], s, seg: 7, emit, grad: [1, 1] });
};

/** Legs are parts 4 and 5. They hang from the root, so a bobbing body doesn't lift the feet. */
export const legs = (k: Kit, x: number, h: number, r: number, cloth: string, shoe: string, foot = 1): void => {
  SIDES.forEach((q, i) => k.part(4 + i, -1, [q * x, h, 0], () => {
    k.limb([0, 0, 0], [0, -h + r * 0.9, 0], r * 1.08, cloth, { r2: r * 0.9, seg: 8 });
    k.box(r * 2.1 * foot, r * 1.3, r * 3.3 * foot, shoe, { at: [0, -h + r * 0.62, r * 0.7], b: r * 0.45 });
  }));
};

/** An arm hanging from the shoulder. The hand is at [0, -len, 0.03]; `hold` draws what it carries. */
export const arm = (k: Kit, i: number, parent: number, at: V3, len: number, r: number, sleeve: string, skin: string, hold?: () => void): void => {
  k.part(i, parent, at, () => {
    k.limb([0, 0.01, 0], [0, -len * 0.6, 0.015], r * 1.15, sleeve, { r2: r * 1.42, seg: 8 });
    k.limb([0, -len * 0.62, 0.015], [0, -len, 0.03], r * 0.9, skin, { r2: r * 1.12, seg: 7 });
    if (hold) k.group({ at: [0, -len, 0.03] }, hold);
  });
};

/** Up, down, back to rest. `u` is 0..1, below 0 for nothing. */
export const blow = (u: number, rest: number, up: number, down: number): number => {
  if (u < 0) return rest;
  if (u < 0.35) {
    const t = u / 0.35;
    return lerp(rest, up, t * (2 - t));
  }
  if (u < 0.55) {
    const t = (u - 0.35) / 0.2;
    return lerp(up, down, t * t);
  }
  const t = clamp01((u - 0.55) / 0.45);
  return lerp(down, rest, t * t * (3 - 2 * t));
};
/** A hump: 0 at both ends, 1 in the middle. */
export const hump = (u: number): number => (u < 0 || u > 1 ? 0 : Math.sin(u * Math.PI));

export const stride = (p: Pose, a: Act, k = 0.85, lift = 0.07): void => {
  const s = Math.sin(a.walk) * a.go, c = Math.cos(a.walk) * a.go;
  p.rx[4] = -s * k;
  p.rx[5] = s * k;
  p.y[4] = Math.max(0, c) * lift;
  p.y[5] = Math.max(0, -c) * lift;
};

export interface FolkStyle {
  /** Resting angles of both arms, negative is forward. */
  left?: number;
  right?: number;
  /** Arms spread sideways. */
  wide?: number;
  /** How far the arms swing with the stride. */
  swing?: number;
  stride?: number;
  bob?: number;
  lean?: number;
  up?: number;
  down?: number;
  /** The left arm follows the blow too. */
  both?: boolean;
}

/** Walk, breathe, strike and cast, for anyone with two legs. */
export const folk = (o: FolkStyle = {}) => (p: Pose, a: Act): void => {
  const s = Math.sin(a.walk) * a.go, breath = Math.sin(a.t * 2.3 + a.id);
  const L = o.left ?? -0.25, R = o.right ?? -0.25, sw = o.swing ?? 0.6, wide = o.wide ?? 0.12;
  stride(p, a, o.stride ?? 0.85);
  p.y[0] = Math.abs(s) * (o.bob ?? 0.05) + breath * 0.007;
  p.rz[0] = s * 0.05;
  p.rx[0] = (o.lean ?? 0.1) * a.go + a.fight * 0.06;
  p.ry[0] = -s * 0.12;
  p.rx[1] = -p.rx[0]! * 0.7 + breath * 0.02;
  p.rz[1] = -s * 0.04;
  p.rx[2] = L + s * sw * (1 - a.fight * 0.6);
  p.rz[2] = wide + breath * 0.02;
  p.rx[3] = blow(a.hit, R - s * sw * 0.55 * (1 - a.fight), o.up ?? -2.7, o.down ?? -0.35);
  p.rz[3] = -wide - breath * 0.02;
  if (o.both) p.rx[2] = blow(a.hit, p.rx[2]!, o.up ?? -2.7, o.down ?? -0.35);
  if (a.hit >= 0) {
    const w = blow(a.hit, 0, -1, 1);
    p.ry[0]! += w * 0.45;
    p.rx[0]! += w * 0.16;
    p.z[0] = w * 0.05;
  }
  if (a.cast >= 0) {
    const c = hump(a.cast);
    p.rx[2] = lerp(p.rx[2]!, -2.5, c);
    p.rx[3] = lerp(p.rx[3]!, -2.5, c);
    p.rx[0]! -= c * 0.18;
    p.y[0]! += c * 0.05;
  }
};

export interface BeastStyle {
  /** Legs move in pairs front and back (a run) instead of crosswise (a trot). */
  gallop?: boolean;
  stride?: number;
  bob?: number;
  /** How far the head goes when it strikes. */
  lunge?: number;
  tail?: number;
  head?: number;
}

/** Four legs: 2 and 3 in front, 4 and 5 behind, 1 is the head, 6 the tail. */
export const beast = (o: BeastStyle = {}) => (p: Pose, a: Act): void => {
  const w = a.walk, g = a.go, k = o.stride ?? 0.8, breath = Math.sin(a.t * 2 + a.id);
  if (o.gallop) {
    const f = Math.sin(w) * g * k, b = Math.sin(w + 2.2) * g * k;
    p.rx[2] = -f;
    p.rx[3] = -Math.sin(w - 0.45) * g * k;
    p.rx[4] = -b;
    p.rx[5] = -Math.sin(w + 1.75) * g * k;
    p.rx[0] = Math.sin(w + 0.9) * 0.16 * g;
    p.y[0] = (0.5 + 0.5 * Math.sin(w * 1 + 2.4)) * (o.bob ?? 0.1) * g;
  } else {
    const s = Math.sin(w) * g * k;
    p.rx[2] = -s;
    p.rx[3] = s;
    p.rx[4] = s;
    p.rx[5] = -s;
    p.y[0] = Math.abs(Math.sin(w)) * (o.bob ?? 0.05) * g + breath * 0.008;
    p.rz[0] = Math.sin(w) * 0.05 * g;
  }
  p.rx[1] = (o.head ?? 0) + Math.sin(w * 1 + 0.6) * 0.08 * g + breath * 0.03;
  p.ry[1] = Math.sin(a.t * 0.7 + a.id * 1.7) * 0.18 * (1 - a.fight);
  p.rx[6] = Math.sin(w + 1) * 0.18 * g + breath * 0.05;
  p.ry[6] = Math.sin(a.t * 3.1 + a.id) * (o.tail ?? 0.28);
  if (a.hit >= 0) {
    const h = blow(a.hit, 0, -0.75, 1), L = o.lunge ?? 0.2;
    p.z[0] = h * L;
    p.rx[0]! += h * 0.14;
    p.rx[1]! += h * 0.45;
  }
  if (a.cast >= 0) {
    const c = hump(a.cast);
    p.rx[1]! -= c * 0.75;
    p.rx[0]! -= c * 0.2;
  }
};

/** Something on wings: 2 and 3 are the wings, 1 the head, 4 the tail. */
export const bird = (rate = 9, sweep = 0.75) => (p: Pose, a: Act): void => {
  const f = Math.sin(a.t * rate + a.id), glide = 0.75 + 0.25 * Math.sin(a.t * 0.9 + a.id * 2.1);
  p.rz[2] = f * sweep * glide + 0.12;
  p.rz[3] = -f * sweep * glide - 0.12;
  p.up = -f * 0.07 * glide;
  p.rx[1] = -0.05 + f * 0.05;
  p.rx[4] = f * 0.12;
  p.rx[0] = 0.08 * a.go;
};
