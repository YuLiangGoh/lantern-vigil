import { clamp, dist2 } from '../core/math.ts';
import { Rng } from '../core/rng.ts';
import { ENEMIES } from '../data/enemies.ts';
import { MASTERIES, TOWER_IDS, TOWERS, type TowerLevel } from '../data/towers.ts';
import type { EnemyId, MasteryId, TowerId } from '../data/types.ts';
import { left } from './combat.ts';
import { spotAt } from './path.ts';
import type { Sim } from './sim.ts';
import type { Command, Enemy, Tower } from './types.ts';

export interface BotStyle {
  /** 1 plays every half second and spends well. Lower is slower and sloppier. */
  skill: number;
  /** Uses powers and the hero. */
  hands: boolean;
  lamps: boolean;
  early: boolean;
}
export const STYLES = {
  sharp: { skill: 1, hands: true, lamps: true, early: false },
  casual: { skill: 0.55, hands: true, lamps: true, early: false },
  lazy: { skill: 0.25, hands: false, lamps: false, early: false },
  new: { skill: 0.05, hands: false, lamps: false, early: false },
} satisfies Record<string, BotStyle>;

/** Plays the game through the same commands a person uses. For balance tests and the title screen. */
export class Bot {
  private rng: Rng;
  private next = 0;
  private cover = new Map<string, number>();
  private saving: { cost: number; act: Command } | null = null;
  private S: Sim;
  private style: BotStyle;

  constructor(S: Sim, style: BotStyle = STYLES.sharp, seed = 1) {
    this.S = S;
    this.style = style;
    this.rng = new Rng(seed);
  }

  /** How much road a tower on this plot can see, in seconds of walking. */
  private roadSeen(plot: number, range: number): number {
    const key = `${plot}:${range.toFixed(1)}`;
    let v = this.cover.get(key);
    if (v === undefined) {
      v = 0;
      const [x, y] = this.S.level.plots[plot]!;
      for (const p of this.S.paths) {
        let n = 0;
        for (let i = 0; i < p.xs.length; i += 3) if (dist2(p.xs[i]!, p.ys[i]!, x, y) < range * range) n += 3 * p.step;
        v += n / this.S.paths.length;
      }
      this.cover.set(key, v);
    }
    return v;
  }

  /** Damage a second against one kind of enemy, coming in a bunch of `crowd`. */
  private versus(l: TowerLevel, id: string, e: EnemyId, crowd: number): number {
    const d = ENEMIES[e];
    if (d.fly ? !l.air : !l.ground) return 0;
    const k = l.type === 'phys' ? 1 - d.armor * (1 - (l.pierce ?? 0)) : l.type === 'magic' ? 1 - d.resist : l.type === 'blast' ? 1 - d.armor * 0.45 : 1;
    let dps = l.rate > 0 ? (l.dmg[0] + l.dmg[1]) / 2 / l.rate : 0;
    if (l.splash) dps *= 1 + (crowd - 1) * 0.6;
    if (id === 'hive') dps *= 5;
    if (id === 'drum') dps *= crowd * 1.2;
    if (id === 'thunder') dps *= 1 + Math.min(2, crowd - 1) * 0.8;
    if (id === 'mirror') dps = 130;
    dps *= k;
    if (l.burn) dps += l.burn * crowd * 1.2;
    // A tower that sees nothing in the dark is worth less against shades.
    return e === 'shade' && !l.burn ? dps * 0.5 : dps;
  }
  /** What the next waves bring, and how badly each kind is needed to be dealt with: 1 when the towers can just about do it. */
  private threats: { e: EnemyId; crowd: number; w: number }[] = [];
  private look(): void {
    const S = this.S, s = S.s, sum = new Map<EnemyId, { hp: number; crowd: number }>();
    for (let w = s.wave; w < Math.min(s.waves.length, s.wave + 3); w++) for (const g of s.waves[w]!.groups) {
      const d = ENEMIES[g.e], o = sum.get(g.e) ?? { hp: 0, crowd: 1 };
      o.hp = Math.max(o.hp, d.hp * g.n * s.mods.enemyHp);
      o.crowd = Math.max(o.crowd, Math.min(4, 1 + (g.n - 1) / (1 + g.gap * d.speed * 1.4)));
      sum.set(g.e, o);
    }
    this.threats = [...sum].map(([e, o]) => {
      let have = 40;
      for (const t of s.towers) {
        const l = t.m ? MASTERIES[t.m] : TOWERS[t.k].levels[t.lv - 1]!;
        have += (this.versus(l, t.m ?? t.k, e, o.crowd) * this.roadSeen(t.plot, l.range)) / ENEMIES[e].speed;
      }
      // The careless ones hardly look at the preview.
      const lack = clamp((o.hp * 1.4) / have, 0.35, 5) ** (0.35 + this.style.skill * 0.65);
      return { e, crowd: o.crowd, w: o.hp ** 0.6 * lack * (1 + Math.min(8, s.tally.leakedBy[e] ?? 0) * 0.5) };
    });
  }
  /** Damage a second against what is coming. */
  private worth(l: TowerLevel, id: string): number {
    let sum = 0, all = 0;
    for (const t of this.threats) {
      all += t.w;
      sum += t.w * this.versus(l, id, t.e, t.crowd);
    }
    return all > 0 ? sum / all : 1;
  }

