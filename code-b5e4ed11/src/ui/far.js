import { h, icon, ICONS } from './dom.js';
import { t } from '../data/strings.js';
import { fit } from '../camera/fit.js';
import { constellation, isPose } from './stars.js';
import { Glass, Sign } from './mirror.js';
import { Row } from './row.js';
import { bestOf, card, clock, countUp, lamps, lit, nameOf, num, plumes, rowNote, rowOf, stars, strung } from './names.js';
import { homing, moved } from './together.js';

/**
 * The pages for a player in front of a camera. They stand two metres away: a letter has to be twelve millimetres tall there, so a page says one thing
 * at a time, shows the move beside the words, and is worked with two signs: one arm shows the way to the next choice, both arms open say go.
 * The small buttons in the corner are for whoever stands at the computer.
 */
export const page = (S, name, spec, corner, body, row, back) => { const el = h('section.far-page.' + spec, {}, h('div.tools.near', {}, corner), body, row && !row.inside ? row.el : null); S.set(name, el, { row, back }); return el; };
export const small = (S, ic, label, go) => h('button.round', { title: label, 'aria-label': label, onclick: () => { S.game.audio.ui('tap'); go(); } }, icon(ic));
export const word = (S, label, go, ic = null) => h('button.quiet', { onclick: () => { S.game.audio.ui('tap'); go(); } }, ic && icon(ic), label);
/** The whole screen, for people who are far away from it. */
export const whole = (S, said) => { if (!document.fullscreenEnabled) return null; const b = small(S, 'full', t('far.whole'), () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())?.catch?.(() => {})); if (said) { b.className = 'quiet'; b.append(h('span.wordy', {}, t('far.whole'))); } return b; };
/** How this player presses a button: with the body, a hand, a finger or the keys. The practice page opens while the recogniser is still on its way. */
export const wayOf = (S) => (S.game.camera.seeing ? S.game.camera.kind : S.game.input.home === 'touch' ? 'touch' : 'keys');
export const lead = (S, items, at, turned = null, more = {}) => new Row(wayOf(S), items, { ...more, at, onTurn: (i) => { S.primary = S.row.main; S.game.audio.ui('tap'); turned?.(i); } });
/** The way out of wherever you are: to the main menu, or while lanterns burn, to what you have done. */
export const out = (S) => { const lit = S.game.burning; return { label: t(lit ? 'finish' : 'home'), ic: lit ? 'lamp' : 'home', free: true, go: () => S.game.quit() }; };
/** And to where you choose something else: another stage, or when people take turns, how many they are and what they play. */
export const other = (S) => (S.game.party ? { label: t('party.anew'), note: t('party.anewNote'), ic: 'two', free: true, go: () => S.game.together() } : { label: t('stages'), ic: 'map', go: () => S.game.stages() });
/** The level as one of the choices: it says which one you have and what it would become, and changes in its place. then: what else on the page changes with it. */
function level(S, then = null) {
  const g = S.game, other = () => (g.level === 'gentle' ? 'standard' : 'gentle'), label = () => [g.level === 'gentle' ? icon('leaf') : null, t('level.is', { level: t('level.' + g.level) })].filter(Boolean), note = () => t('level.to', { level: t('level.' + other()) });
  const it = { label: label(), note: note(), line: true, go: () => { g.audio.ui('tap'); g.choose(other()); it.b.replaceChildren(...label()); it.i.textContent = note(); then?.(); } }; return it;
}

