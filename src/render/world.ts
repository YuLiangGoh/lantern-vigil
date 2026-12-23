import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, Points, Quaternion, ShaderMaterial, Vector3, type Material } from 'three';
import { clamp, dist, fbm, hash, lerp, noise2, smooth } from '../core/math.ts';
import { Rng } from '../core/rng.ts';
import type { Biome, LevelDef, PropKind } from '../data/types.ts';
import { buildPath, spotAt } from '../sim/path.ts';
import { G } from './globals.ts';
import { earcut, Kit } from './kit.ts';
import { Land, WATER_Y } from './land.ts';
import { lit, litDepth } from './materials.ts';
import { bridge } from './models/far.ts';
import { broad, buildProp, bush, pine, poplar, ROCK, rock, willow } from './models/props.ts';
import type { Quality } from './stage.ts';

const Y = new Vector3(0, 1, 0);

/** What grows by itself in each land: trees with their share, then how many bushes and rocks go with them. */
const WILD: Record<Biome, { trees: [string, number][]; bush: number; rock: number; groves: number }> = {
  village: { trees: [['pine', 4], ['broad', 5]], bush: 1, rock: 0.5, groves: 13 },
  river: { trees: [['broad', 4], ['willow', 2], ['pine', 2]], bush: 1, rock: 0.5, groves: 11 },
  desert: { trees: [['poplar', 1]], bush: 0.7, rock: 1.3, groves: 7 },
  snow: { trees: [['pine', 1]], bush: 0, rock: 0.8, groves: 15 },
};
const TALL = new Set(['pine', 'broad', 'willow', 'poplar']);

/** Where a rooster would stand: the building nearest to the end of the road. */
const PERCH = new Set<PropKind>(['gate', 'arch', 'temple', 'beacon', 'ding', 'house', 'statue']);
const perchOf = (level: LevelDef): number => {
  const p = buildPath(level.roads[0]!), at = spotAt(p, Math.max(0, p.len - 1), 0, { x: 0, y: 0, dx: 1, dy: 0 });
  let best = -1, near = Infinity;
  (level.scenery.props ?? []).forEach((q, i) => {
    const d = dist(q.x, q.y, clamp(at.x, -18, 18), clamp(at.y, -10, 10));
    if (PERCH.has(q.k) && d < near) {
      near = d;
      best = i;
    }
  });
  return best;
};

/** Builds and owns everything about a level that doesn't change during the battle. */
export class World {
  readonly group = new Group();
  readonly land: Land;
  private mats: Material[] = [];
  private quality: Quality;
  readonly level: LevelDef;
  /** Lamps of the scenery: x, z, radius, strength. They only look nice; the rules don't count them. */
  readonly lamps: [number, number, number, number][] = [];
  /** The rooftop where the rooster crows at dawn. */
  perch: readonly [number, number, number] = [0, 3, 0];

