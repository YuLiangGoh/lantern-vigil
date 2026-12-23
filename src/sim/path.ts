import { dist } from '../core/math.ts';

export type Pt = readonly [number, number];

/** A road, resampled so that equal steps in the arrays are equal distances on the ground. */
export interface Path {
  step: number;
  len: number;
  xs: number[];
  ys: number[];
  /** Unit direction of travel at each sample. */
  dx: number[];
  dy: number[];
}

const STEP = 0.2;

const catmull = (p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number): Pt => {
  // Centripetal, so tight bends don't loop.
  const a = 0.5;
  const t0 = 0;
  const t1 = t0 + Math.max(1e-4, dist(p0[0], p0[1], p1[0], p1[1]) ** a);
  const t2 = t1 + Math.max(1e-4, dist(p1[0], p1[1], p2[0], p2[1]) ** a);
  const t3 = t2 + Math.max(1e-4, dist(p2[0], p2[1], p3[0], p3[1]) ** a);
  const u = t1 + (t2 - t1) * t;
  const mix = (a1: Pt, b1: Pt, ta: number, tb: number): Pt => {
    const w = (u - ta) / (tb - ta);
    return [a1[0] + (b1[0] - a1[0]) * w, a1[1] + (b1[1] - a1[1]) * w];
  };
  const A1 = mix(p0, p1, t0, t1), A2 = mix(p1, p2, t1, t2), A3 = mix(p2, p3, t2, t3);
  const B1 = mix(A1, A2, t0, t2), B2 = mix(A2, A3, t1, t3);
  return mix(B1, B2, t1, t2);
};

export const buildPath = (ctrl: readonly Pt[]): Path => {
  const first = ctrl[0]!, second = ctrl[1]!, last = ctrl[ctrl.length - 1]!, prev = ctrl[ctrl.length - 2]!;
  const pts: Pt[] = [
    [2 * first[0] - second[0], 2 * first[1] - second[1]],
    ...ctrl,
    [2 * last[0] - prev[0], 2 * last[1] - prev[1]],
  ];
  const fine: Pt[] = [];
  for (let i = 1; i < pts.length - 2; i++) {
    const n = Math.max(8, Math.ceil(dist(pts[i]![0], pts[i]![1], pts[i + 1]![0], pts[i + 1]![1]) / 0.05));
    for (let k = 0; k < n; k++) fine.push(catmull(pts[i - 1]!, pts[i]!, pts[i + 1]!, pts[i + 2]!, k / n));
  }
  fine.push(last);

  const xs: number[] = [fine[0]![0]], ys: number[] = [fine[0]![1]];
  let carry = 0;
  for (let i = 1; i < fine.length; i++) {
    let [ax, ay] = fine[i - 1]!;
    const [bx, by] = fine[i]!;
    let d = dist(ax, ay, bx, by);
    while (carry + d >= STEP && d > 0) {
      const t = (STEP - carry) / d;
      ax += (bx - ax) * t;
      ay += (by - ay) * t;
      xs.push(ax);
      ys.push(ay);
      d = dist(ax, ay, bx, by);
      carry = 0;
    }
    carry += d;
  }
  const n = xs.length;
  const dx: number[] = [], dy: number[] = [];
  for (let i = 0; i < n; i++) {
    // A wide window keeps units from twitching around small bends.
    const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2);
    const vx = xs[b]! - xs[a]!, vy = ys[b]! - ys[a]!;
    const l = Math.hypot(vx, vy) || 1;
    dx.push(vx / l);
    dy.push(vy / l);
  }
  return { step: STEP, len: (n - 1) * STEP, xs, ys, dx, dy };
};

export interface Spot {
  x: number;
  y: number;
  dx: number;
  dy: number;
}

/** Where the road is after `d` units, shifted `lane` units to its left. Writes into `out`. */
export const spotAt = (p: Path, d: number, lane: number, out: Spot): Spot => {
  const f = Math.max(0, Math.min(p.len, d)) / p.step;
  const i = Math.min(p.xs.length - 2, Math.floor(f));
  const t = f - i;
  const dx = p.dx[i]! + (p.dx[i + 1]! - p.dx[i]!) * t, dy = p.dy[i]! + (p.dy[i + 1]! - p.dy[i]!) * t;
  const l = Math.hypot(dx, dy) || 1;
  out.dx = dx / l;
  out.dy = dy / l;
  out.x = p.xs[i]! + (p.xs[i + 1]! - p.xs[i]!) * t + out.dy * lane;
  out.y = p.ys[i]! + (p.ys[i + 1]! - p.ys[i]!) * t - out.dx * lane;
  return out;
};

/** The nearest point of a road to (x, y): how far along it is and how far away. */
export const nearestOn = (p: Path, x: number, y: number): { d: number; away: number } => {
  let best = Infinity, at = 0;
  for (let i = 0; i < p.xs.length; i++) {
    const ddx = p.xs[i]! - x, ddy = p.ys[i]! - y;
    const q = ddx * ddx + ddy * ddy;
    if (q < best) {
      best = q;
      at = i;
    }
  }
  return { d: at * p.step, away: Math.sqrt(best) };
};
