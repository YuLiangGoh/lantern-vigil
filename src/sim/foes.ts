import { clamp, dist2, lerp } from '../core/math.ts';
import { rand, randRange } from '../core/rng.ts';
import { ENEMIES } from '../data/enemies.ts';
import type { EnemyId } from '../data/types.ts';
import { burnBy, BY, down, hurt, kill, reveal, shoot, strike } from './combat.ts';
import { spotAt, type Spot } from './path.ts';
import type { Sim } from './sim.ts';
import type { Enemy } from './types.ts';

const at: Spot = { x: 0, y: 0, dx: 1, dy: 0 };

export const makeEnemy = (S: Sim, k: EnemyId, road: number, d: number, made = false): Enemy => {
  const s = S.s, def = ENEMIES[k], hp = Math.round(def.hp * s.mods.enemyHp * S.hpScale * (def.boss && s.mode === 'endless' ? Math.min(1, 0.12 + s.wave * 0.028) : 1));
  const wide = Math.max(0, 0.78 - def.r * 0.75);
  const e: Enemy = {
    id: S.newId(), k, road, d, lane: def.big || k === 'centipede' || k === 'segment' ? 0 : randRange(s, -wide, wide), x: 0, y: 0, px: 0, py: 0, face: 0, hp, max: hp, st: 'walk',
    atk: def.rate * 0.6, foe: 0, slow: 0, slowT: 0, stun: 0, burn: 0, burnT: 0, burnBy: 0, fear: 0, shred: 0, shredT: 0, mark: 0, lit: false,
    hide: k === 'shade' || k === 'skin', seen: false, s1: 0, s2: 0, n: 0, age: 0, link: 0, made, speed: randRange(s, 0.96, 1.04), dead: false,
  };
  e.s1 = { witch: 3, bride: 3.5, wraith: 5, ninehead: 5, kui: 5, boarking: 7, foxqueen: 8, taotie: 6, nian: 10 }[k as string] ?? 0;
  e.s2 = { foxqueen: 5, taotie: 11 }[k as string] ?? 0;
  if (k === 'centipede' || k === 'segment') e.speed = 1;
  place(S, e);
  e.px = e.x;
  e.py = e.y;
  s.enemies.push(e);
  S.index(e);
  S.emit({ e: 'spawn', id: e.id, k, x: e.x, y: e.y });
  if (k === 'centipede' && !made) {
    let prev = e;
    for (let i = 1; i <= 7; i++) {
      const g = makeEnemy(S, 'segment', road, d - i * 0.72, true);
      g.link = prev.id;
      prev = g;
    }
  }
  return e;
};

const place = (S: Sim, e: Enemy): void => {
  spotAt(S.paths[e.road]!, e.d, e.lane, at);
  // Before the road starts, line up beyond its first point.
  const back = Math.min(0, e.d);
  e.x = at.x + at.dx * back;
  e.y = at.y + at.dy * back;
  e.face = Math.atan2(at.dy, at.dx);
};

const near = (S: Sim, x: number, y: number, r: number, f: (o: Enemy) => void): void => {
  for (const o of S.s.enemies) if (!o.dead && dist2(o.x, o.y, x, y) < r * r) f(o);
};

/** Big ones hit everybody in front of them. */
const swing = (S: Sim, e: Enemy, dmg: number): void => {
  const def = ENEMIES[e.k];
  if (def.big) {
    const r = def.r + 0.95;
    for (const m of S.fighters()) if (m.st !== 'down' && dist2(m.x, m.y, e.x, e.y) < r * r) strike(S, m, dmg, e);
    S.emit({ e: 'quake', x: e.x, y: e.y, r: def.r + 0.5, k: 'swing' });
  } else {
    const m = S.man(e.foe);
    if (m) strike(S, m, dmg, e);
  }
};

const nearestTower = (S: Sim, e: Enemy, r: number): number => {
  let best = r * r, id = 0;
  for (const t of S.s.towers) {
    if (t.off > 0) continue;
    const q = dist2(t.x, t.y, e.x, e.y);
    if (q < best) {
      best = q;
      id = t.id;
    }
  }
  return id;
};

