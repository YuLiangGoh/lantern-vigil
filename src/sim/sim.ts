import { dist2, lerp } from '../core/math.ts';
import { rand, seedFrom } from '../core/rng.ts';
import { ENEMIES } from '../data/enemies.ts';
import { HEROES, POWERS } from '../data/heroes.ts';
import { baseMods, type Difficulty, DIFFICULTY, type Mods } from '../data/perks.ts';
import { MASTERIES, TOWERS } from '../data/towers.ts';
import type { HeroId, LevelDef, MasteryId, PowerId, TowerId, Wave } from '../data/types.ts';
import { inReach, shoot, stepShots } from './combat.ts';
import { makeEnemy, pace, stepFoes } from './foes.ts';
import { castUlt, makeHero, muster, orderHero, setRally, stepMen } from './men.ts';
import { buildPath, nearestOn, type Path, type Spot, spotAt } from './path.ts';
import { castPower, stepPowers } from './powers.ts';
import type { Command, Enemy, Ev, Man, Mode, State, Tower, Zone } from './types.ts';
import { madeWaves, makeWave, TOUGH, waveSpan } from './waves.ts';
import { statsOf, stepWorks } from './works.ts';

export const DT = 1 / 30;
export const POST_R = 3.3, POST_COST = 30, RELIGHT_COST = 10;
const REST = 15;

export interface Setup {
  mode?: Mode;
  diff?: Difficulty;
  hero?: HeroId | null;
  powers?: PowerId[];
  /** Applied after the difficulty. */
  mods?: (m: Mods) => void;
  seed?: number;
  /** Highest tower level, 4 for masteries. Defaults to the level's own. */
  cap?: number;
}

export interface Glow {
  x: number;
  y: number;
  r: number;
  k: 'post' | 'tower' | 'man' | 'zone' | 'beast';
  id: number;
}

/** One night. Everything that matters is in `s`, a plain object that can be copied, saved and put back. */
export class Sim {
  s: State;
  readonly level: LevelDef;
  readonly paths: Path[];
  /** What just happened. The picture and the sound empty this every frame. */
  ev: Ev[] = [];
  /** The exact discs that count as light this tick. */
  lights: Glow[] = [];
  /** Copies taken as each wave started. */
  history: { wave: number; t: number; lives: number; gold: number; json: string }[] = [];
  readonly spot: Spot = { x: 0, y: 0, dx: 1, dy: 0 };
  /** Tests and the bot don't need rewinding. */
  keep = true;
  private map = new Map<number, Enemy | Man | Tower>();

  constructor(level: LevelDef, setup: Setup | State = {}) {
    this.level = level;
    this.paths = level.roads.map((r) => buildPath(r));
    if ('tick' in setup) {
      this.s = setup;
      this.reindex();
      this.relight();
      return;
    }
    const mode = setup.mode ?? 'vigil', diff = setup.diff ?? 'normal', mods = baseMods();
    DIFFICULTY[diff].apply(mods);
    setup.mods?.(mods);
    const trial = mode === 'trial', open = mode === 'endless' || mode === 'daily' || trial;
    const seed = setup.seed ?? seedFrom(`${level.id}:${mode}`);
    this.s = {
      v: 1, level: level.id, mode, diff, seed, rng: seed, tick: 0, t: 0, mods, heroId: setup.hero ?? null, powers: setup.powers ?? ['rain', 'militia'], ban: trial ? [...level.trial.ban] : [],
      cap: setup.cap ?? (open ? Math.max(3, level.cap) : level.cap),
      gold: Math.round((level.gold + mods.startGold) * (trial ? 1.7 : open ? 1.5 : 1)), lives: trial ? 1 : level.lives, maxLives: trial ? 1 : level.lives,
      wave: 0, waves: [], watches: [], watch: 0, nextT: -1, nextOf: 1, spawns: [], dawn: -1, dawnOf: 1, sun: 0, over: '', id: 1,
      enemies: [], men: [], hero: null, towers: [], shots: [], zones: [], lions: [],
      posts: level.posts.map(([x, y]) => ({ x, y, lit: mods.startLit > 0, re: 0, used: mods.startLit > 0 })),
      cds: { rain: 0, militia: 0, dance: 0 }, moon: 0, feast: 0,
      tally: { kills: 0, leaks: 0, hero: 0, powers: 0, men: 0, light: 0, earned: 0, early: 0, posts: 0, built: 0, leakedBy: {}, killed: {}, menLost: 0, sealed: 0, rainBest: 0, casts: 0, sunburnt: 0, sold: 0 },
      rewinds: 0,
    };
    const s = this.s;
    if (mode === 'vigil') {
      s.waves = structuredClone(level.waves);
      s.watches = [...level.watches];
    } else {
      // Waves made up from the seed. The endless night always knows three ahead.
      s.waves = madeWaves(level, mode, seed);
      s.watches = trial ? [1, 1, 1, 1, 2] : mode === 'daily' ? [2, 3, 3, 2, 2] : [];
    }
    if (s.heroId) {
      const p = this.paths[0]!, at = spotAt(p, p.len * 0.62, 0, this.spot);
      makeHero(this, s.heroId, at.x, at.y);
    }
    this.relight();
    this.save();
  }

