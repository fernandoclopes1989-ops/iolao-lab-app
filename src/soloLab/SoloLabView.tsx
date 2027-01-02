import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Headphones,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Star,
  Volume2,
  X,
} from 'lucide-react';
import {
  SoloAudioLayers,
  SoloChordSlot,
  SoloCycleOption,
  SoloDrillId,
  SoloDrillVariationId,
  SoloGrooveStyle,
  SoloGuideMode,
  SoloKey,
  SoloLabelMode,
  SoloLadderStage,
  SoloNoteEvent,
  SoloRating,
  SoloStorageState,
  SoloVolumePct,
} from './soloTypes';
import {
  buildSoloDrill,
  degreeNamePt,
  formatLiveInstruction,
  formatSoloDuration,
  getSoloDrillMeta,
  loadSoloState,
  noteNamePt,
  recordSoloOutcome,
  recordSoloSessionTime,
  saveSoloState,
  SOLO_DRILLS,
  SOLO_KEYS,
  STRING_LABELS_PT,
} from './soloDrills';

import { soloAudioEngine } from './soloAudioEngine';
import { SoloHighwayCanvas } from './SoloHighwayCanvas';
import { SoloFretboardMap, SoloFretboardMode } from './SoloFretboardMap';

const FINGER_SHORT = ['SOLTA', 'Ind', 'Méd', 'Ane', 'Mín'] as const;

function formatNextNoteClear(ev: SoloNoteEvent): string {
  const stringPt = STRING_LABELS_PT[Math.max(0, Math.min(5, ev.stringIndex))];
  const notePt = noteNamePt(ev.noteName);
  const degLabel = ev.degree === 'T' ? 'T' : `${degreeNamePt(ev.degree)}`;
  if (ev.fret === 0) {
    return `${stringPt} · SOLTA · ${notePt} (${degLabel})`;
  }
  const fName = FINGER_SHORT[ev.finger] ?? `D${ev.finger}`;
  return `${stringPt} · Casa ${ev.fret} · ${fName} · ${notePt} (${degLabel})`;
}

interface SoloLabViewProps {
  onBack: () => void;
  initialDrillId?: SoloDrillId;
  initialKey?: SoloKey;
  professorMode?: boolean;
  onCompleteInProfessorMode?: (payload: {
    outcome: 'clean' | 'slower';
    durationSec: number;
    bpm: number;
    drillId: SoloDrillId;
    key: SoloKey;
  }) => void;
  onDataChanged?: () => void;
}

const GROOVE_OPTIONS: ReadonlyArray<{ id: SoloGrooveStyle; label: string }> = [
  { id: 'pop_rock', label: 'Pop/Rock Leve' },
  { id: 'balada', label: 'Balada Lenta' },
  { id: 'mpb_bossa', label: 'MPB/Bossa Leve' },
];

const GUIDE_OPTIONS: ReadonlyArray<{ id: SoloGuideMode; label: string }> = [
  { id: 'always', label: 'Acompanhar' },
  { id: 'call_response', label: 'Ouvir e Repetir' },
  { id: 'free', label: 'Solar Livre' },
];

const LABEL_OPTIONS: ReadonlyArray<{ id: SoloLabelMode; label: string }> = [
  { id: 'degrees', label: 'Graus' },
  { id: 'notes', label: 'Notas' },
  { id: 'fret_finger', label: 'Casa/Dedo' },
];

const CYCLE_OPTIONS: ReadonlyArray<{ id: SoloCycleOption; label: string }> = [
  { id: 4, label: '4' },
  { id: 8, label: '8' },
  { id: 'free', label: 'Livre' },
];

