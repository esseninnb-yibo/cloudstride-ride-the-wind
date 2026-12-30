import { rng } from '../core/math.js';
import { Lead } from './lead.js';
import { SCORES } from './scores.js';
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, LOOK = .30;
/** layer: [level, echo, group] */
const LAYERS = { pad: [.40, .30, 'tone'], pluck: [1.05, .34, 'tone'], sparkle: [.90, .42, 'tone'], lead: [.108, .42, 'tone'], second: [.25, .40, 'tone'], high: [.28, .45, 'tone'], choir: [.29, .50, 'tone'], sail: [.60, .50, 'tone'], motes: [.42, .38, 'free'], bass: [.42, .04, 'beat'], light: [1.0, .12, 'beat'], heavy: [.36, .22, 'beat'] };
export const NEEDS = SCORES.map((p) => [...new Set([p.pluck.voice, ...p.pad, 'bass', 'kit', p.mote.voice, p.sparkle.voice, p.high, p.choir, ...(p.bell ? ['bell'] : [])])]);

/**
 * The music plays the player. Flow adds voices, returning colour opens the sound,
 * the air under your feet takes the drums away, and every light you gather is a note in time.
 */
export class Music {
  constructor(ctx, bank, out, echo) {
    this.ctx = ctx; this.bank = bank; this.rand = rng(17); this.layers = {}; this.want = {}; this.score = null; this.coming = null; this.next = 0; this.i = 0; this.bar = 0; this.harmony = []; this.mode = 'title'; this.energy = 0; this.colour = 1; this.moteAt = 0; this.moteLast = 0; this.section = 0; this.playing = false;
    const gain = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; }, filter = (type, f, q = .4) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    this.duck = gain(1); this.duck.connect(out); this.tone = filter('lowpass', 1500); this.warm = filter('lowshelf', 220); this.warm.gain.value = -1.5; this.tone.connect(this.warm).connect(this.duck); this.beat = filter('highpass', 20); this.beatTone = filter('lowpass', 16000); this.beat.connect(this.beatTone).connect(this.duck); this.free = gain(1); this.free.connect(this.duck);
    this.wet = gain(1); this.wet.connect(echo); for (const [name, [level, send, group]] of Object.entries(LAYERS)) { const g = gain(name === 'motes' ? level : 0), s = gain(send); g.connect(this[group]); g.connect(s).connect(this.wet); this.layers[name] = g; this.want[name] = name === 'motes' ? 1 : 0; } this.lead = new Lead(ctx, this.layers.lead);
  }
  /** Change the piece on the next beat, or start it now. */
  play(id, { restart = false } = {}) { const p = SCORES[id % SCORES.length]; if (this.score === p && !this.coming && !restart) return; if (this.coming === p) return; if (!this.playing) { this.score = p; this.bar = 0; this.i = 0; this.next = this.ctx.currentTime + .12; this.playing = true; this.harmony = []; } else this.coming = p; }
  setMode(mode) { if (mode === this.mode) return; const was = this.mode; this.mode = mode; if (mode === 'rest' || was === 'rest') { this.turn = true; if (mode === 'rest') this.lead.hush(this.ctx.currentTime); } if (mode === 'lost') this.lead.hush(this.ctx.currentTime); }
  get bars() { return this.mode === 'rest' ? this.score.rest : this.score.bars; }
  chordAt(t) { let c = this.harmony[0]; for (const h of this.harmony) if (h.t <= t + .004) c = h; return c?.chord || this.score?.bars[0].chords[0] || SCORES[0].bars[0].chords[0]; }
  /** The next place in the grid. */
  grid(t, every = 1) { const s = (this.score?.stepTime || .16) * every; if (!this.playing) return t; const base = this.next - (this.i % every) * (this.score.stepTime); return base + Math.ceil((t - base) / s - 1e-6) * s; }
  voice(name, midi, t, { v = .3, len = 0, a = .004, r = .16, to, pan = 0, cut = 0 } = {}) {
    const n = this.bank.note(this.ctx, name, midi); if (!n) return null; const c = this.ctx, src = c.createBufferSource(), g = c.createGain(); src.buffer = n.buffer; src.playbackRate.value = n.rate; let head = src;
    if (cut) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; head = head.connect(f); } head.connect(g); if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(to); } else g.connect(to);
    if (n.loop) { src.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setValueAtTime(v, t + Math.max(a, len)); g.gain.linearRampToValueAtTime(0, t + Math.max(a, len) + r); src.start(t, this.rand() * (n.buffer.duration - .1)); src.stop(t + Math.max(a, len) + r + .03); }
    else { g.gain.setValueAtTime(v, t); if (len) g.gain.setTargetAtTime(0, t + len, r / 3); src.start(t); if (len) src.stop(t + len + r * 2.4); } return src;
  }
  hit(name, t, v, { to = this.layers.light, rate = 1, pan = 0, offset = 0 } = {}) { const b = this.bank.hit(this.ctx, name); if (!b || v <= 0) return; const c = this.ctx, src = c.createBufferSource(), g = c.createGain(); src.buffer = b; src.playbackRate.value = rate; g.gain.value = v; src.connect(g); if (pan) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(to); } else g.connect(to); src.start(t, offset); }

  // --- the score --------------------------------------------------------------------
  step(t) {
    if (this.turn || (this.coming && this.i % this.score.beat === 0)) { if (this.coming) { this.score = this.coming; this.coming = null; this.lead.hush(t - .01); } if (this.i % this.score.beat === 0 || this.i === 0) { this.turn = false; this.bar = 0; this.i = 0; } }
    const p = this.score, bars = this.bars, bar = bars[this.bar % bars.length], i = this.i, L = this.layers, st = p.stepTime, last = p.steps - 1, half = Math.floor(this.bar / 8) % 2, beat = i % p.beat === 0, hum = () => (this.rand() - .5) * .009, near = (name) => this.want[name] > .015; let c = bar.chords[0]; for (const x of bar.chords) if (x.at <= i) c = x;
    if (c.at === i) { const l = (bar.chords.find((x) => x.at > i)?.at ?? p.steps) - i; this.harmony.push({ t, chord: c }); while (this.harmony.length > 6) this.harmony.shift(); this.chord(p, c, t, l * st); }
    if (i % p.pluck.every === 0 && near('pluck')) { const k = p.pluck.line[(i / p.pluck.every + (this.bar % 4 === 3 ? 2 : 0)) % p.pluck.line.length]; if (k >= 0) this.voice(p.pluck.voice, this.rung(c, p.pluck.from, k), t + hum(), { v: p.pluck.vel * (i === 0 ? 1.1 : beat ? .95 : .74) * (.92 + this.rand() * .16), to: L.pluck, pan: ((i / p.steps) - .5) * .5 }); }
    if (i % p.sparkle.every === 0 && near('sparkle')) { const k = p.sparkle.line[(i + (this.bar % 2 ? 5 : 0)) % p.sparkle.line.length]; if (k >= 0 && !(half === 0 && this.bar % 8 < 4 && i % 2)) this.voice(p.sparkle.voice, this.rung(c, p.sparkle.from, k), t + hum(), { v: p.sparkle.vel * (beat ? 1.05 : .8) * (.85 + this.rand() * .3), to: L.sparkle, pan: Math.sin(this.bar * p.steps + i) * .55 }); }
    if (this.mode !== 'rest') { if (near('bass')) for (const [at, len, up, vel] of p.bass) if (at === i) { let n = 36 + ((c.bass - 0 + 12) % 12); if (n > 43) n -= 12; this.voice('bass', n + (up === 7 && !c.tones.includes((c.bass + 7) % 12) ? 12 : up), t, { v: .62 * vel, len: len * st * .92, r: .12, to: L.bass }); } } else if (i === 0 && near('bass')) this.voice('bass', 36 + (c.bass > 7 ? c.bass - 12 : c.bass), t, { v: .5, len: p.steps * st * .9, r: .3, to: L.bass });
    if (this.mode !== 'rest') { this.drums(p, i, t, half, near); this.melody(p, bar, i, t, half, near); }
    if (p.pulse && near('choir')) { const x = p.pulse[i]; if (x !== '.') for (const n of [c.pad[1], c.pad[3]]) this.voice('strings', n + (half ? 12 : 0), t, { v: x === 'o' ? .62 : .40, len: st * .45, a: .012, r: .07, to: L.choir }); }
    if (p.bell && p.bell[i] !== '.' && near('high')) this.voice('bell', this.rung(c, 76, i ? 1 : 0), t, { v: p.bell[i] === 'X' ? .26 : .16, to: L.high });
    if (near('sail')) for (const k of [0, .5]) this.voice(p.pluck.voice === 'glass' ? 'glass' : 'harp', this.rung(c, 74, (i * 2 + k * 2) % 7), t + k * st, { v: .20 * (k ? .7 : 1), to: L.sail, pan: Math.sin(i * 1.3) * .6 });
    if (i === last) { this.i = 0; this.bar = (this.bar + 1) % (bars.length * 4); } else this.i++; this.next = t + st;
  }
  rung(c, from, k) { const l = c.ladder; let b = l.findIndex((n) => n >= from - 2); if (b < 0) b = l.length - 1; return l[Math.min(l.length - 1, b + k)]; }
  chord(p, c, t, len) {
    const L = this.layers, slow = Math.min(.55, len * .3); c.pad.forEach((n, i) => { const v = i === 0 || i === 3 ? .5 : .42; this.voice(p.pad[i % 2], n, t, { v, len: len - .02, a: slow, r: slow * 1.15, to: L.pad, pan: (i - 1.5) * .22 }); });
    if (this.want.high > .015) { const top = c.pad.slice(-2).map((n) => n + 12); top.forEach((n, i) => this.voice(p.high, n, t, { v: .42 - i * .1, len: len - .02, a: slow * 1.3, r: slow * 1.2, to: L.high, pan: i ? .4 : -.4 })); }
    if (this.want.choir > .015 && !p.pulse) c.pad.slice(1).forEach((n, i) => this.voice(p.choir, n < 62 ? n + 12 : n, t, { v: .40, len: len - .02, a: slow * .8, r: slow * 1.2, to: L.choir, pan: (i - 1) * .35 }));
  }
  drums(p, i, t, half, near) {
    const L = this.layers, level = { X: 1, o: .66, x: .38 }, hum = () => (this.rand() - .5) * .006, last = this.bar % 8 === 7; const row = (rows, name, v, to, o) => { const x = rows[name]?.[i]; if (x && x !== '.') this.hit(name, t + hum(), v * level[x] * (.9 + this.rand() * .2), { to, ...o }); };
    if (near('light')) { row(p.light, 'shaker', .34, L.light, { pan: .35 }); row(p.light, 'frame', .46, L.light, { pan: -.2, rate: .96 + this.rand() * .05 }); row(p.light, 'wood', .22, L.light, { pan: -.5 }); }
    if (near('heavy')) { const [fill, line] = p.fill.split(':'), x = last ? line[i] : null; if (last) { if (x !== '.') this.hit(fill, t, .85 * level[x] * (.6 + .4 * i / p.steps), { to: L.heavy, rate: 1 + (i % 3) * .03 }); } else row(p.heavy, 'taiko', .85, L.heavy); if (half || this.bar % 4 > 1) row(p.heavy, 'tap', .30, L.heavy, { pan: .3 }); if (half) row(p.heavy, 'clap', .30, L.heavy, { pan: .1 }); if (this.bar % 8 === 0 && i === 0) { this.hit('crash', t, .20, { to: L.heavy }); this.hit('boom', t, .5, { to: L.heavy }); } }
    if (i === 0 && last && near('light')) { const len = p.steps * p.stepTime, lead = 1.7; this.hit('swell', t + Math.max(0, len - lead), .17, { to: L.heavy, offset: Math.max(0, lead - len) }); }
  }
  melody(p, bar, i, t, half, near) {
    for (const n of bar.lead) { if (n.at !== i) continue; const len = n.len * p.stepTime, v = i % p.beat === 0 ? 1 : .88;
      if (near('lead')) this.lead.note(t, n.midi, len * .985, v, this.rand()); if (near('second') && n.second && (half || this.mode !== 'run')) this.voice('strings', n.second, t, { v: .62, len: len * .9, a: .07, r: .18, to: this.layers.second, pan: -.3 }); if (near('second') && half) this.voice(p.high, n.midi - 12, t, { v: .40, len: len * .9, a: .08, r: .2, to: this.layers.second, pan: .3 }); }
  }

  // --- what the player does -----------------------------------------------------------
  /** Light rings in the harmony of the moment, climbing while the chain holds. */
  mote(chain, pan) {
    if (!this.score) return; const now = this.ctx.currentTime, st = this.score.stepTime, m = this.score.mote; let t = this.grid(now + .004); if (t <= this.moteAt + .001) t = this.moteAt + st; if (t - now > st * 2.6) return; this.moteAt = t;
    const wave = [0, 1, 2, 3, 2, 4, 3, 5, 4, 6, 5, 7, 6, 5, 7, 4], k = wave[(chain - 1) % wave.length]; const midi = Math.min(97, this.rung(this.chordAt(t), m.from, k)); this.voice(m.voice, midi, t, { v: .30 + Math.min(.12, chain * .004), to: this.layers.motes, pan });
  }
  update(dt, now, s) {
    this.colour += (s.colour - this.colour) * Math.min(1, dt * 2.5); const want = Math.min(1, s.energy + (s.surge ? .15 : 0)); this.energy += (want - this.energy) * (1 - Math.exp(-dt / (want > this.energy ? .45 : 2.2))); const E = this.energy, R = this.colour, w = this.want, m = this.mode;
    if (m === 'run') Object.assign(w, { pad: .70 + .30 * R, pluck: .82 + .18 * R, bass: smooth(.08, .26, E), light: smooth(.22, .42, E), sparkle: smooth(.42, .62, E), lead: smooth(.34, .54, E), second: smooth(.76, .96, E), heavy: smooth(.60, .84, E), high: smooth(.66, .90, E), choir: smooth(.80, .98, E), sail: s.ride > .2 ? s.ride : 0 });
    else if (m === 'title') Object.assign(w, { pad: 1, pluck: 1, bass: .55, light: 0, sparkle: .30, lead: .80, second: .40, heavy: 0, high: .25, choir: .30, sail: 0 });
    else if (m === 'finale') Object.assign(w, { pad: 1, pluck: 1, bass: .9, light: .6, sparkle: .7, lead: 1, second: .9, heavy: .55, high: .9, choir: 1, sail: 0 });
    else if (m === 'story') Object.assign(w, { pad: .85, pluck: .30 * R, bass: 0, light: 0, sparkle: 0, lead: 0, second: 0, heavy: 0, high: .2 * R, choir: .4 * R, sail: 0 });
    else if (m === 'rest') Object.assign(w, { pad: .95, pluck: .85, bass: .45, light: 0, sparkle: .25, lead: 0, second: 0, heavy: 0, high: .28, choir: .35, sail: 0 }); else Object.assign(w, { pad: .75, pluck: 0, bass: 0, light: 0, sparkle: 0, lead: 0, second: 0, heavy: 0, high: 0, choir: .25, sail: 0 });
    for (const name in w) { if (name === 'motes') continue; const g = this.layers[name].gain, v = w[name] * LAYERS[name][0]; if (Math.abs((this.sent?.[name] ?? -1) - v) > .002) { (this.sent ||= {})[name] = v; g.setTargetAtTime(v, now, name === 'sail' ? .10 : m === 'lost' ? .12 : .22); } }
    const lost = m === 'lost', fog = s.fog || 0, open = lost ? 340 : s.teeter ? 760 : 1050 * 2 ** (R * 3.9 * (1 - .62 * fog) + (m === 'run' ? E * .5 : .3)), thin = m === 'run' && s.air > .22 ? 380 : 20; this.glide('open', this.tone.frequency, Math.min(17000, open), now, s.teeter || lost ? .09 : fog ? .16 : .30); this.glide('thin', this.beat.frequency, thin, now, thin > 100 ? .16 : .018); this.glide('dim', this.beatTone.frequency, s.teeter ? 700 : 16000 * 2 ** (-3 * fog), now, fog ? .16 : .07); this.glide('down', this.duck.gain, lost ? .62 : 1, now, .12);
    if (!this.playing) return; if (this.next < now - .02) { const k = Math.ceil((now + .03 - this.next) / this.score.stepTime); this.next += k * this.score.stepTime; this.i = (this.i + k) % this.score.steps; } let n = 0; while (this.next < now + LOOK && n++ < 12) this.step(this.next);
  }
  glide(key, param, v, now, tc) { const k = '_' + key; if (Math.abs((this[k] ?? -1) - v) <= Math.abs(v) * .015) return; this[k] = v; param.setTargetAtTime(v, now, tc); }
  /** A short step back for a big moment. */
  dip(now, depth = .45, time = .35) { this._down = -1; this.duck.gain.setTargetAtTime(depth, now, .015); this.duck.gain.setTargetAtTime(1, now + time, .18); this._down = 1; }
  player() { if (this.score) this.lead.take(this.score.voice, this.bank.hit(this.ctx, 'air', 'air')); }
}
