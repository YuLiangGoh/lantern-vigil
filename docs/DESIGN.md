# Lantern Vigil 守岁: design notes

For people who want to change the game. How to run it is in the [README](../README.md).

守岁 (shǒu suì, "keeping the year") is the custom of staying up all night on New Year's Eve with every
light burning, because the beast Nian fears light, red and noise. That custom is the game: hold the road
until the rooster crows.

## Ideas that everything else follows

1. **One level is one night.** Dusk, then the five watches (五更), then dawn. The sky, the light, the music
   and the enemies change with the watch, and a gong marks each one. After the last wave a countdown to
   cockcrow starts. When the sun comes up it burns whatever is still on the road.
2. **Light is a rule, not a decoration.** Enemies in light take more damage. Shades can only be aimed at in
   light. Posts by the road can be lit for a few coins; moths, wind and bosses put them out. What looks lit
   is lit: the same circles drive the picture and the rules.
3. **Respect for the player's time.** Orders while paused, 1x/2x/3x speed, going back to before any wave,
   full refund until the next wave starts, exact wave preview, target priorities, damage report.
4. **Everything is earned by playing.** No purchases, no account, works offline.

## Where things are

`src/data` says what exists, `src/sim` decides what happens, `src/render`, `src/audio` and `src/ui` show it,
and `src/game` ties them together.

## Rules (`src/sim`)

- Fixed step of 1/30 s, seeded random numbers, no DOM and no Three.js. Same seed and same orders give the
  same night.
- The whole battle is one plain JSON object (`State`), so a snapshot is a copy. That gives going back,
  resuming after the tab was closed, and bots that play a whole night in a moment.
- Every player action is a `Command` passed to `sim.apply`. It returns false when the order isn't possible.
- Picture, sound and panels only read the state and consume `sim.ev`. They never change it.

| File | What it does |
| --- | --- |
| `sim.ts` | The night itself: orders, waves, light, watches, dawn |
| `foes.ts` | Enemies walking, fighting and doing what only they do |
| `works.ts` | Towers: aiming, shooting, mastery skills |
| `men.ts` | Guards, monks, clay soldiers, militia and heroes |
| `combat.ts` | Hits, armour, burning, stuns, shots in the air |
| `powers.ts` | The three village powers |
| `waves.ts` | Waves for the nights nobody wrote by hand |
| `bot.ts` | Players for testing: `sharp`, `casual`, `lazy` and `new` |

## Kinds of night

| | Waves | Lanterns to lose | How tough |
| --- | --- | --- | --- |
| Vigil | Written by hand, 6 to 16 | 20 | As written, times the difficulty |
| Ember Trial | 6 | 1 | `TOUGH.trial`, and two kinds of tower stay closed |
| Endless Night | No end, a boss every tenth wave | 20 | `TOUGH.endless` |
| Daily Vigil | 12 | 20 | `TOUGH.daily`, and two twists from `data/daily.ts` |

Everybody gets the same daily night: map, enemies, hero, skills and twists all come from the date.
`TOUGH` multiplies health, not numbers. More enemies would not be harder, because each of them also pays.

## Picture (`src/render`)

- A diorama on a mountain top in a sea of clouds, seen at about 50 degrees. Smooth, chunky shapes.
- **Kit.** `kit.ts` builds merged geometry with colours in the vertices. Models in `models/` are functions
  that call it. `Kit.detail` makes the same model finer or coarser.
- **Light.** `lightmap.ts` draws every lantern, shot and blast as one soft disc into a small picture of the
  map from above. Materials look up their own x/z in it. `lit()` in `materials.ts` patches Three's Lambert
  material with that lookup, rim light, painted noise and mist by height.
- **Crowds.** One draw call per model. Each vertex carries a part number, and the matrices of all parts of
  all figures sit in one float texture (`crowd.ts`). Animation is code: `pose` functions. A crowd is found
  again by the function that makes its model, so that function has to stay the same from picture to picture.
