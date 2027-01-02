import { clamp, lerp, approach } from './math.js';
import { CHEST, hangs, lift, LINTEL, MOVE, SKY, spotOf, windAt, wings } from './course.js';

export const RULES = 'windride-1';
export const PETALS = 3;
export const PETAL_EVERY = 90;          // light needed to regrow a lost petal
export const TRAVELER = Object.freeze({
  aerin: { lean: 1, wind: 1, glide: 1, leap: 1 },
  lyra: { lean: .96, wind: .84, glide: .80, leap: 1 },
  faye: { lean: 1.16, wind: 1.04, glide: 1.04, leap: 1.05 },
});
export const POINTS = Object.freeze({ mote: 10, feather: 500, ride: 120, perfect: 100, close: 60, under: 60, hurdle: 60, gate: 150, save: 80, petal: 250, surge: 150, ring: 120, swoop: 60, lantern: 500 });
export const TEETER = .62;              // seconds to lean back in from the edge
export const DUCK = Object.freeze({ down: .13, up: .20, least: .5, late: .07, turn: .3, drop: 2.2 });       // crouching: seconds to go down and to come up, how long it lasts at least, how late it still counts, how much slower you turn, and how much faster you fall
export const CRASH = Object.freeze({ still: .32, low: .72, back: 2.2, drop: 2.5 });       // flying into a wall: seconds without a step forward, seconds in which the wind holds you down so that you slip through under it, and how fast it throws you back and down
/** In front of a camera the wind helps you home: much on the first stage, little on the last ones, a bit more after each fall. On the endless path it never grows: a record is a record. When several people take turns, everybody gets the same. */
export const HELP = Object.freeze({ stage: [.75, .45, .35, .3, .25, .2], fall: .15, endless: .35, turns: .6 }), helping = (course, falls) => (course.endless ? HELP.endless : course.turns ? HELP.turns : clamp(HELP.stage[course.world] + HELP.fall * falls));
/**
 * Two ways to fly, and nothing else to adjust. gentle forgives: arms that stay open leap by themselves at every edge, a bump costs nothing but rhythm, and in front of a camera a soft kerb and all of the helping wind keep you on the path. It earns two stars at most.
 * standard wants to be flown. fold: so many seconds after you have landed the wings fold, and only arms that come down first can open them again (in front of a camera; a key is a tap anyway). hurts: whoever bumps with no more rhythm than ×tough loses a petal, and then has rest seconds of peace; a wall (LINTEL) costs one whatever the rhythm is. graze: a camera is not exact, so metres of touching something beside the path that do not count there.
 * carry: in front of a camera the path holds you for a moment beyond its edge, because a camera tells late that your arms are open. Whether that moment may also carry somebody across who never opens them.
 * kerb and help: how much is left of the soft kerb and of the wind that helps you home. toe: how much of the moment on tiptoe is left, and sure: how much of that for whoever has keys, a mouse or a pad, for a thumb on glass needs all of it.
 * What makes up for the delay of a camera (patience) is no help, and the same everywhere.
 */
export const LEVELS = Object.freeze({
  gentle: Object.freeze({ fold: Infinity, hurts: false, tough: 0, rest: 0, graze: 0, carry: true, kerb: 1, help: 1, toe: 1, sure: 1, stars: 2 }),
  standard: Object.freeze({ fold: 1, hurts: true, tough: 1, rest: 4, graze: .2, carry: false, kerb: 0, help: .7, toe: 1, sure: .65, stars: 3 }),
});
/** What standard still forgives, from the first stage to the last: the wind lets go of your hand, a little more on every path and in every sky. In the last world and on the endless way it has let go, and every bump and every step beside the path counts. */
export const LADDER = Object.freeze({ tough: [1, 2, 3, 3, 4, 5], rest: [4, 4, 3, 2.5, 2, 0], graze: [.2, .2, .18, .15, .1, 0], help: [.7, .7, .65, .5, .3, 0], toe: [1, .95, .9, .75, .5, 0] });
const RUNGS = LADDER.tough.map((_, i) => Object.freeze({ ...LEVELS.standard, ...Object.fromEntries(Object.entries(LADDER).map(([k, v]) => [k, v[i]])) }));
/** The rules that count on a course. The first path is the same for everybody, and in the short rounds of a party nobody has to be good. Whoever wants standard in the middle of a gentle ride is held as on the first stage, for the ground stays as narrow as it is. */
export const lawOf = (course, level) => (course.easy || level === 'gentle' ? LEVELS.gentle : RUNGS[course.endless && !(course.crew > 1) ? 5 : course.turns || course.endless || course.slim ? 0 : clamp(course.world, 0, 5)]);
/** The colours come back in waves, one at each of these shares of the light. Between two waves they only seep in. */
export const WAVES = Object.freeze([.05, .15, .28, .44, .62, .82]);
const LAST = .77, SEEP = .3, SPELL = 2.4;       // after the last wave the rim of the sky is still pale: that is for the arrival. And between two waves there are at least so many seconds
const HOME = { room: .3, far: 1.7, pull: 26 };       // metres inside the edge that feel safe, metres beside it that can still be saved, strength of the helping wind

/**
 * Fixed-step, deterministic run. Input is { lean: -1..1, leap: held?, open?, down?, wide? } per step. open holds the cloak open like a held leap, but never starts one: a thumb that comes back to the glass in the air. down: crouch. wide: a camera sees both arms stretched out to the sides.
 * Nothing here knows about the screen, sound or real time.
 */
