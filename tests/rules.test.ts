import { describe, expect, it } from 'vitest';
import { levelById, LEVELS } from '../src/data/levels/index.ts';
import { BRANCHES, type Mods } from '../src/data/perks.ts';
import type { EnemyId } from '../src/data/types.ts';
import { Bot, playOut, STYLES } from '../src/sim/bot.ts';
import { makeEnemy } from '../src/sim/foes.ts';
import { Sim } from '../src/sim/sim.ts';
import type { State } from '../src/sim/types.ts';

/** A village where a bot plays for a while. */
const played = (id: string, secs: number, seed = 5): Sim => {
  const S = new Sim(levelById(id), { seed, hero: 'mei' }), bot = new Bot(S, STYLES.sharp, 3);
  for (let i = 0; i < secs * 30 && !S.s.over; i++) {
    bot.step();
    S.step();
    S.ev.length = 0;
  }
  return S;
};
const steps = (S: Sim, secs: number): void => {
  for (let i = 0; i < secs * 30 && !S.s.over; i++) S.step();
  S.ev.length = 0;
};
/** An empty night with one kind of enemy next to a spot on the road. */
const meet = (id: string, k: EnemyId, share = 0.5): { S: Sim; x: number; y: number } => {
  const S = new Sim(levelById(id), { seed: 1 }), p = S.paths[0]!, i = Math.floor(p.xs.length * share);
  S.s.gold = 1e5;
  makeEnemy(S, k, 0, i * p.step);
  return { S, x: p.xs[i]!, y: p.ys[i]! };
};

describe('the night is the same every time', () => {
  it('same seed, same orders, same result', () => {
    const a = played('bridge', 150), b = played('bridge', 150);
    expect(JSON.stringify(a.s)).toBe(JSON.stringify(b.s));
    expect(a.s.tally.kills).toBeGreaterThan(5);
  });
  it('another seed gives another night', () => {
    expect(JSON.stringify(played('bridge', 120).s)).not.toBe(JSON.stringify(played('bridge', 120, 6).s));
  });
  it('goes on from a save as if nothing had happened', () => {
    const a = played('market', 140), b = new Sim(levelById('market'), JSON.parse(JSON.stringify(a.s)) as State);
    steps(a, 40);
    steps(b, 40);
    expect(JSON.stringify(b.s)).toBe(JSON.stringify(a.s));
  });
});

describe('turning back the night', () => {
  it('returns to an earlier wave with what was there then', () => {
    const S = played('bamboo', 170), k = 1, then = S.history[k]!;
    expect(S.history.length).toBeGreaterThan(2);
    const { wave, gold, lives } = then;
    expect(S.rewind(k)).toBe(true);
    expect([S.s.wave, S.s.gold, S.s.lives, S.s.rewinds]).toEqual([wave, gold, lives, 1]);
    expect(S.history.length).toBe(k + 1);
    steps(S, 20);
    expect(S.s.wave).toBeGreaterThanOrEqual(wave);
  });
  it('says no to a moment that was never kept', () => {
    expect(played('rice', 10).rewind(99)).toBe(false);
  });
});

describe('light', () => {
  it('a lit post makes light, a cold one does not', () => {
    const S = new Sim(levelById('rice')), i = S.s.posts.findIndex((p) => !p.lit), p = S.s.posts[i]!;
    expect(S.isLit(p.x, p.y)).toBe(false);
    S.s.gold = 1000;
    expect(S.apply({ c: 'post', i })).toBe(true);
    S.refresh();
    expect(S.isLit(p.x, p.y)).toBe(true);
    expect(S.s.gold).toBeLessThan(1000);
  });
  it('archers cannot find a shade in the dark, and can once a lantern tower stands there', () => {
    const run = (light: boolean): number => {
      const L = levelById('bamboo'), S = new Sim(L, { seed: 1 }), path = S.paths[0]!;
      S.s.gold = 1e5;
      // The two plots that stand closest together.
      let pair = [0, 1], near = Infinity;
      L.plots.forEach((a, i) => L.plots.forEach((b, j) => {
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (i < j && d < near && L.posts.every((q) => Math.hypot(q[0] - a[0], q[1] - a[1]) > 3)) {
          near = d;
          pair = [i, j];
        }
      }));
      S.apply({ c: 'build', plot: pair[0]!, k: 'archer' });
      if (light) S.apply({ c: 'build', plot: pair[1]!, k: 'lantern' });
      for (const p of S.s.posts) p.lit = false;
      steps(S, 3);
      const [x, y] = L.plots[pair[0]!]!, at = S.nearest(x, y);
      makeEnemy(S, 'shade', at.road, Math.min(path.len - 8, at.d));
      const e = S.s.enemies[0]!;
      steps(S, 4);
      return e.max - e.hp;
    };
    expect(run(false)).toBe(0);
    expect(run(true)).toBeGreaterThan(0);
  });
});

