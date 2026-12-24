import { ChordVoicing, MorphGroup, SwapXRayData } from '../types/domain';
import {
  FLAT_KEYS,
  fretToMidi,
  getExpectedChordIntervals,
  getIntervalBadgeForChordTone,
  normalizePc,
  noteNameToPitchClass,
  parseChordSymbol,
  pitchClassToNoteName,
} from './musicTheory';

export interface ComputedChordNote {
  stringIndex: number; // 0 (s6) .. 5 (s1)
  fret: number;
  midi: number;
  noteName: string;
  intervalLabel: string;
  role: ReturnType<typeof getIntervalBadgeForChordTone>['role'];
  finger: number;
  isLowestSounding: boolean;
}

/**
 * Dynamically computes note names & interval badges from OPEN_STRING_MIDI + fret.
 */
export function computeChordNotes(voicing: ChordVoicing): ComputedChordNote[] {
  const rootPc = noteNameToPitchClass(voicing.root);
  const preferFlats = FLAT_KEYS.has(voicing.root) || voicing.root.includes('b');
  const soundingIndices = voicing.frets
    .map((f, idx) => (f >= 0 ? idx : -1))
    .filter((i) => i >= 0);
  const lowestIdx = soundingIndices.length > 0 ? Math.min(...soundingIndices) : -1;

  const result: ComputedChordNote[] = [];
  for (let s = 0; s < 6; s++) {
    const fret = voicing.frets[s];
    if (fret < 0) continue;
    const midi = fretToMidi(s, fret);
    const semi = normalizePc(midi - rootPc);
    const badge = getIntervalBadgeForChordTone(semi, voicing.symbol);
    result.push({
      stringIndex: s,
      fret,
      midi,
      noteName: pitchClassToNoteName(midi, preferFlats),
      intervalLabel: badge.label,
      role: badge.role,
      finger: voicing.fingers[s],
      isLowestSounding: s === lowestIdx,
    });
  }
  return result;
}

/** Helper to transpose a movable shape up/down by fretOffset. */
function makeTransposed(
  base: Omit<ChordVoicing, 'id' | 'symbol' | 'label' | 'root' | 'frets' | 'baseFret' | 'barre'>,
  id: string,
  symbol: string,
  label: string,
  root: string,
  baseFrets: [number, number, number, number, number, number],
  offset: number,
  barreRange?: { fromString: number; toString: number }
): ChordVoicing {
  const frets = baseFrets.map((f) => (f < 0 ? -1 : f + offset)) as [
    number,
    number,
    number,
    number,
    number,
    number,
  ];
  const minPos = Math.min(...frets.filter((f) => f > 0));
  return {
    ...base,
    id,
    symbol,
    label,
    root,
    frets,
    baseFret: Number.isFinite(minPos) ? Math.max(1, minPos) : 1,
    barre:
      barreRange && offset > 0
        ? { fret: offset, fromString: barreRange.fromString, toString: barreRange.toString }
        : undefined,
  };
}

