const REST = 180000, AGAIN = 3000;       // milliseconds: so long after the last sign of a player the screen may go dark as usual; from a refusal to the next try, and twice as long after each further one
/**
 * Keeps the screen on while somebody plays. In front of a camera nobody touches the phone, and it would lock itself in the middle of a flight.
 * Phones want the first request right in a tap, so every tap asks. The lock is gone whenever the page was out of sight; then it is asked for again.
 */
export class Awake {
  constructor() {
    this.lock = null; this.kept = false; this.sign = this.tried = -Infinity; this.rest = AGAIN;
    for (const n of ['pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, () => { this.sign = performance.now(); if (!this.lock) this.ask(); }, { capture: true, passive: true });
  }
  get wanted() { return !document.hidden && performance.now() - this.sign < REST; }
  /** Once per frame. alive: somebody plays right now, even if no finger does anything. */
  tick(alive) {
    const now = performance.now(); if (alive) this.sign = now; this.kept = !!this.lock; if (!this.wanted) this.lock?.release(); else if (!this.lock && now - this.tried > this.rest) this.ask();
  }
  async ask() {
    if (document.featurePolicy?.allowsFeature('screen-wake-lock') === false) return; this.tried = performance.now();       // a page around the game may forbid it, and asking would only fill the browser's log
    try { const lock = await navigator.wakeLock.request('screen'); this.rest = AGAIN; if (this.lock || !this.wanted) return void lock.release(); this.lock = lock; lock.addEventListener('release', () => { this.lock = null; }); } catch { this.rest = Math.min(this.rest * 2, 60000); }       // an old phone, a page inside another one, or a battery that runs low: the screen does as it likes
  }
}
