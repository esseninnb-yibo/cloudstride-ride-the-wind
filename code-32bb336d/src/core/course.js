import { clamp, rng } from './math.js';
// Movement constants shared by the simulation and the course author, so every
// gap, arc and wind band is sized in units of what the traveler can really do.
export const MOVE = Object.freeze({
  step: 1 / 120, leanMax: .66, leanAccel: 20, drag: 3.4, leanSpring: 95, leanDamp: 15.5,
  gravity: 24, leap: 8.6, glideFall: 3.3, sail: .56, coyote: .12, buffer: .15, flowSpeed: .22,
});
export const MOTE_GAP = 1.7;
export const CHEST = .95;                // light hangs at chest height
// Height of a held leap / a held glide, t seconds after take-off.
export function leapHeight(t, gravity = MOVE.gravity) { return MOVE.leap * t - gravity * t * t / 2; }
export function glideHeight(t, gravity = MOVE.gravity, fall = MOVE.glideFall) {
  const apex = MOVE.leap / gravity, top = MOVE.leap * apex / 2;
  if (t <= apex) return leapHeight(t, gravity);
  const slow = fall / gravity, dt = t - apex; // free fall until the cloak catches the air
  return dt < slow ? top - gravity * dt * dt / 2 : top - gravity * slow * slow / 2 - fall * (dt - slow);
}
// Sideways place that is centred between posts and extreme beside each of them.
function besidePost(u) { const i = Math.floor(u), sign = i % 2 ? -1 : 1; return sign * Math.sin((u - i) * Math.PI); }

/**
 * A course is plain data in path space: s forward, x to the right, y up (metres).
 * The builder is a cursor: each call appends one readable beat.
 */
export class Course {
  constructor({ seed = 1, speed = 9.5, width = 3.4, gravity = 1, world = 0, kerb = 0, length = Infinity, lead = 16 } = {}) {
    Object.assign(this, { seed, speed, width, gravity, world, kerb, length });
    this.floors = []; this.winds = []; this.drafts = []; this.obstacles = []; this.motes = [];
    this.feathers = []; this.gates = []; this.prompts = []; this.marks = [];
    this.s = 0; this.x = 0; this.w = width; this.random = rng(seed); this.open = null; this.ids = 0;
    this.extra = {}; this.finish = null;
    this.run(lead);
  }
  get g() { return MOVE.gravity * this.gravity; }
  get maxLight() { return this.motes.length; }
  /** Endless courses override these to lay more path and raise the pace. */
  ensure() {}
  speedAt() { return this.speed; }

  // --- ground -------------------------------------------------------------
  run(len) {
    const key = JSON.stringify([this.x, this.w, this.world, this.extra]);
    if (this.open && this.open.key === key) this.open.b += len;
    else { this.open = { id: ++this.ids, a: this.s, b: this.s + len, x: this.x, w: this.w, world: this.world, key, ...this.extra }; this.floors.push(this.open); }
    this.s += len; return this;
  }
  lane(len, x, w) { this.floors.push({ id: ++this.ids, a: this.s, b: this.s + len, x, w, world: this.world }); return this; }
  wide(w = this.width) { this.w = w; return this; }
  sway(amp = 0, freq = 1, phase = 0) { this.extra = amp ? { sway: { amp, freq, phase } } : {}; return this; }
  tilt(amp = 0, freq = 1, phase = 0) { this.extra = amp ? { tilt: { amp, freq, phase } } : {}; return this; }
  prompt(id, ahead = 0) { this.prompts.push({ s: this.s + ahead, id }); return this; }
  mark(id, ahead = 0) { this.marks.push({ s: this.s + ahead, id }); return this; }

  // --- light ----------------------------------------------------------------
  mote(s, x, y = CHEST) { this.motes.push({ s, x, y }); return this; }
  feather(ahead, x = 0, y = 1.15) { this.feathers.push({ s: this.s + ahead, x: this.x + x, y, i: this.feathers.length }); return this; }
  trail(len, fx = () => 0, fy = () => CHEST, from = 0) {
    const n = Math.max(2, Math.round(len / MOTE_GAP));
    for (let i = 0; i < n; i++) { const t = (i + .5) / n; this.mote(this.s + from + t * len, this.x + fx(t), fy(t)); }
    return this;
  }
  rest(len = 12) { return this.run(len); }
  line(len = 16, x = 0) { this.trail(len, () => x); return this.run(len); }
  weave(len = 44, amp = 1, waves = 1.25, phase = 0) {
    this.trail(len, (t) => Math.sin(t * Math.PI * 2 * waves + phase) * amp); return this.run(len);
  }

