import type { Text } from '../core/i18n.ts';
import type { DmgType } from './towers.ts';
import type { HeroId, PowerId } from './types.ts';

export interface HeroSkill {
  name: Text;
  desc: Text;
  /** Seconds between uses. 0 means always on. */
  cd: number;
}

export interface HeroDef {
  id: HeroId;
  name: Text;
  title: Text;
  bio: Text;
  hp: readonly [base: number, perLevel: number];
  dmg: readonly [lo: number, hi: number, loUp: number, hiUp: number];
  rate: number;
  armor: number;
  dodge?: number;
  speed: number;
  /** Attack distance. Above 1.5 the hero throws things. */
  reach: number;
  type: DmgType;
  splash?: number;
  /** Light the hero carries. */
  light?: number;
  back: number;
  skills: readonly [HeroSkill, HeroSkill];
  ult: HeroSkill & { aim?: number };
  /** Finish this level to unlock. 0 is there from the start. */
  unlock: number;
  /** Things they say. */
  quips: readonly Text[];
}

export const HERO_MAX = 10;
/** Experience needed for levels 2..10. */
export const HERO_XP: readonly number[] = [30, 80, 150, 245, 370, 530, 730, 980, 1280];

export const HEROES: Record<HeroId, HeroDef> = {
  mei: {
    id: 'mei', name: ['Mei', '小梅'], title: ['The Lamplighter', '点灯人'],
    bio: ['Has lit every lantern in the village since she was six. Any dark post she walks past lights up by itself, mostly out of habit.', '六岁起就负责点亮全村的灯。灭了的灯柱，她路过就会亮，主要是习惯了。'],
    hp: [250, 30], dmg: [10, 16, 2.6, 3.8], rate: 1, armor: 0.1, speed: 3.3, reach: 4.2, type: 'fire', light: 2.6, back: 18,
    skills: [
      { name: ['Ember Swing', '火星回旋'], desc: ['Spins her lantern pole and scatters sparks over everyone close.', '挥动灯杆，把火星甩向身边所有敌人。'], cd: 9 },
      { name: ['Kindle', '添暖'], desc: ['Warms nearby fighters and heals them.', '温暖附近的武师，回复生命。'], cd: 14 },
    ],
    ult: { name: ['Dragon Lantern', '龙灯'], desc: ['A dragon of fire runs up the road, burning what it meets and lighting every post.', '火龙沿路而上，烧过敌人，点亮沿途每一根灯柱。'], cd: 55 },
    unlock: 0,
    quips: [['Who blew that one out?', '谁把那盏吹灭了？'], ['Lights on, please.', '来，把灯点上。'], ['I\'m not scared of the dark. I just don\'t like it.', '我不怕黑，只是不喜欢。'], ['One more post...', '再点一盏……']],
  },
  wok: {
    id: 'wok', name: ['Auntie Wok', '梁婶'], title: ['Head of the Kitchen', '灶台总管'],
    bio: ['Feeds forty people a day with one wok. The wok has other uses.', '一口锅每天喂饱四十个人。这口锅还有别的用处。'],
    hp: [430, 55], dmg: [15, 21, 3, 4.2], rate: 1.1, armor: 0.3, speed: 2.7, reach: 0.9, type: 'phys', back: 20,
    skills: [
      { name: ['Chilli Oil', '辣椒油'], desc: ['Throws a ladle of burning oil on the road. It hurts and it slows.', '泼一勺滚烫的辣油到路上，又疼又滑。'], cd: 10 },
      { name: ['Second Helping', '再添一碗'], desc: ['Feeds the fighters around her, and herself.', '给身边的武师加菜，自己也来一口。'], cd: 13 },
    ],
    ult: { name: ['Dinner Time!', '开饭啦！'], desc: ['Every fighter on the map gets up, heals fully and hits harder for 12 s.', '全图武师立刻起身，回满生命，12 秒内攻击更强。'], cd: 60 },
    unlock: 2,
    quips: [['Eat first. Fight later.', '先吃饭，再打架。'], ['You call that an arm? Eat!', '这也叫胳膊？多吃点！'], ['Who touched my chilli?', '谁动了我的辣椒？'], ['Too thin. All of you.', '一个个都这么瘦。']],
  },
  fong: {
    id: 'fong', name: ['Master Fong', '方师傅'], title: ['Lion Dancer', '醒狮传人'],
    bio: ['Forty years under the lion\'s head. He no longer remembers where the costume stops.', '舞了四十年狮头，早就分不清哪里是戏服，哪里是自己。'],
    hp: [350, 44], dmg: [17, 25, 3.6, 5.2], rate: 0.9, armor: 0.2, speed: 3.9, reach: 0.9, type: 'phys', back: 18,
    skills: [
      { name: ['Pounce', '扑青'], desc: ['Leaps onto an enemy and flattens the ones beside it.', '扑向一名敌人，把旁边的也一起压倒。'], cd: 8 },
      { name: ['Golden Mane', '金鬃'], desc: ['The mane takes the next blows for him.', '金色狮鬃替他挡下接下来的攻击。'], cd: 16 },
    ],
    ult: { name: ['Lion\'s Roar', '狮吼'], desc: ['Everything within 6 turns round and runs.', '6 格内的敌人掉头就跑。'], cd: 50 },
    unlock: 4,
    quips: [['Drum louder!', '鼓再响一点！'], ['Forty years. Still got the knees.', '四十年了，膝盖还行。'], ['Head up, tail loose.', '狮头抬高，狮尾放松。'], ['Where\'s my lettuce?', '我的生菜呢？']],
  },
  rabbit: {
    id: 'rabbit', name: ['Jade Rabbit', '玉兔'], title: ['Apothecary of the Moon', '月宫药师'],
    bio: ['Came down for ginger and stayed for the noise. Everything it makes is medicine, including the bombs.', '下凡买姜，被热闹留住了。它做的都是药，炸弹也算。'],
    hp: [230, 27], dmg: [14, 22, 3.4, 5], rate: 1.35, armor: 0, speed: 3.7, reach: 5, type: 'magic', splash: 0.8, light: 1.8, back: 18,
    skills: [
      { name: ['Mooncake Bomb', '月饼弹'], desc: ['Heavy filling. Slows whoever tastes it.', '馅料很足，尝过的都走不快。'], cd: 9 },
      { name: ['Elixir', '仙药'], desc: ['Brings the weakest fighter nearby back to full health.', '让附近最虚弱的武师回满生命。'], cd: 11 },
    ],
    ult: { name: ['Full Moon', '满月'], desc: ['The whole map lies in light. Enemies slow down, fighters heal.', '月光照亮全图，敌人变慢，武师持续回血。'], cd: 70 },
    unlock: 6,
    quips: [['Take two. Call me at moonrise.', '吃两粒，月亮出来再找我。'], ['Side effects include explosions.', '副作用包括爆炸。'], ['Pound, pound, pound.', '捣药，捣药，捣药。'], ['It\'s noisy here. I like it.', '这里真吵，我喜欢。']],
  },
  bai: {
    id: 'bai', name: ['Bai', '白衣'], title: ['The Sword-Rider', '御剑客'],
    bio: ['Rides her sword to buy breakfast. Has never once explained where the other nine hundred swords come from.', '踩着剑去买早饭。另外九百把剑从哪来的，她从来没解释过。'],
    hp: [280, 34], dmg: [20, 30, 4.4, 6.4], rate: 0.85, armor: 0.1, dodge: 0.2, speed: 4.4, reach: 2.4, type: 'phys', back: 18,
    skills: [
      { name: ['Sword Fan', '剑扇'], desc: ['Five swords, five enemies.', '五把剑，五个敌人。'], cd: 8 },
      { name: ['Wind Step', '踏风'], desc: ['Flies where you send her and cuts whatever is on the way.', '一声令下御剑飞去，划过沿途的敌人。'], cd: 6 },
    ],
    ult: { name: ['Ten Thousand Swords', '万剑归宗'], desc: ['Choose a spot. It rains swords.', '选一个地方，那里会下剑雨。'], cd: 60, aim: 3 },
    unlock: 8,
    quips: [['Quickly, then.', '速战速决。'], ['Don\'t touch the sword.', '别碰我的剑。'], ['Nine hundred and ninety-nine... one is missing.', '九百九十九……少了一把。'], ['I had tea waiting.', '我的茶要凉了。']],
  },
  zhong: {
    id: 'zhong', name: ['Zhong Kui', '钟馗'], title: ['The Ghost Catcher', '捉鬼天师'],
    bio: ['The face on the door that keeps the ghosts away. Tonight he has stepped off the paper.', '门上那张镇鬼的脸。今晚，他从纸上走了下来。'],
    hp: [560, 70], dmg: [30, 44, 5.6, 8], rate: 1.5, armor: 0.4, speed: 2.7, reach: 1.1, type: 'phys', back: 22,
    skills: [
      { name: ['Ghost Catch', '捉鬼'], desc: ['Swallows a weakened enemy whole and feels better for it.', '把虚弱的敌人一口吞下，自己精神更好。'], cd: 15 },
      { name: ['Wine Breath', '酒火'], desc: ['A long drink, then a longer flame.', '先喝一大口，再喷一大口火。'], cd: 10 },
    ],
    ult: { name: ['Gate of Judgement', '鬼门关'], desc: ['Opens a gate on the road. Three wardens step out to hold it.', '在路上打开鬼门关，三名阴差出来把守。'], cd: 65, aim: 2.5 },
    unlock: 10,
    quips: [['Next.', '下一个。'], ['I\'ve eaten worse.', '比这难吃的我都吃过。'], ['That one owes me a chapter.', '那只还欠我一笔账。'], ['Hold the wine.', '酒帮我拿着。']],
  },
};
export const HERO_IDS = Object.keys(HEROES) as HeroId[];

export interface PowerDef {
  id: PowerId;
  name: Text;
  desc: Text;
  cd: number;
  /** Radius of the aiming circle. */
  r: number;
  /** Finish this level to unlock. */
  unlock: number;
}
export const POWERS: Record<PowerId, PowerDef> = {
  rain: { id: 'rain', name: ['Firecracker Rain', '爆竹雨'], desc: ['A string of firecrackers on one spot. Loud enough to relight lanterns.', '在一处炸开一长串爆竹，响得连灯都会重新亮起。'], cd: 55, r: 2.1, unlock: 0 },
  militia: { id: 'militia', name: ['Village Militia', '乡勇'], desc: ['Two neighbours with torches hold the road for a while.', '两位举着火把的乡亲，帮忙守一会儿路。'], cd: 15, r: 0.9, unlock: 0 },
  dance: { id: 'dance', name: ['Lion Dance', '舞狮'], desc: ['The troupe runs up the road from the gate and drives everything back.', '狮队从村口沿路冲上去，把所有敌人往回赶。'], cd: 95, r: 1.4, unlock: 5 },
};
export const POWER_IDS: readonly PowerId[] = ['rain', 'militia', 'dance'];
