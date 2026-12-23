import type { LevelDef } from '../types.ts';
import { g, wave } from './make.ts';

/** The Western Pass: sand, old walls and soldiers who missed the news. */

export const pass: LevelDef = {
  id: 'pass', num: 7, region: 2, biome: 'desert',
  name: ['Jade Gate', '玉门关'],
  intro: [
    'Beyond this gate there is only wind and old poems. And now, it seems, an army: three columns, perfectly in step, coming home three hundred years late.',
    '出了这道关，只剩风沙和旧诗。现在好像还多了一支军队：三路纵队，步伐整齐，晚了三百年才回家。',
  ],
  tip: ['Ghost Soldiers wear heavy armour. Magic and lantern light go straight through it.', '阴兵身披重甲，法术和灯火可以直接穿透。'],
  pin: [0.576, 0.656],
  roads: [
    [[-26, -2.6], [-19, -3], [-14, -4.8], [-8.8, -4.6], [-5.4, -1.8], [-1, -0.2], [3.4, -1.2], [5, -4.2], [5, -9.8]],
    [[-8, 16], [-8.6, 11], [-12, 7.6], [-11.6, 3.8], [-6.8, 3.4], [-2.6, 5.4], [2.4, 4.4], [4.8, 0.6], [5, -4.2], [5, -9.8]],
    [[26, 3], [19.4, 3.2], [16.4, 6.2], [12, 7], [9.8, 3.6], [12.6, 0.2], [10.6, -2.8], [6.4, -3], [5, -5.4], [5, -9.8]],
  ],
  plots: [
    [-16.4, -6.6], [-11.4, -2], [-5.6, -4.8], [-15, 5.4], [-8.6, 0.6], [-9.2, 6.4], [-3.8, 2.2], [0.4, 1.9], [1.6, -4.2], [7.6, 1], [8.4, -5.6], [13.6, 3.6], [15.6, -0.8], [0.4, 7.4], [8.4, 6.6],
  ],
  posts: [[-13, -6.6], [-2.6, -2.2], [-6.2, 1.6], [2.3, 2.7], [12.8, 9], [12.6, -3.2]],
  scenery: {
    seed: 71,
    water: [{ pts: [[-18.6, 1]], w: 1.6, pond: true }],
    hills: [{ x: 21.5, y: -3.6, r: 5, h: 1.6 }, { x: -20, y: 9, r: 6, h: 2 }, { x: 17, y: 11, r: 6, h: 1.6 }],
    props: [
      { k: 'gate', x: 5, y: -8.3, r: -1.571, s: 1.05 }, { k: 'tower', x: 0.6, y: -9, s: 0.95 }, { k: 'tower', x: 9.4, y: -9, s: 0.95 },
      { k: 'wall', x: -3.6, y: -8.8, v: 1 }, { k: 'wall', x: -8.7, y: -9, v: 2 }, { k: 'wall', x: -13.8, y: -9.6, r: -0.12, v: 3 }, { k: 'wall', x: 13.6, y: -8.8, v: 4 }, { k: 'wall', x: 18.7, y: -8.6, r: 0.1, v: 5 },
      { k: 'poplar', x: -20.6, y: -0.8 }, { k: 'poplar', x: -20.4, y: 3 }, { k: 'poplar', x: -16.4, y: 2.8, s: 0.9 }, { k: 'tent', x: 1.4, y: 11, v: 0 }, { k: 'tent', x: 5.6, y: 10.6, v: 1 }, { k: 'camel', x: 9.4, y: 10.6, r: 0.3 }, { k: 'camel', x: -2, y: 10.4, r: 2.8, v: 1 },
      { k: 'jar', x: 3.4, y: 12.6 }, { k: 'banner', x: 17.6, y: -4.6 }, { k: 'ruin', x: 19.6, y: 0, s: 0.8, r: -0.2 }, { k: 'poplar', x: -16, y: 10.4 }, { k: 'rock', x: -4.6, y: 9 },
    ],
    air: 'sand',
  },
  gold: 520, lives: 20, cap: 4,
  waves: [
    wave(g('fox', 9, 0.6), g('boar', 4, 1.6, 2, 1), g('imp', 10, 0.6, 1, 2)),
    wave(g('ghost', 5, 1), g('crow', 7, 0.8, 4, 2)),
    wave(g('jiangshi', 3, 2.4, 0, 1), g('fox', 9, 0.5, 4, 2), g('shade', 6, 0.9, 5)),
    wave(g('ghost', 7, 0.9, 0, 2), g('ogre', 2, 4, 2, 1)),
    wave(g('jiangshi', 4, 1.8), g('skin', 4, 1.4, 3, 2), g('moth', 6, 0.8, 5, 1)),
    wave(g('ghost', 6, 0.8), g('ghost', 6, 0.8, 1, 1), g('witch', 2, 3, 3, 2)),
    wave(g('ogre', 3, 3, 0, 2), g('jiangshi', 4, 1.6, 3), g('crow', 12, 0.5, 6, 1)),
    wave(g('toad', 2, 6), g('boar', 10, 0.7, 1, 1), g('shade', 9, 0.6, 5, 2), g('ghost', 6, 0.8, 7)),
    wave(g('jiangshi', 5, 1.4, 0, 1), g('jiangshi', 4, 1.4, 2, 2), g('witch', 2, 3, 4), g('fox', 14, 0.4, 8)),
    wave(g('ghost', 9, 0.6), g('ghost', 8, 0.6, 1, 1), g('ogre', 3, 2.6, 3, 2)),
    wave(g('skin', 7, 0.9, 0, 1), g('jiangshi', 6, 1.2, 2, 2), g('moth', 8, 0.6, 6), g('witch', 3, 2, 5)),
    wave(g('ghost', 9, 0.5), g('ghost', 9, 0.5, 0, 1), g('ghost', 9, 0.5, 0, 2), g('jiangshi', 5, 1.4, 8), g('ogre', 4, 2.4, 9, 2), g('toad', 1, 1, 10, 1)),
  ],
  watches: [2, 3, 3, 2, 2],
  trial: { ban: ['archer', 'guard'], note: ['No Archer Pavilions or Guard Halls. The supply cart is stuck in the sand.', '不能建箭楼和武馆，补给车陷在沙里了。'] },
};

