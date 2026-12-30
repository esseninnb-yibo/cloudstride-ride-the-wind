import { clamp } from '../core/math.js';
/**
 * Turns the points found in a camera picture into the three verbs of the game: lean, open and duck.
 * One idea for both ways to play: tilt to lean, open up (arms or hand) to leap and glide, close to run, go down to let the wind pass above you.
 * Between the rides, on every page with choices, two more signs: one arm shows the way to the next choice, both arms say yes.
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
  stroke: .42, quick: 2.2, least: .1, tire: .5,  // a wing beat: a clear stroke from the last turning point counts too, at this speed and from this height on. Arms that sink slowly are only tired
  settle: .6, lost: .3,                          // stand still this long to set the middle; forget you after this long
  duck: { body: [.6, .35], hand: [.75, .4], wary: [.42, .24], ahead: .06, long: 4, gone: 1.4, hop: .12 },       // so far below your usual height you are down, so far below you are up again (shoulder widths, or lengths of the palm; wary: for a hand that has something to go under right ahead); look this many seconds ahead; after so many seconds this is your new height; whoever sinks out of the picture is still down for so long; and a hop leads so far above that height
  dip: { room: 1.05, soon: .15, stay: 2.4, idle: 1, high: .7 },       // a hand has little room: with less than so many palm lengths below the wrist, a dip takes it out of the picture. Then it is down, at once if something hangs ahead and otherwise after so many seconds, and for so long at most (stay). With nothing to go under a hand that stays low has only found a new place, after idle seconds. With less room than high it had better go up a little
  aside: .8,                                     // hands so far beside the shoulders are wings, whatever the rest of you does
  show: { comes: [.6, 50, 30], stays: [.35, 62, 15], near: .35, body: .25, hand: .14, yes: .45 },       // an arm that shows the way: stretched this far, the other one no higher than this and lower by so much (degrees), and at the same place (shoulder widths) for so many seconds; and how far open the lower of two arms has to be that say yes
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
    return { up, open: clamp(Math.max((up - 30) / 45, (high + .8) / .75 * clamp((out + .35) / .35)), -.5, 1.3), hand: [out, high],       // 1 is wide open; the rest shows which way the arms are going
      aim: Math.max(clamp((out - .45) / .45) * clamp((high + 1.2) / .45), clamp((high - .75) / .3) * clamp((out + .35) / .3)) };        // 1 is stretched out to the side or held up high, as when you show somebody the way. Not a hand at your ear or on your hip, nor folded arms
  };
  const l = arm(shL, elL, wrL, -1), r = arm(shR, elR, wrR, 1), level = (l.up + r.up) / 2, wings = clamp((level - 50) / 25) * clamp((150 - level) / 25), lean = (line + spine) / 2, bank = (l.up - r.up) / 2 * .55 * wings;
  const steady = Math.min(hipL[2], hipR[2]) > .5, height = -(steady ? sh[1] * .5 + hip[1] * .5 : sh[1] * .6 + (earL[1] + earR[1]) * .2);
  return { lean, bank, open: clamp((clamp(l.open) + clamp(r.open)) / 2), wing: (l.open + r.open) / 2, both: Math.min(l.open, r.open), height, size, steady, y: sh[1], unit: size, line, left: Math.max(l.up, l.open * 85), right: Math.max(r.up, r.open * 85), aim: [l.aim, r.aim], hands: [l.hand, r.hand] };
}
/** Hand points: 0 wrist, then four for the thumb and for each finger. */
export function readHand(p) {
  const palm = between(p[5], p[9], p[13], p[17]), fold = [8, 12, 16, 20].reduce((n, tip) => n + apart(p[tip], p[0]) / Math.max(apart(p[tip - 2], p[0]), 1e-4), 0) / 4, wing = clamp((fold - .85) / .4, -.5, 1.3), open = clamp(wing);      // finger tips against middle joints: .65 for a fist, 1.4 for a flat hand
  const lean = slant(p[0], palm), unit = Math.max(apart(p[0], palm), 1e-4); return { lean, bank: 0, open, wing, both: wing, height: 0, size: 1, steady: false, y: p[0][1] - unit, wrist: p[0][1], unit, line: lean, left: open * 85, right: open * 85 };       // y: where the knuckles of an upright hand would be. A hand that only tilts stays there; one that sinks or nods comes down
}

