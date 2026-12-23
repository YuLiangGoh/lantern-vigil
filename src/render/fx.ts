import { CanvasTexture, CustomBlending, AddEquation, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, SRGBColorSpace, type Texture } from 'three';
import { hash, lerp } from '../core/math.ts';
import { G } from './globals.ts';

/** Pictures in the particle sheet. */
export const F = {
  glow: 0, spark: 1, smoke: 2, ring: 3, star: 4, paper: 5, flame: 6, coin: 7, petal: 8, flake: 9, shard: 10, ash: 11, swirl: 12, drop: 13, moon: 14, leaf: 15, feather: 16, plus: 17, slash: 18, burst: 19, bowl: 20, moonface: 21, ray: 22, cloud: 23,
} as const;
const GLYPHS = '爆破封定斩震收灭亮连雷福吉闪冻逃开挡回饿散红金满龙火剑吼日年饭月鬼门万';
/** Sheet cell of a brush character. */
export const glyph = (c: string): number => 24 + Math.max(0, GLYPHS.indexOf(c));

/** Pictures per row, and the size each one is drawn for. */
const N = 8, CELL = 128;

/** All pictures on one canvas. With `k` 2 every one gets twice the pixels. */
const drawSheet = (k: number): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = c.height = N * CELL * k;
  const g = c.getContext('2d')!;
  const cell = (i: number, f: () => void): void => {
    g.save();
    g.scale(k, k);
    g.translate((i % N) * CELL + CELL / 2, Math.floor(i / N) * CELL + CELL / 2);
    g.beginPath();
    g.rect(-CELL / 2, -CELL / 2, CELL, CELL);
    g.clip();
    g.fillStyle = g.strokeStyle = '#fff';
    f();
    g.restore();
  };
  const soft = (x: number, y: number, r: number, a: number, mid = 0.4): void => {
    const q = g.createRadialGradient(x, y, 0, x, y, r);
    q.addColorStop(0, `rgba(255,255,255,${a})`);
    q.addColorStop(mid, `rgba(255,255,255,${a * 0.42})`);
    q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  cell(F.glow, () => soft(0, 0, 62, 1, 0.32));
  cell(F.spark, () => {
    g.scale(1, 0.16);
    soft(0, 0, 60, 1, 0.5);
    soft(0, 0, 50, 0.9, 0.7);
  });
  cell(F.smoke, () => {
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4, r = 26 * Math.sqrt(hash(i, 1));
      soft(Math.cos(a) * r, Math.sin(a) * r, 20 + 16 * hash(i, 2), 0.42, 0.6);
    }
  });
  cell(F.ring, () => {
    const q = g.createRadialGradient(0, 0, 36, 0, 0, 62);
    q.addColorStop(0, 'rgba(255,255,255,0)');
    q.addColorStop(0.62, 'rgba(255,255,255,1)');
    q.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = q;
    g.fillRect(-64, -64, 128, 128);
  });
  cell(F.star, () => {
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, r = i % 2 ? 13 : 56;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.shadowColor = '#fff';
    g.shadowBlur = 10 * k;
    g.fill();
  });
  cell(F.paper, () => {
    g.beginPath();
    g.moveTo(-30, -20);
    g.lineTo(26, -27);
    g.lineTo(33, 18);
    g.lineTo(-24, 26);
    g.closePath();
    g.fill();
  });
  cell(F.flame, () => {
    g.beginPath();
    g.moveTo(0, -58);
    g.bezierCurveTo(8, -30, 34, -12, 32, 18);
    g.bezierCurveTo(30, 46, 12, 56, 0, 56);
    g.bezierCurveTo(-12, 56, -30, 46, -32, 18);
    g.bezierCurveTo(-34, -4, -10, -20, 0, -58);
    const q = g.createRadialGradient(0, 24, 4, 0, 10, 60);
    q.addColorStop(0, 'rgba(255,255,255,1)');
    q.addColorStop(0.55, 'rgba(255,200,150,.9)');
    q.addColorStop(1, 'rgba(255,120,70,.1)');
    g.fillStyle = q;
    g.filter = `blur(${3 * k}px)`;
    g.fill();
  });
  cell(F.coin, () => {
    g.fillStyle = '#8a4a10';
    g.beginPath();
    g.arc(0, 0, 54, 0, 7);
    g.fill();
    g.fillStyle = '#ffc93c';
    g.beginPath();
    g.arc(0, 0, 47, 0, 7);
    g.fill();
    g.fillStyle = '#ffe58a';
    g.beginPath();
    g.arc(-5, -6, 38, 0, 7);
    g.fill();
    g.fillStyle = '#ffc93c';
    g.beginPath();
    g.arc(0, 0, 36, 0, 7);
    g.fill();
    g.fillStyle = '#8a4a10';
    g.fillRect(-16, -16, 32, 32);
    g.globalCompositeOperation = 'destination-out';
    g.fillRect(-10, -10, 20, 20);
  });
  cell(F.petal, () => {
    g.beginPath();
    g.moveTo(0, 50);
    g.bezierCurveTo(-44, 20, -38, -40, -8, -46);
    g.lineTo(0, -34);
    g.lineTo(8, -46);
    g.bezierCurveTo(38, -40, 44, 20, 0, 50);
    g.fill();
  });
  cell(F.flake, () => {
    g.lineWidth = 7;
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.save();
      g.rotate((i * Math.PI) / 3);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, -52);
      g.moveTo(-13, -44);
      g.lineTo(0, -30);
      g.lineTo(13, -44);
      g.stroke();
      g.restore();
    }
  });
  cell(F.shard, () => {
    g.beginPath();
    g.moveTo(-10, 40);
    g.lineTo(-24, -8);
    g.lineTo(6, -50);
    g.lineTo(26, 14);
    g.closePath();
    g.fill();
  });
  cell(F.ash, () => {
    g.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, r = 22 + 24 * hash(i, 8);
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.fill();
  });
  cell(F.swirl, () => {
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 46; i++) {
      const a = i * 0.27, r = 6 + i * 1.0;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.stroke();
  });
  cell(F.drop, () => {
    g.beginPath();
    g.moveTo(0, -48);
    g.bezierCurveTo(30, -4, 32, 40, 0, 44);
    g.bezierCurveTo(-32, 40, -30, -4, 0, -48);
    g.fill();
  });
  cell(F.moon, () => {
    g.beginPath();
    g.arc(0, 0, 48, 0.6, 5.7);
    g.arc(16, 0, 34, 5.4, 0.9, true);
    g.fill();
  });
  cell(F.leaf, () => {
    g.beginPath();
    g.moveTo(0, -54);
    g.quadraticCurveTo(30, 0, 0, 54);
    g.quadraticCurveTo(-30, 0, 0, -54);
    g.fill();
  });
  cell(F.feather, () => {
    g.beginPath();
    g.moveTo(0, -56);
    g.quadraticCurveTo(22, -10, 6, 44);
    g.lineTo(0, 58);
    g.lineTo(-6, 44);
    g.quadraticCurveTo(-22, -10, 0, -56);
    g.fill();
  });
  cell(F.plus, () => {
    g.fillRect(-12, -40, 24, 80);
    g.fillRect(-40, -12, 80, 24);
  });
  cell(F.slash, () => {
    g.beginPath();
    g.moveTo(-58, 26);
    g.quadraticCurveTo(0, -46, 58, -20);
    g.quadraticCurveTo(4, -22, -58, 26);
    g.shadowColor = '#fff';
    g.shadowBlur = 8 * k;
    g.fill();
  });
  cell(F.burst, () => {
    g.beginPath();
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2, r = i % 2 ? 24 + 8 * hash(i, 3) : 46 + 14 * hash(i, 4);
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    const q = g.createRadialGradient(0, 0, 4, 0, 0, 60);
    q.addColorStop(0, '#fff');
    q.addColorStop(0.6, 'rgba(255,214,140,1)');
    q.addColorStop(1, 'rgba(255,120,50,.85)');
    g.fillStyle = q;
    g.fill();
  });
  // A bowl of rice with chopsticks.
  cell(F.bowl, () => {
    g.lineCap = 'round';
    g.lineWidth = 6;
    g.strokeStyle = '#9a5a22';
    for (const q of [0, 13]) {
      g.beginPath();
      g.moveTo(4 + q, -16);
      g.lineTo(36 + q, -56 + q * 0.5);
      g.stroke();
    }
    g.fillStyle = '#fffdf4';
    g.beginPath();
    g.ellipse(-2, -8, 38, 27, 0, Math.PI, 0);
    g.fill();
    g.fillStyle = '#e9dcc4';
    for (const [x, y] of [[-20, -18], [-4, -26], [10, -16], [20, -12], [-10, -12]] as const) g.fillRect(x, y, 7, 3);
    g.fillStyle = '#d5342a';
    g.beginPath();
    g.moveTo(-47, -8);
    g.quadraticCurveTo(-43, 42, -17, 46);
    g.lineTo(17, 46);
    g.quadraticCurveTo(43, 42, 47, -8);
    g.closePath();
    g.fill();
    g.fillStyle = '#ffcb52';
    g.fillRect(-49, -12, 98, 9);
    g.beginPath();
    g.arc(0, 19, 11, 0, 7);
    g.fill();
    g.fillStyle = '#a4211d';
    g.fillRect(-17, 44, 34, 8);
  });
  // The full moon, with the rabbit at its mortar.
  cell(F.moonface, () => {
    const q = g.createRadialGradient(-10, -12, 6, 0, 0, 58);
    q.addColorStop(0, '#ffffff');
    q.addColorStop(0.7, '#f4f3ea');
    q.addColorStop(1, '#ccd6ee');
    g.fillStyle = q;
    g.beginPath();
    g.arc(0, 0, 57, 0, 7);
    g.fill();
    g.fillStyle = 'rgba(120,140,190,.2)';
    for (const [x, y, r] of [[-30, -24, 13], [26, -34, 9], [36, 14, 11], [-38, 16, 8], [-8, 44, 7], [6, -44, 6]] as const) {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
    g.fillStyle = 'rgba(94,114,168,.62)';
    const blob = (x: number, y: number, a: number, b: number, t = 0): void => {
      g.beginPath();
      g.ellipse(x, y, a, b, t, 0, 7);
      g.fill();
    };
    blob(-10, 16, 13, 16, 0.2);
    blob(-2, -5, 9.5, 8.5);
    blob(-8, -22, 3.6, 12, -0.22);
    blob(1, -23, 3.6, 12, 0.16);
    blob(-22, 26, 4.5, 4.5);
    blob(6, 9, 9, 3.4, 0.35);
    g.fillRect(15, -8, 4.5, 30);
    g.beginPath();
    g.moveTo(5, 20);
    g.lineTo(30, 20);
    g.lineTo(26, 38);
    g.lineTo(9, 38);
    g.closePath();
    g.fill();
  });
  // A long soft streak of light, thin at both ends.
  cell(F.ray, () => {
    g.scale(0.2, 1);
    soft(0, 0, 60, 0.9, 0.55);
  });
  // An auspicious cloud, the curly kind.
  cell(F.cloud, () => {
    for (const [x, y, r] of [[-26, 8, 20], [0, -8, 25], [26, 8, 20], [0, 14, 18]] as const) {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = 4;
    g.lineCap = 'round';
    for (const [x, y, r, a] of [[-26, 8, 11, 0.4], [0, -8, 14, 2.4], [26, 8, 11, 4.2]] as const) {
      g.beginPath();
      g.arc(x, y, r, a, a + 4.6);
      g.stroke();
    }
  });
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  [...GLYPHS].forEach((ch) => cell(glyph(ch), () => {
    g.font = '104px "Vigil Brush", "Ma Shan Zheng", "Kaiti SC", STKaiti, KaiTi, serif';
    g.lineWidth = 18;
    g.strokeStyle = '#2a0f12';
    g.strokeText(ch, 0, 5);
    g.fillStyle = '#fff';
    g.fillText(ch, 0, 5);
  }));
  return c;
};

const premix = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor } as const;
const QUAD = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);

