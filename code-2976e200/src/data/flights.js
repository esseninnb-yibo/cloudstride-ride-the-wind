// Six flights, one through each painted world. No path, only wind: every flight has one idea, tries it out, then lets you play with it.
import { Course } from '../core/course.js';

const DAWN = .42;       // the path below has already been walked: its light reaches up to here
const FLIGHTS = [
  // 1. Open wings carry you. Rings, a beat of the wings, the first dive.
  () => new Course({ seed: 101, speed: 11.4, width: 4, world: 0, kerb: 1, lead: 18, dawn: DAWN })
    .prompt('sail').sky().thermal({ top: 9 }).soar(46, { sway: 1.4 })
    .thermal({ top: 10 }).prompt('ring', 4).soar(70, { sway: 2.4, rings: [.3, .62, .94] })
    .thermal({ top: 9 }).prompt('flap', 4).soar(62, { to: 1.6, beat: [14, 30, 46], rings: [.92], feather: [.5, 0, 1.9] })
    .thermal({ top: 11 }).prompt('dive', 4).soar(66, { to: -1, fold: [[20, 33]], rings: [.9] }).soar(60, { to: 0, until: .9 }).isle(22)
    .thermal({ top: 11 }).soar(86, { sway: 2.4, waves: 1.5, rings: [.17, .5, .83] })
    .thermal({ top: 10 }).soar(60, { to: 2.2, fold: [[14, 25]], birds: [[.88, 1]], feather: [.34, -1.7, 0] })
    .thermal({ top: 12 }).soar(82, { to: -1.8, sway: 1.4, beat: [26, 44], rings: [.25, .55, .9] })
    .mark('whale').thermal({ top: 12 }).soar(64, { to: .6, sway: 1.8, fold: [[30, 41]], rings: [.3, .94] })
    .mark('home').soar(90, { to: 0, sway: 1.4, until: .8, rings: [.5], feather: [.28, 1.9, .3] }).shore(22).end(),

  // 2. Wind over the meadows: lean into it and it carries you up.
  () => new Course({ seed: 103, speed: 11.8, width: 4, world: 1, lead: 18, dawn: DAWN })
    .sky().thermal({ top: 8 }).soar(34, { to: -.6 }).prompt('lift').soar(60, { wind: [1, 5.4] }).soar(30, { to: 1, rings: [.7] }).soar(60, { to: .6, wind: [-1, 5.8] })
    .prompt('pull').soar(56, { to: 0, fold: [[10, 22]], rings: [.88], feather: [.36, 1.7, 0] })
    .thermal({ top: 9 }).soar(60, { sway: 2.2, rings: [.25, .75] }).soar(64, { to: -1.4, wind: [1, 6.4], rings: [.55] }).soar(52, { to: 1.6, fold: [[8, 19]], birds: [[.82, -1]] })
    .thermal({ top: 9 }).soar(50, { to: 0, sway: 1.2, until: .9 }).isle(20)
    .thermal({ top: 7 }).soar(48, { wind: [-1, 6.2] }).soar(48, { wind: [1, 6.2] }).soar(66, { to: -1.6, sway: 1.4, fold: [[12, 27]], rings: [.88], feather: [.5, -1.6, .2] })
    .thermal({ top: 11 }).mark('whale').soar(84, { to: 1, sway: 2.4, waves: 1.5, rings: [.17, .5, .83] }).soar(68, { wind: [-1, 7], rings: [.5] }).soar(44, { to: 0, fold: [[12, 22]], rings: [.8], feather: [.3, -1.8, .6] })
    .mark('home').soar(90, { to: 0, sway: 1.8, until: .8, rings: [.4] }).shore(22).end(),

  // 3. The old arches still stand, far above the clouds. Fly through them, high and low.
  () => new Course({ seed: 107, speed: 12.1, width: 4, world: 2, lead: 18, dawn: DAWN })
    .sky().thermal({ top: 11 }).prompt('arch', 4).soar(66, { sway: 1.4, arches: [.5, .95] }).soar(36, { to: 1.6, arches: [.9] })
    .thermal({ top: 13 }).prompt('rock', 4).soar(72, { to: -1.8, sway: 1.8, arches: [.3, .85], rings: [.58], rocks: [[.58, 1, 13, 2.4]] }).soar(56, { to: 0, fold: [[8, 16]], arches: [.9], feather: [.36, 1.6, .2] })
    .thermal({ top: 10 }).soar(62, { to: 2, beat: [12, 28, 44], rings: [.3, .56, .82] }).soar(70, { to: -.8, fold: [[10, 18], [42, 50]], arches: [.5, .97] }).soar(50, { to: 0, until: .9 }).isle(22)
    .thermal({ top: 13 }).soar(100, { sway: 2.7, waves: 1.5, arches: [.17, .5, .83], birds: [[.34, -1], [.67, 1]] }).soar(58, { to: 1.6, wind: [-1, 6.4], rings: [.6], feather: [.82, 1.6, .8] })
    .mark('whale').soar(54, { to: -2, fold: [[12, 22]], rings: [.8] })
    .thermal({ top: 11 }).soar(74, { to: 1.4, sway: 1.8, arches: [.3, .7], rings: [.5, .95], rocks: [[.5, 1, 14, 2.2], [.93, -1, 12, 2.4]] }).soar(48, { to: 0, beat: [10, 26], arches: [.9], feather: [.45, -1.7, .5] })
    .mark('home').soar(90, { to: 0, sway: 1, until: .8, arches: [.5] }).shore(22).end(),

  // 4. Down into the mist and up again.
  () => new Course({ seed: 109, speed: 12.4, width: 4, world: 3, lead: 18, dawn: DAWN })
    .sky({ soft: .7 }).thermal({ top: 11 }).soar(70, { sway: 1.5, fold: [[14, 28]], rings: [.75] }).soar(60, { to: 1.6, fold: [[16, 26]], birds: [[.8, 1]] })
    .thermal({ top: 12 }).soar(76, { to: -1.6, fold: [[12, 28]], rings: [.42, .82], feather: [.62, 1.6, .4] }).soar(60, { sway: 2.2, birds: [[.25, 1], [.75, -1]], rocks: [[.5, 1, 8, 2.2]] })
    .thermal({ top: 11 }).soar(62, { to: 1.5, wind: [1, 6.8], rings: [.6] }).soar(74, { to: -1, fold: [[8, 20], [46, 56]], rings: [.55, .97] }).soar(50, { to: 0, until: .9 }).isle(20)
    .thermal({ top: 13 }).soar(100, { sway: 2.6, waves: 1.25, fold: [[14, 30]], rings: [.32, .62, .92], birds: [[.47, -1]], rocks: [[.6, -1, 9, 2.3], [.8, 1, 9, 2.2]] }).soar(58, { to: 2, beat: [10, 27, 43], feather: [.85, -1.4, .7] })
    .thermal({ top: 12 }).soar(88, { to: -2, sway: 1.4, fold: [[12, 24], [54, 64]], rings: [.42, .92], birds: [[.62, 1]], rocks: [[.4, 1, 9, 2.4], [.86, -1, 8, 2.3]] }).mark('whale').soar(60, { to: 0, wind: [-1, 7], feather: [.6, 1.7, .4] })
    .mark('home').soar(90, { to: 0, sway: 1.6, fold: [[24, 34]], until: .8, rings: [.55] }).shore(22).end(),

  // 5. Hot air over the canyon: high, fast, and no soft clouds below.
  () => new Course({ seed: 113, speed: 12.9, width: 4, world: 4, lead: 18, dawn: DAWN })
    .sky({ soft: .1 }).thermal({ top: 13, r: 2.5 }).soar(84, { sway: 2.2, fold: [[18, 36]], rings: [.62, .92] }).soar(54, { wind: [1, 7] }).soar(54, { to: -1.4, wind: [-1, 7], rings: [.5] })
    .soar(96, { to: 1.8, sway: 1.8, fold: [[10, 24], [56, 70]], rings: [.4, .96], birds: [[.76, 1]], feather: [.5, -1.8, .3], rocks: [[.34, 1, 17, 2.5], [.4, -1, 17, 2.7], [.9, 1, 16, 2.4]] })
    .thermal({ top: 12, r: 2.5 }).soar(64, { to: -2, wind: [1, 7.4], birds: [[.5, -1]] }).soar(66, { to: 1, fold: [[8, 23]], rings: [.56, .92] }).soar(40, { to: 0, sway: 1.6, fold: [[16, 28]], until: .9 }).isle(18)
    .thermal({ top: 14, r: 2.5 }).soar(110, { sway: 3, waves: 1.5, rings: [.17, .5, .83], birds: [[.34, -1], [.67, 1]], rocks: [[.17, -1, 16, 2.4], [.5, 1, 17, 2.4], [.83, -1, 16, 2.4]] }).soar(56, { to: -1.6, beat: [10, 26], rings: [.55, .92], feather: [.74, 1.8, .4] })
    .thermal({ top: 11, r: 2.5 }).soar(58, { wind: [-1, 7.6] }).soar(58, { wind: [1, 7.6], rings: [.5] }).mark('whale').soar(76, { to: 0, fold: [[8, 26]], rings: [.55], birds: [[.85, 1]], feather: [.32, -1.7, 0], rocks: [[.5, 1, 18, 2.3], [.56, -1, 18, 2.4]] })
    .mark('home').soar(90, { to: 0, sway: 2, fold: [[34, 46]], until: .8, rings: [.3, .75] }).shore(22).end(),

  // 6. Among the stars wings hardly sink. The longest flight of all, back home.
  () => new Course({ seed: 127, speed: 13.1, width: 4, world: 5, gravity: .62, lead: 18, dawn: DAWN })
    .sky({ soft: .3 }).thermal({ top: 12 }).soar(110, { sway: 3, waves: 1.5, rings: [.17, .5, .83] }).soar(56, { to: 1.6, beat: [10, 27], rings: [.4, .94] })
    .thermal({ top: 13 }).soar(94, { to: -2, sway: 1.8, fold: [[10, 22], [54, 66]], rings: [.4, .92], birds: [[.68, 1]], feather: [.5, 1.8, .5] }).soar(66, { to: 0, wind: [1, 7.4], rings: [.55] })
    .soar(100, { sway: 2.7, waves: 1.5, birds: [[.34, -1], [.67, 1]], rings: [.17, .5, .83], rocks: [[.17, -1, 9, 2.6], [.5, 1, 9, 2.6], [.83, 1, 10, 2.3]] }).soar(60, { to: 2.4, beat: [10, 27, 44], rings: [.3, .6, .9], feather: [.75, -1.6, .8] })
    .soar(60, { to: 0, sway: 1.4, fold: [[8, 24]], until: .9, rings: [.5] }).isle(20)
    .thermal({ top: 14 }).soar(130, { to: -1.6, sway: 2.7, waves: 2, rings: [.125, .375, .625, .875], birds: [[.5, -1]], rocks: [[.125, -1, 10, 2.6], [.375, 1, 10, 2.6], [.625, 1, 11, 2.3], [.875, -1, 11, 2.3]] }).soar(62, { wind: [-1, 8] }).soar(74, { to: 1.6, fold: [[10, 27]], rings: [.55, .92] })
    .thermal({ top: 14 }).mark('whale').soar(100, { to: 0, sway: 2, fold: [[14, 27], [60, 72]], rings: [.45, .95], feather: [.62, 1.8, .4] })
    .mark('home').soar(130, { to: 0, sway: 2.6, waves: 1.5, until: .8, rings: [.17, .5, .83] }).shore(24).end(),
];
export const FLIGHT_COUNT = FLIGHTS.length;
const cache = new Map();
export function flight(id) { if (!cache.has(id)) cache.set(id, FLIGHTS[id]()); return cache.get(id); }
