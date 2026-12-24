import { dist2 } from '../core/math.ts';
import { rand, randRange } from '../core/rng.ts';
import { ENEMIES } from '../data/enemies.ts';
import { HEROES } from '../data/heroes.ts';
import { MASTERIES, TOWERS } from '../data/towers.ts';
import type { HeroId } from '../data/types.ts';
import { blast, burnBy, BY, choose, down, hurt, inReach, kill, shoot, slowBy, stunBy } from './combat.ts';
import type { Sim } from './sim.ts';
import type { Enemy, Hero, Man, ManKind, Tower } from './types.ts';

const blank = (S: Sim, k: ManKind, x: number, y: number): Man => ({
  id: S.newId(), k, owner: 0, slot: 0, x, y, px: x, py: y, face: Math.PI, hx: x, hy: y, hp: 1, max: 1, armor: 0, dodge: 0, lo: 1, hi: 2, rate: 1, reach: 0.95, speed: 3, st: 'idle', foe: 0, atk: 0,
  back: 10, backT: 0, life: 0, calm: 9, stun: 0, light: 0, s1: 0, s2: 0, stand: 0, dead: false,
});

/** Places round the rally flag, across the road first. */
const SLOTS = [[0, -0.62], [0, 0.62], [-0.6, 0], [0.75, 0.05]] as const;

export const setRally = (S: Sim, t: Tower, x: number, y: number): void => {
  t.rx = x;
  t.ry = y;
  const dir = S.flowAt(x, y);
  for (const m of S.s.men) if (m.owner === t.id) {
    const [a, b] = SLOTS[m.slot] ?? [0, 0];
    m.hx = x + dir.dx * a - dir.dy * b;
    m.hy = y + dir.dy * a + dir.dx * b;
    if (m.st !== 'down') m.foe = 0;
  }
};

/** Where fighters step out: on the side of their hall that faces the flag, `side` puts them next to each other. */
const doorstep = (t: Tower, side = 0): [number, number] => {
  const dx = t.rx - t.x, dy = t.ry - t.y, d = Math.hypot(dx, dy) || 1;
  return [t.x + (dx - dy * side) / d, t.y + (dy + dx * side) / d];
};

/** Bring a Guard Hall's fighters in line with its level, mastery and skills. */
export const muster = (S: Sim, t: Tower, fresh: boolean): void => {
  const s = S.s, m = s.mods, lvl = t.m ? MASTERIES[t.m] : TOWERS[t.k].levels[t.lv - 1]!;
  const men = lvl.men;
  if (!men) return;
  const kind: ManKind = t.m === 'monks' ? 'monk' : t.m === 'clay' ? 'clay' : (`guard${t.lv}` as ManKind);
  const general = t.m === 'clay' && t.sk[1] > 0;
  for (let i = 0; i < men.n + (general ? 1 : 0); i++) {
    let u = s.men.find((q) => q.owner === t.id && q.slot === i);
    if (!u) {
      u = blank(S, kind, ...doorstep(t, (i - 1) * 0.3));
      u.owner = t.id;
      u.slot = i;
      s.men.push(u);
      S.index(u);
    }
    const share = u.max > 1 ? u.hp / u.max : 1, isGen = i === 3;
    u.k = isGen ? 'general' : kind;
    u.max = Math.round((isGen ? MASTERIES.clay.skills[1].a[t.sk[1] - 1]! : men.hp) * m.menHp);
    u.hp = fresh ? u.max : Math.max(1, u.max * share);
    u.armor = Math.min(0.8, men.armor + m.menArmor + (t.m === 'clay' ? S.skillA(t, 0) / 100 : 0));
    u.dodge = men.dodge ?? 0;
    u.lo = lvl.dmg[0] * (isGen ? 1.7 : 1);
    u.hi = lvl.dmg[1] * (isGen ? 1.7 : 1);
    u.rate = lvl.rate * (isGen ? 1.15 : 1);
    u.reach = isGen ? 1.2 : 0.95;
    u.back = men.back * m.menBack * (isGen ? 1.8 : 1);
    u.speed = kind === 'clay' ? 2.5 : 3;
    if (u.st === 'down' && fresh) {
      u.st = 'idle';
      u.backT = 0;
    }
  }
  setRally(S, t, t.rx, t.ry);
};

