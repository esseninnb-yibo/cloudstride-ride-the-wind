import * as T from '../../vendor/three.module.js';
// One painterly light for everything that stands in the painted worlds.
export const G = {
  uTime: { value: 0 }, uFog: { value: new T.Color(0xe1e7d3) }, uFogRange: { value: new T.Vector2(38, 165) }, uColour: { value: 1 },
  uSun: { value: new T.Vector3(-.5, .74, .45).normalize() }, uLit: { value: new T.Color(0xfff6e2) }, uShade: { value: new T.Color(0x8d9fb4) },
  uAccent: { value: new T.Color(0xf3cf7a) }, uTide: { value: new T.Vector3() }, uPlayer: { value: new T.Vector3() }, uFlow: { value: 0 }, uStorm: { value: 0 },
};
export const PAINT = `
uniform vec3 uFog,uLit,uShade,uAccent,uPlayer,uSun,uTide;uniform vec2 uFogRange;uniform float uColour,uTime,uFlow,uStorm;
vec3 daylight(vec3 base,vec3 n,vec3 v){float h=dot(n,uSun)*.5+.5;float s=smoothstep(.34,.56,h)*.68+smoothstep(.70,.92,h)*.32;
 vec3 c=base*mix(uShade,uLit,s);return c+base*pow(1.-max(dot(n,v),0.),3.)*.22*uLit;}
vec3 pale(vec3 c,float k){float l=dot(c,vec3(.3,.59,.11));vec3 wash=mix(uFog,vec3(1.),.30)*(.42+.62*l);return mix(c,wash,k);}
vec3 tide(vec3 c,float d){float q=(d-uTide.x)/(1.8+uTide.x*.09);float l=dot(c,vec3(.3,.59,.11));c=mix(c,(c*.72+l*.28)*vec3(.27,.27,.45)+vec3(.004,.003,.016),uStorm*(.30+.70*smoothstep(3.,30.,d)));return mix(c,(uAccent*(.68+.9*l)+.12*l)*(1.-.5*uStorm),min(.78,uTide.z*.7*exp(-q*q)));}
vec3 air(vec3 c,vec3 world,float near){float d=distance(world.xz,uPlayer.xz);c=tide(pale(c,(1.-uColour)*.72*smoothstep(near,near+34.,d)),d);
 float f=smoothstep(uFogRange.x,uFogRange.y,d);f=max(f,smoothstep(-1.2,-9.,world.y-uPlayer.y)*.92);return mix(c,uFog,f);}`;
export const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.15+vn(p*8.7)*.08;}`;
export const OUT = '\n#include <colorspace_fragment>\n';
export const colour = (hex) => new T.Color(hex);
const kinds = new Set();
/** Shader material that always shares the global light, fog and colour state. The first of every kind is never thrown away: while it lives, its compiled shader lives, and a path that is laid anew need not compile it again. */
export function painted({ uniforms = {}, vertexShader, fragmentShader, ...rest }) {
  const m = new T.ShaderMaterial({ uniforms: { ...G, ...uniforms }, vertexShader, fragmentShader, toneMapped: false, ...rest }), kind = vertexShader + fragmentShader; if (!kinds.has(kind)) { kinds.add(kind); m.userData.shared = true; } return m;
}
const loader = new T.TextureLoader(), textures = new Map(), beside = !!globalThis.createImageBitmap && !!globalThis.navigator?.userAgentData;
/** A picture that is unpacked beside the game, the right way up. Handed over like any other, a painted sky holds everything up for 50 ms, and image.decode() does not help; like this it is 7 (measured 2026-12-30). Only Chrome and its relatives do it well enough. */
async function unpacked(url, map) { const answer = await fetch(url); if (!answer.ok) return null; map.image = await createImageBitmap(await answer.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); map.flipY = false; map.needsUpdate = true; return map; }
const plain = (url, map) => new Promise((done) => { loader.load(url, (t) => { map.image = t.image; map.needsUpdate = true; done(map); }, undefined, () => done(null)); });
/** quick: this picture is needed in the middle of a ride. */
export function texture(url, { mip = true, quick = false } = {}) {
  if (!textures.has(url)) {
    const entry = {}; if (quick && beside) { entry.map = new T.Texture(); entry.ready = unpacked(url, entry.map).catch(() => plain(url, entry.map)); } else { entry.map = loader.load(url, (t) => entry.done?.(t), undefined, () => entry.done?.(null)); entry.ready = new Promise((r) => { entry.done = r; }); }
    entry.map.colorSpace = T.SRGBColorSpace; if (!mip) { entry.map.generateMipmaps = false; entry.map.minFilter = T.LinearFilter; } entry.map.anisotropy = 4; textures.set(url, entry);
  }
  return textures.get(url);
}
/** Fetched, unpacked and handed to the graphics card before anybody needs it. Returns whether it is there. */
export async function handed({ ready }, renderer) { const map = await ready; if (!map) return false; await map.image.decode?.().catch(() => {}); renderer?.initTexture(map); return true; }
export function canvasMap(w, h, draw, { repeat = false } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: true }), w, h);      // kept in memory: a graphics card that starts anew has forgotten what was drawn on it
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
export function dispose(root) {
  root.traverse((o) => { o.geometry?.dispose(); if (o.material && !o.material.userData.shared) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); }); root.removeFromParent();
}
