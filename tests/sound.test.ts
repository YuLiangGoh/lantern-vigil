import { describe, expect, it } from 'vitest';
import { bpmOf, compose, play, type SongId, voiceKey } from '../src/audio/score.ts';
import { type Effect, EFFECTS } from '../src/audio/sound.ts';

const look = (w: Float32Array): { peak: number; loud: number; ok: boolean } => {
  let peak = 0, sum = 0, ok = true;
  for (const v of w) {
    if (!Number.isFinite(v)) ok = false;
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
  }
  return { peak, loud: Math.sqrt(sum / w.length), ok };
};

describe('sound', () => {
  it.each(Object.keys(EFFECTS) as Effect[])('%s can be heard and does not crackle', (k) => {
    const w = EFFECTS[k](), q = look(w);
    expect(q.ok).toBe(true);
    expect(q.peak).toBeGreaterThan(0.1);
    expect(q.peak).toBeLessThanOrEqual(1);
    expect(q.loud).toBeGreaterThan(0.01);
  });
  it.each(['village', 'river', 'desert', 'snow', 'boss', 'dawn', 'lost'] as SongId[])('song: %s', (song) => {
    const beat = 60 / bpmOf(song), keys = new Set<string>();
    for (const power of [0, 3]) for (let bar = 0; bar < 8; bar++) for (const n of compose(song, bar, power)) {
      expect(n.at).toBeGreaterThanOrEqual(0);
      keys.add(voiceKey(n, beat));
    }
    expect(keys.size).toBeGreaterThan(3);
    for (const k of [...keys].slice(0, 6)) expect(look(play(k, 32000)).ok).toBe(true);
  });
});
