import { clamp } from '../core/math.js';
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
  /** A turn is over. */
  add({ score, path = '', pose = null }) { if (this.over) return; this.rides.push({ who: this.now, score: Math.round(score), path, pose, notes: this.notes }); this.notes = []; if (this.over) for (const r of this.ranking) if (r.place === 1) this.wins[r.who]++; }
  /** The best first. The same score is the same place. */
  get ranking() { const list = [...this.rides].sort((a, b) => b.score - a.score); return list.map((r) => ({ ...r, place: 1 + list.filter((o) => o.score > r.score).length })); }
  next() { this.round++; this.deal(); }
}
