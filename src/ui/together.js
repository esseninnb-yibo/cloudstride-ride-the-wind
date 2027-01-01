import { h, icon } from './dom.js';
import { t } from '../data/strings.js';
import { TEAM } from '../data/cloaks.js';
import { roundCourse } from '../data/rounds.js';
import { HOMING } from '../game/save.js';
import { plus, still } from '../game/moved.js';
import { LEAST, MOST } from '../game/party.js';
import { fit } from '../camera/fit.js';
import { constellation } from './stars.js';
import { about, beads, countUp, dayOf, eased, lamps, moves, num, pieces, placeName, playerName, spell } from './names.js';
const ROOM = 6;       // so many lanterns fit beside a name
import { lead, other, out, page, small, wayOf, whole, word } from './far.js';

/**
 * Two to four people take turns: how many are you, one light for all or against each other, whose turn is it, and how did it end. There is one version of these pages for everybody, large enough to be
 * read by the whole room: with keys or a finger the lit choice is pressed, in front of a camera it is taken with open arms.
 * Each page returns what tell() needs to keep it alive.
 */
const pill = (who) => h('span.pill', { style: { background: TEAM[who].sign, color: TEAM[who].ink } }, playerName(who));
const token = (ride) => { if (!ride.pose) return h('i.token', { style: { background: TEAM[ride.who].sign } }); const c = h('canvas.token', { width: 160, height: 160 }); constellation(c.getContext('2d'), ride.pose, 80, 80, 78, { time: 1, rim: TEAM[ride.who].sign }); return c; };
/** Everybody in the order of this round. wins: rounds won so far. */
const crowd = (p) => h('div.team', {}, p.order.map((who) => { const e = pill(who); e.classList.add('there'); if (p.wins[who]) e.append(icon('star'), String(p.wins[who])); return e; }));
const how = (S) => h('p.tag', {}, t('party.how'));
/** A name, and at the end of a round below it what this player has done with arms and knees. */
const called = (ride, did) => h('span', {}, playerName(ride.who), eased(ride), did && moves(did).length ? h('small', {}, moves(did, 'moved.seat').join(' · ')) : null), effort = (list) => list.reduce((a, r) => plus(a, r.did), still());
/** One player on the board. fresh: the score counts up, at seconds after the page came. */
const line = (ride, { wins = 0, fresh = false, at = 0, did = null } = {}) => { const score = h('strong', {}, fresh ? '0' : num(ride.score)); if (fresh) countUp(score, ride.score, at * 1000); return h('li' + (ride.place === 1 ? '.best' : ''), { style: { animationDelay: at + 's' } }, h('b', {}, ride.place), token(ride), called(ride, did), score, wins ? h('em', { 'aria-label': t('party.won') }, icon('star'), '×' + wins) : null); };
/** For whoever stands at the computer: the camera on or off, the way out, the whole screen. */
const corner = (S, here) => { const c = S.game.camera, { label, go, ic } = out(S); return [c.on ? word(S, t('camera.stop'), () => { c.stop(); S[here](true); }) : c.exists && !['rank', 'relay'].includes(here) ? word(S, t('camera.menu'), () => S.game.cameraPage(here), 'body') : null, here === 'count' ? null : ['rank', 'relay'].includes(here) ? small(S, ic, label, go) : word(S, label, go, ic), whole(S)]; };       // at the end the row says it in words

