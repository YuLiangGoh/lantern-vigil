import { clamp, damp } from '../core/math.ts';
import { ENEMIES } from '../data/enemies.ts';
import { HEROES, POWERS } from '../data/heroes.ts';
import { TOWERS } from '../data/towers.ts';
import type { LevelDef, MasteryId, PowerId, TowerId } from '../data/types.ts';
import type { Quality, Stage } from '../render/stage.ts';
import { FLY, heightOf, View } from '../render/view.ts';
import { World } from '../render/world.ts';
import type { Bot } from '../sim/bot.ts';
import { DT, POST_R, Sim } from '../sim/sim.ts';
import type { Command, Ev, State, Tower } from '../sim/types.ts';
import { MIRROR_REACH, SKY_REACH, statsOf } from '../sim/works.ts';

export type Aiming = { k: 'power'; p: PowerId } | { k: 'ult' } | { k: 'rally'; id: number } | { k: 'hero' };
export type Pick = { k: 'plot'; i: number } | { k: 'tower'; id: number } | { k: 'post'; i: number } | { k: 'hero' } | { k: 'foe'; id: number } | { k: 'man'; id: number };
export type Open = { k: 'plot'; i: number } | { k: 'tower'; id: number };

/** Someone who wants to know what happens: the panels, the sound, the record keeper. */
export interface Listener {
  on(e: Ev, n: Night): void;
}

/** One battle on screen: the rules, the picture, and what the player is pointing at. */
export class Night {
  readonly stage: Stage;
  readonly level: LevelDef;
  readonly world: World;
  readonly view: View;
  readonly sim: Sim;
  readonly listeners: Listener[] = [];
  speed = 1;
  paused = false;
  /** Slows everything for a moment when something big happens. */
  private drag = 0;
  private acc = 0;
  private hour: number;
  /** The picture keeps moving briefly after an order given while paused. */
  private grace = 0;
  aiming: Aiming | null = null;
  open: Open | null = null;
  /** Enemy or fighter whose card is up. */
  looking = 0;
  /** What the building menu shows as a preview. */
  preview: { k: TowerId; lv: number; m: MasteryId | null } | null = null;
  /** Pointer position in pixels, null when there is none. */
  pointer: { x: number; y: number } | null = null;
  touch = false;
  hover: Pick | null = null;
  bot: Bot | null = null;
  /** Let the picture run although the battle is over. */
  after = 0;
  /** Keep this hour for a while, whatever the rules say. */
  hold: number | null = null;
  /** The last night of the story ends with fireworks before the sun comes up. */
  last = false;
  onOver: (() => void) | null = null;
  private told = false;

  constructor(stage: Stage, level: LevelDef, sim: Sim, quality: Quality) {
    this.stage = stage;
    this.level = level;
    this.sim = sim;
    this.world = new World(level, quality);
    this.view = new View(stage, this.world, sim, quality);
    stage.scene.add(this.world.group);
    stage.biome = level.biome;
    this.hour = sim.hour();
    this.resize();
  }
  resize(): void {
    this.world.resize(this.stage.renderer.domElement.height);
  }
  get s(): State {
    return this.sim.s;
  }

  // Time --------------------------------------------------------------------

  tick(real: number): void {
    const { sim, stage, view } = this, over = sim.s.over !== '';
    this.drag = Math.max(0, this.drag - real);
    const dt = this.paused || over ? 0 : real * this.speed * (this.drag > 0 ? 0.3 : 1);
    this.acc += dt;
    let n = 0;
    while (this.acc >= DT && sim.s.over === '') {
      this.acc -= DT;
      this.bot?.step();
      sim.step();
      // A slow device falls behind instead of freezing.
      if (++n >= 10) {
        this.acc = 0;
        break;
      }
    }
    this.flush();
    this.grace = Math.max(0, this.grace - real);
    if (over) this.after += real;
    if (over && !this.told) {
      this.told = true;
      this.close();
      this.aiming = null;
      this.onOver?.();
    }
    this.hour = damp(this.hour, this.hold ?? sim.hour(), sim.s.over === 'won' ? 1.5 : 1.1, over ? real : dt);
    stage.hour = this.hour;
    const run = dt > 0 ? dt : over || this.grace > 0 ? real : 0;
    this.point();
    view.frame(run, over ? 1 : this.acc / DT, real);
    view.lateLights(run);
  }

  private flush(): void {
    const { sim } = this;
    if (!sim.ev.length) return;
    const list = sim.ev;
    sim.ev = [];
    for (const e of list) {
      this.view.on(e);
      if (e.e === 'die' && ENEMIES[e.k as keyof typeof ENEMIES].boss) this.drag = 1.1;
      if ((e.e === 'die' || e.e === 'leak') && e.id === this.looking) this.looking = 0;
      if (e.e === 'freeze' && e.k === 'swallow' && this.open?.k === 'tower' && this.open.id === e.id) this.close();
      for (const l of this.listeners) l.on(e, this);
    }
  }

