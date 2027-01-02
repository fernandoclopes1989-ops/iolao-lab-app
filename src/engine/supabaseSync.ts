import { createClient, Session, SupabaseClient } from '@supabase/supabase-js';
import { StorageState } from '../types/domain';
import { createInitialState } from './progressEngine';
import { validateAndMigrateState } from './storage';
import {
  AUDIO_VOLUME_STORAGE_KEY,
  CloudExtensions,
  composeCloudPayload,
  extractCloudExtensions,
  loadProfessorState,
  mergeAudioVolume,
  mergePracticeTimes,
  mergeProfessorStates,
  mergeSoloStates,
  readPracticeTime,
  savePracticeTime,
  saveProfessorState,
} from './professorEngine';
import { loadSoloState, saveSoloState } from '../soloLab/soloDrills';
import { audioEngine } from './audioEngine';

export const SUPABASE_STATE_TABLE = 'violao_lab_state';

let cachedStarterItemCount: number | null = null;
function getStarterItemCount(): number {
  if (cachedStarterItemCount === null) {
    cachedStarterItemCount = Object.keys(createInitialState('2026-01-01').items).length;
  }
  return cachedStarterItemCount;
}

export type CloudSyncStatus =
  | 'local_only'
  | 'logged_out'
  | 'syncing'
  | 'synced'
  | 'conflict'
  | 'error';

export interface CloudStateRow {
  user_id: string;
  state: unknown;
  updated_at: string;
}

export interface CloudConflictInfo {
  cloudState: StorageState;
  cloudExtensions?: CloudExtensions;
  cloudUpdatedAt: string;
  localUpdatedAt: string;
  localIsNewer: boolean;
}

export type InitialSyncResolution =
  | { action: 'push_local'; cloudExtensions?: CloudExtensions }
  | { action: 'already_synced'; cloudUpdatedAt: string; cloudExtensions?: CloudExtensions }
  | { action: 'pull_cloud'; cloudState: StorageState; cloudExtensions?: CloudExtensions; cloudUpdatedAt: string }
  | { action: 'conflict'; conflict: CloudConflictInfo };

function readViteEnv(): { url: string; anonKey: string } {
  const env =
    typeof import.meta !== 'undefined'
      ? (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      : undefined;
  return {
    url: (env?.VITE_SUPABASE_URL ?? '').trim(),
    anonKey: (env?.VITE_SUPABASE_ANON_KEY ?? '').trim(),
  };
}

export function isSupabaseConfigured(
  urlOverride?: string,
  anonKeyOverride?: string
): boolean {
  const env = readViteEnv();
  const url = (urlOverride ?? env.url).trim();
  const anonKey = (anonKeyOverride ?? env.anonKey).trim();
  if (!url || !anonKey) return false;
  if (anonKey.length < 20 || /YOUR_SUPABASE|SEU_SUPABASE/i.test(url + anonKey)) {
    return false;
  }
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

let cachedClient: SupabaseClient | null | undefined;

export function getSupabaseClient(): SupabaseClient | null {
  if (cachedClient !== undefined) return cachedClient;
  if (!isSupabaseConfigured()) {
    cachedClient = null;
    return null;
  }
  const { url, anonKey } = readViteEnv();
  try {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    });
    return cachedClient;
  } catch {
    cachedClient = null;
    return null;
  }
}

/**
 * Checks whether the device has real user progress/edits beyond a brand-new initial state.
 */
