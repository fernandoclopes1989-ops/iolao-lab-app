import {
  ChordVoicing,
  Lesson6Block,
  QuickGuideSpec,
  QuickGuideStep,
  RightHandPattern,
  StretchPatternId,
} from '../types/domain';
import { getPatternById, TAP_RHYTHM_CELLS } from './patterns';
import { getChordById } from './chords';

/** Computes the exact bass string number (4, 5 or 6) for thumb P based on chord voicing. */
export function getChordBassStringNum(chord?: ChordVoicing | null): number {
  if (!chord) return 6;
  const firstSounding = chord.frets.findIndex((f) => f >= 0);
  if (firstSounding === 0) return 6;
  if (firstSounding === 1) return 5;
  if (firstSounding === 2) return 4;
  return 6;
}

/**
 * Generates clean beat labels for fingerpick sequences:
 *  - 4 steps: 1, 2, 3, 4
 *  - 6 steps (6/8): 1, 2, 3, 4, 5, 6
 *  - 8 steps (4/4 eighth): 1, e, 2, e, 3, e, 4, e
 */
export function getFingerpickBeatLabels(seqLength: number, timeSignature: string): string[] {
  if (seqLength === 4) return ['1', '2', '3', '4'];
  if (seqLength === 6 || timeSignature === '6/8') return ['1', '2', '3', '4', '5', '6'];
  if (seqLength === 8) return ['1', 'e', '2', 'e', '3', 'e', '4', 'e'];
  return Array.from({ length: seqLength }, (_, i) => String(i + 1));
}

export function buildPatternQuickGuide(
  pattern: RightHandPattern,
  activeChord?: ChordVoicing | null
): QuickGuideSpec {
  const bassNum = getChordBassStringNum(activeChord);

  if (pattern.kind === 'fingerpick') {
    const seq = pattern.pickSequence ?? ['P', 'i', 'm', 'a'];
    const labels = getFingerpickBeatLabels(seq.length, pattern.timeSignature);
    const mapaDeTempos: QuickGuideStep[] = seq.map((sym, idx) => {
      const beat = `T${labels[idx] ?? idx + 1}`;
      if (sym === 'P') {
        return { beat, direction: 'P ↓ Baixo', action: 'TOCA', detail: `${bassNum}ª corda` };
      }
      if (sym === 'i') {
        return { beat, direction: 'i ↑ Cima', action: 'TOCA', detail: '3ª G' };
      }
      if (sym === 'm') {
        return { beat, direction: 'm ↑ Cima', action: 'TOCA', detail: '2ª B' };
      }
      if (sym === 'a') {
        return { beat, direction: 'a ↑ Cima', action: 'TOCA', detail: '1ª e' };
      }
      if (sym === 'Pi') {
        return { beat, direction: 'P ↓ + i ↑', action: 'TOCA', detail: `${bassNum}ª + 3ª` };
      }
      return { beat, direction: 'Pausa', action: 'NO AR', detail: 'sem tocar' };
    });

    const leftText = activeChord
      ? `Segure o acorde ${activeChord.symbol} inteiro (${activeChord.label}), deixando soar sem abafar cordas vizinhas.`
      : 'Segure um acorde aberto limpo (ex.: Em ou Am) ou cordas soltas para isolar a mão direita.';

    return {
      maoEsquerda: leftText,
      maoDireitaDirecao: `Polegar P ↓ para baixo na ${bassNum}ª corda · i ↑ para cima na 3ª (G) · m ↑ na 2ª (B) · a ↑ na 1ª (e).`,
      mapaDeTempos,
      comoSaberSeAcertou:
        'Cada corda soa separada, cristalina e no mesmo volume — nunca arraste todas juntas como batida.',
      legendaLimpa: true,
    };
  }

  // STRUMMING PATTERN
  const mapaDeTempos: QuickGuideStep[] = pattern.steps.map((st) => {
    const isDown = st.action === 'D' || st.action === 'ghostD' || st.action === 'X';
    const isGhost = st.action === 'ghostD' || st.action === 'ghostU';
    const isX = st.action === 'X';
    const isAnt = st.action === 'ant';
    const beat = st.label === 'e' || st.label === '&' || st.label === 'a' ? st.label : `T${st.label}`;

    if (isX) {
      return { beat, direction: '× ↓ Baixo', action: 'TCHAC', detail: 'abafa c/ palma' };
    }
    if (isGhost) {
      return { beat, direction: isDown ? '↓ Baixo' : '↑ Cima', action: 'NO AR', detail: 'fantasma' };
    }
    if (isAnt) {
      return { beat, direction: '↑ Cima', action: 'TOCA', detail: '^ antecipa' };
    }
    const zoneShort =
      st.zone === 'bordoes'
        ? '6ª–4ª'
        : st.zone === 'primas'
          ? '3ª–1ª'
          : st.zone === 'meio'
            ? '5ª–3ª'
            : 'todas';
    return {
      beat,
      direction: isDown ? '↓ Baixo' : '↑ Cima',
      action: 'TOCA',
      detail: zoneShort,
    };
  });

  const leftText = activeChord
    ? `Segure o acorde ${activeChord.symbol} inteiro (${activeChord.label}) pressionando perto do traste.`
    : 'Encoste de leve a mão esquerda nas cordas (som abafado) ou segure um acorde verde (ex.: Em).';

  const hasGhost = pattern.steps.some((s) => s.action === 'ghostD' || s.action === 'ghostU');
  const hasX = pattern.steps.some((s) => s.action === 'X');

  return {
    maoEsquerda: leftText,
    maoDireitaDirecao: `Palheta ou dedos soltos seguindo o pêndulo: ↓ Para baixo nos tempos fortes e ↑ Para cima nas voltas${hasGhost ? ' (nos fantasmas, passe no ar sem encostar)' : ''}${hasX ? ' (no ×, faça o TCHAC percussivo abafando)' : ''}.`,
    mapaDeTempos,
    comoSaberSeAcertou: hasX
      ? 'O braço não para nunca e o "TCHAC" soa seco e no tempo exato sem atrasar a volta.'
      : 'O braço segue constante como pêndulo — som uniforme e sem pausas engasgadas.',
    legendaLimpa: true,
  };
}

