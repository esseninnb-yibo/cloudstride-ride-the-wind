// Small shared helpers. No rendering or DOM imports: the simulation runs in Node too.
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const ease = (t, a, b) => smooth((t - a) / (b - a));
export const approach = (v, target, rate, dt) => target + (v - target) * Math.exp(-rate * dt);
export const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123; return x - Math.floor(x); };
export function noise(x, seed = 0) {
  const i = Math.floor(x), f = x - i, s = f * f * f * (f * (f * 6 - 15) + 10);
  return (hash(i + seed) * 2 - 1) * (1 - s) + (hash(i + 1 + seed) * 2 - 1) * s;
}
// mulberry32: the same seed always lays the same course.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hashString(text) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