export const CHORD_LIBRARY: ChordVoicing[] = [
  // --- OPEN CORE ---
  {
    id: 'C',
    symbol: 'C',
    label: 'C aberto',
    root: 'C',
    frets: [-1, 3, 2, 0, 1, 0],
    fingers: [0, 3, 2, 0, 1, 0],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
    cagedShape: 'C',
    notes: 'Evite montar em escadinha: use Aterrissagem Fantasma para pousar 1-2-3 juntos.',
  },
  {
    id: 'C7M',
    symbol: 'C7M',
    label: 'C7M aberto',
    root: 'C',
    frets: [-1, 3, 2, 0, 0, 0],
    fingers: [0, 3, 2, 0, 0, 0],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
    notes: 'Mais fácil que C maior: basta levantar o dedo 1 (Si solto é a 7M).',
  },
  {
    id: 'C7',
    symbol: 'C7',
    label: 'C7 aberto',
    root: 'C',
    frets: [-1, 3, 2, 3, 1, 0],
    fingers: [0, 3, 2, 4, 1, 0],
    baseFret: 1,
    category: 'open',
    difficulty: 2,
    notes: 'Adicione o dedo 4 na 3ª casa da corda 3 (Bb = 7m).',
  },
  {
    id: 'Caug',
    symbol: 'Caug',
    label: 'Caug / Caum (tríade aumentada)',
    root: 'C',
    frets: [-1, 3, 2, 1, 1, 0],
    fingers: [0, 4, 3, 1, 2, 0],
    baseFret: 1,
    category: 'triad',
    difficulty: 2,
    notes: 'Tríade aumentada C–E–G# (T, 3M, 5+): a 5ª sobe ½ tom e gera som suspenso/brilhante.',
  },
  {
    id: 'C_E',
    symbol: 'C/E',
    label: 'C/E (1ª inversão)',
    root: 'C',
    frets: [0, 3, 2, 0, 1, 0],
    fingers: [0, 3, 2, 0, 1, 0],
    baseFret: 1,
    category: 'slash',
    difficulty: 1,
    notes: 'Inversão verdadeira: E (baixo) é a 3M do acorde de C. Não muda a função harmônica.',
  },
  {
    id: 'G',
    symbol: 'G',
    label: 'G clássico (dedos 2-1-3)',
    root: 'G',
    frets: [3, 2, 0, 0, 0, 3],
    fingers: [2, 1, 0, 0, 0, 3],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
    cagedShape: 'G',
    notes: 'Digitação clássica 2-1-3; útil quando não vem do acorde de C.',
  },
  {
    id: 'G_pincer',
    symbol: 'G',
    label: 'G em pinça (dedos 2-3-4)',
    root: 'G',
    frets: [3, 2, 0, 0, 0, 3],
    fingers: [3, 2, 0, 0, 0, 4],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
    cagedShape: 'G',
    notes: 'Ideal vindo de C: dedos 2 e 3 sobem em bloco (5ª e 6ª cordas) e o dedo 4 pousa na 1ª corda casa 3. Dedo 1 fica livre!',
  },
  {
    id: 'G_alt',
    symbol: 'G',
    label: 'G 4 dedos (com Ré na 2ª)',
    root: 'G',
    frets: [3, 2, 0, 0, 3, 3],
    fingers: [2, 1, 0, 0, 3, 4],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
    cagedShape: 'G',
    notes: 'Dedo 2 (6ª c.3), 1 (5ª c.2), 3 (2ª c.3 = D) e 4 (1ª c.3 = G). Som mais cheio e ponte direta para D, C9 e Em7.',
  },
  {
    id: 'G7',
    symbol: 'G7',
    label: 'G7 aberto',
    root: 'G',
    frets: [3, 2, 0, 0, 0, 1],
    fingers: [3, 2, 0, 0, 0, 1],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
  },
  {
    id: 'G7M',
    symbol: 'G7M',
    label: 'G7M aberto',
    root: 'G',
    frets: [3, 2, 0, 0, 0, 2],
    fingers: [2, 1, 0, 0, 0, 3],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
    notes: '7ª Maior no F# (1ª corda casa 2): sonoridade doce e suspensa comparada ao G7 dominante (F na casa 1).',
  },
  {
    id: 'G_B',
    symbol: 'G/B',
    label: 'G/B (1ª inversão)',
    root: 'G',
    frets: [-1, 2, 0, 0, 0, 3],
    fingers: [0, 1, 0, 0, 0, 4],
    baseFret: 1,
    category: 'slash',
    difficulty: 1,
    notes: 'Ótimo para baixo caminhando: C → G/B → Am.',
  },
  {
    id: 'D',
    symbol: 'D',
    label: 'D aberto',
    root: 'D',
    frets: [-1, -1, 0, 2, 3, 2],
    fingers: [0, 0, 0, 1, 3, 2],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
    cagedShape: 'D',
    notes: 'Polegar (P) da mão direita toca na 4ª corda (D solto = "embaixo").',
  },
  {
    id: 'Dm',
    symbol: 'Dm',
    label: 'Dm aberto',
    root: 'D',
    frets: [-1, -1, 0, 2, 3, 1],
    fingers: [0, 0, 0, 2, 3, 1],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
  },
  {
    id: 'D7',
    symbol: 'D7',
    label: 'D7 aberto',
    root: 'D',
    frets: [-1, -1, 0, 2, 1, 2],
    fingers: [0, 0, 0, 2, 1, 3],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
  },
  {
    id: 'D7M',
    symbol: 'D7M',
    label: 'D7M aberto (pestana 3 cordas)',
    root: 'D',
    frets: [-1, -1, 0, 2, 2, 2],
    fingers: [0, 0, 0, 1, 1, 1],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
    notes: 'D–A–C#–F#: 7ª Maior C# (2ª corda casa 2) traz cor luminosa comparada ao D7.',
  },
  {
    id: 'D9',
    symbol: 'D9',
    label: 'Dadd9 (BR: D9)',
    root: 'D',
    frets: [-1, -1, 0, 2, 3, 0],
    fingers: [0, 0, 0, 1, 3, 0],
    baseFret: 1,
    category: 'mpb',
    difficulty: 1,
    notes: 'No Brasil, "D9" geralmente significa Dadd9 (sem 7m). Nos EUA, D9 inclui a 7m.',
  },
  {
    id: 'Ddim',
    symbol: 'Ddim',
    label: 'Ddim (tríade diminuta)',
    root: 'D',
    frets: [-1, -1, 0, 1, 3, 1],
    fingers: [0, 0, 0, 1, 4, 2],
    baseFret: 1,
    category: 'triad',
    difficulty: 2,
    notes: 'Tríade diminuta D–F–Ab (T, 3m, 5d). Sem 7ª — diferente da tétrade Dº.',
  },
  {
    id: 'Daug',
    symbol: 'Daum',
    label: 'Daum / Daug (tríade aumentada)',
    root: 'D',
    frets: [-1, -1, 0, 3, 3, 2],
    fingers: [0, 0, 0, 3, 4, 1],
    baseFret: 1,
    category: 'triad',
    difficulty: 2,
    notes: 'Tríade aumentada D–F#–A# (T, 3M, 5+). Tensão brilhante que puxa para G ou Gm.',
  },
  {
    id: 'A',
    symbol: 'A',
    label: 'A aberto',
    root: 'A',
    frets: [-1, 0, 2, 2, 2, 0],
    fingers: [0, 0, 1, 2, 3, 0],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
    cagedShape: 'A',
    notes: 'Polegar (P) na 5ª corda ("no meio"). Mantenha os dedos 1-2-3 juntinhos atrás do 2º traste.',
  },
  {
    id: 'Am',
    symbol: 'Am',
    label: 'Am aberto',
    root: 'A',
    frets: [-1, 0, 2, 2, 1, 0],
    fingers: [0, 0, 2, 3, 1, 0],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
  },
  {
    id: 'Am7',
    symbol: 'Am7',
    label: 'Am7 aberto',
    root: 'A',
    frets: [-1, 0, 2, 0, 1, 0],
    fingers: [0, 0, 2, 0, 1, 0],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
    notes: 'Mais fácil que Am: levante o dedo 3 (Sol solto = 7m).',
  },
  {
    id: 'A7sus4',
    symbol: 'A7sus4',
    label: 'A7sus4 aberto',
    root: 'A',
    frets: [-1, 0, 2, 0, 3, 0],
    fingers: [0, 0, 1, 0, 3, 0],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
    notes: 'Apenas 2 dedos! Ótimo para preparar a resolução em A ou D.',
  },
  {
    id: 'A7',
    symbol: 'A7',
    label: 'A7 aberto',
    root: 'A',
    frets: [-1, 0, 2, 0, 2, 0],
    fingers: [0, 0, 1, 0, 2, 0],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
  },
  {
    id: 'A9',
    symbol: 'A9',
    label: 'Aadd9 (BR: A9)',
    root: 'A',
    frets: [-1, 0, 2, 4, 2, 0],
    fingers: [0, 0, 1, 4, 2, 0],
    baseFret: 1,
    category: 'mpb',
    difficulty: 2,
    notes: 'Final aberto muito usado em baladas sertanejas e pop (ex.: Trem Bala).',
  },
  {
    id: 'A7M9',
    symbol: 'A7M(9)',
    label: 'A7M(9) aberto',
    root: 'A',
    frets: [-1, 0, 2, 1, 0, 0],
    fingers: [0, 0, 2, 1, 0, 0],
    baseFret: 1,
    category: 'mpb',
    difficulty: 1,
    notes: 'Sonoridade MPB imediata com apenas 2 dedos! (B solto = 9ª, G# = 7M).',
  },
  {
    id: 'A7M9_Csharp',
    symbol: 'A7M(9)/C#',
    label: 'A7M(9)/C# compacto',
    root: 'A',
    frets: [-1, 4, 2, 1, 0, 0],
    fingers: [0, 4, 2, 1, 0, 0],
    baseFret: 1,
    category: 'mpb',
    difficulty: 3,
    allowOmittedRoot: true,
    notes: 'Omite a tônica A; enarmônico ao shape de C#m7 usado funcionalmente como A7M(9)/C#.',
  },
  {
    id: 'E',
    symbol: 'E',
    label: 'E aberto',
    root: 'E',
    frets: [0, 2, 2, 1, 0, 0],
    fingers: [0, 2, 3, 1, 0, 0],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
    cagedShape: 'E',
    notes: 'Polegar (P) na 6ª corda ("em cima"). Base de todas as pestanas de 6ª corda.',
  },
  {
    id: 'Em',
    symbol: 'Em',
    label: 'Em aberto',
    root: 'E',
    frets: [0, 2, 2, 0, 0, 0],
    fingers: [0, 2, 3, 0, 0, 0],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
  },
  {
    id: 'E7',
    symbol: 'E7',
    label: 'E7 aberto',
    root: 'E',
    frets: [0, 2, 0, 1, 0, 0],
    fingers: [0, 2, 0, 1, 0, 0],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
  },
  {
    id: 'E7M9',
    symbol: 'E7M(9)',
    label: 'E7M(9) MPB',
    root: 'E',
    frets: [0, -1, 1, 1, 0, 2],
    fingers: [0, 0, 1, 2, 0, 4],
    baseFret: 1,
    category: 'mpb',
    difficulty: 2,
    allowOmittedFifth: true,
    notes: 'Acorde sofisticado sem pestana: E (T), D# (7M), G# (3M), B (5J), F# (9).',
  },
  {
    id: 'B7',
    symbol: 'B7',
    label: 'B7 aberto',
    root: 'B',
    frets: [-1, 2, 1, 2, 0, 2],
    fingers: [0, 2, 1, 3, 0, 4],
    baseFret: 1,
    category: 'open',
    difficulty: 2,
  },

  // --- F BARRE & MORPH FAMILY (6th string E-shape) ---
  {
    id: 'F',
    symbol: 'F',
    label: 'F pestana (casa 1)',
    root: 'F',
    frets: [1, 3, 3, 2, 1, 1],
    fingers: [1, 3, 4, 2, 1, 1],
    baseFret: 1,
    barre: { fret: 1, fromString: 0, toString: 5 },
    category: 'barre',
    difficulty: 3,
    cagedShape: 'E',
    notes: 'Use a quina óssea lateral ("bico de pato") bem atrás do traste e o peso natural do braço.',
  },
  {
    id: 'Fm',
    symbol: 'Fm',
    label: 'Fm pestana (casa 1)',
    root: 'F',
    frets: [1, 3, 3, 1, 1, 1],
    fingers: [1, 3, 4, 1, 1, 1],
    baseFret: 1,
    barre: { fret: 1, fromString: 0, toString: 5 },
    category: 'barre',
    difficulty: 3,
    notes: 'Levante apenas o dedo 2 (3M → 3m).',
  },
  {
    id: 'F7',
    symbol: 'F7',
    label: 'F7 pestana (casa 1)',
    root: 'F',
    frets: [1, 3, 1, 2, 1, 1],
    fingers: [1, 3, 1, 2, 1, 1],
    baseFret: 1,
    barre: { fret: 1, fromString: 0, toString: 5 },
    category: 'barre',
    difficulty: 3,
    notes: 'Levante o dedo 4 para revelar a 7m (Eb) na corda 4.',
  },
  {
    id: 'Fm7',
    symbol: 'Fm7',
    label: 'Fm7 pestana (casa 1)',
    root: 'F',
    frets: [1, 3, 1, 1, 1, 1],
    fingers: [1, 3, 1, 1, 1, 1],
    baseFret: 1,
    barre: { fret: 1, fromString: 0, toString: 5 },
    category: 'barre',
    difficulty: 3,
    notes: 'Apenas pestana + dedo 3! Som suave de blues/soul.',
  },
  {
    id: 'F7M_open',
    symbol: 'F7M',
    label: 'F7M aberto (sem pestana)',
    root: 'F',
    frets: [-1, -1, 3, 2, 1, 0],
    fingers: [0, 0, 3, 2, 1, 0],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
    notes: 'Alternativa imediata sem pestana com E solto (7M) na corda 1.',
  },
  {
    id: 'F7M_shell',
    symbol: 'F7M',
    label: 'F7M shell (T-7-3-5)',
    root: 'F',
    frets: [1, -1, 2, 2, 1, -1],
    fingers: [1, 0, 3, 4, 2, 0],
    baseFret: 1,
    category: 'shell',
    difficulty: 2,
    notes: 'Recorte de 4 cordas usado em MPB/Bossa: evita fadiga da pestana cheia.',
  },
  {
    id: 'Fm7b5',
    symbol: 'Fm7(b5)',
    label: 'Fm7(b5) compacto',
    root: 'F',
    frets: [1, -1, 1, 1, 0, -1],
    fingers: [1, 0, 2, 3, 0, 0],
    baseFret: 1,
    category: 'mpb',
    difficulty: 2,
    notes: 'Meio-diminuto (ø): F (T), Eb (7m), Ab (3m), B/Cb (5d). Cordas 5 e 1 abafadas.',
  },
  {
    id: 'Bm7b5',
    symbol: 'Bm7(b5)',
    label: 'Bm7(b5) (iiø de Lá menor)',
    root: 'B',
    frets: [-1, 2, 3, 2, 3, -1],
    fingers: [0, 1, 3, 2, 4, 0],
    baseFret: 1,
    category: 'mpb',
    difficulty: 2,
    notes: 'Meio-diminuto (ø) em Lá menor: B (T), F (5d), A (7m), D (3m). Cordas 6 e 1 abafadas.',
  },
  {
    id: 'F_E',
    symbol: 'F/E',
    label: 'F/E (baixo pedal)',
    root: 'F',
    frets: [0, -1, 3, 2, 1, 1],
    fingers: [0, 0, 4, 3, 1, 1],
    baseFret: 1,
    category: 'slash',
    difficulty: 3,
    notes: 'Baixo pedal: E sob F maior já cria sonoridade de F7M!',
  },

  // --- COMMON BARRES ---
  {
    id: 'Fsharp_m',
    symbol: 'F#m',
    label: 'F#m pestana (casa 2)',
    root: 'F#',
    frets: [2, 4, 4, 2, 2, 2],
    fingers: [1, 3, 4, 1, 1, 1],
    baseFret: 2,
    barre: { fret: 2, fromString: 0, toString: 5 },
    category: 'barre',
    difficulty: 3,
    cagedShape: 'E',
    notes: 'Mesma casa do Bm! Ótimo degrau biomecânico antes de F ↔ Bb.',
  },
  {
    id: 'Bm',
    symbol: 'Bm',
    label: 'Bm pestana (casa 2)',
    root: 'B',
    frets: [-1, 2, 4, 4, 3, 2],
    fingers: [0, 1, 3, 4, 2, 1],
    baseFret: 2,
    barre: { fret: 2, fromString: 1, toString: 5 },
    category: 'barre',
    difficulty: 3,
    cagedShape: 'A',
    notes: 'Shape de Am subido 2 casas. Relaxe o ombro e não aperte a 6ª corda.',
  },
  {
    id: 'Bm7',
    symbol: 'Bm7',
    label: 'Bm7 pestana (casa 2)',
    root: 'B',
    frets: [-1, 2, 4, 2, 3, 2],
    fingers: [0, 1, 3, 1, 2, 1],
    baseFret: 2,
    barre: { fret: 2, fromString: 1, toString: 5 },
    category: 'barre',
    difficulty: 3,
  },
  {
    id: 'B',
    symbol: 'B',
    label: 'B pestana (casa 2)',
    root: 'B',
    frets: [-1, 2, 4, 4, 4, 2],
    fingers: [0, 1, 2, 3, 4, 1],
    baseFret: 2,
    barre: { fret: 2, fromString: 1, toString: 5 },
    category: 'barre',
    difficulty: 3,
    cagedShape: 'A',
    notes: 'Pestana na 5ª corda (casa 2) com shape de A.',
  },
  {
    id: 'Bb',
    symbol: 'Bb',
    label: 'Bb pestana (casa 1)',
    root: 'Bb',
    frets: [-1, 1, 3, 3, 3, 1],
    fingers: [0, 1, 2, 3, 4, 1],
    baseFret: 1,
    barre: { fret: 1, fromString: 1, toString: 5 },
    category: 'barre',
    difficulty: 4,
    cagedShape: 'A',
    notes: 'Só desbloqueie em par com F quando F#m ↔ Bm estiver Verde!',
  },
  {
    id: 'Bb7M',
    symbol: 'Bb7M',
    label: 'Bb7M pestana (casa 1)',
    root: 'Bb',
    frets: [-1, 1, 3, 2, 3, 1],
    fingers: [0, 1, 3, 2, 4, 1],
    baseFret: 1,
    barre: { fret: 1, fromString: 1, toString: 5 },
    category: 'barre',
    difficulty: 3,
  },

  // --- C A-SHAPE MORPH GROUP (fret 3) ---
  {
    id: 'C_Ashape',
    symbol: 'C',
    label: 'C shape A (casa 3)',
    root: 'C',
    frets: [-1, 3, 5, 5, 5, 3],
    fingers: [0, 1, 2, 3, 4, 1],
    baseFret: 3,
    barre: { fret: 3, fromString: 1, toString: 5 },
    category: 'movable',
    difficulty: 3,
    cagedShape: 'A',
  },
  {
    id: 'Cm_Ashape',
    symbol: 'Cm',
    label: 'Cm shape Am (casa 3)',
    root: 'C',
    frets: [-1, 3, 5, 5, 4, 3],
    fingers: [0, 1, 3, 4, 2, 1],
    baseFret: 3,
    barre: { fret: 3, fromString: 1, toString: 5 },
    category: 'movable',
    difficulty: 3,
    cagedShape: 'A',
  },
  {
    id: 'C7M_Ashape',
    symbol: 'C7M',
    label: 'C7M shape A7M (casa 3)',
    root: 'C',
    frets: [-1, 3, 5, 4, 5, 3],
    fingers: [0, 1, 3, 2, 4, 1],
    baseFret: 3,
    barre: { fret: 3, fromString: 1, toString: 5 },
    category: 'movable',
    difficulty: 3,
    cagedShape: 'A',
  },
  {
    id: 'C7_Ashape',
    symbol: 'C7',
    label: 'C7 shape A7 (casa 3)',
    root: 'C',
    frets: [-1, 3, 5, 3, 5, 3],
    fingers: [0, 1, 3, 1, 4, 1],
    baseFret: 3,
    barre: { fret: 3, fromString: 1, toString: 5 },
    category: 'movable',
    difficulty: 3,
    cagedShape: 'A',
  },
  {
    id: 'Cm7_Ashape',
    symbol: 'Cm7',
    label: 'Cm7 shape Am7 (casa 3)',
    root: 'C',
    frets: [-1, 3, 5, 3, 4, 3],
    fingers: [0, 1, 3, 1, 2, 1],
    baseFret: 3,
    barre: { fret: 3, fromString: 1, toString: 5 },
    category: 'movable',
    difficulty: 3,
    cagedShape: 'A',
  },
  {
    id: 'Cm7b5_Ashape',
    symbol: 'Cm7(b5)',
    label: 'Cm7(b5) (casa 3)',
    root: 'C',
    frets: [-1, 3, 4, 3, 4, -1],
    fingers: [0, 1, 3, 2, 4, 0],
    baseFret: 3,
    category: 'mpb',
    difficulty: 3,
    notes: 'Shape móvel de meio-diminuto (ø) na 5ª corda: C (T), Gb (5d), Bb (7m), Eb (3m).',
  },
  {
    id: 'Cdim',
    symbol: 'Cº',
    label: 'Cº diminuto móvel',
    root: 'C',
    frets: [-1, 3, 4, 2, 4, -1],
    fingers: [0, 2, 3, 1, 4, 0],
    baseFret: 2,
    category: 'mpb',
    difficulty: 3,
    notes: 'Tétrade diminuta (º): C (T), Gb (5d), A (7d), Eb (3m). Simétrico a cada 3 casas!',
  },

  // --- DERIVED MOVABLE & SONG SUPPORT CHORDS ---
  makeTransposed(
    { fingers: [0, 1, 3, 4, 2, 1], category: 'barre', difficulty: 3, cagedShape: 'A' },
    'Csharp_m',
    'C#m',
    'C#m pestana (casa 4)',
    'C#',
    [-1, 0, 2, 2, 1, 0],
    4,
    { fromString: 1, toString: 5 }
  ),
  makeTransposed(
    { fingers: [1, 3, 4, 2, 1, 1], category: 'barre', difficulty: 3, cagedShape: 'E' },
    'G_barre',
    'G',
    'G pestana (casa 3)',
    'G',
    [0, 2, 2, 1, 0, 0],
    3,
    { fromString: 0, toString: 5 }
  ),
  makeTransposed(
    { fingers: [1, 3, 4, 2, 1, 1], category: 'barre', difficulty: 3, cagedShape: 'E' },
    'A_barre',
    'A',
    'A pestana (casa 5)',
    'A',
    [0, 2, 2, 1, 0, 0],
    5,
    { fromString: 0, toString: 5 }
  ),
  makeTransposed(
    { fingers: [1, 3, 4, 2, 1, 1], category: 'barre', difficulty: 3, cagedShape: 'E' },
    'B_barre7',
    'B',
    'B pestana (casa 7)',
    'B',
    [0, 2, 2, 1, 0, 0],
    7,
    { fromString: 0, toString: 5 }
  ),
  makeTransposed(
    { fingers: [1, 3, 4, 1, 1, 1], category: 'barre', difficulty: 3, cagedShape: 'E' },
    'Gm',
    'Gm',
    'Gm pestana (casa 3)',
    'G',
    [0, 2, 2, 0, 0, 0],
    3,
    { fromString: 0, toString: 5 }
  ),
  makeTransposed(
    { fingers: [1, 3, 1, 1, 1, 1], category: 'barre', difficulty: 3, cagedShape: 'E' },
    'Gm7',
    'Gm7',
    'Gm7 pestana (casa 3)',
    'G',
    [0, 2, 0, 0, 0, 0],
    3,
    { fromString: 0, toString: 5 }
  ),
  makeTransposed(
    { fingers: [0, 1, 3, 1, 2, 1], category: 'barre', difficulty: 3, cagedShape: 'A' },
    'Dm7_barre',
    'Dm7',
    'Dm7 (casa 5)',
    'D',
    [-1, 0, 2, 0, 1, 0],
    5,
    { fromString: 1, toString: 5 }
  ),
  makeTransposed(
    { fingers: [0, 1, 3, 1, 2, 1], category: 'barre', difficulty: 3, cagedShape: 'A' },
    'Em7_barre',
    'Em7',
    'Em7 (casa 7)',
    'E',
    [-1, 0, 2, 0, 1, 0],
    7,
    { fromString: 1, toString: 5 }
  ),
  makeTransposed(
    { fingers: [0, 1, 3, 2, 4, 1], category: 'barre', difficulty: 3, cagedShape: 'A' },
    'Db7M',
    'Db7M',
    'Db7M (casa 4)',
    'Db',
    [-1, 0, 2, 1, 2, 0],
    4,
    { fromString: 1, toString: 5 }
  ),
  makeTransposed(
    { fingers: [1, 3, 4, 1, 1, 1], category: 'barre', difficulty: 3, cagedShape: 'E' },
    'Gsharp_m',
    'G#m',
    'G#m (casa 4)',
    'G#',
    [0, 2, 2, 0, 0, 0],
    4,
    { fromString: 0, toString: 5 }
  ),
  makeTransposed(
    { fingers: [1, 3, 4, 2, 1, 1], category: 'barre', difficulty: 3, cagedShape: 'E' },
    'Fsharp',
    'F#',
    'F# (casa 2)',
    'F#',
    [0, 2, 2, 1, 0, 0],
    2,
    { fromString: 0, toString: 5 }
  ),
  makeTransposed(
    { fingers: [1, 3, 4, 2, 1, 1], category: 'barre', difficulty: 3, cagedShape: 'E' },
    'Ab',
    'Ab',
    'Ab (casa 4)',
    'Ab',
    [0, 2, 2, 1, 0, 0],
    4,
    { fromString: 0, toString: 5 }
  ),
  makeTransposed(
    { fingers: [0, 1, 2, 3, 4, 1], category: 'barre', difficulty: 3, cagedShape: 'A' },
    'Eb',
    'Eb',
    'Eb (casa 6)',
    'Eb',
    [-1, 0, 2, 2, 2, 0],
    6,
    { fromString: 1, toString: 5 }
  ),
  makeTransposed(
    { fingers: [0, 1, 3, 1, 2, 1], category: 'barre', difficulty: 3, cagedShape: 'A' },
    'Cm7',
    'Cm7',
    'Cm7 (casa 3)',
    'C',
    [-1, 0, 2, 0, 1, 0],
    3,
    { fromString: 1, toString: 5 }
  ),
  {
    id: 'Csharp_dim',
    symbol: 'C#º',
    label: 'C#º diminuto passagem',
    root: 'C#',
    frets: [-1, 4, 5, 3, 5, -1],
    fingers: [0, 2, 3, 1, 4, 0],
    baseFret: 3,
    category: 'mpb',
    difficulty: 3,
    notes: 'Diminuto de passagem clássico em G → C#º → Bm (ou C → C#º → Dm).',
  },
  {
    id: 'Dm7_open',
    symbol: 'Dm7',
    label: 'Dm7 aberto',
    root: 'D',
    frets: [-1, -1, 0, 2, 1, 1],
    fingers: [0, 0, 0, 2, 1, 1],
    baseFret: 1,
    category: 'open',
    difficulty: 2,
  },
  {
    id: 'Em7_open',
    symbol: 'Em7',
    label: 'Em7 aberto',
    root: 'E',
    frets: [0, 2, 0, 0, 0, 0],
    fingers: [0, 2, 0, 0, 0, 0],
    baseFret: 1,
    category: 'open',
    difficulty: 1,
  },

  // --- 3-STRING TRIADS & SHELL VOICINGS (CAGED Prático) ---
  {
    id: 'D_triad_high',
    symbol: 'D',
    label: 'Tríade D (cordas 3-2-1)',
    root: 'D',
    frets: [-1, -1, -1, 7, 7, 5],
    fingers: [0, 0, 0, 2, 3, 1],
    baseFret: 5,
    category: 'triad',
    difficulty: 2,
    cagedShape: 'A',
    notes: 'Bloco 5–7: shape de D em 3 cordas (D-F#-A). Mínimo esforço!',
  },
  {
    id: 'G_triad_high',
    symbol: 'G',
    label: 'Tríade G (cordas 3-2-1)',
    root: 'G',
    frets: [-1, -1, -1, 4, 3, 3],
    fingers: [0, 0, 0, 2, 1, 1],
    baseFret: 3,
    category: 'triad',
    difficulty: 2,
    cagedShape: 'E',
    notes: 'Recorte parcial do shape E (sem pestana cheia!).',
  },
  {
    id: 'C_triad_high',
    symbol: 'C',
    label: 'Tríade C (cordas 3-2-1)',
    root: 'C',
    frets: [-1, -1, -1, 5, 5, 3],
    fingers: [0, 0, 0, 2, 3, 1],
    baseFret: 3,
    category: 'triad',
    difficulty: 2,
    cagedShape: 'A',
    notes: 'Desafio de 4 casas: D (5-7) → G (3-4) → C (3-5) sem pular pelo braço!',
  },
  {
    id: 'G7_shell',
    symbol: 'G7',
    label: 'Shell G7 (T-7m-3M)',
    root: 'G',
    frets: [3, -1, 3, 4, -1, -1],
    fingers: [1, 0, 2, 3, 0, 0],
    baseFret: 3,
    category: 'shell',
    difficulty: 2,
    allowOmittedFifth: true,
    notes: 'Shell voicing (3 notas essenciais: T-7-3). A 5J é opcional!',
  },
  {
    id: 'C7M_shell',
    symbol: 'C7M',
    label: 'Shell C7M (T-3M-7M)',
    root: 'C',
    frets: [-1, 3, 2, 4, -1, -1],
    fingers: [0, 2, 1, 3, 0, 0],
    baseFret: 2,
    category: 'shell',
    difficulty: 2,
    allowOmittedFifth: true,
    notes: 'Som de jazz/MPB com 3 dedos nas cordas internas (C-E-B).',
  },
  {
    id: 'Dm7_shell',
    symbol: 'Dm7',
    label: 'Shell Dm7 (T-3m-7m)',
    root: 'D',
    frets: [-1, 5, 3, 5, -1, -1],
    fingers: [0, 2, 1, 3, 0, 0],
    baseFret: 3,
    category: 'shell',
    difficulty: 2,
    allowOmittedFifth: true,
    notes: 'Forma II–V–I com G7 shell (casa 3) e C7M shell (casa 3).',
  },
  {
    id: 'D_caged_Ccut',
    symbol: 'D',
    label: 'Recorte C de D (sem pestana)',
    root: 'D',
    frets: [-1, 5, 4, 2, 3, -1],
    fingers: [0, 4, 3, 1, 2, 0],
    baseFret: 2,
    category: 'triad',
    difficulty: 3,
    cagedShape: 'C',
    notes: 'Recorte parcial do shape C — nunca force pestana cheia no shape C!',
  },
  {
    id: 'A_caged_Gcut',
    symbol: 'A',
    label: 'Recorte G de A (sem pestana)',
    root: 'A',
    frets: [-1, -1, 2, 2, 2, 5],
    fingers: [0, 0, 1, 1, 1, 4],
    baseFret: 2,
    category: 'triad',
    difficulty: 2,
    cagedShape: 'G',
    notes: 'Recorte parcial do shape G — evita abertura dolorosa da pestana cheia.',
  },
];