  private shop(): { cost: number; act: Command; v: number }[] {
    const S = this.S, s = S.s, out: { cost: number; act: Command; v: number }[] = [];
    this.look();
    const free = S.level.plots.map((_, i) => i).filter((i) => !s.towers.some((t) => t.plot === i));
    const count = (k: TowerId): number => s.towers.filter((t) => t.k === k).length;
    for (const k of TOWER_IDS) {
      if (s.ban.includes(k)) continue;
      const cost = S.buildCost(k), l = TOWERS[k].levels[0];
      for (const p of free) {
        const seen = this.roadSeen(p, l.range);
        let v = (this.worth(l, k) * seen) / cost;
        if (k === 'guard') {
          // One hall per road, near other towers.
          const pals = s.towers.filter((t) => t.k !== 'guard' && dist2(t.x, t.y, ...S.level.plots[p]!) < 40).length;
          v = count('guard') < S.paths.length && s.towers.length > 0 ? 0.6 * (1 + pals) * seen / 10 : 0.01;
        }
        // A bit of variety: many of one kind is worth less each time.
        v *= 0.82 ** Math.max(0, count(k) - 1);
        out.push({ cost, act: { c: 'build', plot: p, k }, v });
      }
    }
    for (const t of s.towers) {
      const seen = this.roadSeen(t.plot, TOWERS[t.k].levels[t.lv - 1]!.range), up = S.upCost(t);
      const now = t.k === 'guard' ? 0 : this.worth(t.m ? MASTERIES[t.m] : TOWERS[t.k].levels[t.lv - 1]!, t.m ?? t.k);
      if (up) {
        const gain = t.k === 'guard' ? 5 + 4 * t.lv : this.worth(TOWERS[t.k].levels[t.lv]!, t.k) - now;
        out.push({ cost: up, act: { c: 'up', id: t.id }, v: (gain * seen * 1.25) / up });
      } else if (S.canMaster(t)) for (const m of TOWERS[t.k].masteries) {
        const cost = S.masterCost(m), gain = t.k === 'guard' ? 22 : this.worth(MASTERIES[m], m) - now;
        out.push({ cost, act: { c: 'master', id: t.id, m }, v: (gain * seen * 1.2) / cost });
      } else if (t.m) for (const i of [0, 1] as const) {
        const cost = S.skillCost(t, i);
        if (cost) out.push({ cost, act: { c: 'skill', id: t.id, i }, v: (now * 0.35 * seen) / cost });
      }
    }
    return out;
  }

  private crowd(r: number, f: (e: Enemy) => boolean): { x: number; y: number; n: number; hp: number; far: number } | null {
    const s = this.S.s;
    let best: { x: number; y: number; n: number; hp: number; far: number } | null = null;
    for (const e of s.enemies) {
      if (!f(e)) continue;
      let n = 0, hp = 0;
      for (const o of s.enemies) if (dist2(o.x, o.y, e.x, e.y) < r * r) {
        n++;
        hp += o.hp;
      }
      if (!best || hp > best.hp) best = { x: e.x, y: e.y, n, hp, far: 1 - left(this.S, e) / this.S.paths[e.road]!.len };
    }
    return best;
  }

