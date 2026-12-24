import { IntervalRole, NotationRegion, ParsedChord } from '../types/domain';

/**
 * Standard guitar tuning MIDI numbers from String 6 (thickest E2) to String 1 (thinnest E4).
 * Note: String 3 (G3=55) to String 2 (B3=59) is ONLY 4 semitones (Major 3rd), NOT 5!
 */
export const OPEN_STRING_MIDI: readonly [number, number, number, number, number, number] = [
  40, // s6 E2 (82.41 Hz)
  45, // s5 A2 (110.00 Hz)
  50, // s4 D3 (146.83 Hz)
  55, // s3 G3 (196.00 Hz)
  59, // s2 B3 (246.94 Hz)
  64, // s1 E4 (329.63 Hz)
];

export const OPEN_STRING_NAMES: readonly string[] = ['E2', 'A2', 'D3', 'G3', 'B3', 'E4'];
export const OPEN_STRING_LABELS: readonly string[] = ['6ª (E)', '5ª (A)', '4ª (D)', '3ª (G)', '2ª (B)', '1ª (E)'];
export const OPEN_STRING_SHORT: readonly string[] = ['E', 'A', 'D', 'G', 'B', 'e'];

export const TUNING_STRINGS = [
  { stringNumber: 6, index: 0, note: 'E2', label: '6ª Mizona', midi: 40, freq: 82.41 },
  { stringNumber: 5, index: 1, note: 'A2', label: '5ª Lá', midi: 45, freq: 110.0 },
  { stringNumber: 4, index: 2, note: 'D3', label: '4ª Ré', midi: 50, freq: 146.83 },
  { stringNumber: 3, index: 3, note: 'G3', label: '3ª Sol', midi: 55, freq: 196.0 },
  { stringNumber: 2, index: 4, note: 'B3', label: '2ª Si', midi: 59, freq: 246.94 },
  { stringNumber: 1, index: 5, note: 'E4', label: '1ª Mizinha', midi: 64, freq: 329.63 },
] as const;

export const ROLE_COLORS: Record<IntervalRole, { fill: string; stroke: string; text: string; label: string }> = {
  tonic: { fill: '#FF8A00', stroke: '#FFB347', text: '#0B0F14', label: 'Tônica (T / 1J / 8J)' },
  'third-major': { fill: '#38BDF8', stroke: '#7DD3FC', text: '#0B0F14', label: 'Terça Maior (3M)' },
  'third-minor': { fill: '#0284C7', stroke: '#BAE6FD', text: '#F4F1EA', label: 'Terça Menor (3m)' },
  fifth: { fill: '#34D399', stroke: '#6EE7B7', text: '#0B0F14', label: 'Quinta (5J / 5d / 5+)' },
  seventh: { fill: '#C084FC', stroke: '#E9D5FF', text: '#0B0F14', label: 'Sétima (7M / 7m / 7d)' },
  tension: { fill: '#FBBF24', stroke: '#FDE68A', text: '#0B0F14', label: 'Tensões (2M/9, 4J/11, 6M/13)' },
};

const LETTER_TO_PC: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'] as const;

const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const FLAT_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

/** Canonical major scales ensuring EXACTLY one letter A..G per degree (no duplicate letters). */
export const MAJOR_SCALES: Record<string, readonly string[]> = {
  C: ['C', 'D', 'E', 'F', 'G', 'A', 'B'],
  G: ['G', 'A', 'B', 'C', 'D', 'E', 'F#'],
  D: ['D', 'E', 'F#', 'G', 'A', 'B', 'C#'],
  A: ['A', 'B', 'C#', 'D', 'E', 'F#', 'G#'],
  E: ['E', 'F#', 'G#', 'A', 'B', 'C#', 'D#'],
  B: ['B', 'C#', 'D#', 'E', 'F#', 'G#', 'A#'],
  'F#': ['F#', 'G#', 'A#', 'B', 'C#', 'D#', 'E#'],
  Gb: ['Gb', 'Ab', 'Bb', 'Cb', 'Db', 'Eb', 'F'],
  Db: ['Db', 'Eb', 'F', 'Gb', 'Ab', 'Bb', 'C'],
  Ab: ['Ab', 'Bb', 'C', 'Db', 'Eb', 'F', 'G'],
  Eb: ['Eb', 'F', 'G', 'Ab', 'Bb', 'C', 'D'],
  Bb: ['Bb', 'C', 'D', 'Eb', 'F', 'G', 'A'],
  F: ['F', 'G', 'A', 'Bb', 'C', 'D', 'E'],
};

/** Keys preferring flat spellings in harmony & transposition. */
export const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb']);

/** Circle of fifths ordered clockwise starting from C (12 keys). */
export const CIRCLE_OF_FIFTHS_KEYS = [
  'C',
  'G',
  'D',
  'A',
  'E',
  'B',
  'Gb',
  'Db',
  'Ab',
  'Eb',
  'Bb',
  'F',
] as const;

