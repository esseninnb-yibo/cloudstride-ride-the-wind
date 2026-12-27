// Six pieces grown from one melody: a rising sixth and a sigh, the leap and the glide.
// Rhythm strings: X strong, o medium, x light. Melody tokens are note:length in sixteenths, "-" rests.
const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITY = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], sus2: [0, 2, 7], add9: [0, 4, 7, 2], maj9: [0, 4, 7, 11, 2], m9: [0, 3, 7, 10, 2], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 5: [0, 7] };
const pitchClass = (name) => (LETTER[name[0]] + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0) + 12) % 12;
export const midi = (name) => { const m = /^([A-G][#b]?)(\d)$/.exec(name); if (!m) throw Error('note ' + name); return LETTER[m[1][0]] + (m[1][1] === '#' ? 1 : m[1][1] === 'b' ? -1 : 0) + 12 * (+m[2] + 1); };
export function chord(symbol) {
  const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(symbol), q = m && QUALITY[m[2]]; if (!q) throw Error('chord ' + symbol);
  const root = pitchClass(m[1]), bass = m[3] ? pitchClass(m[3]) : root; return { symbol, root, bass, tones: q.map((i) => (root + i) % 12), third: (root + q[1]) % 12 };
}
/** Four voices that move as little as they can from the chord before. */
function voicing(c, last, low = 52, high = 73) {
  const pool = []; for (let n = low; n <= high; n++) if (c.tones.includes(n % 12)) pool.push(n);
  let best = null, cost = Infinity;
  for (let a = 0; a < pool.length; a++) for (let b = a + 1; b < pool.length; b++) for (let d = b + 1; d < pool.length; d++) for (let e = d + 1; e < pool.length; e++) {
    const v = [pool[a], pool[b], pool[d], pool[e]], set = new Set(v.map((n) => n % 12)); if (!set.has(c.third) || set.size < Math.min(4, c.tones.length) - (c.tones.length > 4 ? 0 : 0) || v[1] - v[0] < 3 || v[3] - v[0] > 19) continue;
    let k = Math.abs((v[0] + v[3]) / 2 - 62) * .35; for (let i = 0; i < 3; i++) if (v[i + 1] - v[i] < 2) k += 2.5; if (last) v.forEach((n, i) => { k += Math.abs(n - last[i]); }); if (k < cost) { cost = k; best = v; }
  }
  return best;
}
const ladderOf = (c, low = 50, high = 98) => { const out = []; for (let n = low; n <= high; n++) if (c.tones.slice(0, 4).includes(n % 12)) out.push(n); return out; };

/** Unfold a piece into bars the sequencer can read. */
export function unfold(p) {
  const bars = []; let last = null, i = 0;
  const words = p.lead.split('|').map((b) => b.trim().split(/\s+/)); if (words.length !== p.chords.length) throw Error(`${p.id}: ${words.length} melody bars for ${p.chords.length} chords`);
  for (const text of p.chords) {
    const parts = text.split(' '), chords = parts.map((s, k) => { const c = chord(s); c.at = k * p.steps / parts.length; c.pad = last = voicing(c, last); c.ladder = ladderOf(c); return c; }), lead = []; let at = 0;
    for (const w of words[i]) { const [n, l] = w.split(':'); if (n !== '-') lead.push({ at, len: +l, midi: midi(n) }); at += +l; } if (Math.abs(at - p.steps) > 1e-6) throw Error(`${p.id} bar ${i + 1}: ${at} of ${p.steps} steps`);
    for (const n of lead) { const c = chords.filter((x) => x.at <= n.at).at(-1), under = [...c.tones.map((t) => t)]; let best = null; for (let m = n.midi - 3; m >= n.midi - 10; m--) if (under.includes(((m % 12) + 12) % 12)) { best = m; break; } n.second = best; }
    bars.push({ chords, lead }); i++;
  }
  last = null; const rest = p.home.map((s) => { const c = chord(s); c.at = 0; c.pad = last = voicing(c, last); c.ladder = ladderOf(c); return { chords: [c], lead: [] }; });
  return { ...p, bars, rest, beat: p.beat || 4, stepTime: 60 / p.bpm / (p.beat || 4) };
}

export const PIECES = [
  { // Dawn Gardens: harp in the morning, everything about to open
    id: 'dawn', home: ['Dadd9', 'Gmaj7'], bpm: 92, steps: 16, chords: ['D', 'Gmaj7', 'Bm7', 'A7sus4 A', 'G', 'D/F#', 'Em7', 'A7sus4 A7', 'D', 'A/C#', 'Bm7', 'F#m7', 'Gmaj7', 'D/F#', 'Em7 A7', 'Dadd9'],
    lead: 'A4:4 F#5:8 E5:2 D5:2 | E5:6 D5:2 B4:8 | B4:4 A5:8 G5:2 F#5:2 | E5:12 -:4 | G5:6 F#5:2 E5:4 D5:4 | F#5:6 E5:2 D5:4 A4:4 | B4:4 D5:4 G5:4 F#5:4 | E5:12 C#5:4 | A5:8 F#5:4 D5:4 | A5:6 B5:2 A5:4 E5:4 | B5:8 A5:4 F#5:4 | A5:12 E5:4 | B5:6 A5:2 G5:4 F#5:4 | A5:8 F#5:4 D5:4 | E5:4 G5:4 F#5:2 E5:2 C#5:4 | D5:12 -:4',
    pad: ['strings', 'hum'], pluck: { voice: 'harp', every: 2, line: [0, 2, 1, 3, 2, 1, 3, 2], from: 62, vel: .30 }, sparkle: { voice: 'kalimba', every: 1, line: [0, 1, 2, 4, 3, 2, 1, 2, 3, 4, 5, 4, 3, 2, 4, 1], from: 74, vel: .15 }, mote: { voice: 'kalimba', from: 74 },
    bass: [[0, 6, 0, 1], [6, 2, 7, .7], [8, 6, 0, .9], [14, 2, 7, .6]], voice: { kind: 'flute' }, high: 'strings', choir: 'hum',
    light: { shaker: 'x.o.x.o.x.o.x.ox', frame: 'X.....x...o..x..', wood: '................' }, heavy: { taiko: 'X.........X.....', tap: '....x..x.x..x.xx', clap: '................' }, fill: 'taiko:....X..X..X.X.XX',
  },
  { // Windmill Meadows: a jig, wheels turning in six
    id: 'meadow', home: ['G', 'Cadd9'], bpm: 104, beat: 6, steps: 12, chords: ['G', 'C', 'Em7', 'D', 'C', 'G/B', 'Am7', 'D7sus4 D', 'G', 'D/F#', 'Em7', 'Bm7', 'C', 'G/B', 'Am7 D7', 'G'],
    lead: 'D5:2 B5:6 A5:2 G5:2 | A5:4 G5:2 E5:6 | E5:2 D6:6 C6:2 B5:2 | A5:10 -:2 | C6:4 B5:2 A5:4 G5:2 | B5:4 A5:2 G5:4 D5:2 | E5:4 G5:2 C6:4 B5:2 | A5:8 F#5:4 | D6:6 B5:4 G5:2 | D6:4 E6:2 D6:4 A5:2 | E6:6 D6:4 B5:2 | D6:10 B5:2 | E6:4 D6:2 C6:4 B5:2 | D6:6 B5:4 G5:2 | A5:4 C6:2 A5:2 F#5:4 | G5:10 -:2',
    pad: ['strings', 'strings'], pluck: { voice: 'lute', every: 2, line: [0, 2, 3, 1, 3, 2], from: 59, vel: .30 }, sparkle: { voice: 'marimba', every: 1, line: [0, 2, 1, 3, 2, 4, 3, 2, 4, 3, 1, 2], from: 71, vel: .20 }, mote: { voice: 'kalimba', from: 74 },
    bass: [[0, 5, 0, 1], [6, 4, 7, .8], [10, 2, 12, .5]], voice: { kind: 'whistle' }, high: 'strings', choir: 'strings', pulse: 'x.x.x.x.x.x.',
    light: { shaker: 'X.x.x.X.x.x.', frame: 'X.....x..x..', wood: '....x.....x.' }, heavy: { taiko: 'X.....o..o..', tap: '..x.xx..x.xx', clap: '......X.....' }, fill: 'taiko:X..X..X.X.XX',
  },
  { // Whispering Ruins: slow stone, long echoes
    id: 'ruins', home: ['Ebadd9', 'Abmaj7'], bpm: 78, steps: 16, chords: ['Eb', 'Bb/D', 'Cm7', 'Abmaj7', 'Fm7', 'Eb/G', 'Ab', 'Bb7sus4 Bb', 'Cm', 'Gm7', 'Abmaj7', 'Eb/G', 'Fm7', 'Cm7', 'Ab Bb', 'Ebadd9'],
    lead: 'Bb4:4 G5:8 F5:2 Eb5:2 | F5:8 D5:4 Bb4:4 | C5:4 Bb5:8 Ab5:2 G5:2 | Eb5:12 -:4 | Ab5:6 G5:2 F5:4 Eb5:4 | G5:6 F5:2 Eb5:4 Bb4:4 | C5:4 Eb5:4 Ab5:4 G5:4 | F5:14 -:2 | G5:8 Eb5:4 C5:4 | Bb5:8 F5:4 D5:4 | C6:6 Bb5:2 Ab5:4 Eb5:4 | Bb5:12 G5:4 | Ab5:6 G5:2 F5:4 C5:4 | G5:8 F5:4 Eb5:4 | C5:4 Eb5:4 F5:4 D5:4 | Eb5:14 -:2',
    pad: ['choir', 'strings'], pluck: { voice: 'harp', every: 2, line: [0, 1, 2, 3, 4, 3, 2, 1], from: 60, vel: .30 }, sparkle: { voice: 'glass', every: 1, line: [5, -1, 3, 4, -1, 2, 3, -1, 4, -1, 2, 1, -1, 3, 2, -1], from: 75, vel: .15 }, mote: { voice: 'glass', from: 75 },
    bass: [[0, 8, 0, 1], [8, 6, 0, .75], [14, 2, 7, .5]], voice: { kind: 'flute', dark: 1 }, high: 'strings', choir: 'choir', bell: 'X.......x.......',
    light: { shaker: '....x.......x...', frame: '......x...x...x.', wood: '................' }, heavy: { taiko: 'X.....x...X...x.', tap: '...x..x....x..x.', clap: '................' }, fill: 'taiko:X...X...X..X..X.',
  },
  { // Mistwood Chasm: something moves behind the leaves
    id: 'mist', home: ['Gadd9', 'Cadd9'], bpm: 100, steps: 16, chords: ['Gm', 'C/G', 'Bb', 'F', 'Gm', 'Dm7', 'Ebmaj7', 'D7sus4 D', 'Bb', 'F/A', 'Gm', 'Dm7', 'Ebmaj7', 'Bb/D', 'Cm7', 'D7sus4 D'],
    lead: 'D5:4 Bb5:8 A5:2 G5:2 | G5:4 E5:4 G5:8 | F5:4 D6:8 C6:2 Bb5:2 | A5:12 -:4 | Bb5:6 A5:2 G5:4 D5:4 | F5:6 G5:2 A5:8 | G5:4 Bb5:4 D6:4 C6:4 | A5:8 F#5:8 | D6:8 Bb5:4 F5:4 | C6:6 D6:2 C6:4 A5:4 | Bb5:8 G5:4 D5:4 | A5:12 F5:4 | G5:6 F5:2 Eb5:4 G5:4 | F5:8 D5:4 F5:4 | Eb5:4 G5:4 Bb5:4 C6:4 | A5:8 F#5:4 D5:4',
    pad: ['hum', 'strings'], pluck: { voice: 'marimba', every: 1, line: [0, -1, 2, 1, -1, 3, 2, -1, 0, -1, 2, 3, -1, 1, 2, 1], from: 55, vel: .34 }, sparkle: { voice: 'kalimba', every: 1, line: [3, 2, -1, 4, 3, -1, 5, 4, -1, 3, 5, -1, 4, 2, 3, -1], from: 74, vel: .17 }, mote: { voice: 'kalimba', from: 74 },
    bass: [[0, 3, 0, 1], [3, 3, 0, .6], [6, 4, 7, .8], [10, 2, 12, .6], [12, 4, 0, .8]], voice: { kind: 'flute', dark: 1 }, high: 'strings', choir: 'hum',
    light: { shaker: 'x.ox.x.ox.ox.xo.', frame: 'X..x..x.X..x..x.', wood: '..x...x....x..x.' }, heavy: { taiko: 'X.....X...x.....', tap: '..xx..x..xx..xx.', clap: '................' }, fill: 'taiko:X..X..X..X..XXXX',
  },
  { // Ember Canyon: evening drums between the cliffs
    id: 'ember', home: ['Eadd9', 'A'], bpm: 112, steps: 16, chords: ['Em', 'D', 'Cmaj7', 'Bm7', 'Em', 'G', 'Am7', 'Bm7', 'Cmaj7', 'D', 'Em', 'G/B', 'Am7', 'Cmaj7', 'D', 'Em'],
    lead: 'B4:4 G5:8 E5:2 D5:2 | A5:6 G5:2 E5:4 D5:4 | E5:4 B5:8 A5:2 G5:2 | A5:12 D5:4 | B5:6 A5:2 G5:4 E5:4 | D6:6 B5:2 A5:4 G5:4 | A5:4 C6:4 B5:4 A5:4 | B5:12 -:4 | E6:8 D6:4 B5:4 | D6:6 E6:2 D6:4 A5:4 | B5:8 G5:4 E5:4 | D6:12 B5:4 | C6:6 B5:2 A5:4 E5:4 | G5:4 A5:4 B5:8 | A5:6 G5:2 F#5:4 D5:4 | E5:12 -:4',
    pad: ['strings', 'strings'], pluck: { voice: 'lute', every: 2, line: [0, 3, 2, 4, 1, 3, 2, 3], from: 59, vel: .32 }, sparkle: { voice: 'lute', every: 1, line: [0, 2, 1, 2, 3, 2, 4, 2, 5, 3, 4, 2, 3, 1, 2, 1], from: 71, vel: .15 }, mote: { voice: 'lute', from: 76 },
    bass: [[0, 2, 0, 1], [2, 2, 0, .55], [4, 2, 12, .6], [6, 2, 0, .8], [8, 2, 0, .9], [10, 2, 7, .55], [12, 2, 12, .6], [14, 2, 7, .7]], voice: { kind: 'reed' }, high: 'strings', choir: 'strings', pulse: 'xxoxxxoxxxoxxxox',
    light: { shaker: 'xxoxxxoxxxoxxxox', frame: 'X..x..x.X..x..x.', wood: '....x.......x..x' }, heavy: { taiko: 'X..X..X.o.X..Xo.', tap: 'x.xx.xx.x.xx.xxx', clap: '....X.......X...' }, fill: 'taiko:X.XX.XX.X.XXXXXX',
  },
  { // Astral Sanctuary: hardly any weight at all
    id: 'astral', home: ['Eadd9', 'Amaj7'], bpm: 72, steps: 16, chords: ['Amaj7', 'B/A', 'G#m7', 'C#m7', 'F#m7', 'E/G#', 'Amaj7', 'B7sus4 B', 'C#m7', 'B', 'Amaj7', 'E/G#', 'F#m7', 'C#m7', 'A B', 'Eadd9'],
    lead: 'B4:4 G#5:8 F#5:2 E5:2 | F#5:6 E5:2 D#5:8 | D#5:4 B5:8 A#5:2 G#5:2 | G#5:14 -:2 | A5:6 G#5:2 F#5:4 E5:4 | G#5:6 F#5:2 E5:4 B4:4 | C#5:4 E5:4 A5:4 G#5:4 | F#5:14 -:2 | B5:8 G#5:4 E5:4 | B5:6 C#6:2 B5:4 F#5:4 | C#6:8 B5:4 G#5:4 | B5:12 G#5:4 | A5:6 G#5:2 F#5:4 C#5:4 | G#5:8 E5:4 C#5:4 | E5:4 A5:4 F#5:4 D#5:4 | E5:14 -:2',
    pad: ['choir', 'hum'], pluck: { voice: 'glass', every: 2, line: [0, 2, 4, 3, 5, 4, 2, 3], from: 64, vel: .26 }, sparkle: { voice: 'harp', every: 1, line: [0, 1, 2, 3, 4, 5, 6, 5, 4, 5, 4, 3, 2, 3, 2, 1], from: 68, vel: .15 }, mote: { voice: 'glass', from: 76 },
    bass: [[0, 12, 0, 1], [12, 4, 7, .55]], voice: { kind: 'flute', air: 1 }, high: 'choir', choir: 'choir', bell: '..........x.....',
    light: { shaker: 'x...o...x...o..x', frame: '................', wood: '................' }, heavy: { taiko: 'X.......x..x....', tap: '......x...x...x.', clap: '................' }, fill: 'taiko:X...x...X..x..x.',
  },
];
export const SCORES = PIECES.map(unfold);
