import { angleDelta, clamp, clamp01, damp, easeOutBack, hash, lerp, smooth } from '../core/math.ts';
import { ENEMIES } from '../data/enemies.ts';
import { HEROES } from '../data/heroes.ts';
import type { EnemyId } from '../data/types.ts';
import { HOP } from '../sim/foes.ts';
import { spotAt } from '../sim/path.ts';
import { DT, type Sim } from '../sim/sim.ts';
import type { Enemy, Ev, Hero, Lion, Man, Shot, ShotKind, Tower } from '../sim/types.ts';
import { Cast, Crowd, Pose } from './crowd.ts';
import { Bars, Beams, F, Fx, glyph, K, Marks } from './fx.ts';
import { Kit, lin } from './kit.ts';
import { FOE_MODELS, type FoeKey } from './models/foes.ts';
import { HERO_MODELS, MAN_MODELS } from './models/folk.ts';
import { type Act, type Model, still } from './models/kin.ts';
import { banner, danceBody, danceHead, dragonBody, dragonHead, ghostGate, lionHead, plot, post, rooster, SHOTS } from './models/things.ts';
import { MASTERY_MODELS, TOWER_MODELS, type TowerModel } from './models/towers.ts';
import { Party } from './party.ts';
import type { Quality, Stage } from './stage.ts';
import type { World } from './world.ts';

export const FLY = 1.95;
type RGB = [number, number, number];

/** What the picture remembers about one figure between frames. */
interface Puppet {
  x: number;
  z: number;
  walk: number;
  go: number;
  turn: number;
  t: number;
  cast: number;
  castLen: number;
  flash: number;
  hp: number;
  was: number;
  fight: number;
  seen: number;
  /** Fades in on arrival. */
  born: number;
  /** Rises out of the ground. */
  rise: number;
  key: string;
  jump: { x: number; z: number; t: number; dur: number; h: number } | null;
}
interface Fallen {
  key: string;
  m: Model;
  x: number;
  y: number;
  z: number;
  turn: number;
  t: number;
  life: number;
  hot: number;
  seed: number;
  act: Act;
  /** Pulled into a tower. */
  to: RGB | null;
  back: number;
}
interface Frame {
  t: number;
  since: number;
  aim: number;
  want: number;
  beat: number;
  grow: number;
  key: string;
  off: string;
  gulp: number;
  seen: number;
}

/** Main colour of each kind, for scraps and ash. */
const COLOR: Record<EnemyId, string> = {
  imp: '#3f8f86', fox: '#9a93a6', boar: '#7d5340', crow: '#5b4f86', shade: '#5a4a9a', moth: '#e9d8b4', ogre: '#b5654a', witch: '#7a4aa8', drowned: '#4c7d88', bride: '#ee4038', paperman: '#fffaf0', toad: '#f0b93a', skin: '#6fa04a',
  jiangshi: '#2f4a86', ghost: '#6388a4', drummer: '#efe6cf', centipede: '#c2402a', segment: '#8f3226', lion: '#a9aba8', wraith: '#a8dcf4', wolf: '#dfe8f4', ninehead: '#8a2f4a', kui: '#4c5f8a', boarking: '#4a2f38', foxqueen: '#f6b850', taotie: '#4f8a76', nian: '#3b3f7c',
};
const rgb = (hex: string, k = 1): RGB => {
  const c = lin(hex);
  return [c[0] * k, c[1] * k, c[2] * k];
};

/** Height of the flight above the straight line, and how a shot is drawn. */
const ARC: Record<ShotKind, number> = { arrow: 0.7, bolt: 0.25, moon: 0, sun: 0, charm: 0.5, seal: 0, cracker: 3.2, rocket: 2.6, crow: 1.4, sky: 2.6, moth: 0.7, pill: 1.7, mooncake: 2.4, sword: 0.5, hex: 0.5, ice: 0.3, oil: 1.7 };
const SPIN: Partial<Record<ShotKind, number>> = { cracker: 11, mooncake: 9, oil: 5, pill: 6 };
const GLOW: Partial<Record<ShotKind, [RGB, number, number]>> = {
  moon: [[0.6, 0.8, 1.2], 1.5, 0.7], sun: [[1.3, 0.9, 0.35], 2.4, 1.2], charm: [[1, 0.75, 0.3], 1, 0.45], seal: [[1.2, 0.5, 0.3], 2.2, 0.8], cracker: [[1, 0.55, 0.2], 0.9, 0.35], rocket: [[1, 0.6, 0.25], 1, 0.4], crow: [[1.2, 0.6, 0.2], 1.6, 0.7],
  sky: [[1.1, 0.6, 0.25], 1.7, 0.7], moth: [[1.1, 0.6, 0.2], 1.1, 0.5], pill: [[0.5, 1.1, 0.8], 1, 0.4], mooncake: [[1.1, 0.8, 0.4], 1.1, 0.4], sword: [[0.6, 0.85, 1.2], 0.9, 0.4], hex: [[0.8, 0.4, 1.2], 1, 0.4], ice: [[0.4, 0.8, 1.2], 1, 0.4], oil: [[1.1, 0.4, 0.15], 1, 0.4],
};

export class View {
  readonly cast = new Cast();
  readonly fx: Fx;
  readonly marks = new Marks();
  readonly beams = new Beams();
  readonly bars = new Bars();
  readonly stage: Stage;
  readonly world: World;
  sim: Sim;
  private pose = new Pose();
  private act = still();
  private puppets = new Map<number, Puppet>();
  private frames = new Map<number, Frame>();
  private fallen: Fallen[] = [];
  private lamps = new Map<string, number>();
  private n = 0;
  private a = 1;
  private dt = 0;
  private clock = 0;
  private said = 0;
  /** Where coins fly to, in world space. */
  purse: RGB | null = null;
  /** Hovered or chosen things get a little brighter. */
  hot = 0;
  chosen = 0;
  hotPlot = -1;
  hotPost = -1;
  /** The tower whose rally flag shows. */
  flagOf = 0;
  /** A tower that isn't there yet, shown on its plot. */
  ghost: { k: Tower['k']; lv: number; m: Tower['m']; plot: number } | null = null;
  /** Road lit up while choosing where the lion runs, -1 for none. */
  lane = -1;
  /** A spot to point at, set again every frame. */
  beacon: readonly [number, number] | null = null;
  /** Sky lanterns rising from the village, on the title and at the very end. None left the ground before `wishFrom`. */
  wishes = 0;
  wishFrom = -Infinity;
  /** No health bars and no empty plots: for the title. */
  plain = false;
  party: Party | null = null;
  /** 0..1, the rooster on the gate at dawn. */
  crow = -1;
  /** Real time since the last frame, for things that move while the battle is paused. */
  private real = 0;
  /** The lion that appears over Master Fong when he roars. */
  private spirits: { id: number; x: number; z: number; t: number; life: number }[] = [];

  constructor(stage: Stage, world: World, sim: Sim, quality: Quality) {
    this.stage = stage;
    this.world = world;
    this.sim = sim;
    this.fx = new Fx(quality === 'high' ? 2 : 1);
    stage.moon = 0;
    this.fx.amount = quality === 'low' ? 0.45 : quality === 'medium' ? 0.75 : 1;
    stage.scene.add(this.cast.group, this.marks.batch.mesh, this.beams.batch.mesh, this.fx.batch.mesh, this.bars.batch.mesh);
  }

  private ground(x: number, z: number): number {
    return this.world.land.floorAt(x, z);
  }
  private crowd(key: string, build: (k: Kit) => void, max?: number, veil?: 'foe' | 'friend'): Crowd {
    return this.cast.crowd(key, () => {
      const k = new Kit();
      build(k);
      return { geo: k.build(), rig: k.rig };
    }, max, veil);
  }

  /** After a rewind nothing on screen is true any more. */
  reset(): void {
    this.puppets.clear();
    this.frames.clear();
    this.fallen.length = 0;
    this.spirits.length = 0;
    this.stage.moon = this.sim.s.moon > 0 ? 1 : 0;
    this.fx.clear();
    this.marks.clear();
    this.beams.clear();
  }

  // One frame ---------------------------------------------------------------

  /** `dt` is battle time (0 when paused), `alpha` how far we are between two steps. */
  frame(dt: number, alpha: number, real = dt): void {
    const { stage, sim, cast, marks, beams, bars } = this, s = sim.s;
    this.n++;
    this.real = real;
    this.a = alpha;
    this.dt = dt;
    this.clock += dt;
    cast.begin();
    marks.begin();
    beams.begin();
    bars.begin();
    stage.lights.begin();
    for (const [x, z, r, p] of this.world.lamps) stage.lights.add(x, z, r, 1, 0.62, 0.3, p * stage.lamp * 0.85);
    this.drawPlots();
    for (const t of s.towers) this.drawTower(t);
    for (const e of s.enemies) this.drawEnemy(e);
    for (const m of s.men) this.drawMan(m);
    if (s.hero) this.drawMan(s.hero);
    for (const b of s.shots) this.drawShot(b);
    this.drawZones();
    this.drawPreview();
    for (const l of s.lions) this.drawLion(l);
    this.drawFallen(dt);
    this.drawSpirits(dt);
    if (this.wishes > 0) this.drawWishes();
    this.party?.update(real);
    stage.moon = damp(stage.moon, s.moon > 0 ? 1 : 0, s.moon > 0 ? 3.2 : 1.5, dt);
    this.drawMoon();
    this.drawLights();
    if (this.crow >= 0) this.drawRooster();
    for (const [id, p] of this.puppets) if (p.seen !== this.n) this.puppets.delete(id);
    for (const [id, f] of this.frames) if (f.seen !== this.n) this.frames.delete(id);
    marks.update(dt);
    beams.update(dt);
    this.fx.update(this.party ? real : dt);
    if (this.plain) bars.begin();
    cast.end();
    marks.end();
    beams.end();
    bars.end();
  }

  private lampOf(key: string, on: boolean, dt: number): number {
    const v = damp(this.lamps.get(key) ?? 0, on ? 1 : 0, on ? 9 : 7, Math.max(dt, 1 / 120));
    this.lamps.set(key, v);
    return v;
  }

  /** The exact discs the rules use, in warm light. */
  private drawLights(): void {
    const { stage, sim } = this, s = sim.s, L = stage.lights, P = stage.lamp, live = new Set<string>();
    for (const l of sim.lights) {
      const key = `${l.k}${l.id}`;
      live.add(key);
      const v = this.lampOf(key, true, this.dt), p = this.puppets.get(l.id);
      const flick = 0.95 + 0.05 * Math.sin(this.clock * 7 + l.id * 2.1) * Math.sin(this.clock * 3.1 + l.id);
      let x = l.x, z = l.y, c: RGB = [1, 0.69, 0.38], k = 1.0;
      if (l.k === 'man' && p) {
        x = p.x;
        z = p.z;
        if (s.hero?.id === l.id && s.hero.hero === 'rabbit') c = [0.62, 1, 0.82];
        k = 0.85;
      } else if (l.k === 'tower') {
        const t = sim.tower(l.id);
        k = 1.12;
        if (t?.m === 'mirror') c = [1, 0.8, 0.5];
      } else if (l.k === 'zone') {
        c = [1, 0.7, 0.36];
        const o = s.zones.find((q) => q.id === l.id);
        if (o?.k === 'swords') c = [0.62, 0.82, 1.2];
        if (o) k = 0.75 * clamp01((o.dur - o.t) * 2);
      } else if (l.k === 'beast') {
        const o = s.lions.find((q) => q.id === l.id);
        if (o) {
          x = lerp(o.px, o.x, this.a);
          z = lerp(o.py, o.y, this.a);
        }
        k = 1.3;
      }
      L.add(x, z, l.r, c[0], c[1], c[2], k * v * flick * P, 0.42);
      this.memo.set(key, [x, z, l.r, c]);
    }
    // Lamps that just went out fade instead of vanishing.
    for (const [key, v] of this.lamps) if (!live.has(key)) {
      const w = damp(v, 0, 7, Math.max(this.dt, 1 / 120)), m = this.memo.get(key);
      if (w < 0.02 || !m) {
        this.lamps.delete(key);
        this.memo.delete(key);
        continue;
      }
      this.lamps.set(key, w);
      L.add(m[0], m[1], m[2], m[3][0], m[3][1], m[3][2], w * P, 0.42);
    }
    if (stage.moon > 0.01) L.add(0, 0, 36, 0.52, 0.68, 1.05, 0.58 * stage.moon, 0.95);
  }
  private memo = new Map<string, [number, number, number, RGB]>();

  /** Fireworks from now on. `ear` hears every one of them. */
  celebrate(ear: (k: 'rise' | 'burst' | 'word', x: number) => void): void {
    this.party = new Party(this.fx, this.stage.rig, (x, z, r, c, p, life) => this.flare(x, z, r, c, p, life), ear);
    this.wishes = 200;
    this.wishFrom = this.stage.time;
  }
  /** Strings of firecrackers and red paper left and right of a gate. */
  cheer(): void {
    const [x, , z] = this.world.perch, c = this.stage.rig.cam.position, l = Math.hypot(c.x - x, c.z - z) || 1, dx = (c.x - x) / l, dz = (c.z - z) / l;
    const { fx } = this, R = Math.random, list = [rgb('#e8322a'), rgb('#d8242a'), rgb('#ffcb52'), rgb('#ff8a3a')];
    for (const q of [-1, 1]) for (let i = 0; i < 16; i++) {
      const px = x + dz * q * 2.3 + (R() - 0.5) * 0.8, pz = z - dx * q * 2.3 + (R() - 0.5) * 0.8, y = this.ground(px, pz) + 0.3 + (i / 16) * 2.6, wait = 0.5 + i * 0.13 + R() * 0.05;
      fx.add({ x: px, y, z: pz, s: 0.4, s1: 1.1, life: 0.13, wait, r: 4, g: 2.3, b: 0.8, add: 1, f: F.burst, rot: R() * 6 });
      fx.add({ x: px, y, z: pz, vy: 0.9, s: 0.25, s1: 0.9, life: 1.1, wait, r: 0.86, g: 0.8, b: 0.76, a: 0.4, f: F.smoke });
      fx.many(9, (_r, j) => {
        const a = R() * 6.283, v = 1.5 + R() * 3, c = list[j % 4]!;
        return { x: px, y, z: pz, vx: Math.cos(a) * v, vy: 1 + R() * 4, vz: Math.sin(a) * v, grav: 5, drag: 1.3, s: 0.06 + R() * 0.05, life: 3.4 + R() * 2, wait, r: c[0], g: c[1], b: c[2], f: F.paper, rot: R() * 6, spin: (R() - 0.5) * 16, floor: this.ground(px, pz) + 0.04 };
      });
    }
  }

