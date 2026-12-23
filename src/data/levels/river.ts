import type { LevelDef } from '../types.ts';
import { g, wave } from './make.ts';

/** River Town: stone streets, canals and guests who were not invited. */

export const market: LevelDef = {
  id: 'market', num: 4, region: 1, biome: 'river',
  name: ['Night Market', '夜市'],
  intro: [
    'The market never closes, not even for monsters. But some of tonight\'s customers have no shadow, and one of them has been haggling for an hour.',
    '夜市从不打烊，妖怪来了也一样。只是今晚有几位客人没有影子，其中一位已经讲了一个时辰的价。',
  ],
  tip: ['Not every villager is a villager. Light shows who is wearing a painted skin.', '不是每个村民都是村民。用灯照一照，画皮就藏不住了。'],
  pin: [0.329, 0.707],
  roads: [
    [[-26, 0.6], [-19, 0.4], [-14.8, -1.2], [-12, -4.8], [-7, -6.4], [0, -6], [7, -6.4], [11.8, -4.4], [13.8, -0.6], [17.6, 0.6], [26, 0.4]],
    [[-26, 0.6], [-19, 0.6], [-14.8, 2.2], [-12, 5.4], [-7, 7], [0, 6.4], [7, 7], [11.8, 5.2], [13.8, 1.8], [17.6, 0.6], [26, 0.4]],
  ],
  plots: [
    [-16.6, -3.8], [-16.4, 5], [-9.6, -2.8], [-9.6, 3.6], [-4, -3.2], [-4, 3.8], [4, -3.2], [4, 3.8], [9.6, -2.4], [9.6, 3], [-3.4, -8.8], [15.4, -4.2], [15.6, 5],
  ],
  posts: [[-13.2, 0.5], [-0.2, -3.8], [0, 4.2], [11.4, 0.4], [18.6, -1.4]],
  scenery: {
    seed: 41, paved: true,
    pave: [{ pts: [[-8.6, 0.3], [0, 0.4], [8.6, 0.3]], w: 3.4 }, { pts: [[-14, 10.8], [-4, 10.9], [6, 10.8], [13, 11]], w: 1.1 }, { pts: [[1.4, 7], [1.4, 10.6]], w: 0.9 }],
    water: [{ pts: [[-26, 13.4], [-16, 12.8], [-6, 13.2], [4, 12.9], [14, 13.4], [26, 12.8]], w: 1.5, still: true }],
    props: [
      { k: 'stall', x: -6.8, y: 0.2, v: 0 }, { k: 'stall', x: -3.2, y: 0.4, v: 1 }, { k: 'stall', x: 3.2, y: 0.4, v: 2 }, { k: 'stall', x: 6.8, y: 0.2, v: 3 }, { k: 'drumstand', x: 0, y: 0.6 },
      { k: 'shop', x: 2, y: -9.2, v: 0 }, { k: 'shop', x: 7.4, y: -9.8, v: 1 }, { k: 'shop', x: -8.4, y: -9.8, v: 2 }, { k: 'house', x: -13.6, y: -8.6, v: 1 }, { k: 'shop', x: 13.4, y: -8.6, v: 1, r: -0.15 }, { k: 'house', x: 19, y: -5.4, v: 0, r: -0.2 },
      { k: 'strand', x: -19.4, y: 0.5, r: 1.571 }, { k: 'strand', x: 18.8, y: 0.5, r: 1.571, v: 1 },
      { k: 'stall', x: -8.8, y: 10.4, v: 4 }, { k: 'stall', x: -4.6, y: 10.2, v: 2 }, { k: 'stall', x: 5.4, y: 10.6, v: 0 }, { k: 'stall', x: 9.2, y: 10.2, v: 1 }, { k: 'jar', x: 1.2, y: 10 }, { k: 'cart', x: -13.4, y: 9, r: 0.3 },
      { k: 'willow', x: -20, y: -6.4 }, { k: 'willow', x: 20, y: 4.4 }, { k: 'plum', x: -20, y: 5.2, s: 1.1 }, { k: 'well', x: 20.4, y: -1.8 }, { k: 'boat', x: -6.6, y: 13.1, r: 0.05 }, { k: 'boat', x: 3.6, y: 12.9, r: -0.08, v: 1 }, { k: 'jetty', x: 7.4, y: 12.2, r: 1.571 },
    ],
    air: 'petals', wild: 0.6,
  },
  gold: 380, lives: 20, cap: 3,
  waves: [
    wave(g('imp', 10, 0.8), g('imp', 10, 0.8, 2, 1)),
    wave(g('paperman', 12, 0.6), g('paperman', 12, 0.6, 3, 1)),
    wave(g('fox', 8, 0.7), g('boar', 5, 1.6, 3, 1)),
    wave(g('skin', 3, 3), g('crow', 5, 1.12, 4, 1)),
    wave(g('toad'), g('paperman', 16, 0.45, 2, 1), g('shade', 6, 1, 5)),
    wave(g('ogre', 2, 5), g('skin', 3, 2, 4, 1), g('fox', 8, 0.6, 10, 1)),
    wave(g('witch', 2, 4), g('boar', 7, 1.1, 1), g('moth', 6, 1, 6, 1)),
    wave(g('shade', 9, 0.8), g('skin', 5, 1.5, 3, 1), g('paperman', 18, 0.4, 8)),
    wave(g('toad', 2, 8), g('ogre', 3, 4, 2, 1), g('crow', 6, 0.85, 8)),
    wave(g('skin', 6, 1.2), g('witch', 2, 3, 3, 1), g('ogre', 2, 4, 5, 1), g('fox', 14, 0.45, 12), g('moth', 6, 0.8, 14, 1)),
  ],
  watches: [2, 2, 2, 2, 2],
  trial: { ban: ['shrine', 'archer'], note: ['No Talisman Shrines or Archer Pavilions.', '不能建符坛和箭楼。'] },
};

