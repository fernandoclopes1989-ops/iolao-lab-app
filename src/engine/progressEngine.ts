import {
  AchievementBadge,
  AchievementId,
  BpmEvaluation,
  BpmProgressEntry,
  EarCategoryId,
  EarCategoryStats,
  LadderStep,
  Lesson6Block,
  LessonProgressRecord,
  LessonRating,
  PracticeLens,
  SessionBlock,
  SessionPlan,
  StorageState,
  StretchPatternId,
  SymptomTag,
  TrackedItemProgress,
  TrafficLight,
} from '../types/domain';
import {
  addDaysLocal,
  diffDaysLocal,
  generateChordPermutations,
  getLocalDateString,
  getWeekKey,
} from '../data/musicTheory';
import { getPatternById } from '../data/patterns';
import { CURRICULUM_LESSONS } from '../data/curriculum';

export const SRS_INTERVALS = [0, 1, 3, 7, 14] as const;

export const SYMPTOM_LABELS: Record<SymptomTag, string> = {
  limpo: 'Limpo',
  abafou: 'Abafou corda',
  abertura: 'Abertura apertada',
  escadinha: 'Montagem em escadinha',
  pestana: 'Pestana falhou',
  perdi_pendulo: 'Perdi o pêndulo',
  travou_troca: 'Mão travou na troca',
  tchac_sujo: 'TCHAC sujo',
};

const EMPTY_SYMPTOMS: Record<SymptomTag, number> = {
  limpo: 0,
  abafou: 0,
  abertura: 0,
  escadinha: 0,
  pestana: 0,
  perdi_pendulo: 0,
  travou_troca: 0,
  tchac_sujo: 0,
};

export const XP_LEVELS = [
  { level: 1, minXp: 0, title: 'Semente Sonora' },
  { level: 2, minXp: 120, title: 'Pulso Firme' },
  { level: 3, minXp: 300, title: 'Mão Livre' },
  { level: 4, minXp: 560, title: 'Domador de Tríades' },
  { level: 5, minXp: 900, title: 'Pestana Consciente' },
  { level: 6, minXp: 1320, title: 'Arquiteto de Tétrades' },
  { level: 7, minXp: 1840, title: 'Ouvido Analítico' },
  { level: 8, minXp: 2450, title: 'Groove Brasileiro' },
  { level: 9, minXp: 3180, title: 'Mestre do Nível I' },
  { level: 10, minXp: 4000, title: 'Ponte Nível II' },
] as const;

export function getXpLevelInfo(xp: number): {
  level: number;
  title: string;
  currentXp: number;
  levelMinXp: number;
  nextLevelXp: number | null;
  progressPct: number;
} {
  const safeXp = Math.max(0, Math.round(xp));
  let current: (typeof XP_LEVELS)[number] = XP_LEVELS[0];
  let next: (typeof XP_LEVELS)[number] | null = null;
  for (let i = 0; i < XP_LEVELS.length; i++) {
    if (safeXp >= XP_LEVELS[i].minXp) {
      current = XP_LEVELS[i];
      next = XP_LEVELS[i + 1] ?? null;
    }
  }
  const progressPct = next
    ? Math.min(100, Math.round(((safeXp - current.minXp) / Math.max(1, next.minXp - current.minXp)) * 100))
    : 100;
  return {
    level: current.level,
    title: current.title,
    currentXp: safeXp,
    levelMinXp: current.minXp,
    nextLevelXp: next?.minXp ?? null,
    progressPct,
  };
}

export const ACHIEVEMENT_DEFS: AchievementBadge[] = [
  {
    id: 'pulso_de_aco',
    title: 'Pulso de Aço',
    description: 'Alcance ≥ 80% de precisão no Tap Rhythm ou conclua 5 sessões.',
    xpBonus: 80,
  },
  {
    id: 'dedilhado_x_limpo',
    title: 'Dedilhado X Limpo',
    description: 'Conclua a aula de P-i-m-a em "X" com 2 ou 3 estrelas.',
    xpBonus: 60,
  },
  {
    id: 'domador_de_triades',
    title: 'Domador de Tríades',
    description: 'Conclua a aula de Tríades M/m/dim/aug com ≥ 2 estrelas.',
    xpBonus: 70,
  },
  {
    id: 'zero_erro_x7m',
    title: 'Zero Erro em X7M',
    description: 'Conclua a aula de Tétrades & Ponte X7M ↔ Xm7(b5) com ≥ 2 estrelas.',
    xpBonus: 90,
  },
  {
    id: 'pestana_sem_bico',
    title: 'Pestana sem Bico',
    description: 'Leve C ↔ F ou F#m ↔ Bm para Verde ou conclua a aula de Pestana com 3 estrelas.',
    xpBonus: 100,
  },
  {
    id: 'ouvido_de_ouro',
    title: 'Ouvido de Ouro',
    description: 'Acerte ≥ 15 exercícios de percepção com taxa ≥ 75%.',
    xpBonus: 100,
  },
  {
    id: 'aprovado_harmonia_1',
    title: 'Aprovado na Harmonia I',
    description: 'Faça ≥ 70/100 na Prova Oficial de Harmonia I.',
    xpBonus: 150,
  },
  {
    id: 'aprovado_percepcao_1',
    title: 'Aprovado na Percepção I',
    description: 'Faça ≥ 70/100 (7,0/10) na Prova Oficial de Percepção I.',
    xpBonus: 150,
  },
];

function makeItem(
  partial: Partial<TrackedItemProgress> & {
    id: string;
    label: string;
    category: TrackedItemProgress['category'];
    phase: 1 | 2 | 3 | 4 | 5;
  },
  today: string
): TrackedItemProgress {
  return {
    status: 'red',
    cleanDayDates: [],
    consecutiveCleanToday: 0,
    consecutiveFailsSession: 0,
    stuckBpmDays: 0,
    lastBpmRecord: partial.currentBpm ?? 60,
    lastBpmChangeDate: today,
    currentBpm: 60,
    targetBpm: 92,
    srsIntervalDays: 0,
    nextReviewDate: today,
    symptomCounts: { ...EMPTY_SYMPTOMS },
    ladderStep: 1,
    packagingMode: 'standard',
    ...partial,
  };
}

function makeEarStat(id: EarCategoryId, label: string, today: string): EarCategoryStats {
  return {
    id,
    label,
    attempts: 0,
    correct: 0,
    confusedWith: {},
    srsIntervalDays: 0,
    nextReviewDate: today,
  };
}

