import { rng } from '../core/math.js';
/**
 * Your pose as a constellation. At the end of a ride the camera's points, never its picture, become a few stars and the lines between them.
 * A pose is a short piece of text: what it was ('b' body, 'h' hand), then every star as two numbers. Nothing in it could show a face.
 */
const mean = (...p) => [p.reduce((n, q) => n + q[0], 0) / p.length, p.reduce((n, q) => n + q[1], 0) / p.length, Math.min(...p.map((q) => q[2]))];
// head, neck, elbow and wrist left and right, hips, knee and ankle left and right
const STARS = { b: (p) => [mean(p[0], p[1], p[2]), mean(p[3], p[4]), p[5], p[7], p[6], p[8], p[9], p[10], p[11], p[13], p[12], p[14]], h: (p) => [0, 2, 4, 5, 8, 9, 12, 13, 16, 17, 20].map((i) => p[i]) };
const LINES = { b: [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [1, 6], [1, 7], [6, 7], [6, 8], [8, 9], [7, 10], [10, 11]], h: [[0, 1], [1, 2], [0, 3], [3, 4], [3, 5], [5, 6], [5, 7], [7, 8], [7, 9], [9, 10], [0, 9]] };
const BRIGHT = { b: [0, 3, 5], h: [2, 4, 6, 8, 10] }, COUNT = { b: 12, h: 11 }, TEXT = /^(b([0-9a-z]{4}|----){12}|h([0-9a-z]{4}|----){11})$/;
/** From what the camera's reader sees right now. null if there is too little of you to draw. */
export function capture(reader) {
  const p = reader?.points; if (!p) return null; const kind = reader.kind === 'hand' ? 'h' : 'b', all = STARS[kind](p).map(([x, y, v]) => (v > .4 && y > -.05 && y < 1.03 ? [x, y] : null)), seen = all.filter(Boolean); if (seen.length < 5 || !all[0] || !all[1]) return null;
  const xs = seen.map((q) => q[0]), ys = seen.map((q) => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, far = Math.max(...seen.map(([x, y]) => Math.hypot(x - cx, y - cy)), 1e-3), code = (n) => Math.round((n / far * .5 + .5) * 1200).toString(36).padStart(2, '0');
  return kind + all.map((q) => (q ? code(q[0] - cx) + code(q[1] - cy) : '----')).join('');
}
/** The stars of a pose in a circle of radius 1, or null for anything that is not a pose. */
export function read(pose) {
  if (typeof pose !== 'string' || !TEXT.test(pose)) return null; const kind = pose[0], at = (s) => parseInt(s, 36) / 600 - 1;
  const stars = Array.from({ length: COUNT[kind] }, (_, i) => { const s = pose.slice(1 + i * 4, 5 + i * 4); return s === '----' ? null : [at(s.slice(0, 2)), at(s.slice(2))]; }); return stars.every((q) => !q || Math.hypot(...q) < 1.5) ? { kind, stars, lines: LINES[kind].filter(([a, b]) => stars[a] && stars[b]) } : null;
}
export const isPose = (pose) => !!read(pose);
/** The same stars without a night behind them, in one colour, for the open sky. light: a colour as a number. */
export function starred(g, pose, x, y, R, light = 0xffe9a8) {
  const c = read(pose); if (!c) return false; const k = R * .80, at = (i) => [x + c.stars[i][0] * k, y + c.stars[i][1] * k], ink = [light >> 16, (light >> 8) & 255, light & 255].join(','); g.lineCap = 'round';
  for (const [wide, color] of [[.105, 'rgba(18,40,58,.42)'], [.058, `rgba(${ink},.95)`], [.020, 'rgba(255,255,255,.95)']]) { g.strokeStyle = color; g.lineWidth = R * wide; for (const [a, b] of c.lines) { g.beginPath(); g.moveTo(...at(a)); g.lineTo(...at(b)); g.stroke(); } }
  c.stars.forEach((q, i) => { if (!q) return; const [sx, sy] = at(i), big = i === 0 || BRIGHT[c.kind].includes(i), s = R * (big ? .135 : .085), glow = g.createRadialGradient(sx, sy, 0, sx, sy, s * 1.5); glow.addColorStop(0, `rgba(${ink},.95)`); glow.addColorStop(.55, `rgba(${ink},.55)`); glow.addColorStop(1, `rgba(${ink},0)`); g.fillStyle = glow; g.beginPath(); g.arc(sx, sy, s * 1.5, 0, 7); g.fill(); g.fillStyle = '#fffef6'; g.beginPath(); g.arc(sx, sy, s * .5, 0, 7); g.fill(); });
  return true;
}
/** Draws a round window into the night with the constellation in it. grow: 0 only the first star … 1 all of it. rim: the colour of its frame. */
export function constellation(g, pose, x, y, R, { time = 0, grow = 1, rim = '#e9c77d' } = {}) {
  const c = read(pose); if (!c) return false; const random = rng(parseInt(pose.slice(1, 9).replaceAll('-', '0'), 36) % 99991), night = g.createRadialGradient(x, y - R * .2, R * .1, x, y, R); night.addColorStop(0, '#35617c'); night.addColorStop(.6, '#1d3f58'); night.addColorStop(1, '#12293d');
  g.save(); g.beginPath(); g.arc(x, y, R, 0, 7); g.fillStyle = night; g.fill(); g.clip();
  for (let i = 0; i < 70; i++) { const a = random() * 6.283, d = Math.sqrt(random()) * R, s = .5 + random() * 1.1; g.fillStyle = `rgba(255,250,230,${(.18 + .3 * random()) * (.75 + .25 * Math.sin(time * (1 + random() * 2) + i))})`; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, s * R / 170, 0, 7); g.fill(); }
  const k = R * .74, at = (i) => [x + c.stars[i][0] * k, y + c.stars[i][1] * k], n = c.stars.length, there = (i) => Math.max(0, Math.min(1, grow * (n + 3) - i)); g.lineCap = 'round';
  for (const [a, b] of c.lines) { const u = there(Math.max(a, b)); if (!u) continue; const p = at(a), q = at(b), len = Math.hypot(q[0] - p[0], q[1] - p[1]), gap = Math.min(.24, R * .055 / Math.max(len, 1)); g.strokeStyle = `rgba(255,240,200,${.62 * u})`; g.lineWidth = Math.max(1, R * .011); g.beginPath(); g.moveTo(p[0] + (q[0] - p[0]) * gap, p[1] + (q[1] - p[1]) * gap); const e = gap + (1 - 2 * gap) * u; g.lineTo(p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e); g.stroke(); }
  c.stars.forEach((q, i) => {
    const u = q ? there(i) : 0; if (!u) return; const [sx, sy] = at(i), big = BRIGHT[c.kind].includes(i), s = R * (big ? .082 : .052) * (.5 + .5 * u) * (1 + .10 * Math.sin(time * 2.2 + i * 1.7)), glow = g.createRadialGradient(sx, sy, 0, sx, sy, s * 2.6); glow.addColorStop(0, `rgba(255,226,150,${.55 * u})`); glow.addColorStop(1, 'rgba(255,226,150,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(sx, sy, s * 2.6, 0, 7); g.fill(); g.fillStyle = `rgba(255,252,238,${u})`; g.beginPath(); for (let j = 0; j < 8; j++) { const r = j % 2 ? s * .30 : s * (j % 4 ? .82 : 1.15), t = j * Math.PI / 4 - Math.PI / 2; g.lineTo(sx + Math.cos(t) * r, sy + Math.sin(t) * r); } g.closePath(); g.fill(); g.beginPath(); g.arc(sx, sy, s * .42, 0, 7); g.fill();
  });
  g.restore(); g.strokeStyle = rim; g.lineWidth = Math.max(1.5, R * .018); g.beginPath(); g.arc(x, y, R - g.lineWidth / 2, 0, 7); g.stroke(); g.strokeStyle = 'rgba(233,199,125,.45)'; g.lineWidth = Math.max(.7, R * .005); g.beginPath(); g.arc(x, y, R * .945, 0, 7); g.stroke(); return true;
}
