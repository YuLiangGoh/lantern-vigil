import type { Text } from '../core/i18n.ts';
import type { Pt } from '../sim/path.ts';

export type Biome = 'village' | 'river' | 'desert' | 'snow';

export type EnemyId =
  | 'imp' | 'fox' | 'boar' | 'crow' | 'shade' | 'moth' | 'ogre' | 'witch'
  | 'drowned' | 'bride' | 'paperman' | 'toad' | 'skin'
  | 'jiangshi' | 'ghost' | 'drummer' | 'centipede' | 'segment' | 'lion'
  | 'wraith' | 'wolf' | 'ninehead' | 'kui'
  | 'boarking' | 'foxqueen' | 'taotie' | 'nian';

export type TowerId = 'archer' | 'guard' | 'shrine' | 'cracker' | 'lantern';
export type MasteryId =
  | 'repeater' | 'moonbow' | 'monks' | 'clay' | 'thunder' | 'pagoda' | 'hive' | 'drum' | 'sky' | 'mirror';
export type HeroId = 'mei' | 'wok' | 'fong' | 'rabbit' | 'bai' | 'zhong';
export type PowerId = 'rain' | 'militia' | 'dance';

/** One burst of enemies inside a wave. */
export interface Group {
  /** Seconds after the wave starts. */
  t: number;
  e: EnemyId;
  n: number;
  /** Seconds between two of them. */
  gap: number;
  /** Which road. */
  p: number;
}
export interface Wave {
  groups: Group[];
}

export type PropKind =
  | 'house' | 'shop' | 'stall' | 'gate' | 'well' | 'cart' | 'fence' | 'scarecrow' | 'haystack' | 'shrinelet'
  | 'bridge' | 'boat' | 'jetty' | 'pagoda' | 'willow' | 'statue' | 'ruin' | 'arch' | 'tent' | 'jar'
  | 'temple' | 'banner' | 'steps' | 'bell' | 'ice' | 'stupa' | 'terrace' | 'bamboo' | 'pine' | 'plum' | 'maple' | 'rock'
  | 'poplar' | 'lotus' | 'drumstand' | 'firework' | 'clayman' | 'wall' | 'tower'
  | 'ding' | 'sedan' | 'beacon' | 'strand' | 'lock' | 'snowman' | 'camel';

export interface Prop {
  k: PropKind;
  x: number;
  y: number;
  /** Turn, in radians, seen from above. */
  r?: number;
  s?: number;
  /** Variant. */
  v?: number;
}

export interface Water {
  /** Centre line of a river, or the outline centre of a pond when `pond` is set. */
  pts: Pt[];
  /** Half width (river) or radius (pond). */
  w: number;
  pond?: boolean;
  /** Ends at the cliff without pouring over it. */
  still?: boolean;
}

export interface Scenery {
  seed: number;
  water?: Water[];
  hills?: { x: number; y: number; r: number; h: number }[];
  /** Dug-out rectangles: centre, half width, half height, depth. */
  pits?: { x: number; y: number; w: number; h: number; deep: number }[];
  props?: Prop[];
  /** Trees and rocks spread by hand-set density, 1 is normal. */
  wild?: number;
  /** Paved rather than earth road. */
  paved?: boolean;
  /** Squares and footpaths with the same surface as the road, `w` to each side. Nobody walks there. */
  pave?: { pts: Pt[]; w: number }[];
  /** Falling things: petals, leaves, snow, sand. */
  air?: 'petals' | 'leaves' | 'snow' | 'sand' | 'fireflies' | 'none';
}

export interface LevelDef {
  id: string;
  num: number;
  region: 0 | 1 | 2 | 3;
  biome: Biome;
  name: Text;
  /** Two or three sentences before the level. */
  intro: Text;
  tip: Text;
  /** Where the pin stands on the campaign scroll, 0..1. */
  pin: Pt;
  roads: Pt[][];
  /** Building plots. */
  plots: Pt[];
  /** Lantern posts by the road. */
  posts: Pt[];
  scenery: Scenery;
  gold: number;
  lives: number;
  /** Highest tower level allowed: 1..3, 4 means masteries too. */
  cap: number;
  waves: Wave[];
  /** Waves in each of the five watches. Adds up to waves.length. */
  watches: [number, number, number, number, number];
  boss?: EnemyId;
  /** Wind blows out every post when the third watch starts. */
  wind?: boolean;
  /** Enemies seen for the first time here get a card. */
  trial: { ban: TowerId[]; note: Text };
}
