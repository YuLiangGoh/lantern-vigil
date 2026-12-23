import { writeFileSync } from 'node:fs';
import { bpmOf, compose, play, type SongId, voiceKey, VOICES } from '../src/audio/score.ts';
import { EFFECTS, type Effect } from '../src/audio/sound.ts';

/** `node scripts/listen.ts <song|fx> <out.wav> [bars] [power]`: write the music or all effects to a file, without a browser. */
const [what = 'village', out = 'out.wav', bars = '8', power = '2'] = process.argv.slice(2), SR = 32000;
const save = (l: Float32Array, r: Float32Array): void => {
  let peak = 0, sum = 0;
  for (let i = 0; i < l.length; i++) {
    peak = Math.max(peak, Math.abs(l[i]!), Math.abs(r[i]!));
    sum += l[i]! ** 2 + r[i]! ** 2;
  }
  console.log(`${out}: ${(l.length / SR).toFixed(1)} s, peak ${peak.toFixed(2)}, rms ${Math.sqrt(sum / l.length / 2).toFixed(3)}`);
  const b = Buffer.alloc(44 + l.length * 4), k = 1 / Math.max(1, peak);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + l.length * 4, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 4, 28);
  b.writeUInt16LE(4, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(l.length * 4, 40);
  for (let i = 0; i < l.length; i++) {
    b.writeInt16LE(Math.round(l[i]! * k * 32000), 44 + i * 4);
    b.writeInt16LE(Math.round(r[i]! * k * 32000), 46 + i * 4);
  }
  writeFileSync(out, b);
};
if (what === 'fx') {
  let t = 0;
  const all: [number, Float32Array][] = [];
  for (const k of Object.keys(EFFECTS) as Effect[]) {
    const t0 = performance.now(), w = EFFECTS[k](), ms = performance.now() - t0;
    let e = 0, bad = 0;
    for (const v of w) {
      e += v * v;
      if (!Number.isFinite(v)) bad++;
    }
    console.log(`${k.padEnd(10)} at ${t.toFixed(1).padStart(5)} s  ${(w.length / SR).toFixed(2)} s  rms ${Math.sqrt(e / w.length).toFixed(3)}  ${ms.toFixed(0)} ms${bad ? `  BAD ${bad}` : ''}`);
    all.push([Math.floor(t * SR), w]);
    t += w.length / SR + 0.25;
  }
  const l = new Float32Array(Math.ceil(t * SR));
  for (const [at, w] of all) for (let i = 0; i < w.length; i++) l[at + i]! += w[i]!;
  save(l, l);
} else {
  const song = what as SongId, beat = 60 / bpmOf(song), n = Number(bars), len = Math.ceil((n * beat * 4 + 3) * SR), l = new Float32Array(len), r = new Float32Array(len), kept = new Map<string, Float32Array>();
  let made = 0;
  for (let b = 0; b < n; b++) for (const q of compose(song, b, Number(power))) {
    const k = voiceKey(q, beat);
    let w = kept.get(k);
    if (!w) {
      const t0 = performance.now();
      kept.set(k, (w = play(k, SR)));
      made += performance.now() - t0;
    }
    const v = VOICES[q.v], at = Math.floor((b * 4 + q.at) * beat * SR), g = q.vol * v.gain * 0.5, a = ((v.pan + 1) * Math.PI) / 4;
    for (let i = 0; i < w.length && at + i < len; i++) {
      l[at + i]! += w[i]! * g * Math.cos(a) * 1.414;
      r[at + i]! += w[i]! * g * Math.sin(a) * 1.414;
    }
  }
  console.log(`${kept.size} recordings in ${made.toFixed(0)} ms`);
  save(l, r);
}
