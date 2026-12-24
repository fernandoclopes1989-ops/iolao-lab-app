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
import { RightHandPattern, SessionPlan, StorageState, SymptomTag } from '../../types/domain';
import {
  SYMPTOM_LABELS,
  recordEarAttempt,
  recordPracticeFeedback,
  touchStreak,
} from '../../engine/progressEngine';
import { getChordById, getChordBySymbol } from '../../data/chords';
import { getPatternById } from '../../data/patterns';
import { CURRICULUM_LESSONS } from '../../data/curriculum';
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
import { QuickGuideCard } from '../ui/QuickGuideCard';
import { WarmupTwoParts } from './WarmupTwoParts';
import { LessonBodyPanel } from './LessonBodyPanel';

interface SessionRunnerViewProps {
  plan: SessionPlan;
  state: StorageState;
  onUpdateState: (updater: (prev: StorageState) => StorageState) => void;
  onClose: () => void;
  onJumpToEar: () => void;
  onJumpToExplore: () => void;
  onOpenLesson?: (lessonId: string) => void;
}

interface InlineEarQuestion {
  id: string;
  prompt: string;
  chordId: string;
  compareChordId: string;
  answer: string;
  category: 'triads' | 'tetrads';
  options: Array<{ id: string; label: string }>;
}

const INLINE_EAR_BANK: InlineEarQuestion[] = [
  { id: 'eb1', prompt: 'Acorde Maior ou Menor? (Em / E)', chordId: 'Em', compareChordId: 'E', answer: 'm', category: 'triads', options: [{ id: 'M', label: 'Maior (E)' }, { id: 'm', label: 'Menor (Em)' }] },
  { id: 'eb2', prompt: 'Acorde Maior ou Menor? (A / Am)', chordId: 'A', compareChordId: 'Am', answer: 'M', category: 'triads', options: [{ id: 'M', label: 'Maior (A)' }, { id: 'm', label: 'Menor (Am)' }] },
  { id: 'eb3', prompt: 'Acorde Maior ou Menor? (Dm / D)', chordId: 'Dm', compareChordId: 'D', answer: 'm', category: 'triads', options: [{ id: 'M', label: 'Maior (D)' }, { id: 'm', label: 'Menor (Dm)' }] },
  { id: 'eb4', prompt: '7ª Maior ou Dominante? (G7M / G7)', chordId: 'G7M', compareChordId: 'G7', answer: '7', category: 'tetrads', options: [{ id: '7M', label: '7ª Maior (G7M)' }, { id: '7', label: 'Dominante (G7)' }] },
  { id: 'eb5', prompt: '7ª Maior ou Dominante? (C7M / C7)', chordId: 'C7M', compareChordId: 'C7', answer: '7M', category: 'tetrads', options: [{ id: '7M', label: '7ª Maior (C7M)' }, { id: '7', label: 'Dominante (C7)' }] },
  { id: 'eb6', prompt: '7ª Maior ou Dominante? (D7M / D7)', chordId: 'D7', compareChordId: 'D7M', answer: '7', category: 'tetrads', options: [{ id: '7M', label: '7ª Maior (D7M)' }, { id: '7', label: 'Dominante (D7)' }] },
  { id: 'eb7', prompt: 'Estável ou Diminuto? (Ddim / D)', chordId: 'Ddim', compareChordId: 'D', answer: 'dim', category: 'triads', options: [{ id: 'M', label: 'Maior (D)' }, { id: 'dim', label: 'Diminuto (Ddim)' }] },
  { id: 'eb8', prompt: 'Menor c/ 7ª ou Meio-Diminuto? (Fm7b5 / Fm7)', chordId: 'Fm7b5', compareChordId: 'Fm7', answer: 'm7b5', category: 'tetrads', options: [{ id: 'm7', label: 'Menor 7 (Fm7)' }, { id: 'm7b5', label: 'Meio-Diminuto (Fm7b5)' }] },
  { id: 'eb9', prompt: 'Maior ou Menor em Pestana? (Bm / B)', chordId: 'Bm', compareChordId: 'B', answer: 'm', category: 'triads', options: [{ id: 'M', label: 'Maior (B)' }, { id: 'm', label: 'Menor (Bm)' }] },
  { id: 'eb10', prompt: 'Maior ou Menor? (F#m / F)', chordId: 'Fsharp_m', compareChordId: 'F', answer: 'm', category: 'triads', options: [{ id: 'M', label: 'Maior (F)' }, { id: 'm', label: 'Menor (F#m)' }] },
  { id: 'eb11', prompt: 'Maior ou Aumentado? (Caug / C)', chordId: 'Caug', compareChordId: 'C', answer: 'aug', category: 'triads', options: [{ id: 'M', label: 'Maior (C)' }, { id: 'aug', label: 'Aumentado (Caug)' }] },
  { id: 'eb12', prompt: 'Sus4 ou Maior? (A7sus4 / A7)', chordId: 'A7sus4', compareChordId: 'A7', answer: 'sus4', category: 'tetrads', options: [{ id: '7', label: 'Dominante (A7)' }, { id: 'sus4', label: 'Suspenso (A7sus4)' }] },
];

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