export const ENHARMONIC_EQUIVALENTS: Record<string, string> = {
  Gb: 'F#',
  'F#': 'Gb',
  Db: 'C#',
  'C#': 'Db',
  Ab: 'G#',
  'G#': 'Ab',
  Eb: 'D#',
  'D#': 'Eb',
  Bb: 'A#',
  'A#': 'Bb',
};

export interface IntervalDefinition {
  semitones: number;
  label: string;
  name: string;
  family: 'justa' | 'maior_menor' | 'tritono';
  role: IntervalRole;
  inverseLabel: string;
  inverseSemitones: number;
  diatonicInMajor: boolean;
  mnemonic: string;
}

export const INTERVAL_RULER: readonly IntervalDefinition[] = [
  {
    semitones: 0,
    label: '1J',
    name: 'Uníssono (Tônica)',
    family: 'justa',
    role: 'tonic',
    inverseLabel: '8J',
    inverseSemitones: 12,
    diatonicInMajor: true,
    mnemonic: 'Mesma nota (repouso absoluto)',
  },
  {
    semitones: 1,
    label: '2m',
    name: 'Segunda menor',
    family: 'maior_menor',
    role: 'tension',
    inverseLabel: '7M',
    inverseSemitones: 11,
    diatonicInMajor: false,
    mnemonic: 'Tema de Tubarão (1 semitom)',
  },
  {
    semitones: 2,
    label: '2M',
    name: 'Segunda Maior',
    family: 'maior_menor',
    role: 'tension',
    inverseLabel: '7m',
    inverseSemitones: 10,
    diatonicInMajor: true,
    mnemonic: 'Parabéns pra Você',
  },
  {
    semitones: 3,
    label: '3m',
    name: 'Terça menor',
    family: 'maior_menor',
    role: 'third-minor',
    inverseLabel: '6M',
    inverseSemitones: 9,
    diatonicInMajor: false,
    mnemonic: 'Greensleeves / acorde menor',
  },
  {
    semitones: 4,
    label: '3M',
    name: 'Terça Maior',
    family: 'maior_menor',
    role: 'third-major',
    inverseLabel: '6m',
    inverseSemitones: 8,
    diatonicInMajor: true,
    mnemonic: 'Eu Sei Que Vou Te Amar',
  },
  {
    semitones: 5,
    label: '4J',
    name: 'Quarta Justa',
    family: 'justa',
    role: 'tension',
    inverseLabel: '5J',
    inverseSemitones: 7,
    diatonicInMajor: true,
    mnemonic: 'Hino Nacional / Marcha Nupcial',
  },
  {
    semitones: 6,
    label: '4A/5d',
    name: 'Trítono',
    family: 'tritono',
    role: 'fifth',
    inverseLabel: '4A/5d',
    inverseSemitones: 6,
    diatonicInMajor: false,
    mnemonic: 'Os Simpsons / meio exato da oitava',
  },
  {
    semitones: 7,
    label: '5J',
    name: 'Quinta Justa',
    family: 'justa',
    role: 'fifth',
    inverseLabel: '4J',
    inverseSemitones: 5,
    diatonicInMajor: true,
    mnemonic: 'Superman / Que País é Esse',
  },
  {
    semitones: 8,
    label: '6m',
    name: 'Sexta menor',
    family: 'maior_menor',
    role: 'tension',
    inverseLabel: '3M',
    inverseSemitones: 4,
    diatonicInMajor: false,
    mnemonic: 'Love Story / tom dramático',
  },
  {
    semitones: 9,
    label: '6M',
    name: 'Sexta Maior',
    family: 'maior_menor',
    role: 'tension',
    inverseLabel: '3m',
    inverseSemitones: 3,
    diatonicInMajor: true,
    mnemonic: 'Gita / My Way',
  },
  {
    semitones: 10,
    label: '7m',
    name: 'Sétima menor',
    family: 'maior_menor',
    role: 'seventh',
    inverseLabel: '2M',
    inverseSemitones: 2,
    diatonicInMajor: false,
    mnemonic: 'Star Trek / blues dominante',
  },
  {
    semitones: 11,
    label: '7M',
    name: 'Sétima Maior',
    family: 'maior_menor',
    role: 'seventh',
    inverseLabel: '2m',
    inverseSemitones: 1,
    diatonicInMajor: true,
    mnemonic: 'Thunder Cats / tensão brilhante',
  },
  {
    semitones: 12,
    label: '8J',
    name: 'Oitava Justa',
    family: 'justa',
    role: 'tonic',
    inverseLabel: '1J',
    inverseSemitones: 0,
    diatonicInMajor: true,
    mnemonic: 'Somewhere Over the Rainbow',
  },
];

export function normalizePc(n: number): number {
  return ((n % 12) + 12) % 12;
}

