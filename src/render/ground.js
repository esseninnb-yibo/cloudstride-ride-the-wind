import * as T from '../../vendor/three.module.js';
import { G, NOISE, OUT, PAINT, canvasMap, dispose, painted } from './paint.js';
import { WORLDS } from '../data/worlds.js';
import { hash, noise } from '../core/math.js';

// Look of the six skyways: how a tile is laid, its paint, and what grows on the edge.
const STYLE = {
  garden: { lay: 'stone', base: 0xf1e6c8, vary: .12, kerb: 0xe9dcb4, rock: 0xb9b2a0, rock2: 0x8c8f7f, line: 0xd9b25e, plants: ['#4f7a3a', '#86ad55', '#d7e08a'], bloom: ['#fff6ee', '#f6b7c5', '#f7d879'], density: 1 },
  vine: { lay: 'plank', base: 0xd9b98a, vary: .16, kerb: 0x5f8b4d, rock: 0x9aa383, rock2: 0x6f8463, line: 0xe7d98c, plants: ['#3f7a38', '#7fb045', '#e2ea7d'], bloom: ['#ffffff', '#fff1b0', '#b8cbff'], density: 1.35, rope: true },
  ruin: { lay: 'stone', base: 0xded9c4, vary: .18, kerb: 0xcfcab4, rock: 0x9ea99e, rock2: 0x6d827e, line: 0xcfae62, plants: ['#2f6350', '#5f9a68', '#b9d48c'], bloom: ['#f3fbff', '#bfe6e2', '#f4e3a8'], density: .8 },
  rope: { lay: 'plank', base: 0xa98f6a, vary: .2, kerb: 0x4f7a55, rock: 0x5e7468, rock2: 0x3f5a56, line: 0x9fe8c0, plants: ['#235746', '#3f8a63', '#93cf8d'], bloom: ['#9ff3ff', '#c9ffe4', '#7fd8ff'], density: 1, rope: true, thin: true },
  dusk: { lay: 'stone', base: 0xe9b48b, vary: .16, kerb: 0xd49a74, rock: 0xb27a68, rock2: 0x85586a, line: 0xffc878, plants: ['#8c2f22', '#d9502b', '#ffab4a'], bloom: ['#ffd98a', '#ff8d5c', '#ffe9b8'], density: 1, lantern: true },
  astral: { lay: 'crystal', base: 0x8f9fe6, vary: .16, kerb: 0xb9d8ff, rock: 0x6b72b8, rock2: 0x4a4f94, line: 0xbdf6ff, plants: ['#5d6bb0', '#a9b6f0', '#ffffff'], bloom: ['#ffffff', '#f3dcff', '#cfe9ff'], density: .7, glow: .55 },
};
export const styleOf = (world) => STYLE[WORLDS[world].surface];

