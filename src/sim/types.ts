import type { Difficulty, Mods } from '../data/perks.ts';
import type { EnemyId, HeroId, MasteryId, PowerId, TowerId, Wave } from '../data/types.ts';

export type Mode = 'vigil' | 'trial' | 'endless' | 'daily';
export type Aim = 'first' | 'last' | 'strong' | 'weak' | 'near';
export const AIMS: readonly Aim[] = ['first', 'last', 'strong', 'weak', 'near'];

export interface Enemy {
  id: number;
  k: EnemyId;
  road: number;
  /** Distance walked along the road. */
  d: number;
  lane: number;
  x: number;
  y: number;
  px: number;
  py: number;
  /** Heading, as atan2(dy, dx). */
  face: number;
  hp: number;
  max: number;
  st: 'walk' | 'fight' | 'cast';
  atk: number;
  /** The fighter holding it, 0 for none. */
  foe: number;
  slow: number;
  slowT: number;
  stun: number;
  burn: number;
  burnT: number;
  burnBy: number;
  fear: number;
  /** Armor taken away, 0..1. */
  shred: number;
  shredT: number;
  mark: number;
  lit: boolean;
  /** Towers can't aim at it. */
  hide: boolean;
  /** Disguise already gone. */
  seen: boolean;
  /** Skill timers and per-kind memory. */
  s1: number;
  s2: number;
  n: number;
  age: number;
  /** For centipedes: the piece ahead. */
  link: number;
  made: boolean;
  speed: number;
  dead: boolean;
}

export type ManKind = 'guard1' | 'guard2' | 'guard3' | 'monk' | 'clay' | 'general' | 'militia' | 'warden' | 'hero';

export interface Man {
  id: number;
  k: ManKind;
  owner: number;
  slot: number;
  x: number;
  y: number;
  px: number;
  py: number;
  face: number;
  /** Where it stands when nothing happens. */
  hx: number;
  hy: number;
  hp: number;
  max: number;
  armor: number;
  dodge: number;
  lo: number;
  hi: number;
  rate: number;
  reach: number;
  speed: number;
  st: 'idle' | 'move' | 'fight' | 'down';
  foe: number;
  atk: number;
  /** Seconds until it stands up again. */
  back: number;
  backT: number;
  /** Seconds left for summoned ones, 0 for lasting ones. */
  life: number;
  calm: number;
  stun: number;
  light: number;
  s1: number;
  s2: number;
  stand: number;
  dead: boolean;
}

export interface Hero extends Man {
  hero: HeroId;
  lv: number;
  xp: number;
  ult: number;
  /** Player's order. */
  tx: number;
  ty: number;
  going: boolean;
  dash: boolean;
  shield: number;
  shieldT: number;
}

export interface Tower {
  id: number;
  k: TowerId;
  lv: number;
  m: MasteryId | null;
  sk: [number, number];
  plot: number;
  x: number;
  y: number;
  cd: number;
  c1: number;
  c2: number;
  aim: Aim;
  spent: number;
  /** No wave has started since it was built: selling gives everything back. */
  fresh: boolean;
  rx: number;
  ry: number;
  foe: number;
  foe2: number;
  foe3: number;
  heat: number;
  beat: number;
  /** Seconds it can't act. */
  off: number;
  dealt: number;
  kills: number;
}

export type ShotKind =
  | 'arrow' | 'bolt' | 'moon' | 'sun' | 'charm' | 'seal' | 'cracker' | 'rocket' | 'crow' | 'sky' | 'moth' | 'pill' | 'mooncake' | 'sword' | 'hex' | 'ice' | 'oil';

export interface Shot {
  id: number;
  k: ShotKind;
  x0: number;
  y0: number;
  h0: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  to: number;
  t: number;
  dur: number;
  dmg: number;
  type: 'phys' | 'magic' | 'blast' | 'fire' | 'true';
  splash: number;
  by: number;
  pierce: number;
  burn: number;
  a: number;
  dead: boolean;
}