export function getChordById(id: string): ChordVoicing | undefined {
  return CHORD_LIBRARY.find((c) => c.id === id);
}

/** Finds best matching voicing for a chord symbol (handles slash / derived fallback). */
export function getChordBySymbol(symbol: string): ChordVoicing | undefined {
  const clean = symbol.trim();
  const exact = CHORD_LIBRARY.find((c) => c.symbol === clean);
  if (exact) return exact;

  // Handle alternate spellings like F#m7(b5) or Gb -> F#
  const parsed = parseChordSymbol(clean);
  if (!parsed) return undefined;
  const pc = noteNameToPitchClass(parsed.root);
  const byPcAndQuality = CHORD_LIBRARY.find((c) => {
    const cp = parseChordSymbol(c.symbol);
    return (
      cp &&
      noteNameToPitchClass(cp.root) === pc &&
      cp.quality === parsed.quality &&
      (cp.bassNote === parsed.bassNote || (!cp.bassNote && !parsed.bassNote))
    );
  });
  if (byPcAndQuality) return byPcAndQuality;

  // Fallback: match same pc & quality ignoring tensions/bass
  const loose = CHORD_LIBRARY.find((c) => {
    const cp = parseChordSymbol(c.symbol);
    return cp && noteNameToPitchClass(cp.root) === pc && cp.quality === parsed.quality;
  });
  if (loose) return loose;

  // Dynamic movable transposition for E/A shapes so EVERY transposed chord plays accurately!
  const isMinor = parsed.quality === 'm' || parsed.quality === 'm7';
  const is7 = parsed.quality === '7';
  const is7M = parsed.quality === '7M';
  const isHalfDim = parsed.quality === 'm7(b5)' || parsed.quality === 'ø';
  const isDim = parsed.quality === 'º' || parsed.quality === 'dim';

  if (isHalfDim) {
    const fret = normalizePc(pc - noteNameToPitchClass('C')) + 3;
    const baseFret = fret > 11 ? fret - 12 : fret;
    return makeTransposed(
      { fingers: [0, 1, 3, 2, 4, 0], category: 'mpb', difficulty: 3 },
      `dyn_${clean}`,
      clean,
      `${clean} (móvel)`,
      parsed.root,
      [-1, 0, 1, 0, 1, -1],
      baseFret
    );
  }
  if (isDim) {
    const fret = normalizePc(pc - noteNameToPitchClass('C')) + 3;
    const baseFret = fret > 11 ? fret - 12 : fret;
    return makeTransposed(
      { fingers: [0, 2, 3, 1, 4, 0], category: 'mpb', difficulty: 3 },
      `dyn_${clean}`,
      clean,
      `${clean} (móvel)`,
      parsed.root,
      [-1, 1, 2, 0, 2, -1],
      Math.max(1, baseFret - 1)
    );
  }
  const eOffset = normalizePc(pc - noteNameToPitchClass('E'));
  const offset = eOffset === 0 ? 0 : eOffset;
  if (isMinor && parsed.quality === 'm7') {
    return makeTransposed(
      { fingers: [1, 3, 1, 1, 1, 1], category: 'barre', difficulty: 3, cagedShape: 'E' },
      `dyn_${clean}`,
      clean,
      `${clean} (casa ${offset || 1})`,
      parsed.root,
      [0, 2, 0, 0, 0, 0],
      offset,
      { fromString: 0, toString: 5 }
    );
  }
  if (isMinor) {
    return makeTransposed(
      { fingers: [1, 3, 4, 1, 1, 1], category: 'barre', difficulty: 3, cagedShape: 'E' },
      `dyn_${clean}`,
      clean,
      `${clean} (casa ${offset || 1})`,
      parsed.root,
      [0, 2, 2, 0, 0, 0],
      offset,
      { fromString: 0, toString: 5 }
    );
  }
  if (is7M) {
    const aOffset = normalizePc(pc - noteNameToPitchClass('A'));
    return makeTransposed(
      { fingers: [0, 1, 3, 2, 4, 1], category: 'barre', difficulty: 3, cagedShape: 'A' },
      `dyn_${clean}`,
      clean,
      `${clean} (casa ${aOffset || 1})`,
      parsed.root,
      [-1, 0, 2, 1, 2, 0],
      aOffset,
      { fromString: 1, toString: 5 }
    );
  }
  if (is7) {
    return makeTransposed(
      { fingers: [1, 3, 1, 2, 1, 1], category: 'barre', difficulty: 3, cagedShape: 'E' },
      `dyn_${clean}`,
      clean,
      `${clean} (casa ${offset || 1})`,
      parsed.root,
      [0, 2, 0, 1, 0, 0],
      offset,
      { fromString: 0, toString: 5 }
    );
  }
  return makeTransposed(
    { fingers: [1, 3, 4, 2, 1, 1], category: 'barre', difficulty: 3, cagedShape: 'E' },
    `dyn_${clean}`,
    clean,
    `${clean} (casa ${offset || 1})`,
    parsed.root,
    [0, 2, 2, 1, 0, 0],
    offset,
    { fromString: 0, toString: 5 }
  );
}

