# Lantern Vigil 守岁: design notes

A 3D tower defense game that runs in the browser. 守岁 (shǒu suì, "keeping the year") is the custom of
staying up all night on New Year's Eve with every light burning, because the beast Nian fears light, red
and noise. That custom is the game: hold the road until the rooster crows.

Everything is made in code: models, textures, music and sound. There are no downloaded assets except fonts.

## What makes it different

1. **One level is one night.** Dusk, then the five watches (五更), then dawn. The sky, the light and the
   enemies change with the watch. A night watchman's gong marks each one. On the last watch a countdown
   to cockcrow starts; when the sun comes up it burns whatever is still on the road.
2. **Light is a rule, not a decoration.** Enemies standing in light take more damage. Shades can only be
   aimed at in light. Lantern posts by the road can be lit for a few coins. Moths, wind and bosses put
   them out. What looks lit is lit: the same circles drive the picture and the rules.
3. **Respect for the player's time.** Pause and give orders, 1x/2x/3x speed, rewind to the start of any
   wave, full refund before a wave starts, exact wave preview, target priorities, damage report.
4. Every hero is earned by playing. No purchases, no account, works offline.

## Rules of the simulation (`src/sim`)

- Fixed step of 1/30 s, seeded random numbers, no DOM and no Three.js. Same seed + same orders = same night.
- The whole battle is one plain JSON object (`State`), so a snapshot is a copy. That gives rewind, resume
  after closing the tab, and tests that play whole levels with a bot in milliseconds.
- The renderer and the audio only read state and consume `events`. They never change the state.
- Every player action is a `Command` passed to `sim.apply`.

## Towers (5 families x 3 levels, then 2 masteries with 2 skills each)

| Family | Role | Masteries |
| --- | --- | --- |
| Archer Pavilion 箭楼 | fast, physical, hits air | Repeater Loft 连弩楼 · Moonbow Terrace 射月台 |
| Guard Hall 武馆 | three fighters hold the road | Monks' Court 武僧院 · Clay Army 兵马俑 |
| Talisman Shrine 符坛 | magic, ignores armor | Thunder Altar 雷坛 · Sealing Pagoda 镇妖塔 |
| Firecracker Works 炮仗坊 | blast damage on the ground | Rocket Hive 一窝蜂 · Drum Tower 鼓楼 |
| Lantern House 灯楼 | light, burns everything near it | Sky Lantern Loft 天灯阁 · Demon Mirror 照妖镜 |

## Heroes

Mei the Lamplighter 小梅 · Auntie Wok 梁婶 · Master Fong 方师傅 · Jade Rabbit 玉兔 · Bai the Sword-rider 白衣剑客 ·
Zhong Kui 钟馗

## Regions (3 levels each; the third has a boss)

1. **Lantern Village 灯村**: Rice Terrace Road, Bamboo Bend, Old Stone Bridge (boss: the Boar King)
2. **River Town 水乡**: Night Market, Canal Locks, The Fox Wedding (boss: Nine-Tailed Fox)
3. **The Western Pass 西关**: Jade Gate, The Buried Army, Taotie's Table (boss: Taotie)
4. **Kunlun 昆仑**: Frozen Stair, Cloud Temple, The Long Night (boss: Nian)

Modes for each map: Vigil (campaign), Ember Trial (one life, fewer towers), Endless Night. Plus a Daily Vigil.

## Picture (`src/render`)

- A diorama on a mountain top in a sea of clouds, seen at about 50 degrees. Smooth, chunky, hand-made shapes.
- Three.js WebGL. Lambert materials patched by `stylize()` with: warm light from a top-down **light map**
  (every lantern, shot and explosion is one soft quad drawn into a small texture, sampled by world x/z),
  rim light, painted noise and mist by height.
- Units and towers: one merged geometry per model, a `part` index per vertex, part matrices in one float
  texture, one draw call per model. Animation is code (`pose` functions).
- Post: MSAA half-float target, bloom, filmic curve, colour grade by hour, vignette, paper grain.

## Sound (`src/audio`)

- WebAudio synthesis only: plucked strings (Karplus-Strong), flute, bowed string, drums, clappers, gongs.
- Music is written as patterns and layers that follow the battle.

## Text

English and Simplified Chinese through `tr(en, zh)`. New text goes in both. `npm test` checks that the
bundled font subsets cover every character used.
