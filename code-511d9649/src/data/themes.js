// What the legs of the endless way are about. A word is a phrase of moves, one letter for each move of the body (core/moves.js knows how much time lies between them, core/course.js turns them into ground, things and light):
// x step aside, o through an arch, d duck, s stay down for a whole row, j leap, g long flight, J and G the same in a wind that blows across, w and v wind from one side and from both, n narrow bridge, m swaying ground, y two lanes, u rising air.
// Every leg has one theme, and its name stands on the ring that leads there (strings.js, themes). It opens easily, becomes a phrase, and has its hardest word right before the lantern. Only words that keep the times of core/moves.js are ever laid, so that new ones can be added without fear: tests/moves.test.mjs looks at all of them.
export const THEMES = Object.freeze({
  dawn: { open: ['ox', 'xo', 'oj', 'wo'], body: ['xj', 'jx', 'oxj', 'jw', 'wj'], peak: ['jxj', 'xxj', 'jjx', 'xgx', 'oxg'] },       // the first leg: every move but the knees
  stones: { as: 'pillar', open: ['xx', 'oxo', 'xox', 'xj'], body: ['xxj', 'xjx', 'xdx', 'oxd', 'jxx', 'xxd'], peak: ['xxxjx', 'xjxdx', 'xxjxx', 'xdxxj', 'xxxxj', 'xgxxd'] },
  woods: { as: 'branch', open: ['xd', 'dx', 'xx', 'xj'], body: ['xdx', 'dxj', 'xdj', 'jxd', 'xxd', 'ddx'], peak: ['xdjxd', 'dxdjx', 'xjdxd', 'sxdj', 'xdxxj', 'dxgxd'] },
  isles: { open: ['jj', 'gj', 'jg', 'oj'], body: ['jjj', 'gjd', 'jxg', 'djj', 'jgd', 'gxj'], peak: ['jjjjj', 'jgjj', 'gjdjg', 'jjxjj', 'jjdjj', 'ggjj'] },
  gates: { open: ['d', 'jd', 'od', 'dj'], body: ['djd', 'sj', 'ddj', 'jdj', 'dgd', 'xdd'], peak: ['djdjd', 'sgs', 'djdgd', 'jdjdj', 'ddjdd', 'sjdjs'] },
  gale: { open: ['w', 'wj', 'ow', 'wx'], body: ['v', 'wxJ', 'Jw', 'xv', 'wG', 'vd'], peak: ['vG', 'GjG', 'wGJ', 'JvJ', 'JJJ', 'wJxJ'] },
  bridges: { from: .3, open: ['m', 'oj', 'jm', 'om'], body: ['yj', 'nj', 'my', 'jy', 'md', 'ng'], peak: ['njn', 'ygn', 'njm', 'yjn', 'mjy', 'ydj'] },
  flock: { as: 'bird', open: ['xo', 'xj', 'xx', 'ux'], body: ['xxj', 'xjx', 'jxx', 'xu', 'xdx', 'uxx'], peak: ['xxxu', 'xjxjx', 'xgxx', 'xxux', 'xxxxg', 'uxjx'] },
});
/** Whatever a leg is about, everybody goes down in it, mostly with a leap in between: these are its guests. And rarely there comes something that nobody waits for. */
export const GUESTS = Object.freeze(['djd', 'jdjd', 'djdj', 'dxjd', 'dgd', 'djxd']), RARE = Object.freeze(['ggg', 'sxs', 'jug', 'dddd']);
/** Which thing makes you step aside where the theme does not say it, world by world. */
export const ASIDE = Object.freeze(['pillar', 'bird', 'pillar', 'branch', 'bird', 'pillar']);
/** Rhythms: by how much longer than needed the pauses are, in turns. */
export const BEATS = Object.freeze({ even: [1.08], swing: [1.32, 1], rush: [1.45, 1.22, 1], burst: [1, 1, 1.6] });
