import {
  BuiltSoloDrill,
  SoloChordSlot,
  SoloDegree,
  SoloDrillId,
  SoloDrillMeta,
  SoloDrillProgress,
  SoloDrillVariationId,
  SoloKey,
  SoloMapNode,
  SoloNoteEvent,
  SoloPicking,
  SoloRating,
  SoloRole,
  SoloStorageState,
  SoloTechnique,
} from './soloTypes';

export const SOLO_STORAGE_KEY = 'violao_lab_solo_v1';

/** Standard guitar tuning: index 0 = e1 (top/thinnest), index 5 = E6 (bottom/thickest). */
export const STRING_OPEN_MIDI = [64, 59, 55, 50, 45, 40] as const;

export const STRING_LABELS = ['e1', 'B2', 'G3', 'D4', 'A5', 'E6'] as const;

export const STRING_LABELS_PT = ['1ª Mi', '2ª Si', '3ª Sol', '4ª Ré', '5ª Lá', '6ª Mi'] as const;

export const STRING_LETTERS = ['e', 'B', 'G', 'D', 'A', 'E'] as const;

const NOTE_PT_MAP: Record<string, string> = {
  C: 'Dó',
  'C#': 'Dó#',
  Db: 'Réb',
  D: 'Ré',
  'D#': 'Ré#',
  Eb: 'Mib',
  E: 'Mi',
  F: 'Fá',
  'F#': 'Fá#',
  Gb: 'Solb',
  G: 'Sol',
  'G#': 'Sol#',
  Ab: 'Láb',
  A: 'Lá',
  'A#': 'Lá#',
  Bb: 'Sib',
  B: 'Si',
};

const DEGREE_PT_MAP: Record<SoloDegree, string> = {
  T: 'Tônica',
  '2': '2ª',
  b3: 'Terça menor',
  '3': 'Terça maior',
  '4': '4ª',
  b5: '5ª dim.',
  '5': 'Quinta',
  b6: '6ª menor',
  '6': '6ª',
  b7: '7ª menor',
  '7': '7ª maior',
};

export function noteNamePt(noteName: string): string {
  return NOTE_PT_MAP[noteName] ?? noteName;
}

export function degreeNamePt(degree: SoloDegree): string {
  return DEGREE_PT_MAP[degree] ?? degree;
}

const CHROMATIC_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'] as const;
const CHROMATIC_FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

export const SOLO_KEYS: readonly SoloKey[] = ['Am', 'Em', 'Dm', 'G', 'C', 'A'];

interface KeySpec {
  key: SoloKey;
  rootPc: number;
  isMinor: boolean;
  preferFlats: boolean;
  /** Playable root fret on E6 (index 5) for closed box 1 shapes. */
  box1BaseFret: number;
  /** Playable closed anchor fret on G3 (index 2) so Drill 1 NEVER uses confusing open strings. */
  islandRootFretOnG3: number;
  /** Prefer open position on Em so users also see the clear "SOLTA" chip on Drills 2-4. */
  allowOpenBox1: boolean;
  /** Progression chords (4 bars) relative to the key. */
  progression: Array<{ symbol: string; rootPc: number; rootMidi: number; intervals: number[] }>;
}

