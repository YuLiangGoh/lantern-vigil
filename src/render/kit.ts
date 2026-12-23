import { BufferAttribute, BufferGeometry, Color, Euler, Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import { clamp01, hash, lerp, noise2 } from '../core/math.ts';

export type V3 = readonly [number, number, number];

export interface Opt {
  at?: V3;
  rot?: V3;
  s?: number | V3;
  /** How strongly it shines by itself (lantern paper, fire, windows). */
  emit?: number;
  /** How far the wind moves it. */
  sway?: number;
  /** Brightness at the bottom and the top. A dark foot makes things sit on the ground. */
  grad?: readonly [number, number];
  /** Colour at the top, blended from the main colour at the bottom. */
  top?: string;
  /** Round segments. */
  seg?: number;
}

export interface Rig {
  parent: number[];
  pivot: V3[];
}

const X = new Vector3(), N = new Vector3();
const tmpM = new Matrix4(), tmpQ = new Quaternion(), tmpE = new Euler(), tmpP = new Vector3(), tmpS = new Vector3();
const cache = new Map<string, readonly [number, number, number]>();
/** sRGB hex to linear, remembered. */
export const lin = (hex: string): readonly [number, number, number] => {
  let c = cache.get(hex);
  if (!c) {
    const k = new Color(hex);
    c = [k.r, k.g, k.b];
    cache.set(hex, c);
  }
  return c;
};

/**
 * Collects simple shapes into one geometry with vertex colours. Everything in the game is made with it.
 * Shapes are cheap: corners are softened by blending normals across a thin bevel, not by adding triangles.
 */
export class Kit {
  /** 1 is full detail. Below that everything made is simpler, for weak devices where figures are small anyway. */
  static detail = 1;
  /** Segments of a round shape. Shapes with few sides keep them all. */
  private static segs(n: number, min: number): number {
    return n <= min ? n : Math.max(min, Math.round(n * Kit.detail));
  }
  private static get plain(): boolean {
    return Kit.detail < 0.7;
  }
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  /** x: part, y: emit, z: sway */
  private ext: number[] = [];
  private idx: number[] = [];
  private stack: Matrix4[] = [new Matrix4()];
  private curPart = 0;
  readonly rig: Rig = { parent: [-1], pivot: [[0, 0, 0]] };
  private seen = new Set<number>([0]);

  get triangles(): number {
    return this.idx.length / 3;
  }
  /** Height of the topmost surface over a point, among the triangles made since `from`. */
  topAt(x: number, z: number, from = 0): number {
    const { pos: p, idx } = this;
    let top = -Infinity;
    for (let i = from * 3; i < idx.length; i += 3) {
      const a = idx[i]! * 3, b = idx[i + 1]! * 3, c = idx[i + 2]! * 3;
      const x0 = p[a]! - x, z0 = p[a + 2]! - z, x1 = p[b]! - x, z1 = p[b + 2]! - z, x2 = p[c]! - x, z2 = p[c + 2]! - z;
      const u = x1 * z2 - x2 * z1, v = x2 * z0 - x0 * z2, w = x0 * z1 - x1 * z0, sum = u + v + w;
      if (Math.abs(sum) < 1e-9 || u * sum < 0 || v * sum < 0 || w * sum < 0) continue;
      top = Math.max(top, (p[a + 1]! * u + p[b + 1]! * v + p[c + 1]! * w) / sum);
    }
    return top;
  }

  private static matrix(o: Opt, out: Matrix4): Matrix4 {
    const at = o.at ?? [0, 0, 0], r = o.rot ?? [0, 0, 0];
    const s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
    tmpE.set(r[0], r[1], r[2], 'YXZ');
    return out.compose(tmpP.set(at[0], at[1], at[2]), tmpQ.setFromEuler(tmpE), tmpS.set(s[0]!, s[1]!, s[2]!));
  }

  /** Everything made inside `fn` is moved, turned and scaled together. */
  group(o: Opt, fn: () => void): this {
    const m = Kit.matrix(o, new Matrix4());
    this.stack.push(m.premultiply(this.stack[this.stack.length - 1]!));
    fn();
    this.stack.pop();
    return this;
  }

  /**
   * A piece that can move on its own. Shapes inside `fn` are placed relative to the pivot,
   * and the pivot is relative to the parent's.
   */
  part(index: number, parent: number, pivot: V3, fn: () => void): this {
    this.rig.parent[index] = parent;
    this.rig.pivot[index] = pivot;
    this.seen.add(index);
    const keep = this.curPart, stack = this.stack;
    this.curPart = index;
    this.stack = [new Matrix4()];
    fn();
    this.curPart = keep;
    this.stack = stack;
    return this;
  }

  /** Low-level: add triangles. `tint` can shade single vertices. */
  mesh(p: ArrayLike<number>, n: ArrayLike<number>, tri: ArrayLike<number>, color: string, o: Opt = {}, tint?: ArrayLike<number>): this {
    const base = this.pos.length / 3;
    const m = Kit.matrix(o, tmpM).premultiply(this.stack[this.stack.length - 1]!);
    const flip = m.determinant() < 0;
    const nm = new Matrix3().getNormalMatrix(m);
    const c0 = lin(color), c1 = o.top ? lin(o.top) : c0;
    const g = o.grad ?? [0.86, 1.04];
    let lo = Infinity, hi = -Infinity;
    for (let i = 1; i < p.length; i += 3) {
      if (p[i]! < lo) lo = p[i]!;
      if (p[i]! > hi) hi = p[i]!;
    }
    const span = hi - lo || 1;
    for (let i = 0; i < p.length; i += 3) {
      const t = clamp01((p[i + 1]! - lo) / span);
      X.set(p[i]!, p[i + 1]!, p[i + 2]!).applyMatrix4(m);
      N.set(n[i]!, n[i + 1]!, n[i + 2]!).applyMatrix3(nm).normalize();
      this.pos.push(X.x, X.y, X.z);
      this.nor.push(N.x, N.y, N.z);
      const k = lerp(g[0], g[1], t) * (tint ? tint[i / 3]! : 1);
      this.col.push(lerp(c0[0], c1[0], t) * k, lerp(c0[1], c1[1], t) * k, lerp(c0[2], c1[2], t) * k);
      this.ext.push(this.curPart, o.emit ?? 0, (o.sway ?? 0) * t);
    }
    for (let i = 0; i < tri.length; i += 3) {
      if (flip) this.idx.push(base + tri[i]!, base + tri[i + 2]!, base + tri[i + 1]!);
      else this.idx.push(base + tri[i]!, base + tri[i + 1]!, base + tri[i + 2]!);
    }
    return this;
  }

  /** A box with softened edges, centred on its middle. `b` is the bevel; `tx`/`tz` narrow the top. */
  box(w: number, h: number, d: number, color: string, o: Opt & { b?: number; tx?: number; tz?: number } = {}): this {
    const b = Kit.plain ? 0 : Math.min(o.b ?? 0.04, w / 2.05, h / 2.05, d / 2.05);
    const p: number[] = [], n: number[] = [], t: number[] = [];
    const tx = o.tx ?? 1, tz = o.tz ?? 1;
    const hw = w / 2, hh = h / 2, hd = d / 2;
    // Each corner exists three times, once per touching face, pulled in from the other two edges.
    const at = (sx: number, sy: number, sz: number, axis: number): number => {
      const kx = sy > 0 ? tx : 1, kz = sy > 0 ? tz : 1;
      const x = axis === 0 ? hw * kx : hw * kx - b, y = axis === 1 ? hh : hh - b, z = axis === 2 ? hd * kz : hd * kz - b;
      p.push(sx * x, sy * y, sz * z);
      n.push(axis === 0 ? sx : 0, axis === 1 ? sy : 0, axis === 2 ? sz : 0);
      return p.length / 3 - 1;
    };
    const id: number[][] = [];
    for (let c = 0; c < 8; c++) {
      const sx = c & 1 ? 1 : -1, sy = c & 2 ? 1 : -1, sz = c & 4 ? 1 : -1;
      id.push([at(sx, sy, sz, 0), at(sx, sy, sz, 1), at(sx, sy, sz, 2)]);
    }
    const quad = (a: number, b1: number, c: number, d1: number): void => {
      t.push(a, b1, c, a, c, d1);
    };
    // Faces: corner bits are x=1, y=2, z=4.
    quad(id[1]![0]!, id[3]![0]!, id[7]![0]!, id[5]![0]!);
    quad(id[0]![0]!, id[4]![0]!, id[6]![0]!, id[2]![0]!);
    quad(id[2]![1]!, id[6]![1]!, id[7]![1]!, id[3]![1]!);
    quad(id[0]![1]!, id[1]![1]!, id[5]![1]!, id[4]![1]!);
    quad(id[4]![2]!, id[5]![2]!, id[7]![2]!, id[6]![2]!);
    quad(id[0]![2]!, id[2]![2]!, id[3]![2]!, id[1]![2]!);
    if (!b) return this.mesh(p, n, t, color, o);
    // Bevels between two faces, along each of the 12 edges.
    const edge = (c0: number, c1: number, a: number, a2: number): void => {
      const A = id[c0]![a]!, B = id[c1]![a]!, C = id[c1]![a2]!, D = id[c0]![a2]!;
      const ax = p[A * 3]!, ay = p[A * 3 + 1]!, az = p[A * 3 + 2]!;
      const ux = p[B * 3]! - ax, uy = p[B * 3 + 1]! - ay, uz = p[B * 3 + 2]! - az;
      const vx = p[D * 3]! - ax, vy = p[D * 3 + 1]! - ay, vz = p[D * 3 + 2]! - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const out = nx * (n[A * 3]! + n[D * 3]!) + ny * (n[A * 3 + 1]! + n[D * 3 + 1]!) + nz * (n[A * 3 + 2]! + n[D * 3 + 2]!);
      if (out > 0) quad(A, B, C, D);
      else quad(A, D, C, B);
    };
    for (let c = 0; c < 8; c++) {
      if (!(c & 1)) edge(c, c | 1, 1, 2);
      if (!(c & 2)) edge(c, c | 2, 0, 2);
      if (!(c & 4)) edge(c, c | 4, 0, 1);
    }
    for (let c = 0; c < 8; c++) {
      const odd = ((c & 1) + ((c >> 1) & 1) + ((c >> 2) & 1)) % 2 === 1;
      const [a, b1, d1] = id[c]! as [number, number, number];
      if (odd) t.push(a, b1, d1);
      else t.push(a, d1, b1);
    }
    return this.mesh(p, n, t, color, o);
  }

  /** Spin a profile round the y axis. Rings are [radius, y, normalR, normalY], listed bottom to top. */
  spin(rings: readonly (readonly [number, number, number, number])[], color: string, o: Opt & { arc?: number } = {}): this {
    const seg = Kit.segs(o.seg ?? 14, 8), arc = o.arc ?? Math.PI * 2;
    const p: number[] = [], n: number[] = [], t: number[] = [];
    for (const [r, y, nr, ny] of rings) {
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * arc, c = Math.cos(a), s = Math.sin(a);
        p.push(c * r, y, s * r);
        n.push(c * nr, ny, s * nr);
      }
    }
    const w = seg + 1;
    for (let k = 0; k < rings.length - 1; k++) {
      if (rings[k]![0] === rings[k + 1]![0] && rings[k]![1] === rings[k + 1]![1]) continue;
      for (let i = 0; i < seg; i++) {
        const a = k * w + i, b = a + 1, c = a + w, d = c + 1;
        if (rings[k]![0] > 1e-5) t.push(a, d, b);
        if (rings[k + 1]![0] > 1e-5) t.push(a, c, d);
      }
    }
    return this.mesh(p, n, t, color, o);
  }

  /** A cylinder or cone standing on its middle, with softened rims. */
  cyl(rTop: number, rBottom: number, h: number, color: string, o: Opt & { b?: number } = {}): this {
    const b = Kit.plain ? 0 : Math.min(o.b ?? 0.03, h / 2.2, Math.max(rTop, rBottom) / 2.2);
    const y0 = -h / 2, y1 = h / 2;
    const slope = (rBottom - rTop) / h, l = Math.hypot(1, slope), nr = 1 / l, ny = slope / l;
    const rings: [number, number, number, number][] = [];
    // With a bevel the shading runs softly round the rim, without one the two rings meet in a sharp edge.
    if (rBottom > 1e-4) rings.push([0, y0, 0, -1], [Math.max(0, rBottom - b), y0, 0, -1], [rBottom, y0 + b, nr, ny]);
    else rings.push([0, y0, nr, ny]);
    if (rTop > 1e-4) rings.push([rTop, y1 - b, nr, ny], [Math.max(0, rTop - b), y1, 0, 1], [0, y1, 0, 1]);
    else rings.push([0, y1, nr, ny]);
    return this.spin(rings, color, o);
  }

  /** A ball. Use `s` to squash it. */
  ball(r: number, color: string, o: Opt & { from?: number; to?: number } = {}): this {
    const seg = o.seg ?? 12, rows = Math.max(4, Math.round(Kit.segs(seg, 6) * 0.62));
    const from = o.from ?? 0, to = o.to ?? 1;
    const rings: [number, number, number, number][] = [];
    for (let i = 0; i <= rows; i++) {
      const a = -Math.PI / 2 + Math.PI * lerp(from, to, i / rows);
      const c = Math.abs(Math.cos(a)) < 1e-6 ? 0 : Math.cos(a), s = Math.sin(a);
      rings.push([c * r, s * r, c, s]);
    }
    return this.spin(rings, color, { ...o, seg });
  }

  /** A lumpy ball: rocks, bushes, snow, clay. `rough` is how far the surface wanders. */
  blob(r: number, color: string, o: Opt & { rough?: number; seed?: number; f?: number; flat?: boolean } = {}): this {
    const seg = Kit.segs(o.seg ?? 10, 7), rows = Math.max(Kit.plain ? 4 : 5, Math.round(seg * 0.6)), rough = o.rough ?? 0.25, sd = o.seed ?? 1, f = o.f ?? 1.6;
    const p: number[] = [], t: number[] = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= seg; i++) {
      const b = (j / rows) * Math.PI, a = ((i % seg) / seg) * Math.PI * 2;
      const x = Math.sin(b) * Math.cos(a), y = -Math.cos(b), z = Math.sin(b) * Math.sin(a);
      const n = noise2(x * f + 7 + z * 0.7, y * f + z * f + 7, sd) + 0.5 * noise2(x * f * 2.3 - y + 3, z * f * 2.3 + y + 3, sd + 5) - 0.75;
      const k = r * (1 + n * rough * 1.6);
      p.push(x * k, y * k, z * k);
    }
    const w = seg + 1;
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
      const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
      if (j > 0) t.push(a, d, b);
      if (j < rows - 1) t.push(a, c, d);
    }
    if (o.flat) {
      // Separate every triangle, for chipped stone.
      const q: number[] = [], u: number[] = [];
      for (const i of t) {
        u.push(q.length / 3);
        q.push(p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!);
      }
      return this.mesh(q, smoothNormals(q, u), u, color, o);
    }
    const n = smoothNormals(p, t);
    // Close the seam and the poles.
    for (let j = 0; j <= rows; j++) for (let c = 0; c < 3; c++) {
      const a = (j * w) * 3 + c, b = (j * w + seg) * 3 + c;
      const m = n[a]! + n[b]!;
      n[a] = n[b] = m;
    }
    for (let i = 0; i <= seg; i++) for (let c = 0; c < 3; c++) {
      n[i * 3 + c] = c === 1 ? -1 : 0;
      n[(rows * w + i) * 3 + c] = c === 1 ? 1 : 0;
    }
    return this.mesh(p, n, t, color, o);
  }

  /** Leaves scattered over a ball, shaded as if they were the ball. Soft from afar, crisp at the edge. */
  leaves(r: number, count: number, color: string, o: Opt & { seed?: number; size?: number; long?: number; hang?: number } = {}): this {
    // Fewer leaves have to be bigger to cover as much.
    count = Math.max(Math.min(count, 6), Math.round(count * Kit.detail));
    const sd = o.seed ?? 1, size = (o.size ?? 0.16) / Math.sqrt(Kit.detail), long = o.long ?? 1.5;
    const p: number[] = [], n: number[] = [], t: number[] = [], tint: number[] = [];
    for (let i = 0; i < count; i++) {
      const y = 1 - 2 * ((i + 0.5) / count), a = i * 2.39996 + hash(i, sd) * 0.8, q = Math.sqrt(1 - y * y);
      const nx = q * Math.cos(a), nz = q * Math.sin(a), k = r * (0.9 + 0.22 * hash(i, sd, 2));
      // Two directions across the leaf, tilted a little off the surface.
      const tw = hash(i, sd, 3) * Math.PI * 2;
      let ux = -nz, uy = 0.3 * Math.sin(tw), uz = nx;
      const ul = Math.hypot(ux, uy, uz) || 1;
      ux /= ul;
      uy /= ul;
      uz /= ul;
      const vx = ny(y, uz, nz, uy), vy = nz * ux - nx * uz, vz = nx * uy - y * ux;
      const c = Math.cos(tw), s = Math.sin(tw), S = size * (0.7 + 0.6 * hash(i, sd, 4)), L = S * long;
      const ax = ux * c + vx * s + nx * 0.35, ay = uy * c + vy * s + y * 0.35 - (o.hang ?? 0), az = uz * c + vz * s + nz * 0.35;
      const bx = vx * c - ux * s, by = vy * c - uy * s, bz = vz * c - uz * s;
      const cx = nx * k, cy = y * k, cz = nz * k, base = p.length / 3;
      p.push(cx - ax * L, cy - ay * L, cz - az * L, cx + bx * S * 0.5, cy + by * S * 0.5, cz + bz * S * 0.5, cx + ax * L, cy + ay * L, cz + az * L, cx - bx * S * 0.5, cy - by * S * 0.5, cz - bz * S * 0.5);
      const shade = 0.82 + 0.36 * hash(i, sd, 5);
      for (let q2 = 0; q2 < 4; q2++) {
        n.push(nx, y * 0.9 + 0.1, nz);
        tint.push(shade);
      }
      t.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 2, base + 1, base, base + 3, base + 2);
    }
    return this.mesh(p, n, t, color, o, tint);
  }

  /** A pill standing on its middle. `len` is the straight part. */
  pill(r: number, len: number, color: string, o: Opt & { r2?: number } = {}): this {
    const seg = o.seg ?? 10, rows = Kit.detail > 0.9 ? 4 : Kit.plain ? 2 : 3, r2 = o.r2 ?? r;
    const rings: [number, number, number, number][] = [];
    for (let i = 0; i <= rows; i++) {
      const a = -Math.PI / 2 + (Math.PI / 2) * (i / rows), c = i === 0 ? 0 : Math.cos(a), s = Math.sin(a);
      rings.push([c * r, -len / 2 + s * r, c, s]);
    }
    for (let i = 0; i <= rows; i++) {
      const a = (Math.PI / 2) * (i / rows), c = i === rows ? 0 : Math.cos(a), s = Math.sin(a);
      rings.push([c * r2, len / 2 + s * r2, c, s]);
    }
    return this.spin(rings, color, { ...o, seg });
  }

  /** A pill from one point to another. */
  limb(a: V3, b: V3, r: number, color: string, o: Opt & { r2?: number } = {}): this {
    const v = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = v.length() || 1e-3;
    const q = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), v.multiplyScalar(1 / len));
    const e = new Euler().setFromQuaternion(q, 'YXZ');
    return this.pill(r, len, color, { ...o, at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rot: [e.x, e.y, e.z] });
  }

  /** A tube through points, thinning from r0 to r1, or following `r(t)`. */
  tube(pts: readonly V3[], r0: number, r1: number, color: string, o: Opt & { r?: (t: number) => number } = {}): this {
    const seg = Kit.segs(o.seg ?? 7, 5);
    const p: number[] = [], n: number[] = [], t: number[] = [];
    const P = pts.map((q) => new Vector3(q[0], q[1], q[2]));
    let side = new Vector3(1, 0, 0);
    for (let i = 0; i < P.length; i++) {
      const dir = new Vector3().subVectors(P[Math.min(P.length - 1, i + 1)]!, P[Math.max(0, i - 1)]!).normalize();
      if (Math.abs(dir.dot(side)) > 0.95) side = new Vector3(0, 0, 1);
      const u = new Vector3().crossVectors(dir, side).normalize();
      const v = new Vector3().crossVectors(u, dir).normalize();
      side = v.clone();
      const r = o.r ? o.r(i / (P.length - 1)) : lerp(r0, r1, i / (P.length - 1));
      for (let k = 0; k <= seg; k++) {
        const a = (k / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
        const nx = u.x * c + v.x * s, ny = u.y * c + v.y * s, nz = u.z * c + v.z * s;
        p.push(P[i]!.x + nx * r, P[i]!.y + ny * r, P[i]!.z + nz * r);
        n.push(nx, ny, nz);
      }
    }
    const w = seg + 1;
    for (let i = 0; i < P.length - 1; i++) {
      for (let k = 0; k < seg; k++) {
        const a = i * w + k, b = a + 1, c = a + w, d = c + 1;
        t.push(a, d, b, a, c, d);
      }
    }
    const cap = (ring: number, sign: number): void => {
      const c = p.length / 3, dir = new Vector3().subVectors(P[ring === 0 ? 0 : P.length - 1]!, P[ring === 0 ? 1 : P.length - 2]!).normalize();
      p.push(P[ring]!.x, P[ring]!.y, P[ring]!.z);
      n.push(dir.x, dir.y, dir.z);
      for (let k = 0; k < seg; k++) {
        const a = ring * w + k;
        if (sign > 0) t.push(c, a + 1, a);
        else t.push(c, a, a + 1);
      }
    };
    cap(0, -1);
    cap(P.length - 1, 1);
    return this.mesh(p, n, t, color, o);
  }

  ring(r: number, tube: number, color: string, o: Opt & { arc?: number } = {}): this {
    const seg = Kit.segs(o.seg ?? 18, 9), side = Kit.plain ? 4 : 6, arc = o.arc ?? Math.PI * 2;
    const p: number[] = [], n: number[] = [], t: number[] = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * arc, ca = Math.cos(a), sa = Math.sin(a);
      for (let k = 0; k <= side; k++) {
        const b = (k / side) * Math.PI * 2, cb = Math.cos(b), sb = Math.sin(b);
        p.push(ca * (r + cb * tube), sb * tube, sa * (r + cb * tube));
        n.push(ca * cb, sb, sa * cb);
      }
    }
    const w = side + 1;
    for (let i = 0; i < seg; i++) for (let k = 0; k < side; k++) {
      const a = i * w + k, b = a + 1, c = a + w, d = c + 1;
      t.push(a, b, d, a, d, c);
    }
    return this.mesh(p, n, t, color, o);
  }

  /** A flat outline (x, y) given a thickness in z. Points go counter-clockwise. */
  slab(outline: readonly (readonly [number, number])[], depth: number, color: string, o: Opt = {}): this {
    const m = outline.length;
    const p: number[] = [], n: number[] = [], t: number[] = [];
    for (const z of [depth / 2, -depth / 2]) for (const [x, y] of outline) {
      p.push(x, y, z);
      n.push(0, 0, Math.sign(z));
    }
    const tris = earcut(outline);
    for (let i = 0; i < tris.length; i += 3) {
      t.push(tris[i]!, tris[i + 1]!, tris[i + 2]!);
      t.push(m + tris[i]!, m + tris[i + 2]!, m + tris[i + 1]!);
    }
    for (let i = 0; i < m; i++) {
      const [ax, ay] = outline[i]!, [bx, by] = outline[(i + 1) % m]!;
      const l = Math.hypot(bx - ax, by - ay) || 1, nx = (by - ay) / l, ny = -(bx - ax) / l;
      const k = p.length / 3;
      p.push(ax, ay, depth / 2, bx, by, depth / 2, bx, by, -depth / 2, ax, ay, -depth / 2);
      for (let q = 0; q < 4; q++) n.push(nx, ny, 0);
      t.push(k, k + 2, k + 1, k, k + 3, k + 2);
    }
    return this.mesh(p, n, t, color, o);
  }

  /** A curved sheet from a grid function, seen from both sides. */
  sheet(nu: number, nv: number, f: (u: number, v: number) => V3, color: string, o: Opt & { tint?: (u: number, v: number) => number; oneSided?: boolean } = {}): this {
    const p: number[] = [], t: number[] = [], tint: number[] = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      p.push(...f(i / nu, j / nv));
      tint.push(o.tint ? o.tint(i / nu, j / nv) : 1);
    }
    const w = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
      t.push(a, b, d, a, d, c);
    }
    const n = smoothNormals(p, t);
    this.mesh(p, n, t, color, o, tint);
    if (!o.oneSided) {
      const back: number[] = [];
      for (let i = 0; i < t.length; i += 3) back.push(t[i]!, t[i + 2]!, t[i + 1]!);
      this.mesh(p, n.map((v) => -v), back, color, o, tint.map((v) => v * 0.8));
    }
    return this;
  }

  /**
   * A tiled roof with a sagging slope and lifted corners. `base` and `top` are matching outlines [x, z]
   * going counter-clockwise seen from above; repeat a point in `top` where a side ends in a ridge corner.
   */
  roof(base: readonly (readonly [number, number])[], top: readonly (readonly [number, number])[], h: number, color: string, o: Opt & { lift?: number; sag?: number; tiles?: number; edge?: string; ridge?: string; thick?: number } = {}): this {
    const lift = o.lift ?? 0.22, sag = o.sag ?? 1.6, thick = o.thick ?? 0.07, tiles = (o.tiles ?? 5) * Kit.detail;
    const m = base.length, nv = Kit.segs(6, 4);
    const point = (i: number, u: number, v: number): V3 => {
      const A = base[i]!, B = base[(i + 1) % m]!, C = top[i]!, D = top[(i + 1) % m]!;
      const corner = Math.abs(u * 2 - 1);
      const up = lift * corner ** 3 * (1 - v) ** 2;
      // Corners also reach out a little, like a real eave.
      const out = 1 + 0.05 * corner ** 4 * (1 - v);
      const x = lerp(lerp(A[0], B[0], u) * out, lerp(C[0], D[0], u), v), z = lerp(lerp(A[1], B[1], u) * out, lerp(C[1], D[1], u), v);
      return [x, h * v ** sag + up, z];
    };
    for (let i = 0; i < m; i++) {
      const A = base[i]!, B = base[(i + 1) % m]!;
      const cols = Math.max(4, Math.round(Math.hypot(A[0] - B[0], A[1] - B[1]) * tiles)) * 2;
      this.sheet(cols, nv, (u, v) => {
        const [x, y, z] = point(i, u, v);
        return [x, y + thick, z];
      }, color, { ...o, grad: [0.92, 1.06], oneSided: true, tint: (u) => (Math.round(u * cols) % 2 ? 0.74 : 1.12) });
      // The underside, and the edge board between them.
      this.sheet(Kit.segs(8, 4), Kit.segs(3, 2), (u, v) => point(i, 1 - u, v), o.edge ?? '#5a2a20', { ...o, grad: [0.7, 0.55], oneSided: true });
      this.sheet(Kit.segs(12, 6), 1, (u, v) => {
        const [x, y, z] = point(i, u, 0);
        return [x, y + thick * v, z];
      }, o.edge ?? '#5a2a20', { ...o, grad: [1, 1.1], oneSided: true });
      // Hip ridge from the corner to the top.
      if (o.ridge) {
        const pts: V3[] = [];
        for (let k = 0; k <= 5; k++) {
          const [x, y, z] = point(i, 0, k / 5);
          pts.push([x, y + thick + 0.01, z]);
        }
        this.tube(pts, 0.05, 0.045, o.ridge, { ...o, seg: 5, grad: [0.95, 1.1] });
      }
    }
    return this;
  }

  /** A roof over a rectangle: pointed when `ridge` is 0, else with a ridge this long along x. */
  hip(w: number, d: number, h: number, color: string, o: Opt & { lift?: number; sag?: number; tiles?: number; edge?: string; ridge?: string; thick?: number; len?: number } = {}): this {
    const a = w / 2, b = d / 2, l = (o.len ?? 0) / 2;
    this.roof([[-a, b], [a, b], [a, -b], [-a, -b]], [[-l, 0], [l, 0], [l, 0], [-l, 0]], h, color, o);
    if (l > 0 && o.ridge) {
      const y = h + (o.thick ?? 0.07);
      this.group(o, () => {
        this.box(l * 2 + 0.16, 0.11, 0.1, o.ridge!, { at: [0, y + 0.03, 0], b: 0.02 });
        for (const s of [-1, 1]) this.box(0.1, 0.2, 0.1, o.ridge!, { at: [s * (l + 0.06), y + 0.1, 0], b: 0.02, rot: [0, 0, -s * 0.25] });
      });
    }
    return this;
  }

  /** A pointed roof over a regular polygon. */
  spire(sides: number, r: number, h: number, color: string, o: Opt & { lift?: number; sag?: number; tiles?: number; edge?: string; ridge?: string; thick?: number; turn?: number } = {}): this {
    const base: [number, number][] = [], top: [number, number][] = [];
    for (let i = 0; i < sides; i++) {
      const a = -(i / sides) * Math.PI * 2 + (o.turn ?? Math.PI / sides);
      base.push([Math.cos(a) * r, Math.sin(a) * r]);
      top.push([0, 0]);
    }
    return this.roof(base, top, h, color, o);
  }

  /** A round paper lantern with a tassel, hanging from its top. */
  lantern(r: number, o: Opt & { color?: string; glow?: number } = {}): this {
    const glow = o.glow ?? 1, color = o.color ?? '#e8402a';
    return this.group(o, () => {
      this.cyl(0.012, 0.012, r * 0.7, '#3a2a20', { at: [0, -r * 0.3, 0], seg: 4 });
      const rings: [number, number, number, number][] = [];
      const rows = Kit.segs(8, 5);
      for (let i = 0; i <= rows; i++) {
        const a = -Math.PI / 2 + (Math.PI * i) / rows, c = Math.cos(a), s = Math.sin(a);
        rings.push([Math.max(0.001, c * r), s * r * 0.82, c, s]);
      }
      this.spin(rings, color, { at: [0, -r * 1.3, 0], seg: 12, emit: glow, grad: [0.9, 1.05], top: '#ff7a3a' });
      this.cyl(r * 0.42, r * 0.42, r * 0.16, '#e8b34a', { at: [0, -r * 0.5, 0], seg: 10, emit: glow * 0.25 });
      this.cyl(r * 0.42, r * 0.42, r * 0.16, '#e8b34a', { at: [0, -r * 2.1, 0], seg: 10, emit: glow * 0.25 });
      this.cyl(r * 0.08, r * 0.16, r * 0.9, '#f0c050', { at: [0, -r * 2.6, 0], seg: 6, emit: glow * 0.15 });
    });
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.setAttribute('aExt', new BufferAttribute(new Float32Array(this.ext), 3));
    const big = this.pos.length / 3 > 65535;
    g.setIndex(new BufferAttribute(big ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1));
    g.computeBoundingSphere();
    return g;
  }
}

