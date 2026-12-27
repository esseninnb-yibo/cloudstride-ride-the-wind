import * as T from '../../vendor/three.module.js';
import { OUT, PAINT, painted, texture } from './paint.js';
import { unpack } from './packed.js';
import { clamp, ease, lerp } from '../core/math.js';

const JAW = 1.04, LONG = 8.85;       // how far the lower jaw swings up, and how long the body is behind the mouth
/**
 * One sculpture, moved by its shader. aMove: how much a point belongs to the lower jaw and to the wings, how much of the sky it sees, and whether it is inside the mouth.
 * uClose: the mouth, 0 open to 1 shut. uBeat: the wings, up is positive. uSwim, uWave: a wave that runs from the chest to the flukes. uArch: the tail lifts out of the clouds. uBend: the body follows a turn. uSea: height of the clouds that it swims in.
 */
const skin = (map, hinge) => painted({
  transparent: true, side: T.DoubleSide, uniforms: { uMap: { value: map }, uHinge: { value: new T.Vector3(...hinge) }, uClose: { value: 0 }, uBeat: { value: 0 }, uSwim: { value: 0 }, uWave: { value: 0 }, uArch: { value: 0 }, uBend: { value: 0 }, uA: { value: 1 }, uSea: { value: -1e3 }, uHaze: { value: 0 }, uGlow: { value: 1 } },
  vertexShader: `attribute vec4 aMove;uniform vec3 uHinge;uniform float uClose,uBeat,uSwim,uWave,uArch,uBend;varying vec2 vUv,vSeen;varying vec3 vN,vView,vWorld;
  void main(){vUv=uv;vSeen=aMove.zw;vec3 p=position,n=normal;float a=aMove.x*uClose*${JAW.toFixed(2)},c=cos(a),s=sin(a);vec3 q=p-uHinge;p.yz=uHinge.yz+vec2(q.y*c+q.z*s,q.z*c-q.y*s)+aMove.x*uClose*vec2(.30,.34);n.yz=vec2(n.y*c+n.z*s,n.z*c-n.y*s);
   float side=sign(p.x),w=aMove.y,b=w*uBeat;c=cos(b);s=sin(b);vec2 r=vec2(abs(p.x)-2.02,p.y+.05);r=vec2(r.x*c-r.y*s,r.x*s+r.y*c);p.xy=mix(p.xy,vec2(side*(r.x+2.02),r.y-.05),step(.001,w));n.xy=mix(n.xy,vec2(side*(side*n.x*c-n.y*s),side*n.x*s+n.y*c),w);
   float t=clamp(-p.z/${LONG.toFixed(2)},0.,1.),k=t*t,wave=sin(uSwim-t*2.6);p.y+=k*(wave*uWave+uArch*3.4);p.z+=k*uArch*1.2;p.x+=k*uBend*3.;n=normalize(n+vec3(0.,0.,1.)*n.y*(2.*t*(wave*uWave+uArch*3.4)/${LONG.toFixed(2)}));
   vN=normalize(mat3(modelMatrix)*n);vec4 at=modelMatrix*vec4(p,1.);vWorld=at.xyz;vView=normalize(cameraPosition-at.xyz);gl_Position=projectionMatrix*viewMatrix*at;}`,
  fragmentShader: `uniform sampler2D uMap;uniform float uA,uSea,uHaze,uGlow;varying vec2 vUv,vSeen;varying vec3 vN,vView,vWorld;${PAINT}
  void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 base=texture2D(uMap,vUv).rgb,col=daylight(base,n,vView)*mix(.34,1.08,smoothstep(.2,1.,vSeen.x))*(1.-.9*vSeen.y);
   float gem=smoothstep(.30,.60,min(base.g,base.b)-base.r*1.1);col+=base*gem*uGlow*(.75+.25*sin(uTime*2.1));col=mix(col,uFog,uHaze);
   float a=uA*smoothstep(uSea-3.,uSea+2.4,vWorld.y);if(a<.01)discard;gl_FragColor=vec4(col,a);${OUT}}`,
});
const END = 26;       // metres in front of you where the whale has gone again
const file = (low) => `./assets/whale/whale${low ? '-low' : ''}`, MIDDLE = new T.Vector3(0, 0, -4.2), DEG = Math.PI / 180, wrap = (t, a, b, c, d) => ease(t, a, b) * (1 - ease(t, c, d));
/** One whale in the sky. */
class Body {
  constructor(scene, geometry, map, hinge) { this.root = new T.Group(); this.root.visible = false; scene.add(this.root); this.mesh = new T.Mesh(geometry, skin(map, hinge)); this.mesh.frustumCulled = false; this.mesh.rotation.order = 'YXZ'; this.root.add(this.mesh); this.u = this.mesh.material.uniforms; this.m = new T.Vector3(); }
  /** at: its mouth when it looks at you. face: where you are, as an angle, or the camera itself. It turns around its middle: yaw to your right, pitch nose down, in degrees. The wave through the body and the beat of the wings go on by themselves; order: when it is painted, -60 is behind the clouds. */
  stand(view, at, face, { size = 1, yaw = 0, pitch = 0, roll = 0, close = 1, arch = 0, bend = 0, a = 1, sea = -1e3, haze = null, lively = 1, order = -60, phase = 0 }) {
    const u = this.u, t = view.time * 1.5 + phase, calm = view.calm ? .4 : 1, e = this.mesh, r = this.root; r.visible = a > .01; if (!r.visible) return; r.position.copy(at); if (face.isQuaternion) r.quaternion.copy(face); else r.rotation.set(0, face, 0); r.scale.setScalar(size); e.rotation.set(pitch * DEG, yaw * DEG, roll * DEG); e.position.copy(MIDDLE).sub(this.m.copy(MIDDLE).applyEuler(e.rotation)); e.renderOrder = order;
    u.uClose.value = close; u.uA.value = a; u.uSea.value = sea; u.uHaze.value = haze ?? .8 * smooth(45, 170, at.distanceTo(view.camera.position)); u.uArch.value = arch; u.uBend.value = bend; u.uSwim.value = t; u.uWave.value = .75 * lively * calm; u.uBeat.value = (.10 + .30 * Math.sin(t + .8) * lively) * calm;
  }
}
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const KIN = [{ small: .52, back: 9, out: -9, low: 6, phase: 1.7 }, { small: .66, back: 30, out: 7, low: -3, phase: 3.4 }];       // a young one close beside it, and a grown one farther away
/** The cloud whale. It has swallowed the wind's colour, but it always gives travelers back. */
export class Whale {
  constructor(scene, low) { this.scene = scene; this.low = low; this.root = new T.Group(); this.at = new T.Vector3(); this.f = new T.Vector3(); this.distant = false; this.seen = null; this.side = -1; this.kin = 0; this.pod = []; }
  /** Its files come when the first page is already there. Without them the whale is the painting it was before. */
  get ready() {
    const at = file(this.low), scene = this.scene; return this.loading ||= (async () => { const paint = texture(at + '.webp'); try {
      const [{ info, geometry, count, b, put }, map] = await Promise.all([fetch(at + '.fig').then((r) => unpack(r, 7)), paint.ready]); if (!map) throw new Error('no picture'); map.flipY = false; map.needsUpdate = true; put('aMove', new Uint8Array(count * 4), 4, true, (c, r) => b[(3 + c) * count + r]); this.make = () => new Body(scene, geometry, map, info.hinge); this.body = this.make(); this.root = this.body.root;
    } catch { const { Painting } = await import('./whale-painted.js'); this.flat = new Painting(scene, this.low); this.root = this.flat.root; await this.flat.ready; } })();
  }
  /** A place as you see it: so many metres ahead, to the right and up. */
  from(view, ahead, right, up, out = this.at) { const c = view.camera, f = this.f.set(0, 0, -1).applyQuaternion(c.quaternion); f.y = 0; f.normalize(); this.face = Math.atan2(-f.x, -f.z); return out.copy(c.position).addScaledVector(f, ahead).add(this.v3(-f.z * right, up, f.x * right)); }
  v3(x, y, z) { return (this.tmp ||= new T.Vector3()).set(x, y, z); }
  /** How far something may be to the side and still be in the picture, at this distance. */
  room(view, ahead) { const c = view.camera; return ahead * Math.tan(c.fov * DEG / 2) * c.aspect; }

