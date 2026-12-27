import * as T from '../../vendor/three.module.js';
// Final picture: soft bloom for true light only, a breath of radial blur at speed, vignette and dither.
const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Finish {
  constructor(renderer) {
    this.renderer = renderer; this.scene = new T.Scene(); this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad); const pass = (uniforms, fragmentShader) => new T.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
    this.bright = pass({ uMap: { value: null }, uPx: { value: new T.Vector2() } }, 'uniform sampler2D uMap;uniform vec2 uPx;varying vec2 vUv;vec3 g(vec2 o){vec3 c=min(texture2D(uMap,vUv+o*uPx).rgb,vec3(6.));return c*smoothstep(1.03,1.7,max(c.r,max(c.g,c.b)));}void main(){gl_FragColor=vec4((g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.25,1.);}');
    this.blur = pass({ uMap: { value: null }, uDir: { value: new T.Vector2() } }, 'uniform sampler2D uMap;uniform vec2 uDir;varying vec2 vUv;void main(){vec3 c=texture2D(uMap,vUv).rgb*.227;c+=(texture2D(uMap,vUv+uDir*1.385).rgb+texture2D(uMap,vUv-uDir*1.385).rgb)*.316;c+=(texture2D(uMap,vUv+uDir*3.231).rgb+texture2D(uMap,vUv-uDir*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}');
    this.final = pass({ uMap: { value: null }, uBloom: { value: null }, uWide: { value: null }, uK: { value: .6 }, uRush: { value: 0 }, uVeil: { value: new T.Color(0xfffaf0) }, uVeilK: { value: 0 }, uDark: { value: .20 } }, `uniform sampler2D uMap,uBloom,uWide;uniform float uK,uRush,uVeilK,uDark;uniform vec3 uVeil;varying vec2 vUv;
      void main(){vec2 q=vUv-vec2(.5,.52);vec3 c=texture2D(uMap,vUv).rgb;if(uRush>.01){float e=smoothstep(.26,.72,length(q)),r=e*uRush*.0065;float j=.5+fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);vec3 b=c;for(int i=1;i<6;i++)b+=texture2D(uMap,vUv-q*r*(float(i)-1.+j)).rgb;c=mix(c,b/6.,min(1.,e*1.6));}
      c+=(texture2D(uBloom,vUv).rgb*.5+texture2D(uWide,vUv).rgb*.38)*uK;c=c/(1.+max(vec3(0.),c-1.)*.55);c*=1.-uDark*smoothstep(.30,.86,length(q*vec2(.92,1.05)));c=mix(c,uVeil,uVeilK);
      vec3 s=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(vec3(.0031308),c));s+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(s,1.);}`);
    this.targets = {}; this.high = true; this.w = this.h = 0;
  }
  size(w, h, high) {
    if (w === this.w && h === this.h && high === this.high) return; this.w = w; this.h = h; this.high = high; for (const t of Object.values(this.targets)) t.dispose(); const make = (w, h, samples = 0) => new T.WebGLRenderTarget(Math.max(2, w | 0), Math.max(2, h | 0), { type: T.HalfFloatType, samples, depthBuffer: samples >= 0 && samples !== null });
    this.targets = { scene: make(w, h, high ? 4 : 0) }; for (const [k, d] of [['a', 4], ['b', 4], ['c', 12], ['d', 12]]) this.targets[k] = new T.WebGLRenderTarget(Math.max(2, (w / d) | 0), Math.max(2, (h / d) | 0), { type: T.HalfFloatType, depthBuffer: false });
  }
  /** Hand over all shaders at once: the driver compiles them side by side. A picture drawn straight away would wait for one after the other. */
  link(scene, camera) {
    const r = this.renderer; r.setRenderTarget(this.targets.scene); for (const o of scene.children) if (o.visible) r.compile(o, camera, scene); r.setRenderTarget(this.targets.a); for (const m of [this.bright, this.blur]) { this.quad.material = m; r.compile(this.scene, this.camera); } r.setRenderTarget(null); this.quad.material = this.final; r.compile(this.scene, this.camera);
  }
  /** The same for something that joins later. */
  prepare(o, scene, camera) { const r = this.renderer; if (!this.targets.scene) return; r.setRenderTarget(this.targets.scene); r.compile(o, camera, scene); r.setRenderTarget(null); }
  pass(material, target) { this.quad.material = material; this.renderer.setRenderTarget(target); this.renderer.render(this.scene, this.camera); }
  render(scene, camera, look) {
    const t = this.targets, r = this.renderer; r.setRenderTarget(t.scene); r.render(scene, camera); const soft = (from, a, b, k) => { const u = this.blur.uniforms; u.uMap.value = from; u.uDir.value.set(k / a.width, 0); this.pass(this.blur, b); u.uMap.value = b.texture; u.uDir.value.set(0, k / a.height); this.pass(this.blur, a); };
    this.bright.uniforms.uMap.value = t.scene.texture; this.bright.uniforms.uPx.value.set(1 / this.w, 1 / this.h); this.pass(this.bright, t.a); soft(t.a.texture, t.a, t.b, 1); this.quad.material = this.blur; soft(t.a.texture, t.c, t.d, 1); soft(t.c.texture, t.c, t.d, 1.6);
    const u = this.final.uniforms; u.uMap.value = t.scene.texture; u.uBloom.value = t.a.texture; u.uWide.value = t.c.texture; u.uRush.value = look.rush; u.uVeilK.value = look.veil; u.uDark.value = look.dark ?? .2; this.pass(this.final, null);
  }
}
