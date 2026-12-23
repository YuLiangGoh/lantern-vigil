import { Color, DirectionalLight, HemisphereLight, PCFShadowMap, Scene, Vector3, WebGLRenderer } from 'three';
import { damp } from '../core/math.ts';
import type { Biome } from '../data/types.ts';
import { CameraRig } from './camera.ts';
import { G } from './globals.ts';
import { lookAt, makeLook, moonlit } from './hours.ts';
import { LightMap } from './lightmap.ts';
import { Post } from './post.ts';
import { Sky } from './sky.ts';
import { makeNoise } from './textures.ts';

export type Quality = 'low' | 'medium' | 'high';
const PIXELS: Record<Quality, number> = { low: 1.1e6, medium: 2.4e6, high: 5e6 };
const RATIO: Record<Quality, number> = { low: 1.25, medium: 1.75, high: 2 };

const DEG = Math.PI / 180;

/** The renderer, the light and the camera. Knows nothing about the game. */
export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly rig = new CameraRig();
  readonly lights = new LightMap();
  readonly sky = new Sky();
  readonly post: Post;
  readonly sun = new DirectionalLight(0xffffff, 1);
  readonly fill = new HemisphereLight(0xffffff, 0xffffff, 1);
  readonly look = makeLook();
  hour = 0;
  /** 0..1, how much the rabbit's moon has taken over the light. */
  moon = 0;
  biome: Biome = 'village';
  quality: Quality;
  /** Falls when frames take too long, so weak devices stay smooth. */
  private scale = 1;
  private slow = 0;
  private fast = 0;
  w = 1;
  h = 1;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, quality: Quality) {
    this.canvas = canvas;
    this.quality = quality;
    this.renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    this.renderer.autoClear = true;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.post = new Post(quality === 'low' ? 0 : 4);
    G.uNoise.value = makeNoise();
    this.sun.castShadow = true;
    const size = quality === 'high' ? 3072 : quality === 'medium' ? 2048 : 1280;
    this.sun.shadow.mapSize.set(size, size);
    const c = this.sun.shadow.camera;
    c.left = -26;
    c.right = 26;
    c.top = 22;
    c.bottom = -22;
    c.near = 10;
    c.far = 110;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.radius = 2.2;
    this.scene.add(this.sun, this.sun.target, this.fill, this.sky.group);
    this.scene.matrixWorldAutoUpdate = true;
  }

  resize(w: number, h: number): void {
    this.w = w;
    this.h = h;
    const dpr = Math.min(window.devicePixelRatio || 1, RATIO[this.quality]);
    const ratio = Math.min(dpr, Math.sqrt(PIXELS[this.quality] / (w * h))) * this.scale;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.post.resize(Math.max(2, Math.floor(w * ratio)), Math.max(2, Math.floor(h * ratio)));
    this.rig.resize(w, h);
  }

  private dir = new Vector3();
  private tmp = new Color();
  private setLight(): void {
    const l = lookAt(this.hour, this.biome, this.look);
    if (this.moon > 0.002) moonlit(l, this.moon);
    this.dir.set(Math.cos(l.az * DEG) * Math.cos(l.el * DEG), Math.sin(l.el * DEG), Math.sin(l.az * DEG) * Math.cos(l.el * DEG));
    this.sun.position.copy(this.dir).multiplyScalar(60);
    this.sun.color.copy(l.sun);
    this.sun.intensity = l.power;
    this.fill.color.copy(l.sky);
    this.fill.groundColor.copy(l.ground);
    this.fill.intensity = l.fill;
    G.uMist.value.copy(l.mist);
    G.uRim.value.copy(l.rim);
    G.uEmit.value = l.emit;
    G.uPop.value = 0.24 * Math.min(1, Math.max(0, (l.lamp - 0.4) * 1.8));
    G.uSunDir.value.copy(this.dir);
    G.uSunCol.value.copy(l.sun).multiplyScalar(l.power / 3.4);
    G.uSky.value.copy(l.sky).multiplyScalar(l.fill * 0.62);
    this.post.grade.uExpo.value = l.expo;
    this.post.grade.uSat.value = l.sat;
    const day = this.moon < 0.5 && (this.hour < 1.5 || this.hour > 4.95) ? 1 : 0;
    this.sky.apply(l, this.dir, day);
    this.renderer.setClearColor(this.tmp.copy(l.mist), 1);
  }

  /** Seconds since the picture started, also while a battle is paused. */
  get time(): number {
    return G.uTime.value;
  }
  /** How strongly lamps show at this hour. */
  get lamp(): number {
    return this.look.lamp;
  }

  private shocks: { x: number; y: number; z: number; r: number; p: number; t: number; life: number }[] = [];
  /** A ring that runs outward and bends the picture. `r` is how far it gets in map units, `p` 0..1 how hard it pushes. */
  shock(x: number, y: number, z: number, r: number, p: number, life = 0.55, wait = 0): void {
    if (this.shocks.length > 5) this.shocks.shift();
    this.shocks.push({ x, y, z, r, p: p * this.rig.shakeScale, t: -wait, life });
  }
  private bend(dt: number): void {
    const { rings } = this.post, { rig } = this;
    this.shocks = this.shocks.filter((s) => (s.t += dt) < s.life);
    let n = 0;
    for (const s of this.shocks) {
      if (s.t < 0 || n >= rings.length) continue;
      const k = s.t / s.life, at = rig.toScreen(s.x, s.y, s.z);
      rings[n++]!.set(at.x / this.w, 1 - at.y / this.h, (s.r * rig.scale * (1 - (1 - k) ** 2)) / this.h, 0.03 * s.p * (1 - k) ** 1.5);
    }
    while (n < rings.length) rings[n++]!.w = 0;
  }

  /** Lights must be filled in (between `lights.begin()` and here) before calling this. */
  render(dt: number): void {
    G.uTime.value += dt;
    this.rig.update(dt);
    G.uVeil.value = damp(G.uVeil.value, this.rig.flying ? 0 : 1, 4, dt);
    this.bend(dt);
    this.setLight();
    this.renderer.info.reset();
    this.lights.render(this.renderer);
    this.renderer.setClearColor(this.tmp.copy(this.look.mist), 1);
    this.renderer.setRenderTarget(this.post.target);
    this.renderer.clear(true, true, false);
    this.renderer.render(this.scene, this.rig.cam);
    this.post.render(this.renderer);
  }

  /** Feed real frame times here. Lowers the resolution a step at a time if the device can't keep up. */
  pace(dt: number): void {
    if (dt > 0.25) return;
    if (dt > 1 / 38) this.slow++;
    else this.slow = Math.max(0, this.slow - 0.5);
    if (dt < 1 / 55) this.fast++;
    else this.fast = 0;
    if (this.slow > 45 && this.scale > 0.55) {
      this.scale = Math.max(0.55, this.scale - 0.12);
      this.slow = 0;
      this.resize(this.w, this.h);
    }
  }
}
