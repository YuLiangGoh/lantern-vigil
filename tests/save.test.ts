import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LEVELS } from '../src/data/levels/index.ts';
import { Store } from '../src/game/save.ts';

const box = new Map<string, string>();
beforeEach(() => {
  box.clear();
  vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => void box.set(k, v), removeItem: (k: string) => void box.delete(k) });
});

describe('saves', () => {
  it('remember lanterns and skills', () => {
    const a = new Store();
    a.mark('rice').stars = 3;
    a.mark('bamboo').stars = 1;
    a.mark('rice').trial = true;
    a.d.perks[0] = 1;
    a.now();
    const b = new Store();
    expect(b.earned()).toBe(5);
    expect(b.reached(LEVELS)).toBe(2);
    expect(b.spent()).toBeGreaterThan(0);
  });
  it('travel as text', () => {
    const a = new Store();
    a.mark('bridge').stars = 2;
    a.d.hero = 'wok';
    const text = a.export();
    box.clear();
    const b = new Store();
    expect(b.import(text)).toBe(true);
    expect(b.d.levels['bridge']!.stars).toBe(2);
    expect(b.d.hero).toBe('wok');
  });
  it('survive rubbish', () => {
    for (const bad of ['', 'hello', '{"v":1}', 'null', '[]', '{"v":1,"levels":5,"perks":["x",99,-4]}']) {
      box.set('lantern-vigil:v1', bad);
      const s = new Store();
      expect(s.d.perks.every((p) => p >= 0 && p <= 5)).toBe(true);
      expect(s.earned()).toBe(0);
    }
    expect(new Store().import('not a save')).toBe(false);
  });
});
