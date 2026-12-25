import { h, icon } from './dom.js';
import { t } from '../data/strings.js';
import { show } from '../camera/demo.js';
import { Reader } from '../camera/reader.js';
import { clamp } from '../core/math.js';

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
  constructor(root, onOpen) { this.canvas = h('canvas'); this.nook = h('span.nook'); this.el = h('button.mirror', { hidden: true, onclick: onOpen }, this.canvas, this.nook); root.append(this.el); this.ghost = new Reader('body'); }
  update(camera, visible, time, right) {
    this.el.hidden = !(camera.on && visible); if (this.el.hidden) return; this.el.classList.toggle('right', right); if (!this.nook.contains(camera.video)) { this.nook.append(camera.video); this.el.setAttribute('aria-label', t('camera')); }
    const [g, w] = sharp(this.canvas), r = camera.reader, R = w / 2, kind = camera.kind, seen = r.seen && r.points, points = seen ? r.points : new Reader(kind).read(show(kind, 0), 1).points, unit = unitOf(points, kind), k = R * (kind === 'body' ? .40 : .62) / unit, mid = kind === 'body' ? [(points[3][0] + points[4][0]) / 2, (points[3][1] + points[4][1]) / 2 + unit * .30] : [(points[0][0] + points[9][0]) / 2, (points[0][1] + points[9][1]) / 2 - unit * .25];
    g.save(); g.beginPath(); g.arc(R, R, R - 3, 0, 7); g.fillStyle = r.held ? '#24594dde' : '#17332dc7'; g.fill(); g.clip(); figure(g, points, kind, (p) => [R + (p[0] - mid[0]) * k, R + (p[1] - mid[1]) * k], unit * k, seen ? { open: r.open } : { faint: .28 + .22 * Math.sin(time * 5) }); g.restore();
    g.lineWidth = 2; g.strokeStyle = seen ? '#e9c77d' : '#ff9f86'; g.beginPath(); g.arc(R, R, R - 3, 0, 7); g.stroke(); if (!seen) return;
    const a = (s) => -Math.PI / 2 + s * .95, at = a(clamp(r.lean, -1, 1)); g.lineWidth = 3.4; g.strokeStyle = '#fffdf2'; g.beginPath(); g.arc(R, R, R - 3, Math.min(a(0), at), Math.max(a(0), at)); g.stroke(); g.fillStyle = '#ffcf64'; g.strokeStyle = '#fffaf0'; g.lineWidth = 1.5; g.beginPath(); g.arc(R + Math.cos(at) * (R - 4), R + Math.sin(at) * (R - 4), 4.2, 0, 7); g.fill(); g.stroke();
  }
}
/** The large looking glass of the practice page: a demonstration first, then you. */
export class Glass {
  constructor(kind) { this.kind = kind; this.canvas = h('canvas'); this.note = h('p.note', { role: 'status' }); this.pane = h('div.pane'); this.other = h('button.round.other', { hidden: true, title: t('camera.other'), 'aria-label': t('camera.other') }, icon('swap')); this.el = h('div.glass', {}, this.pane, this.canvas, this.note, this.other); this.demo = new Reader(kind); this.from = null; }
  /** Returns the figure to follow: the player, or the one that shows how. */
  update(camera, time) {
    const [g, w, H] = sharp(this.canvas), live = camera.on && camera.kind === this.kind; if (live && camera.video.parentNode !== this.pane) this.pane.replaceChildren(camera.video); this.el.classList.toggle('live', live); this.other.hidden = !live || camera.devices.length < 2;
    if (!live) { this.from ??= time; const r = this.demo.read(show(this.kind, time - this.from), 1 + time - this.from), s = H * .94; figure(g, r.points, this.kind, (p) => [w / 2 + (p[0] - 2 / 3) * s, (p[1] - .62) * s + H * .5], unitOf(r.points, this.kind) * s, { open: r.open }); return r; }
    const r = camera.reader, ratio = camera.aspect || 4 / 3, s = Math.max(H, w / ratio); if (r.points) figure(g, r.points, this.kind, (p) => [w / 2 + (p[0] - ratio / 2) * s, H / 2 + (p[1] - .5) * s], unitOf(r.points, this.kind) * s, { open: r.open }); return r;
  }
}
