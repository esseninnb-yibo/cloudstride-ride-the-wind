import { h } from './dom.js';
import { t } from '../data/strings.js';
import { Sign } from './mirror.js';

/**
 * A row of choices for somebody who stands two metres away from the keys, made of the two verbs of the game:
 * lean to move along the row, open your arms and hold them to take what is lit. A click or Enter works too.
 * kind: body or hand in front of a camera; keys or touch for a room full of people who play without one.
 */
export const LEAN = Object.freeze({ on: .55, off: .3, first: .14, again: .75, then: .4 });       // how far you lean, and seconds until the light moves on
export class Row {
  /** items: [{ label, note, go, off, el }]. at: the one that is lit first. onTurn is told about every step. */
  constructor(kind, items, { at = 0, onTurn = null, spec = 'div.choices' } = {}) {
    this.kind = kind; this.items = items; this.onTurn = onTurn; this.sign = kind === 'body' || kind === 'hand' ? new Sign(kind, 'open') : null; this.way = 0; this.wait = 0; this.steps = 0; this.ready = false;
    for (const it of items) { it.verb = h('small.verb'); it.b = h('b', {}, it.label); it.i = h('i', {}, it.note || null); if (it.el) it.slot?.append(it.verb); else it.el = h('button.pick', {}, h('span.says', {}, it.verb, it.b, it.i)); it.el.addEventListener('click', () => { if (!it.off) it.go(); }); }
    this.el = h(spec + (items.length === 1 ? '.one' : items.length > 3 ? '.many' : '') + (this.sign ? '' : '.plain'), {}, items.map((it) => it.el)); this.light(at);
  }
  get main() { return this.items[this.at].el; }
  light(i) {
    this.at = i; const say = (k) => t(`far.${k}.${this.kind}`) || '', left = say('left'), right = say('right'); this.items.forEach((it, n) => { const on = n === i; it.el.classList.toggle('on', on); it.el.classList.toggle('primary', on); it.el.classList.toggle('off', !!it.off); it.el.style.setProperty('--d', n - i); it.verb.textContent = on ? (it.off ? '' : say('open')) : n === i - 1 ? left && '‹ ' + left : n === i + 1 ? right && right + ' ›' : ''; });
    if (!this.sign) return; if (this.items[i].off) this.sign.canvas.remove(); else (this.items[i].slot || this.items[i].el).prepend(this.sign.canvas);
  }
  /** One place to the left or right. Returns whether there was one. */
  turn(way) { const to = this.at + way; if (to < 0 || to >= this.items.length) return false; this.light(to); this.onTurn?.(to); return true; }
  /** You lean, the light follows; keep leaning and it walks on. With open arms you are choosing, so it stays. */
  steer(reader, dt) {
    const lean = reader.seen && !reader.wide ? reader.lean : 0, way = Math.abs(lean) > LEAN.on ? Math.sign(lean) : Math.abs(lean) < LEAN.off || Math.sign(lean) !== this.way ? 0 : this.way; if (!way) { this.way = 0; if (reader.seen) this.ready = true; return; } if (!this.ready) return;       // how you happened to stand when the page came is no wish
    if (way !== this.way) { this.way = way; this.wait = LEAN.first; this.steps = 0; } if ((this.wait -= dt) > 0) return; this.turn(way); this.wait = this.steps++ ? LEAN.then : LEAN.again;
  }
  /** For a page that says one thing after the other in the same place. */
  tell(label, note, { off = false, move = 'open' } = {}) {
    const it = this.items[this.at], all = [label, note, off, move].join('|'); if (all === this.told) return; this.told = all; it.off = off; it.b.textContent = label; it.i.textContent = note || ''; it.verb.textContent = off ? '' : t(`far.open.${this.kind}`); it.el.classList.toggle('off', off); it.el.classList.toggle('tells', off); if (!this.sign) return; this.sign.move = move; this.sign.from = null; if (!this.sign.canvas.isConnected || !it.el.contains(this.sign.canvas)) it.el.prepend(this.sign.canvas);
  }
  update(time, still) { this.sign?.update(time, still); }
}
