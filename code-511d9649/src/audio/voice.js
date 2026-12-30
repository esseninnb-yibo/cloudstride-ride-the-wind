import { TAKES } from '../data/takes.js';
import { soften } from './esses.js';
import { Shelf } from './shelf.js';
/**
 * The voices. Every line is a small file of its own, fetched shortly before somebody may need it, so that nobody waits for it at the start.
 * While somebody speaks, music and sounds step back a little. Which line it is and when it comes is decided in game/talk.js.
 */
export class Voice {
  constructor(audio) { this.audio = audio; this.shelf = new Shelf((n) => `./assets/voice/${n}.mp3`, 44, (b) => { for (let i = 0; i < b.numberOfChannels; i++) soften(b.getChannelData(i), b.sampleRate); }); this.level = .9; this.end = 0; this.source = null; }
  get on() { return this.level > 0; }
  open(ctx, out, echo) {
    // At the very end the high tones are lifted for the instruments (audio.js, shine). A voice does not need that, every s would sting: it is lowered here by as much.
    const soft = ctx.createBiquadFilter(); soft.type = 'highshelf'; soft.frequency.value = 3600; soft.gain.value = -4.5;
    this.ctx = ctx; this.bus = ctx.createGain(); this.room = ctx.createGain(); this.room.gain.value = .16; this.bus.connect(soft).connect(out); this.room.connect(echo); this.volume(this.level, true); this.shelf.open(ctx);
  }
  volume(v, now = false) { this.level = v; if (!this.ctx) return; const g = v ** 1.7 * 1.4; if (now) this.bus.gain.value = g; else this.bus.gain.setTargetAtTime(g, this.ctx.currentTime, .03); }
  /** Names like 'faye/leap-0'. */
  need(...names) { if (this.on) this.shelf.need(...names); }
  can(n) { return !!this.ctx && this.shelf.has(n); }
  get speaking() { return !!this.ctx && this.ctx.currentTime < this.end; }
  /** Returns how many seconds it takes. The narrator stands in the same hall as the music, a traveler is right beside you. */
  play(n) {
    if (!this.can(n) || !this.on) return 0; this.stop(.05); const c = this.ctx, [who, key] = n.split('/'), [from, to, gain] = TAKES[who][key], t = c.currentTime + .02, sec = to - from, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.shelf.take(n);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .015); g.gain.setValueAtTime(gain, t + sec - .05); g.gain.linearRampToValueAtTime(0, t + sec); s.connect(g).connect(this.bus); if (who === 'narrator') g.connect(this.room); s.start(t, from, sec + .02); this.source = { s, g }; this.end = t + sec; this.audio.yield(sec); return sec;
  }
  stop(fade = .12) { const x = this.source; this.source = null; if (!x || !this.speaking) return; const t = this.ctx.currentTime; this.end = t; x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, fade / 3); x.s.stop(t + fade * 1.5); this.audio.yield(0); }
}
