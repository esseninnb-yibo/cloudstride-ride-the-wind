import { GUIDE, SAID, TALK } from '../data/lines.js';
import { language } from '../data/strings.js';
import { JOURNEY } from './save.js';
import { hangs } from '../core/course.js';

const STORY = 3, ADVICE = 2, REMARK = 1;
const REST = 12, AGAIN = 19, PAUSE = 3.5;       // seconds between two remarks, on the first try of a stage and on later ones; and between a remark and whatever was said before
/** What a traveler may say something about, and how often they do when it happens. Each of these comes at most once in a ride. */
const CHANCE = { leap: .22, ring: 1, swoop: .3, surge: .6, perfect: .5, close: 1, save: 1, bump: .8, feather: .8, storm: .85, lantern: .6, strike: .7, under: .7 }, WORD = { swoop: 'dive', surge: 'wind' };
const hanging = (run, sec) => run.course?.obstacles.some((o) => hangs(o) && o.s > run.s + .2 && o.s < run.s + sec * run.v);
const reading = (text) => Math.max(1.8, text.length * (language() === 'zh' ? .17 : .062));
/**
 * Who says what, and when. One voice at a time: the story comes before advice, advice before a remark, and nobody remarks on anything while a hint asks for a move.
 * mouth: audio/voice.js. page: the words under the picture, ui/speech.js; only what cannot be read elsewhere on the screen is written there.
 */
export class Talk {
  constructor(mouth, page, random = Math.random) { this.mouth = mouth; this.page = page; this.random = random; this.t = 0; this.free = this.until = 0; this.queue = []; this.now = null; this.told = new Set(); this.last = new Map(); this.bags = new Map(); this.ride = null; this.asked = null; this.hint = false; this.cheered = 0; }

  // --- one voice at a time --------------------------------------------------------------
  /** rank: what is more important. wait: so many seconds later nobody needs it any more. shown: write the words under the picture. cut: whoever speaks stops, unless they are more important. gap: seconds of silence before it. after: not before so many seconds have passed. */
  say(name, { rank = ADVICE, wait = 2, shown = false, cut = false, gap = .3, after = 0 } = {}) {
    if (!SAID[name]) return false; if (rank === ADVICE && this.t - (this.last.get(SAID[name][0]) ?? -99) < 30) return false;       // a stage may have said the same thing a moment ago
    this.queue = this.queue.filter((x) => x.rank > rank || (x.rank === rank && !cut)); this.queue.push({ name, rank, shown, gap, from: this.t + after, till: this.t + after + wait }); this.mouth.need(name); if (cut && this.now && this.now.rank <= rank) this.quiet(); return true;
  }
  /** Whoever speaks stops. */
  quiet() { if (this.now) this.mouth.stop(); this.now = null; this.free = Math.min(this.free, this.t); this.fold(); }
  /** Another page, another ride: nothing of it matters any more. */
  hush() { this.quiet(); this.queue = []; this.asked = null; }
  fold() { if (this.until) this.page.hide(); this.until = 0; }
  /** Every frame, on every page. */
  tick(dt) {
    this.t += dt; if (this.now && this.t >= this.free) this.now = null; if (this.until && (this.t >= this.until || this.hint)) this.fold();       // the hint needs the place of the words
    if (this.now || !this.queue.length) return; const next = this.queue.reduce((a, b) => (b.rank > a.rank ? b : a)), late = this.t > next.till, drop = () => { this.queue = this.queue.filter((x) => x !== next); }, story = next.shown && next.rank === STORY;
    if (this.hint && next.shown) return void (late && drop()); if ((this.t < this.free + next.gap && !late) || this.t < next.from) return; const words = SAID[next.name][language() === 'zh' ? 1 : 0], ready = this.mouth.on && this.mouth.can(next.name); if (!ready && this.mouth.on && !late) return; drop();
    const sec = ready && !(late && next.rank < STORY) ? this.mouth.play(next.name) : 0; if (!sec && !story) return;       // what belongs to the story can be read even if nobody can speak
    const stay = Math.max(sec + .5, reading(words)); this.now = next; this.last.set(SAID[next.name][0], this.t); this.free = this.t + (sec || stay); if (next.shown) { this.page.show(next.name.split('/')[0], words); this.until = this.t + stay; } else this.fold();
  }
  /** Of several ways to say something the one that has not been heard for the longest time. */
  way(who, what) {
    const key = who + '/' + what; let bag = this.bags.get(key); if (!bag) this.bags.set(key, bag = { left: [], was: -1 }); if (!bag.left.length) { bag.left = TALK[who][what].map((_, i) => [this.random(), i]).sort((a, b) => a[0] - b[0]).map(([, i]) => i); if (bag.left.length > 1 && bag.left[0] === bag.was) bag.left.push(bag.left.shift()); } return `${key}-${bag.left[0]}`;
  }
  use(who, what) { const name = this.way(who, what), bag = this.bags.get(who + '/' + what); bag.was = bag.left.shift(); return name; }

