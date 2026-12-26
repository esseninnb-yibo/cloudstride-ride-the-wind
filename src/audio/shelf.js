/** Recordings on a shelf. They are fetched when somebody may need them soon, and made playable at once, before the first tap allows any sound: whoever taps for the first time hears the very first of them, too. url: name to address. keep: how many stay ready; the one that was used longest ago goes first. treat: what to do with every recording before it is heard for the first time. */
export class Shelf {
  constructor(url, keep = 1e9, treat = null) { this.url = url; this.keep = keep; this.treat = treat; this.raw = new Map(); this.made = new Map(); this.making = new Set(); }
  open(ctx) { this.ctx = ctx; for (const n of this.raw.keys()) this.make(n); }
  /** Until there is a player, something that can only read. */
  get reader() { const Quiet = globalThis.OfflineAudioContext; return this.ctx || (this.quiet ||= Quiet && new Quiet(1, 1, 48000)); }
  /** What cannot be loaded stays silent, and is tried again the next time. */
  need(...names) { for (const n of names) if (n && !this.made.has(n) && !this.raw.has(n)) { this.raw.set(n, fetch(this.url(n)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)); this.make(n); } }
  async make(n) {
    if (this.making.has(n)) return; this.making.add(n); const data = await this.raw.get(n); this.making.delete(n); if (!data) return void this.raw.delete(n); const reader = this.reader; if (!reader || this.made.has(n)) return;
    try { const buffer = await reader.decodeAudioData(data.slice(0)); this.treat?.(buffer); this.raw.delete(n); this.made.set(n, buffer); if (this.made.size > this.keep) this.made.delete(this.made.keys().next().value); } catch { this.raw.delete(n); }
  }
  has(n) { return this.made.has(n); }
  take(n) { const b = this.made.get(n); if (b) { this.made.delete(n); this.made.set(n, b); } return b; }
}