export const KEY_SPECS: Record<SoloKey, KeySpec> = {
  Am: {
    key: 'Am',
    rootPc: 9,
    isMinor: true,
    preferFlats: false,
    box1BaseFret: 5,
    islandRootFretOnG3: 2,
    allowOpenBox1: false,
    progression: [
      { symbol: 'Am', rootPc: 9, rootMidi: 45, intervals: [0, 3, 7] },
      { symbol: 'F', rootPc: 5, rootMidi: 41, intervals: [0, 4, 7] },
      { symbol: 'C', rootPc: 0, rootMidi: 48, intervals: [0, 4, 7] },
      { symbol: 'G', rootPc: 7, rootMidi: 43, intervals: [0, 4, 7] },
    ],
  },
  Em: {
    key: 'Em',
    rootPc: 4,
    isMinor: true,
    preferFlats: false,
    box1BaseFret: 0,
    islandRootFretOnG3: 9,
    allowOpenBox1: true,
    progression: [
      { symbol: 'Em', rootPc: 4, rootMidi: 40, intervals: [0, 3, 7] },
      { symbol: 'C', rootPc: 0, rootMidi: 48, intervals: [0, 4, 7] },
      { symbol: 'G', rootPc: 7, rootMidi: 43, intervals: [0, 4, 7] },
      { symbol: 'D', rootPc: 2, rootMidi: 50, intervals: [0, 4, 7] },
    ],
  },
  Dm: {
    key: 'Dm',
    rootPc: 2,
    isMinor: true,
    preferFlats: true,
    box1BaseFret: 10,
    islandRootFretOnG3: 7,
    allowOpenBox1: false,
    progression: [
      { symbol: 'Dm', rootPc: 2, rootMidi: 50, intervals: [0, 3, 7] },
      { symbol: 'Bb', rootPc: 10, rootMidi: 46, intervals: [0, 4, 7] },
      { symbol: 'F', rootPc: 5, rootMidi: 41, intervals: [0, 4, 7] },
      { symbol: 'C', rootPc: 0, rootMidi: 48, intervals: [0, 4, 7] },
    ],
  },
  G: {
    key: 'G',
    rootPc: 7,
    isMinor: false,
    preferFlats: false,
    box1BaseFret: 3,
    islandRootFretOnG3: 12,
    allowOpenBox1: false,
    progression: [
      { symbol: 'G', rootPc: 7, rootMidi: 43, intervals: [0, 4, 7] },
      { symbol: 'D', rootPc: 2, rootMidi: 50, intervals: [0, 4, 7] },
      { symbol: 'Em', rootPc: 4, rootMidi: 40, intervals: [0, 3, 7] },
      { symbol: 'C', rootPc: 0, rootMidi: 48, intervals: [0, 4, 7] },
    ],
  },
  C: {
    key: 'C',
    rootPc: 0,
    isMinor: false,
    preferFlats: false,
    box1BaseFret: 8,
    islandRootFretOnG3: 5,
    allowOpenBox1: false,
    progression: [
      { symbol: 'C', rootPc: 0, rootMidi: 48, intervals: [0, 4, 7] },
      { symbol: 'G', rootPc: 7, rootMidi: 43, intervals: [0, 4, 7] },
      { symbol: 'Am', rootPc: 9, rootMidi: 45, intervals: [0, 3, 7] },
      { symbol: 'F', rootPc: 5, rootMidi: 41, intervals: [0, 4, 7] },
    ],
  },
  A: {
    key: 'A',
    rootPc: 9,
    isMinor: false,
    preferFlats: false,
    box1BaseFret: 5,
    islandRootFretOnG3: 2,
    allowOpenBox1: false,
    progression: [
      { symbol: 'A', rootPc: 9, rootMidi: 45, intervals: [0, 4, 7] },
      { symbol: 'E', rootPc: 4, rootMidi: 40, intervals: [0, 4, 7] },
      { symbol: 'F#m', rootPc: 6, rootMidi: 42, intervals: [0, 3, 7] },
      { symbol: 'D', rootPc: 2, rootMidi: 50, intervals: [0, 4, 7] },
    ],
  },
};

export const SOLO_DRILLS: readonly SoloDrillMeta[] = [
  {
    id: 'island_3',
    level: 1,
    title: 'Ilha de 3 Notas (T · 3 · 5)',
    shortTitle: 'Ilha T·3·5',
    tip: 'Repouse na Tônica (âmbar) e deixe a pausa respirar antes da próxima frase.',
    defaultBpm: 72,
    minBpm: 45,
    maxBpm: 120,
    bars: 2,
    beatsPerBar: 4,
    isMinor: true,
  },
  {
    id: 'pentatonic_motifs',
    level: 2,
    title: 'Pentatônica Caixa 1 — Motivos',
    shortTitle: 'Caixa 1',
    tip: 'Alterne indicador e médio (i / m) ou palheta alternada mantendo o pulso firme.',
    defaultBpm: 76,
    minBpm: 45,
    maxBpm: 140,
    bars: 2,
    beatsPerBar: 4,
    isMinor: true,
    variations: [
      { id: 'ascending', label: 'Subida Musical' },
      { id: 'groups_of_3', label: 'Grupos de 3' },
      { id: 'legato', label: 'Ligados Simples' },
    ],
  },
  {
    id: 'target_tones',
    level: 3,
    title: 'Notas-Alvo nos Acordes',
    shortTitle: 'Notas-Alvo',
    tip: 'Ouça o acorde mudar e pouse na nota marcada como ALVO no tempo 1.',
    defaultBpm: 72,
    minBpm: 45,
    maxBpm: 130,
    bars: 4,
    beatsPerBar: 4,
    isMinor: true,
  },
  {
    id: 'speed_ladder',
    level: 4,
    title: 'Escada de Velocidade',
    shortTitle: 'Escada BPM',
    tip: 'Soltou o polegar e o ombro?',
    defaultBpm: 74,
    minBpm: 50,
    maxBpm: 145,
    bars: 6,
    beatsPerBar: 4,
    isMinor: true,
  },
];

export function getSoloDrillMeta(id: SoloDrillId): SoloDrillMeta {
  return SOLO_DRILLS.find((d) => d.id === id) ?? SOLO_DRILLS[0];
}

export function noteNameFromMidi(midi: number, preferFlats = false): string {
  const pc = ((midi % 12) + 12) % 12;
  return preferFlats ? CHROMATIC_FLAT[pc] : CHROMATIC_SHARP[pc];
}

export function midiFromStringFret(stringIndex: number, fret: number): number {
  const open = STRING_OPEN_MIDI[Math.max(0, Math.min(5, stringIndex))];
  return open + fret;
}

const SEMITONE_TO_DEGREE: Record<number, SoloDegree> = {
  0: 'T',
  1: '2',
  2: '2',
  3: 'b3',
  4: '3',
  5: '4',
  6: 'b5',
  7: '5',
  8: 'b6',
  9: '6',
  10: 'b7',
  11: '7',
};

