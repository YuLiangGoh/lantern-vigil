import { BackSide, BufferAttribute, BufferGeometry, Color, Group, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3 } from 'three';
import { fbm, smooth } from '../core/math.ts';
import { G } from './globals.ts';
import type { Look } from './hours.ts';

const FAR = 420;

/** Sky, far ink-wash mountains, and the sea of clouds the land stands in. */
export class Sky {
  readonly group = new Group();
  private u = {
    uTop: { value: new Color() }, uHor: { value: new Color() }, uStars: { value: 0 }, uSunD: { value: new Vector3() }, uSunC: { value: new Color() }, uDay: { value: 0 },
  };
  private ridges: { m: ShaderMaterial; depth: number }[] = [];
  private cloud = { uShade: { value: new Color() }, uLit: { value: new Color() }, uFar: { value: new Color() } };

  constructor() {
    const dome = new Mesh(new SphereGeometry(FAR, 32, 20), new ShaderMaterial({
      side: BackSide, depthWrite: false, depthTest: false,
      uniforms: { ...this.u, uMist: G.uMist, uTime: G.uTime },
      vertexShader: 'varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `
        varying vec3 vD;
        uniform vec3 uTop, uHor, uSunD, uSunC, uMist;
        uniform float uStars, uDay, uTime;
        float h(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main() {
          vec3 d = normalize(vD);
          float y = d.y;
          vec3 c = mix(uHor, uTop, pow(clamp(y * 1.6, 0., 1.), .62));
          c = mix(uMist, c, smoothstep(-.04, .10, y));
          float s = max(dot(d, uSunD), 0.);
          c += uSunC * (pow(s, 6.) * .22 + pow(s, 48.) * .5) * mix(.45, 1., uDay);
          float disc = smoothstep(.99885, .9991, s);
          c = mix(c, mix(vec3(1.25, 1.2, 1.05), uSunC * 3.2, uDay), disc);
          if (uStars > .01 && y > 0.) {
            vec3 g = d * 190.; vec3 id = floor(g); float r = h(id);
            float tw = .6 + .4 * sin(uTime * (1. + r * 3.) + r * 40.);
            float star = smoothstep(.34, .0, length(fract(g) - .5)) * step(.986, r) * tw;
            c += vec3(.9, .95, 1.1) * star * uStars * smoothstep(.02, .25, y) * 1.3;
          }
          gl_FragColor = vec4(c, 1.);
        }`,
    }));
    dome.renderOrder = -10;
    dome.frustumCulled = false;
    this.group.add(dome);

    // Mountains: flat strips with a brush-drawn top edge, paler the farther they stand.
    const layers = [
      { r: 330, h: 74, y: -14, f: 3.1, depth: 0.88 },
      { r: 270, h: 60, y: -16, f: 4.3, depth: 0.66 },
      { r: 210, h: 44, y: -17, f: 5.6, depth: 0.42 },
      { r: 155, h: 28, y: -17, f: 7.7, depth: 0.2 },
    ];
    layers.forEach((l, li) => {
      const n = 420, pos: number[] = [], up: number[] = [], idx: number[] = [];
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
        const q = fbm(cx * l.f + 20 + li * 9, cz * l.f + 20, 5, 60 + li), peak = smooth(0.34, 0.8, q) ** 1.25;
        const jag = (fbm(cx * l.f * 9 + 5, cz * l.f * 9 + 5, 3, 70 + li) - 0.5) * 0.16;
        const top = l.y + l.h * (0.1 + peak + jag * peak);
        pos.push(cx * l.r, l.y - 12, cz * l.r, cx * l.r, top, cz * l.r);
        up.push(0, 1);
        if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.setAttribute('up', new BufferAttribute(new Float32Array(up), 1));
      g.setIndex(idx);
      const m = new ShaderMaterial({
        side: 2, transparent: true, depthWrite: false, depthTest: false,
        uniforms: { uCol: { value: new Color() }, uMist: G.uMist, uNoise: G.uNoise, uBase: { value: l.y }, uH: { value: l.h } },
        vertexShader: 'attribute float up; varying float vU; varying vec3 vP; void main() { vU = up; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: /* glsl */ `
          varying float vU; varying vec3 vP;
          uniform vec3 uCol, uMist; uniform sampler2D uNoise; uniform float uBase, uH;
          void main() {
            float hgt = clamp((vP.y - uBase) / uH, 0., 1.);
            vec2 q = vec2(atan(vP.z, vP.x) * 6., vP.y * .012);
            float wash = texture2D(uNoise, q).r * .5 + texture2D(uNoise, q * vec2(5., 2.)).b * .5;
            float ink = smoothstep(.0, .75, hgt + (wash - .5) * .35);
            vec3 c = mix(uMist, uCol, ink * (.82 + .3 * wash));
            gl_FragColor = vec4(c, smoothstep(.0, .12, hgt));
          }`,
      });
      const mesh = new Mesh(g, m);
      mesh.renderOrder = -9 + li;
      mesh.frustumCulled = false;
      this.ridges.push({ m, depth: l.depth });
      this.group.add(mesh);
    });

    const sea = new Mesh(new PlaneGeometry(FAR * 1.7, FAR * 1.7, 1, 1).rotateX(-Math.PI / 2).translate(0, -8.6, 0), new ShaderMaterial({
      uniforms: { ...this.cloud, uTime: G.uTime, uNoise: G.uNoise, uMist: G.uMist, uSunDir: G.uSunDir },
      vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: /* glsl */ `
        varying vec3 vW;
        uniform sampler2D uNoise; uniform float uTime; uniform vec3 uShade, uLit, uFar, uMist, uSunDir;
        float puff(vec2 p) {
          vec2 d = vec2(uTime * .0022, uTime * .0009);
          float a = texture2D(uNoise, p * .0062 + d).r, b = texture2D(uNoise, p * .017 - d * 1.7).r, c = texture2D(uNoise, p * .047 + d * 3.1).r;
          return a * .56 + b * .3 + c * .14;
        }
        void main() {
          vec2 p = vW.xz;
          float h = puff(p), h2 = puff(p + normalize(uSunDir.xz + 1e-4) * 3.2);
          float light = clamp(.5 + (h - h2) * 5.5, 0., 1.);
          vec3 c = mix(uShade, uLit, light * .75 + smoothstep(.35, .75, h) * .25);
          c = mix(c, uMist, .28);
          float d = length(p);
          c = mix(c, uFar, smoothstep(60., 260., d));
          gl_FragColor = vec4(c, 1.);
        }`,
    }));
    sea.renderOrder = -4;
    this.group.add(sea);
  }

  apply(l: Look, sunDir: Vector3, day: number): void {
    this.u.uTop.value.copy(l.top);
    this.u.uHor.value.copy(l.horizon);
    this.u.uStars.value = l.stars;
    this.u.uSunD.value.copy(sunDir);
    this.u.uSunC.value.copy(l.sun);
    this.u.uDay.value = day;
    for (const r of this.ridges) (r.m.uniforms['uCol']!.value as Color).copy(l.ridge).lerp(l.mist, r.depth);
    this.cloud.uShade.value.copy(l.mist).lerp(l.ridge, 0.5);
    this.cloud.uLit.value.copy(l.mist).lerp(l.sun, 0.35).multiplyScalar(1.12);
    this.cloud.uFar.value.copy(l.mist);
  }
}
