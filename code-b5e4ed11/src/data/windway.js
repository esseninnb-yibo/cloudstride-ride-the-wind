// The Windway: an endless way through all six worlds, from lantern to lantern. You run along a path and light the lantern at its end, its warm air lifts you into the sky, you fly through one of two rings, and come down in the next world.
// The calm ring is kind, and its lantern gives back a petal. The storm is harder, and its lantern counts twice. The same seed and the same choices make the same way.
// A path is made of moves, not of things: a theme gives words of moves (themes.js), a rhythm and the wind say when each of them comes, and only then the world says what makes you do it.
import { CHEST, Course, MOVE } from '../core/course.js';
import { clamp, hashString, rng } from '../core/math.js';
import { between, LIMB } from '../core/moves.js';
import { ASIDE, BEATS, GUESTS, RARE, THEMES } from './themes.js';

const SECONDS = 21, FULL = 1 + MOVE.flowSpeed;       // on the path from one lantern to the next, however fast the wind has become
const PACE = [1, 1, .8, .62, .5];       // so many people carry one light: the more they are, the slower the wind grows, for everybody shall fly twice
const LAST = { s: 1, j: .75, J: .75, g: .9, G: .9, w: 2.4, v: 3.6, n: 2.4, m: 2.3, y: 4.2, u: 3 };       // about how many seconds a move takes, if it takes any
/** What the way is like after so many legs. The wind grows with every leg, a little faster when storms have been chosen, and a storm itself is as hard as a calm way will be two legs later. Only its speed climbs on a gentler slope: the moves make a leg hard, and a wind that nearly doubles within half a minute feels like a cliff. slack: how much more time than a body needs lies between two moves; brim: metres of ground beyond the light, a lot of it at first, because nothing holds you at the edge here. */
export function wild(leg, lit = leg, storm = false) {
  const far = leg + (lit - leg) * .3, n = far + (storm ? 1.8 : 0), v = far + (storm ? 1.2 : 0); return { speed: v < 8 ? 10 + 2.1 * v : Math.min(30, 26.8 + .3 * (v - 8)), width: Math.max(1.4, 3.6 - .3 * n), brim: n < 2 ? 1.5 - .35 * n : Math.max(.4, .8 - .08 * (n - 2)), heat: clamp(.1 + .24 * n), gusts: clamp((n - 1) / 5), slack: Math.max(.8, 1.4 - .12 * n) };
}
/** And which laws the endless way follows: the same seed makes another way under other laws. */
export const WAY = 7;
export class Windway extends Course {
  /** crew: two to four people who carry the light in turns. They set out from a lantern that burns already, so that everybody has a whole leg: sky, rings, path and lantern. */
  constructor(seed, { crew = 1 } = {}) {
    const start = seed % 6, first = wild(0); super({ seed, speed: first.speed, width: first.width, world: start, lead: 18, brim: crew > 1 ? 0 : first.brim });
    this.endless = true; this.crew = crew; this.lit = 0; this.leg = 0; this.storm = false; this.fork = null; this.forks = []; this.lanterns = []; this.theme = 'dawn'; this.words = []; this.bags = {}; this.dice = rng(seed * 53 + 7); this.regions = [{ a: 0, world: start, speed: first.speed, theme: 'dawn' }];
    this.lay(false); if (crew > 1) this.start = this.beside(this.lanterns[0]);
  }
  /** Where somebody comes to rest who has brought the light to a lantern. */
  beside(l) { return { s: l.s + 4, x: l.x }; }
  turn() { return this.random() < .5 ? -1 : 1; }
  /** Whoever flies gently is still held at the edge and gets along with less ground, from the fourth leg on; otherwise somebody who knows the way would never come to its end. Light and things are the same for both. */
  get bank() { return this.gentle ? Math.min(this.brim, Math.max(.2, this.brim - .25 * Math.max(0, this.leg - 2))) : this.brim; }
  /** Out of a bag: everything once, in any order, before anything comes again, and never the same twice running. */
  draw(name, list) {
    const b = this.bags[name] ??= { left: [], was: null }; b.left = b.left.filter((v) => list.includes(v)); if (!b.left.length) { b.left = [...list]; for (let i = b.left.length - 1; i > 0; i--) { const j = Math.floor(this.dice() * (i + 1)); [b.left[i], b.left[j]] = [b.left[j], b.left[i]]; } if (b.left.length > 1 && b.left.at(-1) === b.was) b.left.unshift(b.left.pop()); } return b.was = b.left.pop();
  }
  /** A word with its times: how long a body needs, a little more by gentle wind, and the rhythm. */
  word(name, list) {
    const word = this.draw(name, list), beat = BEATS[this.draw('beat', Object.keys(BEATS))]; let was = '-'; const moves = [...word].map((m, i) => { const t = between(was, m) * this.slack * beat[i % beat.length]; was = m; return [m, t]; }); return { word, moves, seconds: moves.reduce((n, [m, t]) => n + t + (LAST[m] || 0), .5) };
  }
  /** The whole way from here to the next two rings. It is laid when the last ones have been chosen between, far behind the clouds. */
  lay(storm) {
    const p = PACE[this.crew], set = this.crew > 1 && !this.leg; Object.assign(this, wild(this.leg * p, this.lit * p, storm)); if (this.crew > 1) this.brim = 0; this.clear = 1.6 - .6 * this.heat;       // the family is held at the edge as on the first stage (core/sim.js, lawOf) and needs no more ground
    this.storm = storm; this.w = this.width; this.random = rng(this.seed * 31 + this.leg * 7919 + this.lit * 131 + (storm ? 17 : 0)); if (this.leg) this.regions.push({ a: this.s - 20, world: this.world, speed: this.speed, storm, theme: this.theme });
    if (set) this.weave(26, 1.1, 1); else { const from = this.s; if (!this.leg) this.weave(24, 1.1, 1).line(8).gap(4.4); else this.rest(4); this.prompt('lamp', this.leg ? 6 : 0); this.tell(THEMES[this.theme], from + SECONDS * this.speed); }
    this.lantern(set ? 0 : storm ? 2 : 1); this.cross(); this.sort();
  }
  /** One leg: an easy word, one or two that say more, and the hardest right before the lantern. Never two legs running without a duck. Smoke hides one of the words, in a storm two. */
  tell(theme, to) {
    const id = this.theme, pace = this.speed * FULL, r = this.random, open = this.word('open:' + id, theme.open), peak = this.word('peak:' + id, theme.peak), words = [open], low = (w) => /[ds]/.test(w), room = to - (peak.seconds + 1) * pace; let at = this.s + open.seconds * pace, due = this.dry && !low(open.word + peak.word);
    do { const w = due ? this.word('guest', GUESTS) : this.leg > 1 && r() < .09 ? this.word('rare', RARE) : this.word('body:' + id, theme.body); due &&= !low(w.word); words.push(w); at += (w.seconds + 1) * pace; } while (at < room - pace); words.push(peak); this.dry = !words.some((w) => low(w.word));
    const smoky = this.storm ? [1, words.length - 1] : this.leg > 1 && r() < .6 ? [r() < .5 ? words.length - 1 : 1] : []; let hint = this.leg > 0;
    for (const [i, w] of words.entries()) { if (i) { if (r() < .3) this.feather(2, this.turn() * (this.w / 2 - .3)); this.line((smoky.includes(i) ? .3 : 1.1 - .4 * this.heat) * pace); } this.say(w, theme, { hidden: smoky.includes(i), peak: i === words.length - 1, hint }); if (low(w.word)) hint = false; }
  }
  /** What hangs there: a wall, or a bar so low that you may leap over it as well. Before a gap it is mostly such a bar with loose stones behind it, so that there is no other way than duck and leap. The first thing of all is a wall, and so is whatever smoke has hidden, for nobody could tell them apart there. */
  knee(next, hidden) { const first = !this.hung; this.hung = true; return first || hidden ? 'wall' : 'jgJG'.includes(next || '-') ? this.draw('edge', ['loose', 'wall', 'loose']) : this.draw('knee', ['wall', 'low', 'wall']); }
  /** One word becomes ground and things. */
  say({ word, moves }, theme, { hidden, peak, hint }) {
    const h = this.heat, e = this.gusts, r = this.random, wind = 5 + h * 2.8 + e * .8 + (this.storm ? .5 : 0) + r() * .6, as = theme.as || ASIDE[this.world], gale = this.turn(), prize = peak && r() < .5 ? [...word].findLastIndex((m) => 'jgJG'.includes(m)) : -1; const side = this.turn(); let zig = this.turn(), blow = gale;       // the wind keeps its side for a whole word; only a gust that turns leaves it on the other one
    const more = {
      x: () => ({ as, r: 1.25 - .2 * h }), s: () => ({ row: 3 + Math.round(h * 2) }), d: (i) => ({ kind: this.knee(moves[i + 1]?.[0], hidden && !i) }), w: () => ({ last: 2.2 + r() * .6, dir: blow, power: wind }), v: () => ({ last: 3.6, dir: blow, power: wind }), n: () => ({ last: 1 + h * .4, w: 2.2 - h * .3 - e * .2 }), y: () => ({ last: 1.3, w: 3.3 - h * .5 }), u: () => ({ top: 4.2 + h * 1.4 }),
      m: () => ({ last: 2.3, ...(r() < .5 ? { sway: .5 + h * .2 + e * .1 } : { tilt: .16 + h * .06 + e * .04 }) }),
      j: (i) => ({ dx: (zig = -zig) * (.4 + .6 * h), plume: i === prize }), g: (i) => ({ dx: (zig = -zig) * (.5 + .5 * h), wide: .76 + .08 * h, plume: i === prize }),
    }, gust = moves.map(([m]) => m === 'J' || m === 'G' || (this.storm && 'jg'.includes(m) && r() < .3 + .3 * e));
    // Nothing pulls two ways. Measured, each of these with the other side as well (2026-12-30): you still lean against a wind that has just ended, so the way goes on to that side, whether something closes the other one or there is a gap to leap. A gust carries you through the air: behind it the free side is where it blows to, and the next ground lies straight ahead. And behind a step the ground lies on the side where you have stepped.
    let shut = side; const list = moves.map(([m, t], i) => {
      const l = m.toLowerCase(), extra = { ...more[l]?.(i) }, last = moves[i - 1]?.[0] || '-', eased = 'wv'.includes(last), blown = gust[i - 1];
      if ('xo'.includes(l)) { if (eased) shut = blow; else if (blown) shut = -blow; extra.shut = shut; shut = -shut; } else if (extra.dx) { if ('xo'.includes(last)) extra.dx = (zig = shut) * .6 * Math.abs(extra.dx); else if (eased) extra.dx = (zig = -blow) * .5 * Math.abs(extra.dx); else if (blown) extra.dx = 0; }
      const now = [l, t, gust[i] ? { ...extra, dx: 0, gust: [blow, wind - .6] } : extra]; if (l === 'v') blow = -blow; return now; });
    if (hidden) { if (!this.smoked) { this.smoked = true; this.prompt('smoke', -2); } this.smoke({ side: 'side', air: 'leap', knee: 'duck' }[LIMB[word[0]]] || 'side', moves[0][1] * this.speed * FULL); }
    this.words.push({ word, theme: this.theme, leg: this.leg, storm: this.storm, hidden, a: this.s, b: 0 }); const warn = !this.warned && list.some((m) => m[2].kind === 'loose'); this.warned ||= warn; this.phrase(list, { side, tail: .45, hint, warn }); this.words.at(-1).b = this.s;
  }
  /** You have flown through one of the two rings. */
  choose(storm) { const f = this.fork; if (!f) return; this.fork = null; f.taken = storm; this.theme = f.themes[storm ? 1 : 0]; this.leg++; this.lay(storm); }
  /** An old arch with a dead lantern, on a place wide enough to come to rest. worth 0: it burns already. */
  lantern(worth) { this.wide(Math.max(this.width, 3.4)).line(8).run(4); this.lanterns.push({ id: ++this.ids, s: this.s, x: this.x, worth }); this.lit += worth; this.run(16); }
  /** What lies behind the two rings: two themes out of the bag, neither of them the one you have just come through. */
  ahead() {
    const p = PACE[this.crew], ripe = (storm) => { const { heat } = wild((this.leg + 1) * p, this.lit * p, storm); return Object.keys(THEMES).filter((k) => k !== 'dawn' && k !== this.theme && heat >= (THEMES[k].from || 0)); }, calm = this.draw('theme', ripe(false)); return [calm, this.draw('theme', ripe(true).filter((k) => k !== calm))];
  }
  /** No path leads from one world to the next: warm air rises from the lantern and lifts you high above the clouds. There the wind parts. */
  cross() {
    const h = this.heat, k = this.speed / 9.4, top = 10 + h * 2.5; this.sky({ soft: 1 - h * .7 }).thermal({ top }).soar(34 * k, { to: this.x });
    this.world = (this.world + 1) % 6; this.fork = { id: 'fork' + this.leg, s: this.s, x: this.x, y: CHEST + this.ref.y, world: this.world, storm: this.turn(), taken: null, themes: this.ahead() }; this.forks.push(this.fork); this.prompt('fork', -3.6 * this.speed); this.regions.push({ a: this.s, world: this.world, speed: this.speed }); this.mark('sky:' + this.world);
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
    figures[this.draw('fly', Object.keys(figures).filter((k) => figures[k]))](); return this;
  }
  regionAt(s) { let r = this.regions[0]; for (const next of this.regions) { if (next.a > s) break; r = next; } return r; }
  speedAt(s) { return this.regionAt(s).speed; }
  worldAt(s) { return this.regionAt(s); }
}
export const dayKey = (date = new Date()) => date.toISOString().slice(0, 10);
export const dailySeed = (day = dayKey()) => hashString('cloudstride-windway:' + day) % 900000 + 100000;