export function degreeFromMidi(midi: number, rootPc: number): SoloDegree {
  const semitones = ((midi - rootPc) % 12 + 12) % 12;
  return SEMITONE_TO_DEGREE[semitones] ?? 'T';
}

function roleFromDegree(degree: SoloDegree): SoloRole {
  if (degree === 'T') return 'root';
  if (degree === 'b3' || degree === '3' || degree === '5') return 'chordTone';
  return 'scale';
}

function fingerFromOffset(offset: number, fret: number): 0 | 1 | 2 | 3 | 4 {
  if (fret === 0) return 0;
  if (offset <= 0) return 1;
  if (offset === 1) return 2;
  if (offset === 2) return 3;
  return 4;
}

function makeEvent(
  id: string,
  beat: number,
  durationBeats: number,
  stringIndex: number,
  fret: number,
  offsetFromBase: number,
  picking: SoloPicking,
  keySpec: KeySpec,
  options?: {
    technique?: SoloTechnique;
    isTargetNote?: boolean;
    fingerOverride?: 0 | 1 | 2 | 3 | 4;
    roleOverride?: SoloRole;
    degreeOverride?: SoloDegree;
  }
): SoloNoteEvent {
  const safeFret = Math.max(0, fret);
  const midi = midiFromStringFret(stringIndex, safeFret);
  const degree = options?.degreeOverride ?? degreeFromMidi(midi, keySpec.rootPc);
  const noteName = noteNameFromMidi(midi, keySpec.preferFlats);
  const role = options?.roleOverride ?? roleFromDegree(degree);
  const finger =
    options?.technique === 'rest'
      ? 0
      : options?.fingerOverride ?? fingerFromOffset(offsetFromBase, safeFret);

  return {
    id,
    beat,
    durationBeats,
    stringIndex,
    fret: safeFret,
    degree,
    noteName,
    finger,
    picking,
    role,
    isTargetNote: Boolean(options?.isTargetNote),
    technique: options?.technique ?? 'normal',
  };
}

function buildChordsForBars(keySpec: KeySpec, bars: number): SoloChordSlot[] {
  const slots: SoloChordSlot[] = [];
  for (let bar = 0; bar < bars; bar++) {
    const src = keySpec.progression[bar % keySpec.progression.length];
    slots.push({
      bar,
      symbol: src.symbol,
      rootMidi: src.rootMidi,
      intervals: src.intervals,
      pitchClasses: src.intervals.map((iv) => (src.rootPc + iv) % 12),
    });
  }
  return slots;
}

/**
 * Minor/Major pentatonic Box 1 node offsets relative to `baseFret` on E6 (stringIndex 5).
 * Minor Box 1: 1-4 | 1-3 | 1-3 | 1-3 | 1-4 | 1-4
 * Major Box 1 (relative shape anchored on root): shift offsets cleanly inside a 4-fret span.
 */
function getBox1Offsets(isMinor: boolean): Array<{ s: number; off: number; f: 1 | 2 | 3 | 4 }> {
  if (isMinor) {
    return [
      { s: 5, off: 0, f: 1 }, { s: 5, off: 3, f: 4 },
      { s: 4, off: 0, f: 1 }, { s: 4, off: 2, f: 3 },
      { s: 3, off: 0, f: 1 }, { s: 3, off: 2, f: 3 },
      { s: 2, off: 0, f: 1 }, { s: 2, off: 2, f: 3 },
      { s: 1, off: 0, f: 1 }, { s: 1, off: 3, f: 4 },
      { s: 0, off: 0, f: 1 }, { s: 0, off: 3, f: 4 },
    ];
  }
  // Major pentatonic anchored with T on E6 fret (baseFret) using fingers 2-4 / 1-4 (no shift needed)
  return [
    { s: 5, off: 0, f: 2 }, { s: 5, off: 2, f: 4 },
    { s: 4, off: -1, f: 1 }, { s: 4, off: 2, f: 4 },
    { s: 3, off: -1, f: 1 }, { s: 3, off: 2, f: 4 },
    { s: 2, off: -1, f: 1 }, { s: 2, off: 1, f: 3 },
    { s: 1, off: 0, f: 2 }, { s: 1, off: 2, f: 4 },
    { s: 0, off: 0, f: 2 }, { s: 0, off: 2, f: 4 },
  ];
}

interface IslandTriple {
  root: { s: number; fret: number; finger: 0 | 1 | 2 | 3 | 4 };
  third: { s: number; fret: number; finger: 0 | 1 | 2 | 3 | 4 };
  fifth: { s: number; fret: number; finger: 0 | 1 | 2 | 3 | 4 };
}

/**
 * Ergonomic Drill 1 ("Ilha T·3·5") shapes — max 3–4 fret span, zero awkward jumps,
 * strictly verified against standard tuning E-A-D-G-B-e.
 */