export const summon = (S: Sim, k: 'militia' | 'warden', x: number, y: number, n: number, hp: number, lo: number, hi: number, life: number, armor: number): void => {
  const dir = S.flowAt(x, y);
  for (let i = 0; i < n; i++) {
    const side = (i - (n - 1) / 2) * 0.85;
    const u = blank(S, k, x - dir.dy * side, y + dir.dx * side);
    Object.assign(u, { hp, max: hp, lo, hi, life, armor, back: 0, light: k === 'militia' ? 2.1 : 0, slot: i, rate: k === 'warden' ? 1.1 : 1, speed: 3 });
    S.s.men.push(u);
    S.index(u);
    S.emit({ e: 'manback', id: u.id, k, x: u.x, y: u.y });
  }
};

export const makeHero = (S: Sim, id: HeroId, x: number, y: number): Hero => {
  const d = HEROES[id], hp = d.hp[0] * S.s.mods.heroHp;
  const h: Hero = {
    ...blank(S, 'hero', x, y), hero: id, lv: 1, xp: 0, ult: d.ult.cd * 0.45, tx: x, ty: y, going: false, dash: false, shield: 0, shieldT: 0,
    hp, max: hp, armor: d.armor, dodge: d.dodge ?? 0, rate: d.rate, reach: Math.min(1.2, d.reach), speed: d.speed, back: d.back, light: d.light ?? 0, s1: 3, s2: 5,
  };
  S.s.hero = h;
  S.index(h);
  return h;
};

const go = (m: Man, x: number, y: number, v: number, dt: number): boolean => {
  const dx = x - m.x, dy = y - m.y, d = Math.hypot(dx, dy);
  if (d < 1e-3) return true;
  m.face = Math.atan2(dy, dx);
  const step = v * dt;
  if (d <= step) {
    m.x = x;
    m.y = y;
    return true;
  }
  m.x += (dx / d) * step;
  m.y += (dy / d) * step;
  return false;
};

/** How far from the middle of a hall its walls end. */
const WALL = 1.15;

/** Straight there, or around their own hall when it stands in the way. True on arrival. */
const walk = (S: Sim, m: Man, x: number, y: number, v: number, dt: number): boolean => {
  const t = S.tower(m.owner);
  if (t && dist2(x, y, t.x, t.y) > WALL * WALL) {
    const dx = x - m.x, dy = y - m.y, cx = t.x - m.x, cy = t.y - m.y, dd = dx * dx + dy * dy, along = dx * cx + dy * cy, side = dx * cy - dy * cx;
    if (along > 0 && along < dd && side * side < WALL * WALL * dd) {
      // Along the line that just touches a circle around the hall.
      const a = Math.atan2(cy, cx) - (side < 0 ? -1 : 1) * Math.asin(Math.min(1, WALL / Math.hypot(cx, cy)));
      go(m, m.x + Math.cos(a) * 9, m.y + Math.sin(a) * 9, v, dt);
      return false;
    }
  }
  return go(m, x, y, v, dt);
};

const canHold = (e: Enemy): boolean => {
  const d = ENEMIES[e.k];
  return !e.dead && !d.fly && !d.free && e.fear <= 0 && (!e.hide || e.k === 'shade') && !(e.k === 'boarking' && e.s2 > 0) && e.d > 0.5;
};

