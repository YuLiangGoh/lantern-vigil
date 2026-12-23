import type { LevelDef } from '../types.ts';
import { g, wave } from './make.ts';

/** Kunlun: the top of the world, where the thing under the mountain lives. */

export const stair: LevelDef = {
  id: 'stair', num: 10, region: 3, biome: 'snow',
  name: ['Frozen Stair', '冰阶'],
  intro: [
    'Nine hundred and ninety-nine steps up the mountain, all of them ice. You took the whole day. The wolves know a shorter way.',
    '上山九百九十九级台阶，级级是冰。你们爬了一整天，而狼群知道一条近路。',
  ],
  tip: ['Frost Wraiths freeze the nearest tower. Keep something behind it that can still shoot.', '霜魂会冻住最近的塔。后面要留一座还能开火的。'],
  pin: [0.792, 0.8],
  roads: [
    [[-26, 7.6], [-19, 8], [-11, 7.8], [-3, 8.6], [5, 8], [11, 6.8], [12.8, 3.8], [8.4, 1.6], [1, 2], [-6, 1.2], [-11, -0.8], [-10.6, -4.4], [-5, -6], [2, -5.2], [9, -6], [14, -5], [17.4, -7.6], [18.2, -12]],
    [[-26, -2.6], [-20, -2.8], [-15.4, -4.4], [-10.6, -5.2], [-5, -6], [2, -5.2], [9, -6], [14, -5], [17.4, -7.6], [18.2, -12]],
  ],
  plots: [
    [-13.6, 5], [-7.4, 4.8], [-2.6, 5.2], [2, 5], [6.6, 4.8], [15.6, 6.4], [15.4, 1.4], [5.4, -1.2], [1, -1.6], [-3.4, -2.2], [-7.4, -2.2], [-14, -1.4], [-7.8, -8.8], [5.4, -8.6], [10.8, -2.6], [17.4, -3.4],
  ],
  posts: [[-15.6, 10], [8.8, 9], [10.8, 4.2], [-3.8, 3.2], [-12.8, -7], [1.8, -7.4], [13, -7.4]],
  scenery: {
    seed: 101,
    hills: [{ x: -20, y: 2.6, r: 5.4, h: 2.2 }, { x: 20, y: 1, r: 5, h: 2.2 }, { x: -2, y: -12.6, r: 7, h: 2.8 }, { x: 10, y: -12, r: 5, h: 2.4 }],
    props: [
      { k: 'strand', x: -19.6, y: 8, r: 1.571 }, { k: 'arch', x: 17.9, y: -9, r: 0.18, s: 0.95 }, { k: 'ice', x: -17.6, y: 4.6, s: 1.3 }, { k: 'ice', x: 12.6, y: 10, s: 1.2, v: 1 }, { k: 'ice', x: 18.8, y: 4, s: 1.4, v: 2 }, { k: 'ice', x: -3, y: -9.2, s: 1.3, v: 3 }, { k: 'ice', x: -16.8, y: -7.4, s: 1.4, v: 4 },
      { k: 'pine', x: -20.4, y: 2.2, s: 1.2, v: 10 }, { k: 'pine', x: -12, y: -10.2, s: 1.25, v: 11 }, { k: 'pine', x: 1.4, y: -10.6, s: 1.2, v: 12 }, { k: 'pine', x: 9.4, y: -10, s: 1.2, v: 10 }, { k: 'pine', x: 19.8, y: -1, s: 1.2, v: 11 },
      { k: 'snowman', x: -0.4, y: 11.2, v: 1 }, { k: 'shrinelet', x: 13.4, y: -10.2 }, { k: 'banner', x: 14, y: -1.2, s: 0.8 }, { k: 'rock', x: -9.4, y: 11, s: 1.2 }, { k: 'rock', x: 4.6, y: 11, s: 1.1 },
    ],
    air: 'snow',
  },
  gold: 660, lives: 20, cap: 4,
  waves: [
    wave(g('wolf', 7, 0.72), g('ghost', 7, 0.72, 3)),
    wave(g('jiangshi', 7, 1.08), g('crow', 9, 0.64, 4)),
    wave(g('wolf', 8, 0.64, 0, 1), g('shade', 10, 0.56, 2)),
    wave(g('wraith', 3, 2.4), g('boar', 11, 0.66, 2), g('moth', 8, 0.64, 6)),
    wave(g('lion', 2, 5), g('wolf', 9, 0.55, 4, 1)),
    wave(g('drummer', 2, 3, 1.5), g('ghost', 13, 0.47), g('wraith', 3, 2, 5)),
    wave(g('ogre', 6, 1.75), g('wolf', 10, 0.47, 2, 1), g('witch', 3, 1.8, 3)),
    wave(g('centipede', 2, 5), g('wraith', 4, 1.6, 4), g('crow', 13, 0.42, 6)),
    wave(g('jiangshi', 10, 0.84), g('wolf', 11, 0.47, 3, 1), g('toad', 2, 4, 5)),
    wave(g('lion', 3, 3.6), g('wraith', 6, 1.22, 3), g('shade', 13, 0.38, 5)),
    wave(g('ghost', 18, 0.37), g('drummer', 3, 2, 1.5), g('witch', 4, 1.4, 4), g('wolf', 11, 0.47, 8, 1)),
    wave(g('ogre', 8, 1.46), g('centipede', 2, 5, 3), g('moth', 11, 0.47, 8), g('wolf', 9, 0.46, 10, 1)),
    wave(g('wraith', 8, 1.09), g('jiangshi', 11, 0.66, 3), g('lion', 3, 3.4, 5), g('fox', 22, 0.28, 14)),
    wave(g('wolf', 16, 0.37, 0, 1), g('wolf', 16, 0.41, 2), g('lion', 4, 2.8, 4), g('wraith', 7, 1.25, 8), g('ghost', 13, 0.43, 14), g('toad', 2, 4, 10)),
  ],
  watches: [3, 3, 3, 3, 2],
  trial: { ban: ['cracker', 'shrine'], note: ['No Firecracker Works or Talisman Shrines. The powder froze, and so did the ink.', '不能建炮仗坊和符坛。火药冻住了，墨也冻住了。'] },
};

