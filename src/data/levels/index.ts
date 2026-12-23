import type { LevelDef } from '../types.ts';
import { army, pass, table } from './desert.ts';
import { locks, market, wedding } from './river.ts';
import { eve, stair, temple } from './snow.ts';
import { bamboo, bridge, rice } from './village.ts';

export const LEVELS: readonly LevelDef[] = [rice, bamboo, bridge, market, locks, wedding, pass, army, table, stair, temple, eve];
export const levelById = (id: string): LevelDef => LEVELS.find((l) => l.id === id) ?? LEVELS[0]!;
