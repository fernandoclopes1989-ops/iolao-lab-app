import { Lesson6Block, StorageState } from '../types/domain';
import { CURRICULUM_LESSONS } from '../data/curriculum';
import { getLocalDateString } from '../data/musicTheory';
import { SoloDrillId, SoloDrillProgress, SoloKey, SoloStorageState } from '../soloLab/soloTypes';
import { SOLO_DRILLS, SOLO_KEYS, createInitialSoloState, getSoloDrillMeta } from '../soloLab/soloDrills';
import { getDueSrsQueue } from './progressEngine';

export const PROFESSOR_STORAGE_KEY = 'violao_lab_professor_v1';
export const PRACTICE_TIME_STORAGE_KEY = 'violao_lab_practice_time_v1';
export const AUDIO_VOLUME_STORAGE_KEY = 'violao_lab_audio_volume_pct';

export const SRS_LADDER_DAYS = [1, 3, 7, 14, 30] as const;

export type ProfessorOutcome = 'clean' | 'slower';
export type ProfessorStepKind = 'review' | 'lesson' | 'solo';

export interface ProfessorSrsItem {
  id: string;
  kind: ProfessorStepKind;
  label: string;
  bpm: number;
  intervalDays: number;
  nextReviewDate: string; // YYYY-MM-DD
  lastPracticedAt: string; // ISO timestamp
  cleanStreak: number;
  attempts: number;
  totalSeconds: number;
  chordIds?: string[];
  lessonId?: string;
  soloDrillId?: SoloDrillId;
  soloKey?: SoloKey;
}

export interface ProfessorDailyStep {
  id: string;
  kind: ProfessorStepKind;
  order: 1 | 2 | 3;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  expectedSec: number;
  itemId: string;
  bpm: number;
  chordPair?: [string, string];
  lessonId?: string;
  soloDrillId?: SoloDrillId;
  soloKey?: SoloKey;
  completedAt?: string;
  outcome?: ProfessorOutcome;
}

export interface ProfessorDaySummary {
  consolidatedLabels: string[];
  tomorrowLabels: string[];
  nextLessonTitle: string;
  totalSecondsToday: number;
}

export interface ProfessorDailyPlan {
  date: string; // YYYY-MM-DD
  steps: [ProfessorDailyStep, ProfessorDailyStep, ProfessorDailyStep];
  completedAt?: string;
  lastSummary?: ProfessorDaySummary;
}

export interface ProfessorState {
  version: 1;
  currentLessonIndex: number;
  srsItems: Record<string, ProfessorSrsItem>;
  dailyPlan: ProfessorDailyPlan | null;
  todaySeconds: number;
  todayDate: string;
  lastPracticedAt: string;
  completedSessions: number;
}

export interface PracticeTimeSession {
  id?: string;
  date: string;
  seconds: number;
  mode: string;
  createdAt?: string;
}

export interface PracticeTimeData {
  version: 1;
  totalSeconds: number;
  byBlockKind: Record<string, number>;
  sessions: PracticeTimeSession[];
}

export interface CloudExtensions {
  soloLab?: SoloStorageState;
  audioVolumePct?: number;
  practiceTime?: PracticeTimeData;
  professor?: ProfessorState;
}

export interface EvaluateOutcomeResult {
  state: ProfessorState;
  item: ProfessorSrsItem;
  nextBpm: number;
  nextIntervalDays: number;
  advancedLesson: boolean;
  heldLesson: boolean;
  bpmHeldByDuration: boolean;
  messagePt: string;
}

const ORDERED_LESSONS_CACHE: Lesson6Block[] = [...CURRICULUM_LESSONS].sort((a, b) => {
  if (a.phase !== b.phase) return a.phase - b.phase;
  return a.order - b.order;
});

export function getOrderedLessons(): Lesson6Block[] {
  return ORDERED_LESSONS_CACHE;
}

export function clampBpm(bpm: number, min = 40, max = 160): number {
  if (!Number.isFinite(bpm)) return 68;
  return Math.max(min, Math.min(max, Math.round(bpm)));
}

export function addDaysToIso(dateIso: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateIso);
  if (!m) return dateIso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  d.setUTCDate(d.getUTCDate() + Math.max(0, Math.round(days)));
  return d.toISOString().slice(0, 10);
}

export function getNextSrsInterval(currentIntervalDays: number, outcome: ProfessorOutcome): number {
  if (outcome === 'slower') return 1;
  for (const step of SRS_LADDER_DAYS) {
    if (currentIntervalDays < step) return step;
  }
  return SRS_LADDER_DAYS[SRS_LADDER_DAYS.length - 1];
}