  // Lookup ------------------------------------------------------------------

  newId(): number {
    return this.s.id++;
  }
  index(o: Enemy | Man | Tower): void {
    this.map.set(o.id, o);
  }
  drop(id: number): void {
    this.map.delete(id);
  }
  private reindex(): void {
    this.map.clear();
    const s = this.s;
    for (const o of [...s.enemies, ...s.men, ...s.towers]) this.map.set(o.id, o);
    if (s.hero) this.map.set(s.hero.id, s.hero);
  }
  enemy(id: number): Enemy | undefined {
    const o = this.map.get(id);
    return o && 'road' in o && !o.dead ? o : undefined;
  }
  man(id: number): Man | undefined {
    const o = this.map.get(id);
    return o && 'hx' in o && !o.dead ? o : undefined;
  }
  tower(id: number): Tower | undefined {
    const o = this.map.get(id);
    return o && 'plot' in o ? o : undefined;
  }
  /** All of ours who can fight, hero included. */
  fighters(): Man[] {
    return this.s.hero ? [...this.s.men, this.s.hero] : this.s.men;
  }
  emit(e: Ev): void {
    if (this.ev.length < 4000) this.ev.push(e);
  }

  // Ground ------------------------------------------------------------------

  nearest(x: number, y: number): { road: number; d: number; away: number } {
    let best = { road: 0, d: 0, away: Infinity };
    this.paths.forEach((p, i) => {
      const q = nearestOn(p, x, y);
      if (q.away < best.away) best = { road: i, ...q };
    });
    return best;
  }
  /** Which way the road runs here. */
  flowAt(x: number, y: number, road?: number): { dx: number; dy: number } {
    const r = road === undefined ? this.nearest(x, y) : { road, d: nearestOn(this.paths[road]!, x, y).d };
    const s = spotAt(this.paths[r.road]!, r.d, 0, { x: 0, y: 0, dx: 1, dy: 0 });
    return { dx: s.dx, dy: s.dy };
  }
  /** Where an enemy will be in a moment. */
  ahead(e: Enemy, secs: number): { x: number; y: number } {
    if (e.st === 'fight' || e.stun > secs * 0.5) return { x: e.x, y: e.y };
    const v = pace(this, e) * (e.fear > 0 ? -1.2 : 1);
    const p = spotAt(this.paths[e.road]!, e.d + v * secs, e.lane, { x: 0, y: 0, dx: 1, dy: 0 });
    return { x: p.x, y: p.y };
  }

  // Light -------------------------------------------------------------------

