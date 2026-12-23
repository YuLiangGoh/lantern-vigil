import { BufferAttribute, BufferGeometry, Color, DataTexture, DoubleSide, Group, LinearFilter, Mesh, PlaneGeometry, RGBAFormat, ShaderMaterial, UnsignedByteType, Vector3, Vector4 } from 'three';
import { clamp, clamp01, dist, fbm, lerp, noise2, smooth } from '../core/math.ts';
import type { Biome, LevelDef } from '../data/types.ts';
import { buildPath, type Path } from '../sim/path.ts';
import { FIELD, G } from './globals.ts';
import { lit, litDepth } from './materials.ts';

const PX = 14; // splat texels per unit
const SW = Math.round(FIELD.w * PX), SH = Math.round(FIELD.d * PX);
const CELL = 0.25;
const GW = Math.round(FIELD.w / CELL) + 1, GH = Math.round(FIELD.d / CELL) + 1;
export const ROAD_W = 1.05;
export const WATER_Y = -0.3;

export interface Palette {
  a: string;
  b: string;
  c: string;
  road: string;
  roadDark: string;
  stone: string;
  rock: string;
  rockDark: string;
  bank: string;
  water: string;
  waterDeep: string;
  tuft: readonly string[];
}

/** A bridge: where the walking surface lies above the ground. */
interface Deck {
  x: number;
  z: number;
  c: number;
  s: number;
  len: number;
  rise: number;
}

export const PALETTES: Record<Biome, Palette> = {
  village: {
    a: '#8fb464', b: '#69995a', c: '#cbc47c', road: '#e2c89c', roadDark: '#c49f74', stone: '#cfc6b6', rock: '#a0937f', rockDark: '#5c5352',
    bank: '#b39c6e', water: '#4b9696', waterDeep: '#235668', tuft: ['#8eb85e', '#6fa256', '#b2c068', '#9cc069'],
  },
  river: {
    a: '#82ad74', b: '#5b8c6a', c: '#a9bc7c', road: '#c3bbae', roadDark: '#958e88', stone: '#d2cabd', rock: '#939493', rockDark: '#535863',
    bank: '#98987e', water: '#3a8a92', waterDeep: '#1a4660', tuft: ['#82b26e', '#629a69', '#9abb74', '#74a97a'],
  },
  desert: {
    a: '#ecc88f', b: '#dcae74', c: '#f6dfae', road: '#c79c70', roadDark: '#a07450', stone: '#dcbb92', rock: '#c07f52', rockDark: '#7d4733',
    bank: '#b98f5c', water: '#3c8f86', waterDeep: '#1d5560', tuft: ['#b7a255', '#9c9450', '#c9b468', '#a89a58'],
  },
  snow: {
    a: '#e9f0fa', b: '#c6d5ea', c: '#ffffff', road: '#aaa7b2', roadDark: '#7e7c8c', stone: '#9d9dab', rock: '#7b8296', rockDark: '#474d63',
    bank: '#b9c7dc', water: '#5fa3bd', waterDeep: '#2a5877', tuft: ['#b6c6c0', '#9db3b4', '#c8d3cf', '#a9bdb9'],
  },
};

/** The ground of one level: height, colour, cliffs and water. */
export class Land {
  readonly group = new Group();
  readonly roads: Path[];
  readonly palette: Palette;
  readonly ring = { value: new Vector4(0, 0, 0, 0) };
  readonly ringCol = { value: new Color('#ffd27a') };
  readonly ring2 = { value: new Vector4(0, 0, 0, 0) };
  readonly ring2Col = { value: new Color('#8fd0ff') };
  private road = new Float32Array(SW * SH).fill(9);
  private wet = new Float32Array(SW * SH).fill(9);
  private shade = new Float32Array(SW * SH);
  private wear = new Float32Array(SW * SH);
  private h = new Float32Array(GW * GH);
  private splat: DataTexture;
  private splatData = new Uint8Array(SW * SH * 4);
  hasWater = false;
  readonly decks: Deck[] = [];
  private rough: number;
  private falls: { x: number; z: number; dx: number; dz: number; w: number }[] = [];

