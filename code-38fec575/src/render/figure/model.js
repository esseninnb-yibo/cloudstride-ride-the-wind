import * as T from '../../../vendor/three.module.js';
import { OUT, PAINT, painted } from '../paint.js';
import { Tail } from './soft.js';
import { approach, clamp, lerp } from '../../core/math.js';
// The sculpted travelers. tools/figure/build.py makes their files: one mesh on 23 bones, and for every limb "no rotation" means hanging straight down.

const kept = new Map(), loader = new T.TextureLoader(), CROWN = .175;
/** Resolves with the builder of a body. Without its files the traveler drawn by code steps in, and the next call tries again. */
export function figure(id) {
  if (!kept.has(id)) kept.set(id, read(id).then((file) => (t, config) => sculpt(t, config, file)).catch(() => { kept.delete(id); return import('./drawn.js').then((m) => m.build); })); return kept.get(id);
}
async function read(id) {
  const at = `./assets/figures/${id}`, [file, map] = await Promise.all([fetch(at + '.fig').then(unpack), loader.loadAsync(at + '.webp')]); map.colorSpace = T.SRGBColorSpace; map.flipY = false; map.anisotropy = 4; return { ...file, map };
}
export async function unpack(answer) {
  if (!answer.ok) throw new Error(`${answer.status} ${answer.url}`); const data = await new Response(answer.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), bytes = new Uint8Array(data), n = new DataView(data).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + n))), { count, low, size } = info; let at = 4 + n;
  // Columns of differences to the vertex before; the wide ones keep their low and high bytes apart. That packs well.
  const wide = (columns, rows) => { const all = columns * rows, out = new Uint16Array(all); for (let c = 0, i = 0; c < columns; c++) for (let r = 0, sum = 0; r < rows; r++, i++) out[i] = sum = (sum + bytes[at + i] + (bytes[at + all + i] << 8)) & 65535; at += all * 2; return out; };
  const narrow = (columns, rows) => { const out = new Uint8Array(columns * rows); for (let c = 0, i = 0; c < columns; c++) for (let r = 0, sum = 0; r < rows; r++, i++) out[i] = sum = (sum + bytes[at + i]) & 255; at += out.length; return out; };
  const a = wide(5, count), b = narrow(14, count), g = new T.BufferGeometry(), put = (name, array, items, normal, fill) => { for (let r = 0; r < count; r++) for (let c = 0; c < items; c++) array[r * items + c] = fill(c, r); g.setAttribute(name, new T.BufferAttribute(array, items, normal)); };
  put('position', new Float32Array(count * 3), 3, false, (c, r) => low[c] + a[c * count + r] / 65535 * size[c]); put('uv', new Float32Array(count * 2), 2, false, (c, r) => a[(3 + c) * count + r] / 65535); put('normal', new Float32Array(count * 3), 3, false, (c, r) => (b[c * count + r] << 24 >> 24) / 127);
  put('aWear', new Uint8Array(count * 4), 4, true, (c, r) => (c < 3 ? b[(3 + c) * count + r] : 0)); put('skinIndex', new Uint8Array(count * 4), 4, false, (c, r) => b[(6 + c) * count + r]); put('skinWeight', new Uint8Array(count * 4), 4, true, (c, r) => b[(10 + c) * count + r]); g.setIndex(new T.BufferAttribute(wide(1, info.index), 1)); return { info, geometry: g };
}

