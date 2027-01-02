import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
} from 'lucide-react';
import {
  AchievementBadge,
  AudioCompareExample,
  BpmEvaluation,
  DidacticSpeed,
  Lesson6Block,
  LessonRating,
  StorageState,
} from '../../types/domain';
import { getLessonByCode } from '../../data/curriculum';
import { getChordById } from '../../data/chords';
import { getPatternById } from '../../data/patterns';
import { getLessonQuickGuide } from '../../data/quickGuides';
import { convertNotationRegion } from '../../data/musicTheory';
import { audioEngine } from '../../engine/audioEngine';
import {
  getBpmProgressKey,
  recordBpmEvaluation,
  recordLessonOutcome,
} from '../../engine/progressEngine';
import { ChordDiagramMini } from '../visuals/ChordDiagramMini';
import { FingerpickTabSVG } from '../visuals/FingerpickTabSVG';
import { PendulumSVG } from '../visuals/PendulumSVG';
import { StaffSVG, StaffNoteItem } from '../visuals/StaffSVG';
import { QuickGuideCard } from '../ui/QuickGuideCard';
import { TactileStepper } from '../ui/TactileStepper';
import { BpmProgressControls } from '../ui/BpmProgressControls';
import { BeatCompassoStrip } from '../ui/BeatCompassoStrip';
import { DiagramZoomModal } from '../modals/DiagramZoomModal';

const BPM_PRESETS = [45, 55, 65, 75, 85, 95, 110, 120];
const VOLUME_OPTIONS = [70, 100, 130, 160] as const;
type BackingStyle = 'groove_pop' | 'groove_balada' | 'groove_bossa' | 'click';
const GROOVE_OPTIONS: Array<{ id: BackingStyle; label: string }> = [
  { id: 'groove_pop', label: 'Pop/Rock' },
  { id: 'groove_balada', label: 'Balada' },
  { id: 'groove_bossa', label: 'MPB' },
  { id: 'click', label: 'Só Clique' },
];

interface LessonBodyPanelProps {
  lesson: Lesson6Block;
  state: StorageState;
  onUpdateState: (updater: (prev: StorageState) => StorageState) => void;
  speed?: DidacticSpeed;
  onSpeedChange?: (sp: DidacticSpeed) => void;
  onSelectCrossLesson?: (lesson: Lesson6Block) => void;
  onOpenInTrack?: (lessonId: string) => void;
  onNavigateToExams?: () => void;
  onNotifyBadge?: (badges: AchievementBadge[]) => void;
  showPhase5ExamShortcut?: boolean;
  insideSession?: boolean;
  activeLadderStep?: number;
  onSelectLadderStep?: (step: number) => void;
}

