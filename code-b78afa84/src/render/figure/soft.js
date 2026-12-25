import * as T from '../../../vendor/three.module.js';
// Verlet cloth and hair. Both live in the traveler's own space, so running, falling and side wind
// arrive as moving air instead of as motion of the whole scene.
const STEP = 1 / 90, v = new T.Vector3();
class Soft {
  constructor(count) { this.p = new Float32Array(count * 3); this.q = new Float32Array(count * 3); this.links = []; this.carry = 0; this.first = true; }
  /** Links as flat numbers: this loop runs a few hundred thousand times a second. */
  pack() { const n = this.links.length, ends = this.ends = new Uint16Array(n * 2), rest = this.rest = new Float32Array(n), stiff = this.stiff = new Float32Array(n); this.links.forEach(([a, b, r, s], i) => { ends[i * 2] = a * 3; ends[i * 2 + 1] = b * 3; rest[i] = r; stiff[i] = s * .5; }); }
  link(a, b, stiff = 1) { const p = this.p; this.links.push([a, b, Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]), stiff]); }
  settle() { this.q.set(this.p); }
  advance(dt, air, passes, pins, collide, drag, weight) {
    if (!this.ends) this.pack(); const { ends, rest, stiff } = this, count = rest.length; this.carry = Math.min(this.carry + dt, STEP * 4);
    while (this.carry >= STEP) {
      this.carry -= STEP; const p = this.p, q = this.q, n = p.length / 3;
      for (let i = 0; i < n; i++) {
        const k = i * 3, vx = (p[k] - q[k]) / STEP, vy = (p[k + 1] - q[k + 1]) / STEP, vz = (p[k + 2] - q[k + 2]) / STEP, w = air(i); const d = drag;
        const ax = (w[0] - vx) * d, ay = (w[1] - vy) * d - weight, az = (w[2] - vz) * d;
        q[k] = p[k]; q[k + 1] = p[k + 1]; q[k + 2] = p[k + 2]; p[k] += vx * STEP * .985 + ax * STEP * STEP; p[k + 1] += vy * STEP * .985 + ay * STEP * STEP; p[k + 2] += vz * STEP * .985 + az * STEP * STEP;
      }
      for (let r = 0; r < Math.min(passes, this.passes || 3); r++) {
        pins();
        for (let l = 0; l < count; l++) {
          const i = ends[l * 2], j = ends[l * 2 + 1], dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (d - rest[l]) / d * stiff[l];
          p[i] += dx * f; p[i + 1] += dy * f; p[i + 2] += dz * f; p[j] -= dx * f; p[j + 1] -= dy * f; p[j + 2] -= dz * f;
        }
        collide?.(p);
      }
      pins();
    }
  }
}

