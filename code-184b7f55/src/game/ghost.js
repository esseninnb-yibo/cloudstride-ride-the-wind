import { approach, clamp, lerp } from '../core/math.js';
import { WAY } from '../data/windway.js';
import { LAID } from '../data/worlds.js';
// A ghost is a sampled flight path, small enough for a link. Four samples a second:
// speed byte, place byte, and a height byte only while airborne.
export const RATE = 4; const laying = (kind, id) => ({ s: LAID[id], f: 1, w: WAY }[kind]);       // of the way that the path in a link was flown on
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export function pack(bytes) { let out = ''; for (let i = 0; i < bytes.length; i += 3) { const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0), k = Math.min(3, bytes.length - i) + 1; for (let j = 0; j < k; j++) out += B64[(n >> (18 - j * 6)) & 63]; } return out; }
export function unpack(text) { const out = []; for (let i = 0; i < text.length; i += 4) { let n = 0; const k = Math.min(4, text.length - i); for (let j = 0; j < 4; j++) { const v = j < k ? B64.indexOf(text[i + j]) : 0; if (v < 0) return null; n = (n << 6) | v; } for (let j = 0; j < k - 1; j++) out.push((n >> (16 - j * 8)) & 255); } return out; }

export class Recorder {
  constructor() { this.bytes = []; this.last = 0; this.next = 0; }
  watch(run) {
    if (run.time < this.next || this.bytes.length > 4200) return; this.next += 1 / RATE; const ds = run.s - this.last, q = Math.round(ds * 50), air = run.y > .12 || run.y < -.12;
    if (q < 0 || q > 253) { const a = Math.round(clamp(run.s, 0, 16000) * 4); this.bytes.push(255, a >> 8, a & 255); this.last = a / 4; } else { this.bytes.push(q); this.last += q / 50; }
    this.bytes.push((Math.round(clamp(run.x * 10 + 63, 0, 127)) << 1) | (air ? 1 : 0)); if (air) this.bytes.push(Math.round(clamp((run.y + 5) * 12, 0, 255)));
  }
  text() { return pack(this.bytes); }
}
/**
 * Those who run at the same place cannot be told apart, and on a path that is nearly always so. A shadow that is right where you are keeps an arm's length to your side: on the path if there is room, not upon another one, and without changing sides for nothing. Where it really is well apart from you, or a few steps ahead or behind, it is shown where it was.
 */