export function isValidSoloKey(val: unknown): val is SoloKey {
  return typeof val === 'string' && (SOLO_KEYS as readonly string[]).includes(val);
}

export function isValidSoloDrillId(val: unknown): val is SoloDrillId {
  return typeof val === 'string' && SOLO_DRILLS.some((d) => d.id === val);
}

/** Deterministically maps chords or a lesson title to a compatible Solo Lab key. */
export function mapChordsOrLessonToSoloKey(
  chordIds?: string[],
  fallbackHint?: string
): SoloKey {
  const pool = [...(chordIds ?? []), ...(fallbackHint ? [fallbackHint] : [])]
    .map((c) => c.trim())
    .filter(Boolean);

  for (const raw of pool) {
    const clean = raw.replace(/7M|maj7|7|sus\d|add\d|m7|\/.*/gi, '');
    if (clean === 'Am' || clean === 'A5') return 'Am';
    if (clean === 'Em' || clean === 'E5') return 'Em';
    if (clean === 'Dm') return 'Dm';
    if (clean === 'G') return 'G';
    if (clean === 'C') return 'C';
    if (clean === 'A') return 'A';
    if (clean === 'D') return 'G';
    if (clean === 'E') return 'Em';
    if (clean === 'F') return 'Dm';
    if (clean === 'Bm') return 'G';
  }
  return 'Em';
}

export function pickSoloDrillForPhase(phase: 1 | 2 | 3 | 4 | 5, lessonIndex: number): SoloDrillId {
  if (phase <= 1) {
    return lessonIndex >= 8 ? 'pentatonic_motifs' : 'island_3';
  }
  if (phase === 2) {
    return 'pentatonic_motifs';
  }
  if (phase === 3) {
    return 'target_tones';
  }
  return 'speed_ladder';
}

function getSafeLessonAt(index: number): Lesson6Block {
  const list = getOrderedLessons();
  const clamped = Math.max(0, Math.min(list.length - 1, Math.floor(index)));
  return list[clamped];
}

function normalizeChordPair(chordIds?: string[]): [string, string] {
  const clean = (chordIds ?? []).map((c) => (typeof c === 'string' ? c.trim() : '')).filter(Boolean);
  if (clean.length >= 2) return [clean[0], clean[1]];
  if (clean.length === 1) return [clean[0], clean[0]];
  return ['Em', 'D'];
}

export function createInitialProfessorState(todayIso: string = getLocalDateString()): ProfessorState {
  return {
    version: 1,
    currentLessonIndex: 0,
    srsItems: {},
    dailyPlan: null,
    todaySeconds: 0,
    todayDate: todayIso,
    lastPracticedAt: '',
    completedSessions: 0,
  };
}