export interface Zone {
  id: number;
  k: 'fire' | 'glow' | 'rain' | 'oil' | 'swords' | 'gate';
  x: number;
  y: number;
  r: number;
  t: number;
  dur: number;
  dps: number;
  by: number;
  next: number;
  n: number;
}

/** A lion dance on its way up a road. */
export interface Lion {
  id: number;
  road: number;
  d: number;
  left: number;
  x: number;
  y: number;
  px: number;
  py: number;
  face: number;
  hit: number[];
  /** 'lion' pushes back, 'dragon' burns. */
  k: 'lion' | 'dragon';
  dmg: number;
}

export interface Post {
  x: number;
  y: number;
  lit: boolean;
  /** Seconds until it lights itself again, with the right perk. */
  re: number;
  /** Ever lit by the player: relighting is cheaper. */
  used: boolean;
}

export interface Tally {
  kills: number;
  leaks: number;
  hero: number;
  powers: number;
  men: number;
  light: number;
  earned: number;
  early: number;
  posts: number;
  built: number;
  leakedBy: Partial<Record<EnemyId, number>>;
  killed: Partial<Record<EnemyId, number>>;
  menLost: number;
  sealed: number;
  rainBest: number;
  /** Powers used. */
  casts: number;
  sunburnt: number;
  /** Damage by towers already sold. */
  sold: number;
}

export interface State {
  v: number;
  level: string;
  mode: Mode;
  diff: Difficulty;
  seed: number;
  rng: number;
  tick: number;
  t: number;
  mods: Mods;
  heroId: HeroId | null;
  powers: PowerId[];
  ban: TowerId[];
  cap: number;
  gold: number;
  lives: number;
  maxLives: number;
  /** Waves started so far. */
  wave: number;
  waves: Wave[];
  watches: number[];
  watch: number;
  /** Seconds until the next wave comes by itself, below zero while waiting for the player. */
  nextT: number;
  nextOf: number;
  spawns: { at: number; e: EnemyId; p: number; d: number }[];
  /** Seconds until cockcrow, below zero before the last wave is out. */
  dawn: number;
  dawnOf: number;
  sun: number;
  over: '' | 'won' | 'lost';
  id: number;
  enemies: Enemy[];
  men: Man[];
  hero: Hero | null;
  towers: Tower[];
  shots: Shot[];
  zones: Zone[];
  lions: Lion[];
  posts: Post[];
  cds: Record<PowerId, number>;
  /** Seconds left of whole-map effects. */
  moon: number;
  feast: number;
  tally: Tally;
  rewinds: number;
}

export type EvName =
  | 'spawn' | 'die' | 'leak' | 'shoot' | 'hit' | 'gold' | 'build' | 'up' | 'sell' | 'skill' | 'wave' | 'watch' | 'post' | 'chain' | 'quake' | 'mandown' | 'manback' | 'strike'
  | 'power' | 'cast' | 'herolv' | 'herodown' | 'heroback' | 'end' | 'dawn' | 'sun' | 'freeze' | 'reveal' | 'heal' | 'seal' | 'beat' | 'word' | 'pop' | 'charge' | 'wind' | 'crack' | 'coin' | 'summon' | 'roar' | 'thunder' | 'leap' | 'block';

/** Something that just happened, for the picture and the sound. */
export interface Ev {
  e: EvName;
  x?: number;
  y?: number;
  id?: number;
  k?: string;
  n?: number;
  r?: number;
  tx?: number;
  ty?: number;
  pts?: number[];
}

export type Command =
  | { c: 'build'; plot: number; k: TowerId }
  | { c: 'up'; id: number }
  | { c: 'master'; id: number; m: MasteryId }
  | { c: 'skill'; id: number; i: 0 | 1 }
  | { c: 'sell'; id: number }
  | { c: 'rally'; id: number; x: number; y: number }
  | { c: 'aim'; id: number; aim: Aim }
  | { c: 'power'; k: PowerId; x: number; y: number }
  | { c: 'move'; x: number; y: number }
  | { c: 'ult'; x: number; y: number }
  | { c: 'post'; i: number }
  | { c: 'call' };