// The bright sky ahead lights the front of a traveler, so that a face is never grey.
const AHEAD = 'varying vec3 vAhead;vec3 ahead(vec3 lit,vec3 base,vec3 n,float k){return mix(lit,base*mix(uShade,uLit,.90),k*smoothstep(-.10,.60,dot(n,vAhead)));}', FORWARD = 'vAhead=normalize(mat3(modelMatrix)*vec3(0.,0.,-1.));';
/** Painted light on the skin and clothes. aWear: how loosely a point hangs in the air, how much of it is cloth that a cloak may dye, and the back of the mantle, which is drawn a little nearer so that the long cloak comes out from under it. */
function material(info, map, config) {
  return painted({
    uniforms: { uMap: { value: map }, uKey: { value: new T.Vector3(...info.key) }, uMean: { value: info.lum }, uDye: { value: new T.Color(config.cloth) }, uDyed: { value: config.dyed ? 1 : 0 }, uTrim: { value: new T.Color(config.trim) }, uBlow: { value: 0 } }, side: T.DoubleSide,
    vertexShader: `#include <common>
    #include <skinning_pars_vertex>
    attribute vec4 aWear;uniform float uBlow,uTime;varying vec2 vUv;varying float vCloth,vHead;varying vec3 vN,vView,vAhead;
    void main(){vUv=uv;vCloth=aWear.y;vHead=smoothstep(1.64,1.74,position.y);${FORWARD}
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    vec3 transformed=position;
    #include <skinning_vertex>
    float loose=aWear.x*aWear.x,wave=sin(uTime*9.3+position.x*11.+position.y*8.)+.6*sin(uTime*14.9-position.x*17.+position.z*9.);
    transformed+=loose*uBlow*(objectNormal*wave*.011+vec3(0.,.006*wave,.012+.008*wave));
    vN=normalize(mat3(modelMatrix)*objectNormal);vec4 w=modelMatrix*vec4(transformed,1.);vView=normalize(cameraPosition-w.xyz);vec4 p=viewMatrix*w;p.xyz*=1.-mix(.08,.155,smoothstep(.1,.7,dot(vView,-vAhead)))*aWear.z/length(p.xyz);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform sampler2D uMap;uniform vec3 uKey,uDye,uTrim;uniform float uMean,uDyed;varying vec2 vUv;varying float vCloth,vHead;varying vec3 vN,vView;${PAINT}${AHEAD}
    void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 base=texture2D(uMap,vUv).rgb;float l=dot(base,vec3(.3,.59,.11)),near=1.-smoothstep(.09,.20,distance(base/(base.r+base.g+base.b+1e-4),uKey)),cloth=smoothstep(.15,.6,vCloth);
    base=mix(base,uDye*min(l/uMean,1.6),near*cloth*uDyed);vec3 col=ahead(daylight(base,n,vView),base,n,mix(.45,.78,vHead));col+=uTrim*(1.-near)*cloth*smoothstep(.25,.6,l)*uFlow*uFlow*(.35+.12*sin(uTime*5.-vUv.y*40.));gl_FragColor=vec4(col,1.);${OUT}}`,
  });
}
/** The moving hair, nearer to the eye than it is when seen from behind, so that it lies on the cloak and not under it. */
const strands = () => painted({ side: T.DoubleSide,
  vertexShader: 'attribute vec3 aTint;varying vec3 vTint,vN,vView,vAhead;void main(){vTint=aTint;' + FORWARD + 'vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vView=normalize(cameraPosition-w.xyz);vec4 p=viewMatrix*w;float behind=smoothstep(.1,.8,dot(vView,normalize(mat3(modelMatrix)*vec3(0.,0.,1.))));p.xyz*=1.-mix(.04,.36,behind)/length(p.xyz);gl_Position=projectionMatrix*p;}',
  fragmentShader: `varying vec3 vTint,vN,vView;${PAINT}${AHEAD}void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;gl_FragColor=vec4(ahead(daylight(vTint,n,vView),vTint,n,.6),1.);${OUT}}` });
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
/** Where the sculpted hair is tied, the moving hair begins: a tail from Lyra's knot, one from each of Faye's buns. */
const TIED = {
  lyra: ([[x, y, z]]) => [{ at: [x, y - .025, z - .030], dir: unit([0, -.86, .50]), len: .92, girth: .052, width: .027, locks: 24 }],
  faye: (ties) => ties.map(([x, y, z]) => ({ at: [x * .97, y - .035, z + .005], dir: unit([Math.sign(x) * .34, -.80, .48]), len: .64, girth: .042, width: .024, locks: 15 })),
};
const CUT = { aerin: { length: .92, bottom: 1.30 }, lyra: { length: .82, bottom: 1.32 }, faye: { length: .64, bottom: 1.12 } };

