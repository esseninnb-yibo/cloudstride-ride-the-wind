import { approach, clamp, rng } from './math.js';
// Movement constants shared by the simulation and the course author, so every
// gap, arc and wind band is sized in units of what the traveler can really do.
export const MOVE = Object.freeze({
  step: 1 / 120, leanMax: .66, leanAccel: 20, drag: 3.4, leanSpring: 95, leanDamp: 15.5,
  gravity: 24, leap: 8.6, glideFall: 3.3, sail: .56, coyote: .12, buffer: .15, flowSpeed: .22,
});
/** What wings can do in open sky, where there is no path: metres and seconds. */
export const SKY = Object.freeze({
  sink: 1.35, plunge: 15, dive: 11, hang: .18,        // open wings sink slowly; closed ones hang for a moment, then fall
  gain: .8, most: 9, climb: 1.45, rise: 8.5, fade: .8,   // falling becomes speed, speed becomes height
  beat: 4.6, rest: .95, quick: .27,                   // one beat of the wings, how long until the next one is as strong, and how short it has to be: closed for longer is a dive
  bank: 1.15, drag: 2.6, half: 5.4, curve: .27,       // steering, how far to either side the sky goes, and how steep a curve may be
  low: -3.4, top: 15, reach: .55, ride: 3.4,          // riding the wind lifts you, metres a second
});
/** Where the wind parts on the endless way: metres from the middle to each of the two rings, and how wide a ring is. */
export const FORK = Object.freeze({ out: 2.95, r: 2.6 });
export const MOTE_GAP = 1.7, SKY_GAP = 2.3;
export const CHEST = .95;                // light hangs at chest height
/**
 * What hangs across the way, and how high its lower edge is (y). Whoever crouches always gets through. There are three kinds of it:
 * wall: it reaches far up, and no leap leads over it, not even where everything is light.
 * low: a thin bar. Duck, or leap over it in the right moment (low: how high its upper edge is).
 * loose: the same bar, but behind it the stones are loose up to the next edge. They carry whoever runs across them, and nobody who comes down on them from above: so it is duck, then leap.
 * tall, tucked: how tall a traveler is, standing and crouching. light: how low the light hangs there.
 */
export const LINTEL = Object.freeze({ y: 1.25, low: 1.36, tall: 1.72, tucked: 1.02, light: .42 });
export const hangs = (o) => o.type === 'lintel';
const WARN = 2.7, HUNG = { wall: {}, low: { low: true }, loose: { low: true, loose: true } }, FIRM = .5;       // seconds before loose stones in which it is said what they are; what a thing is told about its kind; metres of firm ground behind the bar
/** Seconds a body needs, however fast the wind blows: from something above you to the next edge (stand up, open your arms), from the ground under your feet to the next thing above you (arms in, bend your knees), and from one of them to the next. */
export const KNEES = Object.freeze({ up: 1.12, down: 1.4, again: 1.6 });
/** Smoke across the way: how deep a bank of it is, and how many metres before you the light in your hand has pushed it open. */
export const SMOKE = Object.freeze({ deep: 9, open: 4.6 });
/** Seconds from the moment in which you see a thing for the first time to the moment in which you have answered it: the eyes and the head, a camera that is a little late, and then the knees, the arms, or a step to the side. */
export const LOOK = Object.freeze({ duck: 1.25, leap: 1.15, side: 1.4 });
// Height of a held leap / a held glide, t seconds after take-off.
export function leapHeight(t, gravity = MOVE.gravity) { return MOVE.leap * t - gravity * t * t / 2; }
export function glideHeight(t, gravity = MOVE.gravity, fall = MOVE.glideFall) {
  const apex = MOVE.leap / gravity, top = MOVE.leap * apex / 2;
  if (t <= apex) return leapHeight(t, gravity);
  const slow = fall / gravity, dt = t - apex; // free fall until the cloak catches the air
  return dt < slow ? top - gravity * dt * dt / 2 : top - gravity * slow * slow / 2 - fall * (dt - slow);
}
/** Seconds a held leap ('j') or a held flight ('g') stays in the air. */
export function airtime(move, gravity = 1) { const g = MOVE.gravity * gravity, fall = MOVE.glideFall * Math.sqrt(gravity), apex = MOVE.leap / g, slow = fall / g; return move === 'j' ? 2 * apex : apex + slow + (MOVE.leap * apex - g * slow * slow) / 2 / fall; }
/**
 * One step on wings, used by the rules and by whoever hangs up the light, so that the light always lies on a line that can be flown.
 * w: { y, vy, v, fold: seconds with closed wings, breath: 0..1 }. base is the speed without dive or gust, soft how well the sea of clouds carries.
 * Returns 'beat' or 'swoop' in the moment when the wings open again.
 */
