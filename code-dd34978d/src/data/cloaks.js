/** Cloaks woven from golden feathers. The first is each traveler's own. */
export const CLOAKS = Object.freeze([
  { need: 0, cloth: null, lining: null, trim: null },
  { need: 3, cloth: 0xf3e6c4, lining: 0xb98a4a, trim: '#c0862e' },
  { need: 6, cloth: 0x5a3f7d, lining: 0x2b1d49, trim: '#f3c6ff' },
  { need: 10, cloth: 0xd8894a, lining: 0x6d2f2a, trim: '#ffe7a8' },
  { need: 14, cloth: 0x22345f, lining: 0x0f1b3d, trim: '#a9e4ff' },
  { need: 18, cloth: 0xffd873, lining: 0xfff4cf, trim: '#ffffff' },
  { need: 23, cloth: 0xf2a99c, lining: 0x7f3f58, trim: '#fff1d0' },
  { need: 29, cloth: 0x86cbe6, lining: 0x24527f, trim: '#ffffff' },
  { need: 36, cloth: 0xfbfaff, lining: 0x55cdb9, trim: '#ffc94f' },
]);
/** Four players who take turns, told apart by colour. cloth, lining, trim: their cloak; light: their shadow in the air; sign and ink: their colour on the pages and the letters on it. Names are in strings.js. */
export const TEAM = Object.freeze([
  { traveler: 'aerin', cloak: { cloth: 0xf0b23a, lining: 0x86521a, trim: '#fff3c4' }, light: 0xffd25a, sign: '#efb02e', ink: '#3b2503' },
  { traveler: 'lyra', cloak: { cloth: 0x3b86dc, lining: 0x16346a, trim: '#e2f3ff' }, light: 0x74ccff, sign: '#2b78cc', ink: '#fff' },
  { traveler: 'faye', cloak: { cloth: 0xd9433a, lining: 0x651823, trim: '#ffe3ba' }, light: 0xff8a76, sign: '#cc3f36', ink: '#fff' },
  { traveler: 'aerin', cloak: { cloth: 0x8d57cf, lining: 0x371f63, trim: '#f6e2ff' }, light: 0xd2a3ff, sign: '#8049c4', ink: '#fff' },
]);
