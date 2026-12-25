import { h, icon, keyed } from './dom.js';
import { language, t } from '../data/strings.js';
import { clamp } from '../core/math.js';

const RING = 2 * Math.PI * 25;
/** What you see while running: petals, light, flow and score. Words appear only when they mean something. */
export class Hud {
  constructor(root, { onPause }) {
    this.petals = h('div.petals'); this.feathers = h('div.feathers'); this.score = h('div.score', {}, '0'); this.mult = h('b', {}, '×1'); this.ring = h('div.ring', { html: `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="25"/><circle class="fill" cx="30" cy="30" r="25" stroke-dasharray="${RING}" stroke-dashoffset="${RING}"/></svg>` }, this.mult); this.arc = this.ring.querySelector('.fill');
    this.seed = h('i.seed'); this.friend = h('i.friend', { hidden: true }); this.fill = h('i.fill'); this.track = h('div.track', {}, this.fill, this.friend, this.seed); this.place = h('div.place'); this.words = h('div.words'); this.hint = h('div.hint', { 'aria-live': 'polite' }); this.banner = h('div.banner'); this.shade = h('div.shade-name', { hidden: true }); this.edge = h('div.edge');
    this.pause = h('button.round', { 'aria-label': 'Pause', onclick: onPause }, icon('pause'));
    this.root = h('div.hud', { hidden: true }, this.edge, h('div.top', {}, h('div.left', {}, this.petals, this.feathers), h('div.mid', {}, this.track, this.place), h('div.right', {}, h('div.tally', {}, this.score), this.ring, this.pause)), this.words, this.shade, this.banner, this.hint); root.append(this.root); this.show = 0; this.pops = []; this.at = {};
  }
  begin(run, { label, best = 0 }) {
    this.root.hidden = false; this.root.classList.remove('gone'); this.run = run; this.shown = 0; this.best = best; this.beaten = false; this.state = {}; this.words.replaceChildren(); this.pops = []; this.hint.className = 'hint'; this.hintId = null; this.banner.className = 'banner'; this.petals.replaceChildren(...Array.from({ length: run.maxPetals }, () => icon('petal'))); this.petals.hidden = run.relaxed;
    const n = run.course.endless ? 0 : run.course.feathers.length; this.feathers.replaceChildren(...Array.from({ length: n }, () => icon('feather'))); this.endless = !!run.course.endless; this.track.hidden = this.endless; this.place.textContent = label; this.track.classList.toggle('long', this.endless); this.friend.hidden = true; this.update(run, 0, null);
  }
  hide() { this.root.classList.add('gone'); this.hint.className = 'hint'; }
  off() { this.root.hidden = true; }
  update(run, dt, view, shade) {
    if (this.root.hidden || run !== this.run) return;
    const s = this.state; this.shown += (run.score - this.shown) * Math.min(1, dt * 9); if (run.score - this.shown < 1) this.shown = run.score; const n = Math.round(this.shown); if (n !== s.n) { s.n = n; this.score.textContent = n.toLocaleString(language() === 'zh' ? 'zh-CN' : 'en-US'); }
    const m = run.multiplier; if (m !== s.m) { if (m > (s.m || 1)) { this.ring.classList.remove('pulse'); void this.ring.offsetWidth; this.ring.classList.add('pulse'); } s.m = m; this.mult.textContent = '×' + m; this.ring.dataset.m = m; }
    const f = run.flow >= .999 ? 1 : (run.flow * 5) % 1, d = Math.round(RING * (1 - (m >= 5 ? 1 : f))); if (d !== s.d) { s.d = d; this.arc.style.strokeDashoffset = d; }
    if (run.petals !== s.p) { s.p = run.petals; [...this.petals.children].forEach((e, i) => e.classList.toggle('lost', i >= run.petals)); } if (run.feathers.length !== s.f) { s.f = run.feathers.length; const have = new Set(run.feathers); [...this.feathers.children].forEach((e, i) => e.classList.toggle('have', have.has(i))); }
    if (this.endless) { const k = Math.floor(run.s); if (k !== s.k) { s.k = k; this.place.textContent = t('metres', { n: k.toLocaleString('en-US') }); } } else { const w = (run.progress * 100).toFixed(1); if (w !== s.w) { s.w = w; this.track.style.setProperty('--p', w + '%'); } const r = Math.round(run.restored * 100); if (r !== s.r) { s.r = r; this.track.style.setProperty('--r', r / 100); } }
    const edge = run.teeter > 0 ? 1 : 0; if (edge !== s.e) { s.e = edge; this.edge.className = 'edge' + (edge ? (run.teeterSide < 0 ? ' l' : ' r') : ''); }
    if (!view) return; this.pops = this.pops.filter((p) => (p.t += dt) < p.life || (p.e.remove(), false)); const a = view.project(view.s, view.camX, run.y + 2.25 + .95 * view.arc.on, this.at); this.words.style.transform = `translate(${Math.round(a.x)}px,${Math.round(clamp(a.y, 90, view.ch * .62))}px)`;
    const g = shade?.ghost, show = g && shade.on && !shade.g.userData.hide; if (g) { if (show) { const q = view.project(shade.o.s, shade.o.x, shade.o.y + 1.9, this.gt ||= {}); this.shade.hidden = !q.seen; if (q.seen) this.shade.style.transform = `translate(${Math.round(q.x)}px,${Math.round(q.y)}px)`; } else this.shade.hidden = true; if (!this.endless) { this.friend.hidden = false; this.friend.style.left = clamp((shade.o?.s || 0) / run.course.length) * 100 + '%'; } } else this.shade.hidden = true;
  }
  ghostName(name) { this.shade.textContent = name; }
  pop(text, points = 0, kind = '') { if (this.pops.length > 2) this.pops.shift().e.remove(); const e = h('div.pop' + (kind ? '.' + kind : ''), {}, h('span', {}, text), points ? h('em', {}, '+' + Math.round(points).toLocaleString('en-US')) : null); this.words.prepend(e); this.pops.push({ e, t: 0, life: kind === 'big' ? 1.7 : 1.15 }); }
  say(id, scheme, values) { const v = t('prompt.' + id), text = typeof v === 'string' ? v : t(`prompt.${id}.${v[scheme] ? scheme : v.keys ? 'keys' : 'touch'}`); let s = text; for (const [k, x] of Object.entries(values || {})) s = s.replaceAll(`{${k}}`, k === 'key' ? `{${x}}` : x); this.hintId = id; this.hint.replaceChildren(...keyed(s)); this.hint.className = 'hint on'; clearTimeout(this.timer); }
  unsay(id) { if (id && this.hintId !== id) return; this.hint.className = 'hint'; this.hintId = null; }
  announce(big, small = '') { this.banner.replaceChildren(h('strong', {}, big), small ? h('span', {}, small) : ''); this.banner.className = 'banner'; void this.banner.offsetWidth; this.banner.className = 'banner on'; }
}
