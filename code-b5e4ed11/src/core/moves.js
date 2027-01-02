// What a way asks of a body: one move after the other, and how much time lies between them.
// The endless way is built from this (data/themes.js, data/windway.js): first what you shall do and when, then the thing that makes you do it, then what it looks like in this world. Whatever keeps the times below can be done, however the moves are mixed.
import { airtime, hangs, MOVE } from './course.js';

/**
 * Seconds a body needs from the end of one move to the beginning of the next. They were measured: simulated people in front of a camera, who play like a real player whose rides had been recorded, did every pair of moves again and again with less and less time between them (2026-12-30), and people of flesh and blood got a little more than that.
 * Rows: what you have just done. foot: you simply run. side: you have stepped around something. air: you have landed. knee: you were down under something. Columns: what comes next; hold is anything that lasts, wind, a narrow or a swaying way.
 */
export const NEED = Object.freeze({
  foot: Object.freeze({ side: 1.2, air: .9, knee: 1.0, hold: .5 }),
  side: Object.freeze({ side: 1.5, air: .95, knee: .95, hold: .8 }),
  air: Object.freeze({ side: 1.25, air: .9, knee: 1.05, hold: .7 }),
  knee: Object.freeze({ side: 1.05, air: .95, knee: 1.35, hold: .9 }),
  hold: Object.freeze({ side: 1.2, air: .8, knee: 1.0, hold: .5 }),
});
/** What part of the body a move belongs to. x: step aside, o: through an arch, j: leap, g: long flight, u: rising air, d: duck, s: stay down for a row, J and G: the same in a wind that blows across, w: wind from one side, v: wind that turns, n: a narrow way, m: swaying ground, y: two lanes. */
export const LIMB = Object.freeze({ x: 'side', o: 'side', j: 'air', g: 'air', u: 'air', J: 'air', G: 'air', d: 'knee', s: 'knee', w: 'hold', v: 'hold', n: 'hold', m: 'hold', y: 'hold' });
/** The seconds that have to lie between two moves. */
export const between = (a, b) => NEED[LIMB[a] || 'foot'][LIMB[b]];
/** Nobody can be faster than this, whatever helps them on: flow, open wings, the wind you have just ridden. */
export const fastest = (speed) => speed * (1 + MOVE.flowSpeed) * 1.06 + 3.3;

/**
 * The moves a finished way asks for, read from nothing but its ground and the things on it, so that every way can be tested, whoever has laid it: [{ move, at, end, … }], in metres. end: where the move is over; a leap is over where somebody comes down who holds it to its end. speed: how fast they are there, at full pace if nothing else is said.
 */
export function movesOf(course, from = 0, to = Infinity, speed = (v) => v * (1 + MOVE.flowSpeed)) {
  const out = [], put = (move, at, end, more = {}) => { if (at >= from && at < to) out.push({ move, at, end, ...more }); }, inSky = (s) => course.skies.some((k) => s >= k.a - .5 && s <= k.b + .5);
  for (const o of course.obstacles) if (o.type !== 'rock' && !inSky(o.s)) { if (hangs(o)) { if (o.nth) { if (out.length && out.at(-1).row === o.id - o.nth) out.at(-1).end = o.s; } else put(o.next ? 's' : 'd', o.s, o.s, { row: o.id }); } else put('x', o.s, o.s, { o }); }
  for (const g of course.gates) if (!inSky(g.s)) put('o', g.s, g.s);
  const floors = [...course.floors].sort((a, b) => a.a - b.a); let edge = floors[0]?.b ?? 0; for (const f of floors) {
    if (f.a > edge + .5 && !inSky((f.a + edge) / 2)) { const draft = course.drafts.find((d) => !d.sky && d.a < edge + 1 && d.b > edge), wide = f.a - edge, move = draft ? 'u' : wide < course.speedAt(edge) * airtime('j', course.gravity) * .92 ? 'j' : 'g'; put(move, edge, draft ? f.a : Math.max(f.a, edge + airtime(move, course.gravity) * speed(course.speedAt(edge))), { wide }); } edge = Math.max(edge, f.b);
  }
  return out.sort((a, b) => a.at - b.at);
}
/** Every two moves that follow each other, with the seconds between them, for somebody who is as fast as anybody can be if nothing else is said, and what share of NEED that is. An arch may be left out, so it never makes things tight. */
export function pairsOf(course, from = 0, to = Infinity, speed = fastest) {
  const list = movesOf(course, from, to, speed).filter((m) => m.move !== 'o'); return list.slice(1).map((b, i) => { const a = list[i], sec = (b.at - a.end) / speed(course.speedAt(b.at)); return { a: a.move, b: b.move, at: b.at, sec, share: sec / between(a.move, b.move) }; });
}