  readonly level: LevelDef;
  /** `rough`: how far the drawn ground may be from the true height, in map units. */
  constructor(level: LevelDef, rough = 0.015) {
    this.level = level;
    this.rough = rough;
    this.palette = PALETTES[level.biome];
    this.roads = level.roads.map((r) => buildPath(r));
    this.fields();
    this.heights();
    this.splat = new DataTexture(this.splatData, SW, SH, RGBAFormat, UnsignedByteType);
    this.splat.minFilter = this.splat.magFilter = LinearFilter;
    this.group.add(this.ground());
    if (this.hasWater) this.group.add(this.water());
    if (this.falls.length) this.group.add(this.spill());
  }

  private stamp(buf: Float32Array, x: number, z: number, reach: number, f: (d: number, old: number, wx: number, wz: number) => number): void {
    const cx = (x - FIELD.x0) * PX, cy = (z - FIELD.z0) * PX, r = reach * PX;
    const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(SW - 1, Math.ceil(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(SH - 1, Math.ceil(cy + r));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const dx = (i + 0.5 - cx) / PX, dy = (j + 0.5 - cy) / PX, d = Math.sqrt(dx * dx + dy * dy);
      if (d <= reach) buf[j * SW + i] = f(d, buf[j * SW + i]!, x + dx, z + dy);
    }
  }

  private fields(): void {
    for (const p of this.roads) for (let i = 0; i < p.xs.length; i += 2) this.stamp(this.road, p.xs[i]!, p.ys[i]!, 4.2, (d, old) => Math.min(d, old));
    for (const p of this.level.scenery.pave ?? []) {
      const line = p.pts.length > 1 ? buildPath(p.pts) : { xs: [p.pts[0]![0]], ys: [p.pts[0]![1]] };
      for (let i = 0; i < line.xs.length; i += 2) this.stamp(this.road, line.xs[i]!, line.ys[i]!, p.w + 3, (d, old) => Math.min(old, Math.max(0.6, d - p.w + 1.05)));
    }
    for (const w of this.level.scenery.water ?? []) {
      this.hasWater = true;
      if (w.pond) {
        const [cx, cz] = w.pts[0]!;
        this.stamp(this.wet, cx, cz, w.w * 1.5 + 3, (_d, old, x, z) => {
          const a = Math.atan2(z - cz, x - cx), r = w.w * (1 + 0.28 * (noise2(Math.cos(a) * 1.7 + 9, Math.sin(a) * 1.7 + 4, this.level.scenery.seed) - 0.5) * 2);
          return Math.min(old, Math.hypot(x - cx, z - cz) - r);
        });
      } else {
        const p = buildPath(w.pts);
        const half = (i: number): number => w.w * (0.9 + 0.25 * noise2(i * 0.03, 3, this.level.scenery.seed));
        for (let i = 0; i < p.xs.length; i += 2) this.stamp(this.wet, p.xs[i]!, p.ys[i]!, half(i) + 3.2, (d, old) => Math.min(old, d - half(i)));
        // Where it runs over the edge it falls.
        if (!w.still) for (const way of [1, -1]) {
          let i = way > 0 ? p.xs.length - 1 : 0;
          while (i >= 0 && i < p.xs.length && this.inland(p.xs[i]!, p.ys[i]!) < 0.25) i -= way;
          if (i > 0 && i < p.xs.length - 1) this.falls.push({ x: p.xs[i]!, z: p.ys[i]!, dx: p.dx[i]! * way, dz: p.dy[i]! * way, w: half(i) });
        }
      }
    }
  }

  private sample(buf: Float32Array, x: number, z: number): number {
    const fx = clamp((x - FIELD.x0) * PX - 0.5, 0, SW - 1.001), fy = clamp((z - FIELD.z0) * PX - 0.5, 0, SH - 1.001);
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const a = j * SW + i;
    return lerp(lerp(buf[a]!, buf[a + 1]!, u), lerp(buf[a + SW]!, buf[a + SW + 1]!, u), v);
  }

  roadDist(x: number, z: number): number {
    return this.sample(this.road, x, z);
  }
  /** Below zero is water. */
  waterDist(x: number, z: number): number {
    return this.hasWater ? this.sample(this.wet, x, z) : 9;
  }
  /** Distance inside the edge of the island, below zero is over the cliff. */
  inland(x: number, z: number): number {
    const p = 3.4, ax = 23.4, az = 15.2;
    const r = ((Math.abs(x) / ax) ** p + (Math.abs(z) / az) ** p) ** (1 / p);
    const s = this.level.scenery.seed;
    const n = (fbm(x * 0.16 + 40, z * 0.16 + 40, 3, s) - 0.5) * 3.4 + (noise2(x * 0.7, z * 0.7, s + 3) - 0.5) * 0.7;
    return (1 - r) * 17 + n;
  }

  private rawHeight(x: number, z: number): number {
    const sc = this.level.scenery, s = sc.seed, snow = this.level.biome === 'desert' ? 1.5 : 1;
    let h = (fbm(x * 0.13, z * 0.13, 4, s) - 0.46) * 1.7 * snow;
    for (const k of sc.hills ?? []) {
      const d = dist(x, z, k.x, k.y) / k.r;
      if (d < 1) h += k.h * (1 - d * d) ** 2 * (0.75 + 0.5 * noise2(x * 0.5, z * 0.5, s + 7));
    }
    const rd = this.roadDist(x, z);
    h *= smooth(1.1, 3.6, rd);
    for (const k of sc.pits ?? []) {
      const out = Math.max(Math.abs(x - k.x) - k.w, Math.abs(z - k.y) - k.h) + (noise2(x * 1.3, z * 1.3, s + 8) - 0.5) * 0.35;
      h = lerp(-k.deep + (noise2(x * 0.8, z * 0.8, s + 9) - 0.5) * 0.12, h * smooth(0, 2.4, out), smooth(-0.3, 0.3, out));
    }
    for (const [px, pz] of this.level.plots) h *= smooth(1.25, 2.7, dist(x, z, px, pz));
    for (const [px, pz] of this.level.posts) h *= smooth(0.3, 1.1, dist(x, z, px, pz));
    // A worn road sits a little lower than the grass.
    h -= 0.09 * (1 - smooth(0.55, 1.25, rd));
    const wd = this.waterDist(x, z);
    if (wd < 1.1) h = lerp(-1.05, Math.min(h, 0.5), smooth(-0.75, 0.75, wd));
    // The edge: cliffs, except where a road leaves along a narrow ridge.
    const land = this.inland(x, z);
    const ridge = 1.75 + (noise2(x * 0.9, z * 0.9, s + 5) - 0.5) * 0.9 - rd;
    const keep = Math.max(land, ridge);
    if (land < 0) h -= smooth(0, 9, -land) * 3.2;
    if (keep < 0) {
      const e = -keep;
      h -= Math.min(15, e ** 0.72 * 5.2 + noise2(x * 1.1, z * 1.1, s + 6) * 1.4 * Math.min(1, e));
    }
    return h;
  }

  private heights(): void {
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) this.h[j * GW + i] = this.rawHeight(FIELD.x0 + i * CELL, FIELD.z0 + j * CELL);
  }

