import * as T from '../../vendor/three.module.js';
import { NOISE, OUT, PAINT, canvasMap, painted } from './paint.js';
import { hash } from '../core/math.js';

// Light adds to what is behind it but keeps a solid heart, so it reads on white clouds and at night.
export const GLOW = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide };
export function quads(count, attributes) {
  const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); const out = { geometry: g };
  for (const [name, size] of Object.entries(attributes)) { out[name] = new T.InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(T.DynamicDrawUsage); g.setAttribute(name, out[name]); } g.instanceCount = 0; return out;
}
export const LIGHTS = [0xffb42e, 0xffbe26, 0xffbb47, 0x86ffc0, 0xffc23a, 0x8feaff];

/** Every mote of light in sight, plus the golden feathers. */
export class Lights {
  constructor(scene) {
    this.cap = 170; this.q = quads(this.cap, { aAt: 4 }); this.tone = { value: new T.Color(LIGHTS[0]) }; this.high = { value: 0 }; const material = painted({
      uniforms: { uTone: this.tone, uHigh: this.high }, ...GLOW,
      vertexShader: 'attribute vec4 aAt;varying vec2 vUv;varying float vSeed,vFar;uniform float uTime,uHigh;void main(){vUv=uv*2.-1.;vSeed=aAt.w;vec3 w=aAt.xyz;w.y+=sin(uTime*2.4+aAt.w*40.)*.06;vec4 p=viewMatrix*vec4(w,1.);float d=-p.z;vFar=smoothstep(80.,98.,d);float size=.74*(1.+d*.004)*(1.+uHigh*.35);p.xy+=position.xy*size;gl_Position=projectionMatrix*p;}',
      fragmentShader: `uniform vec3 uTone;uniform float uHigh;varying vec2 vUv;varying float vSeed,vFar;${PAINT}
      void main(){float r=length(vUv),pulse=.86+.14*sin(uTime*4.+vSeed*50.);float heart=1.-smoothstep(.17,.25,r);float core=1.-smoothstep(.0,.17,length(vUv-vec2(-.045,.06)));float halo=exp(-r*r*8.)*.42*pulse;
       float a=uTime*.8+vSeed*20.;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*vUv;float ray=max(0.,1.-abs(q.x*q.y)*90.)*pow(max(0.,1.-r),3.)*.55;float ring=smoothstep(.05,.0,abs(r-.33))*.22*pulse;
       vec3 c=uTone*(heart*1.02+halo*.46+ring*.6)+vec3(1.,.97,.86)*(core*1.25+ray*.7);float al=clamp(heart*.97+halo*.40+ring*.5+ray*.4,0.,1.);float edge=1.-smoothstep(.82,1.,r);float dark=uHigh*(1.-al)*(1.-smoothstep(.20,.78,r))*.42;c+=vec3(.12,.28,.35)*dark;al+=dark;       // above white clouds light needs a little shade around it
       float k=edge*(1.-vFar);if(k<.01)discard;gl_FragColor=vec4(c*k,al*k);}`,
    });
    this.mesh = new T.Mesh(this.q.geometry, material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh); this.v = new T.Vector3();
    this.feathers = []; const map = featherMap(); for (let i = 0; i < 4; i++) { const g = new T.Group(), f = new T.Mesh(new T.PlaneGeometry(.62, 1.24), new T.MeshBasicMaterial({ map, transparent: true, side: T.DoubleSide, alphaTest: .12, toneMapped: false, color: new T.Color(1.35, 1.28, 1.1) })), halo = new T.Mesh(new T.PlaneGeometry(3, 3), haloMaterial(0xffc44a)); halo.renderOrder = 5; f.renderOrder = 7; g.add(halo, f); g.visible = false; scene.add(g); this.feathers.push({ g, f, halo }); }
  }
  setWorld(world) { this.tone.value.setHex(LIGHTS[world]); }
  update(view, run) {
    const list = run.course.motes, a = this.q.aAt; let n = 0; this.high.value = view.high;
    for (let i = run.cursor.mote; i < list.length && n < this.cap; i++) { const m = list[i]; if (m.s > view.s + 96) break; if (m.s < view.s - 3 || run.passed.has(m)) continue; view.route.place(m.s, m.x, m.y, this.v); a.setXYZW(n++, this.v.x, this.v.y, this.v.z, hash(m.s)); }
    this.q.geometry.instanceCount = n; a.needsUpdate = true; let k = 0;
    for (const f of run.course.feathers) { if (k >= this.feathers.length || f.s > view.s + 120) break; if (f.s < view.s - 3 || run.passed.has(f)) continue; const o = this.feathers[k++]; o.g.visible = true; view.route.place(f.s, f.x, f.y + Math.sin(view.time * 2 + f.i) * .10, o.g.position); o.f.rotation.set(0, view.time * 1.9 + f.i, .32); o.halo.quaternion.copy(view.camera.quaternion); }
    for (; k < this.feathers.length; k++) this.feathers[k].g.visible = false;
  }
}
export function haloMaterial(hex, strength = .7) {
  return painted({ uniforms: { uTone: { value: new T.Color(hex) }, uK: { value: strength } }, ...GLOW, vertexShader: 'varying vec2 vUv;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 uTone;uniform float uK;varying vec2 vUv;void main(){float r=length(vUv),h=exp(-r*r*5.)*(1.-smoothstep(.8,1.,r))*uK;gl_FragColor=vec4(uTone*h*.82,h*.60);}` });
}
function featherMap() {
  return canvasMap(256, 512, (g) => {
    g.translate(128, 0); const shape = () => { g.beginPath(); g.moveTo(0, 14); g.bezierCurveTo(-92, 70, -104, 250, -34, 392); g.quadraticCurveTo(-10, 430, 0, 436); g.quadraticCurveTo(12, 430, 36, 388); g.bezierCurveTo(104, 246, 84, 74, 0, 14); }; const c = g.createLinearGradient(-90, 0, 90, 440); c.addColorStop(0, '#fff8d6'); c.addColorStop(.4, '#ffd977'); c.addColorStop(1, '#e59a2c'); g.fillStyle = c; shape(); g.fill(); g.save(); shape(); g.clip(); g.lineWidth = 2.4;
    for (let i = 0; i < 46; i++) { const y = 26 + i * 9; for (const s of [-1, 1]) { g.strokeStyle = i % 3 ? 'rgba(178,106,22,.34)' : 'rgba(255,255,236,.7)'; g.beginPath(); g.moveTo(0, y + 26); g.quadraticCurveTo(s * 48, y + 4, s * 100, y - 34); g.stroke(); } } g.restore();
    g.fillStyle = 'rgba(0,0,0,1)'; g.globalCompositeOperation = 'destination-out'; for (const [x, y, s] of [[-92, 210, 1], [94, 270, -1], [-70, 330, 1]]) { g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x + s * 44, y + 12); g.lineTo(x, y + 6); g.fill(); } g.globalCompositeOperation = 'source-over';
    g.strokeStyle = '#b8741d'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, 26); g.quadraticCurveTo(7, 260, 0, 500); g.stroke(); g.strokeStyle = '#fff2c0'; g.lineWidth = 3.4; g.beginPath(); g.moveTo(-1, 26); g.quadraticCurveTo(5, 260, -1, 498); g.stroke();
  });
}