  /** Give an order. Works while paused. */
  order(c: Command): boolean {
    const ok = this.sim.apply(c);
    if (ok) {
      this.grace = 1.2;
      this.sim.refresh();
      this.flush();
    }
    return ok;
  }

  back(i: number): boolean {
    if (!this.sim.rewind(i)) return false;
    this.view.reset();
    this.acc = 0;
    this.after = 0;
    this.told = false;
    this.aiming = null;
    this.looking = 0;
    this.close();
    this.hour = this.sim.hour();
    this.grace = 0.5;
    return true;
  }

  // Pointing ----------------------------------------------------------------

  /** Screen position of a world point. */
  at(x: number, z: number, up = 0): { x: number; y: number } {
    return this.stage.rig.toScreen(x, this.world.land.floorAt(x, z) + up, z);
  }

  /** What is under this pixel. */
  pick(sx: number, sy: number, touch = this.touch): Pick | null {
    const { sim, stage } = this, s = sim.s, u = stage.rig.scale, fat = touch ? 14 : 4;
    let best: Pick | null = null, score = 1;
    const test = (what: Pick, x: number, z: number, up: number, r: number, bias: number): void => {
      const p = this.at(x, z, up), v = Math.hypot(p.x - sx, p.y - sy) / (r * u + fat) + bias;
      if (v < score) {
        score = v;
        best = what;
      }
    };
    s.posts.forEach((p, i) => {
      if (!p.lit) test({ k: 'post', i }, p.x, p.y, 0.95, 0.8, 0);
    });
    if (s.hero) test({ k: 'hero' }, s.hero.x, s.hero.y, 0.6, 0.62, -0.05);
    for (const t of s.towers) {
      const tall = heightOf(t);
      test({ k: 'tower', id: t.id }, t.x, t.y, 0.5, 1.15, 0.02);
      test({ k: 'tower', id: t.id }, t.x, t.y, tall * 0.5, 1.0, 0.04);
      test({ k: 'tower', id: t.id }, t.x, t.y, tall * 0.82, 0.75, 0.1);
    }
    const used = new Set(s.towers.map((t) => t.plot));
    sim.level.plots.forEach(([x, z], i) => {
      if (!used.has(i)) test({ k: 'plot', i }, x, z, 0.1, 1.15, 0);
    });
    for (const e of s.enemies) test({ k: 'foe', id: e.id }, e.x, e.y, ENEMIES[e.k].fly ? FLY : 0.6, ENEMIES[e.k].r + 0.2, 0.2);
    for (const m of s.men) if (m.st !== 'down') test({ k: 'man', id: m.id }, m.x, m.y, 0.6, 0.42, 0.42);
    return best;
  }

