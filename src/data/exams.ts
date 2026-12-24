import { TimeSignature } from '../types/domain';

// ===================== PROVA DE HARMONIA I (0–100, ≥70) =====================

export interface HarmonyQuestionOption {
  id: string;
  label: string;
}

export interface HarmonySectionItem {
  id: string;
  sectionId: string;
  prompt: string;
  points: number;
  kind: 'choice' | 'staff_pick_note' | 'staff_build_chord' | 'field_multi';
  options?: HarmonyQuestionOption[];
  correctOptionId?: string;
  /** For staff_pick_note (natural MIDI or pitch class) */
  targetNoteLetters?: string[];
  /** For staff_build_chord (expected note letters e.g. ['C','E','G','B']) */
  targetChordLabel?: string;
  targetPitchClasses?: number[];
  /** Reference staff notes to DISPLAY to the student */
  displayStaffNotes?: Array<{ midi: number; label?: string; preferFlats?: boolean; slot?: number }>;
  /** For field_multi: 7 dropdown degrees */
  fieldKey?: string;
  fieldExpected?: string[];
  explanationPt: string;
}

export const HARMONY_EXAM_SECTIONS: Array<{
  id: string;
  title: string;
  maxPoints: number;
  description: string;
}> = [
  { id: 'h1_subdiv', title: '1. Subdivisão Rítmica', maxPoints: 10, description: 'Semibreve = 1 até Fusa = 32' },
  { id: 'h2_staff_read', title: '2. Leitura na Clave de Sol', maxPoints: 10, description: 'Clique nas linhas/espaços do pentagrama' },
  { id: 'h3_tetrads', title: '3. Formação de Tétrades', maxPoints: 10, description: 'Monte ou nomeie acordes na pauta' },
  { id: 'h4_tons', title: '4. Intervalos em Tons', maxPoints: 10, description: 'Distâncias exatas (0 a 6 tons)' },
  { id: 'h5_staff_int', title: '5. Intervalos na Pauta', maxPoints: 10, description: 'Ascendentes e descendentes' },
  { id: 'h6_linear', title: '6. Leitura Linear & Sinais', maxPoints: 10, description: 'Casas 1/2/3, FINE e D.S. al Fine' },
  { id: 'h7_bass', title: '7. Inversão & Baixo', maxPoints: 10, description: 'F → D7/F# → Gm e baixos pedais' },
  { id: 'h8_field', title: '8. Campo Harmônico Maior', maxPoints: 10, description: 'Harmonização completa (A e F!)' },
  { id: 'h9_roman', title: '9. Análise em Graus', maxPoints: 10, description: 'Progressões em B e D Maior' },
  { id: 'h10_tensions', title: '10. Tensões Dominantes', maxPoints: 10, description: '9/13 vs. b9/b13' },
];

