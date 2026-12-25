import * as T from '../../vendor/three.module.js';
import { G, texture } from './paint.js';
import { Route } from './route.js';
import { Sky } from './sky.js';
import { Ground, glowMap } from './ground.js';
import { Lights, LIGHTS, Windseed } from './light.js';
import { Wind } from './wind.js';
import { Things } from './things.js';
import { Effects } from './fx.js';
import { Whale } from './whale.js';
import { Finish } from './finish.js';
import { Arc } from './arc.js';
import { Shade } from './shade.js';
import { Traveler, TRAVELERS } from './figure/traveler.js';
import { figure } from './figure/model.js';
import { WORLDS } from '../data/worlds.js';
import { approach, clamp, lerp } from '../core/math.js';

const SHADE = [0x9aa6b8, 0x93abb4, 0x8fa3aa, 0x5f8a90, 0x9a6f86, 0x6a72b8], LIT = [0xfff4dc, 0xfffbe8, 0xfff3d6, 0xd9f5ea, 0xffd9b0, 0xdfe6ff];
/** Draws one run. It reads the simulation and never writes to it. */
export class View {
  constructor(canvas, { quality = 'auto', calm = false } = {}) {
    this.canvas = canvas; const r = this.renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }); r.outputColorSpace = T.SRGBColorSpace; r.toneMapping = T.NoToneMapping; r.autoClear = true; r.info.autoReset = true;
    const weak = (navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 3; this.preference = quality; this.low = quality === 'low' || (quality === 'auto' && weak); this.scale = 1; this.calm = calm;
    this.scene = new T.Scene(); this.camera = new T.PerspectiveCamera(52, 1, .1, 420); this.finish = new Finish(r); this.route = new Route(1, 1); this.time = 0; this.s = 0; this.dt = 0; this.yaw = 0; this.pitch = 0; this.progress = 0; this.eye = new T.Vector3(); this.delta = new T.Vector3(); this.last = new T.Vector3(); this.trauma = 0; this.kick = 0; this.veil = 0; this.veilGoal = 0; this.stride = 0; this.world = 0; this.flow = 0; this.colour = 0; this.camX = 0; this.camY = 0; this.roll = 0; this.fov = 52; this.orbit = 0; this.orbitGoal = 0; this.rush = 0;
    this.sky = new Sky(this.scene, this.low); this.ground = new Ground(this.scene); this.lights = new Lights(this.scene); this.wind = new Wind(this.scene); this.things = new Things(this.scene, this.low); this.fx = new Effects(this.scene, this.low); this.whale = new Whale(this.scene, this.low); this.arc = new Arc(this.scene); this.shade = new Shade(this.scene); this.hero = 0; this.heroGoal = 0; this.drain = null; this.seed = new Windseed(this.scene, texture('./assets/things/windseed.webp').map);
    this.shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: glowMap(), color: 0x1b2f3a, transparent: true, opacity: .5, depthWrite: false, toneMapped: false })); this.shadow.renderOrder = 2; this.scene.add(this.shadow); this.v = new T.Vector3(); this.w = new T.Vector3(); this.slow = []; this.frames = 0; this.p = {};
  }
  /** The traveler before stays until the new one has arrived. */
  async setTraveler(id, cloak = 0) {
    const same = () => this.traveler?.config.id === id && this.traveler.cloak === cloak, asked = this.asked = {}; if (same()) return; const build = await figure(id).catch((e) => { if (!this.traveler) throw e; }); if (!build || this.asked !== asked || same()) return; this.traveler?.dispose(); this.traveler = new Traveler(id, cloak, build); this.scene.add(this.traveler.root);
  }
  /** Everyone gets ready, so that nobody has to be waited for on the page where they are chosen. */
  gather() { for (const { id } of TRAVELERS) figure(id).catch(() => {}); }
  /** Prepare a course. Resolves when its painting is on the easel. */
  async load(course, { seed = 1, traveler = 'aerin', cloak = 0 } = {}) {
    const dressed = this.setTraveler(traveler, cloak); this.course = course; this.world = course.world; const first = this.worldAt(0); this.world = first; this.route = new Route(seed, WORLDS[first].bend); this.ground.reset(course, this.route); this.wind.reset(); this.things.reset(); this.s = 0; this.camX = this.camY = 0; this.colour = 0; this.progress = 0; this.seed.first = true; this.seed.fly = []; this.fx.list = []; for (const r of this.fx.ribbons) r.p = []; this.paintWorld(first); await Promise.all([dressed, this.sky.show(first), this.things.ready, this.whale.ready]);
  }
  /** Back to the first step of the same course. */
  restart() { this.ground.reset(this.course, this.route); this.wind.reset(); this.things.reset(); this.s = 0; this.camX = this.camY = 0; this.seed.first = true; this.seed.fly = []; this.fx.list = []; for (const r of this.fx.ribbons) r.p = []; this.trauma = 0; const w = this.worldAt(0); if (w !== this.world) { this.paintWorld(w); this.sky.show(w); } }
  setQuality(q) { this.preference = q; const low = q === 'low' || (q === 'auto' && this.low); if (low !== this.low) { this.low = low; } this.scale = 1; }
  /** The finished picture without interface, for postcards. */
  snapshot(run) { this.update(0, run); return this.canvas; }
  /** The world painted at this place; a story may show another one. */
  worldAt(s) { if (this.showing !== null && this.showing !== undefined) return this.showing; const c = this.course; return c.worldAt ? c.worldAt(s).world : c.floors[0].world; }
  paintWorld(id) { const w = WORLDS[id]; this.world = id; this.goal = { fog: new T.Color(w.fog), accent: new T.Color(w.accent), lit: new T.Color(LIT[id]), shade: new T.Color(SHADE[id]) }; this.lights.setWorld(id); this.fx.motion.setWorld(id); if (!this.painted) { this.tint(1); this.painted = true; } }
  tint(k) { const g = this.goal; if (!g) return; G.uFog.value.lerp(g.fog, k); this.sky.uniforms.uWash.value.lerp(g.fog, k); G.uAccent.value.lerp(g.accent, k); G.uLit.value.lerp(g.lit, k); G.uShade.value.lerp(g.shade, k); }
  shake(x) { if (!this.calm) this.trauma = Math.min(1, this.trauma + x); }
  resize() {
    // The budget is a number of pixels, not a number of dots per point.
    if (!this.sizer) { this.sizer = new ResizeObserver(() => { this.box = [this.canvas.clientWidth, this.canvas.clientHeight]; }); this.sizer.observe(this.canvas); this.box = [this.canvas.clientWidth, this.canvas.clientHeight]; }
    const [w, h] = this.box; if (!w || !h) return false; const most = this.low ? 1.5 : 2, budget = this.low ? 1.05e6 : 3.3e6, ratio = Math.min(devicePixelRatio || 1, most, Math.max(.75, Math.sqrt(budget / (w * h)))) * this.scale; if (w !== this.cw || h !== this.ch || ratio !== this.cr || this.low !== this.cl) { this.cw = w; this.ch = h; this.cr = ratio; this.cl = this.low; this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.finish.size(Math.round(w * ratio), Math.round(h * ratio), !this.low); } return true;
  }
  /** When frames keep arriving late: fewer details if the processor is busy, fewer pixels if the graphics are. */
  watch(ms, work = 0) {
    if (this.preference !== 'auto' || ms > 400 || document.hidden) return; this.slow.push(ms); this.busy = (this.busy || 0) + work; if (this.slow.length < 90) return; const mid = this.slow.sort((x, y) => x - y)[45], busy = this.busy / 90; this.slow = []; this.busy = 0; if (mid <= 20) return;
    if (busy > mid * .5) this.low = true; else if (this.scale > .62) this.scale = Math.max(.6, this.scale - .14); else this.low = true;
  }

  update(dt, run, { still = false, you = null } = {}) {
    if (!this.traveler || !this.resize()) return; this.dt = dt; this.time += dt; const lead = run.phase === 'run' ? run.carry : 0, s = this.s = run.s + run.v * lead, lx = run.x + run.vx * lead, ly = run.grounded ? run.y : run.y + run.vy * lead, tr = this.traveler, r = this.route, at = r.at(s, this.p), tilt = run.floor ? run.slope(run.floor) : 0; this.route.ensure(Math.ceil(s) + 180);
    // what the light has given back
    const world = this.worldAt(s); if (world !== this.world) { this.paintWorld(world); this.sky.show(world, { now: false }); } this.tint(1 - Math.exp(-1.6 * dt)); if (this.drain !== null) this.colour = this.drain; else this.colour = approach(this.colour, still ? 1 : .08 + .92 * run.restored, 1.7, dt); G.uColour.value = this.colour; this.flow = approach(this.flow, run.flow, 6, dt); G.uFlow.value = this.flow; this.progress = run.progress;
    // the traveler
    r.place(s, lx, ly - (run.floor && run.grounded ? (lx - run.floor.x) * Math.sin(tilt) : 0), tr.root.position); this.delta.copy(tr.root.position).sub(this.last); if (this.delta.length() > 6) this.delta.set(0, 0, 0); this.last.copy(tr.root.position); const turn = clamp(run.vx * .055, -.3, .3) + at.yaw; tr.root.rotation.set(0, -turn, 0); tr.root.scale.setScalar(1);
    this.stride += run.grounded || run.phase === 'finish' ? run.v * dt * (run.v > 3 ? 1.2 : 1.7) : dt * 3; const want = {}, moving = run.v > .8; if (run.phase === 'lost') want.tumble = 1; else if (run.phase === 'finish' && run.timer > .9) { want.cheer = 1; } else if (run.stagger > 0) want.hit = 1; else if (run.gliding) want.glide = 1; else if (!run.grounded) want[run.vy > 1 ? 'leap' : 'fall'] = 1; else if (still) want[you ? 'follow' : 'idle'] = 1; else { want.ride = clamp(run.ride * 1.4 - .3); want.run = moving ? 1 - want.ride : 0; want.idle = moving ? 0 : 1; }
    const swallowed = run.phase === 'lost' && run.timer > 1.12 && run.timer < 1.52 || run.phase === 'over' && run.petals <= 0 && !run.result?.won; tr.root.visible = this.seed.g.visible = !swallowed; if (run.phase === 'lost') { tr.root.rotation.z = -run.side * Math.min(1, run.timer) * .5; if (run.timer > 1.5) tr.root.rotation.set(-.3, -turn, 0); }
    tr.update(dt, { want, speed: run.v, vx: run.vx, vy: run.grounded ? 0 : run.vy, lean: run.lean, wind: run.windForce, flow: run.flow, time: this.time, stride: this.stride, calm: still, light: this.low, you });
    const ground = run.phase === 'lost' ? null : run.floorAt(s, lx, .3); this.shadow.visible = !!ground; if (ground) { r.place(s, lx, .02 - (lx - ground.x) * Math.sin(tilt) + (run.y < .02 ? .01 : 0), this.shadow.position); const k = 1 / (1 + ly * .45); this.shadow.rotation.set(-Math.PI / 2, 0, 0); this.shadow.scale.set(1.25 * (1.3 - .3 * k), 1.0 * (1.3 - .3 * k), 1); this.shadow.material.opacity = .62 * k; }
    G.uPlayer.value.copy(tr.root.position); this.cameraRig(dt, run, s, lx, ly, at, still);
    this.ground.update(run, s); this.lights.update(this, run); this.wind.update(this, run, WORLDS[this.world].wind); this.things.update(this, run); this.arc.update(dt, this, run); this.shade.update(dt, this, run); this.seed.update(dt, this, tr.root.position, this.flow, run.lean); this.fx.update(dt, this, run, tr); this.whale.update(this, run, (run.lostX || 0) + (run.side || 0) * 1.4); this.sky.update(dt, this);
    this.veil = approach(this.veil, this.veilGoal, 5, dt); this.finish.render(this.scene, this.camera, { rush: this.calm || this.low ? 0 : this.rush, veil: this.veil });
  }
  cameraRig(dt, run, s, lx, ly, at, still) {
    const c = this.camera, narrow = clamp((1.15 - c.aspect) / .65), lost = run.phase === 'lost' && run.timer < 1.5 ? clamp(run.timer * 1.6) : 0, home = run.phase === 'finish' || run.result?.won ? clamp((run.timer - .6) / 2.4) : 0; this.camX = approach(this.camX, lx, 7, dt); this.camY = approach(this.camY, Math.max(ly, -1), run.grounded ? 9 : 6, dt); this.orbit = approach(this.orbit, this.orbitGoal, 2, dt);
    const back = lerp(5.9, 8.6, narrow) + this.camY * .22 + this.flow * .5 - this.kick * .7 + home * 1.4, high = 2.62 + narrow * .55 + this.camY * .82 + lost * 1.6 + home * .3, side = this.camX * lerp(.62, .8, narrow), swing = this.orbit + home * .5; const p = this.route.at(s - back * Math.cos(swing), this.cp ||= {}), out = side + Math.sin(swing) * back; this.eye.set(p.X + Math.cos(p.yaw) * out, lerp(p.h, at.h, .65) + high, p.Z + Math.sin(p.yaw) * out);
    this.hero = Math.abs(this.heroGoal - this.hero) < .002 ? this.heroGoal : approach(this.hero, this.heroGoal, 2.6, dt); const hero = this.hero * this.hero * (3 - 2 * this.hero);
    if (hero > 0) { const wide = 1 - narrow, b = this.route.at(s - lerp(3.9, 3.7, narrow), this.hp ||= {}), o = lerp(1.95, .55, narrow), h = this.hv ||= new T.Vector3(); h.set(b.X + Math.cos(b.yaw) * o, at.h + lerp(1.28, 1.5, narrow) + Math.sin(this.time * .45) * .05, b.Z + Math.sin(b.yaw) * o); this.eye.lerp(h, hero); void wide; }
    this.trauma = Math.max(0, this.trauma - dt * 1.7); const k = this.trauma * this.trauma, n = (a) => Math.sin(this.time * a) * Math.sin(this.time * a * .37 + a); c.position.copy(this.eye); c.position.x += n(61) * k * .28; c.position.y += n(53) * k * .22; const ahead = still ? 5 : 7.5; this.route.place(s + ahead, lerp(this.camX * .45, (run.floor?.x || 0) * .5, .2), 1.02 + this.camY * .70 - lost * 4 + narrow * .5 + home * 1.2, this.w); if (lost) this.w.lerp(this.traveler.root.position, lost * .8); if (hero > 0) { const h = this.route.place(s + 7, lerp(-5.0, .25, narrow), lerp(2.15, 2.75, narrow), this.hw ||= new T.Vector3()); this.w.lerp(h, hero); } c.lookAt(this.w);
    this.roll = approach(this.roll, this.calm ? 0 : clamp(-run.lean * .11 - run.vx * .004, -.12, .12), 6, dt); c.rotateZ(this.roll + n(47) * k * .03); this.kick = Math.max(0, this.kick - dt * 1.6); this.rush = approach(this.rush, clamp(run.surge > 0 ? 1 : 0), 4, dt);
    const fov = lerp(52, 64, narrow) + (this.calm ? 0 : clamp((run.v - 9) * 1.15, 0, 8) + this.kick * 6); this.fov = approach(this.fov, fov, 5, dt); c.fov = this.fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); this.eye.copy(c.position); const e = new T.Euler().setFromQuaternion(c.quaternion, 'YXZ'); this.yaw = -e.y; this.pitch = e.x + .12;
  }
  /** Screen position of a path-space point, for labels. */
  project(s, x, y, out = {}) { const v = this.route.place(s, x, y, this.pv ||= new T.Vector3()).project(this.camera); out.x = (v.x * .5 + .5) * this.cw; out.y = (-v.y * .5 + .5) * this.ch; out.seen = v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1; return out; }
  /** Colour streams between the painted world and the whale's mouth. */
  breath(into, amount, tones) {
    const m = (this.mouth ||= new T.Vector3()).copy(this.whale.root.position), a = this.bv ||= new T.Vector3(), c = this.camera; m.y -= .5; for (let i = 0; i < amount; i++) { a.set((Math.random() * 2 - 1) * 26, (Math.random() * 2 - .9) * 13, -14 - Math.random() * 24).applyQuaternion(c.quaternion).add(c.position); const tone = tones[Math.floor(Math.random() * tones.length)]; if (into) this.fx.stream(a, m, { tone, life: 1.3, size: .9 }); else this.fx.stream(m, a, { tone, life: 1.9, size: 1.1 }); }
  }
  /** Simulation events become light, dust and motion. */
  event(e, run) {
    const p = this.traveler.root.position, a = G.uAccent.value, feet = this.v.copy(p); feet.y += .08; const dir = this.route.at(run.s, this.ep ||= {}), along = { x: Math.sin(dir.yaw) * run.v * .72, z: -Math.cos(dir.yaw) * run.v * .72 }, tone = LIGHTS[this.world], fx = this.fx;
    switch (e.type) {
      case 'mote': this.route.place(e.s, e.x, e.y, this.w); this.seed.gather(this.w); fx.spark(this.w, { n: this.low ? 2 : 4, speed: 1.6, up: .8, size: .15, life: .42, tone, along }); break;
      case 'feather': this.route.place(e.s, e.x, e.y, this.w); fx.spark(this.w, { n: 26, speed: 4, up: 1.6, size: .30, life: 1, tone: 0xffd36b, bright: 2, along }); fx.ring(this.w, 0xffd98a, 4.5, { flat: false, camera: this.camera }); this.kick = Math.max(this.kick, .35); break;
      case 'leap': fx.spark(feet, { n: 10, speed: 2.2, up: .4, size: .30, life: .5, tone: 0xffffff, bright: .9, along }); fx.ring(feet, a, 1.7); this.traveler.squash = -.45; break;
      case 'land': this.traveler.squash = clamp(e.speed / 9, .25, 1); fx.spark(feet, { n: e.perfect ? 18 : 8, speed: e.perfect ? 3.4 : 2, up: .7, size: .28, life: .6, tone: e.perfect ? tone : 0xffffff, bright: e.perfect ? 1.7 : .8, along }); fx.ring(feet, e.perfect ? tone : 0xffffff, e.perfect ? 4.4 : 2); if (!e.perfect && e.speed > 5) this.shake(.18); break;
      case 'surge': this.kick = 1; fx.ring(feet, a, 5.5); fx.spark(p, { n: 24, speed: 4.5, up: 1.4, size: .34, life: .7, tone, bright: 1.8, along }); break;
      case 'draft': this.kick = Math.max(this.kick, .5); fx.ring(feet, a, 4); break;
      case 'gate': fx.spark(this.w.copy(p).setY(p.y + 1.3), { n: 22, speed: 4, up: 1, size: .28, life: .8, tone, bright: 1.8, spread: 1.2, along }); this.kick = Math.max(this.kick, .35); break;
      case 'close': fx.spark(this.w.copy(p).setY(p.y + 1.1), { n: 8, speed: 3, up: .4, size: .16, life: .4, tone: 0xffffff, along }); break;
      case 'bump': this.shake(.62); fx.spark(this.w.copy(p).setY(p.y + 1.1), { n: 18, speed: 4, up: 1.6, size: .26, life: .8, tone: e.what === 'bird' ? 0x9fe0d0 : 0xe8dcc0, bright: .95, kind: 1, along }); break;
      case 'fall': this.shake(.3); break;
      case 'spout': this.shake(.35); fx.spark(p, { n: 40, speed: 5, up: 6, size: .5, life: 1.1, tone: 0xd9f6ff, bright: 1.1, spread: 1.4, gravity: -7 }); break;
      case 'caught': fx.ring(feet, 0xd9f6ff, 3.5); break;
      case 'mult': fx.ring(this.w.copy(p).setY(p.y + 1), a, 2.6, { flat: false, camera: this.camera }); break;
      case 'petal': fx.spark(this.w.copy(p).setY(p.y + 1.2), { n: 16, speed: 2.6, up: 1.6, size: .30, life: 1.2, tone: 0xffb8cc, bright: 1.1, kind: 1, along }); break;
      case 'finish': this.sky.uniforms.uFlash.value = 1.2; this.kick = .6; break;
    }
  }
  dispose() { this.renderer.dispose(); }
}