export const temple: LevelDef = {
  id: 'temple', num: 11, region: 3, biome: 'snow',
  name: ['Cloud Temple', '云中寺'],
  intro: [
    'The monks went down the mountain at dusk and asked for one small favour: that somebody ring the bell at midnight. They did not say what would come to listen.',
    '僧人们黄昏时下了山，只托了一件小事：半夜替他们敲钟。他们没说，会有什么东西来听。',
  ],
  tip: ['A Kui shuts down every tower near where it lands. Spread your towers along the road.', '夔一落地，周围的塔都会停摆。把塔沿路分散开。'],
  pin: [0.854, 0.564],
  roads: [
    [[26, -5.6], [19, -6], [13.6, -8], [8, -7.4], [5.6, -3.8], [8.6, -0.6], [13, 1.8], [12.4, 5.8], [7, 7.6], [1.4, 6.4], [-0.6, 2.6], [-4.6, 0], [-9, -2.6], [-9, -6.6]],
    [[-26, 7.4], [-19, 7.8], [-13.4, 8.6], [-8.6, 7], [-8.4, 3.4], [-13, 1.2], [-14, -2.4], [-9.6, -4.4], [-9, -6.8]],
  ],
  plots: [
    [16.4, -3.6], [10.6, -4.6], [2.4, -5.8], [5, -0.4], [11.8, -1.8], [9.4, 3.4], [16, 4.4], [4, 3.8], [4.6, 10], [-1.6, 8.4], [-3.8, 3.4], [-1.4, -1.4], [-5.4, -4.6], [-11, 5.2], [-11.6, -0.8], [-16.8, -0.4], [-16, 5.6], [-12.8, -6.6],
  ],
  posts: [[14.6, -5.8], [6.8, -9.4], [12.8, -0.3], [9.6, 8.8], [-3.4, -1.1], [-6.4, 5.2], [-6.6, -2.8]],
  scenery: {
    seed: 113,
    hills: [{ x: 1, y: -12.6, r: 6, h: 2.6 }, { x: 19, y: 0.4, r: 5, h: 2 }, { x: -20, y: -7, r: 6, h: 2.6 }],
    props: [
      { k: 'temple', x: -9, y: -10.4, s: 0.9 }, { k: 'bell', x: -2.6, y: -8.6, s: 1.05 }, { k: 'stupa', x: -15.4, y: -9.6, s: 0.95 }, { k: 'stupa', x: 1.6, y: -9.4, s: 0.85 }, { k: 'banner', x: 0.8, y: -3.2, s: 0.95 }, { k: 'banner', x: -18.8, y: 3, v: 1 }, { k: 'banner', x: 18.4, y: 1.4, v: 2 },
      { k: 'statue', x: 5.4, y: -11, s: 0.9 }, { k: 'pine', x: 11, y: -11, s: 1.3, v: 10 }, { k: 'pine', x: 18.6, y: -9.6, s: 1.2, v: 11 }, { k: 'pine', x: -20, y: -2.4, s: 1.2, v: 12 }, { k: 'pine', x: 18, y: 7.6, s: 1.2, v: 10 }, { k: 'ice', x: 1.2, y: 1, s: 1.1 }, { k: 'ice', x: 13.4, y: 9.6, s: 1.3, v: 2 }, { k: 'ice', x: -5, y: 10.6, s: 1.2, v: 3 },
      { k: 'snowman', x: 1.6, y: 9.6, v: 0 }, { k: 'jar', x: -5.6, y: -7.4 }, { k: 'rock', x: -18, y: 10.4, s: 1.2 },
    ],
    air: 'snow',
  },
  gold: 700, lives: 20, cap: 4, wind: true,
  waves: [
    wave(g('wolf', 8, 0.7), g('jiangshi', 5, 1.2, 2, 1)),
    wave(g('ghost', 10, 0.6, 0, 1), g('crow', 12, 0.5, 2)),
    wave(g('wraith', 4, 1.8), g('shade', 10, 0.5, 2, 1), g('ogre', 2, 3, 4, 1)),
    wave(g('ninehead'), g('boar', 12, 0.6, 2, 1), g('witch', 2, 2, 3, 1)),
    wave(g('lion', 3, 3.6, 0, 1), g('wolf', 10, 0.5, 3)),
    wave(g('kui', 1, 1, 0), g('ghost', 10, 0.5, 2, 1), g('drummer', 2, 2, 3, 1)),
    wave(g('ninehead', 2, 5), g('centipede', 1, 1, 2, 1), g('jiangshi', 8, 0.9, 5)),
    wave(g('wraith', 7, 1.2, 0, 1), g('ogre', 5, 1.8, 2), g('moth', 10, 0.5, 5)),
    wave(g('toad', 2, 4), g('kui', 1, 1, 2, 1), g('wolf', 14, 0.4, 4), g('witch', 4, 1.4, 4, 1)),
    wave(g('ghost', 16, 0.4), g('drummer', 3, 2, 1.5), g('ninehead', 2, 4, 4, 1), g('lion', 2, 4, 6, 1)),
    wave(g('centipede', 3, 4.5), g('wraith', 7, 1, 4, 1), g('skin', 9, 0.7, 8, 1)),
    wave(g('kui', 2, 6), g('jiangshi', 10, 0.7, 2, 1), g('crow', 18, 0.3, 8)),
    wave(g('lion', 5, 2.4, 0, 1), g('ninehead', 3, 3.4, 3), g('wolf', 14, 0.4, 8), g('witch', 4, 1.4, 5, 1)),
    wave(g('ogre', 9, 1.3), g('wraith', 8, 1, 3, 1), g('centipede', 2, 5, 6, 1), g('shade', 14, 0.35, 12)),
    wave(g('kui', 2, 8), g('kui', 1, 1, 4, 1), g('ninehead', 3, 4, 6, 1), g('ghost', 18, 0.4, 10), g('drummer', 3, 2, 12), g('wolf', 16, 0.35, 20, 1), g('lion', 3, 3, 16), g('toad', 2, 4, 14)),
  ],
  watches: [3, 3, 4, 3, 2],
  trial: { ban: ['archer', 'cracker'], note: ['No Archer Pavilions or Firecracker Works: no weapons in a temple.', '不能建箭楼和炮仗坊：佛门清净地，不动刀兵。'] },
};