  private drawPlots(): void {
    const { sim, pose, stage } = this, s = sim.s, pc = this.crowd('plot', plot, 40), on = this.crowd('post1', post(true), 40), off = this.crowd('post0', post(false), 40);
    const used = new Set(s.towers.map((t) => t.plot));
    sim.level.plots.forEach(([x, z], i) => {
      if (used.has(i) || this.plain) return;
      const y = this.ground(x, z), h = this.hotPlot === i ? 1 : 0;
      pose.reset();
      if (this.ghost?.plot === i) return;
      pose.ry[1] = Math.sin(this.clock * 0.8 + i) * 0.06;
      pose.y[1] = h * 0.1;
      pc.add(pose, x, y, z, 0, 0, 0, 1 + h * 0.05, 1, 0, 0, 0, 1, 0.86, 0.5, h * 0.22);
    });
    s.posts.forEach((p, i) => {
      const y = this.ground(p.x, p.y), hot = this.hotPost === i ? 1 : 0;
      pose.reset();
      pose.rz[1] = Math.sin(this.clock * 1.7 + i * 2) * 0.07;
      pose.rx[1] = Math.sin(this.clock * 1.3 + i) * 0.05;
      (p.lit ? on : off).add(pose, p.x, y, p.y, i * 0.9 + 0.3, 0, 0, 1 + hot * 0.08, 1, 0, 0, 0, 1, 0.86, 0.5, hot * 0.25);
      this.marks.put(K.shadow, p.x, y, p.y, 0.5, [0.05, 0.04, 0.09], 0.4);
      void stage;
    });
  }

  // Figures -----------------------------------------------------------------

  private puppet(id: number, x: number, z: number, face: number, hp: number, key: string): Puppet {
    let p = this.puppets.get(id);
    if (!p) {
      p = { x, z, walk: hash(id) * 6.28, go: 0, turn: Math.PI / 2 - face, t: hash(id, 2) * 10, cast: -1, castLen: 0.6, flash: 0, hp, was: hp, fight: 0, seen: 0, born: 0, rise: 1, key, jump: null };
      this.puppets.set(id, p);
    }
    p.seen = this.n;
    p.key = key;
    return p;
  }

  /** Shared movement: where it is, how fast its legs go, which way it looks. */
  private move(p: Puppet, px: number, py: number, x: number, y: number, face: number, m: Model): void {
    const far = Math.hypot(x - px, y - py) > 1.2, k = far ? 1 : this.a, dt = this.dt;
    let nx = lerp(px, x, k), nz = lerp(py, y, k);
    if (p.jump) {
      const j = p.jump;
      j.t += dt;
      const u = clamp01(j.t / j.dur);
      nx = lerp(j.x, nx, u);
      nz = lerp(j.z, nz, u);
      if (u >= 1) p.jump = null;
    }
    const d = Math.hypot(nx - p.x, nz - p.z);
    if (dt > 0) {
      const v = d > 1 ? 0 : d / dt;
      p.go = damp(p.go, clamp01(v / 0.55), 12, dt);
      p.walk += Math.min(d, 0.6) * (5.4 / m.size);
      p.turn += angleDelta(p.turn, Math.PI / 2 - face) * (1 - Math.exp(-11 * dt));
      p.t += dt;
      p.born = Math.min(1, p.born + dt * 2.5);
      p.rise = Math.min(1, p.rise + dt * 1.6);
      p.flash = Math.max(0, p.flash - dt * 6);
      if (p.cast >= 0) {
        p.cast += dt / p.castLen;
        if (p.cast >= 1) p.cast = -1;
      }
    }
    p.x = nx;
    p.z = nz;
  }

  /** Where in a blow the figure is, from the time to the next one. */
  private blow(atk: number, rate: number): number {
    const W = Math.min(0.3, rate * 0.4), since = rate - atk;
    if (since >= 0 && since < 0.09) return 0.36 + (since / 0.09) * 0.19;
    if (since >= 0.09 && since < 0.42) return 0.55 + ((since - 0.09) / 0.33) * 0.45;
    if (atk < W && atk > -0.05) return 0.35 * (1 - Math.max(0, atk) / W);
    return -1;
  }

  private drawEnemy(e: Enemy): void {
    const def = ENEMIES[e.k], key: FoeKey = e.k === 'skin' && !e.seen ? 'neighbour' : e.k === 'lion' && e.n > 0 ? 'lion2' : e.k, m = FOE_MODELS[key];
    const p = this.puppet(e.id, e.x, e.y, e.face, e.hp / e.max, key);
    this.move(p, e.px, e.py, e.x, e.y, e.face, m);
    const act = this.act, pose = this.pose, dt = this.dt;
    Object.assign(act, { t: p.t, walk: p.walk, go: p.go, hit: -1, cast: p.cast, fight: 0, hop: -1, n: e.n, id: e.id });
    p.fight = damp(p.fight, e.st === 'fight' ? 1 : 0, 10, Math.max(dt, 0.001));
    act.fight = p.fight;
    if (e.st === 'fight' && e.stun <= 0) act.hit = this.blow(e.atk + DT * (1 - this.a), def.rate);
    const hop = HOP[e.k];
    if (hop && e.st === 'walk' && e.stun <= 0) {
      const u = ((e.age - DT * (1 - this.a) + hop.cycle) % hop.cycle) / hop.cycle;
      act.hop = u < hop.air ? u / hop.air : -(u - hop.air);
      act.go = 1;
    }
    if (e.k === 'boarking') act.n = e.s2 > 0 ? 1 : 0;
    pose.reset();
    m.pose(pose, act);
    let y = this.ground(p.x, p.z) + pose.up * m.size, gone = 0, size = m.size, r = 0, g = 0, b = 0, a = 0, lean = pose.lean, roll = pose.roll;
    if (def.fly) y += FLY - (e.k === 'moth' ? e.s2 * 0.35 : 0) + Math.sin(p.t * 1.7) * 0.07;
    if (e.k === 'centipede' || e.k === 'segment') size *= 1;
    if (e.k === 'drowned' && e.n === 1 && e.age < 1.1) y -= (1 - smooth(0, 1.05, e.age)) * 1.35;
    if (p.jump) y += Math.sin(clamp01(p.jump.t / p.jump.dur) * Math.PI) * p.jump.h;
    if (e.hide && e.k === 'shade') {
      gone = 0.44 + 0.05 * Math.sin(p.t * 4);
      [r, g, b, a] = [0.02, 0.015, 0.05, 0.62];
    }
    const twin = e.k === 'foxqueen' && e.made;
    if (twin) {
      gone = 0.16 + 0.05 * Math.sin(p.t * 5);
      [r, g, b, a] = [0.55, 0.3, 0.9, 0.32];
      size *= 0.94;
    }
    if (e.made && e.k === 'paperman') size *= easeOutBack(p.born);
    if (e.burnT > 0) {
      [r, g, b, a] = [1.1, 0.35, 0.06, 0.24 + 0.08 * Math.sin(p.t * 22)];
      this.often(16, () => this.fx.add({ x: p.x + (Math.random() - 0.5) * def.r * 1.2, y: y + Math.random() * m.tall * 0.8, z: p.z + (Math.random() - 0.5) * def.r, vy: 1.3, s: 0.13, s1: 0.03, life: 0.42, r: 3, g: 1.1, b: 0.25, add: 0.9, f: F.flame }));
    }
    if (e.slowT > 0 && e.slow > 0.1) [r, g, b, a] = [0.25, 0.5, 1.1, 0.26];
    if (e.mark > 0) {
      [r, g, b, a] = [0.9, 1.05, 1.4, 0.3 + 0.1 * Math.sin(p.t * 9)];
      this.often(7, () => this.fx.add({ x: p.x + (Math.random() - 0.5) * def.r * 2, y: y + Math.random() * m.tall, z: p.z, vy: 0.5, s: 0.09, s1: 0, life: 0.6, r: 1.6, g: 2, b: 3, add: 1, f: F.star }));
    }
    if (e.stun > 0) {
      roll += Math.sin(p.t * 7) * 0.05;
      if (e.stun > 0.25) for (let i = 0; i < 3; i++) {
        const w = this.clock * 5 + i * 2.094, R = def.r * 0.72;
        this.fx.now({ x: p.x + Math.cos(w) * R, y: y + m.tall + 0.16, z: p.z + Math.sin(w) * R * 0.8, s: 0.11, r: 2.1, g: 1.6, b: 0.5, a: 0.75, add: 0.5, f: F.star, rot: w });
      }
    }
    if (e.fear > 0) this.often(9, () => this.fx.add({ x: p.x + (Math.random() - 0.5) * 0.4, y: y + m.tall, z: p.z, vx: (Math.random() - 0.5) * 2, vy: 2, grav: 7, s: 0.07, life: 0.45, r: 0.5, g: 1.2, b: 2, add: 0.4, f: F.drop }));
    if (p.flash > 0) [r, g, b, a] = [1.5, 1.35, 1.1, p.flash * 0.62];
    if (this.hot === e.id) a = Math.max(a, 0.12), (r = Math.max(r, 1)), (g = Math.max(g, 0.9)), (b = Math.max(b, 0.7));
    if (p.born < 1 && !e.made && e.k !== 'drowned') gone = Math.max(gone, (1 - p.born) * 0.75);
    this.crowd(key, m.build, e.k === 'segment' ? 90 : 120, 'foe').add(pose, p.x, y, p.z, p.turn, lean, roll, size, pose.flat, gone, 0, hash(e.id) * 3, r, g, b, a);
    this.marks.put(K.shadow, p.x, this.ground(p.x, p.z), p.z, m.foot * (def.fly ? 0.9 : 1.15), [0.04, 0.03, 0.09], (def.fly ? 0.3 : 0.5) * (e.hide ? 0.7 : 1) * (y < -0.2 ? 0 : 1));

    // Health.
    const k = clamp01(e.hp / e.max);
    if (k < p.hp - 0.004 && p.hp - k > 0.02) p.flash = Math.max(p.flash, Math.min(1, 0.35 + (p.hp - k) * 3));
    p.hp = k;
    p.was = Math.max(k, damp(p.was, k, 3.2, dt));
    if (k < 0.999 && !def.boss && !e.hide) this.bars.put(p.x, y + m.tall + 0.24, p.z, 0.26 + def.r * 0.42, 0.062, k, p.was, 0, k > 0.55 ? [0.55, 0.85, 0.32] : k > 0.28 ? [0.98, 0.72, 0.2] : [0.95, 0.28, 0.2]);
  }

