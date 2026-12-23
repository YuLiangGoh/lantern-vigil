import type { EnemyId, Group, Wave } from '../types.ts';

/** `n` enemies, `gap` seconds apart, from `t` seconds into the wave, on road `p`. */
export const g = (e: EnemyId, n = 1, gap = 1, t = 0, p = 0): Group => ({ t, e, n, gap, p });
export const wave = (...groups: Group[]): Wave => ({ groups });