/** One draw call of many quads, refilled every frame. */
class Batch {
  readonly geo = new InstancedBufferGeometry();
  readonly mesh: Mesh;
  readonly attrs: InstancedBufferAttribute[];
  n = 0;
  readonly max: number;
  constructor(max: number, names: string[], mat: ShaderMaterial, order: number) {
    this.max = max;
    this.geo.setAttribute('position', new BufferAttribute(QUAD, 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.attrs = names.map((n) => {
      const a = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
      a.setUsage(DynamicDrawUsage);
      this.geo.setAttribute(n, a);
      return a;
    });
    this.mesh = new Mesh(this.geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }
  flush(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.n) for (const a of this.attrs) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * 4);
      a.needsUpdate = true;
    }
  }
  dispose(): void {
    this.geo.dispose();
    (this.mesh.material as ShaderMaterial).dispose();
    this.mesh.removeFromParent();
  }
}

export interface Puff {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  /** Size at birth and at the end. */
  s: number;
  s1?: number;
  life: number;
  r?: number;
  g?: number;
  b?: number;
  a?: number;
  /** 1 adds light, 0 covers what is behind. */
  add?: number;
  f: number;
  rot?: number;
  spin?: number;
  grav?: number;
  drag?: number;
  /** Stretch along the way it flies. */
  long?: number;
  /** Seconds before it shows. */
  wait?: number;
  /** Reaches its final size in this share of its life instead of growing all the time. */
  pop?: number;
  /** Fades in over this share of its life. */
  fade?: number;
  /** Bounces off the ground at this height. */
  floor?: number;
  /** Pulled toward this point near the end. */
  to?: [number, number, number];
}