const ISLAND_SHAPES: Record<SoloKey, IslandTriple> = {
  Am: {
    root: { s: 3, fret: 7, finger: 3 },  // 4ª Ré c7 = Lá (T)
    third: { s: 2, fret: 5, finger: 1 }, // 3ª Sol c5 = Dó (b3)
    fifth: { s: 1, fret: 5, finger: 2 }, // 2ª Si c5 = Mi (5)
  },
  Em: {
    root: { s: 3, fret: 2, finger: 2 },  // 4ª Ré c2 = Mi (T)
    third: { s: 2, fret: 0, finger: 0 }, // 3ª Sol SOLTA = Sol (b3)
    fifth: { s: 1, fret: 0, finger: 0 }, // 2ª Si SOLTA = Si (5)
  },
  Dm: {
    root: { s: 4, fret: 5, finger: 4 },  // 5ª Lá c5 = Ré (T)
    third: { s: 3, fret: 3, finger: 2 }, // 4ª Ré c3 = Fá (b3)
    fifth: { s: 2, fret: 2, finger: 1 }, // 3ª Sol c2 = Lá (5)
  },
  G: {
    root: { s: 3, fret: 5, finger: 3 },  // 4ª Ré c5 = Sol (T)
    third: { s: 2, fret: 4, finger: 2 }, // 3ª Sol c4 = Si (3)
    fifth: { s: 1, fret: 3, finger: 1 }, // 2ª Si c3 = Ré (5)
  },
  C: {
    root: { s: 4, fret: 3, finger: 3 },  // 5ª Lá c3 = Dó (T)
    third: { s: 3, fret: 2, finger: 2 }, // 4ª Ré c2 = Mi (3)
    fifth: { s: 2, fret: 0, finger: 0 }, // 3ª Sol SOLTA = Sol (5)
  },
  A: {
    root: { s: 3, fret: 7, finger: 3 },  // 4ª Ré c7 = Lá (T)
    third: { s: 2, fret: 6, finger: 2 }, // 3ª Sol c6 = Dó# (3)
    fifth: { s: 1, fret: 5, finger: 1 }, // 2ª Si c5 = Mi (5)
  },
};

function buildDrill1Island(keySpec: KeySpec): {
  events: SoloNoteEvent[];
  chords: SoloChordSlot[];
  mapNodes: SoloMapNode[];
} {
  const shape = ISLAND_SHAPES[keySpec.key] ?? ISLAND_SHAPES.Am;
  const { root, third, fifth } = shape;

  const chords: SoloChordSlot[] = [
    {
      bar: 0,
      symbol: keySpec.key,
      rootMidi: keySpec.progression[0].rootMidi,
      intervals: keySpec.progression[0].intervals,
      pitchClasses: keySpec.progression[0].intervals.map((iv) => (keySpec.rootPc + iv) % 12),
    },
    {
      bar: 1,
      symbol: keySpec.key,
      rootMidi: keySpec.progression[0].rootMidi,
      intervals: keySpec.progression[0].intervals,
      pitchClasses: keySpec.progression[0].intervals.map((iv) => (keySpec.rootPc + iv) % 12),
    },
  ];

  // Short lyrical phrases with natural breathing rests so the ear locks onto T, 3/b3, and 5
  const events: SoloNoteEvent[] = [
    // Bar 1: T (1.5) -> 3/b3 (1.0) -> T (0.75) + rest
    makeEvent('i1_0', 0, 1.5, root.s, root.fret, 0, 'i', keySpec, {
      fingerOverride: root.finger,
      isTargetNote: true,
    }),
    makeEvent('i1_1', 1.5, 1.0, third.s, third.fret, 0, 'm', keySpec, {
      fingerOverride: third.finger,
    }),
    makeEvent('i1_2', 2.5, 0.75, root.s, root.fret, 0, 'i', keySpec, {
      fingerOverride: root.finger,
      isTargetNote: true,
    }),
    // Bar 2: T (0.5) -> 3/b3 (0.5) -> 5 (1.25) -> 3/b3 (0.5) -> T (0.9)
    makeEvent('i1_3', 4.0, 0.5, root.s, root.fret, 0, 'i', keySpec, {
      fingerOverride: root.finger,
    }),
    makeEvent('i1_4', 4.5, 0.5, third.s, third.fret, 0, 'm', keySpec, {
      fingerOverride: third.finger,
    }),
    makeEvent('i1_5', 5.0, 1.25, fifth.s, fifth.fret, 0, 'i', keySpec, {
      fingerOverride: fifth.finger,
      isTargetNote: true,
    }),
    makeEvent('i1_6', 6.5, 0.5, third.s, third.fret, 0, 'm', keySpec, {
      fingerOverride: third.finger,
    }),
    makeEvent('i1_7', 7.0, 0.9, root.s, root.fret, 0, 'i', keySpec, {
      fingerOverride: root.finger,
      isTargetNote: true,
    }),
  ];

  const mapNodes: SoloMapNode[] = [
    {
      stringIndex: root.s,
      fret: root.fret,
      degree: 'T',
      noteName: noteNameFromMidi(midiFromStringFret(root.s, root.fret), keySpec.preferFlats),
      finger: root.finger,
      role: 'root',
      isTargetNote: true,
    },
    {
      stringIndex: third.s,
      fret: third.fret,
      degree: keySpec.isMinor ? 'b3' : '3',
      noteName: noteNameFromMidi(midiFromStringFret(third.s, third.fret), keySpec.preferFlats),
      finger: third.finger,
      role: 'chordTone',
      isTargetNote: false,
    },
    {
      stringIndex: fifth.s,
      fret: fifth.fret,
      degree: '5',
      noteName: noteNameFromMidi(midiFromStringFret(fifth.s, fifth.fret), keySpec.preferFlats),
      finger: fifth.finger,
      role: 'chordTone',
      isTargetNote: true,
    },
  ];

  return { events, chords, mapNodes };
}

