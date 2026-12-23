import { Vector3 } from 'three';
import { clamp } from '../core/math.ts';
import { nearestOn, type Path, spotAt } from '../sim/path.ts';
import type { Shot } from './camera.ts';

const shot = (p: readonly [number, number, number], l: readonly [number, number, number], fov: number): Shot => ({ pos: new Vector3(...p), look: new Vector3(...l), fov });
const TALL = 0.92;

/** The whole land from low in front, with half the picture left for the mountains and the sky. */
export const vista = (aspect: number): Shot =>
  aspect < TALL ? shot([0, 11, 43], [0, 7.4, -10], 55) : shot([-3.6, 8.4, 35.5], [-5.4, 7.1, -10], clamp(37 * (1.78 / aspect) ** 0.35, 32, 46));

/** What the night was about: the door everyone wanted to reach, seen from the road that leads to it. */
export const doorstep = (path: Path, perch: readonly [number, number, number], aspect: number): Shot => {
  const [px, top, pz] = perch, at = { x: 0, y: 0, dx: 1, dy: 0 };
  // Where the road passes the door, as long as that is on the map.
  let d = nearestOn(path, px, pz).d;
  while (d > 8) {
    spotAt(path, d, 0, at);
    if (Math.abs(at.x) < 18.5 && Math.abs(at.y) < 10.5) break;
    d -= 0.5;
  }
  const x = px * 0.6 + at.x * 0.4, z = pz * 0.6 + at.y * 0.4;
  spotAt(path, Math.max(0, d - 7), 0, at);
  let dx = at.x - x, dz = at.y - z;
  const l = Math.hypot(dx, dz) || 1, far = aspect < TALL ? 19 : 15;
  dx /= l;
  dz /= l;
  return shot([x + dx * far, 5.8, z + dz * far], [x - dx * 1.5, clamp(top * 0.62, 2.6, 4.4), z - dz * 1.5], aspect < TALL ? 48 : 34);
};
