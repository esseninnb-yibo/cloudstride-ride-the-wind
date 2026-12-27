import * as T from '../../vendor/three.module.js';
import { texture } from './paint.js';
import { haloMaterial } from './light.js';
import { Ribbon } from './fx.js';
import { clamp } from '../core/math.js';
import { hangs } from '../core/course.js';
import { Beside } from '../game/ghost.js';
import { figure } from './figure/model.js';
import { Traveler } from './figure/traveler.js';
import { spirit } from './figure/spirit.js';
const BLUE = 0x7fdcff, DEEP = 0x2f86bd;
/** Somebody who came this way before you: their traveler as a clear figure in their colour, on the path that they took. Your own best, and whoever is unknown, is a windseed. */
class Shade {
  constructor(view) {
    this.view = view; this.beside = new Beside(); const scene = view.scene; this.g = new T.Group(); this.g.visible = false; scene.add(this.g); this.seed = new T.Mesh(new T.PlaneGeometry(.72, .72), new T.MeshBasicMaterial({ map: texture('./assets/things/windseed.webp').map, color: 0x9fe8ff, transparent: true, opacity: .92, depthWrite: false, toneMapped: false })); this.halo = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), haloMaterial(BLUE, .75)); this.seed.renderOrder = 8; this.halo.renderOrder = 5; this.g.add(this.halo, this.seed);
    this.ribbon = new Ribbon(scene, 0x8fe2ff); this.v = new T.Vector3(); this.o = {}; this.m = {}; this.p = {}; this.clear = 1; this.tall = 1.9; this.body = null; this.stride = 0;
  }
  /** ghost: the recorded path; it may carry a traveler and two colours, light and deep. figure: whether the traveler is drawn. */
  set(ghost, figure = true) {
    this.ghost = ghost; this.beside.reset(); this.on = this.g.visible = false; this.ribbon.p = []; this.ribbon.mesh.visible = false; if (this.body) this.body.root.visible = false; if (!ghost) return; const who = this.who = figure ? ghost.traveler : null;
    this.seed.material.color.set(ghost.light || 0x9fe8ff); this.halo.material.uniforms.uTone.value.set(ghost.light || BLUE); this.ribbon.tone.value.set(ghost.light || 0x8fe2ff); if (this.body && this.body.config.id !== who) { this.body.dispose(); this.body = null; } if (this.body) this.tint(); else if (who) this.dress(who);
  }
  tint() { this.glass.tint(this.ghost.light || BLUE, this.ghost.deep || DEEP); }
  /** The figure comes as soon as its file is there. The one drawn by code is not made for glass: then it stays a windseed. */
  async dress(who) {
    const build = await figure(who).catch(() => null), { view } = this; if (!build?.sculpted || this.body || !this.ghost || this.who !== who) return; this.body = new Traveler(who, 0, build, { bare: true }); this.glass = spirit(this.body.root); this.tint(); this.body.root.visible = false; view.scene.add(this.body.root); view.finish.prepare(this.body.root, view.scene, view.camera);
  }
  /** taken: the places beside you that others have already (game/ghost.js, Beside). */
  update(dt, view, run, taken) {
    const g = this.ghost, q = g?.at(run.time, this.o), figure = this.body, was = this.on; this.on = !!q && !q.over && Math.abs(q.s - view.s) < 70 && run.phase !== 'over'; if (!q) return; if (this.on && !was) this.ribbon.p = []; this.gap = q.s - run.s; this.g.visible = this.on; if (figure) figure.root.visible = this.on; if (!this.on) { this.ribbon.mesh.visible = false; return; }
    // clear beside you and far ahead; faint where it would stand in your way, while it changes sides, and when its ride is over
    const others = !!g.light || !!figure; const f = run.grounded && run.floor; if (others && !g.stand) q.x += this.beside.step(dt, { dx: q.x - run.x, dy: q.y - run.y, gap: this.gap, edge: f ? run.x - f.x - run.shift(f) : null, half: f ? f.w / 2 : 0, wide: !!run.sky && !f }, taken);
    const near = others ? Math.max(g.stand ? view.hero : 0, clamp(Math.max((Math.hypot(q.x - run.x, q.y - run.y) - .3) / .7, this.gap / 7)) * clamp((this.gap + 3) / 2.4) * clamp((g.seconds + .5 - run.time) * 2)) : Math.min(1, Math.abs(this.gap) / 2.2); this.clear = near; this.tall = figure ? 2.3 : 1.9;
    view.route.place(q.s, q.x, q.y + 1.15 + Math.sin(view.time * 3) * .05, this.v); this.g.position.copy(this.v); this.g.quaternion.copy(view.camera.quaternion); this.seed.visible = !figure; this.seed.material.opacity = others ? .95 * near : .35 + .57 * near; this.halo.material.uniforms.uK.value = figure ? .22 * near : others ? .75 * near : .75; this.ribbon.update(dt, this.v, q.s > view.s - 3 ? (figure ? .6 : .9) * near : 0, view);
    if (figure) { figure.root.visible = near > .02; this.glass.uK.value = near; if (figure.root.visible) this.move(dt, view, run, q); }
  }
  move(dt, view, run, q) {
    const m = this.ghost.doing(run.time, view.course.skies.some((k) => q.s >= k.a && q.s <= k.b), this.m), tr = this.body, up = !['run', 'idle', 'cheer'].includes(m.does), vx = clamp(m.vx, -9, 9);
    view.route.place(q.s, q.x, q.y, tr.root.position); tr.root.rotation.set(0, (m.turn || 0) - (clamp(vx * .055, -.3, .3) + view.route.at(q.s, this.p).yaw), 0); this.stride += up ? dt * 3 : m.v * dt * 1.2;
    tr.update(dt, { want: { [m.does === 'run' && view.course.obstacles.some((o) => hangs(o) && o.s > q.s - .8 && o.s < q.s + m.v * .22) ? 'duck' : m.does]: 1 }, speed: m.v, vx, vy: up ? clamp(m.vy, -16, 16) : 0, lean: clamp(vx / 3.6, -1, 1), wind: 0, flow: 0, time: view.time + 1.7, stride: this.stride, calm: false, light: true, you: null });
  }
}
/** Everybody who flies along: nobody, one, or all who went before you. A weak computer draws only the best of them as a figure; the others are lights. */
export class Shades {
  constructor(view) { this.view = view; this.all = []; }
  set(ghosts) { const list = ghosts ? [ghosts].flat() : []; while (this.all.length < list.length) this.all.push(new Shade(this.view)); const best = this.view.low ? list.reduce((a, b) => b.score > a.score ? b : a, list[0]) : null; this.all.forEach((s, i) => s.set(list[i] || null, !best || list[i] === best)); }
  update(dt, view, run) { const taken = []; for (const s of this.all) if (s.ghost) s.update(dt, view, run, taken); }
}
