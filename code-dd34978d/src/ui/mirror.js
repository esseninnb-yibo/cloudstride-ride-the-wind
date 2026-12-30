import { h, icon } from './dom.js';
import { t } from '../data/strings.js';
import { body, ROUND, show, sign } from '../camera/demo.js';
import { Reader } from '../camera/reader.js';
import { clamp } from '../core/math.js';
import { constellation } from './stars.js';

const LINES = { body: [[3, 9], [4, 10], [9, 10], [9, 11], [11, 13], [10, 12], [12, 14], [3, 4], [3, 5], [5, 7], [4, 6], [6, 8]], hand: [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12], [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [0, 17], [17, 18], [18, 19], [19, 20]] };
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** You as a figure of light. place turns a point into a spot on the canvas, unit is a shoulder width there. */
function figure(g, points, kind, place, unit, { open = 0, faint = 1 } = {}) {
  const p = points.map(place), ink = `rgba(255,${Math.round(226 + open * 18)},${Math.round(158 + open * 62)},${faint})`, thick = unit * (kind === 'body' ? .085 : .055) * (1 + open * .25); g.lineCap = g.lineJoin = 'round';
  for (const [wide, color] of [[2.9, `rgba(23,51,45,${.55 * faint})`], [1, ink]]) { g.strokeStyle = color; g.lineWidth = Math.max(1.2, thick) * wide; g.beginPath(); for (const [a, b] of LINES[kind]) { g.moveTo(...p[a]); g.lineTo(...p[b]); } if (kind === 'body') { const x = (p[1][0] + p[2][0]) / 2, y = (p[1][1] + p[2][1]) / 2, r = Math.max(far(p[1], p[2]) * .72, unit * .24); g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); } g.stroke(); }
  g.fillStyle = `rgba(255,253,242,${faint})`; for (const i of kind === 'body' ? [3, 4, 5, 6, 7, 8] : [4, 8, 12, 16, 20]) { g.beginPath(); g.arc(...p[i], Math.max(1.4, thick * 1.05), 0, 7); g.fill(); }
}
const unitOf = (p, kind) => (kind === 'body' ? Math.max(far(p[3], p[4]), far([(p[3][0] + p[4][0]) / 2, (p[3][1] + p[4][1]) / 2], [(p[9][0] + p[10][0]) / 2, (p[9][1] + p[10][1]) / 2]) / 1.55) : far(p[0], p[9]));
function sharp(canvas) { const r = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, H = canvas.clientHeight; if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(H * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(H * r); } const g = canvas.getContext('2d'); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, H); return [g, w, H]; }

