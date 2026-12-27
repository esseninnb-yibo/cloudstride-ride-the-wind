import { SKYWAY_COUNT } from '../data/worlds.js';
import { FLIGHT_COUNT } from '../data/flights.js';
import { CLOAKS } from '../data/cloaks.js';
import { clamp } from '../core/math.js';
import { isPose } from '../ui/stars.js';
const KEY = 'cloudstride-windride-1';
const num = (v, lo, hi, d) => (Number.isFinite(v) ? clamp(v, lo, hi) : d), pick = (v, list, d) => (list.includes(v) ? v : d), text = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
/** The way through the game: first the path of a world, then the flight above it. */
export const JOURNEY = Object.freeze(Array.from({ length: SKYWAY_COUNT }, (_, id) => [{ kind: 's', id }, { kind: 'f', id }]).flat());
/** With so many lanterns lit, one after the other, another whale of the lost family finds its way home. */
export const HOMING = Object.freeze([5, 15, 30, 50, 80]);
const WAY = 3;       // which laws the endless way follows; a best of today from other laws means nothing any more
const stages = (list, n) => Array.from({ length: n }, (_, i) => { const a = list?.[i] || {}; return { stars: num(a.stars, 0, 3, 0) | 0, score: num(a.score, 0, 1e7, 0) | 0, share: num(a.share, 0, 1, 0), feathers: Array.isArray(a.feathers) ? [...new Set(a.feathers.filter((f) => Number.isInteger(f) && f >= 0 && f < 9))] : [], ghost: text(a.ghost, 6000), pose: isPose(a.pose) ? a.pose : '' }; });
export function clean(raw) {
  const r = raw && typeof raw === 'object' ? raw : {}, s = r.settings || {}, w = r.windway || {}, today = w.way === WAY ? w : {}, relay = r.relay || {}, seen = r.seen || {};
  return {
    skyways: stages(r.skyways, SKYWAY_COUNT), flights: stages(r.flights, FLIGHT_COUNT),
    windway: { score: num(w.score, 0, 1e8, 0) | 0, distance: num(w.distance, 0, 1e6, 0) | 0, way: WAY, lit: num(w.lit, 0, 1e6, 0) | 0, most: num(w.most, 0, 1e4, 0) | 0, day: text(today.day, 10), dayLit: num(today.dayLit, 0, 1e4, 0) | 0, dayScore: num(today.dayScore, 0, 1e8, 0) | 0, dayDistance: num(today.dayDistance, 0, 1e6, 0) | 0, dayGhost: text(today.dayGhost, 9000) },
    relay: { 2: num(relay[2], 0, 1e4, 0) | 0, 3: num(relay[3], 0, 1e4, 0) | 0, 4: num(relay[4], 0, 1e4, 0) | 0 },       // the most lanterns that so many people have lit with one light
    traveler: pick(r.traveler, ['aerin', 'lyra', 'faye'], 'aerin'), cloak: num(r.cloak, 0, CLOAKS.length - 1, 0) | 0, name: text(r.name, 16),
    seen: { prologue: !!seen.prologue, lessons: !!seen.lessons, duck: !!seen.duck, finale: !!seen.finale, body: !!seen.body, hand: !!seen.hand },       // body, hand: has practised in front of the camera
    settings: { music: num(s.music, 0, 1, .8), sound: num(s.sound, 0, 1, .9), voice: num(s.voice, 0, 1, .9), gentle: !!s.gentle, calm: typeof s.calm === 'boolean' ? s.calm : null, quality: pick(s.quality, ['auto', 'high', 'low'], 'auto'), lang: pick(s.lang, ['en', 'zh'], null), tilt: !!s.tilt, eyes: pick(s.eyes, ['body', 'hand'], 'body'), lens: typeof s.lens === 'string' ? s.lens.slice(0, 200) : '' },
  };
}
/** Progress lives in this browser only. Private windows and strict frames fall back to memory. */
export class Save {
  constructor(storage) { this.storage = storage; let raw = null; try { raw = JSON.parse(storage?.getItem(KEY) || 'null'); } catch { /* start fresh */ } this.data = clean(raw); }
  store() { try { this.storage.setItem(KEY, JSON.stringify(this.data)); return true; } catch { return false; } }
  reset() { const { settings, name } = this.data; this.data = clean({ settings, name }); this.store(); }
  stages(kind) { return kind === 'f' ? this.data.flights : this.data.skyways; }
  get feathers() { return [...this.data.skyways, ...this.data.flights].reduce((n, s) => n + s.feathers.length, 0); }
  /** Skyways open one after the other, and so do the flights, each in their own row: whoever is stuck on a path can still fly on. */
  open(kind, id) { const l = this.stages(kind); return id === 0 || l[id - 1].stars > 0 || l[id].stars > 0; }
  /** Where the journey goes on after a stage: the next open one without a star. When there is none left, simply the next, and null at the very end. */
  after(kind, id) { const i = JOURNEY.findIndex((p) => p.kind === kind && p.id === id), rest = [...JOURNEY.slice(i + 1), ...JOURNEY.slice(0, i + 1)]; return rest.find((p) => !this.stages(p.kind)[p.id].stars && this.open(p.kind, p.id)) || JOURNEY[i + 1] || null; }
  /** The first open stage without a star, or the last one. */
  get next() { return JOURNEY.find((p) => !this.stages(p.kind)[p.id].stars && this.open(p.kind, p.id)) || JOURNEY.at(-1); }
  get complete() { return JOURNEY.every((p) => this.stages(p.kind)[p.id].stars > 0); }
  record(kind, id, r, ghost = '') {
    const a = this.stages(kind)[id], before = { score: a.score, stars: a.stars, feathers: a.feathers.length }; if (!r.won) return { best: false, fresh: 0, before };
    a.feathers = [...new Set([...a.feathers, ...r.feathers])].sort((x, y) => x - y); a.stars = Math.max(a.stars, r.stars); a.share = Math.max(a.share, r.share); const best = r.score > a.score; if (best) { a.score = r.score; a.ghost = ghost; } this.store();
    return { best, fresh: a.feathers.length - before.feathers, before };
  }
  /** The pose at the end of a stage: a few numbers, kept in this browser only. */
  keepPose(kind, id, pose) { this.stages(kind)[id].pose = pose; this.store(); }
  /** Whales of the lost family that have come home. more: lanterns of a ride that is not over yet. */
  homes(more = 0) { return HOMING.filter((n) => this.data.windway.lit + more >= n).length; }
  get whales() { return this.homes(); }
  /** Every lantern shows them the way, whoever lit it. home: how many have just arrived. left: lanterns until the next one, 0 when all of them are here. */
  light(n) { const w = this.data.windway, was = this.whales; w.lit += n; const now = this.whales; return { whales: now, home: now - was, left: now < HOMING.length ? HOMING[now] - w.lit : 0 }; }
  /** On the endless way lanterns count, and with as many lanterns the higher score. */
  recordWindway(day, r, ghost = '') {
    const w = this.data.windway; if (day && w.day !== day) { w.day = day; w.dayLit = w.dayScore = w.dayDistance = 0; w.dayGhost = ''; } const before = { lanterns: day ? w.dayLit : w.most, score: day ? w.dayScore : w.score, distance: w.dayDistance, most: w.most };
    const best = r.lanterns > before.lanterns || (r.lanterns === before.lanterns && r.score > before.score); if (day && best) { w.dayLit = r.lanterns; w.dayScore = r.score; w.dayDistance = r.distance; w.dayGhost = ghost; } w.most = Math.max(w.most, r.lanterns); w.score = Math.max(w.score, r.score); w.distance = Math.max(w.distance, r.distance); const way = this.light(r.lanterns); this.store(); return { best, before, ...way };
  }
  recordRelay(size, lanterns) { const a = this.data.relay, before = a[size]; a[size] = Math.max(before, lanterns); const way = this.light(lanterns); this.store(); return { best: lanterns > before, before, ...way }; }
}
export function browserStorage() { try { const s = window.localStorage; s.setItem('cs-probe', '1'); s.removeItem('cs-probe'); return s; } catch { return null; } }
