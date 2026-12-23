import type { LevelDef } from '../types.ts';
import { g, wave } from './make.ts';

/** Lantern Village: green hills, one bend at a time. */

export const rice: LevelDef = {
  id: 'rice', num: 1, region: 0, biome: 'village',
  name: ['Rice Terrace Road', '梯田路'],
  intro: [
    'The year is almost over. Something has started coming down from the mountains after dark, and Lantern Village is at the end of the road.',
    '一年将尽。入夜之后，山里有东西开始往下走，而灯村就在这条路的尽头。',
  ],
  tip: ['Light the posts by the road. Enemies in the light take more damage.', '点亮路边的灯柱，站在光里的敌人会受到更多伤害。'],
  pin: [0.074, 0.727],
  roads: [[
    [-26, -4.6], [-20, -5.4], [-14.5, -5.6], [-10, -3.2], [-9.2, 1.2], [-6.2, 5], [-1.2, 5.6], [1.8, 2.4], [2.8, -2.2], [6.2, -5], [10.2, -3.4], [11.2, 1], [13.6, 4.4], [17, 2.8], [17.8, -2], [17.8, -7], [17.8, -11.6],
  ]],
  plots: [
    [-14.6, -2.6], [-12.4, -8.1], [-6.6, -1.4], [-12, 3.6], [-3.2, 2.4], [-1.6, 8.4], [4.9, 3.4], [-0.4, -3.8], [6.6, -1.8], [9.4, -7.4], [14.4, 0.2], [8.2, 4.2], [14.6, -5.2],
  ],
  posts: [[-16.4, -7.3], [-11.5, -0.4], [0.6, -0.2], [12.9, -2]],
  scenery: {
    seed: 11,
    hills: [{ x: -4, y: -13, r: 6, h: 2.4 }, { x: 7, y: -13, r: 6, h: 2.2 }, { x: -20, y: 9, r: 5, h: 1.4 }],
    water: [{ pts: [[-5.4, -7.2]], w: 1.4, pond: true }],
    props: [
      { k: 'terrace', x: -1.6, y: -9.9, r: 0.2 }, { k: 'terrace', x: 7.4, y: 11.2, s: 0.8, r: -0.2, v: 1 },
      { k: 'gate', x: 17.8, y: -6.9, r: -1.571 },
      { k: 'house', x: 13.6, y: -9.6, r: 0.12, v: 0 }, { k: 'house', x: 21.6, y: -9.2, r: -0.25, v: 1 }, { k: 'house', x: 21.5, y: 1.4, r: -0.3, v: 2 },
      { k: 'well', x: 18.6, y: 7 }, { k: 'haystack', x: -16.8, y: 1.6 }, { k: 'haystack', x: -15.6, y: 2.8, s: 0.8 }, { k: 'scarecrow', x: 3.4, y: 8.2, r: 0.3 },
      { k: 'cart', x: -17.4, y: 5.2, r: 0.6 }, { k: 'plum', x: 21.4, y: -3.4, s: 1.1 }, { k: 'plum', x: 13.7, y: 8, s: 1.1 }, { k: 'plum', x: -6.4, y: 8.9 },
      { k: 'bamboo', x: -17.6, y: -10.4, s: 1.1 }, { k: 'bamboo', x: -8.4, y: -10 }, { k: 'bamboo', x: 5.6, y: -10.2, s: 1.1 }, { k: 'fence', x: 10.4, y: 7.9, r: 0.1 }, { k: 'shrinelet', x: -18.6, y: -2.2, r: 0.3 },
    ],
    air: 'petals',
  },
  gold: 250, lives: 20, cap: 2,
  waves: [
    wave(g('imp', 7, 1.2)),
    wave(g('imp', 14, 0.75)),
    wave(g('fox', 7, 0.9), g('imp', 10, 0.7, 5)),
    wave(g('imp', 20, 0.45), g('fox', 9, 0.7, 6)),
    wave(g('boar', 7, 2), g('imp', 18, 0.45, 4), g('fox', 6, 0.7, 14)),
    wave(g('fox', 18, 0.4), g('boar', 9, 1.5, 5), g('imp', 26, 0.32, 8), g('fox', 10, 0.5, 20)),
  ],
  watches: [1, 1, 1, 1, 2],
  trial: { ban: ['guard', 'cracker'], note: ['No Guard Halls or Firecracker Works.', '不能建武馆和炮仗坊。'] },
};

