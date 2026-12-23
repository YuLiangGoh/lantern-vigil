import { AddEquation, CustomBlending, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, LinearFilter, Mesh, OneFactor, OrthographicCamera, RGBAFormat, Scene, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { FIELD, G } from './globals.ts';

const MAX = 512;

/**
 * Every lamp, shot and blast is one soft disc drawn from above into a small texture. Materials look up
 * their own x/z in it. Hundreds of lights cost one tiny draw call, and the discs of the lanterns have the
 * same radius as the rule that asks "is this enemy in the light?".
 */
export class LightMap {
  readonly target = new WebGLRenderTarget(FIELD.w * 8, FIELD.d * 8, { type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false });
  private scene = new Scene();
  private camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private pos = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private col = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4);
  private geo = new InstancedBufferGeometry();
  private n = 0;

  constructor() {
    this.geo.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    this.geo.setIndex([0, 1, 2, 0, 2, 3]);
    this.geo.setAttribute('iPos', this.pos);
    this.geo.setAttribute('iCol', this.col);
    const mat = new ShaderMaterial({
      depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor,
      uniforms: { uField: G.uField },
      vertexShader: /* glsl */ `
        attribute vec4 iPos, iCol;
        uniform vec4 uField;
        varying vec2 vQ; varying vec4 vC; varying float vK;
        void main() {
          vQ = position.xy; vC = iCol; vK = iPos.w;
          vec2 w = iPos.xy + position.xy * iPos.z;
          gl_Position = vec4((w - uField.xy) * uField.zw * 2. - 1., 0., 1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vQ; varying vec4 vC; varying float vK;
        void main() {
          float d = length(vQ);
          if (d > 1.) discard;
          float core = (1. - d) * (1. - d);
          float disc = smoothstep(1., .84, d);
          gl_FragColor = vec4(vC.rgb * (core * (1. - vK) + disc * vK + core * vK * .7) * vC.a, 1.);
        }`,
    });
    const m = new Mesh(this.geo, mat);
    m.frustumCulled = false;
    this.scene.add(m);
    G.uLight.value = this.target.texture;
  }

  begin(): void {
    this.n = 0;
  }
  /** `flat` 0 is a glow that fades from the middle, 1 is an even disc with a soft rim. */
  add(x: number, z: number, r: number, red: number, green: number, blue: number, power: number, flat = 0): void {
    if (this.n >= MAX || power <= 0.002) return;
    const i = this.n++;
    this.pos.setXYZW(i, x, z, r, flat);
    this.col.setXYZW(i, red, green, blue, power);
  }
  render(renderer: WebGLRenderer): void {
    this.geo.instanceCount = this.n;
    this.pos.needsUpdate = true;
    this.col.needsUpdate = true;
    renderer.setRenderTarget(this.target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, false, false);
    if (this.n > 0) renderer.render(this.scene, this.camera);
  }
}