export function getWarmupPart1QuickGuide(
  regionLabel: string,
  startFret: number,
  patternId: StretchPatternId
): QuickGuideSpec {
  const f1 = startFret;
  const f2 = startFret + 1;
  const f3 = startFret + 2;
  const f4 = startFret + 3;

  const mapaDeTempos: QuickGuideStep[] =
    patternId === '1-2-3'
      ? [
          { beat: 'T1', direction: '↓ Baixo', action: 'DEDO', detail: `d1 · casa ${f1}` },
          { beat: 'T2', direction: '↓ Baixo', action: 'DEDO', detail: `d2 · casa ${f2}` },
          { beat: 'T3', direction: '↓ Baixo', action: 'DEDO', detail: `d3 · casa ${f3}` },
          { beat: 'T4', direction: '↓ Baixo', action: 'DEDO', detail: `d2 · casa ${f2}` },
        ]
      : patternId === '2-3-4'
        ? [
            { beat: 'T1', direction: '↓ Baixo', action: 'DEDO', detail: `d2 · casa ${f1}` },
            { beat: 'T2', direction: '↓ Baixo', action: 'DEDO', detail: `d3 · casa ${f2}` },
            { beat: 'T3', direction: '↓ Baixo', action: 'DEDO', detail: `d4 · casa ${f3}` },
            { beat: 'T4', direction: '↓ Baixo', action: 'DEDO', detail: `d3 · casa ${f2}` },
          ]
        : [
            { beat: 'T1 (ida)', direction: '↓ Baixo', action: 'DEDO', detail: `d1 · casa ${f1}` },
            { beat: 'T2 (ida)', direction: '↓ Baixo', action: 'DEDO', detail: `d2 · casa ${f2}` },
            { beat: 'T3 (ida)', direction: '↓ Baixo', action: 'DEDO', detail: `d3 · casa ${f3}` },
            { beat: 'T4 (ida)', direction: '↓ Baixo', action: 'DEDO', detail: `d4 · casa ${f4}` },
            { beat: 'T1 (volta)', direction: '↓ Baixo', action: 'DEDO', detail: `d4 · casa ${f4}` },
            { beat: 'T2 (volta)', direction: '↓ Baixo', action: 'DEDO', detail: `d3 · casa ${f3}` },
            { beat: 'T3 (volta)', direction: '↓ Baixo', action: 'DEDO', detail: `d2 · casa ${f2}` },
            { beat: 'T4 (volta)', direction: '↓ Baixo', action: 'DEDO', detail: `d1 · casa ${f1}` },
          ];

  return {
    maoEsquerda: `3ª corda (Sol — contando de baixo para cima), casas ${regionLabel}. Aperte UM dedo por vez bem perto do traste, sem tensão no polegar.`,
    maoDireitaDirecao: 'Polegar direito (ou palheta) SEMPRE ↓ Para baixo na 3ª corda (Sol), 1 nota por clique do metrônomo.',
    mapaDeTempos,
    comoSaberSeAcertou: '1 nota limpa por clique na 3ª corda, sem trastejar e sem cortar o som antes do próximo tempo.',
    legendaLimpa: true,
  };
}

