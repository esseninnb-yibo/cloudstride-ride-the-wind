import { LAID, SKYWAY_COUNT } from '../data/worlds.js';
import { WAY } from '../data/windway.js';
import { FLIGHT_COUNT } from '../data/flights.js';
import { CLOAKS } from '../data/cloaks.js';
import { clamp } from '../core/math.js';
import { LEVELS } from '../core/sim.js';
import { isPose } from '../ui/stars.js';
import { dayHere, plus, still, WEIGHTS } from './moved.js';
const KEY = 'cloudstride-windride-1';
const num = (v, lo, hi, d) => (Number.isFinite(v) ? clamp(v, lo, hi) : d), pick = (v, list, d) => (list.includes(v) ? v : d), text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
/** Everything there is, world by world: the path, and the flight above it. Which of the two you ride is up to you: each of them is a row of its own. */
export const STAGES = Object.freeze(Array.from({ length: SKYWAY_COUNT }, (_, id) => [{ kind: 's', id }, { kind: 'f', id }]).flat());
/** With so many lanterns lit, one after the other, another whale of the lost family finds its way home. */
export const HOMING = Object.freeze([5, 15, 30, 50, 80]);
// A best of today from other laws of the endless way means nothing any more, and a shadow from another laying of a path is gone; stars and points stay.
const LEVEL = Object.keys(LEVELS), TRAVELERS = ['aerin', 'lyra', 'faye'], each = (f) => Object.fromEntries(TRAVELERS.map((id) => [id, f(id)]));
/** The best on the endless way: ever, and today. Each level has its own. */
const record = (w, today) => ({ score: num(w.score, 0, 1e8, 0) | 0, distance: num(w.distance, 0, 1e6, 0) | 0, most: num(w.most, 0, 1e4, 0) | 0, day: text(today.day, 10), dayLit: num(today.dayLit, 0, 1e4, 0) | 0, dayScore: num(today.dayScore, 0, 1e8, 0) | 0, dayDistance: num(today.dayDistance, 0, 1e6, 0) | 0, dayGhost: text(today.dayGhost, 9000) });
const stages = (list, n, laid) => Array.from({ length: n }, (_, i) => { const a = list?.[i] || {}; return { ...(laid && { laid: laid[i] }), stars: num(a.stars, 0, 3, 0) | 0, score: num(a.score, 0, 1e7, 0) | 0, share: num(a.share, 0, 1, 0), feathers: Array.isArray(a.feathers) ? [...new Set(a.feathers.filter((f) => Number.isInteger(f) && f >= 0 && f < 9))] : [], ghost: !laid || !i || a.laid === laid[i] ? text(a.ghost, 6000) : '', pose: isPose(a.pose) ? a.pose : '' }; });
export function clean(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, s = r.settings || {}, w = r.windway || {}, relay = r.relay || {}, seen = r.seen || {};
  return {
    skyways: stages(r.skyways, SKYWAY_COUNT, LAID), flights: stages(r.flights, FLIGHT_COUNT),
    windway: { way: WAY, lit: num(w.lit, 0, 1e6, 0) | 0, ...Object.fromEntries(LEVEL.map((l) => { const own = w[l] || (l === 'gentle' ? w : {}); return [l, record(own, w.way === WAY ? own : {})]; })) },       // before there were two levels everybody flew by the rules of the gentle one
    relay: { 2: num(relay[2], 0, 1e4, 0) | 0, 3: num(relay[3], 0, 1e4, 0) | 0, 4: num(relay[4], 0, 1e4, 0) | 0 },       // the most lanterns that so many people have lit with one light
    crew: Array.from({ length: 4 }, (_, i) => pick(r.crew?.[i], LEVEL, null)),       // how each colour wanted to fly the last time they took turns
    row: pick(r.row, ['s', 'f'], 's'),       // what was ridden last: the paths or the flights
    traveler: pick(r.traveler, TRAVELERS, 'aerin'), cloak: num(r.cloak, 0, CLOAKS.length - 1, 0) | 0, name: text(r.name, 16),
    moved: { day: text(r.moved?.day, 10), ...each((id) => { const m = r.moved?.[id] || {}; return { seconds: num(m.seconds, 0, 86400, 0), arms: num(m.arms, 0, 1e5, 0) | 0, squats: num(m.squats, 0, 1e5, 0) | 0 }; }) },       // what has been done on that day with the body, for each traveler
    weight: each((id) => pick(r.weight?.[id], WEIGHTS, 0)),       // kilograms, for whoever wants to read about kilocalories; 0: nobody has said
    seen: { prologue: !!seen.prologue, lessons: !!seen.lessons, duck: !!seen.duck, loose: !!seen.loose, finale: !!seen.finale, body: !!seen.body, hand: !!seen.hand },       // loose: has ducked under a bar with loose stones behind it; body, hand: has practised in front of the camera
    settings: { music: num(s.music, 0, 1, .8), sound: num(s.sound, 0, 1, .9), voice: num(s.voice, 0, 1, .9), level: pick(s.level, LEVEL, s.gentle ? 'gentle' : 'standard'), calm: typeof s.calm === 'boolean' ? s.calm : null, quality: pick(s.quality, ['auto', 'high', 'low'], 'auto'), lang: pick(s.lang, ['en', 'zh'], null), tilt: !!s.tilt, eyes: pick(s.eyes, ['body', 'hand'], 'body'), lens: typeof s.lens === 'string' ? s.lens.slice(0, 200) : '' },
  };
}
/** Progress lives in this browser only. Private windows and strict frames fall back to memory. */
export class Save {
  constructor(storage) { this.storage = storage; let raw = null; try { raw = JSON.parse(storage?.getItem(KEY) || 'null'); } catch { /* start fresh */ } this.data = clean(raw); }
  store() { try { this.storage.setItem(KEY, JSON.stringify(this.data)); return true; } catch { return false; } }
  reset() { const { settings, name } = this.data; this.data = clean({ settings, name }); this.store(); }
  stages(kind) { return kind === 'f' ? this.data.flights : this.data.skyways; }
  get feathers() { return [...this.data.skyways, ...this.data.flights].reduce((n, s) => n + s.feathers.length, 0); }
  /** Skyways open one after the other, and so do the flights, each in their own row. */
  open(kind, id) { const l = this.stages(kind); return id === 0 || l[id - 1].stars > 0 || l[id].stars > 0; }
  /** Where a row goes on after one of its stages: the next open one without a star. When there is none left, simply the next, and null at the very end. */
  after(kind, id) { const l = this.stages(kind), n = l.length; for (let k = 1; k <= n; k++) { const i = (id + k) % n; if (!l[i].stars && this.open(kind, i)) return { kind, id: i }; } return id + 1 < n ? { kind, id: id + 1 } : null; }
  /** The first open stage of a row without a star, or its last one. */
  next(kind) { const l = this.stages(kind), id = l.findIndex((a, i) => !a.stars && this.open(kind, i)); return { kind, id: id < 0 ? l.length - 1 : id }; }
  /** How many stages of a row have a star. */
  done(kind) { return this.stages(kind).filter((a) => a.stars).length; }
  complete(kind) { return this.done(kind) === this.stages(kind).length; }
  /** What will be offered first the next time. */
  ridden(kind) { if (this.data.row === kind) return; this.data.row = kind; this.store(); }
  record(kind, id, r, ghost = '') {
    const a = this.stages(kind)[id], before = { score: a.score, stars: a.stars, feathers: a.feathers.length }; if (!r.won) return { best: false, fresh: 0, before };
    a.feathers = [...new Set([...a.feathers, ...r.feathers])].sort((x, y) => x - y); a.stars = Math.max(a.stars, r.stars); a.share = Math.max(a.share, r.share); const best = r.score > a.score; if (best) { a.score = r.score; a.ghost = ghost; } this.store();
    return { best, fresh: a.feathers.length - before.feathers, before };
  }
  /** The pose at the end of a stage: a few numbers, kept in this browser only. */
  keepPose(kind, id, pose) { this.stages(kind)[id].pose = pose; this.store(); }
  /** The best of this day at one level, or null. */
  today(level, day) { const w = this.data.windway[level]; return w.day === day ? w : null; }
  /** Whales of the lost family that have come home. more: lanterns of a ride that is not over yet. */
  homes(more = 0) { return HOMING.filter((n) => this.data.windway.lit + more >= n).length; }
  get whales() { return this.homes(); }
  /** Every lantern shows them the way, whoever lit it. home: how many have just arrived. left: lanterns until the next one, 0 when all of them are here. */
  light(n) { const w = this.data.windway, was = this.whales; w.lit += n; const now = this.whales; return { whales: now, home: now - was, left: now < HOMING.length ? HOMING[now] - w.lit : 0 }; }
  /** On the endless way lanterns count, and with as many lanterns the higher score. A ride that was gentle for a while is a gentle one. */
  recordWindway(day, r, ghost = '') {
    const w = this.data.windway[r.level] || this.data.windway.standard; if (day && w.day !== day) { w.day = day; w.dayLit = w.dayScore = w.dayDistance = 0; w.dayGhost = ''; } const before = { lanterns: day ? w.dayLit : w.most, score: day ? w.dayScore : w.score, distance: w.dayDistance, most: w.most };
    const best = r.lanterns > before.lanterns || (r.lanterns === before.lanterns && r.score > before.score); if (day && best) { w.dayLit = r.lanterns; w.dayScore = r.score; w.dayDistance = r.distance; w.dayGhost = ghost; } w.most = Math.max(w.most, r.lanterns); w.score = Math.max(w.score, r.score); w.distance = Math.max(w.distance, r.distance); const way = this.light(r.lanterns); this.store(); return { best, before, ...way };
  }
  /** What a traveler has done today, moved by somebody's body. */
  moved(id, day = dayHere()) { const m = this.data.moved; return m.day === day ? m[id] : still(); }
  /** A ride is over, or has been left: what was done in it belongs to today, and yesterday is forgotten. */
  move(id, did, day = dayHere()) { const m = this.data.moved; if (m.day !== day) Object.assign(m, { day }, each(still)); m[id] = plus(m[id], did); this.store(); }
  weigh(id, kg) { this.data.weight[id] = kg; this.store(); }
  recordRelay(size, lanterns) { const a = this.data.relay, before = a[size]; a[size] = Math.max(before, lanterns); const way = this.light(lanterns); this.store(); return { best: lanterns > before, before, ...way }; }
}
export function browserStorage() { try { const s = window.localStorage; s.setItem('cs-probe', '1'); s.removeItem('cs-probe'); return s; } catch { return null; } }
