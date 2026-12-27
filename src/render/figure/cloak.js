import * as T from '../../../vendor/three.module.js';
import { NOISE, OUT, PAINT, painted, canvasMap } from '../paint.js';
import { hash } from '../../core/math.js';
const hex = (c) => '#' + new T.Color(c).getHexString();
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
const VERTEX = 'uniform float uNear;varying vec2 vUv;varying vec3 vN,vWorld,vView;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;vView=normalize(cameraPosition-w.xyz);vec4 p=viewMatrix*w;p.xyz*=1.-uNear*smoothstep(.1,.7,dot(vView,normalize(mat3(modelMatrix)*vec3(0.,0.,1.))))/length(p.xyz);gl_Position=projectionMatrix*p;}';
/** The same cloth without paint. */
export const bareCape = () => painted({ uniforms: { uNear: { value: 0 } }, side: T.DoubleSide, vertexShader: VERTEX, fragmentShader: 'void main(){gl_FragColor=vec4(1.);}' });
export function capeMaterial(config) {
  const { map, mask } = capePaint(config); const m = painted({
    uniforms: { uMap: { value: map }, uMask: { value: mask }, uLining: { value: new T.Color(config.lining) }, uTrim: { value: new T.Color(config.trim) }, uNear: { value: 0 } }, side: T.DoubleSide,
    vertexShader: VERTEX,
    fragmentShader: `uniform sampler2D uMap,uMask;uniform vec3 uLining,uTrim;varying vec2 vUv;varying vec3 vN,vWorld,vView;${PAINT}${NOISE}
    void main(){vec3 n=normalize(vN);bool outside=dot(n,vView)>0.;if(!outside)n=-n;bool cloth=gl_FrontFacing;vec3 c=texture2D(uMap,vUv).rgb;vec3 base=mix(uLining,c,cloth?1.:0.);vec3 col=daylight(base,n,vView);float through=pow(max(0.,dot(-vView,uSun)),2.)*.3;col+=base*through;
    float line=texture2D(uMask,vUv).r*(cloth?1.:.25);float run=.75+.25*sin(uTime*5.-vUv.y*16.);col+=uTrim*line*(.10+1.15*uFlow*uFlow*run);gl_FragColor=vec4(col,1.);${OUT}}`,
  }); m.userData.dispose = () => { map.dispose(); mask.dispose(); }; return m;
}