  heightAt(x: number, z: number): number {
    const fx = clamp((x - FIELD.x0) / CELL, 0, GW - 1.001), fy = clamp((z - FIELD.z0) / CELL, 0, GH - 1.001);
    const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, a = j * GW + i;
    return lerp(lerp(this.h[a]!, this.h[a + 1]!, u), lerp(this.h[a + GW]!, this.h[a + GW + 1]!, u), v);
  }

  /** What feet stand on: the ground, or a bridge over it. */
  floorAt(x: number, z: number): number {
    let y = this.heightAt(x, z);
    for (const d of this.decks) {
      const dx = x - d.x, dz = z - d.z, u = (dx * d.c + dz * d.s) / d.len, v = dz * d.c - dx * d.s;
      if (Math.abs(u) < 0.5 && Math.abs(v) < 1.35) y = Math.max(y, 0.05 + d.rise * Math.cos(u * Math.PI));
    }
    return y;
  }
  /** Where roads cross water. */
  crossings(): { x: number; z: number; r: number; len: number; rise: number }[] {
    const out: { x: number; z: number; r: number; len: number; rise: number }[] = [];
    if (!this.hasWater) return out;
    for (const p of this.roads) {
      let from = -1;
      for (let i = 0; i < p.xs.length; i++) {
        const wet = this.waterDist(p.xs[i]!, p.ys[i]!) < 0.95;
        if (wet && from < 0) from = i;
        if ((!wet || i === p.xs.length - 1) && from >= 0) {
          const ax = p.xs[from]!, az = p.ys[from]!, bx = p.xs[i]!, bz = p.ys[i]!, len = dist(ax, az, bx, bz) + 0.8, x = (ax + bx) / 2, z = (az + bz) / 2;
          from = -1;
          if (len < 1.6 || out.some((o) => dist(o.x, o.z, x, z) < 1.6)) continue;
          out.push({ x, z, r: Math.atan2(bz - az, bx - ax), len, rise: Math.min(0.62, len * 0.1) });
        }
      }
    }
    for (const o of out) this.decks.push({ x: o.x, z: o.z, c: Math.cos(o.r), s: Math.sin(o.r), len: o.len, rise: o.rise });
    return out;
  }

