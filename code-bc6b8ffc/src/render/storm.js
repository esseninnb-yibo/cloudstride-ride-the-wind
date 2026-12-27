import * as T from '../../vendor/three.module.js';
import { G, PAINT, painted } from './paint.js';
import { GLOW, quads } from './light.js';
import { approach, hash } from '../core/math.js';

export const VIOLET = 0xb79bff;
const FAR = [2.6, 5.4], FADE = 3.4;       // seconds between two flashes in the distance: never so many that they flicker; and how fast one fades
/** A bolt of lightning, `high` metres tall, with two twigs. uv.x runs across the light, uv.y from the ground up. */
export function zigzag(high, seed, wide = 1) {
  const P = [], U = [], I = []; const twig = (x, y, to, down, w, n) => { const at = Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [x + (to - x) * u + (i && i < n ? (hash(seed * 13 + i * 7 + down) - .5) * high * .11 : 0), y - down * u, w * (1 - u * .35)]; }); for (let i = 0; i < n; i++) { const [a, b] = [at[i], at[i + 1]], k = P.length / 3; P.push(a[0] - a[2], a[1], 0, a[0] + a[2], a[1], 0, b[0] - b[2], b[1], 0, b[0] + b[2], b[1], 0); U.push(-1, a[1] / high, 1, a[1] / high, -1, b[1] / high, 1, b[1] / high); I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } return at; };
  const main = twig((hash(seed) - .5) * high * .3, high, 0, high, .5 * wide, 17); for (const [i, k] of [[6, 1], [10, -1]]) twig(main[i][0], main[i][1], main[i][0] + k * high * (.16 + hash(seed + i) * .14), high * .3, .28 * wide, 4);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
export const boltLight = (on = { value: 0 }) => painted({ uniforms: { uOn: on }, ...GLOW, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float uOn;varying vec2 vUv;void main(){float x=abs(vUv.x),core=1.-smoothstep(.10,.20,x),halo=exp(-x*x*7.)*.55,k=uOn*smoothstep(-.02,.03,vUv.y+.02);gl_FragColor=vec4((vec3(1.)*core*2.4+vec3(.62,.50,1.)*halo*1.3)*k,min(1.,(core+halo*.5)*k));}' });

/** The weather of the endless way: how dark it is, rain that the wind drives across, and lightning far away. */
export class Storm {
  constructor(scene, low) {
    this.k = 0; this.next = 2; this.glow = 0; this.onFlash = null; const n = this.n = low ? 90 : 210, q = quads(n, { aSeed: 4 }); for (let i = 0; i < n; i++) q.aSeed.setXYZW(i, hash(i + 60), hash(i + 460), hash(i + 860), hash(i + 1260)); q.geometry.instanceCount = n;
    this.fall = { value: new T.Vector3() }; this.mid = { value: new T.Vector3() }; this.way = { value: new T.Vector3(0, -1, 0) };
    this.rain = new T.Mesh(q.geometry, painted({ uniforms: { uFall: this.fall, uMid: this.mid, uWay: this.way }, ...GLOW, vertexShader: `attribute vec4 aSeed;uniform vec3 uFall,uMid,uWay;varying vec2 vUv;varying float vA;void main(){vUv=uv*2.-1.;vec3 box=vec3(30.,17.,34.);vec3 p=fract(aSeed.xyz+(uFall*(.85+aSeed.w*.35)-uMid)/box)*box-box*.5+uMid;vec3 look=normalize(p-cameraPosition),side=normalize(cross(uWay,look));p+=uWay*position.y*(1.1+aSeed.w*1.3)+side*position.x*(.030+.026*aSeed.w);vec4 v=viewMatrix*vec4(p,1.);vA=smoothstep(1.6,5.,-v.z)*(1.-smoothstep(13.,20.,-v.z));gl_Position=projectionMatrix*v;}`, fragmentShader: `varying vec2 vUv;varying float vA;${PAINT}void main(){float k=(1.-abs(vUv.x))*(1.-vUv.y*vUv.y)*vA*uStorm*.80;gl_FragColor=vec4(vec3(.74,.80,1.)*k,k*.30);}` })); this.rain.frustumCulled = false; this.rain.renderOrder = 9; this.rain.visible = false; scene.add(this.rain);
    this.on = { value: 0 }; this.shapes = [1, 2, 3].map((i) => zigzag(62, i * 17, 2.2)); this.bolt = new T.Mesh(this.shapes[0], boltLight(this.on)); this.bolt.visible = false; this.bolt.renderOrder = -58; this.bolt.material.depthTest = false; this.bolt.frustumCulled = false; scene.add(this.bolt);
  }
  reset() { this.k = G.uStorm.value = this.glow = this.on.value = 0; this.next = 2; this.bolt.visible = this.rain.visible = false; }
  /** Light in the clouds. x: where on the screen, -1 to 1. */
  flash(power, x = 0) { this.glow = Math.max(this.glow, power); this.x = x; }
  update(dt, view, run) {
    const goal = run.storm && run.phase !== 'over' ? 1 : 0; this.k = approach(this.k, goal, goal ? 1.5 : 1.1, dt); if (Math.abs(goal - this.k) < .004) this.k = goal; G.uStorm.value = this.k; const wet = this.k > .02; this.rain.visible = wet;
    if (wet) { const at = view.route.at(view.s, this.p ||= {}), c = Math.cos(at.yaw), s = Math.sin(at.yaw), w = 4 + run.windForce * 1.2, v = this.way.value.set(c * w, -21, s * w); this.fall.value.addScaledVector(v, dt); v.normalize(); this.mid.value.copy(view.eye); this.mid.value.x += s * 9; this.mid.value.z -= c * 9; }
    if (goal && (this.next -= dt) < 0) { const c = view.camera, x = Math.random() * 2 - 1, f = this.v ||= new T.Vector3(); this.next = FAR[0] + Math.random() * (FAR[1] - FAR[0]); f.set(0, 0, -1).applyQuaternion(c.quaternion); f.y = 0; f.normalize(); const tan = Math.tan(c.fov * Math.PI / 360) * c.aspect; this.bolt.position.copy(c.position).addScaledVector(f, 128); this.bolt.position.x += -f.z * x * tan * 100; this.bolt.position.z += f.x * x * tan * 100; this.bolt.position.y -= 24; this.bolt.rotation.y = Math.atan2(-f.x, -f.z); this.bolt.scale.x = Math.random() < .5 ? -1 : 1; this.bolt.geometry = this.shapes[Math.floor(Math.random() * 3)]; this.on.value = view.calm ? .45 : 1; this.flash(view.calm ? .22 : .8, x); this.onFlash?.(x); }
    this.on.value *= Math.exp(-dt * FADE * 1.7); this.bolt.visible = this.on.value > .02 && this.k > .3; this.glow *= Math.exp(-dt * FADE); view.sky.uniforms.uBolt.value.set((this.x || 0) * .32, this.glow);
  }
}
