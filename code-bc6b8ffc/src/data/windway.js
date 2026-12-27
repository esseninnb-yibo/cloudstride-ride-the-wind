// The Windway: an endless way through all six worlds, from lantern to lantern. You run along a path and light the lantern at its end, its warm air lifts you into the sky, you fly through one of two rings, and come down in the next world.
// The calm ring is kind, and its lantern gives back a petal. The storm is harder, and its lantern counts twice. The same seed and the same choices make the same way.
import { CHEST, Course } from '../core/course.js';
import { clamp, hashString, rng } from '../core/math.js';

const SECONDS = 17;       // on the path from one lantern to the next, however fast the wind has become
const DUCKS = ['under', 'tunnel', 'hurdles'];
const PACE = [1, 1, .8, .62, .5];       // so many people carry one light: the more they are, the slower the wind grows, for everybody shall fly twice
/** What the way is like after so many legs. The wind grows with every leg, a little faster when storms have been chosen, and a storm itself is as hard as a calm way will be two legs later. */
export function wild(leg, lit = leg, storm = false) {
  const n = leg + (lit - leg) * .3 + (storm ? 1.8 : 0); return { speed: Math.min(26, 9.6 + 2 * n), width: Math.max(1.6, 3.6 - .2 * n), heat: clamp(.1 + .2 * n), gusts: clamp((n - 1) / 5) };
}
export class Windway extends Course {
  /** crew: two to four people who carry the light in turns. They set out from a lantern that burns already, so that everybody has a whole leg: sky, rings, path and lantern. */
  constructor(seed, { crew = 1 } = {}) {
    const start = seed % 6, first = wild(0); super({ seed, speed: first.speed, width: first.width, world: start, lead: 18 });
    this.endless = true; this.crew = crew; this.lit = 0; this.leg = 0; this.storm = false; this.fork = null; this.forks = []; this.lanterns = []; this.regions = [{ a: 0, world: start, speed: first.speed }]; this.last = this.figure = '';
    this.lay(false); if (crew > 1) this.start = this.beside(this.lanterns[0]);
  }
  /** Where somebody comes to rest who has brought the light to a lantern. */
  beside(l) { return { s: l.s + 4, x: l.x }; }
  pick(list) { return list[Math.floor(this.random() * list.length)]; }
  turn() { return this.random() < .5 ? -1 : 1; }
  /** The whole way from here to the next two rings. It is laid when the last ones have been chosen between, far behind the clouds. */
  lay(storm) {
    const p = PACE[this.crew], set = this.crew > 1 && !this.leg; Object.assign(this, wild(this.leg * p, this.lit * p, storm)); this.storm = storm; this.w = this.width; this.random = rng(this.seed * 31 + this.leg * 7919 + this.lit * 131 + (storm ? 17 : 0)); if (this.leg) this.regions.push({ a: this.s - 20, world: this.world, speed: this.speed, storm });
    const from = this.s - 12; this.beats = 0; if (set) this.weave(26, 1.1, 1); else { if (!this.leg) this.weave(24, 1.1, 1).line(8).gap(4.4); else this.rest(4); this.prompt('lamp', this.leg ? 6 : 0); while (this.s - from < SECONDS * this.speed) this.beat(); }
    this.lantern(set ? 0 : storm ? 2 : 1); this.cross(); this.sort();
  }
  /** You have flown through one of the two rings. */
  choose(storm) { const f = this.fork; if (!f) return; this.fork = null; f.taken = storm; this.leg++; this.lay(storm); }
  /** An old arch with a dead lantern, on a place wide enough to come to rest. worth 0: it burns already. */
  lantern(worth) { this.wide(Math.max(this.width, 3.4)).line(8).run(4); this.lanterns.push({ id: ++this.ids, s: this.s, x: this.x, worth }); this.lit += worth; this.run(16); }
  beat() {
    const h = this.heat, e = this.gusts, r = this.random, d = this.turn(), wind = 5 + h * 2.8 + e * .8 + (this.storm ? .5 : 0) + r() * .6, v = this.speed, k = (v / 9.4) ** (.62 - e * .22);   // lengths grow with speed, a little slower than it; only what you duck under comes at the same pace in every wind, because knees do not get any faster
    const what = { type: this.storm ? 'fence' : 'lintel' };
    const beats = {
      weave: () => this.weave((20 + r() * 14) * k, 1.15, 1 + r() * .4),
      wind: () => this.wind((30 + r() * 16) * k, d, wind),
      turnwind: () => this.wind(25 * k, d, wind, { settle: 0 }).wind(25 * k, -d, wind),
      gap: () => this.line(8 * k).gap(4.4 * k, { dx: d, land: 9 * k }),
      glide: () => this.line(8 * k).glide(8.6 * k, { dx: d, land: 11 * k }),
      stones: () => this.stones(2 + Math.round(h * 3), { stone: (9.4 - h * 1.2 - e * 1.4) * k, gap: 4.6 * k, zig: h * 1.1 }),
      slalom: () => this.slalom(3 + Math.round(h * 2), (13.4 - h * 1.4 - e * 1.6) * k, d),
      branches: () => this.branches(2 + Math.round(h * 2), (14.8 - h * 1.4 - e * 1.6) * k, d),
      birds: () => this.birds(2 + Math.round(h * 2), (14.4 - h * 1.4 - e * 1.6) * k, d),
      gates: () => this.gate(d * .8, 13 * k).gate(-d * .8, 13 * k),
      split: () => this.split((28 + r() * 8) * k, d).weave(12 * k, .8, .5),
      beam: () => this.beam((18 + h * 8) * k, 1.5 - h * .25 - e * .2),
      updraft: () => this.updraft({ top: 4.2 + h * 1.4, sway: 1.2 + h * .3, waves: this.pick([1, 1.5]), landing: 14 * k }),
      galeglide: () => this.gale(26 * k, d, wind - .6).run(8 * k).glide(8.8 * k, { land: 14 * k }),
      sway: () => this.sway(.6 + h * .3 + e * .25, 1.1 + e * .2).weave(26 * k, .65, 1).sway().run(3),
      tilt: () => this.tilt(.18 + h * .08 + e * .06, 1.1 + e * .2).weave(28 * k, .8, 1).tilt().run(3),
      bolts: () => this.bolts(3 + Math.round(h * 2), (13.6 - h * 1.2 - e * 1.6) * k, d),
      boltgap: () => this.bolts(2, (13 - e * 1.4) * k, d).gap(4.6 * k, { land: 11 * k }),
      under: () => this.under(1 + Math.round(h * 1.5), (1.75 - h * .2) * v, { ...what, sway: h > .5 ? d * this.w * .2 : 0 }).line(.3 * v).gap(4.6 * k, { dx: d, land: 10 * k }),
      tunnel: () => this.under(1, 2.9 * v, { ...what, row: 3 + Math.round(h * 2), close: .34 * v }).line(.35 * v).glide(8.6 * k, { dx: d, land: 11 * k }),
      hurdles: () => { for (let i = 0, n = 2 + Math.round(h); i < n; i++) this.gap(4.5 * k, { dx: i % 2 ? -d * .6 : d * .6, land: .4 * v }).under(1, 2.2 * v, what); return this.gap(4.5 * k, { land: 10 * k }); },
    };
    const open = this.storm ? ['wind', 'turnwind', 'bolts', 'bolts', 'boltgap', 'glide', 'galeglide'] : ['weave', 'wind', 'gap', 'glide', 'gates', 'updraft'];
    if (h > .2) open.push('slalom', 'birds', 'split', 'turnwind'); if (h > .35) open.push('branches', 'galeglide', 'sway', 'stones', 'stones', ...DUCKS); if (h > .5) open.push('tilt', 'beam', 'stones', 'stones');
    let kind = this.pick(open); for (let i = 0; i < 6 && kind === this.last; i++) kind = this.pick(open); const due = this.leg && ++this.beats; if (this.storm && due === 1) kind = 'boltgap'; if (this.storm && due === 3 && h > .35) kind = this.pick(['stones', 'stones', 'galeglide']); if (due === 2 && !DUCKS.includes(this.last)) kind = this.leg < 2 ? 'under' : this.pick(DUCKS);       // every storm has lightning and broken ground, and from the second leg on everybody bends their knees at least once
    if (kind.startsWith('bolt') && this.thunder !== this.leg) { this.thunder = this.leg; this.prompt('bolt', -2); }       // before the first lightning of a storm
    if (DUCKS.includes(kind) && this.stooped !== this.leg) { this.stooped = this.leg; this.prompt(kind === 'tunnel' ? 'stay' : 'duck', -1.4 * v); }
    this.last = kind; beats[kind]();
    if (r() < .22) this.feather(2, d * (this.w / 2 - .3));
    this.rest((3.4 + (1 - h) * 2.4 - e) * k);
  }
  /** No path leads from one world to the next: warm air rises from the lantern and lifts you high above the clouds. There the wind parts. */
  cross() {
    const h = this.heat, k = this.speed / 9.4, top = 10 + h * 2.5; this.sky({ soft: 1 - h * .7 }).thermal({ top }).soar(34 * k, { to: this.x });
    this.world = (this.world + 1) % 6; this.fork = { id: 'fork' + this.leg, s: this.s, x: this.x, y: CHEST + this.ref.y, world: this.world, storm: this.turn(), taken: null }; this.forks.push(this.fork); this.prompt('fork', -3.6 * this.speed); this.regions.push({ a: this.s, world: this.world, speed: this.speed }); this.mark('sky:' + this.world);
    this.soar(16 * k); if (this.ref.y < 8.5) this.thermal({ top }); this.mark('whale').fly(h).soar(60, { to: this.x + this.turn() * .8, until: .9 });
    const far = Math.max(20, 150 - (this.s - this.fork.s)); if (far > 28) this.trail(far - 8, (t) => Math.sin(t * 6.3) * 1.1, undefined, 5); this.shore(far);       // what you have chosen lies behind this shore, and from the rings nobody can see that far
  }
  /** One figure in the open sky. Everything takes the same time, however fast the wind has become. */
  fly(h) {
    const d = this.turn(), k = this.speed / 9.4, x = this.x, m = (...list) => list.map((v) => v * k), bird = h > .4 && this.random() < h ? [[.72, d]] : [];
    const figures = {
      swing: () => this.soar(56 * k, { sway: d * 2.3, rings: [.25, .75], birds: bird }),
      dive: () => this.soar(54 * k, { to: x + d * 1.4, fold: [m(9, 20)], rings: [.62, .94] }),
      beats: () => this.soar(52 * k, { to: x - d * 1.4, beat: m(9, 26), rings: [.34, .66, .96] }),
      wind: () => this.soar(54 * k, { wind: [d, 5.2 + h * 1.8], rings: [.5] }),
      feather: () => this.soar(56 * k, { sway: d * 1.8, rings: [.9], birds: bird, feather: [.5, d * 1.7, .3] }),
      ...(h > .3 && { arches: () => this.soar(62 * k, { sway: d * 1.4, arches: [.4, .92], birds: bird }), wave: () => this.soar(66 * k, { sway: d * 2.4, waves: 1.5, rings: [.17, .5, .83] }) }),
      ...(h > .5 && { rocks: () => this.soar(66 * k, { sway: d * 2.2, waves: 1.5, rings: [.17, .5, .83], rocks: [[.17, -d, 15, 2.6], [.5, d, 15, 2.6], [.83, -d, 15, 2.6]] }) }),
    };
    let kind = this.pick(Object.keys(figures)); for (let i = 0; i < 6 && kind === this.figure; i++) kind = this.pick(Object.keys(figures));
    this.figure = kind; figures[kind](); return this;
  }
  regionAt(s) { let r = this.regions[0]; for (const next of this.regions) { if (next.a > s) break; r = next; } return r; }
  speedAt(s) { return this.regionAt(s).speed; }
  worldAt(s) { return this.regionAt(s); }
}
export const dayKey = (date = new Date()) => date.toISOString().slice(0, 10);
export const dailySeed = (day = dayKey()) => hashString('cloudstride-windway:' + day) % 900000 + 100000;
