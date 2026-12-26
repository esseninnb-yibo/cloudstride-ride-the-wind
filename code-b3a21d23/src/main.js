import { View } from './render/view.js';
import { helping, Run } from './core/sim.js';
import { skyway } from './data/worlds.js';
import { flight } from './data/flights.js';
import { ROUND_COUNT, roundCourse } from './data/rounds.js';
import { dailySeed, dayKey, Windway } from './data/windway.js';
import { CLOAKS, TEAM } from './data/cloaks.js';
import { language, setLanguage, STRINGS, t } from './data/strings.js';
import { browserStorage, Save } from './game/save.js';
import { challengeLink, Ghost, readChallenge, Recorder } from './game/ghost.js';
import { Party } from './game/party.js';
import { Talk } from './game/talk.js';
import { Input } from './game/input.js';
import { Awake } from './game/awake.js';
import { Camera } from './camera/camera.js';
import { Audio } from './audio/audio.js';
import { Hud } from './ui/hud.js';
import { Mirror } from './ui/mirror.js';
import { Speech } from './ui/speech.js';
import { endingOf, lineOf, nameOf, num, placeName, playerName, Screens } from './ui/screens.js';
import { postcard } from './ui/postcard.js';
import { capture } from './ui/stars.js';
import { approach, clamp, ease } from './core/math.js';