export const HARMONY_EXAM_ITEMS: HarmonySectionItem[] = [
  // 1. Rhythm subdivision (10 pts)
  {
    id: 'h1_q1',
    sectionId: 'h1_subdiv',
    prompt: 'Quantas SEMICOLCHEIAS equivalem a 1 Semibreve (valor 1)?',
    points: 5,
    kind: 'choice',
    options: [
      { id: '8', label: '8 semicolcheias' },
      { id: '16', label: '16 semicolcheias' },
      { id: '32', label: '32 semicolcheias' },
      { id: '4', label: '4 semicolcheias' },
    ],
    correctOptionId: '16',
    explanationPt: 'Semibreve = 1 · Mínima = 2 · Semínima = 4 · Colcheia = 8 · Semicolcheia = 16 · Fusa = 32.',
  },
  {
    id: 'h1_q2',
    sectionId: 'h1_subdiv',
    prompt: 'Na divisão proporcional, qual figura equivale a 32 partes de uma Semibreve?',
    points: 5,
    kind: 'choice',
    options: [
      { id: 'col', label: 'Colcheia' },
      { id: 'semi', label: 'Semicolcheia' },
      { id: 'fusa', label: 'Fusa' },
      { id: 'min', label: 'Mínima' },
    ],
    correctOptionId: 'fusa',
    explanationPt: 'Fusa = 32 partes por Semibreve (dobro da Semicolcheia = 16).',
  },

  // 2. Treble clef note click (10 pts)
  {
    id: 'h2_q1',
    sectionId: 'h2_staff_read',
    prompt: 'Clique na nota SOL (G4) diretamente na Clave de Sol (2ª linha de baixo para cima).',
    points: 5,
    kind: 'staff_pick_note',
    targetNoteLetters: ['G'],
    explanationPt: 'A própria Clave de Sol nasce enrolada na 2ª linha, definindo ali a nota Sol (G4).',
  },
  {
    id: 'h2_q2',
    sectionId: 'h2_staff_read',
    prompt: 'Clique na nota DÓ central (C4 — primeira linha suplementar inferior).',
    points: 5,
    kind: 'staff_pick_note',
    targetNoteLetters: ['C'],
    explanationPt: 'O Dó central (C4) fica em uma linha suplementar logo abaixo da 1ª linha (E4).',
  },

  // 3. Build/name tetrads (10 pts)
  {
    id: 'h3_q1',
    sectionId: 'h3_tetrads',
    prompt: 'Quais notas formam a tétrade de C7M (T + 3M + 5J + 7M)?',
    points: 5,
    kind: 'choice',
    options: [
      { id: 'a', label: 'C – Eb – G – B' },
      { id: 'b', label: 'C – E – G – Bb' },
      { id: 'c', label: 'C – E – G – B' },
      { id: 'd', label: 'C – E – Gb – Bb' },
    ],
    correctOptionId: 'c',
    displayStaffNotes: [{ midi: 60 }, { midi: 64 }, { midi: 67 }, { midi: 71 }],
    explanationPt: 'Regra MQM: X7M = T + 3M + 5J + 7M (0, 4, 7, 11) — nunca tem terça menor!',
  },
  {
    id: 'h3_q2',
    sectionId: 'h3_tetrads',
    prompt: 'Monte a tríade de D menor (Dm) na pauta clicando nas 3 notas naturais (D, F, A) — ou identifique:',
    points: 5,
    kind: 'staff_build_chord',
    targetChordLabel: 'Dm (D – F – A)',
    targetPitchClasses: [2, 5, 9],
    explanationPt: 'Dm = D (T), F (3m), A (5J) — sem acidentes!',
  },

  // 4. Intervals in tons (10 pts)
  {
    id: 'h4_q1',
    sectionId: 'h4_tons',
    prompt: 'Qual a distância em TONS de uma Terça Maior (3M) e de uma Quinta Justa (5J)?',
    points: 5,
    kind: 'choice',
    options: [
      { id: 'a', label: '1,5 tom e 3 tons' },
      { id: 'b', label: '2 tons e 3,5 tons' },
      { id: 'c', label: '2,5 tons e 4 tons' },
      { id: 'd', label: '2 tons e 3 tons' },
    ],
    correctOptionId: 'b',
    explanationPt: '3M = 4 semitons = 2 tons. 5J = 7 semitons = 3,5 tons.',
  },
  {
    id: 'h4_q2',
    sectionId: 'h4_tons',
    prompt: 'Qual intervalo corresponde exatamente a 3 tons (6 semitons)?',
    points: 5,
    kind: 'choice',
    options: [
      { id: 'a', label: 'Quarta Justa (4J)' },
      { id: 'b', label: 'Quinta Justa (5J)' },
      { id: 'c', label: '4ª aumentada / 5ª diminuta (Trítono)' },
      { id: 'd', label: 'Sexta menor (6m)' },
    ],
    correctOptionId: 'c',
    explanationPt: '3 tons dividem a oitava exatamente ao meio: trítono (4aum / 5dim).',
  },

  // 5. Intervals on staff asc/desc (10 pts)
  {
    id: 'h5_q1',
    sectionId: 'h5_staff_int',
    prompt: 'Qual é o intervalo ascendente exibido na pauta (C4 → A4)?',
    points: 5,
    kind: 'choice',
    displayStaffNotes: [{ midi: 60, slot: 0, label: 'C4' }, { midi: 69, slot: 1, label: 'A4' }],
    options: [
      { id: '6m', label: 'Sexta menor (6m)' },
      { id: '6M', label: 'Sexta Maior (6M)' },
      { id: '5J', label: 'Quinta Justa (5J)' },
      { id: '7m', label: 'Sétima menor (7m)' },
    ],
    correctOptionId: '6M',
    explanationPt: 'C → A tem 9 semitons = 4,5 tons = Sexta Maior (6M).',
  },
  {
    id: 'h5_q2',
    sectionId: 'h5_staff_int',
    prompt: 'Qual é o intervalo descendente exibido na pauta (B4 → F4)?',
    points: 5,
    kind: 'choice',
    displayStaffNotes: [{ midi: 71, slot: 0, label: 'B4' }, { midi: 65, slot: 1, label: 'F4' }],
    options: [
      { id: '4j', label: 'Quarta Justa (4J)' },
      { id: 'tri', label: '5ª diminuta / Trítono (3 tons)' },
      { id: '5j', label: 'Quinta Justa (5J)' },
      { id: '3M', label: 'Terça Maior (3M)' },
    ],
    correctOptionId: 'tri',
    explanationPt: 'De F a B (ou descendo B → F) há 6 semitons = 3 tons = Trítono.',
  },

  // 6. Linear reading (10 pts)
  {
    id: 'h6_q1',
    sectionId: 'h6_linear',
    prompt: 'Em uma partitura com: A – [𝄋 B – casa 1 | casa 2] – C (FINE) – D (D.S. al Fine). Qual a ordem correta?',
    points: 10,
    kind: 'choice',
    options: [
      { id: 'a', label: 'A → B → casa 1 → B → casa 2 → C → D → B → casa 2 → C (FINE)' },
      { id: 'b', label: 'A → B → casa 1 → casa 2 → C → D → A → FINE' },
      { id: 'c', label: 'A → B → casa 2 → C → D → B → casa 1 → FINE' },
    ],
    correctOptionId: 'a',
    explanationPt: 'Na repetição após D.S. al Fine, volta-se ao Segno (𝄋 B), pula-se normalmente a casa 1 indo para a casa 2, e encerra-se em FINE.',
  },

  // 7. Bassline inversion (10 pts)
  {
    id: 'h7_q1',
    sectionId: 'h7_bass',
    prompt: 'Na sequência F → D7/F# → Gm, o que explica o uso de D7/F#?',
    points: 5,
    kind: 'choice',
    options: [
      { id: 'a', label: 'Baixo pedal: F# não pertence ao acorde D7.' },
      { id: 'b', label: '1ª inversão verdadeira: F# é a 3M de D7 e liga o baixo F → F# → G.' },
      { id: 'c', label: 'Acorde diminuto de passagem sem relação com D7.' },
    ],
    correctOptionId: 'b',
    explanationPt: 'D7 = D–F#–A–C. Colocar F# no baixo é 1ª inversão verdadeira, criando linha cromática suave para Gm!',
  },
  {
    id: 'h7_q2',
    sectionId: 'h7_bass',
    prompt: 'Qual destes acordes é um BAIXO PEDAL (não é inversão verdadeira)?',
    points: 5,
    kind: 'choice',
    options: [
      { id: 'a', label: 'F7M/E' },
      { id: 'b', label: 'D7/C' },
      { id: 'c', label: 'G/A' },
      { id: 'd', label: 'C/E' },
    ],
    correctOptionId: 'c',
    explanationPt: 'A nota A não faz parte da tríade G (G–B–D). Já E é 7M de F7M, C é 7m de D7 e E é 3M de C.',
  },

  // 8. Full major scale harmonization (A & F!) (10 pts)
  {
    id: 'h8_q1',
    sectionId: 'h8_field',
    prompt: 'No Campo Harmônico de LÁ MAIOR (A), qual é o III grau correto?',
    points: 5,
    kind: 'choice',
    options: [
      { id: 'cm7', label: 'Cm7' },
      { id: 'csharpm7', label: 'C#m7' },
      { id: 'c7m', label: 'C7M' },
      { id: 'csharp7', label: 'C#7' },
    ],
    correctOptionId: 'csharpm7',
    explanationPt: 'Escala de A: A–B–C#–D–E–F#–G#. O III grau é SEMPRE C#m7 (NUNCA Cm7!).',
  },
  {
    id: 'h8_q2',
    sectionId: 'h8_field',
    prompt: 'No Campo Harmônico de FÁ MAIOR (F), qual é o II grau correto?',
    points: 5,
    kind: 'choice',
    options: [
      { id: 'gm7', label: 'Gm7' },
      { id: 'g7', label: 'G7' },
      { id: 'gbm7', label: 'Gbm7' },
      { id: 'g7m', label: 'G7M' },
    ],
    correctOptionId: 'gm7',
    explanationPt: 'Em F Maior (F–G–A–Bb–C–D–E), o II grau é Gm7 (menor com sétima).',
  },

  // 9. Roman analysis (B & D) (10 pts)
  {
    id: 'h9_q1',
    sectionId: 'h9_roman',
    prompt: 'Em SI MAIOR (B), a progressão E7M – C#m7 – G#m7 – D#m7 equivale a quais graus?',
    points: 5,
    kind: 'choice',
    options: [
      { id: 'a', label: 'IV7M – IIm7 – VIm7 – IIIm7' },
      { id: 'b', label: 'I7M – IIm7 – V7 – IIIm7' },
      { id: 'c', label: 'IV7M – IIIm7 – VIm7 – IIm7' },
    ],
    correctOptionId: 'a',
    explanationPt: 'Escala de B: B(I) C#(II) D#(III) E(IV) F#(V) G#(VI) A#(VII). Logo E7M–C#m7–G#m7–D#m7 = IV7M–IIm7–VIm7–IIIm7.',
  },
  {
    id: 'h9_q2',
    sectionId: 'h9_roman',
    prompt: 'Em RÉ MAIOR (D), os acordes G e C#ø correspondem respectivamente a:',
    points: 5,
    kind: 'choice',
    options: [
      { id: 'a', label: 'V e VIø' },
      { id: 'b', label: 'IV e VIIø (VIIm7(b5))' },
      { id: 'c', label: 'III e VIIº' },
    ],
    correctOptionId: 'b',
    explanationPt: 'Em D Maior (D–E–F#–G–A–B–C#), G é o IV grau e C#ø (C#m7(b5)) é o VII grau meio-diminuto.',
  },

  // 10. Dominant tensions (10 pts)
  {
    id: 'h10_q1',
    sectionId: 'h10_tensions',
    prompt: 'Quais tensões combinam naturalmente com A7 → D7M e B7 → E7?',
    points: 5,
    kind: 'choice',
    options: [
      { id: 'nat', label: '9 e 13 naturais (A7(9/13), B7(9/13))' },
      { id: 'alt', label: 'b9 e b13 alteradas (A7(b9/b13), B7(b9/b13))' },
    ],
    correctOptionId: 'nat',
    explanationPt: 'V7 resolvendo em acorde MAIOR ou DOMINANTE pede 9 e 13 naturais.',
  },
  {
    id: 'h10_q2',
    sectionId: 'h10_tensions',
    prompt: 'Quais tensões combinam com B7 → Em, C#7 → F#m, A7 → Dm7(b5) e D#7 → G#m?',
    points: 5,
    kind: 'choice',
    options: [
      { id: 'nat', label: '9 e 13 naturais' },
      { id: 'alt', label: 'b9 e b13 (A7(b9/b13), B7(b9/b13)...)' },
    ],
    correctOptionId: 'alt',
    explanationPt: 'V7 resolvendo em acorde MENOR ou MEIO-DIMINUTO pede b9 e b13!',
  },
];