const MAXP = 6000;

/** Sparks, smoke, paper scraps, coins and brush characters. */
export class Fx {
  private p: Required<Omit<Puff, 'to' | 'floor'>>[] = [];
  private extra: { t: number; to?: [number, number, number]; floor?: number }[] = [];
  private n = 0;
  readonly batch: Batch;
  private sheet: CanvasTexture;
  private fine: number;
  /** Fewer on weak devices. */
  amount = 1;

  constructor(fine = 1) {
    this.fine = fine;
    this.sheet = new CanvasTexture(drawSheet(fine));
    this.sheet.colorSpace = SRGBColorSpace;
    this.sheet.minFilter = LinearMipmapLinearFilter;
    this.sheet.magFilter = LinearFilter;
    this.sheet.anisotropy = 4;
    const mat = new ShaderMaterial({
      ...premix,
      uniforms: { uMap: { value: this.sheet as Texture } },
      vertexShader: /* glsl */ `
        attribute vec4 iPos, iCol, iVel, iMisc;
        varying vec2 vUv; varying vec4 vC; varying float vAdd;
        void main() {
          vC = iCol; vAdd = iMisc.z;
          vec4 mv = viewMatrix * vec4(iPos.xyz, 1.);
          float c = cos(iMisc.y), s = sin(iMisc.y);
          vec2 q = position.xy;
          vec2 o = vec2(q.x * c - q.y * s, q.x * s + q.y * c) * iPos.w;
          if (iVel.w > 0.) {
            vec3 v = mat3(viewMatrix) * iVel.xyz;
            float l = length(v.xy);
            vec2 d = l > .001 ? v.xy / l : vec2(1., 0.);
            o = d * q.x * (iPos.w + l * iVel.w) + vec2(-d.y, d.x) * q.y * iPos.w;
          }
          mv.xy += o;
          mv.z += .15;
          gl_Position = projectionMatrix * mv;
          float f = floor(iMisc.x + .5);
          vec2 cell = vec2(mod(f, ${N}.), ${N - 1}. - floor(f / ${N}.));
          vUv = (cell + .5 + q * .492) / ${N}.;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; varying vec2 vUv; varying vec4 vC; varying float vAdd;
        void main() {
          vec4 t = texture2D(uMap, vUv);
          float a = t.a * vC.a;
          if (a < .004) discard;
          gl_FragColor = vec4(t.rgb * vC.rgb * a, a * (1. - vAdd));
        }`,
    });
    this.batch = new Batch(MAXP, ['iPos', 'iCol', 'iVel', 'iMisc'], mat, 20);
  }

