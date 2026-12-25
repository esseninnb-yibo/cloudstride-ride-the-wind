import { clamp } from '../core/math.js';
/**
 * Turns the points found in a camera picture into the two verbs of the game: lean and open.
 * One idea for both ways to play: tilt to lean, open up (arms or hand) to leap and glide, close to run.
 * Points arrive as [x, y, visibility] in 0..1 of an unmirrored picture; everything here is seen from the player: right is right.
 * Angles are in degrees, lengths in shoulder widths. Nothing here knows about cameras, screens or real time.
 */
const DEG = 180 / Math.PI, apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), between = (...p) => [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length];
/** Degrees away from straight up, to the right positive. */
const slant = (low, high) => Math.atan2(high[0] - low[0], low[1] - high[1]) * DEG;
export const FEEL = Object.freeze({
  body: { dead: 2.2, full: 14, zero: 12 },       // a small lean of the whole body is already enough
  hand: { dead: 4, full: 30, zero: 26 },
  press: .55, release: .34, ahead: .05,          // open enough to leap, closed enough to run; look this many seconds ahead, to make up for the camera's delay
  settle: .6, lost: .3,                          // stand still this long to set the middle; forget you after this long
});

/** Quiet while you hold still, quick when you move: the 1€ filter (Casiez, Roussel, Vogel, 2012). */
class Calm {
  constructor(rest, eager) { this.rest = rest; this.eager = eager; this.v = null; this.d = 0; }
  next(x, dt, ahead = 0) { if (this.v === null) { this.v = x; return x; } const k = (hz) => 1 / (1 + 1 / (2 * Math.PI * hz * dt)); this.d += k(3) * ((x - this.v) / dt - this.d); this.v += k(this.rest + this.eager * Math.abs(this.d)) * (x - this.v); return this.v + this.d * ahead; }
}

/** Body points: nose, ears, shoulders, elbows, wrists, hips (left before right). */
export function readBody(p) {
  let [, earL, earR, shL, shR, elL, elR, wrL, wrR, hipL, hipR] = p; if (shR[0] < shL[0]) [earL, earR, shL, shR, elL, elR, wrL, wrR, hipL, hipR] = [earL, earR, shL, shR, elL, elR, wrL, wrR, hipL, hipR].map(([x, y, v]) => [-x, y, v]);      // seen from behind
  const sh = between(shL, shR), hip = between(hipL, hipR), size = Math.max(apart(shL, shR), apart(sh, hip) / 1.55, 1e-4), line = Math.atan2(shR[1] - shL[1], shR[0] - shL[0]) * DEG, spine = slant(hip, sh);
  const arm = (s, e, w, side) => {
    let up = Math.atan2((e[0] - s[0]) * side, e[1] - s[1]) * DEG; if (up < -90) up += 360;                                   // 0 hanging, 90 like a wing, 180 overhead
    const high = (s[1] - w[1]) / size, out = (w[0] - s[0]) * side / size;                                                     // hands up beside you count too, hands at your face do not
    return { up, open: clamp(Math.max((up - 30) / 45, (high + .8) / .75 * clamp((out + .35) / .35))) };
  };
  const l = arm(shL, elL, wrL, -1), r = arm(shR, elR, wrR, 1), level = (l.up + r.up) / 2, wings = clamp((level - 50) / 25) * clamp((150 - level) / 25), lean = (line + spine) / 2, bank = (l.up - r.up) / 2 * .55 * wings;
  const steady = Math.min(hipL[2], hipR[2]) > .5, height = -(steady ? sh[1] * .5 + hip[1] * .5 : sh[1] * .6 + (earL[1] + earR[1]) * .2);
  return { lean, bank, open: (l.open + r.open) / 2, height, size, steady, left: Math.max(l.up, l.open * 85), right: Math.max(r.up, r.open * 85) };
}
/** Hand points: 0 wrist, then four for the thumb and for each finger. */
export function readHand(p) {
  const palm = between(p[5], p[9], p[13], p[17]), fold = [8, 12, 16, 20].reduce((n, tip) => n + apart(p[tip], p[0]) / Math.max(apart(p[tip - 2], p[0]), 1e-4), 0) / 4, open = clamp((fold - .85) / .4);      // finger tips against middle joints: .65 for a fist, 1.4 for a flat hand
  return { lean: slant(p[0], palm), bank: 0, open, height: 0, size: 1, steady: false, left: open * 85, right: open * 85 };
}

