import { clamp, rng } from '../core/math.js';
import { Air } from './air.js';
import { Bank } from './bank.js';
import { Music, NEEDS } from './music.js';
import { Voice } from './voice.js';
import { WhaleVoice } from './whale.js';
const GROUND = ['stone', 'wood', 'stone', 'wood', 'stone', 'glass'], FALLS = [1, .2, .7, 1, .4, 0], CHOICES = { tap: [0, 1], open: [0, 2, 3], back: [2, 0] }, THUNDER = 2.2;       // how loud the nearest thunder is

/** Everything you hear. Silent until the first tap, still while paused, gentle with mistakes. */
export class Audio {
  constructor(settings = {}) {
    this.level = { music: settings.music ?? .75, sound: settings.sound ?? .85 }; this.muted = false; this.held = false; this.mode = 'title'; this.world = 0; this.run = null; this.rand = rng(23); this.foot = 0; this.nextSmall = 0; this.warned = new Set();
    this.voice = new Voice(this); this.voice.level = settings.voice ?? .9; this.big = new WhaleVoice(this); this.air = new Air(this); this.bank = new Bank(); this.bank.need('harp', 'air');
  }
  /** Browsers allow sound only after a gesture. */
  unlock() {
    if (this.ctx) { if (this.ctx.state !== 'running' && !this.held) this.ctx.resume(); return; } // a phone call leaves it 'interrupted'
    const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; try { this.open(new C({ latencyHint: 'interactive' })); this.ctx.resume?.(); } catch (e) { this.ctx = null; console.info('No sound on this device', e?.message || ''); }
  }
  open(ctx) {
    this.ctx = ctx; const gain = (v, ...to) => { const g = ctx.createGain(); g.gain.value = v; for (const t of to) g.connect(t); return g; };
    this.limit = ctx.createDynamicsCompressor(); for (const [k, v] of Object.entries({ threshold: -9, knee: 7, ratio: 14, attack: .003, release: .17 })) this.limit[k].value = v; this.trim = gain(.78, ctx.destination); this.shine = ctx.createBiquadFilter(); this.shine.type = 'highshelf'; this.shine.frequency.value = 3600; this.shine.gain.value = 4.5; this.limit.connect(this.shine).connect(this.trim);
    this.master = gain(this.muted ? 0 : 1, this.limit); this.gate = gain(1, this.master); this.backMusic = gain(1, this.gate); this.backSound = gain(1, this.gate); this.echo = ctx.createConvolver(); this.echoOut = gain(.95, this.gate); this.echo.connect(this.echoOut);
    this.under = { g: gain(1, this.backMusic), last: {} }; this.musicBus = gain(0, this.under.g); this.under.g = this.under.g.gain; this.musicEcho = gain(0, this.echo); this.soundBus = gain(0, this.backSound); this.soundEcho = gain(0, this.echo); this.near = gain(1, this.soundBus); this.near.connect(gain(.10, this.soundEcho)); this.far = gain(1, this.soundBus); this.far.connect(gain(.55, this.soundEcho)); this.distant = gain(.35, this.soundBus); this.distant.connect(gain(.9, this.soundEcho)); this.volume(this.level.music, this.level.sound, true);
    this.music = new Music(ctx, this.bank, this.musicBus, this.musicEcho); const hall = 'space@' + ctx.sampleRate; this.bank.need(hall).then(() => { this.echo.buffer = this.bank.hit(ctx, 'space', hall); }); this.bank.need('air').then(() => { this.beds(); this.music.player(); }); this.scene(this.mode, this.world, true); this.voice.open(ctx, this.master, this.echo); this.big.shelf.open(ctx); this.air.shelf.open(ctx);
  }
  beds() {
    const c = this.ctx, b = this.bank.hit(c, 'air', 'air'), make = (type, f, q, rate) => { const s = c.createBufferSource(), k = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; k.type = type; k.frequency.value = f; k.Q.value = q; g.gain.value = 0; s.connect(k).connect(g).connect(p).connect(this.near); s.start(0, this.rand() * 4); return { f: k.frequency, g: g.gain, p: p.pan, last: {} }; };
    this.bed = { rush: make('lowpass', 500, .3, 1), gust: make('bandpass', 600, .7, .9), sing: make('bandpass', 880, 38, 1.1), sing2: make('bandpass', 1320, 42, 1.3), water: make('bandpass', 620, .35, .62), rain: make('highpass', 3400, .3, 1.4), roar: make('lowpass', 170, .6, .5) };
  }
  set(bed, key, v, now, tc = .09) { if (Math.abs((bed.last[key] ?? 1e9) - v) < Math.max(.0008, Math.abs(v) * .02)) return; bed.last[key] = v; bed[key].setTargetAtTime(v, now, tc); }
  get now() { return this.ctx.currentTime; }
  get ready() { return !!this.ctx && !this.held && this.ctx.state !== 'closed'; }

