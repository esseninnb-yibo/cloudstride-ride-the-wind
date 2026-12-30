import { clamp } from '../core/math.js';
import { minus, plus, still } from './moved.js';
/**
 * Two to four people take turns on the same short ride: who flies now, who is ahead, who has won.
 * A player is a number from 0; colours, names and pages are elsewhere. Nothing here knows about screens, cameras or time.
 */
export const LEAST = 2, MOST = 4, MARK = 4;       // players; metres between two notes of the score
export class Party {
  constructor(size = LEAST) { this.size = clamp(Math.round(size) || LEAST, LEAST, MOST); this.wins = Array(this.size).fill(0); this.round = 0; this.deal(); }
  /** Another one begins in every round, for the first has no shadow to follow. called: the winner has been named in front of everybody. */
  deal() { this.order = Array.from({ length: this.size }, (_, i) => (i + this.round) % this.size); this.rides = []; this.notes = []; this.called = false; }
  /** Whose turn it is. null when everybody has flown. */
  get now() { return this.order[this.rides.length] ?? null; }
  get over() { return this.rides.length === this.size; }
  /** The same turn once more. */
  restart() { this.notes = []; }
  /** On the way: the points with which you first came to a place. Being carried back changes nothing. */
  note(s, score) { const i = Math.floor(Math.max(0, s) / MARK); while (this.notes.length <= i) this.notes.push(Math.round(score)); }
  /** How you do against those before you, at the same place of the ride. who and gap: the one just ahead of you, or if you lead, the best of the others; past: the one just behind you. null for the first player. */
  standing() {
    const i = this.notes.length - 1; if (i < 0 || !this.rides.length) return null; const mine = this.notes[i], all = this.rides.map((r) => ({ who: r.who, score: r.notes[Math.min(i, r.notes.length - 1)] ?? 0 })).sort((a, b) => b.score - a.score), ahead = all.filter((o) => o.score > mine), next = ahead.at(-1) || all[0];
    return { place: ahead.length + 1, who: next.who, gap: Math.abs(mine - next.score), past: all[ahead.length]?.who ?? null };
  }
  /** A turn is over. did: what this player has done with their body, if a camera has seen it. */
  add({ score, path = '', pose = null, level = 'standard', did = null }) { if (this.over) return; this.rides.push({ who: this.now, score: Math.round(score), path, pose, level, did: plus(still(), did || still()), notes: this.notes }); this.notes = []; if (this.over) for (const r of this.ranking) if (r.place === 1) this.wins[r.who]++; }
  /** The best first. The same score is the same place. */
  get ranking() { const list = [...this.rides].sort((a, b) => b.score - a.score); return list.map((r) => ({ ...r, place: 1 + list.filter((o) => o.score > r.score).length })); }
  next() { this.round++; this.deal(); }
}
/**
 * The same people with one light: they carry it along the endless way in turns. At every lantern somebody else takes it, the petals belong to all of them,
 * and what counts in the end is how many lanterns burn. first: who sets out. seed: which way it is.
 */
export class Relay {
  constructor(size = LEAST, { first = 0, seed = 1 } = {}) { this.size = clamp(Math.round(size) || LEAST, LEAST, MOST); this.first = first % this.size; this.seed = seed; this.restart(); }
  get relay() { return true; }
  /** The same way once more, from its beginning. */
  restart() { this.turn = this.first; this.legs = []; this.from = { lanterns: 0, s: 0, did: still() }; this.over = false; this.course = null; }
  /** Who has the light. When it has gone out: who sets out with the next one. */
  get now() { return (this.turn + (this.over ? 1 : 0)) % this.size; }
  get others() { return Array.from({ length: this.size - 1 }, (_, i) => (this.now + 1 + i) % this.size); }
  get rides() { return this.legs; }
  /** The light has come to a lantern, or has gone out: what this one has brought along since they took it. did: what all of them have done with their bodies so far. */
  note({ lanterns, s, level = 'standard' }, did = this.from.did) { this.legs.push({ who: this.now, level, lanterns: lanterns - this.from.lanterns, metres: Math.max(0, Math.round(s - this.from.s)), did: minus(did, this.from.did) }); this.from = { lanterns, s, did: { ...did } }; }
  next() { this.turn++; }
  /** Nobody carries it any further. Whoever has not even set out has flown nothing, and will begin next time. */
  end(run, did) { if (this.over) return; if (this.legs.length && run.lanterns === this.from.lanterns && run.s < this.from.s + 20) this.turn--; else this.note(run, did); this.over = true; }
  get lanterns() { return this.from.lanterns; }
  /** What everybody has done, in the order of the colours. level: gentle if they have flown any part of it that way. */
  get shares() { return Array.from({ length: this.size }, (_, who) => this.legs.filter((l) => l.who === who).reduce((a, l) => ({ who, level: l.level === 'gentle' ? l.level : a.level, lanterns: a.lanterns + l.lanterns, metres: a.metres + l.metres, legs: a.legs + 1, did: plus(a.did, l.did) }), { who, level: 'standard', lanterns: 0, metres: 0, legs: 0, did: still() })); }
}
