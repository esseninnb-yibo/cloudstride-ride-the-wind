// The Windway: one endless seeded skyway through all six worlds, and from each world to the next you fly. Same seed, same path.
import { CHEST, Course } from '../core/course.js';
import { hashString } from '../core/math.js';

const REGION = 240;
export class Windway extends Course {
  constructor(seed) {
    const start = seed % 6;
    super({ seed, speed: 9.4, width: 3.6, world: start, lead: 18 });
    this.endless = true; this.level = 0; this.region = 0; this.next = REGION; this.flown = 0; this.regions = [{ a: 0, world: start, speed: 9.4 }]; this.last = '';
    this.weave(24, 1.1, 1).line(8).gap(4.4);
    this.ensure(0);
  }
  /** Metres of path so far. Flights are a rest, they make nothing harder. */
  get walked() { return this.s - this.flown; }
  /** How wild it has become: 0 at the start, 1 after about two minutes. */
  get heat() { return Math.min(1, .1 + this.walked / 700); }
  /** And how much wilder still, for the few who stay. */
  get storm() { return Math.min(1, Math.max(0, this.walked - 650) / 850); }
  ensure(s) {
    if (this.s > s + 170) return;
    while (this.s < s + 300) this.beat();
    this.sort();
  }
  pick(list) { return list[Math.floor(this.random() * list.length)]; }
  turn() { return this.random() < .5 ? -1 : 1; }
  beat() {
    if (this.walked > this.next) this.cross();
    const h = this.heat, e = this.storm, r = this.random, d = this.turn(), wind = 5 + h * 2.8 + e * .6 + r() * .6, k = (this.speed / 9.4) ** (.62 - e * .22);   // lengths grow with speed, a little slower than it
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
    };
    const open = ['weave', 'wind', 'gap', 'glide', 'wind', 'gates', 'updraft'];
    if (h > .06) open.push('slalom', 'birds', 'turnwind', 'split');
    if (h > .14) open.push('branches', 'galeglide', 'sway', 'stones', 'updraft');
    if (h > .26) open.push('tilt', 'beam', 'stones', 'turnwind', 'galeglide');
    let kind = this.pick(open); for (let i = 0; i < 6 && kind === this.last; i++) kind = this.pick(open);
    this.last = kind; beats[kind]();
    if (r() < .22) this.feather(2, d * (this.w / 2 - .3));
    this.rest((3.4 + (1 - h) * 3.6 - e) * k);
  }
  /** No path leads from one world to the next: warm air lifts you high above the clouds, and your wings carry you through the great ring. */
  cross() {
    this.line(14); const from = this.s, wild = this.heat; this.sky({ soft: 1 - wild * .7 }).thermal({ top: 10 + wild * 3 }).fly(wild); if (this.ref.y < 5) this.thermal({ top: 9 + wild * 3 }).soar(16 * this.speed / 9.4);
    this.region++; this.world = (this.world + 1) % 6; this.width = this.w = Math.max(1.7, 3.6 - this.region * .2); this.speed = Math.min(25, 9.4 + this.region * 1.35);
    this.regions.push({ a: this.s, x: this.x, y: CHEST + this.ref.y, world: this.world, speed: this.speed }); this.mark('sky:' + this.world);
    this.soar(18 * this.speed / 9.4); if (this.ref.y < 8) this.thermal({ top: 10 + wild * 3 }); this.mark('whale').fly(wild).soar(60, { to: this.x + this.turn() * .8, until: .9 }).shore(20);
    this.flown += this.s - from; this.next = this.walked + REGION;
  }
  /** One figure in the open sky. Everything takes the same time, however fast the wind has become. */
  fly(wild) {
    const d = this.turn(), k = this.speed / 9.4, x = this.x, m = (...list) => list.map((v) => v * k), bird = wild > .4 && this.random() < wild ? [[.72, d]] : [];
    const figures = {
      swing: () => this.soar(56 * k, { sway: d * 2.3, rings: [.25, .75], birds: bird }),
      dive: () => this.soar(54 * k, { to: x + d * 1.4, fold: [m(9, 20)], rings: [.62, .94] }),
      beats: () => this.soar(52 * k, { to: x - d * 1.4, beat: m(9, 26), rings: [.34, .66, .96] }),
      wind: () => this.soar(54 * k, { wind: [d, 5.2 + wild * 1.8], rings: [.5] }),
      feather: () => this.soar(56 * k, { sway: d * 1.8, rings: [.9], birds: bird, feather: [.5, d * 1.7, .3] }),
    };
    let kind = this.pick(Object.keys(figures)); for (let i = 0; i < 6 && kind === this.figure; i++) kind = this.pick(Object.keys(figures));
    this.figure = kind; figures[kind](); return this;
  }
  speedAt(s) { return this.worldAt(s).speed; }
  worldAt(s) { let r = this.regions[0]; for (const next of this.regions) { if (next.a > s) break; r = next; } return r; }
}
export const dayKey = (date = new Date()) => date.toISOString().slice(0, 10);
export const dailySeed = (day = dayKey()) => hashString('cloudstride-windway:' + day) % 900000 + 100000;