export class Run {
  /**
   * For controls that need longer to arrive (a camera): patience is how many seconds the path holds you beyond its edge; with it, open wings at the edge are enough to take off.
   * grace, 0 to 1, is how much the wind helps you home: a soft kerb, a longer moment on tiptoe, and a hand under your cloak when you come down just beside the path.
   * beyond: after a fall the whale sets you down beyond the place where you fell, not before it. For people who take turns: nobody hangs at one place while the others wait. With the last petal the ride ends as always, and the next one flies.
   * mercy: that too, and the ride never ends before the beacon. A fall costs a petal while there is one. For whoever flies for the first time.
   * relay: on the endless way you come to rest at every lantern, and somebody else takes the light from there (takeOver).
   * level: gentle or standard, see LEVELS. glass: whether a thumb steers, or a tilted phone.
   */
  constructor(course, { traveler = 'aerin', petals = PETALS, level = 'standard', lessons = null, patience = 0, grace = 0, glass = false, mercy = false, beyond = mercy, relay = false } = {}) {
    this.course = course; this.traits = TRAVELER[traveler] || TRAVELER.aerin; this.travelerId = traveler;
    this.rule(level); this.eased = false; this.spread = 0; this.furled = this.winged = false; this.hurt = -99; this.hurts = 0;       // whether any part was flown gently; seconds with open arms since the landing, whether the wings have folded because of it; when a bump last cost a petal, and how often
    this.patience = patience; this.grace = grace; this.glass = glass; this.mercy = mercy; this.beyond = beyond; this.steps = 0; this.time = 0; this.carry = 0; this.phase = 'run'; this.timer = 0; this.events = [];
    const from = course.start || { s: 0, x: 0 }; this.s = from.s; this.v = course.speedAt(from.s) * .55; this.x = from.x; this.vx = 0; this.y = 0; this.vy = 0;
    this.lean = 0; this.leanV = 0; this.grounded = true; this.air = 0; this.gliding = false; this.edgeFall = false; this.sailing = false;
    this.sinceFloor = 0; this.brink = 0; this.slipped = false; this.leapWish = 0; this.leapHeld = false; this.leapt = false; this.windForce = 0; this.zone = null; this.floor = null;
    this.ride = 0; this.rideScore = 0; this.rideTime = 0; this.surge = 0; this.inDraft = false; this.teeter = 0; this.teeterSide = 0; this.saveRest = 0; this.stagger = 0; this.guard = 0; this.daze = 0; this.creaked = null;       // daze: how much longer a wall keeps you down; creaked: the loose stones you have run on last
    this.flow = 0; this.idle = 0; this.score = 0; this.light = 0; this.regionLight = 0; this.wave = 0; this.waved = -SPELL; this.regrow = 0; this.regrown = 0; this.petals = petals; this.maxPetals = petals;
    this.feathers = []; this.falls = 0; this.bumps = 0; this.perfects = 0; this.rides = 0; this.ridden = 0; this.closeCalls = 0; this.bestMult = 1; this.chain = 0; this.bestChain = 0; this.chainTimer = 0;
    this.cursor = { mote: 0, prompt: 0, mark: 0, floor: 0 }; this.passed = new Set();
    this.sky = null; this.base = 0; this.fold = 0; this.breath = 1; this.hoops = 0; this.row = 0; this.aloft = 0; this.longest = 0;       // open sky: seconds with closed wings, breath for the next beat, rings, seconds in the air
    this.lessons = lessons; this.slow = 1; this.lesson = null; this.lifted = false; this.glided = 0; this.result = null;
    this.relay = relay; this.lanterns = 0; this.strung = []; this.storm = false; this.storms = 0; this.home = false; this.leaps = 0; this.low = 0; this.tuck = 0; this.downHeld = this.spent = this.meant = false; this.ducks = 0; this.unders = 0; this.ceiling = null;       // the endless way: lanterns lit, what each of them was worth, whether a storm blows, storms chosen, whether the lantern of this world burns; and crouching: how low you are, 0 to 1, how long you stay so at least, how often you went down, how many things you slipped under, and one that is just above you
    if (course.start) { for (const l of course.lanterns) if (l.s < this.s) this.passed.add(l); this.home = true; for (const k of ['prompt', 'mark']) while (course[k + 's'][this.cursor[k]]?.s < this.s) this.cursor[k]++; }       // whoever sets out from a lantern has its light, and all that lies behind it has been
  }
  /** Which level counts from now on. It may change on the way: on the pause page, or with the next player of a relay. */
  rule(level) { this.level = LEVELS[level] ? level : 'standard'; this.law = lawOf(this.course, this.level); if (this.course.endless) this.course.gentle = this.level === 'gentle'; }       // the next leg of the endless way is laid for it
  /** How much the wind helps you home, 0 to 1. */
  get aid() { return this.grace * this.law.help; }
  get multiplier() { return 1 + Math.min(4, Math.floor(this.flow * 5 + 1e-9)); }
  get progress() { return this.course.endless ? 0 : clamp(this.s / this.course.length); }
  get restored() { return this.course.endless ? clamp(this.regionLight / 95) : clamp(this.light / (this.course.maxLight * .92)); }
  /** How much of the sky has its colours back, 0 to 1. Whoever reaches the beacon gives back all of them. */
  get colour() {
    if (this.phase === 'finish' || this.result?.won || this.home || (this.phase === 'over' && this.lanterns)) return 1; const n = this.wave, a = WAVES[n - 1] || 0, b = WAVES[n] || 1; return lerp(this.dye(n), n < WAVES.length ? this.dye(n + 1) : LAST + .05, clamp((this.restored - a) / (b - a)) * SEEP);
  }
  /** The colour after so many waves. In a pale world the first one has to show at once what the light is for. */
  dye(waves) { const dawn = this.course.dawn; return lerp(dawn, LAST, (waves / WAVES.length) ** (.4 + .7 * dawn)); }
  /** On the endless path every new petal takes more light than the last. */
  get petalCost() { return PETAL_EVERY + (this.course.endless ? 60 + 150 * this.regrown : 0); }
  get reach() { return .72 + .5 * this.flow + (this.surge > 0 ? .4 : 0); }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  // --- ground queries --------------------------------------------------------
  shift(f) { return f.sway ? Math.sin(this.time * f.sway.freq + f.sway.phase) * f.sway.amp : 0; }
  slope(f) { return f?.tilt ? Math.sin(this.time * f.tilt.freq + f.tilt.phase) * f.tilt.amp : 0; }
  *under(s) {
    const list = this.course.floors, c = this.cursor;
    while (c.floor < list.length && list[c.floor].b < this.s - 60) c.floor++;
    for (let i = c.floor; i < list.length && list[i].a <= s; i++) if (list[i].b >= s) yield list[i];
  }
  floorAt(s, x, slack = 0) {
    let best = null, bestGap = Infinity;
    for (const f of this.under(s)) { const gap = Math.abs(x - f.x - this.shift(f)) - f.w / 2; if (gap <= slack && gap < bestGap) { best = f; bestGap = gap; } }
    return best;
  }
  nearestFloor(s, x) {
    let best = null, gap = Infinity;
    for (const f of this.under(s)) { const d = Math.abs(x - f.x - this.shift(f)) - f.w / 2; if (d < gap) { gap = d; best = f; } }
    return best;
  }

