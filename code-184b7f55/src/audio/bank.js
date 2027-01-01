/** Instruments are prepared in the background, before the first tap allows any sound. */
export class Bank {
  constructor() { this.raw = new Map(); this.buffers = new Map(); this.waiting = new Map(); try { this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); this.worker.onmessage = ({ data }) => this.arrive(data.name, data.list); this.worker.onerror = (e) => { e.preventDefault?.(); this.fallback(); }; } catch { this.worker = null; } }
  arrive(name, list) { this.raw.set(name, list); this.waiting.get(name)?.done(list); }
  async fallback() { if (!this.worker) return; this.worker = null; for (const [name, w] of this.waiting) if (!this.raw.has(name)) this.compute(name, w); }
  async compute(name) { const { VOICES } = await import('./dsp.js'); await new Promise((r) => setTimeout(r, 30)); if (this.raw.has(name)) return; const [voice, rate] = name.split('@'); this.arrive(name, VOICES[voice](+rate || undefined)); }
  need(...names) { return Promise.all(names.map((name) => { let w = this.waiting.get(name); if (!w) { w = {}; w.ready = new Promise((r) => { w.done = r; }); this.waiting.set(name, w); if (this.worker) this.worker.postMessage(name); else this.compute(name); } return w.ready; })); }
  /** Nearest prepared note and the rate that tunes it. */
  note(ctx, name, midi) { const list = this.make(ctx, name); if (!list) return null; let best = list[0]; for (const n of list) if (Math.abs(n.base - midi) < Math.abs(best.base - midi)) best = n; return { buffer: best.buffer, rate: 2 ** ((midi - best.base) / 12), loop: best.loop }; }
  hit(ctx, name, set = 'kit') { return this.make(ctx, set)?.find((n) => n.name === name)?.buffer || null; }
  make(ctx, name) { if (this.buffers.has(name)) return this.buffers.get(name); const raw = this.raw.get(name); if (!raw) return null; const list = raw.map((n) => { const b = ctx.createBuffer(n.data.length, n.data[0].length, n.sr); n.data.forEach((d, i) => b.copyToChannel(d, i)); return { base: n.base, name: n.name, loop: !!n.loop, buffer: b }; }); this.buffers.set(name, list); return list; }
}
