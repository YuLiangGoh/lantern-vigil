import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LEVELS } from '../src/data/levels/index.ts';
import { Store } from '../src/game/save.ts';

const box = new Map<string, string>(), tab = new Map<string, string>();
const storage = (m: Map<string, string>) => ({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
beforeEach(() => {
  box.clear();
  tab.clear();
  vi.stubGlobal('localStorage', storage(box));
  vi.stubGlobal('sessionStorage', storage(tab));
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
  it('keep a night in progress only if it can still be played', () => {
    const night = (level: string, v: number) => {
      box.set('lantern-vigil:v1', JSON.stringify({ v: 1, resume: { mode: 'vigil', level, state: { v }, at: 0 } }));
      return new Store().d.resume?.level;
    };
    expect(night('rice', 1)).toBe('rice');
    expect(night('a map that was taken out', 1)).toBeUndefined();
    expect(night('rice', 0)).toBeUndefined();
  });
  it('leave a word that is read once', () => {
    const a = new Store();
    expect(a.find()).toBeNull();
    a.leave('back');
    expect(new Store().find()).toBe('back');
    expect(new Store().find()).toBeNull();
    vi.stubGlobal('sessionStorage', undefined);
    a.leave('back');
    expect(a.find()).toBeNull();
  });
});