/** Tailored initial state for a returning guitarist reaching barre chords. */
export function createInitialState(today: string = getLocalDateString()): StorageState {
  const items: Record<string, TrackedItemProgress> = {
    pair_c_g: makeItem(
      {
        id: 'pair_c_g',
        label: 'C ↔ G',
        category: 'pair',
        phase: 1,
        chordIds: ['C', 'G'],
        status: 'red',
        ladderStep: 2,
        currentBpm: 64,
        targetBpm: 96,
        packagingMode: 'ghost_landing',
        notes: 'Foco: abertura diagonal e evitar escadinha no C (use Aterrissagem Fantasma).',
      },
      today
    ),
    pair_c_f: makeItem(
      {
        id: 'pair_c_f',
        label: 'C ↔ F',
        category: 'pair',
        phase: 2,
        chordIds: ['C', 'F'],
        status: 'red',
        ladderStep: 1,
        currentBpm: 52,
        targetBpm: 84,
        notes: 'Aberto ↔ pestana 6ª corda (casa 1). Use quina óssea lateral ("bico de pato").',
      },
      today
    ),
    pair_a_bm: makeItem(
      {
        id: 'pair_a_bm',
        label: 'A ↔ Bm',
        category: 'pair',
        phase: 2,
        chordIds: ['A', 'Bm'],
        status: 'red',
        ladderStep: 1,
        currentBpm: 54,
        targetBpm: 86,
        notes: 'Aberto ↔ pestana 5ª corda (casa 2).',
      },
      today
    ),
    pair_fsharpm_bm: makeItem(
      {
        id: 'pair_fsharpm_bm',
        label: 'F#m ↔ Bm',
        category: 'pair',
        phase: 2,
        chordIds: ['Fsharp_m', 'Bm'],
        status: 'red',
        ladderStep: 1,
        currentBpm: 50,
        targetBpm: 82,
        notes: 'Pestana 6ª ↔ 5ª na MESMA casa (casa 2) — degrau antes de F ↔ Bb.',
      },
      today
    ),
    pair_f_bb: makeItem(
      {
        id: 'pair_f_bb',
        label: 'F ↔ Bb',
        category: 'pair',
        phase: 3,
        chordIds: ['F', 'Bb'],
        status: 'red',
        locked: true,
        unlockRequirementId: 'pair_fsharpm_bm',
        ladderStep: 1,
        currentBpm: 48,
        targetBpm: 80,
        notes: 'Bloqueado até F#m ↔ Bm virar Verde (3 dias diferentes após o sono).',
      },
      today
    ),
    chord_em: makeItem(
      {
        id: 'chord_em',
        label: 'Acorde Em (Mi menor)',
        category: 'chord',
        phase: 1,
        chordIds: ['Em'],
        status: 'green',
        cleanDayDates: [addDaysLocal(today, -12), addDaysLocal(today, -8), addDaysLocal(today, -4)],
        srsIntervalDays: 3,
        nextReviewDate: addDaysLocal(today, 1),
        currentBpm: 84,
        targetBpm: 100,
        ladderStep: 3,
      },
      today
    ),
    chord_am: makeItem(
      {
        id: 'chord_am',
        label: 'Acorde Am (Lá menor)',
        category: 'chord',
        phase: 1,
        chordIds: ['Am'],
        status: 'green',
        cleanDayDates: [addDaysLocal(today, -14), addDaysLocal(today, -10), addDaysLocal(today, -5)],
        srsIntervalDays: 3,
        nextReviewDate: addDaysLocal(today, 2),
        currentBpm: 84,
        targetBpm: 100,
        ladderStep: 3,
      },
      today
    ),
    chord_a: makeItem(
      {
        id: 'chord_a',
        label: 'Acorde A (Lá maior)',
        category: 'chord',
        phase: 1,
        chordIds: ['A'],
        status: 'green',
        cleanDayDates: [addDaysLocal(today, -15), addDaysLocal(today, -9), addDaysLocal(today, -4)],
        srsIntervalDays: 7,
        nextReviewDate: addDaysLocal(today, 3),
        currentBpm: 86,
        targetBpm: 104,
        ladderStep: 3,
      },
      today
    ),
    chord_d: makeItem(
      {
        id: 'chord_d',
        label: 'Acorde D (Ré maior)',
        category: 'chord',
        phase: 1,
        chordIds: ['D'],
        status: 'green',
        cleanDayDates: [addDaysLocal(today, -16), addDaysLocal(today, -11), addDaysLocal(today, -6)],
        srsIntervalDays: 3,
        nextReviewDate: addDaysLocal(today, 1),
        currentBpm: 82,
        targetBpm: 100,
        ladderStep: 3,
      },
      today
    ),
    chord_e: makeItem(
      {
        id: 'chord_e',
        label: 'Acorde E (Mi maior)',
        category: 'chord',
        phase: 1,
        chordIds: ['E'],
        status: 'green',
        cleanDayDates: [addDaysLocal(today, -18), addDaysLocal(today, -10), addDaysLocal(today, -3)],
        srsIntervalDays: 7,
        nextReviewDate: addDaysLocal(today, 4),
        currentBpm: 86,
        targetBpm: 104,
        ladderStep: 3,
      },
      today
    ),
    strum_balada_basica: makeItem(
      {
        id: 'strum_balada_basica',
        label: 'Balada Básica',
        category: 'strum',
        phase: 1,
        status: 'yellow',
        cleanDayDates: [addDaysLocal(today, -2)],
        currentBpm: 72,
        targetBpm: 92,
      },
      today
    ),
    strum_pop_basica: makeItem(
      {
        id: 'strum_pop_basica',
        label: 'POP Básica',
        category: 'strum',
        phase: 1,
        status: 'yellow',
        cleanDayDates: [addDaysLocal(today, -1)],
        currentBpm: 78,
        targetBpm: 98,
      },
      today
    ),
    pick_pima_solto: makeItem(
      {
        id: 'pick_pima_solto',
        label: 'P-i-m-a Solto',
        category: 'fingerpick',
        phase: 1,
        status: 'yellow',
        cleanDayDates: [addDaysLocal(today, -1)],
        currentBpm: 60,
        targetBpm: 80,
      },
      today
    ),
    pick_direto: makeItem(
      {
        id: 'pick_direto',
        label: 'Dedilhado Direto (P-1-2-3)',
        category: 'fingerpick',
        phase: 2,
        status: 'red',
        currentBpm: 62,
        targetBpm: 84,
      },
      today
    ),
    strum_pop_tchac: makeItem(
      {
        id: 'strum_pop_tchac',
        label: 'POP «TCHAC»',
        category: 'strum',
        phase: 2,
        status: 'red',
        currentBpm: 72,
        targetBpm: 92,
      },
      today
    ),
  };

  return {
    schemaVersion: 2,
    lastUpdated: new Date().toISOString(),
    currentPhase: 1,
    rotationDayIndex: 0,
    missionMinutes: 25,
    items,
    lessons: {},
    earStats: {
      feel: makeEarStat('feel', 'Straight vs. Swing', today),
      meter: makeEarStat('meter', 'Compassos (2/4, 3/4, 4/4, 6/8)', today),
      intervals: makeEarStat('intervals', 'Intervalos Ascendentes', today),
      triads: makeEarStat('triads', 'Tríades (M / m / dim)', today),
      tetrads: makeEarStat('tetrads', 'Tétrades (7, 7M, m7, ø, º)', today),
      dominant_target: makeEarStat('dominant_target', 'Alvo Dominante (9/13 vs. b9/b13)', today),
      progressions: makeEarStat('progressions', 'Progressões Curtas', today),
      cents: makeEarStat('cents', 'Afinação Fina (cents)', today),
    },
    permBpmRecords: {},
    oneMinChangeRecords: {},
    bpmProgress: {},
    stretchLadderFret: 7,
    stretchCleanStreak: 0,
    stretchPattern: '1-2-3',
    stretchSuggestion: null,
    customSongs: [],
    quizScores: {
      harmony1Best: null,
      ear1Best: null,
      harmony1Best100: null,
      ear1Best100: null,
    },
    harmonyExamHistory: [],
    earExamHistory: [],
    xp: 0,
    streak: {
      current: 0,
      best: 0,
      lastActiveDate: null,
      weeklyShieldAvailable: true,
      shieldResetWeekKey: getWeekKey(today),
      shieldUsedDate: null,
    },
    unlockedAchievements: {},
    tapRhythmBestAccuracy: null,
    intervalHunterCorrect: 0,
    intervalHunterAttempts: 0,
    labChallengeCorrect: 0,
    labChallengeAttempts: 0,
    history: [],
    settings: {
      masterVolume: 0.65,
      reverbMode: 'room',
      reverbMix: 0.16,
      metronomeEnabled: true,
      guitarGuideEnabled: true,
      bluetoothAlertDismissed: false,
      showIntervalColors: true,
      defaultFeel: 'straight',
      notationRegion: 'BR',
      defaultSpeed: 1,
      countInBars: 1,
      gChordStyle: 'pincer',
    },
  };
}

function nextSrsInterval(current: number): number {
  const idx = SRS_INTERVALS.indexOf(current as (typeof SRS_INTERVALS)[number]);
  if (idx === -1) return 1;
  return SRS_INTERVALS[Math.min(SRS_INTERVALS.length - 1, idx + 1)];
}

