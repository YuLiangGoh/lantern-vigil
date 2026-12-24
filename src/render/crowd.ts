import { DataTexture, FloatType, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NearestFilter, RGBAFormat, type BufferGeometry, type Material } from 'three';
import { Kit, type Rig } from './kit.ts';
import { BONE_W, lit, litDepth, veiled } from './materials.ts';

const MAX_PARTS = 16;

/** How a figure stands this instant. Angles in radians, lengths in the model's own units. */
export class Pose {
  rx = new Float32Array(MAX_PARTS);
  ry = new Float32Array(MAX_PARTS);
  rz = new Float32Array(MAX_PARTS);
  x = new Float32Array(MAX_PARTS);
  y = new Float32Array(MAX_PARTS);
  z = new Float32Array(MAX_PARTS);
  s = new Float32Array(MAX_PARTS).fill(1);
  /** For the whole body: height above the ground, tipping forward, tipping sideways, squash. */
  up = 0;
  lean = 0;
  roll = 0;
  flat = 1;
  reset(): void {
    this.up = this.lean = this.roll = 0;
    this.flat = 1;
    this.rx.fill(0);
    this.ry.fill(0);
    this.rz.fill(0);
    this.x.fill(0);
    this.y.fill(0);
    this.z.fill(0);
    this.s.fill(1);
  }
}

/** Matrices of all moving parts of all figures, in one texture. */
export class Bones {
  readonly h = 24;
  readonly data = new Float32Array(BONE_W * this.h * 4);
  readonly tex = new DataTexture(this.data, BONE_W, this.h, RGBAFormat, FloatType);
  readonly uniform = { value: this.tex };
  used = 0;
  constructor() {
    this.tex.minFilter = this.tex.magFilter = NearestFilter;
    this.tex.needsUpdate = true;
  }
  begin(): void {
    this.used = 0;
  }
  end(): void {
    this.tex.needsUpdate = true;
  }
}

const M = new Float32Array(MAX_PARTS * 12);

/** All figures that share one model, drawn together. */
export class Crowd {
  readonly mesh: Mesh;
  /** Shows through whatever stands in front. */
  readonly veil: Mesh | null = null;
  private geo: InstancedBufferGeometry;
  private inst: InstancedBufferAttribute;
  private look: InstancedBufferAttribute;
  private n = 0;
  readonly rig: Rig;
  private bones: Bones;
  private max: number;

  constructor(geo: BufferGeometry, rig: Rig, bones: Bones, mat: Material, depth: Material, max: number, veil: Material | null) {
    this.rig = rig;
    this.bones = bones;
    this.max = max;
    const g = new InstancedBufferGeometry();
    g.index = geo.index;
    for (const [k, a] of Object.entries(geo.attributes)) g.setAttribute(k, a);
    this.inst = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    this.look = new InstancedBufferAttribute(new Float32Array(max * 4), 4);
    g.setAttribute('aInst', this.inst);
    g.setAttribute('aLook', this.look);
    g.instanceCount = 0;
    this.geo = g;
    this.mesh = new Mesh(g, mat);
    this.mesh.customDepthMaterial = depth;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.visible = false;
    if (veil) {
      this.mesh.renderOrder = 6;
      this.veil = new Mesh(g, veil);
      this.veil.renderOrder = 5;
      this.veil.frustumCulled = false;
      this.veil.visible = false;
    }
  }

  begin(): void {
    this.n = 0;
  }

