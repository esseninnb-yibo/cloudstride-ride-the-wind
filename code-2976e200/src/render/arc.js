import * as T from '../../vendor/three.module.js';
import { painted } from './paint.js';
import { GLOW } from './light.js';
import { windAt } from '../core/course.js';
import { balanceLean } from '../core/sim.js';
import { approach, clamp } from '../core/math.js';

/** The balance arc. The traveler is the needle: bring the head into the glowing part and the wind carries you. */
export class Arc {
  constructor(scene) {
    this.u = { uOn: { value: 0 }, uZone: { value: 0 }, uHalf: { value: .1 }, uLean: { value: 0 }, uRide: { value: 0 }, uDir: { value: 1 }, uTone: { value: new T.Color(0xffd98a) }, uPush: { value: 0 } };
    this.mesh = new T.Mesh(new T.PlaneGeometry(6, 6), painted({ uniforms: this.u, ...GLOW, depthTest: false, vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uOn,uZone,uHalf,uLean,uRide,uDir,uTime,uPush;uniform vec3 uTone;varying vec2 vP;
      float band(float x,float c,float w,float s){return smoothstep(w+s,w-s,abs(x-c));}
      void over(inout vec4 o,vec3 c,float k){o=o*(1.-k)+vec4(c*k,k);}
      void main(){float r=length(vP),a=atan(vP.x,vP.y);if(vP.y<0.||r<1.95||r>3.)discard;float ends=smoothstep(.72,.60,abs(a));vec4 o=vec4(0.);vec3 deep=vec3(.045,.16,.15),ivory=vec3(1.,.97,.88);
       float ticks=band(r,2.47,.05,.008)*smoothstep(.085,.055,abs(fract(a/.1309+.5)-.5));over(o,deep,max(band(r,2.42,.036,.012),ticks)*ends*.62);over(o,ivory,max(band(r,2.42,.014,.008),ticks*.55)*ends*.95);
       float d=abs(a-uZone),pulse=.5+.5*sin(uTime*9.);float halo=smoothstep(uHalf+.09,uHalf-.02,d)*exp(-pow((r-2.42)/.16,2.));over(o,uTone,halo*(.20+.38*uRide));over(o,deep,smoothstep(uHalf+.022,uHalf+.010,d)*band(r,2.42,.098,.012)*.85);
       vec3 gold=mix(mix(vec3(.98,.60,.12),vec3(1.,.76,.26),pulse),vec3(1.,.95,.70),uRide);over(o,gold,smoothstep(uHalf+.004,uHalf-.008,d)*band(r,2.42,.072,.010));
       float t=a*uDir*3.4-uTime*(1.2+uPush),q0=fract(t),bend=abs(r-2.72)*1.9;float chev=smoothstep(.10,.16,q0+bend-.10)*smoothstep(.44,.36,q0+bend-.10)*band(r,2.72,.085,.012)*ends;over(o,deep,chev*.8);float chi=smoothstep(.15,.20,q0+bend-.10)*smoothstep(.39,.34,q0+bend-.10)*band(r,2.72,.066,.010)*ends;over(o,vec3(.86,.99,.97),chi);
       vec2 q=vec2((a-uLean)*2.42,r-2.42);float g=abs(q.x)*1.2+abs(q.y)*.62;over(o,deep,smoothstep(.150,.132,g));over(o,mix(vec3(1.),vec3(1.,.93,.62),uRide),smoothstep(.108,.092,g));
       o*=uOn*.96;if(o.a<.01)discard;gl_FragColor=o;}` })); this.mesh.renderOrder = 12; this.mesh.frustumCulled = false; this.mesh.visible = false; scene.add(this.mesh); this.dir = 1; this.last = 5;
  }
  /** 0 hidden … 1 fully drawn. */
  get on() { return this.mesh.visible ? this.mesh.material.uniforms.uOn.value : 0; }
  update(dt, view, run) {
    const c = run.course, near = windAt(c, run.s) || windAt(c, run.s + run.v * .75), on = run.phase === 'run' && near ? 1 : 0, u = this.u; if (near) { this.dir = Math.sign(near.force); this.last = Math.max(1.5, Math.abs(near.force) * run.traits.wind); }
    u.uOn.value = approach(u.uOn.value, on, on ? 7 : 5, dt); this.mesh.visible = u.uOn.value > .02; if (!this.mesh.visible) return; const eq = balanceLean(this.last), zone = -this.dir * eq; u.uZone.value = Math.abs(zone - u.uZone.value) > .35 ? zone : approach(u.uZone.value, zone, 9, dt); u.uHalf.value = Math.max(.075, eq * .34); u.uLean.value = clamp(run.lean, -.62, .62); u.uRide.value = approach(u.uRide.value, run.zone ? run.ride : 0, 8, dt); u.uDir.value = this.dir; u.uPush.value = clamp(this.last / 9);
    const p = view.traveler.root.position; this.mesh.position.set(p.x, p.y + .02, p.z); const e = view.camera.position; this.mesh.rotation.set(0, Math.atan2(e.x - p.x, e.z - p.z), 0);
  }
}
