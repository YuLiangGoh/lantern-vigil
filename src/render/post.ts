import { BufferAttribute, BufferGeometry, Color, HalfFloatType, LinearFilter, Mesh, OrthographicCamera, RGBAFormat, Scene, ShaderMaterial, type Texture, Vector2, Vector4, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { G } from './globals.ts';

const VERT = 'varying vec2 vUv; void main() { vUv = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';

/** Bloom, film curve, colour grade, vignette and paper grain. */
export class Post {
  private main: WebGLRenderTarget;
  private down: WebGLRenderTarget[] = [];
  private up: WebGLRenderTarget[] = [];
  private scene = new Scene();
  private cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private quad: Mesh;
  private downM: ShaderMaterial;
  private upM: ShaderMaterial;
  private out: ShaderMaterial;
  readonly grade = {
    uExpo: { value: 1 }, uSat: { value: 1 }, uBloom: { value: 0.55 }, uTint: { value: new Color(1, 1, 1) }, uFade: { value: 0 }, uFadeCol: { value: new Color(0, 0, 0) },
    uVig: { value: 0.32 }, uSoft: { value: 0 }, uFlash: { value: 0 }, uGray: { value: 0 },
  };
  /** Shock waves that bend the picture: middle (0..1), radius in screen heights, strength. */
  readonly rings = [new Vector4(), new Vector4(), new Vector4()];
  /** How many times the picture is halved for the glow. */
  private levels: number;
  private samples: number;

  constructor(samples: number, levels: number) {
    this.samples = samples;
    this.levels = levels;
    this.main = this.rt(4, 4, true);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.downM = new ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { uTex: { value: null }, uPx: { value: new Vector2() }, uFirst: { value: 0 } },
      vertexShader: VERT,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D uTex; uniform vec2 uPx; uniform float uFirst;
        vec3 s(float x, float y) { return min(texture2D(uTex, vUv + uPx * vec2(x, y)).rgb, vec3(14.)); }
        float lum(vec3 c) { return dot(c, vec3(.2126, .7152, .0722)); }
        vec3 key(vec3 c) { float l = max(c.r, max(c.g, c.b)); float k = max(0., l - .82); k = k * k / (k + .35); return c * k / max(l, 1e-4); }
        void main() {
          vec3 a = s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.);
          vec3 b = s(0., 0.);
          vec3 c = s(-2., 0.) + s(2., 0.) + s(0., -2.) + s(0., 2.);
          vec3 d = s(-2., -2.) + s(2., -2.) + s(-2., 2.) + s(2., 2.);
          vec3 r = a * .125 + b * .125 + c * .0625 + d * .03125;
          if (uFirst > .5) { r = key(r); r /= 1. + lum(r) * .12; }
          gl_FragColor = vec4(r, 1.);
        }`,
    });
    this.upM = new ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { uTex: { value: null }, uAdd: { value: null }, uPx: { value: new Vector2() }, uK: { value: 1 } },
      vertexShader: VERT,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform sampler2D uTex, uAdd; uniform vec2 uPx; uniform float uK;
        void main() {
          vec3 c = texture2D(uTex, vUv).rgb * 4.;
          for (int i = 0; i < 4; i++) {
            vec2 o = i == 0 ? vec2(1., 0.) : i == 1 ? vec2(-1., 0.) : i == 2 ? vec2(0., 1.) : vec2(0., -1.);
            c += texture2D(uTex, vUv + o * uPx).rgb * 2.;
          }
          c += texture2D(uTex, vUv + uPx).rgb + texture2D(uTex, vUv - uPx).rgb + texture2D(uTex, vUv + uPx * vec2(1., -1.)).rgb + texture2D(uTex, vUv + uPx * vec2(-1., 1.)).rgb;
          gl_FragColor = vec4(c / 16. * uK + texture2D(uAdd, vUv).rgb, 1.);
        }`,
    });
    this.out = new ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { uTex: { value: null }, uGlow: { value: null }, uNoise: G.uNoise, uTime: G.uTime, uAspect: { value: 1 }, uPx: { value: new Vector2() }, uRing: { value: this.rings }, ...this.grade },
      vertexShader: VERT,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform sampler2D uTex, uGlow, uNoise;
        uniform float uExpo, uSat, uBloom, uFade, uVig, uAspect, uTime, uSoft, uFlash, uGray;
        uniform vec3 uTint, uFadeCol; uniform vec2 uPx; uniform vec4 uRing[3];
        vec2 bend(vec2 uv) {
          vec2 o = vec2(0.);
          for (int i = 0; i < 3; i++) {
            vec4 r = uRing[i];
            if (r.w < .0002) continue;
            vec2 d = (uv - r.xy) * vec2(uAspect, 1.);
            float l = max(length(d), 1e-4), k = (l - r.z) / (.02 + r.z * .2);
            o -= d / l * r.w * exp(-k * k);
          }
          return uv + o / vec2(uAspect, 1.);
        }
        vec3 film(vec3 x) { return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
        void main() {
          vec2 uv = bend(vUv);
          vec3 c = texture2D(uTex, uv).rgb;
          if (uSoft > .001) {
            // Miniature lens: the far and near edges of the picture go soft.
            float k = smoothstep(.26, .52, abs(vUv.y - .5)) * uSoft;
            if (k > .01) {
              vec3 s = vec3(0.); float w = 0.;
              for (int i = 0; i < 12; i++) {
                float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 12.) * 5.5 * k;
                s += min(texture2D(uTex, uv + vec2(cos(a), sin(a)) * r * uPx).rgb, vec3(6.)); w += 1.;
              }
              c = mix(c, s / w, min(1., k * 2.));
            }
          }
          c += texture2D(uGlow, uv).rgb * uBloom;
          c *= uExpo * uTint;
          c = film(c * .72);
          float l = dot(c, vec3(.2126, .7152, .0722));
          c = mix(vec3(l), c, uSat * (1. - uGray));
          // A touch of blue in the shadows and cream in the lights.
          c = mix(c, c * vec3(.94, .98, 1.1) + vec3(0., .002, .012), (1. - smoothstep(0., .35, l)) * .6);
          c = mix(c, c * vec3(1.02, 1.005, .95), smoothstep(.55, 1., l) * .6);
          vec2 q = (vUv - .5) * vec2(min(uAspect, 1.9) / 1.6, 1.);
          c *= 1. - uVig * smoothstep(.28, .95, length(q));
          float paper = texture2D(uNoise, vUv * vec2(uAspect, 1.) * 2.6).b * .5 + texture2D(uNoise, vUv * vec2(uAspect, 1.) * 6.1).b * .5;
          c *= .975 + .05 * paper;
          c = mix(c, vec3(1., .97, .9), uFlash);
          c = mix(c, uFadeCol, uFade);
          c = mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(1. / 2.4)) - .055, step(.0031308, c));
          c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
          gl_FragColor = vec4(c, 1.);
        }`,
    });
    this.quad = new Mesh(g, this.out);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  private rt(w: number, h: number, depth = false): WebGLRenderTarget {
    return new WebGLRenderTarget(w, h, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: depth, samples: depth ? this.samples : 0 });
  }

  get target(): WebGLRenderTarget {
    return this.main;
  }

  resize(w: number, h: number): void {
    this.main.setSize(w, h);
    for (const r of [...this.down, ...this.up]) r.dispose();
    this.down = [];
    this.up = [];
    let a = w, b = h;
    for (let i = 0; i < this.levels; i++) {
      a = Math.max(2, a >> 1);
      b = Math.max(2, b >> 1);
      this.down.push(this.rt(a, b));
      if (i < this.levels - 1) this.up.push(this.rt(a, b));
    }
    this.out.uniforms['uAspect']!.value = w / h;
    (this.out.uniforms['uPx']!.value as Vector2).set(1 / w, 1 / h);
  }

  private pass(r: WebGLRenderer, m: ShaderMaterial, to: WebGLRenderTarget | null): void {
    this.quad.material = m;
    r.setRenderTarget(to);
    r.render(this.scene, this.cam);
  }

  render(r: WebGLRenderer): void {
    const auto = r.autoClear;
    r.autoClear = false;
    let src: Texture = this.main.texture, w = this.main.width, h = this.main.height;
    this.down.forEach((d, i) => {
      this.downM.uniforms['uTex']!.value = src;
      (this.downM.uniforms['uPx']!.value as Vector2).set(1 / w, 1 / h);
      this.downM.uniforms['uFirst']!.value = i === 0 ? 1 : 0;
      this.pass(r, this.downM, d);
      src = d.texture;
      w = d.width;
      h = d.height;
    });
    for (let i = this.levels - 2; i >= 0; i--) {
      const u = this.up[i]!;
      this.upM.uniforms['uTex']!.value = src;
      this.upM.uniforms['uAdd']!.value = this.down[i]!.texture;
      this.upM.uniforms['uK']!.value = 0.85;
      (this.upM.uniforms['uPx']!.value as Vector2).set(1 / w, 1 / h);
      this.pass(r, this.upM, u);
      src = u.texture;
      w = u.width;
      h = u.height;
    }
    this.out.uniforms['uTex']!.value = this.main.texture;
    this.out.uniforms['uGlow']!.value = src;
    this.pass(r, this.out, null);
    r.autoClear = auto;
  }
}