export const LessonBodyPanel: React.FC<LessonBodyPanelProps> = ({
  lesson,
  state,
  onUpdateState,
  speed: controlledSpeed,
  onSpeedChange,
  onSelectCrossLesson,
  onOpenInTrack,
  onNavigateToExams,
  onNotifyBadge,
  showPhase5ExamShortcut = false,
  insideSession = false,
  activeLadderStep,
  onSelectLadderStep,
}) => {
  const [localSpeed, setLocalSpeed] = useState<DidacticSpeed>(state.settings.defaultSpeed);
  const speed = controlledSpeed ?? localSpeed;
  const updateSpeed = (sp: DidacticSpeed) => {
    if (onSpeedChange) onSpeedChange(sp);
    else setLocalSpeed(sp);
  };

  const bpmKey = getBpmProgressKey(lesson.code);
  const bpmEntry = state.bpmProgress?.[bpmKey];

  const [bpm, setBpm] = useState<number>(bpmEntry?.proximoBpmSugerido ?? lesson.patternBpm);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [readyToEvaluateBpm, setReadyToEvaluateBpm] = useState(false);
  const [bpmEvalMsg, setBpmEvalMsg] = useState<string | null>(null);
  const [activeBeat, setActiveBeat] = useState<number>(0);
  const [activeBarIdx, setActiveBarIdx] = useState<number>(0);
  const [isCountIn, setIsCountIn] = useState(false);
  const [activeChordIdx, setActiveChordIdx] = useState(0);
  const [clickEnabled, setClickEnabled] = useState<boolean>(state.settings.metronomeEnabled);
  const [guideEnabled, setGuideEnabled] = useState<boolean>(state.settings.guitarGuideEnabled);
  const [backingStyle, setBackingStyle] = useState<BackingStyle>('groove_pop');
  const [backingEnabled, setBackingEnabled] = useState<boolean>(true);
  const [volumePct, setVolumePct] = useState<number>(() => audioEngine.getVolumeBoostPct());
  const [showIntervals, setShowIntervals] = useState<boolean>(lesson.track === 'T');
  const [quizChoice, setQuizChoice] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [chordZoomOpen, setChordZoomOpen] = useState(false);
  const rafRef = useRef<number | null>(null);

  const stopPractice = (markEvaluatable = false) => {
    audioEngine.stopMetronome();
    setIsPlaying(false);
    setIsPaused(false);
    setIsCountIn(false);
    setActiveBeat(0);
    setActiveBarIdx(0);
    if (markEvaluatable) setReadyToEvaluateBpm(true);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  };

  useEffect(() => {
    stopPractice(false);
    const savedTarget = state.bpmProgress?.[getBpmProgressKey(lesson.code)]?.proximoBpmSugerido;
    setBpm(savedTarget ?? lesson.patternBpm);
    setActiveChordIdx(0);
    setShowIntervals(lesson.track === 'T');
    setQuizChoice(null);
    setFeedbackBanner(null);
    setBpmEvalMsg(null);
    setReadyToEvaluateBpm(false);
  }, [lesson.id, lesson.code, lesson.patternBpm, lesson.track]);

  useEffect(() => {
    return () => {
      stopPractice(false);
    };
  }, []);

  useEffect(() => {
    if (isPlaying || isPaused) {
      audioEngine.updateMetronomeConfig({
        bpm,
        speedMultiplier: speed,
        metronomeEnabled: clickEnabled,
        guitarGuideEnabled: guideEnabled,
        backingStyle,
        backingEnabled,
      });
    }
  }, [bpm, speed, isPlaying, isPaused, clickEnabled, guideEnabled, backingStyle, backingEnabled]);

  const lessonProgress = state.lessons[lesson.id];
  const pattern = lesson.patternId ? getPatternById(lesson.patternId) : undefined;
  const shouldShowRightHandVisual =
    Boolean(pattern) &&
    (lesson.visualKind === 'strum' ||
      lesson.visualKind === 'fingerpick' ||
      lesson.track === 'V');
  const activeChord = getChordById(lesson.chordIds[activeChordIdx] ?? lesson.chordIds[0]);
  const lessonGuide = getLessonQuickGuide(lesson);

  // Build optional StaffSVG notes when visualKind === 'staff'
  const staffNotes: StaffNoteItem[] = React.useMemo(() => {
    if (lesson.visualKind !== 'staff') return [];
    const melodicEx = lesson.audioExamples.find((ex) => ex.midiNotes && ex.midiNotes.length > 0);
    if (melodicEx?.midiNotes) {
      return melodicEx.midiNotes.slice(0, 8).map((midi, idx) => ({
        midi: midi < 55 ? midi + 12 : midi, // transpose up 1 octave (8vb) for clear treble staff display
        slot: idx,
      }));
    }
    return [60, 62, 64, 65, 67].map((midi, idx) => ({ midi, slot: idx }));
  }, [lesson]);

  const startLessonRaf = (chords: Array<NonNullable<ReturnType<typeof getChordById>>>) => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    const tick = () => {
      const ev = audioEngine.getActiveBeatEvent();
      if (ev) {
        setIsCountIn(ev.isCountIn);
        setActiveBeat(ev.beatInBar);
        if (!ev.isCountIn) {
          setActiveBarIdx(ev.barIndex);
          if (chords.length > 0) {
            setActiveChordIdx(ev.barIndex % chords.length);
          }
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  };

  const toggleMetronome = () => {
    const chords = lesson.chordIds
      .map((id) => getChordById(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    if (isPlaying) {
      audioEngine.pauseMetronome();
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      setIsPlaying(false);
      setIsPaused(true);
      setReadyToEvaluateBpm(true);
      return;
    }
    if (isPaused) {
      audioEngine.resumeMetronome();
      setIsPaused(false);
      setIsPlaying(true);
      startLessonRaf(chords);
      return;
    }
    setReadyToEvaluateBpm(false);
    audioEngine.startMetronome({
      bpm,
      speedMultiplier: speed,
      timeSignature: lesson.timeSignature,
      feel: lesson.defaultFeel,
      gapClick: 'off',
      countInBars: state.settings.countInBars,
      metronomeEnabled: clickEnabled,
      guitarGuideEnabled: guideEnabled,
      backingStyle,
      backingEnabled,
      pattern: shouldShowRightHandVisual ? (pattern ?? null) : null,
      activeChord: chords[0] ?? null,
      chordProvider: (barIdx) => {
        const c = chords[barIdx % Math.max(1, chords.length)];
        return c ?? null;
      },
    });
    setIsPlaying(true);
    setIsPaused(false);
    startLessonRaf(chords);
  };

  const handleVolumeChange = (pct: number) => {
    setVolumePct(pct);
    audioEngine.setVolumeBoostPct(pct);
  };

  const playAudioExample = (ex: AudioCompareExample) => {
    stopPractice();
    const rate = speed;
    if (ex.kind === 'melodic' && ex.midiNotes) {
      audioEngine.playMelodicSequence(ex.midiNotes, 0.42 / rate);
      return;
    }
    if (ex.kind === 'intervals' && ex.midiNotes) {
      audioEngine.playMelodicSequence(ex.midiNotes, 0.5 / rate);
      return;
    }
    if (ex.kind === 'chord' && ex.chordId) {
      const c = getChordById(ex.chordId);
      audioEngine.playChord(c, { durationSec: 2.0, velocity: 0.46 });
      return;
    }
    if (ex.kind === 'chordSeq' && ex.chordIds) {
      const voicings = ex.chordIds
        .map((id) => getChordById(id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x));
      audioEngine.playChordSequence(voicings, 0.98 / rate);
      return;
    }
    if (ex.kind === 'st_sw') {
      audioEngine.playGrooveDemo('straight', (ex.bpm ?? 86) * rate);
      window.setTimeout(() => audioEngine.playGrooveDemo('swing', (ex.bpm ?? 86) * rate), Math.round(3100 / rate));
      return;
    }
    if (ex.kind === 'cents' && ex.midiNotes?.[0]) {
      audioEngine.playDetunedPair(ex.midiNotes[0], ex.centsOffset ?? 18);
      return;
    }
    if (ex.kind === 'pattern' && ex.patternId) {
      const p = getPatternById(ex.patternId);
      const c = ex.chordId ? getChordById(ex.chordId) : activeChord;
      if (p && c) {
        audioEngine.startMetronome({
          bpm: ex.bpm ?? 72,
          speedMultiplier: rate,
          timeSignature: p.timeSignature,
          feel: p.defaultFeel,
          gapClick: 'off',
          countInBars: 0,
          metronomeEnabled: true,
          guitarGuideEnabled: true,
          pattern: p,
          activeChord: c,
        });
        setIsPlaying(true);
        window.setTimeout(() => stopPractice(), Math.round(5200 / rate));
      }
    }
  };

  const handleBpmEvaluation = (evaluation: BpmEvaluation) => {
    const preview = recordBpmEvaluation(state, bpmKey, bpm, evaluation, {
      syncItemId: lesson.linkedItemId,
    });
    onUpdateState((prev) =>
      recordBpmEvaluation(prev, bpmKey, bpm, evaluation, {
        syncItemId: lesson.linkedItemId,
      }).state
    );
    setBpm(preview.entry.proximoBpmSugerido);
    setBpmEvalMsg(preview.messagePt);
    setReadyToEvaluateBpm(false);
  };

  const handleRateLesson = (rating: LessonRating) => {
    stopPractice(false);
    const preview = recordLessonOutcome(state, lesson.id, rating, bpm);
    onUpdateState((prev) => recordLessonOutcome(prev, lesson.id, rating, bpm).state);
    setBpm(preview.nextBpm);
    setFeedbackBanner(preview.messagePt);
    if (preview.newlyUnlocked.length > 0 && onNotifyBadge) {
      onNotifyBadge(preview.newlyUnlocked);
    }
  };

  return (
    <div
      className={
        insideSession
          ? 'rounded-xl bg-[#10161F] border border-[#243040] p-4 space-y-5'
          : 'rounded-2xl bg-[#141B24] border border-[#243040] p-4 sm:p-5 space-y-5'
      }
      data-testid="lesson-body-panel"
    >
      {/* Header + Cross-links / Open in Track */}
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#243040] pb-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#FF8A00]">
            <span className="px-2 py-0.5 rounded bg-[#FF8A00]/15 border border-[#FF8A00]/35 font-bold">
              {lesson.code}
            </span>
            <span>{lesson.mqmRef}</span>
          </div>
          <h3 className="text-lg sm:text-xl font-bold text-[#F4F1EA]">{lesson.title}</h3>

          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            {onOpenInTrack && (
              <button
                type="button"
                onClick={() => {
                  stopPractice();
                  onOpenInTrack(lesson.id);
                }}
                className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#141B24] border border-[#243040] hover:border-[#FF8A00] text-[11px] font-semibold text-[#FF8A00] cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                Abrir na Trilha
              </button>
            )}
            {onSelectCrossLesson &&
              lesson.crossLinks?.map((cl) => (
                <button
                  key={cl.lessonId}
                  type="button"
                  onClick={() => {
                    const target = getLessonByCode(cl.lessonId);
                    if (target) onSelectCrossLesson(target);
                  }}
                  className="h-7 px-2.5 rounded-lg bg-[#10161F] border border-[#243040] hover:border-[#38BDF8] text-[11px] font-semibold text-[#38BDF8] cursor-pointer"
                >
                  {cl.label}
                </button>
              ))}
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-1">
            {[1, 2, 3].map((s) => (
              <Star
                key={s}
                className={`w-4 h-4 ${
                  (lessonProgress?.stars ?? 0) >= s ? 'text-[#FBBF24] fill-[#FBBF24]' : 'text-[#334155]'
                }`}
                aria-hidden="true"
              />
            ))}
          </div>
          {insideSession && (
            <div className="flex items-center gap-1 bg-[#141B24] border border-[#243040] rounded-lg p-0.5">
              {([0.5, 0.75, 1] as DidacticSpeed[]).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => updateSpeed(sp)}
                  className={`h-7 px-2 rounded font-mono text-[11px] font-bold cursor-pointer ${
                    speed === sp ? 'bg-[#FF8A00] text-[#0B0F14]' : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                  }`}
                >
                  {Math.round(sp * 100)}%
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* BLOCK 1: Objetivo em 1 frase */}
      <div className="rounded-xl bg-[#141B24] border border-[#243040] p-3.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF8A00]">
          1. Objetivo da Aula
        </div>
        <p className="text-sm font-semibold text-[#F4F1EA] mt-1 leading-relaxed">
          {lesson.objective}
        </p>
      </div>

      {/* BLOCK 2: Para que serve (collapsed by default to keep lesson focused) */}
      <details className="rounded-xl bg-[#141B24]/70 border border-[#243040] px-3.5 py-2.5 group">
        <summary className="flex items-center justify-between text-xs font-bold text-[#38BDF8] cursor-pointer list-none">
          <span>2. Para Que Serve — Ver explicação</span>
          <ChevronDown
            className="w-4 h-4 transition-transform group-open:rotate-180 shrink-0"
            aria-hidden="true"
          />
        </summary>
        <p className="text-xs sm:text-sm text-[#9BA6B2] mt-2 pt-2 border-t border-[#243040] leading-relaxed">
          {lesson.whyItMatters}
        </p>
      </details>

      {/* BLOCK 3: Ouça e Compare */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#34D399]">
            3. Ouça e Compare ({Math.round(speed * 100)}%)
          </div>
          {activeChord && (
            <button
              type="button"
              onClick={() => audioEngine.playChordXRay(activeChord, 0.3)}
              className="text-[11px] font-semibold text-[#38BDF8] hover:underline cursor-pointer"
            >
              Arpejar {convertNotationRegion(activeChord.symbol, state.settings.notationRegion)} corda a corda
            </button>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {lesson.audioExamples.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => playAudioExample(ex)}
              className="flex items-start gap-2.5 rounded-xl bg-[#141B24] border border-[#243040] hover:border-[#34D399] p-3 text-left transition-colors cursor-pointer"
            >
              <Volume2 className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="text-xs font-bold text-[#F4F1EA]">{ex.label}</div>
                <div className="text-[11px] text-[#9BA6B2] mt-0.5">{ex.description}</div>
              </div>
            </button>
          ))}
        </div>
        {lesson.compareNotePt && (
          <p className="text-xs text-[#9BA6B2] italic">{lesson.compareNotePt}</p>
        )}
      </div>

      {/* BLOCK 4: O que fazer com as mãos + visual + mini-quiz inline */}
      <div className="space-y-3">
        <details className="rounded-xl bg-[#141B24]/70 border border-[#243040] px-3.5 py-2.5 group">
          <summary className="flex items-center justify-between text-xs font-bold text-[#C084FC] cursor-pointer list-none">
            <span>4. O Que Fazer com as Mãos — Ver passo a passo ({lesson.steps123.length} passos)</span>
            <ChevronDown
              className="w-4 h-4 transition-transform group-open:rotate-180 shrink-0"
              aria-hidden="true"
            />
          </summary>
          <ol className="space-y-1.5 text-xs sm:text-sm text-[#F4F1EA] mt-2.5 pt-2.5 border-t border-[#243040]">
            {lesson.steps123.map((st, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-[#C084FC]/20 text-[#E9D5FF] font-mono text-xs font-bold shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span className="leading-relaxed">{st}</span>
              </li>
            ))}
          </ol>
        </details>

        {lesson.visualKind === 'staff' && staffNotes.length > 0 && (
          <StaffSVG notes={staffNotes} title={`Pentagrama · ${lesson.title}`} showNoteGuide compact />
        )}

        {lesson.chordIds.length > 0 && (
          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[#9BA6B2]">
                Diagramas da aula (toque para ouvir)
              </span>
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-0.5 bg-[#141B24] border border-[#243040] rounded-lg p-0.5">
                  <button
                    type="button"
                    onClick={() => setShowIntervals(false)}
                    aria-pressed={!showIntervals}
                    className={`h-6 px-2 rounded text-[10px] font-bold cursor-pointer ${
                      !showIntervals ? 'bg-[#38BDF8] text-[#0B0F14]' : 'text-[#9BA6B2]'
                    }`}
                  >
                    Dedos
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowIntervals(true)}
                    aria-pressed={showIntervals}
                    className={`h-6 px-2 rounded text-[10px] font-bold cursor-pointer ${
                      showIntervals ? 'bg-[#38BDF8] text-[#0B0F14]' : 'text-[#9BA6B2]'
                    }`}
                  >
                    Notas
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setChordZoomOpen(true)}
                  className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg bg-[#141B24] border border-[#243040] hover:border-[#38BDF8] text-[11px] font-semibold text-[#38BDF8] cursor-pointer"
                >
                  <Maximize2 className="w-3 h-3" aria-hidden="true" />
                  Ampliar
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              {lesson.chordIds.map((cid, idx) => {
                const c = getChordById(cid);
                if (!c) return null;
                const isAct = idx === activeChordIdx;
                return (
                  <div
                    key={cid}
                    className={`rounded-xl border p-1.5 flex flex-col items-center ${
                      isAct ? 'bg-[#FF8A00]/15 border-[#FF8A00]' : 'bg-[#141B24] border-[#243040]'
                    }`}
                  >
                    <ChordDiagramMini
                      voicing={c}
                      size="md"
                      showIntervals={showIntervals}
                      onPlay={() => {
                        setActiveChordIdx(idx);
                        audioEngine.playChord(c, { durationSec: 1.8, velocity: 0.44 });
                      }}
                    />
                  </div>
                );
              })}
            </div>
            <DiagramZoomModal
              isOpen={chordZoomOpen}
              onClose={() => setChordZoomOpen(false)}
              title={`Acordes da Aula ${lesson.code} · ${lesson.title}`}
              subtitle="Clique em qualquer acorde para ouvir"
              showChordLegend
              renderContent={() => (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-3xl mx-auto">
                  {lesson.chordIds.map((cid) => {
                    const c = getChordById(cid);
                    if (!c) return null;
                    return (
                      <div key={cid} className="rounded-xl bg-[#10161F] border border-[#243040] p-3 flex flex-col items-center gap-1.5">
                        <ChordDiagramMini
                          voicing={c}
                          fluid
                          showIntervals={showIntervals}
                          className="w-full max-w-[200px]"
                          onPlay={() => audioEngine.playChord(c, { durationSec: 1.8, velocity: 0.44 })}
                        />
                        <span className="text-xs text-[#9BA6B2]">{c.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            />
          </div>
        )}

        {/* Right-hand animated visual (hidden on conceptual theory lessons like T01) */}
        {shouldShowRightHandVisual &&
          pattern &&
          (pattern.kind === 'fingerpick' ? (
            <FingerpickTabSVG
              pattern={pattern}
              activeChord={activeChord}
              isPlaying={isPlaying}
              activeBarIndex={lesson.chordIds.length > 1 ? activeChordIdx : null}
            />
          ) : (
            <PendulumSVG
              pattern={pattern}
              activeChord={activeChord}
              activeBarIndex={lesson.chordIds.length > 1 ? activeChordIdx : null}
              isPlaying={isPlaying}
            />
          ))}

        {/* Inline Mini-Quiz (Check-up Rápido) */}
        {lesson.quizPrompt && lesson.quizOptions && lesson.quizAnswerId && (
          <div
            className="rounded-xl bg-[#141B24] border border-[#38BDF8]/35 p-3.5 space-y-2.5"
            data-testid="lesson-inline-quiz"
          >
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#38BDF8]">
              Check-up Rápido ({lesson.quizOptions.length} alternativas)
            </div>
            <p className="text-xs sm:text-sm font-semibold text-[#F4F1EA]">{lesson.quizPrompt}</p>
            <div className="flex flex-wrap gap-2">
              {lesson.quizOptions.map((opt) => {
                const picked = quizChoice === opt.id;
                const isCorrect = opt.id === lesson.quizAnswerId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setQuizChoice(opt.id)}
                    className={`h-9 px-3.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                      picked
                        ? isCorrect
                          ? 'bg-[#34D399]/20 border-[#34D399] text-[#6EE7B7]'
                          : 'bg-[#F87171]/20 border-[#F87171] text-[#FCA5A5]'
                        : 'bg-[#10161F] border-[#243040] text-[#F4F1EA] hover:border-[#38BDF8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {quizChoice && (
              <p className={`text-xs font-medium ${quizChoice === lesson.quizAnswerId ? 'text-[#6EE7B7]' : 'text-[#FCA5A5]'}`}>
                {quizChoice === lesson.quizAnswerId ? 'Correto! ' : 'Quase lá: '}
                {lesson.quizExplainPt}
              </p>
            )}
          </div>
        )}
      </div>

      {/* BLOCK 5: Missão Prática Integrada (coupled metronome, ZERO sliders) */}
      <div className="rounded-xl bg-[#141B24] border border-[#FF8A00]/35 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#FF8A00]">
            {lesson.track === 'T' && lesson.visualKind !== 'strum'
              ? '5. Missão Prática Integrada (Leitura & Áudio Comparativo)'
              : `5. Missão Prática Integrada (Meta: ${lesson.targetBpm} BPM)`}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleMetronome}
              className={`inline-flex items-center gap-1.5 h-10 px-4 rounded-lg text-xs font-bold cursor-pointer ${
                isPlaying
                  ? 'bg-[#FBBF24] text-[#0B0F14]'
                  : isPaused
                    ? 'bg-[#34D399] text-[#0B0F14]'
                    : 'bg-[#FF8A00] text-[#0B0F14]'
              }`}
            >
              {isPlaying ? (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {isPlaying ? 'Pausar' : isPaused ? 'Continuar' : `Tocar (${bpm} BPM)`}
            </button>
            {(isPlaying || isPaused) && (
              <button
                type="button"
                onClick={() => stopPractice(true)}
                className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#10161F] border border-[#243040] text-xs font-semibold text-[#F4F1EA] hover:border-[#FF8A00] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Recomeçar
              </button>
            )}
          </div>
        </div>
        <p className="text-xs sm:text-sm text-[#F4F1EA]">{lesson.missionPrompt}</p>

        {/* Groove backing + Base toggle + Tactile Volume */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#10161F] border border-[#243040] p-2.5">
          <div className="flex flex-wrap items-center gap-1">
            <span className="text-[11px] font-mono text-[#9BA6B2] mr-1">Groove:</span>
            {GROOVE_OPTIONS.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setBackingStyle(g.id)}
                className={`h-8 px-2.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                  backingStyle === g.id
                    ? 'bg-[#38BDF8] text-[#0B0F14]'
                    : 'bg-[#141B24] border border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA]'
                }`}
              >
                {g.label}
              </button>
            ))}
            {lesson.chordIds.length > 0 && (
              <button
                type="button"
                onClick={() => setBackingEnabled((v) => !v)}
                aria-pressed={backingEnabled}
                className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold ml-1 cursor-pointer ${
                  backingEnabled
                    ? 'bg-[#34D399]/15 border-[#34D399]/60 text-[#6EE7B7]'
                    : 'bg-[#141B24] border-[#243040] text-[#64748B]'
                }`}
              >
                Base {backingEnabled ? 'ON' : 'OFF'}
              </button>
            )}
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
                    : 'bg-[#141B24] border border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA]'
                }`}
              >
                {pct}%
              </button>
            ))}
          </div>
        </div>

        {lessonGuide && <QuickGuideCard guide={lessonGuide} />}

        <BeatCompassoStrip
          timeSignature={lesson.timeSignature}
          isPlaying={isPlaying}
          isCountIn={isCountIn}
          barIndex={activeBarIdx}
          beatInBar={activeBeat}
          totalBarsInCycle={lesson.chordIds.length > 1 ? lesson.chordIds.length : undefined}
          activeLabel={activeChord ? `Acorde ${activeChord.symbol}` : undefined}
          clickEnabled={clickEnabled}
          onToggleClick={() => {
            setClickEnabled((prev) => {
              const next = !prev;
              onUpdateState((s) => ({ ...s, settings: { ...s.settings, metronomeEnabled: next } }));
              return next;
            });
          }}
          guideEnabled={guideEnabled}
          guideLabel="Violão guia"
          onToggleGuide={() => {
            setGuideEnabled((prev) => {
              const next = !prev;
              onUpdateState((s) => ({ ...s, settings: { ...s.settings, guitarGuideEnabled: next } }));
              return next;
            });
          }}
        />

        <TactileStepper
          label="BPM da prática"
          value={bpm}
          min={40}
          max={150}
          step={1}
          bigStep={5}
          hugeStep={10}
          unit="BPM"
          presets={BPM_PRESETS}
          onChange={setBpm}
        />

        {(lesson.track !== 'T' || lesson.visualKind === 'strum' || Boolean(lesson.patternId)) && (
          <BpmProgressControls
            entry={bpmEntry}
            currentBpm={bpm}
            defaultTargetBpm={lesson.patternBpm}
            onEvaluate={handleBpmEvaluation}
            highlightReady={readyToEvaluateBpm}
            lastMessage={bpmEvalMsg}
          />
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
          {lesson.ladderSteps.map((stepText, idx) => {
            const stepNum = idx + 1;
            const currentDegrau = activeLadderStep ?? lessonProgress?.ladderStep ?? 1;
            const isSelected = currentDegrau === stepNum;
            const isUnlocked = currentDegrau >= stepNum;
            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectLadderStep?.(stepNum)}
                className={`rounded-lg border px-2.5 py-2 text-[11px] text-left transition-colors ${
                  onSelectLadderStep ? 'cursor-pointer' : 'cursor-default'
                } ${
                  isSelected
                    ? 'bg-[#FF8A00]/15 border-[#FF8A00] text-[#F4F1EA] font-semibold'
                    : isUnlocked
                      ? 'bg-[#34D399]/10 border-[#34D399]/35 text-[#F4F1EA]'
                      : 'bg-[#10161F] border-[#243040] text-[#9BA6B2]'
                }`}
              >
                {stepText}
              </button>
            );
          })}
        </div>
      </div>

      {/* BLOCK 6: Critério para avançar + 4 Rating Buttons */}
      <div className="space-y-3 border-t border-[#243040] pt-4">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#FBBF24]">
            6. Critério para Avançar
          </div>
          <p className="text-xs sm:text-sm text-[#9BA6B2] mt-1">{lesson.advanceCriteria}</p>
        </div>

        {feedbackBanner && (
          <div className="rounded-xl bg-[#34D399]/15 border border-[#34D399]/40 px-3 py-2.5 text-xs font-medium text-[#F4F1EA] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
            <span>{feedbackBanner}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleRateLesson('stuck')}
            className="h-11 px-3 rounded-xl bg-[#F87171]/15 border border-[#F87171]/45 text-xs font-bold text-[#FCA5A5] hover:bg-[#F87171]/25 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            Travando (mandar p/ Cofre)
          </button>
          <button
            type="button"
            onClick={() => handleRateLesson(1)}
            className="h-11 px-3 rounded-xl bg-[#FBBF24]/15 border border-[#FBBF24]/45 text-xs font-bold text-[#FDE68A] hover:bg-[#FBBF24]/25 cursor-pointer"
          >
            Consegui lento (★)
          </button>
          <button
            type="button"
            onClick={() => handleRateLesson(2)}
            className="h-11 px-3 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/45 text-xs font-bold text-[#BAE6FD] hover:bg-[#38BDF8]/25 cursor-pointer"
          >
            Limpo no BPM alvo (★★)
          </button>
          <button
            type="button"
            onClick={() => handleRateLesson(3)}
            className="h-11 px-3 rounded-xl bg-[#34D399]/20 border border-[#34D399]/55 text-xs font-bold text-[#6EE7B7] hover:bg-[#34D399]/30 cursor-pointer"
          >
            No aleatório sem travar (★★★)
          </button>
        </div>

        {showPhase5ExamShortcut && onNavigateToExams && (
          <button
            type="button"
            onClick={onNavigateToExams}
            className="w-full h-10 rounded-xl bg-[#FF8A00] text-[#0B0F14] text-xs font-bold cursor-pointer"
          >
            Ir para Provas Oficiais (Harmonia I & Percepção I)
          </button>
        )}
      </div>

      <details className="rounded-xl bg-[#141B24] border border-[#243040] px-3.5 py-2.5 group">
        <summary className="flex items-center justify-between text-xs font-bold text-[#9BA6B2] hover:text-[#F4F1EA] cursor-pointer list-none">
          <span>Ver detalhe técnico</span>
          <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <p className="text-xs text-[#9BA6B2] leading-relaxed mt-2 pt-2 border-t border-[#243040]">
          {lesson.technicalDetailPt}
        </p>
      </details>
    </div>
  );
};