  private drawMan(m: Man): void {
    const s = this.sim.s, hero = m.k === 'hero' ? (m as Hero) : null, model = hero ? HERO_MODELS[hero.hero] : MAN_MODELS[m.k as Exclude<Man['k'], 'hero'>], key = hero ? hero.hero : m.k;
    if (m.st === 'down' && !hero) return;
    const p = this.puppet(m.id, m.x, m.y, m.face, m.hp / m.max, key);
    this.move(p, m.px, m.py, m.x, m.y, m.face, model);
    const act = this.act, pose = this.pose, dt = this.dt, fast = hero?.dash;
    p.fight = damp(p.fight, m.st === 'fight' ? 1 : 0, 10, Math.max(dt, 0.001));
    Object.assign(act, { t: p.t, walk: p.walk, go: p.go, hit: -1, cast: p.cast, fight: p.fight, hop: -1, n: 0, id: m.id });
    const rate = hero ? HEROES[hero.hero].rate : m.rate;
    if (m.st === 'fight' && m.stun <= 0) act.hit = this.blow(m.atk + DT * (1 - this.a), rate);
    pose.reset();
    model.pose(pose, act);
    let y = this.ground(p.x, p.z) + pose.up * model.size, gone = 0, r = 0, g = 0, b = 0, a = 0, lean = pose.lean, roll = pose.roll, size = model.size;
    if (p.jump) y += Math.sin(clamp01(p.jump.t / p.jump.dur) * Math.PI) * p.jump.h;
    if (p.rise < 1) y -= (1 - smooth(0, 1, p.rise)) * 1.3;
    else if (p.born < 1) size *= easeOutBack(Math.max(0.05, p.born));
    if (m.st === 'down') {
      lean = 1.35;
      y += 0.12;
      gone = 0.38 + 0.06 * Math.sin(p.t * 3);
      [r, g, b, a] = [0.4, 0.5, 0.7, 0.4];
    }
    if (m.stun > 0 && m.st !== 'down') {
      roll += Math.sin(this.clock * 7) * 0.06;
      for (let i = 0; i < 3; i++) {
        const w = this.clock * 5 + i * 2.094;
        this.fx.now({ x: p.x + Math.cos(w) * 0.3, y: y + model.tall + 0.12, z: p.z + Math.sin(w) * 0.24, s: 0.09, r: 2.1, g: 1.6, b: 0.5, a: 0.75, add: 0.5, f: F.star, rot: w });
      }
    }
    if (s.feast > 0 && m.st !== 'down') {
      [r, g, b, a] = [1.2, 0.7, 0.2, 0.2 + 0.06 * Math.sin(this.clock * 8 + m.id)];
      this.often(4, () => this.fx.add({ x: p.x + (Math.random() - 0.5) * 0.5, y: y + 0.4 + Math.random() * 0.8, z: p.z + 0.1, vy: 0.9, s: 0.08, s1: 0.02, life: 0.7, r: 2.2, g: 1.3, b: 0.4, add: 0.9, f: F.star }));
    }
    if (s.moon > 0 && m.hp < m.max && m.st !== 'down') this.often(3, () => this.fx.add({ x: p.x + (Math.random() - 0.5) * 0.6, y: y + 0.4 + Math.random() * 0.8, z: p.z + 0.15, vy: 0.8, s: 0.11, s1: 0.04, life: 0.8, r: 0.9, g: 1.6, b: 2.2, add: 0.8, f: F.plus }));
    if (m.stand > 0) [r, g, b, a] = [1.3, 0.25, 0.12, 0.42];
    if (fast) {
      gone = 0.15;
      [r, g, b, a] = [0.8, 1.05, 1.5, 0.4];
      this.often(60, () => this.fx.add({ x: p.x, y: y + 0.35, z: p.z, s: 0.5, s1: 0.1, life: 0.3, r: 0.5, g: 0.8, b: 1.4, add: 1, a: 0.6, f: F.glow }));
    }
    if (m.life > 0 && m.life < 2) gone = Math.max(gone, (1 - m.life / 2) * 0.55);
    if (m.k === 'warden') {
      gone = Math.max(gone, 0.1);
      this.often(5, () => this.fx.add({ x: p.x + (Math.random() - 0.5) * 0.4, y: y + 0.1, z: p.z, vy: 0.9, s: 0.16, s1: 0.04, life: 0.6, r: 0.3, g: 1.6, b: 1.1, add: 1, f: F.flame }));
    }
    if (p.flash > 0) [r, g, b, a] = [1.5, 0.5, 0.35, p.flash * 0.5];
    if (this.hot === m.id || this.chosen === m.id) {
      r = Math.max(r, 1);
      g = Math.max(g, 0.85);
      b = Math.max(b, 0.5);
      a = Math.max(a, 0.12);
    }
    this.crowd(key, model.build, hero ? 3 : 60, 'friend').add(pose, p.x, y, p.z, p.turn, lean, roll, size, pose.flat, gone, m.k === 'warden' ? 0 : 0.6, hash(m.id) * 3, r, g, b, a);
    const gy = this.ground(p.x, p.z);
    this.marks.put(K.shadow, p.x, gy, p.z, model.foot * 1.2, [0.04, 0.03, 0.09], 0.5);
    if (s.feast > 0 && m.st !== 'down') this.marks.put(K.disc, p.x, gy, p.z, 0.95 + 0.06 * Math.sin(this.clock * 5 + m.id), [1.5, 0.9, 0.28], 0.5 * clamp01(s.feast), 0.85);
    if (hero) {
      const c: RGB = this.chosen === m.id ? [1.5, 1.15, 0.45] : [0.95, 0.7, 0.3];
      this.marks.put(K.foot, p.x, gy, p.z, model.foot * (this.chosen === m.id ? 1.5 + 0.06 * Math.sin(this.clock * 5) : 1.32), c, this.chosen === m.id ? 0.95 : 0.5, 0.4);
      if (hero.shield > 0) this.fx.now({ x: p.x, y: y + 0.75, z: p.z, s: 1.05 + 0.03 * Math.sin(this.clock * 6), r: 1.5, g: 1.05, b: 0.35, a: 0.34, add: 0.9, f: F.ring });
      if (hero.going && !fast) this.marks.put(K.aim, hero.tx, this.ground(hero.tx, hero.ty), hero.ty, 0.42, [1.3, 0.95, 0.35], 0.8, 0.4, this.clock);
    }
    const k = clamp01(m.hp / m.max);
    if (k < p.hp - 0.02) p.flash = Math.max(p.flash, 0.7);
    p.hp = k;
    p.was = Math.max(k, damp(p.was, k, 3.2, dt));
    if (m.st !== 'down' && (hero || k < 0.995)) this.bars.put(p.x, y + model.tall + 0.2 - pose.up * model.size, p.z, hero ? 0.44 : 0.3, hero ? 0.07 : 0.055, k, p.was, hero ? clamp01(hero.shield / hero.max) : 0, hero ? [1, 0.78, 0.26] : [0.42, 0.78, 0.98]);
  }

  /** Run something about `n` times a second of battle time. */
  private often(n: number, f: () => void): void {
    if (Math.random() < n * this.dt * this.fx.amount) f();
  }

  // Towers ------------------------------------------------------------------

  static modelOf(t: { k: Tower['k']; lv: number; m: Tower['m'] }): { key: string; m: TowerModel } {
    return t.m ? { key: t.m, m: MASTERY_MODELS[t.m] } : { key: `${t.k}${t.lv}`, m: TOWER_MODELS[t.k][t.lv - 1]! };
  }

  private frameOf(t: Tower): Frame {
    let f = this.frames.get(t.id);
    if (!f) {
      f = { t: hash(t.id) * 10, since: 9, aim: 0, want: Math.atan2(t.rx - t.x, t.ry - t.y), beat: 0, grow: this.n < 3 ? 1 : 0, key: '', off: '', gulp: 0, seen: 0 };
      f.aim = f.want;
      this.frames.set(t.id, f);
    }
    return f;
  }

  private drawTower(t: Tower): void {
    const { key, m } = View.modelOf(t), f = this.frameOf(t), dt = this.dt, pose = this.pose, S = this.sim;
    f.seen = this.n;
    if (f.key && f.key !== key) f.grow = 0;
    f.key = key;
    f.grow = Math.min(1, f.grow + Math.max(dt, this.real) * 2.6);
    if (t.off <= 0) {
      f.t += dt;
      f.since += dt;
      f.off = '';
    }
    if (t.m === 'mirror' && t.foe) {
      const e = S.enemy(t.foe);
      if (e) f.want = Math.atan2(e.x - t.x, e.y - t.y);
    }
    f.aim += angleDelta(f.aim, f.want) * (1 - Math.exp(-13 * dt));
    f.gulp = damp(f.gulp, f.off === 'swallow' && t.off > 0 ? 1 : 0, 9, Math.max(dt, 0.001));
    pose.reset();
    m.pose(pose, { t: f.t, aim: f.aim, since: f.since, heat: t.heat, beat: f.beat, id: t.id });
    const y = this.ground(t.x, t.y), g = f.grow, size = Math.max(0.02, (g < 1 ? 0.35 + 0.65 * easeOutBack(g, 2.4) : 1) * (1 - f.gulp * 0.97));
    let r = 0, gg = 0, b = 0, a = 0;
    if (t.off > 0 && f.off === 'ice') {
      [r, gg, b, a] = [0.55, 0.85, 1.25, 0.5];
      this.often(6, () => this.fx.add({ x: t.x + (Math.random() - 0.5) * 1.6, y: y + Math.random() * m.tall, z: t.y + 0.6, vy: -0.4, s: 0.12, s1: 0.04, life: 0.9, r: 1, g: 1.6, b: 2.2, add: 0.7, f: F.flake, spin: 1 }));
    } else if (t.off > 0) {
      [r, gg, b, a] = [0.9, 0.85, 0.5, 0.22 + 0.1 * Math.sin(this.clock * 24)];
      this.often(7, () => this.fx.add({ x: t.x + (Math.random() - 0.5) * 1.4, y: y + m.tall * 0.9, z: t.y + 0.4, vy: 0.4, s: 0.2, life: 0.7, r: 1.6, g: 1.3, b: 0.6, add: 0.7, f: F.swirl, spin: 6 }));
    } else if (this.hot === t.id || this.chosen === t.id) [r, gg, b, a] = [1.1, 0.95, 0.6, 0.12];
    this.crowd(key, m.build, 24).add(pose, t.x, y, t.y, 0, 0, 0, size, 1, 0, 0, 0, r, gg, b, a);
    if (g < 1) this.often(40, () => this.fx.add({ x: t.x + (Math.random() - 0.5) * 2, y: y + 0.15, z: t.y + (Math.random() - 0.5) * 2, vx: (Math.random() - 0.5) * 1.6, vy: 0.5, vz: (Math.random() - 0.5) * 1.6, s: 0.3, s1: 0.75, life: 0.6, r: 0.75, g: 0.66, b: 0.52, a: 0.4, f: F.smoke }));
    if (t.off <= 0) for (const [lx, ly, lz, lr, lp] of m.lamps ?? []) {
      void ly;
      this.stage.lights.add(t.x + lx, t.y + lz, lr, 1, 0.6, 0.28, lp * this.stage.lamp);
    }
    // The mirror's beam.
    if (t.m === 'mirror' && t.off <= 0) {
      const top = y + 2.72, fx = Math.sin(f.aim) * 0.15, fz = Math.cos(f.aim) * 0.15;
      [t.foe, t.foe2, t.foe3].forEach((id, i) => {
        const p = id ? this.puppets.get(id) : undefined, e = id ? S.enemy(id) : undefined;
        if (!p || !e) return;
        const d = ENEMIES[e.k], ey = this.ground(p.x, p.z) + (d.fly ? FLY : 0) + FOE_MODELS[e.k].tall * 0.5, w = (i ? 0.55 : 1) * (0.1 + t.heat * 0.17);
        const c: RGB = [1.4 + t.heat * 1.9, 1.05 + t.heat * 0.4, 0.55];
        this.beams.line(t.x + fx, top, t.y + fz, p.x, ey, p.z, w, c, 0.85, 1);
        this.stage.lights.add(p.x, p.z, 1.3 + t.heat, 1.2, 0.8, 0.4, 0.5 + t.heat * 0.6);
        this.often(18 + t.heat * 30, () => this.fx.add({ x: p.x, y: ey, z: p.z, vx: (Math.random() - 0.5) * 4, vy: 1 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 4, grav: 7, s: 0.05, life: 0.35, long: 0.05, r: 4, g: 2.4, b: 0.8, add: 1, f: F.spark }));
      });
      if (t.foe) this.fx.now({ x: t.x + fx * 1.6, y: top, z: t.y + fz * 1.6, s: 0.55 + t.heat * 0.5, r: 1.8, g: 1.3, b: 0.7, a: 0.28, add: 1, f: F.glow });
    }
    if (t.m === 'pagoda' && t.sk[1] > 0) this.marks.put(K.seal, t.x, y, t.y, 7 * S.s.mods.shrineRange, [0.9, 0.6, 0.25], 0.09 + 0.03 * Math.sin(this.clock), 0.8, this.clock * 0.06);
    if (this.flagOf === t.id && t.k === 'guard') {
      pose.reset();
      this.crowd('banner', banner, 4).add(pose, t.rx, this.ground(t.rx, t.ry), t.ry, 0, 0, 0, 1.05, 1, 0, 0, 0);
    }
  }

  /** The building someone is thinking about, and the road a lion would take. */
  private drawPreview(): void {
    const g = this.ghost, pose = this.pose, t = performance.now() / 1000;
    if (g) {
      const [x, z] = this.sim.level.plots[g.plot]!, { key, m } = View.modelOf(g);
      pose.reset();
      m.pose(pose, { t, aim: 0.4, since: 9, heat: 0, beat: 0, id: 1 });
      this.crowd(key, m.build, 24).add(pose, x, this.ground(x, z), z, 0, 0, 0, 1, 1, 0.2 + 0.05 * Math.sin(t * 5), 0, 1, 1.1, 0.95, 0.6, 0.24);
    }
    if (this.lane >= 0) {
      const p = this.sim.paths[this.lane]!, sp = { x: 0, y: 0, dx: 1, dy: 0 };
      for (let i = 0; i < 9; i++) {
        spotAt(p, p.len - 1.5 - ((i + (t * 1.6) % 1) * 2.4), 0, sp);
        this.marks.put(K.aim, sp.x, this.ground(sp.x, sp.y), sp.y, 0.7, [1.6, 0.8, 0.3], 0.7 * (1 - i / 10), 0.6, t);
      }
    }
    this.lane = -1;
    if (this.beacon) {
      const [x, z] = this.beacon, y = this.ground(x, z), p = (t * 0.8) % 1;
      this.marks.put(K.wave, x, y, z, 1 + p * 1.4, [2.2, 1.5, 0.5], (1 - p) * 0.9, 0.8);
      this.marks.put(K.aim, x, y, z, 1.35, [2, 1.4, 0.5], 0.8, 0.7, t * 0.8);
      this.beacon = null;
    }
  }

  // Shots -------------------------------------------------------------------

  private shotAt(b: Shot, k: number, out: RGB): RGB {
    const e = b.to ? this.puppets.get(b.to) : undefined, foe = b.to ? this.sim.enemy(b.to) : undefined;
    const tx = e ? e.x : b.tx, tz = e ? e.z : b.ty;
    const h1 = foe ? this.ground(tx, tz) + (ENEMIES[foe.k].fly ? FLY + 0.15 : FOE_MODELS[foe.k].tall * 0.5) : b.splash > 0 ? 0.12 : 0.6;
    const far = Math.hypot(tx - b.x0, tz - b.y0), arc = ARC[b.k] * (b.k === 'arrow' ? 0.4 + far * 0.09 : 1);
    if (b.k === 'seal') {
      out[0] = tx;
      out[1] = lerp(7.5, h1 * 0.4 + 0.3, k * k * k);
      out[2] = tz;
      return out;
    }
    let q = k;
    if (b.k === 'sky') q = k * k * (3 - 2 * k);
    const w = b.k === 'rocket' || b.k === 'sword' || b.k === 'moth' ? Math.sin(k * Math.PI) : 0, side = (hash(b.id, 3) - 0.5) * 2.4 * w + (b.k === 'rocket' ? Math.sin(k * 21 + b.id) * 0.14 * w : 0);
    const l = far || 1, nx = -(tz - b.y0) / l, nz = (tx - b.x0) / l;
    out[0] = lerp(b.x0, tx, q) + nx * side;
    out[2] = lerp(b.y0, tz, q) + nz * side;
    out[1] = lerp(b.h0 + this.ground(b.x0, b.y0), h1, q) + arc * 4 * k * (1 - k);
    if (b.k === 'charm') out[1] += Math.sin(k * 9 + b.id) * 0.12;
    return out;
  }
  private p0: RGB = [0, 0, 0];
  private p1: RGB = [0, 0, 0];