export function validateProfessorState(raw: unknown, todayIso: string = getLocalDateString()): ProfessorState {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return createInitialProfessorState(todayIso);
  }
  const obj = raw as Partial<ProfessorState>;
  const listLen = getOrderedLessons().length;
  const currentLessonIndex =
    typeof obj.currentLessonIndex === 'number' && Number.isFinite(obj.currentLessonIndex)
      ? Math.max(0, Math.min(listLen - 1, Math.floor(obj.currentLessonIndex)))
      : 0;

  const srsItems: Record<string, ProfessorSrsItem> = {};
  if (obj.srsItems && typeof obj.srsItems === 'object' && !Array.isArray(obj.srsItems)) {
    for (const [key, val] of Object.entries(obj.srsItems)) {
      if (!val || typeof val !== 'object') continue;
      const it = val as Partial<ProfessorSrsItem>;
      if (typeof it.id !== 'string' || typeof it.label !== 'string') continue;
      const kind: ProfessorStepKind =
        it.kind === 'review' || it.kind === 'lesson' || it.kind === 'solo' ? it.kind : 'review';
      srsItems[key] = {
        id: it.id,
        kind,
        label: it.label,
        bpm: clampBpm(typeof it.bpm === 'number' ? it.bpm : 68),
        intervalDays:
          typeof it.intervalDays === 'number' && Number.isFinite(it.intervalDays) && it.intervalDays >= 0
            ? Math.round(it.intervalDays)
            : 1,
        nextReviewDate: typeof it.nextReviewDate === 'string' ? it.nextReviewDate : todayIso,
        lastPracticedAt: typeof it.lastPracticedAt === 'string' ? it.lastPracticedAt : '',
        cleanStreak:
          typeof it.cleanStreak === 'number' && Number.isFinite(it.cleanStreak) && it.cleanStreak >= 0
            ? Math.round(it.cleanStreak)
            : 0,
        attempts:
          typeof it.attempts === 'number' && Number.isFinite(it.attempts) && it.attempts >= 0
            ? Math.round(it.attempts)
            : 0,
        totalSeconds:
          typeof it.totalSeconds === 'number' && Number.isFinite(it.totalSeconds) && it.totalSeconds >= 0
            ? Math.round(it.totalSeconds)
            : 0,
        chordIds: Array.isArray(it.chordIds)
          ? it.chordIds.filter((c): c is string => typeof c === 'string')
          : undefined,
        lessonId: typeof it.lessonId === 'string' ? it.lessonId : undefined,
        soloDrillId: isValidSoloDrillId(it.soloDrillId) ? it.soloDrillId : undefined,
        soloKey: isValidSoloKey(it.soloKey) ? it.soloKey : undefined,
      };
    }
  }

  let dailyPlan: ProfessorDailyPlan | null = null;
  if (
    obj.dailyPlan &&
    typeof obj.dailyPlan === 'object' &&
    typeof obj.dailyPlan.date === 'string' &&
    Array.isArray(obj.dailyPlan.steps) &&
    obj.dailyPlan.steps.length === 3
  ) {
    dailyPlan = obj.dailyPlan as ProfessorDailyPlan;
  }

  return {
    version: 1,
    currentLessonIndex,
    srsItems,
    dailyPlan,
    todaySeconds:
      typeof obj.todaySeconds === 'number' && Number.isFinite(obj.todaySeconds) && obj.todaySeconds >= 0
        ? Math.round(obj.todaySeconds)
        : 0,
    todayDate: typeof obj.todayDate === 'string' ? obj.todayDate : todayIso,
    lastPracticedAt: typeof obj.lastPracticedAt === 'string' ? obj.lastPracticedAt : '',
    completedSessions:
      typeof obj.completedSessions === 'number' &&
      Number.isFinite(obj.completedSessions) &&
      obj.completedSessions >= 0
        ? Math.round(obj.completedSessions)
        : 0,
  };
}

export function loadProfessorState(): ProfessorState {
  const today = getLocalDateString();
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createInitialProfessorState(today);
    }
    const raw = window.localStorage.getItem(PROFESSOR_STORAGE_KEY);
    if (!raw) return createInitialProfessorState(today);
    return validateProfessorState(JSON.parse(raw), today);
  } catch {
    return createInitialProfessorState(today);
  }
}

export function saveProfessorState(state: ProfessorState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(PROFESSOR_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function readPracticeTime(): PracticeTimeData {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { version: 1, totalSeconds: 0, byBlockKind: {}, sessions: [] };
    }
    const raw = window.localStorage.getItem(PRACTICE_TIME_STORAGE_KEY);
    if (!raw) return { version: 1, totalSeconds: 0, byBlockKind: {}, sessions: [] };
    const parsed = JSON.parse(raw) as Partial<PracticeTimeData>;
    return {
      version: 1,
      totalSeconds:
        typeof parsed.totalSeconds === 'number' && Number.isFinite(parsed.totalSeconds)
          ? Math.max(0, Math.round(parsed.totalSeconds))
          : 0,
      byBlockKind:
        parsed.byBlockKind && typeof parsed.byBlockKind === 'object' && !Array.isArray(parsed.byBlockKind)
          ? parsed.byBlockKind
          : {},
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions.slice(0, 60) : [],
    };
  } catch {
    return { version: 1, totalSeconds: 0, byBlockKind: {}, sessions: [] };
  }
}

export function savePracticeTime(data: PracticeTimeData): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(PRACTICE_TIME_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore
  }
}

export function recordPracticeTimeSeconds(
  kind: string,
  deltaSeconds: number,
  mode: string,
  recordSession = false,
  todayIso: string = getLocalDateString()
): PracticeTimeData {
  const current = readPracticeTime();
  const safeDelta = Math.max(0, Math.round(deltaSeconds));
  if (safeDelta <= 0 && !recordSession) return current;
  const nowIso = new Date().toISOString();
  const next: PracticeTimeData = {
    version: 1,
    totalSeconds: current.totalSeconds + safeDelta,
    byBlockKind: {
      ...current.byBlockKind,
      [kind]: (current.byBlockKind[kind] ?? 0) + safeDelta,
    },
    sessions: recordSession
      ? [
          {
            id: `${todayIso}_${nowIso}_${mode}`,
            date: todayIso,
            seconds: safeDelta,
            mode,
            createdAt: nowIso,
          },
          ...current.sessions,
        ].slice(0, 60)
      : current.sessions,
  };
  savePracticeTime(next);
  return next;
}