  /** Draw the sheet again once the brush font has arrived. */
  redraw(): void {
    this.sheet.image = drawSheet(this.fine);
    this.sheet.needsUpdate = true;
  }

  add(o: Puff): void {
    if (this.n >= MAXP) return;
    const i = this.n++;
    this.p[i] = {
      x: o.x, y: o.y, z: o.z, vx: o.vx ?? 0, vy: o.vy ?? 0, vz: o.vz ?? 0, s: o.s, s1: o.s1 ?? o.s, life: o.life, r: o.r ?? 1, g: o.g ?? 1, b: o.b ?? 1, a: o.a ?? 1, add: o.add ?? 0, f: o.f,
      rot: o.rot ?? 0, spin: o.spin ?? 0, grav: o.grav ?? 0, drag: o.drag ?? 0, long: o.long ?? 0, wait: o.wait ?? 0, fade: o.fade ?? 0, pop: o.pop ?? 0,
    };
    this.extra[i] = { t: 0, to: o.to, floor: o.floor };
  }

  /** Many at once. `f` gets a random generator and the index. */
  many(n: number, f: (r: () => number, i: number) => Puff): void {
    const c = Math.max(1, Math.round(n * this.amount));
    for (let i = 0; i < c; i++) this.add(f(Math.random, i));
  }

