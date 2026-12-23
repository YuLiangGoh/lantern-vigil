import type { LevelDef } from '../types.ts';
import { rice } from './rice.ts';

export const LEVELS: readonly LevelDef[] = [rice];
export const levelById = (id: string): LevelDef => LEVELS.find((l) => l.id === id) ?? LEVELS[0]!;
