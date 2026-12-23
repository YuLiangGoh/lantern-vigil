import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { checkMap } from '../scripts/maps.ts';
import { dailyOf, TWISTS } from '../src/data/daily.ts';
import { ENEMIES, ENEMY_IDS } from '../src/data/enemies.ts';
import { FEATS } from '../src/data/feats.ts';
import { HEROES, POWERS } from '../src/data/heroes.ts';
import { LEVELS } from '../src/data/levels/index.ts';
import { BRANCHES, DIFFICULTY } from '../src/data/perks.ts';
import { REGIONS } from '../src/data/regions.ts';
import { MASTERIES, TOWERS } from '../src/data/towers.ts';
import { makeWave, madeWaves, waveSpan } from '../src/sim/waves.ts';

const CJK = /[\u3400-\u9fff]/;
/** Every [english, chinese] pair somewhere inside `o`. */
const pairs = (o: unknown, path: string, out: [string, string, string][] = []): [string, string, string][] => {
  if (Array.isArray(o)) {
    if (o.length === 2 && o.every((v) => typeof v === 'string') && !/\.roads|\.pin/.test(path)) out.push([path, o[0] as string, o[1] as string]);
    else o.forEach((v, i) => pairs(v, `${path}[${i}]`, out));
  } else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) pairs(v, `${path}.${k}`, out);
  return out;
};
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));

describe('maps', () => {
  it.each(LEVELS.map((l) => [l.id, l] as const))('%s is drawn properly', (_, l) => {
    expect(checkMap(l).bad).toEqual([]);
    expect(l.watches.reduce((a, b) => a + b, 0)).toBe(l.waves.length);
    for (const w of l.waves) for (const g of w.groups) {
      expect(ENEMIES[g.e]).toBeDefined();
      expect(g.p).toBeLessThan(l.roads.length);
      expect(g.n).toBeGreaterThan(0);
    }
  });
  it('are numbered in order and have their own names', () => {
    expect(LEVELS.map((l) => l.num)).toEqual(LEVELS.map((_, i) => i + 1));
    expect(new Set(LEVELS.map((l) => l.id)).size).toBe(LEVELS.length);
  });
  it('bring in every visitor somewhere', () => {
    const met = new Set(LEVELS.flatMap((l) => l.waves.flatMap((w) => w.groups.map((g) => g.e))));
    // The centipede brings its own body.
    expect(ENEMY_IDS.filter((k) => !met.has(k))).toEqual(['segment']);
  });
});

describe('words', () => {
  it('exist in both languages', () => {
    const all = pairs({ ENEMIES, TOWERS, MASTERIES, HEROES, POWERS, BRANCHES, FEATS, DIFFICULTY, REGIONS, TWISTS, LEVELS: LEVELS.map(({ name, intro, tip, trial }) => ({ name, intro, tip, note: trial.note })) }, '');
    expect(all.length).toBeGreaterThan(300);
    const bad = all.filter(([, en, zh]) => !en.trim() || !zh.trim() || CJK.test(en) || !CJK.test(zh)).map(([p, en, zh]) => `${p}: ${en} | ${zh}`);
    // Lists of ids are pairs too.
    expect(bad.filter((b) => !/masteries|ban|heroes/.test(b))).toEqual([]);
  });
  it('have all their characters in the fonts', () => {
    const css = readFileSync('src/assets/fonts/fonts.css', 'utf8'), have = new Set<number>();
    for (const m of css.matchAll(/U\+([0-9A-F]+)(?:-([0-9A-F]+))?/g)) for (let c = parseInt(m[1]!, 16); c <= parseInt(m[2] ?? m[1]!, 16); c++) have.add(c);
    const missing = new Set<string>();
    for (const f of files('src').filter((n) => n.endsWith('.ts'))) for (const c of readFileSync(f, 'utf8')) if (CJK.test(c) && !have.has(c.codePointAt(0)!)) missing.add(c);
    expect([...missing].join(''), 'run: uv run scripts/fonts.py').toBe('');
  });
});

describe('made-up nights', () => {
  it('the daily night depends on the date and nothing else', () => {
    const a = dailyOf('2027-02-17', 12), b = dailyOf('2027-02-17', 12);
    expect([a.level, a.seed, a.hero, a.twists.map((t) => t.id)]).toEqual([b.level, b.seed, b.hero, b.twists.map((t) => t.id)]);
    const days = Array.from({ length: 200 }, (_, i) => dailyOf(`2027-${1 + (i % 12)}-${1 + (i % 28)}-${i}`, 12));
    expect(new Set(days.map((d) => d.level)).size).toBe(12);
    expect(new Set(days.map((d) => d.hero)).size).toBe(6);
    for (const d of days) expect(d.twists[0].id).not.toBe(d.twists[1].id);
  });
  it('waves get heavier, end, and only use known enemies', () => {
    for (const l of LEVELS) {
      const cost = (n: number): number => makeWave({ rng: 77 + n }, l, n, 1, false).groups.reduce((a, g) => a + g.n * ENEMIES[g.e].cost, 0);
      const early = [0, 1, 2].reduce((a, n) => a + cost(n), 0), late = [12, 13, 14].reduce((a, n) => a + cost(n), 0);
      expect(late, l.id).toBeGreaterThan(early * 1.5);
      for (const w of madeWaves(l, 'trial', 9)) expect(waveSpan(w)).toBeLessThan(90);
    }
  });
});