export class Reader {
  /** wary: the game knows of something that you have to go under right now. */
  constructor(kind) { this.kind = kind; this.feel = FEEL[kind]; this.wary = this.dipped = false; this.room = 9; this.zero = 0; this.settled = false; this.tilts = new Calm(3, .12); this.recent = []; this.time = 0; this.seenAt = -9; this.hopAt = -9; Object.assign(this, { seen: false, tilt: 0, lean: 0, open: 0, wing: 0, speed: 0, turn: 0, low: 0, wide: false, held: false, left: 0, right: 0, way: 0, shows: 0, from: null, since: 0, points: null, down: false, sunk: 0, fall: 0, tall: null, unit: 0, calm: 0, downAt: 0 }); }
  /** The sign for yes, on every page: the hand open, or both arms, each of them well away from the body. */
  get yes() { return this.wide && (this.kind === 'hand' || (!!this.points && this.now.both > FEEL.show.yes)); }
  /** Both arms are stretched out to the sides. In a squat most people bring them forward, and that does not count. */
  get wings() { return this.kind === 'body' && !!this.points && Math.min(this.now.hands[0][0], this.now.hands[1][0]) > FEEL.aside; }
  /** Nothing is meant: both arms hang, or the hand is held upright. */
  get rest() { return this.seen && (this.kind === 'hand' ? Math.abs(this.lean) < .3 : this.left < 45 && this.right < 45); }
  /** The sign for the next choice or the one before, way: -1, 0 or 1. One arm shows the way while the other one hangs or rests on your hip, or the hand is tilted. It counts when it has come to rest: an arm on its way to your head, or the first of two, is no sign. */
  show(now, time) {
    const S = FEEL.show, was = this.shows, body = this.kind === 'body', arm = (k, side) => { const [aim, most, less] = was === side ? S.stays : S.comes, own = k ? now.right : now.left, other = k ? now.left : now.right; return now.aim[k] > aim && other < most && own - other > less; }, side = Math.sign(this.lean);
    const way = body ? (arm(1, 1) ? 1 : arm(0, -1) ? -1 : 0) : !this.wide && Math.abs(this.lean) > (was === side ? .3 : .55) ? side : 0, at = body && way ? now.hands[way > 0 ? 1 : 0] : null;
    if (way !== was) { this.shows = way; this.way = 0; this.from = at; this.since = time; } else if (at && !this.way && apart(at, this.from) > S.near) { this.from = at; this.since = time; }
    if (way && time - this.since >= S[this.kind]) this.way = way;
  }
  /** Wings open or closed. Leap after leap nobody lowers the arms all the way: what counts is the stroke since they last turned, up or down. */
  beat({ wing, both }, dt) {
    this.speed += .6 * ((wing - this.wing) / dt - this.speed); this.wing = wing; const soon = wing + this.speed * FEEL.ahead, sink = FEEL.tire * dt;
    if (this.wide) { this.turn = Math.max(wing, this.turn - sink); if ((soon < FEEL.release && this.speed < .7) || (this.turn - soon > FEEL.stroke && this.speed < -FEEL.quick)) { this.wide = false; this.turn = wing; this.low = both; } }
    else { this.turn = Math.min(wing, this.turn + sink); this.low = Math.min(both, this.low + sink); if (!this.sinking && ((soon > FEEL.press && soon - this.turn > .2) || (soon - this.turn > FEEL.stroke && both - this.low > FEEL.stroke * .4 && wing > FEEL.least && this.speed > FEEL.quick))) { this.wide = true; this.turn = wing; } }
  }
  /** On the way down, or down already: arms that are stretched forward for balance are no wings, and fingers that spread in a dip are none either, as long as there is something to go under. */
  get sinking() { return this.kind === 'body' ? this.down || (this.fall > 1 && this.sunk > .08) : this.wary && (this.down || (this.fall > 3 && this.sunk > .2)); }
  /** How long a hand may stay down: as long as there is something to go under. */
  get patient() { return this.wary ? FEEL.dip.stay : FEEL.dip.idle; }
  /** The hand is held so low that there is hardly any picture left below it. */
  get deep() { return this.kind === 'hand' && this.seen && !this.down && this.room < FEEL.dip.high; }
  /** Down on your knees, or bent forward: your shoulders (or your hand) are well below the place where they usually are. That place follows you, quickly when you stretch, slowly when you sink, and not at all while you are down. */
  sink({ y, unit }, dt, time) {
    const D = FEEL.duck, [press, release] = D[this.wary && this.kind === 'hand' ? 'wary' : this.kind]; if (this.tall === null || this.meeting) { this.tall = y; this.unit = unit; this.sunk = this.fall = this.calm = 0; this.down = false; return; }
    const sunk = (y - this.tall) / this.unit; this.fall += .5 * ((sunk - this.sunk) / dt - this.fall); this.sunk = sunk; const soon = sunk + this.fall * D.ahead, still = Math.abs(this.fall) < .6; this.calm = still ? this.calm + dt : 0;
    if (!this.down) { if (soon > press && sunk > release) { this.down = true; this.downAt = time; } } else if (sunk < release || (soon < release && this.fall < -1.5)) this.down = false;
    const rate = this.down ? (time - this.downAt > (this.kind === 'hand' ? this.patient + .6 : D.long) ? (this.kind === 'hand' ? 5 : 2) : 0) : sunk < 0 ? (still ? (this.calm > .3 ? 5 : 1.2) : .25) : still ? .5 : .12; this.tall += (y - this.tall) * Math.min(1, dt * rate); if (!this.down && still) this.unit += (unit - this.unit) * Math.min(1, dt * .8);
  }
  /** A hand that was close to the lower edge has left the picture: it has gone down, further than the camera can see. */
  dip(gone, time) {
    if (this.kind !== 'hand' || !this.seen || this.tall === null) return; if (!this.dipped && (this.down || ((this.last < FEEL.dip.room || this.sunk > .3) && gone > (this.wary ? .03 : FEEL.dip.soon)))) { this.dipped = true; if (!this.down) { this.down = true; this.downAt = time; } }
    if (this.dipped && gone > FEEL.lost) this.wide = this.held = false;
  }
  /** Somebody else will stand there: until met() every quiet moment sets the middle again. Once it is found it takes a longer and quieter one, for they may try how leaning feels. */
  meet() { this.meeting = true; this.settled = false; this.recent = []; }
  met() { this.meeting = false; }
  /** Nobody is there, or no pictures arrive any more. */
  lose() { this.points = null; this.seen = this.wide = this.held = this.down = this.dipped = false; this.sunk = this.fall = 0; this.lean = 0; this.way = this.shows = 0; this.recent = []; }
  /** points: what the camera found, or null. time in seconds. aspect: picture width / height. */
  read(points, time, aspect = 4 / 3) {
    const dt = clamp(time - this.time, .004, .2), gone = time - this.seenAt; this.time = time;
    if (!points) { this.points = null; this.dip(gone, time); if (gone > (this.dipped ? this.patient : this.down ? FEEL.duck.gone : FEEL.lost)) this.lose(); return this; }
    if (gone > (this.dipped ? 2.4 : 1.2)) { this.settled = false; this.recent = []; this.tilts.v = null; this.tilts.d = 0; this.speed = 0; this.open = this.wing = this.turn = this.low = 0; this.tall = null; } this.seenAt = time; this.seen = true;
    const p = this.points = points.map(([x, y, v]) => [(1 - x) * aspect, y, v]), now = (this.kind === 'body' ? readBody : readHand)(p); this.now = now; this.left = now.left; this.right = now.right;
    this.open = now.open; this.dipped = false; if (this.kind === 'hand') { const room = (1 - now.wrist) / (this.unit || now.unit); this.room += (room - this.room) * (this.room > 8 ? 1 : Math.min(1, dt * 1.5)); this.last = room; } this.sink(now, dt, time); this.beat(now, dt);
    // The middle: how you stand when you stand still. Later it follows you very slowly.
    const r = this.recent; r.push({ time, lean: now.lean, open: now.open, height: now.height, size: now.size, steady: now.steady }); while (r[0].time < time - .8) r.shift();
    if (!this.settled || this.meeting) { const [long, still] = this.settled ? [.75, 2] : [FEEL.settle, 5], last = r.filter((q) => q.time > time - long), all = last.map((q) => q.lean), mean = all.reduce((a, b) => a + b, 0) / all.length; if (r[0].time < time - long && last.every((q) => q.open < .45) && Math.max(...all) - Math.min(...all) < still && Math.abs(mean) < this.feel.zero) { this.zero = mean; this.settled = true; } }
    else if (!this.wide && !this.down && Math.abs(now.lean - this.zero) < this.feel.dead * 2) this.zero += (now.lean - this.zero) * dt / 15;
    // Lean with the body, bank with the arms, or both: the clearer one counts.
    // While you go down your back tells nothing, it may even point at the camera; then the shoulders alone do, and less of it.
    const deep = this.kind === 'body' ? clamp((this.sunk - .15) / .35) : 0, body = (now.lean + (now.line * .7 - now.lean) * deep) - this.zero * (1 - deep), bank = now.bank, both = body * bank > 0 ? Math.sign(body) * Math.max(Math.abs(body), Math.abs(bank)) : body + bank; this.tilt = this.tilts.next(both, dt, FEEL.ahead); const t = Math.abs(this.tilt); this.lean = Math.sign(this.tilt) * clamp((t - this.feel.dead) / (this.feel.full - this.feel.dead)); this.show(now, time);
    // A real hop leaps too: shoulders and hips rise together, quickly, and higher than you stand. Measured against your usual width, which does not tremble like that of a single picture.
    if (this.kind === 'body' && this.sunk < -FEEL.duck.hop && time - this.hopAt > .55) { const usual = r.reduce((n, q) => n + q.size, 0) / r.length, low = r.filter((q) => q.time > time - .22 && q.steady === now.steady).reduce((a, q) => (q.height < a.height ? q : a), now), rise = (now.height - low.height) / usual; if (rise > .2 && rise / Math.max(time - low.time, .03) > 1.5) this.hopAt = time; }
    this.held = this.wide || time - this.hopAt < .2; return this;
  }
}