export const army: LevelDef = {
  id: 'army', num: 8, region: 2, biome: 'desert',
  name: ['The Buried Army', '地下军阵'],
  intro: [
    'Somebody dug here for a well and found eight thousand soldiers. Most of them are clay. The diggers have stopped counting the rest.',
    '有人在这里挖井，挖出了八千个士兵。大部分是陶做的，剩下的，挖井的人不敢再数了。',
  ],
  tip: ['The wind rises in the third watch and blows out every post. Keep some coins to light them again.', '三更起风，会吹灭所有灯柱。留点铜钱，好重新点亮。'],
  pin: [0.642, 0.795],
  roads: [
    [[-26, -6.4], [-18, -7], [-12, -6.6], [-7, -3.6], [-2.6, 0.2], [2, 4.2], [7.4, 6.8], [13, 5.8], [16.4, 2.4], [20, 0.2], [26, -0.4]],
    [[-26, 7.2], [-18, 7.4], [-12, 6.8], [-7, 4], [-2.6, 0.2], [2, -3.8], [7.4, -6.6], [13, -5.8], [16.4, -2.4], [20, 0], [26, -0.4]],
  ],
  plots: [
    [-15.2, -4], [-9.4, -8.2], [-9.2, -1.2], [-15.2, 4.8], [-9.4, 8.6], [-4.4, -4.6], [-4.4, 5], [1.8, 0.2], [5.6, 3], [5.6, -2.8], [10.4, 3.2], [10.4, -3], [13.8, 0], [4.6, 9], [4.6, -8.4],
  ],
  posts: [[-6, 1], [-0.4, -4.4], [-0.4, 4.8], [9.4, 8.4], [9.4, -8], [16.4, 0]],
  scenery: {
    seed: 83,
    pits: [{ x: -15.6, y: 0.4, w: 4.4, h: 2.3, deep: 1.0 }, { x: -0.6, y: -9.6, w: 2.7, h: 1.2, deep: 0.8 }, { x: 0, y: 9, w: 2.7, h: 1.1, deep: 0.8 }, { x: 9.4, y: 0.2, w: 1.5, h: 0.9, deep: 0.6 }],
    hills: [{ x: 20, y: 8.4, r: 6, h: 1.8 }, { x: 20, y: -9, r: 6, h: 2 }, { x: -1, y: -13, r: 6, h: 2 }],
    props: [
      { k: 'clayman', x: -18.6, y: -1.1, v: 0 }, { k: 'clayman', x: -16.6, y: -1.1, v: 1 }, { k: 'clayman', x: -14.6, y: -1.1, v: 2 }, { k: 'clayman', x: -12.6, y: -1.1, v: 3 },
      { k: 'clayman', x: -18.6, y: 0.3, v: 4 }, { k: 'clayman', x: -16.6, y: 0.3, v: 5 }, { k: 'clayman', x: -14.6, y: 0.3, v: 6 }, { k: 'clayman', x: -12.6, y: 0.3, v: 7 },
      { k: 'clayman', x: -18.6, y: 1.7, v: 8 }, { k: 'clayman', x: -16.6, y: 1.7, v: 9 }, { k: 'clayman', x: -14.6, y: 1.7, v: 10 }, { k: 'clayman', x: -12.6, y: 1.7, v: 11 },
      { k: 'clayman', x: -1.8, y: -9.5, v: 12 }, { k: 'clayman', x: 0.6, y: -9.5, v: 13 }, { k: 'clayman', x: -1.2, y: 9.1, v: 14 }, { k: 'clayman', x: 1.2, y: 9.1, v: 15 }, { k: 'clayman', x: 9.4, y: 0.3, v: 16 },
      { k: 'tent', x: -20.6, y: 4.4, v: 1, s: 0.9 }, { k: 'tent', x: -19.8, y: 10.6, v: 2 }, { k: 'ruin', x: 14.8, y: -9.4 }, { k: 'ruin', x: 14.4, y: 9.4, v: 2, r: 0.2 }, { k: 'statue', x: 19.4, y: 4, s: 1.05, v: 1 }, { k: 'statue', x: 19.4, y: -4.4, s: 1.05, v: 1 },
      { k: 'tower', x: -14, y: -10.6, s: 0.9 }, { k: 'camel', x: -14.6, y: 10.6, r: 0.4 }, { k: 'wall', x: 10.4, y: -10.8, v: 2, r: 0.05 }, { k: 'jar', x: -21, y: -2.6 }, { k: 'poplar', x: 18, y: 7.4 },
    ],
    air: 'sand',
  },
  gold: 560, lives: 20, cap: 4, wind: true,
  waves: [
    wave(g('ghost', 7, 0.81), g('fox', 11, 0.47, 2, 1)),
    wave(g('jiangshi', 4, 1.8, 0, 1), g('crow', 10, 0.56, 3)),
    wave(g('drummer', 1, 1, 1.4), g('ghost', 8, 0.64), g('boar', 8, 0.82, 3, 1)),
    wave(g('centipede'), g('shade', 9, 0.65, 4, 1)),
    wave(g('ogre', 3, 3, 0, 1), g('drummer', 1, 1, 3, 1), g('skin', 6, 0.96, 4)),
    wave(g('ghost', 10, 0.56), g('drummer', 2, 4, 2), g('ghost', 8, 0.55, 2, 1), g('moth', 8, 0.64, 8, 1)),
    wave(g('centipede', 1, 1, 0, 1), g('jiangshi', 7, 1.08, 2), g('witch', 2, 2, 4)),
    wave(g('toad', 2, 4, 0, 1), g('ogre', 4, 2.4, 1), g('crow', 16, 0.37, 6, 1), g('drummer', 1, 1, 4)),
    wave(g('ghost', 13, 0.47, 0, 1), g('witch', 3, 1.6, 2, 1), g('skin', 8, 0.82, 5), g('shade', 10, 0.47, 9)),
    wave(g('centipede', 2, 6), g('drummer', 2, 3, 2, 1), g('jiangshi', 8, 0.91, 3, 1)),
    wave(g('ogre', 6, 1.75, 0, 1), g('ghost', 13, 0.47, 2), g('drummer', 2, 3, 4), g('moth', 10, 0.47, 10)),
    wave(g('jiangshi', 10, 0.84), g('centipede', 1, 1, 4, 1), g('witch', 3, 1.8, 4), g('fox', 20, 0.28, 12, 1)),
    wave(g('ghost', 16, 0.41), g('ghost', 16, 0.41, 0, 1), g('drummer', 2, 3, 2), g('drummer', 2, 3, 2, 1), g('centipede', 2, 7, 8), g('ogre', 4, 2.4, 12, 1), g('toad', 2, 5, 9)),
  ],
  watches: [2, 3, 3, 3, 2],
  trial: { ban: ['shrine', 'lantern'], note: ['No Talisman Shrines or Lantern Houses. Good luck with the armour.', '不能建符坛和灯楼。那些铠甲，祝你好运。'] },
};

