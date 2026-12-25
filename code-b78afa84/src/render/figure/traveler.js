import * as T from '../../../vendor/three.module.js';
import { part, oval, curve, rings, ribbon, hairBlade, paintedMaterial, colorMaterial, batchStatic, outline, disposeIllustrated } from './illustrated-materials.js';
import { facePaint, fabricPaint } from './illustrated-textures.js';
import { Cape, Hair } from './soft.js';
import { G, NOISE, OUT, PAINT, painted, canvasMap } from '../paint.js';
import { approach, clamp, hash } from '../../core/math.js';
import { CLOAKS } from '../../data/cloaks.js';

export const TRAVELERS = [
  { id: 'aerin', gender: 'boy', eyes: 0x519ab7, cloth: 0x2f6a60, lining: 0x16413f, trim: '#f0cd84', hair: [0xe0b058, 0x9a6a30, 0xffe6ae], skin: 0xf2c8aa, legs: 0x3c4140, cape: { length: 1.08, bottom: 1.34 } },
  { id: 'lyra', gender: 'girl', eyes: 0x69a78a, cloth: 0x7cc3b4, lining: 0x3d8a80, trim: '#fff0c0', hair: [0xecca86, 0xb48c4a, 0xfff2cc], skin: 0xf7d3b6, legs: 0xe6dac3, cape: { length: .98, bottom: 1.36 } },
  { id: 'faye', gender: 'girl', eyes: 0x4bada4, cloth: 0xcf5f4c, lining: 0x7e2f33, trim: '#ffd98c', hair: [0xe0a548, 0x9a6526, 0xffdc92], skin: 0xf6ccae, legs: 0xf1c9aa, cape: { length: .80, bottom: 1.18 } },
];
const ivory = 0xf0e7ce, gold = colorMaterial(0xc8a461, false), hex = (c) => '#' + new T.Color(c).getHexString();
const radiusAt = (y) => ({ x: .143 * Math.sqrt(Math.max(.0001, 1 - (y / .175) ** 2)) * (1 - .26 * Math.pow(Math.max(0, -y) / .175, 1.15)), z: .127 * Math.sqrt(Math.max(.0001, 1 - (y / .175) ** 2)) });
function frontZ(x, y) { const r = radiusAt(y); return -r.z * Math.sqrt(Math.max(.015, 1 - (x / r.x) ** 2)) - .022 * Math.exp(-((x / .025) ** 2) - ((y + .027) / .039) ** 2) - .004 * Math.exp(-((x / .045) ** 2) - ((y + .089) / .023) ** 2); }