const skills = (S: Sim, e: Enemy, dt: number): void => {
  const s = S.s;
  switch (e.k) {
    case 'witch':
      if ((e.s1 -= dt) <= 0) {
        e.s1 = 6;
        let any = false;
        near(S, e.x, e.y, 3.2, (o) => {
          if (o.hp < o.max * 0.97) {
            o.hp = Math.min(o.max, o.hp + Math.min(150 * s.mods.enemyHp, o.max * 0.17));
            S.emit({ e: 'heal', id: o.id, x: o.x, y: o.y });
            any = true;
          }
        });
        if (any) S.emit({ e: 'cast', id: e.id, k: 'witch', x: e.x, y: e.y });
        else e.s1 = 1;
      }
      break;
    case 'bride':
      if ((e.s1 -= dt) <= 0) {
        e.s1 = 7.5;
        for (let i = 0; i < 2; i++) makeEnemy(S, 'paperman', e.road, Math.max(0, e.d - 0.5 + i * 0.9), true);
        S.emit({ e: 'summon', id: e.id, k: 'paperman', x: e.x, y: e.y });
      }
      break;
    case 'drowned':
      if (!e.lit && e.hp < e.max) e.hp = Math.min(e.max, e.hp + e.max * 0.04 * dt);
      break;
    case 'wraith':
      if ((e.s1 -= dt) <= 0) {
        const id = nearestTower(S, e, 5);
        e.s1 = id ? 9 : 0.5;
        if (id) {
          const t = S.tower(id)!;
          t.off = 3.2;
          S.emit({ e: 'freeze', k: 'ice', id, x: t.x, y: t.y, tx: e.x, ty: e.y });
        }
      }
      break;
    case 'ninehead':
      if ((e.s1 -= dt) <= 0) {
        e.s1 = 8;
        S.emit({ e: 'roar', id: e.id, k: e.k, x: e.x, y: e.y, r: 3.2 });
        for (const m of S.fighters()) if (dist2(m.x, m.y, e.x, e.y) < 10.3) m.stun = Math.max(m.stun, 1.8);
      }
      break;
    case 'kui':
      if ((e.s1 -= dt) <= 0) {
        e.s1 = 7;
        S.emit({ e: 'quake', id: e.id, k: 'stomp', x: e.x, y: e.y, r: 3 });
        for (const m of S.fighters()) if (dist2(m.x, m.y, e.x, e.y) < 7.3) {
          strike(S, m, 45, e);
          m.stun = Math.max(m.stun, 1.5);
        }
        for (const t of s.towers) if (dist2(t.x, t.y, e.x, e.y) < 10.2) {
          t.off = Math.max(t.off, 2.2);
          S.emit({ e: 'freeze', k: 'shock', id: t.id, x: t.x, y: t.y });
        }
      }
      break;
    case 'lion':
      if (e.n === 0 && e.hp < e.max * 0.5) {
        e.n = 1;
        S.emit({ e: 'crack', id: e.id, x: e.x, y: e.y });
      }
      break;
    case 'boarking':
      if (e.n === 0 && e.hp < e.max * 0.5) {
        e.n = 1;
        for (let i = 0; i < 4; i++) makeEnemy(S, 'boar', e.road, Math.max(0, e.d - 1.2 - i * 0.8), true);
        S.emit({ e: 'roar', id: e.id, k: e.k, x: e.x, y: e.y, r: 3 });
      }
      if (e.s2 > 0) {
        e.s2 -= dt;
        for (const m of S.fighters()) if (m.st !== 'down' && m.stun <= 0 && dist2(m.x, m.y, e.x, e.y) < 2.2) {
          strike(S, m, 45, e);
          m.stun = 1.2;
          m.foe = 0;
        }
      } else if ((e.s1 -= dt) <= 0) {
        e.s1 = 11;
        e.s2 = 2.1;
        e.foe = 0;
        S.emit({ e: 'charge', id: e.id, k: e.k, x: e.x, y: e.y });
      }
      break;
    case 'foxqueen':
      if (e.made) break;
      if ((e.s1 -= dt) <= 0) {
        e.s1 = 13;
        const mine = s.enemies.filter((o) => o.k === 'foxqueen' && !o.dead);
        const twins = [e];
        for (let i = mine.length; i < 4 && twins.length < 3; i++) {
          const o = makeEnemy(S, 'foxqueen', e.road, e.d, true);
          o.max = Math.round(e.max * 0.09);
          o.hp = o.max;
          twins.push(o);
        }
        // Shuffle who stands where.
        const base = e.d, slots = [0, 1.7, -1.7];
        const off = Math.floor(rand(s) * twins.length);
        twins.forEach((o, i) => {
          o.d = clamp(base + slots[(i + off) % 3]!, 0.5, S.paths[o.road]!.len - 2);
          o.foe = 0;
          o.lane = [0, 0.5, -0.5][(i + off) % 3]!;
        });
        S.emit({ e: 'summon', id: e.id, k: 'fox', x: e.x, y: e.y });
      }
      if ((e.s2 -= dt) <= 0) {
        e.s2 = 9;
        s.posts.forEach((p, i) => {
          if (p.lit && dist2(p.x, p.y, e.x, e.y) < 34) S.snuff(i, 'foxfire');
        });
      }
      break;
    case 'taotie':
      if ((e.s1 -= dt) <= 0) {
        let who = 0, best = 8;
        for (const m of S.fighters()) {
          const q = dist2(m.x, m.y, e.x, e.y);
          if (m.st !== 'down' && q < best) {
            best = q;
            who = m.id;
          }
        }
        e.s1 = who ? 8 : 0.6;
        const m = S.man(who);
        if (m) {
          S.emit({ e: 'leap', id: e.id, k: 'devour', x: m.x, y: m.y });
          if (m.k === 'hero') strike(S, m, 170, e);
          else down(S, m, e);
          e.hp = Math.min(e.max, e.hp + e.max * 0.03);
        }
      }
      if ((e.s2 -= dt) <= 0) {
        const id = nearestTower(S, e, 5);
        e.s2 = id ? 16 : 0.6;
        const t = S.tower(id);
        if (t) {
          t.off = 6;
          S.emit({ e: 'freeze', k: 'swallow', id, x: t.x, y: t.y, tx: e.x, ty: e.y });
        }
      }
      break;
    case 'nian': {
      if (e.n === 0 && e.hp < e.max * 0.62) {
        e.n = 1;
        leap(S, e, 6.5);
      } else if (e.n === 1 && e.hp < e.max * 0.32) {
        e.n = 2;
        e.s1 = Math.min(e.s1, 1.5);
        leap(S, e, 4);
      }
      if ((e.s1 -= dt) <= 0) {
        e.s1 = e.n === 2 ? 10 : 15;
        S.emit({ e: 'roar', id: e.id, k: e.k, x: e.x, y: e.y, r: 6 });
        s.posts.forEach((p, i) => {
          if (p.lit) S.snuff(i, 'roar');
        });
        for (const m of S.fighters()) if (dist2(m.x, m.y, e.x, e.y) < 30) m.stun = Math.max(m.stun, 1.8);
      }
      break;
    }
    default:
  }
};