  // --- leaping --------------------------------------------------------------
  arc(len, dx, height) {
    // Light hangs exactly on the arc of a clean take-off, starting just before the edge.
    const lead = .7, span = len + lead + 1.1, n = Math.max(3, Math.round(span / MOTE_GAP));
    for (let i = 0; i < n; i++) {
      const d = (i + .5) / n * span, y = Math.max(0, height(d / this.speed, this.g));
      this.mote(this.s - lead + d, this.x + dx * clamp(d / span), CHEST + y);
    }
  }
  gap(len = 4.4, { dx = 0, light = true, land = 9, feather = null } = {}) {
    if (light) this.arc(len, dx, leapHeight);
    if (feather !== null) this.feather(len / 2, dx / 2 + feather, 2.5);
    this.open = null; this.s += len; this.x += dx; return this.run(land);
  }
  glide(len = 8.6, { dx = 0, light = true, land = 11, feather = null } = {}) {
    if (light) this.arc(len, dx, (t, g) => glideHeight(t, g, MOVE.glideFall * Math.sqrt(this.gravity)));
    if (feather !== null) this.feather(len * .55, dx / 2 + feather, 2.1);
    this.open = null; this.s += len; this.x += dx; return this.run(land);
  }
  /** Islands in a row: leap, land, leap again. */
  stones(count = 4, { stone = 6.5, gap = 4.4, zig = 0, w = this.w } = {}) {
    const before = this.w;
    for (let i = 0; i < count; i++) {
      const dx = zig * (i % 2 ? -1 : 1) * (i === 0 ? .5 : 1);
      this.arc(gap, dx, leapHeight); this.open = null; this.s += gap; this.x += dx; this.w = w; this.run(stone);
    }
    this.arc(gap, 0, leapHeight); this.open = null; this.s += gap; this.w = before; return this.run(10);
  }
  /** Rising air: the ground ends, a column lifts you, then a long descent through light. */
  updraft({ top = 5, rise = this.speed * (.52 + top * .072), sway = 1.1, waves = 1, feather = null, landing = 14 } = {}) {
    this.run(5); const s0 = this.s, x = this.x;
    this.drafts.push({ id: ++this.ids, a: s0 - 1.5, b: s0 + rise, x, r: 1.9, top, world: this.world });
    this.open = null;
    const n = Math.round(rise / MOTE_GAP);
    for (let i = 0; i < n; i++) { const t = (i + .5) / n; this.mote(s0 + t * rise, x + Math.sin(t * 6.3) * .35, 1 + top * lift((t * rise + 1.5) / (rise + 1.5))); }
    const fall = MOVE.glideFall * MOVE.sail * Math.sqrt(this.gravity) * 1.02 / this.speed, len = top / fall * .92;      // the light ends where the sail does
    const m = Math.round(len / MOTE_GAP);
    for (let i = 0; i < m; i++) {
      const t = (i + .5) / m;
      this.mote(s0 + rise + t * len, x + Math.sin(t * Math.PI * 2 * waves) * sway, 1 + Math.max(0, top - fall * t * len));
    }
    if (feather !== null) this.feathers.push({ s: s0 + rise + 1.5, x: x + feather, y: 1.6 + top, i: this.feathers.length });
    this.s += rise + len; return this.run(Math.max(landing, 9 + len * .38));      // riders with flow come in faster and farther
  }

  // --- wind -----------------------------------------------------------------
  /** Wind over whatever comes next, up to `len` metres. */
  gale(len, dir, power) {
    const r = this.random;
    this.winds.push({ id: ++this.ids, a: this.s, b: this.s + len, dir, power, k: [0, 1, 2, 3].map(() => .84 + r() * .24) });
    return this;
  }
  /** A river of wind across the path. Its light lies on the windward side. */
  wind(len = 34, dir = 1, power = 6.5, { light = true, x = 0, settle = 7 } = {}) {
    this.gale(len, dir, power);
    if (light) this.trail(len - 3, (t) => x - dir * Math.sin(t * Math.PI) * .5, undefined, 1.5);
    this.run(len); return settle ? this.run(settle) : this;
  }