/** The cloak: cloth on the shoulders that opens into a glider between the arms. */
export class Cape {
  constructor(material, { length = 1.05, top = .60, bottom = 1.22, cols = 17, rows = 13 } = {}) {
    this.cols = cols; this.rows = rows; const n = cols * rows, soft = this.soft = new Soft(n), uv = [], idx = [], p = soft.p; this.at = (c, r) => r * cols + c;
    this.pin = []; for (let c = 0; c < cols; c++) { const a = (c / (cols - 1) - .5) * 3.5; this.pin.push(new T.Vector3(Math.sin(a) * .205, 1.665 - .03 * Math.cos(a), Math.cos(a) * .115 + .015)); }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const t = r / (rows - 1), u = c / (cols - 1) - .5, i = this.at(c, r) * 3, w = top + (bottom - top) * t; p[i] = u * w * 1.02; p[i + 1] = 1.66 - t * length; p[i + 2] = .15 + .10 * Math.cos(u * 3) + t * .06; uv.push(u + .5, 1 - t); }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const a = this.at(c, r); if (c + 1 < cols) soft.link(a, a + 1, .9); if (c + 2 < cols) soft.link(a, a + 2, .12); if (r + 1 < rows) { soft.link(a, a + cols, 1); if (c + 1 < cols) { soft.link(a, a + cols + 1, .5); soft.link(a + 1, a + cols, .5); idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1); } } if (r + 2 < rows) soft.link(a, a + cols * 2, .3); }
    const g = this.geometry = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aTint', new T.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setIndex(idx); g.computeVertexNormals();
    this.mesh = new T.Mesh(g, material); this.mesh.frustumCulled = false; this.open = 0; soft.settle(); this.hands = [new T.Vector3(), new T.Vector3()]; this.shoulders = this.pin.map((x) => x.clone());
  }
  /** air: apparent wind in traveler space; open: 0 cloak … 1 glider; hands: wrist positions. */
  update(dt, time, body, air, open, hands) {
    this.open = open; const { cols, rows } = this, soft = this.soft, sh = this.shoulders; this.pin.forEach((x, i) => sh[i].copy(x).applyMatrix4(body)); if (hands) { this.hands[0].copy(hands[0]); this.hands[1].copy(hands[1]); }
    const gust = Math.hypot(air.x, air.y, air.z), w = [0, 0, 0], back = v.set(0, 1.1, .16).applyMatrix4(body).clone(), hip = v.set(0, .75, .19).applyMatrix4(body).clone();
    const pins = () => {
      const p = soft.p; for (let c = 0; c < cols; c++) { const i = c * 3; p[i] = sh[c].x; p[i + 1] = sh[c].y; p[i + 2] = sh[c].z; }
      if (open > .02) for (const side of [0, 1]) { const c = side ? cols - 1 : 0, from = sh[c], to = this.hands[side]; for (let r = 1; r <= 5; r++) { const i = this.at(c, r) * 3, t = r / 5, k = open * .55; p[i] += (from.x + (to.x - from.x) * t - p[i]) * k; p[i + 1] += (from.y + (to.y - from.y) * t - p[i + 1]) * k; p[i + 2] += (from.z + .03 + (to.z - from.z) * t - p[i + 2]) * k; } }
    };
    const collide = (p) => { for (let i = cols * 3; i < p.length; i += 3) { const y = p[i + 1], x = p[i]; if (Math.abs(x) > .30) continue; const f = Math.max(0, Math.min(1, (back.y - y) / Math.max(.05, back.y - hip.y))), z = back.z + (hip.z - back.z) * f, wall = z - Math.max(0, Math.abs(x) - .12) * .8; if (p[i + 2] < wall && y > .1) p[i + 2] += (wall - p[i + 2]) * .8; if (y < .04) p[i + 1] = .04; } };
    soft.advance(dt, (i) => { const r = Math.floor(i / cols), c = i % cols, t = r / rows, wave = Math.sin(time * 8.3 - r * .75 + c * .32) * .13 + Math.sin(time * 5.1 - r * .4 - c * .55) * .10; w[0] = air.x + gust * wave * .5 * t; w[1] = air.y + gust * (wave * .6 + open * .10) * t; w[2] = air.z * (1 + wave * .3); return w; }, 3, pins, collide, 1.55, 8.4);
    this.geometry.attributes.position.needsUpdate = true; this.geometry.computeVertexNormals();
  }
  /** Lower corners, for the light trails. */
  corner(side, out) { const i = this.at(side ? this.cols - 1 : 0, this.open > .5 ? 5 : this.rows - 1) * 3, p = this.soft.p; return out.set(p[i], p[i + 1], p[i + 2]); }
}

