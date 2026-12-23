import { dist2 } from '../core/math.ts';
import { rand, randRange } from '../core/rng.ts';
import { ENEMIES } from '../data/enemies.ts';
import { HERO_MAX, HERO_XP, HEROES } from '../data/heroes.ts';
import type { DmgType } from '../data/towers.ts';
import type { Sim } from './sim.ts';
import type { Aim, Enemy, Man, Shot, ShotKind } from './types.ts';

/** Who did it, when it wasn't a tower (towers use their id). */
export const BY = { hero: -1, power: -2, men: -3, sun: -4, light: -5 } as const;

export const armorOf = (e: Enemy): number => {
  const d = ENEMIES[e.k];
  let a = d.armor;
  if (e.k === 'lion' && e.n > 0) a = 0.3;
  if (e.k === 'ghost') a = Math.min(0.85, a + 0.08 * Math.min(3, e.n));
  return a * (1 - e.shred);
};
export const resistOf = (e: Enemy): number => ENEMIES[e.k].resist * (1 - e.shred);

export const hurt = (S: Sim, e: Enemy, n: number, type: DmgType, by: number, pierce = 0): number => {
  if (e.dead || n <= 0) return 0;
  const def = ENEMIES[e.k], m = S.s.mods;
  let k = 1 + (e.lit ? m.litBonus : 0) + (e.mark > 0 ? 0.12 : 0);
  if (type === 'phys') k *= 1 - armorOf(e) * (1 - pierce);
  else if (type === 'blast') k *= 1 - armorOf(e) * 0.45;
  else if (type === 'magic') k *= 1 - resistOf(e) * (1 - pierce);
  else if (type === 'fire') k *= 1 - resistOf(e) * 0.4;
  if (def.tinder && (type === 'blast' || type === 'fire')) k *= def.tinder;
  const dealt = Math.min(e.hp, n * k);
  e.hp -= dealt;
  const t = by > 0 ? S.tower(by) : undefined, y = S.s.tally;
  if (t) t.dealt += dealt;
  else if (by === BY.hero) y.hero += dealt;
  else if (by === BY.power) y.powers += dealt;
  else if (by === BY.men) y.men += dealt;
  else if (by === BY.light) y.light += dealt;
  if (e.k === 'skin' && !e.seen) reveal(S, e);
  if (e.hp <= 0.01) kill(S, e, by, type);
  return dealt;
};

export const reveal = (S: Sim, e: Enemy): void => {
  if (e.seen) return;
  e.seen = true;
  e.hide = false;
  if (e.k === 'skin') S.emit({ e: 'reveal', id: e.id, x: e.x, y: e.y });
};

export const kill = (S: Sim, e: Enemy, by: number, how: string): void => {
  if (e.dead) return;
  e.dead = true;
  const s = S.s, def = ENEMIES[e.k];
  s.tally.kills++;
  s.tally.killed[e.k] = (s.tally.killed[e.k] ?? 0) + 1;
  if (by === BY.sun) s.tally.sunburnt++;
  const t = by > 0 ? S.tower(by) : undefined;
  if (t) t.kills++;
  const gold = e.made && e.k !== 'segment' ? Math.min(1, def.bounty) : Math.round(def.bounty * s.mods.bounty);
  if (gold > 0) S.pay(gold, e.x, e.y);
  S.emit({ e: 'die', id: e.id, k: e.k, x: e.x, y: e.y, n: how === 'fire' || how === 'blast' || by === BY.sun ? 1 : how === 'magic' ? 2 : how === 'seal' ? 3 : 0, r: def.r });
  const h = s.hero;
  if (h && !e.made) {
    const near = by === BY.hero || (h.st !== 'down' && dist2(h.x, h.y, e.x, e.y) < 30);
    giveXp(S, def.bounty * (near ? 1 : 0.35));
  }
  if (e.k === 'foxqueen' && !e.made) for (const o of s.enemies) if (o.k === 'foxqueen' && o.made && !o.dead) kill(S, o, by, 'magic');
};

export const giveXp = (S: Sim, n: number): void => {
  const h = S.s.hero;
  if (!h || h.lv >= HERO_MAX) return;
  // Later nights have more to kill, so each one teaches a little less.
  h.xp += n / (1.5 + 0.33 * (S.level.num - 1));
  while (h.lv < HERO_MAX && h.xp >= HERO_XP[h.lv - 1]!) {
    h.lv++;
    const d = HEROES[h.hero], old = h.max;
    h.max = (d.hp[0] + d.hp[1] * (h.lv - 1)) * S.s.mods.heroHp;
    h.hp = Math.min(h.max, h.hp + (h.max - old) + h.max * 0.25);
    S.emit({ e: 'herolv', n: h.lv, x: h.x, y: h.y });
  }
};

