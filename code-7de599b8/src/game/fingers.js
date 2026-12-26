import { clamp } from '../core/math.js';
const FLICK = 34, PULL = 40, PUSH = 20, DRIFT = 40, STILL = 12, TAP = 220;       // pixels: so far up is a flick, so far down closes the wings, so far up opens them again; what drifts slower than this per second never counts; so far sideways is steering; milliseconds of a tap
/**
 * Fingers on glass. One thumb can do everything.
 * On the path it steers, and a tap or a flick upwards leaps. In the air it holds the cloak open: it stays there after a flick, or comes back and rests. A thumb that comes back to steer does not, or every short hop would become a long one.
 * In open sky it is simpler: a finger on the glass is open wings, no finger is a dive. Pulling the thumb down dives too, and then it goes on steering.
 * A second finger, or one on the right side of a wide screen, leaps at once. So does every finger while the phone itself is tilted to steer.
 */
export class Fingers {
  constructor() { this.all = new Map(); this.tap = 0; this.press = false; this.air = false; this.sky = false; this.tilted = false; this.two = false; }       // two: the last leap came from a second finger, so the thumb only steers
  clear() { this.all.clear(); this.tap = 0; this.press = false; }
  get size() { return this.all.size; }
  get reach() { return clamp(Math.min(innerWidth, innerHeight) * .16, 44, 96); }
  /** The finger that steers: the thumb, or in open sky any finger that is alone. */
  get stick() { const all = [...this.all.values()]; return this.tilted ? null : all.find((f) => !f.leaps) || (this.sky && all[0]) || null; }
  down(id, x, y) {
    const now = performance.now(), leaps = this.tilted || [...this.all.values()].some((f) => !f.leaps) || (innerWidth > innerHeight && x > innerWidth * .62);
    this.all.set(id, { leaps, at: now, last: now, from: [x, y], x, y, x0: x, held: false, open: this.air && !leaps && !this.two, shut: false, steers: false, pull: 0, px: x, trail: [[now, y]] }); if (leaps) { this.press = true; this.two = !this.tilted; }
  }
  move(id, x, y) {
    const f = this.all.get(id); if (!f) return; const now = performance.now(), dy = y - f.y, reach = this.reach; f.x = x; f.y = y; if (this.tilted) return;
    if (x - f.x0 > reach) f.x0 = x - reach; if (f.x0 - x > reach) f.x0 = x + reach;       // the stick follows the thumb
    if (f.open && !this.sky && now - f.at < 200 && Math.abs(x - f.from[0]) > STILL) f.open = false;
    // Pulling down, or pushing up again, is summed up, so it does not matter in how many pieces a phone reports it. A thumb that steers moves in an arc, so a pull has to be steep, or the wings would close under a finger that only steers. Opening them again is easy.
    f.pull = Math.max(0, Math.max(0, f.pull - (now - f.last) / 1000 * DRIFT) + (f.shut ? -dy : dy)); f.last = now; if (f.pull < 8) f.px = x;
    if (f.pull > (f.shut ? PUSH : PULL) && f.pull > Math.abs(x - f.px) * (f.shut ? .7 : 1.5)) { const shut = !f.shut && this.sky && this.air; this.rest(f); f.shut = shut; }
    if (f.leaps || (this.sky && this.air)) return;
    // A flick is measured from the lowest place of the last quarter second. The place where the thumb rested counts too: a slow phone may report the whole flick in one piece.
    const trail = f.trail; trail.push([now, y]); while (trail[1][0] < now - 260) trail.shift(); if (!f.held && Math.max(...trail.map((p) => p[1])) - y > FLICK) { f.held = true; f.pull = 0; this.tap = .2; this.two = false; }
  }
  /** lifted: false when the phone took the finger away, for a call or a gesture of its own. */
  up(id, x, y, lifted = true) {
    const f = this.all.get(id); if (!f) return; const now = performance.now(), led = this.stick === f; this.all.delete(id); if (led) for (const o of this.all.values()) o.x0 = o.x;
    if (f.leaps) { if (this.sky && now - f.at > 250 && innerWidth > innerHeight) for (const o of this.all.values()) o.steers = !o.leaps; return; }       // two thumbs on a wide screen: the right one has the wings, the left one goes on steering in the dive
    if (!lifted || f.held || now - f.at >= TAP || (this.sky && this.air)) return; const dx = Math.abs(x - f.from[0]), up = f.from[1] - y; if (Math.hypot(dx, up) < 12 || (up > 10 && up > dx)) { this.tap = .2; this.two = false; }       // a tap, or a short swipe up
  }
  /** Ready for the next flick. */
  rest(f) { f.held = f.open = f.shut = false; f.pull = 0; f.trail = [[performance.now(), f.y]]; }
  landed() { for (const f of this.all.values()) this.rest(f); }
  /** Warm air, or the whale, has lifted you: whoever has a finger on the glass sails on. */
  rise() { for (const f of this.all.values()) { f.open = true; f.shut = false; } }
  /** want: -1..1, how far to lean; leap: pressed to leap, and held; open: the cloak is held open, but that is no new leap. */
  read(dt) {
    const all = [...this.all.values()], s = this.stick, o = s ? (s.x - s.x0) / this.reach : 0, leap = this.press || this.tap > 0 || all.some((f) => (f.leaps ? !f.shut : f.held)); let open = false;
    for (const f of all) { if (this.sky && this.air) f.open = !f.shut && !f.steers; if (this.sky ? !f.shut && !f.steers : f.open) open = true; } this.press = false; this.tap = Math.max(0, this.tap - dt); return { want: Math.abs(o) < .10 ? 0 : clamp(o * 1.08, -1, 1), leap, open };
  }
}