/**
 * Dev/test sanity checker: verifies NO chord voicing contains an unintentional wrong pitch class.
 */
export function verifyChordLibrary(): {
  ok: boolean;
  checked: number;
  errors: Array<{ id: string; symbol: string; reason: string }>;
} {
  const errors: Array<{ id: string; symbol: string; reason: string }> = [];
  for (const voicing of CHORD_LIBRARY) {
    const rootPc = noteNameToPitchClass(voicing.root);
    const parsed = parseChordSymbol(voicing.symbol);
    const expected = new Set(voicing.expectedPitchClasses ?? getExpectedChordIntervals(voicing.symbol));
    if (parsed?.bassNote) {
      expected.add(normalizePc(noteNameToPitchClass(parsed.bassNote) - rootPc));
    }
    const notes = computeChordNotes(voicing);
    if (notes.length < 3) {
      errors.push({ id: voicing.id, symbol: voicing.symbol, reason: 'Menos de 3 notas soando.' });
      continue;
    }
    const actualOffsets = notes.map((n) => normalizePc(n.midi - rootPc));
    for (const off of actualOffsets) {
      if (!expected.has(off)) {
        errors.push({
          id: voicing.id,
          symbol: voicing.symbol,
          reason: `Nota inesperada offset=${off} (esperados: ${[...expected].join(',')})`,
        });
      }
    }
    if (!voicing.allowOmittedRoot && !actualOffsets.includes(0)) {
      errors.push({ id: voicing.id, symbol: voicing.symbol, reason: 'Tônica ausente no voicing.' });
    }
  }
  return { ok: errors.length === 0, checked: CHORD_LIBRARY.length, errors };
}