const tiles = new Map(), plants = new Map();
/** Four painted variations of a tile in one picture. */
function tileMap(surface) {
  if (tiles.has(surface)) return tiles.get(surface); const st = STYLE[surface], S = 512, H = S / 2;
  const map = canvasMap(S, S, (g) => {
    for (let q = 0; q < 4; q++) {
      const ox = (q % 2) * H, oy = (q >> 1) * H, r = (i) => hash(i * 1.37 + q * 91 + surface.length * 13); g.save(); g.beginPath(); g.rect(ox, oy, H, H); g.clip(); g.translate(ox, oy); g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, H, H);
      if (st.lay === 'plank') {
        for (let i = 0; i < 70; i++) { const y = r(i) * H; g.strokeStyle = i % 3 ? `rgba(94,60,28,${.08 + r(i + 7) * .2})` : `rgba(255,240,205,${.2 + r(i + 9) * .3})`; g.lineWidth = .8 + r(i + 3) * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= H; x += 16) g.lineTo(x, y + Math.sin(x * .02 + i) * 4 * r(i + 5)); g.stroke(); }
        if (q % 2) { const x = 60 + r(1) * 130, y = 60 + r(2) * 130; for (let j = 0; j < 5; j++) { g.strokeStyle = `rgba(90,54,24,${.42 - j * .07})`; g.lineWidth = 2.4; g.beginPath(); g.ellipse(x, y, 6 + j * 8, 3 + j * 3.6, .1, 0, 7); g.stroke(); } }
      } else {
        for (let i = 0; i < 130; i++) { const w = 12 + r(i) * 60; g.fillStyle = i % 2 ? `rgba(255,252,240,${.05 + r(i + 4) * .1})` : `rgba(96,98,104,${.03 + r(i + 6) * .07})`; g.save(); g.translate(r(i + 1) * H, r(i + 2) * H); g.rotate(r(i + 3) * 3); g.beginPath(); g.ellipse(0, 0, w, 3 + r(i + 8) * 9, 0, 0, 7); g.fill(); g.restore(); }
        for (let i = 0; i < (surface === 'ruin' ? 6 : 3); i++) { g.strokeStyle = 'rgba(82,86,84,.34)'; g.lineWidth = 1 + r(i) * 1.8; g.beginPath(); let x = r(i + 40) * H, y = r(i + 50) * H; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += r(i * 7 + k) * 60 - 30; y += r(i * 9 + k + 4) * 60 - 24; g.lineTo(x, y); } g.stroke(); }
        if (q === 3 || (q === 1 && surface !== 'garden')) {   // a carved rosette, inlaid with metal
          g.translate(H / 2, H / 2); const line = '#' + new T.Color(st.line).getHexString(); for (const [c, w, o] of [['rgba(80,70,50,.35)', 5, 1.4], [line, 3.2, 0]]) { g.strokeStyle = c; g.lineWidth = w; g.save(); g.translate(o, o); g.beginPath(); g.arc(0, 0, 84, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 22, 0, 7); g.stroke(); for (let i = 0; i < 8; i++) { g.rotate(Math.PI / 4); g.beginPath(); g.moveTo(0, -24); g.bezierCurveTo(-20, -44, -13, -66, 0, -80); g.bezierCurveTo(13, -66, 20, -44, 0, -24); g.stroke(); } g.restore(); }
        }
      }
      g.restore();
    }
  });
  tiles.set(surface, map); return map;
}
/** Brush-drawn grass, blossoms, hanging ivy and leaves: four sprites side by side. */
function plantMap(surface) {
  if (plants.has(surface)) return plants.get(surface); const st = STYLE[surface], C = 256, [dark, mid, light] = st.plants;
  const map = canvasMap(C * 4, C, (g) => {
    const blade = (x, h, lean, w, i) => { const tip = [x + lean * h, C - 6 - h], grad = g.createLinearGradient(0, C, 0, C - h); grad.addColorStop(0, dark); grad.addColorStop(.55, mid); grad.addColorStop(1, i % 3 ? light : mid); g.fillStyle = grad; g.beginPath(); g.moveTo(x - w, C - 2); g.quadraticCurveTo(x - w * .4 + lean * h * .3, C - h * .6, ...tip); g.quadraticCurveTo(x + w + lean * h * .3, C - h * .5, x + w, C - 2); g.fill(); };
    const leaf = (x, y, a, k, c) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-15, -8, -13, -26, 0, -36); g.bezierCurveTo(13, -26, 15, -8, 0, 0); g.fill(); g.strokeStyle = 'rgba(255,255,220,.28)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, -3); g.lineTo(0, -30); g.stroke(); g.restore(); };
    const flower = (x, y, k, c, i) => { g.save(); g.translate(x, y); g.rotate(i); g.scale(k, k * .86); for (let p = 0; p < 6; p++) { g.rotate(Math.PI / 3); g.fillStyle = c; g.beginPath(); g.ellipse(0, -11, 6.4, 10.5, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(110,90,120,.16)'; g.lineWidth = 1; g.stroke(); } g.fillStyle = '#f3c04e'; g.beginPath(); g.arc(0, 0, 5.6, 0, 7); g.fill(); g.restore(); };
    for (let i = 0; i < 46; i++) blade(26 + hash(i) * 204, 60 + hash(i + 50) * 150, (hash(i + 90) - .5) * .9, 4 + hash(i + 20) * 5, i);
    g.save(); g.translate(C, 0); for (let i = 0; i < 26; i++) blade(40 + hash(i + 3) * 176, 40 + hash(i + 60) * 90, (hash(i + 95) - .5) * .8, 4 + hash(i + 24) * 4, i); for (let i = 0; i < 13; i++) flower(44 + hash(i + 200) * 168, 86 + hash(i + 220) * 110, .8 + hash(i + 240) * .7, st.bloom[i % 3], i); g.restore();
    g.save(); g.translate(C * 2, 0); for (let v = 0; v < 6; v++) { const x0 = 34 + v * 38 + hash(v) * 12, len = 110 + hash(v + 9) * 130; g.strokeStyle = dark; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, 0); g.quadraticCurveTo(x0 + 16, len * .5, x0 + 2, len); g.stroke(); for (let y = 4; y < len; y += 11) { const sx = x0 + 14 * Math.sin(y / len * Math.PI), t = y / len; leaf(sx, y, (Math.floor(y / 11) % 2 ? 1 : -1) * (1.3 + hash(y + v) * .8), .62 * (1 - t * .45), [dark, mid, mid, light][Math.floor(hash(y * 3 + v) * 4)]); } } g.restore();
    g.save(); g.translate(C * 3, 0); for (let i = 0; i < 70; i++) { const a = hash(i) * 6.3, d = Math.sqrt(hash(i + 70)) * 92; leaf(128 + Math.cos(a) * d, 168 + Math.sin(a) * d * .72, a + 1.6 + hash(i + 5), .7 + hash(i + 31) * .6, [dark, dark, mid, mid, light][Math.floor(hash(i + 44) * 5)]); } for (let i = 0; i < 5; i++) flower(60 + hash(i + 300) * 136, 110 + hash(i + 320) * 80, .8 + hash(i + 340) * .4, st.bloom[(i + 1) % 3], i); g.restore();
  });
  plants.set(surface, map); return map;
}

/** A bevelled slab: 1 wide, 1 long, 1 high, top at y = 0. */
function slab(bevel = .06) {
  const top = [], p = [], n = [], uv = [], cap = [], b = bevel; const quad = (a, B, c, d, N, uvs, t) => { for (const [v, u] of [[a, uvs[0]], [B, uvs[1]], [c, uvs[2]], [a, uvs[0]], [c, uvs[2]], [d, uvs[3]]]) { p.push(...v); n.push(...N); uv.push(...u); cap.push(t); } };
  const h = .5, i = h - b, U = (x, z) => [x + .5, .5 - z]; const T4 = [[-i, 0, i], [i, 0, i], [i, 0, -i], [-i, 0, -i]], E = [[-h, -b * 1.4, h], [h, -b * 1.4, h], [h, -b * 1.4, -h], [-h, -b * 1.4, -h]], L = E.map(([x, , z]) => [x, -1, z]); void top;
  quad(...T4, [0, 1, 0], T4.map(([x, , z]) => U(x, z)), 1); const N = [[0, .6, .8], [.8, .6, 0], [0, .6, -.8], [-.8, .6, 0]], M = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; quad(E[k], E[j], T4[j], T4[k], N[k], [E[k], E[j], T4[j], T4[k]].map(([x, , z]) => U(x, z)), .6); quad(L[k], L[j], E[j], E[k], M[k], [[0, 0], [1, 0], [1, 1], [0, 1]], 0); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aCap', new T.Float32BufferAttribute(cap, 1)); return g;
}
// Swaying and tilting ground moves in the vertex shader around the centre line of the path.
const MOVE = 'attribute vec3 aMid;attribute vec3 aSide;uniform float uShift,uTilt;vec3 ride(vec3 w){vec3 r=w-aMid;float a=dot(r,aSide),b=r.y,c=cos(uTilt),s=sin(uTilt);vec3 along=r-aSide*a-vec3(0.,b,0.);return aMid+along+aSide*(a*c+b*s+uShift)+vec3(0.,b*c-a*s,0.);}';
/** Loose stones (uLoose, see LINTEL in core/course.js) lie apart, are cracked, and give way a little under your feet. uGone: seconds since somebody came down on them at uAt: one after the other they turn and fall. */
function groundMaterial(uniforms, surface) {
  const st = STYLE[surface];
  return painted({
    uniforms: { ...uniforms, uMap: { value: tileMap(surface) }, uGlow: { value: st.glow || 0 }, uLine: { value: new T.Color(st.line) } }, side: T.FrontSide,
    vertexShader: `${MOVE}attribute float aCap;attribute float aVar;uniform float uLoose,uGone;uniform vec3 uAt,uPlayer;varying vec2 vUv,vCell;varying vec3 vN,vWorld,vTint,vView;varying float vCap;
    void main(){vUv=uv;vCell=vec2(mod(aVar,2.),floor(aVar*.5));vCap=aCap;vTint=instanceColor;vN=normalize(mat3(instanceMatrix)*normal);vec3 w=ride((instanceMatrix*vec4(position,1.)).xyz);
     if(uLoose>0.){vec3 mid=instanceMatrix[3].xyz;vec2 off=mid.xz-uPlayer.xz;float r=fract(sin(dot(mid.xz,vec2(12.9898,78.233)))*43758.5453),t=max(0.,uGone-distance(mid,uAt)*.045-r*.10),a=t*(1.2+2.6*r)*(r>.5?1.:-1.);vec3 q=w-mid;q=q*cos(a)+cross(aSide,q)*sin(a)+aSide*dot(aSide,q)*(1.-cos(a));w=mid+q;w.y-=exp(-dot(off,off)*.55)*.06+t*t*8.;}
     vWorld=w;vec4 p=viewMatrix*vec4(w,1.);vView=normalize(cameraPosition-w);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform sampler2D uMap;uniform float uGlow,uLoose;uniform vec3 uLine;varying vec2 vUv,vCell;varying vec3 vN,vWorld,vTint,vView;varying float vCap;${PAINT}${NOISE}
    void main(){vec2 uv=clamp(vUv,vec2(.015),vec2(.985));vec3 t=texture2D(uMap,(uv+vCell)*.5).rgb;vec3 c=vTint*mix(vec3(.80),t,vCap>.5?1.:.35);
     vec2 e=min(vUv,1.-vUv);float seam=smoothstep(0.,.10,min(e.x,e.y));if(vCap>.5)c*=.74+.26*seam;float brush=fbm(vWorld.xz*1.3);c*=.90+.22*brush;
     float crack=0.;if(uLoose>0.&&vCap>.5){vec2 q=vUv*vec2(2.6,2.2)+vTint.xy*37.+vCell*5.;crack=max(1.-smoothstep(.012,.05,abs(vn(q)-.5)),.8*(1.-smoothstep(.01,.045,abs(vn(q*1.9+11.)-.5))));c*=(1.-.66*crack)*.94;}
     vec3 col=daylight(c,normalize(vN),vView);if(vCap<.3)col*=.62;
     col+=uGlow*uLine*(.10+.5*(1.-seam)*step(.5,vCap))*(.8+.2*sin(uTime*1.7+vWorld.z*.4));
     float d=distance(vWorld.xz,uPlayer.xz);col+=uAccent*exp(-d*d*.55)*(.10+.34*uFlow)*step(.5,vCap);
     gl_FragColor=vec4(air(col,vWorld,12.),1.);${OUT}}`,
  });
}
const STILL = () => ({ uLoose: { value: 0 }, uGone: { value: 0 }, uAt: { value: new T.Vector3() } });
const SLAB = slab(.05), KERB = slab(.12);
const plantMaterials = new Map();
function plantMaterial(surface, uniforms) {
  const make = () => painted({
    uniforms: { ...uniforms, uMap: { value: plantMap(surface) } }, side: T.DoubleSide, transparent: false,
    vertexShader: `${MOVE}attribute float aVar;varying vec2 vUv;varying vec3 vWorld;varying float vUp;uniform float uTime;uniform vec3 uPlayer;
    void main(){vUv=vec2((uv.x+aVar)*.25,uv.y);vUp=uv.y;vec3 w=(instanceMatrix*vec4(position,1.)).xyz;float free=aVar>1.5&&aVar<2.5?1.-uv.y:uv.y;w.xz+=vec2(sin(uTime*1.9+w.x*1.3+w.z*.7),cos(uTime*1.5+w.z))*.055*free*free;
     vec2 away=w.xz-uPlayer.xz;w.xz+=normalize(away+vec2(.001))*exp(-dot(away,away)*.7)*.28*free;w=ride(w);vWorld=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: `uniform sampler2D uMap;varying vec2 vUv;varying vec3 vWorld;varying float vUp;${PAINT}void main(){vec4 t=texture2D(uMap,vUv);if(t.a<.42)discard;vec3 c=t.rgb*mix(uShade,uLit,.45+.55*vUp)*1.04;gl_FragColor=vec4(air(c,vWorld,12.),1.);${OUT}}`,
  });
  if (uniforms.uShift.value === 0 && uniforms.still) { if (!plantMaterials.has(surface)) { const m = make(); m.userData.shared = true; plantMaterials.set(surface, m); } return plantMaterials.get(surface); }
  return make();
}
const PLANT = (() => { const a = new T.PlaneGeometry(1, 1); a.translate(0, .5, 0); const b = a.clone().rotateY(Math.PI / 2), g = new T.BufferGeometry(); for (const k of ['position', 'uv']) { const x = a.toNonIndexed().attributes[k], y = b.toNonIndexed().attributes[k]; g.setAttribute(k, new T.Float32BufferAttribute([...x.array, ...y.array], x.itemSize)); } return g; })();

export class Ground {
  constructor(scene) { this.root = new T.Group(); scene.add(this.root); this.items = []; this.temp = new T.Object3D(); this.next = this.done = 0; this.making = null; }
  reset(course, route) { this.making?.return(); this.making = null; this.course = course; this.route = route; for (const it of this.items) dispose(it.root); this.items = []; this.next = this.done = 0; }
  /** The ground of another world is painted and handed to the graphics card while you are still in this one, a little at a time. */
  expect(world, renderer) { const { surface } = WORLDS[world]; [tileMap, plantMap].forEach((paint, i) => { setTimeout(() => paint(surface), 150 + i * 300); setTimeout(() => renderer?.initTexture(paint(surface)), 300 + i * 300); }); }
  /** Somebody has come down on loose stones, and they fall; or the wind puts them back into their place, because whoever fell is carried back to them. */
  sink(id, at) { const it = this.items.find((i) => i.floor.id === id); if (it) { it.uniforms.uGone.value = .001; it.uniforms.uAt.value.copy(at); it.mends = false; } }
  mend() { for (const it of this.items) if (it.uniforms.uGone?.value) { it.mends = true; it.uniforms.uGone.value = Math.min(it.uniforms.uGone.value, 1.7); } }
  /** Build what comes into sight, drop what is long past. One piece a picture; and of a long one that is still far away only a part, or everything would wait for it. */
  update(run, s, dt = 0, ahead = 175) {
    const list = this.course.floors; while (!this.making && this.next < list.length && list[this.next].b < s - 70) this.next++;       // a ride may begin in the middle of a way
    const f = list[this.next]; if (this.making || (f && f.a < s + ahead)) { const m = this.making ||= this.build(f), hurry = this.done < 3 || f.a < s + 90; let part = m.next(); while (hurry && !part.done) part = m.next(); if (part.done) { this.items.push(part.value); this.making = null; this.next++; this.done++; } }
    if (this.items.length > 1 && this.items[0].floor.b < s - 70 && run.phase === 'run') dispose(this.items.shift().root);
    for (const it of this.items) { const u = it.uniforms.uGone; if (u?.value) u.value = it.mends ? Math.max(0, u.value - dt * 2.3) : u.value + dt; }
    for (const it of this.items) if (it.floor.sway || it.floor.tilt) { it.uniforms.uShift.value = run.shift(it.floor); it.uniforms.uTilt.value = run.slope(it.floor); }
  }
  frame(s) { const p = this.route.at(s); return { mid: [p.X, p.h, p.Z], side: [Math.cos(p.yaw), 0, Math.sin(p.yaw)], yaw: p.yaw, pitch: Math.atan(p.pitch) }; }
  instanced(geometry, material, list, name) {
    if (!list.length) return null; const g = geometry.clone(), m = new T.InstancedMesh(g, material, list.length), mid = new Float32Array(list.length * 3), side = new Float32Array(list.length * 3), v = new Float32Array(list.length), tint = new T.Color();
    list.forEach((o, i) => { m.setMatrixAt(i, o.matrix); if (o.tint !== undefined) m.setColorAt(i, tint.copy(o.tint)); mid.set(o.frame.mid, i * 3); side.set(o.frame.side, i * 3); v[i] = o.v || 0; });
    g.setAttribute('aMid', new T.InstancedBufferAttribute(mid, 3)); g.setAttribute('aSide', new T.InstancedBufferAttribute(side, 3)); g.setAttribute('aVar', new T.InstancedBufferAttribute(v, 1)); m.name = name; m.computeBoundingSphere(); m.boundingSphere.radius += 1.5; return m;
  }
  put(frame, x, y, scale, { yaw = 0, roll = 0, pitch = frame.pitch } = {}) {
    const t = this.temp; t.position.set(frame.mid[0] + frame.side[0] * x, frame.mid[1] + y, frame.mid[2] + frame.side[2] * x); t.rotation.set(pitch, -frame.yaw + yaw, roll, 'YXZ'); t.scale.set(...scale); t.updateMatrix(); return t.matrix.clone();
  }
  *build(f) {
    const world = f.world, surface = WORLDS[world].surface, st = STYLE[surface], root = new T.Group(), len = f.b - f.a, uniforms = { uShift: { value: 0 }, uTilt: { value: 0 }, still: !(f.sway || f.tilt) }, loose = !!f.loose, apart = loose ? .88 : 1, r = (i) => hash(i * 1.913 + f.a * 3.7), long = len > 30; let whole = false;
    try { this.root.add(root); const tilesList = [], kerbs = [], plantsList = [], base = new T.Color(st.base), kerbC = new T.Color(st.kerb), shared = { uShift: uniforms.uShift, uTilt: uniforms.uTilt, still: uniforms.still }, tread = { ...shared, ...STILL() }, lost = (i, rim) => loose && r(i * 2.7 + 61) < (rim ? .16 : .03); if (loose) tread.uLoose.value = 1; delete uniforms.still;       // lost: some of the loose stones are missing already, mostly at the rim
    // --- the walking surface
    if (st.lay === 'plank') {
      const step = .56; for (let d = 0, i = 0; d < len - .1; d += step, i++) {
        if (lost(i, false)) continue; const L = (Math.min(step, len - d) - .05) * (loose ? .74 : 1), fr = this.frame(f.a + d + step / 2), over = .16 + r(i) * .16, w = (f.w + over) * (loose ? .9 + r(i + 21) * .12 : 1); tilesList.push({ frame: fr, matrix: this.put(fr, f.x + (r(i + 9) - .5) * (loose ? .34 : .14), .0 + (r(i + 5) - .5) * (loose ? .07 : .03), [w, .13, L], { yaw: (r(i + 3) - .5) * (loose ? .15 : .05), roll: (r(i + 8) - .5) * (loose ? .05 : .018) }), tint: base.clone().multiplyScalar(1 - st.vary / 2 + r(i + 1) * st.vary), v: Math.floor(r(i + 2) * 4) });
      }
    } else {
      const step = 1.18, cols = Math.max(1, Math.round(f.w / 1.18)); for (let d = 0, i = 0; d < len - .2; d += step, i++) {
        const L = Math.min(step, len - d) - .045, fr = this.frame(f.a + d + step / 2); let x = -f.w / 2; const parts = []; let sum = 0; for (let c = 0; c < cols; c++) { const k = .78 + r(i * 7 + c) * .44; parts.push(k); sum += k; }
        for (let c = 0; c < cols; c++) { const w = parts[c] / sum * f.w; if (lost(i * 9 + c, !c || c === cols - 1)) { x += w; continue; } tilesList.push({ frame: fr, matrix: this.put(fr, f.x + x + w / 2, (r(i * 5 + c + 2) - .5) * (loose ? .10 : .035), [(w - .045) * apart, loose ? .3 : .24, L * apart], { yaw: (r(i + c * 3) - .5) * (loose ? .16 : .02), roll: loose ? (r(i * 4 + c + 7) - .5) * .09 : 0 }), tint: base.clone().multiplyScalar(1 - st.vary / 2 + r(i * 3 + c + 11) * st.vary), v: r(i * 11 + c) > .86 ? 3 : Math.floor(r(i * 13 + c) * 3) }); x += w; }
      }
    }
    // --- kerbs, with an inlaid line of metal or light
    if (!st.rope && !loose) for (const side of [-1, 1]) for (let d = 0, i = 0; d < len - .2; d += .94, i++) { const fr = this.frame(f.a + d + .47); kerbs.push({ frame: fr, matrix: this.put(fr, f.x + side * (f.w / 2 + .07), .07 + r(i + side * 7) * .03, [.2, .34, Math.min(.94, len - d) - .035]), tint: kerbC.clone().multiplyScalar(.92 + r(i + 40) * .14), v: 0 }); }
    const material = groundMaterial(tread, surface); for (const m of [this.instanced(SLAB, material, tilesList, 'tiles'), this.instanced(KERB, material, kerbs, 'kerbs')]) if (m) root.add(m);
    if (loose) { Object.assign(uniforms, { uGone: tread.uGone, uAt: tread.uAt }); whole = true; return { floor: f, root, uniforms }; }       // nothing holds them together, and nothing grows there
    for (const strand of this.edge(f, st, shared)) { if (long) yield; root.add(strand); } if (long) yield; if (!st.thin) { root.add(this.under(f, st, shared)); if (long) yield; }
    // --- living things on the edge
    const many = Math.floor(len * 1.5 * st.density); for (let i = 0; i < many; i++) {
      const d = r(i + 100) * len, side = i % 2 ? -1 : 1, kind = [0, 0, 1, 2, 2, 3][Math.floor(r(i + 130) * 6)], fr = this.frame(f.a + d), big = .8 + r(i + 160) * .5;
      const x = f.x + side * (f.w / 2 + (kind === 2 ? .20 : .12 + r(i + 190) * .16)), size = kind === 2 ? [.95 * big, 1.25 * big, .95 * big] : kind === 3 ? [.8 * big, .62 * big, .8 * big] : [.62 * big, .50 * big, .62 * big];
      plantsList.push({ frame: fr, matrix: this.put(fr, x, kind === 2 ? -size[1] - .02 : kind === 3 ? -.30 : -.06, size, { yaw: r(i + 220) * 3 }), v: kind });
    }
    const p = this.instanced(PLANT, plantMaterial(surface, shared), plantsList, 'plants'); if (p) root.add(p);
    if (st.lantern) { const places = []; for (let d = 5; d < len - 2; d += 11) places.push([f.a + d, -1], [f.a + d, 1]); if (places.length) root.add(this.lanterns(f, places)); }
    whole = true; return { floor: f, root, uniforms: shared }; } finally { if (!whole) dispose(root); }       // the way was laid anew before this piece was finished
  }
  strip(rows, material) {      // rows of {p:[...], mid, side, c:[...]} joined into flat-shaded quads. A long rope has 50,000 corners, and it is laid while you run: straight into the arrays, nothing in between
    const deep = rows.length - 1, wide = rows[0].p.length - 1, n = deep * wide * 6, P = new Float32Array(n * 3), C = new Float32Array(n * 3), M = new Float32Array(n * 3), S = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
    for (let i = 0; i < deep; i++) for (let k = 0; k < wide; k++) for (let t = 0; t < 2; t++) {
      const A = rows[i], B = rows[i + 1], D = t ? B : A, ka = k + t, a = A.p[ka], b = B.p[k], d = D.p[k + 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l;
      for (let v = 0; v < 3; v++, o += 3) { const row = v === 0 ? A : v === 1 ? B : D, at = v === 0 ? ka : v === 1 ? k : k + 1, p = row.p[at], c = row.c[at], mid = row.mid, side = row.side; P[o] = p[0]; P[o + 1] = p[1]; P[o + 2] = p[2]; C[o] = c.r; C[o + 1] = c.g; C[o + 2] = c.b; M[o] = mid[0]; M[o + 1] = mid[1]; M[o + 2] = mid[2]; S[o] = side[0]; S[o + 1] = side[1]; S[o + 2] = side[2]; N[o] = x; N[o + 1] = y; N[o + 2] = z; }
    }
    const g = new T.BufferGeometry(); for (const [k, v] of [['position', P], ['color', C], ['aMid', M], ['aSide', S], ['normal', N]]) g.setAttribute(k, new T.BufferAttribute(v, 3)); return new T.Mesh(g, material);
  }
  stripMaterial(shared, { glow = 0, line = 0xffffff } = {}) {
    return painted({
      uniforms: { uShift: shared.uShift, uTilt: shared.uTilt, uGlow: { value: glow }, uLine: { value: new T.Color(line) } }, side: T.DoubleSide,
      vertexShader: `${MOVE}attribute vec3 color;varying vec3 vC,vN,vWorld,vView;void main(){vC=color;vN=normal;vec3 w=ride(position);vWorld=w;vView=normalize(cameraPosition-w);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
      fragmentShader: `uniform float uGlow;uniform vec3 uLine;varying vec3 vC,vN,vWorld,vView;${PAINT}${NOISE}void main(){float n=fbm(vec2(vWorld.x+vWorld.z*.7,vWorld.y*1.6+vWorld.z*.3)*1.4);vec3 c=daylight(vC*(.76+.5*n),normalize(vN),vView)+uLine*uGlow;gl_FragColor=vec4(air(c,vWorld,12.),1.);${OUT}}`,
    });
  }
  /** Twined living rope, or a thin line of metal that runs along the kerb. */
  *edge(f, st, shared) {
    const step = st.rope ? .34 : 1, len = f.b - f.a, n = Math.max(2, Math.ceil(len / step)), sides = 6;
    for (const side of [-1, 1]) for (let strand = 0; strand < (st.rope ? 2 : 1); strand++) {
      const rows = [], tone = new T.Color(st.rope ? st.kerb : st.line).multiplyScalar(strand ? .74 : 1);
      for (let i = 0; i <= n; i++) {
        const s = f.a + i / n * len, fr = this.frame(s), turn = s * 2.6 + strand * Math.PI, rad = st.rope ? .085 : .022, x = f.x + side * (f.w / 2 + (st.rope ? .12 : .07)) + (st.rope ? Math.cos(turn) * .07 : 0), y = st.rope ? .03 + Math.sin(turn) * .07 : .115, p = [], c = [];
        for (let k = 0; k <= sides; k++) { const a = k / sides * Math.PI * 2, X = x + Math.cos(a) * rad, Y = y + Math.sin(a) * rad; p.push([fr.mid[0] + fr.side[0] * X, fr.mid[1] + Y, fr.mid[2] + fr.side[2] * X]); c.push(tone); }
        rows.push({ p, c, mid: fr.mid, side: fr.side });
      }
      yield this.strip(rows, this.stripMaterial(shared, { glow: st.rope ? 0 : st.glow ? .9 : .16, line: st.line }));
    }
  }
  /** Weathered rock below: every stretch of path is the top of a floating island. */
  under(f, st, shared) {
    const len = f.b - f.a, n = Math.max(6, Math.ceil(len / 1.7)), rows = [], A = new T.Color(st.rock), B = new T.Color(st.rock2), short = len < 18;
    for (let i = 0; i <= n; i++) {
      const d = i / n * len, s = f.a + d, fr = this.frame(s), end = Math.min(1, Math.min(d, len - d) / (short ? len * .42 : 5) + .12), deep = (short ? 2.4 : 1.15 + 1.5 * Math.max(0, noise(s / 8, 5))) * end, p = [], c = [], h = f.w / 2;
      for (const [u, v] of [[-1.03, -.10], [-1.02, -.34], [-.86, -.62], [-.5, -1.02], [-.12, -1.36], [.2, -1.28], [.56, -.98], [.88, -.6], [1.02, -.34], [1.03, -.10]]) {
        const edge = Math.abs(u) > 1, k = edge ? 1 : .72 + .56 * hash(i * 13 + u * 97 + f.a), X = f.x + u * h * (edge ? 1 : .94 + .12 * hash(i * 7 + v * 31)), Y = edge ? v : Math.min(-.36, v * deep * k);
        p.push([fr.mid[0] + fr.side[0] * X, fr.mid[1] + Y, fr.mid[2] + fr.side[2] * X]); c.push(A.clone().lerp(B, Math.min(1, -Y / 2.4) * .8 + hash(i + u * 9) * .2));
      }
      rows.push({ p, c, mid: fr.mid, side: fr.side });
    }
    return this.strip(rows, this.stripMaterial(shared));
  }
  /** All lanterns of one stretch: three drawings, however many there are. */
  lanterns(f, places) {
    const g = new T.Group(), t = this.temp, frames = places.map(([s, side]) => { const fr = this.frame(s), x = f.x + side * (f.w / 2 + .32); t.position.set(fr.mid[0] + fr.side[0] * x, fr.mid[1], fr.mid[2] + fr.side[2] * x); t.rotation.set(0, -fr.yaw + (side > 0 ? Math.PI : 0), 0, 'YXZ'); t.scale.set(1, 1, 1); t.updateMatrix(); return t.matrix.clone(); });
    for (const [geometry, material] of [[LANTERN.frame, LANTERN.wood()], [LANTERN.lamp, LANTERN.paper()], [LANTERN.quad, LANTERN.halo()]]) { const m = new T.InstancedMesh(geometry.clone(), material, frames.length); frames.forEach((x, i) => m.setMatrixAt(i, x)); m.computeBoundingSphere(); m.boundingSphere.radius += 1; if (geometry === LANTERN.quad) m.renderOrder = 4; g.add(m); } return g;
  }
}
// A paper lantern on a curved arm: ribbed paper lit from inside, brass caps and a tassel.
const merge = (list) => { const P = [], N = [], U = [], C = []; for (const [geo, hex] of list) { const b = geo.index ? geo.toNonIndexed() : geo, c = new T.Color(hex); P.push(...b.attributes.position.array); N.push(...b.attributes.normal.array); U.push(...b.attributes.uv.array); for (let i = 0; i < b.attributes.position.count; i++) C.push(c.r, c.g, c.b); } const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['aTone', C, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); return g; };
const LIT = {
  vertex: 'attribute vec3 aTone;varying vec3 vN,vV,vW,vTone;void main(){vTone=aTone;mat4 M=modelMatrix*instanceMatrix;vec4 w=M*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(M)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
  fragment: `varying vec3 vN,vV,vW,vTone;${PAINT}void main(){vec3 c=daylight(vTone,normalize(vN),normalize(vV));gl_FragColor=vec4(air(c,vW,46.),1.);${OUT}}`,
};
const HANG = [.28, 1.40, 0];
const LANTERN = {
  frame: (() => {
    const dark = 0x6f3f33, light = 0x9a5f45, brass = 0xe3b25c, arm = new T.TubeGeometry(new T.CatmullRomCurve3([[0, 1.50, 0], [.02, 1.78, 0], [.14, 1.90, 0], [.27, 1.84, 0], [.28, 1.74, 0]].map((p) => new T.Vector3(...p))), 14, .024, 7);
    return merge([[new T.CylinderGeometry(.036, .062, 1.9, 8).translate(0, .62, 0), dark], [new T.CylinderGeometry(.075, .092, .16, 8).translate(0, .02, 0), light], [new T.CylinderGeometry(.052, .052, .07, 8).translate(0, 1.50, 0), brass], [new T.SphereGeometry(.05, 8, 6).translate(0, 1.61, 0), brass], [arm, dark], ...[[new T.CylinderGeometry(.062, .088, .045, 14).translate(0, .215, 0), brass], [new T.CylinderGeometry(.088, .062, .045, 14).translate(0, -.215, 0), brass], [new T.CylinderGeometry(.007, .007, .12, 5).translate(0, .29, 0), dark], [new T.ConeGeometry(.030, .17, 7).translate(0, -.33, 0), 0xc8412f], [new T.SphereGeometry(.022, 7, 5).translate(0, -.255, 0), 0xffdf9a]].map(([g, c]) => [g.translate(...HANG), c])]);
  })(),
  lamp: (() => { const p = []; for (let i = 0; i <= 18; i++) { const v = i / 18, a = v * Math.PI; p.push(new T.Vector2(.075 + Math.sin(a) ** .72 * .118, -.20 + v * .40)); } return new T.LatheGeometry(p, 20).translate(...HANG); })(),
  wood: () => (LANTERN.w ||= shared(painted({ vertexShader: LIT.vertex, fragmentShader: LIT.fragment }))),
  paper: () => (LANTERN.p ||= shared(painted({ vertexShader: 'varying vec3 vN,vV,vW;varying vec2 vUv;void main(){vUv=uv;mat4 M=modelMatrix*instanceMatrix;vec4 w=M*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(M)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vN,vV,vW;varying vec2 vUv;${PAINT}
    void main(){float f=max(dot(normalize(vN),normalize(vV)),0.);float rib=smoothstep(.36,.5,abs(fract(vUv.y*9.)-.5));float leaf=smoothstep(.06,.0,abs(abs(fract(vUv.x*4.)-.5)-.30*sin(clamp((vUv.y-.25)*2.,0.,1.)*3.1416)));vec3 rim=vec3(.86,.30,.13),mid=vec3(1.,.62,.25),core=vec3(1.,.93,.66);
     vec3 c=mix(rim,mid,smoothstep(.05,.55,f));c=mix(c,core,smoothstep(.55,1.,f)*(.72+.28*sin(vUv.y*3.1416)));c=mix(c,vec3(.80,.27,.12),rib*.42);c=mix(c,vec3(.98,.80,.42),leaf*.35*(1.-smoothstep(.3,.5,abs(vUv.y-.5))));c*=.92+.08*sin(uTime*2.1+vW.x*3.);gl_FragColor=vec4(air(c,vW,46.),1.);${OUT}}` }))),
  quad: new T.PlaneGeometry(1.5, 1.5),
  halo: () => (LANTERN.h ||= shared(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, vertexShader: 'varying vec2 vUv;void main(){vUv=uv*2.-1.;vec4 p=modelViewMatrix*instanceMatrix*vec4(.28,1.40,0.,1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 vUv;void main(){float r=max(0.,1.-length(vUv));vec3 c=mix(vec3(1.,.38,.12),vec3(1.,.72,.36),r)*(r*r*.42+pow(r,6.)*.30);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' }))),
};
function shared(m) { m.userData.shared = true; return m; }
let glow; export function glowMap() { return glow ||= canvasMap(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 63); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.22, 'rgba(255,255,255,.62)'); r.addColorStop(.55, 'rgba(255,255,255,.16)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }); }
const flats = new Map();
/** Plain painted colour for small 3D things. */
export function flat(hex, { glow: k = 0 } = {}) {
  const key = hex + ':' + k; if (!flats.has(key)) { const m = painted({ uniforms: { uBase: { value: new T.Color(hex) }, uGlow: { value: k } }, vertexShader: 'varying vec3 vN,vWorld,vView;void main(){vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;vView=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `uniform vec3 uBase;uniform float uGlow;varying vec3 vN,vWorld,vView;${PAINT}${NOISE}void main(){vec3 c=daylight(uBase*(.84+.3*fbm(vWorld.xy*2.3+vWorld.z)),normalize(vN),vView)+uBase*uGlow;gl_FragColor=vec4(air(c,vWorld,14.),1.);${OUT}}` }); m.userData.shared = true; flats.set(key, m); }
  return flats.get(key);
}