export function countPage(S) {
  const g = S.game, sizes = Array.from({ length: MOST - LEAST + 1 }, (_, i) => LEAST + i), team = h('div.team', { 'aria-hidden': 'true' }, TEAM.map((_, i) => pill(i))), show = (n) => [...team.children].forEach((e, i) => e.classList.toggle('there', i < n));
  const row = lead(S, [{ label: t('back'), go: () => g.title() }, ...sizes.map((n) => ({ label: t('party.n', { n }), go: () => g.crewOf(n) }))], 1 + sizes.indexOf(g.crew), (at) => show(sizes[at - 1] || 0)); show(g.crew);
  page(S, 'count', 'hall', corner(S, 'count'), h('div.show.turns', {}, h('small.label', {}, t('party.menu')), h('h2.call', {}, t('party.ask')), team), row, () => g.title()); return { row, way: row.kind, age: 0 };
}
/** For each other, or against each other? */
export function modePage(S) {
  const g = S.game, row = lead(S, [{ label: t('back'), go: () => g.together() }, { label: t('relay.menu'), note: t('relay.note'), go: () => g.share() }, { label: t('party.duel'), note: t('party.duelNote'), go: () => g.deal() }], 1);
  page(S, 'mode', 'hall', corner(S, 'mode'), h('div.show.turns', {}, h('small.label', {}, t('party.n', { n: g.crew })), h('h2.call', {}, t('party.mode')), h('div.team', { 'aria-hidden': 'true' }, Array.from({ length: g.crew }, (_, i) => { const e = pill(i); e.classList.add('there'); return e; }))), row, () => g.together()); return { row, way: row.kind, age: 0 };
}
/** The lanterns that a crew has lit so far, each in the colour of whoever brought the light to it. */
const string = (p) => beads(p.legs.flatMap((l) => Array(l.lanterns).fill({ tone: TEAM[l.who].sign, storm: l.lanterns > 1 })));
export function turnPage(S, ready) {
  const g = S.game, p = g.party, c = g.camera, last = p.rides.at(-1), one = p.relay, fresh = !last && !p.round, ways = ['gentle', 'standard'].map((level, i) => ({ label: t((one ? ['relay.gently', 'relay.take'] : ['party.gently', 'party.fly'])[i]), off: true, go: () => g.setOut(level) }));
  // The way back stands to the left as on the pages before. In front of a camera only until somebody has flown: a child that plays with its arms shall not end the round of all the others.
  const leave = fresh ? { label: t('back'), free: true, go: () => g.crewOf(p.size) } : one ? out(S) : other(S), items = fresh || !c.on ? [leave, ...ways] : ways, row = lead(S, items, items.length - (g.level === 'gentle' ? 2 : 1), null, { eager: true });       // how you flew the last time is lit
  page(S, 'turn', 'hall', corner(S, 'turn'), h('div.show.turns', {}, h('small.label', {}, one ? t('relay.menu') : `${t('party.round', { n: p.round + 1 })} · ${placeName(roundCourse(p.round).world)}`), h('h2.call', {}, pill(p.now), ' ', t(last ? 'party.turn' : 'party.first')), one ? (p.lanterns ? h('div.lit', {}, string(p), h('p.tag', {}, t(g.homed ? 'homing.new' : 'relay.soFar', { n: lamps(p.lanterns) }))) : h('p.tag', {}, t('relay.how'))) : last ? h('ol.board', {}, p.ranking.map((r) => line(r, { fresh: r.who === last.who }))) : p.round ? crowd(p) : how(S)), row, leave.go); if (c.on) c.reader.meet();
  const now = { row, way: row.kind, age: 0, ready, pause: last && c.on ? (one ? 2 : 2.6) : .5, say: items.map((it) => it.label), need: '', want: '', since: 0 }; turning(now, 0, g, c, c.reader); return now;       // the one who has just landed is still there, perhaps with both arms in the air: the next ride waits a moment, and the page says so from its first picture on
}
/** Everybody has flown. The places are called from the last to the first. shown: they have been called already. */
export function rankPage(S, shown) {
  const g = S.game, p = g.party, all = p.ranking, best = all.filter((r) => r.place === 1), sum = effort(all), step = .55, end = all.length * step + .2, next = { label: t('party.more'), note: placeName(roundCourse(p.round + 1).world), off: !shown, go: () => g.nextRound() }, row = lead(S, [out(S), next, other(S)], 1);
  page(S, 'rank', 'hall', corner(S, 'rank'), h('div.show.turns' + (shown ? '' : '.calls'), {}, h('small.label', {}, t('party.round', { n: p.round + 1 }), sum.seconds ? ` · ${t('moved.all', { time: spell(sum.seconds) })}` : null), h('h2.call', { style: { animationDelay: end + 's' } }, best.length > 1 ? t('party.tie') : [pill(best[0].who), ' ', t('party.wins')]), h('ol.board', {}, all.map((r, i) => line(r, { did: r.did, fresh: !shown, at: (all.length - 1 - i) * step, wins: p.round || best.length > 1 ? p.wins[r.who] : 0 })))), row, () => g.title());
  return { row, way: row.kind, age: shown ? 99 : 0, next, end, step, rung: shown ? all.length : 0 };
}

