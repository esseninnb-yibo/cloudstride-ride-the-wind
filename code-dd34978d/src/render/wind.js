import * as T from '../../vendor/three.module.js';
import { NOISE, PAINT, painted } from './paint.js';
import { GLOW } from './light.js';
import { hash } from '../core/math.js';

const FADE = 'float seen=1.-smoothstep(70.,125.,distance(vWorld.xz,uPlayer.xz));';
/** Rivers of wind across the path and columns of rising air. Direction is told by motion, not by signs. */
export class Wind {
  constructor(scene) { this.root = new T.Group(); scene.add(this.root); this.live = new Map(); this.tone = { value: new T.Color(0xffffff) }; this.ride = { value: 0 }; }
  reset() { for (const o of this.live.values()) this.drop(o); this.live.clear(); }
  drop(o) { o.root.traverse((m) => { m.geometry?.dispose(); if (!m.material?.userData.shared) m.material?.dispose(); }); o.root.removeFromParent(); }
  update(view, run, hex) {
    this.tone.value.setHex(hex); this.ride.value = run.ride; const c = run.course;
    for (const w of c.winds) if (w.a < view.s + 125 && w.b > view.s - 8 && !this.live.has(w.id)) this.live.set(w.id, this.river(w, view.route, c));
    for (const d of c.drafts) if (d.a < view.s + 125 && d.b > view.s - 12 && !this.live.has(d.id)) this.live.set(d.id, this.column(d, view.route));
    for (const [id, o] of this.live) { if (o.end < view.s - 14) { this.drop(o); this.live.delete(id); } else if (o.near) o.near.value = run.zone?.id === id ? 1 : 0; }
  }
  river(w, route, course) {
    const root = new T.Group(); this.root.add(root); const x0 = course.floors.find((f) => f.b > w.a)?.x || 0, near = { value: 0 }, uniforms = { uTone: this.tone, uRide: this.ride, uDir: { value: w.dir }, uPower: { value: w.power / 8 }, uNear: near }, P = [], U = [], I = [], v = new T.Vector3(), n = Math.ceil((w.b - w.a) / 2), W = 6.2, up = (s) => { if (!w.high) return 0; const u = Math.min(w.high.length - 1.001, Math.max(0, (s - w.a) / 4)), i = Math.floor(u); return w.high[i] + (w.high[i + 1] - w.high[i]) * (u - i); };
    for (let i = 0; i <= n; i++) { const s = w.a + (w.b - w.a) * i / n; for (const x of [-W, -W / 3, W / 3, W]) { route.place(s, x0 + x, w.high ? up(s) - 4.6 : .05, v); P.push(v.x, v.y, v.z); U.push(x, (s - w.a)); } if (i < n) for (let k = 0; k < 3; k++) { const a = i * 4 + k; I.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I);
    const sheet = new T.Mesh(g, painted({ uniforms: { ...uniforms, uLen: { value: w.b - w.a } }, ...GLOW, vertexShader: 'varying vec2 vUv;varying vec3 vWorld;void main(){vUv=uv;vWorld=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: `uniform vec3 uTone;uniform float uDir,uPower,uRide,uNear,uLen;varying vec2 vUv;varying vec3 vWorld;${PAINT}${NOISE}
      void main(){float x=vUv.x,s=vUv.y;float t=uTime*(2.3+uPower*2.2);float y=s+sin(x*.55+s*.4)*.35;float a=vn(vec2(x*.30-uDir*t*.30,y*2.7));float b=vn(vec2(x*.20-uDir*t*.42+9.,y*4.6+3.));float line=smoothstep(.62,.80,a)*.8+smoothstep(.70,.86,b)*.6;
       float under=smoothstep(.50,.62,a)*(1.-smoothstep(.62,.74,a));float ends=smoothstep(0.,2.5,s)*smoothstep(0.,2.5,uLen-s)*(1.-smoothstep(3.2,6.1,abs(x)));${FADE}float on=uRide*uNear;
       float k=ends*seen*clamp(line*(.34+.22*on)+.05,0.,.8);float d=ends*seen*under*.17;vec3 cool=mix(uFog,vec3(.30,.52,.60),.72);gl_FragColor=vec4(uTone*k*(1.+.18*on)+cool*d,min(1.,k+d));}` })); sheet.renderOrder = 3; root.add(sheet);
    // ribbons of air at different heights
    const count = Math.round((w.b - w.a) * .62), seg = 22, geo = new T.InstancedBufferGeometry(), pos = [], idx = []; for (let i = 0; i <= seg; i++) { pos.push(i / seg, -1, 0, i / seg, 1, 0); if (i < seg) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } geo.setIndex(idx); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); const at = [], side = [], look = [];
    for (let i = 0; i < count; i++) { const s = w.a + 1 + hash(i * 3 + w.id) * (w.b - w.a - 2); route.place(s, x0, w.high ? up(s) + ((h) => (h < .55 ? h * 5 - 4.2 : h * 5 - .4))(hash(i + w.id * 7)) : .25 + Math.pow(hash(i + w.id * 7), 1.5) * 3.1, v); at.push(v.x, v.y, v.z); const yaw = route.at(s).yaw; side.push(Math.cos(yaw), 0, Math.sin(yaw)); look.push(hash(i + 11), .55 + hash(i + 17) * .8, 5 + hash(i + 23) * 4); }
    geo.setAttribute('aAt', new T.InstancedBufferAttribute(new Float32Array(at), 3)); geo.setAttribute('aSide', new T.InstancedBufferAttribute(new Float32Array(side), 3)); geo.setAttribute('aLook', new T.InstancedBufferAttribute(new Float32Array(look), 3)); geo.instanceCount = count;
    const ribbons = new T.Mesh(geo, painted({ uniforms, ...GLOW, vertexShader: `attribute vec3 aAt,aSide,aLook;varying float vU,vV,vSeed;varying vec3 vWorld;uniform float uTime,uDir,uPower;
      void main(){float u=position.x*2.-1.;vU=position.x;vV=position.y;vSeed=aLook.x;float wave=sin(u*3.2+uTime*1.3+aLook.x*20.);vec3 w=aAt+aSide*u*aLook.z+vec3(0.,wave*.22+sin(u*7.+aLook.x*9.)*.05,0.);float wide=.034*aLook.y*(1.+uPower)*(.4+.6*sin(position.x*3.1416));w.y+=position.y*wide;vWorld=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: `uniform vec3 uTone;uniform float uDir,uPower,uRide,uNear;varying float vU,vV,vSeed;varying vec3 vWorld;${PAINT}
      void main(){float u=uDir>0.?vU:1.-vU;float head=fract(uTime*(.42+uPower*.38)+vSeed)*1.5;float d=head-u;float k=smoothstep(0.,.02,d)*exp(-max(d,0.)*4.4)*smoothstep(0.,.08,u)*(1.-smoothstep(.9,1.,u));${FADE}float on=uRide*uNear;float heart=1.-smoothstep(.30,.62,abs(vV)),rim=(1.-smoothstep(.62,1.,abs(vV)))*(1.-heart);k*=seen*smoothstep(2.5,8.,distance(cameraPosition,vWorld));if(k<.01)discard;
      vec3 cool=vec3(.24,.50,.58);float al=k*(heart*.92+rim*.42);gl_FragColor=vec4((uTone*heart*.92*(1.+.35*on)+cool*rim*.42)*k,al);}` })); ribbons.frustumCulled = false; ribbons.renderOrder = 7; root.add(ribbons);
    return { root, end: w.b, near };
  }
  column(d, route) {
    const root = new T.Group(), v = new T.Vector3(); this.root.add(root); const mid = (d.a + d.b) / 2 + .5, len = d.b - d.a; route.place(mid, d.x, -1.5, v); root.position.copy(v); root.rotation.y = -route.at(mid).yaw; const H = d.top + 5, uniforms = { uTone: this.tone };
    // long oval of rising air: the traveler crosses it lengthwise
    const shell = (r, k) => { const m = new T.Mesh(new T.CylinderGeometry(r, r * .8, H, 40, 1, true), painted({ uniforms: { ...uniforms, uK: { value: k } }, ...GLOW, vertexShader: 'varying vec2 vUv;varying vec3 vWorld;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `uniform vec3 uTone;uniform float uK;varying vec2 vUv;varying vec3 vWorld;${PAINT}${NOISE}
      void main(){float a=vUv.x*6.2832;float n=vn(vec2(vUv.x*26.+sin(vUv.y*5.)*.6,vUv.y*2.4-uTime*1.5));float tw=smoothstep(.93,1.,sin(a*2.+vUv.y*9.-uTime*4.2));float k=(smoothstep(.55,.9,n)*.5+tw*.8+.06)*uK*smoothstep(0.,.14,vUv.y)*(1.-smoothstep(.55,1.,vUv.y));${FADE}k*=seen*smoothstep(3.,13.,distance(cameraPosition,vWorld));k=min(k,.5);gl_FragColor=vec4(uTone*k*.95,k*.8);}` })); m.scale.z = len / 2 / r; m.position.y = H / 2; m.renderOrder = 4; root.add(m); }; shell(d.r + .35, 1); shell(d.r * .62, .75);
    return { root, end: d.b };
  }
}
