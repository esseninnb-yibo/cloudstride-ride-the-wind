// Every instrument is computed here from mathematics: no samples, no recordings, nothing to license.
import { rng } from '../core/math.js';
const TAU = Math.PI * 2;
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const noiseOf = (seed) => { const r = rng(seed); return () => r() * 2 - 1; };
export function level(channels, peak = .8) { let m = 1e-9; for (const c of channels) for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i])); for (const c of channels) for (let i = 0; i < c.length; i++) c[i] *= peak / m; return channels; }
const fade = (x, sr, a = .002, b = .06) => { const n = x.length, A = Math.max(1, a * sr | 0), B = Math.max(1, b * sr | 0); for (let i = 0; i < A; i++) x[i] *= i / A; for (let i = 0; i < B; i++) x[n - 1 - i] *= i / B; return x; };
function resonate(x, sr, f, q, gain) { const w = TAU * f / sr, r = Math.exp(-w / (2 * q)), a1 = 2 * r * Math.cos(w), a2 = -r * r, b = (1 - r) * gain; let y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const y = b * x[i] + a1 * y1 + a2 * y2; y2 = y1; y1 = y; x[i] += y; } return x; }

/** A plucked string: a displaced string that rings in a tuned, slowly darkening loop. */
export function pluck(f, { sr = 44100, dur = 2.6, pos = .24, bright = .4, damp = .34, ring = 4.2, noise = .10, body = [], seed = 5 } = {}) {
  const n = dur * sr | 0, out = new Float32Array(n), r = noiseOf(seed), period = sr / f, N = Math.floor(period - damp - .1), frac = period - damp - N, C = (1 - frac) / (1 + frac), d = new Float32Array(N); let mean = 0, lp = 0;
  for (let i = 0; i < N; i++) { const u = i / N, tri = u < pos ? u / pos : (1 - u) / (1 - pos), edge = u < pos ? 1 / pos : -1 / (1 - pos); lp += (r() - lp) * .5; d[i] = (tri * 2 - 1) * (1 - bright) + edge * .22 * bright + lp * noise * 2; mean += d[i]; } mean /= N; for (let i = 0; i < N; i++) d[i] -= mean;
  const g = .001 ** (1 / (f * ring * Math.min(1.5, (220 / f) ** .45))); let p = 0, prev = 0, ax = 0, ay = 0;
  for (let i = 0; i < n; i++) { const x = d[p], y = g * ((1 - damp) * x + damp * prev); prev = x; const z = C * y + ax - C * ay; ax = y; ay = z; d[p] = z; p = p + 1 === N ? 0 : p + 1; out[i] = x; }
  for (const [bf, q, k] of body) resonate(out, sr, bf, q, k); return fade(out, sr, .0015, .12);
}
/** Struck bars, bells and glass: a few decaying modes. modes: [ratio, level, seconds to fade by 60 dB] */
export function strike(f, modes, { sr = 44100, dur = 2, click = 0, seed = 3, soft = .002 } = {}) {
  const n = dur * sr | 0, out = new Float32Array(n), r = noiseOf(seed); for (const [ratio, amp, t60] of modes) { const w = TAU * f * ratio / sr; if (w > 2.6) continue; const k = 2 * Math.cos(w), g = .001 ** (1 / (t60 * sr)); let a = 0, b = Math.sin(w), e = amp; for (let i = 0; i < n; i++) { out[i] += a * e; const c = k * b - a; a = b; b = c; e *= g; } }
  if (click) { let lp = 0; for (let i = 0; i < sr * .012; i++) { lp += (r() - lp) * .55; out[i] += lp * click * (1 - i / (sr * .012)); } } return fade(out, sr, soft, .08);
}
function table(amps, size = 2048) { const t = new Float32Array(size + 1); amps.forEach((a, k) => { if (a > 1e-5) { const ph = (k * 2.399) % TAU; for (let i = 0; i <= size; i++) t[i] += a * Math.sin(TAU * (k + 1) * i / size + ph); } }); return t; }
/** Many players on one note, seamless as a loop. shape(frequency, n) gives the level of a partial. */
export function ensemble(f, shape, { sr = 32000, dur = 3, blend = .9, voices = 6, cents = 9, vibrato = 8, rate = 5.3, air = 0, seed = 9, low = 1 } = {}) {
  const L = dur * sr | 0, B = blend * sr | 0, n = L + B, r = rng(seed), l = new Float32Array(n), q = new Float32Array(n), count = Math.min(48, Math.floor(Math.min(9500, sr * .45) / f)), t = table(Array.from({ length: Math.max(1, count) }, (_, i) => shape(f * (i + 1), i + 1))), size = 2048;
  for (let v = 0; v < voices; v++) {
    const pan = voices === 1 ? .5 : (v + .5) / voices * .8 + .1, gl = Math.cos(pan * Math.PI / 2), gr = Math.sin(pan * Math.PI / 2), det = 2 ** (((v / Math.max(1, voices - 1) - .5) * 2 * cents + (r() - .5) * 3) / 1200), rt = rate * (.88 + r() * .24), depth = vibrato * (.7 + r() * .6) / 1731, p2 = r() * TAU, slow = .13 + r() * .22, p3 = r() * TAU, amp = low * (.8 + r() * .4) / Math.sqrt(voices); let ph = r() * size; const inc = f * det * size / sr;
    for (let i = 0; i < n; i++) { const s = i / sr, bend = 1 + depth * Math.sin(TAU * rt * s + p2) + .0011 * Math.sin(TAU * slow * s + p3); ph += inc * bend; while (ph >= size) ph -= size; const k = ph | 0, u = ph - k, x = (t[k] + (t[k + 1] - t[k]) * u) * amp * (1 + .10 * Math.sin(TAU * slow * 1.7 * s + p2)); l[i] += x * gl; q[i] += x * gr; }
  }
  if (air) { const a = noiseOf(seed + 1); let x1 = 0, x2 = 0; const w = TAU * Math.min(f * 2, 5000) / sr, rr = .965, c1 = 2 * rr * Math.cos(w), c2 = -rr * rr; for (let i = 0; i < n; i++) { const y = a() * .035 * air + c1 * x1 + c2 * x2; x2 = x1; x1 = y; l[i] += y; q[i] += y * .8; } }
  return [l, q].map((x) => { const out = new Float32Array(L); out.set(x.subarray(0, L)); for (let i = 0; i < B; i++) { const u = i / B, a = Math.sin(u * Math.PI / 2), b = Math.cos(u * Math.PI / 2); out[i] = x[i] * a + x[L + i] * b; } return out; });
}
export function drum({ sr = 44100, dur = .7, from = 120, to = 60, sweep = 28, t60 = .55, slap = .3, slapTone = .35, drive = 1.4, over = [], seed = 2 }) {
  const n = dur * sr | 0, out = new Float32Array(n), r = noiseOf(seed); let ph = 0, lp = 0, lp2 = 0; for (let i = 0; i < n; i++) { const t = i / sr, f = to + (from - to) * Math.exp(-t * sweep); ph += TAU * f / sr; let x = Math.sin(ph) * .001 ** (t / t60); for (const [ratio, a, d] of over) x += Math.sin(ph * ratio) * a * .001 ** (t / d); lp += (r() - lp) * slapTone; lp2 += (lp - lp2) * .7; x += lp2 * slap * Math.exp(-t * 60) * 2.4; out[i] = Math.tanh(x * drive); } return fade(out, sr, .0008, .05);
}
/** Filtered noise with an envelope in seconds: shakers, brushes, cymbals, cloth and air. */
export function hiss({ sr = 44100, dur = .12, high = 5000, low = 14000, attack = .01, t60 = .1, metal = 0, seed = 4, curve = 1, stereo = false }) {
  return (stereo ? [0, 1] : [0]).map((c) => { const n = dur * sr | 0, out = new Float32Array(n), r = noiseOf(seed + c * 31), kh = 1 - Math.exp(-TAU * high / sr), kl = 1 - Math.exp(-TAU * Math.min(low, sr * .45) / sr); let h1 = 0, h2 = 0, l1 = 0, l2 = 0; const m = [2.0, 3.01, 4.16, 5.43, 6.79, 8.21].map((k) => TAU * k * 1090 / sr); for (let i = 0; i < n; i++) { const t = i / sr, e = t < attack ? (t / attack) ** curve : .001 ** ((t - attack) / t60); let x = r(); if (metal) { let s = 0; for (const w of m) s += Math.sign(Math.sin(w * i)); x = x * (1 - metal) + s / 6 * metal; } h1 += (x - h1) * kh; x -= h1; h2 += (x - h2) * kh; x -= h2; l1 += (x - l1) * kl; l2 += (l1 - l2) * kl; out[i] = l2 * e; } return fade(out, sr, .0005, .02); });
}
/** A wide, soft valley: early echoes, then a tail that darkens. */
export function space({ sr = 44100, dur = 3, t60 = 2.6, seed = 12 } = {}) {
  return [0, 1].map((c) => { const n = dur * sr | 0, out = new Float32Array(n), r = noiseOf(seed + c * 77), e = rng(seed + 5 + c); for (let k = 0; k < 9; k++) out[(.014 + e() * .075) * sr | 0] += (e() > .5 ? 1 : -1) * .5 * (1 - k * .07); let lp = 0; for (let i = .022 * sr | 0; i < n; i++) { const t = i / sr, k = .10 + .62 * Math.exp(-t * 1.9); lp += (r() - lp) * k; out[i] += lp * .001 ** (t / t60) * Math.min(1, t * 22) * (.55 + .45 / Math.sqrt(k)) * .34; } return fade(out, sr, .0005, .2); });
}

