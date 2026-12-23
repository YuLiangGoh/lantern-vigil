import { describe, expect, it } from 'vitest';
import { Pace } from '../src/render/pace.ts';

/** Runs a made-up device for some seconds. `cost` gives the seconds a picture needs at a scale; the screen shows it on its next beat. */
const run = (p: Pace, seconds: number, cost: (scale: number) => number, beat = 1 / 60): { jumps: number; blurred: number } => {
  let t = 0, jumps = 0, blurred = 0;
  while (t < seconds) {
    const dt = Math.max(1, Math.ceil(cost(p.scale) / beat - 1e-6)) * beat;
    if (p.feed(dt)) jumps++;
    if (p.scale < 1) blurred += dt;
    t += dt;
  }
  return { jumps, blurred };
};

describe('picture size', () => {
  it('stays full on a fast device', () => {
    const p = new Pace();
    expect(run(p, 120, () => 0.009).jumps).toBe(0);
    expect(p.scale).toBe(1);
  });
  it('shrinks until a weak graphics chip keeps up', () => {
    const p = new Pace(), cost = (s: number): number => 0.004 + 0.036 * s * s;
    run(p, 15, cost);
    expect(cost(p.scale)).toBeLessThan(1 / 60);
    // From time to time it tries a sharper picture, but rarely.
    expect(run(p, 300, cost).jumps).toBeLessThan(9);
  });
  it('leaves a phone alone that saves power at 30 a second', () => {
    const p = new Pace();
    let told = 0;
    p.weak = () => told++;
    const r = run(p, 600, () => 0.012, 1 / 30);
    expect(p.scale).toBe(1);
    expect(r.blurred).toBeLessThan(30);
    expect(told).toBe(0);
  });
  it('does not blur the picture when the processor is the limit, and asks for a lower quality once', () => {
    const p = new Pace();
    let told = 0;
    p.weak = () => told++;
    const r = run(p, 600, () => 0.045);
    expect(p.scale).toBe(1);
    expect(r.blurred).toBeLessThan(45);
    expect(told).toBe(1);
  });
  it('comes back after a slow spell', () => {
    const p = new Pace();
    run(p, 20, (s) => 0.004 + 0.036 * s * s);
    expect(p.scale).toBeLessThan(1);
    run(p, 200, () => 0.008);
    expect(p.scale).toBe(1);
  });
  it('ignores a single hiccup', () => {
    const p = new Pace();
    for (let i = 0; i < 3000; i++) expect(p.feed(i % 60 === 0 ? 0.2 : 1 / 60)).toBe(false);
  });
});
