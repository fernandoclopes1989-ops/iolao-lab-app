import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Volume2,
} from 'lucide-react';
import {
  ActiveMissionSnapshot,
  BpmEvaluation,
  RightHandPattern,
  SessionPlan,
  StorageState,
  SymptomTag,
} from '../../types/domain';
import {
  SYMPTOM_LABELS,
  getBpmProgressKey,
  recordBpmEvaluation,
  recordEarAttempt,
  recordPracticeFeedback,
  touchStreak,
} from '../../engine/progressEngine';
import { getChordById, getChordBySymbol } from '../../data/chords';
import { getPatternById } from '../../data/patterns';
import { CURRICULUM_LESSONS } from '../../data/curriculum';
import { INLINE_EAR_BANK, InlineEarQuestion } from '../../data/exams';
import {
  getBlock2SrsQuickGuide,
  getBlock5VaultQuickGuide,
} from '../../data/quickGuides';
import { audioEngine } from '../../engine/audioEngine';
import { getLocalDateString } from '../../data/musicTheory';
import { SwapXRaySVG } from '../visuals/SwapXRaySVG';
import { PendulumSVG } from '../visuals/PendulumSVG';
import { ChordDiagramMini } from '../visuals/ChordDiagramMini';
import { TactileStepper } from '../ui/TactileStepper';
import { BpmProgressControls } from '../ui/BpmProgressControls';
import { QuickGuideCard } from '../ui/QuickGuideCard';
import { BeatCompassoStrip } from '../ui/BeatCompassoStrip';
import { WarmupTwoParts } from './WarmupTwoParts';
import { LessonBodyPanel } from './LessonBodyPanel';

interface SessionRunnerViewProps {
  plan: SessionPlan;
  state: StorageState;
  initialSnapshot?: ActiveMissionSnapshot | null;
  onSaveSnapshot?: (snapshot: ActiveMissionSnapshot) => void;
  onMissionComplete?: () => void;
  onUpdateState: (updater: (prev: StorageState) => StorageState) => void;
  onClose: () => void;
  onJumpToEar: () => void;
  onJumpToExplore: () => void;
  onOpenLesson?: (lessonId: string) => void;
}

export { INLINE_EAR_BANK };
export type { InlineEarQuestion };

function drawVariedEarQuestions(excludeIds: string[] = []): InlineEarQuestion[] {
  const pool = INLINE_EAR_BANK.filter((q) => !excludeIds.includes(q.id));
  const source = pool.length >= 4 ? [...pool] : [...INLINE_EAR_BANK];
  for (let i = source.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [source[i], source[j]] = [source[j], source[i]];
  }
  return source.slice(0, 4);
}

const VAULT_DOWN1_PATTERN: RightHandPattern = {
  id: 'vault_down1',
  kind: 'strum',
  order: 0,
  name: '1 descida no Tempo 1',
  shortName: 'Tempo 1 ↓',
  phase: 1,
  timeSignature: '4/4',
  defaultFeel: 'straight',
  defaultBpm: 64,
  zoneHint: 'Toque todas as cordas válidas no tempo 1',
  techniqueTip: 'Uma batida limpa para baixo no Tempo 1; tempos 2–4 servem para aliviar e trocar.',
  exampleSongs: [],
  steps: [
    { label: '1', beatIndex: 0, subdivision: 0, action: 'D', zone: 'cheio', accent: true },
    { label: '2', beatIndex: 1, subdivision: 0, action: 'ghostD', zone: 'cheio' },
    { label: '3', beatIndex: 2, subdivision: 0, action: 'ghostD', zone: 'cheio' },
    { label: '4', beatIndex: 3, subdivision: 0, action: 'ghostD', zone: 'cheio' },
  ],
};

const VAULT_DOWN4_PATTERN: RightHandPattern = {
  id: 'vault_down4',
  kind: 'strum',
  order: 0,
  name: '4 descidas (1–2–3–4)',
  shortName: '4 Descidas ↓',
  phase: 1,
  timeSignature: '4/4',
  defaultFeel: 'straight',
  defaultBpm: 64,
  zoneHint: 'Quatro descidas constantes em todas as cordas válidas',
  techniqueTip: 'Quatro batidas limpas para baixo por compasso alternando os dois acordes do Cofre.',
  exampleSongs: [],
  steps: [
    { label: '1', beatIndex: 0, subdivision: 0, action: 'D', zone: 'cheio', accent: true },
    { label: '2', beatIndex: 1, subdivision: 0, action: 'D', zone: 'cheio' },
    { label: '3', beatIndex: 2, subdivision: 0, action: 'D', zone: 'cheio' },
    { label: '4', beatIndex: 3, subdivision: 0, action: 'D', zone: 'cheio' },
  ],
};

const LEFT_SYMPTOMS: SymptomTag[] = [
  'limpo',
  'travou_troca',
  'abafou',
  'abertura',
  'escadinha',
  'pestana',
];

const PRACTICE_TIME_STORAGE_KEY = 'violao_lab_practice_time_v1';
const VOLUME_OPTIONS = [70, 100, 130, 160] as const;
type BackingStyle = 'groove_pop' | 'groove_balada' | 'groove_bossa' | 'click';
const GROOVE_OPTIONS: Array<{ id: BackingStyle; label: string }> = [
  { id: 'groove_pop', label: 'Pop/Rock' },
  { id: 'groove_balada', label: 'Balada' },
  { id: 'groove_bossa', label: 'MPB' },
  { id: 'click', label: 'Só Clique' },
];

interface PracticeTimeStorage {
  version: 1;
  totalSeconds: number;
  byBlockKind: Record<string, number>;
  sessions: Array<{ date: string; seconds: number; mode: string }>;
}

function loadPracticeTimeStorage(): PracticeTimeStorage {
  try {
    const raw = window.localStorage.getItem(PRACTICE_TIME_STORAGE_KEY);
    if (!raw) return { version: 1, totalSeconds: 0, byBlockKind: {}, sessions: [] };
    const parsed = JSON.parse(raw) as Partial<PracticeTimeStorage>;
    return {
      version: 1,
      totalSeconds: typeof parsed.totalSeconds === 'number' && Number.isFinite(parsed.totalSeconds) ? parsed.totalSeconds : 0,
      byBlockKind: parsed.byBlockKind && typeof parsed.byBlockKind === 'object' ? parsed.byBlockKind : {},
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions.slice(0, 60) : [],
    };
  } catch {
    return { version: 1, totalSeconds: 0, byBlockKind: {}, sessions: [] };
  }
}