export const locks: LevelDef = {
  id: 'locks', num: 5, region: 1, biome: 'river',
  name: ['Canal Locks', '水闸'],
  intro: [
    'The lock keeper counts everything. Tonight twelve boats went in, and thirteen people climbed out.',
    '闸工什么都要数。今晚进来十二条船，爬上来十三个人。',
  ],
  tip: ['Drowned Men climb out where the road meets the canal, and heal in the dark. Light the bridges.', '水鬼从路和运河相交的地方爬上来，在黑暗中会回血。把桥边照亮。'],
  pin: [0.413, 0.833],
  roads: [
    [[-26, -7.4], [-19, -7.8], [-13.4, -6.8], [-10.6, -3.4], [-10.2, 1], [-9, 5], [-4.4, 7.4], [1.4, 7.2], [5.4, 4.6], [6.2, 0.8], [6.8, -3.4], [10.2, -6.4], [15, -5.4], [18.4, -2], [26, -0.8]],
    [[-26, 9], [-19, 8.6], [-14, 9.2], [-8.8, 8.6], [-4.4, 7.6], [1.4, 7.2], [5.4, 4.6], [6.2, 0.8], [6.8, -3.4], [10.2, -6.4], [15, -5.4], [18.4, -2], [26, -0.8]],
  ],
  plots: [
    [-16.4, -5], [-7.6, -5.6], [-7.2, -2.8], [-13.2, 4], [-5.8, 4.2], [-1.6, 4.4], [2, 4], [-1.6, 10], [8.8, 5], [3.6, -3], [9.8, -2.6], [13.4, -8.6], [13.6, -2.2], [16.6, 0.8],
  ],
  posts: [[-12.4, -1.8], [-7.8, 2.8], [3.6, 7.8], [8.1, -1.4], [6.8, -7], [17.4, -5]],
  scenery: {
    seed: 53, paved: true,
    pave: [{ pts: [[-10.6, -7.6], [-4, -6.2], [3, -6], [8, -7.6]], w: 0.9 }, { pts: [[-9.4, 3], [-2, 2.6], [5, 3]], w: 0.8 }],
    water: [{ pts: [[-26, 1.2], [-16, 0.8], [-8, 0], [0, 0.4], [8, 0.9], [13, 3.4], [18, 6.6], [26, 8.6]], w: 1.5 }],
    props: [
      { k: 'lock', x: -1.4, y: 0.35, r: 0.05 }, { k: 'boat', x: -15.4, y: 0.8, r: 0.05 }, { k: 'boat', x: 12.6, y: 3.3, r: 0.55, v: 1 }, { k: 'boat', x: 18.6, y: 6.9, r: 0.4 }, { k: 'jetty', x: -18.6, y: 2.2, r: 1.571 }, { k: 'lotus', x: 3.1, y: 0.6 }, { k: 'lotus', x: 9.8, y: 1.9, v: 1 },
      { k: 'shop', x: -2, y: -8.6, v: 0 }, { k: 'house', x: 3.2, y: -9, v: 1 }, { k: 'house', x: -10.8, y: -10.2, v: 2 }, { k: 'house', x: 19.2, y: -8.2, v: 0, r: -0.2 }, { k: 'pagoda', x: 9.4, y: -11.6, s: 0.62 },
      { k: 'willow', x: -4.6, y: -2.6, s: 0.9 }, { k: 'willow', x: 15.8, y: 8.4 }, { k: 'willow', x: -18.6, y: 4.8 }, { k: 'willow', x: 13.2, y: 0.4, s: 0.9 }, { k: 'jar', x: 0.8, y: -4.4 }, { k: 'cart', x: -4.6, y: 11.4, r: 0.2 }, { k: 'well', x: 7, y: 9.6 }, { k: 'plum', x: -20.2, y: -4 },
    ],
    air: 'fireflies', wild: 0.8,
  },
  gold: 400, lives: 20, cap: 4,
  waves: [
    wave(g('fox', 14, 0.55), g('imp', 22, 0.41, 2, 1)),
    wave(g('drowned', 7, 1.32), g('paperman', 26, 0.34, 3, 1)),
    wave(g('boar', 12, 0.81), g('crow', 11, 0.61, 4, 1)),
    wave(g('drowned', 12, 0.87), g('moth', 12, 0.63, 3, 1)),
    wave(g('ogre', 2, 5), g('skin', 7, 1.06, 3, 1), g('fox', 14, 0.34, 9)),
    wave(g('shade', 14, 0.55), g('witch', 2, 3, 2, 1), g('drowned', 9, 0.92, 5, 1)),
    wave(g('toad'), g('boar', 17, 0.59, 1), g('crow', 15, 0.43, 6, 1)),
    wave(g('drowned', 17, 0.65), g('ogre', 2, 4, 2, 1), g('moth', 12, 0.5, 9)),
    wave(g('skin', 13, 0.73), g('paperman', 45, 0.2, 3, 1), g('witch', 2, 4, 6)),
    wave(g('ogre', 7, 1.97), g('shade', 18, 0.41, 3, 1), g('fox', 26, 0.27, 10, 1)),
    wave(g('drowned', 18, 0.61), g('witch', 6, 1.38, 3), g('boar', 17, 0.53, 6, 1), g('crow', 12, 0.44, 14)),
    wave(g('ogre', 7, 1.72, 0, 1), g('drowned', 22, 0.54, 4), g('skin', 12, 0.63, 8, 1), g('toad', 2, 6, 6), g('moth', 14, 0.42, 16)),
  ],
  watches: [2, 3, 3, 2, 2],
  trial: { ban: ['guard', 'lantern'], note: ['No Guard Halls or Lantern Houses.', '不能建武馆和灯楼。'] },
};