const POSE = 3;       // seconds from the beacon to the moment when the sky keeps your pose
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
class Game {
  constructor() {
    this.canvas = document.getElementById('stage'); this.ui = document.getElementById('ui'); this.save = new Save(browserStorage()); const s = this.save.data.settings; this.camera = new Camera(); this.camera.kind = s.eyes; this.camera.device = s.lens || null; this.practised = { body: this.save.data.seen.body, hand: this.save.data.seen.hand }; this.missing = 0; this.wave = { on: null, held: 0, ready: false }; setLanguage(s.lang || (/^zh/i.test(navigator.language) ? 'zh' : 'en')); this.day = dayKey(); this.state = 'boot'; this.muted = false; this.paused = false; this.hitch = 0; this.token = 0; this.last = performance.now();
    this.audio = new Audio(s); this.input = new Input(this.canvas); this.awake = new Awake(); this.hud = new Hud(this.ui, { onPause: () => this.pauseScreen() }); this.screens = new Screens(this.ui, this); this.mirror = new Mirror(this.ui, () => this.cameraPage()); this.talk = new Talk(this.audio.voice, new Speech(this.ui)); this.still = matchMedia('(prefers-reduced-motion:reduce)').matches;
    this.party = null; this.crew = 2; this.posing = this.pose = null; this.camera.onFound = () => { if (this.state === 'title' && this.screens.name === 'title') this.screens.title({ challenge: this.challenge }); };
    this.input.onScheme = () => { document.body.dataset.scheme = this.input.scheme; if (this.prompted) this.prompt(this.prompted, this.promptValues); }; document.body.dataset.scheme = this.input.scheme; this.input.onAction = (code, e) => this.key(code, e);
    this.camera.onChange = (status) => { this.ui.classList.toggle('far', this.camera.on && this.camera.kind === 'body'); this.input.watch(this.camera.on ? this.camera : null); this.view?.share(this.camera.on); if (!this.camera.on && this.camera.problem && this.state === 'run' && (!this.paused || this.screens.name === 'pause')) this.pauseScreen(this.screens.trouble()); else if (['on', 'off', 'failed'].includes(status)) this.screens.suit(); };
    for (const n of ['pointerdown', 'keydown', 'touchend']) addEventListener(n, () => { this.audio.unlock(); try { window.focus(); } catch { /* embedded */ } }, { passive: true }); document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.state === 'run' && !this.paused && this.run.phase !== 'over') this.pauseScreen(this.dozed && t('dozed')); this.talk.hush(); this.audio.hold(true); } else this.audio.hold(this.paused); });
    this.challenge = readChallenge(location.hash); addEventListener('hashchange', () => { const c = readChallenge(location.hash); if (c) { this.challenge = c; this.title(); } });
  }
  get calm() { const c = this.save.data.settings.calm; return c === null ? this.still : c; }
  async boot() {
    try { this.makeView(); } catch (e) { console.error(e); document.getElementById('boot').textContent = t('noGl'); return; }
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lostContext = true; if (this.state === 'run' && !this.paused) this.pauseScreen(); }); this.canvas.addEventListener('webglcontextrestored', () => { this.lostContext = false; });       // a phone that was locked may have forgotten all pictures; three.js sends them again, and the ride goes on
    requestAnimationFrame((now) => { this.last = this.beat = now; this.frame(now); }); await this.title(true); document.getElementById('boot').classList.add('gone'); setTimeout(() => document.getElementById('boot')?.remove(), 900); await this.rehearse(); if (!this.save.data.seen.prologue) { this.audio.whale('soon'); this.audio.voice.need('narrator/prologue', 'narrator/homeward'); } this.view.prepare(this.run, () => this.state !== 'run');
  }
  makeView() { const s = this.save.data.settings; this.view = new View(this.canvas, { quality: s.quality, calm: this.calm }); this.view.veil = 1; }

  // --- pages ---------------------------------------------------------------------
  /** A browser needs a fifth of a second to paint the score line for the first time. It does so as soon as the title is there, too faint to be seen, and not in your first step. */
  async rehearse() { const h = this.hud, e = h.root; if (this.state !== 'title') return; e.inert = true; e.style.opacity = .004; h.begin(this.run, { label: t('places.0') }); h.announce(t('places.0'), t('homeward')); await wait(200); if (this.state === 'title') h.off(); e.style.opacity = ''; e.inert = false; }
  async title(first = false) {
    const token = ++this.token, c = this.challenge, id = c ? c.id % 6 : this.save.next.id, world = c && c.kind === 'w' ? null : id; this.party = null; this.leaveRun(); this.state = 'title'; this.audio.scene('title', id); this.screens.title({ challenge: c });
    const course = world === null ? new Windway(c.id) : c?.kind === 'f' ? flight(id) : skyway(id); await this.stage(course, token, { seed: 11 + id, instant: first }); if (token !== this.token) return; this.view.heroGoal = 1; if (first) this.view.hero = 1; this.view.drain = 1;
  }
  leaveRun() { this.talk.hush(); this.forgetPose(); this.paused = false; this.input.stop(); this.hud.off(); this.prompted = null; this.audio.hold(false); if (this.view) { this.view.whale.leave(); this.view.showing = null; this.view.shade.set(null); this.view.orbitGoal = 0; } }
  /** Practise with the camera: from the title, or in the middle of a run. */
  cameraPage(from = this.state === 'run' ? 'pause' : ['count', 'turn'].includes(this.screens.name) ? this.screens.name : 'title') { if (from === 'pause') { if (this.run.phase === 'over') return; this.halt(); } else if (this.state !== 'title') return void this.title().then(() => this.cameraPage('title')); this.screens.camera(from); }
  /** All moves have been done once: from now on the practice page only looks whether you stand well. */
  learned(kind) { this.practised[kind] = this.save.data.seen[kind] = true; this.save.store(); }
  /** Where the camera page was opened from. */
  backTo(from) { ({ pause: () => this.pauseScreen(), count: () => this.together(), turn: () => this.screens.turn(true) }[from] || (() => this.title()))(); }
  depart(from) { if (from === 'pause') this.resume(); else if (from !== 'title') this.backTo(from); else if (this.challenge) this.accept(this.challenge); else { const n = this.save.next; this.play(n.kind, n.id); } }
  map() { this.state = 'title'; this.view.gather(); this.screens.map(); } credits() { this.screens.credits(); } settings(from) { this.screens.settings(from); }
  /** Who stands on the path: your own traveler, or in a round of turns the one who flies next, and at the end the one who has won, as soon as everybody has heard it. */
  get look() { const p = this.party; return p ? TEAM[p.now ?? (p.called ? p.ranking[0] : p.rides.at(-1)).who] : this.save.data; }
  /** Bring a course on stage behind a short veil of light. */
  async stage(course, token, { seed = 1, instant = false, veil = false } = {}) {
    const { traveler, cloak } = this.look, v = this.view, same = v.course === course && v.route.seed === seed % 997 && (this.party || v.traveler?.config.id === traveler) && !course.endless, fresh = () => { this.run = new Run(course, { traveler }); this.run.v = 0; }; if ((!same || veil) && !instant) { v.veilGoal = 1; await wait(320); if (token !== this.token) return; }
    if (!same) { fresh(); v.hero = v.heroGoal; await v.load(course, { seed, traveler, cloak }); if (token !== this.token) return; await this.warm(token); } else { if (this.party) await v.setTraveler(traveler, cloak); if (token !== this.token) return; fresh(); v.restart(); } v.veilGoal = 0;
  }
  /** Let shaders compile and pictures upload while the veil is still closed. */
  async warm(token) { for (let i = 0; i < 3 && token === this.token; i++) await new Promise((r) => requestAnimationFrame(r)); }

  // --- runs ------------------------------------------------------------------------
  accept(c) { this.play(c.kind, c.id, c); }
  again() { if (this.kind === 'p') this.fly(true); else this.play(this.kind, this.id, this.rival, true); }
  play(kind, id = null, rival = null, repeat = false) {
    const d = this.save.data, w = kind === 'w'; this.party = null; this.kind = kind; this.id = w ? id ?? dailySeed(this.day) : id; this.rival = rival; this.daily = w && this.id === dailySeed(this.day); if (rival) this.challenge = null; const old = w ? null : this.save.stages(kind)[id], today = this.daily && d.windway.day === this.day ? d.windway : null, name = nameOf(kind, id);
    return this.ride({ course: w ? new Windway(this.id) : kind === 'f' ? flight(id) : skyway(id), seed: w ? this.id : 11 + id, world: w ? this.id % 6 : id, story: !d.seen.prologue && !rival, run: { traveler: d.traveler, relaxed: d.settings.gentle, lessons: kind === 's' && id === 0 && !d.seen.lessons ? {} : null }, ghost: rival?.ghost || (old?.ghost ? new Ghost(old.ghost, t('best'), old.score) : today?.dayGhost ? new Ghost(today.dayGhost, t('best'), today.dayScore) : null), label: w ? '' : name, best: old ? old.score : today ? today.dayScore : 0, banner: [name, w ? (this.daily ? this.day : '') : lineOf(kind, id)], repeat });
  }
  /** From any page onto the path. ghost: whoever flies along, one or several. */
  async ride({ course, seed, world, story = false, run, ghost = null, label, best = 0, mine = null, banner, repeat }) {
    const token = ++this.token, v = this.view; if (this.save.data.settings.tilt && !this.input.tiltOn && !this.camera.on) { await this.steer(); if (token !== this.token) return; }
    this.talk.prepare({ kind: this.kind, id: this.id, who: run.traveler || this.look.traveler, body: this.camera.on ? this.camera.kind : null, learning: this.kind === 'p' || ('sf'.includes(this.kind) && !this.save.stages(this.kind)[this.id].stars), story }); this.forgetPose(); this.paused = false; this.screens.clear(); this.input.start(); this.state = 'intro'; this.leaving = false; this.hud.off(); this.audio.hold(false); v.whale.leave(); this.audio.scene('run', world); if (story) await Promise.race([v.whale.ready, wait(4000)]); await this.stage(course, token, { seed }); if (token !== this.token) return;
    if (story) { await this.prologue(token); if (token !== this.token) return; this.save.data.seen.prologue = true; this.save.store(); }
    v.drain = null; this.run = new Run(course, run); this.recorder = new Recorder(); this.ghost = ghost; v.shade.set(ghost); this.passedGhost = false; v.restart(); v.heroGoal = 0; if (repeat) v.hero = 0; this.hud.begin(this.run, { label, best, mine, ghosts: v.shade.all }); this.hud.announce(banner[0], story ? t('homeward') : banner[1]); this.state = 'run'; this.steady(); this.audio.begin(this.run); this.talk.begin(story);
  }

  // --- taking turns -----------------------------------------------------------------
  /** How many are you? */
  together() { this.token++; this.talk.hush(); this.party = null; this.state = 'title'; this.view.veilGoal = 0; this.view.gather(); this.screens.count(); this.talk.say('narrator/ask', { wait: 3, gap: .5 }); }
  deal(n) { this.crew = n; this.party = new Party(n); this.handover(); } nextRound() { this.party.next(); this.handover(); }
  /** Between two rides: who has flown, who is next, and at the end who has won. The next traveler already stands on the path and does what you do. */
  async handover() {
    const p = this.party, token = ++this.token, id = p.round % ROUND_COUNT, course = roundCourse(id), v = this.view; this.leaveRun(); this.state = 'title'; this.audio.scene('title', course.world); if (p.over) this.screens.rank(); else { this.screens.turn(); if (p.rides.length) this.audio.chime(p.now); this.talk.say(`narrator/${p.rides.length ? 'turn' : 'first'}-${p.now}`, { wait: 4, gap: .6 }); } await this.stage(course, token, { seed: 31 + id, veil: true }); if (token !== this.token) return; v.heroGoal = v.hero = 1; v.drain = 1; if (this.screens.round) this.screens.round.ready = true;
  }
  /** One turn: the same ride for everybody, nobody is out, and whoever flew before flies along as a light, or as the stars of their pose. */
  fly(repeat = false) {
    const p = this.party, id = p.round % ROUND_COUNT, course = roundCourse(id); p.restart(); this.kind = 'p'; this.id = id; this.rival = null; this.daily = false; this.place = null; this.calledAt = 0;
    return this.ride({ course, seed: 31 + id, world: course.world, run: { relaxed: this.save.data.settings.gentle, mercy: true }, ghost: p.rides.map((r) => Object.assign(new Ghost(r.path, playerName(r.who), r.score), { light: TEAM[r.who].light, pose: r.pose })), label: '', mine: TEAM[p.now].light, banner: [playerName(p.now), placeName(course.world)], repeat });
  }
  /** On the way: how you do against the others at the same place. */
  versus() {
    const p = this.party, r = this.run; if (this.kind !== 'p' || r.phase === 'over') return; p.note(r.s, r.score); const at = p.standing(); if (!at || r.s < 20) return; const n = Math.round(at.gap / 10) * 10, name = playerName(at.who); this.hud.standing(!n ? t('party.level') : at.place === 1 ? t('party.ahead', { n: num(n) }) : t('party.behind', { n: num(n), name }), at.place === 1);
    if (this.place !== null && at.place < this.place && r.s > 60 && r.time > this.calledAt + 4) { this.calledAt = r.time; this.hud.pop(at.place === 1 ? t('party.leads') : t('party.passed', { name: playerName(at.past) }), 0, 'big'); } this.place = at.place;
  }
  /** The winner is named, and stands on the path in a shower of petals. */
  cheers() { const p = this.party; if (p.called) return; p.called = true; const { traveler, cloak, light } = this.look; this.view.setTraveler(traveler, cloak); this.view.fete(light); this.audio.whale('release'); this.talk.say(p.ranking[1].place === 1 ? 'narrator/tie' : `narrator/wins-${p.ranking[0].who}`, { wait: 3, gap: .5 }); }
  /** The whale takes the colours: three seconds, or one key. You already run while it sinks back into the clouds. */
  prologue(token) {
    return new Promise((done) => { const v = this.view; this.state = 'story'; v.heroGoal = 0; let t0 = 0, told = false, gulp = false; const end = () => { if (told) return; told = true; this.screens.any = null; if (token === this.token) this.screens.clear(); done(); }; this.screens.story(STRINGS.prologue.map((_, i) => t('prologue.' + i)), () => { if (t0 > .8) end(); }, this.input.scheme === 'touch'); this.audio.whale('rise'); this.talk.say('narrator/prologue', { rank: 3, wait: 2.5, gap: .25 });
      this.scene = (dt) => { t0 += told && t0 < 2.5 ? dt * 1.8 : dt; if (t0 > 3) end(); if (token !== this.token || t0 > 5 || this.run.phase === 'lost') { this.scene = null; v.whale.leave(); v.drain = null; return end(); } v.whale.opening(v, t0); if (!told) v.drain = 1 - .94 * ease(t0, .9, 2.2); if (t0 > .7 && t0 < 1.75 && !this.calm) v.breath(true, 5, PALETTE[v.world]); if (t0 > 2.3 && !gulp) { gulp = true; v.shake(.5); this.audio.whale('gulp'); } }; });
  }
  /** Back where it all began, and the sky is as grey as it was then. The whale gives everything back: six worlds bloom again, one after the other, and the last is home. Then it sings, and somebody answers. */
  async finale() {
    this.leaveRun(); this.state = 'story'; this.screens.clear(); const token = ++this.token, v = this.view, w = STRINGS.finale[language() === 'zh' ? 1 : 0], order = [0, 1, 2, 3, 4, 5, 0], at = [.5, 7.2, 15, 23.2], cues = [[1.9, 'release'], [9.5, 'song'], [11.6, 'song2'], [18.8, 'answer'], [20.7, 'both'], [22.2, 'both2']]; for (const i of at.keys()) this.audio.voice.need(`narrator/finale-${i}`); await Promise.all([this.stage(skyway(0), token, { seed: 11, veil: true }), v.whale.ready]); if (token !== this.token) return;
    v.heroGoal = v.hero = 0; v.drain = .06; let t0 = 0, n = 0, line = 0; const leave = () => { v.whale.leave(); v.showing = null; }, end = () => { if (t0 < 2) return; this.scene = null; leave(); this.save.data.seen.finale = true; this.save.store(); this.title(); };
    this.screens.story(w, end, this.input.scheme === 'touch', at, this.save.data.skyways.map((s, i) => this.save.data.flights[i].pose || s.pose)); this.audio.scene('finale', 0); this.audio.whale('farewell');
    this.scene = (dt) => { if (token !== this.token) { this.scene = null; leave(); return; } t0 += dt; v.drain = .06 + .94 * ease(t0, 2.1, 4.2); v.whale.farewell(v, t0); if (t0 > 2.3 && t0 < 8.4 && !this.calm) v.breath(false, 2, PALETTE[v.world]); if (n < order.length && t0 > 2.6 + n * 1.95) { v.showing = order[n]; this.audio.chime(n % 6); n++; } if (cues.length && t0 > cues[0][0]) this.audio.whale(cues.shift()[1]); if (line < at.length && t0 > at[line]) this.talk.say(`narrator/finale-${line++}`, { rank: 3, wait: 1.5, gap: .2 }); if (t0 > 29.6) end(); };
  }
  prompt(id, values) { this.prompted = id; this.promptValues = values; this.hud.say(id, this.input.words, values); }
  unprompt(id) { if (id && this.prompted !== id) return; this.prompted = null; this.hud.unsay(id); }

  event(e) {
    const r = this.run, h = this.hud; this.view.event(e, r); this.audio.event(e, r); this.talk.event(e, r);
    switch (e.type) {
      case 'draft': case 'caught': this.input.fingers.rise(); break; case 'leap': if (r.lesson === 'glide' && !r.leapHeld) this.input.fingers.rise(); break;       // the first lesson leaps for whoever waits at the edge; a thumb that rests on the glass already does what the hint asks for
      case 'prompt': { const words = STRINGS.prompt[e.id]; if (!Array.isArray(words) && !words.keys && !words[this.input.words]) break; const dir = r.course.winds.find((w) => w.b > r.s)?.dir || 1; this.prompt(e.id, { from: dir > 0 ? t('left') : t('right'), key: dir > 0 ? 'A' : 'D' }); this.promptUntil = r.time + ({ wind: 6.5, wind2: 6.5, flap: 6, dive: 6.5, lift: 6.5, pull: 6.5 }[e.id] || 4.2); break; }
      case 'perfect': h.pop(t('pop.perfect'), e.points); break; case 'close': h.pop(t('pop.close'), e.points); break; case 'gate': h.pop(t('pop.gate'), e.points); break; case 'save': h.pop(t('pop.save'), e.points); break;
      case 'ring': h.pop(e.row > 1 ? t('pop.rings', { n: e.row }) : t('pop.ring'), e.points, e.row > 4 ? 'big' : ''); this.buzz(14); break; case 'swoop': h.pop(t('pop.swoop'), e.points); break;
      case 'surge': h.pop(t('pop.surge'), e.points + e.ride, 'big'); this.buzz(20); break; case 'feather': h.pop(t('pop.feather'), e.points, 'big'); this.buzz(30); break; case 'petal': h.pop(t('pop.petal')); break; case 'chip': h.pop(t('pop.chip'), 0, 'big'); break; case 'mult': if (e.value >= 3) h.pop(t('pop.mult', { n: e.value }), 0, 'flow'); break;
      case 'bump': this.hitch = this.calm ? 0 : .06; this.buzz(60); break; case 'land': this.input.fingers.landed(); if (!e.perfect && e.speed > 5) this.buzz(12); break; case 'fall': this.buzz([30, 40, 80]); if (this.input.watched && !this.told && r.petals > 0) { this.told = true; this.prompt('beat'); this.promptUntil = r.time + 7; } break;
      case 'mark': if (e.id === 'whale') this.audio.whale('sing', this.view.whale.side); if (e.id.startsWith('sky:')) h.announce(placeName(+e.id.slice(4)), t('metres', { n: Math.round(r.s) })); break;
      case 'finish': if (this.input.watched && this.camera.reader.seen) this.posing = 0; h.pop(t('pop.finish'), e.points, 'big'); this.unprompt(); this.view.orbitGoal = this.calm ? 0 : this.posing !== null ? -.27 : .32; setTimeout(() => { if (this.run === r) h.hide(); }, 1500); break; case 'over': this.finished(r); break;
    }
  }
  /** The end of a ride in front of the camera: the traveler does what you do, and after three, two, one the sky keeps your pose. */
  strike(dt) {
    const was = this.posing, now = this.posing += dt, left = Math.ceil((POSE - now) / .7), step = (t) => was < t && now >= t; if (now < .35) return; if (now < POSE) { this.mirror.stage(true, left <= 3 ? String(left) : ''); for (const n of [3, 2, 1]) if (step(POSE - n * .7)) this.audio.ui('tap'); return; }
    this.posing = null; const pose = capture(this.camera.reader); if (!pose) return this.mirror.stage(false); this.pose = pose; this.mirror.keep(pose); this.audio.chime(5); if (this.kind !== 'w') this.save.keepPose(this.kind, this.id, pose);
  }
  forgetPose() { this.posing = this.pose = null; this.mirror?.stage(false); }
  buzz(p) { try { if (this.input.scheme === 'touch') navigator.vibrate?.(p); else if (this.input.scheme === 'pad') { const g = [...navigator.getGamepads()].find(Boolean); g?.vibrationActuator?.playEffect('dual-rumble', { duration: Array.isArray(p) ? 160 : p * 2, strongMagnitude: .5, weakMagnitude: .6 }); } } catch { /* no motor */ } }
  finished(run) {
    const r = run.result, token = this.token, path = this.recorder.text(), before = this.save.feathers; this.lastPath = path; this.input.stop(); this.hud.hide(); this.unprompt(); this.state = 'result'; if (this.kind === 'p') { this.party.add({ score: r.score, path, pose: this.pose }); this.audio.result(r, false); return void setTimeout(() => { if (token === this.token) this.handover(); }, this.pose ? 1000 : 200); } if (run.lessons && r.won) { this.save.data.seen.lessons = true; }
    const news = this.kind !== 'w' ? this.save.record(this.kind, this.id, r, path) : this.save.recordWindway(this.daily ? this.day : null, r, path), now = this.save.feathers, unlocked = CLOAKS.findIndex((c) => c.need > before && c.need <= now); this.audio.result(r, news.best);
    setTimeout(() => { if (token === this.token) this.screens.result({ run, r, kind: this.kind, id: this.id, news, fresh: unlocked > 0 ? t('cloakNew', { n: CLOAKS[unlocked].need }) : null, ending: this.kind !== 'w' ? endingOf(this.kind, this.id) : '' }); if (token === this.token) this.talk.finished({ won: r.won, body: this.camera.on ? this.camera.kind : null }); }, r.won ? 150 : 350);
  }
  shareData(r, kind, id) { const where = nameOf(kind, id), score = r.score.toLocaleString('en-US'); return { text: t('shareText', { score, where }), link: (name) => challengeLink(location.href, { kind, id, traveler: r.traveler, score: r.score, name, path: this.lastPath }) }; }
  async postcard(r, kind, id) { const ok = await postcard(this.view, this.run, { place: nameOf(kind, id), score: r.score, stars: r.stars, distance: kind === 'w' ? r.distance : 0, title: t('title'), pose: this.pose, you: this.pose && this.input.watched ? this.camera.reader : null }); if (!ok) this.screens.toast(':('); }

  // --- controls outside the run ------------------------------------------------------
  halt() { this.paused = true; this.talk.hush(); this.input.stop(); this.audio.hold(true); }
  pauseScreen(lost = false) { if (this.state !== 'run' || this.run.phase === 'over') return; this.halt(); this.screens.pause(lost); }
  /** Has the phone locked itself while somebody played in front of its camera? It does so where the browser may not keep the screen on, and in older iPhones once the game is on the home screen. */
  get dozed() { return this.input.watched && this.input.home === 'touch' && (!this.awake.kept || !!navigator.standalone); }
  /** Arms that are open because they pressed a button are not a leap yet, and neither is the button of a gamepad. */
  steady() { if (this.input.watched ? this.camera.reader.held : this.input.padWas[0]) this.run.leapHeld = true; }
  resume() { if (this.lostContext) return location.reload(); this.paused = false; this.screens.clear(); this.input.start(this.run.gliding && !this.input.watched ? 1 : 0); this.steady(); this.audio.hold(false); this.last = performance.now(); }
  key(code, e) {
    if (code === 'KeyM') return this.mute(!this.muted); const s = this.screens; if (s.any && this.state === 'story') { e?.preventDefault(); return s.any(); } if (this.state === 'run' && !this.paused) { if (code === 'Escape' || code === 'KeyP') this.pauseScreen(); else if (code === 'KeyR' && this.run.phase !== 'over' && this.run.time > .6) this.again(); return; }
    if ((code === 'Escape' || (code === 'KeyP' && s.name === 'pause')) && s.back) { s.back(); return; } const way = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[code]; if (way && s.row) { e?.preventDefault(); s.row.turn(way); return; } if (code === 'KeyR' && this.state === 'result' && s.name === 'result') return this.again(); if ((code === 'Enter' || code === 'Space') && s.primary && !(e && document.activeElement instanceof HTMLButtonElement && s.root.contains(document.activeElement)) && !(document.activeElement instanceof HTMLInputElement)) { e?.preventDefault(); s.primary.click(); }
  }
  /** Far from the keys: lean to move along a row of choices, and open arms press the button that is lit. Close them first, then hold them open. */
  beckon(dt) {
    const w = this.wave, s = this.screens, r = this.camera.reader; if (this.camera.on && s.row) s.row.steer(r, dt); const b = this.camera.on && s.name && s.primary && !s.primary.disabled && !s.primary.classList.contains('off') ? s.primary : null;
    if (b !== w.on) { w.on?.style.removeProperty('--hold'); w.on = b; w.held = 0; w.ready = false; } if (!b) return; if (!r.seen) { w.ready = false; w.held = 0; } else if (!r.wide) w.ready = true;
    w.held = clamp(w.held + (w.ready && r.wide ? dt / 1.2 : -dt * 3)); b.style.setProperty('--hold', w.held.toFixed(3)); if (w.held < 1) return; w.on = null; b.style.removeProperty('--hold'); this.audio.chime(2); b.click();
  }
  mute(on) { this.muted = on; this.audio.mute(on); }
  language(id) { setLanguage(id); this.save.data.settings.lang = id; this.save.store(); this.screens.title({ challenge: this.challenge }); }
  setting(key, value) { const s = this.save.data.settings; s[key] = value; this.save.store(); if (key === 'music' || key === 'sound') this.audio.volume(s.music, s.sound); if (key === 'voice') this.audio.voice.volume(value); if (key === 'calm') this.view.calm = value; if (key === 'quality') this.view.setQuality(value); if (key === 'eyes') this.camera.kind = value; if (key === 'tilt') return this.steer(); }
  /** As chosen: the thumb steers, or the phone itself. Has to be called right from a tap, because some phones ask their owner first. */
  async steer() { const s = this.save.data.settings, why = await this.input.enableTilt(s.tilt); if (!why) return; s.tilt = false; this.save.store(); this.screens.toast(t('steer.' + why)); }
  chooseTraveler(id) { if (id !== this.save.data.traveler) this.talk.pick(id); this.save.data.traveler = id; this.save.store(); this.dress(); } chooseCloak(i) { this.save.data.cloak = i; this.save.store(); this.dress(); }
  dress() { this.view.setTraveler(this.save.data.traveler, this.save.data.cloak); if (this.run) this.run = Object.assign(new Run(this.run.course, { traveler: this.save.data.traveler }), { v: 0 }); }

  /** In front of a camera every move takes longer to arrive. The path waits for it, and the wind helps you home, less from stage to stage. Keys, mouse and touch need none of this. */
  help() { const r = this.run, on = this.input.watched; r.patience = on ? clamp(this.camera.delay + .1, .2, .32) : 0; r.grace = on ? helping(r.course, r.falls) : 0; }
  frame(now) {
    requestAnimationFrame((n) => this.frame(n)); const gap = now - this.beat; this.beat = now; if (!document.hidden && this.view.pace.beat(gap, !this.view.traveler)) return; const from = performance.now(), ms = now - this.last; this.last = now; const dt = clamp(ms / 1000, 0, .05); if (!this.run || !this.view.course || this.lostContext) return; const running = this.state === 'run' && !this.paused; this.camera.heed(running ? 'first' : !this.party ? 'any' : this.paused || this.screens.name === 'turn' ? 'middle' : 'first'); this.camera.tick(); this.talk.hint = running && !!this.prompted; this.talk.tick(dt); this.awake.tick(this.input.busy || (this.camera.on && this.camera.reader.seen)); this.beckon(dt); if (!running) this.input.pad(); if ((running || this.camera.on) && !this.paused && this.view.watch(ms, this.work, this.camera.on ? this.camera.pace : 0)) this.camera.took = [];
    if (running) { const input = this.input.read(dt, this.run); this.help(); this.missing = this.input.watched && !this.camera.reader.seen && this.run.phase !== 'finish' ? this.missing + dt : 0; if (this.missing > 1.3) { this.missing = 0; this.pauseScreen(true); } if (this.hitch > 0) this.hitch -= dt; else { this.run.tick(dt, input); this.recorder.watch(this.run); } for (const e of this.run.drain()) this.event(e); this.coach(); this.race(); this.versus(); }
    else if (this.state === 'result' && this.run.phase === 'over') { /* the beacon keeps shining */ }
    if (this.posing !== null && !this.paused) this.strike(dt);
    const you = this.screens.watch(now / 1000, dt) || ((running || this.state === 'result') && this.input.watched && this.camera.reader.seen ? this.camera.reader : null); if (you && this.state === 'title') this.run.lean = approach(this.run.lean, you.lean * .34, 12, dt);
    if (!this.paused) { this.scene?.(dt); this.view.update(dt, this.run, { you, still: this.state === 'title' || this.state === 'intro' || this.state === 'story', cheer: this.screens.name === 'rank' && this.party.called }); this.hud.update(this.run, dt, this.view); } this.mirror.update(this.camera, this.screens.name !== 'camera' && !this.screens.row?.inside && this.state !== 'story', now / 1000, ['title', 'count', 'turn'].includes(this.screens.name)); this.audio.update(dt, this.run, this.view); this.work = performance.now() - from;
  }
  coach() {
    const r = this.run, L = r.lessons, p = this.prompted; if (!p) return; if (r.lesson && p !== r.lesson && L) this.prompt(r.lesson); const waiting = L && ((p === 'leap' && !L.leap) || (p === 'glide' && !L.glide)); if (!waiting && r.time > this.promptUntil) this.unprompt(); else if (L && ((p === 'lean' && L.lean && r.time > 3.2) || (p === 'glide' && L.glide) || (p === 'leap' && L.leap && !r.grounded))) this.unprompt(p);
  }
  race() { if (!this.ghost || this.passedGhost || !this.rival || !this.run.course.endless || this.run.s < this.ghost.points.at(-1).s) return; this.passedGhost = true; this.hud.pop(t('pop.ghost', { name: this.ghost.name || t('someone') }), 0, 'big'); }
}
const PALETTE = [[0xffd27a, 0x8fd6ff, 0xffa9c0, 0x9adf8a], [0x9be07a, 0x7fc4ff, 0xffe27a, 0xffffff], [0xffdf9a, 0x7fe0d0, 0xa9d06a, 0xffffff], [0x7fffd0, 0x4fb0ff, 0xb9ff9a, 0xffd27a], [0xff9a5a, 0xff6a7a, 0xffd27a, 0xb07aff], [0x9ab4ff, 0xd0a0ff, 0x9affff, 0xffffff]];
const game = new Game(); window.cloudstride = game; game.boot();