describe('orders', () => {
  it('building costs coins, selling returns some, and a full plot says no', () => {
    const S = new Sim(levelById('rice')), before = S.s.gold;
    expect(S.apply({ c: 'build', plot: 0, k: 'archer' })).toBe(true);
    const paid = before - S.s.gold;
    expect(paid).toBeGreaterThan(0);
    expect(S.apply({ c: 'build', plot: 0, k: 'guard' })).toBe(false);
    steps(S, 1);
    expect(S.apply({ c: 'sell', id: S.s.towers[0]!.id })).toBe(true);
    expect(S.s.towers.length).toBe(0);
    expect(S.s.gold).toBeGreaterThan(before - paid);
    expect(S.s.gold).toBeLessThanOrEqual(before);
  });
  it('an empty purse builds nothing', () => {
    const S = new Sim(levelById('rice'));
    S.s.gold = 3;
    expect(S.apply({ c: 'build', plot: 0, k: 'archer' })).toBe(false);
    expect(S.s.gold).toBe(3);
  });
  it('towers beyond the cap of the night cannot be raised', () => {
    const L = levelById('rice'), S = new Sim(L);
    S.s.gold = 1e5;
    S.apply({ c: 'build', plot: 0, k: 'archer' });
    const { id } = S.s.towers[0]!;
    for (let i = 0; i < 5; i++) S.apply({ c: 'up', id });
    expect(S.s.towers[0]!.lv).toBe(L.cap);
  });
  it.each(LEVELS.map((L) => [L.id, L] as const))('fighters walk around their hall, never through it: %s', (_, L) => {
    const S = new Sim(L, { seed: 1, cap: 4 }), s = S.s;
    s.gold = 1e6;
    L.plots.forEach((_, plot) => S.apply({ c: 'build', plot, k: 'guard' }));
    // Every spot on the roads that a flag can reach, a few steps apart.
    const spots = s.towers.map((t) => S.paths.flatMap((p) => p.xs.flatMap((x, i) => (i % 8 === 0 && Math.hypot(x - t.x, p.ys[i]! - t.y) < 4 ? [[x, p.ys[i]!] as const] : []))));
    let near = Infinity, moved = 0;
    const settle = (): void => {
      for (let i = 0; i < 5 * 30; i++) {
        S.step();
        for (const m of s.men) near = Math.min(near, Math.hypot(m.x - S.tower(m.owner)!.x, m.y - S.tower(m.owner)!.y));
      }
      for (const m of s.men) expect(Math.hypot(m.x - m.hx, m.y - m.hy)).toBeLessThan(0.01);
    };
    settle();
    for (let n = 0; n < Math.max(...spots.map((q) => q.length)); n++) {
      s.towers.forEach((t, i) => {
        const q = spots[i]!, to = q[(n * 5) % q.length];
        if (to && S.apply({ c: 'rally', id: t.id, x: to[0], y: to[1] })) moved++;
      });
      s.enemies.length = 0;
      settle();
    }
    expect(moved).toBeGreaterThan(20);
    expect(near).toBeGreaterThan(0.95);
  });
  it('the hero walks where told', () => {
    const S = new Sim(levelById('rice'), { hero: 'mei' });
    S.apply({ c: 'move', x: -4, y: 2 });
    steps(S, 14);
    expect(Math.hypot(S.s.hero!.x + 4, S.s.hero!.y - 2)).toBeLessThan(0.6);
  });
  it('someone who gets through costs a lantern', () => {
    const { S } = meet('rice', 'imp', 0.94), before = S.s.lives;
    steps(S, 25);
    expect(S.s.lives).toBeLessThan(before);
    expect(S.s.tally.leakedBy.imp).toBe(1);
  });
});

/** The skills of someone who won two lanterns on every night before this one, cheapest first. */
const learnt = (num: number) => (m: Mods): void => {
  let left = (num - 1) * 2;
  for (let i = 0; i < 5; i++) for (const b of BRANCHES) {
    const p = b.perks[i]!;
    if (p.cost > left) return;
    left -= p.cost;
    p.apply(m);
  }
};

describe('every night can be won, and none by itself', () => {
  it.each(LEVELS.map((l) => [l.num, l.id] as const))('night %i, %s', (num, id) => {
    const L = levelById(id), idle = new Sim(L, { seed: 1 });
    idle.apply({ c: 'call' });
    for (let i = 0; i < 40 * 60 * 30 && !idle.s.over; i++) {
      idle.step();
      idle.ev.length = 0;
    }
    expect(idle.s.over).toBe('lost');
    // A few tries, like anyone would need.
    let won = false;
    for (let seed = 1; seed <= 4 && !won; seed++) {
      const S = new Sim(L, { seed, hero: num > 5 ? 'fong' : 'mei', powers: num > 5 ? ['rain', 'militia', 'dance'] : ['rain', 'militia'], mods: learnt(num) });
      S.keep = false;
      won = playOut(S, STYLES.sharp, seed).s.over === 'won';
    }
    expect(won).toBe(true);
  });
});
