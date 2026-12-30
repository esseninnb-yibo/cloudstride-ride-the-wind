import { h, icon } from './dom.js';
import { language, STRINGS, t } from '../data/strings.js';
import { WORLDS } from '../data/worlds.js';
import { kcal } from '../game/moved.js';
/** Small things that every page needs: numbers, names, stars and pictures of the stages. */
export const num = (n) => Math.round(n).toLocaleString(language() === 'zh' ? 'zh-CN' : 'en-US');
export const stars = (n) => h('div.stars', { 'aria-label': `${n}/3` }, [0, 1, 2].map((i) => { const e = icon(i < n ? 'star' : 'nostar'); if (i < n) e.classList.add('on'); e.style.setProperty('--i', i); return e; }));
export const plumes = (have) => h('span.fe', {}, [0, 1, 2].map((i) => { return icon(have.includes(i) ? 'feather' : 'nofeather'); }));
export const card = (kind, n) => `./assets/worlds/${WORLDS[n].key}-${kind === 'f' ? 'flight' : 'card'}.webp`;
/** A score that counts up while the stars appear. wait: milliseconds before it begins. */
export function countUp(e, score, wait = 0) { const from = performance.now() + wait, go = (now) => { const u = Math.min(1, (now - from - 250) / 900); if (u > 0) e.textContent = num(score * (1 - (1 - u) ** 3)); if (u < 1 && e.isConnected) requestAnimationFrame(go); }; requestAnimationFrame(go); }
/** So many lanterns, in words. */
export const lamps = (n) => (n === 1 ? t('lamps.one') : t('lamps.n', { n }));
/** Every lantern that has been lit, side by side like on a string. list: { tone: the colour of whoever lit it, storm: lit in one } */
export const beads = (list) => h('div.beads' + (list.length > 12 ? '.lots' : ''), { 'aria-hidden': 'true' }, list.map(({ tone = null, storm = false }, i) => { const e = icon(storm ? 'wildlamp' : 'lamp'); e.style.setProperty('--i', Math.min(i, 16)); if (tone) { e.classList.add('own'); e.style.setProperty('--c', tone); } return e; }));
/** The same for one ride: a lantern lit in a storm counts twice. */
export const strung = (list) => beads(list.flatMap((worth) => Array(worth).fill({ storm: worth > 1 })));
/** What the end of an endless ride says first. */
export const lit = (r) => (r.lanterns ? t('homing.lit', { n: lamps(r.lanterns) }) : t('ended'));
export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** What somebody has done with their body, see game/moved.js: how long, how often, about how much, and what their traveler has done today. */
export const spell = (seconds) => { const n = Math.round(seconds), m = Math.floor(n / 60); return m ? t('moved.ms', { m, s: n % 60 }) : t('moved.s', { s: n }); };
export const moves = ({ arms, squats }, key = 'moved') => [arms ? t(key + '.arms', { n: num(arms) }) : '', squats ? t(key + '.squats', { n: num(squats) }) : ''].filter(Boolean);
export const about = (kg, did) => num(Math.max(1, kcal(kg, did)));
export const dayOf = (save, id) => { const d = save.moved(id), kg = save.data.weight[id]; return d.seconds ? t(kg ? 'moved.dayKcal' : d.arms ? 'moved.dayArms' : 'moved.day', { time: t('moved.min', { m: Math.max(1, Math.round(d.seconds / 60)) }), n: kg ? about(kg, d) : num(d.arms) }) : ''; };
/** Pieces of a line that may break between them, and nowhere else. */
export const pieces = (list) => list.flatMap((s, i) => [i ? ' · ' : null, h('span', {}, s)]);
/** A new best, or the best so far. w: on the endless way lanterns count. */
export function bestOf(news, r, w = false) {
  const { best, before } = news; if (best && r.score) return h('span.flag', {}, t('newBest')); const was = w && before.lanterns ? lamps(before.lanterns) : before.score ? num(before.score) : ''; return was ? h('span.was', {}, `${t('best')} ${was}`) : null;
}
const said = (list, i) => list[i][language() === 'zh' ? 1 : 0];
export const placeName = (i) => said(STRINGS.places, i);
/** People who take turns are called by the colour of their cloak. */
export const playerName = (i) => STRINGS.party.names[language() === 'zh' ? 1 : 0][i];
/** A small leaf beside the name of whoever has flown gently. */
export const eased = (ride) => { if (ride.level !== 'gentle') return null; const e = icon('leaf'); e.classList.add('eased'); e.setAttribute('role', 'img'); e.setAttribute('aria-label', t('level.gentle')); return e; };
/** A stage is a skyway (s), a flight (f) or the endless windway (w). */
/** The paths or the flights: their name, what you do there, and how far you have come. */
export const rowOf = (kind) => t(kind === 'f' ? 'glides' : 'skyways');
export const rowNote = (save, kind) => { const n = save.done(kind); return t('row.' + kind) + (n ? ` · ${n}/${save.stages(kind).length}` : ''); };
export const nameOf = (kind, id) => (kind === 'w' ? t('windway') : said(kind === 'f' ? STRINGS.flights : STRINGS.places, id));
export const lineOf = (kind, id) => said(kind === 'f' ? STRINGS.flightLines : STRINGS.lines, id);
export const endingOf = (kind, id) => said(kind === 'f' ? STRINGS.flightEndings : STRINGS.endings, id);
