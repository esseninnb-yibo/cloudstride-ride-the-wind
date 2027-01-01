import * as T from '../../vendor/three.module.js';
import { NOISE, OUT, PAINT, painted } from './paint.js';
import { clamp, hash } from '../core/math.js';

const HALF = 15.5, LOW = -3.4, TOP = 9, SIGHT = 124, THICK = 2.6;       // metres to each side, below and above the way, how far away a bank can be seen, and how many closed sheets hide everything: what stands behind them need not be drawn
/** Billows, drawn once and laid side by side without a seam. Red: how thick. Green: the light on them, from the upper left as everywhere. Blue: fine wisps. */
function billows(n = 192) {
  const cells = (q, seed) => Float32Array.from({ length: q * q * 2 }, (_, i) => hash(i * 7 + seed)), sets = [[4, cells(4, 11)], [8, cells(8, 47)], [17, cells(17, 83)]], h = new Float32Array(n * n), big = new Float32Array(n * n), fine = new Float32Array(n * n);
  const round = (u, v, [q, p]) => { const x = u * q, y = v * q, i = Math.floor(x), j = Math.floor(y); let best = 9; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const k = (((j + b) % q + q) % q * q + ((i + a) % q + q) % q) * 2, dx = i + a + p[k] - x, dy = j + b + p[k + 1] - y; best = Math.min(best, dx * dx + dy * dy); } return 1 - Math.min(1, best); };
  for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k++) { const u = x / n, v = y / n, a = round(u, v, sets[0]), b = round(u, v, sets[1]), c = round(u, v, sets[2]); big[k] = a * .66 + b * .34; h[k] = a * .58 + b * .30 + c * .12; fine[k] = b * .45 + c * .55; }
  const data = new Uint8Array(n * n * 4), at = (x, y) => big[((y + n) % n) * n + (x + n) % n], reach = Math.round(n / 40); for (let y = 0, k = 0; y < n; y++) for (let x = 0; x < n; x++, k++) { data[k * 4] = h[k] * 255; data[k * 4 + 1] = 255 * clamp(.5 + (at(x + reach, y - reach) - at(x - reach, y + reach)) * 1.5); data[k * 4 + 2] = fine[k] * 255; data[k * 4 + 3] = 255; }
  const t = new T.DataTexture(data, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
let puffs = null;

/** Banks of smoke across the way, painted with the cloud of the world they lie in. Several sheets stand one behind the other; the light in your hand pushes each of them open just before you reach it, so whatever stands behind the last one shows itself late. */
export class Smoke {
  constructor(scene, clouds, low) {
    this.sheets = low ? 3 : 5; this.cap = this.sheets * 3; const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); const slot = (name, size) => { const a = new T.InstancedBufferAttribute(new Float32Array(this.cap * size), size).setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    this.at = slot('aAt', 4); this.look = slot('aLook', 4); g.instanceCount = 0; puffs ||= billows(); this.who = { value: new T.Vector2() };
    this.mesh = new T.Mesh(g, painted({
      uniforms: { ...clouds, uPuff: { value: puffs }, uWho: this.who }, transparent: true, depthWrite: false,
      // aAt: the middle of the way there and its direction; aLook: how closed the sheet is, a number of its own, half the width of the ground, and how wide the light has opened it
      vertexShader: `attribute vec4 aAt,aLook;varying vec2 vQ;varying vec4 vLook;varying vec3 vWorld;void main(){vQ=vec2(position.x*${(HALF * 2).toFixed(1)},${LOW.toFixed(1)}+(position.y+.5)*${(TOP - LOW).toFixed(1)});vLook=aLook;vWorld=vec3(aAt.x+cos(aAt.w)*vQ.x,aAt.y+vQ.y,aAt.z+sin(aAt.w)*vQ.x);gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);}`,
      fragmentShader: `uniform sampler2D uMap,uNext,uPuff;uniform vec4 uWindow,uAfter;uniform float uReady,uMix;uniform vec2 uWho;varying vec2 vQ;varying vec4 vLook;varying vec3 vWorld;${PAINT}${NOISE}
      void main(){float t=uTime,s=vLook.y,way=s>.5?1.:-1.;vec2 p=vQ*vec2(.047,.058)+vec2(s*3.7+t*.010*way,s*5.3-t*.005);vec4 n=texture2D(uPuff,p),m=texture2D(uPuff,p*2.3+vec2(-t*.015*way,s));
       float puff=n.r*.80+m.b*.20,side=abs(vQ.x)/${HALF.toFixed(1)},up=(vQ.y-1.2)/${(TOP - 1.2).toFixed(1)};
       float lump=texture2D(uPuff,vQ*vec2(.021,.026)+vec2(s*9.1,s*2.3+.3)).r,body=1.-smoothstep(.42,1.,length(vec2(side,max(0.,up)))+(.62-lump)*.62);
       float ground=1.-smoothstep(vLook.z+.1,vLook.z+1.4,abs(vQ.x)),foot=mix(smoothstep(${LOW.toFixed(1)},-.6,vQ.y),smoothstep(-.10,1.05,vQ.y+puff*.5),ground);
       float hole=vLook.w*(.82+.36*n.r),open=hole>.05?smoothstep(hole*.45,hole,length((vQ-uWho)*vec2(1.,.86))):1.;
       float a=smoothstep(.38,.62,body*1.02+(puff-.62)*.95)*foot*open*vLook.x;if(a<.006)discard;
       vec2 w=fract(vec2(s*7.1,s*3.3)+vQ*vec2(.021,.030));w=abs(w*2.-1.)*.8+.1;vec3 c=texture2D(uMap,uWindow.xy+uWindow.zw*w).rgb;if(uMix>0.)c=mix(c,texture2D(uNext,uAfter.xy+uAfter.zw*w).rgb,smoothstep(.1,.9,uMix));
       float lit=n.g*.74+m.g*.26+(vQ.y-2.)*.012;vec3 day=mix(c,uLit,.62),dusk=mix(c,uShade,.55)*1.04;c=mix(dusk,day*1.06,smoothstep(.26,.70,lit));c+=uAccent*smoothstep(.66,.95,lit)*.12+uAccent*(1.-smoothstep(hole*.7,hole*1.7+.4,length(vQ-uWho)))*step(.05,hole)*.30;
       float d=distance(vWorld.xz,uPlayer.xz);c=weather(pale(c,(1.-uColour)*.85),d);c=mix(c,uFog,smoothstep(46.,${SIGHT.toFixed(1)},d)*.55);gl_FragColor=vec4(c,min(.985,a)*uReady);${OUT}}`,
    })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5.5; this.mesh.visible = false; scene.add(this.mesh); this.v = new T.Vector3();
  }
  /** How closed the sheet at s still is for somebody at `from`, 1 to 0. */
  static closed(s, from) { return clamp((s - from - 2) / 3.6); }
  update(view, run) {
    const list = run.course.smokes, s = view.s, n = this.sheets, all = this.all ||= []; all.length = 0; for (const k of list) if (k.b > s + 1 && k.a < s + SIGHT) { let before = 0; for (let i = 0; i < n; i++) { const at = k.a + (k.b - k.a) * i / (n - 1), closed = Smoke.closed(at, s), gate = clamp((8 - at + s) / 4.5), shown = closed * clamp(THICK - before); before += closed * (1 - gate) ** 4; if (shown > .01) all.push([at, k, i, shown, gate]); } }
    this.mesh.visible = all.length > 0; if (!all.length) return; all.sort((a, b) => b[0] - a[0]); let j = 0; const first = all.at(-1)[1];
    for (const [at, k, i, shown, gate] of all.slice(-this.cap)) { const gap = at - s, closed = shown * clamp((SIGHT - gap) / 24); if (closed <= 0) continue; const p = view.route.at(at, this.p ||= {}); this.at.setXYZW(j, p.X + Math.cos(p.yaw) * k.x, p.h, p.Z + Math.sin(p.yaw) * k.x, p.yaw); this.look.setXYZW(j, closed, hash(k.id * 13 + i * 7), k.w / 2, 3.4 * gate); j++; }
    this.who.value.set(run.x - first.x, run.y + 1.25); this.mesh.geometry.instanceCount = j; this.at.needsUpdate = this.look.needsUpdate = true;
  }
}
/** How much of a light at s is lost in the smoke between it and whoever stands at `from`, 0 to 1. */
export function lost(course, s, from) { let k = 0; for (const m of course.smokes) { if (m.a > s) break; if (m.b < from) continue; k = Math.max(k, m.hide * Smoke.closed(m.b, from) * clamp((s - m.a) / (m.b - m.a))); } return k; }
/** Whether what stands at s has smoke behind it in your sight, and none before it. */
export const backed = (course, s, from) => course.smokes.some((m) => m.a > s && m.a < from + SIGHT) && !lost(course, s, from);