/** Desmonta-Shapes morphing families (unchanged fingers stay locked; moved fingers glide). */
export const MORPH_GROUPS: MorphGroup[] = [
  {
    id: 'c_open',
    title: 'Família C aberto (sem pestana)',
    description: 'Veja como tirar ou adicionar 1 único dedo transforma o humor do acorde inteiro.',
    steps: [
      {
        chordId: 'C',
        label: 'C',
        changedDegree: 'Base: T + 3M + 5J',
        moodNote: 'Tríade maior aberta e estável (dedo 1 na nota C da corda 2).',
      },
      {
        chordId: 'C7M',
        label: 'C7M',
        changedDegree: 'T → 7M (corda 2)',
        moodNote: 'Levante o dedo 1! A corda Si solta revela a 7M (som sonhador de MPB/Bossa).',
      },
      {
        chordId: 'C7',
        label: 'C7',
        changedDegree: 'T → 7m (corda 3)',
        moodNote: 'Volte o dedo 1 e adicione o dedo 4 na casa 3 da corda Sol: nasce a tensão dominante.',
      },
      {
        chordId: 'C_E',
        label: 'C/E',
        changedDegree: 'Baixo na 3M (corda 6)',
        moodNote: 'Libere a 6ª corda solta (E): mesma função de C, agora com baixo mais cheio.',
      },
    ],
  },
  {
    id: 'c_ashape',
    title: 'Família C — Shape A (casa 3)',
    description: 'O laboratório definitivo de tétrades móveis na 5ª corda.',
    steps: [
      {
        chordId: 'C_Ashape',
        label: 'C',
        changedDegree: 'Base: T + 5J + T + 3M + 5J',
        moodNote: 'Acorde maior com pestana na casa 3 (formato de A).',
      },
      {
        chordId: 'Cm_Ashape',
        label: 'Cm',
        changedDegree: '3M → 3m (desce ½ tom)',
        moodNote: 'Na corda 2, a terça desce da casa 5 para a casa 4: o humor fica melancólico.',
      },
      {
        chordId: 'C7M_Ashape',
        label: 'C7M',
        changedDegree: 'T → 7M (corda 3)',
        moodNote: 'A oitava na corda 3 desce ½ tom (casa 5 → 4) mantendo a 3M na corda 2.',
      },
      {
        chordId: 'C7_Ashape',
        label: 'C7',
        changedDegree: '7M → 7m (corda 3)',
        moodNote: 'A corda 3 desce mais ½ tom para a pestana (casa 3): dominante bluesy!',
      },
      {
        chordId: 'Cm7_Ashape',
        label: 'Cm7',
        changedDegree: '3M → 3m (corda 2)',
        moodNote: 'Mantém a 7m na pestana e desce a terça para casa 4. Som clássico de II grau.',
      },
      {
        chordId: 'Cm7b5_Ashape',
        label: 'Cm7(b5)',
        changedDegree: '5J → 5d (corda 4)',
        moodNote: 'Desce a quinta (casa 5 → 4) e abafa a 1ª corda: nasce o meio-diminuto (ø)!',
      },
    ],
  },
  {
    id: 'f_eshape',
    title: 'Família F — Shape E (casa 1)',
    description: 'Domine a pestana na 6ª corda desmontando um dedo por vez.',
    steps: [
      {
        chordId: 'F',
        label: 'F',
        changedDegree: 'Base: T + 5J + T + 3M + 5J + T',
        moodNote: 'Pestana completa na casa 1 (formato de E). Base móvel para o braço inteiro.',
      },
      {
        chordId: 'Fm',
        label: 'Fm',
        changedDegree: '3M → 3m (tira dedo 2)',
        moodNote: 'Levante apenas o dedo 2! A pestana segura o Ab (3m) na corda 3.',
      },
      {
        chordId: 'F7',
        label: 'F7',
        changedDegree: 'T → 7m (tira dedo 4)',
        moodNote: 'Volte o dedo 2 e tire o dedo 4: revela o Eb (7m) na corda 4.',
      },
      {
        chordId: 'Fm7',
        label: 'Fm7',
        changedDegree: 'T → 7m e 3M → 3m',
        moodNote: 'Apenas pestana + dedo 3! Menor esforço físico, som encorpado.',
      },
      {
        chordId: 'F7M_shell',
        label: 'F7M shell',
        changedDegree: 'Recorte T–7M–3M–5J',
        moodNote: 'Troca a pestana cheia por 4 cordas limpas: ideal para MPB e alívio da mão.',
      },
      {
        chordId: 'Fm7b5',
        label: 'Fm7(b5)',
        changedDegree: '5J → 5d (corda 2 solta)',
        moodNote: 'Dedo 1 na 6ª corda, corda Si solta vira a 5d (Cb/B). Visual super econômico!',
      },
    ],
  },
];