export const eve: LevelDef = {
  id: 'eve', num: 12, region: 3, biome: 'snow',
  name: ['The Long Night', '除夕'],
  intro: [
    'Every other night was practice. On the summit stands the great lamp that the whole country can see. If it still burns when the rooster crows, the new year may begin. Nian knows this too.',
    '之前的每一夜，都是练习。山顶有一盏大灯，整个天下都看得见。只要它亮到鸡叫，新的一年就可以开始。年兽也知道。',
  ],
  tip: ['Nian is terrified of firecrackers. Its roar puts out every lantern, so be ready to light them again.', '年兽最怕爆竹。它一吼，所有的灯都会灭，准备好重新点亮。'],
  pin: [0.938, 0.364],
  roads: [
    [[4, 16], [3.4, 11.4], [-1.6, 9], [-8, 9], [-12.6, 6.6], [-11.6, 2.8], [-6, 2], [-0.8, 3.4], [2.2, 0.8], [0.6, -2.4], [0, -5.6]],
    [[-26, -3.4], [-19.6, -3.8], [-15, -6.4], [-9.8, -7], [-7.6, -3.6], [-3.8, -1.6], [-0.6, -3], [0, -5.6]],
    [[26, 5], [19.4, 5.4], [15, 7.8], [9.6, 7.2], [8.2, 3.6], [12, 0.6], [14.4, -3], [10.6, -6], [6, -4.8], [2.4, -4.4], [0, -5.6]],
  ],
  plots: [
    [-5, 6], [-9.4, 5], [-14.8, 4], [-2.4, 0.4], [-7.8, -0.6], [1.6, 6.2], [5.2, 9], [5, 1.8], [4, -1.6], [-12.4, -4], [-4.4, -5], [-13.4, -9], [8.4, -2.4], [11.4, -2.4], [11.6, 4.2], [14.6, 4.4], [17, -1], [6.6, -8],
  ],
  posts: [[-5, 10.6], [-13.6, 9], [-3.4, 4.4], [-10.6, -9], [-5.4, -0.6], [12, 9.7], [6, 5], [12.4, -7.4]],
  scenery: {
    seed: 127, paved: true,
    hills: [{ x: -20, y: 1.6, r: 5, h: 2.2 }, { x: 20, y: -6, r: 6, h: 2.6 }, { x: -6, y: -13, r: 5, h: 2 }, { x: 8, y: -13, r: 5, h: 2.2 }],
    props: [
      { k: 'beacon', x: 0, y: -9.2, s: 0.92 }, { k: 'strand', x: 3.7, y: 11.8, v: 1 }, { k: 'strand', x: -19.8, y: -3.8, r: 1.571 }, { k: 'strand', x: 19.6, y: 5.4, r: 1.571 }, { k: 'firework', x: -5.4, y: -8.6 }, { k: 'firework', x: 10, y: -9.2, v: 2 }, { k: 'drumstand', x: -9.6, y: -10.4 }, { k: 'drumstand', x: 13.6, y: -10, v: 1 },
      { k: 'house', x: -17.4, y: -10, r: 0.2, v: 0 }, { k: 'house', x: 18, y: -9.6, r: -0.2, v: 2 }, { k: 'house', x: -18.6, y: 1.2, r: 0.15, v: 1 }, { k: 'snowman', x: -16.8, y: 7.8, v: 1 }, { k: 'snowman', x: 8.6, y: 10.6, v: 0 }, { k: 'ice', x: 16.6, y: 1.6, s: 1.2 }, { k: 'pine', x: -20.4, y: 5.4, s: 1.3, v: 10 }, { k: 'pine', x: 19.6, y: 1.4, s: 1.3, v: 11 }, { k: 'pine', x: -9.4, y: 12.2, s: 1.1, v: 12 },
      { k: 'plum', x: -1.4, y: 12.2, s: 1.1 }, { k: 'plum', x: 19.4, y: -4.4, s: 1.2 }, { k: 'jar', x: -15.8, y: -0.8 },
    ],
    air: 'snow',
  },
  gold: 900, lives: 20, cap: 4,
  waves: [
    wave(g('imp', 13, 0.52), g('fox', 9, 0.54, 2, 1), g('imp', 13, 0.52, 1, 2)),
    wave(g('wolf', 4, 0.99, 0, 2), g('ghost', 6, 0.74, 1, 1)),
    wave(g('bride', 2, 4), g('paperman', 15, 0.42, 1, 1), g('crow', 6, 0.8, 4, 2)),
    wave(g('jiangshi', 5, 1.28, 0, 2), g('ogre', 3, 2.4, 1), g('shade', 7, 0.59, 4, 1)),
    wave(g('lion', 2, 4, 0, 1), g('wraith', 3, 2.04, 2, 2), g('drowned', 7, 0.95, 3)),
    wave(g('centipede', 2, 5), g('skin', 6, 0.98, 2, 1), g('moth', 7, 0.59, 4, 2)),
    wave(g('ghost', 13, 0.47, 0, 2), g('drummer', 2, 2, 1.5, 2), g('kui', 1, 1, 3), g('witch', 3, 1.6, 4)),
    wave(g('ninehead', 2, 4, 0, 1), g('wolf', 12, 0.44, 2, 2), g('boar', 13, 0.52, 3)),
    wave(g('toad', 3, 3), g('ogre', 5, 1.83, 1, 2), g('jiangshi', 7, 0.88, 3, 1), g('bride', 2, 4, 4)),
    wave(g('kui', 2, 6, 0, 2), g('wraith', 5, 1.37, 2), g('ghost', 11, 0.48, 4, 1)),
    wave(g('lion', 4, 2.6), g('centipede', 2, 5, 2, 2), g('witch', 4, 1.4, 4, 1), g('crow', 11, 0.41, 8, 1)),
    wave(g('ninehead', 3, 3), g('skin', 9, 0.64, 2, 2), g('wolf', 12, 0.39, 5, 1), g('shade', 13, 0.37, 9)),
    wave(g('kui', 2, 5), g('jiangshi', 9, 0.75, 2, 1), g('drummer', 3, 2, 4, 1), g('ogre', 5, 1.71, 4, 2)),
    wave(g('lion', 4, 2.4, 0, 2), g('ghost', 16, 0.38, 1), g('wraith', 6, 1.12, 4, 1), g('bride', 3, 3, 6, 2), g('fox', 22, 0.26, 14)),
    wave(g('kui', 2, 6, 0, 1), g('ninehead', 3, 3, 2, 2), g('centipede', 3, 4, 4), g('witch', 4, 1.4, 6), g('toad', 2, 4, 8, 1), g('wolf', 13, 0.4, 14, 2)),
    wave(g('nian', 1, 1, 8), g('imp', 22, 0.37), g('fox', 13, 0.52, 6, 1), g('wolf', 10, 0.68, 14, 2), g('ghost', 13, 0.52, 26, 1), g('jiangshi', 7, 1.1, 36, 2), g('kui', 1, 1, 46, 1), g('wraith', 4, 1.66, 54, 2), g('ninehead', 2, 5, 62, 1), g('lion', 2, 5, 72, 2)),
  ],
  watches: [3, 4, 4, 4, 1], boss: 'nian',
  trial: { ban: ['lantern', 'guard'], note: ['No Lantern Houses or Guard Halls. Everyone is at home eating dumplings.', '不能建灯楼和武馆。大家都在家吃饺子。'] },
};