  // --- where we are ------------------------------------------------------------------
  scene(mode, world, force = false) {
    this.world = world; if (mode !== 'run' || !this.ctx) this.mode = mode; this.waiting = mode === 'run'; this.bank.need(...NEEDS[world], 'harp', 'glass', 'bell'); if (!this.ctx) return;
    this.music.play(world); this.music.player(); this.music.setMode(this.mode === 'run' ? 'title' : this.mode); void force;
  }
  begin(run) { this.run = run; this.mode = 'run'; this.waiting = false; this.warned.clear(); this.foot = 0; this.big.need('catch', 'spout', 'moan', 'glow', 'ask', 'mid', 'low', 'high', ...(run.course.endless ? ['far'] : [])); if (run.course.endless) this.air.shelf.need('storm-0', 'storm-1', 'storm-2'); if (!this.ctx) return; this.music.setMode('run'); this.music.energy = 0; }
  volume(music, sound, now = false) { this.level = { music, sound }; if (!this.ctx) return; const m = music ** 1.7 * 1.25, s = sound ** 1.7 * 1.2; for (const [g, v] of [[this.musicBus, m], [this.musicEcho, m], [this.soundBus, s], [this.soundEcho, s]]) if (now) g.gain.value = v; else g.gain.setTargetAtTime(v, this.now, .03); }
  /** Somebody speaks for so many seconds: the music goes down by six decibels, the sounds by four, the hall in between. 0: they have been interrupted. */
  yield(sec) {
    const t = this.now; if (this.held && sec) this.whisper(sec); for (const [g, low, full] of [[this.backMusic.gain, .5, 1], [this.backSound.gain, .6, 1], [this.echoOut.gain, .55, .95]]) { g.cancelScheduledValues(t); if (sec) { g.setTargetAtTime(low, t, .07); g.setTargetAtTime(full, t + sec, .3); } else g.setTargetAtTime(full, t, .3); }
  }
  /** Everything rests, but somebody has something to say: only the voice wakes up. */
  whisper(sec) { const c = this.ctx; clearTimeout(this.sleep); this.gate.gain.cancelScheduledValues(this.now); this.gate.gain.value = 0; this.master.gain.cancelScheduledValues(this.now); this.master.gain.value = this.muted ? 0 : 1; c.resume?.(); const rest = () => { if (!this.held) return; if (this.voice.speaking) this.sleep = setTimeout(rest, 250); else if (c.state === 'running') c.suspend(); }; this.sleep = setTimeout(rest, sec * 1000 + 250); }       // a busy device may wake up late: nobody is cut off
  mute(on) { this.muted = on; if (this.ctx) this.master.gain.setTargetAtTime(on ? 0 : 1, this.now, .03); }
  hold(on) {
    if (on === this.held) return; this.held = on; const c = this.ctx; if (!c || !c.suspend) return; clearTimeout(this.sleep);
    if (on) { this.master.gain.setTargetAtTime(0, c.currentTime, .035); this.sleep = setTimeout(() => { if (this.held) c.suspend(); }, 190); } else { c.resume(); this.gate.gain.cancelScheduledValues(c.currentTime); this.gate.gain.setTargetAtTime(1, c.currentTime, .06); this.master.gain.cancelScheduledValues(c.currentTime); this.master.gain.setTargetAtTime(this.muted ? 0 : 1, c.currentTime, .06); }
  }