function sculpt(t, config, { info, geometry, map }) {
  const { body, root } = t, bones = info.bones.map(({ name, at }) => { const b = new T.Bone(); b.name = name; b.position.fromArray(at); return b; }), j = Object.fromEntries(bones.map((b) => [b.name, b])), pair = (name) => [j[name + 0], j[name + 1]]; info.bones.forEach(({ parent }, i) => (parent < 0 ? body : bones[parent]).add(bones[i])); if (!config.dyed) config.cloth = info.cloth;
  const skeleton = new T.Skeleton(bones, info.bones.map((b) => new T.Matrix4().fromArray(b.inverse))), skin = material(info, map, config), mesh = new T.SkinnedMesh(geometry, skin); mesh.frustumCulled = false; root.add(mesh); mesh.bind(skeleton, new T.Matrix4());
  t.legs = pair('leg'); t.knees = pair('knee'); t.ankles = pair('ankle'); t.arms = pair('arm'); t.elbows = pair('elbow'); t.wrists = pair('hand'); t.head = j.head; t.skull = new T.Object3D(); t.skull.position.y = CROWN; j.head.add(t.skull); t.thigh = j.knee0.position.length(); t.shin = j.pelvis.position.y - t.thigh;
  const ties = TIED[config.id]?.(info.ties.map(([x, y, z]) => [x, y - CROWN, z])); t.hair = ties ? new Tail(ties, info.hair, strands()) : null;
  const pins = info.pins, cut = CUT[config.id]; let top = 0; for (let i = 1; i < pins.length; i++) top += Math.hypot(pins[i][1] - pins[i - 1][1], pins[i][2] - pins[i - 1][2], pins[i][3] - pins[i - 1][3]);
  const seat = (out) => pins.forEach(([v, x, y, z], i) => mesh.applyBoneTransform(v, out[i].set(x, y, z))), clavicles = pair('clavicle'), front = pair('front'), behind = pair('behind'), rest = j.pelvis.position.clone();
  return {
    cape: { ...cut, top, limbs: [0, 1].flatMap((i) => [[t.arms[i], t.elbows[i], info.sleeves[0]], [t.elbows[i], t.wrists[i], info.sleeves[1]]]), relief: info.relief, from: pins[8][2], seat, grip: Math.round(.52 / cut.length * 12) },
    move(o, st, W, sq, dt, phase) {
      const crouch = Math.max(0, sq), run = W.run, lean = st.lean, twist = o[1] * run, beat = Math.cos(phase) * run, gale = clamp(st.speed / 12) * (st.calm ? .25 : 1), wide = W.glide + W.soar, arch = W.glide * .30 + W.soar * .42 + W.dive * .16 + W.fall * .10 + W.cheer * .10 - W.ride * .16 - W.leap * .10 - crouch * .25 + Math.sin(st.time * 1.7) * .012;
      body.rotation.set(o[0], o[1], -lean * (1 - .25 * W.glide + .3 * (W.soar + W.dive)), 'ZYX'); body.position.y = o[2] - crouch * .16; body.position.z = o[22]; body.scale.set(1 + sq * .05, 1 - sq * .06, 1 + sq * .05);
      // the hips answer the legs, the shoulders answer the arms
      j.pelvis.position.set(rest.x + beat * .016, rest.y, rest.z); j.pelvis.rotation.set(0, -twist * 1.7, beat * .07); j.waist.rotation.set(arch * .5, twist * .85, -beat * .06 + lean * .10); j.chest.rotation.set(arch * .5, twist * .85, -beat * .03 + lean * .10);
      const nod = o[3] - arch * .7, roll = lean * .15 + o[5]; j.neck.rotation.set(nod * .4, o[4] * .4, roll * .5); j.head.rotation.set(nod * .6, o[4] * .6, roll * .5);
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1, l = 6 + i * 4, a = 14 + i * 3; t.legs[i].rotation.set(o[l] + crouch * .5, 0, s * (o[l + 1] - .035 * run) - beat * .07); t.knees[i].rotation.x = o[l + 2] - crouch; t.ankles[i].rotation.x = o[l + 3] + crouch * .5;
        const balance = clamp(-s * lean * 1.1, -.35, .75) * (1 - wide), spread = o[a + 1] + Math.max(0, balance) * (run + W.leap + W.idle), lift = Math.max(0, spread - .9) * .34; clavicles[i].rotation.set(0, 0, s * lift); t.arms[i].rotation.set(o[a], s * (.34 * run + .16 * W.idle), s * (spread - lift)); t.elbows[i].rotation.x = o[a + 2]; t.wrists[i].rotation.set(.12 * run, 0, 0);
      }
      // the skirt: its front rests on the thigh that is raised, its back on the one that trails, in the air on both, and it sinks slowly
      const air = clamp(wide + W.dive + W.fall + W.leap), rise = clamp(-st.vy * .05, 0, .5); for (let i = 0; i < 2; i++) { const own = t.legs[i].rotation, other = t.legs[1 - i].rotation.x, up = Math.max(0, own.x * .92, other * .4) + rise * .5, down = lerp(Math.min(0, own.x * .96, other * .4) - .05 - .17 * gale - rise * .6, Math.min(.1, own.x * .96) + .35, air); front[i].rotation.set(Math.max(up, approach(front[i].rotation.x, up, 9, dt)), 0, own.z * .7); behind[i].rotation.set(Math.min(down, approach(behind[i].rotation.x, down, 9, dt)), 0, own.z * .7); }
      skin.uniforms.uBlow.value = .25 + .75 * gale + wide * .3;
    },
    dispose() { skin.dispose(); skeleton.dispose(); },
  };
}
