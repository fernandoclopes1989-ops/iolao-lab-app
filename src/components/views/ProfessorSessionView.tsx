import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  Headphones,
  Minus,
  Music2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Volume2,
} from 'lucide-react';
import { AudioCompareExample, StorageState } from '../../types/domain';
import { CURRICULUM_LESSONS } from '../../data/curriculum';
import { getChordById } from '../../data/chords';
import { getPatternById } from '../../data/patterns';
import { audioEngine } from '../../engine/audioEngine';
import { recordLessonOutcome } from '../../engine/progressEngine';
import {
  ProfessorDailyPlan,
  ProfessorOutcome,
  ProfessorState,
  ProfessorStepKind,
  completeDailyStep,
  recordPracticeTimeSeconds,
} from '../../engine/professorEngine';
import { loadSoloState } from '../../soloLab/soloDrills';
import { SoloDrillId, SoloKey } from '../../soloLab/soloTypes';
import { SoloLabView } from '../../soloLab/SoloLabView';
import { ChordDiagramMini } from '../visuals/ChordDiagramMini';

interface ProfessorSessionViewProps {
  appState: StorageState;
  professorState: ProfessorState;
  plan: ProfessorDailyPlan;
  onUpdateAppState: (updater: (prev: StorageState) => StorageState) => void;
  onUpdateProfessorState: (next: ProfessorState) => void;
  onExit: () => void;
  onOpenFreeSoloLab: () => void;
  onDataChanged?: () => void;
}

type BackingStyle = 'groove_pop' | 'groove_balada' | 'groove_bossa' | 'click';
const GROOVE_OPTIONS: ReadonlyArray<{ id: BackingStyle; label: string }> = [
  { id: 'groove_pop', label: 'Pop/Rock' },
  { id: 'groove_balada', label: 'Balada' },
  { id: 'groove_bossa', label: 'MPB' },
  { id: 'click', label: 'Só Clique' },
];
const VOLUME_OPTIONS = [70, 100, 130, 160] as const;

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function getInitialStepKind(plan: ProfessorDailyPlan): ProfessorStepKind | 'done' {
  if (plan.completedAt || plan.steps.every((s) => Boolean(s.completedAt))) return 'done';
  const next = plan.steps.find((s) => !s.completedAt);
  return next ? next.kind : 'done';
}