  /** Darken the ground under something, so it looks planted. */
  ground0(x: number, z: number, r: number, k: number): void {
    this.stamp(this.shade, x, z, r, (d, old) => Math.min(0.8, old + k * (1 - d / r) ** 1.5 * (1 - old)));
  }
  /** Bare, trodden earth. */
  tread(x: number, z: number, r: number, k = 1): void {
    this.stamp(this.wear, x, z, r, (d, old) => Math.max(old, k * smooth(r, r * 0.55, d)));
  }

  /** Call once everything is placed. */
  finish(): void {
    const d = this.splatData;
    if (this.hasWater) for (let j = 0; j < SH; j++) for (let i = 0; i < SW; i++) {
      const at = j * SW + i;
      if (this.wet[at]! < 1.5) {
        const over = -this.inland(FIELD.x0 + (i + 0.5) / PX, FIELD.z0 + (j + 0.5) / PX) - 0.1;
        if (over > 0) this.wet[at] = Math.max(this.wet[at]!, over * 1.4);
      }
    }
    for (let i = 0; i < SW * SH; i++) {
      d[i * 4] = 255 * clamp01(this.road[i]! / 4);
      d[i * 4 + 1] = 255 * clamp01((this.wet[i]! + 2) / 4);
      d[i * 4 + 2] = 255 * clamp01(this.shade[i]!);
      d[i * 4 + 3] = 255 * clamp01(this.wear[i]!);
    }
    this.splat.needsUpdate = true;
  }