/** The light has gone out: what all of you have done together. Nobody is first here, and nobody last. */
export function relayPage(S, shown) {
  const g = S.game, p = g.party, n = p.lanterns, sum = effort(p.shares), next = { label: t('again'), note: t('relay.begins', { name: playerName(p.now) }), off: !shown, go: () => g.share(true) }, row = lead(S, [out(S), next, other(S)], 1);
  page(S, 'relay', 'hall', corner(S, 'relay'), h('div.show.turns', {}, h('small.label', {}, sum.seconds ? t('moved.all', { time: spell(sum.seconds) }) : t('relay.menu'), g.news.best && n ? h('span.flag', {}, t('newBest')) : null), h('h2.call', {}, n ? t('relay.done', { n: lamps(n) }) : t('relay.none')), h('ol.board.shares', {}, p.shares.filter((a) => a.legs).map((a) => h('li', {}, h('i.token', { style: { background: TEAM[a.who].sign } }), called(a, a.did), a.lanterns > ROOM ? h('strong', {}, icon('lamp'), a.lanterns) : beads(p.legs.filter((l) => l.who === a.who).flatMap((l) => Array(l.lanterns).fill({ storm: l.lanterns > 1 }))), h('em', {}, a.did.seconds ? spell(a.did.seconds) : t('metres', { n: num(a.metres) }))))), homing(g)), row, () => g.title()); return { row, way: row.kind, age: shown ? 99 : 0, next, end: .9 };
}
/** What the lanterns are for: every one shows the lost family of the whale the way home. */
export function homing(g) {
  const { whales, home, left } = g.news; return h('p.homing' + (home ? '.new' : ''), {}, h('span.pod', { 'aria-hidden': 'true' }, HOMING.map((_, i) => { const e = icon('whale'); if (i < whales) e.classList.add('here'); if (i < whales && i >= whales - home) e.classList.add('come'); return e; })), h('span', {}, home ? t('homing.new') : left ? t(whales ? 'homing.left' : 'homing.first', { n: lamps(left) }) : t('homing.all')));
}

/** What you have done with your body in this ride, and what your traveler has done today if there was more than this one; about how many kilocalories, for a traveler with a weight. */
export function moved(g, who, did) {
  if (!did) return null; const kg = g.save.data.weight[who], more = g.save.moved(who).seconds > did.seconds + 1;
  return h('p.moved', {}, h('span', {}, pieces([t('moved.ride', { time: spell(did.seconds) }), ...moves(did)])), kg || more ? h('span', {}, kg ? [h('b', {}, t('moved.kcal', { n: about(kg, did) })), ' '] : null, more ? h('span', {}, t('moved.whose', { name: t('travelers.' + who)[0], day: dayOf(g.save, who) })) : null) : null);
}

/** Every frame of these pages. Returns the figure that the traveler should follow. */
export function tell(S, p, dt) {
  const g = S.game, c = g.camera, r = c.reader; if (wayOf(S) !== p.way) { S[S.name](true); return null; } p.age += dt;       // a camera has come or gone: the same page, for other hands
  if (S.name === 'rank') { const n = g.party.size; for (; p.rung < n && p.age > p.rung * p.step + .25; p.rung++) g.audio.chime(p.rung + 6 - n); if (p.age >= p.end) g.cheers(); } if (p.next?.off && p.age > p.end + 1.6) { p.next.off = false; p.row.light(p.row.at); }       // the way on opens last: some will have their arms in the air
  if (S.name === 'turn') turning(p, dt, g, c, r); return c.on && r.seen && !g.party?.called ? r : null;
}
/** The bottom row says the next step, until whoever stands there stands well. Then there are two ways to set out. */
function turning(p, dt, g, c, r) {
  const row = p.row, wait = (label, note) => { row.hold(true, true); row.tell(label, note, { off: true, move: 'still' }); }, go = (note, off = false) => { row.hold(off); if (!row.items[row.at].free) row.tell(p.say[row.at], note, { off }); };
  if (!p.ready) p.age = Math.min(p.age, p.pause - .1); if (!c.on) return go(p.way === 'touch' && g.party.rides.length ? t('party.pass') : '', p.age < p.pause); const k = c.kind, others = g.party.rides.length > 0, need = fit(k, r.seen ? r.points : null, c.aspect); if (need !== p.need) { p.need = need; p.since = 0; } p.since += dt; if (p.since > .3) p.want = p.need;
  if (p.age < p.pause) { r.meet(); wait(t('party.swap'), t('party.aside')); } else if (!r.seen) wait(t(`far.come.${k}`), k === 'body' && others ? t('party.aside') : ''); else if (!r.settled) wait(t(`far.do.still.${k}`), t(`far.do.stillNote.${k}`)); else go(r.wide && !g.wave.ready ? t(`far.first.${k}`) : p.want ? t(`far.fit.${p.want}`) : k === 'body' && others && p.age > 9 ? t('party.aside') : '');       // still here: perhaps the camera follows somebody beside them
}
