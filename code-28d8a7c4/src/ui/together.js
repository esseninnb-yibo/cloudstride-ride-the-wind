import { h, icon } from './dom.js';
import { t } from '../data/strings.js';
import { TEAM } from '../data/cloaks.js';
import { roundCourse } from '../data/rounds.js';
import { LEAST, MOST } from '../game/party.js';
import { fit } from '../camera/fit.js';
import { constellation } from './stars.js';
import { countUp, num, placeName, playerName } from './names.js';
import { lead, page, wayOf, whole, word } from './far.js';

/**
 * Two to four people take turns: how many are you, whose turn is it, who has won. There is one version of these pages for everybody, large enough to be
 * read by the whole room: with keys or a finger the lit choice is pressed, in front of a camera it is taken with open arms.
 * Each page returns what tell() needs to keep it alive.
 */
const pill = (who) => h('span.pill', { style: { background: TEAM[who].sign, color: TEAM[who].ink } }, playerName(who));
const token = (ride) => { if (!ride.pose) return h('i.token', { style: { background: TEAM[ride.who].sign } }); const c = h('canvas.token', { width: 160, height: 160 }); constellation(c.getContext('2d'), ride.pose, 80, 80, 78, { time: 1, rim: TEAM[ride.who].sign }); return c; };
/** Everybody in the order of this round. wins: rounds won so far. */
const crowd = (p) => h('div.team', {}, p.order.map((who) => { const e = pill(who); e.classList.add('there'); if (p.wins[who]) e.append(icon('star'), String(p.wins[who])); return e; }));
const how = (S) => h('p.tag', {}, t(S.game.camera.on ? 'party.stars' : 'party.how'));
/** One player on the board. fresh: the score counts up, at seconds after the page came. */
const line = (ride, { wins = 0, fresh = false, at = 0 } = {}) => { const score = h('strong', {}, fresh ? '0' : num(ride.score)); if (fresh) countUp(score, ride.score, at * 1000); return h('li' + (ride.place === 1 ? '.best' : ''), { style: { animationDelay: at + 's' } }, h('b', {}, ride.place), token(ride), h('span', {}, playerName(ride.who)), score, wins ? h('em', { 'aria-label': t('party.won') }, icon('star'), '×' + wins) : null); };
/** For whoever stands at the computer: the camera on or off, the way out, the whole screen. */
const corner = (S, here) => { const c = S.game.camera; return [c.on ? word(S, t('camera.stop'), () => { c.stop(); S[here](true); }) : c.exists && here !== 'rank' ? word(S, t('camera.menu'), () => S.game.cameraPage(here), 'body') : null, here === 'count' ? null : word(S, t('leave'), () => S.game.title()), whole(S)]; };

