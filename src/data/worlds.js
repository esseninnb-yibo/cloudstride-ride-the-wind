// Six painted worlds (art from the original Cloudstride) and their authored skyways.
import { Course } from '../core/course.js';

export const WORLDS = [
  { id: 0, key: '01-dawn-gardens', surface: 'garden', particle: 'petal', fog: 0xe1e7d3, accent: 0xf3cf7a, stone: 0xe0d7ae, edge: 0x829b63, wind: 0xfff3c9, horizon: .60, bend: .9 },
  { id: 1, key: '02-windmill-meadows', surface: 'vine', particle: 'seed', fog: 0xc8e4d5, accent: 0xf6e9a0, stone: 0x739269, edge: 0x3e7050, wind: 0xf4ffe2, horizon: .60, bend: 1.2 },
  { id: 2, key: '03-whispering-ruins', surface: 'ruin', particle: 'dust', fog: 0xb1c9c0, accent: 0xf0cf7c, stone: 0xc0c7b1, edge: 0x78928a, wind: 0xe6fff6, horizon: .58, bend: .7 },
  { id: 3, key: '04-mistwood-chasm', surface: 'rope', particle: 'mist', fog: 0x789c98, accent: 0xb9f5c6, stone: 0x647954, edge: 0x3e6860, wind: 0xd3fff0, horizon: .62, bend: 1.3 },
  { id: 4, key: '05-ember-canyon', surface: 'dusk', particle: 'leaf', fog: 0xc2989c, accent: 0xffc06a, stone: 0xbc8d68, edge: 0x82636c, wind: 0xffe3b8, horizon: .60, bend: 1.1 },
  { id: 5, key: '06-astral-sanctuary', surface: 'astral', particle: 'star', fog: 0x65688f, accent: 0xb9f4ff, stone: 0xa7b4d0, edge: 0x7882ad, wind: 0xd9e4ff, horizon: .60, bend: 1.0 },
];

