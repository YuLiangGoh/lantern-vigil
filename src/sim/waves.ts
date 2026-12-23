import { clamp } from '../core/math.ts';
import { type HasRng, pick, rand, randInt, seedFrom } from '../core/rng.ts';
import { ENEMIES } from '../data/enemies.ts';
import type { EnemyId, Group, LevelDef, Wave } from '../data/types.ts';
import type { Mode } from './types.ts';

/** Enemies each land can send in made-up waves, from the first to the deepest nights. */
const POOL: Record<0 | 1 | 2 | 3, readonly EnemyId[]> = {
  0: ['imp', 'fox', 'boar', 'crow', 'shade', 'moth', 'ogre', 'witch'],
  1: ['imp', 'fox', 'boar', 'crow', 'shade', 'moth', 'ogre', 'witch', 'drowned', 'bride', 'toad', 'skin'],
  2: ['fox', 'boar', 'crow', 'shade', 'moth', 'ogre', 'witch', 'skin', 'jiangshi', 'ghost', 'drummer', 'centipede', 'lion', 'toad'],
  3: ['wolf', 'shade', 'moth', 'ogre', 'witch', 'skin', 'jiangshi', 'ghost', 'drummer', 'centipede', 'lion', 'wraith', 'ninehead', 'kui', 'toad'],
};
const BOSS: Record<0 | 1 | 2 | 3, EnemyId> = { 0: 'boarking', 1: 'foxqueen', 2: 'taotie', 3: 'nian' };

/**
 * How much health everyone brings to the made-up nights, map by map. More enemies would not be harder, since each of them
 * also pays. The numbers come from bots that played them many times: scripts/modes.ts.
 */
export const TOUGH: Record<'trial' | 'daily' | 'endless', number[]> = {
  trial: [1.75, 2.2, 2.8, 0.9, 1.65, 0.85, 1.55, 1.1, 0.85, 1.85, 1.25, 1],
  daily: [2.6, 3, 2.1, 1.4, 2.2, 2.1, 1.75, 1.9, 1.3, 1.35, 1.5, 1.25],
  endless: [1.1, 1.25, 1.15, 1, 1.5, 1.25, 0.95, 1.25, 1.1, 0.9, 0.95, 0.85],
};
/** The first waves of a night that nobody wrote by hand: six for the trial, twelve for the daily one, three for the endless. */
export const madeWaves = (level: LevelDef, mode: 'trial' | 'daily' | 'endless', seed: number): Wave[] => {
  const g = { rng: seed ^ 0x5bd1e995 }, trial = mode === 'trial';
  return Array.from({ length: trial ? 6 : mode === 'daily' ? 12 : 3 }, (_, i) => makeWave(g, level, trial ? i * 1.6 + 2 : i, trial ? 1.25 : 1, mode === 'endless'));
};
/** Everyone who can turn up in this kind of night. */
export const visitors = (level: LevelDef, mode: Mode): EnemyId[] =>
  mode === 'endless' ? [...POOL[level.region], BOSS[level.region]] : [...new Set((mode === 'vigil' ? level.waves : madeWaves(level, mode, seedFrom(`${level.id}:${mode}`))).flatMap((w) => w.groups.map((q) => q.e)))];

/** How long a wave takes to walk on. */
export const waveSpan = (w: Wave): number => w.groups.reduce((m, g) => Math.max(m, g.t + (g.n - 1) * g.gap), 0);

/** Wave `n` (from 0) of a night that nobody wrote by hand. `tough` shifts how hard it starts. */
export const makeWave = (s: HasRng, level: LevelDef, n: number, tough: number, endless: boolean): Wave => {
  const base = 26 + level.num * 15, budget = base * tough * (1 + 0.2 * n) * 1.05 ** n;
  // The list opens up as the night goes on.
  const all = POOL[level.region].filter((e) => ENEMIES[e].cost < budget * 0.75);
  const pool = all.slice(0, clamp(3 + Math.floor(n * 0.8) + Math.floor(level.num / 3), 2, all.length));
  const groups: Group[] = [], roads = level.roads.length;
  const bossy = endless ? (n + 1) % 10 === 0 : false;
  let left = budget, t = 0;
  if (bossy) {
    // They take turns, beginning with the one who lives here.
    groups.push({ t: 4, e: BOSS[((level.region + Math.floor(n / 10)) % 4) as 0], n: 1 + Math.floor(n / 40), gap: 9, p: randInt(s, 0, roads - 1) });
    left *= 0.45;
  }
  const parts = clamp(1 + randInt(s, 0, 2) + (n > 5 ? 1 : 0), 1, 4);
  for (let i = 0; i < parts && pool.length > 0; i++) {
    const share = i === parts - 1 ? left : left * (0.3 + 0.35 * rand(s));
    left -= share;
    const e = pick(s, pool), c = ENEMIES[e].cost, count = clamp(Math.round(share / c), 1, e === 'toad' ? 1 : e === 'centipede' ? 3 : 26);
    const gap = clamp(ENEMIES[e].big ? 3.4 : 10 / count, 0.34, 3.4) * (e === 'centipede' ? 2 : 1);
    groups.push({ t: Math.round(t * 10) / 10, e, n: count, gap: Math.round(gap * 100) / 100, p: roads > 1 ? randInt(s, 0, roads - 1) : 0 });
    t += 2 + 4 * rand(s) + count * gap * 0.35;
  }
  return { groups };
};
