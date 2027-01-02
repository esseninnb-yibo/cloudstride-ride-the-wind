import * as T from '../../vendor/three.module.js';
import { G, NOISE, PAINT, painted } from './paint.js';
import { GLOW, quads } from './light.js';
import { approach, clamp, hash } from '../core/math.js';

export const VIOLET = 0xb79bff;
/** Where the six paintings are open between their islands: from and to (from the left), the cloud a bolt comes out of and the mist in which it ends (from the bottom). */
export const OPEN = [[[.355, .375, .98, .66], [.72, .75, .98, .68]], [[.38, .42, .98, .70], [.68, .76, .98, .72]], [[.38, .39, .86, .60], [.45, .60, .80, .62], [.75, .76, .95, .68]], [[.42, .60, .98, .72], [.77, .80, .98, .70]], [[.40, .45, .98, .65], [.68, .78, .98, .70]], [[.30, .40, .98, .72], [.70, .78, .98, .72]]];
const FIRST = 1.6, REST = [4.5, 8], GROW = .08;       // seconds: until the first bolt of a storm, between two of them (never so many that they flicker), and from the cloud down to the mist
const LOOKS = 3, WIDE = 256, HIGH = 384, FRAME = .72, REACH = .06, THIN = .0034, SHAPE = 1599 / 900;       // how many different bolts; the picture of one in dots; then, in heights of a bolt: how wide its frame is, how far its light reaches, how thick it is; the shape of a painting

/** One bolt: lines of points [x, y, strength, when], from the cloud at y = 1 down to the mist at y = 0. Every piece is bent in its middle, again and again. Twigs leave on both sides, always downwards, and end in the air. */
export function bolt(seed) {
  let n = seed * 101; const r = () => hash(++n), lines = [], run = (a, b, bend, times) => { let p = [a, b]; for (; times--; bend *= .55) p = p.flatMap((q, i) => { if (!i) return [q]; const m = q.map((v, j) => (v + p[i - 1][j]) / 2); m[0] += (r() - .5) * bend; return [m, q]; }); lines.push(p); return p; };
  const trunk = run([(r() - .5) * .14, 1, 1, 0], [(r() - .5) * .14, 0, .7, 1], .19, 5);
  for (let i = 0, side = r() < .5 ? -1 : 1; i < 5; i++, side *= r() < .7 ? -1 : 1) {
    const [x, y, , at] = trunk[3 + i * 4 + (r() * 3 | 0)], long = .08 + .21 * r(), out = side * (.35 + .6 * r()) * long, twig = run([x, y, .5, at], [x + out, y - long, .1, at + long], long * .4, 3);
    if (long > .18) { const [a, b, s, t] = twig[3]; run([a, b, s * .8, t], [a + out * .1, b - long * .5, .05, t + long * .5], long * .2, 2); }
  }
  const all = lines.flat(), fit = Math.min(1, (FRAME / 2 - REACH) / Math.max(...all.map(([x]) => Math.abs(x)))); for (const p of all) p[0] *= fit; return lines;
}
/** All bolts side by side in one picture. Red: how far away the nearest line is, in its own thickness. Green: the light around it. Blue: when the bolt gets there. So it stays sharp at any size. */
export function drawn(seeds = [5, 11, 23]) {
  const row = WIDE * seeds.length, to = new Uint8Array(row * HIGH * 4); for (let k = 0; k < to.length; k += 4) to[k] = to[k + 3] = 255;
  seeds.forEach((seed, f) => { for (const p of bolt(seed)) for (let i = 1; i < p.length; i++) {
    const [ax, ay, as, at] = p[i - 1], [bx, by, bs, bt] = p[i], dx = bx - ax, dy = by - ay, long = dx * dx + dy * dy, col = (x) => (x / FRAME + .5) * WIDE, x0 = Math.max(0, Math.floor(col(Math.min(ax, bx) - REACH))), x1 = Math.min(WIDE, Math.ceil(col(Math.max(ax, bx) + REACH))), y0 = Math.max(0, Math.floor((by - REACH) * HIGH)), y1 = Math.min(HIGH, Math.ceil((ay + REACH) * HIGH));
    for (let j = y0; j < y1; j++) for (let c = x0; c < x1; c++) {
      const x = ((c + .5) / WIDE - .5) * FRAME - ax, y = (j + .5) / HIGH - ay, u = clamp((x * dx + y * dy) / long), d = (x - u * dx) ** 2 + (y - u * dy) ** 2; if (d > REACH * REACH) continue; const s = as + (bs - as) * u, k = (j * row + f * WIDE + c) * 4, near = Math.sqrt(d) / (THIN * (.35 + .65 * s)) * 32, light = 255 * s * Math.exp(-d * 1250);
      if (near < to[k]) { to[k] = near; to[k + 2] = clamp(at + (bt - at) * u) * 255; } if (light > to[k + 1]) to[k + 1] = light;
    }
  } }); return { data: to, width: row, height: HIGH };
}