  // --- clock -----------------------------------------------------------------
  tick(delta, input) {
    if (!(delta > 0)) return;
    // Time leans in with you: a lesson waits, and the edge gives a heartbeat more.
    this.carry += Math.min(delta, .1) * this.slow * (this.teeter > 0 ? .72 : 1);
    while (this.carry >= MOVE.step - 1e-9 && this.phase !== 'over') { this.step(input); this.carry -= MOVE.step; }
  }
  step(input) {
    const dt = MOVE.step; this.steps++; this.time = this.steps * dt; this.timer += dt; this.eased ||= this.level === 'gentle'; this.course.ensure(this.s);
    const leap = !!input.leap, free = !(this.daze > 0), held = free && (leap || !!input.open), pressed = free && leap && !this.leapHeld; this.leapHeld = leap; this.winged = !!input.wide;
    this.leapWish = pressed ? MOVE.buffer : Math.max(0, this.leapWish - dt); this.crouch(!!input.down && this.phase === 'run', held, dt);
    if (this.phase === 'run') this.move(clamp(input.lean || 0, -1, 1), held, pressed, dt);
    else if (this.phase === 'lost') this.fallStep(dt);
    else if (this.phase === 'finish') this.finishStep(dt);
    else if (this.phase === 'rest') this.restStep(dt);
  }

  /** Down at once, for half a second at least, and up again. A leap ends it, until you go down anew. In the air only a closed cloak can be pulled together: open wings do not mind. */
  crouch(down, held, dt) {
    if (!down) this.spent = false; else if (this.leapWish > 0) this.spent = true; const thrown = this.daze > 0, on = thrown || (down && !this.spent && (this.grounded || (!held && !this.sky))), was = this.low;
    if (on && !this.downHeld && !thrown) { this.tuck = DUCK.least; this.meant = true; } this.downHeld = on; this.tuck = this.leapWish > 0 || (held && !this.grounded) ? 0 : Math.max(0, this.tuck - dt); this.low = clamp(this.low + (on || this.tuck > 0 ? dt / DUCK.down : -dt / DUCK.up));
    if (was < .5 && this.low >= .5 && this.grounded && !thrown) { this.emit('duck'); if (this.meant) { this.ducks++; if (this.lessons) this.lessons.duck = true; } } if (!this.low) this.meant = false;
  }
  move(steer, held, pressed, dt) {
    const c = this.course, t = this.traits, sky = this.sky = c.skies.find((k) => this.s >= k.a && this.s <= k.b) || null, fly = sky && !this.grounded;
    this.guard = Math.max(0, this.guard - dt); this.stagger = Math.max(0, this.stagger - dt); this.daze = Math.max(0, this.daze - dt); this.saveRest = Math.max(0, this.saveRest - dt); this.surge = Math.max(0, this.surge - dt);
    this.teach(steer, held, pressed);
    // Wind: leaning into it holds you, rides it and feeds the flow.
    const w = windAt(c, this.s); this.zone = w?.zone || null;
    const force = (w ? w.force : 0) * t.wind; this.windForce = force;
    let target = steer * MOVE.leanMax;
    if (force && steer * force < 0) target = -Math.sign(force) * windwardLean(force) * Math.abs(steer) - force * 1.5 / (MOVE.leanSpring * t.lean);
    if (this.stagger > 0) target *= .55; if (!force) target *= 1 - DUCK.turn * this.low;
    this.leanV += ((target - this.lean) * MOVE.leanSpring * t.lean - this.leanV * MOVE.leanDamp + force * 1.5) * dt;
    this.lean = clamp(this.lean + this.leanV * dt, -.95, .95);

    const floor = this.floor = this.grounded ? this.floorAt(this.s, this.x, .02) : null;
    let push = MOVE.leanAccel * t.lean * Math.sin(this.lean) * (this.grounded ? 1 : .74) + force * (this.grounded ? 1 : .8);
    if (floor) {
      push += Math.sin(this.slope(floor)) * 10;
      if (floor.sway) this.x += Math.cos(this.time * floor.sway.freq + floor.sway.phase) * floor.sway.amp * floor.sway.freq * dt;
      const kerb = Math.max(c.kerb, this.aid * this.law.kerb); if (kerb) {      // a soft kerb for first steps, and in front of a camera when you fly gently: it slows, never steers for you
        const side = this.x - floor.x - this.shift(floor), spare = floor.w / 2 - Math.abs(side);
        if (spare < .5 && this.vx * side > 0) push -= Math.sign(side) * (.5 - spare) * 44 * kerb;
      }
    }
    if (fly) push = this.wide(push / .74 * SKY.bank + force * (SKY.bank - .8 / .74 * SKY.bank), sky);
    else if (this.grace && !this.grounded && !this.inDraft && !this.edgeFall && this.leapt) push += this.homing();
    this.vx += (push - (fly ? SKY.drag : MOVE.drag) * this.vx) * dt;

    this.rideWind(force, dt);
    const speed = c.speedAt(this.s) * (1 + MOVE.flowSpeed * this.flow) * (this.stagger > 0 ? .62 : 1) * (this.gliding ? 1.06 : 1) + this.ride * 1.3 + (this.surge > 0 ? 2 : 0);
    this.base = speed; if (!fly || this.inDraft) this.v = approach(this.v, this.daze > CRASH.low - CRASH.still ? 0 : speed, this.stagger > 0 ? 9 : 2.6, dt);

    const before = this.s; this.s += this.v * dt; this.x += this.vx * dt;
    this.vertical(held, dt);
    if (this.phase !== 'run') return;
    this.gather(before); this.encounter(before); if (this.phase !== 'run') return;
    // Flow fades when nothing happens; five steps drive the multiplier.
    this.idle += dt; this.chainTimer -= dt; if (this.chainTimer <= 0) this.chain = 0;
    if (this.idle > 1.1) this.flow = Math.max(0, this.flow - .035 * dt * (1 + this.flow * 2));
    this.bestMult = Math.max(this.bestMult, this.multiplier);
    if (this.s >= c.length) this.arrive();
  }