  /**
   * Triangles of the ground, with flat squares of the grid merged. Every square takes in all points that its
   * neighbours use on the common side, so squares of different size meet without cracks.
   */
  private merged(pos: Float32Array): number[] {
    const used = new Uint8Array(GW * GH), leaves: [number, number, number][] = [], idx: number[] = [];
    const flat = (i: number, j: number, s: number): boolean => {
      const a = (j * GW + i) * 3, b = a + s * 3, c = a + s * GW * 3, d = c + s * 3;
      // Cliffs are far below and in the mist, so they may be rougher.
      const top = Math.max(pos[a + 1]!, pos[b + 1]!, pos[c + 1]!, pos[d + 1]!), tol = this.rough * (1 + 9 * smooth(-1.2, -4, top) + 15 * smooth(-4, -8, top));
      for (let v = 0; v <= s; v++) for (let u = 0; u <= s; u++) {
        const p = ((j + v) * GW + i + u) * 3, x = u / s, z = v / s;
        for (let k = 0; k < 3; k++) if (Math.abs(lerp(lerp(pos[a + k]!, pos[b + k]!, x), lerp(pos[c + k]!, pos[d + k]!, x), z) - pos[p + k]!) > tol) return false;
      }
      return true;
    };
    const split = (i: number, j: number, s: number): void => {
      if (s === 1 || flat(i, j, s)) {
        const a = j * GW + i, q = [a, a + s, a + s * GW, a + s * GW + s];
        if (q.every((p) => pos[p * 3 + 1]! < -13)) return;
        for (const p of q) used[p] = 1;
        leaves.push([i, j, s]);
        return;
      }
      s /= 2;
      split(i, j, s);
      split(i + s, j, s);
      split(i, j + s, s);
      split(i + s, j + s, s);
    };
    for (let j = 0; j < GH - 1; j += 8) for (let i = 0; i < GW - 1; i += 8) split(i, j, 8);
    for (const [i, j, s] of leaves) {
      const a = j * GW + i, rim: number[] = [];
      const side = (from: number, step: number): void => {
        for (let k = 0; k < s; k++) if (used[from + k * step]) rim.push(from + k * step);
      };
      side(a, GW);
      side(a + s * GW, 1);
      side(a + s * GW + s, -GW);
      side(a + s, -1);
      if (rim.length === 4) idx.push(rim[0]!, rim[1]!, rim[3]!, rim[3]!, rim[1]!, rim[2]!);
      else {
        const mid = a + (s / 2) * GW + s / 2;
        rim.forEach((p, k) => idx.push(mid, p, rim[(k + 1) % rim.length]!));
      }
    }
    return idx;
  }

