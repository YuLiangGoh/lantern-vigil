/** A random source whose whole memory is one number, so it can live inside the saved battle. */
export interface HasRng {
  rng: number;
}

/** 0..1 (mulberry32). */
export const rand = (s: HasRng): number => {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const randRange = (s: HasRng, lo: number, hi: number): number => lo + (hi - lo) * rand(s);
export const randInt = (s: HasRng, lo: number, hi: number): number => lo + Math.floor(rand(s) * (hi - lo + 1));
export const pick = <T>(s: HasRng, list: readonly T[]): T => list[Math.floor(rand(s) * list.length)] as T;

export const seedFrom = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h | 0;
};

/** Handy outside the simulation, where nothing needs saving. */
export class Rng implements HasRng {
  rng: number;
  constructor(seed: number) {
    this.rng = seed | 0;
  }
  next(): number {
    return rand(this);
  }
  range(lo: number, hi: number): number {
    return randRange(this, lo, hi);
  }
  int(lo: number, hi: number): number {
    return randInt(this, lo, hi);
  }
  pick<T>(list: readonly T[]): T {
    return pick(this, list);
  }
  chance(p: number): boolean {
    return rand(this) < p;
  }
}