  /** Where will you come down? If that is just beside the path, the wind leans on you, the more the nearer you are to the ground. */
  homing() {
    const fall = this.gliding ? MOVE.glideFall * this.traits.glide : 0, down = fall ? this.y / fall : (this.vy + Math.sqrt(this.vy ** 2 + 2 * this.course.g * Math.max(0, this.y))) / this.course.g, f = down < 1.1 && this.nearestFloor(this.s + this.v * down, this.x); if (!f) return 0;
    const side = this.x + this.vx * down * .7 - f.x - this.shift(f), miss = Math.abs(side) - f.w / 2 + HOME.room; return miss > 0 && miss < HOME.far ? -Math.sign(side) * Math.min(miss, 1) * HOME.pull * this.aid : 0;
  }
  /** Arms that simply stay open would carry you past a short floor and into the gap behind it. In front of a camera the wind sets you down in time. */
  setDown(fall) {
    if (!this.aid || !this.gliding || this.y <= 0) return fall; const at = this.s + this.v * this.y / fall; if (this.nearestFloor(at, this.x)) return fall;
    let f = null; for (const o of this.course.floors) if (o.b < at && o.b > this.s + 1 && Math.abs(this.x - o.x) < o.w / 2 + 1.5 && (!f || o.b > f.b)) f = o; return f ? clamp(this.y * this.v / (f.b - .9 - this.s), fall, fall * 4) : fall;
  }
  /** In front of a camera the arms may simply stay open. In standard the wings do not: a while after you have landed they fold, until the arms come down. Whoever crouches has folded them too, so arms that are open when you stand up again are a new pair of wings, unless they stay stretched out even down there. In the open sky and in warm air they are as you hold them. */
  furl(held, free, dt) {
    if (!held || free || this.leapWish > 0 || (this.low > .5 && !this.winged)) { this.spread = 0; return this.furled = false; }
    if (!this.grounded) { if (!this.furled) this.spread = 0; } else if (this.patience) { this.spread += dt; if (this.spread > this.law.fold && !this.furled) { this.furled = true; this.emit('furl'); } } return this.furled;
  }
  vertical(held, dt) {
    const c = this.course, g = c.g, t = this.traits;
    const draft = c.drafts.find((d) => this.s >= d.a && this.s <= d.b && Math.abs(this.x - d.x) < d.r + .5); if (this.furl(held, this.sky || draft, dt)) held = false;
    if (this.grounded) {
      if (this.floorAt(this.s, this.x)) { this.sinceFloor = 0; this.brink = this.s; this.teeter = Math.max(0, this.teeter - dt * 2); }
      else {
        const near = this.nearestFloor(this.s, this.x);
        if (near && this.sinceFloor === 0 && !this.sky) this.balance(near, dt);
        else this.sinceFloor += dt;
      }
      if (this.grounded && (this.leapWish > 0 || ((this.patience || this.sky) && held && this.sinceFloor > 0))) this.leap();
      else if (this.sinceFloor >= MOVE.coyote && this.slips()) { this.grounded = false; this.vy = -.6; this.air = 0; this.leapt = false; this.teeter = 0; this.slipped = !this.law.carry && this.patience > 0; }
      if (draft && this.grounded) { this.grounded = false; this.vy = 2.4; this.air = 0; this.leapt = false; this.teeter = 0; }
      if (this.grounded) { const f = this.floor; if (f?.loose && this.creaked !== f) this.emit('creak', { id: f.id }); this.creaked = f?.loose ? f : null; this.y = 0; this.inDraft = false; this.gliding = false; this.aloft = 0; return; }
    }
    this.air += dt;
    if (draft && !this.edgeFall) {
      if (!this.inDraft) { this.inDraft = this.sailing = true; this.draftAt = { s: this.s, y: this.y }; this.emit('draft'); this.gain(.08); }
      // The column always carries you to its top, however fast you ride through it.
      const from = this.draftAt, len = Math.max(1, draft.b - from.s), u = clamp((this.s - from.s) / len), climb = clamp(draft.top - from.y, 0, draft.sky ? len * .75 : 99);       // in open sky you may meet it late, then it lifts you less
      this.vy = approach(this.vy, climb * 6 * u * (1 - u) / len * this.v + (from.y + climb * lift(u) - this.y) * 7, 16, dt);
      this.x += (draft.x - this.x) * 1.3 * dt; this.gliding = true; this.fold = 0; this.breath = 1;
    } else if (this.sky && !this.edgeFall) this.soar(held, dt);
    else {
      this.inDraft = false;
      const fall = this.setDown(MOVE.glideFall * t.glide * Math.sqrt(c.gravity) * (this.sailing ? MOVE.sail : 1));   // warm air stays in the cloak for a while
      if (!held && this.vy > 2.2 && this.leapt) this.vy -= g * 1.5 * dt;   // short tap, short hop
      if (this.downHeld) this.vy -= g * DUCK.drop * dt;       // pulled together you come down sooner
      const glide = held && this.vy < 0 && !this.edgeFall; if (!glide || this.vy > -fall) this.vy -= g * dt;
      if (glide && !this.gliding) this.emit('glide');
      if (glide && this.vy < -fall) this.vy = approach(this.vy, -fall, 16, dt);
      this.gliding = glide;
    }
    if (this.sky) this.longest = Math.max(this.longest, this.aloft += dt); const was = this.y; this.y += this.vy * dt;
    if (this.y <= 0 && this.vy <= 0 && was > -.55 && !this.edgeFall && !(this.slipped && !held) && this.floorAt(this.s, this.x, .10 + .25 * this.aid)) { this.land(); return; }
    if (this.y < (this.sky ? SKY.low : -1.1)) this.lose();
  }
  /** Open sky has no edges. Far out the wind turns you back, and near solid ground it leads you there. */
  wide(push, sky) {
    const left = sky.b - this.s, shore = left < 60 ? this.course.floors.find((f) => f.a >= sky.b - 1) : null, k = shore ? clamp((60 - left) / 45) : 0, half = lerp(SKY.half, shore ? shore.w / 2 - .7 : 0, k), mid = (shore?.x || 0) * k + sky.x * (1 - k), off = this.x - mid, over = Math.abs(off) - half;
    return over > 0 ? push - Math.sign(off) * over * 9 : push;
  }
  /** Open wings sail, closed ones dive, and what you fall becomes speed, and speed becomes height. */
  soar(held, dt) {
    const c = this.course, sky = this.sky, left = (sky.b - this.s) / Math.max(4, this.v), rim = c.floors.find((f) => f.a > this.s - .2 && f.a - this.s < this.v * 1.1); this.inDraft = false;
    let sink = SKY.sink * this.traits.glide * Math.sqrt(c.gravity), soft = sky.soft, rise = this.zone ? this.ride * SKY.ride : 0, open = held;
    if (left < 4.5 && this.y > .4) { soft = 0; sink = clamp((this.y - .3) / Math.max(.4, left), sink, 6); }                       // the air lets you down in time
    if (rim && this.y < 1.3 && this.vy < 3) { open = true; rise += (1.6 - this.y) * 3; }                                             // and climbs over the rim of every island
    else if (open && this.y < 3 && c.floors.some((f) => f.a <= this.s && f.b > this.s + 3)) { soft = 0; sink = Math.max(sink, 2.4); }     // over solid ground wings let you down
    const did = wings(this, open, this.base, dt, { sink, lift: rise, soft, power: this.traits.leap }); this.leapt = true; this.gliding = open;
    if (did === 'swoop') { this.gain(.06); this.points(POINTS.swoop, 'swoop', { speed: this.v - this.base }); } else if (did) this.emit('beat');
    if (held && this.lessons) this.lessons.sail = true;
  }
  /** Beyond the edge without a leap: has the moment passed in which a camera may still tell that you have opened your arms? Nobody waits for those who crouch there. And nobody runs on through the air until the other side is reached: from there on only open wings can still save you. */
  slips() {
    if (this.low > .5 || this.sinceFloor >= MOVE.coyote + this.patience) return true; if (this.law.carry) return false;
    const next = this.course.floors.find((f) => f.a > this.s); return !!next && next.a - this.s < (next.a - this.brink) * .3;
  }
  /** Over the side: a moment on tiptoe to lean back in. */
  balance(near, dt) {
    const mid = near.x + this.shift(near), side = Math.sign(this.x - mid), edge = mid + side * near.w / 2;
    if (!this.teeter) this.emit('teeter', { side });
    this.teeter += dt; this.teeterSide = side; this.x = side * Math.min(side * this.x, side * edge + .16); this.vx *= Math.exp(-7 * dt);
    if (side * this.lean < -.08) {
      this.x -= side * 1.9 * dt;
      if (side * (this.x - edge) <= 0) {
        if (this.teeter > .16 && this.saveRest <= 0) { this.gain(.05); this.points(POINTS.save, 'save'); this.saveRest = 5; }
        this.teeter = 0;
      }
    }
    const { toe, sure } = this.law; if (this.teeter > (this.glass || sure === 1 ? TEETER * toe : TEETER * toe * sure + this.patience) * (1 + .6 * this.aid)) { this.grounded = false; this.vy = -.5; this.vx = side * 2.2; this.leapt = false; this.teeter = 0; this.edgeFall = true; this.air = 0; }
  }
  leap() {
    this.vy = MOVE.leap * this.traits.leap; this.grounded = false; this.leapWish = 0; this.air = 0; this.leapt = true; this.teeter = 0; this.sinceFloor = 0;
    this.gliding = this.slipped = false; this.leaps++; this.emit('leap'); if (this.lessons && !this.lifted) this.lessons.leap = true; this.lifted = false;
  }
  land() {
    const speed = -this.vy, long = this.air, f = this.leapt && this.floorAt(this.s, this.x, .10 + .25 * this.aid); if (f?.loose && this.law.hurts) return this.sink(f); this.y = 0; this.vy = 0; this.grounded = true; this.gliding = false; this.sinceFloor = 0; this.brink = this.s; this.inDraft = this.sailing = this.slipped = false;
    const perfect = long > .32 && Math.abs(this.lean) < .17 && this.leapt;
    this.emit('land', { speed, perfect, air: long });
    if (perfect) { this.perfects++; this.gain(.07); this.points(POINTS.perfect, 'perfect'); }
  }