function buildBox1MapNodes(keySpec: KeySpec): {
  baseFret: number;
  mapNodes: SoloMapNode[];
  boxAsc: Array<{ s: number; fret: number; off: number; f: 0 | 1 | 2 | 3 | 4 }>;
} {
  const baseFret = keySpec.allowOpenBox1 ? 0 : keySpec.box1BaseFret;
  const raw = getBox1Offsets(keySpec.isMinor);

  const boxAsc = raw.map((item) => {
    const fret = Math.max(0, baseFret + item.off);
    const f: 0 | 1 | 2 | 3 | 4 =
      fret === 0
        ? 0
        : baseFret === 0
          ? fret === 1
            ? 1
            : fret === 2
              ? 2
              : 3
          : item.f;
    return { s: item.s, fret, off: item.off, f };
  });

  const mapNodes: SoloMapNode[] = boxAsc.map((n) => {
    const midi = midiFromStringFret(n.s, n.fret);
    const degree = degreeFromMidi(midi, keySpec.rootPc);
    return {
      stringIndex: n.s,
      fret: n.fret,
      degree,
      noteName: noteNameFromMidi(midi, keySpec.preferFlats),
      finger: n.f,
      role: roleFromDegree(degree),
      isTargetNote: degree === 'T',
    };
  });

  return { baseFret, mapNodes, boxAsc };
}

function buildDrill2Pentatonic(
  keySpec: KeySpec,
  variationId: SoloDrillVariationId
): {
  events: SoloNoteEvent[];
  chords: SoloChordSlot[];
  mapNodes: SoloMapNode[];
} {
  const { mapNodes, boxAsc } = buildBox1MapNodes(keySpec);
  const chords = buildChordsForBars(keySpec, 2);
  // Keep tonic chord for calm modal focus in Drill 2
  chords[1] = { ...chords[0], bar: 1 };

  const events: SoloNoteEvent[] = [];

  if (variationId === 'ascending') {
    // Starts and resolves squarely on the Tonic (boxAsc[5] = 4ª Ré T) — zero awkward leaps
    const phrase = [
      boxAsc[5], boxAsc[6], boxAsc[7], boxAsc[8],
      boxAsc[9], boxAsc[10], boxAsc[11], boxAsc[10],
      boxAsc[9], boxAsc[8], boxAsc[7], boxAsc[6],
      boxAsc[5],
    ];
    phrase.forEach((n, idx) => {
      const beat = idx < 8 ? idx * 0.5 : 4 + (idx - 8) * 0.5;
      const isLast = idx === phrase.length - 1;
      const dur = isLast ? 1.4 : 0.48;
      events.push(
        makeEvent(`p2a_${idx}`, beat, dur, n.s, n.fret, n.off, idx % 2 === 0 ? 'i' : 'm', keySpec, {
          fingerOverride: n.f,
          isTargetNote: idx === 0 || isLast,
        })
      );
    });
  } else if (variationId === 'groups_of_3') {
    // Melodic agility sequence in groups of 3 starting & ending on Tonic (boxAsc[5])
    const src = [
      boxAsc[5], boxAsc[6], boxAsc[7],
      boxAsc[6], boxAsc[7], boxAsc[8],
      boxAsc[7], boxAsc[8], boxAsc[9],
      boxAsc[8], boxAsc[9], boxAsc[10],
      boxAsc[10], boxAsc[9], boxAsc[8],
      boxAsc[7], boxAsc[6], boxAsc[5],
    ];
    const step = 0.38;
    src.forEach((n, idx) => {
      const isLast = idx === src.length - 1;
      const beat = isLast ? 7.0 : Math.min(6.6, idx * (7.0 / (src.length - 1)));
      events.push(
        makeEvent(`p2g_${idx}`, Number(beat.toFixed(3)), isLast ? 0.95 : step, n.s, n.fret, n.off, idx % 2 === 0 ? 'i' : 'm', keySpec, {
          fingerOverride: n.f,
          isTargetNote: idx === 0 || isLast,
        })
      );
    });
  } else {
    // Legato: hammer-on ascending pairs starting on Tonic, pull-off descending resolving to Tonic
    const pairsUp: Array<[typeof boxAsc[0], typeof boxAsc[0]]> = [
      [boxAsc[5], boxAsc[6]],
      [boxAsc[7], boxAsc[8]],
      [boxAsc[8], boxAsc[9]],
      [boxAsc[10], boxAsc[11]],
    ];
    pairsUp.forEach(([a, b], i) => {
      const beat = i * 1.0;
      events.push(
        makeEvent(`p2l_u${i}_a`, beat, 0.5, a.s, a.fret, a.off, 'i', keySpec, {
          fingerOverride: a.f,
          technique: 'normal',
          isTargetNote: i === 0,
        }),
        makeEvent(`p2l_u${i}_b`, beat + 0.5, 0.48, b.s, b.fret, b.off, 'i', keySpec, {
          fingerOverride: b.f,
          technique: 'hammer',
        })
      );
    });
    const pairsDown: Array<[typeof boxAsc[0], typeof boxAsc[0]]> = [
      [boxAsc[11], boxAsc[10]],
      [boxAsc[9], boxAsc[8]],
      [boxAsc[7], boxAsc[6]],
      [boxAsc[6], boxAsc[5]],
    ];
    pairsDown.forEach(([a, b], i) => {
      const beat = 4 + i * 1.0;
      events.push(
        makeEvent(`p2l_d${i}_a`, beat, 0.5, a.s, a.fret, a.off, 'm', keySpec, {
          fingerOverride: a.f,
          technique: 'normal',
        }),
        makeEvent(`p2l_d${i}_b`, beat + 0.5, 0.48, b.s, b.fret, b.off, 'm', keySpec, {
          fingerOverride: b.f,
          technique: 'pull',
          isTargetNote: i === 3,
        })
      );
    });
  }

  return { events, chords, mapNodes };
}