export function wings(w, open, base, dt, { sink = SKY.sink, lift = 0, soft = 1, power = 1 } = {}) {
  let done = null; const thin = clamp((SKY.top - w.y) / 3); w.breath = Math.min(1, w.breath + dt / SKY.rest);
  if (open) {
    if (w.fold > 0) {
      const quick = clamp(1 - (w.fold - SKY.quick) / .16); if (w.v - base > 3 && quick < .5) done = 'swoop'; else if (w.breath > .3) done = 'beat';
      if (quick) w.vy += (Math.max(w.vy, -1) + SKY.beat * power * w.breath * thin - w.vy) * quick; w.breath *= 1 - quick;
    }
    w.fold = 0; const near = 1 - soft * clamp((3 - w.y) / 4.6) * .65, goal = Math.min(SKY.rise, Math.max(0, w.v - base) * SKY.climb) * thin - sink * near + lift * (lift > 0 ? thin : 1);
    w.vy = approach(w.vy, goal, w.vy < goal ? 6 : 3, dt); w.v = approach(w.v, base, w.v > base ? SKY.fade : 2.6, dt);
  } else {
    w.fold += dt; if (w.fold < SKY.hang) w.vy = approach(w.vy, Math.min(w.vy, 0), 5, dt); else w.vy = Math.max(-SKY.dive, w.vy - SKY.plunge * dt);
    w.v = Math.min(Math.max(w.v, base + SKY.most), w.v + Math.max(0, -w.vy) * SKY.plunge * SKY.gain / Math.max(6, w.v) * dt); if (w.v < base) w.v = approach(w.v, base, 2.6, dt);
  }
  return done;
}
/** An old arch that stands in the sea of clouds, high enough for a flight at height y: its size, half its opening, and how high the opening goes. */
export function archAt(y) { const top = Math.max(9, y + 4.6), high = (top + 5) / .84, wide = high * .672; return { high, wide, half: wide * .21, top }; }
/** Cut-outs of each world that may float in the way, with their width for a height of one. The solid part is a good two thirds of the picture. */
export const ROCKS = [[['w0-b', .652], ['w0-c', .70]], [['w1-a', .669], ['w1-b', .775]], [['w2-b', .381], ['w2-a', .578]], [['w3-a', .788]], [['w4-a', .4545], ['w4-c', .379]], [['w5-c', .326], ['w5-d', .492], ['w5-a', .55]]];
// Sideways place that is centred between posts and extreme beside each of them.
function besidePost(u) { const i = Math.floor(u), sign = i % 2 ? -1 : 1; return sign * Math.sin((u - i) * Math.PI); }

/**
 * A course is plain data in path space: s forward, x to the right, y up (metres).
 * The builder is a cursor: each call appends one readable beat.
 */