export class Reader {
  constructor(kind) { this.kind = kind; this.feel = FEEL[kind]; this.zero = 0; this.settled = false; this.tilts = new Calm(3, .12); this.recent = []; this.time = 0; this.seenAt = -9; this.hopAt = -9; Object.assign(this, { seen: false, tilt: 0, lean: 0, open: 0, speed: 0, wide: false, held: false, left: 0, right: 0, points: null }); }
  /** points: what the camera found, or null. time in seconds. aspect: picture width / height. */
  read(points, time, aspect = 4 / 3) {
    const dt = clamp(time - this.time, .004, .2), gone = time - this.seenAt; this.time = time;
    if (!points) { this.points = null; if (gone > FEEL.lost) { this.seen = this.wide = this.held = false; this.lean = 0; this.recent = []; } return this; }
    if (gone > 1.2) { this.settled = false; this.recent = []; this.tilts.v = null; this.tilts.d = 0; this.speed = 0; this.open = 0; } this.seenAt = time; this.seen = true;
    const p = this.points = points.map(([x, y, v]) => [(1 - x) * aspect, y, v]), now = (this.kind === 'body' ? readBody : readHand)(p); this.now = now; this.left = now.left; this.right = now.right;
    this.speed += .6 * ((now.open - this.open) / dt - this.speed); this.open = now.open; const soon = now.open + this.speed * FEEL.ahead; this.wide = this.wide ? soon > FEEL.release : soon > FEEL.press;
    // The middle: how you stand when you stand still. Later it follows you very slowly.
    const r = this.recent; r.push({ time, lean: now.lean, open: now.open, height: now.height, size: now.size, steady: now.steady }); while (r[0].time < time - .8) r.shift();
    if (!this.settled) { const last = r.filter((q) => q.time > time - FEEL.settle), all = last.map((q) => q.lean), mean = all.reduce((a, b) => a + b, 0) / all.length; if (r[0].time < time - FEEL.settle && last.every((q) => q.open < .45) && Math.max(...all) - Math.min(...all) < 5 && Math.abs(mean) < this.feel.zero) { this.zero = mean; this.settled = true; } }
    else if (!this.wide && Math.abs(now.lean - this.zero) < this.feel.dead * 2) this.zero += (now.lean - this.zero) * dt / 15;
    // Lean with the body, bank with the arms, or both: the clearer one counts.
    const body = now.lean - this.zero, bank = now.bank, both = body * bank > 0 ? Math.sign(body) * Math.max(Math.abs(body), Math.abs(bank)) : body + bank; this.tilt = this.tilts.next(both, dt, FEEL.ahead); const t = Math.abs(this.tilt); this.lean = Math.sign(this.tilt) * clamp((t - this.feel.dead) / (this.feel.full - this.feel.dead));
    // A real hop leaps too: shoulders and hips rise together, quickly. Measured against your usual width, which does not tremble like that of a single picture.
    if (this.kind === 'body' && time - this.hopAt > .55) { const usual = r.reduce((n, q) => n + q.size, 0) / r.length, low = r.filter((q) => q.time > time - .22 && q.steady === now.steady).reduce((a, q) => (q.height < a.height ? q : a), now), rise = (now.height - low.height) / usual; if (rise > .2 && rise / Math.max(time - low.time, .03) > 1.5) this.hopAt = time; }
    this.held = this.wide || time - this.hopAt < .2; return this;
  }
}
