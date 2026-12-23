import { Color } from 'three';
import { lerp } from '../core/math.ts';
import type { Biome } from '../data/types.ts';

/** The picture at one moment of the night. Hours run from 0 (gold before sunset) through five watches to 6 (sunrise). */
interface Key {
  at: number;
  /** Where the light comes from: turn and height, in degrees. */
  az: number;
  el: number;
  sun: string;
  power: number;
  sky: string;
  ground: string;
  fill: number;
  mist: string;
  top: string;
  horizon: string;
  ridge: string;
  rim: string;
  emit: number;
  lamp: number;
  expo: number;
  sat: number;
  stars: number;
}

const KEYS: readonly Key[] = [
  { at: 0, az: 152, el: 38, sun: '#ffd09a', power: 3.7, sky: '#b4c6f4', ground: '#a8855f', fill: 1.62, mist: '#eec3a4', top: '#5a7cc4', horizon: '#ffcf9a', ridge: '#8f86a8', rim: '#5a4a3c', emit: 0.5, lamp: 0.42, expo: 1.0, sat: 1.06, stars: 0 },
  { at: 0.8, az: 158, el: 26, sun: '#ffa46c', power: 2.9, sky: '#a49fe2', ground: '#846062', fill: 1.6, mist: '#d79c9c', top: '#3f4c9a', horizon: '#ffa878', ridge: '#6f6292', rim: '#5a4650', emit: 0.8, lamp: 0.7, expo: 1.02, sat: 1.08, stars: 0.05 },
  { at: 1.45, az: 163, el: 20, sun: '#e87a80', power: 0.7, sky: '#7a80d6', ground: '#4d4464', fill: 1.55, mist: '#8e80b4', top: '#232d74', horizon: '#c98aa6', ridge: '#4d4a82', rim: '#46466e', emit: 1.0, lamp: 0.9, expo: 1.08, sat: 1.06, stars: 0.35 },
  { at: 1.55, az: 44, el: 48, sun: '#a9bcff', power: 0.25, sky: '#7480d8', ground: '#474468', fill: 1.55, mist: '#8480b6', top: '#1f2a70', horizon: '#b484aa', ridge: '#474880', rim: '#444872', emit: 1.0, lamp: 0.95, expo: 1.1, sat: 1.05, stars: 0.4 },
  { at: 2.2, az: 42, el: 54, sun: '#a9c0ff', power: 1.7, sky: '#6a82dc', ground: '#3f466e', fill: 1.62, mist: '#5b6bab', top: '#111c50', horizon: '#5a70b8', ridge: '#33427c', rim: '#3c4c86', emit: 1.1, lamp: 1.0, expo: 1.12, sat: 1.04, stars: 0.8 },
  { at: 3.2, az: 36, el: 60, sun: '#9ab8ff', power: 1.75, sky: '#5674d2', ground: '#333a62', fill: 1.5, mist: '#3a4c8a', top: '#080f34', horizon: '#33498e', ridge: '#212f63', rim: '#364a8c', emit: 1.2, lamp: 1.1, expo: 1.12, sat: 1.05, stars: 1 },
  { at: 4.2, az: 28, el: 50, sun: '#a8ccff', power: 1.6, sky: '#5682cc', ground: '#36415f', fill: 1.52, mist: '#456397', top: '#0b1a42', horizon: '#416aa4', ridge: '#274069', rim: '#39568c', emit: 1.15, lamp: 1.05, expo: 1.12, sat: 1.03, stars: 0.9 },
  { at: 4.9, az: 24, el: 34, sun: '#b9c4f0', power: 0.45, sky: '#7894d8', ground: '#4a4a66', fill: 1.5, mist: '#8f94c2', top: '#2a4286', horizon: '#dfa0ac', ridge: '#53609a', rim: '#4a5688', emit: 1.0, lamp: 0.9, expo: 1.1, sat: 1.04, stars: 0.35 },
  { at: 5.0, az: 22, el: 10, sun: '#ff9a7a', power: 0.4, sky: '#7c96da', ground: '#50495f', fill: 1.5, mist: '#989ac6', top: '#304a90', horizon: '#eea8a4', ridge: '#5b669e', rim: '#4e5888', emit: 0.95, lamp: 0.85, expo: 1.1, sat: 1.04, stars: 0.25 },
  { at: 5.5, az: 20, el: 16, sun: '#ffb070', power: 2.4, sky: '#9ab0ea', ground: '#7a6066', fill: 1.55, mist: '#e4b4ac', top: '#4c6cb6', horizon: '#ffc090', ridge: '#7c80b0', rim: '#5a5468', emit: 0.7, lamp: 0.55, expo: 1.05, sat: 1.06, stars: 0 },
  { at: 6, az: 18, el: 28, sun: '#ffd89a', power: 4.1, sky: '#b4cdf6', ground: '#a88660', fill: 1.7, mist: '#ffdfbe', top: '#6d9ee2', horizon: '#ffe6b8', ridge: '#97a2c6', rim: '#5c564c', emit: 0.35, lamp: 0.25, expo: 1.02, sat: 1.08, stars: 0 },
];