  // --- on the way -----------------------------------------------------------------------
  /** Before the ride is built up: fetch what is said first. kind: s, f, w or p. body: 'body' or 'hand' for players in front of a camera. learning: advice is welcome. */
  prepare({ kind, id, who, body = null, learning = false, story = false }) {
    this.hush(); const own = 'sf'.includes(kind), stage = own ? kind + id : kind, first = !this.told.has(stage), line = { s: `line-${id}`, f: `fly-${id}`, w: 'windway', r: 'relay' }[kind], end = { s: `end-${id}`, f: `flown-${id}`, w: 'ended' }[kind]; this.told.add(stage);
    this.ride = { kind, who, body, learning, first, spoke: -99, falls: 0, done: new Set(), line: line && 'narrator/' + line, end: end && 'narrator/' + end, whale: own ? `${who}/whale-${JOURNEY.findIndex((p) => p.kind === kind && p.id === id)}` : null };
    if (story) this.mouth.need('narrator/prologue', 'narrator/homeward'); else if (first && line) this.mouth.need(this.ride.line);
  }
  /** The ride begins. story: right after the whale took the colours. */
  begin(story = false) {
    const r = this.ride; r.spoke = this.t; if (story) this.say('narrator/homeward', { rank: STORY, wait: 6, gap: .25 }); else if (r.first && r.line) this.say(r.line, { rank: STORY, wait: 2.5, shown: r.kind === 'w' });
    this.mouth.need(...['fall', 'back', 'low', 'won', 'perfect', 'close', 'save', 'bump', 'feather', 'wind', ...(r.kind === 's' ? ['leap', 'under'] : 'wr'.includes(r.kind) ? ['leap', 'ring', 'dive', 'storm', 'strike', 'lantern', 'under'] : ['sky', 'ring', 'dive'])].map((w) => this.way(r.who, w)), r.whale && !this.told.has(r.whale) ? r.whale : null, r.end);
  }
  /** Somebody else has taken the light: from now on their traveler speaks. */
  take(who) { const r = this.ride; if (!r) return; Object.assign(r, { who, spoke: this.t, done: new Set() }); this.mouth.need(...['taken', 'fall', 'back', 'low', 'close', 'bump', 'ring', 'dive', 'storm'].map((w) => this.way(who, w))); }
  named(id, body) { const g = GUIDE[id]; return !g ? null : Array.isArray(g) ? `narrator/${id}` : g[body] ? `narrator/${id}-${body}` : g.any ? `narrator/${id}-any` : null; }
  /** Advice of the narrator: once in a session, only while somebody is learning, and never for what they already do. */
  advise(id, run) { const r = this.ride; if (id === 'stay') id = 'duck'; const name = this.named(id, r.body); if (name && r.learning && !this.told.has(id) && !run.lessons?.[id] && this.say(name, { wait: id === 'lean' || id === 'sail' ? 3 : 1.2, gap: .2 })) this.told.add(id); }
  /** A traveler says something about what has just happened. sure: this is worth a word at any time. */
  remark(what, { wait = .4, gap = .2, sure = false } = {}) {
    const r = this.ride, word = WORD[what] || what; if (!sure && (r.done.has(word) || this.hint || this.now || this.queue.length || this.t - r.spoke < (r.first ? REST : AGAIN) || this.t - this.free < PAUSE || this.random() > CHANCE[what])) return; r.done.add(word); r.spoke = this.t; this.say(this.use(r.who, word), { rank: REMARK, wait, gap, shown: true });
  }
  event(e, run) {
    const r = this.ride; if (!r) return; switch (e.type) {
      case 'prompt': this.advise(e.id, run); break;
      case 'draft': if (r.kind === 'f' && r.first && run.time < 4) this.remark('sky', { sure: true, wait: 5, gap: .5 }); break;       // the first wind under the wings
      case 'ring': if (e.row === 4) this.remark('ring'); break;
      case 'leap': case 'swoop': case 'surge': case 'perfect': case 'close': case 'save': case 'bump': case 'feather': if (run.time > 5) this.remark(e.type); break; case 'under': if (!hanging(run, 1.6)) this.remark('under', { gap: .1 }); break;       // only once there is nothing more to duck under
      case 'fall': r.falls++; if (this.now?.rank === REMARK) this.quiet(); if (r.falls % 2) this.remark('fall', { sure: true, wait: .5, gap: .05 }); break;       // every other time
      case 'caught': if (run.petals === 1 && !run.relaxed && !run.mercy && !r.done.has('low')) this.remark('low', { sure: true, wait: 1.4 }); else if (r.falls === 1 || r.falls % 2 === 0) this.remark('back', { sure: true, wait: 1.4 }); break;
      case 'mark': if (e.id === 'whale' && r.whale && !this.told.has(r.whale)) { this.told.add(r.whale); r.spoke = this.t; this.say(r.whale, { rank: STORY, wait: 3, after: 2.2, shown: true }); } break;
      case 'bloom': if (e.wave === 2 && r.kind === 's' && r.first && !this.told.has('bloom')) { if (this.seen) this.told.add('bloom'); this.seen = true; this.remark('bloom', { sure: true, wait: 2.6, gap: .35 }); } break;       // the first two worlds that wake up
      case 'fork': if (!e.storm) break; this.remark('storm', { sure: !this.told.has('storm'), wait: 2.6, gap: .3 }); this.told.add('storm'); break; case 'strike': if (!e.hit && Math.abs(e.x - run.x) < 2.2) this.remark('strike', { gap: .4, wait: 1 }); break; case 'taken': this.remark('taken', { sure: true, wait: 1.5 }); break;
      case 'lantern': if (r.kind === 'w') this.remark('lantern', { sure: !this.told.has('lantern'), wait: 1.6, gap: .5 }); this.told.add('lantern'); break;
      case 'finish': this.remark('won', { sure: true, wait: 1.6 }); break;
    }
  }
  /** Others of its family swim beside the whale: once in a session somebody notices. */
  family() { const r = this.ride; if (!r || this.told.has('kin')) return; this.told.add('kin'); r.spoke = this.t; this.say(this.use(r.who, 'kin'), { rank: STORY, wait: 3, after: 3.4, shown: true }); }
  /** The page after a ride. body: somebody stands far away and wants to know how it goes on. */
  finished({ won, body = null }) {
    const r = this.ride, key = won || r.kind === 'w' ? r.end : 'narrator/gone'; if (key && (won || !this.told.has(key))) { this.told.add(key); this.say(key, { rank: STORY, wait: 2.5, gap: .4 }); } if (body && won && this.cheered++ < 2) this.say(`narrator/onward-${body}`, { wait: 12, gap: .7 });
  }

  // --- on the pages -----------------------------------------------------------------------
  /** What somebody in front of the camera should do now. Called on every frame, with the same word until it is done; said again if they are lost. */
  guide(id, body) {
    if (id !== this.asked) { this.asked = id; this.since = this.t; this.times = 0; this.queue = this.queue.filter((x) => x.rank !== ADVICE); if (this.now?.rank === ADVICE && this.free - this.t > .8) this.quiet(); } if (!id || this.t - this.since < .6 + this.times * 11 || this.times > 2) return;
    this.times++; const name = this.named(id, body); if (name) { this.last.delete(SAID[name][0]); this.say(name, { wait: 1.5, gap: .15 }); }
  }
  /** A traveler has been chosen. */
  pick(who) { this.say(this.use(who, 'pick'), { wait: 3, gap: 0, shown: true, cut: true }); }
}