/** Updates daily Streak honoring 1 non-punitive Weekly Shield per week. */
export function touchStreak(state: StorageState, today: string = getLocalDateString()): StorageState {
  const weekKey = getWeekKey(today);
  const prev = state.streak ?? {
    current: 0,
    best: 0,
    lastActiveDate: null,
    weeklyShieldAvailable: true,
    shieldResetWeekKey: weekKey,
  };

  let shieldAvail = prev.shieldResetWeekKey === weekKey ? prev.weeklyShieldAvailable : true;
  let current = prev.current;
  let shieldUsedDate = prev.shieldUsedDate ?? null;

  if (prev.lastActiveDate === today) {
    return {
      ...state,
      streak: { ...prev, weeklyShieldAvailable: shieldAvail, shieldResetWeekKey: weekKey },
    };
  }

  if (!prev.lastActiveDate) {
    current = 1;
  } else {
    const gap = diffDaysLocal(prev.lastActiveDate, today);
    if (gap === 1) {
      current += 1;
    } else if (gap === 2 && shieldAvail) {
      // Weekly Shield absorbs 1 missed day automatically!
      shieldAvail = false;
      shieldUsedDate = today;
      current += 1;
    } else if (gap > 1) {
      current = 1;
    }
  }

  return {
    ...state,
    streak: {
      current,
      best: Math.max(prev.best, current),
      lastActiveDate: today,
      weeklyShieldAvailable: shieldAvail,
      shieldResetWeekKey: weekKey,
      shieldUsedDate,
    },
  };
}

/** Checks and unlocks real technical achievements, returning updated state + newly unlocked list. */
export function checkAndUnlockAchievements(
  state: StorageState,
  today: string = getLocalDateString()
): { state: StorageState; newlyUnlocked: AchievementBadge[] } {
  const unlocked = { ...state.unlockedAchievements };
  const newlyUnlocked: AchievementBadge[] = [];
  let bonusXp = 0;

  const grant = (id: AchievementId) => {
    if (unlocked[id]) return;
    const def = ACHIEVEMENT_DEFS.find((b) => b.id === id);
    if (!def) return;
    unlocked[id] = today;
    newlyUnlocked.push({ ...def, unlockedAt: today });
    bonusXp += def.xpBonus;
  };

  if ((state.tapRhythmBestAccuracy ?? 0) >= 80 || state.history.length >= 5) {
    grant('pulso_de_aco');
  }
  if ((state.lessons.V02?.stars ?? state.lessons.l1_postura_dedilhado_x?.stars ?? 0) >= 2) {
    grant('dedilhado_x_limpo');
  }
  if ((state.lessons.T12?.stars ?? state.lessons.l2_triades_menores_dim_aug?.stars ?? 0) >= 2) {
    grant('domador_de_triades');
  }
  if ((state.lessons.T14?.stars ?? state.lessons.V10?.stars ?? state.lessons.l3_tetrades_ponte_7m_m7b5?.stars ?? 0) >= 2) {
    grant('zero_erro_x7m');
  }
  if (
    state.items.pair_c_f?.status === 'green' ||
    state.items.pair_fsharpm_bm?.status === 'green' ||
    (state.lessons.V07?.stars ?? state.lessons.l2_pestana_bico_pato?.stars ?? 0) >= 3
  ) {
    grant('pestana_sem_bico');
  }
  const earTotals = Object.values(state.earStats).reduce(
    (acc, e) => ({ a: acc.a + e.attempts, c: acc.c + e.correct }),
    { a: 0, c: 0 }
  );
  if (earTotals.a >= 15 && earTotals.c / earTotals.a >= 0.75) {
    grant('ouvido_de_ouro');
  }
  if ((state.quizScores.harmony1Best100 ?? 0) >= 70) {
    grant('aprovado_harmonia_1');
  }
  if ((state.quizScores.ear1Best100 ?? 0) >= 70) {
    grant('aprovado_percepcao_1');
  }

  return {
    state: {
      ...state,
      unlockedAchievements: unlocked,
      xp: state.xp + bonusXp,
    },
    newlyUnlocked,
  };
}

/** Records a 6-block lesson outcome (Travando / ★ / ★★ / ★★★) with adaptive BPM & SRS 1→3→7→14d. */
export function recordLessonOutcome(
  state: StorageState,
  lessonId: string,
  rating: LessonRating,
  currentBpm: number,
  today: string = getLocalDateString()
): {
  state: StorageState;
  xpEarned: number;
  messagePt: string;
  nextBpm: number;
  newlyUnlocked: AchievementBadge[];
} {
  const lesson = CURRICULUM_LESSONS.find((l) => l.id === lessonId);
  const prev: LessonProgressRecord = state.lessons[lessonId] ?? {
    lessonId,
    stars: 0,
    bestCleanBpm: lesson?.patternBpm ?? currentBpm,
    ladderStep: 1,
    attempts: 0,
    cleanStreak: 0,
    stuckCount: 0,
    lastPracticedDate: today,
    srsIntervalDays: 0,
    nextReviewDate: today,
    completed: false,
  };

  let xpEarned = 15;
  let nextStars = prev.stars;
  let nextLadder: LadderStep = prev.ladderStep;
  let nextCleanStreak = prev.cleanStreak;
  let nextStuckCount = prev.stuckCount;
  let nextBpm = currentBpm;
  let nextSrs = prev.srsIntervalDays;
  let messagePt = '';

  if (rating === 'stuck') {
    xpEarned = 15;
    nextCleanStreak = 0;
    nextStuckCount += 1;
    nextSrs = 1;
    nextBpm = Math.max(40, currentBpm - 5);
    messagePt = `Enviado ao Cofre de Gargalos! Sugerimos reduzir para ${nextBpm} BPM e revisar no dia seguinte.`;
  } else {
    nextStars = Math.max(prev.stars, rating) as 1 | 2 | 3;
    nextCleanStreak += 1;
    nextSrs = nextSrsInterval(prev.srsIntervalDays);
    if (rating === 1) {
      xpEarned = 35;
      nextLadder = Math.min(4, Math.max(prev.ladderStep, 2)) as LadderStep;
      messagePt = `★ Boa! Consolidado lento. Próxima revisão em ${nextSrs} dia(s).`;
    } else if (rating === 2) {
      xpEarned = 60;
      nextLadder = Math.min(4, Math.max(prev.ladderStep, 3)) as LadderStep;
      if (nextCleanStreak >= 2) {
        nextBpm = Math.min(140, currentBpm + 4);
        messagePt = `★★ 2x limpo seguido! Auto-ramp para ${nextBpm} BPM e revisão em ${nextSrs} dias.`;
      } else {
        messagePt = `★★ Limpo no BPM alvo! Faça mais 1x limpo para subir +4 BPM automaticamente.`;
      }
    } else {
      xpEarned = 95;
      nextLadder = 4;
      nextBpm = Math.min(140, Math.max(currentBpm, lesson?.targetBpm ?? currentBpm) + 4);
      messagePt = `★★★ Dominado no aleatório! Próxima revisão em ${nextSrs} dias.`;
    }
  }

  const nextLessonRecord: LessonProgressRecord = {
    ...prev,
    stars: nextStars,
    bestCleanBpm: rating === 'stuck' ? prev.bestCleanBpm : Math.max(prev.bestCleanBpm, currentBpm),
    ladderStep: nextLadder,
    attempts: prev.attempts + 1,
    cleanStreak: nextCleanStreak,
    stuckCount: nextStuckCount,
    lastPracticedDate: today,
    srsIntervalDays: nextSrs,
    nextReviewDate: addDaysLocal(today, nextSrs),
    completed: nextStars >= 1,
  };

  let nextState: StorageState = {
    ...state,
    lastUpdated: new Date().toISOString(),
    xp: state.xp + xpEarned,
    lessons: {
      ...state.lessons,
      [lessonId]: nextLessonRecord,
    },
  };

  // Sync linked Bottleneck Vault item automatically
  if (lesson?.linkedItemId && nextState.items[lesson.linkedItemId]) {
    const outcome = recordPracticeFeedback(
      nextState,
      lesson.linkedItemId,
      rating === 'stuck' ? 'travou_troca' : 'limpo',
      { today, sessionBpm: currentBpm }
    );
    nextState = outcome.state;
  }

  nextState = touchStreak(nextState, today);
  const badgeRes = checkAndUnlockAchievements(nextState, today);

  return {
    state: badgeRes.state,
    xpEarned,
    messagePt,
    nextBpm,
    newlyUnlocked: badgeRes.newlyUnlocked,
  };
}

