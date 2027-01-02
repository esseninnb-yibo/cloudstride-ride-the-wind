import { h } from './dom.js';
import { t } from '../data/strings.js';
import { Sign } from './mirror.js';

/**
 * A row of choices for somebody who stands two metres away from the keys: stretch out one arm, and the light moves to that side;
 * open both and hold them to take what is lit (with one hand: tilt it, open it). A click or Enter works too.
 * kind: body or hand in front of a camera; keys or touch for a room full of people who play without one.
 */
export const STEP = Object.freeze({ again: .95, then: .5, both: .55, old: .5, sure: .9 });       // seconds until the light moves on while you keep showing the way; how late the second arm may come when both were meant; until somebody who leans instead is told how it is done; and until an arm that keeps pointing at the last one means it
export class Row {
  /** items: [{ label, note, go, off, el, line, free }]. line: when it is lit, its label stays on one line. free: the way out, it can always be taken, but with both arms only, and on an eager row an arm that stays out does not walk on to it. at: the one that is lit first. onTurn is told about every step. eager: one arm is enough here, see agrees(). */
  constructor(kind, items, { at = 0, onTurn = null, spec = 'div.choices', eager = false } = {}) {
    this.eager = eager && kind === 'body'; this.pointed = 0; this.kind = kind; this.items = items; this.onTurn = onTurn; const eyes = kind === 'body' || kind === 'hand'; this.sign = eyes ? new Sign(kind, 'open') : null; this.ways = eyes && items.length > 1 ? [new Sign(kind, 'before'), new Sign(kind, 'after')] : []; this.way = this.went = 0; this.past = this.leaned = 0; this.wait = 0; this.steps = 0; this.ready = false;
    for (const it of items) { it.verb = h('small.verb'); it.b = h('b', {}, it.label); it.i = h('i', {}, it.note || null); if (it.el) it.slot?.append(it.verb); else it.el = h('button.pick' + (it.line ? '.line' : ''), {}, h('span.says', {}, it.verb, it.b, it.i)); it.el.addEventListener('click', () => { if (!it.off) it.go(); }); }
    this.el = h(spec + (items.length === 1 ? '.one' : items.length > 3 ? '.many' + (items.length > 4 ? '.five' : '') : '') + (this.sign ? '' : '.plain'), {}, items.map((it) => it.el)); this.light(at);
  }
  get main() { return this.items[this.at].el; }
  light(i) {
    this.at = i; const say = (k) => t(`far.${k}.${this.kind}`) || '', left = say('left'), right = say('right'), hint = !!this.sign; this.items.forEach((it, n) => { const on = n === i; it.el.classList.toggle('on', on); it.el.classList.toggle('primary', on); it.el.classList.toggle('next', Math.abs(n - i) === 1); it.el.classList.toggle('off', !!it.off); it.el.style.setProperty('--d', n - i); it.verb.textContent = on ? (it.off ? '' : say('open')) : n === i - 1 ? left && (hint ? '‹ ' : '') + left : n === i + 1 ? right && right + (hint ? ' ›' : '') : ''; });
    if (!this.sign) return; if (this.items[i].off) this.sign.canvas.remove(); else (this.items[i].slot || this.items[i].el).prepend(this.sign.canvas);
    this.ways.forEach((s, k) => { const it = this.items[i + (k ? 1 : -1)]; s.from = null; if (it) (it.slot || it.el).prepend(s.canvas); else s.canvas.remove(); });
  }
  /** One place to the left or right. Returns whether there was one. */
  turn(way) { const to = this.at + way; if (to < 0 || to >= this.items.length) return false; this.light(to); this.onTurn?.(to); return true; }
  /** Nothing can be taken yet. alone: the others are not even there, and the lit one says what has to happen first. */
  hold(off, alone = false) { const all = `${off}|${alone}`; if (all === this.kept) return; this.kept = all; this.alone = alone; this.el.classList.toggle('one', alone); for (const it of this.items) it.off = off && !it.free; this.told = null; this.light(this.at); }
  /** Do these arms say yes to what is lit? Both do. One is enough where there is only one button, for whoever flies next often stands behind somebody's shoulder; and on an eager row also when it keeps pointing at the lit one, with nothing further that way but the way out. */
  agrees(reader) { return this.items.length === 1 ? reader.wide : reader.yes || this.pointed > STEP.sure; }
  /** You show the way, the light follows; hold your arm there and it walks on. Returns true when it goes back: one arm only came up a little before the other, and both say yes to what was lit. */
  steer(reader, dt) {
    if (this.alone) { this.way = this.went = this.pointed = 0; this.ready = false; return false; } const back = this.kind === 'body' && reader.yes && this.past < STEP.both ? this.went : 0; this.past += dt; if (reader.rest) this.ready = true; else if (reader.yes || !reader.seen) this.ready = false; if (reader.rest || reader.yes) this.went = 0; const way = this.ready ? reader.way : 0, on = this.items[this.at + way]; if (way !== this.way) this.steps = 0; const last = !on || (this.eager && on.free && this.steps > 0);       // how you happened to stand when the page came is no wish, nor is the arm that comes down last
    this.leaned = this.kind === 'body' && reader.seen && !way && Math.abs(reader.lean) > .6 ? this.leaned + dt : 0; this.el.classList.toggle('nudge', this.leaned > STEP.old); this.pointed = this.eager && way && last && !this.items[this.at].free ? this.pointed + dt : 0; if (back) { this.way = 0; return this.turn(-back); } if (!way) { this.way = 0; return false; }
    if (way !== this.way) { this.way = way; this.wait = 0; } if ((this.wait -= dt) > 0 || (on && last)) return false; const moved = this.turn(way); this.went = moved && !this.steps ? way : 0; this.past = 0; this.wait = this.steps++ ? STEP.then : STEP.again; return false;
  }
  /** For a page that says one thing after the other in the same place. */
  tell(label, note, { off = false, move = 'open' } = {}) {
    const it = this.items[this.at], all = [label, note, off, move].join('|'); if (all === this.told) return; this.told = all; it.off = off; it.b.textContent = label; it.i.textContent = note || ''; it.verb.textContent = off ? '' : t(`far.open.${this.kind}`); it.el.classList.toggle('off', off); it.el.classList.toggle('tells', off); if (!this.sign) return; this.sign.move = move; this.sign.from = null; if (!this.sign.canvas.isConnected || !it.el.contains(this.sign.canvas)) it.el.prepend(this.sign.canvas);
  }
  update(time, still) { this.sign?.update(time, still); for (const s of this.ways) if (s.canvas.isConnected) s.update(time, still); }
}