export class Course {
  constructor({ seed = 1, speed = 9.5, width = 3.4, gravity = 1, world = 0, kerb = 0, length = Infinity, lead = 16, dawn = .08, brim = 0, slim = false, clear = 1.6 } = {}) {
    Object.assign(this, { seed, speed, width, gravity, world, kerb, length, dawn, brim, slim, clear });       // dawn: how much colour the sky has before you begin; brim: metres of ground on both sides beyond the place where light and things lie. The less the wind holds you at the edge (core/sim.js, LADDER), the more of it there is; slim: the same way with nothing beyond that place, for whoever is held; clear: how much more time than needed (LOOK) you have for what appears behind smoke
    this.floors = []; this.winds = []; this.drafts = []; this.obstacles = []; this.motes = [];
    this.feathers = []; this.gates = []; this.prompts = []; this.marks = []; this.skies = []; this.rings = []; this.smokes = []; this.way = []; this.ref = null;
    this.s = 0; this.x = 0; this.w = width; this.random = rng(seed); this.open = null; this.ids = 0;
    this.extra = {}; this.finish = null;
    this.run(lead);
  }
  get g() { return MOVE.gravity * this.gravity; }
  get maxLight() { return this.motes.length; }
  /** The ground there really is beyond the light and the things. */
  get bank() { return this.slim ? 0 : this.brim; }
  /** Endless courses override these to lay more path and raise the pace. */
  ensure() {}
  speedAt() { return this.speed; }

  // --- ground -------------------------------------------------------------
  run(len) {
    const w = this.w + 2 * this.bank, key = JSON.stringify([this.x, w, this.world, this.extra]);
    if (this.open && this.open.key === key) this.open.b += len;
    else { this.open = { id: ++this.ids, a: this.s, b: this.s + len, x: this.x, w, world: this.world, key, ...this.extra }; this.floors.push(this.open); }
    this.s += len; return this;
  }
  lane(len, x, w) { this.floors.push({ id: ++this.ids, a: this.s, b: this.s + len, x, w, world: this.world }); return this; }
  wide(w = this.width) { this.w = w; return this; }
  sway(amp = 0, freq = 1, phase = 0) { this.extra = amp ? { sway: { amp, freq, phase } } : {}; return this; }
  tilt(amp = 0, freq = 1, phase = 0) { this.extra = amp ? { tilt: { amp, freq, phase } } : {}; return this; }
  prompt(id, ahead = 0) { this.prompts.push({ s: this.s + ahead, id }); return this; }
  mark(id, ahead = 0) { this.marks.push({ s: this.s + ahead, id }); return this; }
  /** Loose stones, see LINTEL. They begin right behind a low bar and end at an edge. */
  loosen(len) { this.run(FIRM); const was = this.extra; this.extra = { loose: true }; this.run(len - FIRM); this.extra = was; return this; }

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