/** Pure deterministic evaluation engine: updates BPM, SRS interval (1→3→7→14→30d), and +1 ladder. */
export function evaluateOutcome(
  state: ProfessorState,
  itemId: string,
  outcome: ProfessorOutcome,
  durationSec: number,
  expectedSec: number,
  meta?: {
    kind?: ProfessorStepKind;
    label?: string;
    bpm?: number;
    chordIds?: string[];
    lessonId?: string;
    soloDrillId?: SoloDrillId;
    soloKey?: SoloKey;
  },
  nowIso: string = new Date().toISOString()
): EvaluateOutcomeResult {
  const todayIso = nowIso.slice(0, 10);
  const existing = state.srsItems[itemId];
  const kind: ProfessorStepKind = meta?.kind ?? existing?.kind ?? 'review';
  const baseBpm = clampBpm(existing?.bpm ?? meta?.bpm ?? 68);
  const prevInterval = existing?.intervalDays ?? 0;
  const safeDuration = Math.max(0, Math.round(durationSec));
  const safeExpected = Math.max(0, Math.round(expectedSec));

  let nextBpm = baseBpm;
  let nextIntervalDays = prevInterval;
  let cleanStreak = existing?.cleanStreak ?? 0;
  let advancedLesson = false;
  let heldLesson = false;
  let bpmHeldByDuration = false;
  let messagePt = '';

  const list = getOrderedLessons();

  if (outcome === 'clean') {
    nextIntervalDays = getNextSrsInterval(prevInterval, 'clean');
    cleanStreak += 1;

    if (safeExpected > 0 && safeDuration > safeExpected * 2.2) {
      // Excessive practice duration consolidates without bumping BPM (protects ergonomics & accuracy).
      bpmHeldByDuration = true;
      nextBpm = baseBpm;
      messagePt = `Consolidado em ${nextBpm} BPM (revisão em ${nextIntervalDays}d). Tempo extra detectado — mantivemos o andamento seguro.`;
    } else {
      nextBpm = clampBpm(baseBpm + 4);
      messagePt = `Foi limpo! Próximo andamento: ${nextBpm} BPM · revisão em ${nextIntervalDays}d.`;
    }

    if (kind === 'lesson' && state.currentLessonIndex < list.length - 1) {
      advancedLesson = true;
    }
  } else {
    nextBpm = clampBpm(baseBpm - 4);
    nextIntervalDays = 1;
    cleanStreak = 0;
    if (kind === 'lesson') {
      heldLesson = true;
      messagePt = `Sem pressa: recuamos para ${nextBpm} BPM e este passo volta amanhã.`;
    } else {
      messagePt = `Vamos com calma: baixamos para ${nextBpm} BPM e revisamos amanhã.`;
    }
  }

  const nextItem: ProfessorSrsItem = {
    id: itemId,
    kind,
    label: meta?.label ?? existing?.label ?? itemId,
    bpm: nextBpm,
    intervalDays: nextIntervalDays,
    nextReviewDate: addDaysToIso(todayIso, nextIntervalDays),
    lastPracticedAt: nowIso,
    cleanStreak,
    attempts: (existing?.attempts ?? 0) + 1,
    totalSeconds: (existing?.totalSeconds ?? 0) + safeDuration,
    chordIds: meta?.chordIds ?? existing?.chordIds,
    lessonId: meta?.lessonId ?? existing?.lessonId,
    soloDrillId: meta?.soloDrillId ?? existing?.soloDrillId,
    soloKey: meta?.soloKey ?? existing?.soloKey,
  };

  const nextLessonIndex = advancedLesson
    ? Math.min(list.length - 1, state.currentLessonIndex + 1)
    : state.currentLessonIndex;

  const sameDay = state.todayDate === todayIso;
  const nextState: ProfessorState = {
    ...state,
    currentLessonIndex: nextLessonIndex,
    srsItems: {
      ...state.srsItems,
      [itemId]: nextItem,
    },
    todayDate: todayIso,
    todaySeconds: (sameDay ? state.todaySeconds : 0) + safeDuration,
    lastPracticedAt: nowIso,
  };

  return {
    state: nextState,
    item: nextItem,
    nextBpm,
    nextIntervalDays,
    advancedLesson,
    heldLesson,
    bpmHeldByDuration,
    messagePt,
  };
}