function makeHead(parent, config) {
  const head = new T.Group(); head.name = 'head'; head.position.y = 1.94; parent.add(head); const pos = [], uv = [], idx = [], rows = 22, cols = 30;
  for (let j = 0; j <= rows; j++) { const y = -.174 + j / rows * .348, r = radiusAt(y); for (let i = 0; i <= cols; i++) { const a = i / cols * Math.PI * 2, x = Math.sin(a) * r.x; pos.push(x, y, Math.cos(a) < 0 ? frontZ(x, y) : Math.cos(a) * r.z); uv.push(i / cols, j / rows); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + cols + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); part(head, g, config.skin);
  for (const side of [-1, 1]) oval(head, config.skin, side * .139, -.018, .006, .023, .038, .020, 16);
  const p = [], tex = [], tri = [], nx = 22, ny = 18;
  for (let j = 0; j <= ny; j++) { const y = -.145 + j / ny * .268, r = radiusAt(y); for (let i = 0; i <= nx; i++) { const x = Math.sin((i / nx - .5) * 2.2) * r.x; p.push(x, y, frontZ(x, y) - .0017); tex.push(i / nx, j / ny); } }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; tri.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2); }
  g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2)); g.setIndex(tri); g.computeVertexNormals();
  const face = part(head, g, paintedMaterial(facePaint(config), { face: true, closed: facePaint(config, true), ink: false })); face.name = 'face'; face.renderOrder = 3; return { head, face };
}
/** One lock that lies on the skull and lets go of it at the end. pts: [polar, turn, lift] triples; turn 0 is the back of the head. */
function strand(out, pts, width, colours, seed) {
  const path = new T.CatmullRomCurve3(pts.map(([p, t, k]) => new T.Vector3(Math.sin(t) * Math.sin(p) * (.152 + k), Math.cos(p) * (.180 + k) + .008, Math.cos(t) * Math.sin(p) * (.148 + k)))), N = 11, M = 5, up = new T.Vector3(), side = new T.Vector3(), q = new T.Vector3(), c = new T.Color(), [mid, dark, light] = colours, base = out.p.length / 3, shade = .74 + hash(seed) * .30;
  for (let j = 0; j <= N; j++) {
    const t = j / N, at = path.getPoint(t), tan = path.getTangent(t); up.set(at.x / .023, (at.y - .008) / .032, at.z / .022).normalize(); side.crossVectors(tan, up).normalize(); up.crossVectors(side, tan).normalize(); const w = width * (.50 + .62 * Math.sin(Math.min(1, t * 1.35 + .10) * Math.PI * .70)) * Math.pow(1 - t, .52) + .0004;
    for (let k = 0; k <= M; k++) { const f = k / M * 2 - 1, h = (1 - f * f) * w * .46; q.copy(at).addScaledVector(side, f * w).addScaledVector(up, h); out.p.push(q.x, q.y, q.z); const ridge = 1 - f * f, ring = Math.exp(-(((t - .36 - (seed % 3) * .03) / .13) ** 2)); c.copy(dark).lerp(mid, Math.min(1, .18 + ridge * .55 + t * .45) * shade + .12).lerp(light, ridge * (ring * .62 + .10)); out.c.push(c.r, c.g, c.b); out.u.push(k / M, t); if (j < N && k < M) { const i = base + j * (M + 1) + k; out.i.push(i, i + M + 1, i + 1, i + 1, i + M + 1, i + M + 2); } }
  }
}
/** Hair follows the concept art: tousled, long and flowing, or two high tails with ribbons. */
function makeHair(head, config) {
  const c = config.hair, id = config.id, tones = c.map((x) => new T.Color(x)), cap = rings(head, [[-.13, .118, .108], [-.06, .146, .136], [.03, .154, .147], [.10, .139, .135], [.155, .096, .096], [.186, .02, .02]], c[1], 24); { const p = cap.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) < -.02) { p.setZ(i, p.getZ(i) * (p.getY(i) > .07 ? 1 : .1)); if (p.getY(i) <= .07) p.setX(i, p.getX(i) * .98); } p.needsUpdate = true; cap.geometry.computeVertexNormals(); }
  const out = { p: [], c: [], u: [], i: [] }, short = id === 'aerin'; let n = 0;
  // from the nape up, so that upper layers lie over lower ones: [from, to, count, width, lift, sweep, half range]
  for (const [p0, p1, count, width, lift, sweep, reach] of short ? [[1.20, 2.18, 11, .050, .030, .10, 1.75], [.92, 1.86, 12, .054, .045, .16, 1.80], [.60, 1.52, 13, .056, .060, .22, 2.02], [.30, 1.18, 11, .056, .074, .30, 2.6], [.04, .86, 8, .054, .086, .46, 3.14]] : [[1.15, 1.95, 13, .052, .006, .04, 1.75], [.75, 1.62, 14, .056, .010, .06, 1.95], [.36, 1.28, 13, .058, .013, .06, 2.4], [.06, .95, 10, .056, .016, .05, 3.14]])
    for (let k = 0; k < count; k++, n++) { const j = hash(n * 1.7 + 3) - .5, turn = ((k + .5) / count * 2 - 1) * reach + j * .22, s = (hash(n + 40) > .28 ? 1 : -1) * sweep * (.5 + hash(n + 70)), e = p1 + j * .26, m = lift * (.55 + hash(n + 90) * .9), layer = (1.2 - Math.min(1.2, p0)) * .012; strand(out, [[p0, turn, layer], [p0 + (e - p0) * .42, turn + s * .35, layer + .016 + m * .10], [p0 + (e - p0) * .76, turn + s * .8, layer + .013 + m * .45], [e, turn + s * 1.35, layer + m]], width * (.85 + hash(n + 20) * .3), tones, n); }
  if (short) for (let k = 0; k < 7; k++, n++) { const turn = hash(k * 5.3) * 6.28, p0 = .15 + hash(k * 2.1) * .7; strand(out, [[p0, turn, .012], [p0 + .28, turn + .2, .040], [p0 + .50, turn + .5, .078], [p0 + .60, turn + .8, .118]], .024, tones, n); }
  { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(out.p, 3)); g.setAttribute('aTint', new T.Float32BufferAttribute(out.c, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(out.u, 2)); g.setIndex(out.i); g.computeVertexNormals(); part(head, g, colorMaterial(0xffffff)); }
  for (let i = 0; i < 7; i++) { const x = (i - 3) * .033; hairBlade(head, [[x * .5, .150, -.075], [x * .85, .120, -.142], [x * 1.05, .078, -.158], [x * 1.1 + (i % 2 ? .012 : -.014), .040 + Math.abs(i - 3) * .008, -.146]], .031, c); }
  for (const side of [-1, 1]) hairBlade(head, [[side * .115, .12, -.04], [side * .172, .035, -.07], [side * .165, -.07, -.08], [side * .145, id === 'aerin' ? -.13 : -.27, -.05]], .034, c);
  const roots = [];
  if (short) for (let i = 0; i < 11; i++) { const a = (i / 10 - .5) * 3.0, up = i % 2, p0 = up ? 1.0 : 1.42, l = [Math.sin(a) * .62, up ? -.35 : -.72, Math.cos(a) * .62 + .15], m = Math.hypot(...l); roots.push({ at: [Math.sin(a) * Math.sin(p0) * .158, Math.cos(p0) * .186 + .008, Math.cos(a) * Math.sin(p0) * .154], dir: l.map((x) => x / m), len: .155 + hash(i + 3) * .05, width: .036 }); }
  if (id === 'lyra') { for (let i = 0; i < 17; i++) { const t = i / 16 - .5, a = t * 2.9, layer = i % 2; roots.push({ at: [Math.sin(a) * (.140 - layer * .02), .055 - Math.abs(t) * .10 + layer * .05, Math.cos(a) * .135], dir: [Math.sin(a) * .22, -.93, .28], len: .98 - Math.abs(t) * .32 + hash(i) * .12, width: .054 }); } }
  if (id === 'faye') for (const side of [-1, 1]) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, d = [side * .62 + Math.cos(a) * .22, -.52 + Math.sin(a) * .18, .50 + Math.sin(a * 2) * .12], l = Math.hypot(...d); roots.push({ at: [side * .150 + Math.cos(a) * .018, .085 + Math.sin(a) * .018, .075], dir: d.map((x) => x / l), len: .66 + hash(i + side) * .14, width: .046 }); }
  if (id !== 'aerin') for (const side of [-1, 1]) {                       // ribbons
    const x = side * (id === 'faye' ? .155 : .148), y = id === 'faye' ? .09 : .03, z = id === 'faye' ? .07 : .06, tone = id === 'faye' ? 0xd8483e : 0x3f9c8e;
    for (const s of [-1, 1]) { ribbon(head, tone, [[x, y, z], [x + side * .035, y + .055 * s + .02, z + .045], [x + side * .05, y + .085 * s, z + .075]], .046, .007); ribbon(head, tone, [[x, y, z], [x + side * .05, y - .05, z + .08 + s * .02], [x + side * .06, y - .19, z + .14 + s * .035]], .022, .004); } oval(head, tone, x + side * .008, y, z + .01, .018, .020, .018, 10);
  }
  const flowing = colorMaterial(0xffffff).clone(); flowing.userData = { illustrated: true, ink: false }; flowing.vertexShader = flowing.vertexShader.replace('vView=-p.xyz;', 'vView=-p.xyz;p.xyz*=1.-.075/length(p.xyz);'); return new Hair(roots, c, flowing, id === 'lyra' ? 8 : id === 'aerin' ? 5 : 7);
}
function hood(body, config) {
  const p = [], tint = [], uv = [], idx = [], A = 26, V = 10, cloth = new T.Color(config.cloth), inner = new T.Color(config.lining), c = new T.Color();
  for (let j = 0; j <= V; j++) for (let i = 0; i <= A; i++) { const v = j / V, a = (i / A - .5) * 3.5, back = Math.pow(Math.max(0, Math.cos(a * .82)), 1.3), puff = Math.sin(Math.PI * Math.pow(v, .72)), fold = Math.sin(a * 7 + v * 2) * .007 * puff; p.push(Math.sin(a) * (.112 + .092 * puff + .040 * v + fold), 1.752 - .030 * Math.cos(a) - v * (.075 + .170 * back), Math.cos(a) * (.096 + .088 * puff * (.35 + .65 * back) + .030 * v + fold) + .012); const dip = .72 + .28 * puff + .10 * Math.sin(a * 7 + v * 2 + 1.2); c.copy(j < 2 ? inner : cloth).multiplyScalar(j < 2 ? 1.25 : dip); tint.push(c.r, c.g, c.b); uv.push(i / A, v); if (j < V && i < A) { const k = j * (A + 1) + i; idx.push(k, k + A + 1, k + 1, k + 1, k + A + 1, k + A + 2); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aTint', new T.Float32BufferAttribute(tint, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); part(body, g, colorMaterial(0xffffff)); const rim = []; for (let i = 0; i <= 12; i++) { const a = (i / 12 - .5) * 3.5; rim.push([Math.sin(a) * .116, 1.756 - .030 * Math.cos(a), Math.cos(a) * .100 + .012]); } curve(body, config.trim2 || 0xc8a461, rim, .0062, 30);
}
/** Cloak paint: woven cloth, a braided hem and a wind emblem. The mask carries the lines that light up with the flow. */
function capePaint(config) {
  const S = 768, line = (g, mask) => {
    g.lineCap = g.lineJoin = 'round'; const col = mask ? '#fff' : config.trim, stroke = (w) => { if (!mask) { g.strokeStyle = 'rgba(20,26,30,.35)'; g.lineWidth = w + 3; g.stroke(); } g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
    for (const [m, w] of [[14, 6], [62, 3.4]]) { g.beginPath(); g.moveTo(m, 0); g.lineTo(m, S - m); g.lineTo(S - m, S - m); g.lineTo(S - m, 0); stroke(w); }
    const braid = (x0, y0, x1, y1) => { const n = Math.round(Math.hypot(x1 - x0, y1 - y0) / 6), a = Math.atan2(y1 - y0, x1 - x0); for (const ph of [0, Math.PI]) { g.beginPath(); for (let i = 0; i <= n; i++) { const t = i / n, o = Math.sin(t * n * .33 + ph) * 13, x = x0 + (x1 - x0) * t - Math.sin(a) * o, y = y0 + (y1 - y0) * t + Math.cos(a) * o; i ? g.lineTo(x, y) : g.moveTo(x, y); } stroke(3); } };
    braid(38, S - 38, S - 38, S - 38); braid(38, 0, 38, S - 38); braid(S - 38, 0, S - 38, S - 38);
    g.save(); g.translate(S / 2, S * .56); for (const s of [-1, 1]) { g.save(); g.scale(s, 1); for (const k of [1, .72, .46]) { g.beginPath(); g.moveTo(6, 70 * k); g.bezierCurveTo(90 * k, 60 * k, 176 * k, -8, 190 * k, -110 * k); g.bezierCurveTo(130 * k, -92 * k, 60 * k, -60 * k, 20 * k, 0); stroke(5); } g.beginPath(); g.moveTo(10, 96); g.bezierCurveTo(70, 130, 120, 110, 116, 74); g.bezierCurveTo(108, 50, 76, 62, 86, 84); stroke(4.4); g.restore(); }
    g.beginPath(); g.moveTo(0, -128); g.bezierCurveTo(-38, -60, -34, -10, 0, 26); g.bezierCurveTo(34, -10, 38, -60, 0, -128); stroke(5.4); g.beginPath(); g.moveTo(0, -84); g.lineTo(0, 118); stroke(4); g.restore();
  };
  const map = canvasMap(S, S, (g) => {
    const top = new T.Color(config.cloth).multiplyScalar(.74), low = new T.Color(config.cloth).lerp(new T.Color(0xffffff), .10), grad = g.createLinearGradient(0, 0, 0, S); grad.addColorStop(0, hex(top)); grad.addColorStop(.45, hex(config.cloth)); grad.addColorStop(1, hex(low)); g.fillStyle = grad; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 90; i++) { g.strokeStyle = i % 2 ? 'rgba(255,255,240,.05)' : 'rgba(10,20,30,.06)'; g.lineWidth = 2 + hash(i) * 14; const x = hash(i + 7) * S; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + hash(i + 2) * 40 - 20, S * .3, x + hash(i + 3) * 70 - 35, S * .7, x + hash(i + 4) * 90 - 45, S); g.stroke(); } line(g, false);
  });
  const mask = canvasMap(S / 2, S / 2, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.scale(.5, .5); line(g, true); }); return { map, mask };
}
function capeMaterial(config) {
  const { map, mask } = capePaint(config); const m = painted({
    uniforms: { uMap: { value: map }, uMask: { value: mask }, uLining: { value: new T.Color(config.lining) }, uTrim: { value: new T.Color(config.trim) } }, side: T.DoubleSide,
    vertexShader: 'varying vec2 vUv;varying vec3 vN,vWorld,vView;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;vView=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `uniform sampler2D uMap,uMask;uniform vec3 uLining,uTrim;varying vec2 vUv;varying vec3 vN,vWorld,vView;${PAINT}${NOISE}
    void main(){vec3 n=normalize(vN);bool outside=dot(n,vView)>0.;if(!outside)n=-n;bool cloth=gl_FrontFacing;vec3 c=texture2D(uMap,vUv).rgb;vec3 base=mix(uLining,c,cloth?1.:0.);vec3 col=daylight(base,n,vView);float through=pow(max(0.,dot(-vView,uSun)),2.)*.3;col+=base*through;
    float line=texture2D(uMask,vUv).r*(cloth?1.:.25);float run=.75+.25*sin(uTime*5.-vUv.y*16.);col+=uTrim*line*(.10+1.15*uFlow*uFlow*run);gl_FragColor=vec4(col,1.);${OUT}}`,
  }); m.userData.dispose = () => { map.dispose(); mask.dispose(); }; return m;
}
function hand(parent, skin, leather, side) { oval(parent, leather, 0, -.253, 0, .031, .042, .026, 14); for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .014, len = .039 - (i === 0 || i === 3 ? .006 : 0); curve(parent, skin, [[x, -.269, -.012], [x, -.291, -.016], [x, -.269 - len, -.008]], .0085, 5); } curve(parent, skin, [[side * .027, -.244, -.01], [side * .041, -.263, -.019], [side * .034, -.285, -.024]], .010, 6); }

export class Traveler {
  constructor(id = 'aerin', cloak = 0) {
    const own = TRAVELERS.find((c) => c.id === id) || TRAVELERS[0], woven = CLOAKS[cloak]; this.cloak = cloak; const config = this.config = cloak && woven ? { ...own, cloth: woven.cloth, lining: woven.lining, trim: woven.trim } : own, girl = config.gender === 'girl', { skin } = config, leather = 0x674535, root = this.root = new T.Group(), body = this.body = new T.Group(); root.add(body);
    const shirt = rings(body, [[.96, .172, .108], [1.10, .148, .104], [1.22, .142, .106], [1.40, .164, .113], [1.57, .183, .11], [1.65, .197, .083], [1.69, .094, .064]], paintedMaterial(fabricPaint(config.id, ivory, 'shirt')), 28); shirt.name = 'shirt';
    rings(body, [[1.69, .047, .046], [1.805, .043, .043]], skin, 16); rings(body, [[1.685, .069, .064], [1.77, .062, .052]], ivory, 18); rings(body, [[1.684, .071, .066], [1.70, .069, .064]], gold, 18);
    const { head, face } = makeHead(body, config); this.head = head; this.face = face; this.hair = makeHair(head, config);
    // shoulder yoke, a hood that rests on the back and the clasp with its chain
    const yoke = rings(body, [[1.575, .236, .150], [1.625, .236, .152], [1.675, .202, .138], [1.715, .130, .108], [1.735, .098, .090]], config.cloth, 30); { const p = yoke.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), front = clamp(-z / .15); p.setY(i, y - .052 * front * (1 - Math.abs(x) / .24) * clamp((1.74 - y) / .12) + Math.abs(x) * .10 * front); p.setZ(i, z * (1 + .05 * Math.sin(Math.atan2(x, z) * 9))); } p.needsUpdate = true; yoke.geometry.computeVertexNormals(); }
    hood(body, config); for (const side of [-1, 1]) { oval(body, 0xc8a461, side * .066, 1.612, -.150, .020, .022, .011, 12); oval(body, 0xf4e2ab, side * .066, 1.612, -.160, .009, .010, .006, 10); } curve(body, 0xc8a461, [[-.062, 1.606, -.160], [-.02, 1.580, -.168], [.02, 1.580, -.168], [.062, 1.606, -.160]], .0052, 14);
    const hem = config.id === 'lyra' ? .60 : config.id === 'faye' ? .83 : .86, lower = rings(body, [[hem, .235, config.id === 'lyra' ? .18 : .150], [hem + .05, .238, .152], [1.01, .18, .115], [1.12, .147, .104]], paintedMaterial(fabricPaint(config.id, ivory, 'skirt')), 28); lower.name = 'tunic'; { const p = lower.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), a = Math.atan2(x, p.getZ(i)), t = clamp((1.12 - y) / (1.12 - hem)); if (girl) p.setY(i, y + t * t * .018 * Math.cos(a * 6)); p.setX(i, x * (1 + Math.sin(a * 6) * .025 * t)); } p.needsUpdate = true; lower.geometry.computeVertexNormals(); } this.tunic = lower;
    if (girl) rings(body, [[hem - .020, .240, .165], [hem - .006, .247, .170], [hem + .010, .243, .166]], config.cloth, 26);
    rings(body, [[1.085, .154, .116], [1.15, .154, .116]], 0x614432, 24).name = 'belt'; oval(body, 0x674535, .19, 1.056, -.005, .051, .067, .04, 16);
    this.legs = []; this.knees = []; this.ankles = []; this.arms = []; this.elbows = []; this.wrists = [new T.Object3D(), new T.Object3D()];
    for (const side of [-1, 1]) {
      const leg = new T.Group(); leg.position.set(side * .084, .97, 0); body.add(leg); rings(leg, [[-.418, .040, .046], [-.35, .047, .054], [-.14, .060, .059], [.025, .062, .060]], config.legs, 18);
      const knee = new T.Group(); knee.position.y = -.41; leg.add(knee); oval(knee, config.legs, 0, 0, 0, .042, .047, .044, 14); rings(knee, [[-.44, .034, .038], [-.25, .048, .048], [-.07, .044, .046], [.015, .040, .044]], config.legs, 16); rings(knee, [[-.446, .042, .044], [-.33, .049, .048], [-.22, .061, .056], [-.13, .064, .058]], leather, 18); rings(knee, [[-.15, .067, .061], [-.125, .067, .061]], gold, 18);
      const ankle = new T.Group(); ankle.position.y = -.444; knee.add(ankle); oval(ankle, leather, 0, -.025, -.035, .060, .057, .126, 20); oval(ankle, 0x3c3730, 0, -.069, -.035, .063, .015, .130, 18); this.legs.push(leg); this.knees.push(knee); this.ankles.push(ankle);
      const arm = new T.Group(); arm.position.set(side * .198, 1.63, 0); body.add(arm); rings(arm, [[-.275, .041, .045], [-.25, .055, .057], [-.22, .052, .053], [-.06, .064, .060], [.015, .054, .051]], ivory, 18); rings(arm, [[-.275, .046, .049], [-.250, .059, .061], [-.232, .056, .059]], config.cloth, 18);
      const elbow = new T.Group(); elbow.position.y = -.275; arm.add(elbow); oval(elbow, skin, 0, 0, 0, .036, .040, .037, 14); rings(elbow, [[-.238, .027, .030], [-.18, .032, .034], [-.055, .040, .038], [.012, .036, .037]], skin, 16); rings(elbow, [[-.247, .033, .036], [-.18, .040, .043], [-.08, .046, .045]], leather, 18); rings(elbow, [[-.092, .049, .048], [-.074, .049, .048]], gold, 16); hand(elbow, skin, leather, side); this.wrists[side < 0 ? 0 : 1].position.set(0, -.24, 0); elbow.add(this.wrists[side < 0 ? 0 : 1]); this.arms.push(arm); this.elbows.push(elbow);
    }
    batchStatic(body); outline(body);
    this.cape = new Cape(capeMaterial(config), config.cape); root.add(this.cape.mesh); if (this.hair) root.add(this.hair.mesh);
    this.w = { run: 1, idle: 0, leap: 0, fall: 0, glide: 0, ride: 0, hit: 0, cheer: 0, tumble: 0 }; this.pose = new Float32Array(22); this.tmp = new Float32Array(22); this.air = new T.Vector3(); this.phase = 0; this.vx = 0; this.lean = 0; this.squash = 0; this.hands = [new T.Vector3(), new T.Vector3()]; this.m = new T.Matrix4(); this.h = new T.Matrix4(); this.turn = 0;
  }
  // Pose slots: 0 pitch 1 yaw 2 height 3-5 head | per leg: swing, spread, knee, ankle (6-9, 10-13) | per arm: swing, spread, elbow (14-16, 17-19) | 20-21 arm twist
  static POSES = {
    run(o, p, { k }) { o[0] = -.15 - .10 * k; o[1] = Math.sin(p) * .13; let reach = 0; for (let i = 0; i < 2; i++) { const q = p + i * Math.PI, a = Math.sin(q) * (.62 + .30 * k) + .10, b = -(.18 + Math.max(0, Math.cos(q)) * (1.15 + .35 * k)), j = 6 + i * 4; o[j] = a; o[j + 1] = 0; o[j + 2] = b; o[j + 3] = -(a + b) * .55; reach = Math.max(reach, .41 * Math.cos(a) + .51 * Math.cos(a + b)); const m = 14 + i * 3; o[m] = -Math.sin(q) * (.72 + .3 * k) + .06; o[m + 1] = .17; o[m + 2] = 1.32 + .25 * Math.sin(q); } o[2] = reach - .92 + .055 * k * Math.abs(Math.cos(p)); o[3] = .13 + .08 * k; o[4] = -o[1] * .7; },
    idle(o, p, { time }) { o[0] = .01; o[2] = Math.sin(time * 1.7) * .005; o[7] = o[11] = .04; o[8] = o[12] = -.04; o[14] = .10 + Math.sin(time * .8) * .03; o[17] = -.05; o[15] = o[18] = .12; o[16] = .28; o[19] = .22; o[4] = Math.sin(time * .43) * .10; o[3] = .02; },
    leap(o) { o[0] = -.10; o[2] = .02; o[6] = 1.15; o[8] = -1.35; o[9] = -.1; o[10] = -.62; o[12] = -.62; o[13] = -.5; o[14] = -.55; o[15] = .95; o[16] = .35; o[17] = .85; o[18] = 1.05; o[19] = .35; o[3] = .16; },
    fall(o, p, { time }) { o[0] = -.05; o[6] = .55; o[8] = -.75; o[10] = -.15; o[12] = -.55; o[15] = 1.55 + Math.sin(time * 9) * .06; o[18] = 1.55 - Math.sin(time * 9) * .06; o[14] = -.2; o[17] = -.2; o[16] = o[19] = .15; o[3] = -.05; },
    glide(o, p, { time }) { o[0] = -.66; o[2] = .05; o[6] = -.30 + Math.sin(time * 2.6) * .07; o[8] = -.28; o[10] = -.44 - Math.sin(time * 2.6) * .07; o[12] = -.18; o[9] = o[13] = -.55; o[14] = .10; o[17] = .10; o[15] = o[18] = 1.46 + Math.sin(time * 3.1) * .04; o[16] = o[19] = .06; o[3] = .52; },
    ride(o, p, { dir, time }) { const s = dir > 0 ? 0 : 1, f = 6 + s * 4, b = 6 + (1 - s) * 4; o[0] = -.12; o[1] = dir * -.42; o[2] = -.105 + Math.sin(time * 7) * .006; o[f] = .62; o[f + 1] = .16; o[f + 2] = -.92; o[f + 3] = .28; o[b] = -.34; o[b + 1] = .20; o[b + 2] = -.62; o[b + 3] = .60; o[14 + s * 3] = .25; o[15 + s * 3] = 1.05; o[16 + s * 3] = .22; o[14 + (1 - s) * 3] = -.32; o[15 + (1 - s) * 3] = 1.72; o[16 + (1 - s) * 3] = .30; o[3] = .08; o[4] = dir * .36; },
    hit(o, p, { time }) { o[0] = .16; o[2] = -.05; o[6] = .55; o[8] = -.8; o[10] = -.2; o[12] = -.7; for (const m of [14, 17]) { o[m] = Math.sin(time * 24 + m) * .5; o[m + 1] = 1.25 + Math.cos(time * 21 + m) * .3; o[m + 2] = .7; } o[3] = -.2; },
    cheer(o, p, { time }) { o[0] = .05; o[2] = Math.abs(Math.sin(time * 4.4)) * .06; o[7] = o[11] = .07; o[8] = o[12] = -.12; o[17] = .28; o[18] = 2.72; o[19] = .12; o[14] = -.1; o[15] = .42; o[16] = 1.5; o[3] = -.26; },
    tumble(o, p, { time }) { o[0] = -.2; o[6] = .7 + Math.sin(time * 11) * .3; o[8] = -1; o[10] = -.1 - Math.sin(time * 11) * .3; o[12] = -1; o[14] = o[17] = -.3; o[15] = 2.3 + Math.sin(time * 13) * .25; o[18] = 2.3 - Math.sin(time * 13) * .25; o[16] = o[19] = .4; o[3] = -.3; },
  };
  /** state: {mode weights target, speed, vx, vy, lean, wind, flow, time, stride} */
  update(dt, st) {
    const W = this.w, target = st.want; for (const k in W) W[k] = approach(W[k], target[k] || 0, k === 'glide' ? 9 : k === 'ride' ? 10 : 15, dt); let sum = 0; for (const k in W) sum += W[k];
    this.phase = st.stride; const o = this.pose, t = this.tmp; o.fill(0); const info = { k: clamp((st.speed - 5) / 7), time: st.time, dir: st.wind ? Math.sign(st.wind) : this.dir || 1 }; if (st.wind) this.dir = info.dir;
    for (const k in W) { const w = W[k] / (sum || 1); if (w < .004) continue; t.fill(0); Traveler.POSES[k](t, this.phase, info); for (let i = 0; i < 22; i++) o[i] += t[i] * w; }
    this.squash = approach(this.squash, 0, 11, dt); this.lean = st.lean; const b = this.body, sq = this.squash; b.rotation.set(o[0], o[1], -st.lean * (1 - .25 * W.glide), 'ZYX'); b.position.y = o[2] - Math.max(0, sq) * .14; b.scale.set(1 + sq * .07, 1 - sq * .09, 1 + sq * .07); this.head.rotation.set(o[3], o[4], st.lean * .35 + o[5]);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, l = 6 + i * 4, a = 14 + i * 3; this.legs[i].rotation.set(o[l] + Math.max(0, sq) * .5, 0, s * o[l + 1]); this.knees[i].rotation.x = o[l + 2] - Math.max(0, sq) * 1.0; this.ankles[i].rotation.x = o[l + 3] + Math.max(0, sq) * .5; const balance = clamp(-s * st.lean * 1.1, -.35, .75) * (1 - W.glide); this.arms[i].rotation.set(o[a], 0, s * (o[a + 1] + Math.max(0, balance) * (W.run + W.leap + W.idle))); this.elbows[i].rotation.set(o[a + 2], 0, 0); }
    const blink = (st.time % 4.3) > 4.16 ? 1 : 0; if (this.face.material.uniforms) this.face.material.uniforms.uBlink.value = blink;
    // the air that the cloth feels
    this.body.updateMatrix(); this.m.copy(this.body.matrix); this.head.updateMatrix(); this.h.multiplyMatrices(this.m, this.head.matrix); this.air.set(clamp((st.wind || 0) * 1.1 - st.vx * 1.3, -12, 12), clamp(-st.vy * .85, -7, 9), Math.max(st.calm ? 1 : 1.6, st.speed * .98));
    this.root.updateMatrixWorld(true); const inv = (this.inv ||= new T.Matrix4()).copy(this.root.matrixWorld).invert(); this.wrists.forEach((w, i) => w.getWorldPosition(this.hands[i]).applyMatrix4(inv));
    this.cape.soft.passes = st.light ? 2 : 3; if (this.hair) this.hair.soft.passes = st.light ? 1 : 3;
    this.cape.update(dt, st.time, this.m, this.air, W.glide, this.hands); this.hair?.update(dt, st.time, this.h, this.air, W.glide);
  }
  dispose() { this.cape.mesh.material.userData.dispose(); this.cape.mesh.material.dispose(); this.cape.geometry.dispose(); this.hair?.geometry.dispose(); this.hair?.mesh.material.dispose(); this.root.remove(this.cape.mesh); if (this.hair) this.root.remove(this.hair.mesh); disposeIllustrated(this.root); this.root.removeFromParent(); }
}
void G;
