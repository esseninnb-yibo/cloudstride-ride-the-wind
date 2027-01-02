import * as T from '../../vendor/three.module.js';
import { G, handed, NOISE, OUT, PAINT, painted, texture } from './paint.js';
import { WORLDS } from '../data/worlds.js';
import { clamp, hash } from '../core/math.js';

const url = (world, low) => `./assets/worlds/${WORLDS[world].key}${low ? '-low' : ''}.webp`;
const RISE = .6;       // seconds until the glow of a beacon is at its brightest
// A quiet patch of painted cloud in every picture: [left, top, width, height] from the top left.
const CLOUDS = [[.53, .68, .14, .30], [.45, .80, .20, .19], [.52, .87, .17, .12], [.515, .74, .08, .24], [.37, .77, .33, .21], [.45, .85, .24, .14]];

/** The painted world. It starts as a pale wash; gathered light lets the colour bleed back in from the horizon. */
export class Sky {
  constructor(scene, low = false) {
    this.low = low; this.world = this.seen = -1; this.mix = 1; this.scale = new T.Vector2(1, 1);
    this.uniforms = { uMap: { value: null }, uNext: { value: null }, uMix: { value: 0 }, uReady: { value: 0 }, uScale: { value: this.scale }, uPan: { value: new T.Vector2() }, uPush: { value: 0 }, uWash: { value: new T.Color(0xe1e7d3) }, uGlow: { value: 0 }, uBolt: { value: new T.Vector3() } };
    this.material = painted({
      uniforms: this.uniforms, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,.9999,1.);}',
      fragmentShader: `uniform sampler2D uMap,uNext;uniform float uMix,uReady,uPush,uGlow;uniform vec2 uScale,uPan;uniform vec3 uWash,uBolt;varying vec2 vUv;${PAINT}${NOISE}
      void main(){vec2 uv=(vUv-.5)*uScale+.5+uPan;vec2 q=uv-vec2(.5,.6);float near=smoothstep(.10,.60,length(q*vec2(1.,1.2)));uv-=q*near*uPush;uv=clamp(uv,vec2(.002),vec2(.998));
       vec3 c=texture2D(uMap,uv).rgb;float n=fbm(uv*vec2(5.5,3.4)+3.);
       if(uMix>0.){vec3 d=texture2D(uNext,uv).rgb;float k=smoothstep(uMix*1.5-.5,uMix*1.5,n*.7+length(q)*.6);c=mix(d,c,k);}
       float l=dot(c,vec3(.3,.59,.11));vec3 wash=mix(uWash,vec3(1.),.34)*(.40+.66*sqrt(l));
       float front=n*.62+length(q*vec2(1.25,1.))*.92,edge=uColour*1.62;float k=1.-smoothstep(edge-.26,edge+.02,front);
       vec3 col=mix(wash,c,k);
       if(uStorm>0.){float roll=fbm(uv*vec2(3.6,6.4)+vec2(uTime*.045,-uTime*.014)),low=smoothstep(.75,.15,uv.y),g=dot(col,vec3(.3,.59,.11));vec3 dark=(col*.5+g*.5)*vec3(.22,.215,.38)*(.30+1.35*roll)+vec3(.004,.003,.018);vec2 b=(uv-uBolt.xy)*vec2(1.78,.85);dark+=vec3(.50,.45,.92)*uBolt.z*(.3+g)*(.12+1.5*roll*roll)*exp(-dot(b,b)*42.);dark=mix(dark,uFog,low*.45);col=mix(col,dark,uStorm);}
       col=mix(uWash,col,uReady);col=1.-(1.-min(col,1.))*(1.-uAccent*uGlow*exp(-dot(q,q)*7.));gl_FragColor=vec4(col,1.);${OUT}}`,
    });
    this.mesh = new T.Mesh(new T.PlaneGeometry(2, 2), this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = -100; scene.add(this.mesh);
    this.scenery = new Scenery(scene, low); this.clouds = new Clouds(scene, this.uniforms, low);
  }
  load(world) { return texture(url(world, this.low), { mip: false, quick: true }); }
  /** The painting of another world, while you are still in this one. */
  expect(world, renderer) { return handed(this.load(world), renderer); }
  /** Swap the painting at once, or let the next one bleed through. */
  async show(world, { now = true, long = 1.8 } = {}) {
    if (this.world === world && now) return true; this.world = world; const entry = this.load(world), ok = await entry.ready; if (this.world !== world || !ok) return !!ok;
    if (now || !this.uniforms.uMap.value) { this.uniforms.uMap.value = entry.map; this.uniforms.uMix.value = 0; this.next = null; this.seen = world; this.clouds.setWorld(world); }
    else { if (this.next && this.uniforms.uMix.value > .5) this.settle(); this.uniforms.uNext.value = entry.map; this.next = entry.map; this.coming = world; this.long = long; this.uniforms.uMix.value = .001; this.clouds.setWorld(world, true); }
    return true;
  }
  /** A beacon begins to burn: the sky behind it glows, slowly up and slowly down, never like a flash. k: how brightly. */
  glow(k) { this.lit = { t: 0, k }; }
  /** The next painting is the painting now. seen: whose it is; until then the world has changed, but not what you see. */
  settle() { this.seen = this.coming; this.uniforms.uMap.value = this.next; this.uniforms.uMix.value = 0; this.next = null; this.clouds.settle(); }
  update(dt, view) {
    const u = this.uniforms, aspect = view.camera.aspect, image = 1599 / 900;
    u.uReady.value = Math.min(1, u.uReady.value + (u.uMap.value ? dt * 1.6 : 0)); if (this.lit) { const t = this.lit.t += dt; u.uGlow.value = t > 5 ? 0 : this.lit.k * (t < RISE ? .5 - .5 * Math.cos(t / RISE * Math.PI) : Math.exp((RISE - t) * 1.5)); if (t > 5) this.lit = null; }
    if (this.next) { u.uMix.value += dt / this.long; if (u.uMix.value >= 1) this.settle(); }
    // The painting is a distant plane: it leans against every bend of the route and slowly comes closer.
    const zoom = .80 - .10 * view.progress, tall = Math.min(1, aspect / image), wide = Math.min(1, image / aspect);
    this.scale.set(tall * zoom, wide * zoom); const roomX = (1 - this.scale.x) / 2, roomY = (1 - this.scale.y) / 2;
    u.uPan.value.set(clamp(view.yaw * .30, -roomX, roomX), clamp(.10 * (1 - this.scale.y) + view.pitch * .5 + .012, -roomY, roomY));
    u.uPush.value = .05 + .05 * Math.sin(view.time * .11) * (view.calm ? 0 : 1) * .3;
    G.uTime.value = view.time; this.clouds.update(view); this.scenery.show(!view.whale.distant, dt, view.showing ?? null); this.scenery.update(view);
  }
}

