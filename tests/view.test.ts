import { type BufferGeometry, type InstancedBufferGeometry, type Mesh, Scene } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { ENEMY_IDS } from '../src/data/enemies.ts';
import { HERO_IDS } from '../src/data/heroes.ts';
import { levelById } from '../src/data/levels/index.ts';
import { MASTERIES, MASTERY_IDS, TOWER_IDS } from '../src/data/towers.ts';
import type { MasteryId } from '../src/data/types.ts';
import { Kit } from '../src/render/kit.ts';
import { LightMap } from '../src/render/lightmap.ts';
import { FOE_MODELS } from '../src/render/models/foes.ts';
import { HERO_MODELS, MAN_MODELS } from '../src/render/models/folk.ts';
import { danceBody, danceHead, dragonBody, dragonHead, plot, post, SHOTS } from '../src/render/models/things.ts';
import { MASTERY_MODELS, TOWER_MODELS } from '../src/render/models/towers.ts';
import type { Stage } from '../src/render/stage.ts';
import { View } from '../src/render/view.ts';
import type { World } from '../src/render/world.ts';
import { makeEnemy } from '../src/sim/foes.ts';
import { Sim } from '../src/sim/sim.ts';
import type { Lion, ManKind, ShotKind } from '../src/sim/types.ts';

/** A canvas nobody looks at: it takes every order and does nothing. */
const quiet: unknown = new Proxy(() => undefined, { get: () => quiet, set: () => true, apply: () => quiet });
vi.stubGlobal('document', { createElement: () => ({ getContext: () => quiet }) });

type Build = (k: Kit) => void;
/** What a model looks like, shape and colours, as a word, to tell the figures in a picture apart. */
const shape = (g: BufferGeometry): string => ['position', 'color', 'aExt'].map((k) => {
  const p = g.getAttribute(k).array;
  let sum = 0;
  for (let i = 0; i < p.length; i++) sum += p[i]! * (1 + (i % 7));
  return `${p.length}/${sum.toFixed(3)}`;
}).join(' ');
const made = (build: Build): string => {
  const k = new Kit();
  build(k);
  return shape(k.build());
};
/** Draws one picture of the battle, only without a graphics chip, and counts how often each model is in it. */
const look = (S: Sim): Map<string, number> => {
  const stage = { scene: new Scene(), lights: new LightMap(), lamp: 1, moon: 0, time: 0 } as unknown as Stage;
  const world = { land: { floorAt: () => 0 }, lamps: [] } as unknown as World, view = new View(stage, world, S, 'high');
  view.frame(0, 1);
  // Figures that show through a roof are drawn twice from the same geometry, and count once.
  const seen = new Map<string, number>();
  for (const g of new Set((view.cast.group.children as Mesh[]).map((m) => m.geometry as InstancedBufferGeometry))) if (g.instanceCount > 0) seen.set(shape(g), (seen.get(shape(g)) ?? 0) + g.instanceCount);
  view.dispose();
  return seen;
};

describe('the battle on the screen', () => {
  const halls: [string, 1 | 2 | 3, MasteryId | null][] = [['level 1', 1, null], ['level 2', 2, null], ['level 3', 3, null], ['monks', 3, 'monks'], ['clay', 3, 'clay']];
  it.each(halls)('a guard hall is one building with three people: %s', (_, lv, m) => {
    const S = new Sim(levelById('eve'), { cap: 4 }), s = S.s;
    s.gold = 1e5;
    S.apply({ c: 'build', plot: 0, k: 'guard' });
    const t = s.towers[0]!;
    while (t.lv < lv) S.apply({ c: 'up', id: t.id });
    if (m) S.apply({ c: 'master', id: t.id, m });
    const seen = look(S), man = s.men[0]!.k as Exclude<ManKind, 'hero'>;
    expect(s.men.map((q) => q.k)).toEqual([man, man, man]);
    expect(seen.get(made((m ? MASTERY_MODELS[m] : TOWER_MODELS.guard[lv - 1]!).build)), 'buildings').toBe(1);
    expect(seen.get(made(MAN_MODELS[man].build)), 'people').toBe(3);
  });

  it('everything there is has its own model', () => {
    const S = new Sim(levelById('eve'), { cap: 4 }), s = S.s, want: [string, Build, number][] = [];
    s.gold = 1e5;
    S.apply({ c: 'build', plot: 0, k: 'guard' });
    const t = s.towers.pop()!, u = s.men[0]!;
    s.men.length = 0;
    for (const k of TOWER_IDS) TOWER_MODELS[k].forEach((q, i) => {
      s.towers.push({ ...t, id: S.newId(), k, lv: i + 1 });
      want.push([`${k} ${i + 1}`, q.build, 1]);
    });
    for (const m of MASTERY_IDS) {
      s.towers.push({ ...t, id: S.newId(), k: MASTERIES[m].of, lv: 3, m });
      want.push([m, MASTERY_MODELS[m].build, 1]);
    }
    for (const [k, q] of Object.entries(MAN_MODELS)) {
      s.men.push({ ...u, id: S.newId(), k: k as ManKind });
      want.push([k, q.build, 1]);
    }
    ENEMY_IDS.forEach((k, i) => {
      if (k !== 'segment') makeEnemy(S, k, 0, 12 + i);
      // The painted skin still looks like a neighbour, and the centipede brings its own body.
      want.push([k, FOE_MODELS[k === 'skin' ? 'neighbour' : k].build, k === 'segment' ? 7 : 1]);
    });
    for (const [k, b] of Object.entries(SHOTS)) {
      s.shots.push({ id: S.newId(), k: k as ShotKind, x0: 0, y0: 0, h0: 1, x: 0, y: 0, tx: 4, ty: 0, to: 0, t: 0.5, dur: 1, dmg: 0, type: 'phys', splash: 0, by: 0, pierce: 0, burn: 0, a: 0, dead: false });
      want.push([`shot ${k}`, b, 1]);
    }
    const dance: Lion = { id: S.newId(), road: 0, d: 20, left: 5, x: 0, y: 0, px: 0, py: 0, face: 0, hit: [], k: 'lion', dmg: 0 };
    s.lions.push(dance, { ...dance, id: S.newId(), k: 'dragon' });
    s.posts[0]!.lit = true;
    want.push(['dance head', danceHead, 1], ['dance body', danceBody(false), 3], ['dance tail', danceBody(true), 1], ['dragon head', dragonHead, 1], ['dragon body', dragonBody, 12]);
    want.push(['lit post', post(true), 1], ['dark post', post(false), s.posts.length - 1], ['empty plot', plot, S.level.plots.length - 1]);
    for (const h of HERO_IDS) {
      const one = new Sim(levelById('eve'), { hero: h });
      expect(look(one).get(made(HERO_MODELS[h].build)), h).toBe(1);
    }
    const seen = look(S);
    expect(want.length).toBeGreaterThan(80);
    expect(want.filter(([, b, n]) => seen.get(made(b)) !== n).map(([k, b, n]) => `${k}: ${seen.get(made(b)) ?? 0} instead of ${n}`)).toEqual([]);
  });
});