function persistPracticeTimeDelta(blockKind: string, deltaSeconds: number, mode: string, recordSession = false) {
  if (deltaSeconds <= 0 && !recordSession) return;
  try {
    const current = loadPracticeTimeStorage();
    const safeDelta = Math.max(0, Math.round(deltaSeconds));
    const next: PracticeTimeStorage = {
      version: 1,
      totalSeconds: current.totalSeconds + safeDelta,
      byBlockKind: {
        ...current.byBlockKind,
        [blockKind]: (current.byBlockKind[blockKind] ?? 0) + safeDelta,
      },
      sessions: recordSession
        ? [
            { date: getLocalDateString(), seconds: safeDelta, mode },
            ...current.sessions,
          ].slice(0, 60)
        : current.sessions,
    };
    window.localStorage.setItem(PRACTICE_TIME_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota / private mode errors
  }
}

function resolveChordSafe(raw?: string | null) {
  const cleaned = typeof raw === 'string' ? raw.trim() : '';
  if (!cleaned) return undefined;
  return getChordById(cleaned) ?? getChordBySymbol(cleaned);
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const SessionRunnerView: React.FC<SessionRunnerViewProps> = ({
  plan,
  state,
  initialSnapshot,
  onSaveSnapshot,
  onMissionComplete,
  onUpdateState,
  onClose,
  onJumpToEar,
  onJumpToExplore,
  onOpenLesson,
}) => {
  const initialBlockIdx = Math.max(
    0,
    Math.min(plan.blocks.length - 1, initialSnapshot?.blocoAtual ?? 0)
  );
  const [blockIdx, setBlockIdx] = useState(initialBlockIdx);
  const [degrauAtual, setDegrauAtual] = useState<number>(initialSnapshot?.degrauAtual ?? 1);
  const [completedBlockIndices, setCompletedBlockIndices] = useState<number[]>(
    initialSnapshot?.itensConcluidos ?? []
  );
  const [remainingSec, setRemainingSec] = useState(
    initialSnapshot?.tempoRestante ?? plan.blocks[initialBlockIdx]?.durationSec ?? 60
  );
  const [timerRunning, setTimerRunning] = useState(false);
  const [fatigueDiverted, setFatigueDiverted] = useState(
    initialSnapshot?.fatigueDiverted ?? false
  );
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [lastSymptomFeedback, setLastSymptomFeedback] = useState<{
    symptom: SymptomTag;
    messagePt: string;
    count: number;
  } | null>(null);
  const [metroPlaying, setMetroPlaying] = useState(false);
  const [metroPaused, setMetroPaused] = useState(false);
  const [metroCountIn, setMetroCountIn] = useState(false);
  const [metroClickOn, setMetroClickOn] = useState<boolean>(state.settings.metronomeEnabled);
  const [metroGuideOn, setMetroGuideOn] = useState<boolean>(state.settings.guitarGuideEnabled);
  const [backingStyle, setBackingStyle] = useState<BackingStyle>('groove_pop');
  const [backingEnabled, setBackingEnabled] = useState<boolean>(true);
  const [volumePct, setVolumePct] = useState<number>(() => audioEngine.getVolumeBoostPct());
  const [readyToEvaluateBpm, setReadyToEvaluateBpm] = useState(false);
  const [bpmEvalMsg, setBpmEvalMsg] = useState<string | null>(null);
  const [bpm, setBpm] = useState(64);
  const [activeBarIdx, setActiveBarIdx] = useState(0);
  const [activeBeatInBar, setActiveBeatInBar] = useState(0);
  const [srsManualIdx, setSrsManualIdx] = useState<0 | 1>(0);
  const [srsMode, setSrsMode] = useState<'down1' | 'down4' | 'pick'>('down4');
  const [srsShowIntervals, setSrsShowIntervals] = useState(false);
  const [vaultStrokeMode, setVaultStrokeMode] = useState<'down1' | 'down4'>('down1');
  const [sessionDone, setSessionDone] = useState(false);
  const [cleanCount, setCleanCount] = useState(initialSnapshot?.cleanCount ?? 0);
  const [failCount, setFailCount] = useState(initialSnapshot?.failCount ?? 0);
  const [sessionActiveSec, setSessionActiveSec] = useState(0);

  const [earQuestions, setEarQuestions] = useState<InlineEarQuestion[]>(() => drawVariedEarQuestions());
  const [earStep, setEarStep] = useState(0);
  const [earCorrect, setEarCorrect] = useState(0);
  const [earMsg, setEarMsg] = useState<string | null>(null);
  const [earPlayed, setEarPlayed] = useState(false);

  const rafRef = useRef<number | null>(null);
  const unsavedActiveSecRef = useRef(0);
  const totalActiveSecRef = useRef(0);

  const block = plan.blocks[Math.min(blockIdx, plan.blocks.length - 1)];
  const focusItem = block.itemId ? state.items[block.itemId] : undefined;
  const pattern = block.patternId ? getPatternById(block.patternId) : undefined;
  const srsActivePattern: RightHandPattern = useMemo(() => {
    if (srsMode === 'down1') return VAULT_DOWN1_PATTERN;
    if (srsMode === 'pick') return getPatternById('pick_pima_solto') ?? VAULT_DOWN4_PATTERN;
    return VAULT_DOWN4_PATTERN;
  }, [srsMode]);
  const vaultActivePattern: RightHandPattern =
    vaultStrokeMode === 'down1' ? VAULT_DOWN1_PATTERN : VAULT_DOWN4_PATTERN;
  const chordA = block.chordPair ? resolveChordSafe(block.chordPair[0]) : undefined;
  const chordB = block.chordPair ? resolveChordSafe(block.chordPair[1]) : undefined;
  const realPairLabel =
    chordA && chordB && chordB.id !== chordA.id
      ? `${chordA.symbol} ↔ ${chordB.symbol}`
      : chordA?.symbol ?? focusItem?.label ?? 'Par da sessão';
  const effectiveFeedbackTargetId = block.itemId
    ? block.itemId
    : chordA && chordB && chordB.id !== chordA.id
      ? `pair_${chordA.id.toLowerCase()}_${chordB.id.toLowerCase()}`
      : undefined;

  const blockBpmKey = getBpmProgressKey(
    block.itemId ??
      (block.kind === 'srs'
        ? chordA && chordB
          ? `srs_${chordA.id.toLowerCase()}_${chordB.id.toLowerCase()}`
          : 'srs_em_d'
        : block.kind === 'vault' || block.kind === 'focus'
          ? 'pair_c_g'
          : block.lessonId ?? block.id)
  );
  const blockBpmEntry = state.bpmProgress?.[blockBpmKey];

  const blockLesson = useMemo(() => {
    if (block.kind !== 'lesson') return undefined;
    return (
      CURRICULUM_LESSONS.find((l) => l.id === block.lessonId) ??
      CURRICULUM_LESSONS[0]
    );
  }, [block.kind, block.lessonId]);

  const buildSnapshot = (): ActiveMissionSnapshot => ({
    plan,
    blocoAtual: blockIdx,
    degrauAtual,
    tempoRestante: remainingSec,
    itensConcluidos: completedBlockIndices,
    cleanCount,
    failCount,
    fatigueDiverted,
    savedDate: getLocalDateString(),
    savedAt: new Date().toISOString(),
  });

  useEffect(() => {
    if (sessionDone) return;
    onSaveSnapshot?.(buildSnapshot());
  }, [blockIdx, degrauAtual, remainingSec, completedBlockIndices, cleanCount, failCount, fatigueDiverted, sessionDone]);

  const flushPracticeTime = (recordSession = false) => {
    const delta = unsavedActiveSecRef.current;
    unsavedActiveSecRef.current = 0;
    if (recordSession) {
      persistPracticeTimeDelta(block.kind, delta, plan.mode, true);
    } else if (delta > 0) {
      persistPracticeTimeDelta(block.kind, delta, plan.mode, false);
    }
  };

  const stopSyncedMetro = (markEvaluatable = false) => {
    audioEngine.stopMetronome();
    setMetroPlaying(false);
    setMetroPaused(false);
    setMetroCountIn(false);
    if (markEvaluatable) setReadyToEvaluateBpm(true);
    setActiveBarIdx(0);
    setActiveBeatInBar(0);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => {
    const savedSuggested = state.bpmProgress?.[blockBpmKey]?.proximoBpmSugerido;
    if (block.kind === 'vault' || block.kind === 'focus') {
      setBpm(savedSuggested ?? focusItem?.currentBpm ?? 64);
    } else {
      setBpm(savedSuggested ?? focusItem?.currentBpm ?? pattern?.defaultBpm ?? 68);
    }
    setReadyToEvaluateBpm(false);
    setBpmEvalMsg(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blockIdx, block.kind, blockBpmKey]);

  // Countdown timer + real practiced-time counter (counts ONLY while active/playing)
  useEffect(() => {
    if ((!timerRunning && !metroPlaying) || sessionDone) return;
    const id = window.setInterval(() => {
      if (timerRunning) {
        setRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
      }
      unsavedActiveSecRef.current += 1;
      totalActiveSecRef.current += 1;
      setSessionActiveSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, metroPlaying, sessionDone]);

  useEffect(() => {
    return () => {
      flushPracticeTime(false);
      stopSyncedMetro(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startMetroRaf = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const tick = () => {
      const ev = audioEngine.getActiveBeatEvent();
      if (ev) {
        setMetroCountIn(ev.isCountIn);
        setActiveBeatInBar(ev.beatInBar);
        if (!ev.isCountIn) {
          setActiveBarIdx(ev.barIndex);
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const startAlternatingMetro = (pat: RightHandPattern | null) => {
    setReadyToEvaluateBpm(false);
    const chords = [chordA, chordB].filter((c): c is NonNullable<typeof c> => Boolean(c));
    audioEngine.startMetronome({
      bpm,
      timeSignature: pat?.timeSignature ?? '4/4',
      feel: pat?.defaultFeel ?? 'straight',
      gapClick: 'off',
      countInBars: state.settings.countInBars,
      metronomeEnabled: metroClickOn,
      guitarGuideEnabled: metroGuideOn,
      backingStyle,
      backingEnabled,
      pattern: pat,
      activeChord: chords[0] ?? null,
      chordProvider: (barIdx) => {
        if (chords.length === 0) return null;
        return chords[barIdx % chords.length];
      },
    });
    setMetroPlaying(true);
    setMetroPaused(false);
    setTimerRunning(true);
    startMetroRaf();
  };

  const pauseSyncedMetro = () => {
    audioEngine.pauseMetronome();
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    setMetroPlaying(false);
    setMetroPaused(true);
    setTimerRunning(false);
    setReadyToEvaluateBpm(true);
  };

  const resumeSyncedMetro = () => {
    audioEngine.resumeMetronome();
    setMetroPaused(false);
    setMetroPlaying(true);
    setTimerRunning(true);
    startMetroRaf();
  };

  const toggleSrsMetro = () => {
    if (metroPlaying) {
      pauseSyncedMetro();
      return;
    }
    if (metroPaused) {
      resumeSyncedMetro();
      return;
    }
    startAlternatingMetro(srsActivePattern);
  };

  const toggleVaultMetro = () => {
    if (metroPlaying) {
      pauseSyncedMetro();
      return;
    }
    if (metroPaused) {
      resumeSyncedMetro();
      return;
    }
    startAlternatingMetro(vaultActivePattern);
  };

  const handleVolumeChange = (pct: number) => {
    setVolumePct(pct);
    audioEngine.setVolumeBoostPct(pct);
  };

  const handleBlockBpmEval = (evaluation: BpmEvaluation) => {
    const preview = recordBpmEvaluation(state, blockBpmKey, bpm, evaluation, {
      syncItemId: block.itemId,
    });
    onUpdateState((prev) =>
      recordBpmEvaluation(prev, blockBpmKey, bpm, evaluation, {
        syncItemId: block.itemId,
      }).state
    );
    setBpm(preview.entry.proximoBpmSugerido);
    setBpmEvalMsg(preview.messagePt);
    setReadyToEvaluateBpm(false);
  };

  useEffect(() => {
    if (metroPlaying || metroPaused) {
      const pat =
        block.kind === 'vault' || block.kind === 'focus'
          ? vaultActivePattern
          : block.kind === 'srs'
            ? srsActivePattern
            : undefined;
      audioEngine.updateMetronomeConfig({
        bpm,
        metronomeEnabled: metroClickOn,
        guitarGuideEnabled: metroGuideOn,
        backingStyle,
        backingEnabled,
        ...(pat ? { pattern: pat, timeSignature: pat.timeSignature, feel: pat.defaultFeel } : {}),
      });
    }
  }, [bpm, metroPlaying, metroPaused, metroClickOn, metroGuideOn, backingStyle, backingEnabled, vaultActivePattern, srsActivePattern, block.kind]);

  const toggleMetroClick = () => {
    setMetroClickOn((prev) => {
      const next = !prev;
      onUpdateState((s) => ({ ...s, settings: { ...s.settings, metronomeEnabled: next } }));
      return next;
    });
  };

  const toggleMetroGuide = () => {
    setMetroGuideOn((prev) => {
      const next = !prev;
      onUpdateState((s) => ({ ...s, settings: { ...s.settings, guitarGuideEnabled: next } }));
      return next;
    });
  };

  const handleGoBlock = (idx: number, markCurrentCompleted = false) => {
    const safeIdx = Math.max(0, Math.min(plan.blocks.length - 1, idx));
    flushPracticeTime(false);
    stopSyncedMetro(false);
    setTimerRunning(false);
    if (markCurrentCompleted) {
      setCompletedBlockIndices((prev) => (prev.includes(blockIdx) ? prev : [...prev, blockIdx]));
    }
    setBlockIdx(safeIdx);
    setDegrauAtual(1);
    setRemainingSec(plan.blocks[safeIdx]?.durationSec ?? 60);
    setFeedbackBanner(null);
    setLastSymptomFeedback(null);
    setSrsManualIdx(0);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleFeedback = (symptom: SymptomTag) => {
    const targetId = effectiveFeedbackTargetId;
    if (targetId && state.items[targetId]) {
      const preview = recordPracticeFeedback(state, targetId, symptom, { sessionBpm: bpm });
      onUpdateState((prev) => recordPracticeFeedback(prev, targetId, symptom, { sessionBpm: bpm }).state);

      if (symptom === 'limpo') setCleanCount((c) => c + 1);
      else setFailCount((f) => f + 1);

      setFeedbackBanner(preview.messagePt);
      setLastSymptomFeedback((prev) => ({
        symptom,
        messagePt: preview.messagePt,
        count: (prev?.symptom === symptom ? prev.count : 0) + 1,
      }));

      if (preview.triggeredFatigueValve) {
        setFatigueDiverted(true);
        stopSyncedMetro();
        const earIdx = plan.blocks.findIndex((b) => !b.requiresPhysical);
        if (earIdx >= 0) handleGoBlock(earIdx);
      }
      return;
    }

    // Warmup/unregistered pair (e.g., Em ↔ D when no review is overdue) — never mutate C ↔ G!
    if (symptom === 'limpo') setCleanCount((c) => c + 1);
    else setFailCount((f) => f + 1);

    const honestMsg =
      symptom === 'limpo'
        ? `Passada limpa registrada em ${realPairLabel} (aquecimento de revisão).`
        : `Sintoma "${SYMPTOM_LABELS[symptom]}" anotado em ${realPairLabel} (sem alterar outro par do Cofre).`;

    setFeedbackBanner(honestMsg);
    setLastSymptomFeedback((prev) => ({
      symptom,
      messagePt: honestMsg,
      count: (prev?.symptom === symptom ? prev.count : 0) + 1,
    }));
  };

  const handleNext = () => {
    if (blockIdx + 1 >= plan.blocks.length) {
      flushPracticeTime(true);
      stopSyncedMetro(false);
      setTimerRunning(false);
      setSessionDone(true);
      onMissionComplete?.();
      const recordedSec = Math.max(1, totalActiveSecRef.current);
      onUpdateState((prev) => {
        const xpBonus = 60;
        const next: StorageState = {
          ...prev,
          xp: prev.xp + xpBonus,
          history: [
            {
              id: `h_${Date.now()}`,
              date: getLocalDateString(),
              durationSec: recordedSec,
              mode: plan.mode,
              focusLabel: block.title,
              cleanCount,
              failCount,
              fatigueTriggered: fatigueDiverted,
              xpEarned: xpBonus,
            },
            ...prev.history,
          ].slice(0, 60),
        };
        return touchStreak(next);
      });
      return;
    }
    handleGoBlock(blockIdx + 1, true);
  };

  if (sessionDone) {
    return (
      <div className="max-w-xl mx-auto rounded-2xl bg-[#141B24] border border-[#243040] p-6 text-center space-y-4">
        <CheckCircle2 className="w-12 h-12 text-[#34D399] mx-auto" aria-hidden="true" />
        <h2 className="text-2xl font-bold text-[#F4F1EA]">Missão concluída! (+60 XP)</h2>
        <p className="text-sm text-[#9BA6B2] leading-relaxed">
          {fatigueDiverted
            ? 'Você respeitou a Válvula Anti-Fadiga e desviou para ouvido/teoria. Ótima evolução sem tensão!'
            : `Você registrou ${cleanCount} passada(s) limpa(s) com revisão espaçada atualizada.`}
        </p>
        <p className="text-xs font-mono text-[#38BDF8]" data-testid="mission-recorded-time">
          Tempo ativo praticado: {formatClock(sessionActiveSec)}
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 px-5 rounded-xl bg-[#FF8A00] text-[#0B0F14] font-bold text-sm cursor-pointer"
          >
            Voltar para Hoje
          </button>
          <button
            type="button"
            onClick={onJumpToEar}
            className="h-11 px-5 rounded-xl bg-[#1B2431] border border-[#243040] text-sm font-semibold text-[#F4F1EA] cursor-pointer"
          >
            Ir para Ouvido & Provas
          </button>
        </div>
      </div>
    );
  }

  // Active chord index in alternating 2-chord blocks (Bloco 2 & Bloco 5)
  const srsActiveIdx: 0 | 1 =
    chordA && chordB && chordB.id !== chordA.id
      ? metroPlaying || metroPaused
        ? ((activeBarIdx % 2) as 0 | 1)
        : srsManualIdx
      : 0;
  const srsActiveChord = srsActiveIdx === 1 && chordB ? chordB : chordA;

  const vaultHighlight: 'A' | 'B' | null =
    (metroPlaying || metroPaused) && chordA && chordB
      ? activeBarIdx % 2 === 0
        ? 'A'
        : 'B'
      : null;
  const vaultCurrentChord = vaultHighlight === 'B' && chordB ? chordB : chordA;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            stopSyncedMetro();
            onClose();
          }}
          className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-medium text-[#F4F1EA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Sair da missão
        </button>

        <div className="flex items-center gap-1.5">
          {plan.blocks.map((b, i) => (
            <button
              key={b.id}
              type="button"
              onClick={() => handleGoBlock(i)}
              className={`h-2.5 rounded-full transition-all cursor-pointer ${
                i === blockIdx ? 'w-7 bg-[#FF8A00]' : i < blockIdx ? 'w-2.5 bg-[#34D399]' : 'w-2.5 bg-[#243040]'
              }`}
              aria-label={`Bloco ${i + 1}: ${b.title}`}
            />
          ))}
        </div>

        <span className="text-xs font-mono text-[#9BA6B2] tabular-nums">
          Bloco {blockIdx + 1}/{plan.blocks.length}
        </span>
      </div>

      {fatigueDiverted && (
        <div
          role="alert"
          className="rounded-xl bg-[#2D1F11] border border-[#FBBF24]/60 p-4 flex items-start gap-3 text-sm text-[#FDE68A]"
        >
          <ShieldAlert className="w-5 h-5 text-[#FBBF24] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <strong>Válvula Anti-Fadiga ativada:</strong> Mão fadigada — forçar agora gera tensão. Desviando para Ouvido!
          </div>
        </div>
      )}

      {feedbackBanner && !fatigueDiverted && (
        <div className="rounded-xl bg-[#102420] border border-[#34D399]/50 p-3.5 text-sm text-[#A7F3D0]">
          {feedbackBanner}
        </div>
      )}

      {/* Sticky block header + timer bar right below AppShell h-14 header */}
      <div
        data-testid="mission-sticky-header"
        className="sticky top-14 z-30 rounded-2xl bg-[#141B24]/95 backdrop-blur border border-[#243040] px-4 py-3 shadow-lg flex flex-wrap items-center justify-between gap-3"
      >
        <div className="min-w-0">
          <p className="text-[11px] text-[#FF8A00] font-mono">
            Missão {plan.mode} · Bloco {block.order} · Ativo: {formatClock(sessionActiveSec)}
          </p>
          <h2 className="text-base sm:text-xl font-bold text-[#F4F1EA] truncate">{block.title}</h2>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div
            data-testid="mission-block-timer"
            className="font-mono text-xl sm:text-2xl font-bold tabular-nums text-[#F4F1EA] bg-[#10161F] border border-[#243040] px-3 py-1.5 rounded-xl"
          >
            {formatClock(remainingSec)}
          </div>
          <button
            type="button"
            onClick={() => {
              if (metroPlaying) {
                pauseSyncedMetro();
              } else if (metroPaused && !timerRunning) {
                setTimerRunning(true);
              } else {
                setTimerRunning((r) => !r);
              }
            }}
            className={`h-10 px-3 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer ${
              timerRunning ? 'bg-[#FBBF24] text-[#0B0F14]' : 'bg-[#FF8A00] text-[#0B0F14]'
            }`}
            aria-label={timerRunning ? 'Pausar' : 'Iniciar'}
          >
            {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            <span className="hidden sm:inline">
              {timerRunning ? 'Pausar' : remainingSec < block.durationSec ? 'Continuar' : 'Iniciar'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              stopSyncedMetro(false);
              setTimerRunning(false);
              setRemainingSec(block.durationSec);
            }}
            className="h-10 w-10 rounded-xl bg-[#10161F] border border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA] inline-flex items-center justify-center cursor-pointer"
            aria-label="Reiniciar tempo"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 sm:p-5 space-y-4">
        <div className="space-y-1">
          <p className="text-xs sm:text-sm text-[#9BA6B2]">{block.description}</p>
          <p className="text-sm text-[#F4F1EA] leading-relaxed">{block.instruction}</p>
        </div>

        {/* BLOCO 1: 2-part Warmup */}
        {block.kind === 'warmup' && (
          <WarmupTwoParts
            state={state}
            onUpdateState={onUpdateState}
            onWarmupOutcome={(kind, messagePt) => {
              if (kind === 'clean') {
                setCleanCount((c) => c + 1);
                setFeedbackBanner(messagePt || 'Bloco 1 registrado como Limpo! (+10 XP)');
              } else {
                setFailCount((f) => f + 1);
                setFeedbackBanner(messagePt || 'Abertura apertada registrada.');
              }
            }}
            onGoToVault={(() => {
              const vaultIdx = plan.blocks.findIndex((b) => b.kind === 'vault');
              return vaultIdx >= 0 ? () => handleGoBlock(vaultIdx) : undefined;
            })()}
          />
        )}

        {/* BLOCO 2: Revisão Espaçada (Dedos 1-4 por padrão + Compasso 4/4 visível + Metrônomo c/ escolha Batida/Dedilhado) */}
        {block.kind === 'srs' && chordA && (
          <div className="space-y-3" data-testid="block2-srs">
            <div className="rounded-xl bg-[#10161F] border border-[#243040] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#F4F1EA]">
                  {chordB && chordB.id !== chordA.id
                    ? `Alternância em 2 compassos: ${chordA.symbol} (Comp. 1) ↔ ${chordB.symbol} (Comp. 2)`
                    : `Acorde em foco: ${chordA.symbol}`}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <div className="flex items-center gap-0.5 bg-[#141B24] border border-[#243040] rounded-lg p-0.5">
                    <button
                      type="button"
                      onClick={() => setSrsShowIntervals(false)}
                      aria-pressed={!srsShowIntervals}
                      className={`h-7 px-2 rounded text-[11px] font-bold cursor-pointer ${
                        !srsShowIntervals
                          ? 'bg-[#38BDF8] text-[#0B0F14]'
                          : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                      }`}
                    >
                      Dedos (1–4)
                    </button>
                    <button
                      type="button"
                      onClick={() => setSrsShowIntervals(true)}
                      aria-pressed={srsShowIntervals}
                      className={`h-7 px-2 rounded text-[11px] font-bold cursor-pointer ${
                        srsShowIntervals
                          ? 'bg-[#38BDF8] text-[#0B0F14]'
                          : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                      }`}
                    >
                      Notas (T/3/5)
                    </button>
                  </div>
                  {chordB && chordB.id !== chordA.id && (
                    <div className="flex items-center gap-0.5 bg-[#141B24] border border-[#243040] rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => setSrsManualIdx(0)}
                        className={`h-7 px-2.5 rounded font-mono text-[11px] font-bold cursor-pointer ${
                          srsActiveIdx === 0
                            ? 'bg-[#FF8A00] text-[#0B0F14]'
                            : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                        }`}
                      >
                        Comp. 1 ({chordA.symbol})
                      </button>
                      <button
                        type="button"
                        onClick={() => setSrsManualIdx(1)}
                        className={`h-7 px-2.5 rounded font-mono text-[11px] font-bold cursor-pointer ${
                          srsActiveIdx === 1
                            ? 'bg-[#FF8A00] text-[#0B0F14]'
                            : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                        }`}
                      >
                        Comp. 2 ({chordB.symbol})
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div
                    className={`rounded-xl border p-2 transition-colors ${
                      srsActiveIdx === 0
                        ? 'bg-[#FF8A00]/15 border-[#FF8A00]'
                        : 'bg-[#141B24] border-[#243040]'
                    }`}
                  >
                    <div className="text-[10px] font-mono text-center mb-1 text-[#FF8A00] font-bold">
                      Compasso 1 · {chordA.symbol}
                    </div>
                    <ChordDiagramMini
                      voicing={chordA}
                      size="md"
                      showIntervals={srsShowIntervals}
                      onPlay={() => {
                        setSrsManualIdx(0);
                        audioEngine.playChord(chordA, { velocity: 0.45 });
                      }}
                    />
                  </div>

                  {chordB && chordB.id !== chordA.id && (
                    <div
                      className={`rounded-xl border p-2 transition-colors ${
                        srsActiveIdx === 1
                          ? 'bg-[#FF8A00]/15 border-[#FF8A00]'
                          : 'bg-[#141B24] border-[#243040]'
                      }`}
                    >
                      <div className="text-[10px] font-mono text-center mb-1 text-[#38BDF8] font-bold">
                        Compasso 2 · {chordB.symbol}
                      </div>
                      <ChordDiagramMini
                        voicing={chordB}
                        size="md"
                        showIntervals={srsShowIntervals}
                        onPlay={() => {
                          setSrsManualIdx(1);
                          audioEngine.playChord(chordB, { velocity: 0.45 });
                        }}
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => audioEngine.playChord(srsActiveChord ?? chordA, { durationSec: 2.0, velocity: 0.45 })}
                      className="h-10 px-3.5 rounded-lg bg-[#1B2431] border border-[#FF8A00]/60 text-[#FDBA74] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" aria-hidden="true" />
                      Ouvir {(srsActiveChord ?? chordA).symbol}
                    </button>
                    <button
                      type="button"
                      onClick={() => audioEngine.playChordXRay(srsActiveChord ?? chordA, 0.32)}
                      className="h-10 px-3.5 rounded-lg bg-[#1B2431] border border-[#243040] text-xs font-semibold text-[#F4F1EA] cursor-pointer"
                    >
                      Arpejar {(srsActiveChord ?? chordA).symbol}
                    </button>
                    {chordB && chordB.id !== chordA.id && (
                      <button
                        type="button"
                        onClick={() => audioEngine.playChordSequence([chordA, chordB], 0.9)}
                        className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs text-[#F4F1EA] cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                        Ouvir {chordA.symbol} → {chordB.symbol}
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-[#9BA6B2]">
                    {srsShowIntervals
                      ? 'T = Tônica · 3M/3m = Terça · 5J = Quinta · × = abafa · ○ = solta'
                      : '1 = Indicador · 2 = Médio · 3 = Anelar · 4 = Mindinho · × = não toca · ○ = solta'}
                  </div>
                </div>
              </div>

              {/* Quick Compasso + Metronome directly attached to the chords (above the fold!) */}
              <BeatCompassoStrip
                timeSignature={srsActivePattern.timeSignature}
                isPlaying={metroPlaying}
                isCountIn={metroCountIn}
                barIndex={activeBarIdx}
                beatInBar={activeBeatInBar}
                totalBarsInCycle={chordB && chordB.id !== chordA.id ? 2 : 1}
                activeLabel={srsActiveChord ? `Toque ${srsActiveChord.symbol}` : undefined}
                clickEnabled={metroClickOn}
                onToggleClick={toggleMetroClick}
                guideEnabled={metroGuideOn}
                guideLabel="Violão guia"
                onToggleGuide={toggleMetroGuide}
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1 bg-[#141B24] border border-[#243040] rounded-lg p-1">
                  <button
                    type="button"
                    onClick={() => setSrsMode('down1')}
                    className={`h-8 px-2.5 rounded-md text-xs font-bold cursor-pointer ${
                      srsMode === 'down1'
                        ? 'bg-[#FF8A00] text-[#0B0F14]'
                        : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                    }`}
                  >
                    1 descida (Tempo 1)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSrsMode('down4')}
                    className={`h-8 px-2.5 rounded-md text-xs font-bold cursor-pointer ${
                      srsMode === 'down4'
                        ? 'bg-[#FF8A00] text-[#0B0F14]'
                        : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                    }`}
                  >
                    4 descidas (1–2–3–4)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSrsMode('pick')}
                    className={`h-8 px-2.5 rounded-md text-xs font-bold cursor-pointer ${
                      srsMode === 'pick'
                        ? 'bg-[#38BDF8] text-[#0B0F14]'
                        : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                    }`}
                  >
                    Dedilhado (P-i-m-a)
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="srs-transport-btn"
                    onClick={toggleSrsMetro}
                    className={`inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-bold cursor-pointer ${
                      metroPlaying
                        ? 'bg-[#FBBF24] text-[#0B0F14]'
                        : metroPaused
                          ? 'bg-[#34D399] text-[#0B0F14]'
                          : 'bg-[#FF8A00] text-[#0B0F14]'
                    }`}
                  >
                    {metroPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {metroPlaying ? 'Pausar' : metroPaused ? 'Continuar' : `Tocar (${bpm} BPM)`}
                  </button>
                  {(metroPlaying || metroPaused) && (
                    <button
                      type="button"
                      onClick={() => stopSyncedMetro(true)}
                      className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-semibold text-[#F4F1EA] hover:border-[#FF8A00] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      Recomeçar
                    </button>
                  )}
                </div>
              </div>

              {/* Groove backing + Base toggle + Tactile Volume */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#141B24] border border-[#243040] p-2.5">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[11px] font-mono text-[#9BA6B2] mr-1">Groove:</span>
                  {GROOVE_OPTIONS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      data-testid={`srs-groove-${g.id}`}
                      onClick={() => setBackingStyle(g.id)}
                      className={`h-8 px-2.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        backingStyle === g.id
                          ? 'bg-[#38BDF8] text-[#0B0F14]'
                          : 'bg-[#10161F] border border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setBackingEnabled((v) => !v)}
                    aria-pressed={backingEnabled}
                    className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold ml-1 cursor-pointer ${
                      backingEnabled
                        ? 'bg-[#34D399]/15 border-[#34D399]/60 text-[#6EE7B7]'
                        : 'bg-[#10161F] border-[#243040] text-[#64748B]'
                    }`}
                  >
                    Base {backingEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <Volume2 className="w-3.5 h-3.5 text-[#9BA6B2]" aria-hidden="true" />
                  {VOLUME_OPTIONS.map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handleVolumeChange(pct)}
                      className={`h-7 px-2 rounded-md text-[10.5px] font-mono font-bold cursor-pointer ${
                        volumePct === pct
                          ? 'bg-[#FF8A00] text-[#0B0F14]'
                          : 'bg-[#10161F] border border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <PendulumSVG
              pattern={srsActivePattern}
              activeChord={srsActiveChord}
              activeBarIndex={chordB && chordB.id !== chordA.id ? srsActiveIdx : null}
              isPlaying={metroPlaying}
            />

            <TactileStepper
              label="BPM da Revisão"
              value={bpm}
              min={40}
              max={140}
              step={1}
              bigStep={5}
              hugeStep={10}
              unit="BPM"
              presets={[48, 56, 64, 72, 84, 96]}
              onChange={setBpm}
            />

            <BpmProgressControls
              entry={blockBpmEntry}
              currentBpm={bpm}
              defaultTargetBpm={srsActivePattern.defaultBpm}
              onEvaluate={handleBlockBpmEval}
              highlightReady={readyToEvaluateBpm}
              lastMessage={bpmEvalMsg}
            />

            <QuickGuideCard guide={getBlock2SrsQuickGuide(chordA, chordB, srsActivePattern)} />
          </div>
        )}

        {/* BLOCO 3: Aula Principal COMPLETA inline (T / V / P / B + Check-up Quiz + Abrir na Trilha) */}
        {block.kind === 'lesson' && blockLesson && (
          <div data-testid="block3-lesson-full">
            <LessonBodyPanel
              lesson={blockLesson}
              state={state}
              onUpdateState={onUpdateState}
              insideSession
              activeLadderStep={degrauAtual}
              onSelectLadderStep={setDegrauAtual}
              onOpenInTrack={(lid) => {
                onSaveSnapshot?.(buildSnapshot());
                onOpenLesson?.(lid);
              }}
              onNavigateToExams={() => {
                onSaveSnapshot?.(buildSnapshot());
                onJumpToEar();
              }}
            />
          </div>
        )}

        {/* BLOCO 4: Ouvido Rápido (Varied 4-question inline bank + Full Audio Buttons) */}
        {block.kind === 'ear' && (
          <div className="rounded-xl bg-[#10161F] border border-[#38BDF8]/35 p-4 space-y-3" data-testid="block4-ear">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-xs font-bold text-[#38BDF8]">
                  Mini-Treino Inline ({Math.min(earStep + 1, 4)}/4) · Acertos: {earCorrect}
                </span>
                <p className="text-[11px] text-[#9BA6B2] mt-0.5" data-testid="block4-round-note">
                  1 rodada = 4 perguntas · pode clicar em Próximo Bloco assim que terminar
                </p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setEarQuestions((prev) => drawVariedEarQuestions(prev.map((x) => x.id)));
                    setEarStep(0);
                    setEarCorrect(0);
                    setEarMsg(null);
                    setEarPlayed(false);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-[#38BDF8] hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  Sortear outras 4
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSaveSnapshot?.(buildSnapshot());
                    onJumpToEar();
                  }}
                  className="text-[11px] text-[#9BA6B2] hover:text-[#38BDF8] underline cursor-pointer"
                >
                  Abrir Ouvido & Provas completo
                </button>
              </div>
            </div>
            {earStep >= earQuestions.length ? (
              <div className="space-y-2">
                <p className="text-sm font-bold text-[#34D399]">
                  Rodada concluída: {earCorrect}/4 acertos!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEarQuestions((prev) => drawVariedEarQuestions(prev.map((x) => x.id)));
                    setEarStep(0);
                    setEarCorrect(0);
                    setEarMsg(null);
                    setEarPlayed(false);
                  }}
                  className="h-9 px-3 rounded-lg bg-[#1B2431] border border-[#243040] text-xs font-semibold text-[#F4F1EA] cursor-pointer"
                >
                  Nova rodada (4 novas questões)
                </button>
              </div>
            ) : (() => {
              const q = earQuestions[earStep];
              const qChord = getChordById(q.chordId);
              const optAChord = getChordById(q.optionAChordId) ?? getChordById(q.compareChordId);
              const optBChord = getChordById(q.optionBChordId) ?? qChord;
              return (
                <div className="space-y-3" data-testid="block4-ear-question">
                  <div className="text-sm font-semibold text-[#F4F1EA]">{q.prompt}</div>

                  {/* Audio Action Bar BEFORE the answer choices */}
                  <div className="flex flex-wrap items-center gap-2" data-testid="block4-audio-controls">
                    {qChord && (
                      <button
                        type="button"
                        onClick={() => {
                          setEarPlayed(true);
                          audioEngine.playChord(qChord, { durationSec: 1.8, velocity: 0.48 });
                        }}
                        className="h-9 px-3.5 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Ouvir
                      </button>
                    )}
                    {qChord && (
                      <button
                        type="button"
                        onClick={() => {
                          setEarPlayed(true);
                          audioEngine.playChord(qChord, { durationSec: 1.8, velocity: 0.48 });
                        }}
                        className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                          earPlayed
                            ? 'bg-[#FF8A00]/15 border-[#FF8A00]/55 text-[#FDBA74]'
                            : 'bg-[#141B24] border-[#243040] text-[#9BA6B2] hover:border-[#FF8A00] hover:text-[#F4F1EA]'
                        }`}
                      >
                        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                        Ouvir de novo
                      </button>
                    )}
                    {optAChord && optBChord && (
                      <>
                        <button
                          type="button"
                          onClick={() => audioEngine.playChord(optAChord, { durationSec: 1.6, velocity: 0.44 })}
                          className="h-9 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-semibold text-[#38BDF8] hover:border-[#38BDF8] cursor-pointer"
                        >
                          Ouvir A
                        </button>
                        <button
                          type="button"
                          onClick={() => audioEngine.playChord(optBChord, { durationSec: 1.6, velocity: 0.44 })}
                          className="h-9 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-semibold text-[#C084FC] hover:border-[#C084FC] cursor-pointer"
                        >
                          Ouvir B
                        </button>
                        <button
                          type="button"
                          onClick={() => audioEngine.playChordSequence([optAChord, optBChord], 0.95)}
                          className="h-9 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-semibold text-[#F4F1EA] hover:border-[#38BDF8] cursor-pointer"
                        >
                          Comparar A → B
                        </button>
                      </>
                    )}
                  </div>

                  {/* Answer Choice Buttons */}
                  <div className="flex flex-wrap gap-2 pt-0.5">
                    {q.options.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          const ok = opt.id === q.answer;
                          if (ok) setEarCorrect((c) => c + 1);
                          setEarMsg(ok ? `Correto! Era ${qChord?.symbol ?? q.answer}. (+12 XP)` : `Era ${qChord?.symbol ?? q.answer}.`);
                          onUpdateState((prev) =>
                            recordEarAttempt(prev, q.category, ok, qChord?.symbol)
                          );
                          window.setTimeout(() => {
                            setEarStep((s) => s + 1);
                            setEarMsg(null);
                            setEarPlayed(false);
                          }, 650);
                        }}
                        className="h-10 px-4 rounded-lg bg-[#141B24] border border-[#243040] hover:border-[#38BDF8] text-xs font-bold text-[#F4F1EA] cursor-pointer"
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  {earMsg && <p className="text-xs font-medium text-[#34D399]">{earMsg}</p>}
                </div>
              );
            })()}
          </div>
        )}

        {/* BLOCO 5: Cofre de Gargalos (Lado a Lado padrão + Metrônomo + Troca + QuickGuide aberto) */}
        {(block.kind === 'vault' || block.kind === 'focus') && (
          <div className="space-y-3" data-testid="block5-vault">
            {block.itemId ? (
              <SwapXRaySVG
                pairId={block.itemId}
                activeHighlight={vaultHighlight}
                gStyle={state.settings.gChordStyle ?? 'pincer'}
                onChangeGStyle={(next) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, gChordStyle: next },
                  }))
                }
              />
            ) : (
              <div className="rounded-xl bg-[#10161F] border border-[#243040] p-4 text-xs text-[#9BA6B2]">
                Cofre zerado — selecione “Travando” em qualquer aula da Trilha ou use o par C ↔ G abaixo para aquecer.
              </div>
            )}

            {/* Live Vault Metronome + Chord Alternation Controls */}
            <div className="rounded-xl bg-[#10161F] border border-[#FF8A00]/35 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-[11px] font-mono uppercase text-[#FF8A00] font-bold">
                    Prática Guiada de Troca (4 tempos por acorde)
                  </div>
                  {metroPlaying && vaultCurrentChord ? (
                    <div className="text-sm font-bold text-[#34D399] mt-0.5" data-testid="vault-live-chord">
                      Toque AGORA: {vaultCurrentChord.symbol} (Compasso {(activeBarIdx % 2) + 1} · Tempo {activeBeatInBar + 1}/4)
                    </div>
                  ) : (
                    <div className="text-xs text-[#9BA6B2] mt-0.5">
                      {chordA && chordB
                        ? `Alternância automática: ${chordA.symbol} (4 tempos) → ${chordB.symbol} (4 tempos).`
                        : 'Ajuste o BPM e toque no clique sem tensão.'}
                    </div>
                  )}
                </div>

                {/* Stroke mode toggle */}
                <div className="flex items-center gap-1 bg-[#141B24] border border-[#243040] rounded-lg p-1">
                  <button
                    type="button"
                    onClick={() => setVaultStrokeMode('down1')}
                    className={`h-8 px-2.5 rounded-md text-xs font-bold cursor-pointer ${
                      vaultStrokeMode === 'down1'
                        ? 'bg-[#FF8A00] text-[#0B0F14]'
                        : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                    }`}
                  >
                    1 descida no tempo 1
                  </button>
                  <button
                    type="button"
                    onClick={() => setVaultStrokeMode('down4')}
                    className={`h-8 px-2.5 rounded-md text-xs font-bold cursor-pointer ${
                      vaultStrokeMode === 'down4'
                        ? 'bg-[#FF8A00] text-[#0B0F14]'
                        : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                    }`}
                  >
                    4 descidas: 1–2–3–4
                  </button>
                </div>
              </div>

              {/* Ladder degrau selector */}
              <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                {[
                  { step: 1, label: 'Degrau 1 · Sem tempo (limpeza)' },
                  { step: 2, label: 'Degrau 2 · Pulso 1 descida' },
                  { step: 3, label: 'Degrau 3 · Troca contínua' },
                ].map((d) => (
                  <button
                    key={d.step}
                    type="button"
                    onClick={() => setDegrauAtual(d.step)}
                    className={`rounded-lg border px-2.5 py-1.5 font-semibold text-left cursor-pointer ${
                      degrauAtual === d.step
                        ? 'bg-[#FF8A00]/15 border-[#FF8A00] text-[#F4F1EA]'
                        : 'bg-[#141B24] border-[#243040] text-[#9BA6B2]'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              <BeatCompassoStrip
                timeSignature="4/4"
                isPlaying={metroPlaying}
                isCountIn={metroCountIn}
                barIndex={activeBarIdx}
                beatInBar={activeBeatInBar}
                totalBarsInCycle={chordA && chordB ? 2 : 1}
                activeLabel={vaultCurrentChord ? `Toque ${vaultCurrentChord.symbol}` : undefined}
                clickEnabled={metroClickOn}
                onToggleClick={toggleMetroClick}
                guideEnabled={metroGuideOn}
                guideLabel="Violão guia"
                onToggleGuide={toggleMetroGuide}
              />

              <PendulumSVG
                pattern={vaultActivePattern}
                activeChord={vaultCurrentChord}
                activeBarIndex={chordA && chordB ? activeBarIdx % 2 : null}
                isPlaying={metroPlaying}
              />

              <TactileStepper
                label="BPM da Troca"
                value={bpm}
                min={40}
                max={130}
                step={1}
                bigStep={5}
                hugeStep={10}
                unit="BPM"
                presets={[48, 56, 64, 72, 80, 92]}
                onChange={setBpm}
              />

              {/* Groove backing + Base toggle + Tactile Volume */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#141B24] border border-[#243040] p-2.5">
                <div className="flex flex-wrap items-center gap-1">
                  <span className="text-[11px] font-mono text-[#9BA6B2] mr-1">Groove:</span>
                  {GROOVE_OPTIONS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      data-testid={`vault-groove-${g.id}`}
                      onClick={() => setBackingStyle(g.id)}
                      className={`h-8 px-2.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        backingStyle === g.id
                          ? 'bg-[#38BDF8] text-[#0B0F14]'
                          : 'bg-[#10161F] border border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setBackingEnabled((v) => !v)}
                    aria-pressed={backingEnabled}
                    className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold ml-1 cursor-pointer ${
                      backingEnabled
                        ? 'bg-[#34D399]/15 border-[#34D399]/60 text-[#6EE7B7]'
                        : 'bg-[#10161F] border-[#243040] text-[#64748B]'
                    }`}
                  >
                    Base {backingEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div className="flex items-center gap-1">
                  <Volume2 className="w-3.5 h-3.5 text-[#9BA6B2]" aria-hidden="true" />
                  {VOLUME_OPTIONS.map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handleVolumeChange(pct)}
                      className={`h-7 px-2 rounded-md text-[10.5px] font-mono font-bold cursor-pointer ${
                        volumePct === pct
                          ? 'bg-[#FF8A00] text-[#0B0F14]'
                          : 'bg-[#10161F] border border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="vault-transport-btn"
                  onClick={toggleVaultMetro}
                  className={`inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-bold cursor-pointer ${
                    metroPlaying
                      ? 'bg-[#FBBF24] text-[#0B0F14]'
                      : metroPaused
                        ? 'bg-[#34D399] text-[#0B0F14]'
                        : 'bg-[#FF8A00] text-[#0B0F14]'
                  }`}
                >
                  {metroPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {metroPlaying ? 'Pausar' : metroPaused ? 'Continuar' : `Tocar Troca (${bpm} BPM)`}
                </button>
                {(metroPlaying || metroPaused) && (
                  <button
                    type="button"
                    onClick={() => stopSyncedMetro(true)}
                    className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-semibold text-[#F4F1EA] hover:border-[#FF8A00] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    Recomeçar
                  </button>
                )}
                {chordA && chordB && (
                  <button
                    type="button"
                    onClick={() => audioEngine.playChordSequence([chordA, chordB], 0.9)}
                    className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs text-[#F4F1EA] cursor-pointer"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#FF8A00]" aria-hidden="true" />
                    Ouvir {chordA.symbol} → {chordB.symbol}
                  </button>
                )}
              </div>

              <BpmProgressControls
                entry={blockBpmEntry}
                currentBpm={bpm}
                defaultTargetBpm={focusItem?.currentBpm ?? 64}
                onEvaluate={handleBlockBpmEval}
                highlightReady={readyToEvaluateBpm}
                lastMessage={bpmEvalMsg}
              />
            </div>

            <QuickGuideCard
              guide={getBlock5VaultQuickGuide(chordA, chordB, focusItem?.label, vaultStrokeMode)}
            />
          </div>
        )}

        {block.kind === 'theory' && (
          <button
            type="button"
            onClick={() => {
              onSaveSnapshot?.(buildSnapshot());
              onJumpToExplore();
            }}
            className="h-10 px-4 rounded-lg border border-[#243040] text-xs text-[#38BDF8] hover:border-[#38BDF8] cursor-pointer"
          >
            Abrir Lab & Braço Interativo
          </button>
        )}

        {block.requiresPhysical && block.kind !== 'lesson' && block.kind !== 'warmup' && (
          <div className="pt-3 border-t border-[#243040] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#9BA6B2]">Como saiu esta passada?</span>
              <span className="text-[11px] font-mono text-[#64748B]" data-testid="feedback-registering-label">
                Registrando em:{' '}
                <strong className="text-[#CBD5E1]">
                  {block.itemId && state.items[block.itemId]
                    ? state.items[block.itemId].label
                    : realPairLabel}
                </strong>
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {LEFT_SYMPTOMS.map((sym) => {
                const isSelected = lastSymptomFeedback?.symptom === sym;
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => handleFeedback(sym)}
                    className={`h-9 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                      sym === 'limpo'
                        ? isSelected
                          ? 'bg-[#34D399] border-[#34D399] text-[#0B0F14]'
                          : 'bg-[#102420] border-[#34D399]/60 text-[#34D399] hover:bg-[#17352e]'
                        : isSelected
                          ? 'bg-[#FBBF24]/20 border-[#FBBF24] text-[#FDE68A]'
                          : 'bg-[#10161F] border-[#243040] text-[#F4F1EA] hover:border-[#F87171]'
                    }`}
                  >
                    {isSelected ? `✓ ${SYMPTOM_LABELS[sym]}` : SYMPTOM_LABELS[sym]}
                  </button>
                );
              })}
            </div>
            {lastSymptomFeedback && (
              <div
                role="status"
                data-testid="session-symptom-feedback"
                className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed flex flex-wrap items-center justify-between gap-2 ${
                  lastSymptomFeedback.symptom === 'limpo'
                    ? 'bg-[#102420] border-[#34D399]/55 text-[#A7F3D0]'
                    : 'bg-[#2D2210] border-[#FBBF24]/55 text-[#FDE68A]'
                }`}
              >
                <span>{lastSymptomFeedback.messagePt}</span>
                {lastSymptomFeedback.count > 1 && (
                  <span className="font-mono text-[10px] opacity-80">
                    ({lastSymptomFeedback.count}x)
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-end pt-2">
          <button
            type="button"
            onClick={handleNext}
            className="h-11 px-6 rounded-xl bg-[#FF8A00] text-[#0B0F14] font-bold text-sm cursor-pointer"
          >
            {blockIdx + 1 >= plan.blocks.length ? 'Concluir Missão' : 'Próximo Bloco →'}
          </button>
        </div>
      </div>
    </div>
  );
};
