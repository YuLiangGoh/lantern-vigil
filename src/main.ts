import { rice } from './data/levels/rice.ts';
import { battle } from './dev/battle.ts';
import { gallery } from './dev/gallery.ts';
import { Stage } from './render/stage.ts';
import { World } from './render/world.ts';

const q = new URLSearchParams(location.search);
const stage = new Stage(document.querySelector('#view')!, 'high');
const scenery = (): void => {
const t0 = performance.now();
const world = new World(rice, 'high');
console.log('world built in', Math.round(performance.now() - t0), 'ms');
stage.scene.add(world.group);
stage.hour = Number(q.get('h') ?? 0.3);
const size = (): void => {
  stage.resize(innerWidth, innerHeight);
  world.resize(stage.renderer.domElement.height);
};
addEventListener('resize', size);
size();
let last = performance.now();
const loop = (now: number): void => {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  stage.lights.begin();
  for (const [x, z] of rice.posts) stage.lights.add(x, z, 3.4, 1, 0.62, 0.26, 1.15 * stage.lamp, 0.35);
  for (const p of rice.scenery.props ?? []) {
    if (p.k === 'house') stage.lights.add(p.x, p.y + 1.6, 3.2, 1, 0.55, 0.2, 0.9 * stage.lamp);
    if (p.k === 'gate') stage.lights.add(p.x, p.y, 4.6, 1, 0.5, 0.2, 1.2 * stage.lamp);
  }
  stage.render(dt);
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
Object.assign(window, { stage, world });
};
if (q.get('gallery')) void gallery(stage, q);
else if (q.get('battle')) battle(stage, q);
else scenery();