function buildDrill3TargetTones(keySpec: KeySpec): {
  events: SoloNoteEvent[];
  chords: SoloChordSlot[];
  mapNodes: SoloMapNode[];
} {
  const { mapNodes, boxAsc } = buildBox1MapNodes(keySpec);
  const chords = buildChordsForBars(keySpec, 4);
  const events: SoloNoteEvent[] = [];

  // 4-bar progression (e.g. Am -> F -> C -> G). Pick a real chord-tone landing note on beat 1 of EVERY bar!
  const candidates = boxAsc.slice(5); // upper-mid lead register starting from Tonic on D4
  chords.forEach((chord, barIdx) => {
    const chordPcs = new Set(chord.pitchClasses);
    const matches = candidates.filter((n) => chordPcs.has(midiFromStringFret(n.s, n.fret) % 12));
    // Start bar 0 right on the Tonic (boxAsc[5]) whenever it belongs to the tonic chord
    const landing =
      barIdx === 0 && chordPcs.has(midiFromStringFret(boxAsc[5].s, boxAsc[5].fret) % 12)
        ? boxAsc[5]
        : matches[barIdx % Math.max(1, matches.length)] ?? boxAsc[5];
    const leadA = boxAsc[Math.min(boxAsc.length - 1, 6 + (barIdx % 3))];
    const leadB = boxAsc[Math.min(boxAsc.length - 1, 7 + (barIdx % 3))];
    const leadC = matches[(barIdx + 1) % Math.max(1, matches.length)] ?? landing;
    const baseBeat = barIdx * 4;

    events.push(
      makeEvent(`t3_${barIdx}_0`, baseBeat + 0, 1.45, landing.s, landing.fret, landing.off, 'i', keySpec, {
        fingerOverride: landing.f,
        isTargetNote: chordPcs.has(midiFromStringFret(landing.s, landing.fret) % 12),
      }),
      makeEvent(`t3_${barIdx}_1`, baseBeat + 1.5, 0.5, leadA.s, leadA.fret, leadA.off, 'm', keySpec, {
        fingerOverride: leadA.f,
        isTargetNote: false,
      }),
      makeEvent(`t3_${barIdx}_2`, baseBeat + 2.0, 0.75, leadB.s, leadB.fret, leadB.off, 'i', keySpec, {
        fingerOverride: leadB.f,
        isTargetNote: false,
      }),
      makeEvent(`t3_${barIdx}_3`, baseBeat + 3.0, 0.85, leadC.s, leadC.fret, leadC.off, 'm', keySpec, {
        fingerOverride: leadC.f,
        isTargetNote: chordPcs.has(midiFromStringFret(leadC.s, leadC.fret) % 12),
      })
    );
  });

  // Highlight nodes belonging to the first bar chord initially
  const firstChordPcs = new Set(chords[0].pitchClasses);
  const annotatedMap = mapNodes.map((node) => ({
    ...node,
    isTargetNote: firstChordPcs.has(midiFromStringFret(node.stringIndex, node.fret) % 12),
  }));

  return { events, chords, mapNodes: annotatedMap };
}

