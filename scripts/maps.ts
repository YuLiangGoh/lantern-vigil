// Checks the drawing of every map and lays them out as one picture.
// node --experimental-strip-types --no-warnings scripts/maps.ts [level id] [out.svg]
import { writeFileSync } from 'node:fs';
import { dist } from '../src/core/math.ts';
import { LEVELS } from '../src/data/levels/index.ts';
import type { LevelDef, PropKind } from '../src/data/types.ts';
import { buildPath, nearestOn } from '../src/sim/path.ts';

/** Footprint radius and height of the props that matter here. */
const SIZE: Partial<Record<PropKind, [r: number, tall: number]>> = {
  house: [2.2, 3.1], shop: [2.1, 3.3], stall: [1.2, 2.1], gate: [1.6, 4.2], well: [0.8, 1.9], cart: [0.9, 1], fence: [1.2, 0.7], scarecrow: [0.5, 1.8], haystack: [0.8, 1.4], shrinelet: [0.7, 1.4],
  boat: [1.6, 1], jetty: [1.4, 1], pagoda: [2.2, 9], willow: [1.5, 3], statue: [1.1, 3.2], ruin: [1.9, 2.6], arch: [1, 4], tent: [1.5, 2.5], jar: [0.7, 0.9], temple: [3.2, 6], banner: [0.5, 3.6],
  bell: [1.5, 3.2], ice: [0.7, 1.6], stupa: [1.6, 4], terrace: [4.6, 2], bamboo: [1.5, 4.2], pine: [1, 2.8], plum: [1.2, 2.6], maple: [1.2, 2.6], rock: [0.8, 0.9], poplar: [0.9, 2.8], lotus: [1, 0.3],
  drumstand: [0.9, 1.7], firework: [0.7, 0.8], clayman: [0.9, 1.3], wall: [2.2, 2.1], tower: [1.6, 4.6], ding: [2.4, 3], sedan: [1.4, 2.4], beacon: [2.8, 7.4], strand: [2, 3], lock: [2.8, 1.8], snowman: [0.6, 1.9], camel: [1.2, 1.9],
};
const WET = new Set<PropKind>(['boat', 'lotus', 'jetty', 'bridge', 'lock']), ON_ROAD = new Set<PropKind>(['gate', 'arch', 'steps', 'strand']);

const water = (L: LevelDef): ((x: number, y: number) => number) => {
  const list = (L.scenery.water ?? []).map((w) => (w.pond ? { w: w.w, at: w.pts[0]!, p: null } : { w: w.w, at: null, p: buildPath(w.pts) }));
  return (x, y) => Math.min(9, ...list.map((w) => (w.p ? nearestOn(w.p, x, y).away : dist(x, y, w.at![0], w.at![1])) - w.w));
};