const MOVES = { body: ['place', 'still', 'left', 'right', 'down', 'open'], hand: ['still', 'left', 'right', 'down', 'open'] }, HOLD = { place: .5, still: 0, left: .12, right: .12, down: .12, open: .3 }, SIGN = { down: 'duck' }, PATIENT = 8, PASS = 10;       // PASS: so many seconds a lean or a squat is asked for, then the page goes on without it
/** Practise in front of the looking glass: you on the left, the traveler who copies you on the right, and below, in large words, the one thing to do now. */
export function practicePage(S, from) {
  const g = S.game, c = g.camera, kind = c.kind, glass = new Glass(kind), done = from === 'pause' || !!g.practised[kind], steps = MOVES[kind].map((move) => { const sign = move === 'place' ? null : new Sign(kind, SIGN[move] || move); return { move, sign, held: 0, asked: 0, got: done, did: done, el: h('li' + (done ? '.done' : ''), {}, sign ? sign.canvas : icon('place')) }; });
  const back = () => { if (c.busy) c.stop(); g.backTo(from); }, other = kind === 'body' ? 'hand' : 'body', main = { label: '', off: true, go: () => g.depart(from) }, row = from === 'pause' ? lead(S, [{ label: t('far.more'), free: true, go: back }, main], 1, null, { eager: true }) : lead(S, [main], 0);       // whoever comes back into the picture may have left it because they want something else
  const p = { from, kind, glass, steps, row, main, done, far: true, want: '', need: '', since: 0, stay: 0 };
  page(S, 'camera', 'practise', [word(S, t('back'), back), word(S, t(`far.use.${other}`), () => { g.setting('eyes', other); c.start(other); S.camera(from); }), word(S, t('camera.stop'), () => { c.stop(); S.camera(from); }), whole(S, true)], h('div.show', {}, h('div.you', {}, glass.el, h('ol.steps', { 'aria-hidden': 'true' }, steps.map((s) => s.el)))), row, back);
  glass.other.onclick = () => { g.audio.ui('tap'); c.swap().then(() => { if (c.on) g.setting('lens', c.device); }); }; return p;
}
/** Every frame of the practice page. A hand that opens often nods as well: once the page asks for an open hand, it counts all the same. */
export function practise(S, p, time, dt) {
  const g = S.game, c = g.camera, k = p.kind, r = c.reader, live = c.on, seen = live && r.seen, need = live ? fit(k, seen ? r.points : null, c.aspect) : ''; if (need !== p.need) { p.need = need; p.since = 0; } p.since += dt; if (p.since > .3) p.want = p.need;       // advice that flickers helps nobody
  p.glass.update(c, time, live ? p.want : '');
  if (seen && !p.done) {
    p.stay += dt; const next = p.steps.find((s) => !s.got), asked = next?.move, now = { place: !p.want || p.stay > PATIENT, still: r.settled, left: r.settled && r.lean < -.6, right: r.settled && r.lean > .6, down: r.settled && r.down, open: r.settled && r.wide && (!r.down || asked === 'open') }, moved = p.steps.some((s) => s.did && !['place', 'still'].includes(s.move));
    p.steps.forEach((s, i) => { if (s.did) return; s.held = now[s.move] ? s.held + dt : 0; if (s.held > HOLD[s.move] || (s.move === 'place' && moved)) { s.did = s.got = true; s.el.classList.add('done'); g.audio.chime(i); } });
    if (next && !next.got && r.settled && ['left', 'right', 'down'].includes(asked) && (next.asked += dt) > PASS) next.got = true;       // on a chair, or with a camera that sees too little: nobody is kept here for ever, and the first ride teaches it again. Whoever does it later still gets the tick
    if (p.steps.every((s) => s.got)) { p.done = true; g.learned(k); }
  }
  const at = p.steps.find((s) => !s.got), say = (key) => t(`far.${key}.${k}`), [label, note, move] = !live ? [c.status === 'loading' ? t('camera.loading', { n: Math.round(c.progress * 100) }) : t('camera.asking'), t('far.meanwhile'), 'still'] : !seen ? [say('come'), p.from === 'pause' ? say('lost') : '', 'still'] : at?.move === 'place' ? [t(`far.fit.${p.want || 'good'}`), p.want ? t(`far.fit.${p.want}Note`) : '', 'still'] : at ? [say(`do.${at.move}`), at.move === 'still' || at.move === 'open' || at.move === 'down' ? say(`do.${at.move}Note`) : c.rate < 20 ? t('camera.dim') : '', SIGN[at.move] || at.move] : [t(p.from === 'pause' ? 'resume' : p.from === 'title' && g.challenge ? 'start' : 'onward'), r.wide && !S.game.wave.ready ? say('first') : p.want ? t(`far.fitFirst.${p.want}`) : say('go'), 'open'];
  const near = p.want === 'near' ? 'near' : ''; g.talk.guide(!live ? '' : !seen ? (p.from === 'pause' ? 'lost' : 'come') : at?.move === 'place' ? near : at ? at.move : near || (p.from === 'pause' ? 'onward' : 'begin'), k);       // the same in the narrator's voice: from two metres away listening is easier than reading
  if (!seen && p.row.main !== p.main.el) { p.row.turn(1); p.row.told = null; } if (p.row.main === p.main.el) p.row.tell(label, note, { off: !(seen && p.done), move }); p.steps.forEach((s) => { s.el.classList.toggle('now', s === at && seen); s.sign?.update(0, true); }); return live ? r : null;
}
/** The end of a ride: stars and score from afar, and the way on in the middle of the row. */
export function resultPage(S, { r, kind, id, news, fresh, ending, did = null, stuck = false }) {
  const g = S.game, won = r.won, w = kind === 'w', fly = kind === 'f', after = w ? null : g.save.after(kind, id), home = won && !w && g.save.complete(kind) && (!after || !g.save.data.seen.finale), rest = kind === 'f' ? 's' : 'f', to = won && !w && !home && !g.save.complete(rest) ? g.save.next(rest) : null, fact = (label, value) => h('div', {}, h('dt', {}, label), h('dd', {}, value)), total = h('strong', {}, '0'), long = fact(t('longest'), t('seconds', { n: r.longest.toFixed(r.longest < 10 ? 1 : 0) }));
  const again = { label: t('again'), go: () => g.again() }, map = { label: t('stages'), go: () => g.map() }, leave = { label: t('home'), go: () => g.title() }, next = home ? { label: t('onward'), go: () => g.finale() } : { label: t('next'), note: after && nameOf(kind, after.id), go: () => g.play(kind, after.id) }, over = to ? [{ label: rowOf(rest), note: nameOf(rest, to.id), go: () => g.play(rest, to.id) }] : [], ease = { label: [icon('leaf'), t('level.ease')], note: t('level.easeNote'), line: true, go: () => g.easier() }, row = lead(S, won && (after || home) ? [again, next, ...over, map] : stuck ? [map, again, ease, leave] : [map, again, leave], 1);
  page(S, 'result', 'outcome' + (g.pose ? '.kept' : ''), [small(S, 'share', t('challenge'), () => S.share(g.shareData(r, kind, id))), won || w ? small(S, 'image', t('postcard'), () => g.postcard(r, kind, id)) : null, small(S, 'home', t('home'), () => g.title())], h('div.show', {}, h('div.panel.result', {}, h('small.label', {}, nameOf(kind, id)), h('h2', {}, won ? t('won') : w ? lit(r) : t('lost')), won ? stars(r.stars) : null, w ? (r.lanterns ? strung(r.strung) : null) : h('p.line', {}, won ? ending : t('lostNote')),
    h('div.sums', {}, h('div.total', {}, total, bestOf(news, r, w)), w ? h('dl', {}, fact(t('distance'), t('metres', { n: num(r.distance) })), did ? null : fact(t('lasted'), clock(r.seconds)), long, did ? fact(t('flow'), '×' + r.bestMult) : null) : h('dl', {}, fact(t('light'), Math.round(r.share * 100) + ' %'), fact(t('feathers'), plumes(r.feathers)), fly ? fact(t('rings'), `${r.hoops}/${r.hoopCount}`) : fact(t('perfects'), r.perfects))), moved(g, r.traveler, did), w ? homing(g) : null, fresh || r.capped ? h('p.unlock', {}, fresh || t('level.third')) : null)), row, () => g.title()); countUp(total, r.score);
}
export function titlePage(S, { challenge }) {
  const g = S.game, today = () => { const w = g.save.today(g.level, g.day); return w?.dayLit ? lamps(w.dayLit) : ''; }, wind = { label: t('far.windway'), note: today(), go: () => g.play('w') }, where = challenge ? nameOf(challenge.kind, challenge.id) : '', [paths, flights] = ['s', 'f'].map((k) => ({ label: rowOf(k), note: rowNote(g.save, k), go: () => g.row(k) })), ease = level(S, () => { wind.i.textContent = today(); }), party = { label: t('party.menu'), note: t('party.few'), go: () => g.together() };
  const row = challenge ? lead(S, [wind, paths, { label: t('accept'), note: where, go: () => g.accept(challenge) }, flights, ease], 2) : lead(S, [wind, party, paths, flights, ease], g.save.data.row === 'f' ? 3 : 2);
  page(S, 'title', 'hall', [...S.corner(), word(S, t('camera.stop'), () => { g.camera.stop(); g.title(); }), whole(S)], h('div.show', {}, h('div.logo', {}, h('h1', {}, t('title')), h('div', { html: ICONS.rule }), h('p.sub', {}, t('subtitle'))), h('p.tag', {}, challenge ? t('invite', { name: challenge.name || t('someone'), where, score: num(challenge.score) }) : t('tagline'))), row);
}
export function pausePage(S, why) {
  const g = S.game, row = lead(S, [level(S), { label: t('again'), go: () => g.again() }, { label: t('resume'), go: () => g.resume() }, other(S), out(S)], 2);
  page(S, 'pause', 'rest', [word(S, t('settings'), () => g.settings('pause')), word(S, t('camera.practice'), () => g.cameraPage('pause')), whole(S)], h('div.show', {}, h('div.panel', {}, h('h2', {}, t('paused')), h('div', { html: ICONS.rule }), h('p.line', {}, why || S.help()))), row, () => g.resume());
}
/** The stages of a row, one large picture after the other, and at the end the way over to the other row. */
export function galleryPage(S, kind) {
  const g = S.game, s = g.save, rest = kind === 'f' ? 's' : 'f', now = (g.kind === kind && s.stages(kind)[g.id]?.stars && s.after(kind, g.id)) || s.next(kind), leave = { go: () => g.title(), el: h('button.pick.leaf.leave', {}, icon('back'), h('b', {}, t('back')), h('span.slot')) };
  const leaf = (a, id) => { const open = s.open(kind, id), slot = h('span.slot'); return { off: !open, slot, go: () => g.play(kind, id), el: h('button.pick.leaf' + (open ? '' : '.shut'), { 'aria-label': nameOf(kind, id) }, h('img', { src: card(kind, id), alt: '', draggable: 'false' }), isPose(a.pose) ? seal(a.pose) : null, h('span.cap', {}, h('small', {}, `${id + 1} · ${t(kind === 'f' ? 'glide' : 'skyway')}`), h('b', {}, nameOf(kind, id)), open ? h('span.low', {}, stars(a.stars), a.score ? h('em', {}, num(a.score)) : null) : h('span.lock', {}, icon('lock'), t('locked'))), slot) }; };
  const slot = h('span.slot'), over = { slot, go: () => S.map(rest), el: h('button.pick.leaf', { 'aria-label': rowOf(rest) }, h('img', { src: card(rest, s.next(rest).id), alt: '', draggable: 'false' }), h('span.cap', {}, h('small', {}, rowNote(s, rest)), h('b', {}, rowOf(rest))), slot) };
  leave.slot = leave.el.querySelector('.slot'); const list = [leave, ...s.stages(kind).map(leaf), over], row = new Row(g.camera.kind, list, { at: 1 + now.id, spec: 'div.choices.gallery', onTurn: () => { S.primary = S.row.main; g.audio.ui('tap'); } }); row.inside = true;
  page(S, 'map', 'leaves', [word(S, t('far.dress'), () => S.map(kind, true)), small(S, 'close', t('back'), () => g.title())], row.el, row, () => g.title());
}
function seal(pose) { const c = h('canvas.medal', { width: 200, height: 200 }); constellation(c.getContext('2d'), pose, 100, 100, 98, { time: 1 }); return c; }