export const wedding: LevelDef = {
  id: 'wedding', num: 6, region: 1, biome: 'river',
  name: ['The Fox Wedding', '狐嫁女'],
  intro: [
    'Rain in the sunshine all day: a fox is getting married. There are red lanterns round the lake and a hundred guests on the road, and nobody in town got an invitation.',
    '出着太阳下了一天雨，这是狐狸在嫁女儿。湖边挂满红灯，路上宾客上百，镇上却没有一个人收到请帖。',
  ],
  tip: ['Paper burns. Fire and blasts tear through the Paper Bride and her guests.', '纸怕火。对付纸新娘和她的宾客，用火和爆竹最快。'],
  pin: [0.478, 0.724],
  roads: [
    [[-26, -4.6], [-19, -5], [-14.4, -3.4], [-12.8, 0.8], [-10.8, 5], [-6.4, 7.8], [-1.8, 7.6], [0, 4.4], [0, 0], [0, -4.4], [0, -7.6]],
    [[26, -4.6], [19, -5], [14.4, -3.4], [12.8, 0.8], [10.8, 5], [6.4, 7.8], [1.8, 7.6], [0, 4.4], [0, 0], [0, -4.4], [0, -7.6]],
  ],
  plots: [
    [-16.6, -1.2], [-10.6, -3.4], [-9.4, 0.4], [-7, 3.8], [-14, 5.4], [-4.4, 10.2], [-3.4, -5.6], [16.6, -1.2], [10.6, -3.4], [9.4, 0.4], [7, 3.8], [14, 5.4], [4.4, 10.2], [3.4, -5.6],
  ],
  posts: [[-16, -6.4], [-10.6, 2.6], [-2.2, 4.9], [16, -6.4], [10.6, 2.6], [2.2, 4.9]],
  scenery: {
    seed: 67,
    water: [{ pts: [[0, -0.2]], w: 4.1, pond: true }],
    hills: [{ x: -10, y: -12, r: 6, h: 1.6 }, { x: 10, y: -12, r: 6, h: 1.6 }],
    props: [
      { k: 'temple', x: 0, y: -11, s: 0.86 }, { k: 'strand', x: 0, y: 5.4 }, { k: 'strand', x: -19.6, y: -5, r: 1.571 }, { k: 'strand', x: 19.6, y: -5, r: 1.571 },
      { k: 'sedan', x: -7.4, y: -7.2, r: 0.2 }, { k: 'drumstand', x: 7.4, y: -7.4, r: -0.2 }, { k: 'boat', x: -2.9, y: 0.7, r: 1.3, v: 1, s: 0.9 }, { k: 'lotus', x: 2.4, y: 1.4 }, { k: 'lotus', x: 2.6, y: -1.8, v: 1 }, { k: 'lotus', x: -2.4, y: -2.2, v: 2 },
      { k: 'maple', x: -6.6, y: -1.8, s: 1.1 }, { k: 'maple', x: 6.6, y: -1.8, s: 1.1 }, { k: 'maple', x: -18.4, y: 3.2, s: 1.2 }, { k: 'maple', x: 18.4, y: 3.2, s: 1.2 }, { k: 'maple', x: -12.6, y: -8.4, s: 1.15 }, { k: 'maple', x: 12.6, y: -8.4, s: 1.15 },
      { k: 'maple', x: -9.6, y: 10.6, s: 1.1 }, { k: 'maple', x: 9.6, y: 10.6, s: 1.1 }, { k: 'maple', x: 0, y: 11, s: 1.05 }, { k: 'maple', x: -17.4, y: -9.6 }, { k: 'maple', x: 17.4, y: -9.6 }, { k: 'stall', x: -17.6, y: 7, v: 1 }, { k: 'stall', x: 17.6, y: 7, v: 3 },
    ],
    air: 'leaves', wild: 0.6,
  },
  gold: 520, lives: 20, cap: 4,
  waves: [
    wave(g('paperman', 14, 0.6), g('paperman', 14, 0.6, 1, 1)),
    wave(g('fox', 5, 0.98), g('fox', 5, 0.98, 2, 1)),
    wave(g('bride'), g('imp', 12, 0.55, 2, 1), g('crow', 4, 1.08, 5)),
    wave(g('skin', 4, 1.66), g('shade', 6, 0.98, 2, 1)),
    wave(g('bride', 1, 1, 0, 1), g('ogre', 2, 4, 2), g('drowned', 4, 1.43, 6, 1)),
    wave(g('witch', 3, 2.4), g('boar', 7, 1.07, 1), g('moth', 6, 0.89, 5, 1)),
    wave(g('bride', 2, 5), g('fox', 11, 0.47, 3, 1), g('skin', 4, 1.43, 8, 1)),
    wave(g('ogre', 4, 3, 0, 1), g('crow', 10, 0.62, 4), g('shade', 8, 0.65, 8)),
    wave(g('toad', 2, 5), g('bride', 2, 4, 2, 1), g('drowned', 9, 0.9, 5)),
    wave(g('skin', 8, 0.9), g('witch', 3, 2, 3, 1), g('boar', 10, 0.7, 5, 1), g('moth', 8, 0.6, 12)),
    wave(g('bride', 3, 4), g('ogre', 4, 2.6, 2, 1), g('fox', 18, 0.35, 10), g('shade', 9, 0.6, 14, 1)),
    wave(g('foxqueen', 1, 1, 5), g('paperman', 20, 0.4), g('bride', 1, 1, 8, 1), g('fox', 14, 0.6, 14, 1), g('skin', 5, 1.6, 22, 1), g('bride', 1, 1, 34, 1)),
  ],
  watches: [2, 3, 3, 3, 1], boss: 'foxqueen',
  trial: { ban: ['cracker', 'lantern'], note: ['No Firecracker Works or Lantern Houses: open fire is rude at a wedding.', '不能建炮仗坊和灯楼：婚礼上玩火不礼貌。'] },
};