// ===================== PROVA DE PERCEPÇÃO I (10,0 pts → scaled 0–100) =====================

export interface EarExamSimpleItem {
  id: string;
  sectionId: string;
  prompt: string;
  kind: 'st_sw' | 'meter' | 'interval' | 'scale_mm' | 'chord';
  answerId: string;
  answerLabel: string;
  /** Audio payload */
  midiNotes?: number[];
  chordId?: string;
  grooveMode?: 'straight' | 'swing' | '4/4' | '6/8';
  options: Array<{ id: string; label: string }>;
}

export const EAR_EXAM_WEIGHTS = {
  st_sw: { title: '1. Straight vs. Swing (6 itens)', maxPts: 0.6 },
  meter: { title: '2. Compasso 4/4 vs. 6/8 (4 itens)', maxPts: 0.4 },
  intervals: { title: '3. Intervalos Ascendentes (8 itens)', maxPts: 2.0 },
  scale_mm: { title: '4. Maior vs. Menor Natural (5 itens)', maxPts: 0.5 },
  semi4: { title: '5. Leitura de Semicolcheia 4', maxPts: 2.5 },
  chords: { title: '6. Acordes X, Xm, X7, X7M, Xº (8 itens)', maxPts: 2.0 },
  dictation: { title: '7. Ditado de 2 Compassos (máx. 10x)', maxPts: 2.0 },
} as const;

