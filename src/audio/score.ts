import { bell, clapper, cymbal, drum, erhu, flute, gong, pluck, rim, roll, type Wave } from './tones.ts';

/**
 * The music, written in numbered notation (简谱): 1 to 7 are steps of the scale, ' is an octave up, a comma an octave down,
 * - holds, . rests. One token is an eighth note, eight make a bar.
 */
export type Voice = 'flute' | 'xiao' | 'erhu' | 'pipa' | 'roll' | 'zheng' | 'bass' | 'bell' | 'big' | 'mid' | 'small' | 'rim' | 'clap' | 'cym' | 'gong' | 'ting';

export interface Note {
  /** In beats from the start of the bar. */
  at: number;
  v: Voice;
  /** Pitch in Hz, 0 for drums. */
  f: number;
  /** Length in beats. */
  len: number;
  vol: number;
  from?: number;
}
export type SongId = 'village' | 'river' | 'desert' | 'snow' | 'boss' | 'dawn' | 'lost';

interface Song {
  /** MIDI number of step 1. */
  key: number;
  bpm: number;
  a: string;
  aRoots: string;
  b: string;
  bRoots: string;
  /** Who carries the tune in each part. */
  lead: readonly [Voice, Voice];
  /** Octaves added to the tune. */
  up: number;
  /** Drum lines per strength, sixteen steps each: D big, d mid, s small, r rim, c clapper, x cymbal, G gong, t small gong. */
  beat: readonly [string[], string[], string[]];
  /** Order of parts: a, b, or i for an interlude without the tune. */
  form: string;
}

