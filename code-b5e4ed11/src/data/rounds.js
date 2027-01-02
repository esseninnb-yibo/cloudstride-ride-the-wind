// Six short rides for two to four people who take turns, one through each world. Forty seconds each: a few steps on the path that show the idea, then into the sky.
import { Course } from '../core/course.js';

const round = (o, build) => () => { const c = build(new Course({ lead: 14, ...o })); c.turns = true; return c; };
const ROUNDS = [
  // 1. Everything a guest needs: lean, leap, glide, then wings, rings and the dive.
  round({ seed: 211, speed: 9.8, width: 3.9, world: 0, kerb: 1 }, (c) => c
    .prompt('lean').weave(24, 1.05, 1).rest(4).prompt('leap').line(9).gap(4.4).rest(3).prompt('glide').line(7).glide(8.4, { land: 12 }).prompt('sail', 1).line(5)
    .sky().thermal({ top: 9 }).prompt('ring', 4).soar(62, { sway: 2.2, rings: [.32, .64, .95] })
    .thermal({ top: 10 }).prompt('dive', 3).soar(52, { to: -1.2, fold: [[14, 25]], rings: [.88], feather: [.36, 1.7, 0] })
    .thermal({ top: 10 }).mark('whale').soar(72, { to: 1, sway: 2, waves: 1.5, rings: [.17, .5, .83] }).thermal({ top: 8 }).soar(70, { to: 0, sway: 1.2, until: .85, rings: [.4] }).shore(16).end(20)),
  // 2. Two rivers of wind, and the wind that lifts.
  round({ seed: 223, speed: 10, width: 3.6, world: 1 }, (c) => c
    .weave(16, 1, .5).prompt('wind').wind(30, 1, 5.8, { settle: 0 }).wind(30, -1, 5.8, { settle: 4 }).gap(4.6, { dx: .8 }).line(6)
    .sky().thermal({ top: 9 }).prompt('lift').soar(54, { to: .6, wind: [1, 6], rings: [.6] }).soar(54, { to: -.6, wind: [-1, 6], rings: [.6] })
    .mark('whale').soar(50, { to: 1, fold: [[10, 21]], rings: [.86], feather: [.34, -1.7, 0] }).thermal({ top: 10 }).soar(76, { sway: 2.4, waves: 1.5, rings: [.17, .5, .83] })
    .soar(70, { to: 0, sway: 1, until: .85, rings: [.35] }).shore(16).end(20)),
  // 3. Gates on the path, broken ones to duck under, gates in the clouds.
  round({ seed: 227, speed: 10.2, width: 3.6, world: 2 }, (c) => c
    .prompt('gate').gate(.8).gate(-.8).rest(3).gap(4.6, { dx: -.8 }).prompt('duck', -7).line(3).dance('djl')
    .sky().thermal({ top: 12 }).prompt('arch', 4).soar(68, { sway: 1.6, arches: [.4, .9] }).soar(46, { to: 1.6, fold: [[8, 17]], rings: [.9] })
    .thermal({ top: 12 }).soar(78, { to: -1, sway: 2, arches: [.25, .82], rings: [.54], birds: [[.68, 1]], feather: [.4, 1.7, .5] })
    .mark('whale').thermal({ top: 11 }).soar(56, { to: 1, fold: [[8, 18]], arches: [.88] }).soar(70, { to: 0, until: .85, arches: [.45] }).shore(16).end(20)),
  // 4. Birds and branches, then down into the mist and out again.
  round({ seed: 229, speed: 10.4, width: 3.5, world: 3 }, (c) => c
    .prompt('branch').branches(2, 15.6, 1).prompt('bird').birds(3, 15.6, -1).line(2.2).gap(4.6).line(8)
    .sky({ soft: .8 }).thermal({ top: 12 }).prompt('dive', 3).soar(72, { sway: 1.4, fold: [[16, 31]], rings: [.44, .8] }).soar(46, { to: 1.6, birds: [[.5, 1]], feather: [.76, -1.6, .2] })
    .thermal({ top: 12 }).mark('whale').soar(84, { to: -1, sway: 1.8, fold: [[12, 24], [52, 61]], rings: [.36, .9] })
    .soar(44, { to: 1.2, beat: [10, 26], rings: [.9] }).soar(70, { to: 0, until: .85, birds: [[.45, -1]] }).shore(16).end(20)),
  // 5. Stepping stones over the canyon, hot air, and rocks on both sides.
  round({ seed: 233, speed: 10.6, width: 3.4, world: 4 }, (c) => c
    .line(10).stones(2, { stone: 17, gap: 4.6, zig: .6 }).wind(26, -1, 6.8, { settle: 3 }).line(5)
    .sky({ soft: .5 }).thermal({ top: 13 }).prompt('rock', 3).soar(88, { sway: 2.4, waves: 1.5, rings: [.17, .5, .83], rocks: [[.17, -1, 16, 2.6], [.5, 1, 16, 2.6], [.83, -1, 16, 2.6]] })
    .soar(48, { to: 1.4, wind: [1, 6.8], feather: [.6, -1.5, .4] }).thermal({ top: 13 }).soar(66, { to: -1, fold: [[10, 26]], rings: [.55, .92], rocks: [[.8, 1, 15, 2.6]] })
    .mark('whale').soar(46, { to: .8, wind: [-1, 7], rings: [.6] }).soar(70, { to: 0, until: .85, rings: [.4] }).shore(16).end(20)),
  // 6. Light as a feather among the stars: long leaps and a chain of rings.
  round({ seed: 239, speed: 10.8, width: 3.5, world: 5, gravity: .62 }, (c) => c
    .prompt('moon').line(10).gap(8).rest(12.6).glide(14, { land: 17.6 }).prompt('stay', -9).under(1, 24, { row: 3, close: 3.8 }).line(4).dance('jtj', { gap: 7.4, past: 8.6, stones: 1.5, dx: .8, warn: true })
    .sky({ soft: .5 }).thermal({ top: 12 }).soar(92, { sway: 2.6, waves: 1.5, rings: [.17, .5, .83], birds: [[.34, -1]] }).soar(56, { to: 1.6, beat: [12, 30], rings: [.42, .92], feather: [.7, -1.6, .6] })
    .soar(96, { to: 0, sway: 2.4, waves: 1.5, rings: [.17, .5, .83] }).mark('whale').thermal({ top: 12 }).soar(60, { fold: [[10, 24]], rings: [.6] }).soar(80, { to: 0, until: .85, rings: [.4] }).shore(18).end(20)),
];
export const ROUND_COUNT = ROUNDS.length;
const cache = new Map();
export function roundCourse(id) { const i = ((id % ROUND_COUNT) + ROUND_COUNT) % ROUND_COUNT; if (!cache.has(i)) cache.set(i, ROUNDS[i]()); return cache.get(i); }