  /** For this frame only, so it also holds still while the battle is paused. Call before `update`. */
  now(o: Pick<Puff, 'x' | 'y' | 'z' | 's' | 'r' | 'g' | 'b' | 'a' | 'add' | 'f' | 'rot'>): void {
    if (this.batchN >= MAXP) return;
    const j = this.batchN++, [P, C, V, M] = this.batch.attrs as [InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute];
    P.setXYZW(j, o.x, o.y, o.z, o.s);
    C.setXYZW(j, o.r ?? 1, o.g ?? 1, o.b ?? 1, o.a ?? 1);
    V.setXYZW(j, 0, 0, 0, 0);
    M.setXYZW(j, o.f, o.rot ?? 0, o.add ?? 0, 0);
  }

  update(dt: number): void {
    const [P, C, V, M] = this.batch.attrs as [InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute, InstancedBufferAttribute];
    let w = 0;
    for (let i = 0; i < this.n; i++) {
      const p = this.p[i]!, e = this.extra[i]!;
      if (p.wait > 0) {
        p.wait -= dt;
        this.keep(i, w++);
        continue;
      }
      e.t += dt;
      if (e.t >= p.life) continue;
      const k = e.t / p.life;
      p.vy -= p.grav * dt;
      if (p.drag > 0) {
        const d = Math.exp(-p.drag * dt);
        p.vx *= d;
        p.vy *= d;
        p.vz *= d;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.spin * dt;
      if (e.floor !== undefined && p.y < e.floor && p.vy < 0) {
        p.y = e.floor;
        p.vy *= -0.36;
        p.vx *= 0.6;
        p.vz *= 0.6;
        p.spin *= 0.5;
      }
      if (e.to) {
        const u = Math.max(0, (k - 0.35) / 0.65), q = u * u * u;
        p.x = lerp(p.x, e.to[0], q);
        p.y = lerp(p.y, e.to[1], q);
        p.z = lerp(p.z, e.to[2], q);
      }
      if (this.batchN >= MAXP) {
        this.keep(i, w++);
        continue;
      }
      const j = this.batchN++;
      P.setXYZW(j, p.x, p.y, p.z, lerp(p.s, p.s1, p.pop > 0 ? 1 - (1 - Math.min(1, k / p.pop)) ** 3 : k));
      const inn = p.fade > 0 ? Math.min(1, k / p.fade) : 1, out = e.to ? 1 : Math.min(1, (1 - k) / 0.45);
      C.setXYZW(j, p.r, p.g, p.b, p.a * inn * out);
      V.setXYZW(j, p.vx, p.vy, p.vz, p.long);
      M.setXYZW(j, p.f, p.rot, p.add, 0);
      this.keep(i, w++);
    }
    this.n = w;
    this.batch.n = this.batchN;
    this.batchN = 0;
    this.batch.flush();
  }
  private batchN = 0;
  private keep(i: number, w: number): void {
    if (i === w) return;
    const a = this.p[w]!, b = this.extra[w]!;
    this.p[w] = this.p[i]!;
    this.extra[w] = this.extra[i]!;
    this.p[i] = a;
    this.extra[i] = b;
  }
  clear(): void {
    this.n = 0;
  }
  get count(): number {
    return this.n;
  }
  dispose(): void {
    this.batch.dispose();
    this.sheet.dispose();
  }
}

/** Shapes painted on the ground. */
export const K = { shadow: 0, wave: 1, disc: 2, scorch: 3, seal: 4, aim: 5, crack: 6, oil: 7, foot: 8, range: 9 } as const;

/** Shadows, shock waves, scorch marks, magic circles and aiming rings, flat on the ground. */
export class Marks {
  readonly batch: Batch;
  private live: { x: number; y: number; z: number; r0: number; r1: number; t: number; life: number; c: [number, number, number]; a: number; k: number; add: number; spin: number; wait: number }[] = [];
  constructor() {
    const mat = new ShaderMaterial({
      ...premix, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
      uniforms: { uTime: G.uTime, uNoise: G.uNoise },
      vertexShader: /* glsl */ `
        attribute vec4 iPos, iCol, iMisc;
        varying vec2 vQ; varying vec4 vC; varying vec4 vM; varying vec2 vW;
        void main() {
          vC = iCol; vM = iMisc; vQ = position.xy * 1.06;
          vec3 p = iPos.xyz + vec3(vQ.x, 0., vQ.y) * iPos.w;
          vW = p.xz;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform sampler2D uNoise;
        varying vec2 vQ; varying vec4 vC; varying vec4 vM; varying vec2 vW;
        float ring(float d, float r, float w) { return smoothstep(w, 0., abs(d - r)); }
        void main() {
          float d = length(vQ), an = atan(vQ.y, vQ.x) + vM.z, k = vM.x, a = 0.;
          vec3 col = vC.rgb;
          float px = fwidth(d) * 1.4;
          if (k < .5) a = pow(max(0., 1. - d), 1.3);
          else if (k < 1.5) { a = smoothstep(.55, .97, d) * smoothstep(1., .97, d); a += ring(d, .96, .035) * .8; }
          else if (k < 2.5) a = pow(max(0., 1. - d * d), 1.5);
          else if (k < 3.5) {
            float n = texture2D(uNoise, vW * .35).r;
            a = smoothstep(1., .35, d + (n - .5) * .9) * .9;
          } else if (k < 4.5) {
            a = ring(d, .95, .03 + px) + ring(d, .74, .014 + px) * .8;
            float seg = floor((an + 3.14159) / 0.785398), f = fract((an + 3.14159) / 0.785398) - .5;
            for (int i = 0; i < 3; i++) {
              float r = .66 - float(i) * .085, on = mod(floor(seg / exp2(float(i))), 2.);
              float bar = step(abs(d * cos(f * .785) - r), .024) * step(abs(f), .32) * (on > .5 ? step(.055, abs(f)) : 1.);
              a += bar * .85;
            }
            a += ring(d, .36, .014 + px) * .8;
          } else if (k < 5.5) {
            float dash = step(.35, fract(an * 2.546 + uTime * .6));
            a = ring(d, .95, .03 + px) * (.35 + .65 * dash) + smoothstep(.25, 1., d) * step(d, .95) * .22;
          } else if (k < 6.5) {
            float n = texture2D(uNoise, vec2(an * .32, vM.w)).r;
            float ray = pow(abs(sin(an * 4.5 + n * 6.)), 26.) * (1. - d) * step(d, .5 + n * .55);
            a = ray * 1.5 + smoothstep(.34, .0, d) * .55;
          } else if (k < 7.5) {
            float n = texture2D(uNoise, vW * .28 + uTime * .01).r;
            a = smoothstep(1., .78, d + (n - .5) * .55);
            col *= .55 + 1.1 * pow(texture2D(uNoise, vW * .5 - uTime * .02).b, 3.);
          } else if (k < 8.5) a = ring(d, .93, .05 + px) + step(d, .93) * .16;
          else a = ring(d, .985, .012 + px) + smoothstep(.55, .99, d) * step(d, .985) * .2;
          a = clamp(a, 0., 1.) * vC.a;
          if (a < .004) discard;
          gl_FragColor = vec4(col * a, a * (1. - vM.y));
        }`,
    });
    this.batch = new Batch(420, ['iPos', 'iCol', 'iMisc'], mat, 2);
  }
  begin(): void {
    this.batch.n = 0;
  }
  /** For this frame only. */
  put(k: number, x: number, y: number, z: number, r: number, c: readonly [number, number, number], a: number, add = 0, spin = 0, seed = 0): void {
    const B = this.batch;
    if (B.n >= B.max || a <= 0.004) return;
    const i = B.n++;
    B.attrs[0]!.setXYZW(i, x, y + 0.03, z, r);
    B.attrs[1]!.setXYZW(i, c[0], c[1], c[2], a);
    B.attrs[2]!.setXYZW(i, k, add, spin, seed);
  }
  /** Lives by itself, growing from r0 to r1 and fading. */
  add(k: number, x: number, y: number, z: number, r0: number, r1: number, life: number, c: [number, number, number], a: number, add = 0, spin = 0, wait = 0): void {
    if (this.live.length < 160) this.live.push({ x, y, z, r0, r1, t: 0, life, c, a, k, add, spin, wait });
  }
  update(dt: number): void {
    this.live = this.live.filter((m) => {
      if (m.wait > 0) {
        m.wait -= dt;
        return true;
      }
      m.t += dt;
      return m.t < m.life;
    });
    for (const m of this.live) {
      if (m.wait > 0) continue;
      const k = m.t / m.life, e = 1 - (1 - k) ** 3;
      this.put(m.k, m.x, m.y, m.z, lerp(m.r0, m.r1, e), m.c, m.a * (m.k === K.scorch || m.k === K.crack ? Math.min(1, (1 - k) * 2) : (1 - k) * (1 - k * 0.3)), m.add, m.spin * m.t, m.x * 0.37);
    }
  }
  end(): void {
    this.batch.flush();
  }
  clear(): void {
    this.live.length = 0;
  }
  dispose(): void {
    this.batch.dispose();
  }
}

/** Lightning, the mirror's beam and arrow streaks: glowing lines that face the camera. */
export class Beams {
  readonly batch: Batch;
  private bolts: { pts: number[]; t: number; life: number; w: number; c: readonly [number, number, number]; seed: number }[] = [];
  constructor() {
    const mat = new ShaderMaterial({
      ...premix,
      uniforms: { uTime: G.uTime, uNoise: G.uNoise },
      vertexShader: /* glsl */ `
        attribute vec4 iA, iB, iCol;
        varying vec2 vQ; varying vec4 vC; varying float vL, vK;
        void main() {
          vec4 a = viewMatrix * vec4(iA.xyz, 1.), b = viewMatrix * vec4(iB.xyz, 1.);
          vec2 d = b.xy - a.xy; float l = max(length(d), 1e-4); d /= l;
          float u = position.x * .5 + .5;
          vec4 p = mix(a, b, u);
          p.xy += vec2(-d.y, d.x) * position.y * iA.w + d * position.x * iA.w * .4;
          p.z += .2;
          vQ = vec2(u, position.y); vC = iCol; vL = length(iB.xyz - iA.xyz); vK = iB.w;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime; uniform sampler2D uNoise;
        varying vec2 vQ; varying vec4 vC; varying float vL, vK;
        void main() {
          float e = 1. - abs(vQ.y), core = smoothstep(.62, .95, e), glow = e * e;
          float a = core + glow * .55;
          if (vK > .5 && vK < 1.5) {
            float n = texture2D(uNoise, vec2(vQ.x * vL * .22 - uTime * 1.4, vQ.y * .16)).r;
            a = core * .9 + glow * (.35 + .8 * n);
          }
          if (vK > 1.5) a *= pow(max(vQ.x, 0.), 1.4);
          a *= vC.a;
          gl_FragColor = vec4(mix(vC.rgb, vec3(max(vC.r, max(vC.g, vC.b))), core * .75) * a, 0.);
        }`,
    });
    this.batch = new Batch(700, ['iA', 'iB', 'iCol'], mat, 19);
  }
  begin(): void {
    this.batch.n = 0;
  }
  /** kind 0 plain, 1 flowing beam, 2 streak that fades at its start. */
  line(ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, c: readonly [number, number, number], a: number, kind = 0): void {
    const B = this.batch;
    if (B.n >= B.max) return;
    const i = B.n++;
    B.attrs[0]!.setXYZW(i, ax, ay, az, w);
    B.attrs[1]!.setXYZW(i, bx, by, bz, kind);
    B.attrs[2]!.setXYZW(i, c[0], c[1], c[2], a);
  }
  /** A flash of lightning through points [x, y, z, x, y, z, …]. */
  bolt(pts: number[], w: number, life: number, c: readonly [number, number, number]): void {
    this.bolts.push({ pts, t: 0, life, w, c, seed: Math.random() * 1000 });
  }
  update(dt: number): void {
    this.bolts = this.bolts.filter((b) => (b.t += dt) < b.life);
    for (const b of this.bolts) {
      const k = 1 - b.t / b.life, frame = Math.floor(b.t * 26);
      for (let i = 0; i + 5 < b.pts.length; i += 3) {
        const [ax, ay, az, bx, by, bz] = b.pts.slice(i, i + 6) as [number, number, number, number, number, number];
        const len = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(3, Math.min(14, Math.round(len * 1.7)));
        let px = ax, py = ay, pz = az;
        for (let j = 1; j <= n; j++) {
          const t = j / n, amp = j === n ? 0 : Math.min(0.42, len * 0.075);
          const h = (q: number): number => (hash(j * 7 + q, frame + i, Math.floor(b.seed)) - 0.5) * 2 * amp;
          const x = lerp(ax, bx, t) + h(1), y = lerp(ay, by, t) + h(2), z = lerp(az, bz, t) + h(3);
          this.line(px, py, pz, x, y, z, b.w * (0.6 + 0.7 * k), b.c, k);
          if (j < n && hash(j, frame, Math.floor(b.seed) + 5) > 0.72) this.line(x, y, z, x + h(4) * 2.6, y + h(5) * 1.8, z + h(6) * 2.6, b.w * 0.4, b.c, k * 0.7);
          px = x;
          py = y;
          pz = z;
        }
      }
    }
  }
  end(): void {
    this.batch.flush();
  }
  clear(): void {
    this.bolts.length = 0;
  }
  dispose(): void {
    this.batch.dispose();
  }
}

/** Health bars that always face the camera and keep a readable size. */
export class Bars {
  readonly batch: Batch;
  constructor() {
    const mat = new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false,
      vertexShader: /* glsl */ `
        attribute vec4 iPos, iVal, iCol;
        varying vec2 vQ; varying vec4 vV, vC; varying vec2 vS;
        void main() {
          vV = iVal; vC = iCol;
          vec4 mv = viewMatrix * vec4(iPos.xyz, 1.);
          vec2 half2 = vec2(iPos.w, iVal.w);
          vS = half2; vQ = position.xy * half2;
          mv.xy += vQ;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vQ; varying vec4 vV, vC; varying vec2 vS;
        float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
        void main() {
          float px = fwidth(vQ.x), d = box(vQ, vS, vS.y);
          float edge = vS.y * .3;
          float inner = box(vQ, vS - edge, vS.y - edge);
          float u = (vQ.x + vS.x - edge) / (2. * (vS.x - edge));
          vec3 c = vec3(.10, .05, .07);
          if (inner < 0.) {
            c = u < vV.x ? vC.rgb * (vQ.y > 0. ? 1.18 : .82) : u < vV.y ? vec3(1., .93, .8) : vec3(.23, .13, .15);
            if (vV.z > 0. && u < vV.z) c = mix(c, vec3(1., .86, .4), .75);
          }
          gl_FragColor = vec4(c, smoothstep(px, 0., d) * vC.a);
        }`,
    });
    this.batch = new Batch(220, ['iPos', 'iVal', 'iCol'], mat, 30);
  }
  begin(): void {
    this.batch.n = 0;
  }
  put(x: number, y: number, z: number, w: number, h: number, now: number, was: number, shield: number, c: readonly [number, number, number], a = 1): void {
    const B = this.batch;
    if (B.n >= B.max) return;
    const i = B.n++;
    B.attrs[0]!.setXYZW(i, x, y, z, w);
    B.attrs[1]!.setXYZW(i, now, was, shield, h);
    B.attrs[2]!.setXYZW(i, c[0], c[1], c[2], a);
  }
  end(): void {
    this.batch.flush();
  }
  dispose(): void {
    this.batch.dispose();
  }
}
