import { Color, DataTexture, type IUniform, Texture, Vector2, Vector3, Vector4 } from 'three';

/** The patch of ground covered by the light map and the splat map, in world units. */
export const FIELD = { x0: -27, z0: -19, w: 54, d: 38 } as const;
/** The map itself: x from -20 to 20, y from -12 to 12 (world z). */
export const MAP = { hw: 20, hh: 12 } as const;

/** Uniforms shared by every material, so one assignment changes the whole picture. */
export const G = {
  uTime: { value: 0 },
  uLight: { value: new Texture() } as IUniform<Texture>,
  uField: { value: new Vector4(FIELD.x0, FIELD.z0, 1 / FIELD.w, 1 / FIELD.d) },
  uNoise: { value: new DataTexture() } as IUniform<Texture>,
  uRim: { value: new Color(0.1, 0.12, 0.2) },
  uEmit: { value: 1 },
  uMist: { value: new Color(0.6, 0.65, 0.8) },
  /** Height where mist begins, height where it covers everything, how strong far mist is. */
  uMistY: { value: new Vector3(-1.6, -9, 0) },
  uWind: { value: new Vector2(0.5, 0.2) },
  uSnow: { value: 0 },
  /** Clouds: shaded side, lit side. */
  uCloudA: { value: new Color(0.5, 0.5, 0.7) },
  uCloudB: { value: new Color(1, 0.9, 0.85) },
  /** Keeps figures readable in the dark. */
  uPop: { value: 0 },
  /** How clearly figures show through a roof or a tree. Only a battle needs that. */
  uVeil: { value: 1 },
  uSunDir: { value: new Vector3(0.4, 0.8, 0.3) },
  uSunCol: { value: new Color(1, 0.9, 0.7) },
  uSky: { value: new Color(0.5, 0.6, 0.9) },
};
