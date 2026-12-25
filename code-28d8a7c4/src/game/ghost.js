import { clamp, lerp } from '../core/math.js';
// A ghost is a sampled flight path, small enough for a link. Four samples a second:
// speed byte, place byte, and a height byte only while airborne.
export const RATE = 4, VERSION = 1;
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
export class Ghost {
  constructor(text, name = '', score = 0) {
    this.name = name; this.score = score; this.points = []; const b = unpack(text || '') || []; let s = 0;
    for (let i = 0; i < b.length;) { if (b[i] === 255) { if (i + 3 >= b.length) break; s = ((b[i + 1] << 8) | b[i + 2]) / 4; i += 3; } else s += b[i++] / 50; if (i >= b.length) break; const c = b[i++]; let y = 0; if (c & 1) { if (i >= b.length) break; y = b[i++] / 12 - 5; } this.points.push({ s, x: ((c >> 1) - 63) / 10, y }); }
  }
  get seconds() { return Math.max(0, this.points.length - 1) / RATE; }
  at(time, out = {}) {
    const p = this.points; if (!p.length) return null; const f = clamp(time * RATE, 0, p.length - 1), i = Math.min(p.length - 2, Math.floor(f)); if (i < 0) return Object.assign(out, p[0], { over: true });
    const u = f - i, a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], cr = (k) => { const v = .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u); return Math.abs(c[k] - b[k]) > 4 ? lerp(b[k], c[k], u) : v; };
    out.s = lerp(b.s, c.s, u); out.x = cr('x'); out.y = cr('y'); out.over = time > this.seconds + .5; return out;
  }
}
/** #c=version.kind.seed-or-level.traveler.score.name.path */
export function challengeLink(base, { kind, id, traveler, score, name, path }) { return `${base.split('#')[0]}#c=${[VERSION, kind, id, traveler, score, encodeURIComponent(name || '').replace(/\./g, '%2E'), path].join('.')}`; }
export function readChallenge(hash) {
  const m = /[#&]c=([^&]+)/.exec(hash || ''); if (!m || m[1].length > 12000) return null; const [v, kind, id, traveler, score, name, path] = m[1].split('.'); if (+v !== VERSION || !['s', 'f', 'w'].includes(kind) || !/^\d{1,7}$/.test(id) || !/^\d{1,8}$/.test(score) || !/^[\w-]+$/.test(path || '')) return null; if (kind !== 'w' && +id > 5) return null;
  let who = ''; try { who = decodeURIComponent(name).replace(/[<>&"'\p{C}]/gu, '').trim().slice(0, 16); } catch { /* unnamed */ } const ghost = new Ghost(path, who, +score); if (ghost.points.length < 8) return null;
  return { kind, id: +id, traveler: ['aerin', 'lyra', 'faye'].includes(traveler) ? traveler : 'aerin', score: +score, name: who, ghost };
}