  private drawShot(b: Shot): void {
    const t = b.t - DT * (1 - this.a);
    if (t < 0) return;
    const k = clamp01(t / b.dur), P = this.shotAt(b, k, this.p0), R = this.shotAt(b, Math.max(0, k - 0.02), this.p1), [x, y, z] = P;
    const dx = x - R[0], dy = y - R[1], dz = z - R[2], fl = Math.hypot(dx, dz), pose = this.pose;
    pose.reset();
    let turn = fl > 1e-4 ? Math.atan2(dx, dz) : 0, lean = fl > 1e-4 || Math.abs(dy) > 1e-4 ? -Math.atan2(dy, fl) : 0, roll = 0, size = 1;
    const spin = SPIN[b.k];
    if (spin) lean = t * spin;
    if (b.k === 'charm') roll = t * 9;
    if (b.k === 'seal') {
      turn = (1 - k) * 2.2;
      lean = 0;
      size = lerp(0.5, 1.25, k);
    }
    if (b.k === 'sky') {
      lean = 0;
      turn = b.id;
    }
    this.crowd(`shot-${b.k}`, SHOTS[b.k], 90).add(pose, x, y, z, turn, lean, roll, size, 1, 0, 0, 0);
    const gl = GLOW[b.k];
    if (gl) this.stage.lights.add(x, z, gl[1], gl[0][0], gl[0][1], gl[0][2], gl[2] * (y > 3 ? 0.5 : 1));
    this.trail(b, x, y, z, k);
  }

  private trail(b: Shot, x: number, y: number, z: number, k: number): void {
    const fx = this.fx, T = (back: number): RGB => [...this.shotAt(b, Math.max(0, k - back), this.p1)] as RGB;
    const streak = (back: number, w: number, c: RGB, a: number): void => {
      const [ax, ay, az] = T(back);
      this.beams.line(ax, ay, az, x, y, z, w, c, a, 2);
    };
    switch (b.k) {
      case 'arrow': streak(0.11, 0.035, [1, 0.95, 0.8], 0.55); break;
      case 'bolt':
        streak(0.16, 0.04, b.burn > 0 ? [3, 1.2, 0.3] : [1.2, 1, 0.75], 0.65);
        if (b.burn > 0) this.often(26, () => fx.add({ x, y, z, vy: 0.4, s: 0.1, s1: 0.02, life: 0.25, r: 3, g: 1.1, b: 0.25, add: 1, f: F.flame }));
        break;
      case 'moon':
        streak(0.5, 0.09, [1.2, 1.8, 3], 0.9);
        this.often(60, () => fx.add({ x, y, z, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.8, s: 0.08, s1: 0, life: 0.5, r: 1.2, g: 1.7, b: 3, add: 1, f: F.star }));
        break;
      case 'sun':
        streak(0.45, 0.2, [4, 2.2, 0.6], 1);
        this.often(120, () => fx.add({ x, y, z, vx: (Math.random() - 0.5) * 1.6, vy: (Math.random() - 0.5) * 1.6, vz: (Math.random() - 0.5) * 1.6, s: 0.13, s1: 0, life: 0.55, r: 4, g: 2, b: 0.5, add: 1, f: F.star }));
        break;
      case 'charm':
        this.often(34, () => fx.add({ x, y, z, vx: (Math.random() - 0.5) * 0.5, vy: 0.2, vz: (Math.random() - 0.5) * 0.5, s: 0.1, s1: 0.01, life: 0.42, r: 2.4, g: 1.5, b: 0.5, add: 1, f: F.glow }));
        break;
      case 'cracker':
        this.often(40, () => fx.add({ x, y, z, vx: (Math.random() - 0.5), vy: 0.6, s: 0.05, life: 0.35, grav: 4, r: 4, g: 2.2, b: 0.6, add: 1, f: F.glow }));
        this.often(22, () => fx.add({ x, y, z, s: 0.1, s1: 0.32, life: 0.55, r: 0.6, g: 0.56, b: 0.55, a: 0.32, f: F.smoke }));
        break;
      case 'rocket':
        streak(0.05, 0.06, [4, 1.9, 0.5], 0.9);
        this.often(30, () => fx.add({ x, y, z, s: 0.1, s1: 0.34, life: 0.5, r: 0.7, g: 0.6, b: 0.55, a: 0.28, f: F.smoke }));
        break;
      case 'crow':
        this.often(70, () => fx.add({ x: x + (Math.random() - 0.5) * 0.4, y, z, vy: 0.3, s: 0.2, s1: 0.04, life: 0.4, r: 3.4, g: 1.2, b: 0.3, add: 0.95, f: F.flame }));
        this.often(24, () => fx.add({ x, y, z, s: 0.2, s1: 0.6, life: 0.8, r: 0.4, g: 0.34, b: 0.34, a: 0.35, f: F.smoke }));
        break;
      case 'sky':
        this.often(12, () => fx.add({ x, y: y - 0.2, z, vy: -0.3, s: 0.05, s1: 0.01, life: 0.7, r: 3, g: 1.4, b: 0.4, add: 1, f: F.glow }));
        break;
      case 'moth':
        this.often(45, () => fx.add({ x, y, z, vy: 0.3, s: 0.12, s1: 0.02, life: 0.35, r: 3, g: 1.2, b: 0.3, add: 1, f: F.flame }));
        break;
      case 'seal': if (k > 0.45) streak(0.16, 0.55, [1.8, 0.5, 0.3], 0.35); break;
      case 'sword': streak(0.22, 0.06, [1, 1.7, 2.8], 0.8); break;
      case 'pill': case 'mooncake': this.often(30, () => fx.add({ x, y, z, s: 0.1, s1: 0.02, life: 0.4, r: 0.8, g: 2, b: 1.4, add: 1, f: F.star })); break;
      case 'hex': this.often(40, () => fx.add({ x, y, z, s: 0.14, s1: 0.03, life: 0.35, r: 1.4, g: 0.5, b: 2.6, add: 1, f: F.glow })); break;
      case 'ice': this.often(40, () => fx.add({ x, y, z, s: 0.1, s1: 0.02, life: 0.4, r: 0.8, g: 1.6, b: 2.6, add: 0.8, f: F.flake, spin: 3 })); break;
      case 'oil': this.often(30, () => fx.add({ x, y, z, vy: -0.5, grav: 6, s: 0.09, s1: 0.04, life: 0.4, r: 1.6, g: 0.4, b: 0.15, add: 0.2, f: F.drop })); break;
    }
  }

  // Zones, lions, the fallen --------------------------------------------------

  private drawZones(): void {
    const { fx, marks, pose } = this, s = this.sim.s;
    for (const z of s.zones) {
      const t = z.t + DT * this.a, left = z.dur - t, y = this.ground(z.x, z.y), a = clamp01(t * 5) * clamp01(left * 2), R = Math.random;
      if (z.k === 'fire' || z.k === 'oil') {
        marks.put(K.oil, z.x, y, z.y, z.r * (z.k === 'oil' ? 1.08 : 1), z.k === 'oil' ? [0.55, 0.09, 0.03] : [0.9, 0.3, 0.06], a * 0.85, z.k === 'oil' ? 0.1 : 0.6);
        this.often(z.k === 'oil' ? 12 : 26, () => {
          const w = R() * 6.283, r = Math.sqrt(R()) * z.r * 0.9;
          fx.add({ x: z.x + Math.cos(w) * r, y: y + 0.1, z: z.y + Math.sin(w) * r, vy: 0.9 + R(), s: 0.24, s1: 0.05, life: 0.55, r: 3, g: 1, b: 0.22, a: a * 0.9, add: 0.9, f: F.flame });
        });
      } else if (z.k === 'rain') {
        this.often(26, () => {
          const w = R() * 6.283, r = Math.sqrt(R()) * z.r;
          fx.add({ x: z.x + Math.cos(w) * r, y: 6, z: z.y + Math.sin(w) * r, vy: -15, s: 0.09, life: 0.4, long: 0.035, r: 4, g: 1, b: 0.3, add: 0.7, f: F.spark });
        });
      } else if (z.k === 'swords') {
        marks.put(K.seal, z.x, y, z.y, z.r, [0.7, 1, 1.7], a * 0.8, 0.9, this.clock * 0.5);
        const c = this.crowd('shot-sword', SHOTS.sword, 90);
        for (let i = 0; i < 30; i++) {
          const ph = t * 2.1 + hash(i, z.id), n = Math.floor(ph), u = ph - n;
          if (left < 0.35 && u < 0.2) continue;
          const w = hash(i, n, z.id) * 6.283, r = Math.sqrt(hash(i, n, z.id + 9)) * z.r * 0.95, x = z.x + Math.cos(w) * r, zz = z.y + Math.sin(w) * r;
          const fall = Math.min(1, u / 0.3), h = lerp(8, 0.42, fall);
          pose.reset();
          c.add(pose, x, y + h, zz, hash(i, n) * 6.28, Math.PI / 2 + (hash(i, n, 4) - 0.5) * 0.3, 0, 1.5, 1, u > 0.7 ? (u - 0.7) * 2.6 : 0, 0, 0);
          if (fall < 1) this.beams.line(x, y + h + 2.2, zz, x, y + h, zz, 0.07, [0.8, 1.5, 2.6], 0.5, 2);
          else if (u < 0.36) this.often(20, () => fx.add({ x, y: y + 0.1, z: zz, s: 0.35, s1: 0.7, life: 0.2, r: 1.2, g: 1.8, b: 2.8, add: 1, f: F.ring }));
        }
      } else if (z.k === 'gate') {
        const rise = smooth(0, 0.7, t) * smooth(0, 0.6, left), f = this.sim.flowAt(z.x, z.y);
        pose.reset();
        this.crowd('ghostgate', ghostGate, 2).add(pose, z.x, y - (1 - rise) * 3, z.y, Math.atan2(f.dx, f.dy), 0, 0, 1, 1, (1 - rise) * 0.4, 0, 0);
        marks.put(K.seal, z.x, y, z.y, z.r, [0.25, 1.5, 1], a * 0.6, 0.9, -this.clock * 0.4);
        this.often(14, () => fx.add({ x: z.x + (R() - 0.5) * 1.8, y: y + R() * 1.8, z: z.y + (R() - 0.5) * 1.2, vy: 0.8, s: 0.2, s1: 0.05, life: 0.7, r: 0.3, g: 2, b: 1.4, add: 1, f: F.flame }));
      }
    }
  }

  private drawLion(l: Lion): void {
    const path = this.sim.paths[l.road]!, pose = this.pose, sp = { x: 0, y: 0, dx: 1, dy: 0 }, v = l.k === 'lion' ? 6 : 8;
    const d = l.d + v * DT * (1 - this.a), fade = clamp01(l.left / 1.5), t = this.clock;
    if (l.k === 'lion') {
      const head = this.crowd('dance-head', danceHead, 3), body = this.crowd('dance-body', danceBody(false), 12), tail = this.crowd('dance-tail', danceBody(true), 3);
      for (let i = 4; i >= 0; i--) {
        spotAt(path, d + i * 0.72, 0, sp);
        if (d + i * 0.72 > path.len + 2) continue;
        const y = this.ground(sp.x, sp.y), w = d * 3.6 + i * 1.4;
        pose.reset();
        pose.rx[2] = Math.sin(w) * 0.9;
        pose.rx[3] = -Math.sin(w) * 0.9;
        pose.y[0] = Math.abs(Math.sin(w)) * 0.12;
        if (i === 0) {
          pose.rx[0] = Math.sin(t * 9) * 0.16;
          pose.rz[0] = Math.sin(t * 6.3) * 0.2;
          pose.rx[1] = 0.25 + Math.max(0, Math.sin(t * 18)) * 0.4;
        }
        (i === 0 ? head : i === 4 ? tail : body).add(pose, sp.x, y, sp.y, Math.atan2(-sp.dx, -sp.dy), 0, 0, 1.35, 1, 1 - fade, 1, i);
        this.marks.put(K.shadow, sp.x, y, sp.y, 0.85, [0.04, 0.03, 0.09], 0.5 * fade);
        if (i === 0) {
          this.often(50, () => this.fx.add({ x: sp.x + (Math.random() - 0.5) * 1.4, y: 0.3 + Math.random() * 1.6, z: sp.y, vx: (Math.random() - 0.5) * 4, vy: 2 + Math.random() * 2, vz: (Math.random() - 0.5) * 4, grav: 5, s: 0.09, life: 1, r: Math.random() < 0.5 ? 1 : 0.95, g: Math.random() < 0.5 ? 0.18 : 0.7, b: 0.12, f: F.paper, spin: 7 }));
          this.often(14, () => this.fx.add({ x: sp.x, y: 0.15, z: sp.y, s: 0.4, s1: 1, life: 0.6, r: 0.7, g: 0.6, b: 0.45, a: 0.4, f: F.smoke }));
        }
      }
      return;
    }
    const head = this.crowd('dragon-head', dragonHead, 3), body = this.crowd('dragon-body', dragonBody, 40);
    for (let i = 0; i < 13; i++) {
      const dd = d + i * 0.5;
      if (dd > path.len + 1) continue;
      spotAt(path, dd, Math.sin(dd * 1.5 + t * 2) * 0.34, sp);
      const y = this.ground(sp.x, sp.y) + 0.85 + Math.sin(dd * 1.1 + t * 5) * 0.3, s = i === 0 ? 1.35 : 1.15 * (1 - i * 0.055);
      pose.reset();
      (i === 0 ? head : body).add(pose, sp.x, y, sp.y, Math.atan2(-sp.dx, -sp.dy), Math.cos(dd * 1.1 + t * 5) * 0.3, 0, s, 1, (1 - fade) * 0.9, 1, i);
      this.stage.lights.add(sp.x, sp.y, 1.6, 1.3, 0.55, 0.15, 0.45 * fade);
      this.often(9, () => this.fx.add({ x: sp.x, y, z: sp.y, vx: (Math.random() - 0.5) * 1.2, vy: 1.4, vz: (Math.random() - 0.5) * 1.2, s: 0.3, s1: 0.04, life: 0.55, r: 3.4, g: 1.2, b: 0.25, add: 0.95, f: F.flame }));
    }
  }

  private drawFallen(dt: number): void {
    const pose = this.pose;
    this.fallen = this.fallen.filter((c) => (c.t += dt) < c.life);
    for (const c of this.fallen) {
      const u = c.t / c.life, fall = smooth(0, 0.34, u);
      pose.reset();
      c.act.t += dt;
      c.m.pose(pose, c.act);
      if (c.to) {
        const k = u * u, w = 1 - k;
        this.crowd(c.key, c.m.build).add(pose, lerp(c.x, c.to[0], k), lerp(c.y, c.to[1], k) + Math.sin(u * Math.PI) * 1.2, lerp(c.z, c.to[2], k), c.turn + u * 14, u * 3, 0, c.m.size * w, 1, u * 0.35, 1, c.seed, 1.2, 0.8, 0.35, 0.35);
        continue;
      }
      const drop = c.y > 1.5 ? smooth(0, 0.5, u) * (c.y - 0.25) : 0;
      this.crowd(c.key, c.m.build).add(pose, c.x, c.y - drop + 0.02, c.z, c.turn, c.back * fall * 1.35, 0, c.m.size * (1 - u * 0.06), 1, Math.max(0, (u - 0.16) / 0.84) * 1.02, c.hot, c.seed, 0.06, 0.04, 0.05, Math.min(0.75, u * 1.6) * (c.hot > 0 ? 1 : 0.6));
    }
  }