export const EAR_EXAM_ST_SW_ITEMS: EarExamSimpleItem[] = [
  { id: 'es1', sectionId: 'st_sw', prompt: 'Item 1/6 — Ouça o groove:', kind: 'st_sw', grooveMode: 'straight', answerId: 'straight', answerLabel: 'Straight (Reto)', options: [{ id: 'straight', label: 'ST (Straight)' }, { id: 'swing', label: 'SW (Swing)' }] },
  { id: 'es2', sectionId: 'st_sw', prompt: 'Item 2/6 — Ouça o groove:', kind: 'st_sw', grooveMode: 'swing', answerId: 'swing', answerLabel: 'Swing', options: [{ id: 'straight', label: 'ST (Straight)' }, { id: 'swing', label: 'SW (Swing)' }] },
  { id: 'es3', sectionId: 'st_sw', prompt: 'Item 3/6 — Ouça o groove:', kind: 'st_sw', grooveMode: 'swing', answerId: 'swing', answerLabel: 'Swing', options: [{ id: 'straight', label: 'ST (Straight)' }, { id: 'swing', label: 'SW (Swing)' }] },
  { id: 'es4', sectionId: 'st_sw', prompt: 'Item 4/6 — Ouça o groove:', kind: 'st_sw', grooveMode: 'straight', answerId: 'straight', answerLabel: 'Straight (Reto)', options: [{ id: 'straight', label: 'ST (Straight)' }, { id: 'swing', label: 'SW (Swing)' }] },
  { id: 'es5', sectionId: 'st_sw', prompt: 'Item 5/6 — Ouça o groove:', kind: 'st_sw', grooveMode: 'straight', answerId: 'straight', answerLabel: 'Straight (Reto)', options: [{ id: 'straight', label: 'ST (Straight)' }, { id: 'swing', label: 'SW (Swing)' }] },
  { id: 'es6', sectionId: 'st_sw', prompt: 'Item 6/6 — Ouça o groove:', kind: 'st_sw', grooveMode: 'swing', answerId: 'swing', answerLabel: 'Swing', options: [{ id: 'straight', label: 'ST (Straight)' }, { id: 'swing', label: 'SW (Swing)' }] },
];