export class Beside {
  constructor() { this.reset(); }
  reset() { this.off = 0; this.place = 0; }
  /** dx, dy, gap: where it really is, seen from you. edge, half: how far you are right of the middle of the path, and half its width; no edge in the air. wide: with open wings. taken: the places of those before it; it adds its own. Returns how far it moves aside. */
  step(dt, { dx, dy, gap, edge = null, half = 0, wide = false }, taken = []) {
    const near = clamp(1.6 - Math.abs(gap) / 2.5) * clamp(1.6 - Math.abs(dy) / 1.2), arm = wide ? 1.7 : 1.05, free = (x) => taken.every((t) => Math.abs(t - x) > .8); let goal = dx;
    if (Math.abs(dx) > arm * 1.3 && free(dx)) this.place = Math.sign(dx);
    else { let least = Infinity; for (const p of PLACES) { const x = p * arm, out = edge === null ? 0 : Math.max(0, Math.abs(edge + x) - half - .5), cost = Math.abs(x - dx) * .2 + (p === this.place ? 0 : 1.5) + out * 2; if (cost < least && free(x)) { least = cost; goal = x; this.place = p; } } }
    if (near) taken.push(goal); return this.off += clamp(approach(this.off, near * (goal - dx), 8, dt) - this.off, -7 * dt, 7 * dt);
  }
}
const PLACES = [-1, 1, -1.9, 1.9, -2.8, 2.8];
const HERE = {}, FROM = {}, TO = {};
export class Ghost {
  constructor(text, name = '', score = 0) {
    this.name = name; this.score = score; this.until = Infinity; this.points = []; const b = unpack(text || '') || []; let s = 0;
    for (let i = 0; i < b.length;) { if (b[i] === 255) { if (i + 3 >= b.length) break; s = ((b[i + 1] << 8) | b[i + 2]) / 4; i += 3; } else s += b[i++] / 50; if (i >= b.length) break; const c = b[i++]; let y = 0; if (c & 1) { if (i >= b.length) break; y = b[i++] / 12 - 5; } this.points.push({ s, x: ((c >> 1) - 63) / 10, y }); }
  }
  get seconds() { return Math.max(0, this.points.length - 1) / RATE; }
  /** Where the endless way parts: did it fly through the other ring? Then it is on a way that you cannot see, and leaves you where that begins. */
  part(fork, storm, s) { if (this.until < s) return false; const p = this.points.find((p) => p.s >= fork.s); if (!p || (Math.sign(p.x - fork.x) === fork.storm) === storm) return false; this.until = s; return true; }
  /** What the traveler was doing then, read from the path around that moment (tests/shadow.test.mjs knows how well that works): does, and how fast it went. sky: whether open sky lies there. */
  doing(time, sky = false, out = {}) {
    const from = Math.max(0, time - .2), to = Math.min(this.seconds, time + .2), span = Math.max(.05, to - from), { y } = this.at(time, HERE), a = this.at(from, FROM), b = this.at(to, TO); out.v = (b.s - a.s) / span; out.vx = (b.x - a.x) / span; const vy = out.vy = (b.y - a.y) / span, next = this.at(time + .25, TO).y, bend = (this.at(time - .25, FROM).y - 2 * y + next) / .0625;
    out.does = y < -.8 ? 'tumble' : Math.abs(y) <= .1 ? (out.v > .8 ? 'run' : 'idle') : sky ? (vy < -1 && bend < 6 ? 'dive' : 'soar') : vy > 1 ? 'leap' : bend < -10 || vy < -4.6 || (next < .05 && vy < -3.7) ? 'fall' : 'glide'; return out;
  }
  at(time, out = {}) {
    const p = this.points; if (!p.length) return null; const f = clamp(time * RATE, 0, p.length - 1), i = Math.min(p.length - 2, Math.floor(f)); if (i < 0) return Object.assign(out, p[0], { over: true });
    const u = f - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], cr = (k) => { const v = .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u); return Math.abs(c[k] - b[k]) > 4 ? lerp(b[k], c[k], u) : v; };
    out.s = lerp(b.s, c.s, u); out.x = cr('x'); out.y = cr('y'); out.over = time > this.seconds + .5 || out.s > this.until; return out;
  }
}
const PLACE = { arrive: [[.3, 1.28], [1.5, -1.3], [1.9, 1.42]], turn: [[.3, 1.28], [2.3, -.03], [1.1, 1.63]], end: [[.4, .63], [1.7, -.29], [1.2, .87]] };       // metres ahead of them, and to the right
/** Somebody of a crew who waits where the light will come to. It is drawn like a ghost, but it stays, looks at you, and is glad to see you. */
export class Waiting {
  constructor({ name, traveler, light, deep }, i = 0) { Object.assign(this, { name, traveler, light, deep, i }); this.score = 0; this.seconds = Infinity; this.points = []; this.glad = false; this.s = -1e3; this.x = 0; }
  /** Around whoever comes to rest here. place: how it is seen, from behind when the light arrives, from the side when it is handed on, and all of them close together for the picture at the end. */
  stand(s, x, place = 'arrive') { const [ds, dx] = PLACE[place][this.i]; this.s = s + ds; this.x = x + dx; this.glad = place !== 'turn'; return this; }
  at(time, out = {}) { out.s = this.s; out.x = this.x; out.y = 0; out.over = false; return out; }
  doing(time, sky, out = {}) { out.does = this.glad ? 'cheer' : 'idle'; out.v = out.vx = out.vy = 0; out.turn = Math.PI + (this.x > 0 ? .35 : -.35); return out; }
}
/** #c=version.kind.seed-or-level.traveler.score.name.path */
export function challengeLink(base, { kind, id, traveler, score, name, path }) { return `${base.split('#')[0]}#c=${[laying(kind, id), kind, id, traveler, score, encodeURIComponent(name || '').replace(/\./g, '%2E'), path].join('.')}`; }
export function readChallenge(hash) {
  const m = /[#&]c=([^&]+)/.exec(hash || ''); if (!m || m[1].length > 12000) return null; const [v, kind, id, traveler, score, name, path] = m[1].split('.'); if (!['s', 'f', 'w'].includes(kind) || !/^\d{1,7}$/.test(id) || +v !== laying(kind, +id) || !/^\d{1,8}$/.test(score) || !/^[\w-]+$/.test(path || '')) return null; if (kind !== 'w' && +id > 5) return null;
  let who = ''; try { who = decodeURIComponent(name).replace(/[<>&"'\p{C}]/gu, '').trim().slice(0, 16); } catch { /* unnamed */ } const ghost = new Ghost(path, who, +score); if (ghost.points.length < 8) return null;
  return { kind, id: +id, traveler: ['aerin', 'lyra', 'faye'].includes(traveler) ? traveler : 'aerin', score: +score, name: who, ghost };
}
