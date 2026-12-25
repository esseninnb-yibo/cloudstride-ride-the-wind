import * as T from '../../vendor/three.module.js';
import { painted } from './paint.js';
import { GLOW, LIGHTS } from './light.js';
import { clamp } from '../core/math.js';

const LINKS = 52, STEP = 1.9, STRANDS = 3;
/** The way through open sky: three strands of wind that wind around each other, with the light in their middle. */
export class Trail {
  constructor(scene) {
    const n = LINKS * STRANDS * 2, g = this.g = new T.BufferGeometry(), attr = (size) => new T.BufferAttribute(new Float32Array(n * size), size).setUsage(T.DynamicDrawUsage), I = []; this.at = attr(3); this.to = attr(3); this.k = attr(4); g.setAttribute('position', this.at); g.setAttribute('aTo', this.to); g.setAttribute('aK', this.k);
    for (let j = 0; j < STRANDS; j++) for (let i = 0; i < LINKS - 1; i++) { const a = (j * LINKS + i) * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(I); this.tone = { value: new T.Color() }; this.i = 0;
    this.mesh = new T.Mesh(g, painted({ uniforms: { uTone: this.tone }, ...GLOW, vertexShader: 'attribute vec3 aTo;attribute vec4 aK;varying vec4 vK;void main(){vK=aK;vec3 look=cameraPosition-position;float d=length(look);vec3 side=normalize(cross(aTo,look));gl_Position=projectionMatrix*viewMatrix*vec4(position+side*aK.x*(.095+d*.0042),1.);}',
      fragmentShader: 'uniform vec3 uTone;uniform float uTime;varying vec4 vK;void main(){float r=abs(vK.x),run=fract(vK.z*.045-uTime*.55+vK.w*.37);float streak=smoothstep(.0,.75,run)*(1.-smoothstep(.86,1.,run));float core=1.-smoothstep(.10,.42,r),rim=max(0.,1.-smoothstep(.42,1.,r));float a=vK.y*(.30+.70*streak);if(a<.01)discard;gl_FragColor=vec4((uTone*core*1.02+vec3(core*.08)+vec3(.10,.26,.30)*rim*.46)*a,(core*.88+rim*.46)*a);}' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.visible = false; scene.add(this.mesh); this.v = new T.Vector3(); this.p = Array.from({ length: LINKS }, () => new T.Vector3());
  }
  reset() { this.i = 0; }
  update(view, run) {
    const way = run.course.way, s0 = Math.ceil((view.s - 4) / STEP) * STEP; if (!way.length || way.at(-1)[0] < s0) { this.mesh.visible = false; return; } while (this.i > 0 && way[this.i][0] > s0) this.i--; while (this.i < way.length - 2 && way[this.i + 1][0] < s0) this.i++;
    this.tone.value.setHex(LIGHTS[view.world]); let any = false;
    for (let j = 0; j < STRANDS; j++) {
      let i = this.i; const fade = []; for (let n = 0; n < LINKS; n++) {
        const s = s0 + n * STEP; while (i < way.length - 2 && way[i + 1][0] < s) i++; const a = way[i], b = way[i + 1] || a, gap = b[0] - a[0], ok = s >= a[0] && s <= b[0] && gap < 6, f = gap ? clamp((s - a[0]) / gap) : 0, turn = s * .16 + j * 2.094 - view.time * .7, wide = .42 + .14 * Math.sin(s * .21 + j);
        view.route.place(s, a[1] + (b[1] - a[1]) * f + Math.cos(turn) * wide, a[2] + (b[2] - a[2]) * f + Math.sin(turn) * wide, this.p[n]); fade.push(ok ? clamp((s - view.s + 2) / 9) * clamp((96 - (s - view.s)) / 40) : 0);
      }
      for (let n = 0; n < LINKS; n++) { const p = this.p[n]; this.v.subVectors(this.p[Math.min(LINKS - 1, n + 1)], this.p[Math.max(0, n - 1)]); const k = Math.min(fade[n], fade[Math.min(LINKS - 1, n + 1)], fade[Math.max(0, n - 1)]); any ||= k > 0; for (const e of [0, 1]) { const o = (j * LINKS + n) * 2 + e; this.at.setXYZ(o, p.x, p.y, p.z); this.to.setXYZ(o, this.v.x, this.v.y, this.v.z); this.k.setXYZW(o, e ? 1 : -1, k, s0 + n * STEP, j); } }
    }
    this.at.needsUpdate = this.to.needsUpdate = this.k.needsUpdate = true; this.mesh.visible = any;
  }
}
