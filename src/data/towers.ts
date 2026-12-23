import type { Text } from '../core/i18n.ts';
import type { MasteryId, TowerId } from './types.ts';

export type DmgType = 'phys' | 'magic' | 'blast' | 'fire' | 'true';

export interface TowerLevel {
  cost: number;
  /** Reach in map units. For Guard Halls: how far the rally flag can go. */
  range: number;
  dmg: readonly [number, number];
  /** Seconds between attacks. */
  rate: number;
  type: DmgType;
  /** Blast radius. */
  splash?: number;
  air: boolean;
  ground: boolean;
  /** Radius of light the building gives. */
  light?: number;
  /** Damage per second to everything in its light. */
  burn?: number;
  /** Guard Halls. */
  men?: { hp: number; armor: number; dodge?: number; n: number; back: number };
  /** Share of armor ignored. */
  pierce?: number;
}

export interface TowerDef {
  id: TowerId;
  name: Text;
  role: Text;
  levels: readonly [TowerLevel, TowerLevel, TowerLevel];
  masteries: readonly [MasteryId, MasteryId];
}

export interface SkillDef {
  name: Text;
  /** {a} and {b} are filled from `a` and `b` at the current level. */
  desc: Text;
  cost: readonly number[];
  a: readonly number[];
  b?: readonly number[];
}

export interface MasteryDef extends TowerLevel {
  id: MasteryId;
  of: TowerId;
  name: Text;
  desc: Text;
  skills: readonly [SkillDef, SkillDef];
}

export const TOWERS: Record<TowerId, TowerDef> = {
  archer: {
    id: 'archer',
    name: ['Archer Pavilion', '箭楼'],
    role: ['Quick arrows. Reaches flyers.', '射速快，能打飞行敌人。'],
    levels: [
      { cost: 70, range: 5.6, dmg: [5, 8], rate: 0.85, type: 'phys', air: true, ground: true },
      { cost: 100, range: 6.1, dmg: [9, 14], rate: 0.75, type: 'phys', air: true, ground: true },
      { cost: 150, range: 6.6, dmg: [15, 22], rate: 0.65, type: 'phys', air: true, ground: true },
    ],
    masteries: ['repeater', 'moonbow'],
  },
  guard: {
    id: 'guard',
    name: ['Guard Hall', '武馆'],
    role: ['Trains three fighters who hold the road.', '派出三名武师守住道路。'],
    levels: [
      { cost: 70, range: 5, dmg: [2, 4], rate: 1, type: 'phys', air: false, ground: true, men: { hp: 55, armor: 0, n: 3, back: 10 } },
      { cost: 100, range: 5, dmg: [4, 7], rate: 1, type: 'phys', air: false, ground: true, men: { hp: 105, armor: 0.15, n: 3, back: 10 } },
      { cost: 150, range: 5.3, dmg: [8, 12], rate: 1, type: 'phys', air: false, ground: true, men: { hp: 170, armor: 0.3, n: 3, back: 10 } },
    ],
    masteries: ['monks', 'clay'],
  },
  shrine: {
    id: 'shrine',
    name: ['Talisman Shrine', '符坛'],
    role: ['Magic that ignores armour.', '法术伤害，无视护甲。'],
    levels: [
      { cost: 100, range: 5.6, dmg: [13, 21], rate: 1.5, type: 'magic', air: true, ground: true },
      { cost: 150, range: 6.1, dmg: [28, 44], rate: 1.5, type: 'magic', air: true, ground: true },
      { cost: 220, range: 6.6, dmg: [52, 80], rate: 1.5, type: 'magic', air: true, ground: true },
    ],
    masteries: ['thunder', 'pagoda'],
  },
  cracker: {
    id: 'cracker',
    name: ['Firecracker Works', '炮仗坊'],
    role: ['Slow, loud blasts. Hits groups on the ground.', '射速慢，范围爆炸，只打地面。'],
    levels: [
      { cost: 125, range: 6.2, dmg: [16, 28], rate: 3, type: 'blast', splash: 1.4, air: false, ground: true },
      { cost: 190, range: 6.7, dmg: [36, 58], rate: 2.9, type: 'blast', splash: 1.5, air: false, ground: true },
      { cost: 280, range: 7.2, dmg: [64, 100], rate: 2.8, type: 'blast', splash: 1.65, air: false, ground: true },
    ],
    masteries: ['hive', 'drum'],
  },
  lantern: {
    id: 'lantern',
    name: ['Lantern House', '灯楼'],
    role: ['Lights the road and burns everything in its glow.', '照亮道路，灼烧光圈内的所有敌人。'],
    levels: [
      { cost: 80, range: 4, dmg: [0, 0], rate: 0, type: 'true', air: true, ground: true, light: 4, burn: 4 },
      { cost: 120, range: 4.5, dmg: [0, 0], rate: 0, type: 'true', air: true, ground: true, light: 4.5, burn: 9 },
      { cost: 180, range: 5, dmg: [0, 0], rate: 0, type: 'true', air: true, ground: true, light: 5, burn: 16 },
    ],
    masteries: ['sky', 'mirror'],
  },
};