export const checkMap = (L: LevelDef): { bad: string[]; info: string } => {
  const bad: string[] = [], roads = L.roads.map(buildPath), wet = water(L);
  const road = (x: number, y: number): number => Math.min(...roads.map((p) => nearestOn(p, x, y).away));
  const at = (p: readonly [number, number]): string => `(${p[0]}, ${p[1]})`;
  const seen: number[] = [];
  L.plots.forEach((p, i) => {
    const d = road(...p);
    if (d < 2.05) bad.push(`plot ${i} ${at(p)} is ${d.toFixed(2)} from the road`);
    if (d > 4.4) bad.push(`plot ${i} ${at(p)} is far from the road, ${d.toFixed(2)}`);
    if (wet(...p) < 1.2) bad.push(`plot ${i} ${at(p)} is in the water`);
    if (Math.abs(p[0]) > 18.6 || p[1] < -10.6 || p[1] > 10.4) bad.push(`plot ${i} ${at(p)} is near the edge`);
    if (p[0] > 12 && p[1] > 8.6) bad.push(`plot ${i} ${at(p)} is under the wave card`);
    if (p[0] < -11.5 && p[1] > 9.4) bad.push(`plot ${i} ${at(p)} is under the hero card`);
    if (p[0] < -13 && p[1] < -9.4) bad.push(`plot ${i} ${at(p)} is under the plaque`);
    L.plots.forEach((q, k) => {
      if (k > i && dist(...p, ...q) < 2.6) bad.push(`plots ${i} and ${k} are ${dist(...p, ...q).toFixed(2)} apart`);
    });
    seen.push(roads.reduce((n, r) => n + r.xs.filter((x, k) => dist(x, r.ys[k]!, ...p) < 5.6).length * r.step, 0) / roads.length);
  });
  for (const k of L.scenery.pits ?? []) L.plots.forEach((p, i) => {
    if (Math.max(Math.abs(p[0] - k.x) - k.w, Math.abs(p[1] - k.y) - k.h) < 1.5) bad.push(`plot ${i} ${at(p)} is at a pit`);
  });
  L.posts.forEach((p, i) => {
    const d = road(...p);
    if (d < 1.3 || d > 2.6) bad.push(`post ${i} ${at(p)} is ${d.toFixed(2)} from the road`);
    if (wet(...p) < 0.6) bad.push(`post ${i} ${at(p)} is in the water`);
    L.plots.forEach((q, k) => {
      if (dist(...p, ...q) < 1.7) bad.push(`post ${i} ${at(p)} touches plot ${k}`);
    });
  });
  const props = L.scenery.props ?? [];
  props.forEach((p, i) => {
    const [r0, tall0] = SIZE[p.k] ?? [0.8, 1], r = r0 * (p.s ?? 1), tall = tall0 * (p.s ?? 1), name = `${p.k} (${p.x}, ${p.y})`;
    if (!ON_ROAD.has(p.k) && road(p.x, p.y) < r * 0.8 + 1.05) bad.push(`${name} stands on the road, ${road(p.x, p.y).toFixed(2)}`);
    if (WET.has(p.k) ? wet(p.x, p.y) > (p.k === 'jetty' ? 1.2 : -0.4) : wet(p.x, p.y) < r * 0.6) bad.push(`${name} is ${WET.has(p.k) ? 'on land' : 'in the water'}`);
    L.plots.forEach((q, k) => {
      if (dist(p.x, p.y, ...q) < r * 0.8 + 1.15) bad.push(`${name} touches plot ${k}`);
    });
    if (!ON_ROAD.has(p.k)) L.posts.forEach((q, k) => {
      if (dist(p.x, p.y, ...q) < r * 0.8 + 0.4) bad.push(`${name} touches post ${k}`);
    });
    props.forEach((q, k) => {
      if (k <= i || WET.has(p.k) || p.k === 'wall' || q.k === 'wall') return;
      const rq = (SIZE[q.k]?.[0] ?? 0.8) * (q.s ?? 1);
      if (dist(p.x, p.y, q.x, q.y) < (r + rq) * 0.72) bad.push(`${name} touches ${q.k} (${q.x}, ${q.y})`);
    });
    // What it hides from a camera looking down at 50 degrees from the south.
    const hides = tall * 0.84;
    if (ON_ROAD.has(p.k)) return;
    let n = 0;
    for (const q of roads) for (let j = 0; j < q.xs.length; j++) if (Math.abs(q.xs[j]! - p.x) < r * 0.75 && p.y - q.ys[j]! > r * 0.4 && p.y - q.ys[j]! < r * 0.5 + hides * 0.8 - 0.6) n++;
    if (n > 3) bad.push(`${name} hides ${(n * 0.2).toFixed(1)} of road`);
    L.plots.forEach(([x, y], k) => {
      if (Math.abs(x - p.x) < r * 0.7 && p.y - y > 0 && p.y - y < r * 0.5 + hides * 0.7 - 0.3) bad.push(`${name} hides plot ${k}`);
    });
  });
  const waves = L.waves.length;
  if (L.watches.reduce((a, b) => a + b, 0) !== waves) bad.push(`watches add up to ${L.watches.reduce((a, b) => a + b, 0)}, not ${waves}`);
  for (const w of L.waves) for (const g of w.groups) if (g.p >= L.roads.length) bad.push(`a group walks on road ${g.p}`);
  return { bad, info: `roads ${roads.map((r) => r.len.toFixed(0)).join('/')}  plots ${L.plots.length}  posts ${L.posts.length}  waves ${waves}  seen ${seen.map((n) => n.toFixed(0)).join(' ')}` };
};