function buildDrill4SpeedLadder(keySpec: KeySpec): {
  events: SoloNoteEvent[];
  chords: SoloChordSlot[];
  mapNodes: SoloMapNode[];
} {
  const { mapNodes, boxAsc } = buildBox1MapNodes(keySpec);
  const chords = buildChordsForBars(keySpec, 6);
  const events: SoloNoteEvent[] = [];

  // 6-bar neuro-motor cycle: bars 0-1 (base), bars 2-3 (burst +10), bars 4-5 (consolidate +5)
  // Repeatable 8-note motif starting squarely on the Tonic (boxAsc[5] = 4ª Ré T)!
  const motif = [
    boxAsc[5], boxAsc[6], boxAsc[7], boxAsc[8],
    boxAsc[9], boxAsc[8], boxAsc[7], boxAsc[6],
  ];
  for (let bar = 0; bar < 6; bar++) {
    const baseBeat = bar * 4;
    const chordPcs = new Set(chords[bar].pitchClasses);
    motif.forEach((n, idx) => {
      const pc = midiFromStringFret(n.s, n.fret) % 12;
      events.push(
        makeEvent(`sl_${bar}_${idx}`, baseBeat + idx * 0.5, 0.46, n.s, n.fret, n.off, idx % 2 === 0 ? 'i' : 'm', keySpec, {
          fingerOverride: n.f,
          isTargetNote: idx === 0 && (bar === 0 || bar === 2 || bar === 4) && chordPcs.has(pc),
        })
      );
    });
  }

  return { events, chords, mapNodes };
}

export function buildSoloDrill(
  drillId: SoloDrillId,
  key: SoloKey,
  variationId: SoloDrillVariationId = 'ascending'
): BuiltSoloDrill {
  const meta = getSoloDrillMeta(drillId);
  const keySpec = KEY_SPECS[key] ?? KEY_SPECS.Am;

  const built =
    drillId === 'island_3'
      ? buildDrill1Island(keySpec)
      : drillId === 'pentatonic_motifs'
        ? buildDrill2Pentatonic(keySpec, variationId)
        : drillId === 'target_tones'
          ? buildDrill3TargetTones(keySpec)
          : buildDrill4SpeedLadder(keySpec);

  const frets = built.mapNodes.map((n) => n.fret);
  const hasOpenNotes = frets.some((f) => f === 0);
  const nonZeroFrets = frets.filter((f) => f > 0);
  const rawMin = nonZeroFrets.length > 0 ? Math.min(...nonZeroFrets) : 1;
  const rawMax = nonZeroFrets.length > 0 ? Math.max(...nonZeroFrets) : 4;

  // Always show useful fret window + 1 fret margin on each side
  const minFret = hasOpenNotes ? 1 : Math.max(1, rawMin - 1);
  const maxFret = Math.max(minFret + 3, Math.min(17, rawMax + 1));

  // Strict musical rule: ★ ALVO is ONLY allowed when pitch class belongs to the triad playing in THAT bar!
  const sanitizedEvents = built.events.map((ev) => {
    const barIdx = Math.max(
      0,
      Math.min(built.chords.length - 1, Math.floor(ev.beat / meta.beatsPerBar))
    );
    const chord = built.chords[barIdx];
    const pc = midiFromStringFret(ev.stringIndex, ev.fret) % 12;
    const inChord = chord ? chord.pitchClasses.includes(pc) : false;
    return {
      ...ev,
      isTargetNote: ev.isTargetNote && inChord,
    };
  });

  const bar0Pcs = new Set(built.chords[0]?.pitchClasses ?? []);
  const sanitizedMapNodes = built.mapNodes.map((node) => {
    const pc = midiFromStringFret(node.stringIndex, node.fret) % 12;
    return {
      ...node,
      isTargetNote: node.isTargetNote && bar0Pcs.has(pc),
    };
  });

  return {
    meta,
    key,
    variationId: drillId === 'pentatonic_motifs' ? variationId : undefined,
    totalBeats: meta.bars * meta.beatsPerBar,
    bars: meta.bars,
    beatsPerBar: meta.beatsPerBar,
    events: sanitizedEvents,
    chords: built.chords,
    mapNodes: sanitizedMapNodes,
    fretWindow: { minFret, maxFret, hasOpenNotes },
    hasOpenNotes,
  };
}

export function formatSoloNoteLabel(
  node: Pick<SoloNoteEvent, 'degree' | 'noteName' | 'fret' | 'finger'>,
  mode: 'degrees' | 'notes' | 'fret_finger'
): string {
  if (mode === 'notes') return node.noteName;
  if (mode === 'fret_finger') {
    if (node.fret === 0) return 'SOLTA';
    return `c${node.fret} · d${node.finger}`;
  }
  return node.degree;
}

/** On the fretboard, "Casa X" is already shown beneath the column, so only show D1–D4 or SOLTA. */
export function formatFretboardNodeLabel(
  node: Pick<SoloNoteEvent, 'degree' | 'noteName' | 'fret' | 'finger'>,
  mode: 'degrees' | 'notes' | 'fret_finger'
): string {
  if (mode === 'notes') return node.noteName;
  if (mode === 'fret_finger') {
    if (node.fret === 0) return 'SOLTA';
    return `D${node.finger}`;
  }
  return node.degree;
}