export function getWarmupPart2QuickGuide(mode: 'downs' | 'full'): QuickGuideSpec {
  const mapaDeTempos: QuickGuideStep[] =
    mode === 'downs'
      ? [
          { beat: 'T1', direction: '↓ Baixo', action: 'ABAFADO', detail: 'todas' },
          { beat: 'e', direction: '↑ Cima', action: 'NO AR', detail: 'prepara' },
          { beat: 'T2', direction: '↓ Baixo', action: 'ABAFADO', detail: 'todas' },
          { beat: 'e', direction: '↑ Cima', action: 'NO AR', detail: 'prepara' },
          { beat: 'T3', direction: '↓ Baixo', action: 'ABAFADO', detail: 'todas' },
          { beat: 'e', direction: '↑ Cima', action: 'NO AR', detail: 'prepara' },
          { beat: 'T4', direction: '↓ Baixo', action: 'ABAFADO', detail: 'todas' },
          { beat: 'e', direction: '↑ Cima', action: 'NO AR', detail: 'prepara' },
        ]
      : [
          { beat: 'T1', direction: '↓ Baixo', action: 'ABAFADO', detail: 'todas' },
          { beat: 'e', direction: '↑ Cima', action: 'ABAFADO', detail: 'todas' },
          { beat: 'T2', direction: '↓ Baixo', action: 'ABAFADO', detail: 'todas' },
          { beat: 'e', direction: '↑ Cima', action: 'ABAFADO', detail: 'todas' },
          { beat: 'T3', direction: '↓ Baixo', action: 'ABAFADO', detail: 'todas' },
          { beat: 'e', direction: '↑ Cima', action: 'ABAFADO', detail: 'todas' },
          { beat: 'T4', direction: '↓ Baixo', action: 'ABAFADO', detail: 'todas' },
          { beat: 'e', direction: '↑ Cima', action: 'ABAFADO', detail: 'todas' },
        ];

  return {
    maoEsquerda: 'Só encoste de leve a mão esquerda sobre todas as cordas SEM apertar (abafando para som percussivo).',
    maoDireitaDirecao:
      mode === 'downs'
        ? '↓ Para baixo nos cliques 1–2–3–4 (tocando abafado) e ↑ Para cima no ar nos "e" para voltar.'
        : 'Vai-e-vem contínuo: ↓ Para baixo nos cliques 1–2–3–4 e ↑ Para cima nos "e" — todos abafados.',
    mapaDeTempos,
    comoSaberSeAcertou: 'Som seco e parelho "chuc-chuc" colado no clique, com o punho totalmente solto.',
    legendaLimpa: true,
  };
}