const draw = (L: LevelDef, ox: number, oy: number): string => {
  const line = (p: { xs: number[]; ys: number[] }): string => p.xs.map((x, i) => (i % 3 ? '' : `${x.toFixed(1)},${p.ys[i]!.toFixed(1)}`)).filter(Boolean).join(' ');
  const o: string[] = [`<g transform="translate(${ox + 24} ${oy + 16})"><rect x="-23.6" y="-15.6" width="47.2" height="31" rx="7" fill="#dfe8cf"/>`];
  for (const h of L.scenery.hills ?? []) o.push(`<circle cx="${h.x}" cy="${h.y}" r="${h.r}" fill="#b9cc9c" opacity=".7"/>`);
  for (const h of L.scenery.pits ?? []) o.push(`<rect x="${h.x - h.w}" y="${h.y - h.h}" width="${h.w * 2}" height="${h.h * 2}" fill="#a88"/>`);
  for (const w of L.scenery.water ?? []) o.push(w.pond ? `<circle cx="${w.pts[0]![0]}" cy="${w.pts[0]![1]}" r="${w.w}" fill="#7fbcc9"/>` : `<polyline points="${line(buildPath(w.pts))}" fill="none" stroke="#7fbcc9" stroke-width="${w.w * 2}"/>`);
  L.roads.forEach((r, i) => o.push(`<polyline points="${line(buildPath(r))}" fill="none" stroke="${['#d9b98a', '#cfa477', '#c79a80'][i]}" stroke-width="2.1" opacity=".9"/>`));
  o.push('<rect x="-20" y="-11.6" width="40" height="23" fill="none" stroke="#0004" stroke-width=".08" stroke-dasharray=".5"/>');
  for (const p of L.scenery.props ?? []) {
    const r = (SIZE[p.k]?.[0] ?? 0.8) * (p.s ?? 1);
    o.push(`<circle cx="${p.x}" cy="${p.y}" r="${r}" fill="#7a5ca044" stroke="#7a5ca0" stroke-width=".08"/><text x="${p.x}" y="${p.y + 0.3}" font-size=".8" text-anchor="middle" fill="#3c2a55">${p.k}</text>`);
  }
  L.posts.forEach(([x, y], i) => o.push(`<circle cx="${x}" cy="${y}" r="3.3" fill="#ffb84022"/><circle cx="${x}" cy="${y}" r=".4" fill="#e8791c"/><text x="${x + 0.5}" y="${y}" font-size=".7">${i}</text>`));
  L.plots.forEach(([x, y], i) => o.push(`<circle cx="${x}" cy="${y}" r="1.1" fill="#fff8" stroke="#333" stroke-width=".1"/><text x="${x}" y="${y + 0.35}" font-size="1" text-anchor="middle">${i}</text>`));
  o.push(`<text x="-22" y="-13.6" font-size="1.4" font-weight="bold">${L.num} ${L.name[0]}</text></g>`);
  return o.join('');
};

if (process.argv[1]?.endsWith('maps.ts')) {
  const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null, list = LEVELS.filter((l) => !only || l.id === only);
  for (const L of list) {
    const { bad, info } = checkMap(L);
    console.log(`${String(L.num).padStart(2)} ${L.id.padEnd(8)} ${info}`);
    for (const b of bad) console.log(`     ! ${b}`);
  }
  const out = process.argv[3];
  if (out) {
    const cols = list.length > 4 ? 3 : list.length > 1 ? 2 : 1, rows = Math.ceil(list.length / cols);
    writeFileSync(out, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${cols * 48} ${rows * 32}" font-family="sans-serif">${list.map((L, i) => draw(L, (i % cols) * 48, Math.floor(i / cols) * 32)).join('')}</svg>`);
  }
}