  /** The beginning: it rises with an open mouth, draws all colours in, closes it, turns aside and dives. t: seconds, it takes five. */
  opening(view, t) {
    const rise = ease(t, .1, 1.15), close = ease(t, 2.15, 2.5); this.distant = t < 5; if (this.flat) return void this.flat.far(view, { rise, close, sink: ease(t, 2.55, 3.8), x: 7 }); if (!this.body) return;
    const turn = ease(t, 2.55, 4.1), dive = ease(t, 3.0, 5), breath = 1 + Math.sin(view.time * 1.3) * .012; this.from(view, 54 + 14 * turn, 7 + 30 * turn, -34 + 36.5 * rise + 7 * Math.sin(Math.PI * ease(t, 2.5, 4.4)) - 44 * dive + Math.sin(view.time * .9) * .5);
    this.body.stand(view, this.at, this.face, { size: 5.6 * breath, close, yaw: 82 * turn, pitch: 16 * close * (1 - turn) + 38 * dive, roll: -10 * Math.sin(Math.PI * turn), arch: 1.1 * ease(t, 3.1, 4.4), a: Math.min(1, rise * 1.6) * (1 - ease(t, 4.5, 5)), haze: 0, lively: .8 + turn });
  }
  /** The end: it gives everything back, sings, and is not alone any more. t: seconds, it takes twenty-nine. */
  farewell(view, t) {
    const open = wrap(t, 1.8, 2.6, 8.0, 9.0), rise = ease(t, 0, 1.8); this.distant = true; if (this.flat) return void this.flat.far(view, { rise, close: 1 - open, sink: ease(t, 25, 28), x: 15 }); if (!this.body) return;
    const wide = clamp(this.room(view, 54) / 46, .3, 1), tall = clamp((.75 - wide) / .4), sing = wrap(t, 9.6, 10.6, 13.6, 14.6), sing2 = wrap(t, 20.6, 21.4, 23.2, 24), turn = ease(t, 8.4, 11), away = ease(t, 23.4, 27.2), dive = ease(t, 25.2, 29), bob = Math.sin(view.time * .9) * .6, up = 9 * tall;
    this.from(view, 54 + 24 * turn + 22 * away, lerp(17, 4, tall) + lerp(17, 5, tall) * turn - lerp(16, 8, tall) * away, -34 + (36.5 + up) * rise + 3 * turn + 6 * Math.sin(Math.PI * ease(t, 23.4, 26.8)) - (44 + up) * dive + bob); this.body.stand(view, this.at, this.face, { size: 5.6 * (1 - .4 * tall), close: 1 - open - .55 * sing - .45 * sing2, yaw: -56 * turn - 104 * away, pitch: 8 * (1 - open) * (1 - turn) - 10 * sing - 7 * sing2 + 38 * dive, arch: .16 * turn + ease(t, 25.4, 27.4), bend: .3 * Math.sin(view.time * .4) * turn, a: Math.min(1, rise * 1.6) * (1 - ease(t, 28.2, 29)), haze: .06 * turn + .1 * away });
    const come = ease(t, 15.4, 18), go = ease(t, 25.7, 29.2), answer = wrap(t, 18.9, 19.7, 21.8, 22.8); if (come > 0) { this.twin ||= this.make(); this.from(view, 112, lerp(-60, -17, tall), -46 + (54 + 30 * tall) * come - 58 * go - bob, this.at2 ||= new T.Vector3()); this.twin.stand(view, this.at2, this.face, { size: 5 * (1 - .4 * tall), close: 1 - .55 * answer, yaw: 52 + 104 * ease(t, 23.8, 27.4), pitch: -10 * answer + 38 * go, arch: .16 + ease(t, 25.9, 27.9), a: Math.min(1, come * 2) * (1 - ease(t, 28.4, 29.2)), haze: .22, lively: .9, phase: 2.1 }); }
  }
  /** On the way it comes up beside the path, sings and dives again before you have passed it. side: 1 to the right. Nothing it does touches the ride. */
  show(view, run) { this.side = -this.side; const gap = clamp(Math.max(9, run.v) * 9.4, 96, 150); this.seen = { t: 0, s: run.s + gap, long: gap - END, side: this.side, y: run.sky ? run.y : 0, at: run.time, sky: !!run.sky }; }
  /** t runs from 0 to 7.6 with the way that is left, so that the faster you come the faster it moves. */
  sight(view, w) {
    const t = w.t = Math.max(w.t, 7.6 * (1 - (w.s - END - view.s) / w.long)), narrow = clamp((1.15 - view.camera.aspect) / .65), side = w.side, x = Math.min(38, this.room(view, 52) * .62) * side, up = ease(t, .1, 2), sing = wrap(t, 1.2, 1.9, 4.0, 4.8), turn = ease(t, 4.0, 6.4), dive = ease(t, 5.0, 7.6), at = view.route.at(w.s, this.p ||= {}); if (t >= 7.6) { this.seen = null; this.body.root.visible = false; return; }
    view.route.place(w.s, x, w.y - 21 + (21 + 7 * narrow) * up - 26 * dive + 2 * Math.sin(Math.PI * ease(t, 4.2, 6.4)) + Math.sin(view.time * 1.1) * .4, this.at); this.body.stand(view, this.at, -at.yaw, { size: 4.6 - 2.1 * narrow, haze: .5 * smooth(55, 170, this.at.distanceTo(view.camera.position)), close: 1 - .55 * sing, yaw: -side * (44 + 112 * turn), pitch: -16 * (1 - ease(t, .6, 2.6)) - 9 * sing + 40 * dive, roll: side * 8 * Math.sin(Math.PI * turn), arch: .1 + 1.1 * ease(t, 5, 6.6), a: ease(t, 0, .5) * (1 - ease(t, 7.2, 7.6)), sea: at.h + w.y - 11 + 8 * narrow, lively: 1.1 });
  }
  /** In a flight it rises out of the clouds and swims along beside you: it sings, turns aside and dives. w.at: when that began, on the clock of the ride. */
  along(view, run, w) {
    const t = run.time - w.at, kin = Math.min(KIN.length, this.kin); if (t >= 8.8 + .7 * kin) { this.seen = null; this.body.root.visible = false; for (const b of this.pod) b.root.visible = false; return; } w.y += (run.y - w.y) * .04; this.swim(view, w, this.body, t); for (let i = 0; i < kin; i++) this.swim(view, w, this.pod[i] ||= this.make(), t - .7 * (i + 1), KIN[i]);
  }
  /** One of them. small, back, out, low: how it differs from the first, for those of its family that have come home. */
  swim(view, w, b, t, { small = 1, back = 0, out = 0, low = 0, phase = 0 } = {}) {
    if (t <= 0 || t >= 8.8) { b.root.visible = false; return; } const narrow = clamp((1.15 - view.camera.aspect) / .65), side = w.side, up = ease(t, 0, 2.6), sing = wrap(t, 2.0, 2.9, 4.6, 5.5), turn = ease(t, 5.3, 7.6), dive = ease(t, 6.4, 8.8), ahead = lerp(78, 46, ease(t, 0, 3.2)) + 46 * ease(t, 5.8, 8.8), at = view.route.at(view.s + ahead, this.p ||= {});
    view.route.place(view.s + ahead + back, side * (Math.min(32, this.room(view, ahead) * .68) + 8 * turn + out * (1 - .5 * narrow)), w.y - low - 34 * (1 - up) + 9 + 2 * narrow + Math.sin(view.time * .9) * .9 + 5 * Math.sin(Math.PI * ease(t, 5.4, 7.4)) - 36 * dive, this.at);
    b.stand(view, this.at, -at.yaw, { size: (3.7 - 1.2 * narrow) * small, haze: .06 + .3 * ease(t, 6, 8.8) + back * .004, close: 1 - .55 * sing, yaw: -side * (136 - 30 * sing - 50 * (1 - up) + 26 * turn), pitch: -20 * wrap(t, .2, 1.2, 2, 3.2) - 7 * sing + 42 * dive, roll: side * (6 * Math.sin(view.time * .7) - 16 * Math.sin(Math.PI * turn)), arch: .1 + 1.1 * ease(t, 6.4, 8), bend: .2 * Math.sin(view.time * .5), a: ease(t, 0, .6) * (1 - ease(t, 8.3, 8.8)), sea: at.h + w.y - low - 13 + 6 * narrow, lively: 1.25, phase });
  }
  /** The same with the painting: far away, behind the path. */
  glimpse(view, w) { const t = w.t = Math.max(w.t, 7.6 * (1 - (w.s - END - view.s) / w.long)), f = this.flat; if (t < 7.6) return void f.far(view, { rise: ease(t, .1, 2), close: 1 - wrap(t, 1.2, 1.9, 4, 4.8), sink: ease(t, 5.4, 7.6), x: w.side * Math.min(32, this.room(view, 54) * .6) }); this.seen = null; f.distant = f.root.visible = false; }
  /** Every frame of a ride: it catches whoever falls. t: seconds since the fall began. */
  update(view, run, x) {
    if (this.flat) return this.seen && run.phase === 'run' ? this.glimpse(view, this.seen) : (this.seen = null, this.flat.update(view, run, x)); if (!this.body || this.distant) return; const b = this.body, t = run.phase === 'lost' || (run.phase === 'over' && !run.result?.won && run.petals <= 0) ? run.timer : null; if (t !== null) for (const p of this.pod) p.root.visible = false; if (t === null) return this.seen ? (this.seen.sky ? this.along(view, run, this.seen) : this.sight(view, this.seen)) : void (b.root.visible = false); this.seen = null;
    const rise = ease(t, .15, .85), close = ease(t, .98, 1.2), sink = ease(t, 1.62, 2.35), gulp = Math.sin(Math.PI * ease(t, 1.2, 1.5)); if (rise <= 0 || sink >= 1) { b.root.visible = false; return; }
    view.route.place(run.lostAt + .8 + Math.max(0, run.lostV - 11) * .36, x, (run.sky ? -9.4 : -11) + 6.6 * rise - 6 * sink, this.at); b.stand(view, this.at, view.camera.quaternion, { close, a: clamp(rise * 2) * (1 - sink), pitch: lerp(-32, -8, close), haze: 0, order: 11 }); b.root.scale.set(1 + .05 * gulp, 1 - .07 * gulp, 1);
  }
  /** Nobody is there any more, wherever it was. */
  leave() { this.distant = false; this.seen = null; if (this.flat) this.flat.distant = this.flat.root.visible = false; if (this.body) this.body.root.visible = false; if (this.twin) this.twin.root.visible = false; for (const b of this.pod) b.root.visible = false; }
}
