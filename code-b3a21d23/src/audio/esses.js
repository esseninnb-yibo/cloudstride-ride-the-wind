/**
 * An s that is louder than the vowels around it stings, most of all in headphones. Only such moments are turned down, and only their high part; everything else stays as it was recorded.
 * x: the samples of one line, changed in place. What lies above 4.2 kHz may come up to `room` decibels below the vowels of the same line; what goes beyond that counts for a quarter.
 */
export function soften(x, rate, room = 6, most = 14) {
  const hop = Math.round(rate / 200), n = Math.floor(x.length / hop), high = new Float32Array(n * hop); if (n < 8) return x;
  // The high part, filtered forwards and then backwards: that way it lies exactly over the original and can be taken away from it.
  const w = Math.tan(Math.PI * 4200 / rate), k = 1 / (1 + Math.SQRT2 * w + w * w), k1 = 2 * (w * w - 1) * k, k2 = (1 - Math.SQRT2 * w + w * w) * k; let a = 0, b = 0;
  for (let t = 0; t < high.length; t++) { const v = k * x[t], y = v + a; a = b - 2 * v - k1 * y; b = v - k2 * y; high[t] = y; }
  a = b = 0; for (let t = high.length; t--;) { const v = k * high[t], y = v + a; a = b - 2 * v - k1 * y; b = v - k2 * y; high[t] = y; }
  const hiss = [], vowel = new Float64Array(n), dB = (v) => 10 * Math.log10(v / hop + 1e-12);
  for (let i = 0, t = 0; i < n; i++) { let p = 0, q = 0; for (let j = 0; j < hop; j++, t++) { const y = high[t], u = x[t] - y; p += y * y; q += u * u; } hiss.push(dB(p)); vowel[i] = q; }
  const limit = dB(vowel.sort()[Math.floor(n * .94)]) - room, cut = hiss.map((v) => Math.min(most, Math.max(0, v - limit) * .75)); if (!cut.some((v) => v > 0)) return x;
  // It begins a moment earlier than the s and ends a moment later, without a step.
  const at = (list, i) => list[i] || 0, wide = cut.map((v, i) => Math.max(at(cut, i - 1), v, at(cut, i + 1))), less = wide.map((v, i) => 1 - 10 ** (-(at(wide, i - 1) + 2 * v + at(wide, i + 1)) / 80));
  for (let i = -1, t = 0; i < n; i++) { const from = at(less, i), step = (at(less, i + 1) - from) / hop, end = Math.min(high.length, Math.round((i + 1.5) * hop)); if (!from && !step) { t = end; continue; } for (let j = t - (i + .5) * hop; t < end; t++, j++) x[t] -= (from + step * j) * high[t]; }
  return x;
}