export function recordHarmonyExam(
  state: StorageState,
  score100: number,
  sectionScores: Record<string, { earned: number; max: number }>,
  today: string = getLocalDateString()
): { state: StorageState; newlyUnlocked: AchievementBadge[] } {
  const safe100 = Math.max(0, Math.min(100, Math.round(score100)));
  const passed = safe100 >= 70;
  const best100 = Math.max(state.quizScores.harmony1Best100 ?? 0, safe100);
  const best10 = Math.round((best100 / 10) * 10) / 10;

  let nextState: StorageState = {
    ...state,
    lastUpdated: new Date().toISOString(),
    xp: state.xp + (passed ? 140 : 45),
    quizScores: {
      ...state.quizScores,
      harmony1Best100: best100,
      harmony1Best: best10,
    },
    harmonyExamHistory: [
      { date: today, score100: safe100, passed, sectionScores },
      ...state.harmonyExamHistory,
    ].slice(0, 12),
  };
  nextState = touchStreak(nextState, today);
  return checkAndUnlockAchievements(nextState, today);
}

export function recordEarExam(
  state: StorageState,
  score10: number,
  sectionScores: Record<string, { earned: number; max: number }>,
  diagnosticMode = false,
  today: string = getLocalDateString()
): { state: StorageState; newlyUnlocked: AchievementBadge[] } {
  const safe10 = Math.max(0, Math.min(10, Math.round(score10 * 10) / 10));
  const safe100 = Math.round(safe10 * 10);
  const passed = safe100 >= 70;
  const best100 = Math.max(state.quizScores.ear1Best100 ?? 0, safe100);
  const best10 = Math.round((best100 / 10) * 10) / 10;

  let nextState: StorageState = {
    ...state,
    lastUpdated: new Date().toISOString(),
    xp: state.xp + (passed ? 140 : 45),
    quizScores: {
      ...state.quizScores,
      ear1Best100: best100,
      ear1Best: best10,
    },
    earExamHistory: [
      { date: today, score100: safe100, score10: safe10, passed, sectionScores, diagnosticMode },
      ...state.earExamHistory,
    ].slice(0, 12),
  };
  nextState = touchStreak(nextState, today);
  return checkAndUnlockAchievements(nextState, today);
}

const BPM_PAIR_KEY_MAP: Record<string, string> = {
  pair_c_g: 'C_G',
  pair_c_f: 'C_F',
  pair_a_bm: 'A_Bm',
  pair_fsharpm_bm: 'F#m_Bm',
  pair_f_bb: 'F_Bb',
};

/** Maps internal item ids (e.g. pair_c_g) to clean readable bpmProgress keys (e.g. C_G, T01). */
export function getBpmProgressKey(id: string): string {
  return BPM_PAIR_KEY_MAP[id] ?? id;
}

/** Calculates next suggested BPM: limpo (+4 <80, +2 >=80), quase (same), travou (-4, min 40). */
export function computeNextSuggestedBpm(currentBpm: number, evaluation: BpmEvaluation): number {
  const safe = Math.max(40, Math.min(180, Math.round(currentBpm)));
  if (evaluation === 'limpo') {
    const step = safe < 80 ? 4 : 2;
    return Math.min(180, safe + step);
  }
  if (evaluation === 'travou') {
    return Math.max(40, safe - 4);
  }
  return safe;
}

/**
 * Records BPM progression for an exercise or chord exchange, updating melhorBpmLimpo,
 * tentativas, and proximoBpmSugerido cleanly (safe when bpmProgress is empty/legacy).
 */
export function recordBpmEvaluation(
  state: StorageState,
  rawKey: string,
  practicedBpm: number,
  evaluation: BpmEvaluation,
  options?: { syncItemId?: string }
): { state: StorageState; entry: BpmProgressEntry; messagePt: string } {
  const key = getBpmProgressKey(rawKey);
  const safeBpm = Math.max(40, Math.min(180, Math.round(practicedBpm)));
  const prevMap = state.bpmProgress ?? {};
  const prev = prevMap[key] ?? prevMap[rawKey];
  const proximoBpmSugerido = computeNextSuggestedBpm(safeBpm, evaluation);
  const melhorBpmLimpo =
    evaluation === 'limpo'
      ? Math.max(prev?.melhorBpmLimpo ?? 0, safeBpm)
      : prev?.melhorBpmLimpo ?? null;

  const entry: BpmProgressEntry = {
    ultimoBpm: safeBpm,
    melhorBpmLimpo,
    ultimaAvaliacao: evaluation,
    tentativas: (prev?.tentativas ?? 0) + 1,
    proximoBpmSugerido,
  };

  let nextItems = state.items;
  if (options?.syncItemId && state.items[options.syncItemId]) {
    nextItems = {
      ...state.items,
      [options.syncItemId]: {
        ...state.items[options.syncItemId],
        currentBpm: proximoBpmSugerido,
        lastBpmRecord:
          evaluation === 'limpo'
            ? Math.max(state.items[options.syncItemId].lastBpmRecord, safeBpm)
            : state.items[options.syncItemId].lastBpmRecord,
      },
    };
  }

  const messagePt =
    evaluation === 'limpo'
      ? `Saiu limpo a ${safeBpm} BPM! Próxima meta sugerida: ${proximoBpmSugerido} BPM.`
      : evaluation === 'quase'
        ? `Quase lá a ${safeBpm} BPM — mantendo ${proximoBpmSugerido} BPM para consolidar.`
        : `Sem pressão: reduzimos para ${proximoBpmSugerido} BPM para limpar a execução.`;

  return {
    state: {
      ...state,
      lastUpdated: new Date().toISOString(),
      items: nextItems,
      bpmProgress: {
        ...prevMap,
        [key]: entry,
      },
    },
    entry,
    messagePt,
  };
}

export interface FeedbackOutcome {
  state: StorageState;
  updatedItem: TrackedItemProgress;
  messagePt: string;
  triggeredFatigueValve: boolean;
  triggeredOverloadValve: boolean;
  triggeredPlateauValve: boolean;
  unlockedItemLabels: string[];
  sleepDaysRemaining: number;
}

