import { ease } from '../core/math.js';
/**
 * A little figure that shows the moves before the camera is on, as the same points a camera would find.
 * The checks use it too: a player who never gets tired.
 */
const A = 4 / 3, raw = (list) => list.map(([x, y]) => [1 - x / A, y, 1]), add = (p, d, n) => [p[0] + d[0] * n, p[1] + d[1] * n];
/** lean in degrees to the right, arms 0 hanging to 90 like wings (or one number for each, the left one first), bank tips the wings only. low: how far the shoulders go down, in shoulder widths: the feet stay, the knees go out and the back bends. fold: hands together before the chest. */
export function body({ lean = 0, arms = 0, bank = 0, size = .2, x = A / 2, y = .86, hop = 0, low = 0, fold = 0 } = {}) {
  const k = Math.PI / 180, a = lean * k, up = [Math.sin(a), -Math.cos(a)], side = [Math.cos(a), Math.sin(a)], sink = low * .88, bend = Math.sqrt(Math.max(0, 1.266 - (1.125 - sink / 2) ** 2)), hip = [x, y + (sink - hop) * size], neck = add(hip, up, (1.5 - low * .12) * size), L = [], limb = (s, from, angle, n) => add(from, [s * Math.sin(angle * k), Math.cos(angle * k)], n * size);
  for (const s of [-1, 1]) { const arm = Array.isArray(arms) ? arms[s > 0 ? 1 : 0] : arms, open = Math.min(1, arm / 90), sh = add(neck, side, s * .5 * size), angle = arm + 5 - s * (lean * open + bank), el = limb(s, sh, angle + fold * 22, .8 - fold * .2), own = limb(s, el, angle + 9 * open, .76), wr = [own[0] + (x + s * .09 * size - own[0]) * fold, own[1] + (sh[1] + .42 * size - own[1]) * fold], hp = add(hip, side, s * .3 * size), kn = [hp[0] + s * (.05 + .5 * bend) * size, hp[1] + (1.15 - sink * .5) * size]; L.push({ ear: add(add(neck, up, .62 * size), side, s * .17 * size), sh, el, wr, hp, kn, an: [hp[0] + s * (.05 + .16 * bend) * size, y - hop * size + 2.25 * size] }); }
  const [l, r] = L; return raw([add(neck, up, .52 * size), ...['ear', 'sh', 'el', 'wr', 'hp', 'kn', 'an'].flatMap((n) => [l[n], r[n]])]);
}
/** roll in degrees to the right, open 0 fist to 1 flat hand, low: how far the hand dips, in lengths of the palm. */
export function hand({ roll = 0, open = 0, size = .3, x = A / 2, y = .88, low = 0 } = {}) {
  const a = roll * Math.PI / 180, up = [Math.sin(a), -Math.cos(a)], side = [Math.cos(a), Math.sin(a)], c = 1 - open, wrist = [x, y + low * size], at = (u, v) => add(add(wrist, up, v * size), side, u * size), out = [wrist, at(-.34, .22), at(-.56, .48), at(-.56 + .32 * c, .72 - .06 * c), at(-.72 + .62 * c, .92 - .20 * c)];
  for (const [u, v, n, lean] of [[-.33, .93, .92, -.13], [-.10, 1, 1, -.03], [.13, .95, .94, .07], [.35, .83, .74, .18]]) { let p = v; out.push(at(u, v)); for (const len of [.45 * (1 - .3 * c), .26 * (1 - 2 * c), .22 * (1 - 2 * c)]) { p += len * n; out.push(at(u + lean * (p - v) * open, p)); } }
  return raw(out);
}
/** One round of all moves in nine seconds: stand, lean left, lean right, open and sail, and down. */
export const ROUND = 9;
export function show(kind, time) {
  const t = time % ROUND, low = ease(t, 7, 7.4) * (1 - ease(t, 8, 8.4)), step = (from, to, soft = .45) => ease(t, from, from + soft) * (1 - ease(t, to, to + soft)), lean = step(2.2, 3.2) - step(.7, 1.7), open = step(4.1, 6.1, .3), bank = Math.sin((t - 4.4) * 2.6) * open;
  return kind === 'body' ? body({ lean: lean * 17 + bank * 5, arms: open * 88, bank: bank * 10, low: low * 1.25, fold: low }) : hand({ roll: lean * 30 + bank * 14, open, low: low * 1.3 });
}
/** One move, again and again: a sign that can be read from across the room, and by children who cannot read yet. */
export function sign(kind, move, time) {
  const beat = (period, from, to, soft = .3) => { const t = time % period; return ease(t, from, from + soft) * (1 - ease(t, to, to + soft)); }, side = { left: -1, right: 1 }[move];
  const show = { before: 0, after: 1 }[move]; if (show !== undefined && kind === 'body') { const arms = [4, 4]; arms[show] = 4 + 84 * beat(2.2, .3, 1.6); return body({ arms }); }       // one arm shows the way to the choice beside this one
  if (move === 'duck') { const low = beat(2.6, .45, 1.6, .35); return kind === 'body' ? body({ size: .152, y: .70, low: low * 1.45, fold: low }) : hand({ size: .22, y: .72, low: low * 1.2 }); }       // from head to foot, for here the legs do it
  const lean = show !== undefined ? (show * 2 - 1) * beat(2, .25, 1.35) : side ? side * beat(2, .25, 1.35) : move === 'sway' ? beat(3.2, 1.8, 2.7) - beat(3.2, .2, 1.1) : move === 'fly' ? Math.sin(time * 1.9) * .4 : 0;
  const open = move === 'open' ? beat(2.4, .35, 1.8) : move === 'flap' ? 1 - beat(1.5, .45, .75, .18) : move === 'dive' ? 1 - beat(2.8, .5, 1.6, .25) : move === 'fly' ? 1 : 0;
  return kind === 'body' ? body({ lean: lean * 19, arms: open * 88, bank: lean * open * 14 }) : hand({ roll: lean * 32, open });
}
