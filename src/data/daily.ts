import type { Text } from '../core/i18n.ts';
import { rand, seedFrom } from '../core/rng.ts';
import { HERO_IDS } from './heroes.ts';
import { BRANCHES, type Mods } from './perks.ts';
import type { HeroId } from './types.ts';

export interface Twist {
  id: string;
  name: Text;
  desc: Text;
  apply: (m: Mods) => void;
}

export const TWISTS: readonly Twist[] = [
  { id: 'swift', name: ['Tailwind', '顺风'], desc: ['Enemies are 14% faster and have 12% less health.', '敌人快 14%，生命少 12%。'], apply: (m) => { m.enemySpeed *= 1.14; m.enemyHp *= 0.88; } },
  { id: 'thick', name: ['Winter Coats', '厚冬衣'], desc: ['Enemies have 22% more health and walk 10% slower.', '敌人生命多 22%，走路慢 10%。'], apply: (m) => { m.enemyHp *= 1.22; m.enemySpeed *= 0.9; } },
  { id: 'oil', name: ['Oil Shortage', '灯油短缺'], desc: ['Posts cost double. Enemies in light take 40% more damage.', '点灯价钱翻倍。光中的敌人多受 40% 伤害。'], apply: (m) => { m.postCost *= 2; m.litBonus = Math.max(m.litBonus, 0.4); } },
  { id: 'powder', name: ['Powder Season', '火药旺季'], desc: ['Blasts do 35% more damage, arrows 15% less.', '爆炸伤害 +35%，箭矢伤害 -15%。'], apply: (m) => { m.crackerDmg += 0.35; m.archerDmg -= 0.15; } },
  { id: 'ink', name: ['Fresh Ink', '新墨'], desc: ['Magic does 30% more damage. Fighters have 20% less health.', '法术伤害 +30%，武师生命 -20%。'], apply: (m) => { m.shrineDmg += 0.3; m.menHp -= 0.2; } },
  { id: 'dumplings', name: ['Dumplings for All', '人人有饺子'], desc: ['Fighters have 45% more health and return sooner. Towers cost 8% more.', '武师生命 +45%，归队更快。塔贵 8%。'], apply: (m) => { m.menHp += 0.45; m.menBack *= 0.8; m.towerCost *= 1.08; } },
  { id: 'loud', name: ['Loud Village', '热闹村子'], desc: ['Powers are ready 40% sooner. You start with 80 fewer coins.', '技能冷却 -40%。开局少 80 铜钱。'], apply: (m) => { m.powerCd *= 0.6; m.startGold -= 80; } },
  { id: 'early', name: ['Red Envelopes', '红包'], desc: ['You start with 220 more coins. Enemies drop 18% less.', '开局多 220 铜钱。敌人掉落少 18%。'], apply: (m) => { m.startGold += 220; m.bounty *= 0.82; } },
  { id: 'hawk', name: ['Clear Air', '空气清新'], desc: ['Archer towers and shrines reach 14% farther. Light reaches 14% less.', '箭楼与符坛射程 +14%，光照范围 -14%。'], apply: (m) => { m.archerRange += 0.14; m.shrineRange += 0.14; m.lightRadius -= 0.14; } },
];

/** The day as people here see it, not in UTC. */
export const today = (d = new Date()): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export interface Daily {
  level: number;
  seed: number;
  hero: HeroId;
  twists: [Twist, Twist];
  /** Today's rules, and the first three skills of every branch, whatever the player has learned. */
  mods: (m: Mods) => void;
}
/** The same night for everyone on the same date: the map, the enemies, the hero, the skills and two rules. */
export const dailyOf = (day: string, levels: number): Daily => {
  const g = { rng: seedFrom(`daily:${day}`) }, level = Math.floor(rand(g) * levels), a = Math.floor(rand(g) * TWISTS.length);
  const b = (a + 1 + Math.floor(rand(g) * (TWISTS.length - 1))) % TWISTS.length;
  const twists: [Twist, Twist] = [TWISTS[a]!, TWISTS[b]!], hero = HERO_IDS[Math.floor(rand(g) * HERO_IDS.length)]!;
  return {
    level, seed: seedFrom(`night:${day}`), hero, twists,
    mods: (m) => {
      for (const b2 of BRANCHES) for (const p of b2.perks.slice(0, 3)) p.apply(m);
      for (const t of twists) t.apply(m);
    },
  };
};
