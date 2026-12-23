import type { Text } from '../core/i18n.ts';
import type { EnemyId } from './types.ts';

export interface EnemyDef {
  id: EnemyId;
  name: Text;
  desc: Text;
  /** Short facts for the card and the codex. */
  traits: readonly Text[];
  hp: number;
  speed: number;
  armor: number;
  resist: number;
  dmg: readonly [number, number];
  rate: number;
  bounty: number;
  lives: number;
  /** Body radius on the map. */
  r: number;
  fly?: boolean;
  boss?: boolean;
  big?: boolean;
  /** Can't be held by fighters. */
  free?: boolean;
  /** Attack distance for those who throw things. */
  reach?: number;
  /** Damage taken from blast and fire is multiplied by this. */
  tinder?: number;
  /** Budget weight for made-up waves. */
  cost: number;
}

const T = {
  fast: ['Fast', '速度快'],
  armor: ['Armoured: use magic', '有护甲：用法术'],
  heavy: ['Heavy armour: use magic or light', '重甲：用法术或灯光'],
  warded: ['Resists magic', '有法抗'],
  fly: ['Flies: fighters can\'t hold it', '会飞：武师拦不住'],
  strong: ['Hits hard', '攻击凶猛'],
  tough: ['Very tough', '非常耐打'],
  swarm: ['Comes in crowds', '成群出现'],
  burn: ['Burns easily', '怕火'],
} satisfies Record<string, Text>;