export function getBlock2SrsQuickGuide(
  chordA?: ChordVoicing | null,
  chordB?: ChordVoicing | null,
  pattern?: RightHandPattern
): QuickGuideSpec {
  const symA = chordA?.symbol ?? 'Em';
  const symB = chordB?.symbol ?? 'D';
  if (pattern && pattern.kind === 'fingerpick') {
    const base = buildPatternQuickGuide(pattern, chordA);
    return {
      ...base,
      maoEsquerda: `Alterne ${symA} (1º compasso) → ${symB} (2º compasso) segurando o acorde inteiro.`,
    };
  }
  const isDown1 = pattern?.id === 'srs_down1' || pattern?.id === 'vault_down1';
  if (isDown1) {
    return {
      maoEsquerda: `Segure ${symA} no Compasso 1 e troque para ${symB} no Compasso 2 (use os tempos 2–4 para preparar os dedos).`,
      maoDireitaDirecao: '↓ Para baixo 1 vez no Tempo 1 de cada compasso; descanse/troque nos tempos 2, 3 e 4.',
      mapaDeTempos: [
        { beat: 'T1', direction: '↓ Baixo', action: 'TOCA', detail: symA },
        { beat: 'T2', direction: '↓ No ar', action: 'NO AR', detail: 'deixe soar' },
        { beat: 'T3', direction: '↓ No ar', action: 'NO AR', detail: 'solte leve' },
        { beat: 'T4', direction: '↓ No ar', action: 'NO AR', detail: `monte ${symB}` },
      ],
      comoSaberSeAcertou: `O Tempo 1 de ${symA} e de ${symB} entra exatamente junto com o clique forte do metrônomo.`,
      legendaLimpa: true,
    };
  }
  return {
    maoEsquerda: `Segure ${symA} inteiro no Compasso 1 (4 tempos) e troque para ${symB} inteiro no Compasso 2 (4 tempos).`,
    maoDireitaDirecao: '↓ Para baixo 1 vez em cada clique do metrônomo (4 descidas constantes por acorde).',
    mapaDeTempos: [
      { beat: 'T1 (forte)', direction: '↓ Baixo', action: 'TOCA', detail: `${symA} / ${symB}` },
      { beat: 'T2', direction: '↓ Baixo', action: 'TOCA', detail: 'segure' },
      { beat: 'T3', direction: '↓ Baixo', action: 'TOCA', detail: 'segure' },
      { beat: 'T4', direction: '↓ Baixo', action: 'TOCA', detail: 'prepare troca' },
    ],
    comoSaberSeAcertou: `Todas as cordas válidas de ${symA} e ${symB} soam limpas sem pausa entre o Tempo 4 e o Tempo 1.`,
    legendaLimpa: true,
  };
}

export function getBlock5VaultQuickGuide(
  chordA?: ChordVoicing | null,
  chordB?: ChordVoicing | null,
  pairLabel?: string,
  strokeMode: 'down1' | 'down4' = 'down1'
): QuickGuideSpec {
  const symA = chordA?.symbol ?? 'C';
  const symB = chordB?.symbol ?? 'G';
  const isBarre = Boolean(chordA?.barre || chordB?.barre);
  const maoEsquerda = isBarre
    ? `Alterne ${symA} ↔ ${symB} (${pairLabel ?? ''}): alivie 100% nos tempos de preparo, posicione a pestana com a quina lateral do indicador e evite "bico de pato".`
    : `Alterne ${symA} ↔ ${symB} segurando o bloco inteiro (use Aterrissagem Fantasma: todos os dedos juntos no ar antes de pousar no próximo Tempo 1).`;

  if (strokeMode === 'down4') {
    return {
      maoEsquerda,
      maoDireitaDirecao:
        '4 descidas (1–2–3–4): faça exatamente uma batida limpa para baixo (↓) em cada tempo do compasso (1, 2, 3 e 4), alternando o acorde a cada compasso.',
      mapaDeTempos: [
        { beat: 'T1', direction: '↓ Baixo', action: 'TOCA', detail: `${symA}/${symB} forte` },
        { beat: 'T2', direction: '↓ Baixo', action: 'TOCA', detail: 'constante' },
        { beat: 'T3', direction: '↓ Baixo', action: 'TOCA', detail: 'constante' },
        { beat: 'T4', direction: '↓ Baixo', action: 'TOCA', detail: 'fecha e troca' },
      ],
      comoSaberSeAcertou: `Todas as 4 descidas (1–2–3–4) soam cheias e constantes em ${symA} e ${symB}, sem atrasar a virada para o Tempo 1.`,
      legendaLimpa: true,
    };
  }

  return {
    maoEsquerda,
    maoDireitaDirecao:
      '1 descida no tempo 1: dê exatamente uma batida limpa para baixo (↓) apenas no Tempo 1 e use os tempos 2, 3 e 4 para aliviar e preparar a troca.',
    mapaDeTempos: [
      { beat: 'T1', direction: '↓ Baixo', action: 'TOCA', detail: `só no T1 (${symA}/${symB})` },
      { beat: 'T2', direction: '↑ Cima', action: 'NO AR', detail: 'prepara troca' },
      { beat: 'T3', direction: '↓ Baixo', action: 'NO AR', detail: 'prepara troca' },
      { beat: 'T4', direction: '↑ Cima', action: 'NO AR', detail: 'alinha dedos' },
    ],
    comoSaberSeAcertou: `Somente o Tempo 1 soa inteiro e limpo; os tempos 2–3–4 ficam no ar para ${symA} e ${symB} chegarem sem trastejar.`,
    legendaLimpa: true,
  };
}