/** Beside the game: a small instrument that shows how you are understood, without any picture of you. */
export class Mirror {
  constructor(root, onOpen) { this.canvas = h('canvas'); this.nook = h('span.nook'); this.word = h('p.word', { role: 'status' }); this.el = h('button.mirror', { hidden: true, onclick: () => { if (!this.grand) onOpen(); } }, this.canvas, this.nook, this.word); root.append(this.el); this.grand = false; this.kept = null; }
  /** The end of a ride: a large window for your pose. count: 3, 2, 1. */
  stage(on, count = '') { if (on !== this.grand) { this.grand = on; this.el.classList.toggle('grand', on); if (!on) this.kept = null; } this.say(on ? count || t('camera.pose') : ''); }
  /** The sky keeps the pose. */
  keep(pose) { this.kept = pose; this.keptAt = null; this.el.classList.remove('flash'); void this.el.offsetWidth; this.el.classList.add('flash'); this.say(t('camera.yours')); }
  say(word) { if (word === this.said) return; this.said = word; this.word.textContent = word; this.word.classList.toggle('count', /^\d$/.test(word)); }
  update(camera, visible, time, right) {
    this.el.hidden = !(camera.on && visible) && !this.kept; if (this.el.hidden) return; this.el.classList.toggle('right', right && !this.grand); if (!this.nook.contains(camera.video)) { this.nook.append(camera.video); this.el.setAttribute('aria-label', t('camera')); }
    const [g, w] = sharp(this.canvas); if (!w) return; if (this.kept) { this.keptAt ??= time; constellation(g, this.kept, w / 2, w / 2, w / 2 - 2, { time, grow: clamp((time - this.keptAt) / 1.1) }); return; }
    const r = camera.reader, R = w / 2, kind = camera.kind, seen = r.seen && r.points, points = seen ? r.points : new Reader(kind).read(show(kind, 0), 1).points, unit = unitOf(points, kind), k = R * (kind === 'body' ? .40 : .62) / unit, mid = kind === 'body' ? [(points[3][0] + points[4][0]) / 2, (points[3][1] + points[4][1]) / 2 + unit * .30] : [(points[0][0] + points[9][0]) / 2, (points[0][1] + points[9][1]) / 2 - unit * .25];
    g.save(); g.beginPath(); g.arc(R, R, R - 3, 0, 7); g.fillStyle = r.held ? '#24594dde' : '#17332dc7'; g.fill(); g.clip(); figure(g, points, kind, (p) => [R + (p[0] - mid[0]) * k, R + (p[1] - mid[1]) * k], unit * k, seen ? { open: r.open } : { faint: .28 + .22 * Math.sin(time * 5) }); g.restore();
    g.lineWidth = 2; g.strokeStyle = seen ? '#e9c77d' : '#ff9f86'; g.beginPath(); g.arc(R, R, R - 3, 0, 7); g.stroke(); if (!seen) return;
    const a = (s) => -Math.PI / 2 + s * .95, at = a(clamp(r.lean, -1, 1)); g.lineWidth = 3.4; g.strokeStyle = '#fffdf2'; g.beginPath(); g.arc(R, R, R - 3, Math.min(a(0), at), Math.max(a(0), at)); g.stroke(); g.fillStyle = '#ffcf64'; g.strokeStyle = '#fffaf0'; g.lineWidth = 1.5; g.beginPath(); g.arc(R + Math.cos(at) * (R - 4), R + Math.sin(at) * (R - 4), 4.2, 0, 7); g.fill(); g.stroke();
  }
}
/** The button that leads to the camera: a small figure shows the moves, then rests a little. The traveler on the title page does them too. */
export class Invitation {
  constructor(still) { this.canvas = h('canvas'); this.demo = new Reader('body'); this.from = null; this.still = still; }
  update(time) { const [g, w, H] = sharp(this.canvas); this.from ??= time; const at = (time - this.from) % (ROUND + 4), now = this.still ? 5 : at < ROUND ? at : 0, r = this.demo.read(show('body', now), 1 + time - this.from), s = H * 1.12; figure(g, r.points, 'body', (p) => [w / 2 + (p[0] - 2 / 3) * s, (p[1] - .60) * s + H * .5], unitOf(r.points, 'body') * s, { open: r.open }); return r; }
}
const seen = (points) => points.map(([x, y, v]) => [(1 - x) * 4 / 3, y, v]), GHOST = seen(body({ size: .2, y: .84 }));       // where you stand best: two metres away, from your head to your hips
/** One move on a round sign: what to do now. still: the pose that explains it best, for people who want less motion. */
export class Sign {
  constructor(kind, move) { this.canvas = h('canvas.sign', { 'aria-hidden': 'true' }); this.kind = kind; this.move = move; this.from = null; }
  update(time, still = false) {
    const [g, w, H] = sharp(this.canvas); if (!w) return; this.from ??= time; const p = seen(sign(this.kind, this.move, still ? { flap: .1, dive: 1.2, duck: 1.2 }[this.move] ?? 1 : time - this.from)), s = H * (this.kind === 'body' ? 1.08 : 1.2), mid = this.kind === 'body' ? .62 : .60;
    if (this.move === 'duck') { const y = H / 2 + ((this.kind === 'body' ? .435 : .52) - mid) * s, on = clamp((this.kind === 'body' ? p[0][1] - .36 : p[9][1] - .53) / .10); g.lineCap = 'round'; for (const [wide, tone] of [[.085, 'rgba(23,51,45,.75)'], [.042, '#ffcf64']]) { g.globalAlpha = .3 + .7 * on; g.lineWidth = H * wide; g.strokeStyle = tone; g.beginPath(); g.moveTo(w * .14, y); g.lineTo(w * .86, y); g.stroke(); } g.globalAlpha = 1; }       // the thing to go under
    figure(g, p, this.kind, (q) => [w / 2 + (q[0] - 2 / 3) * s, H / 2 + (q[1] - mid) * s], unitOf(p, this.kind) * s * (this.move === 'duck' ? 1.4 : 1), { open: this.move === 'open' || this.move === 'fly' ? .6 : 0 });
  }
}
/** Tells you in the looking glass where to go: a ghost to step into, or arrows at the edge where you are cut off. */
function cue(g, w, H, want, time, place, scale) {
  const glow = .55 + .45 * Math.sin(time * 5); g.save(); if (want === 'none' || want === 'near') { const p = GHOST.map(place), u = unitOf(GHOST, 'body') * scale; g.setLineDash([u * .16, u * .13]); g.lineCap = 'round'; g.lineWidth = u * .07; g.strokeStyle = `rgba(255,253,242,${.45 + .4 * glow})`; g.beginPath(); for (const [a, b] of LINES.body.slice(0, 12)) { g.moveTo(...p[a]); g.lineTo(...p[b]); } const x = (p[1][0] + p[2][0]) / 2, y = (p[1][1] + p[2][1]) / 2, r = u * .26; g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); g.stroke(); g.restore(); return; }
  const [dx, dy] = { low: [0, 1], high: [0, -1], left: [-1, 0], right: [1, 0] }[want], deep = Math.min(w, H) * .22, x = dx ? (dx > 0 ? w : 0) : w / 2, y = dy ? (dy > 0 ? H : 0) : H / 2, fade = g.createLinearGradient(x, y, x - dx * deep, y - dy * deep); fade.addColorStop(0, `rgba(255,150,112,${.35 + .4 * glow})`); fade.addColorStop(1, 'rgba(255,150,112,0)'); g.fillStyle = fade; g.fillRect(0, 0, w, H);
  g.strokeStyle = '#fffdf2'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = deep * .09; for (const side of [-1, 0, 1]) for (const n of [0, 1]) { const at = deep * (.34 + n * .26 - .1 * glow), cx = x - dx * at + (dy ? side * w * .27 : 0), cy = y - dy * at + (dx ? side * H * .27 : 0), k = deep * .17; g.globalAlpha = 1 - n * .4; g.beginPath(); g.moveTo(cx - dx * k + dy * k, cy - dy * k + dx * k); g.lineTo(cx, cy); g.lineTo(cx - dx * k - dy * k, cy - dy * k - dx * k); g.stroke(); } g.restore();
}
/** The large looking glass of the practice page: a demonstration first, then you. */
export class Glass {
  constructor(kind) { this.kind = kind; this.canvas = h('canvas'); this.note = h('p.note', { role: 'status' }); this.pane = h('div.pane'); this.other = h('button.round.other', { hidden: true, title: t('camera.other'), 'aria-label': t('camera.other') }, icon('swap')); this.el = h('div.glass', {}, this.pane, this.canvas, this.note, this.other); this.demo = new Reader(kind); this.from = null; }
  /** Returns the figure to follow: the player, or the one that shows how. */
  update(camera, time, want = '') {
    const live = (camera.on || (camera.status === 'loading' && !!camera.stream)) && camera.kind === this.kind; if (live && camera.video.parentNode !== this.pane) this.pane.replaceChildren(camera.video); if (live && camera.aspect && this.ratio !== camera.aspect) { this.ratio = camera.aspect; this.el.style.setProperty('--ratio', camera.aspect.toFixed(3)); } const [g, w, H] = sharp(this.canvas); this.el.classList.toggle('live', live); this.other.hidden = !live || camera.devices.length < 2;
    if (!live) { this.from ??= time; const r = this.demo.read(show(this.kind, time - this.from), 1 + time - this.from), s = H * .94; figure(g, r.points, this.kind, (p) => [w / 2 + (p[0] - 2 / 3) * s, (p[1] - .62) * s + H * .5], unitOf(r.points, this.kind) * s, { open: r.open }); return r; }
    const r = camera.reader, ratio = camera.aspect || 4 / 3, s = Math.max(H, w / ratio), place = (p) => [w / 2 + (p[0] - ratio / 2) * s, H / 2 + (p[1] - .5) * s]; if (r.points) figure(g, r.points, this.kind, place, unitOf(r.points, this.kind) * s, { open: r.open }); if (want && this.kind === 'body') cue(g, w, H, want, time, (p) => place([p[0] - 2 / 3 + ratio / 2, p[1]]), s); return r;
  }
}
