import type { Text } from '../core/i18n.ts';

/** Everything a perk, a difficulty or a daily twist can change. Multipliers start at 1, additions at 0. */
export interface Mods {
  archerRange: number; archerDmg: number; archerPierce: number; archerTwin: number;
  menHp: number; menArmor: number; menBack: number; menStand: number; rally: number;
  shrineRange: number; shrineDmg: number; shrineCost: number; shrineSlow: number; shrinePierce: number;
  crackerSplash: number; crackerDmg: number; crackerCost: number; crackerStun: number; crackerLight: number;
  postCost: number; litBonus: number; lightRadius: number; relight: number; startLit: number; burn: number;
  rainDmg: number; rainMore: number; militiaHp: number; militiaMore: number; powerCd: number; danceLen: number;
  enemyHp: number; enemySpeed: number; enemyDmg: number; bounty: number; startGold: number; heroDmg: number; heroHp: number; towerCost: number;
}
export const baseMods = (): Mods => ({
  archerRange: 1, archerDmg: 1, archerPierce: 0, archerTwin: 0,
  menHp: 1, menArmor: 0, menBack: 1, menStand: 0, rally: 1,
  shrineRange: 1, shrineDmg: 1, shrineCost: 1, shrineSlow: 0, shrinePierce: 0,
  crackerSplash: 1, crackerDmg: 1, crackerCost: 1, crackerStun: 0, crackerLight: 0,
  postCost: 1, litBonus: 0.2, lightRadius: 1, relight: 0, startLit: 0, burn: 1,
  rainDmg: 1, rainMore: 0, militiaHp: 1, militiaMore: 0, powerCd: 1, danceLen: 1,
  enemyHp: 1, enemySpeed: 1, enemyDmg: 1, bounty: 1, startGold: 0, heroDmg: 1, heroHp: 1, towerCost: 1,
});

export interface Perk {
  name: Text;
  desc: Text;
  cost: number;
  apply: (m: Mods) => void;
}
export interface Branch {
  id: string;
  name: Text;
  color: string;
  perks: readonly [Perk, Perk, Perk, Perk, Perk];
}