  /** Paper lanterns that people let go, each at its own pace, until the mountains hide them. */
  private drawWishes(): void {
    const c = this.crowd('wish', SHOTS.sky, 220), pose = this.pose, t = this.stage.time;
    for (let i = 0; i < Math.min(220, this.wishes); i++) {
      const life = 46 + hash(i, 1) * 30, u = (t / life + hash(i, 2)) % 1, near = hash(i, 3), y = -2 + u * (20 + hash(i, 4) * 14);
      if (t - u * life < this.wishFrom) continue;
      const x = (hash(i, 5) - 0.5) * (44 + near * 40) + Math.sin(t * 0.12 + i) * 1.6 + u * 5, z = -6 - near * 48 + Math.cos(t * 0.1 + i * 2) * 1.2;
      pose.reset();
      c.add(pose, x, y, z, i + t * 0.1, Math.sin(t * 0.7 + i) * 0.06, Math.cos(t * 0.6 + i * 2) * 0.06, (1.5 + near * 0.7) * Math.min(1, u * 14, (1 - u) * 5), 1, 0, 0, i);
      if (near < 0.25 && y < 7) this.stage.lights.add(x, z, 3.4, 1.2, 0.62, 0.24, 0.4 * clamp01(u * 9));
    }
  }

  /** A golden lion's head, four times the size of a man, that opens its mouth and fades. */
  private drawSpirits(dt: number): void {
    this.spirits = this.spirits.filter((q) => (q.t += dt) < q.life);
    if (!this.spirits.length) return;
    const pose = this.pose, e = this.stage.rig.cam.matrixWorld.elements, turn = Math.atan2(e[8]!, e[10]!);
    for (const q of this.spirits) {
      const u = q.t / q.life, up = 1 - (1 - clamp01(u * 4)) ** 3, open = smooth(0.1, 0.22, u) * (1 - smooth(0.62, 0.8, u)), y = this.ground(q.x, q.z);
      pose.reset();
      pose.rx[0] = -0.16 * open + Math.sin(this.clock * 38) * 0.035 * open;
      pose.rz[0] = Math.sin(this.clock * 31) * 0.03 * open;
      pose.rx[1] = 0.12 + open * 0.85;
      this.crowd('lion-spirit', lionHead, 2).add(pose, q.x, y + 0.5 + up * 1.5, q.z, turn, -0.42, 0, 0.6 + up * 2.3 + open * 0.25, 1, 1.04 * smooth(0.66, 1, u), 1, 3, 1.7, 1.05, 0.3, 0.2);
      this.stage.lights.add(q.x, q.z, 8, 1.4, 0.9, 0.35, 0.55 * up * (1 - smooth(0.6, 1, u)));
      if (open > 0.3) this.often(70, () => {
        const w = Math.random() * 6.283, v = 9 + Math.random() * 7;
        this.fx.add({ x: q.x + Math.cos(w) * 1.2, y: y + 0.5 + Math.random() * 1.4, z: q.z + Math.sin(w) * 1.2, vx: Math.cos(w) * v, vz: Math.sin(w) * v, drag: 1.6, s: 0.055, long: 0.09, life: 0.45, r: 2.6, g: 1.7, b: 0.6, add: 1, f: F.spark });
      });
    }
  }

  /** The rabbit's moon hangs over the far edge of the map and lets its light fall in shafts. */
  private drawMoon(): void {
    const k = this.stage.moon, { fx } = this;
    if (k < 0.02) return;
    const e = this.stage.rig.cam.matrixWorld.elements, l = Math.hypot(e[8]!, e[10]!) || 1, ux = -e[8]! / l, uz = -e[10]! / l, far = Math.abs(ux) * 17 + Math.abs(uz) * 8.6, off = Math.abs(ux) * 4.6 + Math.abs(uz) * 10.4;
    // To the right of the clock of the night.
    const x = ux * far - uz * off, z = uz * far + ux * off, y = lerp(-2.5, 4.2, smooth(0, 1, k)), breath = 1 + 0.02 * Math.sin(this.clock * 1.4);
    fx.now({ x, y, z, s: 7.4 * breath, r: 0.45, g: 0.66, b: 1.25, a: 0.42 * k, add: 1, f: F.glow });
    fx.now({ x, y, z, s: 2.7, r: 0.98, g: 1.02, b: 1.12, a: 0.97 * k, add: 0.05, f: F.moonface, rot: -0.12 });
    for (let i = 0; i < 7; i++) {
      const s = (i - 3) * 5.4 + Math.sin(this.clock * 0.25 + i) * 0.8, d = 6 + 5 * hash(i, 4);
      this.beams.line(x - uz * s - ux * (far + d), 0, z + ux * s - uz * (far + d), x - uz * s * 0.16, y, z + ux * s * 0.16, 1.1 + hash(i, 5), [0.55, 0.78, 1.45], k * (0.1 + 0.045 * Math.sin(this.clock * 0.9 + i * 1.7)), 2);
    }
    this.often(34, () => fx.add({ x: (Math.random() - 0.5) * 40, y: 3.5 + Math.random() * 3, z: (Math.random() - 0.5) * 24, vx: 0.3, vy: -1.1, s: 0.05 + Math.random() * 0.09, s1: 0, life: 2.6, fade: 0.2, r: 1.3, g: 1.7, b: 2.6, add: 1, f: Math.random() < 0.3 ? F.star : F.glow }));
  }

  private drawRooster(): void {
    const [x, y, z] = this.world.perch, { x: cx, z: cz } = this.stage.rig.cam.position, pose = this.pose, t = this.clock, call = Math.sin(clamp01(this.crow) * Math.PI);
    pose.reset();
    pose.rx[1] = -call * 0.55;
    pose.y[1] = call * 0.06;
    pose.rz[2] = call * 0.9 + Math.sin(t * 20) * 0.2 * call;
    pose.rz[3] = -pose.rz[2]!;
    pose.rx[0] = -call * 0.2;
    // Seen a little from the side, which is a rooster's best side.
    this.crowd('rooster', rooster, 2).add(pose, x, y, z, Math.atan2(cx - x, cz - z) + 1, 0, 0, 1.45, 1, 0, 0, 0);
  }

  // Events ------------------------------------------------------------------

  private shake(p: number): void {
    this.stage.rig.shake(p);
  }
  /** A brush character, not too often. */
  private say(c: string, x: number, y: number, z: number, color: RGB, s = 0.62, force = false): void {
    if (!force && this.clock - this.said < 0.45) return;
    this.said = this.clock;
    this.fx.add({ x, y, z, vy: 1.5, drag: 2.4, s: s * 1.5, s1: s, life: 0.85, r: color[0], g: color[1], b: color[2], f: glyph(c), rot: (Math.random() - 0.5) * 0.5, spin: 0 });
  }
  /** Brush characters side by side, each one stamped down a moment after the last. */
  private words(t: string, x: number, y: number, z: number, c: RGB, s: number, life = 1.25): void {
    const e = this.stage.rig.cam.matrixWorld.elements, list = [...t];
    list.forEach((ch, i) => {
      const o = (i - (list.length - 1) / 2) * s * 1.72;
      this.fx.add({ x: x + e[0]! * o, y: y + e[1]! * o, z: z + e[2]! * o, vy: 0.35, s: s * 2.3, s1: s, pop: 0.14, fade: 0.06, life, wait: i * 0.13, r: c[0], g: c[1], b: c[2], f: glyph(ch), rot: i % 2 ? -0.06 : 0.07 });
    });
    this.said = this.clock + 0.4;
  }
  private blast(x: number, z: number, r: number, hot: RGB, big: number): void {
    const fx = this.fx, y = this.ground(x, z), R = Math.random;
    fx.add({ x, y: y + 0.35, z, s: r * 1.25, s1: r * 1.7, life: 0.13, r: hot[0] * 1.6, g: hot[1] * 1.6, b: hot[2] * 1.6, add: 1, f: F.glow });
    fx.add({ x, y: y + 0.4, z, s: r * 0.5, s1: r * 1.05, life: 0.2, r: hot[0], g: hot[1], b: hot[2], add: 0.8, f: F.burst, rot: R() * 6 });
    fx.many(7 * big, () => {
      const a = R() * 6.283, v = r * (1 + R() * 1.6);
      return { x, y: y + 0.25, z, vx: Math.cos(a) * v, vy: 0.8 + R() * 1.4, vz: Math.sin(a) * v, drag: 3.5, s: r * 0.24, s1: r * (0.5 + R() * 0.25), life: 0.55 + R() * 0.4, r: 0.44, g: 0.38, b: 0.38, a: 0.42, f: F.smoke, rot: R() * 6, wait: 0.03 };
    });
    fx.many(12 * big, () => {
      const a = R() * 6.283, v = r * (2.5 + R() * 4);
      return { x, y: y + 0.3, z, vx: Math.cos(a) * v, vy: 1.5 + R() * 4, vz: Math.sin(a) * v, grav: 9, drag: 1, s: 0.05, life: 0.3 + R() * 0.35, long: 0.04, r: hot[0] * 1.5, g: hot[1] * 1.4, b: hot[2], add: 1, f: F.spark };
    });
    this.marks.add(K.wave, x, y, z, r * 0.3, r * 1.12, 0.32, [1.6, 1.0, 0.5], 0.8, 0.9);
    this.marks.add(K.scorch, x, y, z, r * 0.7, r * 0.72, 5, [0.05, 0.035, 0.03], 0.5);
    this.flare(x, z, r * 2.1, [1.5, 0.75, 0.3], 1.3, 0.16);
  }
  private flares: { x: number; z: number; r: number; c: RGB; p: number; t: number; life: number }[] = [];
  /** A flash that lights the ground for an instant. */
  private flare(x: number, z: number, r: number, c: RGB, p: number, life: number): void {
    this.flares.push({ x, z, r, c, p, t: 0, life });
  }
  /** Called after `frame` has cleared the light list. */
  lateLights(dt: number): void {
    this.flares = this.flares.filter((f) => (f.t += dt) < f.life);
    for (const f of this.flares) this.stage.lights.add(f.x, f.z, f.r, f.c[0], f.c[1], f.c[2], f.p * (1 - f.t / f.life));
  }
  private confetti(x: number, y: number, z: number, n: number, v: number, colors: RGB[], life = 3.2): void {
    const R = Math.random, floor = this.ground(x, z) + 0.04;
    this.fx.many(n, (_r, i) => {
      const a = R() * 6.283, w = v * (0.3 + R()), c = colors[i % colors.length]!;
      return { x, y, z, vx: Math.cos(a) * w, vy: 1 + R() * v * 1.5, vz: Math.sin(a) * w, grav: 5.5, drag: 1.4, s: 0.055 + R() * 0.045, life: life * (0.6 + R() * 0.6), r: c[0], g: c[1], b: c[2], f: F.paper, rot: R() * 6, spin: (R() - 0.5) * 16, floor };
    });
  }