export const EAR_EXAM_METER_ITEMS: EarExamSimpleItem[] = [
  { id: 'em1', sectionId: 'meter', prompt: 'Item 1/4 — Qual é o compasso?', kind: 'meter', grooveMode: '4/4', answerId: '4/4', answerLabel: '4/4', options: [{ id: '4/4', label: '4/4' }, { id: '6/8', label: '6/8' }] },
  { id: 'em2', sectionId: 'meter', prompt: 'Item 2/4 — Qual é o compasso?', kind: 'meter', grooveMode: '6/8', answerId: '6/8', answerLabel: '6/8', options: [{ id: '4/4', label: '4/4' }, { id: '6/8', label: '6/8' }] },
  { id: 'em3', sectionId: 'meter', prompt: 'Item 3/4 — Qual é o compasso?', kind: 'meter', grooveMode: '4/4', answerId: '4/4', answerLabel: '4/4', options: [{ id: '4/4', label: '4/4' }, { id: '6/8', label: '6/8' }] },
  { id: 'em4', sectionId: 'meter', prompt: 'Item 4/4 — Qual é o compasso?', kind: 'meter', grooveMode: '6/8', answerId: '6/8', answerLabel: '6/8', options: [{ id: '4/4', label: '4/4' }, { id: '6/8', label: '6/8' }] },
];

const INTERVAL_OPTS = [
  { id: '2m', label: '2m' },
  { id: '2M', label: '2M' },
  { id: '3M', label: '3M' },
  { id: '#4', label: '#4 (trítono)' },
  { id: '5J', label: '5J' },
  { id: '6m', label: '6m' },
  { id: '7m', label: '7m' },
  { id: '8J', label: '8J' },
];