/** Islands, spires and crystals cut from the paintings drift past beside the path. */
class Scenery {
  constructor(scene, low) {
    this.root = new T.Group(); scene.add(this.root); this.kinds = WORLDS.map(() => []); this.slots = []; this.step = 12.5; this.here = { value: 1 }; this.other = null; const geometry = new T.PlaneGeometry(1, 1);
    this.ready = fetch('./assets/props/props.json').then((r) => r.json()).then((list) => {
      for (const p of list) this.kinds[p.world].push({ ...p, aspect: p.w / p.h, material: null });
    }).catch(() => {});
    for (let i = 0; i < (low ? 16 : 28); i++) { const m = new T.Mesh(geometry); m.visible = false; m.frustumCulled = false; this.root.add(m); this.slots.push(m); }
  }
  /** The whale has the sky to itself in its great scenes. Then the islands come back softly. other: the title shows another world, its islands take turns with those that are there. */
  show(on, dt, other = null) {
    this.root.visible = on; const leave = other !== this.other && this.here.value > 0; this.here.value = !on ? 0 : clamp(this.here.value + (leave ? -dt / .7 : dt / 1.6)); if (other !== this.other && this.here.value <= 0) { this.other = other; for (const m of this.slots) m.userData.route = null; }
  }
  material(kind) {
    return kind.material ||= painted({
      uniforms: { uHere: this.here, uMap: { value: texture('./assets/props/' + kind.file).map } }, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: 'varying vec2 vUv;varying vec3 vWorld;varying float vNear;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vWorld=w.xyz;vec4 p=viewMatrix*w;vNear=-p.z;gl_Position=projectionMatrix*p;}',
      fragmentShader: `uniform sampler2D uMap;uniform float uHere;varying vec2 vUv;varying vec3 vWorld;varying float vNear;${PAINT}
      void main(){vec4 c=texture2D(uMap,vUv);float a=c.a*uHere*smoothstep(3.,9.,vNear);if(a<.01)discard;float d=distance(vWorld.xz,uPlayer.xz);vec3 col=weather(pale(c.rgb,(1.-uColour)*.85),d);
       col=mix(col,uFog,smoothstep(50.,190.,d)*.92);gl_FragColor=vec4(col,a*(1.-smoothstep(170.,200.,d)));${OUT}}`,
    });
  }
  update(view) {
    const first = Math.floor((view.s - 4) / this.step), n = this.slots.length;
    for (let j = 0; j < n; j++) {
      const k = first + j, m = this.slots[((k % n) + n) % n], s = k * this.step; if (m.userData.k !== k || m.userData.route !== view.route) {
        m.userData.k = k; m.userData.route = view.route; const kinds = this.kinds[this.other ?? view.worldAt(Math.max(0, s))] || [], r = hash(k * 1.7 + view.route.seed); m.visible = kinds.length > 0 && s > 6; if (!m.visible) { m.userData.k = null; continue; }
        const kind = kinds[Math.floor(hash(k * 3.1 + view.route.seed) * kinds.length)], side = k % 2 ? -1 : 1, far = r > .62, height = (far ? 12 : 6.5) + hash(k + 5) * (far ? 9 : 4.5);
        m.material = this.material(kind); m.scale.set(height * kind.aspect * (hash(k + 9) > .5 ? 1 : -1), height, 1); m.userData.base = { x: side * ((far ? 21 : 9.5) + hash(k + 2) * (far ? 24 : 7) + height * kind.aspect * .3), y: (far ? -3.5 : -4.2) + hash(k + 7) * (far ? 9 : 4.4) - height * .12 };
      }
      if (!m.visible) continue; const b = m.userData.base; view.route.place(s, b.x, b.y + (view.calm ? 0 : Math.sin(view.time * .5 + k) * .22), m.position); m.rotation.y = -view.route.at(view.s).yaw;
    }
  }
}

