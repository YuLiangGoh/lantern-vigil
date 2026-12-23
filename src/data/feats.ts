import type { Text } from '../core/i18n.ts';

export interface Feat {
  id: string;
  name: Text;
  desc: Text;
  /** Reach this number. 1 means "do it once". */
  goal: number;
  /** One brush character for the seal. */
  mark: string;
}

/** Things worth remembering. They give nothing but a red seal. */
export const FEATS: readonly Feat[] = [
  { id: 'dawn', name: ['First Light', '天亮了'], desc: ['Keep the lights on until sunrise.', '守到第一次日出。'], goal: 1, mark: '日' },
  { id: 'clean', name: ['Not One Out', '一盏不灭'], desc: ['Win a night without losing a lantern.', '一盏灯笼都没丢，守完一夜。'], goal: 1, mark: '全' },
  { id: 'region0', name: ['The Village Sleeps', '灯村安睡'], desc: ['Defeat the Boar King.', '击败野猪王。'], goal: 1, mark: '村' },
  { id: 'region1', name: ['The Wedding Is Off', '婚事取消'], desc: ['Defeat the Nine-Tailed Fox.', '击败九尾狐。'], goal: 1, mark: '水' },
  { id: 'region2', name: ['No More Seconds', '不许再添'], desc: ['Defeat Taotie.', '击败饕餮。'], goal: 1, mark: '关' },
  { id: 'region3', name: ['Happy New Year', '新年好'], desc: ['Defeat Nian and see the year out.', '击败年兽，迎来新年。'], goal: 1, mark: '年' },
  { id: 'stars', name: ['Full House', '满堂红'], desc: ['Earn three lanterns on every night.', '每一夜都拿到三盏灯。'], goal: 36, mark: '满' },
  { id: 'hard', name: ['Bitter to the End', '苦尽甘来'], desc: ['Win every night on Bitter Night.', '在「寒夜」难度下守完每一夜。'], goal: 12, mark: '寒' },
  { id: 'trials', name: ['Forged in Embers', '百炼成钢'], desc: ['Win six Ember Trials.', '通过六次余烬试炼。'], goal: 6, mark: '炼' },
  { id: 'endless', name: ['Is It Morning Yet?', '天怎么还不亮'], desc: ['Reach wave 25 of an Endless Night.', '在无尽长夜里撑到第 25 波。'], goal: 25, mark: '长' },
  { id: 'daily', name: ['Regular Visitor', '常来常往'], desc: ['Win the Daily Vigil on seven days.', '在七个日子里赢下每日守夜。'], goal: 7, mark: '常' },
  { id: 'kills', name: ['Swept Clean', '扫尘'], desc: ['Send 3,000 enemies home.', '送走 3000 个敌人。'], goal: 3000, mark: '扫' },
  { id: 'posts', name: ['Lamplighter\'s Apprentice', '点灯学徒'], desc: ['Light 200 lamp posts.', '点亮 200 根灯柱。'], goal: 200, mark: '灯' },
  { id: 'bright', name: ['Not a Dark Corner', '满城灯火'], desc: ['Have every post lit when the rooster crows.', '鸡鸣时，所有灯柱都亮着。'], goal: 1, mark: '明' },
  { id: 'rain', name: ['One Match', '一根火柴'], desc: ['Knock out 12 enemies with one Firecracker Rain.', '一次「爆竹雨」击倒 12 个敌人。'], goal: 12, mark: '爆' },
  { id: 'early', name: ['Can\'t Wait', '等不及了'], desc: ['Call six waves early in one night.', '一夜之内提前叫来六波敌人。'], goal: 6, mark: '急' },
  { id: 'quiet', name: ['Quiet Neighbours', '不劳四邻'], desc: ['Win a night of 10 waves or more without using a power.', '不用任何技能，守完 10 波以上的一夜。'], goal: 1, mark: '静' },
  { id: 'alone', name: ['No Heroes', '没有英雄'], desc: ['Win a night of 10 waves or more in which your hero hurts nobody.', '英雄没有伤到任何敌人，守完 10 波以上的一夜。'], goal: 1, mark: '凡' },
  { id: 'sun', name: ['Rise and Shine', '晒太阳'], desc: ['Let the morning sun finish 8 enemies in one night.', '一夜之内，让朝阳收拾 8 个敌人。'], goal: 8, mark: '晒' },
  { id: 'sealed', name: ['Under the Pagoda', '镇在塔下'], desc: ['Seal 25 enemies in Sealing Pagodas.', '用镇妖塔收服 25 个敌人。'], goal: 25, mark: '镇' },
  { id: 'rewind', name: ['As If Nothing Happened', '无事发生'], desc: ['Turn back the night ten times.', '让时光倒流十次。'], goal: 10, mark: '回' },
  { id: 'heroes', name: ['The Whole Crew', '全员到齐'], desc: ['Win a night with each of the six heroes.', '用六位英雄各赢一夜。'], goal: 6, mark: '众' },
  { id: 'masters', name: ['Ten Schools', '十项全能'], desc: ['Build all ten masteries.', '建过全部十种精通。'], goal: 10, mark: '艺' },
  { id: 'seen', name: ['Know Your Neighbours', '认识邻居'], desc: ['Meet every kind of enemy.', '见过每一种敌人。'], goal: 26, mark: '识' },
];
