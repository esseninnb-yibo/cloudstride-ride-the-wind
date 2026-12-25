import * as T from '../../vendor/three.module.js';
import { NOISE, OUT, PAINT, painted, texture } from './paint.js';
import { GLOW, haloMaterial } from './light.js';
import { flat, glowMap, styleOf } from './ground.js';
import { spotOf } from '../core/course.js';
import { hash } from '../core/math.js';

const art = (name, low) => `./assets/things/${name}${low ? '-low' : ''}.webp`;
function sprite(map, w, h, { cut = .2, sway = 0, foot = 0 } = {}) {
  return new T.Mesh(new T.PlaneGeometry(w, h, 12, 6), painted({
    uniforms: { uMap: { value: map }, uFlap: { value: 0 }, uSway: { value: sway } }, side: T.DoubleSide, transparent: true,
    vertexShader: 'uniform float uFlap,uSway,uTime;varying vec2 vUv;varying vec3 vWorld;void main(){vUv=uv;vec3 p=position;float wing=max(0.,abs(uv.x-.5)-.12)/.38;p.z+=wing*wing*uFlap*.42;p.y+=wing*uFlap*.16;p.y+=sin(uTime*1.7+position.x*1.3)*uSway;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform sampler2D uMap;varying vec2 vUv;varying vec3 vWorld;${PAINT}void main(){vec4 c=texture2D(uMap,vUv);if(c.a<${cut.toFixed(2)})discard;gl_FragColor=vec4(air(c.rgb*1.04,vWorld,16.),smoothstep(${cut.toFixed(2)},.75,c.a)${foot ? `*smoothstep(${(foot * .25).toFixed(3)},${foot.toFixed(3)},vUv.y)` : ''});${OUT}}`,
  }));
}
/** Moon crystals stand where the painted columns end. */
function crystals() {
  const g = new T.Group(); for (const [x, z, h, r, t] of [[0, 0, 1.45, .27, .04], [.32, .1, .95, .18, -.32], [-.30, .12, .85, .17, .36], [.08, .26, .6, .15, .12], [-.12, -.2, 1.1, .16, .16]]) { const m = new T.Mesh(new T.CylinderGeometry(.02, r, h, 6).toNonIndexed(), flat(0x9fb4ff, { glow: .42 })); m.geometry.computeVertexNormals(); m.position.set(x, h / 2 - .05, z); m.rotation.z = t; g.add(m); } return g;
}
/** A ring of light that turns to you. R its radius, w how soft its edge is, k how fast it shimmers; uDone lets it burst. */
function ring(R, w, k, fill = .10, tone = null) {
  const m = new T.Mesh(new T.PlaneGeometry(R * 2.6, R * 2.6), painted({ uniforms: { uR: { value: 1 / 1.3 }, uW: { value: w }, uK: { value: k }, uFill: { value: fill }, uDone: { value: 0 }, uGone: { value: 0 }, uTone: tone || { value: new T.Color(0) }, uHard: { value: tone ? 1 : 0 } }, ...GLOW, vertexShader: 'varying vec2 vUv;uniform float uDone;void main(){vUv=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(1.+uDone*1.4),1.);}', fragmentShader: `uniform float uR,uW,uK,uFill,uDone,uGone,uHard;uniform vec3 uTone;varying vec2 vUv;${PAINT}${NOISE}void main(){float r=length(vUv),a=atan(vUv.y,vUv.x);float n=vn(vec2(a*3.+uTime*.8*uK,r*8.-uTime));float k=exp(-pow((r-uR+n*.035)/uW,2.))*1.3+(1.-smoothstep(uR*.5,uR,r))*uFill*(.5+n);float d=uFill>0.&&uDone<=0.?.34*exp(-pow((r-uR)/(uW*2.6),2.))*(1.-uGone):0.;float on=max(0.,1.-uDone*1.6)*(1.-uGone);k*=on;vec4 o=vec4(uAccent*k*1.1+vec3(k*.2)+vec3(.12,.28,.35)*d,min(1.,k*.6+d));if(uHard>0.){float thin=uW*(1.-min(1.,uDone*1.5)*.9),q=abs(r-uR),e=fwidth(r)*1.2,band=1.-smoothstep(thin*.62-e,thin*.62+e,q),rim=1.-smoothstep(thin*1.05-e,thin*1.05+e,q),shine=pow(.5+.5*sin(a*2.+uTime*1.7*uK),6.);vec3 c=mix(uTone,vec3(1.,.98,.90),.18+.62*shine);o=mix(o*.75,vec4(vec3(.07,.21,.22),1.),rim*.62*on);o=mix(o,vec4(c,1.),band*on);}gl_FragColor=o;}` })); m.renderOrder = 4; return m;
}
/** Columns, branches, birds, arches, the sky gates and the beacon at the end. */
export class Things {
  constructor(scene, low) { this.scene = scene; this.low = low; this.root = new T.Group(); scene.add(this.root); this.live = new Map(); this.maps = Object.fromEntries(['bird', 'branch', 'gate', 'pillar'].map((n) => [n, texture(art(n, low)).map])); this.burst = []; this.beacon = null; this.ready = Promise.all(['bird', 'branch', 'gate', 'pillar'].map((n) => texture(art(n, low)).ready)); }
  reset() { for (const o of this.live.values()) this.drop(o); this.live.clear(); if (this.beacon) { this.drop(this.beacon); this.beacon = null; } }
  drop(o) { o.root.traverse((m) => { m.geometry?.dispose(); if (m.material && !m.material.userData.shared) m.material.dispose(); }); o.root.removeFromParent(); }
  update(view, run) {
    const c = run.course, s = view.s, on = (o, make, far = 118) => { if (o.s < s + far && o.s > s - 6 && !this.live.has(o.id)) this.live.set(o.id, { ...make(), o }); };
    for (const o of c.obstacles) { if (o.s > s + 165) break; on(o, () => this[o.type](o, view), o.type === 'rock' ? 165 : 118); } for (const g of c.gates) { if (g.s > s + 118) break; on(g, () => this.gate(g, view)); } for (const g of c.rings) { if (g.s > s + 170) break; on(g, () => (g.arch ? this.arch(g, view) : this.hoop(g, view)), g.arch ? 170 : 125); } if (c.regions) for (const r of c.regions) if (r.a > 1) { r.id ||= 'r' + r.a; r.s = r.a; on(r, () => this.portal(r, view)); }
    for (const [id, l] of this.live) {
      if (l.o.s < s - 6) { this.drop(l); this.live.delete(id); continue; }
      if (l.bird) { const gap = l.o.s - s, x = spotOf(l.o, gap), next = spotOf(l.o, gap - .4); view.route.place(l.o.s, x, l.o.y === undefined ? 1.25 + Math.max(0, gap - 3) * .05 : l.o.y + 1.05, l.root.position); l.root.rotation.set(0, -view.route.at(l.o.s).yaw, (x - next) * 1.4); l.bird.material.uniforms.uFlap.value = view.calm ? 0 : Math.sin(view.time * 11 + l.o.id); }
      if (l.hoop) { const near = Math.max(0, 1 - (l.o.s - s) / 60), hit = view.hit === l.o.id; if (hit) l.hit = true; const gone = run.passed.has(l.o); for (const m of l.hoop) { const u = m.material.uniforms; if (l.hit) u.uDone.value += view.dt * 1.9; else if (gone) u.uGone.value = Math.min(1, u.uGone.value + view.dt * 4); } l.root.children[0].scale.setScalar(1 + Math.sin(view.time * 3 + l.o.id) * .02 + near * .03); }
      else if (l.veil) l.veil.material.uniforms.uDone.value += (run.passed.has(l.o) || l.great && run.s > l.o.s ? 1 : 0) * view.dt * 2.2;
    }
    if (c.finish && c.finish < s + 175 && !this.beacon) this.beacon = this.tower(c.finish + 5.5, view, c); if (this.beacon) { const lit = run.phase === 'finish' || run.result?.won ? 1 : 0; const u = this.beacon.lit; u.value += (lit - u.value) * Math.min(1, view.dt * 2.6); this.beacon.seed.scale.setScalar(1.5 + u.value * .8 + Math.sin(view.time * 2) * .05); this.beacon.seed.quaternion.copy(view.camera.quaternion); this.beacon.halo.quaternion.copy(view.camera.quaternion); this.beacon.halo.material.uniforms.uK.value = .35 + u.value * .9; }
  }
  stand(s, x, y, view) { const root = new T.Group(); view.route.place(s, x, y, root.position); root.rotation.y = -view.route.at(s).yaw; this.root.add(root); return root; }
  pillar(o, view) {
    const root = this.stand(o.s, o.x, 0, view), world = view.worldAt(o.s); if (styleOf(world).lay === 'crystal') { root.add(crystals()); root.children[0].rotation.y = hash(o.id) * 6; return { root }; }
    const h = 1.62, m = sprite(this.maps.pillar, h * 528 / 538, h, { cut: .3 }); m.position.y = h / 2 - .05; m.scale.x = hash(o.id) > .5 ? 1 : -1; root.add(m); const dark = new T.Mesh(new T.PlaneGeometry(2.1, 1.1), new T.MeshBasicMaterial({ map: glowMap(), color: 0x1b2f3a, transparent: true, opacity: .55, depthWrite: false, toneMapped: false })); dark.rotation.x = -Math.PI / 2; dark.position.y = .025; dark.renderOrder = 2; root.add(dark); return { root };
  }
  branch(o, view) {
    const root = this.stand(o.s, o.x, 0, view), half = o.w / 2, W = half + 1.9, H = W * .52, m = sprite(this.maps.branch, W, H, { cut: .12, sway: .02 }); m.scale.x = -o.side; m.position.set(o.side * (half + 1.7 - W / 2), 1.42, 0); root.add(m);
    const low = m.clone(); low.material = m.material; low.scale.set(-o.side * .86, -.8, 1); low.position.set(o.side * (half + 1.9 - W / 2), .70, .12); root.add(low); return { root };
  }
  bird(o, view) { const root = new T.Group(); this.root.add(root); const bird = sprite(this.maps.bird, 1.55, 1.6, { cut: .1 }); root.add(bird); void view; return { root, bird }; }
  gate(g, view) {
    const root = this.stand(g.s, g.x, 0, view), m = sprite(this.maps.gate, 4.3, 6.4, { cut: .12 }); m.position.y = 3.05; root.add(m);
    const veil = new T.Mesh(new T.PlaneGeometry(1.9, 3.7), this.shimmer()); veil.position.set(0, 1.85, .05); veil.renderOrder = 4; root.add(veil); return { root, veil };
  }
  /** The light between two pillars. It bursts when you pass. */
  shimmer() {
    return painted({ uniforms: { uDone: { value: 0 } }, ...GLOW, vertexShader: 'varying vec2 vUv;varying vec3 vWorld;uniform float uDone;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position*(1.+uDone*.9),1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `uniform float uDone;varying vec2 vUv;varying vec3 vWorld;${PAINT}${NOISE}void main(){vec2 q=vUv*2.-1.;float n=vn(vec2(q.x*5.+sin(q.y*4.+uTime)*.4,q.y*1.6-uTime*1.1));float k=(.07+.30*smoothstep(.55,.9,n)+.30*smoothstep(.5,.9,abs(q.x)))*(1.-smoothstep(.86,1.,abs(q.x)))*(1.-smoothstep(.45,1.,abs(q.y)))*max(0.,1.-uDone);k*=1.+uDone*1.5;gl_FragColor=vec4(uAccent*k*1.05,k*.6);}` });
  }
  /** A piece of the painted world floats close to the way. */
  /** A hanging rock. Once it is between the camera and you, it opens around you: whoever has bumped into it still sees where they fly. */
  rock(o, view) { const root = this.stand(o.s, o.x, o.y, view), m = new T.Mesh(new T.PlaneGeometry(o.w, o.h), painted({ uniforms: { uMap: { value: texture(`./assets/props/${o.file}.webp`).map } }, side: T.DoubleSide, transparent: true, vertexShader: 'varying vec2 vUv;varying vec3 vWorld;varying float vNear;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;vec4 p=viewMatrix*w;vNear=-p.z;gl_Position=projectionMatrix*p;}', fragmentShader: `uniform sampler2D uMap;varying vec2 vUv;varying vec3 vWorld;varying float vNear;${PAINT}void main(){vec4 c=texture2D(uMap,vUv);vec3 e=vWorld-cameraPosition,q=uPlayer+vec3(0.,1.,0.)-cameraPosition;float open=smoothstep(-.4,1.4,length(q)-length(e))*(1.-smoothstep(.16,.62,distance(normalize(e),normalize(q))));float a=c.a*smoothstep(.6,2.2,vNear)*(1.-smoothstep(135.,162.,vNear))*(1.-open*.94);if(a<.02)discard;float d=distance(vWorld.xz,uPlayer.xz);vec3 col=pale(c.rgb*1.03,(1.-uColour)*.72*smoothstep(14.,48.,d));gl_FragColor=vec4(mix(col,uFog,smoothstep(45.,165.,d)*.85),a);${OUT}}` })); m.scale.x = hash(o.id * 5) > .5 ? 1 : -1; m.renderOrder = -2; root.add(m); return { root }; }
  /** A ring to fly through, seen from far away. */
  hoop(g, view) { const root = this.stand(g.s, g.x, g.y, view), hoop = [ring(g.r, .060, 1, .16, view.lights.tone), ring(g.r * .84, .020, -1.6, 0)]; root.add(...hoop); return { root, hoop }; }
  /** An old arch, its feet far below in the clouds. */
  arch(g, view) {
    const root = this.stand(g.s, g.x, -5, view), { high, wide, half, top } = g.arch, m = sprite(this.maps.gate, wide, high, { cut: .12, foot: .36 }); m.position.y = high / 2; root.add(m);
    const veil = new T.Mesh(new T.PlaneGeometry(half * 2.1, top + 1), this.shimmer()); veil.position.set(0, (top + 5) / 2 + 2, .05); veil.renderOrder = 4; root.add(veil); return { root, veil };
  }
  portal(r, view) {
    const root = this.stand(r.a, r.x || 0, r.y || 2.3, view), veil = ring(5.2, .05, 1, .16, view.lights.tone); root.add(veil, ring(4.4, .022, -1.6)); return { root, veil, great: true };
  }
  tower(s, view, course) {
    const root = this.stand(s, course.x, 0, view), arch = sprite(this.maps.gate, 7.4, 11, { cut: .12 }); arch.position.y = 5.2; root.add(arch); const lit = { value: 0 };
    const seed = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), new T.MeshBasicMaterial({ map: texture(art('windseed', this.low)).map, transparent: true, depthWrite: false, toneMapped: false })), halo = new T.Mesh(new T.PlaneGeometry(9, 9), haloMaterial(0xffe19a, .4)); seed.position.set(0, 3.9, .3); halo.position.set(0, 3.9, .1); halo.renderOrder = 5; seed.renderOrder = 8; root.add(halo, seed);
    const beam = new T.Mesh(new T.CylinderGeometry(1.5, .45, 60, 24, 1, true), painted({ uniforms: { uFire: lit }, ...GLOW, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uFire;varying vec2 vUv;${PAINT}${NOISE}void main(){float n=vn(vec2(vUv.x*14.,vUv.y*7.-uTime*2.4));float k=(.35+.65*n)*uFire*smoothstep(1.,.2,vUv.y);k*=smoothstep(0.,.03,vUv.y)*.55;gl_FragColor=vec4(uAccent*k*1.9+vec3(k*.5),k*.35);}` })); beam.position.y = 33; beam.renderOrder = 4; root.add(beam); return { root, lit, seed, halo };
  }
}