const SONGS: Record<SongId, Song> = {
  village: {
    key: 62, bpm: 92, lead: ['flute', 'erhu'], up: 1, form: 'iaabaib',
    a: '3 - 5 - 6 5 6 1\' | 5 - - - 3 5 2 3 | 1 - 2 3 5 - 3 2 | 3 - - - . . . . | 3 - 5 - 6 1\' 2\' 3\' | 1\' - 6 - 5 - 3 5 | 2 3 5 3 2 1 6, 2 | 1 - - - . . . .',
    aRoots: '1 3 1 5 6 1 5 1',
    b: '5\' - 3\' 5\' 2\' - 1\' 2\' | 3\' - - - 1\' 2\' 6 1\' | 5 - 6 1\' 2\' - 3\' 2\' | 1\' - 2\' - 6 - - - | 5 6 1\' 2\' 3\' - 2\' 1\' | 6 - 1\' 6 5 - 3 5 | 2 - 3 5 3 2 1 6, | 1 - - - - - . .',
    bRoots: '1 6 5 6 1 6 5 1',
    beat: [['........c.......'], ['D.......d.......', '....r.......r.r.'], ['D..d..d.D..dd.d.', '....r...r...r.rr', 't.......x.......']],
  },
  river: {
    key: 67, bpm: 82, lead: ['pipa', 'flute'], up: 0, form: 'iabiab',
    a: '5 - 6 1\' 6 5 3 5 | 2 - - - 3 5 3 2 | 1 2 3 5 2 3 1 6, | 5, - - - . . . . | 5, - 1 2 3 - 2 3 | 5 - 6 5 3 - - - | 2 3 5 6 5 3 2 3 | 5 - - - . . . .',
    aRoots: '5 2 1 5 1 3 2 5',
    b: '1\' - 2\' 1\' 6 - 5 6 | 1\' - - - 2\' 3\' 2\' 1\' | 6 - 1\' 6 5 3 5 6 | 5 - - - . . . . | 3 - 5 3 2 - 1 2 | 3 - 2 1 6, - - - | 1 2 3 2 1 6, 5, 6, | 5, - - - - - . .',
    bRoots: '1 6 6 5 3 6 1 5',
    beat: [['......c...c.....'], ['d.....d...d.....', '....r.......r...'], ['D.....d.D.d...d.', '..r...r...r...rr', 't.......t...x...']],
  },
  desert: {
    key: 60, bpm: 102, lead: ['erhu', 'roll'], up: 0, form: 'iaabiab',
    a: '6, - 3 - 3 2 3 5 | 3 - - - 2 3 1 2 | 6, - 1 2 3 5 2 3 | 6, - - - . . . . | 6 - 6 5 6 1\' 6 5 | 3 - 5 6 5 3 2 1 | 2 - 3 5 2 1 7, 5, | 6, - - - - - . .',
    aRoots: '6 3 6 6 6 3 2 6',
    b: '6 1\' 2\' 1\' 6 5 6 - | 3\' - 2\' 1\' 2\' 1\' 6 - | 5 6 1\' 6 5 3 2 3 | 5 - - 3 2 3 5 6 | 3 - - - 5 3 2 1 | 2 - 3 2 1 - 6, - | 5, 6, 1 3 2 1 7, 5, | 6, - - - - - . .',
    bRoots: '6 6 1 5 3 2 5 6',
    beat: [['d.......s.......'], ['d..s..d.d.s.....', '..r...r...r.r.r.'], ['D..s..D.D.s..ss.', '..rr..r...rr..rr', 'x.......x.......']],
  },
  snow: {
    key: 55, bpm: 74, lead: ['xiao', 'erhu'], up: 1, form: 'iaibia',
    a: '6 - - - 3 - 5 - | 2 - - - 1 2 3 - | 5 - - 3 2 - 1 2 | 6, - - - . . . . | 1 - - - 2 - 3 - | 6 - - 5 3 - - - | 2 - 3 5 1 - 2 1 | 6, - - - - - . .',
    aRoots: '6 2 1 6 1 6 5 6',
    b: '3\' - - - 2\' 1\' 6 - | 1\' - - 6 5 - 3 - | 5 - 6 1\' 2\' - 1\' 6 | 3 - - - . . . . | 6 - 5 3 5 - 6 - | 1\' - 6 5 3 - 2 - | 1 2 3 5 2 - 1 6, | 6, - - - - - . .',
    bRoots: '6 1 5 3 6 1 2 6',
    beat: [['D...............'], ['D.......d.......', '........r.......'], ['D..D....d..D..d.', '....r.......r...', 't...............']],
  },
  boss: {
    key: 60, bpm: 138, lead: ['roll', 'erhu'], up: 0, form: 'aabaab',
    a: '6, . 6, 1 2 . 1 2 | 3 . 3 5 3 2 1 2 | 6, . 6, 1 2 . 3 5 | 3 2 1 2 6, - . . | 6 . 6 5 6 1\' 6 5 | 3 . 3 2 3 5 3 2 | 1 2 3 1 2 3 5 3 | 6 - - - . . . .',
    aRoots: '6 6 6 6 6 3 1 6',
    b: '6 - - 1\' 7 - 5 - | 6 - - - 3 - - - | 5 - - 6 5 - 3 - | 2 - - - 3 - - - | 1 - 2 - 3 - 5 - | 6 5 3 5 6 - 1\' - | 2\' 1\' 6 1\' 2\' 3\' 2\' 1\' | 6 - - - . . . .',
    bRoots: '6 3 1 2 1 3 5 6',
    beat: [['D..d..d.D..d..d.', 't.......t.......'], ['D.dDd.dDD.dDd.dd', 'x.......x.......', '....r.......r.r.'], ['D.dDdddDD.dDdddd', 'x...x...x...x.x.', 't...t...t...t.tt', '..r...r...r..rr.']],
  },
  dawn: {
    key: 62, bpm: 112, lead: ['flute', 'flute'], up: 1, form: 'baab',
    a: '3 - 5 - 6 5 6 1\' | 5 - - - 3 5 2 3 | 1 - 2 3 5 - 3 2 | 3 - - - . . . . | 3 - 5 - 6 1\' 2\' 3\' | 1\' - 6 - 5 - 3 5 | 2 3 5 3 2 1 6, 2 | 1 - - - . . . .',
    aRoots: '1 3 1 5 6 1 5 1',
    b: '5 6 1\' 2\' 3\' - 5\' - | 3\' 2\' 3\' 5\' 6\' - - - | 5\' 3\' 2\' 3\' 1\' 2\' 6 1\' | 1\' - - - - - . . | 6 - 1\' - 2\' 1\' 6 1\' | 3\' - 2\' 1\' 6 - 5 - | 1\' 2\' 3\' 5\' 2\' 3\' 6 2\' | 1\' - - - - - . .',
    bRoots: '1 6 5 1 6 1 5 1',
    beat: [['D.......d.......', '....r.......r...'], ['D..d..d.D..d.dd.', '....r.r.....r.r.', 't.......x.......'], ['D..d..d.D..d.ddd', 'x...t...x...t.t.']],
  },
  lost: {
    key: 55, bpm: 60, lead: ['xiao', 'xiao'], up: 1, form: 'a',
    a: '3 - 2 - 1 - 6, - | 5, - 6, - 3, - - - | 5, - 1 - 6, - - - | . . . . . . . .',
    aRoots: '6 3 6 6', b: '. . . . . . . .', bRoots: '6',
    beat: [['G...............'], ['G...............'], ['G...............']],
  },
};