/** Damage to one of ours. */
export const strike = (S: Sim, m: Man, n: number, by?: Enemy): void => {
  if (m.dead || m.st === 'down') return;
  if (m.dodge > 0 && by && rand(S.s) < m.dodge) {
    S.emit({ e: 'strike', id: m.id, n: 0, x: m.x, y: m.y });
    return;
  }
  let d = n * S.s.mods.enemyDmg * (1 - Math.min(0.85, m.armor + (S.s.feast > 0 ? 0.2 : 0)));
  const h = m.k === 'hero' ? S.s.hero : null;
  if (h && h.shield > 0) {
    const a = Math.min(h.shield, d);
    h.shield -= a;
    d -= a;
  }
  m.hp -= d;
  m.calm = 0;
  S.emit({ e: 'strike', id: m.id, n: d, x: m.x, y: m.y });
  if (by && m.k === 'clay' || by && m.k === 'general') {
    const t = S.tower(m.owner), back = t ? S.skillB(t, 0) : 0;
    if (back > 0) hurt(S, by!, n * back / 100, 'phys', t!.id, 0.3);
  }
  if (m.hp > 0) return;
  if (S.s.mods.menStand > 0 && m.owner > 0 && m.stand === 0) {
    m.hp = 1;
    m.stand = 1;
    return;
  }
  if (m.stand > 0 && m.stand < 2) return;
  down(S, m, by);
};

export const down = (S: Sim, m: Man, by?: Enemy): void => {
  m.hp = 0;
  m.st = 'down';
  m.foe = 0;
  m.backT = m.back;
  m.stand = 0;
  if (m.k === 'hero') S.emit({ e: 'herodown', x: m.x, y: m.y });
  else {
    S.s.tally.menLost++;
    S.emit({ e: 'mandown', id: m.id, k: m.k, x: m.x, y: m.y });
  }
  if (m.life > 0 || m.back <= 0) m.dead = m.k !== 'hero';
  if (by?.k === 'jiangshi') {
    const heal = by.max * 0.35;
    by.hp = Math.min(by.max, by.hp + heal);
    S.emit({ e: 'heal', x: by.x, y: by.y, id: by.id });
  }
};

export interface Seek {
  air: boolean;
  ground: boolean;
}

export const inReach = (S: Sim, x: number, y: number, r: number, o: Seek, seen = true): Enemy[] => {
  const out: Enemy[] = [];
  for (const e of S.s.enemies) {
    if (e.dead || (seen && e.hide)) continue;
    const d = ENEMIES[e.k];
    if (d.fly ? !o.air : !o.ground) continue;
    const q = r + d.r * 0.6;
    if (dist2(x, y, e.x, e.y) <= q * q) out.push(e);
  }
  return out;
};

/** Road left before the gate. */
export const left = (S: Sim, e: Enemy): number => S.paths[e.road]!.len - e.d;

export const choose = (S: Sim, list: Enemy[], aim: Aim, x: number, y: number): Enemy | undefined => {
  let best: Enemy | undefined, score = -Infinity;
  for (const e of list) {
    const v = aim === 'first' ? -left(S, e) : aim === 'last' ? left(S, e) : aim === 'strong' ? e.hp : aim === 'weak' ? -e.hp : -dist2(x, y, e.x, e.y);
    if (v > score) {
      score = v;
      best = e;
    }
  }
  return best;
};

/** Hurt everything on a disc, less toward the rim. */
export const blast = (S: Sim, x: number, y: number, r: number, n: number, type: DmgType, by: number, air = false, after?: (e: Enemy) => void): number => {
  let hits = 0;
  for (const e of S.s.enemies) {
    if (e.dead) continue;
    const d = ENEMIES[e.k];
    if (d.fly && !air) continue;
    const q = r + d.r * 0.7, a = dist2(x, y, e.x, e.y);
    if (a > q * q) continue;
    const edge = Math.sqrt(a) / q;
    hurt(S, e, n * (1 - 0.45 * edge * edge), type, by);
    hits++;
    if (!e.dead) after?.(e);
  }
  return hits;
};

export const slowBy = (e: Enemy, k: number, t: number): void => {
  if (e.k === 'jiangshi') return;
  if (ENEMIES[e.k].boss) k *= 0.5;
  if (k >= e.slow || e.slowT <= 0) {
    e.slow = k;
    e.slowT = Math.max(e.slowT, t);
  }
};
export const stunBy = (S: Sim, e: Enemy, t: number): void => {
  const d = ENEMIES[e.k];
  if (d.boss) t *= 0.3;
  else if (d.big) t *= 0.7;
  if (t > e.stun) e.stun = t;
  if (e.k === 'taotie' || e.k === 'nian') e.s1 += t;
  void S;
};
export const burnBy = (e: Enemy, dps: number, t: number, by: number): void => {
  if (dps >= e.burn || e.burnT <= 0) {
    e.burn = dps;
    e.burnBy = by;
  }
  e.burnT = Math.max(e.burnT, t);
};

const SPEED: Record<ShotKind, number> = {
  arrow: 17, bolt: 24, moon: 34, sun: 26, charm: 11, seal: 0, cracker: 0, rocket: 0, crow: 6.5, sky: 0, moth: 10, pill: 0, mooncake: 0, sword: 20, hex: 8, ice: 9, oil: 0,
};
/** Seconds in the air for lobbed things. */
const LOB: Partial<Record<ShotKind, number>> = { cracker: 1.05, rocket: 0.9, sky: 1.5, pill: 0.75, mooncake: 0.95, oil: 0.7, seal: 0.62 };

