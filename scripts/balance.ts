// Plays every level with bots of different skill and prints how it went.
// node scripts/balance.ts [level id] [runs]
import { ENEMIES } from '../src/data/enemies.ts';
import { LEVELS } from '../src/data/levels/index.ts';
import type { Difficulty } from '../src/data/perks.ts';
import { HERO_IDS, HEROES, POWER_IDS, POWERS } from '../src/data/heroes.ts';
import { BRANCHES } from '../src/data/perks.ts';
import { Sim } from '../src/sim/sim.ts';
import { playOut, STYLES } from '../src/sim/bot.ts';

const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null, runs = Number(process.argv[3] ?? 3);
const verbose = process.argv.includes('-v'), swarm = Number(process.env['SWARM'] ?? 1), hard = Number(process.env['HARD'] ?? 1);
for (const base of LEVELS) {
  if (only && base.id !== only) continue;
  // SWARM=1.3 tries the night with more of everything, HARD=1.1 with tougher enemies.
  const L = swarm === 1 ? base : { ...base, waves: base.waves.map((w) => ({ groups: w.groups.map((q) => ({ ...q, n: ENEMIES[q.e].boss ? q.n : Math.max(1, Math.round(q.n * swarm)), gap: q.gap / Math.sqrt(swarm) })) })) };
  const row: string[] = [];
  // FAST=1 leaves out all but the first two.
  const who = [['sharp', 'normal'], ['casual', 'normal'], ['lazy', 'normal'], ['new', 'easy'], ['sharp', 'hard']] as [keyof typeof STYLES, Difficulty][];
  for (const [style, diff] of process.env['FAST'] ? who.slice(0, 2) : who) {
    let won = 0, lives = 0, time = 0, lv = 0;
    const leaks: Record<string, number> = {};
    for (let r = 0; r < runs; r++) {
      // As a player would arrive: stars from earlier levels spent, newest hero that fits.
      const stars = Math.round((L.num - 1) * 2.4), heroes = HERO_IDS.filter((h) => HEROES[h].unlock < L.num);
      const S = new Sim(L, {
        diff, seed: 100 + r * 37, hero: heroes[(r * 5 + 1) % heroes.length]!, powers: POWER_IDS.filter((p) => POWERS[p].unlock < L.num),
        mods: (m) => {
          let left = stars;
          m.enemyHp *= hard;
          for (let tier = 0; tier < 5; tier++) for (const b of BRANCHES) if (left >= b.perks[tier]!.cost) {
            left -= b.perks[tier]!.cost;
            b.perks[tier]!.apply(m);
          }
        },
      });
      S.keep = false;
      playOut(S, STYLES[style], r + 1);
      if (S.s.over === 'won') won++;
      lives += S.s.lives;
      time += S.s.t;
      lv += S.s.hero?.lv ?? 0;
      for (const [k, n] of Object.entries(S.s.tally.leakedBy)) leaks[k] = (leaks[k] ?? 0) + (n ?? 0) / runs;
      if (verbose) console.log(L.id, style, diff, S.s.over, 'wave', S.s.wave, 'lives', S.s.lives, 'gold', S.s.gold, 'earned', S.s.tally.earned, S.s.towers.map((t) => `${t.m ?? t.k}${t.lv}:${Math.round(t.dealt)}`).join(' '), 'hero', Math.round(S.s.tally.hero), 'pow', Math.round(S.s.tally.powers), 'men', Math.round(S.s.tally.men));
    }
    row.push(`${style}/${diff} ${won}/${runs} ♥${(lives / runs).toFixed(0)} ${(time / runs / 60).toFixed(1)}m lv${(lv / runs).toFixed(0)}${Object.keys(leaks).length ? ` [${Object.entries(leaks).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ${n.toFixed(1)}`).join(', ')}]` : ''}`);
  }
  console.log(`${String(L.num).padStart(2)} ${L.id.padEnd(9)} ${row.join('  |  ')}`);
}
