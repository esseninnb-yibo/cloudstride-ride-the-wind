import * as T from '../../../vendor/three.module.js';
import { OUT, PAINT, painted } from '../paint.js';
/**
 * Turns a traveler into the shadow of one: the same body, cloak and hair, clear as glass, in one colour, dark enough for a bright sky, with an edge that is bright enough for a dark one.
 * Every part gets two coats. The first is invisible and only knows how near the part is, so that no arm shines through a back; the second is what you see.
 */
const GLASS = `uniform vec3 uTone,uDeep;uniform float uK;varying vec3 vN,vView;${PAINT}
void main(){vec3 n=normalize(vN),v=normalize(vView);n*=dot(n,v)<0.?-1.:1.;float rim=smoothstep(.45,.95,1.-dot(n,v)),lit=smoothstep(.2,.95,dot(n,uSun)*.5+.5);
gl_FragColor=vec4(mix(uDeep*(.46+.62*lit),mix(uTone,vec3(1.),.3)*1.1,rim),uK*(.56+.36*rim));${OUT}}`;
/** Returns what can still be changed: the two colours, edge and body, and k, how clearly the figure is seen. */
export function spirit(root) {
  const uTone = { value: new T.Color() }, uDeep = { value: new T.Color() }, uK = { value: 0 }, parts = []; root.traverse((o) => { if (o.isMesh) parts.push(o); });
  for (const o of parts) {
    const { uniforms, vertexShader } = o.material, coat = (fragmentShader, more) => painted({ uniforms: { ...uniforms, uTone, uDeep, uK }, vertexShader, fragmentShader, side: T.DoubleSide, transparent: true, ...more });
    const near = coat('void main(){gl_FragColor=vec4(0.);}', { colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 }), under = o.isSkinnedMesh ? new T.SkinnedMesh(o.geometry, near) : new T.Mesh(o.geometry, near);
    if (o.isSkinnedMesh) under.bind(o.skeleton, o.bindMatrix); under.frustumCulled = false; under.renderOrder = 14; o.material = coat(GLASS, { depthWrite: false }); o.renderOrder = 14.1; o.parent.add(under);       // last of all: path, lights and rings stay visible through it
  }
  return { uK, tint: (tone, deep) => { uTone.value.set(tone); uDeep.value.set(deep); } };
}