/** Syncs `currentLessonIndex` upward only if appState already has completed lessons before it on initial bootstrap. */
export function resolveInitialLessonIndex(
  appState: StorageState,
  professorState: ProfessorState
): number {
  const list = getOrderedLessons();
  if (professorState.currentLessonIndex > 0) return professorState.currentLessonIndex;
  // Find first lesson without >= 1 star in legacy progress
  const firstIncomplete = list.findIndex((l) => (appState.lessons[l.id]?.stars ?? 0) < 1);
  if (firstIncomplete === -1) return list.length - 1;
  return firstIncomplete;
}

/** Builds a stable 1 · 1 · 1 daily plan (Revisar → Passo +1 → Solar junto). */
export function buildDailyPlan(
  appState: StorageState,
  professorState: ProfessorState,
  soloState?: SoloStorageState,
  todayIso: string = getLocalDateString()
): ProfessorDailyPlan {
  if (
    professorState.dailyPlan &&
    professorState.dailyPlan.date === todayIso &&
    professorState.dailyPlan.steps.length === 3
  ) {
    return professorState.dailyPlan;
  }

  // STEP 1: Revisar (overdue Professor SRS review → legacy due queue → Em ↔ D warmup)
  const overdueReviews = Object.values(professorState.srsItems)
    .filter((it) => it.kind === 'review' && it.nextReviewDate <= todayIso)
    .sort((a, b) => a.nextReviewDate.localeCompare(b.nextReviewDate));

  const legacyDue = getDueSrsQueue(appState, todayIso);
  const topLegacyItem = legacyDue.find((q) => q.kind === 'item' && appState.items[q.id]);

  let reviewItemId = 'review_em_d';
  let reviewTitle = 'Troca Em ↔ D';
  let reviewSubtitle = 'Aquecimento rítmico no compasso 4/4';
  let reviewChordPair: [string, string] = ['Em', 'D'];
  let reviewBpm = professorState.srsItems[reviewItemId]?.bpm ?? 68;

  if (overdueReviews.length > 0) {
    const pick = overdueReviews[0];
    reviewItemId = pick.id;
    reviewTitle = pick.label;
    reviewSubtitle = `Revisão do dia · ${pick.bpm} BPM`;
    reviewChordPair = normalizeChordPair(pick.chordIds);
    reviewBpm = pick.bpm;
  } else if (topLegacyItem) {
    const vaultItem = appState.items[topLegacyItem.id];
    reviewItemId = `review_${vaultItem.id}`;
    reviewTitle = vaultItem.label;
    reviewChordPair = normalizeChordPair(vaultItem.chordIds);
    reviewBpm = professorState.srsItems[reviewItemId]?.bpm ?? clampBpm(vaultItem.currentBpm || 68);
    reviewSubtitle = `Revisão agendada · ${reviewBpm} BPM`;
  } else {
    const savedWarmup = professorState.srsItems[reviewItemId];
    if (savedWarmup) {
      reviewBpm = savedWarmup.bpm;
      reviewSubtitle = `Aquecimento · ${reviewBpm} BPM`;
    }
  }

  // STEP 2: Passo +1 (deterministic Heitor Castro / i + 1 ladder)
  const lessonIndex = resolveInitialLessonIndex(appState, professorState);
  const lesson = getSafeLessonAt(lessonIndex);
  const lessonItemId = `lesson_${lesson.id}`;
  const lessonBpm =
    professorState.srsItems[lessonItemId]?.bpm ??
    clampBpm(appState.lessons[lesson.id]?.bestCleanBpm || lesson.patternBpm || 68);

  // STEP 3: Solar junto (Solo Lab drill matched to phase and day's key)
  const soloDrillId = pickSoloDrillForPhase(lesson.phase, lessonIndex);
  const soloDrillMeta = getSoloDrillMeta(soloDrillId);
  const soloKey = mapChordsOrLessonToSoloKey(
    lesson.chordIds.length > 0 ? lesson.chordIds : reviewChordPair,
    lesson.title
  );
  const soloItemId = `solo_${soloDrillId}_${soloKey}`;
  const savedSoloProg = soloState?.progress?.[soloDrillId];
  const soloBpm =
    professorState.srsItems[soloItemId]?.bpm ??
    clampBpm(savedSoloProg?.lastBpm || soloDrillMeta.defaultBpm, soloDrillMeta.minBpm, soloDrillMeta.maxBpm);

  const steps: [ProfessorDailyStep, ProfessorDailyStep, ProfessorDailyStep] = [
    {
      id: `${todayIso}_review`,
      kind: 'review',
      order: 1,
      title: reviewTitle,
      subtitle: reviewSubtitle,
      estimatedMinutes: 3,
      expectedSec: 180,
      itemId: reviewItemId,
      bpm: reviewBpm,
      chordPair: reviewChordPair,
    },
    {
      id: `${todayIso}_lesson`,
      kind: 'lesson',
      order: 2,
      title: lesson.title,
      subtitle: `Fase ${lesson.phase} · ${lesson.code}`,
      estimatedMinutes: 7,
      expectedSec: 420,
      itemId: lessonItemId,
      bpm: lessonBpm,
      chordPair: lesson.chordIds.length > 0 ? normalizeChordPair(lesson.chordIds) : undefined,
      lessonId: lesson.id,
    },
    {
      id: `${todayIso}_solo`,
      kind: 'solo',
      order: 3,
      title: `${soloDrillMeta.shortTitle} em ${soloKey}`,
      subtitle: `${soloDrillMeta.title}`,
      estimatedMinutes: 5,
      expectedSec: 300,
      itemId: soloItemId,
      bpm: soloBpm,
      soloDrillId,
      soloKey,
    },
  ];

  return {
    date: todayIso,
    steps,
  };
}

