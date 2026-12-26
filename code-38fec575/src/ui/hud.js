import { h, icon, keyed } from './dom.js';
import { language, t } from '../data/strings.js';
import { clamp } from '../core/math.js';
import { Sign } from './mirror.js';

const RING = 2 * Math.PI * 25, css = (n) => (n === null ? '' : '#' + n.toString(16).padStart(6, '0'));
/** Hints that ask for a move show it to players in front of a camera: they are far away, and some cannot read yet. */
const SIGNS = { lean: 'sway', leap: 'open', glide: 'fly', beat: 'open', sail: 'fly', flap: 'flap', dive: 'dive', wind: 'side', lift: 'side', rock: 'sway' };
/** What you see while running: petals, light, flow and score. Words appear only when they mean something. */
export class Hud {
  constructor(root, { onPause }) {
    this.petals = h('div.petals'); this.feathers = h('div.feathers'); this.score = h('div.score', {}, '0'); this.mult = h('b', {}, '×1'); this.ring = h('div.ring', { html: `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="25"/><circle class="fill" cx="30" cy="30" r="25" stroke-dasharray="${RING}" stroke-dashoffset="${RING}"/></svg>` }, this.mult); this.arc = this.ring.querySelector('.fill');
    this.seed = h('i.seed'); this.fill = h('i.fill'); this.track = h('div.track', {}, this.fill, this.seed); this.friends = []; this.place = h('div.place'); this.words = h('div.words'); this.hint = h('div.hint', { 'aria-live': 'polite' }); this.banner = h('div.banner'); this.names = h('div.shade-names'); this.edge = h('div.edge');
    this.pause = h('button.round', { 'aria-label': 'Pause', onclick: onPause }, icon('pause'));
    this.root = h('div.hud', { hidden: true }, this.edge, h('div.top', {}, h('div.left', {}, this.petals, this.feathers), h('div.mid', {}, this.track, this.place), h('div.right', {}, h('div.tally', {}, this.score), this.ring, this.pause)), this.words, this.names, this.banner, this.hint); root.append(this.root); this.show = 0; this.pops = []; this.at = {};
  }
  /** ghosts: the lights that fly along, see shade.js. mine: your own colour when several people take turns. */
  begin(run, { label, best = 0, ghosts = [], mine = null }) {
    this.root.hidden = false; this.root.classList.remove('gone'); this.run = run; this.shown = 0; this.best = best; this.beaten = false; this.state = {}; this.words.replaceChildren(); this.pops = []; this.hint.className = 'hint'; this.hintId = null; this.banner.className = 'banner'; this.petals.replaceChildren(...Array.from({ length: run.maxPetals }, () => icon('petal'))); this.petals.hidden = run.relaxed;
    const n = run.course.endless ? 0 : run.course.feathers.length; this.feathers.replaceChildren(...Array.from({ length: n }, () => icon('feather'))); this.endless = !!run.course.endless; this.track.hidden = this.endless; this.place.textContent = label; this.track.classList.toggle('long', this.endless); this.place.className = 'place'; this.root.style.setProperty('--mine', css(mine)); for (const f of this.friends) { f.dot.remove(); f.name.remove(); }
    this.friends = ghosts.filter((s) => s.ghost).map((s) => { const c = s.ghost.light ? { style: { '--c': css(s.ghost.light) } } : {}, f = { s, at: {}, dot: h('i.friend', { ...c, hidden: this.endless }), name: h('div.shade-name', { ...c, hidden: true }, s.ghost.name || t('someone')) }; this.track.insertBefore(f.dot, this.seed); this.names.append(f.name); return f; }); this.update(run, 0, null);
  }
  hide() { this.root.classList.add('gone'); this.hint.className = 'hint'; }
  off() { this.root.hidden = true; }
  /** Taking turns: ahead or behind, in place of the name of the stage. */
  standing(text, first) { if (text === this.place.textContent) return; this.place.textContent = text; this.place.classList.add('duel'); this.place.classList.toggle('first', first); }
  update(run, dt, view) {
    if (this.root.hidden || run !== this.run) return; if (this.sign && this.hintId) this.sign.update(this.clock = (this.clock || 0) + dt);
    const s = this.state; this.shown += (run.score - this.shown) * Math.min(1, dt * 9); if (run.score - this.shown < 1) this.shown = run.score; const n = Math.round(this.shown); if (n !== s.n) { s.n = n; this.score.textContent = n.toLocaleString(language() === 'zh' ? 'zh-CN' : 'en-US'); }
    const m = run.multiplier; if (m !== s.m) { if (m > (s.m || 1)) { this.ring.classList.remove('pulse'); void this.ring.offsetWidth; this.ring.classList.add('pulse'); } s.m = m; this.mult.textContent = '×' + m; this.ring.dataset.m = m; }
    const f = run.flow >= .999 ? 1 : (run.flow * 5) % 1, d = Math.round(RING * (1 - (m >= 5 ? 1 : f))); if (d !== s.d) { s.d = d; this.arc.style.strokeDashoffset = d; }
    if (run.petals !== s.p) { s.p = run.petals; [...this.petals.children].forEach((e, i) => e.classList.toggle('lost', i >= run.petals)); } if (run.feathers.length !== s.f) { s.f = run.feathers.length; const have = new Set(run.feathers); [...this.feathers.children].forEach((e, i) => e.classList.toggle('have', have.has(i))); }
    if (this.endless) { const k = Math.floor(run.s); if (k !== s.k) { s.k = k; this.place.textContent = t('metres', { n: k.toLocaleString('en-US') }); } } else { const w = (run.progress * 100).toFixed(1); if (w !== s.w) { s.w = w; this.track.style.setProperty('--p', w + '%'); } const r = Math.round(run.restored * 100); if (r !== s.r) { s.r = r; this.track.style.setProperty('--r', r / 100); } }
    const edge = run.teeter > 0 ? 1 : 0; if (edge !== s.e) { s.e = edge; this.edge.className = 'edge' + (edge ? (run.teeterSide < 0 ? ' l' : ' r') : ''); }
    if (!view) return; this.pops = this.pops.filter((p) => (p.t += dt) < p.life || (p.e.remove(), false)); const a = view.project(view.s, view.camX, run.y + 2.25 + .95 * view.arc.on, this.at); a.y = clamp(a.y, 90, view.ch * .62); this.words.style.transform = `translate(${Math.round(a.x)}px,${Math.round(a.y)}px)`;
    const said = []; for (const f of this.friends) { const { s: g } = f, q = g.on && !g.g.userData.hide && g.clear > .3 && (!g.ghost.light || g.gap > -.5) ? view.project(g.o.s, g.o.x, g.o.y + g.tall, f.at) : null; f.name.hidden = !q?.seen; if (q?.seen) { if (!f.box?.[0]) f.box = [f.name.offsetWidth, f.name.offsetHeight]; const [w, H] = f.box; q.x = clamp(q.x, w / 2 + 6, view.cw - w / 2 - 6); for (let n = 0; n < 2; n++) for (const o of said) if (Math.abs(o.x - q.x) < w && Math.abs(o.y - q.y) < H) q.y = o.y - H; said.push(q); f.name.classList.toggle('dim', !!this.pops.length && Math.abs(q.x - this.at.x) < w / 2 + H * 6.5 && q.y - H < this.at.y && q.y > this.at.y - H * (this.pops.length * 2.2 + .4)); f.name.style.transform = `translate(${Math.round(q.x)}px,${Math.round(q.y)}px)`; } if (!this.endless) f.dot.style.left = clamp((g.o.s || 0) / run.course.length) * 100 + '%'; }
  }
  pop(text, points = 0, kind = '') { if (this.pops.length > 2) this.pops.shift().e.remove(); const e = h('div.pop' + (kind ? '.' + kind : ''), {}, h('span', {}, text), points ? h('em', {}, '+' + Math.round(points).toLocaleString('en-US')) : null); this.words.prepend(e); this.pops.push({ e, t: 0, life: kind === 'big' ? 1.7 : 1.15 }); }
  say(id, scheme, values) { const v = t('prompt.' + id), text = typeof v === 'string' ? v : t(`prompt.${id}.${v[scheme] ? scheme : v.keys && scheme !== 'tilt' ? 'keys' : 'touch'}`); let s = text; for (const [k, x] of Object.entries(values || {})) s = s.replaceAll(`{${k}}`, k === 'key' ? `{${x}}` : x); this.hintId = id; const move = scheme === 'body' || scheme === 'hand' ? SIGNS[id] : null; this.sign = move ? new Sign(scheme, move === 'side' ? (values?.key === 'A' ? 'left' : 'right') : move) : null; const words = h('span', {}, ...keyed(s)), r = document.createRange(); this.hint.replaceChildren(...(this.sign ? [this.sign.canvas, words] : [words])); this.hint.className = 'hint on' + (this.sign ? ' shows' : ''); clearTimeout(this.timer); r.selectNodeContents(words); const lines = r.getClientRects(), wide = r.getBoundingClientRect().width; if (wide && lines[lines.length - 1].bottom > lines[0].bottom + lines[0].height / 2) words.style.width = Math.ceil(wide + 6) + 'px'; }       // two lines sit snugly in their frame (6: the margins of the keys)
  unsay(id) { if (id && this.hintId !== id) return; this.hint.className = 'hint'; this.hintId = null; }
  announce(big, small = '') { this.banner.replaceChildren(h('strong', {}, big), small ? h('span', {}, small) : ''); this.banner.className = 'banner'; void this.banner.offsetWidth; this.banner.className = 'banner on'; }
}