export function hasMeaningfulLocalProgress(s: StorageState): boolean {
  if (s.xp > 0) return true;
  if (s.currentPhase !== 1) return true;
  if (Object.keys(s.lessons).length > 0) return true;
  if (s.harmonyExamHistory.length > 0 || s.earExamHistory.length > 0) return true;
  if (
    s.quizScores.harmony1Best !== null ||
    s.quizScores.ear1Best !== null ||
    s.quizScores.harmony1Best100 !== null ||
    s.quizScores.ear1Best100 !== null
  ) {
    return true;
  }
  if (s.customSongs.length > 0) return true;
  if (Object.keys(s.unlockedAchievements).length > 0) return true;
  if (s.history.length > 0) return true;
  if (s.streak.current > 0 || s.streak.best > 0) return true;
  if (s.stretchLadderFret !== 7 || s.stretchPattern !== '1-2-3' || s.stretchCleanStreak > 0) return true;
  if (Object.keys(s.permBpmRecords).length > 0 || Object.keys(s.oneMinChangeRecords).length > 0) return true;
  if (Object.keys(s.bpmProgress ?? {}).length > 0) return true;
  if (s.tapRhythmBestAccuracy !== null || s.intervalHunterAttempts > 0 || s.labChallengeAttempts > 0) return true;
  if (Object.values(s.earStats).some((e) => e.attempts > 0)) return true;
  const itemValues = Object.values(s.items);
  if (itemValues.length !== getStarterItemCount()) return true; // e.g., user explicitly cleared or added items in Vault
  if (
    itemValues.some(
      (it) =>
        it.consecutiveCleanToday > 0 ||
        Object.values(it.symptomCounts).some((count) => count > 0)
    )
  ) {
    return true;
  }
  return false;
}

/** Stable structural signature (ignores `lastUpdated` clock jitter) for conflict detection. */
export function canonicalStateSignature(s: StorageState): string {
  return JSON.stringify({
    schemaVersion: s.schemaVersion,
    currentPhase: s.currentPhase,
    missionMinutes: s.missionMinutes,
    items: s.items,
    lessons: s.lessons,
    earStats: s.earStats,
    permBpmRecords: s.permBpmRecords,
    oneMinChangeRecords: s.oneMinChangeRecords,
    bpmProgress: s.bpmProgress ?? {},
    stretchLadderFret: s.stretchLadderFret,
    stretchCleanStreak: s.stretchCleanStreak,
    stretchPattern: s.stretchPattern,
    customSongs: s.customSongs,
    quizScores: s.quizScores,
    harmonyExamHistory: s.harmonyExamHistory,
    earExamHistory: s.earExamHistory,
    xp: s.xp,
    streak: s.streak,
    unlockedAchievements: s.unlockedAchievements,
    tapRhythmBestAccuracy: s.tapRhythmBestAccuracy,
    intervalHunterCorrect: s.intervalHunterCorrect,
    intervalHunterAttempts: s.intervalHunterAttempts,
    labChallengeCorrect: s.labChallengeCorrect,
    labChallengeAttempts: s.labChallengeAttempts,
    history: s.history,
    settings: s.settings,
  });
}

export function readLocalCloudExtensions(): CloudExtensions {
  let audioVolumePct: number | undefined;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = Number(window.localStorage.getItem(AUDIO_VOLUME_STORAGE_KEY));
      if (Number.isFinite(saved) && saved >= 30 && saved <= 200) {
        audioVolumePct = Math.round(saved);
      }
    }
  } catch {
    // ignore
  }
  return {
    soloLab: loadSoloState(),
    audioVolumePct,
    practiceTime: readPracticeTime(),
    professor: loadProfessorState(),
  };
}

export function mergeCloudExtensions(
  localExt: CloudExtensions | undefined,
  cloudRaw: unknown
): CloudExtensions {
  const cloudExt = extractCloudExtensions(cloudRaw);
  const localSolo = localExt?.soloLab ?? loadSoloState();
  const localPractice = localExt?.practiceTime ?? readPracticeTime();
  const localProf = localExt?.professor ?? loadProfessorState();

  return {
    soloLab: mergeSoloStates(localSolo, cloudExt.soloLab),
    audioVolumePct: mergeAudioVolume(localExt?.audioVolumePct, cloudExt.audioVolumePct),
    practiceTime: mergePracticeTimes(localPractice, cloudExt.practiceTime),
    professor: mergeProfessorStates(localProf, cloudExt.professor),
  };
}

export function applyMergedCloudExtensions(merged: CloudExtensions): CloudExtensions {
  if (merged.soloLab) {
    saveSoloState(merged.soloLab);
  }
  if (merged.practiceTime) {
    savePracticeTime(merged.practiceTime);
  }
  if (merged.professor) {
    saveProfessorState(merged.professor);
  }
  if (typeof merged.audioVolumePct === 'number' && Number.isFinite(merged.audioVolumePct)) {
    const safeVol = Math.max(30, Math.min(200, Math.round(merged.audioVolumePct)));
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(AUDIO_VOLUME_STORAGE_KEY, String(safeVol));
      }
    } catch {
      // ignore
    }
    audioEngine.setVolumeBoostPct(safeVol);
  }
  return merged;
}

