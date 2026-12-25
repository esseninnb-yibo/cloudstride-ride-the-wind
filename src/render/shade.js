import * as T from '../../vendor/three.module.js';
import { texture } from './paint.js';
import { haloMaterial } from './light.js';
import { Ribbon } from './fx.js';
import { clamp } from '../core/math.js';
import { starred } from '../ui/stars.js';
const BLUE = 0x7fdcff, seen = (pose, light) => { const c = document.createElement('canvas'); c.width = c.height = 256; if (!starred(c.getContext('2d'), pose, 128, 128, 126, light)) return null; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
/** Another traveler's light: a windseed that flies the recorded path, or, when the sky knows their pose, that pose in stars. */
class Shade {
  constructor(scene) {
    this.g = new T.Group(); this.g.visible = false; scene.add(this.g); this.seed = new T.Mesh(new T.PlaneGeometry(.72, .72), new T.MeshBasicMaterial({ map: texture('./assets/things/windseed.webp').map, color: 0x9fe8ff, transparent: true, opacity: .92, depthWrite: false, toneMapped: false })); this.halo = new T.Mesh(new T.PlaneGeometry(2.2, 2.2), haloMaterial(0x7fdcff, .75)); this.seed.renderOrder = 8; this.halo.renderOrder = 5; this.g.add(this.halo, this.seed); this.ribbon = new Ribbon(scene, 0x8fe2ff); this.v = new T.Vector3(); this.o = {}; this.plain = this.seed.material.map; this.clear = 1; this.tall = 1.9;
  }
  /** ghost: the recorded path; it may carry a light (colour) and a pose. */
  set(ghost) {
    this.ghost = ghost; this.on = this.g.visible = false; this.ribbon.p = []; this.ribbon.mesh.visible = false; const m = this.seed.material; if (m.map !== this.plain) m.map.dispose(); this.stars = ghost?.pose ? seen(ghost.pose, ghost.light) : null; m.map = this.stars || this.plain;
    m.color.set(this.stars ? 0xffffff : ghost?.light || 0x9fe8ff); this.halo.material.uniforms.uTone.value.set(ghost?.light || BLUE); this.ribbon.tone.value.set(ghost?.light || 0x8fe2ff); this.seed.scale.setScalar(this.stars ? 2.9 : 1); this.halo.scale.setScalar(this.stars ? 1.2 : 1); this.tall = this.stars ? 2.6 : 1.9;
  }
  update(dt, view, run) {
    const q = this.ghost?.at(run.time, this.o); this.on = !!q && !q.over && Math.abs(q.s - view.s) < 70 && run.phase !== 'over'; this.g.visible = this.on; if (!q) return; this.gap = q.s - run.s; if (!this.on) { this.ribbon.mesh.visible = false; return; }
    view.route.place(q.s, q.x, q.y + 1.15 + Math.sin(view.time * 3) * .05, this.v); this.g.position.copy(this.v); this.g.quaternion.copy(view.camera.quaternion); let near = Math.min(1, Math.abs(this.gap) / 2.2); this.seed.material.opacity = .35 + .57 * near; if (this.ghost.light) { near = clamp(Math.max(Math.hypot(q.x - run.x, q.y - run.y) / 1.5 - .35, this.gap / 8)) * clamp((this.gap + 3.6) / 2); this.seed.material.opacity = .95 * near; this.halo.material.uniforms.uK.value = .75 * near; } else this.halo.material.uniforms.uK.value = .75; this.clear = near; this.ribbon.update(dt, this.v, q.s > view.s - 3 ? .9 * near : 0, view);       // a large one is clear beside you, and faint where it would stand before you or upon you
  }
}
/** All the lights that fly along: nobody, one, or everybody who went before you. */
export class Shades {
  constructor(scene) { this.scene = scene; this.all = []; }
  set(ghosts) { const list = ghosts ? [ghosts].flat() : []; while (this.all.length < list.length) this.all.push(new Shade(this.scene)); this.all.forEach((s, i) => s.set(list[i] || null)); }
  update(dt, view, run) { for (const s of this.all) if (s.ghost) s.update(dt, view, run); }
}