const leap = (S: Sim, e: Enemy, far: number): void => {
  const from = { x: e.x, y: e.y };
  e.d = Math.min(S.paths[e.road]!.len - 3, e.d + far);
  e.foe = 0;
  place(S, e);
  S.emit({ e: 'leap', id: e.id, k: e.k, x: from.x, y: from.y, tx: e.x, ty: e.y });
  for (const m of S.fighters()) if (dist2(m.x, m.y, e.x, e.y) < 6) {
    strike(S, m, 90, e);
    m.stun = Math.max(m.stun, 1.2);
  }
};

/** Walking speed right now, in units a second. */
export const pace = (S: Sim, e: Enemy): number => {
  const def = ENEMIES[e.k];
  let v = def.speed * e.speed * S.s.mods.enemySpeed;
  if (e.slowT > 0) v *= 1 - e.slow;
  if (S.s.moon > 0) v *= 0.85;
  if (e.k === 'lion' && e.n > 0) v *= 1.6;
  if (e.k === 'wolf') v *= 1 + 0.07 * Math.min(3, e.n);
  if (e.k === 'nian' && e.n === 2) v *= 1.45;
  if (e.k === 'boarking' && e.s2 > 0) v *= 3.3;
  if (e.k !== 'drummer' && S.drummed(e)) v *= 1.32;
  return v;
};
/** Hoppers move in bursts: the share of the cycle spent in the air, and its length. */
export const HOP: Partial<Record<EnemyId, { air: number; cycle: number }>> = {
  jiangshi: { air: 0.5, cycle: 0.95 },
  toad: { air: 0.42, cycle: 1.5 },
  kui: { air: 0.4, cycle: 1.6 },
};