export function recordPracticeFeedback(
  state: StorageState,
  itemId: string,
  symptom: SymptomTag,
  options?: {
    today?: string;
    isComboMode?: boolean;
    sessionBpm?: number;
  }
): FeedbackOutcome {
  const today = options?.today ?? getLocalDateString();
  const prevItem = state.items?.[itemId];
  if (!prevItem) {
    const fallbackItem = makeItem(
      { id: itemId, label: itemId, category: 'pair', phase: 1, status: 'yellow', currentBpm: 60, targetBpm: 80 },
      today
    );
    return {
      state,
      updatedItem: fallbackItem,
      messagePt: 'Item não está ativo no Cofre — progresso mantido sem erros.',
      triggeredFatigueValve: false,
      triggeredOverloadValve: false,
      triggeredPlateauValve: false,
      unlockedItemLabels: [],
      sleepDaysRemaining: 0,
    };
  }

  const next: TrackedItemProgress = {
    ...prevItem,
    cleanDayDates: [...prevItem.cleanDayDates],
    symptomCounts: { ...prevItem.symptomCounts },
  };
  next.symptomCounts[symptom] = (next.symptomCounts[symptom] ?? 0) + 1;

  let messagePt = '';
  let triggeredFatigueValve = false;
  let triggeredOverloadValve = false;
  let triggeredPlateauValve = false;
  const unlockedItemLabels: string[] = [];

  if (options?.sessionBpm && options.sessionBpm > next.lastBpmRecord) {
    next.lastBpmRecord = options.sessionBpm;
    next.currentBpm = options.sessionBpm;
    next.lastBpmChangeDate = today;
    next.stuckBpmDays = 0;
  } else if (options?.sessionBpm && options.sessionBpm === next.currentBpm) {
    const daysStuck = diffDaysLocal(next.lastBpmChangeDate, today);
    if (daysStuck >= 3) next.stuckBpmDays = daysStuck;
  }

  if (symptom === 'limpo') {
    next.consecutiveFailsSession = 0;
    next.consecutiveCleanToday += 1;

    if (!next.cleanDayDates.includes(today)) {
      next.cleanDayDates.push(today);
    }
    const uniqueDays = new Set(next.cleanDayDates).size;

    if (next.status === 'red') {
      next.status = 'yellow';
      next.ladderStep = next.ladderStep === 1 ? 2 : 3;
      next.srsIntervalDays = 1;
      next.nextReviewDate = addDaysLocal(today, 1);
      messagePt =
        uniqueDays >= 3
          ? 'Promovido! Consolidado no Amarelo — siga para o próximo desafio.'
          : `Subiu para Amarelo! Falta consolidar em mais ${Math.max(0, 3 - uniqueDays)} dia(s) diferente(s) após o sono para virar Verde.`;
    } else if (next.status === 'yellow') {
      if (uniqueDays >= 3) {
        next.status = 'green';
        next.ladderStep = 3;
        next.srsIntervalDays = nextSrsInterval(next.srsIntervalDays);
        next.nextReviewDate = addDaysLocal(today, next.srsIntervalDays);
        messagePt = `Virou Verde! Consolidado após ${uniqueDays} dias diferentes de sono. Próxima revisão em ${next.srsIntervalDays} dia(s).`;
      } else {
        const rem = 3 - uniqueDays;
        next.srsIntervalDays = 1;
        next.nextReviewDate = addDaysLocal(today, 1);
        messagePt = `Ótimo hoje! Falta consolidar em mais ${rem} dia(s) diferente(s) após o sono para virar Verde.`;
      }
    } else {
      next.srsIntervalDays = nextSrsInterval(next.srsIntervalDays);
      next.nextReviewDate = addDaysLocal(today, next.srsIntervalDays);
      messagePt = `Revisão espaçada limpa! Próxima aparição em ${next.srsIntervalDays} dia(s).`;
    }
  } else {
    next.consecutiveCleanToday = 0;
    next.consecutiveFailsSession += 1;

    if ((symptom === 'pestana' || symptom === 'abertura') && next.consecutiveFailsSession >= 2) {
      triggeredFatigueValve = true;
      messagePt = 'Mão fadigada — forçar agora gera tensão. Desviando para Ouvido / Braço Interativo!';
    } else if (options?.isComboMode && next.consecutiveFailsSession >= 2) {
      triggeredOverloadValve = true;
      messagePt = 'Sobrecarga de duas mãos! Simplificamos a mão direita por 1 rodada mantendo o BPM.';
    }

    if (next.consecutiveFailsSession >= 2) {
      next.status = 'red';
      next.srsIntervalDays = 0;
      next.nextReviewDate = today;
      next.ladderStep = symptom === 'pestana' || symptom === 'abafou' ? 1 : 2;
      if (!messagePt) {
        messagePt = `Registrado "${SYMPTOM_LABELS[symptom]}" (2x). Retornou ao Vermelho com foco no degrau ${next.ladderStep}.`;
      }
    } else if (!messagePt) {
      if (next.status === 'green') {
        next.status = 'yellow';
        next.srsIntervalDays = 0;
        next.nextReviewDate = today;
      }
      messagePt = `Anotado: "${SYMPTOM_LABELS[symptom]}". Respire, solte a mão e tente mais lento.`;
    }
  }

  if (next.stuckBpmDays >= 3 && next.status !== 'green') {
    triggeredPlateauValve = true;
    const altModes: NonNullable<TrackedItemProgress['packagingMode']>[] = [
      'ghost_landing',
      'xray_pluck',
      'random_beat3',
    ];
    const currIdx = altModes.indexOf(next.packagingMode ?? 'standard');
    next.packagingMode = altModes[(currIdx + 1) % altModes.length];
  }

  const nextItems: Record<string, TrackedItemProgress> = {
    ...state.items,
    [itemId]: next,
  };

  if (next.status === 'green') {
    for (const candidate of Object.values(nextItems)) {
      if (candidate.locked && candidate.unlockRequirementId === next.id) {
        nextItems[candidate.id] = { ...candidate, locked: false };
        unlockedItemLabels.push(candidate.label);
      }
    }
  }

  const xpDelta = symptom === 'limpo' ? 25 : 8;
  let nextState: StorageState = {
    ...state,
    lastUpdated: new Date().toISOString(),
    xp: state.xp + xpDelta,
    items: nextItems,
  };
  nextState = touchStreak(nextState, today);

  return {
    state: nextState,
    updatedItem: next,
    messagePt,
    triggeredFatigueValve,
    triggeredOverloadValve,
    triggeredPlateauValve,
    unlockedItemLabels,
    sleepDaysRemaining: Math.max(0, 3 - new Set(next.cleanDayDates).size),
  };
}

export function recordEarAttempt(
  state: StorageState,
  category: EarCategoryId,
  isCorrect: boolean,
  confusedLabel?: string,
  today: string = getLocalDateString()
): StorageState {
  const prev = state.earStats[category];
  if (!prev) return state;
  const nextSrs = isCorrect ? nextSrsInterval(prev.srsIntervalDays) : 0;
  const nextConfused = { ...prev.confusedWith };
  if (!isCorrect && confusedLabel) {
    nextConfused[confusedLabel] = (nextConfused[confusedLabel] ?? 0) + 1;
  }

  const nextState: StorageState = {
    ...state,
    lastUpdated: new Date().toISOString(),
    xp: state.xp + (isCorrect ? 12 : 4),
    earStats: {
      ...state.earStats,
      [category]: {
        ...prev,
        attempts: prev.attempts + 1,
        correct: prev.correct + (isCorrect ? 1 : 0),
        confusedWith: nextConfused,
        srsIntervalDays: nextSrs,
        nextReviewDate: addDaysLocal(today, nextSrs),
      },
    },
  };
  return checkAndUnlockAchievements(nextState, today).state;
}

export interface KnownXNewResult {
  leftStatus: TrafficLight;
  recommendedLens: PracticeLens;
  allowNewRightHand: boolean;
  allowCombo: boolean;
  lockReasonPt: string | null;
}

const EASY_OPEN_GREEN_IDS = new Set(['Em', 'Am', 'A', 'D', 'E', 'Am7', 'E7', 'A7', 'Dm']);

export function getChordMasteryStatus(state: StorageState, chordId: string): TrafficLight {
  if (chordId === 'Em') return state.items.chord_em?.status ?? 'green';
  if (chordId === 'Am') return state.items.chord_am?.status ?? 'green';
  if (chordId === 'A') return state.items.chord_a?.status ?? 'green';
  if (chordId === 'D') return state.items.chord_d?.status ?? 'green';
  if (chordId === 'E') return state.items.chord_e?.status ?? 'green';

  const matchingPairs = Object.values(state.items).filter(
    (it) => it.category === 'pair' && !it.locked && it.chordIds?.includes(chordId)
  );
  if (matchingPairs.some((p) => p.status === 'red')) return 'red';
  if (matchingPairs.some((p) => p.status === 'yellow')) return 'yellow';
  if (EASY_OPEN_GREEN_IDS.has(chordId)) return 'green';
  return 'yellow';
}