export const bamboo: LevelDef = {
  id: 'bamboo', num: 2, region: 0, biome: 'village',
  name: ['Bamboo Bend', '竹林弯'],
  intro: [
    'The bamboo is so thick here that noon looks like evening. Tonight, evening looks like nothing at all.',
    '竹子太密，中午都像傍晚。到了今晚，更是伸手不见五指。',
  ],
  tip: ['Towers can only aim at a Shade while it stands in light. Keep the posts burning.', '影子只有站在光里才会被塔发现。别让灯柱灭了。'],
  pin: [0.148, 0.784],
  roads: [[
    [-26, -7.2], [-19, -7], [-12, -5.6], [-5, -4.8], [2, -5.6], [8.6, -4.8], [11.6, -1.4], [8, 1.8], [1, 1.6], [-6, 1.2], [-11.4, 2.8], [-12, 6.4], [-7, 8.6], [0, 7.8], [7, 8], [12.6, 6.4], [18, 5.4], [26, 5],
  ]],
  plots: [
    [-14.6, -2.8], [-8.4, -1.8], [-4.2, -1.8], [0.4, -2], [4.8, -1.8], [8.2, -1.6], [-1.6, -8.2], [-8.4, 5.2], [-4, 4.8], [0.6, 4.8], [5.2, 5], [14.8, 0.4], [11.4, 3.6],
  ],
  posts: [[-9, -7.4], [6.2, -7.2], [-9.4, 0.2], [3.2, 3.6], [-14, 5.2]],
  scenery: {
    seed: 23,
    hills: [{ x: -13, y: -13, r: 6, h: 2.2 }, { x: 13, y: -12, r: 7, h: 2.6 }, { x: 20, y: -4, r: 5, h: 1.6 }],
    props: [
      { k: 'bamboo', x: -18.4, y: -1.6, s: 1.15 }, { k: 'bamboo', x: -17.6, y: 2.6 }, { k: 'bamboo', x: -16.4, y: 9.4, s: 1.1 }, { k: 'bamboo', x: -12.4, y: -10.4, s: 1.2 }, { k: 'bamboo', x: -7.6, y: -10.8 },
      { k: 'bamboo', x: 4.4, y: -10.6, s: 1.15 }, { k: 'bamboo', x: 9.4, y: -9.4, s: 1.2 }, { k: 'bamboo', x: 13.8, y: -7.6, s: 1.25 }, { k: 'bamboo', x: 17.6, y: -5, s: 1.15 }, { k: 'bamboo', x: 19.4, y: -0.8, s: 1.1 },
      { k: 'bamboo', x: 16.8, y: -10.4, s: 1.2 },
      { k: 'shrinelet', x: 15.2, y: -3.2, r: -0.4 }, { k: 'statue', x: -18.2, y: 6, s: 0.8, r: 0.4 }, { k: 'fence', x: 3, y: 10.8 }, { k: 'fence', x: 5.9, y: 10.9, r: 0.05 }, { k: 'jar', x: 9.6, y: 10.6 },
      { k: 'cart', x: 17.4, y: 8.4, r: -0.3 }, { k: 'house', x: 19, y: 2.2, r: -0.15, v: 1, s: 0.9 }, { k: 'rock', x: -1.4, y: 10.8 },
    ],
    air: 'fireflies', wild: 0.7,
  },
  gold: 290, lives: 20, cap: 2,
  waves: [
    wave(g('imp', 18, 0.55)),
    wave(g('fox', 13, 0.6), g('imp', 14, 0.5, 5)),
    wave(g('crow', 8, 1), g('imp', 20, 0.42, 4), g('boar', 3, 2, 8)),
    wave(g('shade', 9, 1.1), g('fox', 12, 0.5, 6), g('boar', 4, 1.8, 10)),
    wave(g('boar', 11, 1.3), g('crow', 9, 0.8, 5), g('imp', 16, 0.4, 12)),
    wave(g('shade', 16, 0.65), g('imp', 30, 0.3, 5), g('boar', 6, 1.4, 12)),
    wave(g('boar', 13, 1), g('fox', 22, 0.35, 4), g('crow', 12, 0.65, 8), g('shade', 8, 0.8, 16)),
    wave(g('shade', 18, 0.5), g('boar', 16, 0.85, 4), g('fox', 22, 0.32, 12), g('crow', 13, 0.6, 14), g('imp', 24, 0.3, 20)),
  ],
  watches: [1, 2, 2, 2, 1],
  trial: { ban: ['lantern', 'guard'], note: ['No Lantern Houses or Guard Halls. You still have the posts.', '不能建灯楼和武馆，只能靠灯柱。'] },
};

