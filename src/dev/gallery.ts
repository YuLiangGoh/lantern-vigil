import { Mesh } from 'three';
import { Vector3 } from 'three';
import { Cast, Pose } from '../render/crowd.ts';
import { Kit } from '../render/kit.ts';
import { lit } from '../render/materials.ts';
import { HERO_MODELS, MAN_MODELS } from '../render/models/folk.ts';
import { type Model, still } from '../render/models/kin.ts';
import { buildProp } from '../render/models/props.ts';
import { Stage } from '../render/stage.ts';
import type { PropKind } from '../data/types.ts';

/** Every figure side by side, for checking shapes and movement. Only used while developing: ?gallery=folk&h=0.3 */
export const gallery = async (stage: Stage, q: URLSearchParams): Promise<void> => {
  const which = q.get('gallery') ?? 'folk';
  let list: [string, Model][] = [...Object.entries(HERO_MODELS), ...Object.entries(MAN_MODELS)];
  if (which === 'foes') {
    const m = await import('../render/models/foes.ts');
    list = Object.entries(m.FOE_MODELS);
  }
  if (which === 'towers') {
    const m = await import('../render/models/towers.ts');
    const wrap = (t: (typeof m.MASTERY_MODELS)['clay']): Model => ({ build: t.build, size: 1, tall: t.tall, foot: 1, pose: (p, a) => t.pose(p, { t: a.t, aim: Math.sin(a.t * 0.4), since: a.t % 1.6, heat: 0.5, beat: Math.floor(a.t / 1.6), id: a.id }) });
    list = [...Object.entries(m.TOWER_MODELS).flatMap(([n, l]) => l.map((t, i) => [`${n}${i + 1}`, wrap(t)] as [string, Model])), ...Object.entries(m.MASTERY_MODELS).map(([n, t]) => [n, wrap(t)] as [string, Model])];
  }
  if (which === 'props') {
    const kinds: PropKind[] = ['house', 'shop', 'stall', 'gate', 'arch', 'pagoda', 'temple', 'bell', 'stupa', 'statue', 'ruin', 'tent', 'tower', 'wall', 'clayman', 'boat', 'jetty', 'lotus', 'banner', 'steps', 'ice', 'jar', 'drumstand', 'firework', 'plum', 'maple', 'willow', 'poplar', 'pine', 'bamboo', 'rock', 'well', 'ding', 'sedan', 'beacon', 'strand', 'lock', 'snowman', 'camel'];
    list = kinds.map((n) => [n, { build: (k: Kit) => void buildProp(k, n, 1, 'village', () => {}), size: 1, tall: 2, foot: 1, pose: () => {} }]);
  }
  const only = q.get('only')?.split(',');
  if (only) list = list.filter(([n]) => only.includes(n));
  const cast = new Cast(), pose = new Pose();
  stage.scene.add(cast.group);
  const k = new Kit();
  k.box(80, 0.2, 60, '#8a9a5c', { at: [0, -0.1, 0] });
  const ground = new Mesh(k.build(), lit());
  ground.receiveShadow = true;
  stage.scene.add(ground);
  stage.hour = Number(q.get('h') ?? 0.3);
  const cols = Number(q.get('cols') ?? 7), gap = Number(q.get('gap') ?? 2.2), rows = Math.ceil(list.length / cols);
  const mode = q.get('do') ?? 'idle', turn = Number(q.get('turn') ?? 0.45), pitch = Number(q.get('pitch') ?? 24) * Math.PI / 180;
  const size = (): void => stage.resize(innerWidth, innerHeight);
  addEventListener('resize', size);
  size();
  const wide = cols * gap, d = (wide / 2) / Math.tan((26 * Math.PI) / 360) / Math.min(stage.w / stage.h, (wide / (rows * gap)) || 1) * 1.05;
  const look = new Vector3(0, 0.6, 0), pos = new Vector3(0, 0.6 + Math.sin(pitch) * d, Math.cos(pitch) * d);
  stage.rig.fly({ pos, look }, 0.01, undefined, true);
  const act = still(), info: Record<string, number> = {};
  let last = performance.now(), t = 0;
  const loop = (now: number): void => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    t += dt;
    cast.begin();
    stage.lights.begin();
    list.forEach(([name, m], i) => {
      const x = ((i % cols) - (Math.min(cols, list.length) - 1) / 2) * gap, z = (Math.floor(i / cols) - (rows - 1) / 2) * gap * 1.15;
      const c = cast.crowd(name, () => {
        const kit = new Kit();
        m.build(kit);
        info[name] = kit.triangles;
        return { geo: kit.build(), rig: kit.rig };
      });
      Object.assign(act, still(), { t: t + i, id: i });
      if (mode === 'walk') {
        act.go = 1;
        act.walk = t * 9;
        act.hop = ((t * 1.05) % 1) < 0.5 ? ((t * 1.05) % 1) * 2 : -1;
      }
      if (mode === 'hit') {
        act.fight = 1;
        act.hit = (t * 1.1) % 1.3 < 1 ? (t * 1.1) % 1.3 : -1;
      }
      if (mode === 'cast') act.cast = (t * 0.8) % 1.2 < 1 ? (t * 0.8) % 1.2 : -1;
      if (q.get('n')) act.n = Number(q.get('n'));
      pose.reset();
      m.pose(pose, act);
      c.add(pose, x, pose.up * m.size, z, turn + (q.get('spin') ? t : 0), pose.lean, pose.roll, m.size, pose.flat, Number(q.get('gone') ?? 0), 1, i * 0.37);
      stage.lights.add(x, z, 2, 1, 0.66, 0.36, stage.lamp * Number(q.get('lamp') ?? 0.7), 0.3);
    });
    cast.end();
    stage.render(dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  Object.assign(window, { stage, info });
};