export function getKnownXNewRecommendation(
  state: StorageState,
  chordIds: string[],
  pairId?: string
): KnownXNewResult {
  let worst: TrafficLight = 'green';
  if (pairId && state.items[pairId]) {
    worst = state.items[pairId].status;
  } else {
    for (const c of chordIds) {
      const s = getChordMasteryStatus(state, c);
      if (s === 'red') {
        worst = 'red';
        break;
      }
      if (s === 'yellow') worst = 'yellow';
    }
  }

  if (worst === 'red') {
    return {
      leftStatus: 'red',
      recommendedLens: 'xray',
      allowNewRightHand: false,
      allowCombo: false,
      lockReasonPt: 'Modo Known × New: acorde no Vermelho — foque 100% na limpeza da mão esquerda (Raio-X Lento).',
    };
  }
  if (worst === 'yellow') {
    return {
      leftStatus: 'yellow',
      recommendedLens: 'strum',
      allowNewRightHand: false,
      allowCombo: false,
      lockReasonPt: 'Modo Known × New: par no Amarelo — combine apenas com padrão já automático.',
    };
  }
  return {
    leftStatus: 'green',
    recommendedLens: 'fingerpick',
    allowNewRightHand: true,
    allowCombo: true,
    lockReasonPt: null,
  };
}

/** Picks the next recommended lesson from the 5-phase curriculum. */
export function getNextRecommendedLesson(state: StorageState) {
  const firstUnfinished = CURRICULUM_LESSONS.find(
    (l) => (state.lessons[l.id]?.stars ?? 0) === 0
  );
  if (firstUnfinished) return firstUnfinished;
  const lowestStars = [...CURRICULUM_LESSONS].sort(
    (a, b) => (state.lessons[a.id]?.stars ?? 0) - (state.lessons[b.id]?.stars ?? 0)
  )[0];
  return lowestStars ?? CURRICULUM_LESSONS[0];
}

/** Lists all due SRS lessons & items for today. */
export function getDueSrsQueue(state: StorageState, today: string = getLocalDateString()): Array<{
  kind: 'lesson' | 'item';
  id: string;
  label: string;
  intervalDays: number;
  overdueDays: number;
}> {
  const queue: Array<{
    kind: 'lesson' | 'item';
    id: string;
    label: string;
    intervalDays: number;
    overdueDays: number;
  }> = [];

  for (const [id, lp] of Object.entries(state.lessons)) {
    if (lp.nextReviewDate <= today) {
      const def = CURRICULUM_LESSONS.find((l) => l.id === id);
      if (def) {
        queue.push({
          kind: 'lesson',
          id,
          label: def.title,
          intervalDays: lp.srsIntervalDays,
          overdueDays: Math.max(0, diffDaysLocal(lp.nextReviewDate, today)),
        });
      }
    }
  }
  for (const item of Object.values(state.items)) {
    if (!item.locked && item.status === 'green' && item.nextReviewDate <= today) {
      queue.push({
        kind: 'item',
        id: item.id,
        label: item.label,
        intervalDays: item.srsIntervalDays,
        overdueDays: Math.max(0, diffDaysLocal(item.nextReviewDate, today)),
      });
    }
  }
  return queue.sort((a, b) => b.overdueDays - a.overdueDays);
}

/** Exact 5-Block Missão do Dia generator (15, 25, or 40 minutes). */
export function buildMissionPlan(
  state: StorageState,
  minutes: 15 | 25 | 40,
  today: string = getLocalDateString()
): SessionPlan {
  const split =
    minutes === 15
      ? [120, 120, 300, 180, 180] // 2 + 2 + 5 + 3 + 3 = 15m
      : minutes === 25
        ? [180, 240, 540, 240, 300] // 3 + 4 + 9 + 4 + 5 = 25m
        : [300, 360, 900, 360, 480]; // 5 + 6 + 15 + 6 + 8 = 40m

  const dueQueue = getDueSrsQueue(state, today);
  const dueTop = dueQueue[0];
  const nextLesson = getNextRecommendedLesson(state);
  const activePairs = Object.values(state.items)
    .filter((i) => i.category === 'pair' && !i.locked && i.status !== 'green')
    .sort((a, b) => (a.status === 'red' ? -1 : 1) - (b.status === 'red' ? -1 : 1));
  const vaultFocus = activePairs[0] ?? state.items.pair_c_g;

  const stretchRegion = getStretchRegion(state.stretchLadderFret);
  const conceptualTheory = isConceptualTheoryLesson(nextLesson);
  const theoryGoalText = nextLesson.quizOptions?.length
    ? `${nextLesson.mqmRef} · Mini-quiz (${nextLesson.quizOptions.length} alternativas)`
    : `${nextLesson.mqmRef} · Leitura + áudio comparativo`;

  const blocks: SessionBlock[] = [
    {
      id: `m${minutes}_warmup`,
      order: 1,
      title: 'Aquecimento Psicomotor',
      durationSec: split[0],
      kind: 'warmup',
      bucket: '70',
      patternId: 'strum_pendulo',
      description: `Abertura graduada (casas ${stretchRegion.label}) + Pêndulo reto`,
      instruction: 'Respire, solte os ombros e faça 1 min de abertura suave + 1 min de cordas abafadas em pêndulo.',
      requiresPhysical: true,
    },
    {
      id: `m${minutes}_srs`,
      order: 2,
      title: dueTop ? 'Revisão Espaçada Vencida' : 'Revisão Espaçada',
      durationSec: split[1],
      kind: 'srs',
      bucket: '10',
      itemId: dueTop?.kind === 'item' ? dueTop.id : undefined,
      lessonId: dueTop?.kind === 'lesson' ? dueTop.id : undefined,
      chordPair:
        dueTop?.kind === 'item' && state.items[dueTop.id]?.chordIds?.length
          ? state.items[dueTop.id].chordIds!.length >= 2
            ? [state.items[dueTop.id].chordIds![0], state.items[dueTop.id].chordIds![1]]
            : [state.items[dueTop.id].chordIds![0], state.items[dueTop.id].chordIds![0]]
          : ['Em', 'D'],
      patternId: 'strum_pendulo',
      description: dueTop
        ? `Revisar: ${dueTop.label} (curva 1→3→7→14d)`
        : 'Nenhuma revisão atrasada — aqueça alternando Em e D no compasso 4/4.',
      instruction: 'Use o metrônomo abaixo: 1 compasso (4 tempos) em cada acorde em andamento confortável.',
      requiresPhysical: true,
    },
    {
      id: `m${minutes}_lesson`,
      order: 3,
      title: `Aula Principal: ${nextLesson.title}`,
      durationSec: split[2],
      kind: 'lesson',
      bucket: '70',
      lessonId: nextLesson.id,
      patternId: conceptualTheory ? undefined : nextLesson.patternId,
      chordPair:
        nextLesson.chordIds.length >= 2
          ? [nextLesson.chordIds[0], nextLesson.chordIds[1]]
          : undefined,
      description: conceptualTheory
        ? theoryGoalText
        : `${nextLesson.mqmRef} · Meta ${nextLesson.targetBpm} BPM`,
      instruction: nextLesson.objective,
      requiresPhysical: !conceptualTheory,
    },
    {
      id: `m${minutes}_ear`,
      order: 4,
      title: 'Ouvido Rápido',
      durationSec: split[3],
      kind: 'ear',
      bucket: '20',
      description: 'Micro-treino com "Ouvir", "Comparar A vs. B" e 50%',
      instruction: 'Responda 4–6 comparações auditivas ou faça uma rodada rápida na Clave de Sol.',
      requiresPhysical: false,
    },
    {
      id: `m${minutes}_vault`,
      order: 5,
      title: vaultFocus ? `Cofre de Gargalos: ${vaultFocus.label}` : 'Cofre de Gargalos',
      durationSec: split[4],
      kind: 'vault',
      bucket: '70',
      itemId: vaultFocus?.id,
      chordPair:
        vaultFocus?.chordIds && vaultFocus.chordIds.length >= 2
          ? [vaultFocus.chordIds[0], vaultFocus.chordIds[1]]
          : vaultFocus?.chordIds?.length === 1
            ? [vaultFocus.chordIds[0], vaultFocus.chordIds[0]]
            : undefined,
      description: vaultFocus
        ? `${vaultFocus.currentBpm} BPM · Micro-ciclo 40s ativo / 20s descanso`
        : 'Cofre zerado — marque "Travando" em qualquer aula para adicionar aqui.',
      instruction:
        vaultFocus?.notes ??
        'Use este bloco para repetir lentamente o acorde ou transição que mais travou na aula.',
      requiresPhysical: true,
    },
  ];

  return {
    id: `mission_${minutes}_${today}`,
    mode: `${minutes}min`,
    createdDate: today,
    totalDurationSec: minutes * 60,
    blocks,
    srsPickedLabel: dueTop?.label,
    teaserLabel: nextLesson.title,
  };
}