export const EAR_EXAM_INTERVAL_ITEMS: EarExamSimpleItem[] = [
  { id: 'ei1', sectionId: 'intervals', prompt: 'Intervalo 1/8:', kind: 'interval', midiNotes: [60, 64], answerId: '3M', answerLabel: '3M', options: INTERVAL_OPTS },
  { id: 'ei2', sectionId: 'intervals', prompt: 'Intervalo 2/8:', kind: 'interval', midiNotes: [62, 63], answerId: '2m', answerLabel: '2m', options: INTERVAL_OPTS },
  { id: 'ei3', sectionId: 'intervals', prompt: 'Intervalo 3/8:', kind: 'interval', midiNotes: [57, 64], answerId: '5J', answerLabel: '5J', options: INTERVAL_OPTS },
  { id: 'ei4', sectionId: 'intervals', prompt: 'Intervalo 4/8:', kind: 'interval', midiNotes: [60, 66], answerId: '#4', answerLabel: '#4 (trítono)', options: INTERVAL_OPTS },
  { id: 'ei5', sectionId: 'intervals', prompt: 'Intervalo 5/8:', kind: 'interval', midiNotes: [59, 61], answerId: '2M', answerLabel: '2M', options: INTERVAL_OPTS },
  { id: 'ei6', sectionId: 'intervals', prompt: 'Intervalo 6/8:', kind: 'interval', midiNotes: [60, 68], answerId: '6m', answerLabel: '6m', options: INTERVAL_OPTS },
  { id: 'ei7', sectionId: 'intervals', prompt: 'Intervalo 7/8:', kind: 'interval', midiNotes: [55, 65], answerId: '7m', answerLabel: '7m', options: INTERVAL_OPTS },
  { id: 'ei8', sectionId: 'intervals', prompt: 'Intervalo 8/8:', kind: 'interval', midiNotes: [57, 69], answerId: '8J', answerLabel: '8J', options: INTERVAL_OPTS },
];

export const EAR_EXAM_SCALE_ITEMS: EarExamSimpleItem[] = [
  { id: 'esc1', sectionId: 'scale_mm', prompt: 'Escala 1/5:', kind: 'scale_mm', midiNotes: [60, 62, 64, 65, 67, 69, 71, 72], answerId: 'major', answerLabel: 'Maior', options: [{ id: 'major', label: 'Maior' }, { id: 'minor', label: 'Menor Natural' }] },
  { id: 'esc2', sectionId: 'scale_mm', prompt: 'Escala 2/5:', kind: 'scale_mm', midiNotes: [57, 59, 60, 62, 64, 65, 67, 69], answerId: 'minor', answerLabel: 'Menor Natural', options: [{ id: 'major', label: 'Maior' }, { id: 'minor', label: 'Menor Natural' }] },
  { id: 'esc3', sectionId: 'scale_mm', prompt: 'Escala 3/5:', kind: 'scale_mm', midiNotes: [62, 64, 65, 67, 69, 70, 72, 74], answerId: 'minor', answerLabel: 'Menor Natural', options: [{ id: 'major', label: 'Maior' }, { id: 'minor', label: 'Menor Natural' }] },
  { id: 'esc4', sectionId: 'scale_mm', prompt: 'Escala 4/5:', kind: 'scale_mm', midiNotes: [55, 57, 59, 60, 62, 64, 66, 67], answerId: 'major', answerLabel: 'Maior', options: [{ id: 'major', label: 'Maior' }, { id: 'minor', label: 'Menor Natural' }] },
  { id: 'esc5', sectionId: 'scale_mm', prompt: 'Escala 5/5:', kind: 'scale_mm', midiNotes: [59, 61, 63, 64, 66, 68, 70, 71], answerId: 'major', answerLabel: 'Maior', options: [{ id: 'major', label: 'Maior' }, { id: 'minor', label: 'Menor Natural' }] },
];

const CHORD_OPTS = [
  { id: 'X', label: 'X (Maior)' },
  { id: 'Xm', label: 'Xm (Menor)' },
  { id: 'X7', label: 'X7 (Dom.)' },
  { id: 'X7M', label: 'X7M (7ª Maior)' },
  { id: 'Xdim', label: 'Xº (Diminuto)' },
];