export function formatLiveInstruction(
  node: Pick<SoloNoteEvent, 'stringIndex' | 'fret' | 'finger' | 'degree' | 'noteName' | 'role' | 'isTargetNote'>
): {
  locationText: string;
  roleText: string;
  compactNextText: string;
} {
  const stringPt = STRING_LABELS_PT[Math.max(0, Math.min(5, node.stringIndex))];
  const locationText =
    node.fret === 0
      ? `${stringPt} · SOLTA`
      : `${stringPt} · Casa ${node.fret} · Dedo ${node.finger}`;
  const roleText = `${noteNamePt(node.noteName)} · ${degreeNamePt(node.degree)} (${node.degree})`;
  const compactNextText =
    node.fret === 0
      ? `${stringPt} · SOLTA (${node.degree})`
      : `${stringPt} · Casa ${node.fret} · Dedo ${node.finger} (${node.degree})`;

  return { locationText, roleText, compactNextText };
}

export function createInitialSoloState(): SoloStorageState {
  const defaultProgress = (id: SoloDrillId): SoloDrillProgress => ({
    stars: 0,
    bestCleanBpm: null,
    lastBpm: getSoloDrillMeta(id).defaultBpm,
    attempts: 0,
  });

  return {
    version: 1,
    lastDrillId: 'island_3',
    lastKey: 'Am',
    lastVariationId: 'ascending',
    lastGroove: 'pop_rock',
    lastGuideMode: 'always',
    lastLabelMode: 'degrees',
    lastCycles: 4,
    volumePct: 100,
    layers: {
      groove: true,
      harmony: true,
      guide: true,
    },
    progress: {
      island_3: defaultProgress('island_3'),
      pentatonic_motifs: defaultProgress('pentatonic_motifs'),
      target_tones: defaultProgress('target_tones'),
      speed_ladder: defaultProgress('speed_ladder'),
    },
  };
}

export function formatSoloDuration(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function loadSoloState(): SoloStorageState {
  const fallback = createInitialSoloState();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(SOLO_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SoloStorageState>;
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      ...fallback,
      ...parsed,
      volumePct:
        parsed.volumePct === 70 ||
        parsed.volumePct === 100 ||
        parsed.volumePct === 130 ||
        parsed.volumePct === 160
          ? parsed.volumePct
          : fallback.volumePct,
      layers: { ...fallback.layers, ...(parsed.layers ?? {}) },
      progress: {
        island_3: { ...fallback.progress.island_3, ...(parsed.progress?.island_3 ?? {}) },
        pentatonic_motifs: {
          ...fallback.progress.pentatonic_motifs,
          ...(parsed.progress?.pentatonic_motifs ?? {}),
        },
        target_tones: {
          ...fallback.progress.target_tones,
          ...(parsed.progress?.target_tones ?? {}),
        },
        speed_ladder: {
          ...fallback.progress.speed_ladder,
          ...(parsed.progress?.speed_ladder ?? {}),
        },
      },
    };
  } catch {
    return fallback;
  }
}

export function saveSoloState(state: SoloStorageState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SOLO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function recordSoloSessionTime(
  state: SoloStorageState,
  drillId: SoloDrillId,
  sessionSeconds: number
): SoloStorageState {
  const sec = Math.max(0, Math.floor(sessionSeconds));
  if (sec <= 0) return state;
  const current = state.progress[drillId];
  return {
    ...state,
    progress: {
      ...state.progress,
      [drillId]: {
        ...current,
        totalSeconds: (current.totalSeconds ?? 0) + sec,
        lastSessionSeconds: sec,
        sessionsCount: (current.sessionsCount ?? 0) + 1,
        lastPracticedAt: new Date().toISOString(),
      },
    },
  };
}

export function recordSoloOutcome(
  state: SoloStorageState,
  drillId: SoloDrillId,
  rating: SoloRating,
  bpmUsed: number,
  extraSessionSeconds = 0
): { state: SoloStorageState; suggestedNextBpm: number; starsAwarded: 1 | 2 | 3 } {
  const meta = getSoloDrillMeta(drillId);
  const current = state.progress[drillId];
  const starsAwarded: 1 | 2 | 3 = rating === 'clean' ? 3 : rating === 'almost' ? 2 : 1;
  const bestStars = Math.max(current.stars, starsAwarded) as 0 | 1 | 2 | 3;
  const bestCleanBpm =
    rating === 'clean'
      ? Math.max(current.bestCleanBpm ?? 0, bpmUsed)
      : current.bestCleanBpm;

  const rawNext =
    rating === 'clean' ? bpmUsed + 5 : rating === 'stuck' ? bpmUsed - 5 : bpmUsed;
  const suggestedNextBpm = Math.max(meta.minBpm, Math.min(meta.maxBpm, rawNext));
  const addSec = Math.max(0, Math.floor(extraSessionSeconds));

  return {
    starsAwarded,
    suggestedNextBpm,
    state: {
      ...state,
      progress: {
        ...state.progress,
        [drillId]: {
          stars: bestStars,
          bestCleanBpm,
          lastBpm: suggestedNextBpm,
          attempts: current.attempts + 1,
          totalSeconds: (current.totalSeconds ?? 0) + addSec,
          lastSessionSeconds: addSec > 0 ? addSec : current.lastSessionSeconds,
          sessionsCount: addSec > 0 ? (current.sessionsCount ?? 0) + 1 : current.sessionsCount,
          lastPracticedAt: new Date().toISOString(),
        },
      },
    },
  };
}