/** Legacy 18min/4min session builder kept for full test & SessionRunner compatibility. */
export function buildSessionPlan(
  state: StorageState,
  mode: '18min' | '4min',
  today: string = getLocalDateString()
): SessionPlan {
  if (mode === '4min') {
    const plan = buildMissionPlan(state, 15, today);
    return {
      ...plan,
      id: `sess_4_${today}`,
      mode: '4min',
      totalDurationSec: 240,
      blocks: plan.blocks.slice(0, 3).map((b, idx) => ({
        ...b,
        order: idx + 1,
        durationSec: idx === 1 ? 120 : 60,
      })),
    };
  }
  const plan = buildMissionPlan(state, 25, today);
  return {
    ...plan,
    id: `sess_18_${today}`,
    mode: '18min',
    totalDurationSec: 1080,
    blocks: plan.blocks.map((b, i) => ({
      ...b,
      durationSec: [120, 180, 360, 180, 240][i] ?? 180,
    })),
  };
}

export function pickNextPermutatorOrder(
  chords: string[],
  previousOrderKey: string | null,
  randomFn: () => number = Math.random
): string[] {
  const all = generateChordPermutations(chords);
  if (all.length <= 1) return all[0] ?? chords;
  const candidates = previousOrderKey ? all.filter((seq) => seq.join('->') !== previousOrderKey) : all;
  const pool = candidates.length > 0 ? candidates : all;
  const idx = Math.floor(randomFn() * pool.length) % pool.length;
  return pool[idx];
}