export const EAR_EXAM_CHORD_ITEMS: EarExamSimpleItem[] = [
  { id: 'ec1', sectionId: 'chords', prompt: 'Acorde 1/8:', kind: 'chord', chordId: 'C', answerId: 'X', answerLabel: 'Maior', options: CHORD_OPTS },
  { id: 'ec2', sectionId: 'chords', prompt: 'Acorde 2/8:', kind: 'chord', chordId: 'Am', answerId: 'Xm', answerLabel: 'Menor', options: CHORD_OPTS },
  { id: 'ec3', sectionId: 'chords', prompt: 'Acorde 3/8:', kind: 'chord', chordId: 'C7M', answerId: 'X7M', answerLabel: '7M', options: CHORD_OPTS },
  { id: 'ec4', sectionId: 'chords', prompt: 'Acorde 4/8:', kind: 'chord', chordId: 'G7', answerId: 'X7', answerLabel: 'X7', options: CHORD_OPTS },
  { id: 'ec5', sectionId: 'chords', prompt: 'Acorde 5/8:', kind: 'chord', chordId: 'Cdim', answerId: 'Xdim', answerLabel: 'Xº', options: CHORD_OPTS },
  { id: 'ec6', sectionId: 'chords', prompt: 'Acorde 6/8:', kind: 'chord', chordId: 'F7M_open', answerId: 'X7M', answerLabel: '7M', options: CHORD_OPTS },
  { id: 'ec7', sectionId: 'chords', prompt: 'Acorde 7/8:', kind: 'chord', chordId: 'Dm', answerId: 'Xm', answerLabel: 'Menor', options: CHORD_OPTS },
  { id: 'ec8', sectionId: 'chords', prompt: 'Acorde 8/8:', kind: 'chord', chordId: 'A7', answerId: 'X7', answerLabel: 'X7', options: CHORD_OPTS },
];

/** Section 5: Leitura de Semicolcheia 4 — 4 target cells (-0.2 pts per wrong cell, max 2.5 pts). */
export const SEMI4_TARGET_CELLS: Array<{ id: string; label: string; pattern: boolean[]; hint: string }> = [
  { id: 's4_c1', label: 'Célula 1', pattern: [true, false, true, false], hint: 'Colcheias (1 _ & _)' },
  { id: 's4_c2', label: 'Célula 2', pattern: [true, true, true, true], hint: 'Todas as 4 semicolcheias' },
  { id: 's4_c3', label: 'Célula 3', pattern: [true, false, true, true], hint: '1 _ & a' },
  { id: 's4_c4', label: 'Célula 4', pattern: [true, false, false, true], hint: 'Síncopa 1 _ _ a' },
];

/** Section 7: 2-bar rhythmic dictation (8 eighth/quarter slots, max 10 replays, 2.0 pts). */
export const DICTATION_ANSWER_2BAR: {
  timeSignature: TimeSignature;
  bpm: number;
  cells16: boolean[]; // 2 bars * 8 eighth slots = 16 steps? Keep clean: 2 bars of 4/4 in eighth-note grid = 16 toggleable cells!
  label: string;
} = {
  timeSignature: '4/4',
  bpm: 78,
  // Bar 1: 1, _, 2, e, 3, _, 4, e  | Bar 2: 1, e, _, _, 3, _, 4, _
  cells16: [
    true, false, true, true, true, false, true, true,
    true, true, false, false, true, false, true, false,
  ],
  label: 'Ditado 2 compassos (4/4 — grade de colcheias)',
};

export interface InlineEarQuestion {
  id: string;
  prompt: string;
  chordId: string;
  compareChordId: string;
  optionAChordId: string;
  optionBChordId: string;
  answer: string;
  category: 'triads' | 'tetrads';
  options: Array<{ id: string; label: string }>;
}