const STEP = [0, 2, 4, 5, 7, 9, 11];
/** "6," or "2'" to semitones above step 1. */
const semis = (tok: string): number => {
  let n = STEP[Number(tok[0]) - 1] ?? 0;
  for (const c of tok.slice(1)) n += c === '\'' ? 12 : c === ',' ? -12 : 0;
  return n;
};
const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
/** Notes that go with each root, low to high, staying inside the five-note scale. */
const CHORD: Record<string, readonly number[]> = { 1: [0, 7, 12, 14, 16, 19], 2: [2, 9, 14, 19, 21, 26], 3: [4, 7, 12, 16, 19, 21], 5: [7, 14, 19, 21, 26, 31], 6: [-3, 4, 9, 12, 16, 21] };
const ARPS = [[0, 1, 2, 3, 4, 3, 2, 1], [0, 2, 1, 3, 2, 4, 3, 5], [0, 1, 3, 2, 4, 3, 5, 4], [0, 3, 1, 4, 2, 5, 3, 4]];
const HITS: Record<string, [Voice, number]> = { D: ['big', 0.9], d: ['mid', 0.5], s: ['small', 0.42], r: ['rim', 0.22], c: ['clap', 0.3], x: ['cym', 0.24], G: ['gong', 0.75], t: ['ting', 0.26] };

interface Part {
  bars: string[][];
  roots: string[];
}
const parsed = new Map<SongId, { a: Part; b: Part }>();
const partsOf = (id: SongId): { a: Part; b: Part } => {
  let p = parsed.get(id);
  if (!p) {
    const s = SONGS[id], cut = (t: string, r: string): Part => ({ bars: t.split('|').map((b) => b.trim().split(/\s+/)), roots: r.split(' ') });
    parsed.set(id, (p = { a: cut(s.a, s.aRoots), b: cut(s.b, s.bRoots) }));
  }
  return p;
};
export const bpmOf = (id: SongId): number => SONGS[id].bpm;
/** How many bars until the song has gone round once. */
export const lengthOf = (id: SongId): number => {
  const p = partsOf(id);
  return [...SONGS[id].form].reduce((n, c) => n + (c === 'i' ? 4 : p[c as 'a' | 'b'].bars.length), 0);
};