export function pickNextRandomBeat3Chord(
  chords: string[],
  currentChord: string,
  failureWeights?: Record<string, number>,
  randomFn: () => number = Math.random
): string {
  const unique = [...new Set(chords)];
  if (unique.length <= 1) return unique[0] ?? currentChord;
  const pool = unique.filter((c) => c !== currentChord);
  if (pool.length === 1) return pool[0];

  const weights = pool.map((c) => 1 + (failureWeights?.[c] ?? 0));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  let r = randomFn() * totalWeight;
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

export function getTrafficLightSummary(state: StorageState): {
  red: number;
  yellow: number;
  green: number;
  locked: number;
} {
  const summary = { red: 0, yellow: 0, green: 0, locked: 0 };
  for (const item of Object.values(state.items)) {
    if (item.locked) {
      summary.locked += 1;
      continue;
    }
    summary[item.status] += 1;
  }
  return summary;
}

export function getPillarMastery(state: StorageState): Array<{
  id: string;
  label: string;
  percent: number;
  detail: string;
}> {
  const scoreItem = (it: TrackedItemProgress) =>
    it.status === 'green' ? 1 : it.status === 'yellow' ? 0.55 : 0.15;

  const leftItems = Object.values(state.items).filter(
    (i) => (i.category === 'pair' || i.category === 'chord' || i.category === 'agility') && !i.locked
  );
  const leftPct = leftItems.length
    ? Math.round((leftItems.reduce((s, i) => s + scoreItem(i), 0) / leftItems.length) * 100)
    : 0;

  const rightItems = Object.values(state.items).filter(
    (i) => i.category === 'strum' || i.category === 'fingerpick'
  );
  const rightPct = rightItems.length
    ? Math.round((rightItems.reduce((s, i) => s + scoreItem(i), 0) / rightItems.length) * 100)
    : 0;

  const earVals = Object.values(state.earStats);
  const totalEarAttempts = earVals.reduce((s, e) => s + e.attempts, 0);
  const totalEarCorrect = earVals.reduce((s, e) => s + e.correct, 0);
  const earPct =
    state.quizScores.ear1Best100 !== null
      ? state.quizScores.ear1Best100
      : totalEarAttempts > 0
        ? Math.round((totalEarCorrect / totalEarAttempts) * 100)
        : 0;

  const theoryPct =
    state.quizScores.harmony1Best100 !== null
      ? state.quizScores.harmony1Best100
      : state.intervalHunterAttempts > 0
        ? Math.round((state.intervalHunterCorrect / state.intervalHunterAttempts) * 100)
        : 0;

  const rhythmPct = state.tapRhythmBestAccuracy ?? 0;

  return [
    {
      id: 'left',
      label: 'Mão Esquerda (Acordes & Pestanas)',
      percent: leftPct,
      detail: `${leftItems.filter((i) => i.status === 'green').length}/${leftItems.length} Verdes`,
    },
    {
      id: 'right',
      label: 'Mão Direita (Batidas & Dedilhado)',
      percent: rightPct,
      detail: `${rightItems.filter((i) => i.status === 'green').length}/${rightItems.length} Verdes`,
    },
    {
      id: 'theory',
      label: 'Harmonia & Clave de Sol',
      percent: theoryPct,
      detail:
        state.quizScores.harmony1Best100 !== null
          ? `Prova Harmonia I: ${state.quizScores.harmony1Best100}/100`
          : `${state.intervalHunterCorrect}/${state.intervalHunterAttempts} intervalos`,
    },
    {
      id: 'ear',
      label: 'Ouvido & Percepção',
      percent: earPct,
      detail:
        state.quizScores.ear1Best100 !== null
          ? `Prova Percepção I: ${state.quizScores.ear1Best100}/100`
          : `${totalEarCorrect}/${totalEarAttempts} acertos`,
    },
    {
      id: 'rhythm',
      label: 'Pulso & Tap Rhythm',
      percent: rhythmPct,
      detail: state.tapRhythmBestAccuracy !== null ? `Melhor precisão: ${rhythmPct}%` : 'Faça 1 rodada',
    },
  ];
}

export interface PhaseGateInfo {
  phase: 1 | 2 | 3 | 4 | 5;
  title: string;
  goal: string;
  unlocked: boolean;
  progressText: string;
  progressPercent: number;
}

export function getPhaseGates(state: StorageState): PhaseGateInfo[] {
  const phaseLessons = (p: 1 | 2 | 3 | 4 | 5) => CURRICULUM_LESSONS.filter((l) => l.phase === p);
  const phasePct = (p: 1 | 2 | 3 | 4 | 5) => {
    const ls = phaseLessons(p);
    if (!ls.length) return 0;
    const stars = ls.reduce((s, l) => s + (state.lessons[l.id]?.stars ?? 0), 0);
    return Math.round((stars / (ls.length * 3)) * 100);
  };

  const labelOf = (status?: TrafficLight): string =>
    status === 'green' ? 'Verde' : status === 'yellow' ? 'Amarelo' : 'Vermelho';

  const cg = state.items.pair_c_g?.status;
  const cf = state.items.pair_c_f?.status;
  const fmbm = state.items.pair_fsharpm_bm?.status;
  const h1 = state.quizScores.harmony1Best100 ?? 0;
  const e1 = state.quizScores.ear1Best100 ?? 0;

  return [
    {
      phase: 1,
      title: 'Fase 1 — Base Limpa & Paralelismo',
      goal: 'A, D, E, G, C + P-i-m-a em "X" + Balada e POP reta',
      unlocked: true,
      progressText: `C ↔ G: ${labelOf(cg)} · ${phasePct(1)}% das aulas`,
      progressPercent: Math.max(phasePct(1), cg === 'green' ? 100 : cg === 'yellow' ? 50 : 0),
    },
    {
      phase: 2,
      title: 'Fase 2 — Menores, Pestanas & TCHAC',
      goal: 'Xm + pestana bico de pato (C ↔ F, F#m ↔ Bm) + POP TCHAC',
      unlocked: true, // Always browseable for returning guitarists, recommended after Phase 1!
      progressText: `C ↔ F: ${labelOf(cf)} · F#m ↔ Bm: ${labelOf(fmbm)}`,
      progressPercent: phasePct(2),
    },
    {
      phase: 3,
      title: 'Fase 3 — Tétrades, Reggae & Campo',
      goal: 'X7M ↔ Xm7(b5) + Vai e Vem + Reggae + 6/8 completo',
      unlocked: true,
      progressText: `Harmonia I: ${h1}/100 · ${phasePct(3)}% das aulas`,
      progressPercent: phasePct(3),
    },
    {
      phase: 4,
      title: 'Fase 4 — Bossa, Samba, Swing & Tensões',
      goal: 'Bossa Nova, Samba (semicolcheia 4), Swing ghost note e inversões',
      unlocked: true,
      progressText: `Tap Rhythm: ${state.tapRhythmBestAccuracy ?? 0}% · ${phasePct(4)}% das aulas`,
      progressPercent: phasePct(4),
    },
    {
      phase: 5,
      title: 'Fase 5 — Chord Melody & Provas Finais',
      goal: 'Ponte Nível II + Harmonia I ≥ 70 + Percepção I ≥ 70',
      unlocked: true,
      progressText: `Harmonia: ${h1}/100 · Percepção: ${e1}/100`,
      progressPercent: Math.round((phasePct(5) + Math.min(100, h1) + Math.min(100, e1)) / 3),
    },
  ];
}

/** Clears pre-populated Vault & Semáforo items while keeping XP, streak, lessons and exam scores intact. */
export function clearPrepopulatedVault(state: StorageState): StorageState {
  return {
    ...state,
    lastUpdated: new Date().toISOString(),
    items: {},
  };
}

/** Restores the default returning-guitarist starter items without erasing lessons, XP or exams. */
export function restoreStarterVault(state: StorageState, today: string = getLocalDateString()): StorageState {
  return {
    ...state,
    lastUpdated: new Date().toISOString(),
    items: createInitialState(today).items,
  };
}

/** Counts completed lessons broken down by T, V, P, and B tracks. */
export function getLessonTrackBreakdown(state: StorageState): Record<'T' | 'V' | 'P' | 'B', { done: number; total: number }> {
  const res = {
    T: { done: 0, total: 0 },
    V: { done: 0, total: 0 },
    P: { done: 0, total: 0 },
    B: { done: 0, total: 0 },
  };
  for (const lesson of CURRICULUM_LESSONS) {
    res[lesson.track].total += 1;
    if ((state.lessons[lesson.id]?.stars ?? 0) >= 1) {
      res[lesson.track].done += 1;
    }
  }
  return res;
}

export interface StretchRegion {
  startFret: number;
  fretCount: 3 | 4;
  label: string;
}

export const STRETCH_REGIONS: readonly StretchRegion[] = [
  { startFret: 7, fretCount: 3, label: '7–9' },
  { startFret: 5, fretCount: 4, label: '5–8' },
  { startFret: 3, fretCount: 4, label: '3–6' },
  { startFret: 1, fretCount: 4, label: '1–4' },
] as const;

/** Maps any stored fret value to the closest valid stretch region preset (7–9, 5–8, 3–6, 1–4). */
export function getStretchRegion(startFret: number): StretchRegion {
  let best = STRETCH_REGIONS[0];
  let bestDist = Math.abs(startFret - best.startFret);
  for (const r of STRETCH_REGIONS) {
    const d = Math.abs(startFret - r.startFret);
    if (d < bestDist) {
      best = r;
      bestDist = d;
    }
  }
  return best;
}

/** Pure conceptual theory lessons (track T without mandatory rhythm/strumming drill). */
export function isConceptualTheoryLesson(lesson: Lesson6Block): boolean {
  return lesson.track === 'T' && lesson.visualKind !== 'strum';
}

export function setStretchRegion(state: StorageState, targetFret: number): StorageState {
  const region = getStretchRegion(targetFret);
  return {
    ...state,
    lastUpdated: new Date().toISOString(),
    stretchLadderFret: region.startFret,
    stretchCleanStreak: 0,
    stretchSuggestion: null,
  };
}

export function stepStretchRegion(state: StorageState, delta: -1 | 1): StorageState {
  const current = getStretchRegion(state.stretchLadderFret);
  const idx = STRETCH_REGIONS.findIndex((r) => r.startFret === current.startFret);
  // delta +1 = harder/lower frets (7-9 -> 5-8 -> 3-6 -> 1-4); delta -1 = easier/higher frets
  const nextIdx = Math.max(0, Math.min(STRETCH_REGIONS.length - 1, idx + delta));
  return setStretchRegion(state, STRETCH_REGIONS[nextIdx].startFret);
}

/**
 * Adaptive progression for Warmup Block 1:
 *  - 3x "Limpo" at the current region -> suggests descending one region (7–9 → 5–8 → 3–6 → 1–4).
 *  - "Abertura apertada" -> resets streak and suggests stepping back up one region.
 */
export function recordStretchWarmupOutcome(
  state: StorageState,
  outcome: 'clean' | 'tight'
): { state: StorageState; messagePt: string } {
  const current = getStretchRegion(state.stretchLadderFret);
  const idx = STRETCH_REGIONS.findIndex((r) => r.startFret === current.startFret);

  if (outcome === 'clean') {
    const nextStreak = (state.stretchCleanStreak ?? 0) + 1;
    if (nextStreak >= 3 && idx < STRETCH_REGIONS.length - 1) {
      const nextRegion = STRETCH_REGIONS[idx + 1];
      const msg = `3x Limpo em ${current.label}! Sugestão: descer para casas ${nextRegion.label}.`;
      return {
        state: {
          ...state,
          lastUpdated: new Date().toISOString(),
          stretchCleanStreak: nextStreak,
          stretchSuggestion: {
            direction: 'down',
            targetFret: nextRegion.startFret,
            messagePt: msg,
          },
          xp: state.xp + 10,
        },
        messagePt: msg,
      };
    }
    const msg =
      idx === STRETCH_REGIONS.length - 1 && nextStreak >= 3
        ? `Excelente! Você já domina a abertura completa em ${current.label} (${nextStreak}x limpo).`
        : `Bloco 1 marcado como Limpo em ${current.label} (${nextStreak}/3 para sugerir o próximo nível).`;
    return {
      state: {
        ...state,
        lastUpdated: new Date().toISOString(),
        stretchCleanStreak: nextStreak,
        stretchSuggestion: null,
        xp: state.xp + 10,
      },
      messagePt: msg,
    };
  }

  // outcome === 'tight'
  if (idx > 0) {
    const prevRegion = STRETCH_REGIONS[idx - 1];
    const msg = `Abertura apertada em ${current.label}. Sugestão: voltar uma região para casas ${prevRegion.label}.`;
    return {
      state: {
        ...state,
        lastUpdated: new Date().toISOString(),
        stretchCleanStreak: 0,
        stretchSuggestion: {
          direction: 'up',
          targetFret: prevRegion.startFret,
          messagePt: msg,
        },
      },
      messagePt: msg,
    };
  }

  return {
    state: {
      ...state,
      lastUpdated: new Date().toISOString(),
      stretchCleanStreak: 0,
      stretchSuggestion: null,
    },
    messagePt: `Já está na região mais confortável (${current.label}). Reduza o tempo e relaxe o polegar.`,
  };
}

export function acceptStretchSuggestion(state: StorageState): StorageState {
  if (!state.stretchSuggestion) return state;
  return setStretchRegion(state, state.stretchSuggestion.targetFret);
}

export function dismissStretchSuggestion(state: StorageState): StorageState {
  return {
    ...state,
    lastUpdated: new Date().toISOString(),
    stretchSuggestion: null,
  };
}

export function setStretchPattern(
  state: StorageState,
  stretchPattern: StretchPatternId
): StorageState {
  return {
    ...state,
    lastUpdated: new Date().toISOString(),
    stretchPattern,
  };
}