const strings = (f, n) => 1 / n ** .96 / (1 + (f / 3900) ** 2.2) * (1 + .55 * Math.exp(-(((f - 520) / 230) ** 2)) + .35 * Math.exp(-(((f - 1250) / 420) ** 2)));
const formant = (list) => (f, n) => { let a = 0; for (const [F, B, k] of list) a += k / (1 + ((f - F) / B) ** 2); return a / n ** .55; };
const AH = formant([[720, 130, 1], [1130, 130, .55], [2700, 260, .16], [3500, 300, .08]]), OO = formant([[340, 90, 1], [780, 120, .28], [2500, 260, .035]]);
const range = (a, b, step) => { const o = []; for (let m = a; m <= b; m += step) o.push(m); return o; }, notes = (a, b, step, make) => range(a, b, step).map((m) => ({ base: m, ...make(hz(m), m) }));
/** name -> list of { base, sr, data, loop }. Built off the main thread. */
export const VOICES = {
  harp: () => notes(43, 91, 4, (f, m) => ({ sr: 44100, data: level([pluck(f, { dur: m < 60 ? 3 : 2.3, pos: .26, bright: .44, damp: .30, ring: 4.6, noise: .09, seed: m, body: [[118, 5, .18], [236, 5, .14]] })], .8) })),
  lute: () => notes(43, 87, 4, (f, m) => ({ sr: 44100, data: level([pluck(f, { dur: 1.7, pos: .12, bright: .72, damp: .30, ring: 1.9, noise: .22, seed: m, body: [[165, 4, .35], [410, 5, .3], [880, 6, .16]] })], .8) })),
  kalimba: () => notes(55, 95, 4, (f, m) => ({ sr: 44100, data: level([strike(f, [[1, 1, 1.7], [2.02, .12, .8], [5.42, .24, .26], [8.9, .10, .12]], { dur: 1.8, click: .32, seed: m })], .8) })),
  glass: () => notes(60, 100, 4, (f, m) => ({ sr: 44100, data: level([strike(f, [[1, 1, 2.2], [2.0, .22, 1.5], [3.01, .12, 1.1], [4.2, .16, .5], [6.8, .05, .25]], { dur: 2.3, click: .05, seed: m, soft: .003 })], .8) })),
  marimba: () => notes(43, 87, 4, (f, m) => ({ sr: 44100, data: level([strike(f, [[1, 1, .95], [3.93, .28, .22], [9.6, .07, .07]], { dur: 1.1, click: .16, seed: m })], .8) })),
  bell: () => notes(60, 96, 6, (f, m) => ({ sr: 44100, data: level([strike(f, [[.5, .22, 4], [1, 1, 3.4], [1.19, .16, 2.4], [1.5, .22, 2], [2, .42, 1.8], [2.74, .2, 1], [3.76, .1, .6]], { dur: 3.6, click: .06, seed: m })], .8) })),
  bass: () => notes(28, 52, 4, (f, m) => ({ sr: 32000, data: level([pluck(f, { sr: 32000, dur: 1.8, pos: .42, bright: .12, damp: .46, ring: 3.4, noise: .02, seed: m, body: [[80, 3, .25]] })], .85) })),
  strings: () => notes(43, 87, 4, (f, m) => ({ sr: 32000, loop: true, data: level(ensemble(f, strings, { voices: 7, cents: 10, vibrato: 9, seed: m }), .62) })),
  choir: () => notes(50, 86, 4, (f, m) => ({ sr: 32000, loop: true, data: level(ensemble(f, AH, { voices: 6, cents: 11, vibrato: 19, rate: 5.5, air: 1, seed: m + 100 }), .6) })),
  hum: () => notes(43, 79, 4, (f, m) => ({ sr: 32000, loop: true, data: level(ensemble(f, OO, { voices: 6, cents: 9, vibrato: 14, rate: 4.9, air: 1.4, seed: m + 200 }), .6) })),
  kit: () => [
    { name: 'taiko', sr: 44100, data: level([drum({ dur: 1.1, from: 132, to: 58, sweep: 24, t60: .95, slap: .55, slapTone: .20, drive: 1.7, over: [[1.59, .28, .3], [2.3, .12, .16]] })], .9) }, { name: 'frame', sr: 44100, data: level([drum({ dur: .5, from: 205, to: 128, sweep: 36, t60: .34, slap: .60, slapTone: .42, drive: 1.3, over: [[1.6, .3, .16], [2.7, .16, .1]] })], .8) }, { name: 'tap', sr: 44100, data: level([drum({ dur: .22, from: 360, to: 290, sweep: 40, t60: .11, slap: .8, slapTone: .7, drive: 1.1, over: [[1.9, .3, .06]] })], .7) }, { name: 'wood', sr: 44100, data: level([strike(790, [[1, 1, .09], [2.71, .5, .05], [5.1, .16, .03]], { dur: .16, click: .3 })], .7) },
    { name: 'shaker', sr: 44100, data: level(hiss({ dur: .13, high: 5200, low: 12500, attack: .022, t60: .09, curve: 1.6 }), .5) }, { name: 'hat', sr: 44100, data: level(hiss({ dur: .10, high: 7800, low: 16000, attack: .001, t60: .06, metal: .35 }), .45) }, { name: 'clap', sr: 44100, data: level(hiss({ dur: .2, high: 900, low: 5200, attack: .004, t60: .12, seed: 8 }), .6) }, { name: 'swell', sr: 44100, data: level(hiss({ dur: 3.4, high: 2600, low: 13000, attack: 1.7, t60: 2.3, metal: .22, curve: 2.6, stereo: true }), .6) }, { name: 'crash', sr: 44100, data: level(hiss({ dur: 3, high: 2300, low: 14000, attack: .002, t60: 2.6, metal: .28, seed: 21, stereo: true }), .6) },
    { name: 'boom', sr: 44100, data: level([drum({ dur: 1.9, from: 96, to: 41, sweep: 9, t60: 1.7, slap: .25, slapTone: .1, drive: 1.5 })], .9) },
  ],
  air: () => [{ name: 'air', sr: 32000, loop: true, data: level(windLoop(), .95) }],
  space: (sr = 48000) => [{ name: 'space', sr, data: space({ sr }) }],      // an echo must match the sound card exactly
};
function windLoop(sr = 32000, dur = 5) { return [0, 1].map((c) => { const L = dur * sr, B = sr, r = noiseOf(60 + c), x = new Float32Array(L + B); let a = 0, b = 0; for (let i = 0; i < x.length; i++) { const w = r(); a += (w - a) * .22; b += (a - b) * .5; x[i] = w * .12 + b * 1.5; } const out = x.slice(0, L); for (let i = 0; i < B; i++) { const u = i / B; out[i] = x[i] * Math.sin(u * Math.PI / 2) + x[L + i] * Math.cos(u * Math.PI / 2); } return out; }); }
