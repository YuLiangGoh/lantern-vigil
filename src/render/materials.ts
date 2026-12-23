import { Color, CustomBlending, DoubleSide, FrontSide, GreaterDepth, type Material, MaxEquation, MeshDepthMaterial, MeshLambertMaterial, OneFactor, ShaderMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { G } from './globals.ts';

/** Width of the texture that holds the matrices of all moving parts. */
export const BONE_W = 1024;

const VERT_PARS = /* glsl */ `
attribute vec3 aExt;
varying vec3 vWP;
varying vec3 vWN;
varying float vEmit;
uniform float uTime;
uniform vec2 uWind;
#ifdef PARTS
  uniform highp sampler2D uBones;
  attribute vec4 aInst;
  attribute vec4 aLook;
  varying vec4 vInst;
  varying vec4 vLook;
  mat4 partMatrix() {
    int i = int(aInst.x) + int(aExt.x + 0.5) * 3;
    vec4 a = texelFetch(uBones, ivec2(i % ${BONE_W}, i / ${BONE_W}), 0); i++;
    vec4 b = texelFetch(uBones, ivec2(i % ${BONE_W}, i / ${BONE_W}), 0); i++;
    vec4 c = texelFetch(uBones, ivec2(i % ${BONE_W}, i / ${BONE_W}), 0);
    return mat4(a.x, b.x, c.x, 0., a.y, b.y, c.y, 0., a.z, b.z, c.z, 0., a.w, b.w, c.w, 1.);
  }
#endif
vec3 sway(vec3 wp, float k) {
  float t = uTime;
  float g = sin(t * 0.9 + wp.x * 0.35 + wp.z * 0.22) * 0.6 + sin(t * 2.3 + wp.x * 1.3 - wp.z * 0.9) * 0.25 + 0.35;
  return vec3(uWind.x, 0., uWind.y) * g * k;
}
`;

const VERT_NORMAL = /* glsl */ `
vec3 objectNormal = vec3(normal);
#ifdef PARTS
  mat4 pm = partMatrix();
  objectNormal = normalize(mat3(pm) * objectNormal);
#endif
`;

const VERT_POS = /* glsl */ `
vec3 transformed = vec3(position);
#ifdef PARTS
  transformed = (pm * vec4(transformed, 1.)).xyz;
  vInst = aInst;
  vLook = aLook;
#endif
`;

/** Runs after the usual projection code, to know the final world position. */
const VERT_END = /* glsl */ `
{
  vec4 wp4 = vec4(transformed, 1.);
  vec3 wn = objectNormal;
  #ifdef USE_INSTANCING
    wp4 = instanceMatrix * wp4;
    wn = mat3(instanceMatrix) * wn;
  #endif
  wp4 = modelMatrix * wp4;
  wn = mat3(modelMatrix) * wn;
  if (aExt.z > 0.) {
    vec3 off = sway(wp4.xyz, aExt.z);
    wp4.xyz += off;
    mvPosition = viewMatrix * wp4;
    gl_Position = projectionMatrix * mvPosition;
  }
  vWP = wp4.xyz;
  vWN = normalize(wn);
  vEmit = aExt.y;
}
`;

const FRAG_PARS = /* glsl */ `
varying vec3 vWP;
varying vec3 vWN;
varying float vEmit;
uniform float uTime;
uniform sampler2D uLight;
uniform sampler2D uNoise;
uniform vec4 uField;
uniform vec3 uRim;
uniform float uEmit;
uniform vec3 uMist;
uniform vec3 uMistY;
uniform float uSnow;
uniform float uPop;
#ifdef PARTS
  varying vec4 vInst;
  varying vec4 vLook;
#endif
`;

/** Lamp light, rim light, own glow and mist, added after the sun and sky. */
const FRAG_LIGHT = /* glsl */ `
{
  vec3 wn = normalize(vWN) * (gl_FrontFacing ? 1. : -1.);
  vec2 luv = (vWP.xz + wn.xz * 0.9 - uField.xy) * uField.zw;
  vec4 lm = texture2D(uLight, luv);
  float hf = 1. / (1. + max(vWP.y - 1.4, 0.) * max(vWP.y - 1.4, 0.) * 0.16);
  lm.rgb /= 1. + .34 * max(lm.r, max(lm.g, lm.b));
  outgoingLight += diffuseColor.rgb * lm.rgb * hf * (0.86 + 0.34 * wn.y);
  float rim = pow(1. - saturate(dot(normal, geometryViewDir)), 3.);
  outgoingLight += rim * uRim * (0.45 + 0.55 * wn.y) * RIM_GAIN;
  float flick = 0.94 + 0.06 * sin(uTime * 7. + vWP.x * 3. + vWP.z * 5.);
  outgoingLight += diffuseColor.rgb * vEmit * uEmit * flick;
  #ifdef PARTS
    outgoingLight += diffuseColor.rgb * uPop * (.7 + .3 * wn.y);
    outgoingLight = mix(outgoingLight, vLook.rgb, vLook.a);
    outgoingLight += vec3(3.2, 1.1, .25) * ember;
  #endif
  float mist = smoothstep(uMistY.x, uMistY.y, vWP.y);
  outgoingLight = mix(outgoingLight, uMist, mist);
}
#include <envmap_fragment>
`;

/** Fine paint grain, and snow on whatever faces up. */
const FRAG_COLOR = /* glsl */ `
#include <color_fragment>
#ifdef PARTS
  // Burning away into paper ash, or half hidden in the dark.
  float ember = 0.;
  if (vInst.y > 0.) {
    float cut = texture2D(uNoise, vec2(vWP.x + vWP.z, vWP.y * 1.3 - vWP.z) * .55 + vInst.w).r * .75 + texture2D(uNoise, vec2(vWP.x - vWP.z, vWP.y) * 1.7).b * .25;
    if (cut < vInst.y) discard;
    ember = vInst.z * smoothstep(.14, .0, cut - vInst.y);
  }
#endif
#ifndef NO_GRAIN
{
  vec3 q = vWP * 0.22;
  vec3 an = abs(vWN);
  vec4 gr = an.y > 0.6 ? texture2D(uNoise, q.xz) : an.x > an.z ? texture2D(uNoise, q.zy) : texture2D(uNoise, q.xy);
  diffuseColor.rgb *= 0.9 + 0.2 * gr.b;
  #ifdef SNOWY
    float cover = smoothstep(0.7, 0.98, vWN.y + (gr.r * .65 + gr.b * .35 - 0.5) * 1.15) * .94 * uSnow * (1. - smoothstep(.1, .4, vEmit));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.91, 1.), cover);
  #endif
}
#endif
`;

export interface Style {
  parts?: boolean;
  snowy?: boolean;
  grain?: boolean;
  rim?: number;
  double?: boolean;
  bones?: { value: unknown };
  /** Extra uniforms and code, for the ground. */
  uniforms?: Record<string, { value: unknown }>;
  color?: string;
  pars?: string;
  /** Code added to the light stage before mist. */
  after?: string;
}

const inject = (s: WebGLProgramParametersWithUniforms, o: Style): void => {
  Object.assign(s.uniforms, { uTime: G.uTime, uWind: G.uWind, uLight: G.uLight, uNoise: G.uNoise, uField: G.uField, uRim: G.uRim, uEmit: G.uEmit, uMist: G.uMist, uMistY: G.uMistY, uSnow: G.uSnow, uPop: G.uPop }, o.uniforms);
  if (o.bones) s.uniforms['uBones'] = o.bones as never;
};

export const lit = (o: Style = {}): MeshLambertMaterial => {
  const m = new MeshLambertMaterial({ vertexColors: true, side: o.double ? DoubleSide : FrontSide });
  m.defines = { RIM_GAIN: (o.rim ?? 1).toFixed(2) };
  if (o.parts) m.defines['PARTS'] = 1;
  if (o.snowy) m.defines['SNOWY'] = 1;
  if (o.grain === false) m.defines['NO_GRAIN'] = 1;
  m.onBeforeCompile = (s) => {
    inject(s, o);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <beginnormal_vertex>', VERT_NORMAL)
      .replace('#include <begin_vertex>', VERT_POS)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_END}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_PARS}\n${o.pars ?? ''}`)
      .replace('#include <color_fragment>', o.color ?? FRAG_COLOR)
      .replace('#include <envmap_fragment>', FRAG_LIGHT.replace('float mist =', `${o.after ?? ''}\n  float mist =`));
  };
  m.customProgramCacheKey = () => JSON.stringify([m.defines, o.color?.length, o.after?.length, o.pars?.length]);
  return m;
};

/** The same vertex movement, for the shadow pass. */
export const litDepth = (o: Style = {}): Material => {
  const m = new MeshDepthMaterial();
  m.defines = o.parts ? { PARTS: 1 } : {};
  m.onBeforeCompile = (s) => {
    inject(s, o);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_PARS}`)
      .replace('#include <begin_vertex>', `vec3 objectNormal = normal;\n#ifdef PARTS\n  mat4 pm = partMatrix();\n#endif\n${VERT_POS}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_END}`);
  };
  m.customProgramCacheKey = () => JSON.stringify(m.defines);
  return m;
};

/** Figures behind a roof or a tree, as a soft glow through it. Drawn after the scenery and before the figures. */
export const veiled = (bones: { value: unknown }, color: readonly [number, number, number]): ShaderMaterial =>
  new ShaderMaterial({
    uniforms: { uBones: bones as never, uTime: G.uTime, uWind: G.uWind, uVeil: G.uVeil, uColor: { value: new Color(...color) } },
    defines: { PARTS: 1 },
    depthFunc: GreaterDepth,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: MaxEquation,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    vertexShader: `${VERT_PARS}
void main() {
  vec4 p = partMatrix() * vec4(position, 1.);
  vWP = p.xyz;
  vInst = aInst;
  vec4 v = viewMatrix * p;
  v.xyz *= 1. - .5 / max(1., -v.z);
  gl_Position = projectionMatrix * v;
}`,
    fragmentShader: `
varying vec3 vWP;
varying vec4 vInst;
uniform vec3 uColor;
uniform float uVeil;
void main() {
  if (vWP.y < .16 || vInst.y > .3 || uVeil < .02) discard;
  gl_FragColor = vec4(uColor * uVeil * (.85 + .15 * sin((gl_FragCoord.x + gl_FragCoord.y) * .9)), 1.);
}`,
  });
