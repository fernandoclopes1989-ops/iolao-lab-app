import { ActiveMissionSnapshot, BpmProgressEntry, SongEntry, StorageState } from '../types/domain';
import { createInitialState } from './progressEngine';

export const STORAGE_KEY = 'violao_lab_inteligente_state_v1';
export const CURRENT_SCHEMA_VERSION = 2;
export const DEVICE_ZOOM_STORAGE_KEY = 'violao_lab_device_zoom_pct';
export const ACTIVE_MISSION_DRAFT_KEY = 'violao_lab_active_mission_v1';
export const ZOOM_PRESETS = [85, 100, 115, 130, 150] as const;

/** Clean adapter interface so cloud sync (Supabase/Firebase) can plug in during V2. */
export interface StorageAdapter {
  load: () => StorageState;
  save: (state: StorageState) => boolean;
  reset: () => StorageState;
}

function isObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/** Validates and safely migrates v1 or v2 JSON against the v2 schema without losing user progress. */
export function validateAndMigrateState(raw: unknown): {
  ok: boolean;
  state: StorageState;
  error?: string;
} {
  if (!isObject(raw)) {
    return {
      ok: false,
      state: createInitialState(),
      error: 'O arquivo JSON não contém um objeto válido do Violão Lab.',
    };
  }

  if (
    typeof raw.schemaVersion !== 'number' ||
    !isObject(raw.items) ||
    !isObject(raw.earStats)
  ) {
    return {
      ok: false,
      state: createInitialState(),
      error: 'Estrutura incompatível: faltam campos obrigatórios (schemaVersion, items ou earStats).',
    };
  }

  const defaults = createInitialState();

  const LEGACY_LABEL_MAP: Record<string, string> = {
    'Em aberto': 'Acorde Em (Mi menor)',
    'Am aberto': 'Acorde Am (Lá menor)',
    'A aberto': 'Acorde A (Lá maior)',
    'D aberto': 'Acorde D (Ré maior)',
    'E aberto': 'Acorde E (Mi maior)',
  };

  const incomingItemKeys = Object.keys(raw.items);
  const mergedItems: StorageState['items'] = incomingItemKeys.length === 0 ? {} : { ...defaults.items };
  for (const [k, v] of Object.entries(raw.items)) {
    if (!isObject(v)) continue;
    const base = defaults.items[k];
    const status = v.status === 'red' || v.status === 'yellow' || v.status === 'green' ? v.status : 'red';
    // Safely migrate old SRS interval (e.g. 4->3, 30->14) onto clean 0/1/3/7/14 curve if needed
    const rawSrs = typeof v.srsIntervalDays === 'number' ? v.srsIntervalDays : 0;
    const safeSrs = rawSrs === 4 ? 3 : rawSrs >= 30 ? 14 : rawSrs;
    const rawLabel = typeof v.label === 'string' ? v.label : base?.label ?? k;
    const safeLabel = LEGACY_LABEL_MAP[rawLabel] ?? rawLabel;
    mergedItems[k] = {
      ...(base ?? {
        id: k,
        label: safeLabel,
        category: 'pair',
        phase: 1,
        status: 'red',
        cleanDayDates: [],
        consecutiveCleanToday: 0,
        consecutiveFailsSession: 0,
        stuckBpmDays: 0,
        lastBpmRecord: 60,
        lastBpmChangeDate: defaults.lastUpdated.slice(0, 10),
        currentBpm: 60,
        targetBpm: 92,
        srsIntervalDays: 0,
        nextReviewDate: defaults.lastUpdated.slice(0, 10),
        symptomCounts: {
          limpo: 0,
          abafou: 0,
          abertura: 0,
          escadinha: 0,
          pestana: 0,
          perdi_pendulo: 0,
          travou_troca: 0,
          tchac_sujo: 0,
        },
        ladderStep: 1,
      }),
      ...(v as Partial<StorageState['items'][string]>),
      label: safeLabel,
      status,
      srsIntervalDays: safeSrs,
      cleanDayDates: Array.isArray(v.cleanDayDates)
        ? v.cleanDayDates.filter((d): d is string => typeof d === 'string')
        : base?.cleanDayDates ?? [],
    };
  }

  const mergedEar = { ...defaults.earStats };
  for (const key of Object.keys(defaults.earStats) as Array<keyof typeof defaults.earStats>) {
    const incoming = raw.earStats[key];
    if (isObject(incoming)) {
      mergedEar[key] = {
        ...defaults.earStats[key],
        ...(incoming as Partial<StorageState['earStats'][typeof key]>),
      };
    }
  }

  const customSongs: SongEntry[] = Array.isArray(raw.customSongs)
    ? raw.customSongs.filter(
        (s): s is SongEntry =>
          isObject(s) && typeof s.id === 'string' && typeof s.title === 'string'
      )
    : [];

  const phaseNum = Number(raw.currentPhase);
  const safePhase: 1 | 2 | 3 | 4 | 5 =
    phaseNum >= 1 && phaseNum <= 5 ? (Math.round(phaseNum) as 1 | 2 | 3 | 4 | 5) : 1;

  const stretch = Number(raw.stretchLadderFret);
  const safeStretch = Number.isFinite(stretch)
    ? stretch >= 6 ? 7 : stretch >= 4 ? 5 : stretch >= 2 ? 3 : 1
    : 7;
  const rawStreak = Number(raw.stretchCleanStreak);
  const safeStretchStreak = Number.isFinite(rawStreak) && rawStreak >= 0 ? Math.round(rawStreak) : 0;
  const safeStretchPattern: StorageState['stretchPattern'] =
    raw.stretchPattern === '1-2-3' ||
    raw.stretchPattern === '2-3-4' ||
    raw.stretchPattern === '1-2-3-4'
      ? raw.stretchPattern
      : '1-2-3';
  const rawSug = isObject(raw.stretchSuggestion) ? raw.stretchSuggestion : null;
  const safeStretchSuggestion: StorageState['stretchSuggestion'] =
    rawSug &&
    (rawSug.direction === 'down' || rawSug.direction === 'up') &&
    typeof rawSug.targetFret === 'number' &&
    typeof rawSug.messagePt === 'string'
      ? {
          direction: rawSug.direction,
          targetFret: rawSug.targetFret,
          messagePt: rawSug.messagePt,
        }
      : null;

  const missionRaw = Number(raw.missionMinutes);
  const safeMission: 15 | 25 | 40 =
    missionRaw === 15 || missionRaw === 25 || missionRaw === 40 ? missionRaw : 25;

  const incomingQuiz = isObject(raw.quizScores) ? raw.quizScores : {};
  const legacyH1 = typeof incomingQuiz.harmony1Best === 'number' ? incomingQuiz.harmony1Best : null;
  const legacyE1 = typeof incomingQuiz.ear1Best === 'number' ? incomingQuiz.ear1Best : null;
  const h100 =
    typeof incomingQuiz.harmony1Best100 === 'number'
      ? incomingQuiz.harmony1Best100
      : legacyH1 !== null
        ? Math.round(legacyH1 * 10)
        : null;
  const e100 =
    typeof incomingQuiz.ear1Best100 === 'number'
      ? incomingQuiz.ear1Best100
      : legacyE1 !== null
        ? Math.round(legacyE1 * 10)
        : null;

  return {
    ok: true,
    state: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      lastUpdated: typeof raw.lastUpdated === 'string' ? raw.lastUpdated : new Date().toISOString(),
      currentPhase: safePhase,
      rotationDayIndex:
        typeof raw.rotationDayIndex === 'number' && Number.isFinite(raw.rotationDayIndex)
          ? raw.rotationDayIndex
          : 0,
      missionMinutes: safeMission,
      items: mergedItems,
      lessons: isObject(raw.lessons)
        ? (raw.lessons as StorageState['lessons'])
        : defaults.lessons,
      earStats: mergedEar,
      permBpmRecords: isObject(raw.permBpmRecords)
        ? (raw.permBpmRecords as Record<string, number>)
        : {},
      oneMinChangeRecords: isObject(raw.oneMinChangeRecords)
        ? (raw.oneMinChangeRecords as Record<string, number>)
        : {},
      bpmProgress: (() => {
        if (!isObject(raw.bpmProgress)) return {};
        const out: Record<string, BpmProgressEntry> = {};
        for (const [k, v] of Object.entries(raw.bpmProgress)) {
          if (!isObject(v)) continue;
          const ultimoBpm = typeof v.ultimoBpm === 'number' && Number.isFinite(v.ultimoBpm) ? Math.max(40, Math.min(180, Math.round(v.ultimoBpm))) : 60;
          const proximoBpmSugerido =
            typeof v.proximoBpmSugerido === 'number' && Number.isFinite(v.proximoBpmSugerido)
              ? Math.max(40, Math.min(180, Math.round(v.proximoBpmSugerido)))
              : ultimoBpm;
          const melhorBpmLimpo =
            typeof v.melhorBpmLimpo === 'number' && Number.isFinite(v.melhorBpmLimpo)
              ? Math.max(40, Math.min(180, Math.round(v.melhorBpmLimpo)))
              : null;
          const ultimaAvaliacao =
            v.ultimaAvaliacao === 'limpo' || v.ultimaAvaliacao === 'quase' || v.ultimaAvaliacao === 'travou'
              ? v.ultimaAvaliacao
              : 'quase';
          const tentativas =
            typeof v.tentativas === 'number' && Number.isFinite(v.tentativas) && v.tentativas >= 0
              ? Math.round(v.tentativas)
              : 1;
          out[k] = {
            ultimoBpm,
            melhorBpmLimpo,
            ultimaAvaliacao,
            tentativas,
            proximoBpmSugerido,
          };
        }
        return out;
      })(),
      stretchLadderFret: safeStretch,
      stretchCleanStreak: safeStretchStreak,
      stretchPattern: safeStretchPattern,
      stretchSuggestion: safeStretchSuggestion,
      customSongs,
      quizScores: {
        harmony1Best: legacyH1,
        ear1Best: legacyE1,
        harmony1Best100: h100,
        ear1Best100: e100,
      },
      harmonyExamHistory: Array.isArray(raw.harmonyExamHistory)
        ? (raw.harmonyExamHistory as StorageState['harmonyExamHistory'])
        : [],
      earExamHistory: Array.isArray(raw.earExamHistory)
        ? (raw.earExamHistory as StorageState['earExamHistory'])
        : [],
      xp: typeof raw.xp === 'number' && Number.isFinite(raw.xp) ? Math.max(0, Math.round(raw.xp)) : 0,
      streak: isObject(raw.streak)
        ? { ...defaults.streak, ...(raw.streak as Partial<StorageState['streak']>) }
        : defaults.streak,
      unlockedAchievements: isObject(raw.unlockedAchievements)
        ? (raw.unlockedAchievements as Record<string, string>)
        : {},
      tapRhythmBestAccuracy:
        typeof raw.tapRhythmBestAccuracy === 'number' ? raw.tapRhythmBestAccuracy : null,
      intervalHunterCorrect:
        typeof raw.intervalHunterCorrect === 'number' ? raw.intervalHunterCorrect : 0,
      intervalHunterAttempts:
        typeof raw.intervalHunterAttempts === 'number' ? raw.intervalHunterAttempts : 0,
      labChallengeCorrect:
        typeof raw.labChallengeCorrect === 'number' ? raw.labChallengeCorrect : 0,
      labChallengeAttempts:
        typeof raw.labChallengeAttempts === 'number' ? raw.labChallengeAttempts : 0,
      history: Array.isArray(raw.history) ? (raw.history as StorageState['history']) : [],
      settings: isObject(raw.settings)
        ? {
            ...defaults.settings,
            ...(raw.settings as Partial<StorageState['settings']>),
            gChordStyle:
              raw.settings.gChordStyle === 'pincer' ||
              raw.settings.gChordStyle === 'classic' ||
              raw.settings.gChordStyle === 'four_fingers'
                ? raw.settings.gChordStyle
                : defaults.settings.gChordStyle,
          }
        : defaults.settings,
    },
  };
}

