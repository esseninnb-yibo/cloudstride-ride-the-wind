import { h, icon, keyed } from './dom.js';
import { language, t } from '../data/strings.js';
import { clamp } from '../core/math.js';
import { Sign } from './mirror.js';

const RING = 2 * Math.PI * 25, css = (n) => (n === null ? '' : '#' + n.toString(16).padStart(6, '0'));
/** Hints that ask for a move show it to players in front of a camera: they are far away, and some cannot read yet. */
const SIGNS = { lean: 'sway', fork: 'sway', smoke: 'sway', leap: 'open', glide: 'fly', beat: 'open', fold: 'dive', sail: 'fly', flap: 'flap', dive: 'dive', wind: 'side', lift: 'side', rock: 'sway', duck: 'duck', stay: 'duck' };
/** What you see while running: petals, light, flow and score. Words appear only when they mean something. */
export class Hud {
  constructor(root, { onPause }) {
    this.petals = h('div.petals'); this.feathers = h('div.feathers'); this.score = h('div.score', {}, '0'); this.mult = h('b', {}, '×1'); this.ring = h('div.ring', { html: `<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="25"/><circle class="fill" cx="30" cy="30" r="25" stroke-dasharray="${RING}" stroke-dashoffset="${RING}"/></svg>` }, this.mult); this.arc = this.ring.querySelector('.fill');
    this.seed = h('i.seed'); this.fill = h('i.fill'); this.goal = h('i.goal', {}, icon('lamp')); this.track = h('div.track', {}, this.fill, this.goal, this.seed); this.count = h('b', {}, '0'); this.sides = [0, 1].map((i) => h('div.side' + (i ? '.r' : '.l'))); this.fork = h('div.fork', { 'aria-hidden': 'true' }, ...this.sides); this.friends = []; this.place = h('div.place'); this.words = h('div.words'); this.hint = h('div.hint', { 'aria-live': 'polite' }); this.banner = h('div.banner'); this.names = h('div.shade-names'); this.edge = h('div.edge');
    this.pause = h('button.round', { 'aria-label': 'Pause', onclick: onPause }, icon('pause'));
    this.root = h('div.hud', { hidden: true }, this.edge, h('div.top', {}, h('div.left', {}, this.petals, this.feathers), h('div.mid', {}, this.track, this.place), h('div.right', {}, h('div.tally', {}, this.score), this.ring, this.pause)), this.words, this.names, this.fork, this.banner, this.hint); root.append(this.root); this.show = 0; this.pops = []; this.at = {};
  }
  /** ghosts: the lights that fly along, see shade.js. mine: your own colour when several people take turns. */
  begin(run, { label, best = 0, ghosts = [], mine = null }) {
    this.root.hidden = false; this.root.classList.remove('gone'); this.run = run; this.shown = 0; this.best = best; this.beaten = false; this.state = {}; this.words.replaceChildren(); this.pops = []; this.hint.className = 'hint'; this.hintId = null; this.banner.className = 'banner'; this.petals.replaceChildren(...Array.from({ length: run.maxPetals }, () => h('span.life', {}, icon('nopetal'), icon('petal')))); clearTimeout(this.counting);
    const n = run.course.endless ? 0 : run.course.feathers.length; this.feathers.replaceChildren(...Array.from({ length: n }, () => h('span.life.lost', {}, icon('nofeather'), icon('feather')))); this.endless = !!run.course.endless; this.root.classList.toggle('endless', this.endless); this.place.className = 'place'; this.place.replaceChildren(...(this.endless ? [icon('lamp'), this.count] : [label])); this.choice = null; this.fork.className = 'fork'; this.count.textContent = '0'; this.root.style.setProperty('--mine', css(mine)); this.befriend(ghosts); this.update(run, 0, null);
  }
  /** Everybody who flies along or waits at the next lantern. */
  befriend(ghosts) {
    for (const f of this.friends) { f.dot.remove(); f.name.remove(); }
    this.friends = ghosts.filter((s) => s.ghost).map((s) => { const c = s.ghost.light ? { style: { '--c': css(s.ghost.light) } } : {}, f = { s, at: {}, dot: h('i.friend', { ...c, hidden: this.endless }), name: h('div.shade-name', { ...c, hidden: true }, s.ghost.name || t('someone')) }; this.track.insertBefore(f.dot, this.seed); this.names.append(f.name); return f; });
  }
  /** Somebody else runs on with the same light. */
  back({ mine, ghosts }) { this.root.classList.remove('gone'); this.root.style.setProperty('--mine', css(mine)); this.befriend(ghosts); }
  hide() { this.root.classList.add('gone'); this.hint.className = 'hint'; }
  off() { this.root.hidden = true; }
  /** Taking turns: ahead or behind, in place of the name of the stage. */
  standing(text, first) { if (text === this.place.textContent) return; this.place.textContent = text; this.place.classList.add('duel'); this.place.classList.toggle('first', first); }
  update(run, dt, view) {
    if (this.called && (this.called.t -= dt) < 0) { this.called = null; this.banner.className = 'banner'; } const loud = this.called;       // names step back where a large word stands
    if (this.root.hidden || run !== this.run) return; if (this.sign && this.hintId) this.sign.update(this.clock = (this.clock || 0) + dt);
    const s = this.state; this.shown += (run.score - this.shown) * Math.min(1, dt * 9); if (run.score - this.shown < 1) this.shown = run.score; const n = Math.round(this.shown); if (n !== s.n) { s.n = n; this.score.textContent = n.toLocaleString(language() === 'zh' ? 'zh-CN' : 'en-US'); }
    const m = run.multiplier; if (m !== s.m) { if (m > (s.m || 1)) { this.ring.classList.remove('pulse', 'knock'); void this.ring.offsetWidth; this.ring.classList.add('pulse'); } s.m = m; this.mult.textContent = '×' + m; this.ring.dataset.m = m; }
    const f = run.flow >= .999 ? 1 : (run.flow * 5) % 1, d = Math.round(RING * (1 - (m >= 5 ? 1 : f))); if (d !== s.d) { s.d = d; this.arc.style.strokeDashoffset = d; }
    if (run.petals !== s.p) this.lives(run, s, view); const grown = run.petals < run.maxPetals ? Math.floor(run.regrow / run.petalCost * 12) : 0; if (grown !== s.g) { s.g = grown; this.petals.children[run.petals]?.style.setProperty('--grow', grown ? .22 + grown * .05 : 0); } if (run.feathers.length !== s.f) { const fresh = s.f !== undefined && view && !view.calm; s.f = run.feathers.length; [...this.feathers.children].forEach((e, i) => { const had = !e.classList.contains('lost'), has = run.feathers.includes(i); e.classList.toggle('lost', !has); if (has && !had && fresh) this.bring('feather', e, view); }); }
    if (this.endless) this.onward(run, s, view); const w = ((this.endless ? this.leg(run) : run.progress) * 100).toFixed(1); if (w !== s.w) { s.w = w; this.track.style.setProperty('--p', w + '%'); } const r = Math.round(run.colour * 100); if (r !== s.r) { s.r = r; this.track.style.setProperty('--r', r / 100); }
    const edge = run.teeter > 0 ? 1 : 0; if (edge !== s.e) { s.e = edge; this.edge.className = 'edge' + (edge ? (run.teeterSide < 0 ? ' l' : ' r') : ''); }
    if (!view) return; this.pops = this.pops.filter((p) => (p.t += dt) < p.life || (p.e.remove(), false)); const a = view.project(view.s, view.camX, run.y + 2.25 + .95 * view.arc.on, this.at); a.y = clamp(a.y, 90, view.ch * .62); const wide = Math.max(0, ...this.pops.map((p) => p.w ||= p.e.offsetWidth)) / 2 + 8; a.x = wide * 2 < view.cw ? clamp(a.x, wide, view.cw - wide) : view.cw / 2; this.words.style.transform = `translate(${Math.round(a.x)}px,${Math.round(a.y)}px)`;
    const said = []; for (const f of this.friends) { const { s: g } = f, q = g.on && !g.g.userData.hide && g.clear > .3 && (!g.ghost.light || g.gap > -.5) ? view.project(g.o.s, g.o.x, g.o.y + g.tall, f.at) : null; f.name.hidden = !q?.seen; if (q?.seen) { if (!f.box?.[0]) f.box = [f.name.offsetWidth, f.name.offsetHeight]; const [w, H] = f.box; q.x = clamp(q.x, w / 2 + 6, view.cw - w / 2 - 6); for (let n = 0; n < 2; n++) for (const o of said) if (Math.abs(o.x - q.x) < w && Math.abs(o.y - q.y) < H) q.y = o.y - H; said.push(q); f.name.classList.toggle('dim', (!!loud && q.y > loud.top && q.y - H < loud.end && Math.abs(q.x - view.cw / 2) < (w + loud.w) / 2) || !!this.pops.length && Math.abs(q.x - this.at.x) < w / 2 + H * 6.5 && q.y - H < this.at.y && q.y > this.at.y - H * (this.pops.length * 2.2 + .4)); f.name.style.transform = `translate(${Math.round(q.x)}px,${Math.round(q.y)}px)`; } if (!this.endless) f.dot.style.left = clamp((g.o.s || 0) / run.course.length) * 100 + '%'; }
  }
  /** A petal falls out of its setting, or it comes back from where it was won. */
  lives(run, s, view) {
    const was = s.p ?? run.petals, moves = view && !view.calm; s.p = run.petals; s.g = -1; [...this.petals.children].forEach((e, i) => {
      const gone = i >= run.petals; e.classList.toggle('lost', gone); e.style.setProperty('--grow', 0); if (!moves || (i >= was) === gone) return;
      if (gone) e.lastChild.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(-.5em,.6em) rotate(-32deg)', opacity: 1, offset: .35 }, { transform: 'translate(.7em,4.6em) rotate(64deg)', opacity: 0 }], { duration: 1200, easing: 'ease-in' }); else this.bring('petal', e, view);
    });
  }
  /** What you have won flies from you to the place where it is counted. */
  bring(name, to, view, wait = 0) {
    const a = view.project(view.s, view.camX, this.run.y + 1.5, {}), r = to.getBoundingClientRect(), e = icon(name), size = r.height || 30; e.classList.add('won'); e.style.width = e.style.height = size + 'px'; this.root.append(e); const at = (x, y, k) => `translate(${Math.round(x - size / 2)}px,${Math.round(y - size / 2)}px) scale(${k})`;
    e.animate([{ transform: at(a.x, a.y, .5), opacity: 0 }, { transform: at(a.x, a.y - size * 1.4, 2), opacity: 1, offset: .3, easing: 'cubic-bezier(.6,0,.5,1)' }, { transform: at(r.left + r.width / 2, r.top + r.height / 2, 1), opacity: 1 }], { duration: 640, delay: wait, easing: 'ease-out', fill: 'both' }).onfinish = () => { e.remove(); if (slot) to.animate([{ transform: 'none' }, { transform: 'scale(1.3)' }, { transform: 'none' }], 340); };
    const slot = to.matches('.life'); if (slot) to.lastChild.animate([{ transform: 'scale(0)' }, { transform: 'scale(0)' }], 620);       // its place stays empty until it arrives
  }
  /** How far it is from the last lantern to the next, 0 to 1. Where the wind parts nobody knows yet: that is a third of the way. */
  leg(run) {
    const c = run.course, next = c.lanterns.find((l) => l.worth && !run.passed.has(l)), i = next ? c.lanterns.indexOf(next) : c.lanterns.length, from = c.lanterns[i - 1]?.s || 0, fork = c.forks[i - 1]; if (!fork) return clamp(run.s / next.s); return run.s < fork.s ? clamp((run.s - from) / (fork.s - from)) * .33 : next ? .33 + clamp((run.s - fork.s) / (next.s - fork.s)) * .67 : .33;
  }
  /** The endless way: lanterns, and the two rings as cards that can be read from far away. The one you are flying towards lights up. */
  onward(run, s, view) {
    if (run.lanterns !== s.l) { const won = run.lanterns - (s.l ?? run.lanterns), wait = won > 0 && view && !view.calm ? 620 : 0, n = s.l = run.lanterns, add = () => { this.count.textContent = n; if (!won) return; this.place.classList.remove('lit'); void this.place.offsetWidth; this.place.classList.add('lit'); }; if (won) this.wave(); clearTimeout(this.counting); if (wait) { for (let i = 0; i < won; i++) this.bring(won > 1 ? 'wildlamp' : 'lamp', this.place.firstChild, view, i * 130); this.counting = setTimeout(add, wait); } else add(); } if (run.storm !== s.storm) { s.storm = run.storm; this.root.classList.toggle('storm', run.storm); }
    const f = run.course.fork, near = f && run.phase === 'run' && f.s - run.s < run.v * 3.6; if (near && this.choice !== f) { this.choice = f; for (const i of [0, 1]) { const storm = (i ? 1 : -1) === f.storm, e = this.sides[i]; e.classList.toggle('wild', storm); e.replaceChildren(h('span.what', {}, ...(storm ? [icon('wildlamp'), icon('wildlamp')] : [icon('petal')])), h('strong', {}, t(storm ? 'lamps.storm' : 'lamps.calm')), h('em', {}, t('themes.' + f.themes[storm ? 1 : 0]))); } this.fork.className = 'fork on'; s.at = null; }
    if (near) { const at = run.x < f.x ? 0 : 1; if (at !== s.at) { s.at = at; this.sides.forEach((e, i) => e.classList.toggle('at', i === at)); } } else if (this.choice && (f !== this.choice || run.phase !== 'run')) { this.fork.className = 'fork' + (this.choice.taken === null ? '' : ' taken'); this.choice = null; }
  }
  /** You have bumped into something: the ring takes the blow as long as there is any rhythm in it. */
  knock() { if (!(this.state.m > 1)) return; this.ring.classList.remove('knock'); void this.ring.offsetWidth; this.ring.classList.add('knock'); }
  /** A part of the sky has its colours back: the line that shows your way lights up. */
  wave() { this.track.classList.remove('wave'); void this.track.offsetWidth; this.track.classList.add('wave'); }
  pop(text, points = 0, kind = '') { if (this.pops.length > 2) this.pops.shift().e.remove(); const e = h('div.pop' + (kind ? '.' + kind : ''), {}, h('span', {}, text), points ? h('em', {}, '+' + Math.round(points).toLocaleString('en-US')) : null); this.words.prepend(e); this.pops.push({ e, t: 0, life: kind === 'big' ? 1.7 : 1.15 }); }
  say(id, scheme, values) { const v = t('prompt.' + id), text = typeof v === 'string' ? v : t(`prompt.${id}.${v[scheme] ? scheme : v.keys && scheme !== 'tilt' ? 'keys' : 'touch'}`); let s = text; for (const [k, x] of Object.entries(values || {})) s = s.replaceAll(`{${k}}`, k === 'key' ? `{${x}}` : x); this.hintId = id; const move = scheme === 'body' || scheme === 'hand' ? SIGNS[id] : null; this.sign = move ? new Sign(scheme, move === 'side' ? (values?.key === 'A' ? 'left' : 'right') : move) : null; const words = h('span', {}, ...keyed(s)), r = document.createRange(); this.hint.replaceChildren(...(this.sign ? [this.sign.canvas, words] : [words])); this.hint.className = 'hint on' + (this.sign ? ' shows' : ''); clearTimeout(this.timer); r.selectNodeContents(words); const lines = r.getClientRects(), wide = r.getBoundingClientRect().width; if (wide && lines[lines.length - 1].bottom > lines[0].bottom + lines[0].height / 2) words.style.width = Math.ceil(wide + 6) + 'px'; }       // two lines sit snugly in their frame (6: the margins of the keys)
  unsay(id) { if (id && this.hintId !== id) return; this.hint.className = 'hint'; this.hintId = null; }
  announce(big, small = '') { this.banner.replaceChildren(h('strong', {}, big), small ? h('span', {}, small) : ''); this.banner.className = 'banner'; const b = this.banner.getBoundingClientRect(); this.banner.className = 'banner on'; this.called = { t: 3.4, top: b.top, end: b.bottom, w: Math.max(...[...this.banner.children].map((e) => e.offsetWidth)) }; }
}