/** Raio-X da Troca metadata for the initial Bottleneck Vault pairs. */
export const SWAP_XRAY_DATA: Record<string, SwapXRayData> = {
  pair_c_g: {
    id: 'pair_c_g',
    fromChordId: 'C',
    toChordId: 'G_pincer',
    pairLabel: 'C ↔ G',
    protocol: 'block',
    protocolTitle: 'Salto em Pinça (dedos 2–3) + Aterrissagem Fantasma',
    protocolTip:
      'Os dedos 2 e 3 saltam juntos 1 corda acima em pinça (4ª/5ª → 5ª/6ª). O dedo 4 entra do ar na 1ª corda casa 3 e o dedo 1 apenas solta e sai!',
    landingTip: 'Ordem mental: (1) pinça 2–3 pula junta 5ª/6ª → (2) dedo 4 entra do ar na 1ª corda casa 3.',
    fingers: [
      { finger: 3, role: 'jump', fromString: 1, fromFret: 3, toString: 0, toFret: 3, landingOrder: 1, blockLabel: 'Em pinça · #1', note: 'Pula 1 corda em bloco com dedo 2 (5ª → 6ª) na casa 3' },
      { finger: 2, role: 'jump', fromString: 2, fromFret: 2, toString: 1, toFret: 2, landingOrder: 1, blockLabel: 'Em pinça · #1', note: 'Pula 1 corda em bloco com dedo 3 (4ª → 5ª) na casa 2' },
      { finger: 4, role: 'jump', fromString: -1, fromFret: 0, toString: 5, toFret: 3, landingOrder: 2, note: 'Entra do ar na 1ª corda, casa 3 — nunca use o dedo 1 aqui!' },
      { finger: 1, role: 'leave', fromString: 4, fromFret: 1, toString: -1, toFret: 0, landingOrder: 1, note: 'Solta e sai da 2ª corda, casa 1 (não participa do G)' },
    ],
  },
  pair_c_f: {
    id: 'pair_c_f',
    fromChordId: 'C',
    toChordId: 'F',
    pairLabel: 'C ↔ F',
    protocol: 'release',
    protocolTitle: 'Alívio Total + Pivô do Dedo 3',
    protocolTip:
      'Não arraste apertando! O dedo 3 fica parado na 5ª corda casa 3 como âncora enquanto os dedos 1, 2 e 4 se encaixam com o peso do braço.',
    landingTip: 'Ordem de pouso: (1) dedo 3 fica parado → (2) pestana 1 → (3) dedos 2 e 4.',
    fingers: [
      { finger: 3, role: 'pivot', fromString: 1, fromFret: 3, toString: 1, toFret: 3, landingOrder: 1, note: 'Dedo pivô! Fica parado exatamente na 5ª corda, casa 3' },
      { finger: 1, role: 'jump', fromString: 4, fromFret: 1, toString: 0, toFret: 1, landingOrder: 2, note: 'Sobe da 2ª para a 6ª corda e deita a pestana na casa 1' },
      { finger: 2, role: 'jump', fromString: 2, fromFret: 2, toString: 3, toFret: 2, landingOrder: 3, note: 'Pula da 4ª para a 3ª corda mantendo a casa 2' },
      { finger: 4, role: 'jump', fromString: -1, fromFret: 0, toString: 2, toFret: 3, landingOrder: 3, note: 'Entra do ar na 4ª corda, casa 3' },
    ],
  },
  pair_a_bm: {
    id: 'pair_a_bm',
    fromChordId: 'A',
    toChordId: 'Bm',
    pairLabel: 'A ↔ Bm',
    protocol: 'block',
    protocolTitle: 'Alívio + Salto Organizado para Pestana na Casa 2',
    protocolTip:
      'No Bm, todos os dedos mudam de corda em relação ao A: alivie no contratempo, posicione a pestana do dedo 1 da 5ª à 1ª corda na casa 2 e pouse 2–3–4.',
    landingTip: 'Truque: visualize os dedos 2–3–4 como um Am deslocado nas casas 3–4 e depois feche a pestana.',
    fingers: [
      { finger: 1, role: 'jump', fromString: 2, fromFret: 2, toString: 1, toFret: 2, landingOrder: 2, note: 'Recua 1 corda (4ª → 5ª) e vira pestana na casa 2' },
      { finger: 2, role: 'jump', fromString: 3, fromFret: 2, toString: 4, toFret: 3, landingOrder: 1, note: 'Pula da 3ª para a 2ª corda, casa 3' },
      { finger: 3, role: 'jump', fromString: 4, fromFret: 2, toString: 2, toFret: 4, landingOrder: 1, blockLabel: 'Bloco 3–4 · #1', note: 'Pula da 2ª para a 4ª corda, casa 4' },
      { finger: 4, role: 'jump', fromString: -1, fromFret: 0, toString: 3, toFret: 4, landingOrder: 1, note: 'Entra do ar na 3ª corda, casa 4' },
    ],
  },
  pair_fsharpm_bm: {
    id: 'pair_fsharpm_bm',
    fromChordId: 'Fsharp_m',
    toChordId: 'Bm',
    pairLabel: 'F#m ↔ Bm',
    protocol: 'release',
    protocolTitle: 'Troca de Pestana 6ª ↔ 5ª na MESMA Casa (Casa 2)',
    protocolTip:
      'A pestana continua na casa 2, mas alivia por 100 ms para recuar da 6ª para a 5ª corda enquanto os dedos 3 e 4 descem 1 corda juntos e o dedo 2 entra.',
    landingTip: 'Degrau estratégico antes de F ↔ Bb: domine a queda 6ª→5ª sem sair da casa 2!',
    fingers: [
      { finger: 1, role: 'jump', fromString: 0, fromFret: 2, toString: 1, toFret: 2, landingOrder: 1, note: 'Alivia e recua a ponta da pestana da 6ª para a 5ª corda (casa 2)' },
      { finger: 3, role: 'jump', fromString: 1, fromFret: 4, toString: 2, toFret: 4, landingOrder: 2, blockLabel: 'Em bloco · #2', note: 'Desce 1 corda em bloco com dedo 4 (5ª → 4ª) na casa 4' },
      { finger: 4, role: 'jump', fromString: 2, fromFret: 4, toString: 3, toFret: 4, landingOrder: 2, blockLabel: 'Em bloco · #2', note: 'Desce 1 corda em bloco com dedo 3 (4ª → 3ª) na casa 4' },
      { finger: 2, role: 'jump', fromString: -1, fromFret: 0, toString: 4, toFret: 3, landingOrder: 3, note: 'Entra do ar na 2ª corda, casa 3 (3m de Bm)' },
    ],
  },
  pair_f_bb: {
    id: 'pair_f_bb',
    fromChordId: 'F',
    toChordId: 'Bb',
    pairLabel: 'F ↔ Bb',
    protocol: 'release',
    protocolTitle: 'Pestana 6ª ↔ 5ª na Casa 1 (Maior Tensão)',
    protocolTip:
      'Na casa 1 a tensão das cordas é máxima. Alivie 100% no contratempo, recua a pestana 6ª→5ª e mova os dedos 2–3–4 para a casa 3.',
    landingTip: 'Use micro-ciclos de 40s ativo / 20s soltando a mão para evitar fadiga.',
    fingers: [
      { finger: 1, role: 'jump', fromString: 0, fromFret: 1, toString: 1, toFret: 1, landingOrder: 1, note: 'Recua a pestana da 6ª para a 5ª corda (casa 1) abafando a 6ª' },
      { finger: 2, role: 'jump', fromString: 3, fromFret: 2, toString: 2, toFret: 3, landingOrder: 2, note: 'Sobe 1 corda e avança para 4ª corda, casa 3' },
      { finger: 3, role: 'jump', fromString: 1, fromFret: 3, toString: 3, toFret: 3, landingOrder: 2, blockLabel: 'Em bloco · #2', note: 'Desce 2 cordas em bloco na casa 3 (5ª → 3ª)' },
      { finger: 4, role: 'jump', fromString: 2, fromFret: 3, toString: 4, toFret: 3, landingOrder: 2, blockLabel: 'Em bloco · #2', note: 'Desce 2 cordas em bloco na casa 3 (4ª → 2ª)' },
    ],
  },
  pair_f_g_slide: {
    id: 'pair_f_g_slide',
    fromChordId: 'F',
    toChordId: 'G_barre',
    pairLabel: 'F → G (deslize)',
    protocol: 'slide',
    protocolTitle: 'Deslize de Mesmo Shape na Mesma Corda (Zero Pressão)',
    protocolTip:
      'Solte a pressão mas mantenha os 4 dedos encostados nas mesmas cordas como um trilho. Deslize exatamente 2 casas e volte a aplicar o peso do braço.',
    landingTip: 'Evite som de "guincho" nas cordas enroladas reduzindo o atrito vertical.',
    fingers: [
      { finger: 1, role: 'guide', fromString: 0, fromFret: 1, toString: 0, toFret: 3, landingOrder: 1, note: 'Desliza na 6ª corda: casa 1 → casa 3' },
      { finger: 2, role: 'guide', fromString: 3, fromFret: 2, toString: 3, toFret: 4, landingOrder: 1, note: 'Desliza na 3ª corda: casa 2 → casa 4' },
      { finger: 3, role: 'guide', fromString: 1, fromFret: 3, toString: 1, toFret: 5, landingOrder: 1, note: 'Desliza na 5ª corda: casa 3 → casa 5' },
      { finger: 4, role: 'guide', fromString: 2, fromFret: 3, toString: 2, toFret: 5, landingOrder: 1, note: 'Desliza na 4ª corda: casa 3 → casa 5' },
    ],
  },
};