const LEFT_SYMPTOMS: SymptomTag[] = ['limpo', 'abafou', 'abertura', 'escadinha', 'pestana'];

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const SessionRunnerView: React.FC<SessionRunnerViewProps> = ({
  plan,
  state,
  onUpdateState,
  onClose,
  onJumpToEar,
  onJumpToExplore,
  onOpenLesson,
}) => {
  const [blockIdx, setBlockIdx] = useState(0);
  const [remainingSec, setRemainingSec] = useState(plan.blocks[0]?.durationSec ?? 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [fatigueDiverted, setFatigueDiverted] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [metroPlaying, setMetroPlaying] = useState(false);
  const [bpm, setBpm] = useState(64);
  const [activeBarIdx, setActiveBarIdx] = useState(0);
  const [activeBeatInBar, setActiveBeatInBar] = useState(0);
  const [srsManualIdx, setSrsManualIdx] = useState<0 | 1>(0);
  const [vaultStrokeMode, setVaultStrokeMode] = useState<'down1' | 'down4'>('down1');
  const [sessionDone, setSessionDone] = useState(false);
  const [cleanCount, setCleanCount] = useState(0);
  const [failCount, setFailCount] = useState(0);

  const [earQuestions, setEarQuestions] = useState<InlineEarQuestion[]>(() => drawVariedEarQuestions());
  const [earStep, setEarStep] = useState(0);
  const [earCorrect, setEarCorrect] = useState(0);
  const [earMsg, setEarMsg] = useState<string | null>(null);

  const rafRef = useRef<number | null>(null);

  const block = plan.blocks[Math.min(blockIdx, plan.blocks.length - 1)];
  const focusItem = block.itemId ? state.items[block.itemId] : undefined;
  const pattern = block.patternId ? getPatternById(block.patternId) : undefined;
  const chordA = block.chordPair
    ? getChordById(block.chordPair[0]) ?? getChordBySymbol(block.chordPair[0])
    : undefined;
  const chordB = block.chordPair
    ? getChordById(block.chordPair[1]) ?? getChordBySymbol(block.chordPair[1])
    : undefined;

  const blockLesson = useMemo(() => {
    if (block.kind !== 'lesson') return undefined;
    return (
      CURRICULUM_LESSONS.find((l) => l.id === block.lessonId) ??
      CURRICULUM_LESSONS[0]
    );
  }, [block.kind, block.lessonId]);

  const stopSyncedMetro = () => {
    audioEngine.stopMetronome();
    setMetroPlaying(false);
    setActiveBarIdx(0);
    setActiveBeatInBar(0);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => {
    if (block.kind === 'vault' || block.kind === 'focus') {
      setBpm(focusItem?.currentBpm ?? 64);
    } else {
      setBpm(focusItem?.currentBpm ?? pattern?.defaultBpm ?? 68);
    }
  }, [blockIdx, block.kind, focusItem?.currentBpm, pattern?.defaultBpm]);

  useEffect(() => {
    if (!timerRunning || sessionDone) return;
    const id = window.setInterval(() => {
      setRemainingSec((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, sessionDone]);

  useEffect(() => {
    return () => {
      stopSyncedMetro();
    };
  }, []);

  const startAlternatingMetro = (pat: RightHandPattern | null) => {
    const chords = [chordA, chordB].filter((c): c is NonNullable<typeof c> => Boolean(c));
    audioEngine.startMetronome({
      bpm,
      timeSignature: pat?.timeSignature ?? '4/4',
      feel: pat?.defaultFeel ?? 'straight',
      gapClick: 'off',
      countInBars: state.settings.countInBars,
      metronomeEnabled: state.settings.metronomeEnabled,
      guitarGuideEnabled: state.settings.guitarGuideEnabled,
      pattern: pat,
      activeChord: chords[0] ?? null,
      chordProvider: (barIdx) => {
        if (chords.length === 0) return null;
        return chords[barIdx % chords.length];
      },
    });
    setMetroPlaying(true);

    const tick = () => {
      const ev = audioEngine.getActiveBeatEvent();
      if (ev && !ev.isCountIn) {
        setActiveBarIdx(ev.barIndex);
        setActiveBeatInBar(ev.beatInBar);
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const toggleSrsMetro = () => {
    if (metroPlaying) {
      stopSyncedMetro();
      return;
    }
    startAlternatingMetro(pattern ?? null);
  };

  const toggleVaultMetro = () => {
    if (metroPlaying) {
      stopSyncedMetro();
      return;
    }
    startAlternatingMetro(vaultStrokeMode === 'down1' ? VAULT_DOWN1_PATTERN : VAULT_DOWN4_PATTERN);
  };

  useEffect(() => {
    if (metroPlaying) {
      const pat =
        block.kind === 'vault' || block.kind === 'focus'
          ? vaultStrokeMode === 'down1'
            ? VAULT_DOWN1_PATTERN
            : VAULT_DOWN4_PATTERN
          : undefined;
      audioEngine.updateMetronomeConfig(pat ? { bpm, pattern: pat } : { bpm });
    }
  }, [bpm, metroPlaying, vaultStrokeMode, block.kind]);

  const handleGoBlock = (idx: number) => {
    const safeIdx = Math.max(0, Math.min(plan.blocks.length - 1, idx));
    stopSyncedMetro();
    setTimerRunning(false);
    setBlockIdx(safeIdx);
    setRemainingSec(plan.blocks[safeIdx]?.durationSec ?? 60);
    setFeedbackBanner(null);
    setSrsManualIdx(0);
  };

  const handleFeedback = (symptom: SymptomTag) => {
    const targetId = block.itemId ?? 'pair_c_g';
    let msg = '';
    let fatigue = false;

    onUpdateState((prev) => {
      const out = recordPracticeFeedback(prev, targetId, symptom, { sessionBpm: bpm });
      msg = out.messagePt;
      fatigue = out.triggeredFatigueValve;
      return out.state;
    });

    if (symptom === 'limpo') setCleanCount((c) => c + 1);
    else setFailCount((f) => f + 1);

    setFeedbackBanner(msg);
    if (fatigue) {
      setFatigueDiverted(true);
      stopSyncedMetro();
      const earIdx = plan.blocks.findIndex((b) => !b.requiresPhysical);
      if (earIdx >= 0) handleGoBlock(earIdx);
    }
  };

  const handleNext = () => {
    if (blockIdx + 1 >= plan.blocks.length) {
      stopSyncedMetro();
      setTimerRunning(false);
      setSessionDone(true);
      onUpdateState((prev) => {
        const xpBonus = 60;
        const next: StorageState = {
          ...prev,
          xp: prev.xp + xpBonus,
          history: [
            {
              id: `h_${Date.now()}`,
              date: getLocalDateString(),
              durationSec: plan.totalDurationSec,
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
    handleGoBlock(blockIdx + 1);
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
      ? metroPlaying
        ? ((activeBarIdx % 2) as 0 | 1)
        : srsManualIdx
      : 0;
  const srsActiveChord = srsActiveIdx === 1 && chordB ? chordB : chordA;

  const vaultHighlight: 'A' | 'B' | null =
    metroPlaying && chordA && chordB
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

      <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs text-[#FF8A00] font-mono">
              Missão {plan.mode} · Bloco {block.order}
            </p>
            <h2 className="text-xl sm:text-2xl font-bold text-[#F4F1EA] mt-1">{block.title}</h2>
            <p className="text-xs sm:text-sm text-[#9BA6B2] mt-1">{block.description}</p>
          </div>

          <div className="flex items-center gap-2">
            <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#F4F1EA] bg-[#10161F] border border-[#243040] px-4 py-2 rounded-xl">
              {formatClock(remainingSec)}
            </div>
            <button
              type="button"
              onClick={() => setTimerRunning((r) => !r)}
              className="h-12 w-12 rounded-xl bg-[#FF8A00] text-[#0B0F14] inline-flex items-center justify-center cursor-pointer"
              aria-label={timerRunning ? 'Pausar' : 'Iniciar'}
            >
              {timerRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerRunning(false);
                setRemainingSec(block.durationSec);
              }}
              className="h-12 w-10 rounded-xl bg-[#10161F] border border-[#243040] text-[#9BA6B2] inline-flex items-center justify-center cursor-pointer"
              aria-label="Reiniciar tempo"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <p className="text-sm text-[#F4F1EA] leading-relaxed">{block.instruction}</p>

        {/* BLOCO 1: 2-part Warmup */}
        {block.kind === 'warmup' && (
          <WarmupTwoParts
            state={state}
            onUpdateState={onUpdateState}
            onWarmupOutcome={(kind) => {
              if (kind === 'clean') {
                setCleanCount((c) => c + 1);
                setFeedbackBanner('Bloco 1 registrado como Limpo! (+10 XP)');
              } else {
                setFailCount((f) => f + 1);
                setFeedbackBanner('Abertura apertada registrada — confira a sugestão de região acima.');
              }
            }}
          />
        )}

        {/* BLOCO 2: Revisão Espaçada (side-by-side Em <-> D + synced P-i-m-a bass switch + metronome) */}
        {block.kind === 'srs' && chordA && (
          <div className="space-y-3" data-testid="block2-srs">
            <div className="rounded-xl bg-[#10161F] border border-[#243040] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#F4F1EA]">
                  {chordB && chordB.id !== chordA.id
                    ? `Alternância em 2 compassos: ${chordA.symbol} (Comp. 1) ↔ ${chordB.symbol} (Comp. 2)`
                    : `Acorde em foco: ${chordA.symbol}`}
                </span>
                {chordB && chordB.id !== chordA.id && (
                  <div className="flex items-center gap-1 bg-[#141B24] border border-[#243040] rounded-lg p-0.5">
                    <button
                      type="button"
                      onClick={() => setSrsManualIdx(0)}
                      className={`h-7 px-2.5 rounded font-mono text-[11px] font-bold cursor-pointer ${
                        srsActiveIdx === 0
                          ? 'bg-[#FF8A00] text-[#0B0F14]'
                          : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                      }`}
                    >
                      Compasso 1 ({chordA.symbol})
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
                      Compasso 2 ({chordB.symbol})
                    </button>
                  </div>
                )}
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
                      showIntervals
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
                        showIntervals
                        onPlay={() => {
                          setSrsManualIdx(1);
                          audioEngine.playChord(chordB, { velocity: 0.45 });
                        }}
                      />
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => audioEngine.playChord(srsActiveChord ?? chordA, { durationSec: 2.0, velocity: 0.45 })}
                    className="h-10 px-3.5 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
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
                </div>
              </div>
            </div>

            {pattern && (
              <>
                <PendulumSVG
                  pattern={pattern}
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
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={toggleSrsMetro}
                    className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-sm font-bold cursor-pointer"
                  >
                    {metroPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {metroPlaying ? 'Parar Metrônomo' : `Tocar Metrônomo (${bpm} BPM)`}
                  </button>
                  {chordB && chordB.id !== chordA.id && (
                    <button
                      type="button"
                      onClick={() => audioEngine.playChordSequence([chordA, chordB], 0.9)}
                      className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#10161F] border border-[#243040] text-xs text-[#F4F1EA] cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#FF8A00]" aria-hidden="true" />
                      Ouvir {chordA.symbol} → {chordB.symbol}
                    </button>
                  )}
                </div>
              </>
            )}

            <QuickGuideCard guide={getBlock2SrsQuickGuide(chordA, chordB, pattern)} />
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
              onOpenInTrack={(lid) => onOpenLesson?.(lid)}
              onNavigateToExams={onJumpToEar}
            />
          </div>
        )}

        {/* BLOCO 4: Ouvido Rápido (Varied 4-question inline bank) */}
        {block.kind === 'ear' && (
          <div className="rounded-xl bg-[#10161F] border border-[#38BDF8]/35 p-4 space-y-3" data-testid="block4-ear">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#38BDF8]">
                Mini-Treino Inline ({Math.min(earStep + 1, 4)}/4) · Acertos: {earCorrect}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setEarQuestions((prev) => drawVariedEarQuestions(prev.map((x) => x.id)));
                    setEarStep(0);
                    setEarCorrect(0);
                    setEarMsg(null);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-[#38BDF8] hover:underline cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" aria-hidden="true" />
                  Sortear outras 4
                </button>
                <button
                  type="button"
                  onClick={onJumpToEar}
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
                  }}
                  className="h-9 px-3 rounded-lg bg-[#1B2431] border border-[#243040] text-xs font-semibold text-[#F4F1EA] cursor-pointer"
                >
                  Nova rodada (4 novas questões)
                </button>
              </div>
            ) : (() => {
              const q = earQuestions[earStep];
              const qChord = getChordById(q.chordId);
              const cmpChord = getChordById(q.compareChordId);
              return (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#F4F1EA]">{q.prompt}</span>
                    {qChord && (
                      <button
                        type="button"
                        onClick={() => audioEngine.playChord(qChord, { durationSec: 1.8, velocity: 0.46 })}
                        className="h-9 px-3 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                        Ouvir som
                      </button>
                    )}
                    {qChord && cmpChord && (
                      <button
                        type="button"
                        onClick={() => audioEngine.playChordSequence([qChord, cmpChord], 0.9)}
                        className="h-9 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-semibold text-[#F4F1EA] hover:border-[#38BDF8] cursor-pointer"
                      >
                        Comparar A vs. B
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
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
              <SwapXRaySVG pairId={block.itemId} activeHighlight={vaultHighlight} />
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

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={toggleVaultMetro}
                  className={`inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-bold cursor-pointer ${
                    metroPlaying ? 'bg-[#F87171] text-[#0B0F14]' : 'bg-[#FF8A00] text-[#0B0F14]'
                  }`}
                >
                  {metroPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                  {metroPlaying ? 'Parar Metrônomo + Troca' : `Tocar Metrônomo + Troca (${bpm} BPM)`}
                </button>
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
            </div>

            <QuickGuideCard guide={getBlock5VaultQuickGuide(chordA, chordB, focusItem?.label)} />
          </div>
        )}

        {block.kind === 'theory' && (
          <button
            type="button"
            onClick={onJumpToExplore}
            className="h-10 px-4 rounded-lg border border-[#243040] text-xs text-[#38BDF8] hover:border-[#38BDF8] cursor-pointer"
          >
            Abrir Lab & Braço Interativo
          </button>
        )}

        {block.requiresPhysical && block.kind !== 'lesson' && (
          <div className="pt-3 border-t border-[#243040] space-y-2">
            <div className="text-xs font-medium text-[#9BA6B2]">Como saiu esta passada?</div>
            <div className="flex flex-wrap gap-2">
              {LEFT_SYMPTOMS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => handleFeedback(sym)}
                  className={`h-9 px-3 rounded-lg text-xs font-bold border cursor-pointer ${
                    sym === 'limpo'
                      ? 'bg-[#102420] border-[#34D399]/60 text-[#34D399]'
                      : 'bg-[#10161F] border-[#243040] text-[#F4F1EA] hover:border-[#F87171]'
                  }`}
                >
                  {SYMPTOM_LABELS[sym]}
                </button>
              ))}
            </div>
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
