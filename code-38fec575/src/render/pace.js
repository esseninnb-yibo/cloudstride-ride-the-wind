// How sharp may the picture be on this computer? Pure numbers, so that the rules can be tried without a graphics chip (tests/pace.test.mjs).
const EASY = 30, SOON = 42;       // milliseconds the camera's recogniser may take for a picture before the game draws fewer pictures (where the screen has more than enough of them), and before it draws fewer pixels
const SMOOTH = 23;       // milliseconds a frame that are quick enough: 45 pictures a second, every second one of a screen with 90
const FIRST = 90, GLANCE = 16, NEXT = 40, STEP = .14, LEAST = .6, middle = (list, by = 1) => [...list].sort((a, b) => a - b)[list.length >> by];       // by 2: the quickest quarter
/**
 * Watches the frames. When they are late it glances at the smallest picture for half a second. If even that comes no quicker, this is the browser's own rhythm
 * (a screen with 30 pictures a second, a laptop saving its battery) and the sharp picture stays. Otherwise fewer pixels step by step, then simpler light,
 * and in the end the sharpest of all pictures that came just as quickly as the quickest.
 * every: 2 means that only every second picture is drawn.
 * size(low): dots per point the picture would have without this class.
 */
export class Pace {
  constructor({ low = false, size = () => 1 } = {}) { this.size = size; this.low = low; this.scale = 1; this.guest = null; this.swift = 1000; this.idle = this.before = this.odd = 0; this.every = 1; this.raw = []; this.clear(); }
  clear() { this.frames = []; this.work = 0; this.steps = []; this.enough = 0; this.glance = null; }
  /** Every beat of the screen. Two quick ones in a row show what this browser can do, above all while there is nothing to draw yet (idle). True: leave this picture out. */
  beat(ms, idle) {
    const both = Math.max(ms, this.before); this.before = ms; if (ms > 3 && both < this.swift) this.swift = both; if (idle) this.idle++;
    if (this.raw.length > 240) this.raw = []; this.raw.push(ms); return this.every > 1 && ++this.odd % this.every > 0;
  }
  /** The recogniser needs the same graphics chip: size() has a smaller budget meanwhile. Afterwards everything is as before. */
  share(on, change = () => {}) {
    if (on === !!this.guest) return; if (this.glance) [, this.scale, this.low] = this.glance; this.every = 1; if (!on) { ({ low: this.low, scale: this.scale } = this.guest); this.guest = null; return void (change(), this.clear()); }
    const dots = this.size(this.low) * this.scale; this.guest = { low: this.low, scale: this.scale, pace: 0, was: null, half: false, pixels: false, done: false }; change(); this.scale = Math.min(1, dots / this.size(this.low)); this.clear();
  }
  /** One drawn frame: how long it took, how long the processor worked on it, and how long the recogniser needs for a picture (0: not known yet). True when the picture changes. */
  frame(ms, work = 0, pace = 0) {
    this.frames.push(ms); this.work += work; if (this.frames.length < (this.glance ? GLANCE : this.steps.length ? NEXT : FIRST)) return false; const mid = middle(this.frames), busy = this.work / this.frames.length, g = this.guest, was = this.sum, own = this.every;
    const beat = this.raw.length ? middle(this.raw, 2) : mid, spare = Math.max(1, Math.floor(16.7 / beat + .58)); this.frames = []; this.raw = []; this.work = 0; if (this.every > spare) this.every = spare;       // 1 up to 85 beats a second, 2 from there on, 3 from 145
    if (this.glance) {
      const [late, scale, low, light] = this.glance; this.scale = scale; this.low = low; this.glance = null; if (mid > late * .9) { this.swift = this.enough = Math.min(mid, late); this.idle = 99; } else { this.steps = [[late, scale, low]]; this.less(light); } return true;
    }
    if (g?.pace && pace) { if (pace > g.pace * .93) { [this.scale, this.low, this.every] = g.was; g.done = g.pixels; } g.pace = 0; }       // drawing less did not help the recogniser: it is the processor, so take everything back
    if (mid <= SMOOTH) this.enough = 0; const heavy = mid > Math.max(SMOOTH, own > 1 ? beat * own * 1.15 : 0, this.idle > 20 ? this.swift * 1.15 : 0, this.enough * 1.2), late = !!g && !g.done && pace > SOON;
    if (heavy && !this.steps.length && !(this.low && this.scale <= LEAST)) { this.glance = [mid, this.scale, this.low, busy > mid * .5]; this.low = true; this.scale = LEAST; }
    else if (heavy) { const work = busy > mid * .5; this.steps.push([mid, this.scale, this.low]); if ((work && this.low) || !this.less(work)) {       // pixels are no help for a busy processor
      const best = Math.min(...this.steps.map((s) => s[0])); [this.enough, this.scale, this.low] = this.steps.find((s) => s[0] <= best * 1.07); this.steps = []; } }
    else { this.steps = []; if (g && !g.half && pace > EASY && spare > 1) { g.half = true; g.pace = pace; g.was = [this.scale, this.low, 1]; this.every = spare; } else if (late) { g.pixels = true; g.pace = pace; g.was = [this.scale, this.low, this.every]; if (this.scale > LEAST) this.less(); else { g.done = true; g.pace = 0; } } }
    return was !== this.sum;
  }
  get sum() { return this.scale + (this.low ? 10 : 0) + this.every * 100; }
  /** One step down. The light goes last, or first when the processor is the one that is busy. False at the bottom. */
  less(light = false) {
    if (!this.low && (light || this.scale <= LEAST)) { const dots = this.size(false) * this.scale; this.low = true; this.scale = Math.min(1, dots / this.size(true)); return true; }
    if (this.scale <= LEAST) return false; this.scale = this.scale - STEP < LEAST + .03 ? LEAST : this.scale - STEP; return true;
  }
}