  isLit(x: number, y: number): boolean {
    if (this.s.moon > 0 || this.s.sun > 0.25) return true;
    for (const l of this.lights) if (dist2(x, y, l.x, l.y) < l.r * l.r) return true;
    return false;
  }
  private relight(): void {
    const s = this.s, k = s.mods.lightRadius, L = this.lights;
    L.length = 0;
    s.posts.forEach((p, i) => {
      if (p.lit) L.push({ x: p.x, y: p.y, r: POST_R * k, k: 'post', id: i });
    });
    for (const t of s.towers) if (t.k === 'lantern' && t.off <= 0) L.push({ x: t.x, y: t.y, r: statsOf(this, t).light, k: 'tower', id: t.id });
    for (const m of this.fighters()) if (m.light > 0 && m.st !== 'down') L.push({ x: m.x, y: m.y, r: m.light * k, k: 'man', id: m.id });
    for (const z of s.zones) if (z.k === 'glow' || z.k === 'fire' || z.k === 'swords') L.push({ x: z.x, y: z.y, r: z.r, k: 'zone', id: z.id });
    for (const l of s.lions) L.push({ x: l.x, y: l.y, r: l.k === 'dragon' ? 3 : 2.2, k: 'beast', id: l.id });
  }
  /** Work out the light again after an order given between two steps. */
  refresh(): void {
    this.relight();
  }
  snuff(i: number, why: string): void {
    const p = this.s.posts[i]!;
    if (!p.lit) return;
    p.lit = false;
    p.re = this.s.mods.relight;
    this.emit({ e: 'post', id: i, n: 0, k: why, x: p.x, y: p.y });
  }
  kindle(i: number, why: string): void {
    const p = this.s.posts[i]!;
    if (p.lit) return;
    p.lit = true;
    p.used = true;
    this.s.tally.posts++;
    this.emit({ e: 'post', id: i, n: 1, k: why, x: p.x, y: p.y });
  }
  postCost(i: number): number {
    return Math.max(1, Math.round((this.s.posts[i]!.used ? RELIGHT_COST : POST_COST) * this.s.mods.postCost));
  }

  /** Speed drums within earshot. */
  drummed(e: Enemy): boolean {
    for (const o of this.s.enemies) if (o.k === 'drummer' && o !== e && !o.dead && o.stun <= 0 && dist2(o.x, o.y, e.x, e.y) < 10.2) return true;
    return false;
  }
  zone(k: Zone['k'], x: number, y: number, r: number, dur: number, dps: number, by: number): Zone {
    const z: Zone = { id: this.newId(), k, x, y, r, t: 0, dur, dps, by, next: 0, n: 0 };
    this.s.zones.push(z);
    return z;
  }

  // Money and building ------------------------------------------------------

  pay(n: number, x: number, y: number): void {
    this.s.gold += n;
    this.s.tally.earned += n;
    this.emit({ e: 'gold', n, x, y });
  }
  private price(n: number, k: TowerId): number {
    const m = this.s.mods;
    return Math.round((n * m.towerCost * (k === 'shrine' ? m.shrineCost : k === 'cracker' ? m.crackerCost : 1)) / 5) * 5;
  }
  buildCost(k: TowerId): number {
    return this.price(TOWERS[k].levels[0].cost, k);
  }
  /** Next level's price, or null at the top. */
  upCost(t: Tower): number | null {
    if (t.m || t.lv >= 3 || t.lv >= this.s.cap) return null;
    return this.price(TOWERS[t.k].levels[t.lv]!.cost, t.k);
  }
  canMaster(t: Tower): boolean {
    return !t.m && t.lv === 3 && this.s.cap >= 4;
  }
  masterCost(m: MasteryId): number {
    return this.price(MASTERIES[m].cost, MASTERIES[m].of);
  }
  skillCost(t: Tower, i: 0 | 1): number | null {
    if (!t.m) return null;
    const c = MASTERIES[t.m].skills[i].cost[t.sk[i]];
    return c === undefined ? null : this.price(c, t.k);
  }
  refund(t: Tower): number {
    return t.fresh ? t.spent : Math.round(t.spent * 0.7);
  }
  skillA(t: Tower, i: 0 | 1): number {
    const lv = t.sk[i];
    return t.m && lv > 0 ? MASTERIES[t.m].skills[i].a[lv - 1]! : 0;
  }
  skillB(t: Tower, i: 0 | 1): number {
    const lv = t.sk[i];
    return t.m && lv > 0 ? (MASTERIES[t.m].skills[i].b?.[lv - 1] ?? 0) : 0;
  }
  private spend(n: number): boolean {
    if (this.s.gold < n) return false;
    this.s.gold -= n;
    return true;
  }

