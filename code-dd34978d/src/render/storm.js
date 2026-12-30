import * as T from '../../vendor/three.module.js';
import { G, PAINT, painted } from './paint.js';
import { GLOW, quads } from './light.js';
import { approach, hash } from '../core/math.js';

export const VIOLET = 0xb79bff;
/** The weather of the endless way: how dark it is, and rain that the wind drives across. */
export class Storm {
  constructor(scene, low) {
    this.k = 0; const n = this.n = low ? 90 : 210, q = quads(n, { aSeed: 4 }); for (let i = 0; i < n; i++) q.aSeed.setXYZW(i, hash(i + 60), hash(i + 460), hash(i + 860), hash(i + 1260)); q.geometry.instanceCount = n;
    this.fall = { value: new T.Vector3() }; this.mid = { value: new T.Vector3() }; this.way = { value: new T.Vector3(0, -1, 0) };
    this.rain = new T.Mesh(q.geometry, painted({ uniforms: { uFall: this.fall, uMid: this.mid, uWay: this.way }, ...GLOW, vertexShader: `attribute vec4 aSeed;uniform vec3 uFall,uMid,uWay;varying vec2 vUv;varying float vA;void main(){vUv=uv*2.-1.;vec3 box=vec3(30.,17.,34.);vec3 p=fract(aSeed.xyz+(uFall*(.85+aSeed.w*.35)-uMid)/box)*box-box*.5+uMid;vec3 look=normalize(p-cameraPosition),side=normalize(cross(uWay,look));p+=uWay*position.y*(1.1+aSeed.w*1.3)+side*position.x*(.030+.026*aSeed.w);vec4 v=viewMatrix*vec4(p,1.);vA=smoothstep(1.6,5.,-v.z)*(1.-smoothstep(13.,20.,-v.z));gl_Position=projectionMatrix*v;}`, fragmentShader: `varying vec2 vUv;varying float vA;${PAINT}void main(){float k=(1.-abs(vUv.x))*(1.-vUv.y*vUv.y)*vA*uStorm*.80;gl_FragColor=vec4(vec3(.74,.80,1.)*k,k*.30);}` })); this.rain.frustumCulled = false; this.rain.renderOrder = 9; this.rain.visible = false; scene.add(this.rain);
  }
  reset() { this.k = G.uStorm.value = 0; this.rain.visible = false; }
  update(dt, view, run) {
    const goal = run.storm && run.phase !== 'over' ? 1 : 0; this.k = approach(this.k, goal, goal ? 1.5 : 1.1, dt); if (Math.abs(goal - this.k) < .004) this.k = goal; G.uStorm.value = this.k; const wet = this.k > .02; this.rain.visible = wet;
    if (wet) { const at = view.route.at(view.s, this.p ||= {}), c = Math.cos(at.yaw), s = Math.sin(at.yaw), w = 4 + run.windForce * 1.2, v = this.way.value.set(c * w, -21, s * w); this.fall.value.addScaledVector(v, dt); v.normalize(); this.mid.value.copy(view.eye); this.mid.value.x += s * 9; this.mid.value.z -= c * 9; }
  }
}
