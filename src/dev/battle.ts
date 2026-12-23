import { LEVELS } from '../data/levels/index.ts';
import type { HeroId, MasteryId, TowerId } from '../data/types.ts';
import type { Stage } from '../render/stage.ts';
import { View } from '../render/view.ts';
import { World } from '../render/world.ts';
import { Bot, STYLES } from '../sim/bot.ts';
import { DT, Sim } from '../sim/sim.ts';

/** ?battle=rice&at=40&hero=mei: a bot plays, this shows it. For looking at things, not part of the game. */
export const battle = (stage: Stage, q: URLSearchParams): void => {
  const level = LEVELS.find((l) => l.id === q.get('battle')) ?? LEVELS[0]!;
  const S = new Sim(level, { hero: (q.get('hero') as HeroId) ?? 'mei', powers: ['rain', 'militia', 'dance'], cap: Number(q.get('cap') ?? 4) });
  S.keep = false;
  if (q.get('gold')) S.s.gold = Number(q.get('gold'));
  const world = new World(level, 'high'), view = new View(stage, world, S, 'high');
  stage.scene.add(world.group);
  stage.biome = level.biome;
  const bot = q.get('bot') === '0' ? null : new Bot(S, STYLES.sharp, 1);
  const run = (secs: number, see = false): void => {
    for (let i = 0; i < secs * 30 && !S.s.over; i++) {
      bot?.step();
      S.step();
      if (see) for (const e of S.ev) view.on(e);
      S.ev.length = 0;
    }
  };
  run(Math.max(0, Number(q.get('at') ?? 0) - 3));
  const size = (): void => {
    stage.resize(innerWidth, innerHeight);
    world.resize(stage.renderer.domElement.height);
  };
  addEventListener('resize', size);
  size();
  let acc = 0, last = performance.now(), speed = Number(q.get('speed') ?? 1), hour = S.hour();
  const tick = (dt: number, speed: number): void => {
    acc += dt * speed;
    while (acc >= DT) {
      acc -= DT;
      bot?.step();
      S.step();
      for (const e of S.ev) view.on(e);
      S.ev.length = 0;
    }
    hour += (S.hour() - hour) * Math.min(1, dt * 1.5);
    stage.hour = q.get('h') ? Number(q.get('h')) : hour;
    view.frame(dt * speed, acc / DT);
    view.lateLights(dt * speed);
    stage.render(dt);
  };
  // `ff` runs the picture without waiting for the screen, so screenshots land on exact moments.
  const ff = (secs: number): void => {
    for (let i = 0; i < secs * 60; i++) tick(1 / 60, 1);
  };
  ff(3);
  Object.assign(window, { S, view, stage, world, ff, bot, setSpeed: (n: number) => (speed = n), T: (k: TowerId, plot: number, lv = 1, m?: MasteryId) => {
    S.s.gold += 9999;
    S.apply({ c: 'build', plot, k });
    const t = S.s.towers.find((o) => o.plot === plot)!;
    S.s.cap = 4;
    while (t.lv < lv) S.apply({ c: 'up', id: t.id });
    if (m) S.apply({ c: 'master', id: t.id, m });
    return t.id;
  } });
  const loop = (now: number): void => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (speed > 0) tick(dt, speed);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
};
