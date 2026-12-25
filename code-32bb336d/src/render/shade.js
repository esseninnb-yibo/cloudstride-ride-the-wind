import * as T from '../../vendor/three.module.js';
import { texture } from './paint.js';
import { haloMaterial } from './light.js';
import { Ribbon } from './fx.js';
/** Another traveler's light: a windseed that flies the recorded path. */
export class Shade {
  constructor(scene) {
    this.g = new T.Group(); this.g.visible = false; scene.add(this.g); this.seed = new T.Mesh(new T.PlaneGeometry(.72, .72), new T.MeshBasicMaterial({ map: texture('./assets/things/windseed.webp').map, color: 0x9fe8ff, transparent: true, opacity: .92, depthWrite: false, toneMapped: false })); this.halo = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), haloMaterial(0x7fdcff, .75)); this.seed.renderOrder = 8; this.halo.renderOrder = 5; this.g.add(this.halo, this.seed); this.ribbon = new Ribbon(scene, 0x8fe2ff); this.v = new T.Vector3(); this.o = {};
  }
  set(ghost) { this.ghost = ghost; this.g.visible = false; this.ribbon.p = []; this.ribbon.mesh.visible = false; }
  update(dt, view, run) {
    const q = this.ghost?.at(run.time, this.o); this.on = !!q && !q.over && Math.abs(q.s - view.s) < 70 && run.phase !== 'over'; this.g.visible = this.on; if (!q) return; this.gap = q.s - run.s; if (!this.on) { this.ribbon.mesh.visible = false; return; }
    view.route.place(q.s, q.x, q.y + 1.15 + Math.sin(view.time * 3) * .05, this.v); this.g.position.copy(this.v); this.g.quaternion.copy(view.camera.quaternion); const near = Math.min(1, Math.abs(this.gap) / 2.2); this.seed.material.opacity = .35 + .57 * near; this.ribbon.update(dt, this.v, q.s > view.s - 3 ? .9 * near : 0, view);
  }
}