  constructor(level: LevelDef, quality: Quality) {
    this.level = level;
    this.quality = quality;
    this.land = new Land(level, { low: 0.045, medium: 0.03, high: 0.015 }[quality]);
    this.group.add(this.land.group);
    const snowy = level.biome === 'snow';
    G.uSnow.value = snowy ? 1 : 0;
    const still = lit({ snowy });
    const depth = litDepth();
    this.mats.push(still, depth);

    const kit = new Kit(), pools: { pts: [number, number][]; y: number; m: Matrix4 }[] = [];
    const rng = new Rng(level.scenery.seed * 7919), roost = perchOf(level);
    const taken: [number, number, number][] = [];
    for (const p of level.plots) taken.push([p[0], p[1], 1.7]);
    for (const p of level.posts) taken.push([p[0], p[1], 0.7]);
    (level.scenery.props ?? []).forEach((p, i) => {
      const y = p.k === 'boat' || p.k === 'lotus' || p.k === 'jetty' ? WATER_Y : p.k === 'lock' ? 0 : this.land.heightAt(p.x, p.y), s = p.s ?? 1;
      const at = { at: [p.x, y, p.y] as const, rot: [0, -(p.r ?? 0), 0] as const, s };
      let shade = 0;
      const from = kit.triangles;
      kit.group(at, () => {
        shade = buildProp(kit, p.k, p.v ?? i, level.biome, (pts, py) => pools.push({ pts, y: py, m: new Matrix4().compose(new Vector3(p.x, y, p.y), new Quaternion().setFromAxisAngle(Y, -(p.r ?? 0)), new Vector3(s, s, s)) }));
      });
      if (i === roost) this.perch = [p.x, Math.max(1, kit.topAt(p.x, p.y, from)), p.y];
      for (const [lx, lz, lr, lp] of LAMPS[p.k] ?? []) {
        const c = Math.cos(p.r ?? 0), n = Math.sin(p.r ?? 0);
        this.lamps.push([p.x + (lx * c - lz * n) * s, p.y + (lx * n + lz * c) * s, lr * s, lp]);
      }
      const foot = FOOT[p.k] ?? 1;
      taken.push([p.x, p.y, foot * s]);
      if (shade > 0) this.land.ground0(p.x, p.y, shade * s * 1.25, 0.72);
      if (p.k === 'house' || p.k === 'shop' || p.k === 'stall' || p.k === 'well') this.land.tread(p.x, p.y, foot * s * 1.5, 0.9);
    });
    for (const p of level.plots) {
      this.land.tread(p[0], p[1], 1.9, 0.8);
      this.land.ground0(p[0], p[1], 1.6, 0.22);
    }
    for (const b of this.land.crossings()) {
      kit.group({ at: [b.x, 0, b.z], rot: [0, -b.r, 0] }, () => bridge(kit, b.len, b.rise, level.biome === 'river' ? 'stone' : level.biome === 'desert' ? 'brick' : 'wood'));
      taken.push([b.x, b.z, b.len * 0.5 + 0.4]);
    }
    this.scatter(rng, taken, still, depth, snowy);
    const mesh = new Mesh(kit.build(), still);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.customDepthMaterial = depth;
    mesh.frustumCulled = false;
    this.group.add(mesh);
    if (pools.length) this.group.add(this.pools(pools));
    this.group.add(this.peaks(), this.banks());
    this.grass(rng, taken, snowy);
    this.air();
    this.land.finish();
  }