export function resolveInitialCloudSync(
  localState: StorageState,
  cloudRow: CloudStateRow | null,
  localExtensions?: CloudExtensions
): InitialSyncResolution {
  const mergedExtensions = cloudRow
    ? mergeCloudExtensions(localExtensions, cloudRow.state)
    : localExtensions;

  if (!cloudRow) {
    return { action: 'push_local', cloudExtensions: mergedExtensions };
  }
  const migrated = validateAndMigrateState(cloudRow.state);
  if (!migrated.ok) {
    return { action: 'push_local', cloudExtensions: mergedExtensions };
  }
  const cloudState = migrated.state;
  const localHasProgress = hasMeaningfulLocalProgress(localState);
  const cloudHasProgress = hasMeaningfulLocalProgress(cloudState);

  if (!localHasProgress && !cloudHasProgress) {
    return {
      action: 'already_synced',
      cloudUpdatedAt: cloudRow.updated_at,
      cloudExtensions: mergedExtensions,
    };
  }

  if (canonicalStateSignature(localState) === canonicalStateSignature(cloudState)) {
    return {
      action: 'already_synced',
      cloudUpdatedAt: cloudRow.updated_at,
      cloudExtensions: mergedExtensions,
    };
  }

  if (!localHasProgress && cloudHasProgress) {
    return {
      action: 'pull_cloud',
      cloudState,
      cloudExtensions: mergedExtensions,
      cloudUpdatedAt: cloudRow.updated_at,
    };
  }

  const localMs = Date.parse(localState.lastUpdated);
  const cloudMs = Date.parse(cloudRow.updated_at);
  const localIsNewer = Number.isFinite(localMs) && Number.isFinite(cloudMs) ? localMs > cloudMs : true;

  return {
    action: 'conflict',
    conflict: {
      cloudState,
      cloudExtensions: mergedExtensions,
      cloudUpdatedAt: cloudRow.updated_at,
      localUpdatedAt: localState.lastUpdated,
      localIsNewer,
    },
  };
}

export function summarizeProgressCounts(s: StorageState): {
  xp: number;
  lessonsDone: number;
  examsDone: number;
} {
  return {
    xp: s.xp,
    lessonsDone: Object.keys(s.lessons).length,
    examsDone: s.harmonyExamHistory.length + s.earExamHistory.length,
  };
}

export function mapAuthErrorPt(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'E-mail ou senha incorretos.';
  if (m.includes('email not confirmed')) return 'Confirme seu e-mail antes de entrar (verifique sua caixa de entrada).';
  if (m.includes('already registered')) return 'Este e-mail já possui conta. Clique em "Entrar".';
  if (m.includes('password should be at least')) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (m.includes('unable to validate email')) return 'Informe um endereço de e-mail válido.';
  if (m.includes('rate limit')) return 'Muitas tentativas em sequência. Aguarde alguns instantes.';
  return message;
}

export async function fetchCloudState(
  client: SupabaseClient,
  userId: string
): Promise<{ row: CloudStateRow | null; error?: string }> {
  const { data, error } = await client
    .from(SUPABASE_STATE_TABLE)
    .select('user_id, state, updated_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    return { row: null, error: error.message };
  }
  return { row: (data as CloudStateRow | null) ?? null };
}

export async function upsertCloudState(
  client: SupabaseClient,
  userId: string,
  state: StorageState,
  extensions?: CloudExtensions
): Promise<{ ok: boolean; updatedAt?: string; error?: string }> {
  const nowIso = new Date().toISOString();
  const ext = extensions ?? readLocalCloudExtensions();
  const unifiedState = composeCloudPayload(state, ext);
  const payload = {
    user_id: userId,
    state: unifiedState,
    updated_at: nowIso,
  };
  const { error } = await client
    .from(SUPABASE_STATE_TABLE)
    .upsert(payload, { onConflict: 'user_id' });

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true, updatedAt: nowIso };
}

export type SupabaseSession = Session;