  /** Loose stones give way under whoever comes down on them from above, and no wings help. In gentle they hold. */
  sink(f) { this.y = 0; this.vy = -1.6; this.air = 0; this.gliding = this.leapt = this.inDraft = this.sailing = false; this.edgeFall = true; this.emit('sink', { id: f.id, s: this.s, x: this.x }); }

  rideWind(force, dt) {
    const eq = force ? balanceLean(force) : 0, against = -Math.sign(force) * this.lean;
    if (Math.abs(force) > 1.5 && against > eq * .45 && this.stagger <= 0) {
      const off = Math.abs(against - eq) / eq, q = off < .34 ? 1 : clamp(1 - (off - .34) * 1.1, .35, 1);
      if (!this.rideTime) this.emit('ride');
      this.ride = approach(this.ride, q, 7, dt); this.rideTime += dt; this.ridden += dt; this.idle = 0;
      this.gain(.21 * q * dt);
      const p = POINTS.ride * q * this.multiplier * dt; this.score += p; this.rideScore += p;
      if (this.lessons) this.lessons.ride = (this.lessons.ride || 0) + dt;
    } else this.ride = approach(this.ride, 0, 5, dt);
    if (this.rideTime && !this.zone) {       // the river ends: what you gathered flings you on
      const points = Math.round(this.rideScore), time = this.rideTime; this.rideTime = 0; this.rideScore = 0;
      if (time > 1) { this.rides++; this.surge = 1.3; if (this.sky && !this.grounded) this.vy = Math.max(this.vy, 3.6); this.points(POINTS.surge, 'surge', { ride: points, time }); }
    }
  }

  gain(amount) { this.idle = 0; const m = this.multiplier; this.flow = clamp(this.flow + amount); if (this.multiplier > m) this.emit('mult', { value: this.multiplier }); }
  points(base, kind, data = {}) { const p = base * this.multiplier; this.score += p; this.emit(kind, { points: p, ...data }); }