/** Ground beyond the light on both sides, in metres. In standard the wind holds you less and less at the edge (core/sim.js, LADDER), so the way itself becomes kinder: whoever follows the light has room, and whoever does not falls. */
export const BRIM = [0, .1, .3, .4, .5, .8];
/** From the third path on smoke lies across the way. How much more time than a body needs you have for what appears behind it: plenty at first, and none to waste in the last world. */
export const CLEAR = [2, 2, 1.6, 1.4, 1.2, 1];
// Every skyway teaches one idea, tests it, then mixes it with what came before.
const SKYWAYS = [
  // 1. Lean for light, leap, hold to glide, the first friendly wind, and at the end of the path the open sky.
  () => new Course({ seed: 11, speed: 8.8, width: 3.9, world: 0, kerb: 1, lead: 14 })
    .prompt('lean').weave(38, 1.05, 1).rest(8)
    .prompt('leap').line(10).gap(4.2).line(9).gap(4.4, { dx: .8 })
    .weave(26, 1.15, 1).rest(7)
    .prompt('glide').line(8).glide(8.2, { land: 14 })
    .prompt('wind').wind(36, 1, 4.2)
    .weave(20, 1.2, .5).gap(4.4, { dx: -.8, feather: 0 })
    .prompt('wind2').wind(32, -1, 4.7)
    .slalom(3, 14, 1).rest(3).glide(8.2, { dx: .6 })
    .mark('whale', -12).feather(9, -1.55).weave(24, 1.2, 1)
    .gale(26, 1, 4.2).run(9).glide(8.2, { feather: -.9, land: 14 })
    .mark('home').prompt('sail', 3).line(6).sky().thermal({ top: 9 }).soar(48, { sway: 1.6, rings: [.55] })
    .thermal({ top: 9 }).soar(70, { to: 0, sway: 1.2, until: .85, rings: [.42] }).shore(20).end(),

  // 2. Long rivers of wind, then rising air.
  (slim) => new Course({ seed: 23, speed: 9.3, width: 3.6, world: 1, brim: BRIM[1], slim })
    .weave(24, 1.1, 1).wind(44, -1, 5.6)
    .gap(4.6, { dx: .9 }).wind(38, 1, 6.2).feather(6, 1.4).weave(20, 1.2, 1)
    .prompt('draft').updraft({ top: 4.6, sway: 1.1, waves: 1 })
    .wind(30, 1, 6.6, { settle: 3 }).wind(30, -1, 6.6)
    .glide(8.8, { dx: .9 }).slalom(3, 14.2, -1)
    .gale(30, -1, 5).line(9).gap(4.6).line(9)
    .weave(16, 1.1, .5).updraft({ top: 5.6, sway: 1.5, waves: 1.5, feather: 0 })
    .mark('whale').wind(48, 1, 7.2).feather(3, -1.45).gap(4.6).mark('home').weave(24, 1.2, 1).end(),

  // 3. Thread the arches, choose a lane, dodge the old columns, and duck under the broken ones: under a wall, over a gap, and a low bar that you may leap over as well. And the first smoke, with room behind it.
  (slim) => new Course({ seed: 37, speed: 9.7, width: 3.5, world: 2, brim: BRIM[2], slim, clear: CLEAR[2] })
    .prompt('gate').gate(0).gate(.8).gate(-.8).rest(5)
    .slalom(4, 14.6, 1).line(3).gap(4.6, { dx: .6 }).gate(.7)
    .prompt('split').rest(6).split(30, 1).weave(18, 1.1, .5)
    .wind(34, -1, 6.8).gap(4.8, { dx: 1, feather: 0 }).prompt('duck', -8).line(3.33).dance('djl')
    .split(32, -1, { feather: true }).prompt('smoke', -2).smoke('side', 6).gate(0, 11)
    .gale(34, 1, 6.2).gate(-.6, 14).gate(.5, 14).run(8)
    .glide(9, { dx: -1, land: 14.6 }).gap(4.6, { dx: 1 }).mark('whale').smoke('side', 7.3).slalom(3, 14.6, 1)
    .beam(22, 1.35).wind(32, -1, 7.4).feather(5, 1.4).smoke('side', 7).gate(.9).gate(-.9)
    .mark('home').gate(0).end(),

  // 4. Swaying bridges, branches overhead, birds in the mist. The mist hides an edge, too. And the first loose stones, in plain sight: duck under the bar, then leap. Behind the whale the wind rises after the first branch and carries you past the second: against it nobody would get round.
  (slim) => new Course({ seed: 41, speed: 10, width: 3.3, world: 3, brim: BRIM[3], slim, clear: CLEAR[3] })
    .weave(18, 1, 1).prompt('branch').branches(3, 17, 1).line(2.6)
    .gap(4.6).sway(.7, 1.1).weave(30, .7, 1).sway()
    .run(3).gap(4.6, { land: 12.4 }).prompt('bird').birds(3, 16.4, 1).rest(4)
    .beam(24, 1.3).gap(4.8, { feather: 0 }).wind(34, 1, 7)
    .smoke('side', 7.6).branches(2, 16.4, -1).prompt('stay', -12).under(1, 28, { row: 4, close: 3.4 }).updraft({ top: 5.2, sway: 1.4, waves: 1, feather: .9 })
    .sway(.95, 1.25, 1).run(4).gap(4.6, { land: 12.4 }).birds(2, 13, 1).sway()
    .birds(2, 13, -1).smoke('duck', 8).dance('dgtj', { dx: 1, lead: .8, warn: true })
    .mark('whale').branches(1, 17, -1).gale(22, -1, 5.8).branches(1, 17, 1).run(5.1)
    .beam(20, 1.2).feather(4, -1.35).weave(17, 1.1, 1).smoke('leap').gap(4.8, { dx: -1, land: 12.4 })
    .mark('home').birds(2, 13, 1).end(),

  // 5. The wind turns, the ground tilts, the canyon opens.
  (slim) => new Course({ seed: 59, speed: 11, width: 3.3, world: 4, brim: BRIM[4], slim, clear: CLEAR[4] })
    .wind(28, 1, 6.6, { settle: 0 }).wind(28, -1, 6.6)
    .rest(4).stones(3, { stone: 17, gap: 4.5, zig: 0 })
    .prompt('tilt').tilt(.26, 1.05).weave(40, .9, 1.25).tilt().run(3)
    .gale(24, 1, 6.6).run(6).glide(9.4, { land: 13 })
    .updraft({ top: 5.4, sway: 1.5, waves: 1.5, feather: -1 })
    .smoke('side', 8.4).slalom(4, 12.5, 1).wind(26, -1, 7.4, { settle: 0 }).wind(26, 1, 7.4)
    .smoke('leap').stones(3, { stone: 17, gap: 4.6, zig: 1 }).feather(2, 1.35)
    .smoke('duck', 6.4).dance('sjtjd', { gap: 4.6, dx: 1, close: 3.6, lead: .62 })
    .mark('whale').gale(28, -1, 7).run(7).glide(9.4, { feather: .8, land: 14 })
    .split(28, 1).wind(44, 1, 8.4).smoke('leap').gap(4.8, { dx: -1 })
    .mark('home').weave(22, 1.1, 1).end(),

  // 6. Under the moon everything is lighter. Use all of it.
  (slim) => new Course({ seed: 71, speed: 10.6, width: 3.2, world: 5, gravity: .62, brim: BRIM[5], slim, clear: CLEAR[5] })
    .prompt('moon').line(8).gap(8).weave(20, 1, .5).glide(15, { land: 14 })
    .wind(36, -1, 7.4).smoke('leap').stones(3, { stone: 21.6, gap: 7.2, zig: 1 })
    .gate(.8).gate(-.8).sway(.9, 1.2).weave(30, .7, 1).sway().run(3)
    .updraft({ top: 5.2, sway: 1.7, waves: 1.5, feather: 1.1 })
    .smoke('duck', 7.4).dance('djtjd', { gap: 7.6, past: 8.6, stones: 1.5, dx: 1.2, lead: .7 }).split(32, -1, { feather: true }).rest(6)
    .gale(30, 1, 7).run(8).glide(15, { land: 14 })
    .smoke('side', 9.1).tilt(.26, 1.1).birds(2, 15, 1).tilt().run(3)
    .wind(30, 1, 8, { settle: 0 }).wind(30, -1, 8)
    .beam(22, 1.35).stones(2, { stone: 21.6, gap: 7.4 }).feather(3, -1.25)
    .smoke('side', 9.1).branches(3, 15, 1).mark('whale').wind(46, -1, 8.2).run(4)
    .mark('home').updraft({ top: 6.8, sway: 1.9, waves: 2, landing: 18 })
    .line(14).end(),
];
export const SKYWAY_COUNT = SKYWAYS.length;
/** Which laying of each path this is. On another one a shadow or a challenge would run where there is no ground: whoever changes the length of a path counts on here. (4 and 6: the loose stones, 2027-01-01.) */
export const LAID = Object.freeze([2, 2, 2, 3, 2, 3]);
const cache = new Map();
/** Authored courses are immutable data: build each one once. The same way in both levels; where the wind holds you, there is less ground to stand on. */
export function skyway(id, level = 'standard') {
  const slim = level === 'gentle' && id > 0, key = slim ? 'slim' + id : id; if (!cache.has(key)) { const c = SKYWAYS[id](slim); c.easy = id === 0; cache.set(key, c); }       // easy: the first path is the same in both levels (core/sim.js, LEVELS)
  return cache.get(key);
}
