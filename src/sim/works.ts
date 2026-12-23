import { dist2, lerp } from '../core/math.ts';
import { rand, randInt, randRange } from '../core/rng.ts';
import { ENEMIES } from '../data/enemies.ts';
import { type DmgType, MASTERIES, type TowerLevel, TOWERS } from '../data/towers.ts';
import { blast, choose, hurt, inReach, kill, shoot, slowBy, stunBy } from './combat.ts';
import type { Sim } from './sim.ts';
import type { Enemy, Tower } from './types.ts';

export interface Stats {
  range: number;
  lo: number;
  hi: number;
  rate: number;
  type: DmgType;
  splash: number;
  air: boolean;
  ground: boolean;
  pierce: number;
  light: number;
  burn: number;
}

/** How far sky lanterns drift and the mirror's beam reaches, beyond their own light. */
export const SKY_REACH = 8, MIRROR_REACH = 7.4;

export const levelOf = (t: { k: Tower['k']; lv: number; m: Tower['m'] }): TowerLevel => (t.m ? MASTERIES[t.m] : TOWERS[t.k].levels[t.lv - 1]!);

export const statsOf = (S: Sim, t: { k: Tower['k']; lv: number; m: Tower['m'] }): Stats => {
  const l = levelOf(t), m = S.s.mods;
  const range = t.k === 'archer' ? m.archerRange : t.k === 'shrine' ? m.shrineRange : t.k === 'guard' ? m.rally : t.k === 'lantern' ? m.lightRadius : 1;
  const dmg = t.k === 'archer' ? m.archerDmg : t.k === 'shrine' ? m.shrineDmg : t.k === 'cracker' ? m.crackerDmg : t.k === 'lantern' ? m.burn : 1;
  return {
    range: l.range * range, lo: l.dmg[0] * dmg, hi: l.dmg[1] * dmg, rate: l.rate, type: l.type, splash: (l.splash ?? 0) * (t.k === 'cracker' ? m.crackerSplash : 1),
    air: l.air, ground: l.ground, pierce: Math.min(0.9, (l.pierce ?? 0) + (t.k === 'archer' ? m.archerPierce : t.k === 'shrine' ? m.shrinePierce : 0)),
    light: (l.light ?? 0) * m.lightRadius, burn: (l.burn ?? 0) * m.burn,
  };
};

const haste = (S: Sim, t: Tower): number => {
  let k = 1;
  for (const o of S.s.towers) if (o.m === 'drum' && o.sk[0] > 0 && o !== t && o.off <= 0 && dist2(o.x, o.y, t.x, t.y) < 36) k = Math.max(k, 1 + S.skillA(o, 0) / 100);
  return k;
};

/** Height of the muzzle above the plot, for shots to start from. */
const TOP: Record<string, number> = { archer: 2.6, shrine: 2.7, cracker: 1.9, repeater: 3, moonbow: 3.6, thunder: 3.6, pagoda: 4.4, hive: 2.4, sky: 3.6, mirror: 3.3 };
const topOf = (t: Tower): number => (TOP[t.m ?? t.k] ?? 2.5) * (t.m ? 1 : 0.85 + t.lv * 0.1);

const chain = (S: Sim, t: Tower, first: Enemy, n: number, dmg: number, pierce: number): void => {
  const pts = [t.x, t.y, topOf(t), first.x, first.y, 0.7], done = new Set([first.id]);
  let cur: Enemy = first, d = dmg;
  hurt(S, first, d, 'magic', t.id, pierce);
  for (let i = 0; i < n; i++) {
    let best: Enemy | undefined, q = 9;
    for (const e of S.s.enemies) {
      if (e.dead || e.hide || done.has(e.id)) continue;
      const a = dist2(e.x, e.y, cur.x, cur.y);
      if (a < q) {
        q = a;
        best = e;
      }
    }
    if (!best) break;
    done.add(best.id);
    d *= 0.82;
    pts.push(best.x, best.y, ENEMIES[best.k].fly ? 2 : 0.7);
    cur = best;
    hurt(S, best, d, 'magic', t.id, pierce);
  }
  S.emit({ e: 'chain', id: t.id, x: first.x, y: first.y, pts });
};