export const stepFoes = (S: Sim, dt: number): void => {
  const s = S.s;
  // Count companions once a tick, for the ones that care.
  for (const e of s.enemies) if (e.k === 'wolf' || e.k === 'ghost') {
    e.n = 0;
    const r = e.k === 'wolf' ? 6.3 : 3.2;
    for (const o of s.enemies) if (o !== e && o.k === e.k && !o.dead && dist2(o.x, o.y, e.x, e.y) < r) e.n++;
  }
  for (const e of [...s.enemies]) {
    if (e.dead) continue;
    e.px = e.x;
    e.py = e.y;
    e.age += dt;
    const def = ENEMIES[e.k];
    e.lit = S.isLit(e.x, e.y);
    if (e.slowT > 0) e.slowT -= dt;
    else e.slow = 0;
    if (e.shredT > 0) e.shredT -= dt;
    else e.shred = 0;
    if (e.mark > 0) {
      e.mark -= dt;
      e.lit = true;
    }
    if (e.burnT > 0) {
      e.burnT -= dt;
      hurt(S, e, e.burn * dt, 'fire', e.burnBy);
      if (e.dead) continue;
    }
    if (s.sun > 0.25) {
      hurt(S, e, e.max * (def.boss ? 0.013 : 0.075) * dt * s.sun, 'true', BY.sun);
      if (e.dead) continue;
      if (rand(s) < dt * 2) burnBy(e, 1, 0.6, BY.sun);
    }
    if (e.k === 'shade') e.hide = !e.lit && e.foe === 0;
    else if (e.k === 'skin') {
      if (!e.seen && (e.lit || e.foe !== 0)) reveal(S, e);
      e.hide = !e.seen;
    } else if (e.k === 'drowned') e.hide = e.age < 0.9 && e.n === 1;
    if (e.stun > 0) {
      e.stun -= dt;
      if (e.k === 'moth' && e.st === 'cast') e.st = 'walk';
      continue;
    }
    if (e.fear > 0) {
      e.fear -= dt;
      e.foe = 0;
      e.st = 'walk';
      e.d = Math.max(0, e.d - pace(S, e) * 1.25 * dt);
      place(S, e);
      e.face += Math.PI;
      continue;
    }
    skills(S, e, dt);
    if (e.dead) continue;

    // Is somebody holding it?
    if (e.foe) {
      const m = S.man(e.foe);
      if (!m || m.dead || m.st === 'down' || m.foe !== e.id || dist2(m.x, m.y, e.x, e.y) > (def.r + 1.9) ** 2) e.foe = 0;
    }
    if (!e.foe && !def.fly && !def.free && !(e.k === 'boarking' && e.s2 > 0)) {
      for (const m of S.fighters()) if (m.foe === e.id && m.st !== 'down' && m.stun <= 0 && dist2(m.x, m.y, e.x, e.y) < (def.r + 1.15) ** 2) {
        e.foe = m.id;
        break;
      }
    }
    if (e.foe) {
      const m = S.man(e.foe)!;
      e.st = 'fight';
      e.face = Math.atan2(m.y - e.y, m.x - e.x);
      e.atk -= dt * (S.drummed(e) ? 1.2 : 1);
      if (e.atk <= 0) {
        e.atk = def.rate;
        let k = 1;
        if (e.k === 'boar' && e.n > 2.4) {
          k = 3;
          S.emit({ e: 'charge', id: e.id, k: e.k, x: e.x, y: e.y });
        }
        if (e.k === 'boar') e.n = 0;
        if (e.k === 'wolf') k = 1 + 0.12 * Math.min(3, e.n);
        if (e.made && e.k === 'foxqueen') k = 0.35;
        swing(S, e, randRange(s, def.dmg[0], def.dmg[1]) * k);
        S.emit({ e: 'pop', id: e.id, k: 'bite' });
      }
      continue;
    }
    // Throw something on the way past.
    if (def.reach) {
      e.atk -= dt;
      if (e.atk <= 0) {
        let who = null, best = def.reach * def.reach;
        for (const m of S.fighters()) {
          const q = dist2(m.x, m.y, e.x, e.y);
          if (m.st !== 'down' && q < best) {
            best = q;
            who = m;
          }
        }
        if (who) {
          e.atk = def.rate * 1.3;
          shoot(S, e.k === 'wraith' ? 'ice' : 'hex', e.x, e.y, who, { dmg: randRange(s, def.dmg[0], def.dmg[1]), type: 'magic', by: 0, h: 1.1 });
          S.emit({ e: 'pop', id: e.id, k: 'throw' });
        } else e.atk = 0.2;
      }
    }
    if (e.k === 'moth') {
      moth(S, e, dt);
      continue;
    }
    e.st = 'walk';
    if (e.k === 'boar') e.n += dt;
    const hop = HOP[e.k];
    let v = pace(S, e);
    if (hop) v *= (e.age % hop.cycle) / hop.cycle < hop.air ? 1 / hop.air : 0;
    e.d += v * dt;
    if (e.link) {
      const a = S.enemy(e.link);
      if (a && !a.dead) e.d = Math.min(e.d, a.d - 0.72);
      else e.link = 0;
    }
    place(S, e);
    if (e.d >= S.paths[e.road]!.len) leak(S, e);
  }
};

