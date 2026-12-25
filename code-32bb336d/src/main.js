import { View } from './render/view.js';
import { Run } from './core/sim.js';
import { SKYWAY_COUNT, skyway, WORLDS } from './data/worlds.js';
import { dailySeed, dayKey, Windway } from './data/windway.js';
import { CLOAKS } from './data/cloaks.js';
import { language, setLanguage, STRINGS, t } from './data/strings.js';
import { browserStorage, Save } from './game/save.js';
import { challengeLink, Ghost, readChallenge, Recorder } from './game/ghost.js';
import { Input } from './game/input.js';
import { Camera } from './camera/camera.js';
import { Audio } from './audio/audio.js';
import { Hud } from './ui/hud.js';
import { Mirror } from './ui/mirror.js';
import { endingOf, lineOf, placeName, Screens } from './ui/screens.js';
import { postcard } from './ui/postcard.js';
import { approach, clamp, ease } from './core/math.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
class Game {
  constructor() {
    this.canvas = document.getElementById('stage'); this.ui = document.getElementById('ui'); this.save = new Save(browserStorage()); const s = this.save.data.settings; this.camera = new Camera(); this.camera.kind = s.eyes; this.camera.device = s.lens || null; this.practised = {}; this.missing = 0; this.wave = { on: null, held: 0, ready: false }; setLanguage(s.lang || (/^zh/i.test(navigator.language) ? 'zh' : 'en')); this.day = dayKey(); this.state = 'boot'; this.muted = false; this.paused = false; this.hitch = 0; this.token = 0; this.last = performance.now();
    this.audio = new Audio(s); this.input = new Input(this.canvas); this.hud = new Hud(this.ui, { onPause: () => this.pauseScreen() }); this.screens = new Screens(this.ui, this); this.mirror = new Mirror(this.ui, () => this.cameraPage()); this.still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    this.input.onScheme = () => { document.body.dataset.scheme = this.input.scheme; if (this.prompted) this.prompt(this.prompted, this.promptValues); }; document.body.dataset.scheme = this.input.scheme; this.input.onAction = (code, e) => this.key(code, e);
    this.camera.onChange = () => { this.input.watch(this.camera.on ? this.camera : null); if (!this.camera.on && this.state === 'run' && !this.paused && this.camera.problem) this.pauseScreen(this.screens.trouble()); };
    for (const n of ['pointerdown', 'keydown', 'touchend']) addEventListener(n, () => { this.audio.unlock(); try { window.focus(); } catch { /* embedded */ } }, { passive: true }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.state === 'run' && !this.paused && this.run.phase !== 'over') this.pauseScreen(); this.audio.hold(true); } else this.audio.hold(this.paused); });
    this.challenge = readChallenge(location.hash); addEventListener('hashchange', () => { const c = readChallenge(location.hash); if (c) { this.challenge = c; this.title(); } });
  }
  get calm() { const c = this.save.data.settings.calm; return c === null ? this.still : c; }
  async boot() {
    try { this.makeView(); } catch (e) { console.error(e); document.getElementById('boot').textContent = t('noGl'); return; }
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lostContext = true; if (this.state === 'run' && !this.paused) this.pauseScreen(); }); this.canvas.addEventListener('webglcontextrestored', () => location.reload());
    requestAnimationFrame((now) => { this.last = now; this.frame(now); }); await this.title(true); document.getElementById('boot').classList.add('gone'); setTimeout(() => document.getElementById('boot')?.remove(), 900);
  }
  makeView() { const s = this.save.data.settings; this.view = new View(this.canvas, { quality: s.quality, calm: this.calm }); this.view.veil = 1; }

  // --- pages ---------------------------------------------------------------------
  async title(first = false) {
    const token = ++this.token, c = this.challenge, id = c && c.kind === 's' ? c.id : c ? c.id % 6 : this.save.nextSkyway, world = c && c.kind === 'w' ? null : id; this.leaveRun(); this.state = 'title'; this.audio.scene('title', id); this.screens.title({ challenge: c });
    const course = world === null ? new Windway(c.id) : skyway(id); await this.stage(course, token, { seed: 11 + id, instant: first }); if (token !== this.token) return; this.view.heroGoal = 1; if (first) this.view.hero = 1; this.view.drain = 1;
  }
  leaveRun() { this.paused = false; this.input.stop(); this.hud.off(); this.prompted = null; this.audio.hold(false); if (this.view) { this.view.whale.distant = false; this.view.showing = null; this.view.shade.set(null); this.view.orbitGoal = 0; } }
  /** Practise with the camera: from the title, or in the middle of a run. */
  cameraPage(from = this.state === 'run' ? 'pause' : 'title') { if (from === 'pause') { if (this.run.phase === 'over') return; this.halt(); } else if (this.state !== 'title') return void this.title().then(() => this.cameraPage('title')); this.screens.camera(from); }
  depart(from) { if (from === 'pause') this.resume(); else if (this.challenge) this.accept(this.challenge); else this.play('s', this.save.nextSkyway); }
  map() { this.state = 'title'; this.view.gather(); this.screens.map(); } credits() { this.screens.credits(); } settings(from) { this.screens.settings(from); }
  /** Bring a course on stage behind a short veil of light. */
  async stage(course, token, { seed = 1, instant = false } = {}) {
    const same = this.view.course === course && this.view.route.seed === seed % 997 && this.view.traveler?.config.id === this.save.data.traveler && !course.endless; if (!same) { if (!instant) { this.view.veilGoal = 1; await wait(320); if (token !== this.token) return; } this.run = new Run(course, { traveler: this.save.data.traveler }); this.run.v = 0; this.view.hero = this.view.heroGoal; await this.view.load(course, { seed, traveler: this.save.data.traveler, cloak: this.save.data.cloak }); if (token !== this.token) return; await this.warm(token); }
    else { this.run = new Run(course, { traveler: this.save.data.traveler }); this.run.v = 0; this.view.restart(); } this.view.veilGoal = 0;
  }
  /** Let shaders compile and pictures upload while the veil is still closed. */
  async warm(token) { for (let i = 0; i < 3 && token === this.token; i++) await new Promise((r) => requestAnimationFrame(r)); }

  // --- runs ------------------------------------------------------------------------
  accept(c) { this.play(c.kind, c.id, c); }
  again() { this.play(this.kind, this.id, this.rival, true); }
  async play(kind, id = null, rival = null, repeat = false) {
    const token = ++this.token, d = this.save.data, first = !d.seen.prologue && !rival; this.kind = kind; this.id = kind === 'w' ? id ?? dailySeed(this.day) : id; this.rival = rival; this.daily = kind === 'w' && this.id === dailySeed(this.day); this.paused = false; this.screens.clear(); this.input.start(); this.state = 'intro'; this.leaving = false; this.hud.off(); this.audio.hold(false); this.view.whale.distant = false;
    const world = kind === 's' ? id : this.id % 6; if (kind === 's' && rival) this.challenge = null; if (kind === 'w' && rival) this.challenge = null; this.audio.scene('run', world); const course = kind === 'w' ? new Windway(this.id) : skyway(id); await this.stage(course, token, { seed: kind === 'w' ? this.id : 11 + id }); if (token !== this.token) return;
    if (first) { await this.prologue(token); if (token !== this.token) return; d.seen.prologue = true; this.save.store(); }
    const lessons = kind === 's' && id === 0 && !d.seen.lessons ? {} : null; this.view.drain = null; this.run = new Run(course, { traveler: d.traveler, relaxed: d.settings.gentle, lessons }); this.recorder = new Recorder(); const path = rival?.ghost || (kind === 's' ? d.skyways[id].ghost && new Ghost(d.skyways[id].ghost, t('best'), d.skyways[id].score) : this.daily && d.windway.day === this.day && d.windway.dayGhost ? new Ghost(d.windway.dayGhost, t('best'), d.windway.dayScore) : null);
    this.ghost = path || null; this.view.shade.set(this.ghost); if (this.ghost) this.hud.ghostName(this.ghost.name || t('someone')); this.passedGhost = false; this.view.restart(); this.view.heroGoal = 0; if (repeat) this.view.hero = 0; const best = kind === 's' ? d.skyways[id].score : this.daily && d.windway.day === this.day ? d.windway.dayScore : 0; this.hud.begin(this.run, { label: kind === 's' ? placeName(id) : '', best }); if (kind === 's') this.hud.announce(placeName(id), lineOf(id)); else this.hud.announce(t('windway'), this.daily ? this.day : ''); this.state = 'run'; this.steady(); this.audio.begin(this.run);
  }
  /** The whale takes the colours. Six quiet seconds, or one key. */
  prologue(token) {
    return new Promise((done) => { const v = this.view, w = STRINGS.prologue[language() === 'zh' ? 1 : 0]; this.state = 'story'; v.heroGoal = 0; let t0 = 0, over = false; const end = () => { if (over) return; over = true; this.scene = null; v.whale.distant = false; v.drain = null; v.colour = .08; this.screens.any = null; this.screens.clear(); done(); }; this.screens.story(w, () => { if (t0 > .8) end(); }, this.input.scheme === 'touch'); this.audio.whale('rise');
      let gulp = false; this.scene = (dt) => { if (token !== this.token) return end(); t0 += dt; const rise = ease(t0, .2, 2), close = ease(t0, 4.0, 4.5), sink = ease(t0, 5.3, 6.9); v.whale.far(v, { rise, close, sink, x: 7 }); v.drain = 1 - .94 * ease(t0, 1.5, 4.1); if (t0 > 1.3 && t0 < 3.9 && !this.calm) v.breath(true, Math.random() < .8 ? 2 : 3, PALETTE[v.world]); if (t0 > 4.2 && !gulp) { gulp = true; v.shake(.5); this.audio.whale('gulp'); } if (t0 > 7) end(); }; });
  }
  /** The whale gives everything back: six worlds bloom again, one after the other, and the last is home. */
  finale() {
    const token = ++this.token, v = this.view, w = STRINGS.finale[language() === 'zh' ? 1 : 0], order = [0, 1, 2, 3, 4, 5, 0]; this.state = 'story'; this.hud.off(); v.orbitGoal = 0; let t0 = 0, n = 0; const leave = () => { v.whale.distant = false; v.showing = null; }, end = () => { if (t0 < 2) return; this.scene = null; leave(); this.save.data.seen.finale = true; this.save.store(); this.title(); };
    this.screens.story(w, end, this.input.scheme === 'touch', 6.4); this.audio.scene('finale', 0); this.audio.whale('release');
    this.scene = (dt) => { if (token !== this.token) { this.scene = null; leave(); return; } t0 += dt; v.drain = 1; const open = ease(t0, 1.8, 2.6) * (1 - ease(t0, 15.4, 16.2)); v.whale.far(v, { rise: ease(t0, 0, 1.8), close: 1 - open, sink: ease(t0, 16.6, 19.4), x: 15 }); if (open > .7 && !this.calm) v.breath(false, 2, PALETTE[v.world]); if (n < order.length && t0 > 2.6 + n * 1.95) { v.showing = order[n]; this.audio.chime(n % 6); n++; } if (t0 > 23) end(); };
  }
  prompt(id, values) { this.prompted = id; this.promptValues = values; this.hud.say(id, this.input.scheme, values); }
  unprompt(id) { if (id && this.prompted !== id) return; this.prompted = null; this.hud.unsay(id); }

  event(e) {
    const r = this.run, h = this.hud; this.view.event(e, r); this.audio.event(e, r);
    switch (e.type) {
      case 'prompt': { const dir = r.course.winds.find((w) => w.b > r.s)?.dir || 1; this.prompt(e.id, { from: dir > 0 ? t('left') : t('right'), key: dir > 0 ? 'A' : 'D' }); this.promptUntil = r.time + (e.id === 'wind' || e.id === 'wind2' ? 6.5 : 4.2); break; }
      case 'perfect': h.pop(t('pop.perfect'), e.points); break; case 'close': h.pop(t('pop.close'), e.points); break; case 'gate': h.pop(t('pop.gate'), e.points); break; case 'save': h.pop(t('pop.save'), e.points); break;
      case 'surge': h.pop(t('pop.surge'), e.points + e.ride, 'big'); this.buzz(20); break; case 'feather': h.pop(t('pop.feather'), e.points, 'big'); this.buzz(30); break; case 'petal': h.pop(t('pop.petal')); break; case 'mult': if (e.value >= 3) h.pop(t('pop.mult', { n: e.value }), 0, 'flow'); break;
      case 'bump': this.hitch = this.calm ? 0 : .06; this.buzz(60); break; case 'land': this.input.landed(); if (!e.perfect && e.speed > 5) this.buzz(12); break; case 'fall': this.buzz([30, 40, 80]); break;
      case 'mark': if (e.id.startsWith('sky:')) h.announce(placeName(+e.id.slice(4)), t('metres', { n: Math.round(r.s) })); break;
      case 'finish': h.pop(t('pop.finish'), e.points, 'big'); this.unprompt(); this.view.orbitGoal = this.calm ? 0 : .32; setTimeout(() => { if (this.run === r) h.hide(); }, 1500); break; case 'over': this.finished(r); break;
    }
  }
  buzz(p) { try { if (this.input.scheme === 'touch') navigator.vibrate?.(p); else if (this.input.scheme === 'pad') { const g = [...navigator.getGamepads()].find(Boolean); g?.vibrationActuator?.playEffect('dual-rumble', { duration: Array.isArray(p) ? 160 : p * 2, strongMagnitude: .5, weakMagnitude: .6 }); } } catch { /* no motor */ } }
  finished(run) {
    const r = run.result, token = this.token, path = this.recorder.text(), before = this.save.feathers; this.lastPath = path; this.input.stop(); this.hud.hide(); this.unprompt(); this.state = 'result'; if (run.lessons && r.won) { this.save.data.seen.lessons = true; }
    const news = this.kind === 's' ? this.save.record(this.id, r, path) : this.save.recordWindway(this.daily ? this.day : null, r, path), now = this.save.feathers, unlocked = CLOAKS.findIndex((c) => c.need > before && c.need <= now); this.audio.result(r, news.best);
    setTimeout(() => { if (token === this.token) this.screens.result({ run, r, kind: this.kind, id: this.id, news, fresh: unlocked > 0 ? t('cloakNew', { n: CLOAKS[unlocked].need }) : null, ending: this.kind === 's' ? endingOf(this.id) : '' }); }, r.won ? 150 : 350);
  }
  shareData(r, kind, id) { const where = kind === 'w' ? t('windway') : placeName(id), score = r.score.toLocaleString('en-US'); return { text: t('shareText', { score, where }), link: (name) => challengeLink(location.href, { kind, id, traveler: r.traveler, score: r.score, name, path: this.lastPath }) }; }
  async postcard(r, kind, id) { const ok = await postcard(this.view, this.run, { place: kind === 'w' ? t('windway') : placeName(id), score: r.score, stars: r.stars, distance: kind === 'w' ? r.distance : 0, title: t('title') }); if (!ok) this.screens.toast(':('); }

  // --- controls outside the run ------------------------------------------------------
  halt() { this.paused = true; this.input.stop(); this.audio.hold(true); }
  pauseScreen(lost = false) { if (this.state !== 'run' || this.run.phase === 'over') return; this.halt(); this.screens.pause(lost); }
  /** Arms that are open because they pressed a button are not a leap yet. */
  steady() { if (this.input.watched && this.camera.reader.held) this.run.leapHeld = true; }
  resume() { if (this.lostContext) return location.reload(); this.paused = false; this.screens.clear(); this.input.start(); this.steady(); this.audio.hold(false); this.last = performance.now(); }
  key(code, e) {
    if (code === 'KeyM') return this.mute(!this.muted); const s = this.screens; if (s.any && this.state === 'story') { e?.preventDefault(); return s.any(); } if (this.state === 'run' && !this.paused) { if (code === 'Escape' || code === 'KeyP') this.pauseScreen(); else if (code === 'KeyR' && this.run.phase !== 'over' && this.run.time > .6) this.again(); return; }
    if (code === 'Escape' && s.back) { s.back(); return; } if (code === 'KeyR' && this.state === 'result' && s.name === 'result') return this.again(); if ((code === 'Enter' || code === 'Space') && s.primary && !(document.activeElement instanceof HTMLButtonElement && s.root.contains(document.activeElement)) && !(document.activeElement instanceof HTMLInputElement)) { e?.preventDefault(); s.primary.click(); }
  }
  /** Far from the keys, open arms press the main button of a page. Close them first, then hold them open. */
  beckon(dt) {
    const w = this.wave, s = this.screens, r = this.camera.reader, b = this.camera.on && s.name && s.primary && !s.primary.disabled && (s.name !== 'camera' || s.practice.done) ? s.primary : null;
    if (b !== w.on) { w.on?.style.removeProperty('--hold'); w.on = b; w.held = 0; w.ready = false; } if (!b) return; if (!r.seen) { w.ready = false; w.held = 0; } else if (!r.wide) w.ready = true;
    w.held = clamp(w.held + (w.ready && r.wide ? dt / 1.2 : -dt * 3)); b.style.setProperty('--hold', w.held.toFixed(3)); if (w.held < 1) return; w.on = null; b.style.removeProperty('--hold'); this.audio.chime(2); b.click();
  }
  mute(on) { this.muted = on; this.audio.mute(on); }
  language(id) { setLanguage(id); this.save.data.settings.lang = id; this.save.store(); this.screens.title({ challenge: this.challenge }); }
  setting(key, value) { const s = this.save.data.settings; s[key] = value; this.save.store(); if (key === 'music' || key === 'sound') this.audio.volume(s.music, s.sound); if (key === 'calm') this.view.calm = value; if (key === 'quality') this.view.setQuality(value); if (key === 'tilt') this.input.enableTilt(value); if (key === 'eyes') this.camera.kind = value; }
  chooseTraveler(id) { this.save.data.traveler = id; this.save.store(); this.dress(); } chooseCloak(i) { this.save.data.cloak = i; this.save.store(); this.dress(); }
  dress() { this.view.setTraveler(this.save.data.traveler, this.save.data.cloak); if (this.run) this.run = Object.assign(new Run(this.run.course, { traveler: this.save.data.traveler }), { v: 0 }); }

  frame(now) {
    requestAnimationFrame((n) => this.frame(n)); const from = performance.now(), ms = now - this.last; this.last = now; const dt = clamp(ms / 1000, 0, .05); if (!this.run || !this.view.course || this.lostContext) return; const running = this.state === 'run' && !this.paused; this.camera.tick(now); this.beckon(dt);
    if (running) { this.view.watch(ms, this.work); const input = this.input.read(dt); this.run.patience = this.input.watched ? .2 : 0; this.missing = this.input.watched && !this.camera.reader.seen ? this.missing + dt : 0; if (this.missing > 1.3) { this.missing = 0; this.pauseScreen(true); } if (this.hitch > 0) this.hitch -= dt; else { this.run.tick(dt, input); this.recorder.watch(this.run); } for (const e of this.run.drain()) this.event(e); this.coach(); this.race(); }
    else if (this.state === 'result' && this.run.phase === 'over') { /* the beacon keeps shining */ }
    const you = this.screens.watch(now / 1000, dt); if (you && this.state === 'title') this.run.lean = approach(this.run.lean, you.lean * .34, 12, dt);
    if (!this.paused) { this.scene?.(dt); this.view.update(dt, this.run, { you, still: this.state === 'title' || this.state === 'intro' || this.state === 'story' }); this.hud.update(this.run, dt, this.view, this.view.shade); } this.mirror.update(this.camera, this.screens.name !== 'camera' && this.state !== 'story', now / 1000, this.screens.name === 'title'); this.audio.update(dt, this.run, this.view); this.work = performance.now() - from;
  }
  coach() {
    const r = this.run, L = r.lessons, p = this.prompted; if (!p) return; if (r.lesson && p !== r.lesson && L) this.prompt(r.lesson); const waiting = L && ((p === 'leap' && !L.leap) || (p === 'glide' && !L.glide)); if (!waiting && r.time > this.promptUntil) this.unprompt(); else if (L && ((p === 'lean' && L.lean && r.time > 3.2) || (p === 'glide' && L.glide) || (p === 'leap' && L.leap && !r.grounded))) this.unprompt(p);
  }
  race() { const g = this.view.shade; if (!this.ghost || this.passedGhost || !this.rival || !this.run.course.endless || this.run.s < this.ghost.points.at(-1).s) return; this.passedGhost = true; this.hud.pop(t('pop.ghost', { name: this.ghost.name || t('someone') }), 0, 'big'); void g; }
}
const PALETTE = [[0xffd27a, 0x8fd6ff, 0xffa9c0, 0x9adf8a], [0x9be07a, 0x7fc4ff, 0xffe27a, 0xffffff], [0xffdf9a, 0x7fe0d0, 0xa9d06a, 0xffffff], [0x7fffd0, 0x4fb0ff, 0xb9ff9a, 0xffd27a], [0xff9a5a, 0xff6a7a, 0xffd27a, 0xb07aff], [0x9ab4ff, 0xd0a0ff, 0x9affff, 0xffffff]];
const game = new Game(); window.cloudstride = game; game.boot(); void SKYWAY_COUNT; void WORLDS;