export interface ShotOpt {
  h?: number;
  dmg: number;
  type: DmgType;
  by: number;
  splash?: number;
  pierce?: number;
  burn?: number;
  a?: number;
  /** Extra delay, for volleys. */
  wait?: number;
  spread?: number;
}

/** Launch something at an enemy (or a fighter, for theirs). */
export const shoot = (S: Sim, k: ShotKind, x: number, y: number, to: { id: number; x: number; y: number }, o: ShotOpt): Shot => {
  const lob = LOB[k];
  let tx = to.x, ty = to.y;
  const e = S.enemy(to.id);
  const far = Math.sqrt(dist2(x, y, tx, ty));
  let dur = lob ?? Math.max(0.06, far / SPEED[k]);
  if (lob && k !== 'seal') dur = lob * (0.8 + 0.035 * far);
  if (lob && e) {
    // Lead the target.
    const p = S.ahead(e, dur + (o.wait ?? 0));
    tx = p.x;
    ty = p.y;
  }
  if (o.spread) {
    tx += randRange(S.s, -o.spread, o.spread);
    ty += randRange(S.s, -o.spread, o.spread);
  }
  const shot: Shot = {
    id: S.newId(), k, x0: x, y0: y, h0: o.h ?? 1, x, y, tx, ty, to: lob && k !== 'seal' ? 0 : to.id, t: -(o.wait ?? 0), dur, dmg: o.dmg, type: o.type,
    splash: o.splash ?? 0, by: o.by, pierce: o.pierce ?? 0, burn: o.burn ?? 0, a: o.a ?? 0, dead: false,
  };
  S.s.shots.push(shot);
  S.emit({ e: 'shoot', k, x, y, tx, ty, id: shot.id, n: o.by });
  return shot;
};

export const stepShots = (S: Sim, dt: number): void => {
  const s = S.s;
  for (const b of s.shots) {
    b.t += dt;
    if (b.t < 0) continue;
    if (b.to) {
      const e = S.enemy(b.to) ?? S.man(b.to);
      if (e && !e.dead) {
        b.tx = e.x;
        b.ty = e.y;
      } else b.to = 0;
    }
    const k = Math.min(1, b.t / b.dur);
    b.x = b.x0 + (b.tx - b.x0) * k;
    b.y = b.y0 + (b.ty - b.y0) * k;
    if (b.t >= b.dur) land(S, b);
  }
  if (s.shots.some((b) => b.dead)) s.shots = s.shots.filter((b) => !b.dead);
};

const land = (S: Sim, b: Shot): void => {
  b.dead = true;
  const s = S.s, m = s.mods, t = b.by > 0 ? S.tower(b.by) : undefined;
  if (b.k === 'hex' || b.k === 'ice') {
    const man = S.man(b.to);
    if (man) {
      strike(S, man, b.dmg);
      if (b.k === 'ice') man.stun = Math.max(man.stun, 0.8);
    }
    S.emit({ e: 'hit', k: b.k, x: b.tx, y: b.ty, r: 0.4 });
    return;
  }
  const e = S.enemy(b.to);
  if (b.splash > 0) {
    const air = b.k === 'rocket' || b.k === 'sky' || b.k === 'crow' || b.k === 'pill' || b.k === 'mooncake';
    blast(S, b.tx, b.ty, b.splash, b.dmg, b.type, b.by, air, (q) => {
      if (b.k === 'mooncake') slowBy(q, 0.35, 3);
      if (t && m.crackerStun > 0 && (b.k === 'cracker' || b.k === 'rocket') && rand(s) < m.crackerStun * (b.k === 'rocket' ? 0.4 : 1)) stunBy(S, q, 1);
      if (b.k === 'sky' && ENEMIES[q.k].fly) hurt(S, q, b.dmg * 0.5, b.type, b.by);
    });
    if (t && m.crackerLight > 0 && (b.k === 'cracker' || b.k === 'crow')) S.zone('glow', b.tx, b.ty, b.splash + 0.5, m.crackerLight, 0, b.by);
    if (b.k === 'sky' && b.a > 0) S.zone('fire', b.tx, b.ty, 1.15, 3, b.a, b.by);
    if (b.k === 'oil') S.zone('oil', b.tx, b.ty, 1.7, 5, b.a, b.by);
  } else if (e) {
    if (b.k === 'moon' && b.a > 0) e.mark = Math.max(e.mark, b.a);
    if (b.burn > 0) burnBy(e, b.burn, 3, b.by);
    if (b.k === 'charm' && m.shrineSlow > 0) slowBy(e, m.shrineSlow, 1);
    hurt(S, e, b.dmg, b.type, b.by, b.pierce);
  }
  S.emit({ e: 'hit', k: b.k, x: b.tx, y: b.ty, r: b.splash || 0.4, n: e ? 1 : 0 });
};