export function countPage(S) {
  const g = S.game, sizes = Array.from({ length: MOST - LEAST + 1 }, (_, i) => LEAST + i), team = h('div.team', { 'aria-hidden': 'true' }, TEAM.map((_, i) => pill(i))), show = (n) => [...team.children].forEach((e, i) => e.classList.toggle('there', i < n));
  const row = lead(S, [{ label: t('back'), go: () => g.title() }, ...sizes.map((n) => ({ label: t('party.n', { n }), go: () => g.deal(n) }))], 1 + sizes.indexOf(g.crew), (at) => show(sizes[at - 1] || 0)); show(g.crew);
  page(S, 'count', 'hall', corner(S, 'count'), h('div.show.turns', {}, h('small.label', {}, t('party.menu')), h('h2.call', {}, t('party.ask')), team, how(S)), row, () => g.title()); return { row, way: row.kind, age: 0 };
}
export function turnPage(S, ready) {
  const g = S.game, p = g.party, c = g.camera, last = p.rides.at(-1), row = lead(S, [{ label: '', off: true, go: () => g.fly() }], 0);
  page(S, 'turn', 'hall', corner(S, 'turn'), h('div.show.turns', {}, h('small.label', {}, `${t('party.round', { n: p.round + 1 })} · ${placeName(roundCourse(p.round).world)}`), h('h2.call', {}, pill(p.now), ' ', t(last ? 'party.turn' : 'party.first')), last ? h('ol.board', {}, p.ranking.map((r) => line(r, { fresh: r.who === last.who }))) : p.round ? crowd(p) : how(S)), row, () => g.together()); if (c.on) c.reader.meet();
  return { row, way: row.kind, age: 0, ready, pause: last && c.on ? 2.6 : .5, need: '', want: '', since: 0 };       // the one who has just landed is still there, perhaps with both arms in the air: the next ride waits a moment
}
/** Everybody has flown. The places are called from the last to the first. shown: they have been called already. */
export function rankPage(S, shown) {
  const g = S.game, p = g.party, all = p.ranking, best = all.filter((r) => r.place === 1), step = .55, end = all.length * step + .2, next = { label: t('party.more'), note: placeName(roundCourse(p.round + 1).world), off: !shown, go: () => g.nextRound() }, row = lead(S, [{ label: t('leave'), go: () => g.title() }, next, { label: t('party.count'), go: () => g.together() }], 1);
  page(S, 'rank', 'hall', corner(S, 'rank'), h('div.show.turns' + (shown ? '' : '.calls'), {}, h('small.label', {}, t('party.round', { n: p.round + 1 })), h('h2.call', { style: { animationDelay: end + 's' } }, best.length > 1 ? t('party.tie') : [pill(best[0].who), ' ', t('party.wins')]), h('ol.board', {}, all.map((r, i) => line(r, { fresh: !shown, at: (all.length - 1 - i) * step, wins: p.round || best.length > 1 ? p.wins[r.who] : 0 })))), row, () => g.title());
  return { row, way: row.kind, age: shown ? 99 : 0, next, end, step, rung: shown ? all.length : 0 };
}

/** Every frame of these pages. Returns the figure that the traveler should follow. */
export function tell(S, p, dt) {
  const g = S.game, c = g.camera, r = c.reader; if (wayOf(S) !== p.way) { S[S.name](true); return null; } p.age += dt;       // a camera has come or gone: the same page, for other hands
  if (S.name === 'rank') { const n = g.party.size; for (; p.rung < n && p.age > p.rung * p.step + .25; p.rung++) g.audio.chime(p.rung + 6 - n); if (p.age >= p.end) g.cheers(); if (p.next.off && p.age > p.end + 1.6) { p.next.off = false; p.row.light(p.row.at); } }       // the way on opens last: some will have their arms in the air
  if (S.name === 'turn') turning(p, dt, g, c, r); return c.on && r.seen && !g.party?.called ? r : null;
}
/** The bottom row says the next step, until whoever stands there stands well. */
function turning(p, dt, g, c, r) {
  if (!p.ready) p.age = Math.min(p.age, p.pause - .1); if (!c.on) return p.row.tell(t('party.fly'), p.way === 'touch' && g.party.rides.length ? t('party.pass') : '', { off: p.age < p.pause }); const k = c.kind, others = g.party.rides.length > 0, still = { off: true, move: 'still' }, need = fit(k, r.seen ? r.points : null, c.aspect); if (need !== p.need) { p.need = need; p.since = 0; } p.since += dt; if (p.since > .3) p.want = p.need;
  if (p.age < p.pause) { r.meet(); p.row.tell(t('party.swap'), t('party.aside'), still); } else if (!r.seen) p.row.tell(t(`far.come.${k}`), k === 'body' && others ? t('party.aside') : '', still); else if (!r.settled) p.row.tell(t(`far.do.still.${k}`), t(`far.do.stillNote.${k}`), still); else p.row.tell(t('party.fly'), r.wide && !g.wave.ready ? t(`far.first.${k}`) : p.want ? t(`far.fit.${p.want}`) : k === 'body' && others && p.age > 9 ? t('party.aside') : '', {});       // still here: perhaps the camera follows somebody beside them
}