const seekFoe = (S: Sim, m: Man, range: number): Enemy | undefined => {
  let best: Enemy | undefined, score = Infinity;
  for (const e of S.s.enemies) {
    if (!canHold(e)) continue;
    const q = dist2(e.x, e.y, m.hx, m.hy);
    if (q > range * range) continue;
    let on = 0;
    for (const o of S.fighters()) if (o !== m && o.foe === e.id && o.st !== 'down') on++;
    if (on >= (ENEMIES[e.k].big ? 5 : 3)) continue;
    // Free enemies first, then help out where someone is already fighting.
    const v = Math.sqrt(dist2(e.x, e.y, m.x, m.y)) + on * 6;
    if (v < score) {
      score = v;
      best = e;
    }
  }
  return best;
};

const power = (S: Sim, m: Man): number => randRange(S.s, m.lo, m.hi) * (S.s.feast > 0 ? 1.5 : 1);

const hit = (S: Sim, m: Man, e: Enemy): void => {
  const by = m.owner > 0 ? m.owner : m.life > 0 && m.k === 'militia' ? BY.power : BY.men;
  const dmg = power(S, m);
  S.emit({ e: 'pop', id: m.id, k: 'swing', x: e.x, y: e.y });
  if (m.k === 'general') blast(S, m.x, m.y, 1.5, dmg, 'phys', by);
  else hurt(S, e, dmg, 'phys', by);
};

const monkSkills = (S: Sim, m: Man, t: Tower, dt: number): void => {
  m.s1 -= dt;
  m.s2 -= dt;
  if (t.sk[0] > 0 && m.s1 <= 0 && m.st === 'fight') {
    m.s1 = 8;
    S.emit({ e: 'quake', k: 'palm', x: m.x, y: m.y, r: 1.4, id: m.id });
    blast(S, m.x, m.y, 1.4, S.skillA(t, 0), 'phys', t.id, false, (e) => stunBy(S, e, 1.2));
  }
  if (t.sk[1] > 0 && m.s2 <= 0 && m.hp < m.max * 0.5) {
    m.s2 = 10;
    m.hp = Math.min(m.max, m.hp + (m.max * S.skillA(t, 1)) / 100);
    S.emit({ e: 'heal', id: m.id, x: m.x, y: m.y });
  }
};

const heroDmg = (S: Sim, h: Hero): [number, number] => {
  const d = HEROES[h.hero], n = h.lv - 1, k = S.s.mods.heroDmg * (S.s.feast > 0 ? 1.5 : 1);
  return [(d.dmg[0] + d.dmg[2] * n) * k, (d.dmg[1] + d.dmg[3] * n) * k];
};

const heroHit = (S: Sim, h: Hero, e: Enemy): void => {
  const d = HEROES[h.hero], [lo, hi] = heroDmg(S, h);
  S.emit({ e: 'pop', id: h.id, k: 'swing', x: e.x, y: e.y });
  hurt(S, e, randRange(S.s, lo, hi), d.type === 'phys' ? 'phys' : d.type, BY.hero);
};

const heroShot = (S: Sim, h: Hero, e: Enemy): void => {
  const d = HEROES[h.hero], [lo, hi] = heroDmg(S, h), n = randRange(S.s, lo, hi);
  h.face = Math.atan2(e.y - h.y, e.x - h.x);
  S.emit({ e: 'pop', id: h.id, k: 'throw', x: e.x, y: e.y });
  if (h.hero === 'rabbit') shoot(S, 'pill', h.x, h.y, e, { dmg: n, type: 'magic', by: BY.hero, splash: d.splash ?? 0.8, h: 0.9 });
  else shoot(S, h.hero === 'bai' ? 'sword' : 'moth', h.x, h.y, e, { dmg: n, type: d.type, by: BY.hero, h: 1.2 });
};

const say = (S: Sim, h: Hero, i: 1 | 2, x = h.x, y = h.y, r = 2): void => S.emit({ e: 'cast', id: h.id, k: `${h.hero}${i}`, x, y, r });