- **Hidden figures.** Whoever walks behind a roof or a tree shows through it as a soft hatched glow.
- **Ground.** `land.ts` merges flat ground into large pieces and keeps small ones where it bends.
- **Finish.** MSAA into a half-float target, bloom, filmic curve, colour grade by hour, vignette, paper
  grain (`post.ts`).
- **Films.** Arriving at a night, the sunrise with the rooster, and the fireworks at the very end
  (`party.ts`, `camera.ts`). All of them can be skipped.

Three quality levels set the resolution, `Kit.detail`, the ground, the shadows and the bloom. "Auto" guesses
from the graphics chip and the screen (`guess` in `app.ts`). While playing, `Pace` watches how long pictures
take. It makes the picture smaller if that helps, takes it back if it doesn't (a phone that saves power shows
30 a second whatever we do), and asks for a lower quality level when nothing else is left.

## Panels (`src/ui`)

Plain DOM, sized in `em` on `#ui`, so one font size scales everything. The campaign scroll is painted on a
canvas (`scroll.ts`). On upright phones the camera turns by 90 degrees.

## Sound (`src/audio`)

- WebAudio only, and every sound is computed: plucked strings (Karplus-Strong), flute, bowed string, drums,
  clappers and gongs in `tones.ts`.
- `score.ts` holds the music as patterns. Layers come in with `power`, from 0 (quiet) to 3 (boss).

## Saves and playing offline

- Everything is in `localStorage` under `lantern-vigil:v1`: progress, settings, and a night in progress.
  `save.ts` reads it defensively, so a damaged or older save never stops the game. Players can copy their
  progress as text and paste it on another device.
- `vite build` writes a service worker with the list of files. It is not active with `npm run dev`.
- The build also contains `licenses.txt`: the game's own licence, and those of Three.js and the fonts. The
  About panel shows it.

## Text

English and Simplified Chinese, next to each other: `['Shade', '影子']` in the data, `tr(en, zh)` in panels.
New text goes in both. English follows British spelling. The bundled fonts only hold the characters that are
used; `npm test` finds missing ones and `uv run scripts/fonts.py` rebuilds the fonts.

## Trying things

With `npm run dev`:

| Address | Shows |
| --- | --- |
| `?play=eve&mode=endless` | Straight into a night. Modes: `vigil`, `trial`, `endless`, `daily` |
| `?map=1` | Straight to the campaign scroll |
| `?battle=rice&at=40&hero=mei` | A bot playing, from second 40 |
| `?gallery=foes` | Models on a stage: `folk`, `foes`, `towers` or `props` |
| `?pics=1` | Every portrait on one sheet |

In the console, `auto('sharp')` hands a running night to a bot and `skip(60)` jumps ahead a minute.

| Command | Does |
| --- | --- |
| `npm test` | Rules, texts, fonts, saves, sounds, what a battle draws, and the picture size watcher |
| `npm run balance -- market 5` | Bots play one night, five times per bot |
| `scripts/balance-all.sh 5` | The same for all nights, side by side |
| `scripts/modes-all.sh endless 6` | Bots play the other kinds of night |
| `node --experimental-strip-types scripts/maps.ts` | Checks roads, plots and posts of every map |
| `node --experimental-strip-types scripts/listen.ts fx fx.wav` | Writes the sounds, or a song, to a WAV file |

## Publishing

Every push to `main` is tested, built and put on [GitHub Pages](https://yulianggoh.github.io/lantern-vigil/)
by `.github/workflows/publish.yml`. Pull requests are only tested.

## Adding things

- **A night:** add it to a file in `src/data/levels`, with roads, plots, posts, waves and texts. Run
  `scripts/maps.ts`, then `npm run balance` with its id.
- **An enemy:** numbers and texts in `src/data/enemies.ts`, a model in `src/render/models/foes.ts`, and, if
  it does something special, a case in `src/sim/foes.ts`. The almanac picks it up by itself.