  // --- things to dodge or thread ---------------------------------------------
  block(ahead, x, type = 'pillar', more = {}) {
    this.obstacles.push({ id: ++this.ids, type, s: this.s + ahead, x: this.x + x, ...more }); return this;
  }
  slalom(count = 4, spacing = 11, side = 1, type = 'pillar') {
    const len = count * spacing, half = this.w / 2;
    for (let i = 0; i < count; i++) this.block((i + .5) * spacing, side * (i % 2 ? -1 : 1) * half * .5, type);
    this.trail(len, (t) => -side * besidePost(t * count) * half * .56);
    return this.run(len);
  }
  /** Overhanging branches close one half of the path each. */
  branches(count = 3, spacing = 13, side = 1) {
    const len = count * spacing;
    for (let i = 0; i < count; i++) this.block((i + .5) * spacing, 0, 'branch', { side: side * (i % 2 ? -1 : 1), w: this.w });
    this.trail(len, (t) => -side * besidePost(t * count) * this.w * .29);
    return this.run(len);
  }
  /** Birds swoop across and end their dive on the side opposite the light. */
  birds(count = 3, spacing = 13, side = 1) {
    const len = count * spacing, reach = Math.min(1.15, this.w / 2 - .5);
    for (let i = 0; i < count; i++) this.block((i + .5) * spacing, 0, 'bird', { end: side * (i % 2 ? -1 : 1) * reach });
    this.trail(len, (t) => -side * besidePost(t * count) * reach * .85);
    return this.run(len);
  }
  gate(x = 0, len = 13) {
    this.gates.push({ id: ++this.ids, s: this.s + len * .55, x: this.x + x });
    this.trail(len, (t) => x * clamp(t / .5)); return this.run(len);
  }
  /** Two lanes over a void. The far lane carries more light. */
  split(len = 34, rich = 1, { feather = false } = {}) {
    this.open = null; const off = 1.55, w = 1.35, before = this.w;
    this.lane(len, this.x - off, w); this.lane(len, this.x + off, w);
    this.trail(len - 4, () => rich * off, undefined, 2);
    for (let d = 6; d < len - 4; d += 9) this.mote(this.s + d, this.x - rich * off);
    if (feather) this.feather(len * .6, -rich * off);
    this.s += len; this.w = Math.max(before, 4.8); this.run(6); this.w = before; this.open = null; return this.run(4);
  }
  beam(len = 24, w = 1.2) {
    const before = this.w; this.w = w; this.trail(len); this.run(len); this.w = before; return this.run(8);
  }
  end(len = 30) {
    this.finish = this.s + 9; this.length = this.finish; this.run(len); return this.sort();
  }
  sort() {
    for (const list of [this.motes, this.obstacles, this.gates, this.feathers, this.prompts, this.marks]) list.sort((a, b) => a.s - b.s);
    this.feathers.forEach((f, i) => { f.i = i; }); return this;
  }
}
/** How far a column of air has carried you, u = 0 at its near side, 1 at its far side. */
export const lift = (u) => { const t = clamp(u); return t * t * (3 - 2 * t); };
/** Sideways place of a thing when the traveler is `gap` metres in front of it. */
export function spotOf(o, gap) {
  if (o.type !== 'bird') return o.x;
  return o.x + o.end * Math.cos(clamp(gap, 0, 15) / 15 * Math.PI);
}
export function windAt(course, s) {
  for (const w of course.winds) if (s >= w.a && s <= w.b) {
    const u = (s - w.a) / (w.b - w.a) * 3, i = Math.min(2, Math.floor(u)), f = u - i, m = f * f * (3 - 2 * f);
    const edge = Math.min(1, (s - w.a) / 2.2, (w.b - s) / 2.2);
    return { zone: w, force: w.dir * w.power * (w.k[i] * (1 - m) + w.k[i + 1] * m) * Math.max(.25, edge) };
  }
  return null;
}