const heroSkills = (S: Sim, h: Hero, dt: number): void => {
  const s = S.s, d = HEROES[h.hero], lv = h.lv, k = s.mods.heroDmg;
  h.s1 -= dt;
  h.s2 -= dt;
  if (h.shieldT > 0 && (h.shieldT -= dt) <= 0) h.shield = 0;
  if (h.st === 'down' || h.stun > 0) return;
  const close = (r: number): Enemy[] => inReach(S, h.x, h.y, r, { air: true, ground: true });
  const helpers = (r: number): Man[] => S.fighters().filter((m) => m.st !== 'down' && dist2(m.x, m.y, h.x, h.y) < r * r);
  const healAll = (r: number, share: number): boolean => {
    const list = helpers(r).filter((m) => m.hp < m.max * 0.82);
    if (list.length === 0) return false;
    for (const m of list) {
      m.hp = Math.min(m.max, m.hp + m.max * share);
      S.emit({ e: 'heal', id: m.id, x: m.x, y: m.y });
    }
    return true;
  };
  switch (h.hero) {
    case 'mei':
      if (h.s1 <= 0 && close(1.8).length >= (lv < 4 ? 1 : 2)) {
        h.s1 = d.skills[0].cd;
        say(S, h, 1);
        blast(S, h.x, h.y, 1.9, (24 + 13 * lv) * k, 'fire', BY.hero, true, (e) => burnBy(e, 4 + 2 * lv, 3, BY.hero));
      }
      if (h.s2 <= 0 && healAll(4, 0.18 + 0.03 * lv)) {
        h.s2 = d.skills[1].cd;
        say(S, h, 2);
      }
      s.posts.forEach((p, i) => {
        if (!p.lit && dist2(p.x, p.y, h.x, h.y) < 3) S.kindle(i, 'mei');
      });
      break;
    case 'wok':
      if (h.s1 <= 0) {
        const e = choose(S, close(4.2).filter((q) => !ENEMIES[q.k].fly), 'first', h.x, h.y);
        if (e) {
          h.s1 = d.skills[0].cd;
          say(S, h, 1, e.x, e.y);
          shoot(S, 'oil', h.x, h.y, e, { dmg: 6 * lv * k, type: 'fire', by: BY.hero, splash: 1.6, a: (10 + 4.5 * lv) * k, h: 1 });
        }
      }
      if (h.s2 <= 0 && healAll(4, 0.22 + 0.025 * lv)) {
        h.s2 = d.skills[1].cd;
        say(S, h, 2);
      }
      break;
    case 'fong':
      if (h.s1 <= 0 && !h.going) {
        const e = choose(S, close(5).filter((q) => !ENEMIES[q.k].fly && canHold(q)), 'strong', h.x, h.y);
        if (e) {
          h.s1 = d.skills[0].cd;
          S.emit({ e: 'leap', id: h.id, k: 'fong', x: h.x, y: h.y, tx: e.x, ty: e.y });
          h.x = e.x + 0.5;
          h.y = e.y + 0.2;
          h.hx = h.x;
          h.hy = h.y;
          blast(S, e.x, e.y, 1.5, (34 + 17 * lv) * k, 'phys', BY.hero, false, (q) => stunBy(S, q, 1));
        }
      }
      if (h.s2 <= 0 && h.st === 'fight' && h.hp < h.max * 0.8) {
        h.s2 = d.skills[1].cd;
        h.shield = 70 + 28 * lv;
        h.shieldT = 8;
        say(S, h, 2);
      }
      break;
    case 'rabbit':
      if (h.s1 <= 0) {
        const list = close(5.4), e = choose(S, list, 'strong', h.x, h.y);
        if (e && (list.length > 1 || e.hp > 120)) {
          h.s1 = d.skills[0].cd;
          say(S, h, 1, e.x, e.y);
          shoot(S, 'mooncake', h.x, h.y, e, { dmg: (38 + 19 * lv) * k, type: 'magic', by: BY.hero, splash: 1.85, h: 1 });
        }
      }
      if (h.s2 <= 0) {
        const m = helpers(6).filter((q) => q.hp < q.max * 0.5).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
        if (m) {
          h.s2 = d.skills[1].cd;
          m.hp = m.max;
          say(S, h, 2, m.x, m.y);
          S.emit({ e: 'heal', id: m.id, x: m.x, y: m.y });
        }
      }
      break;
    case 'bai':
      if (h.s1 <= 0) {
        const list = close(4.6);
        if (list.length > 0) {
          h.s1 = d.skills[0].cd;
          say(S, h, 1);
          list.sort((a, b) => b.hp - a.hp);
          for (let i = 0; i < 5; i++) shoot(S, 'sword', h.x, h.y, list[i % list.length]!, { dmg: (19 + 9 * lv) * k, type: 'true', by: BY.hero, h: 1.8, wait: i * 0.07 });
        }
      }
      break;
    case 'zhong':
      if (h.s1 <= 0) {
        const e = close(2.2).filter((q) => !ENEMIES[q.k].boss && q.hp <= (140 + 110 * lv) * k).sort((a, b) => b.hp - a.hp)[0];
        if (e) {
          h.s1 = d.skills[0].cd;
          say(S, h, 1, e.x, e.y);
          s.tally.hero += e.hp;
          kill(S, e, BY.hero, 'seal');
          h.hp = Math.min(h.max, h.hp + h.max * 0.22);
        }
      }
      if (h.s2 <= 0) {
        const list = close(3);
        if (list.length > 0) {
          h.s2 = d.skills[1].cd;
          const f = list[0]!;
          h.face = Math.atan2(f.y - h.y, f.x - h.x);
          say(S, h, 2, h.x + Math.cos(h.face) * 1.6, h.y + Math.sin(h.face) * 1.6, 1.7);
          blast(S, h.x + Math.cos(h.face) * 1.6, h.y + Math.sin(h.face) * 1.6, 1.8, (30 + 15 * lv) * k, 'fire', BY.hero, true, (e) => burnBy(e, 5 + 3 * lv, 3, BY.hero));
        }
      }
      break;
  }
};