export const stepWorks = (S: Sim, dt: number): void => {
  const s = S.s;
  for (const t of s.towers) {
    if (t.off > 0) {
      t.off -= dt;
      t.foe = 0;
      continue;
    }
    if (t.k === 'guard') continue;
    const st = statsOf(S, t), quick = haste(S, t), can = { air: st.air, ground: st.ground };
    t.cd -= dt * quick;
    t.c1 -= dt * quick;
    t.c2 -= dt * quick;
    if (st.burn > 0) for (const e of s.enemies) if (!e.dead && !(e.k === 'drowned' && e.hide) && dist2(e.x, e.y, t.x, t.y) < (st.light + ENEMIES[e.k].r * 0.4) ** 2) hurt(S, e, st.burn * dt, 'true', t.id);
    if (t.m === 'mirror') {
      mirror(S, t, st, dt * quick);
      continue;
    }
    const reach = t.m === 'sky' ? SKY_REACH * s.mods.lightRadius : st.range;
    if (t.k === 'lantern' && !t.m) continue;

    if (t.m === 'pagoda') {
      const w = S.skillA(t, 1);
      if (w > 0) for (const e of inReach(S, t.x, t.y, st.range, can, false)) slowBy(e, w / 100, 0.3);
      if (t.sk[0] > 0 && t.c1 <= 0) {
        const cap = S.skillA(t, 0);
        const e = choose(S, inReach(S, t.x, t.y, st.range, can).filter((q) => !ENEMIES[q.k].boss && q.hp <= cap && q.hp > 60), 'strong', t.x, t.y);
        if (e) {
          t.c1 = S.skillB(t, 0);
          t.dealt += e.hp;
          s.tally.sealed++;
          S.emit({ e: 'seal', id: t.id, k: e.k, x: e.x, y: e.y, tx: t.x, ty: t.y });
          kill(S, e, t.id, 'seal');
        } else t.c1 = 0.25;
      }
    }
    if (t.m === 'moonbow' && t.sk[0] > 0 && t.c1 <= 0) {
      const e = choose(S, inReach(S, t.x, t.y, st.range, can), 'strong', t.x, t.y);
      if (e && e.hp > 90) {
        t.c1 = 15;
        t.cd = Math.max(t.cd, 0.7);
        S.emit({ e: 'cast', k: 'sunshot', id: t.id, x: t.x, y: t.y });
        shoot(S, 'sun', t.x, t.y, e, { dmg: S.skillA(t, 0) * s.mods.archerDmg, type: 'true', by: t.id, h: topOf(t), wait: 0.45 });
      } else t.c1 = 0.25;
    }
    if (t.m === 'repeater' && t.sk[1] > 0 && t.c1 <= 0) {
      const list = inReach(S, t.x, t.y, st.range, can);
      if (list.length > 0) {
        t.c1 = 11;
        S.emit({ e: 'cast', k: 'storm', id: t.id, x: t.x, y: t.y });
        const n = S.skillA(t, 1), burn = S.skillA(t, 0);
        for (let i = 0; i < n; i++) shoot(S, 'bolt', t.x, t.y, list[i % list.length]!, { dmg: randRange(s, st.lo, st.hi) * 1.35, type: 'phys', by: t.id, h: topOf(t), burn, pierce: st.pierce, wait: i * 0.025 });
      } else t.c1 = 0.25;
    }
    if (t.m === 'thunder' && t.sk[0] > 0 && t.c1 <= 0) {
      const list = inReach(S, t.x, t.y, st.range, can);
      let best: Enemy | undefined, score = 0;
      for (const e of list) {
        let v = 0;
        for (const o of list) if (dist2(o.x, o.y, e.x, e.y) < 3.2) v += Math.min(o.hp, 400);
        if (v > score) {
          score = v;
          best = e;
        }
      }
      if (best) {
        t.c1 = 13;
        S.emit({ e: 'thunder', id: t.id, x: best.x, y: best.y, r: 1.8 });
        blast(S, best.x, best.y, 1.8, S.skillA(t, 0) * s.mods.shrineDmg, 'magic', t.id, true, (e) => stunBy(S, e, 1.5));
      } else t.c1 = 0.25;
    }
    if (t.m === 'hive' && t.sk[0] > 0 && t.c1 <= 0) {
      const e = choose(S, inReach(S, t.x, t.y, st.range, can), 'strong', t.x, t.y);
      if (e) {
        t.c1 = 12;
        shoot(S, 'crow', t.x, t.y, e, { dmg: S.skillA(t, 0) * s.mods.crackerDmg, type: 'blast', by: t.id, splash: 1.9 * s.mods.crackerSplash, h: 2.4 });
      } else t.c1 = 0.25;
    }

    if (t.cd > 0) continue;
    if (t.m === 'drum') {
      const list = inReach(S, t.x, t.y, st.range, can, false);
      if (!list.length) {
        t.cd = 0.1;
        continue;
      }
      t.cd = st.rate;
      t.beat++;
      const loud = t.sk[1] > 0 && t.beat % 4 === 0;
      S.emit({ e: 'beat', id: t.id, x: t.x, y: t.y, r: st.range, n: loud ? 1 : 0 });
      for (const e of list) {
        hurt(S, e, randRange(s, st.lo, st.hi), 'blast', t.id);
        if (e.dead) continue;
        slowBy(e, 0.25, 1.1);
        if (loud) stunBy(S, e, S.skillA(t, 1));
        else if (s.mods.crackerStun > 0 && rand(s) < s.mods.crackerStun) stunBy(S, e, 1);
      }
      if (s.mods.crackerLight > 0) S.zone('glow', t.x, t.y, st.range, 0.8, 0, t.id);
      continue;
    }
    const list = inReach(S, t.x, t.y, reach, can);
    const e = choose(S, list, t.aim, t.x, t.y);
    if (!e) {
      t.cd = 0.06;
      continue;
    }
    t.cd = st.rate;
    t.foe = e.id;
    const dmg = randRange(s, st.lo, st.hi), h = topOf(t);
    switch (t.m ?? t.k) {
      case 'archer':
      case 'repeater': {
        const k = t.m ? 'bolt' : 'arrow', burn = t.m ? S.skillA(t, 0) : 0;
        shoot(S, k, t.x, t.y, e, { dmg, type: 'phys', by: t.id, h, pierce: st.pierce, burn });
        if (s.mods.archerTwin > 0 && rand(s) < s.mods.archerTwin) shoot(S, k, t.x, t.y, list[randInt(s, 0, list.length - 1)]!, { dmg, type: 'phys', by: t.id, h, pierce: st.pierce, burn, wait: 0.08 });
        break;
      }
      case 'moonbow': {
        const more = 1 + S.skillB(t, 1) / 100;
        shoot(S, 'moon', t.x, t.y, e, { dmg: dmg * more, type: 'phys', by: t.id, h, pierce: st.pierce, a: S.skillA(t, 1) });
        break;
      }
      case 'shrine':
        shoot(S, 'charm', t.x, t.y, e, { dmg, type: 'magic', by: t.id, h, pierce: st.pierce });
        break;
      case 'thunder':
        chain(S, t, e, 2 + S.skillA(t, 1), dmg, st.pierce);
        S.emit({ e: 'shoot', k: 'zap', n: t.id, x: t.x, y: t.y, tx: e.x, ty: e.y });
        break;
      case 'pagoda':
        shoot(S, 'seal', t.x, t.y, e, { dmg, type: 'magic', by: t.id, h: 7, pierce: st.pierce });
        break;
      case 'cracker':
        shoot(S, 'cracker', t.x, t.y, e, { dmg, type: 'blast', by: t.id, h, splash: st.splash });
        break;
      case 'hive': {
        const more = S.skillA(t, 1);
        for (let i = 0; i < 8; i++) {
          const o = i < 3 ? e : list[randInt(s, 0, list.length - 1)]!;
          shoot(S, 'rocket', t.x, t.y, o, { dmg: randRange(s, st.lo, st.hi) * (1 + more / 100), type: 'blast', by: t.id, h, splash: st.splash * (1 + more / 250), wait: i * 0.09, spread: 0.35 });
        }
        break;
      }
      case 'sky':
        shoot(S, 'sky', t.x, t.y, rand(s) < 0.5 ? e : list[randInt(s, 0, list.length - 1)]!, { dmg, type: 'fire', by: t.id, h, splash: st.splash, a: S.skillA(t, 1) });
        break;
      default:
    }
  }
};