export const MASTERIES: Record<MasteryId, MasteryDef> = {
  repeater: {
    id: 'repeater', of: 'archer', name: ['Repeater Loft', '连弩楼'],
    desc: ['A wall of bolts that never stops. Weak against heavy armour.', '弩箭连发不停。对重甲较弱。'],
    cost: 230, range: 6.7, dmg: [12, 18], rate: 0.24, type: 'phys', air: true, ground: true,
    skills: [
      { name: ['Fire Arrows', '火箭'], desc: ['Bolts set enemies alight: {a} damage a second for 3 s.', '弩箭点燃敌人，每秒 {a} 点伤害，持续 3 秒。'], cost: [120, 100, 100], a: [9, 17, 26] },
      { name: ['Bolt Storm', '箭雨'], desc: ['Every 11 s, {a} bolts at once across everything in reach.', '每 11 秒向范围内敌人齐射 {a} 支弩箭。'], cost: [180, 140, 140], a: [14, 22, 32] },
    ],
  },
  moonbow: {
    id: 'moonbow', of: 'archer', name: ['Moonbow Terrace', '射月台'],
    desc: ['One archer, very far, very hard. Half of armour means nothing to them.', '一名神射手，射程极远，威力极大，无视一半护甲。'],
    cost: 230, range: 9.2, dmg: [58, 88], rate: 1.35, type: 'phys', air: true, ground: true, pierce: 0.5,
    skills: [
      { name: ['Tenth Sun', '射日'], desc: ['Every 15 s, a golden arrow at the toughest enemy for {a} true damage.', '每 15 秒对最强的敌人射出金箭，造成 {a} 点真实伤害。'], cost: [200, 170, 170], a: [260, 460, 720] },
      { name: ['Moonmark', '月华'], desc: ['Hits make the target shine for {a} s and add {b}% damage.', '命中后目标发光 {a} 秒，伤害提高 {b}%。'], cost: [120, 110], a: [3, 5], b: [10, 25] },
    ],
  },
  monks: {
    id: 'monks', of: 'guard', name: ['Monks\' Court', '武僧院'],
    desc: ['Three staff fighters who dodge, sweep and patch themselves up.', '三名棍僧，擅长闪避和横扫，还能自己疗伤。'],
    cost: 230, range: 5.6, dmg: [15, 23], rate: 0.8, type: 'phys', air: false, ground: true, men: { hp: 240, armor: 0.2, dodge: 0.3, n: 3, back: 10 },
    skills: [
      { name: ['Bell Palm', '金钟掌'], desc: ['Every 8 s each monk strikes the ground: {a} damage around, stun 1.2 s.', '每 8 秒每名武僧震地一击，对周围造成 {a} 点伤害并眩晕 1.2 秒。'], cost: [170, 140, 140], a: [40, 75, 120] },
      { name: ['Inner Calm', '运气'], desc: ['Below half health, a monk heals {a}% once every 10 s.', '生命低于一半时回复 {a}%，每 10 秒一次。'], cost: [120, 100, 100], a: [25, 40, 60] },
    ],
  },
  clay: {
    id: 'clay', of: 'guard', name: ['Clay Army', '兵马俑'],
    desc: ['Terracotta soldiers. Slow to fall, and they get back up.', '陶俑武士，极难打倒，倒下后还会重新站起。'],
    cost: 250, range: 5.3, dmg: [16, 26], rate: 1.25, type: 'phys', air: false, ground: true, men: { hp: 390, armor: 0.5, n: 3, back: 12 },
    skills: [
      { name: ['Kiln-Fired', '窑变'], desc: ['Armour +{a}%. Attackers take back {b}% of their blow.', '护甲 +{a}%，反弹 {b}% 受到的伤害。'], cost: [140, 120, 120], a: [8, 14, 20], b: [20, 35, 50] },
      { name: ['The General', '将军俑'], desc: ['A fourth soldier with {a} health and a halberd that hits everyone near.', '增派一名 {a} 生命的将军，长戟横扫周围敌人。'], cost: [240, 160, 160], a: [650, 950, 1300] },
    ],
  },
  thunder: {
    id: 'thunder', of: 'shrine', name: ['Thunder Altar', '雷坛'],
    desc: ['Lightning that jumps from one enemy to the next.', '闪电会在敌人之间跳跃。'],
    cost: 280, range: 6.9, dmg: [48, 74], rate: 1.25, type: 'magic', air: true, ground: true,
    skills: [
      { name: ['Five Thunders', '五雷法'], desc: ['Every 13 s, a strike on the thickest crowd: {a} damage, stun 1.5 s.', '每 13 秒劈向最密集的敌群，造成 {a} 点伤害并眩晕 1.5 秒。'], cost: [200, 160, 160], a: [110, 200, 320] },
      { name: ['Copper Wire', '引雷'], desc: ['Lightning jumps to {a} more enemies.', '闪电多跳跃 {a} 个敌人。'], cost: [150, 130, 130], a: [1, 2, 4] },
    ],
  },
  pagoda: {
    id: 'pagoda', of: 'shrine', name: ['Sealing Pagoda', '镇妖塔'],
    desc: ['Slow, crushing seals. Can swallow a demon whole.', '重印缓慢而沉重，还能把妖怪整个收进塔里。'],
    cost: 300, range: 7, dmg: [115, 175], rate: 2.3, type: 'magic', air: true, ground: true,
    skills: [
      { name: ['Swallow', '收妖'], desc: ['Pulls in one enemy with up to {a} health, gone for good. Every {b} s. Not bosses.', '收走一名生命不超过 {a} 的敌人，每 {b} 秒一次。对首领无效。'], cost: [260, 180, 180], a: [500, 1000, 2000], b: [20, 17, 14] },
      { name: ['Mountain\'s Weight', '泰山印'], desc: ['Everything in reach walks {a}% slower.', '范围内所有敌人移动速度降低 {a}%。'], cost: [150, 130, 130], a: [14, 22, 32] },
    ],
  },
  hive: {
    id: 'hive', of: 'cracker', name: ['Rocket Hive', '一窝蜂'],
    desc: ['Eight fire arrows at a time, at anything, even in the air.', '一次齐射八支火箭，天上地下都能打。'],
    cost: 330, range: 8, dmg: [19, 31], rate: 3.2, type: 'blast', splash: 0.95, air: true, ground: true,
    skills: [
      { name: ['Fire Crow', '神火飞鸦'], desc: ['Every 12 s, a crow-shaped bomb for {a} damage.', '每 12 秒放出一只火鸦，造成 {a} 点范围伤害。'], cost: [220, 180, 180], a: [190, 330, 520] },
      { name: ['More Powder', '加料'], desc: ['Rockets hit {a}% harder and burst wider.', '火箭伤害提高 {a}%，爆炸范围更大。'], cost: [170, 150, 150], a: [18, 36, 60] },
    ],
  },
  drum: {
    id: 'drum', of: 'cracker', name: ['Drum Tower', '鼓楼'],
    desc: ['Every beat shakes the ground all around it.', '每一声鼓响都震动四周的地面。'],
    cost: 320, range: 4.9, dmg: [46, 70], rate: 2.5, type: 'blast', air: false, ground: true,
    skills: [
      { name: ['Marching Beat', '战鼓'], desc: ['Towers within 6 attack {a}% faster.', '6 格内的塔攻击速度提高 {a}%。'], cost: [180, 140, 140], a: [10, 17, 25] },
      { name: ['Thunderclap', '惊雷'], desc: ['Every fourth beat stuns for {a} s.', '每第四下鼓声眩晕敌人 {a} 秒。'], cost: [180, 150, 150], a: [1, 1.5, 2.1] },
    ],
  },
  sky: {
    id: 'sky', of: 'lantern', name: ['Sky Lantern Loft', '天灯阁'],
    desc: ['Sends up little fires that find their own way to the enemy.', '放出天灯，自己飘向敌人后爆燃。'],
    cost: 260, range: 5.5, dmg: [40, 62], rate: 1.6, type: 'fire', splash: 1.15, air: true, ground: true, light: 5.5, burn: 18,
    skills: [
      { name: ['New Year Wishes', '祈愿'], desc: ['Earns {a} coins at the start of every wave.', '每波开始时获得 {a} 枚铜钱。'], cost: [150, 150, 150], a: [22, 40, 60] },
      { name: ['Ember Rain', '火雨'], desc: ['Each burst leaves fire on the ground: {a} damage a second for 3 s.', '落点留下火焰，每秒 {a} 点伤害，持续 3 秒。'], cost: [160, 140, 140], a: [11, 20, 32] },
    ],
  },
  mirror: {
    id: 'mirror', of: 'lantern', name: ['Demon Mirror', '照妖镜'],
    desc: ['One beam that grows hotter the longer it holds.', '一束强光，照得越久越烫。'],
    cost: 300, range: 5.2, dmg: [36, 210], rate: 0, type: 'magic', air: true, ground: true, light: 5.2, burn: 14,
    skills: [
      { name: ['True Shape', '现形'], desc: ['The target loses {a}% of its armour and magic resistance.', '目标失去 {a}% 的护甲和法抗。'], cost: [170, 140, 140], a: [35, 60, 85] },
      { name: ['Split Light', '分光'], desc: ['The beam also catches {a} more, at 60% strength.', '光束额外照射 {a} 个目标，威力为 60%。'], cost: [220, 200], a: [1, 2] },
    ],
  },
};

export const TOWER_IDS: readonly TowerId[] = ['archer', 'guard', 'shrine', 'cracker', 'lantern'];
export const MASTERY_IDS = Object.keys(MASTERIES) as MasteryId[];
