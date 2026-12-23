import { DirectionalLight, HalfFloatType, HemisphereLight, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { ENEMIES } from '../data/enemies.ts';
import type { EnemyId, HeroId, MasteryId, PropKind, TowerId } from '../data/types.ts';
import { Cast, Crowd, Pose } from './crowd.ts';
import { G } from './globals.ts';
import { Kit } from './kit.ts';
import { FOE_MODELS } from './models/foes.ts';
import { HERO_MODELS, MAN_MODELS } from './models/folk.ts';
import { still } from './models/kin.ts';
import { buildProp } from './models/props.ts';
import { danceHead, post, rooster, SHOTS } from './models/things.ts';
import { MASTERY_MODELS, TOWER_MODELS } from './models/towers.ts';

export type PicKey = `foe:${EnemyId}` | `hero:${HeroId}` | `bust:${HeroId}` | `tower:${TowerId}${1 | 2 | 3}` | `tower:${MasteryId}` | `man:${string}` | `prop:${PropKind}` | 'thing:lion' | 'thing:cracker' | 'thing:post' | 'thing:rooster';

const SMALL = 208, LARGE = 448;

/** Small pictures of everything in the game, taken with the game's own renderer. */
export class Portraits {
  private r: WebGLRenderer;
  private scene = new Scene();
  private cam = new PerspectiveCamera(20, 1, 0.5, 200);
  private cast = new Cast();
  private pose = new Pose();
  private raw = new WebGLRenderTarget(SMALL, SMALL, { type: HalfFloatType, samples: 4 });
  private flat = new WebGLRenderTarget(SMALL, SMALL);
  private copy = new Scene();
  private copyCam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private mat: ShaderMaterial;
  private done = new Map<string, string>();
  private wait = new Map<string, HTMLElement[]>();
  private next: PicKey | null = null;

  constructor(r: WebGLRenderer) {
    this.r = r;
    const sun = new DirectionalLight(0xfff0d8, 3.3), back = new DirectionalLight(0x9fc4ff, 1.5);
    sun.position.set(-3, 6, 6);
    back.position.set(5, 3, -5);
    this.scene.add(sun, sun.target, back, new HemisphereLight(0xdfe6ff, 0xa98866, 1.75), this.cast.group);
    this.mat = new ShaderMaterial({
      uniforms: { uTex: { value: this.raw.texture } }, depthTest: false, depthWrite: false, transparent: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D uTex;
        vec3 film(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
        void main() {
          vec4 t = texture2D(uTex, vUv);
          vec3 c = film(t.rgb / max(t.a, .001) * .74);
          float l = dot(c, vec3(.2126, .7152, .0722));
          c = mix(vec3(l), c, 1.1);
          c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
          gl_FragColor = vec4(c, clamp(t.a, 0., 1.));
        }`,
    });
    this.copy.add(new Mesh(new PlaneGeometry(2, 2), this.mat));
  }

  /** An element that shows the picture as soon as it exists. `soon` lets it jump the queue. */
  el(key: PicKey, cls = '', soon = false): HTMLElement {
    if (soon) this.next = key;
    const e = document.createElement('i');
    e.className = `pic ${cls}`;
    this.fill(e, key);
    return e;
  }
  fill(e: HTMLElement, key: PicKey): void {
    if (e.dataset['pic'] === key) return;
    e.dataset['pic'] = key;
    const url = this.done.get(key);
    if (url) {
      e.style.backgroundImage = `url("${url}")`;
      return;
    }
    e.style.backgroundImage = '';
    const w = this.wait.get(key);
    if (w) w.push(e);
    else this.wait.set(key, [e]);
  }
  /** Ask for a picture ahead of time. */
  want(...keys: PicKey[]): void {
    for (const k of keys) if (!this.done.has(k) && !this.wait.has(k)) this.wait.set(k, []);
  }
  get busy(): boolean {
    return this.wait.size > 0;
  }

  /** Take a few of the pictures asked for. Call between frames. */
  work(n = 1): void {
    if (!this.wait.size) return;
    const emit = G.uEmit.value, pop = G.uPop.value, snow = G.uSnow.value, rim = G.uRim.value.clone();
    G.uEmit.value = 0.85;
    G.uPop.value = 0;
    G.uSnow.value = 0;
    G.uRim.value.setRGB(0.26, 0.28, 0.36);
    while (n-- > 0 && this.wait.size) {
      const key: string = this.next && this.wait.has(this.next) ? this.next : this.wait.keys().next().value!, els = this.wait.get(key)!;
      this.wait.delete(key);
      const url = this.shoot(key as PicKey);
      this.done.set(key, url);
      for (const e of els) if (e.dataset['pic'] === key) e.style.backgroundImage = `url("${url}")`;
    }
    G.uEmit.value = emit;
    G.uPop.value = pop;
    G.uSnow.value = snow;
    G.uRim.value.copy(rim);
  }

  private shoot(key: PicKey): string {
    const [kind, id] = key.split(':') as [string, string], pose = this.pose, act = still(), SIZE = kind === 'hero' || kind === 'bust' || (kind === 'foe' && ENEMIES[id as EnemyId].boss) ? LARGE : SMALL;
    this.raw.setSize(SIZE, SIZE);
    this.flat.setSize(SIZE, SIZE);
    let build: (k: Kit) => void = () => {}, size = 1, turn = 0.42, pitch = 0.2, from = 0, zoom = 1.06;
    pose.reset();
    act.t = 1.3;
    act.id = 1;
    if (kind === 'foe' || kind === 'man' || kind === 'hero' || kind === 'bust') {
      const m = kind === 'foe' ? FOE_MODELS[id as EnemyId] : kind === 'man' ? MAN_MODELS[id as keyof typeof MAN_MODELS] : HERO_MODELS[id as HeroId];
      build = m.build;
      size = m.size;
      m.pose(pose, act);
      // Weapons are in the right hand: turn that side away so they don't cover the face.
      if (kind !== 'foe' || id === 'witch' || id === 'imp') turn = -0.42;
      if (kind === 'bust') {
        from = id === 'fong' || id === 'zhong' ? 0.34 : 0.42;
        turn = id === 'mei' ? -0.62 : -0.34;
        pitch = 0.1;
        zoom = 1.12;
      }
    } else if (kind === 'tower') {
      const lv = Number(id.at(-1)), m = lv >= 1 && lv <= 3 ? TOWER_MODELS[id.slice(0, -1) as TowerId][lv - 1]! : MASTERY_MODELS[id as MasteryId];
      build = m.build;
      m.pose(pose, { t: 1.2, aim: 0.6, since: 9, heat: 0.4, beat: 0, id: 1 });
      turn = 0.36;
      pitch = 0.36;
    } else if (kind === 'prop') {
      build = (k) => void buildProp(k, id as PropKind, 1, 'village', () => {});
      turn = 0.4;
      pitch = 0.36;
    } else if (id === 'lion') build = danceHead;
    else if (id === 'cracker') {
      build = SHOTS.cracker;
      turn = 1.1;
      pitch = 0.5;
    } else if (id === 'post') {
      build = post(true);
      turn = 0.2;
    } else if (id === 'rooster') {
      build = rooster;
      turn = 0.7;
    }
    // Portraits are large, so they are always made in full detail.
    const k = new Kit(), fine = Kit.detail;
    Kit.detail = 1;
    build(k);
    Kit.detail = fine;
    const geo = k.build(), c = new Cast();
    this.scene.remove(this.cast.group);
    this.cast.dispose();
    this.cast = c;
    this.scene.add(c.group);
    const crowd = c.crowd(key, () => ({ geo, rig: k.rig }), 1);
    c.begin();
    // Far outside the map, where no lamp of the running battle reaches.
    const X = 900, Z = 900;
    crowd.add(pose, X, 0, Z, turn, pose.lean, pose.roll, size, pose.flat, 0, 0, 0);
    c.end();
    // Frame it: look at where every corner of it lands on the picture.
    const dir = new Vector3(0, Math.sin(pitch), Math.cos(pitch)), right = new Vector3(1, 0, 0), up = new Vector3(0, Math.cos(pitch), -Math.sin(pitch));
    const pos = geo.getAttribute('position'), ext = geo.getAttribute('aExt');
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const v = new Vector3();
    for (let i = 0; i < pos.count; i += 2) {
      const [a, b, d] = Crowd.at(Math.round(ext.getX(i)), pos.getX(i), pos.getY(i), pos.getZ(i));
      v.set(a - X, b, d - Z);
      const px = v.dot(right), py = v.dot(up);
      x0 = Math.min(x0, px);
      x1 = Math.max(x1, px);
      y0 = Math.min(y0, py);
      y1 = Math.max(y1, py);
    }
    if (from > 0) {
      y0 += (y1 - y0) * from;
      const mid = (x0 + x1) / 2, half = Math.min((x1 - x0) / 2, (y1 - y0) * 0.56);
      x0 = mid - half;
      x1 = mid + half;
    }
    const span = Math.max(x1 - x0, y1 - y0) * zoom, dist = span / 2 / Math.tan((this.cam.fov * Math.PI) / 360) + 1.2;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    v.set(X, 0, Z).addScaledVector(right, cx).addScaledVector(up, cy);
    this.cam.position.copy(v).addScaledVector(dir, dist);
    this.cam.up.set(0, 1, 0);
    this.cam.lookAt(v);
    const r = this.r, old = r.getRenderTarget(), alpha = r.getClearAlpha(), auto = r.autoClear, sh = r.shadowMap.enabled;
    r.shadowMap.enabled = false;
    r.autoClear = true;
    r.setClearColor(0x000000, 0);
    r.setRenderTarget(this.raw);
    r.clear(true, true, false);
    r.render(this.scene, this.cam);
    r.setRenderTarget(this.flat);
    r.render(this.copy, this.copyCam);
    const px = new Uint8Array(SIZE * SIZE * 4);
    r.readRenderTargetPixels(this.flat, 0, 0, SIZE, SIZE, px);
    r.setRenderTarget(old);
    r.setClearAlpha(alpha);
    r.autoClear = auto;
    r.shadowMap.enabled = sh;
    geo.dispose();
    const cv = document.createElement('canvas');
    cv.width = cv.height = SIZE;
    const g = cv.getContext('2d')!, img = g.createImageData(SIZE, SIZE);
    for (let y = 0; y < SIZE; y++) img.data.set(px.subarray((SIZE - 1 - y) * SIZE * 4, (SIZE - y) * SIZE * 4), y * SIZE * 4);
    g.putImageData(img, 0, 0);
    return cv.toDataURL('image/png');
  }
}