export function completeDailyStep(
  appState: StorageState,
  professorState: ProfessorState,
  soloState: SoloStorageState | undefined,
  stepKind: ProfessorStepKind,
  outcome: ProfessorOutcome,
  durationSec: number,
  nowIso: string = new Date().toISOString()
): { state: ProfessorState; evaluation: EvaluateOutcomeResult; plan: ProfessorDailyPlan } {
  const todayIso = nowIso.slice(0, 10);
  const currentPlan = buildDailyPlan(appState, professorState, soloState, todayIso);
  const stepIndex = currentPlan.steps.findIndex((s) => s.kind === stepKind);
  const step = currentPlan.steps[stepIndex >= 0 ? stepIndex : 0];

  const evaluation = evaluateOutcome(
    professorState,
    step.itemId,
    outcome,
    durationSec,
    step.expectedSec,
    {
      kind: step.kind,
      label: step.title,
      bpm: step.bpm,
      chordIds: step.chordPair,
      lessonId: step.lessonId,
      soloDrillId: step.soloDrillId,
      soloKey: step.soloKey,
    },
    nowIso
  );

  const updatedSteps = [...currentPlan.steps] as [
    ProfessorDailyStep,
    ProfessorDailyStep,
    ProfessorDailyStep,
  ];
  updatedSteps[stepIndex >= 0 ? stepIndex : 0] = {
    ...step,
    completedAt: nowIso,
    outcome,
  };

  const allDone = updatedSteps.every((s) => Boolean(s.completedAt));
  const wasAlreadyCompleted = Boolean(currentPlan.completedAt);

  let completedAt = currentPlan.completedAt;
  let lastSummary = currentPlan.lastSummary;
  let completedSessions = evaluation.state.completedSessions;

  if (allDone) {
    completedAt = completedAt ?? nowIso;
    if (!wasAlreadyCompleted) {
      completedSessions += 1;
    }
    const consolidatedLabels = updatedSteps
      .filter((s) => s.outcome === 'clean')
      .map((s) => s.title);
    const tomorrowLabels = updatedSteps
      .filter((s) => s.outcome === 'slower')
      .map((s) => s.title);
    const nextLesson = getSafeLessonAt(evaluation.state.currentLessonIndex);
    lastSummary = {
      consolidatedLabels,
      tomorrowLabels,
      nextLessonTitle: `${nextLesson.code} · ${nextLesson.title}`,
      totalSecondsToday: evaluation.state.todaySeconds,
    };
  }

  const nextPlan: ProfessorDailyPlan = {
    ...currentPlan,
    steps: updatedSteps,
    completedAt,
    lastSummary,
  };

  const nextState: ProfessorState = {
    ...evaluation.state,
    dailyPlan: nextPlan,
    completedSessions,
  };

  return {
    state: nextState,
    evaluation,
    plan: nextPlan,
  };
}

/** Starts an extra round plan for the same day (keeps history, resets step completion). */
export function startExtraRoundPlan(
  appState: StorageState,
  professorState: ProfessorState,
  soloState?: SoloStorageState,
  todayIso: string = getLocalDateString()
): ProfessorState {
  const freshBase = { ...professorState, dailyPlan: null };
  const nextPlan = buildDailyPlan(appState, freshBase, soloState, todayIso);
  return {
    ...professorState,
    dailyPlan: nextPlan,
  };
}

export function getProfessorPositionLabel(
  appState: StorageState,
  professorState: ProfessorState
): { phase: number; stepNumber: number; totalSteps: number; lessonTitle: string } {
  const list = getOrderedLessons();
  const idx = resolveInitialLessonIndex(appState, professorState);
  const lesson = getSafeLessonAt(idx);
  return {
    phase: lesson.phase,
    stepNumber: idx + 1,
    totalSteps: list.length,
    lessonTitle: lesson.title,
  };
}