const stepHero = (S: Sim, h: Hero, dt: number): void => {
  const s = S.s, d = HEROES[h.hero];
  h.ult = Math.max(0, h.ult - dt);
  heroSkills(S, h, dt);
  if (h.st === 'down') {
    h.backT -= dt;
    if (h.backT <= 0) {
      h.st = 'idle';
      h.hp = h.max;
      h.x = h.hx;
      h.y = h.hy;
      h.px = h.x;
      h.py = h.y;
      h.calm = 9;
      S.emit({ e: 'heroback', x: h.x, y: h.y });
    }
    return;
  }
  if (h.stun > 0) {
    h.stun -= dt;
    return;
  }
  h.calm += dt;
  if (h.calm > 3.5 && h.st !== 'fight') h.hp = Math.min(h.max, h.hp + h.max * 0.07 * dt);
  if (s.moon > 0) h.hp = Math.min(h.max, h.hp + h.max * 0.05 * dt);
  h.atk -= dt;
  if (h.going) {
    h.st = 'move';
    h.foe = 0;
    if (h.dash) for (const e of inReach(S, h.x, h.y, 0.75, { air: false, ground: true }, false)) if (e.stun <= 0) {
      hurt(S, e, (16 + 9 * h.lv) * s.mods.heroDmg, 'true', BY.hero);
      if (!e.dead) stunBy(S, e, 0.35);
    }
    if (go(h, h.tx, h.ty, h.speed * (h.dash ? 3.4 : 1), dt)) {
      h.going = false;
      h.dash = false;
      h.hx = h.x;
      h.hy = h.y;
      h.st = 'idle';
    }
    return;
  }
  const thrower = d.reach > 1.5;
  let e = S.enemy(h.foe);
  if (!e || !canHold(e) || dist2(e.x, e.y, h.hx, h.hy) > 20) {
    h.foe = 0;
    e = seekFoe(S, h, thrower ? 1.5 : 3);
    if (e) h.foe = e.id;
  }
  if (e && h.foe) {
    if (meet(S, h, e, dt, h.speed) && h.atk <= 0) {
      h.atk = h.rate;
      heroHit(S, h, e);
    } else if (thrower && h.atk <= 0) {
      h.atk = h.rate;
      heroShot(S, h, e);
    }
    return;
  }
  if (h.atk <= 0) {
    const t = choose(S, inReach(S, h.x, h.y, thrower ? d.reach : 0.1, { air: true, ground: true }), 'first', h.x, h.y);
    if (t && thrower) {
      h.atk = h.rate;
      heroShot(S, h, t);
    }
  }
  h.st = go(h, h.hx, h.hy, h.speed, dt) ? 'idle' : 'move';
};