  on(ev: Ev): void {
    const { fx, marks } = this, x = ev.x ?? 0, z = ev.y ?? 0, R = Math.random, y = ev.x === undefined ? 0 : this.ground(x, z);
    const RED: RGB = rgb('#e8322a'), GOLD: RGB = rgb('#ffcb52');
    switch (ev.e) {
      case 'spawn': {
        if (ev.k === 'drowned') {
          marks.add(K.wave, x, y, z, 0.2, 1.2, 0.8, [0.4, 0.8, 1], 0.7, 0.5);
          fx.many(12, () => ({ x, y: y + 0.1, z, vx: (R() - 0.5) * 3, vy: 2 + R() * 3, vz: (R() - 0.5) * 3, grav: 9, s: 0.08, life: 0.6, r: 0.5, g: 0.9, b: 1.2, a: 0.8, f: F.drop }));
        }
        break;
      }
      case 'die': this.die(ev); break;
      case 'leak':
        marks.add(K.wave, x, y, z, 0.3, 2, 0.6, [2, 0.3, 0.2], 0.9, 0.7);
        fx.many(10, () => ({ x, y: y + 0.7, z, vx: (R() - 0.5) * 3, vy: 1.5 + R() * 2, vz: (R() - 0.5) * 3, s: 0.3, s1: 0.8, life: 0.7, r: 0.35, g: 0.1, b: 0.12, a: 0.5, f: F.smoke }));
        this.shake(0.22);
        break;
      case 'shoot': {
        const f = ev.n ? this.frames.get(ev.n) : undefined;
        if (f && ev.k !== 'sun') {
          f.since = 0;
          if (ev.tx !== undefined) f.want = Math.atan2(ev.tx - x, ev.ty! - z);
          if (ev.k === 'sky') f.beat++;
        }
        if (ev.k === 'cracker' && f) {
          const mx = x + Math.sin(f.want) * 0.5, mz = z + Math.cos(f.want) * 0.5 + 0.35;
          fx.add({ x: mx, y: y + 1.6, z: mz, s: 0.7, s1: 1, life: 0.12, r: 4, g: 2.2, b: 0.7, add: 1, f: F.glow });
          fx.many(6, () => ({ x: mx, y: y + 1.6, z: mz, vx: (R() - 0.5) * 1.6, vy: 1.4 + R(), vz: (R() - 0.5) * 1.6, drag: 2, s: 0.22, s1: 0.65, life: 0.7, r: 0.62, g: 0.58, b: 0.56, a: 0.4, f: F.smoke }));
          this.flare(x, z, 2, [1.4, 0.8, 0.3], 0.8, 0.12);
        }
        if (ev.k === 'rocket' && f) fx.add({ x, y: y + 1.9, z, vx: (R() - 0.5) * 2, vy: 0.6, vz: (R() - 0.5) * 2, drag: 2, s: 0.25, s1: 0.7, life: 0.6, r: 0.7, g: 0.62, b: 0.58, a: 0.35, f: F.smoke });
        break;
      }
      case 'hit': this.hit(ev, y); break;
      case 'gold': if (ev.n! > 0) this.coins(x, y + 0.7, z, Math.min(7, 1 + Math.floor(ev.n! / 9))); break;
      case 'build':
      case 'up': {
        marks.add(K.wave, x, y, z, 0.6, 2.1, 0.5, [1.8, 1.3, 0.6], 0.9, 0.6);
        fx.many(16, () => {
          const a = R() * 6.283;
          return { x: x + Math.cos(a) * 0.9, y: y + 0.15, z: z + Math.sin(a) * 0.9, vx: Math.cos(a) * 1.8, vy: 0.6 + R(), vz: Math.sin(a) * 1.8, drag: 2.5, s: 0.35, s1: 0.95, life: 0.75, r: 0.72, g: 0.63, b: 0.5, a: 0.45, f: F.smoke };
        });
        if (ev.e === 'up') {
          this.confetti(x, y + 2.2, z, 26, 2.6, [RED, GOLD, rgb('#ff8a3a')], 1.6);
          fx.many(ev.n === 4 ? 30 : 14, () => ({ x: x + (R() - 0.5) * 1.6, y: y + R() * 2.4, z: z + (R() - 0.5) * 1.6, vy: 1.6 + R() * 1.6, s: 0.13, s1: 0, life: 0.8, r: 2.6, g: 1.9, b: 0.7, add: 1, f: F.star, wait: R() * 0.25 }));
          this.flare(x, z, 3.4, [1.3, 0.9, 0.4], 1, 0.4);
          if (ev.n === 4) this.shake(0.12);
        }
        break;
      }
      case 'skill': fx.many(18, () => ({ x: x + (R() - 0.5) * 1.8, y: y + R() * 2.4, z: z + (R() - 0.5) * 1.4, vy: 1.4 + R() * 1.4, s: 0.13, s1: 0, life: 0.8, r: 2.6, g: 1.8, b: 0.6, add: 1, f: F.star, wait: R() * 0.2 })); break;
      case 'sell':
        fx.many(22, () => ({ x: x + (R() - 0.5) * 1.8, y: y + R() * 1.6, z: z + (R() - 0.5) * 1.8, vx: (R() - 0.5) * 2, vy: 0.8 + R(), vz: (R() - 0.5) * 2, drag: 2, s: 0.4, s1: 1.1, life: 0.8, r: 0.72, g: 0.64, b: 0.52, a: 0.5, f: F.smoke }));
        this.coins(x, y + 1, z, 7);
        break;
      case 'post': {
        const top = y + 1.45;
        if (ev.n) {
          fx.add({ x, y: top, z, s: 0.4, s1: 1.7, life: 0.35, r: 3, g: 1.8, b: 0.7, add: 1, f: F.glow });
          fx.many(12, () => ({ x, y: top, z, vx: (R() - 0.5) * 3, vy: (R() - 0.2) * 3, vz: (R() - 0.5) * 3, drag: 1.5, grav: 2, s: 0.05, life: 0.6, r: 4, g: 2.2, b: 0.6, add: 1, f: F.glow }));
          marks.add(K.wave, x, y, z, 0.4, 3.3, 0.55, [1.6, 1, 0.4], 0.5, 0.9);
        } else {
          fx.many(9, () => ({ x, y: top, z, vx: (R() - 0.5) * 0.6, vy: 0.7 + R() * 0.7, vz: (R() - 0.5) * 0.6, s: 0.12, s1: 0.45, life: 1, r: ev.k === 'foxfire' ? 0.5 : 0.3, g: 0.3, b: ev.k === 'foxfire' ? 0.8 : 0.34, a: 0.55, f: F.smoke }));
          this.say('灭', x, top + 0.5, z, [0.55, 0.62, 0.9], 0.5);
        }
        break;
      }
      case 'chain': {
        const p = [...ev.pts!];
        for (let i = 2; i < p.length; i += 3) p[i]! += 0;
        const w: number[] = [];
        for (let i = 0; i < p.length; i += 3) w.push(p[i]!, p[i + 2]! + this.ground(p[i]!, p[i + 1]!), p[i + 1]!);
        this.beams.bolt(w, 0.085, 0.24, [1.5, 2.2, 4]);
        for (let i = 3; i < w.length; i += 3) {
          const [bx, by, bz] = [w[i]!, w[i + 1]!, w[i + 2]!];
          fx.add({ x: bx, y: by, z: bz, s: 0.85, s1: 0.3, life: 0.18, r: 1.6, g: 2.4, b: 4, add: 1, f: F.glow });
          this.flare(bx, bz, 1.7, [0.5, 0.8, 1.5], 0.9, 0.2);
          fx.many(4, () => ({ x: bx, y: by, z: bz, vx: (R() - 0.5) * 5, vy: R() * 3, vz: (R() - 0.5) * 5, grav: 8, s: 0.045, life: 0.3, long: 0.04, r: 2, g: 3, b: 4.5, add: 1, f: F.spark }));
        }
        break;
      }
      case 'thunder': {
        const pts = [x + 0.6, 13, z - 1, x - 0.4, 8, z, x + 0.3, 4, z, x, y + 0.1, z];
        for (let i = 0; i < 3; i++) this.beams.bolt(pts.map((q, j) => (j < 9 ? q + (R() - 0.5) * 0.8 : q)), 0.17, 0.36, [2, 2.8, 5]);
        this.blast(x, z, ev.r!, [1.4, 2.1, 3.8], 1);
        marks.add(K.crack, x, y, z, ev.r! * 1.1, ev.r! * 1.15, 3.5, [0.05, 0.04, 0.09], 0.7);
        this.flare(x, z, 7, [0.6, 0.85, 1.5], 1.5, 0.3);
        this.say('雷', x, y + 2.3, z, [0.75, 0.95, 1.9], 0.95, true);
        this.stage.shock(x, y + 0.6, z, ev.r! * 1.8, 0.4, 0.4);
        this.shake(0.3);
        break;
      }
      case 'quake':
        marks.add(K.wave, x, y, z, 0.3, ev.r! * 1.1, 0.42, ev.k === 'palm' ? [1.8, 1.2, 0.5] : [0.75, 0.6, 0.42], 0.9, ev.k === 'palm' ? 0.8 : 0.1);
        if (ev.k !== 'swing') marks.add(K.crack, x, y, z, ev.r!, ev.r!, 3, [0.07, 0.05, 0.05], 0.6);
        fx.many(ev.k === 'stomp' ? 26 : 9, () => {
          const a = R() * 6.283, v = ev.r! * (0.8 + R());
          return { x: x + Math.cos(a) * 0.4, y: y + 0.12, z: z + Math.sin(a) * 0.4, vx: Math.cos(a) * v, vy: 0.5 + R(), vz: Math.sin(a) * v, drag: 2.4, s: 0.25, s1: 0.8, life: 0.7, r: 0.62, g: 0.53, b: 0.42, a: 0.45, f: F.smoke };
        });
        if (ev.k === 'palm') this.say('震', x, y + 1.9, z, [1.6, 1.0, 0.35]);
        if (ev.k === 'stomp') this.say('震', x, y + 3.2, z, [1.4, 1.3, 0.5], 1, true);
        if (ev.k === 'stomp') this.stage.shock(x, y + 0.3, z, ev.r! * 1.6, 0.8, 0.45);
        this.shake(ev.k === 'stomp' ? 0.42 : ev.k === 'palm' ? 0.08 : 0.1);
        break;
      case 'mandown': {
        const p = this.puppets.get(ev.id!), k = (ev.k ?? '').replace('-leave', '') as Exclude<Man['k'], 'hero'>, m = MAN_MODELS[k];
        if (p && m) this.bury(p, m, k, x, y, z, ev.k?.endsWith('-leave') ? 0 : 0.5);
        this.puppets.delete(ev.id!);
        if (k === 'clay' || k === 'general') fx.many(12, () => ({ x, y: y + 0.6, z, vx: (R() - 0.5) * 3, vy: 1 + R() * 2.5, vz: (R() - 0.5) * 3, grav: 9, s: 0.1, life: 0.8, r: 0.6, g: 0.33, b: 0.2, f: F.shard, spin: 9, floor: y + 0.05 }));
        break;
      }
      case 'manback': {
        const p = this.puppets.get(ev.id!);
        this.puppets.delete(ev.id!);
        void p;
        if (ev.k === 'clay' || ev.k === 'general' || ev.k === 'warden' || ev.k === 'militia') {
          const q = this.puppet(ev.id!, x, z, Math.PI, 1, ev.k);
          q.rise = ev.k === 'militia' ? 1 : 0;
          fx.many(8, () => ({ x: x + (R() - 0.5) * 0.6, y: y + 0.1, z: z + (R() - 0.5) * 0.6, vy: 0.8 + R(), s: 0.25, s1: 0.7, life: 0.7, r: ev.k === 'warden' ? 0.3 : 0.7, g: ev.k === 'warden' ? 0.8 : 0.6, b: ev.k === 'warden' ? 0.65 : 0.45, a: 0.45, f: F.smoke }));
        }
        break;
      }
      case 'strike': {
        const p = this.puppets.get(ev.id!);
        if (!p) break;
        if (ev.n === 0) fx.add({ x: p.x, y: y + 1, z: p.z, s: 0.4, s1: 0.6, life: 0.25, r: 1.4, g: 1.4, b: 1.6, a: 0.8, add: 0.6, f: F.slash, rot: R() * 6 });
        else fx.add({ x: p.x + (R() - 0.5) * 0.3, y: y + 0.8, z: p.z + 0.15, s: 0.2, s1: 0.42, life: 0.16, r: 3, g: 1.2, b: 0.7, add: 0.9, f: F.star, rot: R() * 6 });
        break;
      }
      case 'pop': {
        const p = this.puppets.get(ev.id!);
        if (!p) break;
        if (ev.k === 'throw') {
          p.cast = 0.15;
          p.castLen = 0.5;
        } else if (ev.k === 'swing' && ev.x !== undefined) {
          fx.add({ x: lerp(p.x, x, 0.8), y: y + 0.75, z: lerp(p.z, z, 0.8) + 0.12, s: 0.34, s1: 0.5, life: 0.14, r: 2.4, g: 2.1, b: 1.5, add: 0.8, f: F.slash, rot: R() * 6 });
          if (R() < 0.06) this.say('斩', x, y + 1.7, z, [1.6, 1.2, 0.8], 0.5);
        }
        break;
      }
      case 'power':
        if (ev.k === 'rain') {
          marks.add(K.aim, x, y, z, ev.r!, ev.r!, 2.3, [2, 0.7, 0.3], 0.8, 0.6, 1);
          this.say('爆', x, y + 2.6, z, [2, 0.55, 0.25], 1.1, true);
        }
        if (ev.k === 'militia') this.say('挡', x, y + 2.2, z, [1.7, 1.2, 0.5], 0.7, true);
        if (ev.k === 'dance') this.shake(0.25);
        break;
      case 'cast': this.castFx(ev, y); break;
      case 'herolv':
        marks.add(K.seal, x, y, z, 0.5, 1.6, 1.1, [1.7, 1.2, 0.4], 0.9, 0.9, 1.4);
        fx.many(24, () => ({ x: x + (R() - 0.5) * 0.9, y: y + R() * 0.6, z: z + (R() - 0.5) * 0.9, vy: 2 + R() * 2, s: 0.13, s1: 0, life: 0.9, r: 2.8, g: 2, b: 0.7, add: 1, f: F.star, wait: R() * 0.3 }));
        this.flare(x, z, 3, [1.3, 0.95, 0.4], 0.9, 0.5);
        break;
      case 'herodown': fx.many(10, () => ({ x, y: y + 0.5, z, vx: (R() - 0.5) * 2, vy: 1 + R(), vz: (R() - 0.5) * 2, s: 0.25, s1: 0.8, life: 0.8, r: 0.5, g: 0.45, b: 0.5, a: 0.5, f: F.smoke })); this.shake(0.15); break;
      case 'heroback':
        marks.add(K.seal, x, y, z, 1.6, 0.6, 0.8, [1.6, 1.2, 0.5], 0.9, 0.9, -2);
        fx.many(20, () => ({ x: x + (R() - 0.5) * 0.9, y: y + R() * 1.4, z, vy: 1.5, s: 0.13, s1: 0, life: 0.7, r: 2.6, g: 2, b: 0.8, add: 1, f: F.star }));
        break;
      case 'freeze': {
        const f = this.frames.get(ev.id!);
        if (f) f.off = ev.k!;
        if (ev.k === 'ice') {
          fx.many(22, () => ({ x: x + (R() - 0.5) * 1.8, y: y + R() * 2.4, z: z + (R() - 0.5) * 1.8, vx: (R() - 0.5) * 2, vy: (R() - 0.3) * 2, vz: (R() - 0.5) * 2, s: 0.16, s1: 0.05, life: 0.8, r: 1.1, g: 1.8, b: 2.6, add: 0.7, f: F.flake, spin: 3 }));
          if (ev.tx !== undefined) for (let i = 0; i < 12; i++) fx.add({ x: lerp(ev.tx, x, i / 12), y: y + 1.4, z: lerp(ev.ty!, z, i / 12), s: 0.25, s1: 0.6, life: 0.5, r: 0.7, g: 1.3, b: 2, a: 0.5, add: 0.7, f: F.smoke, wait: i * 0.018 });
          this.say('冻', x, y + 3, z, [0.7, 1.3, 2.1], 0.85, true);
        } else if (ev.k === 'swallow') {
          this.say('饿', ev.tx ?? x, y + 3.6, ev.ty ?? z, [0.8, 1.6, 0.9], 1.1, true);
          this.shake(0.3);
        }
        break;
      }
      case 'reveal': {
        fx.many(18, () => ({ x, y: y + 0.4 + R(), z, vx: (R() - 0.5) * 3.4, vy: 1 + R() * 2.4, vz: (R() - 0.5) * 3.4, grav: 5, drag: 1, s: 0.13, life: 0.9, r: 0.98, g: 0.72, b: 0.56, f: F.ash, spin: 8 }));
        this.flare(x, z, 2, [0.6, 1.1, 0.4], 0.8, 0.3);
        this.say('破', x, y + 2, z, [0.9, 1.7, 0.6], 0.8, true);
        break;
      }
      case 'heal': if (ev.k === 'feast') {
        // A bowl for everyone, as soon as the ring from the kitchen gets there.
        const h = this.sim.s.hero, wait = h ? Math.hypot(h.x - x, h.y - z) / 24 : 0;
        fx.add({ x, y: y + 1.75, z, vy: 0.22, s: 0.05, s1: 0.42, pop: 0.16, life: 1.5, wait, f: F.bowl });
        fx.add({ x, y: y + 1, z, s: 0.5, s1: 1.5, pop: 0.5, life: 0.6, wait, r: 1.8, g: 1.1, b: 0.35, add: 1, f: F.glow });
        for (let i = 0; i < 5; i++) fx.add({ x: x + (R() - 0.5) * 0.7, y: y + 0.9, z: z + (R() - 0.5) * 0.4, vy: 2.6 + R(), s: 0.05, long: 0.22, life: 0.55, wait: wait + R() * 0.15, r: 2.4, g: 1.5, b: 0.5, add: 1, f: F.ray });
        marks.add(K.wave, x, y, z, 0.2, 1.1, 0.5, [2, 1.3, 0.4], 0.9, 0.8, 0, wait);
        break;
      }
      fx.many(5, () => ({ x: x + (R() - 0.5) * 0.7, y: y + 0.4 + R() * 0.8, z: z + 0.15, vy: 1.1, s: 0.1, s1: 0.05, life: 0.75, r: 0.55, g: 1.9, b: 0.7, add: 0.5, f: F.plus, wait: R() * 0.2 })); break;
      case 'seal': {
        this.beams.line(x, y + 0.8, z, ev.tx!, this.ground(ev.tx!, ev.ty!) + 4, ev.ty!, 0.4, [1.8, 1.1, 0.4], 0.9, 1);
        marks.add(K.seal, x, y, z, 1.6, 0.5, 0.7, [1.9, 1.2, 0.4], 1, 0.9, -5);
        this.say('收', x, y + 2.3, z, [2, 1.1, 0.35], 1.05, true);
        break;
      }
      case 'beat': {
        const f = this.frames.get(ev.id!);
        if (f) {
          f.since = 0;
          f.beat++;
        }
        marks.add(K.wave, x, y, z, 0.6, ev.r!, 0.5, ev.n ? [2.2, 1.5, 0.5] : [1.5, 0.6, 0.35], ev.n ? 1 : 0.7, 0.8);
        if (ev.n) {
          marks.add(K.wave, x, y, z, 0.6, ev.r!, 0.5, [2.2, 1.5, 0.5], 0.7, 0.8, 0, 0.09);
          this.say('震', x, y + 3.6, z, [2, 1.3, 0.4], 0.95, true);
        }
        this.shake(ev.n ? 0.16 : 0.05);
        break;
      }
      case 'charge':
        fx.many(14, () => ({ x: x + (R() - 0.5) * 0.8, y: y + 0.15, z: z + (R() - 0.5) * 0.8, vx: (R() - 0.5) * 2, vy: 0.7 + R(), vz: (R() - 0.5) * 2, s: 0.35, s1: 1, life: 0.8, r: 0.65, g: 0.55, b: 0.43, a: 0.5, f: F.smoke }));
        if (ev.k === 'boarking') this.shake(0.3);
        break;
      case 'wind':
        for (let i = 0; i < 70; i++) fx.add({ x: -24 + R() * 10, y: 0.4 + R() * 2.4, z: -13 + R() * 26, vx: 24 + R() * 14, vz: (R() - 0.5) * 3, s: 0.05, long: 0.07, life: 1.4, r: 0.8, g: 0.9, b: 1.1, a: 0.5, add: 0.5, f: F.spark, wait: R() * 0.8 });
        break;
      case 'crack':
        fx.many(26, () => ({ x: x + (R() - 0.5), y: y + 0.5 + R(), z: z + (R() - 0.5), vx: (R() - 0.5) * 5, vy: 2 + R() * 4, vz: (R() - 0.5) * 5, grav: 10, s: 0.16, life: 1.2, r: 0.42, g: 0.42, b: 0.4, f: F.shard, spin: 9, floor: y + 0.06 }));
        this.flare(x, z, 3, [1.4, 0.6, 0.2], 1, 0.4);
        this.say('破', x, y + 2.6, z, [1.9, 0.8, 0.3], 1, true);
        this.shake(0.3);
        break;
      case 'summon': {
        const p = this.puppets.get(ev.id!);
        if (p) {
          p.cast = 0;
          p.castLen = 0.8;
        }
        if (ev.k === 'fox') {
          fx.many(40, () => ({ x: x + (R() - 0.5) * 3, y: y + R() * 1.6, z: z + (R() - 0.5) * 2, vy: 1 + R(), s: 0.6, s1: 1.3, life: 0.8, r: 0.75, g: 0.5, b: 1.1, a: 0.55, add: 0.3, f: F.smoke }));
          this.flare(x, z, 4, [0.8, 0.5, 1.4], 1, 0.5);
        } else fx.many(8, () => ({ x: x + (R() - 0.5), y: y + 0.6 + R() * 0.8, z, vx: (R() - 0.5) * 2, vy: 1 + R(), s: 0.12, life: 0.8, r: 1, g: 0.97, b: 0.92, f: F.paper, spin: 8 }));
        break;
      }
      case 'roar': {
        const p = this.puppets.get(ev.id!);
        if (p) {
          p.cast = 0;
          p.castLen = 1.25;
        }
        for (let i = 0; i < 4; i++) marks.add(K.wave, x, y, z, 0.6, ev.r! * (ev.k === 'nian' ? 1.6 : 1.1), 0.75, ev.k === 'nian' ? [0.7, 0.9, 2.2] : [1.3, 0.9, 0.6], 0.8, 0.7, 0, i * 0.13);
        for (let i = 0; i < (ev.k === 'nian' ? 3 : 2); i++) this.stage.shock(x, y + 1.4, z, ev.r! * (ev.k === 'nian' ? 2 : 1.3), ev.k === 'nian' ? 1 : 0.6, 0.6, i * 0.2);
        this.shake(ev.k === 'nian' ? 0.75 : 0.35);
        if (ev.k === 'nian') this.say('年', x, y + 4.4, z, [1, 1.2, 2.2], 1.4, true);
        break;
      }
      case 'leap': {
        const p = this.puppets.get(ev.id!);
        if (p && ev.k !== 'devour') {
          p.jump = { x: p.x, z: p.z, t: 0, dur: ev.k === 'nian' ? 0.75 : 0.36, h: ev.k === 'nian' ? 4.2 : 1.9 };
          p.cast = 0;
          p.castLen = 0.5;
          const wait = p.jump.dur, r = ev.k === 'nian' ? 2.6 : 1.5, tx = ev.tx!, tz = ev.ty!;
          marks.add(K.wave, tx, this.ground(tx, tz), tz, 0.3, r, 0.45, [1.7, 1.1, 0.5], 1, 0.7, 0, wait);
          marks.add(K.crack, tx, this.ground(tx, tz), tz, r, r, 3, [0.07, 0.05, 0.05], 0.7, 0, 0, wait);
          this.shake(ev.k === 'nian' ? 0.6 : 0.14);
        } else if (p) {
          p.cast = 0;
          p.castLen = 0.7;
          this.shake(0.2);
        }
        break;
      }
      default:
    }
  }