  private point(): void {
    const { view, world, stage, sim } = this, s = sim.s, land = world.land;
    view.hot = view.chosen = view.flagOf = 0;
    view.hotPlot = view.hotPost = -1;
    view.ghost = null;
    let r1 = 0, r2 = 0;
    const g = this.pointer ? stage.rig.pick(this.pointer.x, this.pointer.y) : null;
    if (this.aiming) {
      const a = this.aiming;
      if (a.k === 'hero' && s.hero) view.chosen = s.hero.id;
      if (a.k === 'rally') {
        const t = sim.tower(a.id);
        if (!t) this.aiming = null;
        else {
          r1 = statsOf(sim, t).range;
          land.showRing(1, t.x, t.y, r1, '#ffd27a');
          view.flagOf = t.id;
        }
      }
      if (g) {
        if (a.k === 'power') {
          r2 = POWERS[a.p].r;
          const ok = a.p === 'rain' || sim.nearest(g.x, g.z).away <= 1.6 || a.p === 'dance';
          land.showRing(2, g.x, g.z, r2, ok ? '#ff9a4a' : '#ff4a4a');
          if (a.p === 'dance') view.lane = sim.nearest(g.x, g.z).road;
        } else if (a.k === 'ult' && s.hero) {
          r2 = HEROES[s.hero.hero].ult.aim ?? 0;
          if (r2) land.showRing(2, g.x, g.z, r2, '#8fd0ff');
        } else if (a.k === 'rally') {
          const t = sim.tower(a.id);
          if (t) {
            const ok = Math.hypot(g.x - t.x, g.z - t.y) <= r1 + 0.4 && sim.nearest(g.x, g.z).away <= 1.3;
            r2 = 0.55;
            land.showRing(2, g.x, g.z, r2, ok ? '#9fe08a' : '#ff5a4a');
          }
        } else if (a.k === 'hero') {
          r2 = 0.5;
          land.showRing(2, g.x, g.z, r2, '#ffd27a');
        }
      }
    } else if (this.open) {
      if (this.open.k === 'plot') {
        const p = sim.level.plots[this.open.i]!;
        view.hotPlot = this.open.i;
        if (this.preview) {
          r1 = this.reach({ ...this.preview });
          land.showRing(1, p[0], p[1], r1, this.preview.k === 'lantern' ? '#ffb45a' : '#ffe1a0');
          view.ghost = { ...this.preview, plot: this.open.i };
        }
      } else {
        const t = sim.tower(this.open.id);
        if (!t) this.close();
        else {
          view.chosen = t.id;
          view.flagOf = t.id;
          r1 = this.reach(t);
          land.showRing(1, t.x, t.y, r1, '#ffe1a0');
          if (this.preview) {
            r2 = this.reach(this.preview);
            if (Math.abs(r2 - r1) > 0.05) land.showRing(2, t.x, t.y, r2, '#a8e08a');
            else r2 = 0;
          }
        }
      }
    } else if (this.pointer && !this.touch) {
      this.hover = this.pick(this.pointer.x, this.pointer.y);
      const p = this.hover;
      if (p?.k === 'plot') view.hotPlot = p.i;
      else if (p?.k === 'post') {
        const q = s.posts[p.i]!;
        view.hotPost = p.i;
        r2 = POST_R * s.mods.lightRadius;
        land.showRing(2, q.x, q.y, r2, '#ffc069');
      } else if (p?.k === 'tower' || p?.k === 'foe' || p?.k === 'man') view.hot = p.id;
      else if (p?.k === 'hero' && s.hero) view.hot = s.hero.id;
    }
    if (this.looking) view.hot = this.looking;
    if (!r1) land.showRing(1, 0, 0, 0);
    if (!r2) land.showRing(2, 0, 0, 0);
  }

  /** Radius to draw for a tower. */
  reach(t: { k: TowerId; lv: number; m: MasteryId | null }): number {
    const st = statsOf(this.sim, t);
    if (t.m === 'sky') return SKY_REACH * this.sim.s.mods.lightRadius;
    if (t.m === 'mirror') return MIRROR_REACH * this.sim.s.mods.lightRadius;
    return t.k === 'lantern' ? st.light : st.range;
  }

  close(): void {
    this.open = null;
    this.preview = null;
  }

  /** The player pressed on the map. Returns false when it wasn't possible. */
  press(sx: number, sy: number): boolean {
    const { sim } = this, s = sim.s, g = this.stage.rig.pick(sx, sy);
    if (s.over) return false;
    if (this.aiming) {
      if (!g) return false;
      const a = this.aiming;
      let ok = false;
      if (a.k === 'power') ok = this.order({ c: 'power', k: a.p, x: g.x, y: g.z });
      else if (a.k === 'ult') ok = this.order({ c: 'ult', x: g.x, y: g.z });
      else if (a.k === 'rally') ok = this.order({ c: 'rally', id: a.id, x: g.x, y: g.z });
      else ok = this.order({ c: 'move', x: clamp(g.x, -21, 21), y: clamp(g.z, -13, 13) });
      if (ok) this.aiming = null;
      return ok;
    }
    const p = this.pick(sx, sy);
    this.looking = 0;
    if (!p) {
      this.close();
      return true;
    }
    if (p.k === 'post') {
      this.close();
      return this.order({ c: 'post', i: p.i });
    }
    if (p.k === 'plot') this.open = { k: 'plot', i: p.i };
    else if (p.k === 'tower') this.open = { k: 'tower', id: p.id };
    else {
      this.close();
      if (p.k === 'hero') this.aiming = { k: 'hero' };
      else this.looking = p.id;
    }
    this.preview = null;
    return true;
  }

  /** Choose a power, or put it away again. */
  aim(a: Aiming | null): void {
    this.close();
    this.looking = 0;
    this.aiming = a;
  }
  /** Use the hero's big one: at once if it needs no place. */
  ult(): boolean {
    const h = this.s.hero;
    if (!h || h.ult > 0 || h.st === 'down') return false;
    if (HEROES[h.hero].ult.aim) {
      this.aim(this.aiming?.k === 'ult' ? null : { k: 'ult' });
      return true;
    }
    return this.order({ c: 'ult', x: h.x, y: h.y });
  }

  /** Everything a tower could do next, for the ring menu. */
  masteriesOf(t: Tower): readonly MasteryId[] {
    return this.sim.canMaster(t) ? TOWERS[t.k].masteries : [];
  }

  dispose(): void {
    this.view.dispose();
    this.world.dispose();
    this.listeners.length = 0;
  }
}