/** Lamp moths leave the road for a moment to smother a post. `n` is the post, `s2` how far they have flown to it. */
const moth = (S: Sim, e: Enemy, dt: number): void => {
  const s = S.s;
  if (e.st === 'cast') {
    const p = s.posts[e.n]!;
    if (!p.lit) e.st = 'walk';
    else {
      e.s2 = Math.min(1, e.s2 + dt * 1.8);
      e.s1 += dt;
      if (e.s1 > 1.5) {
        S.snuff(e.n, 'moth');
        e.st = 'walk';
      }
    }
  } else {
    e.s2 = Math.max(0, e.s2 - dt * 1.4);
    e.d += pace(S, e) * dt * (1 - e.s2 * 0.7);
    if (e.s2 <= 0) s.posts.forEach((p, i) => {
      if (e.st !== 'cast' && p.lit && dist2(p.x, p.y, e.x, e.y) < 6.8) {
        e.st = 'cast';
        e.n = i;
        e.s1 = 0;
      }
    });
  }
  place(S, e);
  if (e.s2 > 0) {
    const p = s.posts[e.n]!, k = e.s2 * e.s2 * (3 - 2 * e.s2);
    e.x = lerp(e.x, p.x, k);
    e.y = lerp(e.y, p.y + 0.15, k);
  }
  if (e.d >= S.paths[e.road]!.len) leak(S, e);
};

const leak = (S: Sim, e: Enemy): void => {
  const s = S.s, def = ENEMIES[e.k];
  e.dead = true;
  const cost = e.made && e.k === 'foxqueen' ? 2 : def.lives;
  s.lives = Math.max(0, s.lives - cost);
  s.tally.leaks += cost;
  s.tally.leakedBy[e.k] = (s.tally.leakedBy[e.k] ?? 0) + 1;
  if (e.k === 'toad') s.gold = Math.max(0, s.gold - 40);
  S.emit({ e: 'leak', id: e.id, k: e.k, n: cost, x: e.x, y: e.y });
  if (s.lives <= 0 && !s.over) S.finish('lost');
};

export { kill };
