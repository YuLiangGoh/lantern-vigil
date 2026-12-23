import { dist2 } from '../core/math.ts';
import { rand } from '../core/rng.ts';
import { ENEMIES } from '../data/enemies.ts';
import { POWERS } from '../data/heroes.ts';
import type { PowerId } from '../data/types.ts';
import { blast, burnBy, BY, hurt, slowBy, stunBy } from './combat.ts';
import { summon } from './men.ts';
import { spotAt } from './path.ts';
import type { Sim } from './sim.ts';

export const castPower = (S: Sim, k: PowerId, x: number, y: number): boolean => {
  const s = S.s, m = s.mods, grow = 1 + 0.11 * (S.level.num - 1);
  if (!s.powers.includes(k) || s.cds[k] > 0) return false;
  const p = POWERS[k], road = S.nearest(x, y);
  if (k === 'militia' && road.away > 1.6) return false;
  s.cds[k] = p.cd * m.powerCd;
  s.tally.casts++;
  S.emit({ e: 'power', k, x, y, r: p.r });
  if (k === 'rain') {
    const n = 12 + m.rainMore, z = S.zone('rain', x, y, p.r, n * 0.17 + 0.1, 38 * m.rainDmg * grow, BY.power);
    z.n = 0;
    S.zone('glow', x, y, p.r + 0.9, n * 0.17 + 4, 0, BY.power);
    s.posts.forEach((q, i) => {
      if (!q.lit && dist2(q.x, q.y, x, y) < (p.r + 1.4) ** 2) S.kindle(i, 'rain');
    });
    for (const e of s.enemies) if (e.k === 'nian' && !e.dead && dist2(e.x, e.y, x, y) < 9) stunBy(S, e, 7);
  } else if (k === 'militia') {
    summon(S, 'militia', x, y, 2 + m.militiaMore, Math.round(75 * m.militiaHp * grow * (1 + 0.05 * (S.level.num - 1))), 4 * grow, 7 * grow, 20, 0);
  } else {
    const path = S.paths[road.road]!, far = 26 * m.danceLen;
    spotAt(path, path.len - 0.5, 0, S.spot);
    s.lions.push({ id: S.newId(), road: road.road, d: path.len - 0.5, left: far, x: S.spot.x, y: S.spot.y, px: S.spot.x, py: S.spot.y, face: 0, hit: [], k: 'lion', dmg: 40 * grow });
  }
  return true;
};

export const stepPowers = (S: Sim, dt: number): void => {
  const s = S.s;
  for (const z of s.zones) {
    z.t += dt;
    if (z.k === 'fire' || z.k === 'oil') {
      for (const e of s.enemies) if (!e.dead && !ENEMIES[e.k].fly && dist2(e.x, e.y, z.x, z.y) < (z.r + ENEMIES[e.k].r * 0.5) ** 2) {
        if (z.k === 'oil') slowBy(e, 0.25, 0.4);
        hurt(S, e, z.dps * dt, 'fire', z.by);
      }
    } else if (z.k === 'rain') {
      while (z.t >= z.next && z.next < z.dur - 0.05) {
        z.next += 0.17;
        const a = rand(s) * 6.283, r = Math.sqrt(rand(s)) * z.r, x = z.x + Math.cos(a) * r, y = z.y + Math.sin(a) * r;
        const before = s.tally.kills;
        blast(S, x, y, 1.15, z.dps, 'blast', z.by, true, (e) => {
          if (!ENEMIES[e.k].boss) e.stun = Math.max(e.stun, 0.12);
        });
        z.n += s.tally.kills - before;
        s.tally.rainBest = Math.max(s.tally.rainBest, z.n);
        S.emit({ e: 'hit', k: 'rain', x, y, r: 1.15 });
      }
    } else if (z.k === 'swords') {
      for (const e of s.enemies) if (!e.dead && dist2(e.x, e.y, z.x, z.y) < (z.r + ENEMIES[e.k].r * 0.5) ** 2) hurt(S, e, (z.dps * dt) / z.dur * 3.4, 'true', z.by);
    }
  }
  if (s.zones.some((z) => z.t >= z.dur)) s.zones = s.zones.filter((z) => z.t < z.dur);

  for (const l of s.lions) {
    const v = l.k === 'lion' ? 6 : 8, path = S.paths[l.road]!;
    l.px = l.x;
    l.py = l.y;
    l.d = Math.max(0, l.d - v * dt);
    l.left -= v * dt;
    spotAt(path, l.d, 0, S.spot);
    l.x = S.spot.x;
    l.y = S.spot.y;
    l.face = Math.atan2(-S.spot.dy, -S.spot.dx);
    for (const e of s.enemies) {
      const d = ENEMIES[e.k];
      if (e.dead || (d.fly && l.k === 'lion') || l.hit.includes(e.id) || dist2(e.x, e.y, l.x, l.y) > (1.35 + d.r * 0.5) ** 2) continue;
      l.hit.push(e.id);
      hurt(S, e, l.dmg, l.k === 'lion' ? 'true' : 'fire', l.k === 'lion' ? BY.power : BY.hero);
      if (e.dead) continue;
      if (l.k === 'dragon') burnBy(e, l.dmg * 0.09, 3, BY.hero);
      else if (d.boss) stunBy(S, e, 4);
      else {
        e.fear = d.big ? 1.6 : 2.6;
        e.d = Math.max(0, e.d - 0.6);
      }
    }
    if (l.k === 'dragon') s.posts.forEach((p, i) => {
      if (!p.lit && dist2(p.x, p.y, l.x, l.y) < 12) S.kindle(i, 'dragon');
    });
  }
  if (s.lions.some((l) => l.left <= 0 || l.d <= 0)) s.lions = s.lions.filter((l) => l.left > 0 && l.d > 0);
};
