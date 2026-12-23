import { ENEMY_IDS } from '../data/enemies.ts';
import { HERO_IDS } from '../data/heroes.ts';
import { MASTERY_IDS, TOWER_IDS } from '../data/towers.ts';
import { type PicKey, Portraits } from '../render/portraits.ts';
import type { Stage } from '../render/stage.ts';

/** ?pics=1: every picture the menus use, on one sheet. */
export const pics = (stage: Stage): void => {
  const p = new Portraits(stage.renderer), keys: PicKey[] = [
    ...HERO_IDS.flatMap((k) => [`hero:${k}`, `bust:${k}`] as PicKey[]), ...ENEMY_IDS.map((k): PicKey => `foe:${k}`), ...TOWER_IDS.flatMap((k) => [`tower:${k}1`, `tower:${k}2`, `tower:${k}3`] as PicKey[]), ...MASTERY_IDS.map((k): PicKey => `tower:${k}`),
    'man:guard1', 'man:guard2', 'man:guard3', 'man:monk', 'man:clay', 'man:general', 'man:militia', 'man:warden', 'thing:lion', 'thing:cracker', 'thing:post', 'thing:rooster',
  ];
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;overflow:auto;background:#35417a;display:flex;flex-wrap:wrap;gap:6px;padding:8px;align-content:flex-start;pointer-events:auto;z-index:99';
  for (const k of keys) {
    const c = document.createElement('div');
    c.style.cssText = 'width:104px;font:11px sans-serif;color:#fff;text-align:center';
    const e = p.el(k);
    e.style.cssText = 'width:104px;height:104px;display:block;background:#4a5796;background-size:contain;border-radius:8px';
    c.append(e, k);
    box.append(c);
  }
  document.body.append(box);
  const t = performance.now(), n = keys.length;
  p.work(n);
  console.log(`${n} pictures in ${Math.round(performance.now() - t)} ms`);
};
