import { noise } from '../core/math.js';
// Path space (s forward, x right, y up) laid along a gently winding route in the sky.
// Only the picture bends: the simulation and its course stay straight.
export class Route {
  constructor(seed = 1, bend = 1) { this.seed = seed % 997; this.bend = bend; this.p = [{ X: 0, Z: 0, yaw: this.yawAt(0), h: this.hillAt(0) }]; }
  yawAt(s) { return this.bend * (.34 * noise(s / 70, this.seed) + .22 * noise(s / 160, this.seed + 40)) * Math.min(1, s / 60 + .1); }
  hillAt(s) { return 2.1 * noise(s / 85, this.seed + 80) + .8 * noise(s / 34, this.seed + 120); }
  ensure(i) {
    while (this.p.length <= i + 1) {
      const k = this.p.length, a = this.p[k - 1], yaw = this.yawAt(k), mid = (a.yaw + yaw) / 2;
      this.p.push({ X: a.X + Math.sin(mid), Z: a.Z - Math.cos(mid), yaw, h: this.hillAt(k) });
    }
  }
  at(s, out = {}) {
    if (s < 0) { const a = this.p[0]; out.X = a.X + Math.sin(a.yaw) * s; out.Z = a.Z - Math.cos(a.yaw) * s; out.yaw = a.yaw; out.h = a.h; out.pitch = 0; return out; }
    const i = Math.floor(s), f = s - i; this.ensure(i + 1); const a = this.p[i], b = this.p[i + 1];
    out.X = a.X + (b.X - a.X) * f; out.Z = a.Z + (b.Z - a.Z) * f; out.yaw = a.yaw + (b.yaw - a.yaw) * f; out.h = a.h + (b.h - a.h) * f; out.pitch = b.h - a.h; return out;
  }
  /** World position of a path-space point. */
  place(s, x, y, v) {
    const p = this.at(s, this.tmp ||= {}); return v.set(p.X + Math.cos(p.yaw) * x, p.h + y, p.Z + Math.sin(p.yaw) * x);
  }
}