export const BRANCHES: readonly Branch[] = [
  {
    id: 'bow', name: ['Bow', '弓'], color: '#8fb552',
    perks: [
      { name: ['Good Eyes', '好眼力'], desc: ['Archer towers reach 8% farther.', '箭楼射程 +8%。'], cost: 1, apply: (m) => { m.archerRange += 0.08; } },
      { name: ['Goose Feathers', '雁翎'], desc: ['Arrows do 8% more damage.', '箭矢伤害 +8%。'], cost: 1, apply: (m) => { m.archerDmg += 0.08; } },
      { name: ['Bodkin Points', '破甲箭头'], desc: ['Arrows ignore 12% of armour.', '箭矢无视 12% 护甲。'], cost: 2, apply: (m) => { m.archerPierce += 0.12; } },
      { name: ['High Ground', '居高临下'], desc: ['Another 7% reach.', '射程再 +7%。'], cost: 2, apply: (m) => { m.archerRange += 0.07; } },
      { name: ['Twin Nock', '双箭齐发'], desc: ['One arrow in eight brings a friend.', '八分之一的概率多射一箭。'], cost: 3, apply: (m) => { m.archerTwin += 0.125; } },
    ],
  },
  {
    id: 'fist', name: ['Fist', '拳'], color: '#e2954a',
    perks: [
      { name: ['Breakfast', '吃饱再打'], desc: ['Fighters have 10% more health.', '武师生命 +10%。'], cost: 1, apply: (m) => { m.menHp += 0.1; } },
      { name: ['Padded Vests', '棉甲'], desc: ['Fighters get 6% more armour.', '武师护甲 +6%。'], cost: 1, apply: (m) => { m.menArmor += 0.06; } },
      { name: ['Back on Your Feet', '站起来'], desc: ['Fighters return 20% sooner. Rally flags reach 15% farther.', '武师归队快 20%，集结范围 +15%。'], cost: 2, apply: (m) => { m.menBack *= 0.8; m.rally += 0.15; } },
      { name: ['Horse Stance', '马步'], desc: ['Another 15% health.', '生命再 +15%。'], cost: 2, apply: (m) => { m.menHp += 0.15; } },
      { name: ['Not Yet', '还没完'], desc: ['The blow that would drop a fighter leaves them standing for one more second.', '致命一击后，武师还能多撑一秒。'], cost: 3, apply: (m) => { m.menStand = 1; } },
    ],
  },
  {
    id: 'brush', name: ['Brush', '笔'], color: '#5fb0c8',
    perks: [
      { name: ['Steady Hand', '稳笔'], desc: ['Shrines reach 7% farther.', '符坛射程 +7%。'], cost: 1, apply: (m) => { m.shrineRange += 0.07; } },
      { name: ['Cinnabar Ink', '朱砂墨'], desc: ['Magic does 8% more damage.', '法术伤害 +8%。'], cost: 1, apply: (m) => { m.shrineDmg += 0.08; } },
      { name: ['Paper in Bulk', '批发黄纸'], desc: ['Shrines cost 9% less.', '符坛造价 -9%。'], cost: 2, apply: (m) => { m.shrineCost *= 0.91; } },
      { name: ['Wet Ink', '墨未干'], desc: ['Talismans slow what they hit by 15% for a second.', '符咒命中后减速 15%，持续 1 秒。'], cost: 2, apply: (m) => { m.shrineSlow = 0.15; } },
      { name: ['Master\'s Seal', '祖师印'], desc: ['10% more damage, and a quarter of magic resistance is ignored.', '伤害 +10%，无视四分之一法抗。'], cost: 3, apply: (m) => { m.shrineDmg += 0.1; m.shrinePierce = 0.25; } },
    ],
  },
  {
    id: 'powder', name: ['Powder', '火药'], color: '#d8512f',
    perks: [
      { name: ['Bigger Paper Tubes', '大号纸筒'], desc: ['Blasts are 9% wider.', '爆炸范围 +9%。'], cost: 1, apply: (m) => { m.crackerSplash += 0.09; } },
      { name: ['Dry Storage', '防潮库'], desc: ['Blasts do 9% more damage.', '爆炸伤害 +9%。'], cost: 1, apply: (m) => { m.crackerDmg += 0.09; } },
      { name: ['Family Discount', '亲友价'], desc: ['Firecracker towers cost 9% less.', '炮仗坊造价 -9%。'], cost: 2, apply: (m) => { m.crackerCost *= 0.91; } },
      { name: ['Extra Loud', '特别响'], desc: ['One blast in ten stuns for a second.', '十分之一的概率眩晕 1 秒。'], cost: 2, apply: (m) => { m.crackerStun = 0.1; } },
      { name: ['Afterglow', '余辉'], desc: ['Blasts leave the ground lit for 2 s and do 8% more damage.', '爆炸后地面发光 2 秒，伤害再 +8%。'], cost: 3, apply: (m) => { m.crackerLight = 2; m.crackerDmg += 0.08; } },
    ],
  },
  {
    id: 'flame', name: ['Flame', '灯火'], color: '#ffbf4d',
    perks: [
      { name: ['Cheap Oil', '便宜灯油'], desc: ['Lighting a post costs half.', '点亮灯柱半价。'], cost: 1, apply: (m) => { m.postCost *= 0.5; } },
      { name: ['Clean Glass', '擦亮灯罩'], desc: ['All light reaches 8% farther.', '所有光照范围 +8%。'], cost: 1, apply: (m) => { m.lightRadius += 0.08; } },
      { name: ['Long Wick', '长灯芯'], desc: ['Posts that were put out light again after 14 s.', '被扑灭的灯柱 14 秒后自动复燃。'], cost: 2, apply: (m) => { m.relight = 14; } },
      { name: ['Nowhere to Hide', '无处可藏'], desc: ['Enemies in light take 28% more damage instead of 20%.', '光中的敌人多受 28% 伤害，原为 20%。'], cost: 2, apply: (m) => { m.litBonus = 0.28; } },
      { name: ['Eternal Flame', '长明灯'], desc: ['Every level starts with all posts lit. Lantern Houses burn 15% hotter.', '开局所有灯柱已点亮，灯楼灼烧 +15%。'], cost: 3, apply: (m) => { m.startLit = 1; m.burn += 0.15; } },
    ],
  },
  {
    id: 'folk', name: ['Village', '乡里'], color: '#c98ad0',
    perks: [
      { name: ['Longer Strings', '更长的鞭炮'], desc: ['Firecracker Rain lasts four bursts longer.', '爆竹雨多炸四响。'], cost: 1, apply: (m) => { m.rainMore += 4; } },
      { name: ['Pot Lids', '锅盖当盾'], desc: ['Militia have 60% more health.', '乡勇生命 +60%。'], cost: 1, apply: (m) => { m.militiaHp += 0.6; } },
      { name: ['Everybody Helps', '众人拾柴'], desc: ['Powers are ready 12% sooner.', '技能冷却 -12%。'], cost: 2, apply: (m) => { m.powerCd *= 0.88; } },
      { name: ['Bring a Cousin', '叫上表哥'], desc: ['A third villager joins the militia.', '乡勇多来一位。'], cost: 2, apply: (m) => { m.militiaMore += 1; } },
      { name: ['Festival Night', '大年夜'], desc: ['Firecracker Rain does 40% more damage and the lion dances 40% farther.', '爆竹雨伤害 +40%，舞狮距离 +40%。'], cost: 3, apply: (m) => { m.rainDmg += 0.4; m.danceLen += 0.4; } },
    ],
  },
];

export type Difficulty = 'easy' | 'normal' | 'hard';
export const DIFFICULTY: Record<Difficulty, { name: Text; desc: Text; apply: (m: Mods) => void }> = {
  easy: { name: ['Quiet Night', '平安夜'], desc: ['For the story and the view.', '看看故事，看看风景。'], apply: (m) => { m.enemyHp *= 0.68; m.enemyDmg *= 0.8; m.startGold += 80; m.bounty *= 1.1; } },
  normal: { name: ['Long Night', '长夜'], desc: ['As intended.', '标准难度。'], apply: () => undefined },
  hard: { name: ['Bitter Night', '寒夜'], desc: ['More health, faster feet. For people who read tooltips.', '敌人更硬更快，适合会看说明的人。'], apply: (m) => { m.enemyHp *= 1.2; m.enemySpeed *= 1.05; m.enemyDmg *= 1.15; } },
};