  /** Groves with bushes at their feet and a stone or two, and open meadow between them. Never in front of the road. */
  private scatter(rng: Rng, taken: [number, number, number][], mat: Material, depth: Material, snowy: boolean): void {
    const { land, level } = this, biome = level.biome, W = WILD[biome];
    const spots = new Map<string, { x: number; z: number; y: number; s: number; r: number }[]>();
    const put = (kind: string, x: number, z: number, s: number): boolean => {
      const tall = TALL.has(kind), room = (tall ? 0.8 : kind === 'rock' ? 0.55 : 0.5) * s;
      if (land.inland(x, z) < (tall ? 0.7 : 0.4)) return false;
      if (land.roadDist(x, z) < (tall ? 2.0 : 1.5)) return false;
      // Something tall south of the road would hide it from the camera.
      if (tall && (land.roadDist(x, z - 1.4) < 1.4 || land.roadDist(x, z - 2.4) < 1.3 || land.roadDist(x, z - 3.2) < 0.9)) return false;
      if (land.waterDist(x, z) < (kind === 'willow' ? 0.35 : 0.6)) return false;
      const y = land.heightAt(x, z);
      if (y < -0.7 || Math.abs(land.heightAt(x + 0.5, z) - y) > 0.5) return false;
      if (taken.some(([a, b, r]) => dist(a, b, x, z) < r + room || (tall && r > 1.2 && Math.abs(a - x) < r && z - b > 0 && z - b < r + 2.2))) return false;
      taken.push([x, z, room]);
      const key = `${kind}:${Math.floor(rng.next() * 3)}`;
      if (!spots.has(key)) spots.set(key, []);
      spots.get(key)!.push({ x, z, y, s, r: rng.range(0, 6.28) });
      land.ground0(x, z, (tall ? 1.5 : 0.75) * s, tall ? 0.5 : 0.4);
      return true;
    };
    const near = (x: number, z: number, r: number): [number, number] => {
      const a = rng.range(0, 6.283), d = r * Math.sqrt(rng.next());
      return [x + Math.cos(a) * d, z + Math.sin(a) * d * 0.8];
    };
    const total = W.trees.reduce((q, t) => q + t[1], 0), centers: [number, number][] = [];
    const groves = Math.round(W.groves * (level.scenery.wild ?? 1));
    for (let g = 0; g < groves; g++) {
      // The best of many random places: far from the road and from other groves, close to the rim.
      let best: [number, number] | null = null, top = -Infinity;
      for (let i = 0; i < 26; i++) {
        const x = rng.range(-23, 23), z = rng.range(-15.5, 14.5), rim = land.inland(x, z);
        if (rim < 1 || land.waterDist(x, z) < 0.8) continue;
        const far = Math.min(5, land.roadDist(x, z)), alone = Math.min(9, ...centers.map(([a, b]) => dist(a, b, x, z)));
        const v = far * 1.1 + alone * 1.25 + smooth(6, 1, rim) * 3 + rng.next() * 2;
        if (v > top) {
          top = v;
          best = [x, z];
        }
      }
      if (!best) continue;
      centers.push(best);
      const [cx, cz] = best;
      let w = rng.next() * total, kind = W.trees[0]![0];
      for (const [k, share] of W.trees) {
        w -= share;
        if (w <= 0) {
          kind = k;
          break;
        }
      }
      const n = 2 + Math.floor(rng.next() * 4);
      for (let i = 0, got = 0; i < n * 5 && got < n; i++) if (put(kind, ...near(cx, cz, 1.2 + n * 0.45), rng.range(0.82, 1.22))) got++;
      for (let i = 0, got = 0; i < 12 && got < Math.round(3 * W.bush); i++) if (put('bush', ...near(cx, cz, 2.8), rng.range(0.8, 1.2))) got++;
      for (let i = 0, got = 0; i < 6 && got < (rng.next() < W.rock ? 1 : 0); i++) if (put('rock', ...near(cx, cz, 2.6), rng.range(0.8, 1.35))) got++;
    }
    // Small things alone in the open, so the meadow is not a carpet.
    for (let i = 0, got = 0; i < 160 && got < 15; i++) {
      const x = rng.range(-22, 22), z = rng.range(-14, 14);
      if (centers.some(([a, b]) => dist(a, b, x, z) < 3)) continue;
      const s = rng.range(0.7, 1.05), r = rng.next() < W.rock / (W.rock + W.bush);
      const kinds = snowy ? (['rock', 'rock'] as const) : r ? (['rock', 'bush'] as const) : (['bush', 'rock'] as const);
      if (put(kinds[0], x, z, s)) {
        got++;
        if (rng.chance(0.45)) put(kinds[1], x + rng.range(-0.9, 0.9), z + rng.range(0.3, 0.8), s * 0.75);
      }
    }
    const m = new Matrix4(), q = new Quaternion(), tint = new Color();
    for (const [key, list] of spots) {
      const [kind, vs] = key.split(':') as [string, string], v = Number(vs), k = new Kit();
      if (kind === 'pine') pine(k, v + (biome === 'snow' ? 10 : 0));
      else if (kind === 'broad') broad(k, v, biome === 'river' ? ['#2f6650', '#5b9464', '#a2cc80'] : v === 2 ? ['#5c7a34', '#93ac4a', '#d2d86c'] : undefined);
      else if (kind === 'willow') willow(k, v);
      else if (kind === 'poplar') poplar(k, v);
      else if (kind === 'bush') {
        const [a, b, c] = biome === 'desert' ? ['#8a7a42', '#b3a257', '#dccb82'] : biome === 'river' ? ['#2f6350', '#5a9468', '#98c684'] : ['#3a6b40', '#6a9c50', '#aacb72'];
        bush(k, v, a!, b!, c!, biome === 'desert' ? undefined : ['#ff8f9f', '#fff4d8', '#f2603c'][v]);
      } else rock(k, v, ...ROCK[biome]);
      const inst = new InstancedMesh(k.build(), mat, list.length);
      list.forEach((p, i) => {
        m.compose(new Vector3(p.x, p.y - 0.05, p.z), q.setFromAxisAngle(Y, p.r), new Vector3(p.s, p.s * (0.92 + 0.16 * hash(i, 3)), p.s));
        inst.setMatrixAt(i, m);
        const t = 0.9 + 0.2 * hash(i, 9);
        inst.setColorAt(i, tint.setRGB(t * (0.96 + 0.1 * hash(i, 4)), t, t * 0.96));
      });
      inst.castShadow = inst.receiveShadow = true;
      inst.customDepthMaterial = depth;
      inst.frustumCulled = false;
      this.group.add(inst);
    }
  }