  gather(before) {
    const c = this.course, y = this.y + CHEST - .45 * this.low, r = this.reach + (this.sky && !this.grounded ? SKY.reach : 0), look = this.s + r * .8;
    while (this.cursor.mote < c.motes.length && c.motes[this.cursor.mote].s < before - 1.4) this.cursor.mote++;
    for (let i = this.cursor.mote; i < c.motes.length; i++) {
      const m = c.motes[i]; if (m.s > look) break; if (this.passed.has(m)) continue;
      if (Math.hypot(m.x - this.x, (m.y - y) * .78, Math.max(0, this.s - m.s) * .8) < r) {
        this.passed.add(m); this.light++; this.regionLight++; this.chain++; this.bestChain = Math.max(this.bestChain, this.chain); this.chainTimer = 1.3; this.gain(.011);
        this.score += POINTS.mote * this.multiplier; this.emit('mote', { x: m.x, y: m.y, s: m.s, chain: this.chain }); if (this.wave < WAVES.length && this.restored >= WAVES[this.wave] && this.time >= this.waved + SPELL) { this.waved = this.time; this.emit('bloom', { wave: ++this.wave }); }
        if (this.petals < this.maxPetals && ++this.regrow >= this.petalCost) { this.regrow = 0; this.regrown++; this.petals++; this.emit('petal', { petals: this.petals }); }
      }
    }
    for (const f of c.feathers) {
      if (f.s > look) break; if (f.s < before - 1.4 || this.passed.has(f)) continue;
      if (Math.hypot(f.x - this.x, f.y - y) < r + .25) { this.passed.add(f); this.feathers.push(f.i); this.gain(.12); this.points(POINTS.feather, 'feather', { x: f.x, y: f.y, s: f.s, index: f.i, count: this.feathers.length }); }
    }
  }
  encounter(before) {
    const c = this.course; if (c.endless) this.onward(c); if (this.phase !== 'run') return;
    for (const g of c.gates) {
      if (g.s > this.s) break; if (g.s <= before || this.passed.has(g)) continue; this.passed.add(g);
      const off = Math.abs(this.x - g.x);
      if (off < .74) { this.gain(.10); this.points(POINTS.gate, 'gate', { x: g.x }); }
      else if (off < 1.06 && this.y < 2.2) this.bump(Math.sign(this.x - g.x) || 1, 'gate');
    }
    for (const g of c.rings) {
      if (g.s > this.s) break; if (g.s <= before || this.passed.has(g)) continue; this.passed.add(g);
      const off = Math.abs(this.x - g.x), inside = g.arch ? off < g.arch.half && this.y < g.arch.top : Math.hypot(off, this.y + CHEST - g.y) < g.r + .25;
      if (!inside) { this.row = 0; if (g.arch && off < g.arch.wide / 2 && this.y < g.arch.top + 1.5) this.bump(Math.sign(this.x - g.x) || 1, 'gate'); continue; }
      this.hoops++; this.row++; this.gain(.09); this.v += 1.6; this.vy = Math.max(this.vy, 2.4); this.points(POINTS.ring + 20 * Math.min(5, this.row - 1), 'ring', { x: g.x, y: g.y, s: g.s, id: g.id, row: this.row });
    }
    this.beneath();
    for (const o of c.obstacles) {
      if (o.s > this.s) break; if (o.s <= before || this.passed.has(o)) continue; this.passed.add(o); if (hangs(o)) { this.beneath(true); this.ceiling = { o, left: DUCK.late + this.patience * .7 }; this.beneath(); continue; }
      const x = spotOf(o, 0); let free;            // metres of air between you and it
      if (o.type === 'branch') free = this.y > 2.3 ? this.y - 2.3 : -(o.side * (this.x - o.x) + .04);
      else if (o.type === 'bird') { const up = Math.abs(this.y - (o.y || 0)); free = up > 1.3 ? up - 1.3 : Math.abs(this.x - x) - .55; }
      else if (o.type === 'rock') free = Math.max(Math.abs(this.x - x) - o.half - .3, Math.abs(this.y + CHEST - o.y) - o.tall - .3) * .5;
      else free = this.y > 1 ? this.y - 1 : Math.abs(this.x - x) - .60;
      const hit = free < (this.patience && !this.sky ? -this.law.graze : 0); if (hit) this.bump(o.type === 'branch' ? -o.side : Math.sign(this.x - x) || (this.x > 0 ? -1 : 1), o.type);
      else if (free < .5) { this.closeCalls++; this.gain(.05); this.points(POINTS.close, 'close'); }
    }
  }
  /** Something hangs across the way, and you are right below it. Whoever is late may still go down for a moment: a camera tells it later than you did it. now: it has to be settled. */
  beneath(now = false) {
    const w = this.ceiling; if (!w) return; const { o } = w, below = LINTEL.y + .12 - this.y - lerp(LINTEL.tall, LINTEL.tucked, this.low) >= 0, above = !!o.low && this.y > LINTEL.low - .12, flying = !this.grounded && this.y > .5; if (!below && !above && !flying && !now && (w.left -= MOVE.step) > 0) return; this.ceiling = null;
    if (below) { this.unders++; this.gain(.06); this.points(POINTS.under, 'under', { s: o.s, id: o.id, what: o.type, loose: !!o.loose }); } else if (above) { this.gain(.06); this.points(POINTS.hurdle, 'hurdle', { s: o.s, id: o.id }); } else if (flying && !o.low) this.crash(o);
    else { this.tuck = Math.max(this.tuck, DUCK.up); if (flying) this.vy = Math.min(this.vy, -CRASH.drop); this.bump(Math.sign(this.x) || 1, o.type, { spare: flying && !!o.loose, high: !o.low }); }       // it pushes you down, and under it you go on
  }
  /** Straight into a wall, in the middle of a leap: it throws you back, you drop, and the wind pushes you through below it. Whatever your rhythm is, in standard that costs a petal: nobody leaps over a wall. */
  crash(o) {
    this.s = Math.min(this.s, o.s - .25); this.bump(0, 'wall'); this.v = -CRASH.back; this.vy = Math.min(this.vy, -CRASH.drop); this.leapWish = 0; this.gliding = this.sailing = false; this.stagger = Math.max(this.stagger, CRASH.low); this.daze = CRASH.low;
  }
  /** The endless way: the two rings between which you choose, and the lanterns that you light. */
  onward(c) {
    const f = c.fork; if (f && this.s >= f.s) {
      const storm = (this.x < f.x ? -1 : 1) === f.storm; c.choose(storm); this.storm = storm; if (storm) this.storms++; this.v += 1.6; this.vy = Math.max(this.vy, 2.4); this.gain(.09); this.emit('fork', { storm, side: storm ? f.storm : -f.storm, id: f.id, s: f.s, x: this.x, y: f.y });
    }
    for (const l of c.lanterns) {
      if (l.s > this.s) break; if (this.passed.has(l) || !l.worth) continue; this.passed.add(l); this.lanterns += l.worth; this.strung.push(l.worth); this.home = true; const calm = !this.storm; this.storm = false; this.points(POINTS.lantern * l.worth, 'lantern', { worth: l.worth, count: this.lanterns, s: l.s, x: l.x, id: l.id });
      if (calm && this.petals < this.maxPetals) { this.petals++; this.regrow = 0; this.emit('petal', { petals: this.petals }); } if (this.relay) { this.phase = 'rest'; this.timer = 0; this.surge = 0; this.stop = l; this.brake = Math.max(2.4, this.v / 4); }
    }
  }
  /** The light has arrived: you slow down under the lantern and wait for whoever carries it on. */
  restStep(dt) {
    this.v = approach(this.v, 0, this.brake, dt); this.s += this.v * dt; this.x = approach(this.x, this.stop.x, 2.4, dt); this.vx = 0; this.lean = approach(this.lean, 0, 6, dt); this.ride = approach(this.ride, 0, 3, dt); this.windForce = 0; this.zone = null; this.flow = approach(this.flow, 0, 1.2, dt);
    if (this.y > 0) { this.vy = Math.max(this.vy - this.course.g * dt, -3); this.y = Math.max(0, this.y + this.vy * dt); } else { this.y = this.vy = 0; } this.grounded = this.y === 0; this.gliding = !this.grounded;
  }
  /** Somebody else runs on with the light, from where it has come to rest, each at their own level. */
  takeOver(traveler, level = this.level) {
    if (this.phase !== 'rest') return false; this.rule(level); this.spread = 0; this.furled = false; this.traits = TRAVELER[traveler] || TRAVELER.aerin; this.travelerId = traveler; this.phase = 'run'; this.timer = 0; this.v = this.course.speedAt(this.s) * .5; this.y = this.vy = this.vx = this.lean = this.leanV = 0; this.grounded = true; this.gliding = false; this.leapWish = this.air = this.teeter = this.stagger = this.daze = 0; this.leapHeld = true; this.guard = 1; this.emit('taken', { traveler }); return true;
  }
  /** spare: what comes next costs a petal anyway, the stones behind this bar. One mistake, one petal. high: somebody stood up straight where only crouching leads on. */
  bump(side, what, { spare = false, high = false } = {}) {
    if (this.guard > 0) return; const wall = what === 'wall', costs = this.law.hurts && !spare && (wall || (high || this.multiplier <= this.law.tough) && this.time - this.hurt > this.law.rest);
    const k = wall || hangs({ type: what }) ? .2 : lerp(.4, 1, this.law.toe); this.bumps++; this.stagger = .55; this.guard = .9; this.surge = 0; this.flow = Math.max(0, this.flow - .30); this.chain = 0; this.vx = side * 2.1 * k; this.leanV += side * 3.2 * k;       // what hits your forehead does not push you off the way; and where nothing holds you at the edge, nothing throws you over it either
    if (this.grounded) this.v *= .55; else if (this.sky) this.vy -= 2.5; this.emit('bump', { what, side });
    if (what !== 'rock' && !costs) return;       // stone in the open sky is hard. Anything else only takes your rhythm; in standard it hurts whoever has too little left, and everybody who meets a wall without crouching
    if (this.mercy && !this.petals) return; this.hurt = this.time; this.hurts++; if (this.petals === 1 && !this.mercy) this.lose(); else { this.petals--; this.regrow = 0; this.emit('chip', { petals: this.petals }); }
  }