/** The windseed the traveler carries: every gathered mote flies into it. */
export class Windseed {
  constructor(scene, map) {
    this.g = new T.Group(); scene.add(this.g); this.lamp = new T.Mesh(new T.PlaneGeometry(.62, .62), new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })); this.halo = new T.Mesh(new T.PlaneGeometry(1.7, 1.7), haloMaterial(0xffdf8a, .5)); this.lamp.renderOrder = 8; this.halo.renderOrder = 5; this.g.add(this.halo, this.lamp); this.at = new T.Vector3(); this.goal = new T.Vector3(); this.pulse = 0; this.first = true;
    this.cap = 48; this.q = quads(this.cap, { aAt: 4 }); this.fly = []; this.tone = { value: new T.Color(0xffc85a) }; this.mesh = new T.Mesh(this.q.geometry, painted({ uniforms: { uTone: this.tone }, ...GLOW, vertexShader: 'attribute vec4 aAt;varying vec2 vUv;varying float vA;void main(){vUv=uv*2.-1.;vA=aAt.w;vec4 p=viewMatrix*vec4(aAt.xyz,1.);p.xy+=position.xy*(.10+.30*aAt.w);gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 uTone;varying vec2 vUv;varying float vA;void main(){float r=length(vUv),h=exp(-r*r*6.)*(1.-smoothstep(.8,1.,r));gl_FragColor=vec4((uTone*h*.9+vec3(1.,.95,.8)*exp(-r*r*40.)*.9)*vA,h*vA*.8);}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; scene.add(this.mesh);
  }
  gather(from) { if (this.fly.length >= this.cap) this.fly.shift(); this.fly.push({ p: from.clone(), t: 0, side: (this.fly.length % 2 ? 1 : -1) * (.4 + Math.random() * .7) }); }
  update(dt, view, player, flow, lean = 0) {
    this.goal.copy(player); view.route.at(view.s, this.r ||= {}); const cos = Math.cos(this.r.yaw), sin = Math.sin(this.r.yaw); const out = this.out = (this.out ?? .66) + ((.66 + Math.max(0, lean) * 1.5) - (this.out ?? .66)) * Math.min(1, dt * 8); this.goal.x += cos * out + sin * -.05; this.goal.z += sin * out; this.goal.y += 1.60 + Math.sin(view.time * 2.3) * .07; if (this.first) { this.at.copy(this.goal); this.first = false; }
    // carried along rigidly, with only the sideways and upward motion lagging behind
    const lag = 1 - Math.exp(-14 * dt); this.at.add(this.step ||= new T.Vector3()); this.at.lerp(this.goal, lag); this.step.copy(view.delta).multiplyScalar(1 - lag * .3); this.g.position.copy(this.at); this.g.quaternion.copy(view.camera.quaternion); this.pulse *= Math.exp(-7 * dt); const k = 1 + this.pulse * .35; this.lamp.scale.setScalar(k); this.halo.scale.setScalar(.8 + flow * .5 + this.pulse * .22); this.halo.material.uniforms.uK.value = .30 + .28 * flow + this.pulse * .12;
    let n = 0; const a = this.q.aAt; for (const f of this.fly) { f.t += dt * 3.1; const t = Math.min(1, f.t), e = t * t; f.p.add(view.delta); const x = f.p.x + (this.at.x - f.p.x) * e, y = f.p.y + (this.at.y - f.p.y) * e + Math.sin(t * Math.PI) * .45, z = f.p.z + (this.at.z - f.p.z) * e; a.setXYZW(n++, x + cos * f.side * Math.sin(t * Math.PI) * .6, y, z + sin * f.side * Math.sin(t * Math.PI) * .6, 1 - e * .55); }
    const before = this.fly.length; this.fly = this.fly.filter((f) => f.t < 1); if (this.fly.length < before) this.pulse = Math.min(1.2, this.pulse + .35 * (before - this.fly.length)); this.q.geometry.instanceCount = n; a.needsUpdate = true;
  }
}
void OUT; void NOISE;
