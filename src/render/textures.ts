import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from 'three';
import { clamp01, hash, lerp } from '../core/math.ts';

/** Value noise that repeats every `period` cells. */
const tiled = (x: number, y: number, period: number, seed: number): number => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const h = (a: number, b: number): number => hash(((a % period) + period) % period, ((b % period) + period) % period, seed);
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
};

/**
 * One repeating texture that gives every surface its hand-made grain.
 * r: soft clouds, g: distance to the edge of a stone, b: brush strokes, a: one random value per stone.
 */
export const makeNoise = (): DataTexture => {
  const n = 256, data = new Uint8Array(n * n * 4);
  const cells = 9, pts: [number, number, number][] = [];
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    pts.push([(i + 0.15 + 0.7 * hash(i, j, 1)) / cells, (j + 0.15 + 0.7 * hash(i, j, 2)) / cells, hash(i, j, 3)]);
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, k = (y * n + x) * 4;
    let s = 0, amp = 0.5, tot = 0;
    for (let o = 0; o < 5; o++) {
      const f = 4 << o;
      s += tiled(u * f, v * f, f, 10 + o) * amp;
      tot += amp;
      amp *= 0.55;
    }
    // Stones: distance to the border between the two nearest seeds.
    let d1 = 9, d2 = 9, id = 0;
    const ci = Math.floor(u * cells), cj = Math.floor(v * cells);
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      const gi = (ci + a + cells) % cells, gj = (cj + b + cells) % cells;
      const p = pts[gj * cells + gi]!;
      const px = p[0] + (ci + a - gi) / cells, py = p[1] + (cj + b - gj) / cells;
      const d = Math.hypot(u - px, v - py) * cells;
      if (d < d1) {
        d2 = d1;
        d1 = d;
        id = p[2];
      } else if (d < d2) d2 = d;
    }
    // Strokes: noise stretched along one direction, crossed by a second set.
    const st = tiled(u * 64 + v * 8, v * 10, 64, 40) * 0.55 + tiled(u * 12, v * 56 + u * 6, 56, 41) * 0.45;
    data[k] = 255 * clamp01((s / tot - 0.18) / 0.64);
    data[k + 1] = 255 * clamp01((d2 - d1) * 1.5);
    data[k + 2] = 255 * clamp01((st - 0.15) / 0.7);
    data[k + 3] = 255 * id;
  }
  const t = new DataTexture(data, n, n, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter;
  t.magFilter = LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
};
