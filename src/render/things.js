import * as T from '../../vendor/three.module.js';
import { canvasMap, handed, NOISE, OUT, PAINT, painted, texture } from './paint.js';
import { GLOW, haloMaterial } from './light.js';
import { flat, glowMap, styleOf } from './ground.js';
import { backed } from './smoke.js';
import { VIOLET } from './storm.js';
import { FORK, hangs, LINTEL, spotOf } from '../core/course.js';
import { clamp, hash } from '../core/math.js';

const DOOR = { w: 4.4, h: 1.2 };       // the opening under a lintel
/** What you duck under belongs to the world it hangs in: a garland of roses or a balustrade, a windmill's arm or a festival beam, the temple's lintel, a fallen tree or old roots, sandstone or a gallery's roof beam, a piece of a star ring. It is the same thing everywhere (type 'lintel'), only the picture differs. tools/cut-beams.py paints all of them on the same canvas: .678 m above its bottom lies the straight lower edge. */
const BEAM = { w: 5.26, h: 1.644, low: .678 };
/** A wall is such beams, one above the other, up to where no leap reaches: a balustrade with roses on top, a windmill's sail, the temple's blocks, trunks and roots, the eaves of a gallery, star rings. lift: metres from one row to the next, at their painted size. A low bar is the same, small, three in a line, and from far away nobody takes it for a wall. */
const WALLS = [{ rows: ['rail', 'rail', 'rail', 'rose'], lift: .735 }, { rows: ['sail', 'sail', 'sail', 'sail'], lift: .655 }, { rows: ['lintel', 'lintel', 'lintel', 'lintel'], lift: .73 }, { rows: ['roots', 'trunk', 'roots', 'trunk', 'roots'], lift: .5 }, { rows: ['gallery', 'gallery', 'gallery', 'gallery', 'gallery'], lift: .545 }, { rows: ['orbit', 'orbit', 'orbit', 'orbit', 'orbit'], lift: .53 }], BARS = ['rose', 'flags', 'lintel', 'trunk', 'sandstone', 'orbit'];
const ARRIVE = 5.5;       // metres from the place where you have arrived to the beacon itself
const art = (name, low) => `./assets/things/${name}${low ? '-low' : ''}.webp`;
/** end: how much of it frays away on its left side. What can no longer be seen there must not hide the smoke behind it either, so it is torn off and not just made thinner. */
function sprite(map, w, h, { cut = .2, sway = 0, foot = 0, end = 0 } = {}) {
  return new T.Mesh(new T.PlaneGeometry(w, h, 12, 6), painted({
    uniforms: { uMap: { value: map }, uFlap: { value: 0 }, uSway: { value: sway }, uThin: { value: 0 } }, side: T.DoubleSide, transparent: true,
    vertexShader: 'uniform float uFlap,uSway,uTime;varying vec2 vUv;varying vec3 vWorld;void main(){vUv=uv;vec3 p=position;float wing=max(0.,abs(uv.x-.5)-.12)/.38;p.z+=wing*wing*uFlap*.42;p.y+=wing*uFlap*.16;p.y+=sin(uTime*1.7+position.x*1.3)*uSway;vec4 w=modelMatrix*vec4(p,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform sampler2D uMap;uniform float uThin;varying vec2 vUv;varying vec3 vWorld;${PAINT}${end ? NOISE : ''}void main(){vec4 c=texture2D(uMap,vUv);if(c.a<${cut.toFixed(2)}||uThin>.99)discard;${end ? `float e=vn(vUv*vec2(26.,11.))*.75;e=smoothstep(e,e+.22,smoothstep(.01,${end.toFixed(3)},vUv.x));if(e<.3)discard;` : ''}gl_FragColor=vec4(air(c.rgb*1.04,vWorld,16.),(1.-uThin)*smoothstep(${cut.toFixed(2)},.75,c.a)${foot ? `*smoothstep(${(foot * .25).toFixed(3)},${foot.toFixed(3)},vUv.y)` : ''}${end ? '*e' : ''});${OUT}}`,
  }));
}
/** Several pictures of one beam in one drawing. cells: [middle, height of its lower edge, how wide, mirrored, how far behind] */
function beams(map, cells) {
  const m = sprite(map, 1, 1, { cut: .12 }), g = new T.BufferGeometry(), P = [], U = [], I = []; for (const [x, y, w, flip, z = 0] of cells) { const k = w / BEAM.w, a = y - BEAM.low * k, b = a + BEAM.h * k, n = P.length / 3, l = flip ? 1 : 0; P.push(x - w / 2, a, z, x + w / 2, a, z, x + w / 2, b, z, x - w / 2, b, z); U.push(l, 0, 1 - l, 0, 1 - l, 1, l, 1); I.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); m.geometry.dispose(); m.geometry = g; return m;
}
/** A tuft of mist in the light of the world it lies in, for whatever reaches in from outside: its other end is nobody's business. */
function tuft(w, h, seed = 0) {
  return new T.Mesh(new T.PlaneGeometry(w, h), painted({
    uniforms: { uSeed: { value: seed } }, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv;varying vec3 vWorld;void main(){vUv=uv*2.-1.;vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform float uSeed;varying vec2 vUv;varying vec3 vWorld;${PAINT}${NOISE}void main(){float t=uTime*.16,n=vn(vUv*2.1+vec2(t,uSeed))*.60+vn(vUv*4.9+vec2(uSeed,t*1.4))*.40,a=1.-smoothstep(.30,.88,length(vUv)+(.5-n)*.66);if(a<.01)discard;vec3 c=mix(mix(uFog,uShade,.30),mix(uFog,uLit,.62),smoothstep(.26,.72,n+vUv.y*.24));gl_FragColor=vec4(air(c,vWorld,16.),a*.95);${OUT}}`,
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
/** What a ring of the parting wind promises: the same plaque as at the edge of the screen, with the same painted signs, so that nobody has to read. A petal comes back, or two lanterns at once. */
let signs; const won = () => signs ||= new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = './assets/ui/signs.webp'; });
const boards = {}, board = (storm) => boards[storm] ||= canvasMap(512, 256, (g) => {
  const plate = (d, w, tone) => { g.beginPath(); g.roundRect(48 + d, 26 + d, 416 - 2 * d, 204 - 2 * d, 58 - d); if (w) { g.lineWidth = w; g.strokeStyle = tone; g.stroke(); } else { g.fillStyle = tone; g.fill(); } }, glass = g.createRadialGradient(256, 70, 10, 256, 110, 260), gold = g.createLinearGradient(60, 20, 420, 236); for (const [at, tone] of storm ? [[0, '#7a64c4'], [1, '#291f56']] : [[0, '#4a8f7f'], [1, '#17332d']]) glass.addColorStop(at, tone); for (const [at, tone] of [[0, '#fff0c2'], [.45, '#d9b566'], [1, '#a87c34']]) gold.addColorStop(at, tone);
  g.shadowColor = '#0d231eb3'; g.shadowBlur = 20; plate(0, 0, '#17332d'); g.shadowBlur = 0; plate(0, 0, glass); plate(2, 12, gold); plate(11, 6, '#fbf5e4'); plate(15, 2, '#b98f45');
  won().then((i) => { if (i) for (const [n, x] of storm ? [[3, 84], [3, 244]] : [[0, 92]]) g.drawImage(i, n * 256, 0, 256, 256, x, 36, 184, 184); if (!storm) { g.font = "700 122px Georgia,'Times New Roman',serif"; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 14; g.strokeStyle = '#17332d'; g.fillStyle = '#fff6dc'; g.strokeText('+1', 262, 134); g.fillText('+1', 262, 134); } boards[storm].needsUpdate = true; });
});
/** Light that falls through under something that hangs across the way, and on both sides of it arrows that run down, so that whoever runs in front of it does not hide them. They begin above it, where one can see them from far away, and are dark at the rim, to be read on bright stone and in a storm. All of it bursts when you pass. free: you may as well leap over it, and above it the arrows run up. */
const opening = (high, sign, free) => painted({ uniforms: { uDone: { value: 0 }, uSign: sign, uFree: { value: free ? 1 : 0 }, uSize: { value: new T.Vector2(DOOR.w, high) } }, ...GLOW, vertexShader: 'varying vec2 vUv;uniform float uDone;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*(1.+uDone*.5),1.);}', fragmentShader: `uniform float uDone,uSign,uFree;uniform vec2 uSize;varying vec2 vUv;${PAINT}${NOISE}void main(){vec2 q=vec2((vUv.x-.5)*uSize.x,vUv.y*uSize.y);float on=max(0.,1.-uDone*1.4),y=q.y/${DOOR.h},n=vn(vec2(q.x*3.4+sin(y*3.+uTime)*.3,y*1.4+uTime*1.5));float fall=(.08+.34*smoothstep(.5,.9,n))*(1.-smoothstep(1.,1.8,abs(q.x)))*smoothstep(0.,.2,y)*(1.-smoothstep(.85,1.1,y))*(.35+.65*y);vec4 o=vec4(uAccent*fall*1.1,fall*.5)*(1.+uDone*1.5);float x=abs(abs(q.x)-1.32),up=uFree*step(1.5,q.y),v=q.y*(1.-2.*up)-x*.66+uTime*1.05,cell=.80,d=abs(fract(v/cell)-.5)*cell,run=smoothstep(.04,.24,q.y)*(1.-smoothstep(uSize.y*.72,uSize.y*.98,q.y))*mix(1.,smoothstep(.05,.16,abs(q.y-1.5)),uFree),e=fwidth(q.y)*1.2;float rim=(1.-smoothstep(.215-e,.215+e,d))*(1.-smoothstep(.60-e,.60+e,x)),core=(1.-smoothstep(.125-e,.125+e,d))*(1.-smoothstep(.50-e,.50+e,x)),k=run*on*uSign;o=mix(o,vec4(.03,.17,.18,1.),rim*k*.86);o=mix(o,vec4(mix(vec3(1.,.80,.36),vec3(1.,.96,.80),smoothstep(-.10,.10,fract(v/cell)-.5)),1.),core*k);gl_FragColor=o*on;}` });
/** Columns, branches, birds, arches, what hangs across the way, the rings of the parting wind and the beacons. */
export class Things {
  constructor(scene, low) { this.scene = scene; this.low = low; this.root = new T.Group(); scene.add(this.root); this.live = new Map(); this.maps = Object.fromEntries(['bird', 'branch', 'gate', 'pillar'].map((n) => [n, texture(art(n, low), { quick: true }).map])); this.beacon = null; this.ready = Promise.all([won(), ...['bird', 'branch', 'gate', 'pillar'].map((n) => texture(art(n, low)).ready)]); this.known = this.clock = 0; this.kinds = new Map(); this.todo = []; }
  reset() { this.known = this.clock = 0; for (const [kind] of this.todo) this.kinds.delete(kind); this.todo = []; for (const o of this.live.values()) this.drop(o); this.live.clear(); if (this.beacon) { this.drop(this.beacon); this.beacon = null; } }
  drop(o) { o.root.traverse((m) => { m.geometry?.dispose(); if (m.material && !m.material.userData.shared) m.material.dispose(); }); o.root.removeFromParent(); }
  update(view, run) {
    const c = run.course, s = view.s, on = (o, make, far = 118) => { if (o.s < s + far && o.s > s - 6 && !this.live.has(o.id)) this.live.set(o.id, { ...make(), o }); };
    if (c.obstacles.length !== this.known && view.things === this) { this.known = c.obstacles.length; this.sample(c, view); if (c.endless) { this.expect(c, view); if (c.fork) view.foresee(c.fork.world); } }       // the way is new, or another leg has been laid
    if (this.todo.length && (this.clock += view.dt) > 1) { this.clock = .94; this.rehearse(view); }
    for (const o of c.obstacles) { if (o.s > s + 165) break; on(o, () => this[o.type](o, view), o.type === 'rock' ? 165 : 118); } for (const g of c.gates) { if (g.s > s + 118) break; on(g, () => this.gate(g, view)); } for (const g of c.rings) { if (g.s > s + 170) break; on(g, () => (g.arch ? this.arch(g, view) : this.hoop(g, view)), g.arch ? 170 : 125); } if (c.forks) for (const f of c.forks) on(f, () => this.fork(f, view), 170); if (c.lanterns) for (const l of c.lanterns) if (l.s > s - 14) on(l, () => ({ ...this.tower(l.s + ARRIVE, l.x, view), keep: 16 }), 175);
    for (const [id, l] of this.live) {
      if (l.o.s < s - (l.keep || 6)) { this.drop(l); this.live.delete(id); continue; }
      if (l.bird) { const gap = l.o.s - s, x = spotOf(l.o, gap), next = spotOf(l.o, gap - .4); view.route.place(l.o.s, x, l.o.y === undefined ? 1.25 + Math.max(0, gap - 3) * .05 : l.o.y + 1.05, l.root.position); l.root.rotation.set(0, -view.route.at(l.o.s).yaw, (x - next) * 1.4); l.bird.material.uniforms.uFlap.value = view.calm ? 0 : Math.sin(view.time * 11 + l.o.id); }
      const soft = l.mist || l.veil; if (soft) soft.renderOrder = backed(c, l.o.s, s) ? 5.6 : 4;       // mist and signs do not hold back what is drawn after them, and the smoke is drawn at 5.5
      if (l.over) { const gap = l.o.s - s, past = clamp((-gap - .15) / 1.5); l.sign.value = l.row ? 0 : clamp((gap - .8) / 3) * clamp((62 - gap) / 16); for (const m of l.slab.children) m.material.uniforms.uThin.value = Math.max(past, m.userData.high ? l.haze * clamp((l.near - gap) / 7) : 0); l.slab.position.y = (view.calm ? 0 : Math.sin(view.time * 1.3 + l.o.id) * .02); }       // once it is behind you it is between you and the camera: nothing of it may flare up in your face
      if (l.hoop) { const near = Math.max(0, 1 - (l.o.s - s) / 60), hit = view.hit === l.o.id; if (hit) l.hit = true; const gone = run.passed.has(l.o); for (const m of l.hoop) { const u = m.material.uniforms; if (l.hit) u.uDone.value += view.dt * 1.9; else if (gone) u.uGone.value = Math.min(1, u.uGone.value + view.dt * 4); } l.root.children[0].scale.setScalar(1 + Math.sin(view.time * 3 + l.o.id) * .02 + near * .03); }
      else if (l.veil) l.veil.material.uniforms.uDone.value += (run.passed.has(l.o) ? 1 : 0) * view.dt * 4;
      else if (l.lit) this.glow(l, l.o.worth ? (run.passed.has(l.o) ? 1 : clamp(1 - (l.o.s - s) / 34) * .3) : 1, view);
      else if (l.sides) for (const [i, side] of l.sides.entries()) { const taken = l.o.taken === null ? null : (i === 1) === l.o.taken; side.board.quaternion.copy(view.camera.quaternion); side.board.material.opacity += ((taken === null ? 1 : 0) - side.board.material.opacity) * Math.min(1, view.dt * 6); for (const m of side.rings) { const u = m.material.uniforms; if (taken) u.uDone.value += view.dt * 1.9; else if (taken === false) u.uGone.value = Math.min(1, u.uGone.value + view.dt * 4); } side.rings[0].scale.setScalar(1 + Math.sin(view.time * 3 + i * 2) * .02); }
    }
    if (c.finish && c.finish < s + 175 && !this.beacon) this.beacon = this.tower(c.finish + ARRIVE, c.x, view); if (this.beacon) this.glow(this.beacon, run.phase === 'finish' || run.result?.won ? 1 : 0, view);
  }
  /** A beacon burns as brightly as it should. */
  glow(l, lit, view) { const u = l.lit; u.value += (lit - u.value) * Math.min(1, view.dt * (l.keep ? 6 : 2.6)); l.seed.scale.setScalar(1.5 + u.value * .8 + Math.sin(view.time * 2) * .05); l.seed.quaternion.copy(view.camera.quaternion); l.halo.quaternion.copy(view.camera.quaternion); l.halo.material.uniforms.uK.value = .35 + u.value * .9;
    if (!l.keep) return; const p = l.root.position, e = view.eye, thin = 1 - clamp((Math.hypot(e.x - p.x, e.z - p.z) - 1.6) / 3); l.arch.material.uniforms.uThin.value = thin; l.seed.material.opacity = 1 - thin; l.halo.material.uniforms.uK.value *= 1 - thin; }       // on the endless way you run on through it, and it must not hit you in the face
  stand(s, x, y, view) { const root = new T.Group(); view.route.place(s, x, y, root.position); root.rotation.y = -view.route.at(s).yaw; this.root.add(root); return root; }
  pillar(o, view) {
    const root = this.stand(o.s, o.x, 0, view), world = view.worldAt(o.s); if (styleOf(world).lay === 'crystal') { root.add(crystals()); root.children[0].rotation.y = hash(o.id) * 6; return { root }; }
    const h = 1.62, m = sprite(this.maps.pillar, h * 528 / 538, h, { cut: .3 }); m.position.y = h / 2 - .05; m.scale.x = hash(o.id) > .5 ? 1 : -1; root.add(m); const dark = new T.Mesh(new T.PlaneGeometry(2.1, 1.1), new T.MeshBasicMaterial({ map: glowMap(), color: 0x1b2f3a, transparent: true, opacity: .55, depthWrite: false, toneMapped: false })); dark.rotation.x = -Math.PI / 2; dark.position.y = .025; dark.renderOrder = 2; root.add(dark); return { root };
  }
  branch(o, view) {
    const root = this.stand(o.s, o.x, 0, view), half = o.w / 2, W = half + 1.9, H = W * .52, m = sprite(this.maps.branch, W, H, { cut: .12, sway: .02, end: .16 }); m.scale.x = -o.side; m.position.set(o.side * (half + 1.7 - W / 2), 1.42, 0); root.add(m);
    const low = m.clone(); low.material = m.material; low.scale.set(-o.side * .86, -.8, 1); low.position.set(o.side * (half + 1.9 - W / 2), .70, .12); root.add(low); const mist = tuft(2.6, 2.9, hash(o.id) * 9); mist.position.set(o.side * (half + 1.6), 1.06, .2); root.add(mist); return { root, mist };
  }
  /** Which beams hang there, from below. In a row the first one is a wall, and those behind it are like its lowest beam. */
  beams(o, view) { const world = view.worldAt(o.s), { rows } = WALLS[world]; return (o.low ? [BARS[world]] : o.nth ? [rows[0]] : rows).map((n) => 'beam-' + n); }
  /** Of every kind of thing that lies ahead, one is built aside, so that the driver compiles its shaders beside the game and not in the moment when it appears (that was 50 ms, and half a second the very first time). It is never shown, and never thrown away: while it lives, its shaders live. Here is the list of what is still missing. */
  sample(course, view) {
    const here = view.s || 0, want = (kind, make) => { if (this.kinds.has(kind)) return; this.kinds.set(kind, null); this.todo.push([kind, make]); }, ahead = (list, look) => { for (const o of list || []) if (o.s > here) look({ ...o, s: here }, o.s); };
    ahead(course.obstacles, (o, s) => { const kind = o.type === 'pillar' && styleOf(view.worldAt(s)).lay === 'crystal' ? 'crystal' : o.type; want(kind, (aside) => { if (kind === 'crystal') aside.add(crystals()); else if (kind === 'pillar') aside.add(sprite(this.maps.pillar, 1, 1, { cut: .3 })); else if (kind === 'lintel') { aside.add(sprite(this.maps.gate, 1, 1, { cut: .12 })); this.below(aside, 3, o); } else this[kind](o, view); }); });
    ahead(course.gates, (o) => want('gate', () => this.gate(o, view))); ahead(course.rings, (o) => want(o.arch ? 'arch' : 'hoop', () => (o.arch ? this.arch(o, view) : this.hoop(o, view)))); ahead(course.forks, (o) => want('fork', () => this.fork(o, view))); if (course.finish || course.lanterns?.length) want('tower', () => this.tower(here, 0, view));
  }
  /** One of that list. The beginning of a ride has enough to do, so they come a second later, and never two at once. */
  rehearse(view) {
    const [kind, make] = this.todo.shift(), aside = new T.Group(), root = this.root; this.root = aside; make(aside); this.root = root; this.kinds.set(kind, aside); view.finish.prepare(aside, view.scene, view.camera);
    aside.traverse(({ material: m }) => { const map = m?.uniforms?.uMap?.value || m?.map; if (map?.image) view.renderer.initTexture(map); });
  }
  /** What hangs over the way is fetched, unpacked and handed to the graphics card before anybody comes near it. */
  expect(course, view) { return Promise.all([...new Set(course.obstacles.filter((o) => hangs(o) && o.s > (view.s || 0)).flatMap((o) => this.beams(o, view)))].map((n) => handed(texture(art(n, this.low), { quick: true }), view.renderer))); }
  /** It floats across the whole way, just above the heads of those who crouch, and a little wider than the ground under it: a wall, one beam of a row, or a low bar. */
  lintel(o, view) {
    const root = this.stand(o.s, o.x, 0, view), slab = new T.Group(), names = this.beams(o, view), floor = view.course.floors.find((f) => f.a <= o.s && f.b > o.s), wide = Math.max(BEAM.w, (floor?.w || 0) + .7), turn = hash(o.id) > .5, map = (n) => texture(art(n, this.low)).map, hang = (n, cells, high) => { const m = beams(map(n), cells); m.userData.high = high; slab.add(m); };
    if (o.low) { const w = wide / 3 * 1.015; hang(names[0], [-1, 0, 1].map((i) => [i * wide / 3, LINTEL.y, w, (i !== 0) !== turn, -.01 * Math.abs(i)]), false); }
    else { const lift = WALLS[view.worldAt(o.s)].lift * wide / BEAM.w, above = new Map(); names.forEach((n, i) => { if (i) above.set(n, [[0, LINTEL.y + i * lift, wide, (i % 2 === 1) !== turn, -.012 * i], ...(above.get(n) || [])]); }); for (const [n, cells] of above) hang(n, cells, true); hang(names[0], [[0, LINTEL.y, wide, turn]], false); }
    root.add(slab); return { root, slab, over: true, near: 14, haze: .55, ...this.below(root, o.low ? 2.9 : 3.5, o) };
  }
  below(root, high, o) { const row = !!o.nth, sign = { value: 1 }, dark = new T.Mesh(new T.PlaneGeometry(4.8, 1.3), new T.MeshBasicMaterial({ map: glowMap(), color: 0x1b2f3a, transparent: true, opacity: row ? .25 : .5, depthWrite: false, toneMapped: false })); dark.rotation.x = -Math.PI / 2; dark.position.y = .025; dark.renderOrder = 2; root.add(dark); if (row) return { sign, row }; const veil = new T.Mesh(new T.PlaneGeometry(DOOR.w, high), opening(high, sign, o.low && !o.loose)); veil.position.set(0, high / 2 + .02, .08); veil.renderOrder = 4; root.add(veil); return { veil, sign, row }; }       // in a row only the first one says it: after that one stays down
  bird(o, view) { const root = new T.Group(); this.root.add(root); const bird = sprite(this.maps.bird, 1.55, 1.6, { cut: .1 }); root.add(bird); void view; return { root, bird }; }
  gate(g, view) {
    const root = this.stand(g.s, g.x, 0, view), m = sprite(this.maps.gate, 4.3, 6.4, { cut: .12 }); m.position.y = 3.05; root.add(m);
    const veil = new T.Mesh(new T.PlaneGeometry(1.9, 3.7), this.shimmer()); veil.position.set(0, 1.85, .05); veil.renderOrder = 4; root.add(veil); return { root, veil };
  }
  /** The light between two pillars. It goes out as you pass, for then it hangs between you and the camera: nothing of it may flare up in your face. */
  shimmer() {
    return painted({ uniforms: { uDone: { value: 0 } }, ...GLOW, vertexShader: 'varying vec2 vUv;varying vec3 vWorld;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `uniform float uDone;varying vec2 vUv;varying vec3 vWorld;${PAINT}${NOISE}void main(){vec2 q=vUv*2.-1.;float n=vn(vec2(q.x*5.+sin(q.y*4.+uTime)*.4,q.y*1.6-uTime*1.1));float k=(.07+.30*smoothstep(.55,.9,n)+.30*smoothstep(.5,.9,abs(q.x)))*(1.-smoothstep(.86,1.,abs(q.x)))*(1.-smoothstep(.45,1.,abs(q.y)))*max(0.,1.-uDone);gl_FragColor=vec4(uAccent*k*1.05,k*.6);}` });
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
  /** Where the wind parts: two great rings side by side. The storm glows violet. */
  fork(f, view) {
    const root = this.stand(f.s, f.x, f.y, view), sides = [[-f.storm, view.lights.tone], [f.storm, { value: new T.Color(VIOLET) }]].map(([side, tone], i) => { const g = new T.Group(), rings = [ring(FORK.r, .055, 1 + i * 1.4, i ? .34 : .16, tone), ring(FORK.r * .84, .020, -1.6 - i * 2, 0, i ? tone : null)], sign = new T.Mesh(new T.PlaneGeometry(4.2, 2.1), new T.MeshBasicMaterial({ map: board(!!i), transparent: true, depthWrite: false, toneMapped: false })); sign.position.y = FORK.r + 1.5; sign.renderOrder = 6; g.position.x = side * FORK.out; g.add(...rings, sign); root.add(g); return { rings, board: sign }; }); return { root, sides };
  }
  tower(s, x, view) {
    const root = this.stand(s, x, 0, view), arch = sprite(this.maps.gate, 7.4, 11, { cut: .12 }); arch.position.y = 5.2; root.add(arch); const lit = { value: 0 };
    const seed = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), new T.MeshBasicMaterial({ map: texture(art('windseed', this.low)).map, transparent: true, depthWrite: false, toneMapped: false })), halo = new T.Mesh(new T.PlaneGeometry(9, 9), haloMaterial(0xffe19a, .4)); seed.position.set(0, 3.9, .3); halo.position.set(0, 3.9, .1); halo.renderOrder = 5; seed.renderOrder = 8; root.add(halo, seed);
    const beam = new T.Mesh(new T.CylinderGeometry(1.5, .45, 60, 24, 1, true), painted({ uniforms: { uFire: lit }, ...GLOW, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `uniform float uFire;varying vec2 vUv;${PAINT}${NOISE}void main(){float n=vn(vec2(vUv.x*14.,vUv.y*7.-uTime*2.4));float k=(.35+.65*n)*uFire*smoothstep(1.,.2,vUv.y);k*=smoothstep(0.,.03,vUv.y)*.55;gl_FragColor=vec4(uAccent*k*1.9+vec3(k*.5),k*.35);}` })); beam.position.y = 33; beam.renderOrder = 4; root.add(beam); return { root, arch, lit, seed, halo };
  }
}