export function formatMinutesLabel(seconds: number): string {
  if (seconds <= 0) return '';
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))}s praticados`;
  return `${Math.round(seconds / 60)} min praticados`;
}

// =============================================================================
// Unified Cloud Extensions Merge Helpers (violao_lab_state — zero SQL migration)
// =============================================================================

export function extractCloudExtensions(raw: unknown): CloudExtensions {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const obj = raw as Record<string, unknown>;
  const ext: CloudExtensions = {};

  if (obj.soloLab && typeof obj.soloLab === 'object' && !Array.isArray(obj.soloLab)) {
    ext.soloLab = obj.soloLab as SoloStorageState;
  }
  if (typeof obj.audioVolumePct === 'number' && Number.isFinite(obj.audioVolumePct)) {
    ext.audioVolumePct = Math.max(30, Math.min(200, Math.round(obj.audioVolumePct)));
  }
  if (obj.practiceTime && typeof obj.practiceTime === 'object' && !Array.isArray(obj.practiceTime)) {
    ext.practiceTime = obj.practiceTime as PracticeTimeData;
  }
  if (obj.professor && typeof obj.professor === 'object' && !Array.isArray(obj.professor)) {
    ext.professor = obj.professor as ProfessorState;
  }
  return ext;
}

export function mergeSoloStates(
  local: SoloStorageState,
  cloud: SoloStorageState | undefined
): SoloStorageState {
  if (!cloud || typeof cloud !== 'object' || !cloud.progress) return local;
  const fallback = createInitialSoloState();
  const progress = { ...fallback.progress } as Record<SoloDrillId, SoloDrillProgress>;

  for (const meta of SOLO_DRILLS) {
    const id = meta.id;
    const lp = local.progress?.[id] ?? fallback.progress[id];
    const cp = cloud.progress?.[id];
    if (!cp) {
      progress[id] = lp;
      continue;
    }
    const lTime = Date.parse(lp.lastPracticedAt ?? '') || 0;
    const cTime = Date.parse(cp.lastPracticedAt ?? '') || 0;
    const newer = cTime >= lTime ? cp : lp;
    const bestCleanBpm =
      lp.bestCleanBpm === null && cp.bestCleanBpm === null
        ? null
        : Math.max(lp.bestCleanBpm ?? 0, cp.bestCleanBpm ?? 0);

    progress[id] = {
      stars: Math.max(lp.stars ?? 0, cp.stars ?? 0) as 0 | 1 | 2 | 3,
      bestCleanBpm,
      lastBpm: typeof newer.lastBpm === 'number' ? newer.lastBpm : lp.lastBpm,
      attempts: Math.max(lp.attempts ?? 0, cp.attempts ?? 0),
      totalSeconds: Math.max(lp.totalSeconds ?? 0, cp.totalSeconds ?? 0),
      lastSessionSeconds:
        typeof newer.lastSessionSeconds === 'number'
          ? newer.lastSessionSeconds
          : Math.max(lp.lastSessionSeconds ?? 0, cp.lastSessionSeconds ?? 0),
      sessionsCount: Math.max(lp.sessionsCount ?? 0, cp.sessionsCount ?? 0),
      lastPracticedAt: cTime >= lTime ? cp.lastPracticedAt : lp.lastPracticedAt,
    };
  }

  return {
    ...local,
    progress,
    volumePct: local.volumePct ?? cloud.volumePct,
  };
}

export function mergePracticeTimes(
  local: PracticeTimeData,
  cloud: PracticeTimeData | undefined
): PracticeTimeData {
  if (!cloud || typeof cloud !== 'object') return local;
  const byBlockKind: Record<string, number> = { ...(local.byBlockKind ?? {}) };
  if (cloud.byBlockKind && typeof cloud.byBlockKind === 'object') {
    for (const [k, v] of Object.entries(cloud.byBlockKind)) {
      if (typeof v === 'number' && Number.isFinite(v)) {
        byBlockKind[k] = Math.max(byBlockKind[k] ?? 0, Math.round(v));
      }
    }
  }

  const seen = new Set<string>();
  const mergedSessions: PracticeTimeSession[] = [];
  for (const s of [...(local.sessions ?? []), ...(cloud.sessions ?? [])]) {
    if (!s || typeof s.date !== 'string') continue;
    const key = s.id ? `id:${s.id}` : `${s.date}|${s.seconds}|${s.mode}|${s.createdAt ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    mergedSessions.push(s);
  }
  mergedSessions.sort((a, b) => {
    const tA = b.createdAt ? Date.parse(b.createdAt) : Date.parse(b.date);
    const tB = a.createdAt ? Date.parse(a.createdAt) : Date.parse(a.date);
    return (tA || 0) - (tB || 0);
  });

  const sumByKind = Object.values(byBlockKind).reduce((acc, v) => acc + v, 0);
  const maxTotal = Math.max(
    local.totalSeconds ?? 0,
    cloud.totalSeconds ?? 0,
    sumByKind
  );

  return {
    version: 1,
    totalSeconds: Math.round(maxTotal),
    byBlockKind,
    sessions: mergedSessions.slice(0, 60),
  };
}