/** The weather of the endless way: how dark it is, rain that the wind drives across, and now and then a bolt far away in the painting. Only the clouds around it light up, never the whole sky, and nothing strikes beside the path. */
export class Storm {
  constructor(scene, low, sky, rand = Math.random) {
    this.k = 0; this.sky = sky; this.rand = rand; this.onFlash = null; const n = this.n = low ? 90 : 210, q = quads(n, { aSeed: 4 }); for (let i = 0; i < n; i++) q.aSeed.setXYZW(i, hash(i + 60), hash(i + 460), hash(i + 860), hash(i + 1260)); q.geometry.instanceCount = n;
    this.fall = { value: new T.Vector3() }; this.mid = { value: new T.Vector3() }; this.way = { value: new T.Vector3(0, -1, 0) };
    this.rain = new T.Mesh(q.geometry, painted({ uniforms: { uFall: this.fall, uMid: this.mid, uWay: this.way }, ...GLOW, vertexShader: `attribute vec4 aSeed;uniform vec3 uFall,uMid,uWay;varying vec2 vUv;varying float vA;void main(){vUv=uv*2.-1.;vec3 box=vec3(30.,17.,34.);vec3 p=fract(aSeed.xyz+(uFall*(.85+aSeed.w*.35)-uMid)/box)*box-box*.5+uMid;vec3 look=normalize(p-cameraPosition),side=normalize(cross(uWay,look));p+=uWay*position.y*(1.1+aSeed.w*1.3)+side*position.x*(.030+.026*aSeed.w);vec4 v=viewMatrix*vec4(p,1.);vA=smoothstep(1.6,5.,-v.z)*(1.-smoothstep(13.,20.,-v.z));gl_Position=projectionMatrix*v;}`, fragmentShader: `varying vec2 vUv;varying float vA;${PAINT}void main(){float k=(1.-abs(vUv.x))*(1.-vUv.y*vUv.y)*vA*uStorm*.80;gl_FragColor=vec4(vec3(.74,.80,1.)*k,k*.30);}` })); this.rain.frustumCulled = false; this.rain.renderOrder = 9; this.rain.visible = false; scene.add(this.rain);
    // The bolt lies in the painting and moves with it: the same scale, lean and push as in sky.js. Behind everything else, so it needs the depth of the others.
    this.at = { value: new T.Vector4() }; this.look = { value: new T.Vector2() }; this.which = { value: 0 }; this.map = { value: null };
    this.bolt = new T.Mesh(new T.PlaneGeometry(1, 1), painted({ uniforms: { uScale: sky.uScale, uPan: sky.uPan, uPush: sky.uPush, uAt: this.at, uLook: this.look, uWhich: this.which, uMap: this.map }, ...GLOW, vertexShader: 'uniform vec4 uAt;uniform vec2 uScale,uPan;uniform float uPush;varying vec2 vUv;void main(){vUv=uv;vec2 q=uAt.xy+vec2(uv.x-.5,uv.y)*uAt.wz-vec2(.5,.6);q/=1.-smoothstep(.10,.60,length(q*vec2(1.,1.2)))*uPush;gl_Position=vec4((q+vec2(0.,.1)-uPan)/uScale*2.,.9999,1.);}',
      fragmentShader: `uniform sampler2D uMap;uniform vec2 uLook;uniform float uWhich;varying vec2 vUv;${NOISE}void main(){vec4 m=texture2D(uMap,vec2((uWhich+vUv.x)/${LOOKS}.,vUv.y));float core=1.-smoothstep(.5,1.4,m.r*7.97),halo=m.g,veil=smoothstep(0.,.26,vUv.y)*smoothstep(1.,.88,vUv.y)*(.55+.6*vn(vUv*vec2(5.,9.)+uWhich*7.)),k=uLook.y*veil*(1.-smoothstep(uLook.x-.06,uLook.x,m.b));gl_FragColor=vec4((vec3(1.,.96,.88)*core*1.7+vec3(.60,.50,1.)*halo*(.25+.55*halo))*k,min(1.,core+halo*.3)*k);}` })); this.bolt.frustumCulled = false; this.bolt.renderOrder = -58; this.bolt.visible = false; scene.add(this.bolt); this.reset();
  }
  /** wild: this way may lead through storms. Then the bolts are drawn now, while the veil is closed. */
  reset(wild = false) {
    this.k = G.uStorm.value = 0; this.rain.visible = false; this.next = FIRST; this.t = 9; this.power = 0; this.last = null; this.at.value.set(0, 0, 0, 0); this.sky.uBolt.value.set(0, 0, 0); this.bolt.visible = this.wild = wild;
    if (wild && !this.map.value) { const { data, width, height } = drawn(), m = this.map.value = new T.DataTexture(data, width, height); m.minFilter = m.magFilter = T.LinearFilter; m.needsUpdate = true; }
  }
  /** A bolt where the painting is open, and where you can see it. If it can be elsewhere than the last time, it is. */
  strike(world, calm) {
    const s = this.sky, r = this.rand, mid = .5 + s.uPan.value.x, half = s.uScale.value.x / 2, edge = Math.max(.02, half - .04), off = ([a, b]) => Math.max(0, a - mid - edge, mid - edge - b), all = OPEN[world], seen = all.filter((o) => !off(o)), others = seen.filter((o) => o !== this.last), from = others.length ? others : seen.length ? seen : [all.reduce((a, b) => (off(b) < off(a) ? b : a))], spot = this.last = from[Math.floor(r() * from.length)];
    const [a, b, top, foot] = spot, lo = clamp(mid - edge, a, b), x = lo + (clamp(mid + edge, a, b) - lo) * r(), far = r(), tall = (top - foot) * (1 - .25 * far); this.t = 0; this.power = (1 - .3 * far) * (calm ? .5 : 1); this.which.value = (this.which.value + 1 + Math.floor(r() * (LOOKS - 1))) % LOOKS;
    this.at.value.set(x, top - tall, tall, (r() < .5 ? -1 : 1) * tall * FRAME / SHAPE); s.uBolt.value.set(x, top - tall * .45, 0); this.onFlash?.({ pan: clamp((x - mid) / half, -1, 1), far });
  }
  update(dt, view, run) {
    const goal = run.storm && run.phase !== 'over' ? 1 : 0; this.k = approach(this.k, goal, goal ? 1.5 : 1.1, dt); if (Math.abs(goal - this.k) < .004) this.k = goal; G.uStorm.value = this.k; const wet = this.k > .02; this.rain.visible = wet;
    if (wet) { const at = view.route.at(view.s, this.p ||= {}), c = Math.cos(at.yaw), s = Math.sin(at.yaw), w = 4 + run.windForce * 1.2, v = this.way.value.set(c * w, -21, s * w); this.fall.value.addScaledVector(v, dt); v.normalize(); this.mid.value.copy(view.eye); this.mid.value.x += s * 9; this.mid.value.z -= c * 9; }
    if (!goal) this.next = FIRST; else if (this.wild && view.sky.seen === view.sky.world && (this.next -= dt) < 0) { this.next = REST[0] + this.rand() * (REST[1] - REST[0]); this.strike(view.sky.world, view.calm); }
    // It comes down at once and fades; the clouds keep its light a little longer.
    const t = this.t += dt, since = Math.max(0, t - GROW), k = this.power * this.k; this.look.value.set(.06 + 1.06 * t / GROW, k * Math.exp(-since * 5.5)); this.sky.uBolt.value.z = k * Math.min(1, t / GROW) * Math.exp(-since * 3.2); if (t > 2) { this.power = 0; this.at.value.z = 0; }
  }
}