export const ENEMIES: Record<EnemyId, EnemyDef> = {
  imp: {
    id: 'imp', name: ['Mountain Imp', '山魈'], desc: ['Small, rude and always hungry. They come down first because they are chased from behind.', '个子小，脾气坏，永远吃不饱。它们最先下山，是因为后面有更可怕的在赶。'],
    traits: [T.swarm], hp: 40, speed: 1.2, armor: 0, resist: 0, dmg: [2, 4], rate: 1, bounty: 5, lives: 1, r: 0.36, cost: 3,
  },
  fox: {
    id: 'fox', name: ['Ash Fox', '灰狐'], desc: ['Runs low and fast. Miss once and it is already at the gate.', '贴地疾跑。慢一步，它就到村口了。'],
    traits: [T.fast], hp: 58, speed: 2.25, armor: 0, resist: 0, dmg: [3, 5], rate: 0.8, bounty: 7, lives: 1, r: 0.4, cost: 5,
  },
  boar: {
    id: 'boar', name: ['Stoneback Boar', '石背猪'], desc: ['Years of mud have baked into a shell. With a run-up, its first blow lands like a cart.', '满身泥巴年久成壳。只要跑起来，第一下就像被牛车撞上。'],
    traits: [T.armor, ['First hit after a run is triple', '冲刺后第一击造成三倍伤害']], hp: 185, speed: 0.95, armor: 0.42, resist: 0, dmg: [7, 12], rate: 1.2, bounty: 13, lives: 1, r: 0.5, cost: 13,
  },
  crow: {
    id: 'crow', name: ['Night Crow', '夜鸦'], desc: ['Steals washing, coins and, if you let it, the year.', '偷衣服，偷铜钱，一不留神，把年也偷走。'],
    traits: [T.fly], hp: 62, speed: 1.6, armor: 0, resist: 0, dmg: [0, 0], rate: 1, bounty: 9, lives: 1, r: 0.42, fly: true, cost: 8,
  },
  shade: {
    id: 'shade', name: ['Shade', '影子'], desc: ['A shadow with nobody attached. Out of the light, there is nothing to aim at.', '没有主人的影子。不在光里，就没有东西可瞄准。'],
    traits: [['Towers only see it in light', '只有在光里才会被塔发现'], T.warded], hp: 115, speed: 1.3, armor: 0, resist: 0.3, dmg: [5, 8], rate: 1, bounty: 11, lives: 1, r: 0.4, cost: 12,
  },
  moth: {
    id: 'moth', name: ['Lamp Moth', '扑灯蛾'], desc: ['Loves lanterns so much that it hugs them until they go out.', '爱灯爱得要命，非要抱到灯灭为止。'],
    traits: [T.fly, ['Puts out lantern posts', '会扑灭灯柱']], hp: 84, speed: 1.35, armor: 0, resist: 0.2, dmg: [0, 0], rate: 1, bounty: 11, lives: 1, r: 0.42, fly: true, cost: 11,
  },
  ogre: {
    id: 'ogre', name: ['Cave Ogre', '山都'], desc: ['Carries a tree as a walking stick. Uses it for other things too.', '拿整棵树当拐杖，也拿它做别的事。'],
    traits: [T.tough, ['Swings at everyone near', '横扫周围的武师'], ['Costs 2 lanterns', '漏过扣 2 盏灯']], hp: 780, speed: 0.72, armor: 0, resist: 0, dmg: [22, 36], rate: 1.9, bounty: 34, lives: 2, r: 0.72, big: true, cost: 40,
  },
  witch: {
    id: 'witch', name: ['Fox Witch', '狐巫'], desc: ['Has read one medical book, badly, and practises on her friends.', '读过一本医书，没读懂，就拿同伴练手。'],
    traits: [['Heals others', '治疗同伴'], T.warded], hp: 250, speed: 1.0, armor: 0, resist: 0.5, dmg: [10, 16], rate: 1.6, bounty: 24, lives: 1, r: 0.44, reach: 3.6, cost: 26,
  },
  drowned: {
    id: 'drowned', name: ['Drowned Man', '水鬼'], desc: ['Climbs out wherever the road meets water. Keep it lit or it keeps healing.', '哪里有水就从哪里爬上来。不照着它，它就一直回血。'],
    traits: [['Rises from the water mid-road', '从半路的水里爬出'], ['Heals in the dark', '在黑暗中回血']], hp: 290, speed: 0.95, armor: 0.1, resist: 0, dmg: [10, 16], rate: 1.2, bounty: 17, lives: 1, r: 0.44, cost: 18,
  },
  bride: {
    id: 'bride', name: ['Paper Bride', '纸新娘'], desc: ['Folds her own wedding guests as she walks.', '边走边折纸，把宾客一个个折出来。'],
    traits: [['Folds Paper Servants', '不断折出纸人'], T.burn], hp: 400, speed: 0.85, armor: 0, resist: 0.25, dmg: [8, 12], rate: 1.2, bounty: 30, lives: 2, r: 0.46, tinder: 1.8, cost: 36,
  },
  paperman: {
    id: 'paperman', name: ['Paper Servant', '纸人'], desc: ['Very polite. Very flammable.', '很有礼貌，也很易燃。'],
    traits: [T.swarm, T.burn], hp: 44, speed: 1.3, armor: 0, resist: 0, dmg: [3, 5], rate: 1, bounty: 1, lives: 1, r: 0.34, tinder: 2, cost: 4,
  },
  toad: {
    id: 'toad', name: ['Money Toad', '金蟾'], desc: ['Someone\'s luck, running away. Hops over fighters. Pop it and it pays.', '不知是谁家跑掉的财运。会跳过武师，打到就赚到。'],
    traits: [['Pays a lot', '赏钱很多'], ['Jumps over fighters', '跳过武师'], ['Steals coins if it gets away', '逃走会偷走铜钱']], hp: 520, speed: 1.15, armor: 0.2, resist: 0.2, dmg: [0, 0], rate: 1, bounty: 85, lives: 1, r: 0.55, free: true, cost: 30,
  },
  skin: {
    id: 'skin', name: ['Painted Skin', '画皮'], desc: ['That was a neighbour a moment ago. Light shows what is under the paint.', '刚才明明还是邻居。灯一照，画皮下面的东西就露出来了。'],
    traits: [['Looks like a villager until lit', '被照到之前看起来像村民'], T.strong], hp: 350, speed: 1.35, armor: 0, resist: 0.2, dmg: [18, 28], rate: 0.9, bounty: 24, lives: 1, r: 0.42, cost: 27,
  },
  jiangshi: {
    id: 'jiangshi', name: ['Jiangshi', '僵尸'], desc: ['Stiff knees, long nails, last century\'s hat. Hops, and never slows down.', '膝盖不会弯，指甲特别长，戴着上个朝代的帽子。只会跳，而且从不减速。'],
    traits: [['Can\'t be slowed', '无法减速'], ['Heals when it drops a fighter', '打倒武师会回血']], hp: 460, speed: 1.05, armor: 0.2, resist: 0, dmg: [16, 26], rate: 1.1, bounty: 25, lives: 1, r: 0.44, cost: 30,
  },
  ghost: {
    id: 'ghost', name: ['Ghost Soldier', '阴兵'], desc: ['Still marching, three hundred years after the order was cancelled.', '军令三百年前就撤了，它们还在行军。'],
    traits: [T.heavy, ['Stronger in rank', '列队时更硬']], hp: 310, speed: 1.0, armor: 0.55, resist: 0, dmg: [12, 18], rate: 1.1, bounty: 20, lives: 1, r: 0.44, cost: 25,
  },
  drummer: {
    id: 'drummer', name: ['Bone Drummer', '骨鼓手'], desc: ['Keeps the march in time. The time is "faster".', '负责打拍子，而拍子只有一种：快点。'],
    traits: [['Speeds up everyone near', '让周围敌人加速']], hp: 380, speed: 1.0, armor: 0, resist: 0.3, dmg: [6, 10], rate: 1.2, bounty: 26, lives: 1, r: 0.48, cost: 28,
  },
  centipede: {
    id: 'centipede', name: ['Centipede', '蜈蚣精'], desc: ['Cut it in half and you have two problems.', '砍成两截，就有两个麻烦。'],
    traits: [['Every segment fights on alone', '每一节断开后都会继续前进'], T.armor], hp: 350, speed: 1.25, armor: 0.3, resist: 0, dmg: [14, 22], rate: 1, bounty: 20, lives: 1, r: 0.5, cost: 90,
  },
  segment: {
    id: 'segment', name: ['Centipede Segment', '蜈蚣节'], desc: ['Has not noticed that the head is gone.', '还没发现头已经不在了。'],
    traits: [T.armor], hp: 160, speed: 1.25, armor: 0.3, resist: 0, dmg: [6, 10], rate: 1, bounty: 6, lives: 1, r: 0.42, cost: 10,
  },
  lion: {
    id: 'lion', name: ['Stone Lion', '石狮'], desc: ['Guarded a temple door for so long that it forgot which side it was on.', '守庙门守得太久，忘了自己是哪边的。'],
    traits: [T.heavy, ['Cracks at half health: softer and faster', '半血时石壳碎裂：护甲降低，速度加快'], ['Costs 3 lanterns', '漏过扣 3 盏灯']], hp: 1450, speed: 0.6, armor: 0.78, resist: 0, dmg: [34, 52], rate: 1.7, bounty: 62, lives: 3, r: 0.76, big: true, cost: 95,
  },
  wraith: {
    id: 'wraith', name: ['Frost Wraith', '霜魂'], desc: ['Breathes on a tower and the hinges freeze shut.', '对着塔哈一口气，门轴就冻死了。'],
    traits: [['Freezes towers', '冻结附近的塔'], T.warded], hp: 440, speed: 0.95, armor: 0, resist: 0.6, dmg: [14, 22], rate: 1.6, bounty: 30, lives: 1, r: 0.46, reach: 3.6, cost: 38,
  },
  wolf: {
    id: 'wolf', name: ['Snow Wolf', '雪狼'], desc: ['One is a problem. Four are weather.', '一只是麻烦，四只就是天灾。'],
    traits: [T.fast, ['Stronger in a pack', '成群时更强']], hp: 285, speed: 1.95, armor: 0.1, resist: 0, dmg: [11, 17], rate: 0.8, bounty: 17, lives: 1, r: 0.46, cost: 22,
  },
  ninehead: {
    id: 'ninehead', name: ['Nine-Headed Bird', '九头鸟'], desc: ['Nine opinions, one pair of wings. The scream knocks fighters flat.', '九个脑袋九种意见，只有一对翅膀。叫声能震倒武师。'],
    traits: [T.fly, T.tough, ['Scream stuns fighters', '尖叫会震晕武师'], ['Costs 3 lanterns', '漏过扣 3 盏灯']], hp: 1300, speed: 0.95, armor: 0.1, resist: 0.2, dmg: [0, 0], rate: 1, bounty: 70, lives: 3, r: 0.8, fly: true, big: true, cost: 90,
  },
  kui: {
    id: 'kui', name: ['Kui', '夔'], desc: ['One leg, a voice like thunder. Each landing shuts down the towers around it.', '只有一条腿，声如雷鸣。每次落地，周围的塔都会停摆。'],
    traits: [T.tough, ['Stomp stops towers and fighters', '跺脚让塔和武师停摆'], ['Costs 4 lanterns', '漏过扣 4 盏灯']], hp: 3100, speed: 0.62, armor: 0.25, resist: 0.25, dmg: [45, 70], rate: 2, bounty: 110, lives: 4, r: 0.86, big: true, cost: 190,
  },
  boarking: {
    id: 'boarking', name: ['The Boar King', '猪王'], desc: ['Has eaten four harvests and is on his way to the fifth.', '已经吃掉四年的收成，正赶着去吃第五年的。'],
    traits: [T.armor, ['Charges through fighters', '冲锋撞开武师']], hp: 3800, speed: 0.62, armor: 0.35, resist: 0, dmg: [40, 60], rate: 1.8, bounty: 200, lives: 20, r: 1.05, boss: true, big: true, cost: 260,
  },
  foxqueen: {
    id: 'foxqueen', name: ['Nine-Tailed Fox', '九尾狐'], desc: ['The bride, the matchmaker and all the guests. Never look for her where she was.', '新娘是她，媒人是她，宾客也都是她。别在原来的地方找她。'],
    traits: [T.warded, ['Splits into illusions', '化出分身'], ['Foxfire puts out lanterns', '狐火会灭灯']], hp: 8900, speed: 0.62, armor: 0.1, resist: 0.45, dmg: [45, 70], rate: 1.4, bounty: 400, lives: 20, r: 0.95, boss: true, big: true, cost: 600,
  },
  taotie: {
    id: 'taotie', name: ['Taotie', '饕餮'], desc: ['All mouth. It ate its own body long ago and is still hungry.', '整个就是一张嘴。很久以前吃掉了自己的身体，还是饿。'],
    traits: [T.tough, ['Eats fighters to heal', '吞食武师回血'], ['Swallows towers for a while', '把塔含在嘴里一阵子']], hp: 17500, speed: 0.55, armor: 0.3, resist: 0.3, dmg: [80, 120], rate: 1.9, bounty: 600, lives: 20, r: 1.2, boss: true, big: true, cost: 1000,
  },
  nian: {
    id: 'nian', name: ['Nian', '年兽'], desc: ['The reason for red paper, for firecrackers, for staying awake. It comes once a year, and this is the night.', '贴红纸、放爆竹、守岁不睡，都是因为它。一年只来一次，就是今晚。'],
    traits: [T.tough, ['Its roar puts out every lantern', '怒吼会灭掉所有灯'], ['Terrified of firecrackers', '最怕爆竹']], hp: 30000, speed: 0.58, armor: 0.25, resist: 0.25, dmg: [110, 160], rate: 1.8, bounty: 1000, lives: 20, r: 1.35, boss: true, big: true, tinder: 1.4, cost: 1800,
  },
};

export const ENEMY_IDS = Object.keys(ENEMIES) as EnemyId[];