export function SoloLabView({
  onBack,
  initialDrillId,
  initialKey,
  professorMode = false,
  onCompleteInProfessorMode,
  onDataChanged,
}: SoloLabViewProps) {
  const [soloState, setSoloState] = useState<SoloStorageState>(() => loadSoloState());
  const startDrillId = initialDrillId ?? soloState.lastDrillId;
  const startKey = initialKey ?? soloState.lastKey;
  const [drillId, setDrillId] = useState<SoloDrillId>(() => startDrillId);
  const [soloKey, setSoloKey] = useState<SoloKey>(() => startKey);
  const [variationId, setVariationId] = useState<SoloDrillVariationId>(
    () => soloState.lastVariationId
  );
  const [bpm, setBpm] = useState<number>(
    () => soloState.progress[startDrillId].lastBpm
  );
  const [grooveStyle, setGrooveStyle] = useState<SoloGrooveStyle>(() => soloState.lastGroove);
  const [guideMode, setGuideMode] = useState<SoloGuideMode>(() => soloState.lastGuideMode);
  const [labelMode, setLabelMode] = useState<SoloLabelMode>(() => soloState.lastLabelMode);
  const [fretboardMode, setFretboardMode] = useState<SoloFretboardMode>('focus');
  const [cycles, setCycles] = useState<SoloCycleOption>(() => soloState.lastCycles);
  const [layers, setLayers] = useState<SoloAudioLayers>(() => soloState.layers);
  const [volumePct, setVolumePct] = useState<SoloVolumePct>(() => soloState.volumePct ?? 100);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [sessionSec, setSessionSec] = useState(0);
  const [frozenSummarySec, setFrozenSummarySec] = useState(0);
  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [lastOutcome, setLastOutcome] = useState<{
    rating: SoloRating;
    stars: 1 | 2 | 3;
    suggestedBpm: number;
  } | null>(null);
  const sessionSecRef = useRef(0);
  sessionSecRef.current = sessionSec;
  const sessionSavedRef = useRef(false);
  const soloStateRef = useRef(soloState);
  soloStateRef.current = soloState;

  const [liveBar, setLiveBar] = useState<{
    barIndex: number;
    completedCycles: number;
    effectiveBpm: number;
    ladderStage: SoloLadderStage | null;
    isCallPhase: boolean;
    currentChord: SoloChordSlot | null;
    nextChord: SoloChordSlot | null;
  } | null>(null);

  const [liveNotes, setLiveNotes] = useState<{
    active: SoloNoteEvent | null;
    next: SoloNoteEvent | null;
  }>({ active: null, next: null });

  const audioPopoverRef = useRef<HTMLDivElement | null>(null);

  const drill = useMemo(
    () => buildSoloDrill(drillId, soloKey, variationId),
    [drillId, soloKey, variationId]
  );

  // Sync active/next note cleanly for the "TOQUE AGORA" strip (only re-renders on note change)
  useEffect(() => {
    let rafId = 0;
    let lastActiveId: string | null = null;
    let lastNextId: string | null = null;

    const tick = () => {
      const snap = soloAudioEngine.getTransportSnapshot();
      const aId = snap.isPlaying && !snap.isCountIn ? snap.activeEvent?.id ?? null : null;
      const nId = snap.isPlaying && !snap.isCountIn ? snap.nextEvent?.id ?? null : null;
      if (aId !== lastActiveId || nId !== lastNextId) {
        lastActiveId = aId;
        lastNextId = nId;
        setLiveNotes({
          active: snap.isPlaying && !snap.isCountIn ? snap.activeEvent : null,
          next: snap.isPlaying && !snap.isCountIn ? snap.nextEvent : null,
        });
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [drill, isPlaying]);

  // Count real practiced seconds ONLY while actively playing (freezes when paused)
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setSessionSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  // Apply tactile volume to solo audio engine immediately
  useEffect(() => {
    soloAudioEngine.setVolumePct(volumePct);
  }, [volumePct]);

  // Persist lightweight Solo Lab settings separately from main app storage
  useEffect(() => {
    const next: SoloStorageState = {
      ...soloState,
      lastDrillId: drillId,
      lastKey: soloKey,
      lastVariationId: variationId,
      lastGroove: grooveStyle,
      lastGuideMode: guideMode,
      lastLabelMode: labelMode,
      lastCycles: cycles,
      volumePct,
      layers,
    };
    saveSoloState(next);
  }, [soloState, drillId, soloKey, variationId, grooveStyle, guideMode, labelMode, cycles, volumePct, layers]);

  const commitCurrentSessionTime = (secToSave: number) => {
    if (sessionSavedRef.current || secToSave <= 0) return;
    sessionSavedRef.current = true;
    const updated = recordSoloSessionTime(soloStateRef.current, drillId, secToSave);
    setSoloState(updated);
    saveSoloState(updated);
    onDataChanged?.();
  };

  // Keep live engine config synced while playing (no restart needed when toggling layers/BPM/style)
  useEffect(() => {
    soloAudioEngine.updateConfig({
      drill,
      baseBpm: bpm,
      grooveStyle,
      guideMode,
      layers,
      targetCycles: cycles,
      onBarChange: (info) => setLiveBar(info),
      onCycleComplete: () => {
        const elapsed = sessionSecRef.current;
        setFrozenSummarySec(elapsed);
        commitCurrentSessionTime(elapsed);
        setIsPlaying(false);
        setIsPaused(false);
        setShowSummary(true);
        setLastOutcome(null);
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drill, bpm, grooveStyle, guideMode, layers, cycles]);

  // Cleanly dispose Web Audio engine when leaving Solo Lab
  useEffect(() => {
    return () => {
      soloAudioEngine.dispose();
    };
  }, []);

  // Close Audio popover when clicking outside
  useEffect(() => {
    if (!audioMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (audioPopoverRef.current && !audioPopoverRef.current.contains(e.target as Node)) {
        setAudioMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [audioMenuOpen]);

  const stopPlayback = () => {
    soloAudioEngine.stop();
    setIsPlaying(false);
    setIsPaused(false);
    setLiveBar(null);
  };

  const buildEngineConfig = () => ({
    drill,
    baseBpm: bpm,
    grooveStyle,
    guideMode,
    layers,
    targetCycles: cycles,
    onBarChange: (info: {
      barIndex: number;
      absoluteBar: number;
      completedCycles: number;
      effectiveBpm: number;
      ladderStage: SoloLadderStage | null;
      isCallPhase: boolean;
      currentChord: SoloChordSlot | null;
      nextChord: SoloChordSlot | null;
    }) => setLiveBar(info),
    onCycleComplete: () => {
      const elapsed = sessionSecRef.current;
      setFrozenSummarySec(elapsed);
      commitCurrentSessionTime(elapsed);
      setIsPlaying(false);
      setIsPaused(false);
      setShowSummary(true);
      setLastOutcome(null);
    },
  });

  const handleTogglePlay = () => {
    if (isPlaying) {
      soloAudioEngine.pause();
      setIsPlaying(false);
      setIsPaused(true);
      return;
    }
    if (isPaused) {
      setShowSummary(false);
      setIsPaused(false);
      setIsPlaying(true);
      soloAudioEngine.resume();
      return;
    }
    // Start fresh from beginning with count-in 1-4
    setShowSummary(false);
    setLastOutcome(null);
    setSessionSec(0);
    setFrozenSummarySec(0);
    sessionSavedRef.current = false;
    setLiveBar({
      barIndex: 0,
      completedCycles: 0,
      effectiveBpm: bpm,
      ladderStage: drill.meta.id === 'speed_ladder' ? 'base' : null,
      isCallPhase: guideMode !== 'free',
      currentChord: drill.chords[0] ?? null,
      nextChord: drill.chords[1] ?? drill.chords[0] ?? null,
    });
    setIsPaused(false);
    setIsPlaying(true);
    soloAudioEngine.start(buildEngineConfig());
  };

  const handleRestart = () => {
    setShowSummary(false);
    setLastOutcome(null);
    setSessionSec(0);
    setFrozenSummarySec(0);
    sessionSavedRef.current = false;
    setLiveBar({
      barIndex: 0,
      completedCycles: 0,
      effectiveBpm: bpm,
      ladderStage: drill.meta.id === 'speed_ladder' ? 'base' : null,
      isCallPhase: guideMode !== 'free',
      currentChord: drill.chords[0] ?? null,
      nextChord: drill.chords[1] ?? drill.chords[0] ?? null,
    });
    setIsPaused(false);
    setIsPlaying(true);
    soloAudioEngine.restart(buildEngineConfig());
  };

  const handleSelectDrill = (nextId: SoloDrillId) => {
    if (nextId === drillId) return;
    stopPlayback();
    setDrillId(nextId);
    setBpm(soloState.progress[nextId].lastBpm);
    setShowSummary(false);
    setLastOutcome(null);
  };

  const handleSelectKey = (nextKey: SoloKey) => {
    if (nextKey === soloKey) return;
    stopPlayback();
    setSoloKey(nextKey);
  };

  const handleSelectVariation = (nextVar: SoloDrillVariationId) => {
    if (nextVar === variationId) return;
    stopPlayback();
    setVariationId(nextVar);
  };

  const adjustBpm = (delta: number) => {
    setBpm((prev) =>
      Math.max(drill.meta.minBpm, Math.min(drill.meta.maxBpm, prev + delta))
    );
  };

  const handleFinishSeries = () => {
    const elapsed = sessionSecRef.current;
    stopPlayback();
    setFrozenSummarySec(elapsed);
    commitCurrentSessionTime(elapsed);
    setLastOutcome(null);
    setShowSummary(true);
  };

  const handleRateSeries = (rating: SoloRating) => {
    const extraSec = sessionSavedRef.current ? 0 : sessionSecRef.current;
    if (extraSec > 0) sessionSavedRef.current = true;
    const result = recordSoloOutcome(soloState, drillId, rating, bpm, extraSec);
    setSoloState(result.state);
    saveSoloState(result.state);
    onDataChanged?.();
    if (professorMode && onCompleteInProfessorMode) {
      const outcome: 'clean' | 'slower' = rating === 'clean' ? 'clean' : 'slower';
      const totalElapsed = Math.max(frozenSummarySec, sessionSecRef.current);
      setShowSummary(false);
      onCompleteInProfessorMode({
        outcome,
        durationSec: totalElapsed,
        bpm,
        drillId,
        key: soloKey,
      });
      return;
    }
    setLastOutcome({
      rating,
      stars: result.starsAwarded,
      suggestedBpm: result.suggestedNextBpm,
    });
  };

  const handleApplyOutcomeAndRetry = (nextBpm: number) => {
    setBpm(nextBpm);
    setShowSummary(false);
    setLastOutcome(null);
  };

  const handleBack = () => {
    soloAudioEngine.dispose();
    onBack();
  };

  const currentChord = liveBar?.currentChord ?? drill.chords[0] ?? null;
  const nextChord = liveBar?.nextChord ?? drill.chords[1] ?? currentChord;
  const displayBar = (liveBar?.barIndex ?? 0) + 1;
  const effectiveBpm = isPlaying && liveBar ? liveBar.effectiveBpm : bpm;
  const showSpeedTip =
    drillId === 'speed_ladder' && isPlaying && (liveBar?.barIndex ?? 0) >= 4;
  const footerTipText =
    drillId === 'speed_ladder'
      ? showSpeedTip
        ? 'Soltou o polegar e o ombro?'
        : 'Base (2 comp.) → Rajada +10 BPM (2 comp.) → Consolidar +5 BPM (2 comp.).'
      : drill.meta.tip;

  return (
    <div
      data-testid="solo-lab-view"
      className="fixed inset-0 z-40 h-[100dvh] w-full bg-[#0B0F14] text-[#F4F1EA] flex flex-col overflow-hidden"
    >
      {/* BAND 1 — Thin Top Bar (wraps cleanly below lg so Casa/Dedo & Áudio stay 100% visible at 844x390) */}
      <header className="shrink-0 border-b border-[#1E2937] bg-[#0B0F14]/95 px-2.5 sm:px-5 py-1.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            data-testid="solo-back-btn"
            onClick={handleBack}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#141B24] hover:bg-[#1C2633] border border-[#263244] text-xs font-semibold text-[#F4F1EA] cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Voltar</span>
          </button>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {SOLO_DRILLS.map((meta) => {
              const prog = soloState.progress[meta.id];
              const active = meta.id === drillId;
              return (
                <button
                  key={meta.id}
                  type="button"
                  data-testid={`solo-drill-${meta.id}`}
                  onClick={() => handleSelectDrill(meta.id)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#FF8A00] text-[#0B0F14] border-[#FF8A00]'
                      : 'bg-[#141B24] text-[#CBD5E1] border-[#263244] hover:border-[#3A4B63]'
                  }`}
                >
                  <span>{meta.level}.</span>
                  <span>{meta.shortTitle}</span>
                  {!professorMode && prog.stars > 0 && (
                    <span className="inline-flex items-center gap-0.5 ml-0.5">
                      {Array.from({ length: prog.stars }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-2.5 h-2.5 fill-current ${
                            active ? 'text-[#0B0F14]' : 'text-[#FBBF24]'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </span>
                  )}
                  {prog.bestCleanBpm !== null && (
                    <span
                      className={`font-mono text-[10px] ${
                        active ? 'text-[#0B0F14]/80' : 'text-[#9BA6B2]'
                      }`}
                    >
                      {prog.bestCleanBpm}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {/* Key Selector */}
          <div className="inline-flex items-center rounded-xl bg-[#141B24] border border-[#263244] p-0.5">
            {SOLO_KEYS.map((k) => (
              <button
                key={k}
                type="button"
                data-testid={`solo-key-${k}`}
                onClick={() => handleSelectKey(k)}
                className={`h-7 px-2 rounded-lg font-mono text-[11px] font-semibold cursor-pointer ${
                  k === soloKey
                    ? 'bg-[#FF8A00]/20 text-[#FF8A00]'
                    : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                }`}
              >
                {k}
              </button>
            ))}
          </div>

          {/* Label Mode Toggle */}
          <div className="inline-flex items-center rounded-xl bg-[#141B24] border border-[#263244] p-0.5">
            {LABEL_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-testid={`solo-label-${opt.id}`}
                onClick={() => setLabelMode(opt.id)}
                className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  labelMode === opt.id
                    ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                    : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Compact Audio Popover */}
          <div className="relative" ref={audioPopoverRef}>
            <button
              type="button"
              data-testid="solo-audio-btn"
              onClick={() => setAudioMenuOpen((o) => !o)}
              className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                audioMenuOpen
                  ? 'bg-[#1E2937] border-[#FF8A00] text-[#FF8A00]'
                  : 'bg-[#141B24] border-[#263244] text-[#F4F1EA] hover:border-[#3A4B63]'
              }`}
            >
              <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Áudio</span>
            </button>

            {audioMenuOpen && (
              <div
                data-testid="solo-audio-popover"
                className="fixed top-12 right-3 sm:right-5 w-64 rounded-2xl bg-[#141B24] border border-[#2B394E] p-3.5 shadow-2xl z-50 space-y-3"
              >
                <div>
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#9BA6B2] mb-1.5">
                    Estilo da Base
                  </div>
                  <div className="flex flex-col gap-1">
                    {GROOVE_OPTIONS.map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGrooveStyle(g.id)}
                        className={`h-8 px-2.5 rounded-lg text-left text-xs font-semibold cursor-pointer border ${
                          grooveStyle === g.id
                            ? 'bg-[#FF8A00]/18 border-[#FF8A00] text-[#FF8A00]'
                            : 'bg-[#0E141C] border-[#243041] text-[#CBD5E1] hover:border-[#3A4B63]'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-[#243041] pt-2.5">
                  <div className="text-[10px] font-mono uppercase tracking-wider text-[#9BA6B2] mb-1.5">
                    Camadas Sonoras
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        ['groove', 'Groove'],
                        ['harmony', 'Harmonia'],
                        ['guide', 'Guia'],
                      ] as const
                    ).map(([key, label]) => {
                      const on = layers[key];
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            setLayers((prev) => ({ ...prev, [key]: !prev[key] }))
                          }
                          className={`h-8 rounded-lg text-[11px] font-semibold cursor-pointer border ${
                            on
                              ? 'bg-[#34D399]/18 border-[#34D399] text-[#34D399]'
                              : 'bg-[#0E141C] border-[#243041] text-[#64748B]'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tactile Volume Control (zero native range sliders) */}
                <div className="border-t border-[#243041] pt-2.5">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#9BA6B2] mb-1.5">
                    <span className="inline-flex items-center gap-1">
                      <Volume2 className="w-3 h-3 text-[#FF8A00]" aria-hidden="true" />
                      Volume
                    </span>
                    <span className="text-[#FF8A00] font-bold">{volumePct}%</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {([70, 100, 130, 160] as SoloVolumePct[]).map((vol) => (
                      <button
                        key={vol}
                        type="button"
                        data-testid={`solo-volume-${vol}`}
                        onClick={() => setVolumePct(vol)}
                        className={`h-8 rounded-lg font-mono text-[11px] font-bold cursor-pointer border ${
                          volumePct === vol
                            ? 'bg-[#FF8A00] border-[#FF8A00] text-[#0B0F14]'
                            : 'bg-[#0E141C] border-[#243041] text-[#CBD5E1] hover:border-[#3A4B63]'
                        }`}
                      >
                        {vol}%
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* BAND 2 — Main Stage (~70-75% height, zero desktop vertical scroll) */}
      <main className="flex-1 min-h-0 flex flex-col justify-start lg:justify-between gap-1.5 sm:gap-2 px-3 sm:px-5 py-1.5 sm:py-2 overflow-y-auto lg:overflow-hidden max-w-6xl w-full mx-auto">
        {/* Stage Header Readout: Backing chord (FUNDO) + 1-line clarity + Mode + Drill 2 variations */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10.5px] font-bold uppercase tracking-wider text-[#9BA6B2]">
                FUNDO:
              </span>
              <span
                data-testid="solo-current-chord"
                className="font-display text-2xl sm:text-3xl font-bold text-[#FF8A00] leading-none"
              >
                {currentChord?.symbol ?? soloKey}
              </span>
              {nextChord && nextChord.symbol !== (currentChord?.symbol ?? soloKey) && (
                <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded-md bg-[#141B24] border border-[#263244] text-[#CBD5E1]">
                  Próx. fundo: {nextChord.symbol}
                </span>
              )}
            </div>

            <span className="hidden xl:inline text-[11px] text-[#8A99AA]">
              A base toca os acordes — você toca só uma nota por vez.
            </span>

            {drill.hasOpenNotes && (
              <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#FBBF24]/15 border border-[#FBBF24]/45 text-[#FBBF24]">
                COM CORDAS SOLTAS
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Guide Mode Pills */}
            <div className="inline-flex items-center rounded-xl bg-[#141B24] border border-[#263244] p-0.5">
              {GUIDE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  data-testid={`solo-guide-${opt.id}`}
                  onClick={() => setGuideMode(opt.id)}
                  className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    guideMode === opt.id
                      ? 'bg-[#34D399]/18 text-[#34D399]'
                      : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Drill 2 Variation Pills */}
            {drill.meta.variations && (
              <div className="inline-flex items-center rounded-xl bg-[#141B24] border border-[#263244] p-0.5">
                {drill.meta.variations.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    data-testid={`solo-var-${v.id}`}
                    onClick={() => handleSelectVariation(v.id)}
                    className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                      variationId === v.id
                        ? 'bg-[#C084FC]/20 text-[#C084FC]'
                        : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Highway Canvas */}
        <div className="shrink-0 h-[158px] lg:flex-1 lg:h-auto lg:min-h-[155px] lg:max-h-[275px]">
          <SoloHighwayCanvas
            drill={drill}
            labelMode={labelMode}
            guideMode={guideMode}
            isPlaying={isPlaying}
          />
        </div>

        {/* Live Instruction Strip: "TOQUE AGORA" (ALWAYS visible even in Degrees mode!) */}
        {(() => {
          const playable = drill.events.filter((e) => e.technique !== 'rest');
          const fallbackFirst = playable[0] ?? null;
          const fallbackSecond = playable[1] ?? fallbackFirst;
          const focusEvent = liveNotes.active ?? (isPlaying ? liveNotes.next : null) ?? fallbackFirst;
          const nextEvent =
            (liveNotes.active ? liveNotes.next : isPlaying ? liveNotes.next : fallbackSecond) ??
            fallbackSecond;
          const focusInfo = focusEvent ? formatLiveInstruction(focusEvent) : null;
          const roleColorClass =
            focusEvent?.role === 'root'
              ? 'text-[#FF8A00]'
              : focusEvent?.role === 'chordTone'
                ? 'text-[#38BDF8]'
                : 'text-[#CBD5E1]';
          const borderAccent =
            focusEvent?.isTargetNote
              ? 'border-[#FBBF24]/70 bg-[#141B24]'
              : focusEvent?.role === 'root'
                ? 'border-[#FF8A00]/55 bg-[#141B24]'
                : focusEvent?.role === 'chordTone'
                  ? 'border-[#38BDF8]/45 bg-[#141B24]'
                  : 'border-[#2B394E] bg-[#141B24]';

          return (
            <div
              data-testid="solo-toque-agora"
              className={`shrink-0 rounded-2xl border px-3.5 sm:px-4 py-1.5 sm:py-2 flex flex-wrap items-center justify-between gap-2 transition-colors ${borderAccent}`}
            >
              {/* Left: Exact physical location (always unambiguous) */}
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#FF8A00]/20 text-[#FF8A00] shrink-0">
                  {liveNotes.active ? 'TOQUE AGORA' : 'COMECE EM'}
                </span>
                <span
                  data-testid="solo-live-location"
                  className="font-display text-base sm:text-lg font-bold text-[#F4F1EA] leading-tight truncate"
                >
                  {focusInfo?.locationText ?? '—'}
                </span>
              </div>

              {/* Center: Note name + degree function + clear finger chip in Graus/Notas */}
              <div className="flex items-center gap-2 shrink-0">
                {focusEvent && labelMode !== 'fret_finger' && (
                  <span
                    data-testid="solo-live-finger-chip"
                    className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-md bg-[#1E2937] border border-[#3B4B63] text-[#F4F1EA]"
                  >
                    {focusEvent.fret === 0
                      ? 'SOLTA'
                      : `${FINGER_SHORT[focusEvent.finger]} (${focusEvent.finger})`}
                  </span>
                )}
                <span
                  data-testid="solo-live-role"
                  className={`font-mono text-xs sm:text-sm font-bold ${roleColorClass}`}
                >
                  {focusInfo?.roleText ?? ''}
                </span>
                {focusEvent?.isTargetNote && (
                  <span className="font-mono text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-[#FBBF24] text-[#0B0F14]">
                    ★ ALVO
                  </span>
                )}
              </div>

              {/* Right: Next note preview (zero ambiguous "Dedo 1 (2)") */}
              {nextEvent && (
                <div className="font-mono text-[11px] sm:text-xs text-[#9BA6B2] truncate max-w-full">
                  <span className="text-[#64748B]">Próx: </span>
                  <span className="text-[#CBD5E1] font-semibold">
                    {formatNextNoteClear(nextEvent)}
                  </span>
                </div>
              )}
            </div>
          );
        })()}

        {/* Synchronized Fretboard Map (with discreet Focus / Map toggle) */}
        <div className="shrink-0 space-y-1">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#7C8A9A]">
              Braço sincronizado · {fretboardMode === 'focus' ? 'só nota atual e próxima' : 'mapa da caixa'}
            </span>
            <div className="inline-flex items-center rounded-lg bg-[#141B24] border border-[#263244] p-0.5">
              <button
                type="button"
                data-testid="solo-fret-mode-focus"
                onClick={() => setFretboardMode('focus')}
                className={`h-6 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                  fretboardMode === 'focus'
                    ? 'bg-[#FF8A00]/20 text-[#FF8A00]'
                    : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                }`}
              >
                Foco
              </button>
              <button
                type="button"
                data-testid="solo-fret-mode-map"
                onClick={() => setFretboardMode('map')}
                className={`h-6 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                  fretboardMode === 'map'
                    ? 'bg-[#38BDF8]/20 text-[#38BDF8]'
                    : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                }`}
              >
                Mapa
              </button>
            </div>
          </div>

          <SoloFretboardMap
            drill={drill}
            labelMode={labelMode}
            viewMode={fretboardMode}
            isPlaying={isPlaying}
          />
        </div>

        {/* 1-Line Max Discreet Tip + Unified Legend + Finger Key */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-[11px]">
          <p
            className={`truncate ${
              showSpeedTip ? 'text-[#FBBF24] font-semibold' : 'text-[#9BA6B2]'
            }`}
          >
            {footerTipText}
          </p>
          <span className="hidden sm:inline-flex items-center gap-3 font-mono text-[10.5px] text-[#9BA6B2] shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF8A00]" />T
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />3·5
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#5C708A]" />Escala
            </span>
            <span className="inline-flex items-center gap-1 text-[#FBBF24] font-bold">
              ★ ALVO
            </span>
            <span className="text-[#64748B]">|</span>
            <span className="text-[#9BA6B2]">Dedos: Ind (1) · Méd (2) · Ane (3) · Mín (4)</span>
          </span>
        </div>
      </main>

      {/* BAND 3 — Minimalist Fixed Bottom Transport Bar */}
      <footer className="shrink-0 border-t border-[#1E2937] bg-[#0B0F14]/98 px-3 sm:px-6 py-2">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          {/* Play / Pause / Continue + Restart + Timer */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="solo-play-btn"
              onClick={handleTogglePlay}
              className={`inline-flex items-center justify-center gap-2 h-11 px-4 sm:px-5 rounded-xl font-bold text-sm cursor-pointer transition-colors ${
                isPlaying
                  ? 'bg-[#34D399] hover:bg-[#4ae0a8] text-[#0B0F14]'
                  : 'bg-[#FF8A00] hover:bg-[#ff9b24] text-[#0B0F14]'
              }`}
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

            {(isPlaying || isPaused) && (
              <button
                type="button"
                data-testid="solo-restart-btn"
                onClick={handleRestart}
                title="Recomeçar do início"
                aria-label="Recomeçar"
                className="inline-flex items-center justify-center h-11 w-10 rounded-xl bg-[#141B24] hover:bg-[#1E2937] border border-[#2B394E] text-[#CBD5E1] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
              </button>
            )}

            <div className="flex flex-col leading-tight">
              <div
                data-testid="solo-cycle-counter"
                className="font-mono text-xs text-[#9BA6B2] tabular-nums whitespace-nowrap"
              >
                {cycles === 'free' ? (
                  <>
                    Comp. <span className="text-[#F4F1EA] font-semibold">{displayBar}</span>/{drill.bars}
                  </>
                ) : (
                  <>
                    Ciclo{' '}
                    <span className="text-[#FF8A00] font-semibold">
                      {Math.min(cycles, (liveBar?.completedCycles ?? 0) + 1)}
                    </span>
                    /{cycles} · Comp.{' '}
                    <span className="text-[#F4F1EA] font-semibold">{displayBar}</span>/{drill.bars}
                  </>
                )}
              </div>
              <span
                data-testid="solo-session-timer"
                className={`font-mono text-[10.5px] tabular-nums ${
                  isPlaying ? 'text-[#34D399]' : isPaused ? 'text-[#FBBF24]' : 'text-[#64748B]'
                }`}
              >
                {formatSoloDuration(sessionSec)}
                {isPaused ? ' · pausado' : ''}
              </span>
            </div>
          </div>

          {/* Tactile BPM Stepper (Zero range sliders!) */}
          <div className="flex items-center gap-1 rounded-xl bg-[#141B24] border border-[#263244] p-1">
            <button
              type="button"
              onClick={() => adjustBpm(-5)}
              className="h-9 px-2.5 rounded-lg bg-[#0E141C] hover:bg-[#1E2937] font-mono text-xs font-bold text-[#CBD5E1] cursor-pointer"
              aria-label="Diminuir 5 BPM"
            >
              -5
            </button>
            <button
              type="button"
              onClick={() => adjustBpm(-1)}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-[#0E141C] hover:bg-[#1E2937] text-[#CBD5E1] cursor-pointer"
              aria-label="Diminuir 1 BPM"
            >
              <Minus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <div className="px-3 text-center min-w-[74px]">
              <div
                data-testid="solo-bpm-value"
                className="font-mono text-base font-bold text-[#F4F1EA] leading-none tabular-nums"
              >
                {effectiveBpm}
              </div>
              <div className="font-mono text-[9px] text-[#7C8A9A] mt-0.5">BPM</div>
            </div>
            <button
              type="button"
              onClick={() => adjustBpm(1)}
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg bg-[#0E141C] hover:bg-[#1E2937] text-[#CBD5E1] cursor-pointer"
              aria-label="Aumentar 1 BPM"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => adjustBpm(5)}
              className="h-9 px-2.5 rounded-lg bg-[#0E141C] hover:bg-[#1E2937] font-mono text-xs font-bold text-[#CBD5E1] cursor-pointer"
              aria-label="Aumentar 5 BPM"
            >
              +5
            </button>
          </div>

          {/* Cycles + Finish Series */}
          <div className="flex items-center gap-2">
            <div className="inline-flex items-center rounded-xl bg-[#141B24] border border-[#263244] p-0.5">
              {CYCLE_OPTIONS.map((c) => (
                <button
                  key={String(c.id)}
                  type="button"
                  onClick={() => setCycles(c.id)}
                  className={`h-8 px-2.5 rounded-lg font-mono text-[11px] font-semibold cursor-pointer ${
                    cycles === c.id
                      ? 'bg-[#FF8A00]/20 text-[#FF8A00]'
                      : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                  }`}
                >
                  {c.id === 'free' ? 'Livre' : `${c.label}x`}
                </button>
              ))}
            </div>

            <button
              type="button"
              data-testid="solo-finish-btn"
              onClick={handleFinishSeries}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-[#141B24] hover:bg-[#1E2937] border border-[#2B394E] text-xs font-semibold text-[#F4F1EA] cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399]" aria-hidden="true" />
              <span>{professorMode ? 'Concluir e avaliar' : 'Finalizar Série'}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* End-of-Series Self-Assessment Modal */}
      {showSummary && (
        <div
          data-testid="solo-summary-modal"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#141B24] border border-[#2B394E] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-mono uppercase tracking-wider text-[#FF8A00]">
                  Fim da Série · {getSoloDrillMeta(drillId).shortTitle}
                </div>
                <h2 className="font-display text-xl font-bold text-[#F4F1EA] mt-0.5">
                  Como sentiu a mão em {bpm} BPM?
                </h2>
                <p className="font-mono text-[11px] text-[#9BA6B2] mt-1 tabular-nums" data-testid="solo-summary-time">
                  Tempo desta série:{' '}
                  <strong className="text-[#34D399]">{formatSoloDuration(frozenSummarySec)}</strong>
                  {' · '}Total neste drill:{' '}
                  <strong className="text-[#F4F1EA]">
                    {formatSoloDuration(soloState.progress[drillId].totalSeconds ?? 0)}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSummary(false)}
                className="h-8 w-8 inline-flex items-center justify-center rounded-lg bg-[#0E141C] text-[#9BA6B2] hover:text-[#F4F1EA] cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {!lastOutcome ? (
              professorMode ? (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    data-testid="solo-rate-stuck"
                    onClick={() => handleRateSeries('stuck')}
                    className="h-14 px-4 rounded-xl bg-[#10161F] hover:bg-[#1B2431] border border-[#FF8A00]/60 text-sm font-bold text-[#FDBA74] cursor-pointer flex flex-col items-center justify-center"
                  >
                    <span>Mais devagar</span>
                    <span className="text-[11px] font-normal text-[#9BA6B2]">Volta amanhã</span>
                  </button>
                  <button
                    type="button"
                    data-testid="solo-rate-clean"
                    onClick={() => handleRateSeries('clean')}
                    className="h-14 px-4 rounded-xl bg-[#34D399] hover:bg-[#4ae0a9] text-sm font-bold text-[#0B0F14] cursor-pointer flex flex-col items-center justify-center"
                  >
                    <span>Foi limpo</span>
                    <span className="text-[11px] font-medium text-[#0B0F14]/80">Concluir treino</span>
                  </button>
                </div>
              ) : (
                <div className="grid gap-2.5">
                  <button
                    type="button"
                    data-testid="solo-rate-clean"
                    onClick={() => handleRateSeries('clean')}
                    className="flex items-center justify-between h-12 px-4 rounded-xl bg-[#34D399]/16 hover:bg-[#34D399]/24 border border-[#34D399]/60 text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-bold text-[#34D399]">Limpo & Solto</div>
                      <div className="text-[11px] text-[#CBD5E1]">Sugere +5 BPM</div>
                    </div>
                    <div className="flex gap-0.5 text-[#FBBF24]">
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="solo-rate-almost"
                    onClick={() => handleRateSeries('almost')}
                    className="flex items-center justify-between h-12 px-4 rounded-xl bg-[#FBBF24]/14 hover:bg-[#FBBF24]/22 border border-[#FBBF24]/50 text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-bold text-[#FBBF24]">Quase lá</div>
                      <div className="text-[11px] text-[#CBD5E1]">Manter {bpm} BPM</div>
                    </div>
                    <div className="flex gap-0.5 text-[#FBBF24]">
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      <Star className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                    </div>
                  </button>

                  <button
                    type="button"
                    data-testid="solo-rate-stuck"
                    onClick={() => handleRateSeries('stuck')}
                    className="flex items-center justify-between h-12 px-4 rounded-xl bg-[#FF8A00]/14 hover:bg-[#FF8A00]/22 border border-[#FF8A00]/50 text-left cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-bold text-[#FF8A00]">Travou / Tensão</div>
                      <div className="text-[11px] text-[#CBD5E1]">Recuar -5 BPM e soltar a mão</div>
                    </div>
                    <Star className="w-3.5 h-3.5 fill-current text-[#FBBF24]" aria-hidden="true" />
                  </button>
                </div>
              )
            ) : (
              <div className="space-y-4">
                <div className="rounded-xl bg-[#0E141C] border border-[#243041] p-3.5 text-center space-y-1.5">
                  <div className="flex items-center justify-center gap-1 text-[#FBBF24]">
                    {Array.from({ length: lastOutcome.stars }).map((_, i) => (
                      <Star key={i} className="w-5 h-5 fill-current" aria-hidden="true" />
                    ))}
                  </div>
                  <div className="text-sm font-bold text-[#F4F1EA]">
                    {lastOutcome.rating === 'clean'
                      ? 'Recorde salvo com leveza!'
                      : lastOutcome.rating === 'almost'
                        ? 'Boa base — mais uma volta consolida.'
                        : 'Descanse a mão e respire antes de voltar.'}
                  </div>
                  <div className="text-xs font-mono text-[#9BA6B2]">
                    Próximo BPM sugerido: <span className="text-[#FF8A00] font-bold">{lastOutcome.suggestedBpm}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleApplyOutcomeAndRetry(lastOutcome.suggestedBpm)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 rounded-xl bg-[#FF8A00] hover:bg-[#ff9b24] text-[#0B0F14] font-bold text-xs cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {lastOutcome.rating === 'clean'
                        ? `Subir para ${lastOutcome.suggestedBpm} BPM`
                        : lastOutcome.rating === 'stuck'
                          ? `Baixar para ${lastOutcome.suggestedBpm} BPM`
                          : `Repetir em ${lastOutcome.suggestedBpm} BPM`}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSummary(false)}
                    className="h-10 px-4 rounded-xl bg-[#0E141C] border border-[#2B394E] text-xs font-semibold text-[#CBD5E1] cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
