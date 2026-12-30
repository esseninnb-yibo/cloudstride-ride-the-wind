/** One breath, one line: a wind player who slides between notes and lets the vibrato bloom late. */
const KIND = {
  flute: { wave: [1, .26, .13, .045, .025, .012], breath: .30, rate: 5.1, vibrato: 13, late: .26, attack: .075, scoop: -28, open: 5.2, grace: 0 },
  whistle: { wave: [1, .10, .15, .02, .03, .01], breath: .18, rate: 5.9, vibrato: 9, late: .20, attack: .032, scoop: -12, open: 7, grace: .6 },
  reed: { wave: [1, .46, .30, .17, .09, .05, .03, .015], breath: .62, rate: 5.4, vibrato: 25, late: .30, attack: .055, scoop: -95, open: 4.6, grace: .25 },
};
export class Lead {
  constructor(ctx, out) { this.ctx = ctx; this.out = out; this.end = 0; this.last = 0; this.kind = null; }
  /** Build the player when the air sample is ready. */
  take({ kind = 'flute', dark = 0, air = 0 }, breath) {
    const key = kind + dark + air; if (this.key === key && this.hasBreath === !!breath) return; this.stop(); this.key = key; this.hasBreath = !!breath; const c = this.ctx, k = this.kind = { ...KIND[kind], dark, air };
    const re = new Float32Array(k.wave.length + 1), im = new Float32Array(k.wave.length + 1); k.wave.forEach((a, i) => { im[i + 1] = a; });
    this.osc = c.createOscillator(); this.osc.setPeriodicWave(c.createPeriodicWave(re, im)); this.vib = c.createOscillator(); this.vib.frequency.value = k.rate; this.depth = c.createGain(); this.depth.gain.value = 0; this.vib.connect(this.depth).connect(this.osc.detune);
    this.cut = c.createBiquadFilter(); this.cut.type = 'lowpass'; this.cut.Q.value = .5; this.env = c.createGain(); this.env.gain.value = 0; this.osc.connect(this.cut).connect(this.env).connect(this.out); this.osc.start(); this.vib.start(); this.nodes = [this.osc, this.vib];
    if (breath) { this.air = c.createBufferSource(); this.air.buffer = breath; this.air.loop = true; this.air.playbackRate.value = 1.5; this.band = c.createBiquadFilter(); this.band.type = 'bandpass'; this.band.Q.value = 7; this.puff = c.createGain(); this.puff.gain.value = 0; this.air.connect(this.band).connect(this.puff).connect(this.out); this.air.start(); this.nodes.push(this.air); }
  }
  note(t, midi, len, vel, rand = .5) {
    const k = this.kind; if (!k) return; const f = 440 * 2 ** ((midi - 69) / 12), legato = t - this.end < .03 && this.last, F = this.osc.frequency, G = this.env.gain, D = this.osc.detune, V = this.depth.gain, level = vel * (1 - Math.max(0, midi - 78) * .018), attack = k.attack * (k.air ? 1.7 : 1), out = Math.min(len * .45, k.air ? .22 : .13), stop = t + len;
    let on = t; if (k.grace && len > .34 && rand < k.grace && !k.air) { const g = f * 2 ** (2 / 12); F.setValueAtTime(g, t); on = t + .05; }
    if (legato) { F.setTargetAtTime(f, on, .013); G.setTargetAtTime(level * .74, t, .012); G.setTargetAtTime(level, t + .04, .045); } else { F.setValueAtTime(f, on); D.setValueAtTime(k.scoop, t); D.setTargetAtTime(0, t, .038); G.setValueAtTime(0, t); G.linearRampToValueAtTime(level, t + attack); }
    this.cut.frequency.setTargetAtTime(Math.min(9000, f * (k.dark ? 2.6 : k.open)), t, .03); V.setValueAtTime(0, t); if (len > k.late + .15) V.setTargetAtTime(k.vibrato, t + k.late, .16); V.setValueAtTime(0, stop - .004);
    G.setTargetAtTime(level * .82, t + Math.max(attack, .12), Math.max(.2, len * .6)); G.setTargetAtTime(0, stop - out * .55, out * .33);
    if (this.puff) { const p = level * k.breath * (k.air ? 1.5 : 1); this.band.frequency.setValueAtTime(Math.min(8000, f * 2), t); const P = this.puff.gain; P.setTargetAtTime(p * (legato ? 1.1 : 2.6), t, .010); P.setTargetAtTime(p * .55, t + .05, .06); P.setTargetAtTime(0, stop - out * .5, out * .35); }
    this.end = stop; this.last = midi;
  }
  /** Break off, for a fall or a new piece. */
  hush(t) { if (!this.kind) return; for (const p of [this.env.gain, this.puff?.gain, this.depth.gain]) if (p) { p.cancelScheduledValues(t); p.setTargetAtTime(0, t, .05); } this.osc.frequency.cancelScheduledValues(t); this.osc.detune.cancelScheduledValues(t); this.end = 0; this.last = 0; }
  stop() { for (const n of this.nodes || []) { try { n.stop(this.ctx.currentTime + .3); } catch { /* already silent */ } } if (this.env) { const t = this.ctx.currentTime; this.env.gain.cancelScheduledValues(t); this.env.gain.setTargetAtTime(0, t, .05); this.puff?.gain.cancelScheduledValues(t); this.puff?.gain.setTargetAtTime(0, t, .05); } this.nodes = []; this.kind = null; this.puff = null; this.end = 0; this.last = 0; }
}