export function midiToFreq(midi: number): number {
  if (!Number.isFinite(midi)) return 440;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function fretToMidi(stringIndex: number, fret: number): number {
  return OPEN_STRING_MIDI[stringIndex] + fret;
}

export function noteNameToPitchClass(noteName: string): number {
  const cleaned = noteName.trim();
  const match = cleaned.match(/^([A-Ga-g])(𝄪|𝄫|##|bb|#|b)?/);
  if (!match) return 0;
  const letter = match[1].toUpperCase();
  const acc = match[2] ?? '';
  let pc = LETTER_TO_PC[letter] ?? 0;
  if (acc === '#') pc += 1;
  else if (acc === 'b') pc -= 1;
  else if (acc === '𝄪' || acc === '##') pc += 2;
  else if (acc === '𝄫' || acc === 'bb') pc -= 2;
  return normalizePc(pc);
}

export function pitchClassToNoteName(pc: number, preferFlats = false): string {
  const n = normalizePc(pc);
  return preferFlats ? FLAT_NAMES[n] : SHARP_NAMES[n];
}

export function midiToNoteName(midi: number, preferFlats = false): string {
  const octave = Math.floor(midi / 12) - 1;
  return `${pitchClassToNoteName(midi, preferFlats)}${octave}`;
}

/**
 * Strictly spells an interval upward from a root note keeping the exact target diatonic letter.
 * Example: spellInterval('A#', 4, 2) -> 'C𝄪' (never 'D' or 'C').
 * Example: spellInterval('F', 5, 3) -> 'Bb' (never 'A#').
 */
export function spellInterval(rootNote: string, semitones: number, degreeOffset: number): string {
  const match = rootNote.trim().match(/^([A-G])(𝄪|𝄫|##|bb|#|b)?$/);
  if (!match) return pitchClassToNoteName(noteNameToPitchClass(rootNote) + semitones, false);
  const rootLetterIdx = LETTERS.indexOf(match[1] as (typeof LETTERS)[number]);
  const targetLetterIdx = (rootLetterIdx + degreeOffset) % 7;
  const targetLetter = LETTERS[targetLetterIdx];
  const targetPc = normalizePc(noteNameToPitchClass(rootNote) + semitones);
  const naturalPc = LETTER_TO_PC[targetLetter];
  let diff = normalizePc(targetPc - naturalPc);
  if (diff > 6) diff -= 12;

  if (diff === 0) return targetLetter;
  if (diff === 1) return `${targetLetter}#`;
  if (diff === 2) return `${targetLetter}𝄪`;
  if (diff === -1) return `${targetLetter}b`;
  if (diff === -2) return `${targetLetter}𝄫`;
  return pitchClassToNoteName(targetPc, false);
}

/** Canonical major scale ensuring 1 letter per degree. */
export function getMajorScale(key: string): string[] {
  const direct = MAJOR_SCALES[key];
  if (direct) return [...direct];
  const preferFlats = FLAT_KEYS.has(key);
  const root = pitchClassToNoteName(noteNameToPitchClass(key), preferFlats);
  const intervals = [0, 2, 4, 5, 7, 9, 11];
  return intervals.map((semi, idx) => spellInterval(root, semi, idx));
}

export interface DiatonicDegree {
  degree: string;
  degreeTriad: string;
  degreeTetrad: string;
  note: string;
  triad: string;
  tetrad: string;
  qualityGroup: 'major' | 'minor' | 'dim';
  functionLabel: string;
}

export function getDiatonicField(key: string): DiatonicDegree[] {
  const scale = getMajorScale(key);
  const triadSuffix = ['', 'm', 'm', '', '', 'm', 'dim'];
  const tetradSuffix = ['7M', 'm7', 'm7', '7M', '7', 'm7', 'm7(b5)'];
  const romansTriad = ['I', 'IIm', 'IIIm', 'IV', 'V', 'VIm', 'VIIº'];
  const romansTetrad = ['I7M', 'IIm7', 'IIIm7', 'IV7M', 'V7', 'VIm7', 'VIIm7(b5)'];
  const groups: ('major' | 'minor' | 'dim')[] = [
    'major',
    'minor',
    'minor',
    'major',
    'major',
    'minor',
    'dim',
  ];
  const functions = [
    'Tônica (repouso)',
    'Subdominante (prepara)',
    'Tônica relativa/mediante',
    'Subdominante (afasta)',
    'Dominante (tensão → I)',
    'Tônica relativa menor',
    'Sensível meio-diminuto',
  ];

  return scale.map((note, idx) => ({
    degree: romansTriad[idx].replace(/m|º/g, ''),
    degreeTriad: romansTriad[idx],
    degreeTetrad: romansTetrad[idx],
    note,
    triad: `${note}${triadSuffix[idx]}`,
    tetrad: `${note}${tetradSuffix[idx]}`,
    qualityGroup: groups[idx],
    functionLabel: functions[idx],
  }));
}

/** Rule of 9 inversion lookup: number sums to 9, semitones sum to 12. */
export function invertInterval(label: string): { inverse: string; semitones: number; ruleSum: number } | null {
  const found = INTERVAL_RULER.find((i) => i.label === label);
  if (!found) return null;
  return {
    inverse: found.inverseLabel,
    semitones: found.inverseSemitones,
    ruleSum: 9,
  };
}

/** Parse a guitar chord symbol preserving quality, tensions, and slash bass. */
export function parseChordSymbol(rawSymbol: string): ParsedChord | null {
  const raw = rawSymbol.trim();
  if (!raw) return null;
  const slashParts = raw.split('/');
  const main = slashParts[0].trim();
  const bassRaw = slashParts[1]?.trim() ?? null;

  const match = main.match(/^([A-G])(𝄪|𝄫|#|b)?(.*)$/);
  if (!match) return null;

  const letter = match[1];
  const accidental = (match[2] ?? '') as ParsedChord['accidental'];
  const rest = match[3] ?? '';

  // Split tensions inside parentheses if not part of m7(b5)
  let quality = rest;
  let tensions = '';
  const m7b5Match = rest.match(/^(m7\(b5\)|ø)(.*)$/);
  if (m7b5Match) {
    quality = m7b5Match[1];
    tensions = m7b5Match[2];
  } else {
    const parenIdx = rest.indexOf('(');
    if (parenIdx !== -1) {
      quality = rest.slice(0, parenIdx);
      tensions = rest.slice(parenIdx);
    }
  }

  let bassNote: string | null = null;
  if (bassRaw) {
    const bMatch = bassRaw.match(/^([A-G](?:𝄪|𝄫|#|b)?)$/);
    bassNote = bMatch ? bMatch[1] : null;
  }

  return {
    raw,
    root: `${letter}${accidental}`,
    accidental,
    quality,
    tensions,
    bassNote,
  };
}

export function shouldPreferFlatsForKey(targetKey: string): boolean {
  return FLAT_KEYS.has(targetKey);
}

/** Transpose a single chord symbol by a number of semitones, respecting target key enharmonics. */
export function transposeChordSymbol(
  symbol: string,
  semitones: number,
  targetKey?: string
): string {
  const parsed = parseChordSymbol(symbol);
  if (!parsed) return symbol;
  if (semitones === 0 && !targetKey) return symbol;

  const preferFlats = targetKey ? shouldPreferFlatsForKey(targetKey) : parsed.accidental === 'b';
  const scale = targetKey && MAJOR_SCALES[targetKey] ? MAJOR_SCALES[targetKey] : null;

  const mapPc = (pc: number): string => {
    const norm = normalizePc(pc);
    if (scale) {
      const idx = scale.findIndex((n) => noteNameToPitchClass(n) === norm);
      if (idx !== -1) return scale[idx];
    }
    return pitchClassToNoteName(norm, preferFlats);
  };

  const newRoot = mapPc(noteNameToPitchClass(parsed.root) + semitones);
  const newBass = parsed.bassNote
    ? `/${mapPc(noteNameToPitchClass(parsed.bassNote) + semitones)}`
    : '';

  return `${newRoot}${parsed.quality}${parsed.tensions}${newBass}`;
}

/** Convert a chord symbol into Roman numeral degree relative to a major key. */
export function chordToRomanDegree(symbol: string, key: string): string {
  const parsed = parseChordSymbol(symbol);
  if (!parsed) return symbol;
  const keyPc = noteNameToPitchClass(key);
  const chordPc = noteNameToPitchClass(parsed.root);
  const diff = normalizePc(chordPc - keyPc);

  const degMap: Record<number, string> = {
    0: 'I',
    1: 'bII',
    2: 'II',
    3: 'bIII',
    4: 'III',
    5: 'IV',
    6: '#IV/bV',
    7: 'V',
    8: 'bVI',
    9: 'VI',
    10: 'bVII',
    11: 'VII',
  };

  const roman = degMap[diff] ?? '?';
  const bassSuffix = parsed.bassNote
    ? `/${degMap[normalizePc(noteNameToPitchClass(parsed.bassNote) - keyPc)] ?? parsed.bassNote}`
    : '';

  return `${roman}${parsed.quality}${parsed.tensions}${bassSuffix}`;
}

/** Returns interval label & role for a semitone distance (0..11) from root. */
export function getIntervalBadgeForChordTone(
  semitonesFromRoot: number,
  chordSymbol?: string
): { label: string; role: IntervalRole } {
  const pc = normalizePc(semitonesFromRoot);
  const isDim = chordSymbol ? /(º|dim|°)/i.test(chordSymbol) : false;
  const isHalfDim = chordSymbol ? /(m7\(b5\)|ø)/i.test(chordSymbol) : false;
  const isAug = chordSymbol ? /(\+5|\(#5\)|aug|aum)/i.test(chordSymbol) : false;

  switch (pc) {
    case 0:
      return { label: 'T', role: 'tonic' };
    case 1:
      return { label: 'b9', role: 'tension' };
    case 2:
      return { label: '9', role: 'tension' };
    case 3:
      return { label: '3m', role: 'third-minor' };
    case 4:
      return { label: '3M', role: 'third-major' };
    case 5:
      return { label: '4J', role: 'tension' };
    case 6:
      return isDim || isHalfDim
        ? { label: '5d', role: 'fifth' }
        : { label: '#11', role: 'tension' };
    case 7:
      return { label: '5J', role: 'fifth' };
    case 8:
      return isAug ? { label: '5+', role: 'fifth' } : { label: 'b13', role: 'tension' };
    case 9:
      return isDim ? { label: '7d', role: 'seventh' } : { label: '6', role: 'tension' };
    case 10:
      return { label: '7m', role: 'seventh' };
    case 11:
      return { label: '7M', role: 'seventh' };
    default:
      return { label: '?', role: 'tension' };
  }
}

/**
 * Checks whether a pair of string indices (0=s6..5=s1) crosses the G (index 3) <-> B (index 4) tuning boundary.
 */
export function crossesGBStrings(stringIndexA: number, stringIndexB: number): boolean {
  const low = Math.min(stringIndexA, stringIndexB);
  const high = Math.max(stringIndexA, stringIndexB);
  return low <= 3 && high >= 4;
}

export function getIntervalBetweenFrets(
  s1: number,
  f1: number,
  s2: number,
  f2: number
): { semitones: number; modSemitones: number; interval: IntervalDefinition; crossesGB: boolean } {
  const m1 = fretToMidi(s1, f1);
  const m2 = fretToMidi(s2, f2);
  const semitones = Math.abs(m2 - m1);
  const modSemitones = semitones === 12 ? 12 : normalizePc(m2 - m1);
  const interval = INTERVAL_RULER.find((i) => i.semitones === modSemitones) ?? INTERVAL_RULER[0];
  return {
    semitones,
    modSemitones,
    interval,
    crossesGB: crossesGBStrings(s1, s2),
  };
}

/**
 * Expected pitch-class offsets for common chord qualities (used for runtime chord sanity checks).
 */
export function getExpectedChordIntervals(symbol: string): number[] {
  const parsed = parseChordSymbol(symbol);
  if (!parsed) return [0, 4, 7];
  const q = parsed.quality;
  const t = parsed.tensions;

  const pcs = new Set<number>([0]);

  if (q === 'm7(b5)' || q === 'ø') {
    [3, 6, 10].forEach((x) => pcs.add(x));
  } else if (q === 'º' || q === 'dim7') {
    [3, 6, 9].forEach((x) => pcs.add(x));
  } else if (q === 'dim') {
    [3, 6].forEach((x) => pcs.add(x));
  } else if (q === 'sus2') {
    [2, 7].forEach((x) => pcs.add(x));
  } else if (q === '7sus2') {
    [2, 7, 10].forEach((x) => pcs.add(x));
  } else if (q === 'sus4') {
    [5, 7].forEach((x) => pcs.add(x));
  } else if (q === '7sus4') {
    [5, 7, 10].forEach((x) => pcs.add(x));
  } else if (q === 'm7') {
    [3, 7, 10].forEach((x) => pcs.add(x));
  } else if (q === 'm7M' || q === 'm(7M)') {
    [3, 7, 11].forEach((x) => pcs.add(x));
  } else if (q === 'm') {
    [3, 7].forEach((x) => pcs.add(x));
  } else if (q === '7M' || q === 'maj7') {
    [4, 7, 11].forEach((x) => pcs.add(x));
  } else if (q === '7') {
    [4, 7, 10].forEach((x) => pcs.add(x));
  } else if (q === '9') {
    // BR convention often means add9, US means 7(9); allow both in voicing check via tensions
    [4, 7, 2].forEach((x) => pcs.add(x));
  } else if (q === 'add9') {
    [4, 7, 2].forEach((x) => pcs.add(x));
  } else if (q === 'aug' || q === '+5' || q === 'aum') {
    [4, 8].forEach((x) => pcs.add(x));
  } else if (q === '') {
    [4, 7].forEach((x) => pcs.add(x));
  }

  if (t.includes('9') && !t.includes('b9') && !t.includes('#9')) pcs.add(2);
  if (t.includes('b9')) pcs.add(1);
  if (t.includes('#9')) pcs.add(3);
  if (t.includes('#11')) pcs.add(6);
  if (t.includes('b5')) {
    pcs.delete(7);
    pcs.add(6);
  }
  if (t.includes('13') && !t.includes('b13')) pcs.add(9);
  if (t.includes('b13')) pcs.add(8);

  return [...pcs].sort((a, b) => a - b);
}

/** Programmatically generates ALL 24 unique permutations of fingers [1, 2, 3, 4]. */
export function generateAll24Permutations(): number[][] {
  const result: number[][] = [];
  const permute = (arr: number[], current: number[]) => {
    if (arr.length === 0) {
      result.push(current);
      return;
    }
    for (let i = 0; i < arr.length; i++) {
      const next = arr.slice(0, i).concat(arr.slice(i + 1));
      permute(next, current.concat(arr[i]));
    }
  };
  permute([1, 2, 3, 4], []);
  return result;
}

/** Generates unique permutations of a chord set (capped gracefully for 4 chords). */
export function generateChordPermutations(chords: string[]): string[][] {
  const unique = [...new Set(chords)];
  if (unique.length <= 1) return [unique];
  const result: string[][] = [];
  const permute = (arr: string[], current: string[]) => {
    if (arr.length === 0) {
      result.push(current);
      return;
    }
    for (let i = 0; i < arr.length; i++) {
      const next = arr.slice(0, i).concat(arr.slice(i + 1));
      permute(next, current.concat(arr[i]));
    }
  };
  permute(unique.slice(0, 4), []);
  return result;
}

/** Local calendar date YYYY-MM-DD (NEVER uses UTC toISOString slice). */
export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysLocal(baseDateStr: string, days: number): string {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return getLocalDateString(dt);
}

export function diffDaysLocal(fromDateStr: string, toDateStr: string): number {
  const [y1, m1, d1] = fromDateStr.split('-').map(Number);
  const [y2, m2, d2] = toDateStr.split('-').map(Number);
  const t1 = new Date(y1, (m1 || 1) - 1, d1 || 1).getTime();
  const t2 = new Date(y2, (m2 || 1) - 1, d2 || 1).getTime();
  return Math.round((t2 - t1) / 86400000);
}

/** ISO-like week key YYYY-Www for weekly Streak Shield resets. */
export function getWeekKey(dateStr: string = getLocalDateString()): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const jan1 = new Date(dt.getFullYear(), 0, 1);
  const dayOfYear = Math.floor((dt.getTime() - jan1.getTime()) / 86400000) + 1;
  const week = Math.ceil((dayOfYear + jan1.getDay()) / 7);
  return `${dt.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

/** Exact MQM interval table measured in TONS (0 to 6). */
export const INTERVAL_TONES_TABLE: ReadonlyArray<{
  label: string;
  semitones: number;
  tons: number;
  tonsLabel: string;
  name: string;
  degreeOffset: number;
}> = [
  { label: 'T', semitones: 0, tons: 0, tonsLabel: '0 tom', name: 'Uníssono (Tônica)', degreeOffset: 0 },
  { label: '2m', semitones: 1, tons: 0.5, tonsLabel: '0,5 tom', name: 'Segunda menor', degreeOffset: 1 },
  { label: '2M', semitones: 2, tons: 1, tonsLabel: '1 tom', name: 'Segunda Maior', degreeOffset: 1 },
  { label: '3m', semitones: 3, tons: 1.5, tonsLabel: '1,5 tom', name: 'Terça menor', degreeOffset: 2 },
  { label: '3M', semitones: 4, tons: 2, tonsLabel: '2 tons', name: 'Terça Maior', degreeOffset: 2 },
  { label: '4J', semitones: 5, tons: 2.5, tonsLabel: '2,5 tons', name: 'Quarta Justa', degreeOffset: 3 },
  { label: '4aum/5dim', semitones: 6, tons: 3, tonsLabel: '3 tons', name: 'Trítono (4ª aum / 5ª dim)', degreeOffset: 3 },
  { label: '5J', semitones: 7, tons: 3.5, tonsLabel: '3,5 tons', name: 'Quinta Justa', degreeOffset: 4 },
  { label: '6m', semitones: 8, tons: 4, tonsLabel: '4 tons', name: 'Sexta menor', degreeOffset: 5 },
  { label: '6M', semitones: 9, tons: 4.5, tonsLabel: '4,5 tons', name: 'Sexta Maior', degreeOffset: 5 },
  { label: '7m', semitones: 10, tons: 5, tonsLabel: '5 tons', name: 'Sétima menor', degreeOffset: 6 },
  { label: '7M', semitones: 11, tons: 5.5, tonsLabel: '5,5 tons', name: 'Sétima Maior', degreeOffset: 6 },
  { label: '8J', semitones: 12, tons: 6, tonsLabel: '6 tons', name: 'Oitava Justa', degreeOffset: 7 },
];

/** Exact formula of triads & tetrads in semitones from root. */
export const CHORD_FORMULAS_EXACT = {
  M: [0, 4, 7],
  m: [0, 3, 7],
  dimTriad: [0, 3, 6], // Xdim / Xº tríade (ex: Ddim = D-F-Ab)
  augTriad: [0, 4, 8], // X(+5) / Xaum (ex: Daum = D-F#-A#)
  '7M': [0, 4, 7, 11], // T + 3M + 5J + 7M
  '7': [0, 4, 7, 10],  // T + 3M + 5J + 7m
  m7: [0, 3, 7, 10],   // T + 3m + 5J + 7m
  'm7(b5)': [0, 3, 6, 10], // meio-diminuto ø
  dim7: [0, 3, 6, 9],  // diminuto º7
} as const;

/** Natural minor scale starting from tonic (e.g. A -> A, B, C, D, E, F, G). */
export function getNaturalMinorScale(root: string): string[] {
  const intervals = [0, 2, 3, 5, 7, 8, 10];
  return intervals.map((semi, idx) => spellInterval(root, semi, idx));
}

/** Dominant tensions rule: V7 -> Major/Dom uses 9/13; V7 -> minor/half-dim uses b9/b13. */
export function getDominantTargetInfo(targetChordSymbol: string): {
  targetQuality: 'major' | 'minor_or_half_dim';
  dominantRoot: string;
  dominantSymbol: string;
  recommendedTensions: '9/13' | 'b9/b13';
  explanationPt: string;
} {
  const parsed = parseChordSymbol(targetChordSymbol);
  const targetRoot = parsed?.root ?? 'C';
  const q = parsed?.quality ?? '';
  const isMinorOrHalfDim =
    q === 'm' || q === 'm7' || q === 'm7(b5)' || q === 'ø' || q === 'dim' || q === 'º';

  // V7 is a Perfect 5th above target (7 semitones up, 4 diatonic degrees up)
  const dominantRoot = spellInterval(targetRoot, 7, 4);
  if (isMinorOrHalfDim) {
    return {
      targetQuality: 'minor_or_half_dim',
      dominantRoot,
      dominantSymbol: `${dominantRoot}7(b9/b13)`,
      recommendedTensions: 'b9/b13',
      explanationPt: `${dominantRoot}7 prepara alvo menor/meio-diminuto (${targetChordSymbol}): use b9 e b13 (ex.: A7(b9/b13) → Dm7(b5) ou B7(b9/b13) → Em).`,
    };
  }
  return {
    targetQuality: 'major',
    dominantRoot,
    dominantSymbol: `${dominantRoot}7(9/13)`,
    recommendedTensions: '9/13',
    explanationPt: `${dominantRoot}7 prepara alvo maior/dominante (${targetChordSymbol}): use 9 e 13 naturais (ex.: A7(9/13) → D7M ou B7(9/13) → E7).`,
  };
}

/** Distinguishes true inversions (bass is chord tone) from pedal/hybrid slash chords. */
export function analyzeInversion(symbol: string): {
  isSlash: boolean;
  isTrueInversion: boolean;
  bassRole: string;
  labelPt: string;
  detailPt: string;
} {
  const parsed = parseChordSymbol(symbol);
  if (!parsed || !parsed.bassNote) {
    return {
      isSlash: false,
      isTrueInversion: false,
      bassRole: 'T',
      labelPt: 'Estado fundamental',
      detailPt: 'O baixo coincide com a tônica do acorde.',
    };
  }
  const rootPc = noteNameToPitchClass(parsed.root);
  const bassPc = noteNameToPitchClass(parsed.bassNote);
  const diff = normalizePc(bassPc - rootPc);
  const expected = new Set(getExpectedChordIntervals(parsed.raw.split('/')[0]));
  const badge = getIntervalBadgeForChordTone(diff, parsed.raw);
  const isTrue = expected.has(diff) && diff !== 0;

  if (isTrue) {
    const orderMap: Record<number, string> = {
      3: '1ª inversão (baixo na 3m)',
      4: '1ª inversão (baixo na 3M)',
      6: '2ª inversão (baixo na 5d)',
      7: '2ª inversão (baixo na 5J)',
      9: '3ª inversão (baixo na 7d)',
      10: '3ª inversão (baixo na 7m)',
      11: '3ª inversão (baixo na 7M)',
    };
    return {
      isSlash: true,
      isTrueInversion: true,
      bassRole: badge.label,
      labelPt: orderMap[diff] ?? `Inversão (${badge.label})`,
      detailPt: `Inversão verdadeira: ${parsed.bassNote} faz parte do acorde ${parsed.root}${parsed.quality}. Mantém a função harmônica.`,
    };
  }
  return {
    isSlash: true,
    isTrueInversion: false,
    bassRole: badge.label,
    labelPt: `Baixo pedal / híbrido (${parsed.bassNote} = ${badge.label})`,
    detailPt: `Não é inversão clássica: ${parsed.bassNote} não pertence à formação básica de ${parsed.root}${parsed.quality} (ex.: G/A, Dm7/F#).`,
  };
}

/** Converts common BR/EU vs US chord symbols (focusing on add9 vs 7(9), 7M vs maj7, º vs dim7). */
export function convertNotationRegion(symbol: string, region: NotationRegion): string {
  const s = symbol.trim();
  if (!s) return s;
  if (region === 'US') {
    // BR X7(9) -> US X9; BR X9 (without 7) -> US Xadd9; BR X7M -> US Xmaj7; BR Xº -> US Xdim7; BR Xm7(b5)/Xø -> US Xm7b5
    if (/^([A-G][#b]?)7\(9\)/.test(s)) {
      return s.replace(/^([A-G][#b]?)7\(9\)/, '$19');
    }
    if (/^([A-G][#b]?)9(?=$|\/)/.test(s)) {
      return s.replace(/^([A-G][#b]?)9(?=$|\/)/, '$1add9');
    }
    return s
      .replace(/^([A-G][#b]?)7M/, '$1maj7')
      .replace(/^([A-G][#b]?)º/, '$1dim7')
      .replace(/^([A-G][#b]?)ø/, '$1m7b5');
  }
  // Convert US -> BR
  if (/^([A-G][#b]?)add9/.test(s)) {
    return s.replace(/^([A-G][#b]?)add9/, '$19');
  }
  if (/^([A-G][#b]?)9(?=$|\/)/.test(s)) {
    return s.replace(/^([A-G][#b]?)9(?=$|\/)/, '$17(9)');
  }
  return s
    .replace(/^([A-G][#b]?)maj7/, '$17M')
    .replace(/^([A-G][#b]?)dim7/, '$1º')
    .replace(/^([A-G][#b]?)m7b5/, '$1m7(b5)');
}

/** Quick helper explaining A7M(#11) vs A7M(b5). */
export const SHARP11_VS_B5_NOTE = {
  sharp11: 'A7M(#11) = A – C# – E – G# – D# (mantém a 5ª justa E!)',
  b5: 'A7M(b5) = A – C# – Eb – G# (substitui a 5ª justa E por Eb!)',
};

/** Maps a MIDI note (40..84) to its diatonic step position on a Treble Clef (Clave de Sol) staff.
 *  Step 0 = E4 (bottom line), Step 1 = F4 (first space), ..., Step 8 = F5 (top line).
 *  Middle C (C4 = MIDI 60) = step -2 (1 ledger line below).
 */
export function midiToTrebleClefPosition(
  midi: number,
  preferFlats = false
): {
  diatonicStep: number; // relative to E4=0
  letter: 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B';
  octave: number;
  accidental: '' | '#' | 'b';
  noteName: string;
  ledgerLines: number[]; // step indices needing ledger lines (e.g. -2, -4, 10, 12)
} {
  const safeMidi = Math.max(40, Math.min(88, Math.round(midi)));
  const octave = Math.floor(safeMidi / 12) - 1;
  const pc = normalizePc(safeMidi);
  const name = pitchClassToNoteName(pc, preferFlats);
  const letter = (name[0] as 'C' | 'D' | 'E' | 'F' | 'G' | 'A' | 'B') || 'C';
  const accidental = (name.slice(1) as '' | '#' | 'b') || '';

  const letterOrder: Record<string, number> = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
  const absStep = octave * 7 + letterOrder[letter];
  const e4AbsStep = 4 * 7 + 2; // 30
  const diatonicStep = absStep - e4AbsStep;

  const ledgerLines: number[] = [];
  if (diatonicStep <= -2) {
    for (let s = -2; s >= diatonicStep; s -= 2) ledgerLines.push(s);
  }
  if (diatonicStep >= 10) {
    for (let s = 10; s <= diatonicStep; s += 2) ledgerLines.push(s);
  }

  return {
    diatonicStep,
    letter,
    octave,
    accidental,
    noteName: `${letter}${accidental}${octave}`,
    ledgerLines,
  };
}

/** Converts a diatonic step relative to E4 (0) back to natural MIDI note (e.g., 0->64 E4, -2->60 C4). */
export function trebleStepToNaturalMidi(diatonicStep: number): {
  midi: number;
  letter: string;
  octave: number;
  noteName: string;
} {
  const e4AbsStep = 4 * 7 + 2;
  const absStep = e4AbsStep + diatonicStep;
  const octave = Math.floor(absStep / 7);
  const letterIdx = ((absStep % 7) + 7) % 7;
  const letter = LETTERS[letterIdx];
  const midi = (octave + 1) * 12 + LETTER_TO_PC[letter];
  return { midi, letter, octave, noteName: `${letter}${octave}` };
}

/** MQM Harmonic Field quick-recognition tips. */
export const HARMONIC_FIELD_TIPS = [
  'Dois acordes X7M vizinhos (1/2 tom ou 2,5 tons) indicam imediatamente os graus I e IV.',
  'Dois acordes Xm7 separados por 1 tom indicam os graus II e III (ex.: Bm7–C#m7 em A Maior).',
  'Um único acorde X7 no campo aponta diretamente para o V grau dominante (tensão → I).',
  'Cuidado na Prova I: em Lá Maior (A), o III grau é C#m7 (NUNCA Cm7!). Em Fá Maior (F), o II grau é Gm7!',
] as const;