  private castFx(ev: Ev, y: number): void {
    const { fx, marks } = this, x = ev.x!, z = ev.y!, R = Math.random, p = this.puppets.get(ev.id!), r = ev.r ?? 2;
    if (p) {
      p.cast = 0;
      p.castLen = ev.k?.endsWith('!') ? 0.9 : 0.55;
    }
    const ring = (c: RGB, big = r, life = 0.5): void => marks.add(K.wave, x, y, z, 0.3, big, life, c, 0.9, 0.8);
    const flames = (n: number, rad: number, c: RGB): void => fx.many(n, () => {
      const a = R() * 6.283, d = Math.sqrt(R()) * rad;
      return { x: x + Math.cos(a) * d, y: y + 0.2 + R() * 0.6, z: z + Math.sin(a) * d, vy: 1.4 + R() * 1.4, s: 0.34, s1: 0.05, life: 0.5, r: c[0], g: c[1], b: c[2], add: 0.95, f: F.flame, wait: R() * 0.12 };
    });
    switch (ev.k) {
      case 'mei1': ring([2.2, 1, 0.3], 1.9); flames(26, 1.7, [3.2, 1.2, 0.3]); this.flare(x, z, 3, [1.4, 0.7, 0.25], 1.2, 0.3); break;
      case 'mei2': case 'wok2': ring([1.4, 1.5, 0.5], 4, 0.7); break;
      case 'mei!':
        this.words('火龙', x, y + 3.1, z, [2.2, 0.9, 0.3], 0.95);
        ring([2.6, 1.2, 0.35], 5, 0.7);
        ring([2.6, 1.2, 0.35], 3, 0.5);
        flames(34, 1.8, [3.4, 1.3, 0.3]);
        this.flare(x, z, 9, [1.5, 0.75, 0.28], 1.4, 0.6);
        this.stage.shock(x, y + 0.8, z, 6, 0.6);
        this.shake(0.35);
        break;
      case 'wok!': {
        // The gong of the kitchen: gold rings run over the whole map, steam rises, and every fighter gets a bowl.
        for (let i = 0; i < 3; i++) marks.add(K.wave, x, y, z, 0.6, 27, 1.5, [2.4, 1.5, 0.45], 0.95 - i * 0.2, 0.85, 0, i * 0.14);
        marks.add(K.seal, x, y, z, 0.7, 3.2, 1.7, [2.1, 1.35, 0.4], 0.95, 0.9, 0.9);
        fx.add({ x, y: y + 1.3, z, s: 1, s1: 4.6, pop: 0.4, life: 0.7, r: 2.2, g: 1.4, b: 0.5, a: 0.9, add: 1, f: F.glow });
        fx.add({ x, y: y + 2.1, z, vy: 0.3, s: 0.1, s1: 1.05, pop: 0.12, life: 1.9, f: F.bowl });
        fx.many(34, () => ({ x: x + (R() - 0.5) * 1.7, y: y + 1.9 + R() * 0.4, z: z + (R() - 0.5) * 0.8, vx: (R() - 0.5) * 0.7, vy: 1.5 + R() * 1.6, drag: 0.7, s: 0.22, s1: 0.95, life: 1.3 + R() * 0.7, wait: R() * 0.7, fade: 0.2, r: 1.15, g: 1.1, b: 1, a: 0.4, f: F.smoke, rot: R() * 6, spin: 0.5 }));
        this.words('开饭', x, y + 4.1, z, [2.1, 1.35, 0.4], 1.05, 1.6);
        this.confetti(x, y + 1.6, z, 46, 6, [rgb('#e8322a'), rgb('#ffcb52'), rgb('#7fd06a'), rgb('#fff4e0')], 1.7);
        this.flare(x, z, 24, [1.3, 0.85, 0.35], 1.1, 1.1);
        this.stage.shock(x, y + 1, z, 20, 0.5, 0.9);
        this.shake(0.3);
        break;
      }
      case 'fong2': marks.add(K.seal, x, y, z, 0.5, 1.4, 0.8, [1.8, 1.2, 0.35], 0.9, 0.9, 2); break;
      case 'fong!':
        this.spirits.push({ id: ev.id ?? 0, x, z, t: 0, life: 1.7 });
        for (let i = 0; i < 6; i++) {
          marks.add(K.wave, x, y, z, 0.8, 6.6, 0.62, [2.8, 1.7, 0.45], 1, 0.85, 0, 0.18 + i * 0.12);
          this.stage.shock(x, y + 1, z, 8.5, 1 - i * 0.1, 0.5, 0.18 + i * 0.16);
        }
        marks.add(K.crack, x, y, z, 3.4, 3.4, 3.4, [0.06, 0.045, 0.045], 0.75, 0, 0, 0.18);
        fx.many(52, () => {
          const w = R() * 6.283, v = 7 + R() * 5;
          return { x: x + Math.cos(w) * 0.8, y: y + 0.16, z: z + Math.sin(w) * 0.8, vx: Math.cos(w) * v, vy: 0.5 + R(), vz: Math.sin(w) * v, drag: 1.9, s: 0.3, s1: 1.15, life: 0.8 + R() * 0.4, wait: 0.16 + R() * 0.34, r: 0.78, g: 0.67, b: 0.5, a: 0.5, f: F.smoke, rot: R() * 6, spin: 1 };
        });
        fx.many(46, (_r, i) => {
          const w = R() * 6.283, v = 6 + R() * 8;
          return { x: x + Math.cos(w), y: y + 0.4 + R(), z: z + Math.sin(w), vx: Math.cos(w) * v, vy: 1.4 + R() * 2.4, vz: Math.sin(w) * v, drag: 1.3, grav: 2.4, s: 0.13, life: 1.5 + R(), wait: 0.16 + R() * 0.4, r: i % 3 ? 0.62 : 0.95, g: i % 3 ? 0.68 : 0.55, b: 0.2, f: i % 4 ? F.leaf : F.paper, rot: R() * 6, spin: (R() - 0.5) * 14, floor: y + 0.05 };
        });
        {
          const m = this.stage.rig.cam.matrixWorld.elements, s = this.stage.rig.toScreen(x, y, z).x > this.stage.w * 0.7 ? -3 : 3;
          this.words('吼', x + m[0]! * s, y + 4.9 + m[1]! * s, z + m[2]! * s, [2.4, 1.2, 0.3], 1.3, 1.5);
        }
        this.shake(0.8);
        break;
      case 'rabbit!':
        for (let i = 0; i < 3; i++) marks.add(K.wave, x, y, z, 1, 30, 1.9, [1, 1.45, 2.7], 0.95 - i * 0.22, 0.9, 0, i * 0.22);
        marks.add(K.seal, x, y, z, 0.6, 3, 1.8, [0.95, 1.4, 2.5], 0.95, 0.9, -0.8);
        fx.add({ x, y: y + 1, z, s: 0.6, s1: 5, pop: 0.5, life: 0.9, r: 1, g: 1.4, b: 2.6, a: 0.8, add: 1, f: F.glow });
        fx.many(30, () => ({ x: x + (R() - 0.5) * 1.8, y: y + R(), z: z + (R() - 0.5) * 1.4, vy: 3 + R() * 4, s: 0.06, long: 0.16, life: 0.9, wait: R() * 0.4, r: 1.3, g: 1.8, b: 3, add: 1, f: F.ray }));
        fx.many(80, () => ({ x: (R() - 0.5) * 40, y: 3 + R() * 6, z: (R() - 0.5) * 24, vy: -0.9, s: 0.19, s1: 0, life: 2.4, r: 1.3, g: 1.75, b: 2.8, add: 1, f: F.star, wait: R() * 1.2 }));
        this.words('满月', x, y + 3.2, z, [1.25, 1.6, 2.5], 1.05, 1.6);
        this.flare(x, z, 26, [0.6, 0.85, 1.5], 0.9, 1.3);
        this.stage.shock(x, y + 1, z, 24, 0.45, 1.1);
        break;
      case 'bai1': ring([0.9, 1.5, 2.6], 1.6, 0.35); break;
      case 'bai2': ring([0.9, 1.5, 2.6], 1.2, 0.3); break;
      case 'bai!':
        this.words('万剑', x, y + 3.6, z, [1, 1.6, 2.6], 1);
        ring([1, 1.7, 2.9], r * 1.25, 0.6);
        this.flare(x, z, 8, [0.6, 0.9, 1.6], 1.2, 0.6);
        this.stage.shock(x, y + 0.6, z, 6, 0.55);
        this.shake(0.3);
        break;
      case 'zhong1': marks.add(K.seal, x, y, z, 1.3, 0.4, 0.5, [0.4, 1.8, 1.2], 0.9, 0.9, -4); this.say('收', x, y + 2.2, z, [0.6, 1.8, 1.2], 0.9, true); break;
      case 'zhong2': {
        const h = this.sim.s.hero;
        if (h) for (let i = 0; i < 34; i++) {
          const a = h.face + (R() - 0.5) * 0.75, v = 4 + R() * 4;
          fx.add({ x: h.x + Math.cos(h.face) * 0.4, y: y + 1.3, z: h.y + Math.sin(h.face) * 0.4, vx: Math.cos(a) * v, vy: -0.6 + R() * 0.6, vz: Math.sin(a) * v, drag: 1.6, s: 0.2, s1: 0.6, life: 0.5, r: 3.2, g: 1.2, b: 0.25, add: 0.9, f: F.flame, wait: i * 0.009 });
        }
        this.flare(x, z, 3, [1.4, 0.6, 0.2], 1.2, 0.5);
        break;
      }
      case 'zhong!':
        this.words('鬼门', x, y + 4.4, z, [0.7, 2.1, 1.5], 1.05, 1.5);
        ring([0.5, 2.2, 1.5], 4.4, 0.8);
        ring([0.5, 2.2, 1.5], 2.8, 0.6);
        marks.add(K.crack, x, y, z, 2.8, 2.8, 4, [0.03, 0.08, 0.07], 0.75);
        fx.many(30, () => {
          const w = R() * 6.283, d = 0.6 + R() * 1.7;
          return { x: x + Math.cos(w) * d, y: y + 0.1, z: z + Math.sin(w) * d, vx: Math.cos(w) * 1.4, vy: 2 + R() * 3, vz: Math.sin(w) * 1.4, s: 0.4, s1: 0.06, life: 0.7 + R() * 0.4, wait: R() * 0.35, r: 0.35, g: 2.2, b: 1.5, add: 1, f: F.flame };
        });
        this.flare(x, z, 9, [0.35, 1.3, 0.95], 1.3, 0.8);
        this.stage.shock(x, y + 0.6, z, 7, 0.7, 0.6, 0.12);
        this.shake(0.5);
        break;
      case 'sunshot': {
        const f = this.frames.get(ev.id!);
        if (f) f.since = 0;
        fx.add({ x, y: y + 3.4, z, s: 0.3, s1: 1.9, life: 0.45, r: 3.4, g: 2.2, b: 0.6, add: 1, f: F.glow });
        fx.add({ x, y: y + 3.4, z, s: 1.4, s1: 0.4, life: 0.45, r: 3.4, g: 2.2, b: 0.6, add: 1, f: F.star, spin: 5 });
        break;
      }
      case 'witch': ring([0.5, 1.8, 0.8], 3.2, 0.6); break;
      default:
    }
  }