  private ground(): Mesh {
    const pos = new Float32Array(GW * GH * 3), nor = new Float32Array(GW * GH * 3), col = new Float32Array(GW * GH * 3).fill(1), ext = new Float32Array(GW * GH * 3);
    const s = this.level.scenery.seed;
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
      const k = (j * GW + i) * 3;
      const x = FIELD.x0 + i * CELL, z = FIELD.z0 + j * CELL, y = this.h[j * GW + i]!;
      // Push cliff faces around so they read as rock and not as a grid.
      const cliff = smooth(-1.5, -5, y);
      pos[k] = x + (noise2(y * 0.9 + 3, z * 0.8, s + 11) - 0.5) * 1.6 * cliff;
      pos[k + 1] = y;
      pos[k + 2] = z + (noise2(x * 0.8, y * 0.9 + 9, s + 12) - 0.5) * 1.6 * cliff;
    }
    const idx: number[] = [];
    for (let j = 0; j < GH - 1; j++) for (let i = 0; i < GW - 1; i++) {
      const a = j * GW + i, b = a + 1, c = a + GW, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 3));
    g.setAttribute('color', new BufferAttribute(col, 3));
    g.setAttribute('aExt', new BufferAttribute(ext, 3));
    g.setIndex(idx);
    // Shade with the normals of the full grid, then draw flat places with few triangles.
    g.computeVertexNormals();
    g.setIndex(this.merged(pos));
    const P = this.palette, c = (hex: string): { value: Color } => ({ value: new Color(hex) });
    const style = {
      rim: 0.35,
      uniforms: {
        uSplat: { value: this.splat }, uA: c(P.a), uB: c(P.b), uC: c(P.c), uRoad: c(P.road), uRoadDark: c(P.roadDark), uStone: c(P.stone),
        uRock: c(P.rock), uRockDark: c(P.rockDark), uBank: c(P.bank), uDeep: c(P.waterDeep),
        uPaved: { value: this.level.scenery.paved ? 1 : 0 }, uSand: { value: this.level.biome === 'desert' ? 1 : 0 }, uWhite: { value: this.level.biome === 'snow' ? 1 : 0 },
        uRing: this.ring, uRingCol: this.ringCol, uRing2: this.ring2, uRing2Col: this.ring2Col,
      },
      pars: GROUND_PARS,
      color: GROUND_COLOR,
      after: GROUND_AFTER,
    };
    const m = new Mesh(g, lit(style));
    m.customDepthMaterial = litDepth();
    m.receiveShadow = true;
    m.castShadow = true;
    m.name = 'ground';
    return m;
  }

  private water(): Mesh {
    const P = this.palette;
    const mat = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uSplat: { value: this.splat }, uTime: G.uTime, uNoise: G.uNoise, uLight: G.uLight, uField: G.uField, uSky: G.uSky, uSunCol: G.uSunCol, uSunDir: G.uSunDir, uMist: G.uMist,
        uShallow: { value: new Color(P.water) }, uDeep: { value: new Color(P.waterDeep) }, uIce: { value: this.level.biome === 'snow' ? 1 : 0 },
      },
      vertexShader: /* glsl */ `
        varying vec3 vW;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.);
          vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vW;
        uniform sampler2D uSplat, uNoise, uLight;
        uniform vec4 uField;
        uniform float uTime, uIce;
        uniform vec3 uSky, uSunCol, uSunDir, uShallow, uDeep, uMist;
        void main() {
          vec2 suv = (vW.xz - uField.xy) * uField.zw;
          float wd = texture2D(uSplat, suv).g * 4. - 2.;
          vec4 a = texture2D(uNoise, vW.xz * 0.07 + vec2(uTime * 0.012, uTime * 0.007));
          vec4 b = texture2D(uNoise, vW.zx * 0.13 - vec2(uTime * 0.015, -uTime * 0.009));
          float edge = wd + (a.r - .5) * .25;
          if (edge > .34) discard;
          vec2 nr = (vec2(a.r, b.r) - .5) * 1.0 * (1. - uIce * .8);
          vec3 n = normalize(vec3(nr.x, 1., nr.y));
          vec3 v = normalize(cameraPosition - vW);
          float fr = pow(1. - max(dot(n, v), 0.), 3.) * .8 + .16;
          float deep = smoothstep(.2, -1.3, wd);
          vec3 col = mix(uShallow, uDeep, deep) * (uSky * .55 + uSunCol * .32);
          vec3 r = reflect(-v, n);
          col = mix(col, uSky * 1.15, fr);
          float spec = pow(max(dot(r, normalize(uSunDir)), 0.), 90.);
          col += uSunCol * spec * 2.2;
          // Lamps on the bank smear toward the viewer, as they do on real water.
          vec3 glow = vec3(0.);
          for (int i = 0; i < 5; i++) {
            vec2 q = vW.xz + nr * 1.6 + vec2(0., -float(i) * .75);
            glow += texture2D(uLight, (q - uField.xy) * uField.zw).rgb * (1. - float(i) * .16);
          }
          col += glow * .17 * (.65 + .7 * b.r);
          float foam = smoothstep(.02, .2, edge + (b.b - .5) * .22) * .55;
          float line = smoothstep(.06, .0, abs(fract(wd * 1.1 + uTime * .1) - .5) - .02 + a.b * .08) * smoothstep(-.9, 0., wd) * .13;
          col += (foam + line) * (uSky * .7 + uSunCol * .3);
          if (uIce > .5) col = mix(col, (uSky + uSunCol * .5) * vec3(.62, .78, .9), .55 * smoothstep(.3, .8, b.r + .2));
          float alpha = smoothstep(.34, .16, edge) * mix(.62, .95, deep);
          gl_FragColor = vec4(col, alpha);
        }`,
    });
    const m = new Mesh(new PlaneGeometry(FIELD.w, FIELD.d).rotateX(-Math.PI / 2).translate(FIELD.x0 + FIELD.w / 2, WATER_Y, FIELD.z0 + FIELD.d / 2), mat);
    m.name = 'water';
    m.renderOrder = 1;
    return m;
  }

  /** Rivers pour off the edge of the land into the clouds. */
  private spill(): Mesh {
    const pos: number[] = [], uv: number[] = [], idx: number[] = [], nu = 10, nv = 16;
    for (const f of this.falls) {
      const b = pos.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = i / nu - 0.5, v = j / nv, t = v * 1.75, wide = f.w * 2 * (1 + 0.16 * v), bow = 0.22 * Math.cos(u * Math.PI);
        const out = -1.3 + Math.min(t, 0.35) * 3.2 + Math.max(0, t - 0.35) * 0.95 + bow, drop = t < 0.35 ? 0.02 : 4.9 * (t - 0.35) ** 2 * 1.6;
        pos.push(f.x + f.dx * out - f.dz * u * wide, WATER_Y + 0.03 - drop, f.z + f.dz * out + f.dx * u * wide);
        uv.push(u + 0.5, v);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = b + j * (nu + 1) + i;
        idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(idx);
    const P = this.palette;
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false, side: DoubleSide,
      uniforms: { uTime: G.uTime, uNoise: G.uNoise, uSky: G.uSky, uSunCol: G.uSunCol, uA: { value: new Color(P.water) }, uB: { value: new Color(P.waterDeep) } },
      vertexShader: 'varying vec2 vU; varying float vY; void main() { vU = uv; vY = position.y; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 vU; varying float vY; uniform sampler2D uNoise; uniform float uTime; uniform vec3 uSky, uSunCol, uA, uB;
        void main() {
          float t = sqrt(vU.y);
          vec4 a = texture2D(uNoise, vec2(vU.x * .55, t * .5 - uTime * .33)), b = texture2D(uNoise, vec2(vU.x * 1.4 + .3, t * .9 - uTime * .5));
          float streak = smoothstep(.42, .78, a.r * .6 + b.r * .5), lip = smoothstep(.0, .3, vU.y);
          vec3 c = mix(uB, uA, .45 + .4 * a.r) * (uSky * .6 + uSunCol * .35);
          c = mix(c, uSky * .95 + uSunCol * .5, streak * (.25 + .6 * lip));
          float edge = smoothstep(0., .1, vU.x + (a.b - .5) * .12) * smoothstep(1., .9, vU.x + (b.b - .5) * .12);
          float alpha = edge * smoothstep(.0, .06, vU.y) * mix(.92, .0, smoothstep(.45, 1., vU.y + (b.r - .5) * .3));
          if (alpha < .02) discard;
          gl_FragColor = vec4(c, alpha);
        }`,
    });
    const m = new Mesh(g, mat);
    m.name = 'falls';
    m.renderOrder = 2;
    m.frustumCulled = false;
    return m;
  }

  showRing(which: 1 | 2, x: number, z: number, r: number, color?: string): void {
    const ring = which === 1 ? this.ring : this.ring2, col = which === 1 ? this.ringCol : this.ring2Col;
    ring.value.set(x, z, r, r > 0 ? 1 : 0);
    if (color) col.value.set(color);
  }

  dispose(): void {
    this.splat.dispose();
    this.group.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose();
        o.material.dispose();
      }
    });
  }
}

export const UP = new Vector3(0, 1, 0);

const GROUND_PARS = /* glsl */ `
uniform sampler2D uSplat;
uniform vec3 uA, uB, uC, uRoad, uRoadDark, uStone, uRock, uRockDark, uBank, uDeep;
uniform float uPaved, uSand, uWhite;
uniform vec4 uRing, uRing2;
uniform vec3 uRingCol, uRing2Col;
float gRoad;
vec3 ringGlow(vec4 r, vec3 c, vec2 p, float t) {
  if (r.w <= 0.) return vec3(0.);
  float d = distance(p, r.xy);
  float w = fwidth(d) * 1.2 + .025;
  float a = atan(p.y - r.y, p.x - r.x);
  float dash = smoothstep(.0, .12, abs(fract(a * r.z * .9 / 3.14159 * 1.0 + t * .06) - .5) - .14);
  float line = smoothstep(w + .05, .05, abs(d - r.z)) * (.55 + .45 * dash);
  float fillIn = smoothstep(r.z, r.z - .02, d) * (.05 + .10 * smoothstep(r.z - 1.6, r.z, d));
  return c * (line * 1.1 + fillIn);
}
`;

const GROUND_COLOR = /* glsl */ `
{
  vec2 p = vWP.xz;
  vec4 sp = texture2D(uSplat, (p - uField.xy) * uField.zw);
  float road = sp.r * 4., wd = sp.g * 4. - 2.;
  vec4 n1 = texture2D(uNoise, p * .031);
  vec4 n2 = texture2D(uNoise, p * .115 + .37);
  vec4 n3 = texture2D(uNoise, p * .46);
  // Meadow: three tones laid over each other like wash, with dabs of a broad brush on top.
  vec3 land = mix(uB, uA, smoothstep(.3, .66, n1.r * .65 + n2.r * .35));
  land = mix(land, uC, smoothstep(.56, .86, n2.r * .7 + n3.r * .3) * .5);
  vec4 dab = texture2D(uNoise, p * .19 + n2.rb * .03);
  land *= 1. + (dab.a - .5) * .17 * smoothstep(.05, .3, dab.g);
  land *= .93 + .14 * n3.b;
  if (uSand > .5) {
    float rip = sin((p.y * 1.7 + p.x * .5 + n2.r * 5.) * 3.2);
    land *= .96 + .05 * rip;
  }
  // Worn ground around buildings and plots.
  float worn = smoothstep(.25, .75, sp.a + (n3.r - .5) * .5);
  land = mix(land, mix(uRoad, land, .3) * (.9 + .12 * n3.b), worn * .72);
  // The road.
  float e = road - 1.04 - (n2.r - .5) * .55 - (n3.r - .5) * .3;
  gRoad = 1. - smoothstep(-.08, .07, e);
  vec3 dirt = mix(uRoadDark, uRoad, smoothstep(.12, .62, n2.r * .62 + n1.b * .38));
  dirt *= 1. + (dab.a - .5) * .1 * smoothstep(.05, .3, dab.g);
  dirt = mix(dirt, uRoad * 1.06, smoothstep(.75, .1, road) * .4);
  float rut = smoothstep(.15, .0, abs(abs(road) - .44) - n3.r * .08);
  dirt *= 1. - rut * .09;
  vec4 peb = texture2D(uNoise, p * .62);
  dirt = mix(dirt, uStone * (.9 + .2 * peb.a), step(.87, peb.a) * smoothstep(.22, .4, peb.g) * .6 * (1. - uPaved));
  // Flagstones: whole slabs where paved, a few stepping stones elsewhere.
  vec4 st = texture2D(uNoise, p * mix(.088, .105, uPaved));
  float slab = smoothstep(.07, .2, st.g);
  vec3 stone = uStone * (.8 + .3 * st.a) * (.92 + .12 * n3.b);
  float has = max(uPaved, step(.74, st.a) * (1. - uSand));
  dirt = mix(dirt * mix(1., .74, uPaved), stone, slab * has * smoothstep(1.02, .8, road + (st.a - .5) * .3));
  // A soft worn lip where grass meets the road.
  dirt *= 1. - .16 * smoothstep(-.3, -.02, e);
  land *= 1. - .2 * smoothstep(.3, .0, e) * (1. - uWhite * .4);
  vec3 c = mix(land, dirt, gRoad);
  // Banks and the river bed.
  float bk = smoothstep(.75, .18, wd + (n3.r - .5) * .4);
  c = mix(c, uBank * (.78 + .34 * n3.b), bk * (1. - gRoad * .6));
  c = mix(c, uDeep * .8, smoothstep(.05, -.6, wd));
  // Rock on steep faces, in layers.
  float steep = smoothstep(.80, .56, vWN.y + (n3.r - .5) * .18);
  float layer = texture2D(uNoise, vec2(p.x * .05 + p.y * .05, vWP.y * .13)).r;
  float crack = texture2D(uNoise, vec2((p.x + p.y) * .16, vWP.y * .22)).g;
  vec3 rock = mix(uRockDark, uRock, smoothstep(.25, .75, layer)) * (.62 + .5 * smoothstep(.0, .35, crack)) * (.85 + .3 * n3.b);
  rock = mix(rock, land, smoothstep(.62, .82, vWN.y) * .5);
  c = mix(c, rock, steep);
  c *= 1. - sp.b * .62;
  diffuseColor.rgb = c;
}
`;

const GROUND_AFTER = /* glsl */ `
  outgoingLight += ringGlow(uRing, uRingCol, vWP.xz, uTime) + ringGlow(uRing2, uRing2Col, vWP.xz, uTime);
`;