export const table: LevelDef = {
  id: 'table', num: 9, region: 2, biome: 'desert',
  name: ['Taotie\'s Table', '饕餮之宴'],
  intro: [
    'The bronze cauldron in the middle of the desert is older than writing. Tonight it is warm. Two roads lead to it, somebody has laid the table, and the guest of honour is always hungry.',
    '沙漠中央那口铜鼎，比文字还老。今晚，它是热的。两条路通到鼎前，宴席已经摆好，而那位贵客永远吃不饱。',
  ],
  tip: ['Taotie eats fighters to heal, and holds towers in its mouth. Do not count on one strong corner.', '饕餮吃掉武师会回血，还会把塔含在嘴里。别把希望都押在一个角落。'],
  pin: [0.705, 0.693],
  roads: [
    [[-26, 2], [-19, 2.6], [-14, 4.8], [-8.4, 7.8], [-1.4, 8.4], [5.8, 7.4], [9.4, 4], [7.8, 0.8], [3.2, -0.2]],
    [[26, -3], [19, -3.6], [14, -5.6], [8.4, -8.4], [1.4, -9], [-5.8, -8], [-9.4, -4.6], [-7.8, -1.6], [-3.2, -0.6]],
  ],
  plots: [
    [-16.6, 6.6], [-11.6, 3], [-6.6, 4.6], [-2.4, 5], [2.4, 4.6], [6, 4], [10.8, 7.8], [12.6, 3], [-12.6, -3.4], [-6.2, -4.8], [-2.4, -5.6], [2.4, -5.4], [6.6, -5], [11.4, -3.6], [-10.6, -8.2], [16.4, -7],
  ],
  posts: [[-16.6, 1.8], [-4.8, 9.8], [5.4, 1.6], [16.6, -2.4], [5.4, -10.6], [-5.4, -2.6]],
  scenery: {
    seed: 97,
    hills: [{ x: 19, y: 4, r: 6, h: 2.2 }, { x: -19, y: -6, r: 6, h: 2.2 }, { x: 17, y: 11, r: 5, h: 1.6 }, { x: -17, y: -11.6, r: 5, h: 1.6 }],
    props: [
      { k: 'ding', x: 0, y: -0.5, s: 0.95 }, { k: 'jar', x: -2.2, y: 2.4 }, { k: 'jar', x: 2.6, y: -2.6, v: 1 }, { k: 'statue', x: -16.4, y: -2.2, s: 1.15, v: 1 }, { k: 'statue', x: 16.4, y: 1.4, s: 1.15, v: 1 }, { k: 'ruin', x: -19.6, y: -0.8, s: 0.8, r: 0.2 }, { k: 'ruin', x: 19.6, y: -8.6, v: 1, r: -0.2 },
      { k: 'ruin', x: -15.8, y: -6.8, v: 3, r: 0.3 }, { k: 'stupa', x: 16.8, y: 5.8, s: 0.9 }, { k: 'banner', x: 13.4, y: -10 }, { k: 'banner', x: -13.2, y: 9.8 }, { k: 'camel', x: 1.6, y: 11.4, r: 0.2 }, { k: 'tent', x: -2.6, y: 12, v: 0 }, { k: 'poplar', x: 19.4, y: 0.6 }, { k: 'poplar', x: -20, y: 9 }, { k: 'rock', x: 9.4, y: -1.2, s: 1.1 }, { k: 'rock', x: -4, y: 1.8, s: 0.7 },
      { k: 'wall', x: 9.6, y: 11.6, v: 4, r: -0.06 },
    ],
    air: 'sand',
  },
  gold: 620, lives: 20, cap: 4,
  waves: [
    wave(g('ghost', 7, 0.8), g('fox', 12, 0.45, 2, 1)),
    wave(g('jiangshi', 5, 1.4), g('crow', 7, 0.77, 2, 1)),
    wave(g('lion'), g('boar', 9, 0.8, 3, 1)),
    wave(g('centipede', 1, 1, 0, 1), g('skin', 6, 1, 3), g('moth', 7, 0.7, 6)),
    wave(g('drummer', 2, 3, 1.5), g('ghost', 11, 0.55), g('ogre', 3, 2.6, 2, 1)),
    wave(g('lion', 2, 6, 0, 1), g('witch', 3, 2, 3, 1), g('shade', 10, 0.5, 5)),
    wave(g('jiangshi', 8, 1), g('centipede', 1, 1, 3, 1), g('crow', 10, 0.5, 6)),
    wave(g('toad', 2, 4), g('ghost', 14, 0.45, 1, 1), g('drummer', 2, 3, 2, 1), g('ogre', 4, 2.2, 5)),
    wave(g('lion', 3, 4), g('fox', 20, 0.3, 3, 1), g('moth', 9, 0.5, 8, 1)),
    wave(g('centipede', 2, 6, 0, 1), g('jiangshi', 8, 0.9, 2), g('witch', 4, 1.5, 4)),
    wave(g('ogre', 6, 1.8, 0, 1), g('lion', 2, 5, 3), g('skin', 9, 0.7, 6), g('shade', 10, 0.5, 9, 1)),
    wave(g('ghost', 16, 0.4), g('drummer', 3, 2, 1.5), g('centipede', 2, 6, 4, 1), g('jiangshi', 8, 0.8, 8, 1)),
    wave(g('lion', 4, 3, 0, 1), g('ogre', 5, 2, 3), g('witch', 4, 1.6, 5), g('toad', 2, 4, 6, 1), g('crow', 11, 0.45, 10)),
    wave(g('taotie', 1, 1, 6), g('ghost', 12, 0.6), g('jiangshi', 8, 1.2, 8, 1), g('fox', 16, 0.5, 20, 1), g('centipede', 1, 1, 26, 1), g('lion', 2, 5, 34, 1), g('ghost', 10, 0.6, 48)),
  ],
  watches: [3, 3, 3, 4, 1], boss: 'taotie',
  trial: { ban: ['guard', 'archer'], note: ['No Guard Halls or Archer Pavilions. Somebody has already been fed to it.', '不能建武馆和箭楼。人手已经被它吃掉了。'] },
};