  // --- open sky ---------------------------------------------------------------
  /** The path ends, the sky begins. soft: how well the sea of clouds carries whoever is low, 1 to 0. */
  sky({ soft = 1 } = {}) { this.open = null; this.skies.push({ a: this.s - .4, b: Infinity, soft, x: this.x }); this.ref = { y: 0, vy: 0, v: this.speed * 1.12, fold: 0, breath: 1 }; return this; }
  /** The way of a flight, [s, x, y] of its middle, and a light on it. */
  hang(s, x, y, light) { this.way.push([s, x, CHEST + y]); if (light) this.mote(s, x, CHEST + y); }
  /** A column of rising air in the middle of the flight, r metres wide to each side. */
  thermal({ top = 9, r = 2.7, light = true } = {}) {
    const w = this.ref, from = w.y, rise = this.speed * (.55 + Math.max(0, top - from) * .08), n = Math.round(rise / SKY_GAP), a = this.s;
    this.drafts.push({ id: ++this.ids, a, b: a + rise, x: this.x, r, top, world: this.world, sky: true });
    for (let i = 0; i < n; i++) { const t = (i + .5) / n; this.hang(a + t * rise, this.x + Math.sin(t * 6.3) * .5, from + (top - from) * lift(t), light); }
    w.y = top; w.vy = 0; w.fold = 0; w.breath = 1; w.v = this.speed * 1.12; this.s += rise; return this;
  }
  /**
   * A stretch of flight. to: sideways place at its end; sway and waves: curves on the way; fold: [from, to] in metres with closed wings; beat: places where the wings beat;
   * until: fly on until this height; wind: [direction, power]; rings, arches and birds: places on the way, 0..1;
   * rocks: [place, side, height, room between it and the light, up]; feather: [place, sideways, up].
   */
  soar(len = 40, { to = this.x, sway = 0, waves = 1, fold = [], beat = [], until = null, wind = null, rings = [], arches = [], r = 1.9, birds = [], rocks = [], light = true, feather = null } = {}) {
    sway = Math.sign(sway) * Math.min(Math.abs(sway), SKY.curve * len / (Math.PI * 2 * waves)); const w = this.ref, a = this.s, x0 = this.x, line = [], dt = 1 / 60, base = this.speed * 1.12, sink = SKY.sink * Math.sqrt(this.gravity), soft = until === null ? this.skies.at(-1).soft : 0; let d = 0;
    while (until === null ? d < len : w.y > until && d < 400) { const closed = fold.some(([p, q]) => d >= p && d < q) || beat.some((p) => d >= p && d < p + 2.2); wings(w, !closed, base, dt, { sink, soft, lift: wind && d > 9 && d < len - 3 ? SKY.ride * .8 : 0 }); w.y += w.vy * dt; d += w.v * dt; line.push([d, w.y]); } len = d;
    const at = (t) => { const p = t * len; let i = line.findIndex((q) => q[0] >= p); if (i < 0) i = line.length - 1; return line[i][1]; }, side = (t) => x0 + (to - x0) * t * t * (3 - 2 * t) + Math.sin(t * Math.PI * 2 * waves) * sway - (wind ? wind[0] * Math.sin(t * Math.PI) * .7 : 0), n = Math.round(len / SKY_GAP), hoops = [...rings.map((t) => [t, r]), ...arches.map((t) => [t, 0, archAt(at(t))])];
    if (wind) { this.gale(len, wind[0], wind[1]); this.winds.at(-1).high = Array.from({ length: Math.ceil(len / 4) + 1 }, (_, i) => at(Math.min(1, i * 4 / len))); }
    for (let i = 0; i < n; i++) { const t = (i + .5) / n; this.hang(a + t * len, side(t), at(t), light && !hoops.some(([q]) => Math.abs(q - t) * len < 1.3)); }
    for (const [t, r, arch] of hoops) this.rings.push({ id: ++this.ids, s: a + t * len, x: side(t), y: CHEST + at(t), r, arch });
    for (const [t, end = 1] of birds) this.obstacles.push({ id: ++this.ids, type: 'bird', s: a + t * len, x: side(t), y: at(t), end: end * 1.5 });
    for (const [t, dir, h = 9, room = 1.7, up = 0] of rocks) { const kinds = ROCKS[this.world], [file, wide] = kinds[++this.ids % kinds.length], w = h * wide; this.obstacles.push({ id: this.ids, type: 'rock', s: a + t * len, x: side(t) + dir * (room + w * .36), y: CHEST + at(t) + up, file, w, h, half: w * .36, tall: h * .42 }); }
    if (feather) this.feathers.push({ s: a + feather[0] * len, x: side(feather[0]) + (feather[1] || 0), y: CHEST + at(feather[0]) + (feather[2] || 0), i: this.feathers.length });
    this.s += len; this.x = to; return this;
  }
  /** An island to touch down on, or to skim over. */
  isle(len = 16, w = 4.4) { const before = this.w; this.open = null; this.w = w; this.trail(len - 5, undefined, undefined, 3); this.run(len); this.open = null; this.w = before; this.ref = { y: 0, vy: 0, v: this.speed * 1.12, fold: 0, breath: 1 }; return this; }
  /** Solid ground again. */
  shore(len = 14, w = 5) { this.skies.at(-1).b = this.s; this.ref = null; this.open = null; const before = this.w; this.w = w; this.run(len); this.w = before; return this; }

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
  /** Metres from one thing you step aside for to the next one on the other side: a body needs its time for that, even in full flow, and more of it where nothing is forgiven. */
  stride(spacing) { return this.brim ? Math.max(spacing, this.speed * (1 + MOVE.flowSpeed) * (1.05 + .45 * this.brim)) : spacing; }
  block(ahead, x, type = 'pillar', more = {}) {
    this.obstacles.push({ id: ++this.ids, type, s: this.s + ahead, x: this.x + x, ...more }); return this;
  }
  slalom(count = 4, spacing = 11, side = 1, type = 'pillar') {
    spacing = this.stride(spacing); const len = count * spacing, half = this.w / 2;
    for (let i = 0; i < count; i++) this.block((i + .5) * spacing, side * (i % 2 ? -1 : 1) * half * .5, type);
    this.trail(len, (t) => -side * besidePost(t * count) * half * .56);
    return this.run(len);
  }
  /** Overhanging branches close one half of the path each. */
  branches(count = 3, spacing = 13, side = 1) {
    spacing = this.stride(spacing); const len = count * spacing;
    for (let i = 0; i < count; i++) this.block((i + .5) * spacing, 0, 'branch', { side: side * (i % 2 ? -1 : 1), w: this.w + 2 * this.bank });
    this.trail(len, (t) => -side * besidePost(t * count) * this.w * .29);
    return this.run(len);
  }
  /** Birds swoop across and end their dive on the side opposite the light. */
  birds(count = 3, spacing = 13, side = 1) {
    spacing = this.stride(spacing); const len = count * spacing, reach = Math.min(1.15, this.w / 2 - .5);
    for (let i = 0; i < count; i++) this.block((i + .5) * spacing, 0, 'bird', { end: side * (i % 2 ? -1 : 1) * reach });
    this.trail(len, (t) => -side * besidePost(t * count) * reach * .85);
    return this.run(len);
  }
  /**
   * Something hangs across the whole way, so low that you have to crouch. The light goes down before it, and so do you.
   * row: so many of them close behind each other, `close` metres apart: you stay down until you are through. Each of them knows the how-manieth it is and how far away the next one is. lead, tail: metres of path before the first and behind the last. kind: wall, low or loose, see LINTEL.
   */
  under(count = 3, spacing = 15, { row = 1, close = 3.2, sway = 0, kind = 'wall', lead = (spacing - (row - 1) * close) / 2, tail = lead } = {}) {
    const long = (row - 1) * close, len = lead + (count - 1) * spacing + long + tail, at = (i) => lead + i * spacing, dip = (d) => { let k = 0; for (let i = 0; i < count; i++) k = Math.max(k, clamp(1.9 - Math.max(at(i) - d, d - at(i) - long) / 1.6)); return k; };
    for (let i = 0; i < count; i++) for (let j = 0; j < row; j++) this.block(at(i) + j * close, 0, 'lintel', { ...HUNG[kind], ...(row > 1 ? { nth: j, next: j < row - 1 ? close : 0 } : {}) });
    this.trail(len, (t) => sway * besidePost((t * len - lead - long / 2) / spacing + 1) * (1 - dip(t * len)), (t) => CHEST + (LINTEL.light - CHEST) * dip(t * len));
    return kind === 'loose' ? this.run(len - tail).loosen(tail) : this.run(len);
  }
  /**
   * Knees and wings in turns, at the pace of a body. One letter for each move: d down under a wall, l under a low bar or over it, t under a low bar with loose stones behind it, and then there has to be an edge, s down and stay for a whole row, j up and leap, g up and a long flight. 'ddjd' is two of them one after the other, a leap, and down once more.
   * gap, far: how wide a leap and a flight are, past: and how wide a leap from loose stones; stones: seconds of loose stones before it, and where everything is light it takes more of them, or a leap leads over bar, stones and gap at once; dx: how far the next island lies to the side, in turns; row, close: what a whole row is made of; lead: seconds before the first of them; land: metres behind the last leap; hint: say what to do; warn: say it before the first loose stones.
   */
  dance(moves, { gap = 4.6, far = 9, past = gap, stones = KNEES.up, dx = 0, land = 10, row = 3, close = .34 * this.speed, lead = KNEES.up, down = KNEES.down, hint = false, warn = false, ...more } = {}) {
    const v = this.speed, parts = moves.match(/d+|./g), low = (part) => !!part && 'dlts'.includes(part[0]); parts.forEach((part, i) => {
      if (!low(part)) { const len = part === 'g' ? far : parts[i - 1] === 't' ? past : gap; this[part === 'j' ? 'gap' : 'glide'](len, { dx, land: low(parts[i + 1]) ? Math.max(0, airtime(part, this.gravity) * v * (1 + MOVE.flowSpeed) - len) : land }); dx = -dx; return; }
      const from = (i ? down : lead) * v; if (hint) { this.prompt(part[0] === 's' ? 'stay' : 'duck', from - (i ? 1.5 : 2.5) * v); hint = false; }
      if (warn && part[0] === 't') { this.prompt('loose', from - WARN * v); warn = false; }
      this.under(part[0] === 's' ? 1 : part.length, KNEES.again * v, { ...more, kind: { l: 'low', t: 'loose' }[part[0]] || 'wall', row: part[0] === 's' ? row : 1, close, lead: from, tail: (part[0] === 't' ? stones : KNEES.up) * v });
    }); return this;
  }
  /**
   * What a body does, one move after the other; ground, things and light follow from it. moves: [move, seconds since the last one was over, more], at full pace, and core/moves.js knows how many seconds a body needs.
   * x: step aside (as: pillar, branch or bird; r: how far out it stands), o: through an arch, d: duck, s: stay down for a row of so many, j: leap, g: long flight (wide: how far, in seconds; dx: how far the next ground lies to the side; gust: [direction, power] of wind that blows across it; plume: a golden feather over it).
   * What lasts (last: seconds) is a move too: w and v, wind from one side or from both in turns (dir, power), n, a narrow bridge (w: how wide), m, ground that sways or tilts (sway, tilt), y, two lanes, u, rising air (top).
   * side: where the first thing stands, then in turns. kind: what hangs there, see LINTEL; loose stones need an edge as the next move. hint: say what to do before the first thing to duck under, warn: and before the first loose stones. tail: seconds behind the last move.
   */
  phrase(moves, { side = 1, tail = .5, hint = false, warn = false } = {}) {
    const v = this.speed, pace = v * (1 + MOVE.flowSpeed), half = this.w / 2; let keys = [], low = [], from = this.s, x0 = this.x, loose = false; const at = (x) => keys.push([this.s, x]), start = (s) => { from = s; x0 = this.x; keys = [[this.s, 0]]; low = []; };
    const hang = (to) => { const n = Math.max(0, Math.round((to - from) / MOTE_GAP)); for (let i = 0; i < n; i++) { const s = from + (i + .5) / n * (to - from); let k = keys.findIndex((q) => q[0] > s), x = keys.at(-1)[1], dip = 0; if (k > 0) { const [a, p] = keys[k - 1], [b, q] = keys[k], t = (s - a) / (b - a); x = p + (q - p) * t * t * (3 - 2 * t); } else if (!k) x = keys[0][1]; for (const [a, b] of low) dip = Math.max(dip, clamp(1.9 - Math.max(a - s, s - b) / 1.6)); this.mote(s, x0 + x, CHEST + (LINTEL.light - CHEST) * dip); } };
    start(this.s); for (const [move, wait, { as = 'pillar', row = 3, close = .34 * v, wide = null, dx = 0, r = 1, gust = null, plume = false, shut = 0, kind = 'wall', ...more } = {}] of moves) {
      this[loose ? 'loosen' : 'run'](wait * pace); loose = kind === 'loose'; if (shut) side = shut;       // shut: the side that is closed here; without it they take turns
      if (move === 'x') { const rim = half + this.bank, out = as === 'branch' ? 0 : rim * .46 * r; this.block(0, as === 'pillar' ? side * out : 0, as, as === 'branch' ? { side, w: 2 * rim } : as === 'bird' ? { end: side * out } : {}); at(-side * (rim - out + (as === 'branch' ? 0 : .6)) / 2); side = -side; }       // the light leads through the middle of what is left free
      else if (move === 'o') { this.gates.push({ id: ++this.ids, s: this.s, x: this.x - side * half * .42 }); at(-side * half * .42); side = -side; }
      else if (move === 'd' || move === 's') {
        const n = move === 's' ? row : 1, a = this.s; if (hint) { this.prompt(move === 's' ? 'stay' : 'duck', -2.5 * v); hint = false; } if (loose && warn) { this.prompt('loose', -WARN * v); warn = false; } at(0); for (let j = 0; j < n; j++) this.block(j * close, 0, 'lintel', { ...HUNG[kind], ...(n > 1 ? { nth: j, next: j < n - 1 ? close : 0 } : {}) }); this.run((n - 1) * close); if (n > 1) at(0); low.push([a, this.s]);
      } else if (move === 'j' || move === 'g') {
        const len = (wide ?? (move === 'j' ? .46 : .84)) * v, land = Math.max(0, airtime(move, this.gravity) * pace - len), height = move === 'j' ? leapHeight : (t, g) => glideHeight(t, g, MOVE.glideFall * Math.sqrt(this.gravity)); at(0); hang(this.s - .7); this.arc(len, dx, height); if (plume) this.feather(len * .5, dx / 2 + side * .5, move === 'j' ? 2.5 : 2.2); if (gust) { this.gale(len + land + .9 * pace, ...gust); const z = this.winds.at(-1); z.a -= .7 * pace; z.b -= .7 * pace; }
        this.open = null; this.s += len; this.x += dx; this.run(land); start(this.s - land + 1.1);
      } else { const x = 'ny'.includes(move) ? keys.at(-1)[1] : 0; at(x); hang(this.s); this.lasting(move, side, pace, { from: x, ...more }); start(this.s); }
    }
    this.run(tail * pace); at(0); hang(this.s); return this;
  }
  /** A move that lasts, see phrase. */
  lasting(move, side, pace, { from, last = 2, dir = side, power = 6, w = 1.3, sway = 0, tilt = 0, top = 4.6, plume = null } = {}) {
    const len = last * pace; if (move === 'w') return this.wind(len, dir, power, { settle: 0 }); if (move === 'v') return this.wind(len / 2, dir, power, { settle: 0 }).wind(len / 2, -dir, power, { settle: 0 });
    const lead = (sec) => Math.max(7 + 7 * this.brim, sec * pace); if (move === 'n') return this.beam(len, w, { lead: lead(.9), from }); if (move === 'y') { const rich = Math.sign(from) || side, off = w / 2 + .35; this.split(len, rich, { lead: lead(1.45), from, back: 1.5 * pace, w, off }); this.trail(1.1 * pace, (t) => rich * off * (1 - t * t * (3 - 2 * t)), undefined, -1.5 * pace - 1); return this; }       // from the lane back to the middle while the ground is still wide
    if (move === 'u') return this.updraft({ top, sway: 1.2, landing: .8 * pace, feather: plume });
    if (sway) this.sway(sway, 1.15); else this.tilt(tilt, 1.15); return this.weave(len, .5 * Math.min(1, this.w / 2), 1).sway();
  }
  /**
   * A bank of smoke lies across the way. Nobody sees what stands behind it before the light in their hand has pushed it open; only the light on the way shines through, the weaker the less time there is.
   * what: how you have to answer the thing behind it (LOOK); lead: metres from the beginning of whatever is laid next to the first thing of it.
   */
  smoke(what = 'side', lead = 0, { deep = SMOKE.deep } = {}) {
    const a = this.s + 3, b = a + deep; this.smokes.push({ id: ++this.ids, a, b, x: this.x, w: this.w + 2 * this.bank, world: this.world, what, hide: clamp(.85 - (this.clear - 1) * .8) }); this.mark('smoke', 3);
    return this.line(Math.max(deep + 4, b - this.s + LOOK[what] * this.clear * this.speed * (1 + MOVE.flowSpeed) - SMOKE.open - lead));
  }
  /** How deep in smoke somebody is here, 0 to 1. */
  dim(s) { let k = 0; for (const f of this.smokes) k = Math.max(k, clamp((s - f.a + 6) / 5) * clamp((f.b - s) / 2)); return k; }
  gate(x = 0, len = 13) {
    this.gates.push({ id: ++this.ids, s: this.s + len * .55, x: this.x + x });
    this.trail(len, (t) => x * clamp(t / .5)); return this.run(len);
  }
  /** The light leads you to where the way becomes narrow, in time: x metres to the side. Only where the wind holds you less at the edge. */
  usher(x = 0, len = 7 + 7 * this.brim, from = 0) { if (!this.brim) return this; this.trail(len, (t) => from + (x - from) * clamp(t * 1.5) ** 2 * (3 - 2 * clamp(t * 1.5))); return this.run(len); }
  /** Two lanes over a void. The far lane carries more light. The light takes you there in good time, and back to the middle while the ground is still as wide as both lanes. */
  split(len = 34, rich = 1, { feather = false, lead, from, back, full = this.brim ? Math.max(2.3, 1.35 + 2 * this.brim) : 1.35, w = this.bank ? full : 1.35, off = Math.max(1.55 + .4 * Math.min(.55, this.brim), full / 2 + .35) } = {}) {
    const before = this.w, wide = Math.max(before, 2 * off + w - 2 * this.bank), pace = this.speed * (1 + MOVE.flowSpeed), home = back === undefined && this.brim > 0; back ??= home ? 1.2 * pace : 6; if (this.brim) { this.w = wide; this.usher(rich * off, lead ?? Math.max(7 + 7 * this.brim, 1.3 * pace), from); } this.open = null;       // before it parts and behind it, the ground is as wide as both lanes together
    this.lane(len, this.x - off, w); this.lane(len, this.x + off, w);
    if (this.brim) this.trail(len + 3, () => rich * off); else this.trail(len - 4, () => rich * off, undefined, 2);       // and stays on it until it is wide again
    for (let d = 6; d < len - 4; d += 9) this.mote(this.s + d, this.x - rich * off);
    if (feather) this.feather(len * .6, -rich * off);
    this.s += len; this.w = this.brim ? wide : Math.max(before, 4.8); this.run(back); this.w = before; this.open = null; this.run(4); if (home) this.trail(pace, (t) => rich * off * (1 - t * t * (3 - 2 * t)), undefined, -back - 1); return this;
  }
  beam(len = 24, w = 1.2, { lead, from } = {}) {
    const before = this.w; this.usher(0, lead, from); this.w = w - .75 * this.bank; this.trail(len + (this.brim ? 3 : 0)); this.run(len); this.w = before; return this.run(8);       // a beam stays narrow, whatever the path is like
  }
  end(len = 30) {
    this.finish = this.s + 9; this.length = this.finish; this.run(len); return this.sort();
  }
  sort() {
    for (const list of [this.motes, this.obstacles, this.gates, this.rings, this.feathers, this.prompts, this.marks]) list.sort((a, b) => a.s - b.s);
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