export const NAMED_CHORD_LADDER = [
  {
    step: 1,
    title: 'Degrau 1 — Mais fáceis que o normal',
    subtitle: 'Basta levantar 1 dedo de um acorde que você já conhece!',
    chords: ['C7M', 'Am7', 'A7sus4'],
    tip: 'Perfeitos para perder o medo de números e letras extras na cifra.',
  },
  {
    step: 2,
    title: 'Degrau 2 — Tétrades portáteis',
    subtitle: 'Três shapes móveis na 6ª e 5ª corda cobrem quase toda a música pop.',
    chords: ['F7', 'C7M_Ashape', 'Fm7'],
    tip: 'Desmonte um dedo por vez em "Desmonta-Shapes" para gravar a lógica.',
  },
  {
    step: 3,
    title: 'Degrau 3 — Grupo MPB (3–4 cordas)',
    subtitle: 'Prefira recortes compactos e shell voicings sem pestana cansativa.',
    chords: ['Fm7b5', 'Cdim', 'E7M9', 'A7M9_Csharp'],
    tip: 'Diferencie bem ø (m7(b5) = 0,3,6,10) de º (diminuto = 0,3,6,9).',
  },
  {
    step: 4,
    title: 'Degrau 4 — Baixos trocados & tensões',
    subtitle: 'Inversões verdadeiras, baixos pedais e preparação dominante alterada.',
    chords: ['C_E', 'G_B', 'F_E'],
    tip: 'V7(9/13) costuma resolver em acorde Maior; V7(b9/b13) em acorde menor.',
  },
];
