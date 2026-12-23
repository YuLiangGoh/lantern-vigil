// Lets the bots play the nights nobody wrote by hand: the trial, the endless night and the daily one.
// node scripts/modes.ts <trial|endless|daily> [level id|all] [runs] [toughness ...]
// With toughness numbers it tries each of them instead of the ones in waves.ts.
import { dailyOf } from '../src/data/daily.ts';
import { HERO_IDS, HEROES, POWER_IDS, POWERS } from '../src/data/heroes.ts';
import { LEVELS } from '../src/data/levels/index.ts';
import { BRANCHES, type Mods } from '../src/data/perks.ts';
import { playOut, STYLES } from '../src/sim/bot.ts';
import { Sim } from '../src/sim/sim.ts';
import { TOUGH } from '../src/sim/waves.ts';

const [mode = 'trial', only = 'all', times = '3', ...tries] = process.argv.slice(2), runs = Number(times), kind = mode as keyof typeof TOUGH;
for (const L of LEVELS) {
  if (only !== 'all' && L.id !== only) continue;
  for (const tough of tries.length ? tries.map(Number) : [TOUGH[kind][L.num - 1]!]) {
    TOUGH[kind][L.num - 1] = tough;
    const row: string[] = [];
    for (const style of ['sharp', 'casual'] as const) {
      let won = 0, waves = 0, lives = 0, time = 0, best = 0;
      for (let r = 0; r < runs; r++) {
        const day = `2027-${String(1 + (r % 12)).padStart(2, '0')}-${String(1 + ((r * 7 + L.num) % 28)).padStart(2, '0')}`, d = dailyOf(day, LEVELS.length);
        const heroes = HERO_IDS.filter((h) => HEROES[h].unlock <= L.num);
        const S = new Sim(L, kind === 'daily' ? { mode: kind, seed: d.seed, hero: d.hero, powers: [...POWER_IDS], mods: d.mods } : {
          mode: kind, ...(kind === 'endless' ? { seed: 100 + r * 37 } : {}), hero: heroes[(r * 5 + 1) % heroes.length]!, powers: POWER_IDS.filter((p) => POWERS[p].unlock <= L.num),
          mods: (m: Mods) => {
            let left = Math.round(L.num * 2.4);
            for (let tier = 0; tier < 5; tier++) for (const b of BRANCHES) if (left >= b.perks[tier]!.cost) {
              left -= b.perks[tier]!.cost;
              b.perks[tier]!.apply(m);
            }
          },
        });
        S.keep = false;
        playOut(S, STYLES[style], r + 1);
        if (S.s.over === 'won') won++;
        waves += S.s.wave;
        best = Math.max(best, S.s.wave);
        lives += S.s.lives;
        time += S.s.t;
      }
      row.push(kind === 'endless' ? `${style} wave ${(waves / runs).toFixed(0)} (best ${best}) ${(time / runs / 60).toFixed(0)}m` : `${style} ${won}/${runs} ♥${(lives / runs).toFixed(kind === 'trial' ? 1 : 0)}/${kind === 'trial' ? 1 : L.lives} ${(time / runs / 60).toFixed(1)}m`);
    }
    console.log(`${String(L.num).padStart(2)} ${L.id.padEnd(9)} ×${tough.toFixed(2)}  ${row.join('  |  ')}`);
  }
}