  // --- falling and being caught ------------------------------------------------
  lose() {
    this.ceiling = null; this.daze = 0; this.phase = 'lost'; this.timer = 0; this.falls++; if (!(this.mercy && !this.petals)) this.petals--; this.regrow = 0; this.chain = 0; this.flow = Math.max(0, this.flow - .6);
    this.ride = 0; this.rideTime = 0; this.rideScore = 0; this.surge = 0; this.gliding = false; this.edgeFall = false; this.teeter = 0; this.lostAt = this.s; this.lostV = this.v; this.lostX = this.x; this.side = Math.sign(this.x) || 1; this.spouted = false;
    this.emit('fall', { petals: this.petals, side: this.side });
  }
  /** Solid ground before the place you fell, with room to run. */
  safeSpot() {
    let best = null;
    for (const f of this.course.floors) {
      if (f.a > this.lostAt - 1) break; if (f.b - f.a < 13.5 || f.w < 1.1 || f.loose) continue;
      const s = clamp(this.lostAt - 13, f.a + .5, f.b - 13);   // more than a second of path before the next edge
      if (!best || s > best.s) best = { s, x: f.x, floor: f };
    }
    return best || { s: 1, x: 0 };
  }
  /** From the place you fell onwards: the next solid ground with room to run, or the open sky if that begins before. */
  farSpot() {
    const c = this.course, at = (f) => Math.max(f.a + 1.5, this.lostAt), f = c.floors.find((f) => f.w > 1.1 && !f.loose && f.b - at(f) > 9), sky = c.skies.find((k) => k.a > this.lostAt && (!f || k.a < at(f)));
    return sky ? { s: sky.a + 4, x: sky.x, y: 8 } : f ? { s: at(f), x: f.x, floor: f } : this.safeSpot();
  }
  fallStep(dt) {
    const t = this.timer;
    if (t < 1.5) {
      this.vy = Math.max(-9, this.vy - 14 * dt); this.y = Math.max(-4.6, this.y + this.vy * dt); this.v = approach(this.v, 1.2, 3, dt); this.s += this.v * dt;
      this.x += this.side * 1.1 * dt; this.lean = approach(this.lean, this.side * .5, 3, dt); return;
    }
    if (this.petals <= 0 && !this.mercy) { if (t > 2) this.close(false); return; }
    if (!this.spouted) {                      // the cloud whale returns you to the path, or throws you back into the open sky
      const sky = this.course.skies.find((k) => this.lostAt >= k.a && this.lostAt <= k.b); this.spouted = true; this.back = sky ? { s: Math.max(sky.a + 4, this.lostAt - 6), x: clamp(this.lostX, -3, 3), y: 8 } : this.beyond ? this.farSpot() : this.safeSpot(); this.from = { s: this.s, x: this.x }; this.emit('spout', { s: this.back.s });
    }
    const high = this.back.y || 0, u = clamp((t - 1.5) / (high ? 1.1 : .8)), was = this.y;
    this.s = lerp(this.from.s, this.back.s, u * u * (3 - 2 * u)); this.x = lerp(this.from.x, this.back.x, u); this.y = lerp(-4.6, high || .35, u) + Math.sin(u * Math.PI) * 2.5; this.vy = (this.y - was) / dt; this.lean = approach(this.lean, 0, 6, dt);
    if (u >= 1) {
      this.phase = 'run'; this.vy = 0; this.vx = 0; this.v = this.course.speedAt(this.s) * .6; this.grounded = false; this.air = 0; this.leapt = false; this.guard = 1.8; this.leanV = 0; this.spread = 0; this.furled = this.slipped = false;
      if (this.back.floor) this.x = this.back.x + this.shift(this.back.floor); if (high) { this.vy = 1.5; this.v = this.course.speedAt(this.s); this.fold = -1; this.breath = 1; this.leapt = true; }
      this.rewind(); this.emit('caught');
    }
  }
  /** Things ahead of the return point can be met again; gathered light stays gathered. */
  rewind() {
    const c = this.course; this.cursor.mote = this.cursor.floor = 0;       // the whale may carry you further back than the rules remember
    for (const list of [c.gates, c.obstacles]) for (const o of list) if (o.s > this.s + 3) this.passed.delete(o);
  }