  private hit(ev: Ev, y: number): void {
    const { fx, marks } = this, x = ev.x!, z = ev.y!, R = Math.random, r = ev.r ?? 0.4;
    const puff = (c: RGB, n: number, v: number, s: number, f: number, add = 1): void => fx.many(n, () => ({ x, y: y + 0.6, z, vx: (R() - 0.5) * v, vy: R() * v * 0.7, vz: (R() - 0.5) * v, drag: 2, grav: 3, s, s1: s * 0.2, life: 0.35 + R() * 0.25, r: c[0], g: c[1], b: c[2], add, f, spin: 6, rot: R() * 6 }));
    switch (ev.k) {
      case 'arrow': case 'bolt': if (ev.n) fx.add({ x: x + (R() - 0.5) * 0.2, y: y + 0.65, z: z + 0.15, s: 0.16, s1: 0.34, life: 0.12, r: 2.2, g: 1.9, b: 1.4, add: 0.9, f: F.star, rot: R() * 6 }); break;
      case 'moon': puff([1.4, 2, 3.4], 9, 5, 0.12, F.star); fx.add({ x, y: y + 0.7, z, s: 0.4, s1: 1, life: 0.22, r: 1.2, g: 1.8, b: 3, add: 1, f: F.ring }); this.flare(x, z, 1.6, [0.6, 0.85, 1.4], 0.8, 0.2); break;
      case 'sun': this.blast(x, z, 1.5, [3.4, 1.9, 0.5], 1.4); this.say('日', x, y + 2.2, z, [2, 1.3, 0.3], 0.9); this.shake(0.22); break;
      case 'charm':
        fx.add({ x, y: y + 0.65, z, s: 0.35, s1: 0.95, life: 0.24, r: 1.7, g: 0.9, b: 2.3, add: 1, f: F.ring });
        puff([2.4, 1.6, 0.5], 6, 3.4, 0.1, F.paper, 0.5);
        this.flare(x, z, 1.5, [0.9, 0.6, 1.2], 0.6, 0.2);
        break;
      case 'seal':
        marks.add(K.seal, x, y, z, 0.9, 1.15, 0.9, [1.9, 0.7, 0.35], 1, 0.7, 0.4);
        marks.add(K.crack, x, y, z, 1.2, 1.2, 3, [0.07, 0.04, 0.05], 0.7);
        fx.many(14, () => { const a = R() * 6.283; return { x: x + Math.cos(a) * 0.5, y: y + 0.12, z: z + Math.sin(a) * 0.5, vx: Math.cos(a) * 3, vy: 0.6 + R(), vz: Math.sin(a) * 3, drag: 3, s: 0.25, s1: 0.8, life: 0.6, r: 0.7, g: 0.58, b: 0.45, a: 0.5, f: F.smoke }; });
        this.say('封', x, y + 2, z, [2, 0.6, 0.3], 0.85);
        this.flare(x, z, 2.4, [1.3, 0.6, 0.3], 1, 0.25);
        this.shake(0.13);
        break;
      case 'cracker': case 'rain': case 'crow': {
        const big = ev.k === 'crow' ? 1.7 : ev.k === 'rain' ? 0.75 : 1;
        this.blast(x, z, r, [3.4, 1.7, 0.5], big);
        this.confetti(x, y + 0.4, z, ev.k === 'rain' ? 9 : 15, 3.4, [rgb('#e8322a'), rgb('#d8242a'), rgb('#ffcb52')], 5);
        if (ev.k === 'cracker' && R() < 0.34) this.say('爆', x, y + 1.8, z, [2.1, 0.7, 0.25], 0.72);
        if (ev.k === 'crow') this.stage.shock(x, y + 0.5, z, r * 1.9, 0.5, 0.4);
        this.shake(ev.k === 'crow' ? 0.3 : ev.k === 'rain' ? 0.12 : 0.1);
        break;
      }
      case 'rocket': this.blast(x, z, r, [3.2, 1.6, 0.5], 0.4); this.shake(0.03); break;
      case 'sky': this.blast(x, z, r, [3.2, 1.3, 0.3], 0.6); fx.many(10, () => ({ x: x + (R() - 0.5) * r, y: y + 0.2, z: z + (R() - 0.5) * r, vy: 1.3 + R(), s: 0.36, s1: 0.05, life: 0.6, r: 3, g: 1.1, b: 0.25, add: 0.95, f: F.flame })); break;
      case 'moth': puff([3.2, 1.4, 0.4], 7, 3, 0.14, F.flame); break;
      case 'pill': case 'mooncake':
        fx.add({ x, y: y + 0.4, z, s: r * 0.5, s1: r * 1.2, life: 0.3, r: 1, g: 2, b: 1.4, add: 1, f: F.ring });
        puff([0.9, 2.2, 1.5], ev.k === 'mooncake' ? 20 : 8, 4.4, 0.13, F.star);
        marks.add(K.disc, x, y, z, r * 0.6, r, 0.5, [0.5, 1.4, 1], 0.6, 0.9);
        if (ev.k === 'mooncake') this.shake(0.1);
        break;
      case 'sword': puff([1, 1.8, 3], 5, 4, 0.1, F.star); break;
      case 'hex': puff([1.6, 0.6, 2.8], 8, 3, 0.13, F.glow); break;
      case 'ice': puff([1, 1.8, 2.8], 8, 3, 0.13, F.flake, 0.7); break;
      case 'oil': puff([1.8, 0.4, 0.15], 14, 4, 0.13, F.drop, 0.2); break;
      default:
    }
  }

  /** Coins hop out and fly to the purse. */
  private coins(x: number, y: number, z: number, n: number): void {
    const R = Math.random, to = this.purse;
    this.fx.many(n, (_r, i) => ({ x, y, z, vx: (R() - 0.5) * 2.4, vy: 3.4 + R() * 1.4, vz: (R() - 0.5) * 1.6, grav: 9, s: 0.15, s1: to ? 0.06 : 0.12, life: to ? 0.95 + i * 0.05 : 0.7, r: 1.25, g: 1.15, b: 1, f: F.coin, to: to ?? undefined, spin: 3 }));
  }

  private bury(p: Puppet, m: Model, key: string, x: number, y: number, z: number, hot: number, to: RGB | null = null, back = -1): void {
    const act = still();
    Object.assign(act, { t: p.t, walk: p.walk, go: 0, id: 0 });
    this.fallen.push({ key, m, x: p.x || x, y, z: p.z || z, turn: p.turn, t: 0, life: to ? 0.6 : m.size > 1.6 ? 1.9 : 1.0, hot, seed: Math.random() * 5, act, to, back });
  }

  private die(ev: Ev): void {
    const { fx } = this, k = ev.k as EnemyId, x = ev.x!, z = ev.y!, R = Math.random, p = this.puppets.get(ev.id!), d = ENEMIES[k], c = rgb(COLOR[k]);
    const y0 = this.ground(x, z), y = y0 + (d.fly ? FLY : 0), m = FOE_MODELS[(p?.key as FoeKey) ?? k] ?? FOE_MODELS[k];
    if (p) {
      let to: RGB | null = null;
      if (ev.n === 3) {
        let best = Infinity;
        for (const t of this.sim.s.towers) if (t.m === 'pagoda') {
          const q = (t.x - x) ** 2 + (t.y - z) ** 2;
          if (q < best) {
            best = q;
            to = [t.x, this.ground(t.x, t.y) + 4.2, t.y];
          }
        }
        const h = this.sim.s.hero;
        if (h?.hero === 'zhong' && (h.x - x) ** 2 + (h.y - z) ** 2 < Math.min(best, 9)) to = [h.x, y0 + 1.2, h.y];
      }
      this.bury(p, m, p.key, x, y, z, ev.n === 0 ? 0.55 : 1, to, ev.n === 1 ? -1 : R() < 0.5 ? -1 : 1);
      this.puppets.delete(ev.id!);
    }
    const n = d.boss ? 90 : d.big ? 30 : 11, tall = m.tall;
    fx.many(n, () => ({ x: x + (R() - 0.5) * d.r * 1.6, y: y + R() * tall, z: z + (R() - 0.5) * d.r * 1.6, vx: (R() - 0.5) * 2.4, vy: 0.8 + R() * 2, vz: (R() - 0.5) * 2.4, drag: 1.3, grav: 0.4, s: 0.06 + R() * 0.07, life: 0.8 + R() * 0.8, r: c[0], g: c[1], b: c[2], f: F.ash, spin: (R() - 0.5) * 12, wait: R() * 0.35 }));
    fx.many(n, () => ({ x: x + (R() - 0.5) * d.r * 1.4, y: y + R() * tall * 0.8, z: z + (R() - 0.5) * d.r * 1.4, vx: (R() - 0.5), vy: 1 + R() * 1.6, vz: (R() - 0.5), s: 0.045, s1: 0.01, life: 0.7 + R() * 0.6, r: 4, g: 1.5, b: 0.35, add: 1, f: F.glow, wait: 0.1 + R() * 0.4 }));
    if (d.big) this.shake(d.boss ? 0.9 : 0.16);
    if (d.boss) {
      this.confetti(x, y + 2, z, 90, 7, [rgb('#e8322a'), rgb('#ffcb52'), c], 3);
      for (let i = 0; i < 5; i++) this.marks.add(K.wave, x, y0, z, 0.5, 7, 0.9, [2, 1.3, 0.5], 0.8, 0.8, 0, i * 0.16);
      this.flare(x, z, 10, [1.4, 0.9, 0.4], 1.6, 0.9);
    }
    if (k === 'toad') {
      this.coins(x, y + 0.6, z, 14);
      this.say('福', x, y + 1.9, z, [2, 1.2, 0.3], 1, true);
    }
  }

  dispose(): void {
    this.cast.dispose();
    this.fx.dispose();
    this.marks.dispose();
    this.beams.dispose();
    this.bars.dispose();
  }
}

export const heightOf = (t: { k: Tower['k']; lv: number; m: Tower['m'] }): number => View.modelOf(t).m.tall;
export { clamp };