  // --- small instruments ---------------------------------------------------------------
  tone(name, midi, { t = this.now, v = .2, len = 0, pan = 0, to = this.far, a, r } = {}) { return this.music.voice(name, midi, t, { v, len, pan, to, a, r }); }
  drum(name, v, { t = this.now, rate = 1, pan = 0, to = this.near } = {}) { this.music.hit(name, t, v, { to, rate, pan }); }
  whoosh({ t = this.now, dur = .4, from = 400, to = 1600, q = 1.1, v = .2, pan = 0, panTo = pan, peak = .35, out = this.near }) {
    const c = this.ctx, b = this.bank.hit(c, 'air', 'air'); if (!b) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * peak); g.gain.setTargetAtTime(0, t + dur * peak, dur * (1 - peak) * .32); p.pan.setValueAtTime(pan, t); p.pan.linearRampToValueAtTime(panTo, t + dur); s.connect(f).connect(g).connect(p).connect(out); s.start(t, this.rand() * 4); s.stop(t + dur * 1.5);
  }
  rung(k, from = 72, t = this.now) { return this.music.rung(this.music.chordAt(t), from, k); }
  /** A run of harmony notes, up or down. */
  gliss({ n = 10, gap = .03, from = 62, down = false, v = .2, name = 'harp', t = this.now, pan = .5, to = this.far }) { for (let i = 0; i < n; i++) { const k = down ? n - 1 - i : i; this.tone(name, this.rung(k, from, t), { t: t + i * gap, v: v * (down ? 1 - .4 * i / n : .55 + .45 * i / n), pan: (i / n * 2 - 1) * pan * (down ? -1 : 1), to }); } }
  /** Thunder behind the clouds. far: 0 to 1. The farther away the lightning was, the later, the softer and the deeper it comes. Until the recordings have arrived it is made of wind. */
  thunder({ pan = 0, far = .5 } = {}) {
    if (!this.ready) return; const r = this.rand, after = .6 + 1.6 * far, v = THUNDER * (1 - .45 * far), n = this.rolled = ((this.rolled ?? 2) + 1 + Math.floor(r() * 2)) % 3; this.music.dip(this.now + after, .8, 1.4);
    if (!this.air.play(`storm-${n}`, { v, pan: pan * .7, rate: 1.06 - .16 * far + .06 * r(), low: 45, after, out: this.far })) for (let i = 0; i < 3; i++) this.whoosh({ t: this.now + after + i * .34, dur: 1.1 + r() * .6, from: 430 - 70 * i, to: 130, v: .3 * v * .72 ** i, q: .5, peak: .12, pan: pan * .7, out: this.far });
  }
  /** The voice of the cloud whale. */
  call({ t = this.now, dur = 2.4, path = [58, 92, 66], v = .3, bright = 620 }) {
    const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), low = c.createBiquadFilter(), body = c.createBiquadFilter(), g = c.createGain(), lfo = c.createOscillator(), depth = c.createGain(); o.type = 'sawtooth'; o2.type = 'sine'; low.type = 'lowpass'; low.Q.value = 1.2; body.type = 'peaking'; body.Q.value = 2.4; body.gain.value = 9; lfo.frequency.value = 4.3; depth.gain.value = 22; lfo.connect(depth); depth.connect(o.detune); depth.connect(o2.detune);
    path.forEach((f, i) => { const at = t + dur * i / (path.length - 1); if (!i) { o.frequency.setValueAtTime(f, t); o2.frequency.setValueAtTime(f * 2.01, t); } else { o.frequency.exponentialRampToValueAtTime(f, at); o2.frequency.exponentialRampToValueAtTime(f * 2.01, at); } }); low.frequency.setValueAtTime(bright * .4, t); low.frequency.linearRampToValueAtTime(bright, t + dur * .45); low.frequency.linearRampToValueAtTime(bright * .3, t + dur); body.frequency.setValueAtTime(210, t); body.frequency.linearRampToValueAtTime(430, t + dur * .5); body.frequency.linearRampToValueAtTime(180, t + dur);
    const mix = c.createGain(); mix.gain.value = .55; o.connect(low); o2.connect(mix).connect(low); low.connect(body).connect(g).connect(this.distant); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * .3); g.gain.setTargetAtTime(v * .7, t + dur * .4, dur * .2); g.gain.linearRampToValueAtTime(0, t + dur * 1.05); for (const n of [o, o2, lfo]) { n.start(t); n.stop(t + dur * 1.1); }
  }
  blip(from, to, dur, v, { t = this.now, pan = 0, out = this.distant, type = 'sine' } = {}) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + dur * .25); g.gain.linearRampToValueAtTime(0, t + dur); p.pan.value = pan; o.connect(g).connect(p).connect(out); o.start(t); o.stop(t + dur + .02); }

  // --- what happens ----------------------------------------------------------------------
  event(e, run) {
    if (!this.ready) return; const t = this.now, m = this.music, side = clamp((e.x ?? 0) / 3, -1, 1) * .6;
    switch (e.type) {
      case 'mote': m.mote(e.chain, side); if (e.chain % 3 === 1) this.drum('hat', .035, { rate: 1.3, pan: side }); break;
      case 'leap': this.whoosh({ dur: .30, from: 420, to: 1500, v: .20 }); this.drum('frame', .16, { rate: 1.35 }); this.tone('harp', this.rung(0, 67), { v: .13 }); this.tone('harp', this.rung(2, 67), { t: t + .055, v: .13 }); break;
      case 'furl': this.whoosh({ dur: .34, from: 640, to: 330, v: .13, q: .8 }); this.drum('clap', .05, { rate: .42 }); break;       // the cloak falls shut
      case 'glide': this.whoosh({ dur: .55, from: 900, to: 520, v: .16, q: .8 }); this.drum('clap', .07, { rate: .55 }); break;
      case 'draft': this.whoosh({ dur: 1.5, from: 300, to: 2200, v: .26, peak: .6, out: this.far }); this.gliss({ n: 13, gap: .055, from: 60, v: .20 }); break;
      case 'land': { const k = clamp(e.speed / 9); if (e.air < .12) break; this.drum('taiko', .10 + .30 * k, { rate: 1.55 - .25 * k }); this.drum('clap', .05 + .08 * k, { rate: .7 }); break; }
      case 'perfect': this.tone('glass', this.rung(2, 76), { v: .20 }); this.tone('glass', this.rung(4, 76), { t: t + .07, v: .20 }); this.whoosh({ dur: .35, from: 1800, to: 3800, v: .06 }); break;
      case 'feather': for (let i = 0; i < 6; i++) this.tone(i % 2 ? 'glass' : 'bell', this.rung(i + (i > 3 ? 1 : 0), 72), { t: t + i * .075, v: .24 - i * .012, pan: side * (1 - i / 6) }); this.whoosh({ dur: .9, from: 2400, to: 6200, v: .07, out: this.far }); m.dip(t, .62, .30); break;
      case 'mult': { const n = e.value; for (let i = 0; i < Math.min(4, n); i++) this.tone('harp', this.rung(n - 2 + i, 69), { t: t + i * .05, v: .20 }); if (n >= 4) this.drum('crash', .05 + .03 * (n - 3), { to: this.far }); if (n === 5) { this.drum('boom', .30); this.gliss({ n: 12, gap: .024, from: 66, v: .13, name: 'harp', t: t + .1 }); } break; }
      case 'ride': { const p = -(run?.zone?.dir || 1) * .7; this.whoosh({ dur: .8, from: 380, to: 1300, v: .24, pan: p, panTo: -p * .4, q: .8, out: this.far }); this.tone('harp', this.rung(0, 62), { v: .16, pan: p * .6 }); this.tone('harp', this.rung(1, 62), { t: t + .06, v: .16 }); this.tone('harp', this.rung(3, 62), { t: t + .12, v: .16, pan: -p * .4 }); break; }
      case 'ring': { const k = Math.min(9, e.row - 1); this.tone('bell', this.rung(k, 72), { v: .24, pan: side }); this.tone('glass', this.rung(k + 2, 72), { t: t + .06, v: .17, pan: side }); this.tone('harp', this.rung(k, 60), { v: .15, pan: -side }); this.whoosh({ dur: .42, from: 900, to: 2600 + 160 * k, v: .13, pan: side, out: this.far }); if (e.row > 1 && e.row % 5 === 0) { this.drum('crash', .10, { to: this.far }); this.gliss({ n: 10, gap: .026, from: 66, v: .14, t: t + .08 }); } break; }
      case 'beat': this.whoosh({ dur: .24, from: 260, to: 900, v: .30, q: .7, peak: .3 }); this.whoosh({ t: t + .13, dur: .34, from: 760, to: 300, v: .16, q: .7 }); this.drum('frame', .12, { rate: .62 }); break;
      case 'swoop': this.whoosh({ dur: .7, from: 420, to: 2400, v: .30, q: .7, peak: .4 }); this.drum('taiko', .20, { rate: .9 }); for (let i = 0; i < 4; i++) this.tone('harp', this.rung(i + (i > 2 ? 1 : 0), 62), { t: t + .05 + i * .05, v: .15 }); break;
      case 'surge': this.gliss({ n: 17, gap: .026, from: 57, v: .24 }); this.whoosh({ dur: .9, from: 350, to: 2600, v: .32, q: .7, out: this.far }); this.drum('crash', .20, { to: this.far }); this.drum('boom', .48); break;
      // the endless way: the wind parts, a lantern wakes up, and somebody else takes the light
      case 'fork': if (e.storm) { this.drum('taiko', .5, { rate: .8 }); this.drum('swell', .30, { to: this.far }); this.whoosh({ dur: 1.6, from: 180, to: 1500, v: .42, peak: .6, q: .6, out: this.far }); this.gliss({ n: 9, gap: .05, from: 50, down: true, v: .18 }); } else { this.gliss({ n: 12, gap: .035, from: 64, v: .20 }); this.tone('bell', this.rung(3, 74), { t: t + .36, v: .2 }); this.whoosh({ dur: .9, from: 500, to: 2400, v: .2, out: this.far }); } break;
      case 'lantern': { const c = m.chordAt(t), n = e.worth > 1 ? 2 : 1; this.drum('boom', .5); this.drum('crash', .18, { to: this.far }); this.gliss({ n: 16, gap: .03, from: 57, v: .24 }); c.pad.forEach((k, i) => this.tone('choir', k + 12, { v: .085, len: 2, a: .2, r: 1.5, pan: (i - 1.5) * .3 })); for (let i = 0; i < n; i++) { this.tone('bell', this.rung(i * 2, 72), { t: t + .08 + i * .3, v: .30 }); this.tone('glass', this.rung(i * 2 + 2, 76), { t: t + .2 + i * .3, v: .18 }); } this.whoosh({ dur: 1.2, from: 300, to: 2600, v: .26, peak: .5, out: this.far }); break; }
      case 'taken': for (let i = 0; i < 4; i++) this.tone(i % 2 ? 'glass' : 'harp', this.rung(i, 64), { t: t + i * .07, v: .2 }); this.whoosh({ dur: .7, from: 400, to: 1900, v: .22, out: this.far }); break;
      case 'gate': this.tone('bell', this.rung(0, 72), { v: .24, pan: side }); this.tone('bell', this.rung(2, 72), { t: t + .09, v: .16, pan: side }); this.whoosh({ dur: .5, from: 700, to: 1700, v: .16 }); break;
      // down: cloth over stone; under it: air that rushes over your head from front to back, and two notes that climb from one to the next
      case 'duck': this.whoosh({ dur: .32, from: 1250, to: 300, v: .17, q: .8, peak: .3 }); this.drum('frame', .11, { rate: .78 }); break;
      case 'under': { const k = ((run?.unders || 1) - 1) % 5; this.whoosh({ dur: .36, from: 3000, to: 420, v: .30, q: .7, peak: .28 }); this.whoosh({ t: t + .05, dur: .8, from: 520, to: 1500, v: .10, out: this.far }); this.tone('bell', this.rung(k, 71), { t: t + .05, v: .20 }); this.tone('glass', this.rung(k + 2, 71), { t: t + .13, v: .17 }); break; }
      case 'close': { const p = run ? clamp(-run.vx, -1, 1) || .6 : .6; this.whoosh({ dur: .26, from: 2200, to: 700, v: .26, pan: p * .8, panTo: -p * .5, peak: .25 }); this.tone('lute', this.rung(3, 72), { v: .12, to: this.near }); break; }
      // over a low bar: a short gust from below. Loose stones knock against each other under your feet, and break with a crash that runs on into the deep
      case 'hurdle': this.whoosh({ dur: .34, from: 700, to: 2600, v: .22, peak: .4 }); this.tone('lute', this.rung(2, 72), { v: .13, to: this.near }); this.tone('lute', this.rung(4, 72), { t: t + .07, v: .12, to: this.near }); break;
      case 'creak': for (let i = 0; i < 4; i++) this.drum(i % 2 ? 'wood' : 'frame', .10 + .05 * this.rand(), { t: t + i * .085 + this.rand() * .03, rate: .5 + .25 * this.rand(), pan: this.rand() - .5 }); break;
      case 'sink': this.drum('taiko', .55, { rate: .8 }); for (let i = 0; i < 11; i++) { const k = i / 11; this.drum(i % 3 ? 'frame' : 'wood', .34 * (1 - k * .75), { t: t + k * k * .9 + this.rand() * .04, rate: .62 - .22 * k + .2 * this.rand(), pan: (this.rand() - .5) * 1.2 }); } this.whoosh({ dur: 1, from: 900, to: 160, v: .3, q: .6, peak: .1 }); m.dip(t, .5, .5); break;
      case 'save': this.tone('kalimba', this.rung(1, 72), { v: .26 }); this.tone('kalimba', this.rung(3, 72), { t: t + .08, v: .26 }); this.whoosh({ dur: .4, from: 500, to: 1300, v: .14 }); break;
      case 'teeter': this.whoosh({ dur: .5, from: 1500, to: 420, v: .16, pan: e.side * .6 }); this.beatAt = t; break;
      case 'bump': this.drum('taiko', .50, { rate: e.what === 'bird' ? 1.7 : 1.15 }); if (e.what === 'pillar' || e.what === 'gate' || e.what === 'rock' || e.what === 'lintel' || e.what === 'wall') { if (e.what === 'wall') { this.drum('boom', .5, { rate: 1.1 }); this.whoosh({ dur: .5, from: 1500, to: 240, v: .24 }); } this.drum('frame', .40, { rate: .72, pan: -e.side * .4 }); this.drum('clap', .20, { rate: .8 }); } else if (e.what === 'bird') for (let i = 0; i < 4; i++) this.blip(2600 + i * 200, 1700, .07, .10, { t: t + i * .06, out: this.near }); else { this.drum('wood', .40, { rate: .55, pan: -e.side * .4 }); this.whoosh({ dur: .5, from: 3200, to: 1800, v: .16, pan: -e.side * .4 }); } m.dip(t, .40, .32); break;
      case 'petal': for (let i = 0; i < 4; i++) this.tone('kalimba', this.rung([0, 2, 3, 5][i], 67), { t: t + i * .11, v: .24 }); break;
      case 'fall': this.gliss({ n: 11, gap: .06, from: 55, down: true, v: .20 }); this.whoosh({ dur: 1.4, from: 1400, to: 220, v: .34, peak: .2, out: this.far }); if (!this.big.play('catch', { t: t + .3, v: .95, rate: .9 + this.rand() * .2 })) this.call({ t: t + .42, dur: 1.5, path: [52, 84, 58], v: .26 }); this.drum('boom', .5, { t: t + 1.18 }); this.drum('taiko', .4, { t: t + 1.18, rate: .8 }); break;
      case 'spout': this.whoosh({ dur: 1.0, from: 260, to: 2600, v: .36, peak: .45, q: .7, out: this.far }); this.gliss({ n: 12, gap: .055, from: 57, v: .20 }); if (!this.big.play('spout', { v: .8, rate: .95 + this.rand() * .15 })) this.call({ dur: .9, path: [70, 128], v: .16, bright: 900 }); break;
      case 'caught': this.drum('taiko', .22, { rate: 1.4 }); this.tone('harp', this.rung(0, 60), { v: .2 }); this.tone('harp', this.rung(2, 60), { t: t + .05, v: .2 }); this.tone('harp', this.rung(3, 60), { t: t + .10, v: .2 }); break;
      case 'finish': { this.drum('crash', .30, { to: this.far }); this.drum('boom', .60); this.gliss({ n: 20, gap: .034, from: 55, v: .26 }); const c = m.chordAt(t); c.pad.forEach((n, i) => { this.tone('choir', n + 12, { v: .10, len: 2.6, a: .25, r: 1.6, pan: (i - 1.5) * .3 }); }); this.tone('bell', this.rung(0, 72), { v: .30, t: t + .10 }); this.tone('bell', this.rung(3, 72), { v: .20, t: t + .42 }); break; }
      // the colour comes back: a breath, a harp that climbs a little higher every time, and voices from far away
      case 'bloom': { const k = Math.min(5, e.wave - 1), c = m.chordAt(t); this.whoosh({ dur: 1.5, from: 320, to: 2800, v: .17, peak: .5, q: .6, out: this.far }); this.drum('swell', .12, { to: this.far }); for (let i = 0; i < 6; i++) this.tone(i % 2 ? 'glass' : 'harp', this.rung(k + i + (i > 3 ? 1 : 0), 62), { t: t + .10 + i * .085, v: .14 + .012 * i, pan: (i / 5 * 2 - 1) * .6 }); c.pad.slice(1).forEach((n, i) => this.tone('choir', n + 12, { v: .055 + .008 * k, len: 1.3, a: .45, r: 1.4, pan: (i - 1) * .4 })); this.tone('bell', this.rung(k + 3, 70), { t: t + .62, v: .16 }); break; }
      case 'prompt': this.tone('glass', this.rung(1, 74), { v: .10 }); this.tone('glass', this.rung(3, 74), { t: t + .10, v: .10 }); break;
      case 'mark': if (e.id === 'smoke') { this.whoosh({ dur: 1.3, from: 1500, to: 240, v: .24, peak: .3, q: .5, out: this.far }); this.drum('swell', .10, { to: this.far }); }       // the smoke closes around you; while you are in it the music sounds from far away, see update()
        if (e.id?.startsWith('sky:')) { this.gliss({ n: 16, gap: .032, from: 60, v: .20 }); this.whoosh({ dur: 1.3, from: 400, to: 3000, v: .28, out: this.far }); this.drum('crash', .16, { to: this.far }); this.world = +e.id.slice(4); this.bank.need(...NEEDS[this.world]); m.play(this.world); m.player(); } break;
    }
  }
  ui(kind = 'tap') { if (!this.ready) return; const t = this.now; this.drum('wood', .10, { rate: 1.6 }); (CHOICES[kind] || CHOICES.tap).forEach((k, i) => this.tone('kalimba', this.rung(k, 74), { t: t + .012 + i * .055, v: .15 })); }
  chime(i) { if (!this.ready) return; const t = this.now, n = this.rung([1, 3, 5, 6, 7, 8][i % 6], 72); this.tone('bell', n, { v: .24 }); this.tone('glass', n + 12 > 100 ? n : n + 12, { t: t + .03, v: .16 }); this.whoosh({ dur: .5, from: 2600, to: 5200, v: .05, out: this.far }); if (i === 2) this.drum('crash', .07, { to: this.far }); }
  /** The scenes of the whale. Where a recording is not there yet, the old voice made of tones steps in. 'soon' only fetches what the opening needs, while the title is being read. */
  whale(kind, side = 0) {
    const b = this.big; if (kind === 'soon') return b.need('catch', 'inhale', 'gulp', 'moan'); if (kind === 'farewell') b.need('catch', 'exhale', 'low', 'mid', 'glow', 'far', 'high'); if (!this.ready) return; const t = this.now, m = this.music;
    switch (kind) {
      case 'rise': m.setMode(this.mode = 'story'); if (!b.play('catch', { t: t + .1, v: 1.1, rate: .8 })) this.call({ t: t + .05, dur: 2.2, path: [46, 74, 98, 62], v: .36 }); b.play('inhale', { t: t + .55, v: 1.25, swell: .16, long: 1.78 }); this.whoosh({ dur: 2.9, from: 150, to: 900, v: .30, peak: .72, q: .6, out: this.far }); this.drum('swell', .30, { t: t + .55, to: this.far }); break;
      case 'gulp': b.play('gulp', { v: 1 }); this.drum('boom', .85); this.drum('taiko', .6, { rate: .72 }); this.blip(210, 58, .34, .30, { out: this.near }); this.blip(330, 120, .16, .14, { t: t + .12, out: this.near }); this.whoosh({ dur: .5, from: 1800, to: 160, v: .40, peak: .1 }); m.dip(t, .12, .9); if (!b.play('moan', { t: t + .75, v: .8, pan: .4, slide: 3 })) this.call({ t: t + .55, dur: 1.9, path: [84, 60, 48], v: .18 }); break;
      case 'sing': b.sing(side); break;
      case 'kin': b.play('far', { t: t + 1.7, v: 1.2, far: true, slide: 2, pan: side * .5 }); break;       // it is not alone any more
      case 'home': m.dip(t, .5, 2.6); b.play('far', { v: 1.6, far: true, slide: 2, pan: -.4 }); this.gliss({ n: 14, gap: .05, from: 60, v: .16, t: t + .3 }); break;
      // The end, in the order in which it happens (main.js): it breathes out, sings, far away somebody answers, and then both sing.
      case 'farewell': m.setMode(this.mode = 'finale'); this.whoosh({ dur: 2.2, from: 150, to: 700, v: .22, peak: .6, q: .6, out: this.far }); b.play('catch', { t: t + .35, v: 1, rate: .8 }); break;
      case 'release': b.play('exhale', { v: 1.3 }) || this.call({ dur: 2.6, path: [60, 96, 146, 110], v: .30, bright: 900 }); this.whoosh({ dur: 1.8, from: 300, to: 3200, v: .34, peak: .5, q: .6, out: this.far }); this.gliss({ n: 20, gap: .06, from: 55, v: .22, t: t + .4 }); break;
      case 'song': m.dip(t, .5, 4.6); b.play('low', { v: 1.15, slide: 3, pan: .3 }); break; case 'song2': b.play('mid', { v: 1, slide: 2, pan: .3 }); break;
      case 'answer': m.dip(t, .45, 4); b.play('far', { v: 1.7, far: true, slide: 2, pan: -.6 }); break; case 'both': b.play('glow', { v: 1, slide: 2, pan: .4 }); break; case 'both2': b.play('high', { v: 1.1, far: true, slide: 3, pan: -.6 }); break;
    }
  }
  result(r, best) {
    this.mode = 'rest'; if (!this.ready) return; const m = this.music, t = m.grid(this.now + .04, m.score?.beat || 4); m.setMode('rest'); const c = m.score?.rest[0].chords[0]; if (!c) return; const at = (k) => m.rung(c, 62, k), st = m.score.stepTime * 2;
    if (r.won) { [0, 1, 2, 3, 4, 6].forEach((k, i) => this.tone('harp', at(k), { t: t + i * st * .5, v: .24 })); this.tone('bell', at(6), { t: t + 3 * st, v: .26 }); if (best) [5, 6, 7, 8, 9].forEach((k, i) => this.tone('glass', at(k), { t: t + 4 * st + i * .07, v: .16 })); }
    else [5, 4, 2, 1].forEach((k, i) => this.tone('harp', at(k), { t: t + i * st, v: .20 }));
  }

  // --- every frame -------------------------------------------------------------------------
  update(dt, run, view) {
    if (!this.ready || !this.music) return; const now = this.now, m = this.music, playing = this.mode === 'run' && run, lost = playing && run.phase === 'lost', storm = playing ? view?.storm?.k || 0 : 0; if (playing) m.setMode(lost ? 'lost' : 'run'); if (!m.lead.kind && this.bank.raw.has('air')) m.player();
    m.update(dt, now, { energy: playing ? Math.max(run.flow, storm * .8) : 0, colour: clamp(view?.colour ?? 1), surge: playing && run.surge > 0, ride: playing ? run.ride : 0, air: playing && !run.grounded && run.phase === 'run' ? run.air : 0, teeter: playing && run.teeter > .05, fog: playing && run.phase === 'run' ? run.course.dim(run.s) : 0 });
    this.air.update(now, { world: this.world, colour: m.colour, run: playing ? run : null, lost });
    if (!this.bed) return; const b = this.bed, moving = playing && run.phase !== 'over', v = moving ? clamp(run.v / 17) : 0, glide = moving && run.gliding ? 1 : 0, high = moving && run.sky && !run.grounded ? clamp((run.v - 11) / 12) : 0, down = high && run.vy < -2 ? clamp(-run.vy / 10) : 0; this.set(b.rush, 'g', (moving ? .010 + .075 * v * v + glide * .055 + high * .07 + down * .07 + (run.surge > 0 ? .04 : 0) : .012) * (this.air.wind && moving && !run.grounded ? .45 : 1), now, .15); this.set(b.rush, 'f', 260 + 900 * v + glide * 650 + high * 700 + down * 900, now, .15);       // in the open sky you hear how fast you are
    let k = 0, dir = 1, ride = 0; if (moving && run.phase === 'run') { const w = run.zone; if (w) { k = clamp(Math.abs(run.windForce) / 7.5); dir = w.dir; } else { const next = run.course.winds.find((z) => z.a > run.s); if (next && next.a - run.s < 15) { k = (1 - (next.a - run.s) / 15) * .38; dir = next.dir; } } ride = run.ride; }
    const sway = 1 + .22 * Math.sin(now * 2.3) + .13 * Math.sin(now * 5.1 + 1); this.set(b.gust, 'g', k * .22 * sway * (1 - ride * .35), now, .08); this.set(b.gust, 'f', 330 + 760 * k * sway, now, .1); if (k > .02) this.set(b.gust, 'p', -dir * .78, now, .12);
    if (ride > .05) { const c = m.chordAt(now), top = c.pad[3] + 12; this.set(b.sing, 'f', 440 * 2 ** ((top - 69) / 12), now, .05); this.set(b.sing2, 'f', 440 * 2 ** ((c.pad[2] + 24 - 69) / 12), now, .05); } this.set(b.sing, 'g', ride * .55, now, .12); this.set(b.sing2, 'g', ride * ride * .42, now, .12); this.set(b.rain, 'g', storm * .080 * (1 + .25 * Math.sin(now * .9)), now, .4); this.set(b.roar, 'g', storm * (.36 + .14 * Math.sin(now * .53 + 1)), now, .4); this.set(this.under, 'g', 1 - .26 * storm, now, .5); this.set(b.water, 'g', this.air.bed ? 0 : .030 * FALLS[this.world] * (.35 + .65 * m.colour) * (lost ? 1.6 : 1), now, .5);
    if (playing && run.phase === 'run') { this.steps(run, view); this.near_(run, now); if (run.teeter > .05 && now >= (this.beatAt || 0)) { this.drum('boom', .30, { rate: 1.5 }); this.drum('boom', .18, { t: now + .13, rate: 1.35 }); this.beatAt = now + .36; } } this.small(now, playing);
  }
  /** Feet land where the animation puts them. */
  steps(run, view) {
    const n = Math.floor(((view?.stride ?? run.s * .98) - 1.75) / Math.PI); if (n === this.foot) return; const jump = Math.abs(n - this.foot) > 1; this.foot = n; if (jump || !run.grounded || run.v < 2) return; const pan = n % 2 ? .10 : -.10, k = .7 + this.rand() * .3, g = GROUND[this.world];
    if (g === 'wood') { this.drum('frame', .085 * k, { rate: .92 + this.rand() * .12, pan }); this.drum('wood', .035 * k, { rate: .36 + this.rand() * .04, pan }); } else if (g === 'glass') { this.drum('tap', .05 * k, { rate: 1.5, pan }); this.tone('glass', this.rung(n % 2 ? 2 : 0, 84), { v: .022 * k, pan, to: this.near }); } else { this.drum('tap', .075 * k, { rate: .74 + this.rand() * .10, pan }); this.drum('shaker', .05 * k, { rate: .8 + this.rand() * .2, pan }); }
  }
  /** Birds announce themselves from their side. */
  near_(run, now) { for (const o of run.course.obstacles) { if (o.s < run.s) continue; if (o.s > run.s + 19) break; if (o.type !== 'bird' || this.warned.has(o.id)) continue; this.warned.add(o.id); const p = clamp((o.x - run.x) / 2.5, -1, 1) * .7; for (let i = 0; i < 3; i++) this.blip(1500 + 240 * i, 2300 + 200 * i, .10, .13, { t: now + i * .13, pan: p, out: this.far, type: 'triangle' }); } }
  /** The world answers when its colours return: with small bells and glasses in tune with the music, and with birds and frogs made of tones for as long as the recorded ones (air.js) have not arrived. */
  small(now, playing) {
    if (now < this.nextSmall || (this.world < 4 && this.air.lives(this.world))) return; const w = this.world, c = this.music.colour, r = this.rand; this.nextSmall = now + .8 + r() * (w === 5 ? 1.2 : 3.4); if (c < .4 || this.mode === 'story') return; const pan = r() * 1.6 - .8, v = (playing ? .7 : 1) * (c - .3);
    if (w === 0 || w === 1) { const base = 2500 + r() * 1700, n = 2 + r() * 4 | 0; for (let i = 0; i < n; i++) this.blip(base * (1 + r() * .16), base * (.78 + r() * .5), .05 + r() * .07, .045 * v, { t: now + i * (.09 + r() * .05), pan }); }
    else if (w === 2 || w === 3) { const f = 700 + r() * 700; this.blip(f, f * 1.7, .055, .09 * v, { pan }); if (r() < .35) this.blip(f * 1.1, f * 1.9, .05, .05 * v, { t: now + .16, pan }); if (w === 3 && r() < .3) { const b = 620 + r() * 120; this.blip(b, b * .96, .22, .05 * v, { t: now + .3, pan: -pan }); this.blip(b * .84, b * .8, .34, .05 * v, { t: now + .62, pan: -pan }); } }
    else if (w === 4) { if (r() < .5) this.tone('bell', this.rung(0, 60), { t: this.music.grid(now, 4), v: .05 * v, pan, to: this.distant }); } else this.tone('glass', this.rung(2 + r() * 5 | 0, 81), { t: this.music.grid(now, 2), v: .07 * v, pan, to: this.distant });
  }
}