  apply(c: Command): boolean {
    const s = this.s;
    if (s.over) return false;
    switch (c.c) {
      case 'build': {
        const at = this.level.plots[c.plot];
        if (!at || s.ban.includes(c.k) || s.towers.some((t) => t.plot === c.plot) || !this.spend(this.buildCost(c.k))) return false;
        const near = this.nearest(at[0], at[1]), p = spotAt(this.paths[near.road]!, near.d, 0, this.spot);
        const t: Tower = {
          id: this.newId(), k: c.k, lv: 1, m: null, sk: [0, 0], plot: c.plot, x: at[0], y: at[1], cd: 0.4, c1: 2, c2: 4, aim: 'first', spent: this.buildCost(c.k), fresh: true,
          rx: p.x, ry: p.y, foe: 0, foe2: 0, foe3: 0, heat: 0, beat: 0, off: 0, dealt: 0, kills: 0,
        };
        s.towers.push(t);
        s.tally.built++;
        this.index(t);
        this.emit({ e: 'build', id: t.id, k: t.k, x: t.x, y: t.y });
        muster(this, t, true);
        return true;
      }
      case 'up': {
        const t = this.tower(c.id), cost = t && this.upCost(t);
        if (!t || !cost || !this.spend(cost)) return false;
        t.lv++;
        t.spent += cost;
        muster(this, t, false);
        this.emit({ e: 'up', id: t.id, k: t.k, n: t.lv, x: t.x, y: t.y });
        return true;
      }
      case 'master': {
        const t = this.tower(c.id);
        if (!t || !this.canMaster(t) || !TOWERS[t.k].masteries.includes(c.m) || !this.spend(this.masterCost(c.m))) return false;
        t.m = c.m;
        t.spent += this.masterCost(c.m);
        t.c1 = 2;
        t.c2 = 2;
        muster(this, t, true);
        this.emit({ e: 'up', id: t.id, k: c.m, n: 4, x: t.x, y: t.y });
        return true;
      }
      case 'skill': {
        const t = this.tower(c.id), cost = t && this.skillCost(t, c.i);
        if (!t || !cost || !this.spend(cost)) return false;
        t.sk[c.i]++;
        t.spent += cost;
        muster(this, t, false);
        this.emit({ e: 'skill', id: t.id, k: t.m!, n: c.i, x: t.x, y: t.y });
        return true;
      }
      case 'sell': {
        const t = this.tower(c.id);
        if (!t) return false;
        const n = this.refund(t);
        s.gold += n;
        s.tally.sold += t.dealt;
        s.towers = s.towers.filter((o) => o !== t);
        for (const m of s.men) if (m.owner === t.id) this.drop(m.id);
        s.men = s.men.filter((m) => m.owner !== t.id);
        this.drop(t.id);
        this.emit({ e: 'sell', id: t.id, k: t.k, n, x: t.x, y: t.y });
        return true;
      }
      case 'rally': {
        const t = this.tower(c.id);
        if (!t || t.k !== 'guard') return false;
        const reach = statsOf(this, t).range, near = this.nearest(c.x, c.y);
        if (dist2(c.x, c.y, t.x, t.y) > (reach + 0.4) ** 2 || near.away > 1.3) return false;
        setRally(this, t, c.x, c.y);
        return true;
      }
      case 'aim': {
        const t = this.tower(c.id);
        if (!t) return false;
        t.aim = c.aim;
        t.foe = 0;
        return true;
      }
      case 'power':
        return castPower(this, c.k, c.x, c.y);
      case 'move':
        return orderHero(this, c.x, c.y);
      case 'ult':
        return castUlt(this, c.x, c.y);
      case 'post': {
        const p = s.posts[c.i];
        if (!p || p.lit || !this.spend(this.postCost(c.i))) return false;
        this.kindle(c.i, 'hand');
        return true;
      }
      case 'call': {
        if (s.wave >= s.waves.length) return false;
        if (s.wave > 0 && s.nextT <= 0) return false;
        if (s.nextT > 0) {
          const n = this.callBonus();
          s.tally.early++;
          s.gold += n;
          s.tally.earned += n;
          this.emit({ e: 'coin', n });
          for (const k of s.powers) s.cds[k] = Math.max(0, s.cds[k] - s.nextT * 0.6);
        }
        this.startWave();
        return true;
      }
    }
  }
  /** Coins for not waiting. */
  callBonus(): number {
    return this.s.nextT > 0 ? Math.max(1, Math.round(this.s.nextT * (0.7 + 0.035 * this.s.wave))) : 0;
  }