export function mergeProfessorStates(
  local: ProfessorState,
  cloud: ProfessorState | undefined,
  todayIso: string = getLocalDateString()
): ProfessorState {
  if (!cloud || typeof cloud !== 'object') return local;
  const safeCloud = validateProfessorState(cloud, todayIso);
  const safeLocal = validateProfessorState(local, todayIso);

  const srsItems: Record<string, ProfessorSrsItem> = { ...safeLocal.srsItems };
  for (const [id, cItem] of Object.entries(safeCloud.srsItems)) {
    const lItem = srsItems[id];
    if (!lItem) {
      srsItems[id] = cItem;
      continue;
    }
    const lTime = Date.parse(lItem.lastPracticedAt) || 0;
    const cTime = Date.parse(cItem.lastPracticedAt) || 0;
    const newer = cTime >= lTime ? cItem : lItem;
    srsItems[id] = {
      ...newer,
      attempts: Math.max(lItem.attempts, cItem.attempts),
      totalSeconds: Math.max(lItem.totalSeconds, cItem.totalSeconds),
    };
  }

  let dailyPlan = safeLocal.dailyPlan;
  if (safeCloud.dailyPlan) {
    if (!dailyPlan) {
      dailyPlan = safeCloud.dailyPlan;
    } else if (safeCloud.dailyPlan.date > dailyPlan.date) {
      dailyPlan = safeCloud.dailyPlan;
    } else if (safeCloud.dailyPlan.date === dailyPlan.date) {
      const lDone = dailyPlan.steps.filter((s) => Boolean(s.completedAt)).length;
      const cDone = safeCloud.dailyPlan.steps.filter((s) => Boolean(s.completedAt)).length;
      if (cDone > lDone) dailyPlan = safeCloud.dailyPlan;
    }
  }

  const lLast = Date.parse(safeLocal.lastPracticedAt) || 0;
  const cLast = Date.parse(safeCloud.lastPracticedAt) || 0;
  const newerDate = safeCloud.todayDate > safeLocal.todayDate ? safeCloud.todayDate : safeLocal.todayDate;
  const todaySeconds =
    safeLocal.todayDate === safeCloud.todayDate
      ? Math.max(safeLocal.todaySeconds, safeCloud.todaySeconds)
      : safeCloud.todayDate > safeLocal.todayDate
        ? safeCloud.todaySeconds
        : safeLocal.todaySeconds;

  return {
    version: 1,
    currentLessonIndex: Math.max(safeLocal.currentLessonIndex, safeCloud.currentLessonIndex),
    srsItems,
    dailyPlan,
    todaySeconds,
    todayDate: newerDate,
    lastPracticedAt: cLast >= lLast ? safeCloud.lastPracticedAt : safeLocal.lastPracticedAt,
    completedSessions: Math.max(safeLocal.completedSessions, safeCloud.completedSessions),
  };
}

export function mergeAudioVolume(
  local: number | undefined,
  cloud: number | undefined
): number | undefined {
  const validLocal =
    typeof local === 'number' && Number.isFinite(local)
      ? Math.max(30, Math.min(200, Math.round(local)))
      : undefined;
  const validCloud =
    typeof cloud === 'number' && Number.isFinite(cloud)
      ? Math.max(30, Math.min(200, Math.round(cloud)))
      : undefined;
  return validCloud ?? validLocal;
}

/** Composes the unified JSON stored inside `violao_lab_state.state` (zero SQL migration). */
export function composeCloudPayload<T extends object>(
  baseState: T,
  extensions: CloudExtensions
): T & CloudExtensions {
  return {
    ...baseState,
    ...(extensions.soloLab ? { soloLab: extensions.soloLab } : {}),
    ...(typeof extensions.audioVolumePct === 'number' ? { audioVolumePct: extensions.audioVolumePct } : {}),
    ...(extensions.practiceTime ? { practiceTime: extensions.practiceTime } : {}),
    ...(extensions.professor ? { professor: extensions.professor } : {}),
  };
}