  arrive() {
    this.phase = 'finish'; this.timer = 0; this.points(POINTS.petal * this.petals, 'finish', { petals: this.petals });
  }
  finishStep(dt) {
    this.v = approach(this.v, 0, 2.1, dt); this.s += this.v * dt; this.x = approach(this.x, this.course.x, 2.4, dt); this.vx = 0;
    this.lean = approach(this.lean, 0, 6, dt); this.ride = approach(this.ride, 0, 3, dt);
    if (this.y > 0) { this.vy = Math.max(this.vy - this.course.g * dt, -2.4); this.y = Math.max(0, this.y + this.vy * dt); this.gliding = this.y > 0; }
    else { this.y = 0; this.vy = 0; this.grounded = true; this.gliding = false; }
    if (this.timer > 3.6) this.close(true);
  }
  close(won) {
    if (this.phase === 'over') return; this.phase = 'over';
    const c = this.course, light = c.endless ? 0 : clamp(this.light / c.maxLight), level = this.eased ? 'gentle' : 'standard', earned = won ? 1 + (light >= .62) + (light >= .8 && this.falls === 0) : 0, stars = Math.min(LEVELS[level].stars, earned);
    this.result = Object.freeze({ won, score: Math.round(this.score), light: this.light, maxLight: c.endless ? 0 : c.maxLight, share: light, stars, falls: this.falls, bumps: this.bumps,
      feathers: [...new Set(this.feathers)].sort((a, b) => a - b), featherCount: c.endless ? 0 : c.feathers.length, petals: this.petals, bestMult: this.bestMult, bestChain: this.bestChain, perfects: this.perfects, rides: this.rides, ridden: this.ridden, closeCalls: this.closeCalls, hoops: this.hoops, hoopCount: c.endless ? 0 : c.rings.length, longest: this.longest,
      lanterns: this.lanterns, strung: Object.freeze([...this.strung]), storms: this.storms, leaps: this.leaps, ducks: this.ducks, unders: this.unders, distance: Math.floor(this.s), seconds: this.time, traveler: this.travelerId, level, capped: earned > stars, rules: RULES });       // capped: in standard this ride would have earned one star more
    this.emit('over', { won });
  }
  abandon() { this.close(false); }

  // --- first steps: the world waits until each verb has been tried -------------
  teach(steer, held, pressed) {
    const c = this.course;
    while (this.cursor.prompt < c.prompts.length && c.prompts[this.cursor.prompt].s <= this.s) this.emit('prompt', { id: c.prompts[this.cursor.prompt++].id });
    while (this.cursor.mark < c.marks.length && c.marks[this.cursor.mark].s <= this.s) {
      const id = c.marks[this.cursor.mark++].id; if (id.startsWith('sky:')) { this.regionLight = this.wave = 0; this.waved = this.time; this.home = false; } this.emit('mark', { id });
    }
    const L = this.lessons; if (!L) return;
    if (steer) L.lean = true;
    let slow = 1; const hang = !L.duck && this.grounded && c.obstacles.find((o) => hangs(o) && o.s > this.s), d = hang ? hang.s - this.s : 99, last = .4 + this.v * .08;
    if (d < 5 + last) {
      this.lesson = 'duck'; if (!this.low) { slow = clamp((d - last) / 5, .05, 1); if (d < last + .1) this.tuck = DUCK.least; }       // time goes on as soon as you are down; and whoever does not know yet how to do it is pressed down by the wind, as often as it takes
    } else if (this.grounded && !this.zone) {
      const edge = this.edgeAhead(3.4);
      if (edge && (!L.leap || (edge.len > 6.4 && !L.glide))) {
        slow = clamp(edge.d / 3.4, .07, 1); this.lesson = edge.len > 6.4 ? 'glide' : 'leap';
        if (edge.d < .28 && this.leapWish <= 0) { this.leapWish = MOVE.buffer; this.lifted = true; }       // whoever does not know yet how to leap is lifted off, as often as it takes
      }
    } else if (!this.grounded && this.lesson === 'glide' && !L.glide) {
      if (held && this.gliding) { this.glided += MOVE.step; if (this.glided > .4) L.glide = true; }
      else if (this.vy < 0 && this.y > .3) slow = .14;
    }
    if (slow === 1 && this.grounded && !(this.lesson === 'duck' && d < 5 + last)) this.lesson = null;
    this.slow = slow;
  }
  /** Distance to the end of the ground you stand on, and how wide the gap is. */
  edgeAhead(range) {
    const f = this.floorAt(this.s, this.x, .1); if (!f || f.b - this.s > range) return null;
    if (this.course.drafts.some((d) => d.a < f.b + 1 && d.b > f.b)) return null;
    const next = this.course.floors.find((n) => n.b > f.b + .01); if (!next) return null;
    const len = next.a - f.b; return len < .5 ? null : { d: f.b - this.s, len };
  }
}
/** The lean that exactly holds you against a wind. */
export const balanceLean = (force) => Math.asin(clamp(Math.abs(force) / MOVE.leanAccel, 0, .8));
/** Full steering against the wind: a little more lean than balance, so you gain ground slowly. */
export const windwardLean = (force) => Math.asin(clamp((Math.abs(force) + 3.2) / MOVE.leanAccel, 0, .8));