/** Cloud banks below the path, painted with cloud taken from the current picture. */
class Clouds {
  constructor(scene, sky, low) {
    this.count = low ? 22 : 40; this.step = low ? 8 : 4.6; const geometry = new T.InstancedBufferGeometry(); const quad = new T.PlaneGeometry(1, 1); geometry.index = quad.index; geometry.setAttribute('position', quad.attributes.position); geometry.setAttribute('uv', quad.attributes.uv);
    this.place = new T.InstancedBufferAttribute(new Float32Array(this.count * 4), 4).setUsage(T.DynamicDrawUsage); this.look = new T.InstancedBufferAttribute(new Float32Array(this.count * 3), 3).setUsage(T.DynamicDrawUsage); geometry.setAttribute('aPlace', this.place); geometry.setAttribute('aLook', this.look); geometry.instanceCount = this.count;
    this.window = { value: new T.Vector4() }; this.after = { value: new T.Vector4() }; this.uniforms = { uMap: sky.uMap, uNext: sky.uNext, uMix: sky.uMix, uWindow: this.window, uAfter: this.after, uReady: sky.uReady };
    this.mesh = new T.Mesh(geometry, painted({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 aPlace;attribute vec3 aLook;varying vec2 vUv;varying vec3 vLook,vWorld;varying float vNear;void main(){vUv=uv;vLook=aLook;vWorld=aPlace.xyz;vec4 p=viewMatrix*vec4(aPlace.xyz,1.);vNear=-p.z;p.xy+=position.xy*vec2(aPlace.w,aPlace.w*.46);gl_Position=projectionMatrix*p;}',
      fragmentShader: `uniform sampler2D uMap,uNext;uniform vec4 uWindow,uAfter;uniform float uReady,uMix;varying vec2 vUv;varying vec3 vLook,vWorld;varying float vNear;${PAINT}${NOISE}
      void main(){vec2 q=vUv*2.-1.;float body=1.-length(q*vec2(1.,1.12)+vec2(0.,.12));float n=fbm(vUv*vec2(3.6,2.2)+vLook.x*17.+uTime*.012);float a=smoothstep(.02,.52,body+n*.62-.36);
       vec2 w=vec2(vLook.y,vLook.z)*.45+vUv*.55;vec3 c=texture2D(uMap,uWindow.xy+uWindow.zw*w).rgb;if(uMix>0.)c=mix(c,texture2D(uNext,uAfter.xy+uAfter.zw*w).rgb,smoothstep(.1,.9,uMix));c=mix(c,c*1.12+.03,smoothstep(.3,1.,vUv.y));float d=distance(vWorld.xz,uPlayer.xz);c=weather(pale(c,(1.-uColour)*.85),d);
       c=mix(c,uFog,smoothstep(70.,180.,d)*.7);a*=smoothstep(4.,15.,vNear)*(1.-smoothstep(120.,178.,d))*.86*uReady;if(a<.004)discard;gl_FragColor=vec4(c,a);${OUT}}`,
    })); this.mesh.frustumCulled = false; this.mesh.renderOrder = -20; scene.add(this.mesh); this.v = new T.Vector3();
  }
  setWorld(world, later = false) { const [x, y, w, h] = CLOUDS[world]; (later ? this.after : this.window).value.set(x, 1 - y - h, w, h); }
  settle() { this.window.value.copy(this.after.value); }
  update(view) {
    const first = Math.floor((view.s - 2) / this.step), n = this.count;
    // back to front, so the banks blend without sorting
    for (let j = 0; j < n; j++) {
      const k = first + (n - 1 - j), s = k * this.step, side = k % 2 ? -1 : 1, out = k % 5 === 0, x = side * (out ? 15 + hash(k) * 26 : 1.5 + hash(k) * 15);
      if (k % 3 === 0 && view.course.skies.some((q) => s > q.a + 25 && s < q.b - 10)) { view.route.place(s, side * (6.5 + hash(k) * 9), -1 + hash(k + 3) * 12, this.v); this.place.setXYZW(j, this.v.x, this.v.y, this.v.z, 6 + hash(k + 11) * 7); this.look.setXYZ(j, hash(k + 21), hash(k + 31), hash(k + 41)); continue; }      // wisps to fly past
      view.route.place(Math.max(-20, s), x + (view.calm ? 0 : Math.sin(view.time * .1 + k) * .8), out ? -3.5 + hash(k + 3) * 4.5 : -7.5 - hash(k + 3) * 6, this.v);
      this.place.setXYZW(j, this.v.x, this.v.y, this.v.z, 13 + hash(k + 11) * 15); this.look.setXYZ(j, hash(k + 21), hash(k + 31), hash(k + 41));
    }
    this.place.needsUpdate = this.look.needsUpdate = true;
  }
}