  private act(): void {
    const S = this.S, s = S.s, st = this.style;
    if (st.lamps) s.posts.forEach((p, i) => {
      if (!p.lit && (s.towers.length >= 3 || p.used) && s.gold >= S.postCost(i) + (p.used ? 0 : 60)) S.apply({ c: 'post', i });
    });
    if (st.hands) {
      const danger = Math.max(0, ...s.enemies.filter((e) => !e.dead).map((e) => 1 - left(S, e) / S.paths[e.road]!.len));
      if (s.cds.rain <= 0) {
        const c = this.crowd(2.2, (e) => !e.hide);
        const grow = 1 + 0.11 * (S.level.num - 1);
        if (c && (c.n >= 4 || c.hp > 260 * grow || c.far > 0.82)) S.apply({ c: 'power', k: 'rain', ...this.lead(c) });
      }
      if (s.cds.militia <= 0) {
        const e = s.enemies.filter((q) => !ENEMIES[q.k].fly && !q.foe && q.d > 4).sort((a, b) => left(S, a) - left(S, b))[0];
        if (e) {
          const at = spotAt(S.paths[e.road]!, e.d + 3.2, 0, { x: 0, y: 0, dx: 1, dy: 0 });
          S.apply({ c: 'power', k: 'militia', x: at.x, y: at.y });
        }
      }
      if (s.powers.includes('dance') && s.cds.dance <= 0 && danger > 0.72 && s.enemies.length > 3) {
        const e = s.enemies.filter((q) => !ENEMIES[q.k].fly).sort((a, b) => left(S, a) - left(S, b))[0];
        if (e) S.apply({ c: 'power', k: 'dance', x: e.x, y: e.y });
      }
      const h = s.hero;
      if (h && h.st !== 'down') {
        if (h.ult <= 0) {
          const c = this.crowd(4, (e) => dist2(e.x, e.y, h.x, h.y) < 50);
          if (c && (c.n >= 5 || c.hp > 900)) S.apply({ c: 'ult', x: c.x, y: c.y });
        }
        // Stand ahead of the leading enemy past the middle of the road.
        const lead = s.enemies.filter((q) => !ENEMIES[q.k].fly && !q.hide && q.d > S.paths[q.road]!.len * 0.35).sort((a, b) => left(S, a) - left(S, b))[0];
        if (lead && h.hp > h.max * 0.45 && dist2(lead.x, lead.y, h.hx, h.hy) > 22 && !h.going) {
          const p = S.paths[lead.road]!, at = spotAt(p, Math.min(p.len - 1.5, lead.d + 3), 0, { x: 0, y: 0, dx: 1, dy: 0 });
          S.apply({ c: 'move', x: at.x, y: at.y });
        } else if (h.hp < h.max * 0.3 && h.st === 'fight') {
          const p = S.paths[0]!, at = spotAt(p, p.len * 0.92, 0, { x: 0, y: 0, dx: 1, dy: 0 });
          S.apply({ c: 'move', x: at.x, y: at.y });
        }
      }
    }
    // Spend: go for the best thing, saving up a little if it is worth it.
    for (let k = 0; k < 3; k++) {
      if (this.saving) {
        if (s.gold >= this.saving.cost) {
          S.apply(this.saving.act);
          this.saving = null;
        } else break;
      }
      const list = this.shop().map((o) => ({ ...o, v: o.v * (1 + (1 - st.skill) * 2.2 * (this.rng.next() - 0.4)) })).sort((a, b) => b.v - a.v);
      const top = list.find((o) => o.cost <= s.gold * 1.9 + 40);
      if (!top) break;
      this.saving = { cost: top.cost, act: top.act };
      if (top.cost > s.gold) break;
    }
  }
  private lead(c: { x: number; y: number }): { x: number; y: number } {
    const f = this.S.flowAt(c.x, c.y);
    return { x: c.x + f.dx * 0.8, y: c.y + f.dy * 0.8 };
  }

  /** Call once per simulation step. */
  step(): void {
    const s = this.S.s;
    if (s.over || s.t < this.next) return;
    this.next = s.t + (this.style.skill > 0.9 ? 0.5 : this.style.skill > 0.4 ? 1.2 : this.style.skill > 0.1 ? 3 : 7);
    this.act();
    if (s.wave === 0 && (s.t > 3 || s.gold < 70)) this.S.apply({ c: 'call' });
    else if (this.style.early && s.enemies.length === 0 && s.spawns.length === 0 && s.nextT > 3) this.S.apply({ c: 'call' });
  }
}

/** Every mastery the bot knows, for tests. */
export const allMasteries = (t: Tower): readonly MasteryId[] => TOWERS[t.k].masteries;

export const playOut = (S: Sim, style: BotStyle, seed = 1, limit = 60 * 40): Sim => {
  const bot = new Bot(S, style, seed);
  const steps = limit * 30;
  for (let i = 0; i < steps && !S.s.over; i++) {
    bot.step();
    S.step();
    S.ev.length = 0;
  }
  return S;
};