  // The night ---------------------------------------------------------------

  /** How much more health enemies have in the made-up nights. They keep growing in the endless one. */
  get hpScale(): number {
    const s = this.s;
    if (s.mode === 'vigil') return 1;
    // The first waves are gentle, except in the trial.
    const k = TOUGH[s.mode][this.level.num - 1]!, in6 = s.mode === 'trial' ? 1 : Math.min(1, (s.wave - 1) / 5);
    return lerp(1, k, Math.max(0, in6)) * (s.mode === 'endless' ? 1.045 ** Math.max(0, s.wave - 6) : 1);
  }

  private startWave(): void {
    const s = this.s, w = s.waves[s.wave]!;
    s.wave++;
    for (const g of w.groups) for (let i = 0; i < g.n; i++) {
      const road = Math.min(g.p, this.paths.length - 1), wet = g.e === 'drowned' ? this.ford(road) : 0;
      s.spawns.push({ at: s.t + g.t + i * g.gap, e: g.e, p: road, d: wet });
    }
    s.spawns.sort((a, b) => a.at - b.at);
    for (const t of s.towers) {
      t.fresh = false;
      const n = t.m === 'sky' ? this.skillA(t, 0) : 0;
      if (n > 0) this.pay(n, t.x, t.y);
    }
    if (s.mode === 'endless' && s.waves.length < s.wave + 3) {
      const g = { rng: (s.seed ^ 0x5bd1e995) + s.waves.length * 7919 };
      s.waves.push(makeWave(g, this.level, s.waves.length, 1, true));
    }
    const more = s.wave < s.waves.length;
    s.nextT = s.nextOf = more ? waveSpan(w) + REST : -1;
    const watch = this.watchOf(s.wave);
    this.emit({ e: 'wave', n: s.wave });
    if (watch !== s.watch) {
      s.watch = watch;
      this.emit({ e: 'watch', n: watch });
      if (watch === 3 && this.level.wind && s.mode === 'vigil') {
        s.posts.forEach((p, i) => {
          if (p.lit) this.snuff(i, 'wind');
        });
        this.emit({ e: 'wind' });
      }
    }
  }

  /** Where drowned men climb out: the road's first meeting with water, else a third of the way. */
  private fords: number[] = [];
  private ford(road: number): number {
    if (this.fords[road] === undefined) {
      const p = this.paths[road]!, rivers = (this.level.scenery.water ?? []).filter((w) => !w.pond).map((w) => ({ w: w.w, p: buildPath(w.pts) }));
      let at = p.len * 0.33;
      search: for (let i = Math.floor(p.xs.length * 0.12); i < p.xs.length * 0.7; i += 2) for (const r of rivers) if (nearestOn(r.p, p.xs[i]!, p.ys[i]!).away < r.w + 1.6) {
        at = i * p.step;
        break search;
      }
      this.fords[road] = at;
    }
    return this.fords[road]!;
  }

  /** Which of the five watches wave `n` (from 1) belongs to. */
  watchOf(n: number): number {
    const w = this.s.watches;
    if (!w.length) return n <= 0 ? 0 : ((n - 1) % 5) + 1;
    let sum = 0;
    for (let i = 0; i < 5; i++) {
      sum += w[i]!;
      if (n <= sum) return n <= 0 ? 0 : i + 1;
    }
    return 5;
  }

  /** The hour for the sky, 0 (sunset) to 6 (sunrise). */
  hour(): number {
    const s = this.s;
    if (s.over === 'won') return 6;
    if (s.sun > 0) return lerp(5, 6, s.sun);
    if (s.mode === 'endless') return s.wave === 0 ? 0.5 : 2.2 + 1.9 * (0.5 - 0.5 * Math.cos(Math.min(s.wave, 60) * 0.35 + 0.4));
    if (s.wave === 0) return 0.25;
    if (s.dawn >= 0) return lerp(4.6, 5, 1 - s.dawn / s.dawnOf);
    const total = s.waves.length, k = s.nextT > 0 ? 1 - s.nextT / s.nextOf : 0;
    return lerp(0.55, 4.6, Math.min(1, (s.wave - 1 + k) / total));
  }

