import { h } from './dom.js';
import { t } from '../data/strings.js';
import { Sign } from './mirror.js';

/**
 * A row of choices for somebody who stands two metres away from the keys: stretch out one arm, and the light moves to that side;
 * open both and hold them to take what is lit (with one hand: tilt it, open it). A click or Enter works too.
 * kind: body or hand in front of a camera; keys or touch for a room full of people who play without one.
 */
export const STEP = Object.freeze({ again: .95, then: .5, both: .55, old: .5 });       // seconds until the light moves on while you keep showing the way; how late the second arm may come when both were meant; and until somebody who leans instead is told how it is done
export class Row {
  /** items: [{ label, note, go, off, el }]. at: the one that is lit first. onTurn is told about every step. */
  constructor(kind, items, { at = 0, onTurn = null, spec = 'div.choices' } = {}) {
    this.kind = kind; this.items = items; this.onTurn = onTurn; const eyes = kind === 'body' || kind === 'hand'; this.sign = eyes ? new Sign(kind, 'open') : null; this.ways = eyes && items.length > 1 ? [new Sign(kind, 'before'), new Sign(kind, 'after')] : []; this.way = this.went = 0; this.past = this.leaned = 0; this.wait = 0; this.steps = 0; this.ready = false;
    for (const it of items) { it.verb = h('small.verb'); it.b = h('b', {}, it.label); it.i = h('i', {}, it.note || null); if (it.el) it.slot?.append(it.verb); else it.el = h('button.pick', {}, h('span.says', {}, it.verb, it.b, it.i)); it.el.addEventListener('click', () => { if (!it.off) it.go(); }); }
    this.el = h(spec + (items.length === 1 ? '.one' : items.length > 3 ? '.many' : '') + (this.sign ? '' : '.plain'), {}, items.map((it) => it.el)); this.light(at);
  }
  get main() { return this.items[this.at].el; }
  light(i) {
    this.at = i; const say = (k) => t(`far.${k}.${this.kind}`) || '', left = say('left'), right = say('right'); this.items.forEach((it, n) => { const on = n === i; it.el.classList.toggle('on', on); it.el.classList.toggle('primary', on); it.el.classList.toggle('off', !!it.off); it.el.style.setProperty('--d', n - i); it.verb.textContent = on ? (it.off ? '' : say('open')) : n === i - 1 ? left && '‹ ' + left : n === i + 1 ? right && right + ' ›' : ''; });
    if (!this.sign) return; if (this.items[i].off) this.sign.canvas.remove(); else (this.items[i].slot || this.items[i].el).prepend(this.sign.canvas);
    this.ways.forEach((s, k) => { const it = this.items[i + (k ? 1 : -1)]; s.from = null; if (it) (it.slot || it.el).prepend(s.canvas); else s.canvas.remove(); });
  }
  /** One place to the left or right. Returns whether there was one. */
  turn(way) { const to = this.at + way; if (to < 0 || to >= this.items.length) return false; this.light(to); this.onTurn?.(to); return true; }
  /** You show the way, the light follows; hold your arm there and it walks on. Returns true when it goes back: one arm only came up a little before the other, and both say yes to what was lit. */
  steer(reader, dt) {
    const back = this.kind === 'body' && reader.yes && this.past < STEP.both ? this.went : 0; this.past += dt; if (reader.rest) this.ready = true; else if (reader.yes || !reader.seen) this.ready = false; if (reader.rest || reader.yes) this.went = 0; const way = this.ready ? reader.way : 0;       // how you happened to stand when the page came is no wish, nor is the arm that comes down last
    this.leaned = this.kind === 'body' && reader.seen && !way && Math.abs(reader.lean) > .6 ? this.leaned + dt : 0; this.el.classList.toggle('nudge', this.leaned > STEP.old); if (back) { this.way = 0; return this.turn(-back); } if (!way) { this.way = 0; return false; }
    if (way !== this.way) { this.way = way; this.wait = 0; this.steps = 0; } if ((this.wait -= dt) > 0) return false; const moved = this.turn(way); this.went = moved && !this.steps ? way : 0; this.past = 0; this.wait = this.steps++ ? STEP.then : STEP.again; return false;
  }
  /** For a page that says one thing after the other in the same place. */
  tell(label, note, { off = false, move = 'open' } = {}) {
    const it = this.items[this.at], all = [label, note, off, move].join('|'); if (all === this.told) return; this.told = all; it.off = off; it.b.textContent = label; it.i.textContent = note || ''; it.verb.textContent = off ? '' : t(`far.open.${this.kind}`); it.el.classList.toggle('off', off); it.el.classList.toggle('tells', off); if (!this.sign) return; this.sign.move = move; this.sign.from = null; if (!this.sign.canvas.isConnected || !it.el.contains(this.sign.canvas)) it.el.prepend(this.sign.canvas);
  }
  update(time, still) { this.sign?.update(time, still); for (const s of this.ways) if (s.canvas.isConnected) s.update(time, still); }
}
