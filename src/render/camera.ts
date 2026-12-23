import { PerspectiveCamera, Vector3 } from 'three';
import { clamp, damp, easeInOut, lerp } from '../core/math.ts';
import { MAP } from './globals.ts';

const DEG = Math.PI / 180;

export interface Shot {
  pos: Vector3;
  look: Vector3;
  fov?: number;
}

/** The battle camera: fits the map to any screen, zooms, pans, shakes, and plays short camera moves. */
export class CameraRig {
  readonly cam = new PerspectiveCamera(26, 1, 2, 900);
  pitch = 50 * DEG;
  yaw = 0;
  zoom = 1;
  maxZoom = 3;
  private wantZoom = 1;
  private pan = { x: 0, z: 0 };
  private wantPan = { x: 0, z: 0 };
  private fitDist = 60;
  private fitX = 0;
  private fitZ = 0;
  private trauma = 0;
  private time = 0;
  private play: { from: Shot; to: Shot; t: number; dur: number; done?: () => void } | null = null;
  private hold: Shot | null = null;
  private w = 1;
  private h = 1;
  /** Screen shake can be turned off in the settings. */
  shakeScale = 1;
  /** Slow drift for menus, and how far the pointer is from the middle (-1..1), which moves the picture a little. */
  idle = 0;
  tilt = { x: 0, y: 0 };
  private tilted = { x: 0, y: 0 };

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    this.cam.aspect = w / h;
    // On a tall screen the whole scene is turned a quarter, so the long side of the map runs up the screen.
    this.yaw = w / h < 0.92 ? -Math.PI / 2 : 0;
    this.cam.fov = 26;
    this.fit();
  }

  private fit(): void {
    const top = 0.84, bottom = -0.93, side = 0.985;
    const corners: [number, number][] = [[-MAP.hw - 0.4, -MAP.hh], [MAP.hw + 0.4, -MAP.hh], [-MAP.hw - 0.4, MAP.hh], [MAP.hw + 0.4, MAP.hh]];
    const v = new Vector3();
    let lo = 15, hi = 240, cx = 0, cz = 0;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    for (let k = 0; k < 26; k++) {
      const d = (lo + hi) / 2;
      let minY = 9, maxY = -9, maxX = 0;
      cx = cz = 0;
      // Slide along the view direction until the picture is centred between the two bars.
      for (let q = 0; q < 6; q++) {
        this.place(cx, cz, d);
        minY = 9;
        maxY = -9;
        maxX = 0;
        for (const [x, z] of corners) {
          v.set(x, 0, z).project(this.cam);
          minY = Math.min(minY, v.y);
          maxY = Math.max(maxY, v.y);
          maxX = Math.max(maxX, Math.abs(v.x));
        }
        const off = (minY + maxY) / 2 - (top + bottom) / 2;
        const units = off * d * Math.tan((this.cam.fov * DEG) / 2) / Math.sin(this.pitch);
        cx += -s * units;
        cz += -c * units;
      }
      const ok = maxX <= side && maxY - minY <= top - bottom;
      if (ok) hi = d;
      else lo = d;
    }
    this.fitDist = hi;
    this.fitX = cx;
    this.fitZ = cz;
    if (this.yaw !== 0) this.wantZoom = this.zoom = Math.max(this.zoom, 1.25);
  }

  private place(x: number, z: number, d: number): void {
    const h = Math.cos(this.pitch) * d;
    this.cam.position.set(x + Math.sin(this.yaw) * h, Math.sin(this.pitch) * d, z + Math.cos(this.yaw) * h);
    this.cam.lookAt(x, 0, z);
    this.cam.updateProjectionMatrix();
    this.cam.updateMatrixWorld();
  }

  private clampPan(): void {
    const k = 1 - 1 / this.wantZoom;
    this.wantPan.x = clamp(this.wantPan.x, -MAP.hw * k - 0.01, MAP.hw * k + 0.01);
    this.wantPan.z = clamp(this.wantPan.z, -(MAP.hh + 1) * k - 0.01, (MAP.hh + 1) * k + 0.01);
  }

  /** Zoom while the ground under the pointer stays put. */
  zoomAt(factor: number, sx: number, sy: number): void {
    const before = this.pick(sx, sy);
    const z0 = this.wantZoom;
    this.wantZoom = clamp(this.wantZoom * factor, 1, this.maxZoom);
    if (before) {
      const k = 1 - z0 / this.wantZoom;
      const cx = this.fitX * (1 - k) + this.wantPan.x, cz = this.fitZ * (1 - k) + this.wantPan.z;
      this.wantPan.x += (before.x - cx) * k;
      this.wantPan.z += (before.z - cz) * k;
    }
    this.clampPan();
  }

  /** Drag the ground by this many screen pixels. */
  dragBy(dx: number, dy: number): void {
    const units = (2 * (this.fitDist / this.wantZoom) * Math.tan((this.cam.fov * DEG) / 2)) / this.h;
    const rx = dx * units, rz = (dy * units) / Math.sin(this.pitch);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    this.wantPan.x -= rx * c + rz * s;
    this.wantPan.z -= -rx * s + rz * c;
    this.clampPan();
  }

  reset(): void {
    this.wantZoom = this.yaw !== 0 ? 1.25 : 1;
    this.wantPan = { x: 0, z: 0 };
  }
  snap(): void {
    this.zoom = this.wantZoom;
    this.pan = { ...this.wantPan };
  }
  get zoomed(): boolean {
    return this.wantZoom > 1.02;
  }
  focus(x: number, z: number, zoom: number): void {
    this.wantZoom = clamp(zoom, 1, this.maxZoom);
    this.wantPan = { x, z };
    this.clampPan();
  }

  shake(power: number): void {
    this.trauma = Math.min(1, this.trauma + power);
  }

  /** The normal view as a shot, to fly from or to. */
  battle(): Shot {
    const d = this.fitDist / this.zoom, x = this.fitX / this.zoom + this.pan.x, z = this.fitZ / this.zoom + this.pan.z, h = Math.cos(this.pitch) * d;
    return { pos: new Vector3(x + Math.sin(this.yaw) * h, Math.sin(this.pitch) * d, z + Math.cos(this.yaw) * h), look: new Vector3(x, 0, z), fov: 26 };
  }
  current(): Shot {
    const dir = new Vector3(0, 0, -1).applyQuaternion(this.cam.quaternion);
    return { pos: this.cam.position.clone(), look: this.cam.position.clone().addScaledVector(dir, this.cam.position.y / Math.max(0.12, -dir.y)), fov: this.cam.fov };
  }
  /** Fly to a shot after `wait` seconds. With `stay`, the camera remains there until `release`. */
  fly(to: Shot, dur: number, from?: Shot, stay = false, done?: () => void, wait = 0): void {
    this.play = { from: from ?? this.current(), to, t: -wait, dur, done };
    this.hold = stay ? to : null;
  }
  release(dur = 1.2): void {
    this.hold = null;
    if (dur > 0) this.play = { from: this.current(), to: this.battle(), t: 0, dur };
    else this.play = null;
  }
  get flying(): boolean {
    return this.play !== null || this.hold !== null;
  }
  /** Stay here from now on. */
  stay(at: Shot): void {
    this.hold = at;
    this.play = null;
  }
  /** Get to the end of the present flight quickly. */
  skip(): void {
    if (this.play) this.play = { ...this.play, from: this.current(), t: 0, dur: 0.45 };
  }

  update(dt: number): void {
    this.time += dt;
    this.zoom = damp(this.zoom, this.wantZoom, 14, dt);
    this.pan.x = damp(this.pan.x, this.wantPan.x, 14, dt);
    this.pan.z = damp(this.pan.z, this.wantPan.z, 14, dt);
    let shot = this.hold ?? this.battle();
    if (this.play) {
      const p = this.play;
      p.t += dt;
      const k = easeInOut(clamp(p.t / p.dur, 0, 1));
      const to = this.hold ? p.to : this.battle();
      shot = { pos: p.from.pos.clone().lerp(to.pos, k), look: p.from.look.clone().lerp(to.look, k), fov: lerp(p.from.fov ?? 26, to.fov ?? 26, k) };
      if (p.t >= p.dur) {
        this.play = null;
        p.done?.();
      }
    }
    this.cam.position.copy(shot.pos);
    if (this.idle > 0) {
      this.tilted.x = damp(this.tilted.x, this.tilt.x, 2.5, dt);
      this.tilted.y = damp(this.tilted.y, this.tilt.y, 2.5, dt);
      this.cam.position.x += (Math.sin(this.time * 0.11) * 2.2 + this.tilted.x * 1.8) * this.idle;
      this.cam.position.y += (Math.sin(this.time * 0.083 + 1) * 0.9 - this.tilted.y * 0.9) * this.idle;
    }
    if (this.trauma > 0) {
      const a = this.trauma * this.trauma * 0.55 * this.shakeScale, t = this.time * 34;
      this.cam.position.x += Math.sin(t * 1.1) * a;
      this.cam.position.y += Math.sin(t * 1.37 + 2) * a * 0.7;
      this.trauma = Math.max(0, this.trauma - dt * 1.7);
    }
    if (this.cam.fov !== (shot.fov ?? 26)) {
      this.cam.fov = shot.fov ?? 26;
      this.cam.updateProjectionMatrix();
    }
    this.cam.lookAt(shot.look);
    this.cam.updateMatrixWorld();
  }

  private ray = new Vector3();
  /** Ground point under a screen pixel. */
  pick(sx: number, sy: number, y = 0): { x: number; z: number } | null {
    this.ray.set((sx / this.w) * 2 - 1, 1 - (sy / this.h) * 2, 0.5).unproject(this.cam).sub(this.cam.position);
    if (this.ray.y >= -1e-4) return null;
    const t = (y - this.cam.position.y) / this.ray.y;
    return { x: this.cam.position.x + this.ray.x * t, z: this.cam.position.z + this.ray.z * t };
  }
  /** A point straight out from a screen pixel, this far from the camera. */
  at(sx: number, sy: number, far: number): [number, number, number] {
    this.ray.set((sx / this.w) * 2 - 1, 1 - (sy / this.h) * 2, 0.5).unproject(this.cam).sub(this.cam.position).normalize();
    const p = this.cam.position;
    return [p.x + this.ray.x * far, p.y + this.ray.y * far, p.z + this.ray.z * far];
  }
  /** Screen pixel of a world point. */
  toScreen(x: number, y: number, z: number): { x: number; y: number } {
    this.ray.set(x, y, z).project(this.cam);
    return { x: ((this.ray.x + 1) / 2) * this.w, y: ((1 - this.ray.y) / 2) * this.h };
  }
  /** Pixels per world unit near the middle of the map. */
  get scale(): number {
    return this.h / (2 * (this.fitDist / this.zoom) * Math.tan((this.cam.fov * DEG) / 2));
  }
}
