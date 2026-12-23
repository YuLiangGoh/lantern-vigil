import { ENEMIES } from '../data/enemies.ts';
import { type Feat, FEATS } from '../data/feats.ts';
import { HERO_IDS, HEROES, POWER_IDS, POWERS } from '../data/heroes.ts';
import { LEVELS } from '../data/levels/index.ts';
import type { Difficulty } from '../data/perks.ts';
import type { EnemyId, HeroId, PowerId } from '../data/types.ts';
import type { Ev } from '../sim/types.ts';
import type { Listener, Night } from './night.ts';
import type { Store } from './save.ts';

const ORDER: Record<Difficulty, number> = { easy: 1, normal: 2, hard: 3 };

export interface Outcome {
  won: boolean;
  /** Lanterns this time, and how many of them are new. */
  stars: number;
  gained: number;
  /** Best endless wave before this one. */
  best: number;
  heroes: HeroId[];
  powers: PowerId[];
  /** The trial and the endless night of this level just opened. */
  opened: boolean;
  feats: Feat[];
  /** First time through the last level. */
  finale: boolean;
}

/** Keeps the books: records, unlocks and feats. */
export class Keeper implements Listener {
  private store: Store;
  /** Told when a feat is done. */
  onFeat: (f: Feat) => void = () => {};
  private done: Feat[] = [];

  constructor(store: Store) {
    this.store = store;
  }

  /** Raise the count of a feat. */
  mark(id: string, n: number): void {
    const f = FEATS.find((q) => q.id === id), d = this.store.d.feats, was = d[id] ?? 0;
    if (!f || n <= was) return;
    d[id] = Math.min(n, f.goal);
    if (was < f.goal && n >= f.goal) {
      this.done.push(f);
      this.onFeat(f);
    }
    this.store.save();
  }

  on(e: Ev, n: Night): void {
    const { totals, masters, seen } = this.store.d, s = n.s;
    switch (e.e) {
      case 'build': totals.built++; break;
      case 'up':
        if (e.n === 4 && e.k && !masters.includes(e.k)) {
          masters.push(e.k);
          this.mark('masters', masters.length);
        }
        break;
      case 'post':
        if (e.n === 1) {
          totals.posts++;
          this.mark('posts', totals.posts);
        }
        break;
      case 'die':
        totals.kills++;
        if (totals.kills % 25 === 0) this.mark('kills', totals.kills);
        if (e.n === 3) this.mark('sealed', ++totals.sealed);
        if (ENEMIES[e.k as EnemyId].boss) {
          totals.bosses++;
          if (s.mode === 'vigil') this.mark(`region${n.level.region}`, 1);
        }
        break;
      case 'spawn': this.mark('seen', seen.filter((k) => k !== 'segment').length); break;
      case 'dawn': case 'sun':
        if (s.posts.length > 1 && s.posts.every((p) => p.lit)) this.mark('bright', 1);
        break;
      default:
    }
    if (e.e === 'power' || e.e === 'die') this.mark('rain', s.tally.rainBest);
  }

  /** The night is over: write it down and say what is new. */
  close(n: Night, day: string): Outcome {
    const s = n.s, d = this.store.d, t = d.totals, m = this.store.mark(n.level.id), won = s.over === 'won', before = this.store.reached(LEVELS), wasOpen = m.stars > 0;
    const out: Outcome = { won, stars: 0, gained: 0, best: m.endless, heroes: [], powers: [], opened: false, feats: [], finale: false };
    t.nights++;
    t.time += Math.round(s.t);
    t.sunburnt += s.tally.sunburnt;
    this.mark('early', s.tally.early);
    this.mark('sun', s.tally.sunburnt);
    if (s.mode === 'endless') {
      m.endless = Math.max(m.endless, s.wave);
      this.mark('endless', s.wave);
    }
    if (won) {
      t.won++;
      const stars = n.sim.stars();
      out.stars = stars;
      if (s.mode === 'vigil') {
        out.gained = Math.max(0, stars - m.stars);
        out.finale = n.level.num === LEVELS.length && !wasOpen;
        m.stars = Math.max(m.stars, stars);
        if (!m.diff || ORDER[s.diff] > ORDER[m.diff]) m.diff = s.diff;
        out.opened = !wasOpen;
        const after = this.store.reached(LEVELS);
        out.heroes = HERO_IDS.filter((k) => HEROES[k].unlock > before && HEROES[k].unlock <= after);
        out.powers = POWER_IDS.filter((k) => POWERS[k].unlock > before && POWERS[k].unlock <= after);
        this.mark('dawn', 1);
        if (n.level.boss) this.mark(`region${n.level.region}`, 1);
        this.mark('stars', LEVELS.reduce((a, l) => a + (d.levels[l.id]?.stars ?? 0), 0));
        this.mark('hard', LEVELS.filter((l) => d.levels[l.id]?.diff === 'hard').length);
      } else if (s.mode === 'trial') {
        if (!m.trial) out.gained = 1;
        m.trial = true;
        this.mark('trials', LEVELS.filter((l) => d.levels[l.id]?.trial).length);
      } else if (s.mode === 'daily') {
        d.daily[day] = Math.max(d.daily[day] ?? 0, stars);
        this.mark('daily', Object.values(d.daily).filter((v) => v > 0).length);
      }
      if (s.lives >= s.maxLives && s.mode === 'vigil') {
        t.clean++;
        this.mark('clean', 1);
      }
      if (s.wave >= 10 && s.mode !== 'endless') {
        if (s.tally.casts === 0) this.mark('quiet', 1);
        if (s.tally.hero === 0) this.mark('alone', 1);
      }
      if (s.heroId && !d.wonWith.includes(s.heroId)) {
        d.wonWith.push(s.heroId);
        this.mark('heroes', d.wonWith.length);
      }
    } else if (s.mode === 'endless' && s.wave >= 15 && out.best < 15) out.gained = 1;
    out.feats = this.done;
    this.done = [];
    this.store.save();
    return out;
  }
}