const mirror = (S: Sim, t: Tower, st: Stats, dt: number): void => {
  const can = { air: true, ground: true }, reach = MIRROR_REACH * S.s.mods.lightRadius;
  const list = inReach(S, t.x, t.y, reach, can);
  let e = S.enemy(t.foe);
  if (!e || e.dead || e.hide || !list.includes(e)) {
    e = choose(S, list, t.aim, t.x, t.y);
    t.heat *= 0.35;
    t.foe = e?.id ?? 0;
  }
  if (!e) {
    t.heat = Math.max(0, t.heat - dt * 0.6);
    t.foe2 = t.foe3 = 0;
    return;
  }
  t.heat = Math.min(1, t.heat + dt / 4.2);
  const dps = lerp(st.lo, st.hi, t.heat * t.heat * 0.6 + t.heat * 0.4), shred = S.skillA(t, 0) / 100;
  const more = S.skillA(t, 1);
  const extra = more > 0 ? list.filter((q) => q !== e).slice(0, more) : [];
  t.foe2 = extra[0]?.id ?? 0;
  t.foe3 = extra[1]?.id ?? 0;
  for (const [q, k] of [[e, 1], ...extra.map((x) => [x, 0.6])] as [Enemy, number][]) {
    if (shred > 0) {
      q.shred = Math.max(q.shred, shred * (ENEMIES[q.k].boss ? 0.6 : 1));
      q.shredT = 0.4;
    }
    hurt(S, q, dps * k * dt, 'magic', t.id);
  }
};