export const bridge: LevelDef = {
  id: 'bridge', num: 3, region: 0, biome: 'village',
  name: ['Old Stone Bridge', '老石桥'],
  intro: [
    'Two roads meet at the bridge, and so does everything that walks on them. Something heavy is on its way, and it has not finished eating.',
    '两条路在桥头会合，路上的东西也一样。有个很重的家伙正在过来，而且还没吃饱。',
  ],
  tip: ['Lamp Moths put posts out. An archer near the lanterns keeps them away.', '扑灯蛾会扑灭灯柱。在灯旁边放一座箭楼就能防住。'],
  pin: [0.242, 0.8],
  roads: [
    [[-26, -6.8], [-19, -7.2], [-13.4, -7.8], [-8.6, -6], [-7, -2.4], [-3, 0.7], [3, 0.8], [8, 0.6], [11.4, 3.4], [15.4, 3.4], [17.2, 0], [14.8, -3.6], [15, -7.4], [18.6, -10], [23, -12.6]],
    [[-26, 7.4], [-19, 7.8], [-13.4, 8.6], [-8.6, 7.2], [-7, 3.8], [-3, 0.8], [3, 0.8], [8, 0.6], [11.4, 3.4], [15.4, 3.4], [17.2, 0], [14.8, -3.6], [15, -7.4], [18.6, -10], [23, -12.6]],
  ],
  plots: [
    [-16.6, -4.6], [-10.4, -2.8], [-5.4, -5.4], [-10.2, 4], [-16.4, 5.2], [-4.8, 6.4], [-2.6, -2.4], [-2.6, 4], [8.4, -2.6], [7.8, 4.2], [12, 0], [14.2, 6.6], [11.6, -5.4], [18.4, -4],
  ],
  posts: [[-11.6, -8.8], [-11.6, 10], [-5.9, 0.75], [7, -1.4], [13.2, 1.4], [16.6, -6.4]],
  scenery: {
    seed: 37,
    water: [{ pts: [[1.8, -17], [2.6, -10], [3.6, -4], [2.9, 1], [3.6, 6], [2.4, 11], [3.4, 17]], w: 1.75 }],
    hills: [{ x: -20, y: 0, r: 6, h: 2 }, { x: 9, y: -12, r: 6, h: 2 }, { x: 9, y: 11, r: 5, h: 1.2 }],
    props: [
      { k: 'gate', x: 18.4, y: -9.8, r: -0.6 }, { k: 'house', x: 12, y: -10.4, r: 0.15, v: 2 }, { k: 'house', x: 21.6, y: -5.6, r: -0.35, v: 0 }, { k: 'willow', x: 6.8, y: -5.9 }, { k: 'willow', x: 6, y: 8.2, s: 1.05 }, { k: 'willow', x: -0.8, y: -6.4, s: 0.95 },
      { k: 'boat', x: 3.2, y: -8, r: 1.45 }, { k: 'lotus', x: 3.7, y: 6.6 }, { k: 'lotus', x: 2.9, y: 9.6, v: 1 }, { k: 'jetty', x: 0.9, y: 9.4, r: 0.1 }, { k: 'shrinelet', x: -14.6, y: 0.4, r: 0.2 }, { k: 'haystack', x: -18.2, y: 10.6 },
      { k: 'plum', x: -18.8, y: -2, s: 1.2 }, { k: 'plum', x: -16, y: -11, s: 1.1 }, { k: 'plum', x: 10.6, y: 7.4 }, { k: 'bamboo', x: -6.4, y: -10.2, s: 1.1 }, { k: 'bamboo', x: -20, y: 4.2 }, { k: 'cart', x: 17.6, y: 6.4, r: 0.4 }, { k: 'well', x: 20.4, y: 3.2 },
      { k: 'statue', x: 6, y: 3.2, s: 0.6 }, { k: 'fence', x: -2.4, y: 9.4, r: -0.1 },
    ],
    air: 'petals',
  },
  gold: 330, lives: 20, cap: 3,
  waves: [
    wave(g('imp', 8, 1), g('imp', 8, 1, 3, 1)),
    wave(g('fox', 7, 0.8), g('boar', 3, 2.4, 3, 1)),
    wave(g('crow', 6, 1), g('shade', 5, 1.2, 4, 1)),
    wave(g('ogre'), g('imp', 12, 0.6, 3, 1), g('imp', 8, 0.6, 8)),
    wave(g('moth', 5, 1.4), g('fox', 8, 0.7, 4, 1), g('boar', 4, 1.8, 7)),
    wave(g('witch'), g('boar', 5, 1.4, 1), g('shade', 6, 1, 6, 1)),
    wave(g('ogre', 2, 6), g('crow', 9, 0.7, 4, 1), g('moth', 4, 1.2, 10)),
    wave(g('fox', 14, 0.5), g('fox', 10, 0.6, 5, 1), g('witch', 1, 1, 8, 1), g('boar', 5, 1.2, 9, 1)),
    wave(g('shade', 9, 0.8), g('ogre', 2, 5, 3, 1), g('moth', 6, 0.9, 8), g('witch', 1, 1, 6, 1)),
    wave(g('boarking', 1, 1, 6), g('imp', 14, 0.6), g('boar', 5, 1.5, 9, 1), g('fox', 10, 0.7, 20, 1), g('crow', 6, 1, 24)),
  ],
  watches: [2, 2, 2, 2, 2], boss: 'boarking',
  trial: { ban: ['archer', 'shrine'], note: ['No Archer Pavilions or Talisman Shrines.', '不能建箭楼和符坛。'] },
};