export const localStorageAdapter: StorageAdapter = {
  load(): StorageState {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed: unknown = JSON.parse(raw);
      const res = validateAndMigrateState(parsed);
      return res.ok ? res.state : createInitialState();
    } catch {
      return createInitialState();
    }
  },
  save(state: StorageState): boolean {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  },
  reset(): StorageState {
    const fresh = createInitialState();
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // ignore quota error
    }
    return fresh;
  },
};

export function exportStateAsJson(state: StorageState): string {
  return JSON.stringify(state, null, 2);
}

export function triggerJsonDownload(state: StorageState) {
  const json = exportStateAsJson(state);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const d = new Date();
  const stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
  const a = document.createElement('a');
  a.href = url;
  a.download = `violao-lab-backup-${stamp}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedJson(jsonText: string): {
  ok: boolean;
  state?: StorageState;
  error?: string;
} {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    const res = validateAndMigrateState(parsed);
    if (!res.ok) return { ok: false, error: res.error };
    return { ok: true, state: res.state };
  } catch {
    return {
      ok: false,
      error: 'JSON corrompido ou mal formatado. Seus dados atuais foram preservados.',
    };
  }
}

export function mergeSongCatalog(defaultSongs: SongEntry[], customSongs: SongEntry[]): SongEntry[] {
  const map = new Map<string, SongEntry>();
  for (const s of defaultSongs) map.set(s.id, s);
  for (const s of customSongs) map.set(s.id, s);
  return [...map.values()];
}

export function clampDeviceZoomPct(pct: number): number {
  if (!Number.isFinite(pct)) return 100;
  return Math.max(85, Math.min(150, Math.round(pct / 5) * 5));
}

/** Device-only UI zoom (never synced to Supabase so mobile zoom never alters PC). */
export function loadDeviceZoomPct(): number {
  try {
    const raw = window.localStorage.getItem(DEVICE_ZOOM_STORAGE_KEY);
    if (!raw) return 100;
    return clampDeviceZoomPct(Number(raw));
  } catch {
    return 100;
  }
}

export function saveDeviceZoomPct(pct: number): number {
  const clamped = clampDeviceZoomPct(pct);
  try {
    window.localStorage.setItem(DEVICE_ZOOM_STORAGE_KEY, String(clamped));
  } catch {
    // ignore storage errors
  }
  return clamped;
}

export function loadActiveMissionDraft(): ActiveMissionSnapshot | null {
  try {
    const raw = window.localStorage.getItem(ACTIVE_MISSION_DRAFT_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isObject(parsed) || !isObject(parsed.plan) || !Array.isArray(parsed.plan.blocks)) {
      return null;
    }
    const blocoAtual =
      typeof parsed.blocoAtual === 'number' && Number.isFinite(parsed.blocoAtual)
        ? Math.max(0, Math.min(parsed.plan.blocks.length - 1, Math.floor(parsed.blocoAtual)))
        : 0;
    const degrauAtual =
      typeof parsed.degrauAtual === 'number' && Number.isFinite(parsed.degrauAtual)
        ? Math.max(1, Math.min(4, Math.round(parsed.degrauAtual)))
        : 1;
    const tempoRestante =
      typeof parsed.tempoRestante === 'number' && Number.isFinite(parsed.tempoRestante)
        ? Math.max(0, Math.round(parsed.tempoRestante))
        : 60;
    return {
      plan: parsed.plan as unknown as ActiveMissionSnapshot['plan'],
      blocoAtual,
      degrauAtual,
      tempoRestante,
      itensConcluidos: Array.isArray(parsed.itensConcluidos)
        ? parsed.itensConcluidos.filter((x): x is number => typeof x === 'number')
        : [],
      cleanCount: typeof parsed.cleanCount === 'number' ? parsed.cleanCount : 0,
      failCount: typeof parsed.failCount === 'number' ? parsed.failCount : 0,
      fatigueDiverted: Boolean(parsed.fatigueDiverted),
      savedDate: typeof parsed.savedDate === 'string' ? parsed.savedDate : '',
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
    };
  } catch {
    return null;
  }
}

export function saveActiveMissionDraft(snapshot: ActiveMissionSnapshot): void {
  try {
    window.localStorage.setItem(ACTIVE_MISSION_DRAFT_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
}

export function clearActiveMissionDraft(): void {
  try {
    window.localStorage.removeItem(ACTIVE_MISSION_DRAFT_KEY);
  } catch {
    // ignore storage errors
  }
}
