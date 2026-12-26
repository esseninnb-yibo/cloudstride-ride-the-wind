import { h, icon } from './dom.js';
import { language, STRINGS, t } from '../data/strings.js';
import { WORLDS } from '../data/worlds.js';
/** Small things that every page needs: numbers, names, stars and pictures of the stages. */
export const num = (n) => Math.round(n).toLocaleString(language() === 'zh' ? 'zh-CN' : 'en-US');
export const stars = (n) => h('div.stars', { 'aria-label': `${n}/3` }, [0, 1, 2].map((i) => { const e = icon('star'); if (i < n) e.classList.add('on'); e.style.setProperty('--i', i); return e; }));
export const plumes = (have) => h('span.fe', {}, [0, 1, 2].map((i) => { const e = icon('feather'); if (have.includes(i)) e.classList.add('have'); return e; }));
export const card = (kind, n) => `./assets/worlds/${WORLDS[n].key}-${kind === 'f' ? 'flight' : 'card'}.webp`;
/** A score that counts up while the stars appear. wait: milliseconds before it begins. */
export function countUp(e, score, wait = 0) { const from = performance.now() + wait, go = (now) => { const u = Math.min(1, (now - from - 250) / 900); if (u > 0) e.textContent = num(score * (1 - (1 - u) ** 3)); if (u < 1 && e.isConnected) requestAnimationFrame(go); }; requestAnimationFrame(go); }
const said = (list, i) => list[i][language() === 'zh' ? 1 : 0];
export const placeName = (i) => said(STRINGS.places, i);
/** People who take turns are called by the colour of their cloak. */
export const playerName = (i) => STRINGS.party.names[language() === 'zh' ? 1 : 0][i];
/** A stage is a skyway (s), a flight (f) or the endless windway (w). */
export const nameOf = (kind, id) => (kind === 'w' ? t('windway') : said(kind === 'f' ? STRINGS.flights : STRINGS.places, id));
export const lineOf = (kind, id) => said(kind === 'f' ? STRINGS.flightLines : STRINGS.lines, id);
export const endingOf = (kind, id) => said(kind === 'f' ? STRINGS.flightEndings : STRINGS.endings, id);
