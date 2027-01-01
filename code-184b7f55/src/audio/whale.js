import { CALLS } from '../data/calls.js';
import { Shelf } from './shelf.js';
/** What it sings when it comes up beside the path, a different phrase every time: call, seconds until it begins, how loud, and how many steps of the chord above the note that the call would sing by itself. */
const PHRASES = [[['moan', .9, 1, 0], ['glow', 2.5, .62, 0]], [['ask', .8, 1, 0], ['mid', 2.1, .7, 0]], [['low', .7, 1, 0], ['high', 2.6, .55, 0]], [['glow', .9, .9, 0], ['moan', 2.4, .8, -1]], [['low', .7, .9, 1], ['mid', 2.3, .75, 1]]];
/** The voice of the cloud whale: a dozen recorded calls, played like an instrument. Whatever sings is tuned to the harmony of the music at that moment. */
export class WhaleVoice {
  constructor(audio) { this.audio = audio; this.shelf = new Shelf((n) => `./assets/whale/songs/${n}.mp3`); this.n = 0; }
  need(...names) { this.shelf.need(...names); }
  /** The note of the chord that lies nearest to its own, or so many steps above it. */
  tune(own, t, step = 0) { const l = this.audio.music.chordAt(t).ladder; let b = 0; l.forEach((n, i) => { if (Math.abs(n - own) < Math.abs(l[b] - own)) b = i; }); return l[Math.max(0, Math.min(l.length - 1, b + step))]; }
  /** Returns false while the recording is not there yet. slide: how far below its note it begins, in half tones, and how long it takes to get there. long: stop after so many seconds. swell: grow from this part of the loudness. far: only its echo and its low tones arrive. */
  play(name, { t = this.audio.now, v = 1, step = 0, slide = 0, over = 1.1, pan = 0, long = 0, swell = 1, far = false, rate = 1 } = {}) {
    const a = this.audio, b = this.shelf.take(name); if (!b || !a.ready) return false; const c = a.ctx, [from, to, gain, own] = CALLS[name], s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), r = own ? 2 ** ((this.tune(own, t, step) - own) / 12) : rate, sec = Math.min(long || 99, (to - from) / r); s.buffer = b;
    if (slide) { s.playbackRate.setValueAtTime(r * 2 ** (-slide / 12), t); s.playbackRate.exponentialRampToValueAtTime(r, t + over); } else s.playbackRate.value = r; const level = gain * v; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level * swell, t + .04); if (swell < 1) g.gain.linearRampToValueAtTime(level, t + sec * .86); g.gain.setValueAtTime(level, t + Math.max(.05, sec - .12)); g.gain.linearRampToValueAtTime(0, t + sec); p.pan.value = pan; let head = s;
    if (far) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; head = s.connect(f); } head.connect(g).connect(p).connect(far ? a.distant : a.far); s.start(t, from); s.stop(t + sec + .05); return true;
  }
  /** Beside the path. */
  sing(side = 0) { const t = this.audio.now, phrase = PHRASES[this.n++ % PHRASES.length]; if (this.audio.music.score) this.audio.music.dip(t + .8, .62, 2.6); for (const [name, at, v, step] of phrase) this.play(name, { t: t + at, v, step, slide: 2, pan: side * .45 }); }
}