/**
 * Returns the mandatory QuickGuideSpec for all practical lessons (V01–V16)
 * AND all rhythmic T/P lessons (T02, T03, T06, T11, T13, P01, P02, P06).
 */
export function getLessonQuickGuide(lesson: Lesson6Block): QuickGuideSpec | null {
  const isPractical =
    lesson.track === 'V' ||
    lesson.visualKind === 'strum' ||
    lesson.visualKind === 'fingerpick' ||
    lesson.visualKind === 'stretch';

  const isRhythmicTheoryOrEar =
    ['T02', 'T03', 'T06', 'T11', 'T13', 'P01', 'P02', 'P06'].includes(lesson.code);

  if (!isPractical && !isRhythmicTheoryOrEar) return null;

  const firstChord = lesson.chordIds[0] ? getChordById(lesson.chordIds[0]) : undefined;

  // Special case: V01 open strings tuning/posture
  if (lesson.code === 'V01') {
    return {
      maoEsquerda: 'Mão esquerda relaxada fora das cordas (cordas soltas E–A–D–G–B–e) ou apenas apoiada sem apertar.',
      maoDireitaDirecao: 'Polegar P ↓ para baixo nos bordões (6ª–4ª) e i/m/a ↑ para cima nas primas (3ª–1ª).',
      mapaDeTempos: [
        { beat: 'T1', direction: 'P ↓ Baixo', action: 'TOCA', detail: '6ª E / 5ª A' },
        { beat: 'T2', direction: 'P ↓ Baixo', action: 'TOCA', detail: '4ª D' },
        { beat: 'T3', direction: 'i ↑ Cima', action: 'TOCA', detail: '3ª G' },
        { beat: 'T4', direction: 'm/a ↑ Cima', action: 'TOCA', detail: '2ª B / 1ª e' },
      ],
      comoSaberSeAcertou: 'As 6 cordas soam afinadas, sem esbarrar nas vizinhas e com ombros relaxados.',
      legendaLimpa: true,
    };
  }

  // Tap Rhythm cells (T06, T11, T13, P06)
  const cell = lesson.patternId ? TAP_RHYTHM_CELLS.find((c) => c.id === lesson.patternId) : undefined;
  if (cell) {
    const mapaDeTempos: QuickGuideStep[] = cell.visualSlots.map((slot, idx) => {
      const isDown = idx % 2 === 0;
      return {
        beat: slot.label,
        direction: isDown ? '↓ Baixo' : '↑ Cima',
        action: slot.active ? 'TOCA' : 'NO AR',
        detail: slot.active ? 'bata no pulso' : 'silêncio',
      };
    });
    return {
      maoEsquerda: 'Encoste de leve nas cordas (ou bata palma/mesa) para focar 100% na subdivisão exata.',
      maoDireitaDirecao: '↓ Para baixo nos tempos principais e ↑ Para cima nos contratempos (mantendo o pêndulo).',
      mapaDeTempos,
      comoSaberSeAcertou: `Cada golpe cai exatamente no slot ativo da célula "${cell.name}" sem adiantar nem atrasar.`,
      legendaLimpa: true,
    };
  }

  // Matched RightHandPattern (covers all V02..V16 + T03, P02, etc.)
  const pat = lesson.patternId ? getPatternById(lesson.patternId) : undefined;
  if (pat) {
    return buildPatternQuickGuide(pat, firstChord);
  }

  // Fallback for any other rhythmic T/P lesson (never returns null for mandatory IDs!)
  return {
    maoEsquerda: firstChord
      ? `Segure ${firstChord.symbol} inteiro ou abafe levemente as cordas para ouvir o pulso.`
      : 'Abafe levemente as cordas (ou bata palma) acompanhando o metrônomo.',
    maoDireitaDirecao: '↓ Para baixo nos tempos 1–2–3–4 e ↑ Para cima nos retornos "e".',
    mapaDeTempos: [
      { beat: 'T1', direction: '↓ Baixo', action: 'TOCA', detail: 'tempo forte' },
      { beat: 'T2', direction: '↓ Baixo', action: 'TOCA', detail: 'constante' },
      { beat: 'T3', direction: '↓ Baixo', action: 'TOCA', detail: 'tempo meio' },
      { beat: 'T4', direction: '↓ Baixo', action: 'TOCA', detail: 'fecha' },
    ],
    comoSaberSeAcertou: 'Pulso firme e uniforme alinhado exatamente ao clique do metrônomo.',
    legendaLimpa: true,
  };
}