/** Walk up to an enemy and stand in its way. True once in arm's reach. */
const meet = (S: Sim, m: Man, e: Enemy, dt: number, v: number): boolean => {
  const def = ENEMIES[e.k], held = e.foe === 0 || e.foe === m.id;
  const dir = S.flowAt(e.x, e.y, e.road), gap = def.r + 0.5;
  // The first one blocks the way, the others come in from the sides.
  const side = held ? 0 : ((m.id % 2) * 2 - 1) * 0.75, ahead = held ? gap : gap * 0.45;
  const x = e.x + dir.dx * ahead - dir.dy * side, y = e.y + dir.dy * ahead + dir.dx * side;
  const near = dist2(m.x, m.y, e.x, e.y) < (def.r + m.reach) ** 2;
  if (dist2(m.x, m.y, x, y) > 0.05 && !(near && e.st === 'fight')) {
    walk(S, m, x, y, v, dt);
    m.st = near ? 'fight' : 'move';
  } else m.st = 'fight';
  if (near) m.face = Math.atan2(e.y - m.y, e.x - m.x);
  return near;
};

export const stepMen = (S: Sim, dt: number): void => {
  const s = S.s;
  for (const m of s.men) {
    m.px = m.x;
    m.py = m.y;
    if (m.stand > 0 && (m.stand += dt) >= 2) {
      down(S, m);
      continue;
    }
    if (m.life > 0 && (m.life -= dt) <= 0) {
      m.dead = true;
      S.emit({ e: 'mandown', id: m.id, k: `${m.k}-leave`, x: m.x, y: m.y });
      continue;
    }
    if (m.st === 'down') {
      m.backT -= dt * (s.feast > 0 ? 6 : 1);
      if (m.backT <= 0) {
        const t = S.tower(m.owner);
        m.st = 'idle';
        m.hp = m.max;
        m.calm = 9;
        // Clay soldiers rise where they fell, the others walk back from the hall.
        if (t && m.k !== 'clay' && m.k !== 'general') [m.x, m.y] = doorstep(t);
        m.px = m.x;
        m.py = m.y;
        S.emit({ e: 'manback', id: m.id, k: m.k, x: m.x, y: m.y });
      }
      continue;
    }
    if (m.stun > 0) {
      m.stun -= dt;
      continue;
    }
    m.calm += dt;
    if (m.calm > 3.5 && m.st !== 'fight') m.hp = Math.min(m.max, m.hp + m.max * 0.09 * dt);
    if (s.moon > 0) m.hp = Math.min(m.max, m.hp + m.max * 0.05 * dt);
    m.atk -= dt;
    const t = S.tower(m.owner);
    if (m.k === 'monk' && t) monkSkills(S, m, t, dt);
    let e = S.enemy(m.foe);
    if (!e || !canHold(e) || dist2(e.x, e.y, m.hx, m.hy) > 16) {
      m.foe = 0;
      e = undefined;
    }
    // Someone helping an already held enemy keeps an eye out for a free one.
    if (!e || (e.foe !== m.id && e.foe !== 0 && rand(s) < 0.1)) {
      const q = seekFoe(S, m, 2.6);
      if (q) {
        e = q;
        m.foe = q.id;
      }
    }
    if (e) {
      if (meet(S, m, e, dt, m.speed) && m.atk <= 0) {
        m.atk = m.rate;
        hit(S, m, e);
      }
      continue;
    }
    m.st = walk(S, m, m.hx, m.hy, m.speed, dt) ? 'idle' : 'move';
  }
  if (s.men.some((m) => m.dead)) {
    for (const m of s.men) if (m.dead) S.drop(m.id);
    s.men = s.men.filter((m) => !m.dead);
  }
  if (s.hero) {
    s.hero.px = s.hero.x;
    s.hero.py = s.hero.y;
    stepHero(S, s.hero, dt);
  }
};