export const ProfessorSessionView: React.FC<ProfessorSessionViewProps> = ({
  appState,
  professorState,
  plan,
  onUpdateAppState,
  onUpdateProfessorState,
  onExit,
  onOpenFreeSoloLab,
  onDataChanged,
}) => {
  const [activeKind, setActiveKind] = useState<ProfessorStepKind | 'done'>(() =>
    getInitialStepKind(plan)
  );
  const activeStep = useMemo(() => {
    if (activeKind === 'done') return null;
    return plan.steps.find((s) => s.kind === activeKind) ?? plan.steps[0];
  }, [plan, activeKind]);

  const activeLesson = useMemo(() => {
    if (activeKind !== 'lesson' || !activeStep?.lessonId) return null;
    return CURRICULUM_LESSONS.find((l) => l.id === activeStep.lessonId) ?? CURRICULUM_LESSONS[0];
  }, [activeKind, activeStep]);

  const [bpm, setBpm] = useState<number>(() => activeStep?.bpm ?? 68);
  const [grooveStyle, setGrooveStyle] = useState<BackingStyle>('groove_pop');
  const [backingEnabled, setBackingEnabled] = useState<boolean>(true);
  const [volumePct, setVolumePct] = useState<number>(() => audioEngine.getVolumeBoostPct());
  const [volumeOpen, setVolumeOpen] = useState(false);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [activeBarIndex, setActiveBarIndex] = useState(0);
  const [activeBeatInBar, setActiveBeatInBar] = useState(0);
  const [stepSeconds, setStepSeconds] = useState(0);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const [quizChoice, setQuizChoice] = useState<string | null>(null);

  const stepSecondsRef = useRef(0);
  stepSecondsRef.current = stepSeconds;
  const volumePopoverRef = useRef<HTMLDivElement | null>(null);

  // Sync BPM & reset local timer when switching between Step 1 / Step 2 / Step 3
  useEffect(() => {
    audioEngine.stopMetronome();
    setIsPlaying(false);
    setIsPaused(false);
    setActiveBarIndex(0);
    setActiveBeatInBar(0);
    setStepSeconds(0);
    setQuizChoice(null);
    if (activeStep) {
      setBpm(activeStep.bpm);
    }
  }, [activeKind, activeStep?.id]);

  // Dispose audio cleanly on unmount
  useEffect(() => {
    return () => {
      audioEngine.stopMetronome();
    };
  }, []);

  // Close volume popover when clicking outside
  useEffect(() => {
    if (!volumeOpen) return;
    const onDown = (e: MouseEvent) => {
      if (volumePopoverRef.current && !volumePopoverRef.current.contains(e.target as Node)) {
        setVolumeOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [volumeOpen]);

  // Real active timer — ONLY increments while actively playing
  useEffect(() => {
    if (!isPlaying || activeKind === 'solo' || activeKind === 'done') return;
    const id = window.setInterval(() => {
      setStepSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying, activeKind]);

  // Visual bar/beat sync with audioEngine
  useEffect(() => {
    if (!isPlaying || activeKind === 'solo' || activeKind === 'done') return;
    let raf = 0;
    const loop = () => {
      const ev = audioEngine.getActiveBeatEvent();
      if (ev && !ev.isCountIn) {
        setActiveBarIndex(ev.barIndex);
        setActiveBeatInBar(ev.beatInBar);
      }
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, [isPlaying, activeKind]);

  const chordPair = useMemo(() => {
    const ids = activeStep?.chordPair ?? ['Em', 'D'];
    const c1 = getChordById(ids[0]) ?? getChordById('Em') ?? null;
    const c2 = getChordById(ids[1]) ?? getChordById('D') ?? c1;
    return [c1, c2].filter((c): c is NonNullable<typeof c> => Boolean(c));
  }, [activeStep]);

  const currentPattern = useMemo(() => {
    if (activeKind === 'lesson' && activeLesson?.patternId) {
      return getPatternById(activeLesson.patternId) ?? null;
    }
    return getPatternById('strum_pendulo') ?? null;
  }, [activeKind, activeLesson]);

  const buildMetronomeCfg = () => ({
    bpm,
    timeSignature: (activeLesson?.timeSignature ?? '4/4') as '4/4' | '3/4' | '2/4' | '6/8',
    feel: (activeLesson?.defaultFeel ?? 'straight') as 'straight' | 'swing',
    gapClick: 'off' as const,
    countInBars: 1 as const,
    metronomeEnabled: true,
    guitarGuideEnabled: backingEnabled,
    backingStyle: grooveStyle,
    backingEnabled,
    pattern: currentPattern,
    chordProvider: (barIndex: number) => {
      if (chordPair.length === 0) return null;
      return chordPair[barIndex % chordPair.length];
    },
  });

  // Live config update while playing
  useEffect(() => {
    if (!isPlaying && !isPaused) return;
    audioEngine.updateMetronomeConfig(buildMetronomeCfg());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bpm, grooveStyle, backingEnabled, chordPair, currentPattern]);

  const handleTogglePlay = () => {
    audioEngine.unlock();
    if (isPlaying) {
      audioEngine.pauseMetronome();
      setIsPlaying(false);
      setIsPaused(true);
      return;
    }
    if (isPaused) {
      audioEngine.resumeMetronome();
      setIsPaused(false);
      setIsPlaying(true);
      return;
    }
    setActiveBarIndex(0);
    setActiveBeatInBar(0);
    setIsPaused(false);
    setIsPlaying(true);
    audioEngine.startMetronome(buildMetronomeCfg());
  };

  const handleRestart = () => {
    audioEngine.unlock();
    setActiveBarIndex(0);
    setActiveBeatInBar(0);
    setIsPaused(false);
    setIsPlaying(true);
    audioEngine.startMetronome(buildMetronomeCfg());
  };

  const handleChangeVolume = (pct: number) => {
    setVolumePct(pct);
    audioEngine.setVolumeBoostPct(pct);
    onDataChanged?.();
  };

  const playAudioExample = (ex: AudioCompareExample) => {
    audioEngine.unlock();
    if (ex.kind === 'chord' && ex.chordId) {
      const ch = getChordById(ex.chordId);
      if (ch) audioEngine.playChord(ch, { durationSec: 1.8 });
    } else if (ex.kind === 'chordSeq' && ex.chordIds) {
      const seq = ex.chordIds.map((id) => getChordById(id)).filter((c): c is NonNullable<typeof c> => Boolean(c));
      if (seq.length > 0) audioEngine.playChordSequence(seq, ex.bpm ?? 72);
    } else if (ex.kind === 'melodic' && ex.midiNotes) {
      ex.midiNotes.forEach((m, idx) => {
        audioEngine.playNote(m, (audioEngine.getCurrentTime() || 0) + idx * 0.34, 0.45);
      });
    } else if (ex.kind === 'intervals' && ex.midiNotes) {
      ex.midiNotes.forEach((m, idx) => {
        audioEngine.playNote(m, (audioEngine.getCurrentTime() || 0) + idx * 0.42, 0.75);
      });
    } else if (chordPair[0]) {
      audioEngine.playChord(chordPair[0], { durationSec: 1.6 });
    }
  };

  const commitStepOutcome = (
    stepKind: ProfessorStepKind,
    outcome: ProfessorOutcome,
    durationSec: number
  ) => {
    audioEngine.stopMetronome();
    setIsPlaying(false);
    setIsPaused(false);

    const safeDuration = Math.max(0, Math.round(durationSec));
    if (safeDuration > 0 || stepKind === 'solo') {
      recordPracticeTimeSeconds(
        `professor_${stepKind}`,
        safeDuration,
        `professor_${stepKind}`,
        stepKind === 'solo'
      );
    }

    const soloState = loadSoloState();
    const { state: nextProf, evaluation, plan: nextPlan } = completeDailyStep(
      appState,
      professorState,
      soloState,
      stepKind,
      outcome,
      safeDuration
    );

    // Keep legacy lesson records synced in StorageState when Step 2 is completed
    if (stepKind === 'lesson' && activeStep?.lessonId) {
      const lessonId = activeStep.lessonId;
      onUpdateAppState((prev) =>
        recordLessonOutcome(
          prev,
          lessonId,
          outcome === 'clean' ? 2 : 'stuck',
          bpm
        ).state
      );
    }

    onUpdateProfessorState(nextProf);
    setFeedbackMsg(evaluation.messagePt);
    window.setTimeout(() => setFeedbackMsg(null), 3500);
    onDataChanged?.();

    const nextPending = nextPlan.steps.find((s) => !s.completedAt);
    if (nextPending) {
      setActiveKind(nextPending.kind);
    } else {
      setActiveKind('done');
    }
  };

  // STEP 3: Embed Solo Lab directly in Professor Mode
  if (activeKind === 'solo' && activeStep) {
    return (
      <SoloLabView
        initialDrillId={(activeStep.soloDrillId ?? 'island_3') as SoloDrillId}
        initialKey={(activeStep.soloKey ?? 'Em') as SoloKey}
        professorMode
        onBack={() => setActiveKind('lesson')}
        onDataChanged={onDataChanged}
        onCompleteInProfessorMode={({ outcome, durationSec }) => {
          commitStepOutcome('solo', outcome, durationSec);
        }}
      />
    );
  }

  const beatsPerBar = activeLesson?.timeSignature === '3/4' ? 3 : 4;
  const activeChordIdx = chordPair.length > 0 ? activeBarIndex % chordPair.length : 0;
  const summary = professorState.dailyPlan?.lastSummary ?? plan.lastSummary;

  return (
    <div
      data-testid="professor-session-view"
      className="fixed inset-0 z-40 h-[100dvh] w-full bg-[#0B0F14] text-[#F4F1EA] flex flex-col overflow-hidden"
    >
      {/* Slim sticky header */}
      <header className="shrink-0 h-14 border-b border-[#1E2937] bg-[#0B0F14]/95 px-3 sm:px-5 flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid="prof-exit-btn"
          onClick={() => {
            audioEngine.stopMetronome();
            onExit();
          }}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#141B24] hover:bg-[#1C2633] border border-[#263244] text-xs font-semibold text-[#F4F1EA] cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Sair</span>
        </button>

        {/* 3 step progress chips */}
        <nav
          aria-label="Etapas do treino"
          className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          {plan.steps.map((step) => {
            const isCurrent = activeKind === step.kind;
            const isDone = Boolean(step.completedAt);
            const label =
              step.kind === 'review'
                ? '1 · Revisar'
                : step.kind === 'lesson'
                  ? '2 · Passo +1'
                  : '3 · Solar';
            return (
              <button
                key={step.id}
                type="button"
                data-testid={`prof-chip-${step.kind}`}
                onClick={() => setActiveKind(step.kind)}
                className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  isCurrent
                    ? 'bg-[#FF8A00] text-[#0B0F14] border-[#FF8A00]'
                    : isDone
                      ? 'bg-[#34D399]/14 text-[#34D399] border-[#34D399]/40'
                      : 'bg-[#141B24] text-[#9BA6B2] border-[#263244] hover:text-[#F4F1EA]'
                }`}
              >
                {isDone && !isCurrent && <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Active practiced timer */}
        <div
          data-testid="prof-active-timer"
          className="shrink-0 font-mono text-xs font-bold text-[#F4F1EA] bg-[#141B24] border border-[#263244] rounded-xl h-9 px-3 inline-flex items-center tabular-nums"
          title="Tempo ativo praticando nesta etapa"
        >
          {formatClock(stepSeconds)}
        </div>
      </header>

      {/* Floating feedback toast (never pushes controls off-screen or covers heading) */}
      {feedbackMsg && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-50 rounded-xl bg-[#0E141C]/95 border border-[#34D399]/50 px-4 py-2 text-xs font-semibold text-[#6EE7B7] shadow-2xl whitespace-nowrap max-w-[calc(100vw-32px)] truncate"
        >
          {feedbackMsg}
        </div>
      )}

      {/* Main scrollable stage */}
      <main className="flex-1 overflow-y-auto px-3 sm:px-6 py-3 sm:py-4">
        <div className="max-w-3xl mx-auto space-y-3 sm:space-y-3.5">

          {/* COMPLETION SCREEN */}
          {activeKind === 'done' ? (
            <section
              data-testid="prof-done-screen"
              className="rounded-2xl bg-[#141B24] border border-[#34D399]/45 p-6 sm:p-8 text-center space-y-6"
            >
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#34D399]/15 border border-[#34D399]/40 text-[#34D399] mx-auto">
                <CheckCircle2 className="w-7 h-7" aria-hidden="true" />
              </div>

              <div className="space-y-1.5">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F4F1EA]">
                  Treino de hoje concluído!
                </h1>
                <p className="font-mono text-xs text-[#34D399] tabular-nums">
                  Tempo ativo hoje: {formatClock(summary?.totalSecondsToday ?? professorState.todaySeconds)}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
                <div className="rounded-xl bg-[#0E141C] border border-[#243040] p-4 space-y-1.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#34D399]">
                    Consolidado hoje
                  </div>
                  {(summary?.consolidatedLabels?.length ?? 0) > 0 ? (
                    <ul className="text-sm text-[#F4F1EA] space-y-1">
                      {summary!.consolidatedLabels.map((lbl) => (
                        <li key={lbl}>• {lbl}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-[#9BA6B2]">Ritmo salvo para retomar com leveza.</p>
                  )}
                </div>

                <div className="rounded-xl bg-[#0E141C] border border-[#243040] p-4 space-y-1.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-[#FDBA74]">
                    Volta amanhã
                  </div>
                  {(summary?.tomorrowLabels?.length ?? 0) > 0 ? (
                    <ul className="text-sm text-[#F4F1EA] space-y-1">
                      {summary!.tomorrowLabels.map((lbl) => (
                        <li key={lbl}>• {lbl}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-[#9BA6B2]">Tudo limpo! Amanhã sobe o próximo degrau.</p>
                  )}
                </div>
              </div>

              {summary?.nextLessonTitle && (
                <div className="rounded-xl bg-[#10161F] border border-[#243040] px-4 py-3 text-xs text-[#CBD5E1]">
                  Próximo passo +1:{' '}
                  <strong className="text-[#FF8A00]">{summary.nextLessonTitle}</strong>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  data-testid="prof-done-home"
                  onClick={onExit}
                  className="flex-1 h-12 rounded-xl bg-[#FF8A00] hover:bg-[#ff9b24] text-[#0B0F14] font-bold text-sm cursor-pointer"
                >
                  Voltar ao início
                </button>
                <button
                  type="button"
                  data-testid="prof-done-solo"
                  onClick={onOpenFreeSoloLab}
                  className="flex-1 h-12 rounded-xl bg-[#1B2431] hover:bg-[#243040] border border-[#324256] text-[#F4F1EA] font-bold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Music2 className="w-4 h-4 text-[#FF8A00]" aria-hidden="true" />
                  <span>Treinar mais (Solo Lab livre)</span>
                </button>
              </div>
            </section>
          ) : activeKind === 'review' && activeStep ? (
            /* STEP 1: REVISAR */
            <section className="space-y-4">
              <div className="space-y-1">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#FF8A00]">
                  Etapa 1 de 3 · Revisar (~3 min)
                </div>
                <h1 className="font-display text-2xl font-bold text-[#F4F1EA]">
                  {activeStep.title}
                </h1>
                <p className="text-sm text-[#9BA6B2]">
                  Alterne os dois acordes em loop no compasso. O professor destaca o acorde da vez.
                </p>
              </div>

              {/* Side-by-side chord diagrams */}
              <div className="grid grid-cols-2 gap-3 sm:gap-4">
                {chordPair.map((chord, idx) => {
                  const isActive = isPlaying && activeChordIdx === idx;
                  return (
                    <div
                      key={`${chord.id}_${idx}`}
                      className={`rounded-2xl p-3 sm:p-4 flex flex-col items-center justify-center border transition-colors ${
                        isActive
                          ? 'bg-[#FF8A00]/12 border-[#FF8A00]'
                          : 'bg-[#141B24] border-[#243040]'
                      }`}
                    >
                      <div className="text-[11px] font-mono uppercase tracking-wider text-[#9BA6B2] mb-1">
                        Compasso {idx + 1} · {chord.symbol}
                      </div>
                      <ChordDiagramMini
                        voicing={chord}
                        size="md"
                        showIntervals
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playChord(chord, { durationSec: 1.5 });
                        }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Live beat bar */}
              <div className="flex items-center justify-center gap-2 py-1">
                {Array.from({ length: beatsPerBar }).map((_, b) => {
                  const lit = isPlaying && activeBeatInBar === b;
                  return (
                    <div
                      key={b}
                      className={`h-2.5 flex-1 max-w-20 rounded-full transition-colors ${
                        lit
                          ? b === 0
                            ? 'bg-[#FF8A00]'
                            : 'bg-[#38BDF8]'
                          : 'bg-[#1E2937]'
                      }`}
                    />
                  );
                })}
              </div>
            </section>
          ) : activeKind === 'lesson' && activeStep && activeLesson ? (
            /* STEP 2: PASSO +1 */
            <section className="space-y-3">
              <div className="space-y-0.5">
                <div className="text-[11px] font-mono uppercase tracking-wider text-[#FF8A00]">
                  Etapa 2 de 3 · Passo +1 · Fase {activeLesson.phase} ({activeLesson.code})
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[#F4F1EA]">
                  {activeLesson.title}
                </h1>
                <p className="text-xs sm:text-sm text-[#CBD5E1] leading-snug">
                  {activeLesson.objective}
                </p>
              </div>

              {/* Audio examples */}
              {activeLesson.audioExamples.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {activeLesson.audioExamples.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => playAudioExample(ex)}
                      className="inline-flex items-center gap-2 h-9 px-3 rounded-xl bg-[#141B24] hover:bg-[#1B2431] border border-[#243040] hover:border-[#FF8A00]/60 text-xs font-semibold text-[#F4F1EA] cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#FF8A00]" aria-hidden="true" />
                      <span>{ex.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Compact chord diagrams if the lesson uses chords */}
              {chordPair.length > 0 && (
                <div className="grid grid-cols-2 gap-3">
                  {chordPair.map((chord, idx) => (
                    <div
                      key={`${chord.id}_${idx}`}
                      className={`rounded-2xl p-2 flex flex-col items-center border transition-colors ${
                        isPlaying && activeChordIdx === idx
                          ? 'bg-[#FF8A00]/12 border-[#FF8A00]'
                          : 'bg-[#141B24] border-[#243040]'
                      }`}
                    >
                      <ChordDiagramMini
                        voicing={chord}
                        size="sm"
                        showIntervals
                        onClick={() => {
                          audioEngine.unlock();
                          audioEngine.playChord(chord, { durationSec: 1.5 });
                        }}
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Quick direct mission prompt */}
              <div className="rounded-xl bg-[#141B24] border border-[#243040] p-3 space-y-1.5">
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#38BDF8]">
                  Toque agora
                </div>
                <p className="text-xs sm:text-sm font-medium text-[#F4F1EA] leading-snug">
                  {activeLesson.missionPrompt}
                </p>
                <ol className="text-[11px] sm:text-xs text-[#9BA6B2] space-y-0.5 list-decimal list-inside">
                  {activeLesson.steps123.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ol>
              </div>

              {/* Collapsible explanation / extra theory / quiz */}
              <details
                data-testid="prof-lesson-details"
                className="group rounded-xl bg-[#10161F] border border-[#243040] px-3.5 py-2.5"
              >
                <summary className="list-none flex items-center justify-between gap-2 text-xs font-semibold text-[#9BA6B2] hover:text-[#F4F1EA] cursor-pointer">
                  <span>Ver explicação do professor</span>
                  <ChevronDown
                    className="w-4 h-4 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="mt-3 pt-3 border-t border-[#243040] space-y-3 text-xs text-[#CBD5E1] leading-relaxed">
                  <p>
                    <strong className="text-[#F4F1EA]">Por que importa:</strong>{' '}
                    {activeLesson.whyItMatters}
                  </p>
                  <p>{activeLesson.technicalDetailPt}</p>
                  {activeLesson.compareNotePt && (
                    <p className="text-[#9BA6B2]">{activeLesson.compareNotePt}</p>
                  )}

                  {activeLesson.quizPrompt && activeLesson.quizOptions && (
                    <div className="pt-2 space-y-2 border-t border-[#243040]">
                      <div className="font-semibold text-[#F4F1EA]">{activeLesson.quizPrompt}</div>
                      <div className="flex flex-wrap gap-2">
                        {activeLesson.quizOptions.map((opt) => {
                          const picked = quizChoice === opt.id;
                          const correct = opt.id === activeLesson.quizAnswerId;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setQuizChoice(opt.id)}
                              className={`h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                                picked
                                  ? correct
                                    ? 'bg-[#34D399]/20 border-[#34D399] text-[#6EE7B7]'
                                    : 'bg-[#F87171]/20 border-[#F87171] text-[#FCA5A5]'
                                  : 'bg-[#141B24] border-[#263244] text-[#CBD5E1] hover:border-[#FF8A00]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                      {quizChoice && activeLesson.quizExplainPt && (
                        <p className="text-[11px] text-[#9BA6B2]">{activeLesson.quizExplainPt}</p>
                      )}
                    </div>
                  )}
                </div>
              </details>
            </section>
          ) : null}

          {/* Integrated Groove / Base / BPM / Volume bar (Steps 1 & 2) */}
          {activeKind !== 'done' && activeStep && (
            <section className="rounded-2xl bg-[#141B24] border border-[#243040] p-3.5 sm:p-4 space-y-3">
              {/* Row 1: Play/Pause/Restart + BPM */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="prof-play-btn"
                    onClick={handleTogglePlay}
                    className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-xl bg-[#FF8A00] hover:bg-[#ff9b24] text-[#0B0F14] font-bold text-sm cursor-pointer"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                        <span>Pausar</span>
                      </>
                    ) : isPaused ? (
                      <>
                        <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                        <span>Continuar</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                        <span>Tocar</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleRestart}
                    className="inline-flex items-center justify-center h-11 w-11 rounded-xl bg-[#0E141C] hover:bg-[#1B2431] border border-[#263244] text-[#CBD5E1] cursor-pointer"
                    aria-label="Recomeçar"
                    title="Recomeçar"
                  >
                    <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {/* Tactile BPM */}
                <div className="inline-flex items-center gap-1 rounded-xl bg-[#0E141C] border border-[#263244] p-1">
                  <button
                    type="button"
                    onClick={() => setBpm((v) => Math.max(40, v - 4))}
                    className="h-9 w-9 rounded-lg hover:bg-[#1B2431] inline-flex items-center justify-center text-[#CBD5E1] cursor-pointer"
                    aria-label="Diminuir 4 BPM"
                  >
                    <Minus className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <span className="font-mono text-sm font-bold text-[#F4F1EA] px-2 tabular-nums">
                    {bpm} BPM
                  </span>
                  <button
                    type="button"
                    onClick={() => setBpm((v) => Math.min(160, v + 4))}
                    className="h-9 w-9 rounded-lg hover:bg-[#1B2431] inline-flex items-center justify-center text-[#CBD5E1] cursor-pointer"
                    aria-label="Aumentar 4 BPM"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Row 2: Groove + Base + Volume */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#243040]">
                <div className="flex flex-wrap items-center gap-1">
                  {GROOVE_OPTIONS.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGrooveStyle(g.id)}
                      className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                        grooveStyle === g.id
                          ? 'bg-[#FF8A00]/20 border-[#FF8A00] text-[#FF8A00]'
                          : 'bg-[#0E141C] border-[#263244] text-[#9BA6B2] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBackingEnabled((b) => !b)}
                    className={`h-8 px-3 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                      backingEnabled
                        ? 'bg-[#34D399]/18 border-[#34D399] text-[#34D399]'
                        : 'bg-[#0E141C] border-[#263244] text-[#9BA6B2]'
                    }`}
                  >
                    Base
                  </button>

                  <div className="relative" ref={volumePopoverRef}>
                    <button
                      type="button"
                      onClick={() => setVolumeOpen((o) => !o)}
                      className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-[#0E141C] border border-[#263244] text-[11px] font-mono font-bold text-[#F4F1EA] cursor-pointer"
                    >
                      <Headphones className="w-3.5 h-3.5 text-[#FF8A00]" aria-hidden="true" />
                      <span>{volumePct}%</span>
                    </button>

                    {volumeOpen && (
                      <div className="absolute right-0 bottom-10 w-48 rounded-xl bg-[#141B24] border border-[#2B394E] p-2 shadow-2xl z-50">
                        <div className="text-[10px] font-mono uppercase text-[#9BA6B2] mb-1.5 px-1">
                          Volume
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {VOLUME_OPTIONS.map((v) => (
                            <button
                              key={v}
                              type="button"
                              onClick={() => handleChangeVolume(v)}
                              className={`h-8 rounded-lg font-mono text-[11px] font-bold border cursor-pointer ${
                                volumePct === v
                                  ? 'bg-[#FF8A00] border-[#FF8A00] text-[#0B0F14]'
                                  : 'bg-[#0E141C] border-[#263244] text-[#CBD5E1]'
                              }`}
                            >
                              {v}%
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Clean 2-button footer (Steps 1 & 2) */}
      {activeKind !== 'done' && activeStep && (
        <footer className="shrink-0 border-t border-[#1E2937] bg-[#0B0F14]/95 px-3 sm:px-6 py-3 pb-safe">
          <div className="max-w-3xl mx-auto grid grid-cols-2 gap-3">
            <button
              type="button"
              data-testid="prof-btn-slower"
              onClick={() => commitStepOutcome(activeStep.kind, 'slower', stepSecondsRef.current)}
              className="h-12 sm:h-14 rounded-xl bg-[#141B24] hover:bg-[#1B2431] border border-[#FF8A00]/60 text-[#FDBA74] font-bold text-sm cursor-pointer transition-colors"
            >
              Mais devagar
            </button>
            <button
              type="button"
              data-testid="prof-btn-clean"
              onClick={() => commitStepOutcome(activeStep.kind, 'clean', stepSecondsRef.current)}
              className="h-12 sm:h-14 rounded-xl bg-[#34D399] hover:bg-[#4ae0a9] text-[#0B0F14] font-bold text-sm cursor-pointer transition-colors"
            >
              Foi limpo
            </button>
          </div>
        </footer>
      )}
    </div>
  );
};