  step(): void {
    const s = this.s;
    if (s.over) return;
    s.tick++;
    s.t += DT;
    if (s.nextT > 0 && s.wave > 0) {
      s.nextT -= DT;
      if (s.nextT <= 0) this.startWave();
    }
    while (s.spawns.length && s.spawns[0]!.at <= s.t) {
      const g = s.spawns.shift()!, e = makeEnemy(this, g.e, g.p, g.d);
      if (g.e === 'drowned') {
        e.n = 1;
        e.hide = true;
      }
    }
    for (const k of s.powers) if (s.cds[k] > 0) s.cds[k] = Math.max(0, s.cds[k] - DT);
    if (s.moon > 0) s.moon -= DT;
    if (s.feast > 0) s.feast -= DT;
    if (s.mods.relight > 0) s.posts.forEach((p, i) => {
      if (!p.lit && p.used && p.re > 0 && (p.re -= DT) <= 0) this.kindle(i, 'wick');
    });
    this.relight();
    stepPowers(this, DT);
    stepWorks(this, DT);
    stepShots(this, DT);
    stepMen(this, DT);
    stepFoes(this, DT);
    if (s.enemies.some((e) => e.dead)) {
      for (const e of s.enemies) if (e.dead) this.map.delete(e.id);
      s.enemies = s.enemies.filter((e) => !e.dead);
    }
    if ((s.over as string) !== '') return;
    if (s.wave >= s.waves.length && s.spawns.length === 0) {
      if (s.enemies.length === 0) return this.finish('won');
      if (s.dawn < 0) {
        s.dawn = s.dawnOf = s.enemies.some((e) => ENEMIES[e.k].boss) ? 95 : 42;
        this.emit({ e: 'dawn' });
      } else if (s.dawn > 0) {
        s.dawn = Math.max(0, s.dawn - DT);
        if (s.dawn === 0) this.emit({ e: 'sun' });
      } else s.sun = Math.min(1, s.sun + DT / 7);
    }
    // A clean moment to come back to: right before the next wave.
    if (this.keep && s.tick % 30 === 0 && s.wave > 0 && this.history[this.history.length - 1]?.wave !== s.wave && s.nextT > 0 && s.nextT < 3) this.save();
  }

  finish(over: 'won' | 'lost'): void {
    this.s.over = over;
    this.emit({ e: 'end', k: over });
  }

  /** Three lanterns for a clean night, one for a narrow one. */
  stars(): number {
    const s = this.s;
    if (s.over !== 'won') return 0;
    const k = s.lives / s.maxLives;
    return k >= 0.9 ? 3 : k >= 0.4 ? 2 : 1;
  }

  // Going back --------------------------------------------------------------

  save(): void {
    if (!this.keep) return;
    this.history.push({ wave: this.s.wave, t: this.s.t, lives: this.s.lives, gold: this.s.gold, json: JSON.stringify(this.s) });
    if (this.history.length > 40) this.history.splice(1, 1);
  }
  /** Return to a kept moment. Later ones are forgotten. */
  rewind(i: number): boolean {
    const h = this.history[i];
    if (!h) return false;
    const n = this.s.rewinds + 1;
    this.s = JSON.parse(h.json) as State;
    this.s.rewinds = n;
    this.history.length = i + 1;
    this.ev.length = 0;
    this.reindex();
    this.relight();
    return true;
  }

  /** What the next wave holds: per road, kind and number. */
  peek(ahead = 0): { p: number; e: Wave['groups'][number]['e']; n: number }[] {
    const w = this.s.waves[this.s.wave + ahead], out: { p: number; e: Wave['groups'][number]['e']; n: number }[] = [];
    for (const g of w?.groups ?? []) {
      const o = out.find((q) => q.p === g.p && q.e === g.e);
      if (o) o.n += g.n;
      else out.push({ p: g.p, e: g.e, n: g.n });
    }
    return out;
  }
}

export { HEROES, inReach, POWERS, rand, shoot };