export const INLINE_EAR_BANK: InlineEarQuestion[] = [
  { id: 'eb1', prompt: 'Acorde Maior ou Menor? (E vs. Em)', chordId: 'Em', compareChordId: 'E', optionAChordId: 'E', optionBChordId: 'Em', answer: 'm', category: 'triads', options: [{ id: 'M', label: 'Maior (E)' }, { id: 'm', label: 'Menor (Em)' }] },
  { id: 'eb2', prompt: 'Acorde Maior ou Menor? (A vs. Am)', chordId: 'A', compareChordId: 'Am', optionAChordId: 'A', optionBChordId: 'Am', answer: 'M', category: 'triads', options: [{ id: 'M', label: 'Maior (A)' }, { id: 'm', label: 'Menor (Am)' }] },
  { id: 'eb3', prompt: 'Acorde Maior ou Menor? (D vs. Dm)', chordId: 'Dm', compareChordId: 'D', optionAChordId: 'D', optionBChordId: 'Dm', answer: 'm', category: 'triads', options: [{ id: 'M', label: 'Maior (D)' }, { id: 'm', label: 'Menor (Dm)' }] },
  { id: 'eb4', prompt: '7ª Maior ou Dominante? (G7M vs. G7)', chordId: 'G7M', compareChordId: 'G7', optionAChordId: 'G7M', optionBChordId: 'G7', answer: '7M', category: 'tetrads', options: [{ id: '7M', label: '7ª Maior (G7M)' }, { id: '7', label: 'Dominante (G7)' }] },
  { id: 'eb5', prompt: '7ª Maior ou Dominante? (C7M vs. C7)', chordId: 'C7M', compareChordId: 'C7', optionAChordId: 'C7M', optionBChordId: 'C7', answer: '7M', category: 'tetrads', options: [{ id: '7M', label: '7ª Maior (C7M)' }, { id: '7', label: 'Dominante (C7)' }] },
  { id: 'eb6', prompt: '7ª Maior ou Dominante? (D7M vs. D7)', chordId: 'D7', compareChordId: 'D7M', optionAChordId: 'D7M', optionBChordId: 'D7', answer: '7', category: 'tetrads', options: [{ id: '7M', label: '7ª Maior (D7M)' }, { id: '7', label: 'Dominante (D7)' }] },
  { id: 'eb7', prompt: 'Maior ou Diminuto? (D vs. Ddim)', chordId: 'Ddim', compareChordId: 'D', optionAChordId: 'D', optionBChordId: 'Ddim', answer: 'dim', category: 'triads', options: [{ id: 'M', label: 'Maior (D)' }, { id: 'dim', label: 'Diminuto (Ddim)' }] },
  { id: 'eb8', prompt: 'Menor c/ 7ª ou Meio-Diminuto? (Fm7 vs. Fm7b5)', chordId: 'Fm7b5', compareChordId: 'Fm7', optionAChordId: 'Fm7', optionBChordId: 'Fm7b5', answer: 'm7b5', category: 'tetrads', options: [{ id: 'm7', label: 'Menor 7 (Fm7)' }, { id: 'm7b5', label: 'Meio-Diminuto (Fm7b5)' }] },
  { id: 'eb9', prompt: 'Maior ou Menor em Pestana? (B vs. Bm)', chordId: 'Bm', compareChordId: 'B', optionAChordId: 'B', optionBChordId: 'Bm', answer: 'm', category: 'triads', options: [{ id: 'M', label: 'Maior (B)' }, { id: 'm', label: 'Menor (Bm)' }] },
  { id: 'eb10', prompt: 'Maior ou Menor? (F vs. F#m)', chordId: 'Fsharp_m', compareChordId: 'F', optionAChordId: 'F', optionBChordId: 'Fsharp_m', answer: 'm', category: 'triads', options: [{ id: 'M', label: 'Maior (F)' }, { id: 'm', label: 'Menor (F#m)' }] },
  { id: 'eb11', prompt: 'Maior ou Aumentado? (C vs. Caug)', chordId: 'Caug', compareChordId: 'C', optionAChordId: 'C', optionBChordId: 'Caug', answer: 'aug', category: 'triads', options: [{ id: 'M', label: 'Maior (C)' }, { id: 'aug', label: 'Aumentado (Caug)' }] },
  { id: 'eb12', prompt: 'Dominante ou Suspenso? (A7 vs. A7sus4)', chordId: 'A7sus4', compareChordId: 'A7', optionAChordId: 'A7', optionBChordId: 'A7sus4', answer: 'sus4', category: 'tetrads', options: [{ id: '7', label: 'Dominante (A7)' }, { id: 'sus4', label: 'Suspenso (A7sus4)' }] },
];