  /**
   * Add one figure. `turn` is the heading about y; `lean`/`roll` tip the whole body; `sy` squashes it.
   * `gone` 0..1 dissolves it, `hot` makes the edge glow, `tint` washes a colour over it.
   */
  add(p: Pose, x: number, y: number, z: number, turn: number, lean: number, roll: number, s: number, sy: number, gone: number, hot: number, seed: number, tr = 0, tg = 0, tb = 0, ta = 0): void {
    if (this.n >= this.max) return;
    const { parent, pivot } = this.rig, parts = pivot.length, B = this.bones;
    if (B.used + parts * 3 > BONE_W * B.h) return;
    const i = this.n++;
    this.inst.setXYZW(i, B.used, gone, hot, seed);
    this.look.setXYZW(i, tr, tg, tb, ta);
    const D = B.data;
    // Root: move, turn, lean, roll, scale.
    const ct = Math.cos(turn), st = Math.sin(turn), cl = Math.cos(lean), sl = Math.sin(lean), cr = Math.cos(roll), sr = Math.sin(roll);
    // R = Ry(turn) * Rx(lean) * Rz(roll)
    const r00 = ct * cr + st * sl * sr, r01 = -ct * sr + st * sl * cr, r02 = st * cl;
    const r10 = cl * sr, r11 = cl * cr, r12 = -sl;
    const r20 = -st * cr + ct * sl * sr, r21 = st * sr + ct * sl * cr, r22 = ct * cl;
    const sx = s / Math.sqrt(sy), syy = s * sy;
    for (let k = 0; k < parts; k++) {
      const pv = pivot[k] ?? [0, 0, 0], q = parent[k] ?? -1;
      let a00: number, a01: number, a02: number, a03: number, a10: number, a11: number, a12: number, a13: number, a20: number, a21: number, a22: number, a23: number;
      if (q < 0) {
        a00 = r00 * sx; a01 = r01 * syy; a02 = r02 * sx; a03 = x;
        a10 = r10 * sx; a11 = r11 * syy; a12 = r12 * sx; a13 = y;
        a20 = r20 * sx; a21 = r21 * syy; a22 = r22 * sx; a23 = z;
      } else {
        const o = q * 12;
        a00 = M[o]!; a01 = M[o + 1]!; a02 = M[o + 2]!; a03 = M[o + 3]!;
        a10 = M[o + 4]!; a11 = M[o + 5]!; a12 = M[o + 6]!; a13 = M[o + 7]!;
        a20 = M[o + 8]!; a21 = M[o + 9]!; a22 = M[o + 10]!; a23 = M[o + 11]!;
      }
      const cx = Math.cos(p.rx[k]!), sxx = Math.sin(p.rx[k]!), cy = Math.cos(p.ry[k]!), syv = Math.sin(p.ry[k]!), cz = Math.cos(p.rz[k]!), sz = Math.sin(p.rz[k]!), ps = p.s[k]!;
      const b00 = (cy * cz + syv * sxx * sz) * ps, b01 = (-cy * sz + syv * sxx * cz) * ps, b02 = syv * cx * ps;
      const b10 = cx * sz * ps, b11 = cx * cz * ps, b12 = -sxx * ps;
      const b20 = (-syv * cz + cy * sxx * sz) * ps, b21 = (syv * sz + cy * sxx * cz) * ps, b22 = cy * cx * ps;
      const tx = pv[0] + p.x[k]!, ty = pv[1] + p.y[k]!, tz = pv[2] + p.z[k]!;
      const o = k * 12;
      M[o] = a00 * b00 + a01 * b10 + a02 * b20;
      M[o + 1] = a00 * b01 + a01 * b11 + a02 * b21;
      M[o + 2] = a00 * b02 + a01 * b12 + a02 * b22;
      M[o + 3] = a00 * tx + a01 * ty + a02 * tz + a03;
      M[o + 4] = a10 * b00 + a11 * b10 + a12 * b20;
      M[o + 5] = a10 * b01 + a11 * b11 + a12 * b21;
      M[o + 6] = a10 * b02 + a11 * b12 + a12 * b22;
      M[o + 7] = a10 * tx + a11 * ty + a12 * tz + a13;
      M[o + 8] = a20 * b00 + a21 * b10 + a22 * b20;
      M[o + 9] = a20 * b01 + a21 * b11 + a22 * b21;
      M[o + 10] = a20 * b02 + a21 * b12 + a22 * b22;
      M[o + 11] = a20 * tx + a21 * ty + a22 * tz + a23;
      const w = (B.used + k * 3) * 4;
      for (let j = 0; j < 12; j++) D[w + j] = M[o + j]!;
    }
    B.used += parts * 3;
  }

  /** World position of a part of the figure added last. */
  static at(part: number, x = 0, y = 0, z = 0): [number, number, number] {
    const o = part * 12;
    return [M[o]! * x + M[o + 1]! * y + M[o + 2]! * z + M[o + 3]!, M[o + 4]! * x + M[o + 5]! * y + M[o + 6]! * z + M[o + 7]!, M[o + 8]! * x + M[o + 9]! * y + M[o + 10]! * z + M[o + 11]!];
  }

  end(): void {
    this.geo.instanceCount = this.n;
    this.mesh.visible = this.n > 0;
    if (this.veil) this.veil.visible = this.n > 0;
    if (this.n) {
      this.inst.needsUpdate = true;
      this.look.needsUpdate = true;
    }
  }
  dispose(): void {
    this.geo.dispose();
  }
}

/** Keeps one Crowd per model, built the first time it is needed. */
export class Cast {
  readonly group = new Group();
  readonly bones = new Bones();
  /** Found by the function that makes the model. Names could clash: a Guard Hall and its fighters would both be `guard1`. */
  private crowds = new Map<(k: Kit) => void, Crowd>();
  private mat = lit({ parts: true, bones: this.bones.uniform, rim: 2.1 });
  private depth = litDepth({ parts: true, bones: this.bones.uniform });
  private veils = { foe: veiled(this.bones.uniform, [0.5, 0.13, 0.17]), friend: veiled(this.bones.uniform, [0.4, 0.29, 0.1]) };

  crowd(build: (k: Kit) => void, max = 160, veil?: 'foe' | 'friend'): Crowd {
    let c = this.crowds.get(build);
    if (!c) {
      const k = new Kit();
      build(k);
      c = new Crowd(k.build(), k.rig, this.bones, this.mat, this.depth, max, veil ? this.veils[veil] : null);
      this.crowds.set(build, c);
      this.group.add(c.mesh);
      if (c.veil) this.group.add(c.veil);
      c.begin();
    }
    return c;
  }
  begin(): void {
    this.bones.begin();
    for (const c of this.crowds.values()) c.begin();
  }
  end(): void {
    for (const c of this.crowds.values()) c.end();
    this.bones.end();
  }
  dispose(): void {
    for (const c of this.crowds.values()) c.dispose();
    this.crowds.clear();
    this.mat.dispose();
    this.depth.dispose();
    this.veils.foe.dispose();
    this.veils.friend.dispose();
    this.bones.tex.dispose();
    this.group.removeFromParent();
  }
}
