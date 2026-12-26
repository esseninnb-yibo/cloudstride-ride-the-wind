/**
 * Several people in front of the camera: who plays? The recogniser follows one body for as long as it can see it, even when somebody else's turn has come.
 * So while the players change places, whoever stands nearest to the middle of the picture counts, and during a ride nobody who runs past may take it along. The others are covered up until that one is found; then the whole picture is shown again.
 * Nothing here knows about pictures: it hears where the found body stands (0..1, null for nobody) and says which part of the next picture may be seen.
 */
export const MIDDLE = Object.freeze({ near: .12, far: .25, half: .1, every: 1.5, looks: 3, patience: 3, doubt: .5, habit: 2 });       // this close to the middle nobody stands better; this far away nobody counts; half the width of a body. Compare again after these seconds, for so many pictures. In a ride: look where the player was seen last, for these seconds, or only for these if somebody seems to run off; seconds until a new place is a habit
export class Crowd {
  constructor() { this.who = 'any'; this.reset(); }
  reset() { this.phase = 'hold'; this.sure = this.blank = false; this.at = this.best = this.since = null; this.left = 0; this.asked = -9; this.told = 0; this.show(0, 1); }
  show(from, to) { this.from = Math.max(0, from); this.to = Math.min(1, to); }
  around(x) { this.show(x - MIDDLE.half * 2, x + MIDDLE.half * 2); }
  /** Is the picture to be shown as it is? */
  get whole() { return !this.blank && this.from === 0 && this.to === 1; }
  /** any: whoever was found first. middle: whoever stands best, while the players change places. first: the one who plays may wander about, but not run: that is somebody passing by who took the recogniser along. Once lost, the player is looked for at the same place first. */
  heed(who) { if (who === this.who) return; const { whole, at } = this; this.who = who; this.reset(); this.at = at; if (!whole && who === 'first') this.around(at ?? .5); }       // the ride began during a look around: the player is still found before the others
  ride(x, time) {
    const { far, patience, doubt, habit } = MIDDLE, { whole, at } = this; if (this.blank) { this.blank = false; return 'no'; }
    if (x === null) { this.since ??= time; time - this.since < patience ? this.around(at ?? .5) : this.show(0, 1); return 'no'; }
    if (whole && this.since === null && at !== null && Math.abs(x - at) > far) { this.since = time - patience + doubt; this.around(at); this.blank = true; return 'no'; }
    this.at = at === null || (whole && this.since !== null) ? x : at + (x - at) * Math.min(1, (time - this.told) / habit); this.told = time; this.since = null; this.show(0, 1); return 'yes';
  }
  /** The body found at x, at this time in seconds: 'yes', it counts; 'no', nobody does; 'same', a short look around, keep what you know. */
  judge(x, time) {
    const { near, far, half, every, looks } = MIDDLE; if (this.who === 'any') return x === null ? 'no' : 'yes';
    if (this.who === 'first') return this.ride(x, time);
    const off = x === null ? 1 : Math.abs(x - .5), known = this.sure ? 'same' : 'no';
    const take = () => { this.phase = 'hold'; this.sure = true; this.at = x; this.show(0, 1); return 'yes'; };
    const hide = () => { if (x > .5) this.to = Math.min(this.to, x - half); else this.from = Math.max(this.from, x + half); this.blank = true; };       // after one empty picture the recogniser lets go
    const search = () => { this.phase = 'search'; this.sure = false; this.since = time; this.show(.5 - far, .5 + far); if (x !== null) hide(); return 'no'; };
    const compare = () => { this.phase = 'compare'; this.best = x; this.left = looks; this.asked = time; this.show(.5 - far, .5 + far); hide(); return known; };       // does somebody stand nearer to the middle?
    if (this.blank) { this.blank = false; return known; }
    if (this.phase === 'hold') return off > far ? search() : off <= near || time < this.asked + every ? take() : compare();
    if (this.phase === 'search') { if (x === null) { if (time > this.since + 1) { this.since = time; this.show(.5 - far, .5 + far); } return 'no'; } return off <= near ? take() : off <= far ? compare() : (hide(), 'no'); }
    if (off < Math.abs(this.best - .5) - .04) return take(); if (this.phase === 'compare') { if (x !== null) hide(); if (--this.left <= 0) { this.phase = 'back'; this.left = 8; this.around(this.best); } return known; }
    if (x !== null && Math.abs(x - this.best) < half * 1.5) { take(); return known === 'same' ? known : 'yes'; } if (x !== null) hide(); return --this.left <= 0 ? search() : known;       // back to the one we had, whose open arms are still covered up in this picture
  }
}