/** Each land pushes the colours its own way. */
const TINT: Record<Biome, { sun: string; sky: string; mist: string; fill: number; power: number; pale?: number }> = {
  village: { sun: '#ffffff', sky: '#ffffff', mist: '#ffffff', fill: 1, power: 1 },
  river: { sun: '#fff6f0', sky: '#e8fbff', mist: '#e6f8f4', fill: 1.02, power: 0.97 },
  desert: { sun: '#fff0dc', sky: '#fff2e6', mist: '#ffe9d2', fill: 0.92, power: 0.92 },
  snow: { sun: '#f4f8ff', sky: '#eaf4ff', mist: '#eef6ff', fill: 0.8, power: 0.72, pale: 0.5 },
};

const COLORS = ['sun', 'sky', 'ground', 'mist', 'top', 'horizon', 'ridge', 'rim'] as const;
const NUMBERS = ['az', 'el', 'power', 'fill', 'emit', 'lamp', 'expo', 'sat', 'stars'] as const;

export type Look = Record<(typeof COLORS)[number], Color> & Record<(typeof NUMBERS)[number], number>;

const parsed = KEYS.map((k) => Object.fromEntries(COLORS.map((c) => [c, new Color(k[c])])) as Record<(typeof COLORS)[number], Color>);
const tints = Object.fromEntries(Object.entries(TINT).map(([b, t]) => [b, { sun: new Color(t.sun), sky: new Color(t.sky), mist: new Color(t.mist) }])) as Record<Biome, { sun: Color; sky: Color; mist: Color }>;

export const makeLook = (): Look =>
  ({ ...Object.fromEntries(COLORS.map((c) => [c, new Color()])), ...Object.fromEntries(NUMBERS.map((n) => [n, 0])) }) as Look;

export const lookAt = (hour: number, biome: Biome, out: Look): Look => {
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1]!.at <= hour) i++;
  const a = KEYS[i]!, b = KEYS[i + 1]!;
  const t = Math.min(1, Math.max(0, (hour - a.at) / (b.at - a.at)));
  for (const c of COLORS) out[c].copy(parsed[i]![c]).lerp(parsed[i + 1]![c], t);
  for (const n of NUMBERS) out[n] = lerp(a[n], b[n], t);
  const tint = tints[biome];
  out.sun.multiply(tint.sun);
  out.sky.multiply(tint.sky);
  out.mist.multiply(tint.mist);
  out.horizon.multiply(tint.mist);
  // Snow throws back so much of the sky that a night over it needs less blue.
  const pale = (TINT[biome].pale ?? 0) * out.stars;
  if (pale > 0) for (const c of [out.sky, out.sun]) {
    const l = c.r * 0.25 + c.g * 0.6 + c.b * 0.15;
    c.setRGB(lerp(c.r, l * 0.86, pale), lerp(c.g, l * 1.04, pale), lerp(c.b, l * 1.5, pale));
  }
  out.fill *= TINT[biome].fill;
  out.power *= TINT[biome].power;
  return out;
};

/** The rabbit's full moon: at any hour, the world turns to silver. */
const MOON: Omit<Key, 'at' | 'az' | 'el'> = { sun: '#c6d8ff', power: 2.3, sky: '#6f90ee', ground: '#3f4b7c', fill: 1.42, mist: '#7089cc', top: '#16245c', horizon: '#86a4e4', ridge: '#42589c', rim: '#86a6f4', emit: 1.15, lamp: 1.0, expo: 1.16, sat: 0.94, stars: 1 };
const moon = Object.fromEntries(COLORS.map((c) => [c, new Color(MOON[c])])) as Record<(typeof COLORS)[number], Color>;
export const moonlit = (l: Look, k: number): void => {
  for (const c of COLORS) l[c].lerp(moon[c], k);
  for (const n of NUMBERS) if (n !== 'az' && n !== 'el') l[n] = lerp(l[n], MOON[n], k);
};