  private grass(rng: Rng, taken: [number, number, number][], snowy: boolean): void {
    const { land, level } = this, P = land.palette;
    const count = { low: 2200, medium: 6500, high: 12000 }[this.quality] * (level.biome === 'desert' ? 0.22 : level.biome === 'snow' ? 0.3 : 1);
    const k = new Kit(), p: number[] = [], n: number[] = [], t: number[] = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + 0.3, c = Math.cos(a), s = Math.sin(a), l = 0.09 + 0.05 * hash(i, 1), h = 0.24 + 0.14 * hash(i, 2), w = 0.028;
      const b = p.length / 3, ox = c * 0.05, oz = s * 0.05;
      p.push(ox - s * w, -0.03, oz + c * w, ox + s * w, -0.03, oz - c * w, ox + c * l, h, oz + s * l);
      for (let q = 0; q < 3; q++) n.push(c * 0.2, 1, s * 0.2);
      t.push(b, b + 1, b + 2, b, b + 2, b + 1);
    }
    k.mesh(p, n, t, '#ffffff', { sway: 0.13, grad: [0.62, 1.12] });
    const tones = P.tuft.map((c) => new Color(c)), spots: Matrix4[] = [], cols: Color[] = [];
    const flowers = level.biome === 'village' ? ['#ffe27a', '#ffffff', '#ff9ab0'] : level.biome === 'river' ? ['#d8b4ff', '#ffffff'] : [];
    const fs: Matrix4[] = [], fc: Color[] = [];
    for (let i = 0; i < count * 2.2 && spots.length < count; i++) {
      const x = rng.range(-24, 24), z = rng.range(-16.5, 16);
      if (land.inland(x, z) < 0.15) continue;
      const rd = land.roadDist(x, z);
      if (rd < 1.12 + 0.35 * noise2(x * 2, z * 2, 5) || land.waterDist(x, z) < 0.3) continue;
      const thick = fbm(x * 0.3, z * 0.3, 3, level.scenery.seed + 90);
      if (rng.next() > smooth(0.2, 0.62, thick) + 0.2) continue;
      if (level.plots.some(([a, b]) => dist(a, b, x, z) < 1.35)) continue;
      if (taken.some(([a, b, r]) => r > 1.75 && dist(a, b, x, z) < r * 0.82)) continue;
      const y = land.heightAt(x, z);
      if (Math.abs(land.heightAt(x + 0.4, z) - y) > 0.4 || Math.abs(land.heightAt(x, z + 0.4) - y) > 0.4) continue;
      const s = rng.range(0.7, 1.45) * lerp(0.8, 1.15, thick);
      spots.push(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromAxisAngle(Y, rng.range(0, 6.28)), new Vector3(s, s * rng.range(0.8, 1.3), s)));
      const c = tones[Math.floor(noise2(x * 0.5, z * 0.5, 4) * 3.99)]!.clone();
      cols.push(c.multiplyScalar(rng.range(0.82, 1.12)));
      if (flowers.length && noise2(x * 0.45, z * 0.45, 77) > 0.64 && rng.chance(0.3)) {
        fs.push(new Matrix4().compose(new Vector3(x + 0.1, y, z + 0.1), new Quaternion().setFromAxisAngle(Y, rng.range(0, 6.28)), new Vector3(1, rng.range(0.8, 1.3), 1)));
        fc.push(new Color(flowers[Math.floor(noise2(x * 0.3, z * 0.3, 12) * flowers.length * 0.999)]!));
      }
    }
    const mat = lit({ snowy, grain: false, rim: 0.2 });
    this.mats.push(mat);
    const add = (geo: BufferGeometry, ms: Matrix4[], cs: Color[]): void => {
      if (!ms.length) return;
      const inst = new InstancedMesh(geo, mat, ms.length);
      ms.forEach((m, i) => {
        inst.setMatrixAt(i, m);
        inst.setColorAt(i, cs[i]!);
      });
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      this.group.add(inst);
    };
    add(k.build(), spots, cols);
    if (fs.length) {
      // A stalk and five petals, each a small diamond that dips in the middle.
      const f = new Kit(), fp: number[] = [], fn: number[] = [], ft: number[] = [], q = 0.012;
      f.mesh([-q, 0, q, q, 0, q, 0, 0.3, 0, q, 0, -q, -q, 0, -q, 0, 0.3, 0], [0, 1, 1, 0, 1, 1, 0, 1, 0, 0, 1, -1, 0, 1, -1, 0, 1, 0], [0, 1, 2, 3, 4, 5], '#5f8a3c', { sway: 0.06 });
      for (let i = 0; i < 5; i++) {
        const a = i * 1.257, c = Math.cos(a), s = Math.sin(a), b = fp.length / 3;
        fp.push(0, 0, 0, c * 0.075 - s * 0.05, 0.026, s * 0.075 + c * 0.05, c * 0.125, 0.012, s * 0.125, c * 0.075 + s * 0.05, 0.026, s * 0.075 - c * 0.05);
        for (let k = 0; k < 4; k++) fn.push(c * 0.35, 1, s * 0.35);
        ft.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
      f.mesh(fp, fn, ft, '#ffffff', { at: [0, 0.3, 0], sway: 0.06, grad: [0.8, 1.1] });
      add(f.build(), fs, fc);
    }
  }

  /** Still water in fields and basins. */
  private pools(list: { pts: [number, number][]; y: number; m: Matrix4 }[]): Mesh {
    const pos: number[] = [], idx: number[] = [], v = new Vector3();
    for (const { pts, y, m } of list) {
      const b = pos.length / 3;
      for (const [x, z] of pts) {
        v.set(x, y, z).applyMatrix4(m);
        pos.push(v.x, v.y, v.z);
      }
      const tri = earcut(pts.map(([x, z]) => [x, -z] as const));
      for (const t of tri) idx.push(b + t);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);
    const mat = new ShaderMaterial({
      side: DoubleSide,
      uniforms: { uTime: G.uTime, uNoise: G.uNoise, uLight: G.uLight, uField: G.uField, uSky: G.uSky, uSunCol: G.uSunCol, uSunDir: G.uSunDir },
      vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `
        varying vec3 vW; uniform sampler2D uNoise, uLight; uniform vec4 uField; uniform float uTime; uniform vec3 uSky, uSunCol, uSunDir;
        void main() {
          vec4 a = texture2D(uNoise, vW.xz * .16 + uTime * .012), b = texture2D(uNoise, vW.zx * .31 - uTime * .014);
          vec3 n = normalize(vec3((a.r - .5) * .35, 1., (b.r - .5) * .35));
          vec3 v = normalize(cameraPosition - vW), r = reflect(-v, n);
          float fr = pow(1. - max(dot(n, v), 0.), 2.5) * .7 + .34;
          vec3 c = mix(vec3(.10, .16, .15) * (uSky + uSunCol * .4), uSky * 1.25 + uSunCol * .12, fr);
          c += uSunCol * pow(max(dot(r, normalize(uSunDir)), 0.), 60.) * 1.6;
          c += texture2D(uLight, (vW.xz + n.xz * 2. - uField.xy) * uField.zw).rgb * .3;
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    this.mats.push(mat);
    return new Mesh(g, mat);
  }

  /** Lone rock towers standing in the clouds around the land. */
  private peaks(): Group {
    const g = new Group(), rng = new Rng(this.level.scenery.seed + 400), biome = this.level.biome;
    const stone = { village: ['#7b7480', '#5d7d58'], river: ['#6c7a86', '#4f7a68'], desert: ['#b0754e', '#d59a66'], snow: ['#7582a0', '#e8f0fc'] }[biome] as [string, string];
    const mat = lit({ rim: 0.6 });
    this.mats.push(mat);
    for (let v = 0; v < 3; v++) {
      const k = new Kit();
      for (let i = 0; i < 4; i++) {
        const r = (1.9 - i * 0.24) * (0.9 + 0.25 * hash(i, v)), y = i * 3.2;
        k.blob(r, stone[0], { at: [0.7 * Math.sin(i * 1.7 + v), y, 0.6 * Math.cos(i * 2.1 + v)], s: [1, 1.55, 0.95], rough: 0.42, seed: v * 7 + i, seg: 12, f: 2.3, grad: [0.6, 1.02], top: i === 3 ? stone[1] : stone[0] });
      }
      if (biome !== 'desert') for (let i = 0; i < 5; i++) {
        const a = i * 1.3 + v, r = 0.75;
        k.blob(0.42, biome === 'snow' ? '#33605f' : '#35673f', { at: [0.7 * Math.sin(5.1 + v) + Math.cos(a) * r, 12.1 + 0.4 * Math.sin(i * 3), 0.6 * Math.cos(6.3 + v) + Math.sin(a) * r], s: [1.3, 0.5, 1.2], seed: i, seg: 8, top: biome === 'snow' ? '#f2f7ff' : '#6d9c4c' });
      }
      const n = 7, inst = new InstancedMesh(k.build(), mat, n), m = new Matrix4();
      for (let i = 0; i < n; i++) {
        // Behind and beside the land, where the battle camera sees them.
        const side = rng.next();
        const x = side < 0.5 ? rng.range(-46, 46) : side < 0.75 ? rng.range(-52, -31) : rng.range(31, 52);
        const z = side < 0.5 ? rng.range(-58, -26) : rng.range(-26, 16);
        const s = rng.range(0.7, 1.5);
        m.compose(new Vector3(x, rng.range(-15, -10.5) - Math.abs(z + 20) * 0.03, z), new Quaternion().setFromAxisAngle(Y, rng.range(0, 6.28)), new Vector3(s, s, s));
        inst.setMatrixAt(i, m);
      }
      inst.frustumCulled = false;
      g.add(inst);
    }
    return g;
  }

  /** Rolls of cloud lapping at the foot of the cliffs, as in old scroll paintings. */
  private banks(): Mesh {
    const k = new Kit(), rng = new Rng(this.level.scenery.seed + 900);
    // Nobody ever sees them from below, so the balls have no underside.
    const rows = this.quality === 'high' ? 5 : 4, cap: [number, number, number, number][] = [];
    for (let i = 0; i <= rows; i++) {
      const b = lerp(-0.55, Math.PI / 2, i / rows), c = i === rows ? 0 : Math.cos(b), s = Math.sin(b);
      cap.push([c, s, c, s]);
    }
    for (let i = 0; i < { low: 11, medium: 13, high: 15 }[this.quality]; i++) {
      const a = i * 2.4, d = i === 0 ? 0 : 0.42 + 0.82 * Math.sqrt(i / 15), r = i === 0 ? 0.72 : (0.62 - 0.3 * (i / 15)) * (0.8 + 0.4 * hash(i, 5));
      k.spin(cap, '#ffffff', { at: [Math.cos(a) * d * 1.5, r * 0.25 + 0.16 * (1 - d) , Math.sin(a) * d * 0.82], s: [1.12 * r, 0.84 * r, r], seg: 12 });
    }
    const n = 64, mat = new ShaderMaterial({
      uniforms: { uA: G.uCloudA, uB: G.uCloudB, uMist: G.uMist, uSunDir: G.uSunDir, uTime: G.uTime },
      vertexShader: /* glsl */ `
        uniform float uTime; varying vec3 vN, vW;
        void main() {
          vec4 o = instanceMatrix[3];
          vec4 w = instanceMatrix * vec4(position, 1.);
          float t = uTime * .11 + o.x * .7 + o.z;
          w.xyz += vec3(sin(t) * .7, sin(t * 1.7) * .22, cos(t * .8) * .4);
          vW = w.xyz; vN = normalize(mat3(instanceMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uA, uB, uMist, uSunDir; varying vec3 vN, vW;
        void main() {
          vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
          float l = .34 + .3 * n.y + .62 * dot(n.xz, normalize(uSunDir.xz + 1e-4));
          vec3 c = mix(uA * .96, uB, smoothstep(.1, .95, l));
          c = mix(c, uB * 1.05, pow(1. - max(dot(n, v), 0.), 3.) * .4);
          c = mix(c, mix(uA, uB, .4), smoothstep(-6.2, -8.7, vW.y));
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    this.mats.push(mat);
    const inst = new InstancedMesh(k.build(), mat, n), m = new Matrix4(), q = new Quaternion();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rng.range(-0.05, 0.05);
      let d = 8;
      while (d < 40 && this.land.inland(Math.cos(a) * d, Math.sin(a) * d) > 0) d += 0.4;
      d += i % 3 === 0 ? rng.range(5, 13) : rng.range(0.6, 3.6);
      const s = rng.range(1.5, 3.1) * (i % 3 === 0 ? 1.5 : 1);
      m.compose(new Vector3(Math.cos(a) * d, rng.range(-8.6, -5.4) - (i % 3 === 0 ? 1.2 : 0), Math.sin(a) * d), q.setFromAxisAngle(Y, rng.range(-0.5, 0.5) + (rng.chance(0.5) ? Math.PI : 0)), new Vector3(s * 1.2, s * 0.8, s));
      inst.setMatrixAt(i, m);
    }
    inst.frustumCulled = false;
    return inst;
  }

  /** Petals, leaves, snow or fireflies. Positions are worked out on the GPU from the time alone. */
  private air(): void {
    const kind = this.level.scenery.air ?? 'none';
    if (kind === 'none') return;
    const n = Math.round({ petals: 130, leaves: 110, snow: 900, sand: 260, fireflies: 90 }[kind] * { low: 0.5, medium: 0.8, high: 1 }[this.quality]);
    const g = new BufferGeometry(), seed = new Float32Array(n * 4), pos = new Float32Array(n * 3);
    for (let i = 0; i < n * 4; i++) seed[i] = hash(i, 5);
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new BufferAttribute(seed, 4));
    const mode = { petals: 0, leaves: 1, snow: 2, sand: 3, fireflies: 4 }[kind];
    const mat = new ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: G.uTime, uSky: G.uSky, uSunCol: G.uSunCol, uPx: { value: 1 }, uMode: { value: mode }, uEmit: G.uEmit },
      vertexShader: /* glsl */ `
        attribute vec4 aSeed; uniform float uTime, uPx, uMode; varying vec4 vS; varying float vA;
        void main() {
          vS = aSeed;
          float sp = uMode < 1.5 ? .55 : uMode < 2.5 ? 1.15 : .05;
          float drift = uMode < 1.5 ? .7 : uMode < 2.5 ? .55 : uMode < 3.5 ? 7. : .1;
          float H = uMode > 3.5 ? 2.2 : uMode > 2.5 ? 3.5 : 11.;
          vec3 p;
          p.y = H - mod(aSeed.y * H + uTime * sp * (.6 + .8 * aSeed.w), H);
          p.x = mod(aSeed.x * 56. + uTime * drift * (.6 + aSeed.w) + sin(uTime * .8 + aSeed.z * 40.) * .8, 56.) - 28.;
          p.z = aSeed.z * 36. - 18. + sin(uTime * .6 + aSeed.x * 50.) * .9;
          if (uMode > 3.5) { p.x = aSeed.x * 46. - 23. + sin(uTime * .3 + aSeed.y * 30.) * 1.6; p.z = aSeed.z * 28. - 14. + cos(uTime * .27 + aSeed.w * 30.) * 1.6; p.y = .4 + aSeed.y * 1.7 + sin(uTime * .9 + aSeed.z * 20.) * .3; }
          vA = smoothstep(0., .8, p.y) * smoothstep(H, H - 1.5, p.y);
          if (uMode > 3.5) vA = pow(max(0., sin(uTime * (1. + aSeed.w) + aSeed.x * 40.)), 3.);
          vec4 mv = viewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (uMode < 1.5 ? .2 : uMode < 2.5 ? .13 : uMode < 3.5 ? .1 : .26) * (.7 + .7 * aSeed.w) * projectionMatrix[1][1] * uPx / -mv.z;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uMode, uEmit; uniform vec3 uSky, uSunCol; varying vec4 vS; varying float vA;
        void main() {
          vec2 q = gl_PointCoord * 2. - 1.;
          vec3 light = uSky + uSunCol * .8;
          if (uMode < 1.5) {
            float a = uTime * (1. + vS.w * 2.) + vS.x * 20.; mat2 r = mat2(cos(a), -sin(a), sin(a), cos(a)); q = r * q; q.y *= 1.6 + sin(a * 1.7) * .8;
            if (dot(q, q) > .8) discard;
            gl_FragColor = vec4((uMode < .5 ? mix(vec3(1., .55, .66), vec3(1., .82, .86), vS.z) : mix(vec3(.85, .3, .08), vec3(.95, .6, .12), vS.z)) * light, vA * .95);
          } else if (uMode < 2.5) { float d = dot(q, q); if (d > 1.) discard; gl_FragColor = vec4(vec3(.95, .98, 1.05) * light * 1.1, (1. - d) * vA * .9); }
          else if (uMode < 3.5) { float d = dot(q * vec2(.5, 1.6), q * vec2(.5, 1.6)); if (d > 1.) discard; gl_FragColor = vec4(vec3(1., .82, .58) * light, (1. - d) * .35); }
          else { float d = length(q); if (d > 1.) discard; gl_FragColor = vec4(vec3(.85, 1., .35) * 2.4 * uEmit, pow(1. - d, 2.) * vA); }
        }`,
    });
    this.airMat = mat;
    const pts = new Points(g, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    this.group.add(pts);
    this.mats.push(mat);
  }
  private airMat: ShaderMaterial | null = null;

  resize(pixelHeight: number): void {
    if (this.airMat) this.airMat.uniforms['uPx']!.value = pixelHeight / 2;
  }

  dispose(): void {
    this.land.dispose();
    this.group.traverse((o) => {
      if (o instanceof Mesh || o instanceof Points) o.geometry.dispose();
      if (o instanceof InstancedMesh) o.dispose();
    });
    for (const m of this.mats) m.dispose();
    this.group.removeFromParent();
  }
}

/** Light that props give: x, z, radius, strength. */
const LAMPS: Partial<Record<PropKind, readonly (readonly [number, number, number, number])[]>> = {
  house: [[0, 1.7, 2.9, 0.75]], shop: [[0, 1.6, 3, 0.9]], stall: [[0, 0.8, 2.3, 0.9]], gate: [[0, 0, 3.8, 1.0]], shrinelet: [[0, 0.7, 1.5, 0.6]], temple: [[0, 2.4, 3.8, 0.9]], pagoda: [[0, 1.2, 2.8, 0.7]],
  boat: [[0, 0, 2.2, 0.7]], tent: [[0, 1.2, 2.2, 0.8]], stupa: [[0, 1, 1.8, 0.4]], drumstand: [[0, 0.6, 1.6, 0.5]], firework: [[0, 0.3, 1.2, 0.4]], bell: [[0, 0.6, 1.6, 0.4]],
  ding: [[0, 0.4, 4.2, 1.2]], sedan: [[0, 0.6, 1.8, 0.7]], beacon: [[0, 0.8, 6.5, 1.3]], strand: [[0, 0.3, 2.6, 0.8]], lock: [[0.5, 2.6, 1.7, 0.6], [0.5, -2.6, 1.7, 0.6]], snowman: [[0.8, 0.2, 1.3, 0.6]], tower: [[0, 0.8, 2.4, 0.6]], arch: [[0, 0.4, 2.6, 0.7]],
};
/** Rough footprint of each prop, to keep trees out of it. */
const FOOT: Partial<Record<PropKind, number>> = {
  house: 2.4, shop: 2.3, stall: 1.5, gate: 2.2, terrace: 5.2, temple: 4, pagoda: 2.4, bridge: 2, bamboo: 1.7, pine: 1, plum: 1.3, maple: 1.3, willow: 1.6, tent: 1.6, ruin: 2, statue: 1.3, wall: 2.2, tower: 1.8, fence: 0.8, stupa: 1.8, ding: 2.8, sedan: 1.5, beacon: 3.4, strand: 2, lock: 3, snowman: 0.7, camel: 1.3, arch: 3,
};