const ny = (y: number, uz: number, nz: number, uy: number): number => y * uz - nz * uy;

export const smoothNormals = (p: readonly number[], t: readonly number[]): number[] => {
  const n = new Array<number>(p.length).fill(0);
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i]! * 3, b = t[i + 1]! * 3, c = t[i + 2]! * 3;
    const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!;
    const vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const k of [a, b, c]) {
      n[k]! += nx;
      n[k + 1]! += ny;
      n[k + 2]! += nz;
    }
  }
  for (let i = 0; i < n.length; i += 3) {
    const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1;
    n[i]! /= l;
    n[i + 1]! /= l;
    n[i + 2]! /= l;
  }
  return n;
};

/** Ear clipping, plenty for the small outlines used here. */
export const earcut = (pts: readonly (readonly [number, number])[]): number[] => {
  const area = pts.reduce((s, [x, y], i) => {
    const [x2, y2] = pts[(i + 1) % pts.length]!;
    return s + x * y2 - x2 * y;
  }, 0);
  const list = pts.map((_, i) => i);
  if (area < 0) list.reverse();
  const out: number[] = [];
  const cross = (a: number, b: number, c: number): number => {
    const A = pts[a]!, B = pts[b]!, C = pts[c]!;
    return (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
  };
  let guard = 0;
  while (list.length > 3 && guard++ < 5000) {
    let cut = false;
    for (let i = 0; i < list.length; i++) {
      const a = list[(i + list.length - 1) % list.length]!, b = list[i]!, c = list[(i + 1) % list.length]!;
      if (cross(a, b, c) <= 1e-9) continue;
      if (list.some((q) => q !== a && q !== b && q !== c && cross(a, b, q) >= -1e-9 && cross(b, c, q) >= -1e-9 && cross(c, a, q) >= -1e-9)) continue;
      out.push(a, b, c);
      list.splice(i, 1);
      cut = true;
      break;
    }
    if (!cut) break;
  }
  if (list.length === 3) out.push(list[0]!, list[1]!, list[2]!);
  if (area < 0) for (let i = 0; i < out.length; i += 3) [out[i + 1], out[i + 2]] = [out[i + 2]!, out[i + 1]!];
  return out;
};
