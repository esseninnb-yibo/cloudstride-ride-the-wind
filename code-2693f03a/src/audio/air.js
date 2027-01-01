import { clamp, rng } from '../core/math.js';
import { AIR } from '../data/air.js';
import { Shelf } from './shelf.js';
/** Who can be heard where, now and then: name, how loud beside the path, how loud from high up in the open sky (0: not at all), and the lowest frequency that is let through (below it, a recording of a bird holds nothing but rumble). */
export const LIFE = [
  [['robin', .5, 0, 1500], ['blackbird', .55, .3, 900], ['dove', .4, 0, 150]],
  [['lark', .45, .6, 1500], ['mill', .5, .25, 60], ['bee', .3, 0, 90]],
  [['wings', .5, .5, 120], ['pebbles', .35, 0, 400], ['breath', .5, .5, 120]],
  [['owl', .5, .4, 200], ['frog', .25, 0, 500], ['drops', .35, 0, 150]],
  [['hawk', .4, .6, 1200], ['bamboo', .4, 0, 300], ['leaves', .5, .3, 150]],
  [['comet', .35, .6, 1500], ['ice', .3, .15, 800], ['aurora', .3, .5, 1500]],
];
/** Turns a recording, in place, into one without a beginning and an end: its last second fades over into its first. Returns how many seconds one round takes. */
export function endless(channels, rate, over = 1.2, trim = .06) {
  const n = channels[0].length, a = Math.round(trim * rate), o = Math.min(Math.round(over * rate), (n - 2 * a) >> 2), round = n - 2 * a - o;
  for (const x of channels) for (let i = 0; i < round; i++) x[i] = i < o ? x[a + i] * Math.sin(i / o * Math.PI / 2) + x[a + round + i] * Math.cos(i / o * Math.PI / 2) : x[a + i];
  return round / rate;
}
/** The air of the six worlds: water, grass, wind, and whoever lives there. As long as a world is grey you hear it as if through a wall. With its colours it opens up, and somebody answers. */
export class Air {
  constructor(audio) {
    this.audio = audio; this.rand = rng(41); this.round = new WeakMap(); this.at = -1; this.bed = this.wind = this.cloak = null; this.wide = false; this.next = 0; this.last = null;
    this.shelf = new Shelf((n) => `./assets/air/${n}.mp3`, 20, (b) => { if (b.duration > 8) this.round.set(b, endless(Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)), b.sampleRate)); });
  }
  need(world) { this.shelf.need(`${world}-bed`, 'fly-wind', 'fly-cloak', 'fly-open', 'fly-fold', ...LIFE[world].map(([n]) => `${world}-${n}`)); }
  /** Is somebody there who can answer? */
  lives(world) { return LIFE[world].some(([n]) => this.shelf.has(`${world}-${n}`)); }
  /** A recording that goes on for ever, twice at once: a little slower on one side than on the other, so that it takes minutes until the same moments meet again. */
  loop(name) {
    const b = this.shelf.take(name), end = b && this.round.get(b); if (!end) return null; const c = this.audio.ctx, f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0; f.connect(g).connect(this.audio.soundBus);
    const both = [[1, -.4, 0], [.87, .4, .5]].map(([slow, pan, from]) => { const s = c.createBufferSource(), p = c.createStereoPanner(); s.buffer = b; s.loop = true; s.loopEnd = end; s.playbackRate.value = slow; p.pan.value = pan; s.connect(p).connect(f); s.start(0, from * end); return [s, slow]; });
    return { last: {}, loud: AIR[name][2], g: g.gain, f: f.frequency, r: { setTargetAtTime(v, t, tc) { for (const [s, slow] of both) s.playbackRate.setTargetAtTime(v * slow, t, tc); } }, stop(t) { g.gain.setTargetAtTime(0, t, .8); for (const [s] of both) s.stop(t + 5); } };
  }
  /** after: so many seconds from now. */
  play(name, { v = 1, pan = 0, low = 40, rate = 1, after = 0, out = this.audio.far } = {}) {
    const a = this.audio, b = this.shelf.take(name); if (!b || !a.ready) return false; const c = a.ctx, t = a.now + after, [from, to, loud] = AIR[name], sec = (to - from) / rate, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate; f.type = 'highpass'; f.frequency.value = low; p.pan.value = pan;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud * v, t + .012); g.gain.setValueAtTime(loud * v, t + Math.max(.02, sec - .15)); g.gain.linearRampToValueAtTime(0, t + sec); s.connect(f).connect(g).connect(p).connect(out); s.start(t, from); s.stop(t + sec + .02); return true;
  }
  /** Every frame. colour: how much of its colours the world has back. */
  update(now, { world, colour = 1, run = null, lost = false }) {
    const a = this.audio, sky = !!run?.sky && !run.grounded, high = sky ? clamp(run.y / 9) : 0; if (world !== this.at) { this.at = world; this.need(world); this.bed?.stop(now); this.bed = null; this.next = Math.max(this.next, now + 2); } this.bed ||= this.loop(`${world}-bed`);
    if (this.bed) { a.set(this.bed, 'f', 380 * 45 ** colour, now, .4); a.set(this.bed, 'g', this.bed.loud * (run ? .28 : .24) * (.4 + .6 * colour) * (1 - .6 * high) * (lost ? .3 : 1), now, .9); } this.fly(now, run, lost); if (now >= this.next) this.call(now, world, colour, sky, !!run);
  }
  /** Wind past your ears, as fast as you are, and behind you the cloak, for as long as it is open. */
  fly(now, run, lost) {
    const a = this.audio, up = !!run && !run.grounded && !lost && run.phase === 'run', wide = up && run.gliding, fast = up ? clamp((run.v - 8) / 13) : 0, down = up ? clamp(-run.vy / 10) : 0; this.wind ||= run && this.loop('fly-wind'); this.cloak ||= run && this.loop('fly-cloak');
    if (this.wind) { a.set(this.wind, 'g', up ? this.wind.loud * (.05 + .15 * fast + .15 * down + (wide ? .04 : 0)) : 0, now, up ? .14 : .22); a.set(this.wind, 'f', 1400 + 9000 * fast + 6000 * down, now, .14); a.set(this.wind, 'r', .84 + .22 * fast + .22 * down, now, .2); }
    if (this.cloak) { a.set(this.cloak, 'g', wide ? this.cloak.loud * (.07 + .09 * fast + .08 * clamp(Math.abs(run.lean) / .6)) : 0, now, wide ? .16 : .06); a.set(this.cloak, 'f', 5200 + 6000 * fast, now, .2); a.set(this.cloak, 'r', .86 + .34 * fast, now, .2); }
    if (wide !== this.wide) { this.wide = wide; if (up) this.play(wide ? 'fly-open' : 'fly-fold', { v: (wide ? .55 : .3) * (.6 + .4 * fast), rate: .94 + this.rand() * .12, low: 60, out: a.near }); }
  }
  /** Somebody who lives here is heard, from another side than the last time. */
  call(now, world, colour, sky, busy) {
    const r = this.rand; this.next = now + (busy ? 3.5 : 5) + r() * 6; if (colour < .4) return; const here = LIFE[world].filter(([, path, high]) => (sky ? high : path)), others = here.filter(([n]) => n !== this.last), some = others.length ? others : here, one = some[Math.floor(r() * some.length)]; if (!one) return;
    const [n, path, high, low] = one, side = this.side = -(this.side || 1); if (this.play(`${world}-${n}`, { v: (sky ? high : path) * (.65 + .35 * r()) * clamp((colour - .25) / .5), pan: side * (.3 + .55 * r()), low, rate: .94 + .12 * r() })) this.last = n;
  }
}