/** Locks of hair as tapering blades on small chains. roots: [{at:[x,y,z] in head space, dir:[x,y,z], len, width}] */
export class Hair {
  constructor(roots, colours, material, nodes = 7) {
    this.roots = roots; this.nodes = nodes; const n = roots.length * nodes, soft = this.soft = new Soft(n), ring = this.ring = 5; this.head = new T.Vector3();
    roots.forEach((o, j) => { for (let k = 0; k < nodes; k++) { const i = (j * nodes + k) * 3, d = o.len * k / (nodes - 1); soft.p[i] = o.at[0] + o.dir[0] * d; soft.p[i + 1] = 1.94 + o.at[1] + o.dir[1] * d; soft.p[i + 2] = o.at[2] + o.dir[2] * d; } for (let k = 0; k < nodes - 1; k++) { soft.link(j * nodes + k, j * nodes + k + 1, 1); if (k + 2 < nodes) soft.link(j * nodes + k, j * nodes + k + 2, .22); } });
    const [mid, dark, light] = colours.map((c) => new T.Color(c)), pos = new Float32Array(n * ring * 3), tint = [], uv = [], idx = [], c = new T.Color();
    roots.forEach((o, j) => { for (let k = 0; k < nodes; k++) for (let r = 0; r < ring; r++) { const t = k / (nodes - 1), face = Math.sin(r / (ring - 1) * Math.PI); c.copy(mid).lerp(dark, .5 * (1 - face) + .25 * (1 - t) + (j % 3) * .07).lerp(light, face * (.20 + .55 * Math.exp(-(((t - .30) / .13) ** 2)))); tint.push(c.r, c.g, c.b); uv.push(r / (ring - 1), t); if (k < nodes - 1 && r < ring - 1) { const a = (j * nodes + k) * ring + r; idx.push(a, a + ring, a + 1, a + 1, a + ring, a + ring + 1); } } });
    const g = this.geometry = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('aTint', new T.Float32BufferAttribute(tint, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); this.mesh = new T.Mesh(g, material); this.mesh.frustumCulled = false; soft.settle();
    this.t = new T.Vector3(); this.o = new T.Vector3(); this.b = new T.Vector3(); this.draw(new T.Matrix4());
  }
  update(dt, time, head, air, lift = 0) {
    this.lift = lift; const { nodes, roots, soft } = this, w = [0, 0, 0], gust = Math.hypot(air.x, air.y, air.z), base = roots.map((o) => v.set(...o.at).applyMatrix4(head).toArray()), next = roots.map((o) => v.set(o.at[0] + o.dir[0] * o.len / (nodes - 1), o.at[1] + o.dir[1] * o.len / (nodes - 1), o.at[2] + o.dir[2] * o.len / (nodes - 1)).applyMatrix4(head).toArray()), mid = this.head.set(0, -.02, 0).applyMatrix4(head);
    soft.advance(dt, (i) => { const j = Math.floor(i / nodes), k = i % nodes, wave = Math.sin(time * 7.1 - k * .8 + j * 1.7) * .16; w[0] = air.x * .9 + gust * wave * .6; w[1] = air.y + gust * wave * .3 + lift * 2.2; w[2] = air.z * .82; return w; }, 3, () => { const p = soft.p; for (let j = 0; j < roots.length; j++) { const i = j * nodes * 3; for (let a = 0; a < 3; a++) { p[i + a] = base[j][a]; p[i + 3 + a] += (next[j][a] - p[i + 3 + a]) * .7; } } }, (p) => {
      for (let i = 0; i < p.length; i += 3) { const dx = p[i] - mid.x, dy = p[i + 1] - mid.y, dz = p[i + 2] - mid.z, d = Math.sqrt(dx * dx * 36.73 + dy * dy * 27.7 + dz * dz * 41.62); if (d < 1 && d > .01) { const k = .6 * (1 / d - 1); p[i] += dx * k; p[i + 1] += dy * k; p[i + 2] += dz * k; } if (p[i + 1] < mid.y - .2 && Math.abs(p[i] - mid.x) < .24 && p[i + 2] < mid.z + .17) p[i + 2] += (mid.z + .17 - p[i + 2]) * .5; }
    }, 1.35, 8.2); this.draw(head);
  }
  draw(head) {
    const { nodes, roots, ring, soft, t, o, b } = this, p = soft.p, out = this.geometry.attributes.position.array, mid = v.set(0, 0, 0).applyMatrix4(head); const mx = mid.x, mz = mid.z;
    for (let j = 0; j < roots.length; j++) for (let k = 0; k < nodes; k++) {
      const i = (j * nodes + k) * 3, a = Math.max(0, k - 1), c = Math.min(nodes - 1, k + 1), ia = (j * nodes + a) * 3, ic = (j * nodes + c) * 3, u = k / (nodes - 1), w = roots[j].width * (.62 + .62 * Math.sin(Math.min(1, u * 1.5 + .12) * Math.PI * .62)) * Math.pow(1 - u, .55);
      t.set(p[ic] - p[ia], p[ic + 1] - p[ia + 1], p[ic + 2] - p[ia + 2]).normalize(); o.set(p[i] - mx, .15, p[i + 2] - mz + .10).normalize(); b.crossVectors(t, o).normalize(); o.crossVectors(b, t).normalize();
      for (let r = 0; r < ring; r++) { const f = r / (ring - 1) * 2 - 1, h = (1 - f * f) * w * .42, q = ((j * nodes + k) * ring + r) * 3; out[q] = p[i] + b.x * f * w + o.x * h; out[q + 1] = p[i + 1] + b.y * f * w + o.y * h; out[q + 2] = p[i + 2] + b.z * f * w + o.z * h; }
    }
    this.geometry.attributes.position.needsUpdate = true; this.geometry.computeVertexNormals();
  }
}