/** The hero's big one. False if it isn't ready. */
export const castUlt = (S: Sim, x: number, y: number): boolean => {
  const s = S.s, h = s.hero;
  if (!h || h.ult > 0 || h.st === 'down') return false;
  const d = HEROES[h.hero], lv = h.lv, k = s.mods.heroDmg;
  h.ult = d.ult.cd;
  S.emit({ e: 'cast', id: h.id, k: `${h.hero}!`, x: d.ult.aim ? x : h.x, y: d.ult.aim ? y : h.y, r: d.ult.aim ?? 6 });
  switch (h.hero) {
    case 'mei': {
      const p = S.nearest(h.x, h.y);
      s.lions.push({ id: S.newId(), road: p.road, d: Math.min(S.paths[p.road]!.len, p.d + 1.5), left: 17, x: h.x, y: h.y, px: h.x, py: h.y, face: 0, hit: [], k: 'dragon', dmg: (60 + 27 * lv) * k });
      break;
    }
    case 'wok':
      s.feast = 12;
      for (const m of S.fighters()) {
        if (m.st === 'down') m.backT = 0;
        else m.hp = m.max;
        S.emit({ e: 'heal', id: m.id, k: 'feast', x: m.x, y: m.y });
      }
      break;
    case 'fong':
      for (const e of s.enemies) if (!e.dead && dist2(e.x, e.y, h.x, h.y) < 38) {
        hurt(S, e, (50 + 26 * lv) * k, 'true', BY.hero);
        if (e.dead) continue;
        if (ENEMIES[e.k].boss) stunBy(S, e, 4);
        else e.fear = 3;
      }
      break;
    case 'rabbit':
      s.moon = 10 + lv * 0.5;
      break;
    case 'bai':
      S.zone('swords', x, y, 3, 3.4, (52 + 20 * lv) * k, BY.hero);
      break;
    case 'zhong':
      S.zone('gate', x, y, 2.5, 15, 0, BY.hero);
      summon(S, 'warden', x, y, 3, 190 + 60 * lv, 12 + 4 * lv, 20 + 6 * lv, 15, 0.35);
      for (const e of inReach(S, x, y, 2.6, { air: false, ground: true }, false)) {
        hurt(S, e, (40 + 20 * lv) * k, 'magic', BY.hero);
        if (!e.dead) stunBy(S, e, 2);
      }
      break;
  }
  return true;
};

export const orderHero = (S: Sim, x: number, y: number): boolean => {
  const h = S.s.hero;
  if (!h || h.st === 'down') return false;
  h.tx = x;
  h.ty = y;
  h.going = true;
  if (h.hero === 'bai' && h.s2 <= 0 && dist2(h.x, h.y, x, y) > 5) {
    h.dash = true;
    h.s2 = HEROES.bai.skills[1].cd;
    say(S, h, 2);
  }
  return true;
};

export { slowBy };
