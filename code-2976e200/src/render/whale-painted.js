import * as T from '../../vendor/three.module.js';
import { texture } from './paint.js';
import { clamp, ease } from '../core/math.js';

const W = 7.4, H = 4.93;
const url = (name, low) => `./assets/whale/${name}${low ? '-low' : ''}.webp`;
function painted() {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false, uniforms: { uMap: { value: null }, uClose: { value: 0 }, uA: { value: 0 }, uJaw: { value: 0 } },
    // the painted mouth closes: the lower lip rises, the upper lip lowers
    vertexShader: `uniform float uClose;varying vec2 vUv;void main(){vUv=uv;vec3 p=position;float x=abs(uv.x-.5)/.29,w=1.-smoothstep(.76,1.22,x),xx=min(x*x,1.),lo=.21+.22*xx,hi=.70-.22*xx,seam=.52-.03*xx,v=uv.y,c=v<lo?v/lo*seam:(v>hi?seam+(v-hi)/(1.-hi)*(1.-seam):seam);p.y+=(c-v)*${H.toFixed(2)}*uClose*w;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: 'uniform sampler2D uMap;uniform float uA,uJaw;varying vec2 vUv;void main(){vec4 c=texture2D(uMap,vUv);if(uJaw>.5){float x=abs(vUv.x-.5)/.27,line=.20+.18*min(1.,x*x);if(x>1.12||vUv.y>line)discard;}c.a*=uA*smoothstep(0.,.045,vUv.x)*smoothstep(1.,.955,vUv.x);if(c.a<.01)discard;gl_FragColor=c;\n#include <colorspace_fragment>\n}' });
}
/** The cloud whale as two paintings, one with an open and one with a closed mouth. It steps in when the sculpture (whale.js) cannot be loaded. */
export class Painting {
  constructor(scene, low) {
    this.root = new T.Group(); this.root.visible = false; scene.add(this.root); const g = new T.PlaneGeometry(W, H, 48, 36); this.back = new T.Mesh(g, painted()); this.jaw = new T.Mesh(g, painted()); this.jaw.material.uniforms.uJaw.value = 1; this.jaw.position.z = 1.3; this.shut = new T.Mesh(new T.PlaneGeometry(W, H), painted()); this.shut.position.z = 1.34; this.back.renderOrder = 11; this.jaw.renderOrder = 13; this.shut.renderOrder = 13; this.root.add(this.back, this.jaw, this.shut);
    const open = texture(url('open', low)), closed = texture(url('closed', low)); this.back.material.uniforms.uMap.value = this.jaw.material.uniforms.uMap.value = open.map; this.shut.material.uniforms.uMap.value = closed.map; this.ready = Promise.all([open.ready, closed.ready]);
  }
  /** Far away and very large: it draws the colours in (kind 'swallow') or lets them go ('release'). at: 0..1 rise, close: 0 open .. 1 shut */
  far(view, { rise, close, x = 0, sink = 0 }) {
    const c = view.camera, d = 54, f = this.f ||= new T.Vector3(); f.set(0, 0, -1).applyQuaternion(c.quaternion); f.y = 0; f.normalize(); this.at ||= new T.Vector3(); this.at.copy(c.position).addScaledVector(f, d); this.at.x += -f.z * x; this.at.z += f.x * x; this.at.y += -34 + 36.5 * rise - 30 * sink + Math.sin(view.time * .9) * .5; this.root.visible = rise > .01 && sink < .99; this.root.position.copy(this.at); this.root.quaternion.copy(c.quaternion); const breath = 1 + Math.sin(view.time * 1.3) * .012; this.root.scale.setScalar(5.6 * breath);
    for (const m of [this.back, this.jaw]) { m.material.uniforms.uA.value = Math.min(1, rise * 1.6) * (1 - clamp((sink - .7) / .3)); m.material.uniforms.uClose.value = close; m.visible = close < 1; m.renderOrder = -60; } this.shut.material.uniforms.uA.value = Math.min(1, rise * 1.6) * (1 - clamp((sink - .7) / .3)) * clamp((close - .72) / .28); this.shut.visible = close > .72; this.shut.renderOrder = -59; this.jaw.position.z = this.shut.position.z = 0; this.distant = true; return this.at;       // nobody is between its jaws: they lie on the painting
  }
  /** t: seconds since the fall began. */
  update(view, run, x) {
    const t = run.phase === 'lost' || (run.phase === 'over' && !run.result?.won && run.petals <= 0) ? run.timer : null; if (t === null) { if (!this.distant) this.root.visible = false; return; } if (this.distant || this.back.renderOrder < 0) { this.distant = false; this.back.renderOrder = 11; this.jaw.renderOrder = 13; this.shut.renderOrder = 13; this.jaw.position.z = 1.3; this.shut.position.z = 1.34; }
    const rise = ease(t, .15, .85), close = ease(t, .98, 1.2), sink = ease(t, 1.62, 2.35), gulp = Math.sin(Math.PI * ease(t, 1.2, 1.5)); this.root.visible = rise > 0 && sink < 1; if (!this.root.visible) return;
    if (!this.at) this.at = new T.Vector3(); view.route.place(run.lostAt + .8 + Math.max(0, run.lostV - 11) * .36, x, (run.sky ? -9.4 : -11) + 6.6 * rise - 6 * sink, this.at); this.root.position.copy(this.at); this.root.quaternion.copy(view.camera.quaternion); this.root.scale.set(1 + .05 * gulp, 1 - .07 * gulp, 1); const a = clamp(rise * 2) * (1 - sink);
    for (const m of [this.back, this.jaw]) { m.material.uniforms.uA.value = a; m.material.uniforms.uClose.value = close; m.visible = close < 1; } this.shut.material.uniforms.uA.value = a * clamp((close - .8) / .2); this.shut.visible = close > .8;
  }
}