/** All notes of bar `n`. `power` 0..3 decides how many players join in. */
export const compose = (id: SongId, n: number, power: number): Note[] => {
  const s = SONGS[id], p = partsOf(id), out: Note[] = [], form = [...s.form];
  let at = n % lengthOf(id), k = 0;
  for (; ; k = (k + 1) % form.length) {
    const len = form[k] === 'i' ? 4 : p[form[k] as 'a' | 'b'].bars.length;
    if (at < len) break;
    at -= len;
  }
  const kind = form[k]!, part = kind === 'i' ? p.a : p[kind as 'a' | 'b'], root = part.roots[at % part.roots.length]!, chord = CHORD[root] ?? CHORD[1]!, last = at === (kind === 'i' ? 3 : part.bars.length - 1);
  const rng = (i: number): number => {
    const x = Math.sin((n + 1) * 12.9898 + i * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  // The tune.
  if (kind !== 'i') {
    const lead = s.lead[kind === 'a' ? 0 : 1], bar = part.bars[at]!, oct = s.up * 12;
    let prev: number | undefined;
    for (let i = 0; i < 8; i++) {
      const tok = bar[i]!;
      if (tok === '-' || tok === '.') continue;
      let len = 1;
      while (i + len < 8 && bar[i + len] === '-') len++;
      const f = hz(s.key + oct + semis(tok)), v: Voice = lead === 'pipa' && len >= 3 ? 'roll' : lead === 'roll' && len <= 2 ? 'pipa' : lead;
      out.push({ at: i / 2, v, f, len: (len / 2) * (v === 'pipa' ? 1 : 0.96), vol: (i === 0 ? 0.66 : 0.58) * (v === 'erhu' ? 0.62 : v === 'pipa' || v === 'roll' ? 0.72 : 0.6), ...(prev !== undefined && v === 'erhu' ? { from: prev } : {}) });
      // Octave below, once the night is in full swing.
      if (power >= 2 && v !== 'erhu' && id !== 'boss') out.push({ at: i / 2, v: 'pipa', f: f / 2, len: 0.5, vol: 0.26 });
      prev = f;
    }
  }
  // Zither: broken chords, and a sweep over the strings where a line ends.
  if (id !== 'lost') {
    const arp = ARPS[(n * 5 + (kind === 'b' ? 1 : 0)) % ARPS.length]!, thin = id === 'snow' && power < 1.5;
    if (last && kind !== 'i' && id !== 'boss') {
      const run = [31, 28, 26, 24, 21, 19, 16, 14, 12, 9, 7, 4];
      run.forEach((q, i) => out.push({ at: 2 + i * 0.13, v: 'zheng', f: hz(s.key + q), len: 2, vol: 0.3 - i * 0.012 }));
      for (let i = 0; i < 4; i++) out.push({ at: i / 2, v: 'zheng', f: hz(s.key + chord[arp[i]!]!), len: 2, vol: i ? 0.27 : 0.38 });
    } else for (let i = 0; i < 8; i++) {
      if (thin && i % 2) continue;
      if (id === 'boss' && i % 2 === 0) continue;
      out.push({ at: i / 2, v: 'zheng', f: hz(s.key + chord[arp[i]!]! + (id === 'boss' ? 0 : 0)), len: 2.4, vol: (i === 0 ? 0.38 : i === 4 ? 0.32 : 0.24) * (0.88 + rng(i) * 0.24) });
    }
  }
  if (id === 'snow' || (kind === 'i' && id !== 'boss' && id !== 'lost')) out.push({ at: 0, v: 'bell', f: hz(s.key + 12 + chord[2]!), len: 4, vol: 0.2 }, { at: 2.5, v: 'bell', f: hz(s.key + 12 + chord[4]!), len: 3, vol: 0.13 });
  if (power >= 1 || id === 'dawn') {
    const low = s.key - 24 + chord[0]! + (chord[0]! < 0 ? 12 : 0);
    out.push({ at: 0, v: 'bass', f: hz(low), len: 2, vol: 0.62 });
    if (power >= 1.6 || id === 'dawn') out.push({ at: 2, v: 'bass', f: hz(low + 7), len: 1.5, vol: 0.46 }, { at: 3.5, v: 'bass', f: hz(low + 12), len: 0.5, vol: 0.36 });
    if (id === 'boss') for (const q of [1, 1.5, 2.5, 3]) out.push({ at: q, v: 'bass', f: hz(low), len: 0.5, vol: 0.44 });
  }
  // A long note underneath for the late hours.
  if (power >= 2 && kind !== 'b' && id !== 'lost') out.push({ at: 0, v: id === 'boss' ? 'erhu' : 'xiao', f: hz(s.key + (id === 'boss' ? 0 : 12) + chord[1]!), len: 3.9, vol: 0.2 });
  const lines = s.beat[power < 1 ? 0 : power < 2 ? 1 : 2]!;
  lines.forEach((l) => [...l].forEach((c, i) => {
    const h = HITS[c];
    if (h) out.push({ at: i / 4, v: h[0], f: 0, len: 1, vol: h[1] * (0.85 + rng(i + 40) * 0.25) * (i === 0 ? 1.1 : 1) * (power < 1 ? 0.6 : 1) });
  }));
  if (power >= 2 && at === 0 && kind !== 'i') out.push({ at: 0, v: 'gong', f: 0, len: 4, vol: id === 'boss' ? 0.5 : 0.34 });
  if (last && power >= 1.6) for (let i = 0; i < 4; i++) out.push({ at: 3 + i / 4, v: i % 2 ? 'mid' : 'big', f: 0, len: 1, vol: 0.4 + i * 0.1 });
  return out;
};

/** Name of the recording a note needs: equal names sound equal. */
export const voiceKey = (n: Note, beat: number): string => {
  const secs = Math.max(0.12, n.len * beat);
  switch (n.v) {
    case 'flute': case 'xiao': case 'roll': return `${n.v}:${n.f.toFixed(1)}:${secs.toFixed(2)}`;
    case 'erhu': return `erhu:${n.f.toFixed(1)}:${secs.toFixed(2)}:${(n.from ?? n.f).toFixed(0)}`;
    case 'pipa': case 'zheng': case 'bass': case 'bell': return `${n.v}:${n.f.toFixed(1)}`;
    default: return n.v;
  }
};
export const play = (key: string, sr: number): Wave => {
  const [v, a, b, c] = key.split(':'), f = Number(a), secs = Number(b);
  switch (v as Voice) {
    case 'flute': return flute(sr, f, secs);
    case 'xiao': return flute(sr, f, secs, true);
    case 'erhu': return erhu(sr, f, secs, Number(c) || f);
    case 'roll': return roll(sr, f, secs);
    case 'pipa': return pluck(sr, f, { secs: 0.9, bright: 0.86, pick: 0.09, t60: 0.9, seed: 5 });
    case 'zheng': return pluck(sr, f, { secs: 2.2, bright: 0.66, pick: 0.14, t60: 2.6, bend: 0.25, seed: 2 });
    case 'bass': return pluck(sr, f, { secs: 1.4, bright: 0.24, pick: 0.32, t60: 1.6, seed: 7 });
    case 'bell': return bell(sr, f, 2.4, true);
    case 'big': return drum(sr, 62, 0.75, 0.35, 1);
    case 'mid': return drum(sr, 118, 0.36, 0.3, 2);
    case 'small': return drum(sr, 236, 0.18, 0.35, 3);
    case 'rim': return rim(sr);
    case 'clap': return clapper(sr);
    case 'cym': return cymbal(sr, 0.6, 2);
    case 'gong': return gong(sr, 98, 3.4, -1.2, 0.5, 3);
    default: return gong(sr, 560, 0.9, 1.6, 0.4, 5);
  }
};
export const VOICES: Record<Voice, { pan: number; hall: number; gain: number }> = {
  flute: { pan: 0.18, hall: 0.4, gain: 0.8 }, xiao: { pan: -0.12, hall: 0.55, gain: 0.85 }, erhu: { pan: -0.25, hall: 0.4, gain: 0.75 }, pipa: { pan: 0.3, hall: 0.22, gain: 0.8 }, roll: { pan: 0.3, hall: 0.25, gain: 0.72 },
  zheng: { pan: -0.35, hall: 0.35, gain: 0.8 }, bass: { pan: 0, hall: 0.12, gain: 0.9 }, bell: { pan: 0.4, hall: 0.6, gain: 0.7 }, big: { pan: 0, hall: 0.25, gain: 1 }, mid: { pan: 0.12, hall: 0.2, gain: 0.8 },
  small: { pan: -0.2, hall: 0.18, gain: 0.7 }, rim: { pan: 0.35, hall: 0.15, gain: 0.6 }, clap: { pan: -0.4, hall: 0.4, gain: 0.7 }, cym: { pan: 0.25, hall: 0.25, gain: 0.7 }, gong: { pan: 0, hall: 0.4, gain: 0.8 }, ting: { pan: -0.3, hall: 0.3, gain: 0.6 },
};
