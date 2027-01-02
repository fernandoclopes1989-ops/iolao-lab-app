import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Volume2 } from 'lucide-react';
import { RightHandPattern, StorageState, StretchPatternId } from '../../types/domain';
import {
  STRETCH_REGIONS,
  acceptStretchSuggestion,
  dismissStretchSuggestion,
  getStretchRegion,
  recordStretchWarmupOutcome,
  setStretchPattern,
  setStretchRegion,
  stepStretchRegion,
} from '../../engine/progressEngine';
import { getWarmupPart1QuickGuide, getWarmupPart2QuickGuide } from '../../data/quickGuides';
import { audioEngine } from '../../engine/audioEngine';
import { PendulumSVG } from '../visuals/PendulumSVG';
import { TactileStepper } from '../ui/TactileStepper';
import { QuickGuideCard } from '../ui/QuickGuideCard';
import { BeatCompassoStrip } from '../ui/BeatCompassoStrip';

interface WarmupTwoPartsProps {
  state: StorageState;
  onUpdateState: (updater: (prev: StorageState) => StorageState) => void;
  onWarmupOutcome: (kind: 'clean' | 'tight', messagePt: string) => void;
  onGoToVault?: () => void;
}

const PATTERN_OPTIONS: Array<{ id: StretchPatternId; label: string; sub: string }> = [
  { id: '1-2-3', label: '1–2–3', sub: '3 casas (base)' },
  { id: '2-3-4', label: '2–3–4', sub: 'anelar + mindinho' },
  { id: '1-2-3-4', label: '1–2–3–4', sub: '4 casas ida e volta' },
];

const FINGER_SHORT = ['', 'Ind', 'Méd', 'Ane', 'Mín'] as const;

const DOWNS_ONLY_PATTERN: RightHandPattern = {
  id: 'warmup_downs',
  kind: 'strum',
  order: 0,
  name: 'Pêndulo: Só Descidas (4 tempos)',
  shortName: 'Só Descidas',
  phase: 1,
  timeSignature: '4/4',
  defaultFeel: 'straight',
  defaultBpm: 64,
  zoneHint: 'Mão esquerda apenas encostada (som abafado "chuc-chuc").',
  techniqueTip: 'Desça nos tempos 1, 2, 3, 4 e volte no ar nos "e".',
  exampleSongs: ['Aquecimento Parte 2'],
  steps: [
    { label: '1', beatIndex: 0, subdivision: 0, action: 'D', zone: 'cheio', accent: true },
    { label: 'e', beatIndex: 0, subdivision: 1, action: 'ghostU' },
    { label: '2', beatIndex: 1, subdivision: 2, action: 'D', zone: 'cheio' },
    { label: 'e', beatIndex: 1, subdivision: 3, action: 'ghostU' },
    { label: '3', beatIndex: 2, subdivision: 4, action: 'D', zone: 'cheio', accent: true },
    { label: 'e', beatIndex: 2, subdivision: 5, action: 'ghostU' },
    { label: '4', beatIndex: 3, subdivision: 6, action: 'D', zone: 'cheio' },
    { label: 'e', beatIndex: 3, subdivision: 7, action: 'ghostU' },
  ],
};

const FULL_PENDULUM_PATTERN: RightHandPattern = {
  id: 'warmup_full',
  kind: 'strum',
  order: 0,
  name: 'Pêndulo: Vai-e-vem Completo (1 e 2 e 3 e 4 e)',
  shortName: 'Vai-e-vem',
  phase: 1,
  timeSignature: '4/4',
  defaultFeel: 'straight',
  defaultBpm: 64,
  zoneHint: 'Mão esquerda apenas encostada (som abafado "chuc-chuc").',
  techniqueTip: 'Toque todas as descidas e subidas abafadas mantendo o punho leve.',
  exampleSongs: ['Aquecimento Parte 2'],
  steps: [
    { label: '1', beatIndex: 0, subdivision: 0, action: 'D', zone: 'cheio', accent: true },
    { label: 'e', beatIndex: 0, subdivision: 1, action: 'U', zone: 'cheio' },
    { label: '2', beatIndex: 1, subdivision: 2, action: 'D', zone: 'cheio' },
    { label: 'e', beatIndex: 1, subdivision: 3, action: 'U', zone: 'cheio' },
    { label: '3', beatIndex: 2, subdivision: 4, action: 'D', zone: 'cheio', accent: true },
    { label: 'e', beatIndex: 2, subdivision: 5, action: 'U', zone: 'cheio' },
    { label: '4', beatIndex: 3, subdivision: 6, action: 'D', zone: 'cheio' },
    { label: 'e', beatIndex: 3, subdivision: 7, action: 'U', zone: 'cheio' },
  ],
};

interface StretchStep {
  beatLabel: string;
  finger: 1 | 2 | 3 | 4;
  fret: number;
  dir: '↓ Baixo';
}

function buildStretchSteps(startFret: number, patternId: StretchPatternId): StretchStep[] {
  const f1 = startFret;
  const f2 = startFret + 1;
  const f3 = startFret + 2;
  const f4 = startFret + 3;
  if (patternId === '1-2-3') {
    return [
      { beatLabel: 'T1', finger: 1, fret: f1, dir: '↓ Baixo' },
      { beatLabel: 'T2', finger: 2, fret: f2, dir: '↓ Baixo' },
      { beatLabel: 'T3', finger: 3, fret: f3, dir: '↓ Baixo' },
      { beatLabel: 'T4', finger: 2, fret: f2, dir: '↓ Baixo' },
    ];
  }
  if (patternId === '2-3-4') {
    return [
      { beatLabel: 'T1', finger: 2, fret: f1, dir: '↓ Baixo' },
      { beatLabel: 'T2', finger: 3, fret: f2, dir: '↓ Baixo' },
      { beatLabel: 'T3', finger: 4, fret: f3, dir: '↓ Baixo' },
      { beatLabel: 'T4', finger: 3, fret: f2, dir: '↓ Baixo' },
    ];
  }
  return [
    { beatLabel: 'T1 ida', finger: 1, fret: f1, dir: '↓ Baixo' },
    { beatLabel: 'T2 ida', finger: 2, fret: f2, dir: '↓ Baixo' },
    { beatLabel: 'T3 ida', finger: 3, fret: f3, dir: '↓ Baixo' },
    { beatLabel: 'T4 ida', finger: 4, fret: f4, dir: '↓ Baixo' },
    { beatLabel: 'T1 volta', finger: 4, fret: f4, dir: '↓ Baixo' },
    { beatLabel: 'T2 volta', finger: 3, fret: f3, dir: '↓ Baixo' },
    { beatLabel: 'T3 volta', finger: 2, fret: f2, dir: '↓ Baixo' },
    { beatLabel: 'T4 volta', finger: 1, fret: f1, dir: '↓ Baixo' },
  ];
}

export const WarmupTwoParts: React.FC<WarmupTwoPartsProps> = ({
  state,
  onUpdateState,
  onWarmupOutcome,
  onGoToVault,
}) => {
  const region = getStretchRegion(state?.stretchLadderFret ?? 7);
  const regIdx = Math.max(
    0,
    STRETCH_REGIONS.findIndex((r) => r.startFret === region.startFret)
  );
  const patternId: StretchPatternId =
    state?.stretchPattern === '2-3-4' || state?.stretchPattern === '1-2-3-4'
      ? state.stretchPattern
      : '1-2-3';
  const sug = state?.stretchSuggestion ?? null;

  const [activePart, setActivePart] = useState<1 | 2>(1);
  const [part1Bpm, setPart1Bpm] = useState(64);
  const [part1Running, setPart1Running] = useState(false);
  const [part1Paused, setPart1Paused] = useState(false);
  const [part1ClickOn, setPart1ClickOn] = useState(true);
  const [part1NoteOn, setPart1NoteOn] = useState(true);
  const [part1Beat, setPart1Beat] = useState(0);
  const [part1Bar, setPart1Bar] = useState(0);
  const [part1CountIn, setPart1CountIn] = useState(false);
  const [activeStretchIdx, setActiveStretchIdx] = useState(-1);
  const timerRef = useRef<number | null>(null);
  const raf1Ref = useRef<number | null>(null);

  const [part2Mode, setPart2Mode] = useState<'downs' | 'full'>('downs');
  const [part2Bpm, setPart2Bpm] = useState(64);
  const [part2Running, setPart2Running] = useState(false);
  const [part2Paused, setPart2Paused] = useState(false);
  const [part2ClickOn, setPart2ClickOn] = useState(true);
  const [part2ChucOn, setPart2ChucOn] = useState(true);
  const [part2Beat, setPart2Beat] = useState(0);
  const [part2Bar, setPart2Bar] = useState(0);
  const [part2CountIn, setPart2CountIn] = useState(false);
  const raf2Ref = useRef<number | null>(null);
  const [inlineFeedback, setInlineFeedback] = useState<{
    kind: 'clean' | 'tight';
    messagePt: string;
    count: number;
  } | null>(null);

  const steps = useMemo(
    () => buildStretchSteps(region.startFret, patternId),
    [region.startFret, patternId]
  );

  const visibleFrets = useMemo(() => {
    const count = patternId === '1-2-3-4' ? 4 : 3;
    return Array.from({ length: count }, (_, i) => region.startFret + i);
  }, [region.startFret, patternId]);

  const part1Guide = useMemo(
    () => getWarmupPart1QuickGuide(region.label, region.startFret, patternId),
    [region.label, region.startFret, patternId]
  );
  const part2Guide = useMemo(() => getWarmupPart2QuickGuide(part2Mode), [part2Mode]);
  const part2Pattern = part2Mode === 'downs' ? DOWNS_ONLY_PATTERN : FULL_PENDULUM_PATTERN;

  const stopPart1 = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (raf1Ref.current !== null) {
      cancelAnimationFrame(raf1Ref.current);
      raf1Ref.current = null;
    }
    if (part1Running || part1Paused) {
      audioEngine.stopMetronome();
    }
    setPart1Running(false);
    setPart1Paused(false);
    setPart1Beat(0);
    setPart1Bar(0);
    setPart1CountIn(false);
    setActiveStretchIdx(-1);
  };

  const stopPart2 = () => {
    if (raf2Ref.current !== null) {
      cancelAnimationFrame(raf2Ref.current);
      raf2Ref.current = null;
    }
    audioEngine.stopMetronome();
    setPart2Running(false);
    setPart2Paused(false);
    setPart2Beat(0);
    setPart2Bar(0);
    setPart2CountIn(false);
  };

  const switchPart = (next: 1 | 2) => {
    if (next === activePart) return;
    stopPart1();
    stopPart2();
    setActivePart(next);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      if (raf1Ref.current !== null) cancelAnimationFrame(raf1Ref.current);
      if (raf2Ref.current !== null) cancelAnimationFrame(raf2Ref.current);
      audioEngine.stopMetronome();
    };
  }, []);

  // Keep live refs for Web Audio stepSoundProvider closures
  const part1NoteOnRef = useRef(part1NoteOn);
  part1NoteOnRef.current = part1NoteOn;
  const stepsRef = useRef(steps);
  stepsRef.current = steps;
  const part2ChucOnRef = useRef(part2ChucOn);
  part2ChucOnRef.current = part2ChucOn;
  const part2PatternRef = useRef(part2Pattern);
  part2PatternRef.current = part2Pattern;

  useEffect(() => {
    if (part1Running) {
      audioEngine.updateMetronomeConfig({
        bpm: part1Bpm,
        metronomeEnabled: part1ClickOn,
      });
    }
  }, [part1Bpm, part1ClickOn, part1Running]);

  useEffect(() => {
    if (part2Running) {
      audioEngine.updateMetronomeConfig({
        bpm: part2Bpm,
        pattern: part2Pattern,
        metronomeEnabled: part2ClickOn,
      });
    }
  }, [part2Bpm, part2Mode, part2ClickOn, part2Running, part2Pattern]);

  const playExampleOnce = () => {
    stopPart1();
    stopPart2();
    const ctx = audioEngine.unlock();
    if (!ctx) return;

    const beatSec = 60 / Math.max(40, part1Bpm);
    const intervalMs = Math.round(beatSec * 1000);
    const t0 = ctx.currentTime + 0.03;

    steps.forEach((step, idx) => {
      const t = t0 + idx * beatSec;
      if (part1ClickOn) {
        audioEngine.playClick(idx % 4 === 0, t, false, false);
      }
      if (part1NoteOn) {
        const midi = 55 + step.fret; // 3ª corda Sol (G3 = MIDI 55)
        audioEngine.playNote(midi, t, Math.max(0.35, beatSec * 0.85), 0.56, {
          stringKey: 'warmup_g3',
        });
      }
    });

    let idx = 0;
    setActiveStretchIdx(0);
    setPart1Beat(0);
    setPart1Bar(0);
    const id = window.setInterval(() => {
      idx += 1;
      if (idx >= steps.length) {
        window.clearInterval(id);
        timerRef.current = null;
        setActiveStretchIdx(-1);
        setPart1Beat(0);
        setPart1Bar(0);
        return;
      }
      setActiveStretchIdx(idx);
      setPart1Beat(idx % 4);
      setPart1Bar(Math.floor(idx / 4));
    }, intervalMs);
    timerRef.current = id;
  };

  const startPart1Raf = () => {
    if (raf1Ref.current !== null) cancelAnimationFrame(raf1Ref.current);
    const tick = () => {
      const ev = audioEngine.getActiveBeatEvent();
      if (ev) {
        setPart1CountIn(ev.isCountIn);
        setPart1Beat(ev.beatInBar);
        setPart1Bar(ev.barIndex);
        if (ev.isCountIn) {
          setActiveStretchIdx(-1);
        } else {
          const listLen = Math.max(1, stepsRef.current.length);
          setActiveStretchIdx((ev.barIndex * 4 + ev.beatInBar) % listLen);
        }
      }
      raf1Ref.current = requestAnimationFrame(tick);
    };
    raf1Ref.current = requestAnimationFrame(tick);
  };

  const togglePart1Loop = () => {
    if (part1Running) {
      audioEngine.pauseMetronome();
      if (raf1Ref.current !== null) {
        cancelAnimationFrame(raf1Ref.current);
        raf1Ref.current = null;
      }
      setPart1Running(false);
      setPart1Paused(true);
      return;
    }
    if (part1Paused) {
      audioEngine.resumeMetronome();
      setPart1Paused(false);
      setPart1Running(true);
      startPart1Raf();
      return;
    }
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    stopPart2();

    audioEngine.startMetronome({
      bpm: part1Bpm,
      timeSignature: '4/4',
      feel: 'straight',
      gapClick: 'off',
      countInBars: state?.settings?.countInBars ?? 1,
      metronomeEnabled: part1ClickOn,
      guitarGuideEnabled: false,
      subdivisionsPerBeat: 1,
      pattern: null,
      activeChord: null,
      stepSoundProvider: ({ barIndex, beatInBar, audioTime, durationSec, isCountIn }) => {
        if (isCountIn || !part1NoteOnRef.current) return;
        const list = stepsRef.current;
        const stepIdx = (barIndex * 4 + beatInBar) % Math.max(1, list.length);
        const step = list[stepIdx];
        if (!step) return;
        const midi = 55 + step.fret;
        audioEngine.playNote(midi, audioTime, Math.max(0.35, durationSec * 0.85), 0.56, {
          stringKey: 'warmup_g3',
        });
      },
    });
    setPart1Running(true);
    setPart1Paused(false);
    startPart1Raf();
  };

  const startPart2Raf = () => {
    if (raf2Ref.current !== null) cancelAnimationFrame(raf2Ref.current);
    const tick = () => {
      const ev = audioEngine.getActiveBeatEvent();
      if (ev) {
        setPart2CountIn(ev.isCountIn);
        setPart2Beat(ev.beatInBar);
        setPart2Bar(ev.barIndex);
      }
      raf2Ref.current = requestAnimationFrame(tick);
    };
    raf2Ref.current = requestAnimationFrame(tick);
  };

  const togglePart2Metro = () => {
    if (part2Running) {
      audioEngine.pauseMetronome();
      if (raf2Ref.current !== null) {
        cancelAnimationFrame(raf2Ref.current);
        raf2Ref.current = null;
      }
      setPart2Running(false);
      setPart2Paused(true);
      return;
    }
    if (part2Paused) {
      audioEngine.resumeMetronome();
      setPart2Paused(false);
      setPart2Running(true);
      startPart2Raf();
      return;
    }
    stopPart1();
    audioEngine.stopMetronome();
    audioEngine.startMetronome({
      bpm: part2Bpm,
      timeSignature: '4/4',
      feel: 'straight',
      gapClick: 'off',
      countInBars: state?.settings?.countInBars ?? 1,
      metronomeEnabled: part2ClickOn,
      guitarGuideEnabled: false,
      pattern: part2Pattern,
      activeChord: null,
      stepSoundProvider: ({ stepIndex, audioTime, isCountIn }) => {
        if (isCountIn || !part2ChucOnRef.current) return;
        const stepDef = part2PatternRef.current.steps[stepIndex];
        if (!stepDef) return;
        if (stepDef.action === 'D') {
          audioEngine.playPercussiveMute(audioTime, stepDef.accent ? 0.42 : 0.3);
        } else if (stepDef.action === 'U') {
          audioEngine.playReggaeMuted(audioTime, 0.24);
        }
      },
    });
    setPart2Running(true);
    setPart2Paused(false);
    startPart2Raf();
  };

  const activeStep = activeStretchIdx >= 0 ? steps[activeStretchIdx] : null;

  return (
    <div className="space-y-4" data-testid="stretch-ladder-controls">
      {/* Clean 2-tab switcher */}
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 bg-[#10161F] border border-[#243040] rounded-xl p-1"
        role="tablist"
        aria-label="Partes do aquecimento"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activePart === 1}
          data-testid="warmup-tab-1"
          onClick={() => switchPart(1)}
          className={`h-10 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            activePart === 1
              ? 'bg-[#FF8A00] text-[#0B0F14]'
              : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
          }`}
        >
          Parte 1 · 1 min (Mão Esquerda)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activePart === 2}
          data-testid="warmup-tab-2"
          onClick={() => switchPart(2)}
          className={`h-10 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            activePart === 2
              ? 'bg-[#38BDF8] text-[#0B0F14]'
              : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
          }`}
        >
          Parte 2 · 1 min (Mão Direita)
        </button>
      </div>

      {/* ==================== PARTE 1 — SÓ MÃO ESQUERDA ==================== */}
      {activePart === 1 && (
      <div className="rounded-xl bg-[#10161F] border border-[#FF8A00]/40 p-4 space-y-3" data-testid="warmup-panel-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-mono font-bold uppercase text-[#FF8A00]">
              Parte 1 (1 min) · Só Mão Esquerda
            </span>
            <h3 className="text-base font-bold text-[#F4F1EA]">
              Escada de Abertura (com tempo e direção)
            </h3>
          </div>
          <span className="text-[11px] font-mono text-[#9BA6B2]">
            Limpo em {region.label}:{' '}
            <strong className="text-[#34D399]">{Math.min(3, state?.stretchCleanStreak ?? 0)}/3</strong>
          </span>
        </div>

        <p className="text-xs text-[#E2E8F0] leading-relaxed">
          <strong>3ª corda (Sol — contando de baixo para cima).</strong> Apoie um dedo por vez bem perto do traste e{' '}
          <strong>TOQUE</strong> a corda com o polegar direito sempre <strong>↓ para baixo</strong> (ou palheta{' '}
          <strong>↓</strong>), 1 nota por clique do metrônomo.
        </p>

        <div className="rounded-lg bg-[#141B24] border border-[#243040] px-3 py-1.5 text-[11px] font-mono text-[#CBD5E1]">
          <strong>1</strong> = Indicador · <strong>2</strong> = Médio · <strong>3</strong> = Anelar · <strong>4</strong> = Mindinho
        </div>

        {/* Region + Pattern controls */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5 bg-[#141B24] border border-[#243040] rounded-xl p-2">
            <span className="text-[11px] font-semibold text-[#9BA6B2] mr-1">Região:</span>
            <button
              type="button"
              disabled={regIdx <= 0}
              onClick={() => {
                stopPart1();
                onUpdateState((prev) => stepStretchRegion(prev, -1));
              }}
              aria-label="Subir região (mais confortável)"
              className="h-8 w-8 rounded-lg bg-[#10161F] border border-[#243040] text-sm font-bold text-[#F4F1EA] hover:border-[#FF8A00] disabled:opacity-40 cursor-pointer"
            >
              −
            </button>
            {STRETCH_REGIONS.map((r) => (
              <button
                key={r.label}
                type="button"
                onClick={() => {
                  stopPart1();
                  onUpdateState((prev) => setStretchRegion(prev, r.startFret));
                }}
                className={`h-8 px-2.5 rounded-lg border text-xs font-mono font-bold cursor-pointer ${
                  r.startFret === region.startFret
                    ? 'bg-[#FF8A00] border-[#FF8A00] text-[#0B0F14]'
                    : 'bg-[#10161F] border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA]'
                }`}
              >
                {r.label}
              </button>
            ))}
            <button
              type="button"
              disabled={regIdx >= STRETCH_REGIONS.length - 1}
              onClick={() => {
                stopPart1();
                onUpdateState((prev) => stepStretchRegion(prev, 1));
              }}
              aria-label="Descer região (maior abertura)"
              className="h-8 w-8 rounded-lg bg-[#10161F] border border-[#243040] text-sm font-bold text-[#F4F1EA] hover:border-[#FF8A00] disabled:opacity-40 cursor-pointer"
            >
              +
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 bg-[#141B24] border border-[#243040] rounded-xl p-2">
            <span className="text-[11px] font-semibold text-[#9BA6B2] mr-1">Padrão:</span>
            {PATTERN_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  stopPart1();
                  onUpdateState((prev) => setStretchPattern(prev, opt.id));
                }}
                className={`h-8 px-2.5 rounded-lg border text-xs font-bold cursor-pointer ${
                  patternId === opt.id
                    ? 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0F14]'
                    : 'bg-[#10161F] border-[#243040] text-[#CBD5E1] hover:border-[#38BDF8]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Synchronized Fretboard Diagram (3ª G string) */}
        <svg
          viewBox="0 0 420 96"
          className="w-full max-w-lg h-auto block select-none bg-[#141B24] border border-[#243040] rounded-xl p-2"
          role="img"
          aria-label={`Escada de abertura padrão ${patternId} nas casas ${region.label}`}
        >
          <line x1={52} y1={42} x2={398} y2={42} stroke="#64748B" strokeWidth={2.5} />
          <text
            x={42}
            y={46}
            textAnchor="end"
            fill="#F4F1EA"
            fontSize={11}
            fontWeight="700"
            fontFamily="IBM Plex Mono, monospace"
          >
            3ª G
          </text>
          {visibleFrets.map((fret, idx) => {
            const colW = 346 / visibleFrets.length;
            const cx = 52 + idx * colW + colW / 2;
            const isLit = activeStep?.fret === fret;
            const fingerLabel =
              patternId === '2-3-4' ? idx + 2 : idx + 1;
            return (
              <g key={fret}>
                {idx > 0 && (
                  <line
                    x1={52 + idx * colW}
                    y1={14}
                    x2={52 + idx * colW}
                    y2={70}
                    stroke="#334155"
                    strokeWidth={1.6}
                  />
                )}
                <circle
                  cx={cx}
                  cy={42}
                  r={isLit ? 16 : 13}
                  fill={isLit ? '#FF8A00' : '#1E293B'}
                  stroke={isLit ? '#FDE68A' : '#38BDF8'}
                  strokeWidth={isLit ? 2.6 : 1.8}
                />
                <text
                  x={cx}
                  y={46}
                  textAnchor="middle"
                  fill={isLit ? '#0B0F14' : '#F4F1EA'}
                  fontSize={10.5}
                  fontWeight="800"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {FINGER_SHORT[fingerLabel] ?? `Dedo ${fingerLabel}`}
                </text>
                <text
                  x={cx}
                  y={84}
                  textAnchor="middle"
                  fill={isLit ? '#FF8A00' : '#9BA6B2'}
                  fontSize={10.5}
                  fontWeight="700"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  Casa {fret}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Beat-by-beat synchronized grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {steps.map((st, idx) => {
            const isNow = idx === activeStretchIdx;
            return (
              <div
                key={`${st.beatLabel}_${idx}`}
                className={`rounded-lg border px-2.5 py-2 text-xs font-mono transition-colors ${
                  isNow
                    ? 'bg-[#FF8A00]/20 border-[#FF8A00] text-[#FDE68A]'
                    : 'bg-[#141B24] border-[#243040] text-[#CBD5E1]'
                }`}
              >
                <div className="font-bold text-[#F4F1EA]">{st.beatLabel}</div>
                <div>
                  Dedo {st.finger} · Casa {st.fret}
                </div>
                <div className="text-[10.5px] text-[#34D399] font-semibold">
                  {st.dir} · TOCA
                </div>
              </div>
            );
          })}
        </div>

        <BeatCompassoStrip
          timeSignature="4/4"
          isPlaying={part1Running}
          isCountIn={part1CountIn}
          barIndex={part1Bar}
          beatInBar={part1Beat}
          totalBarsInCycle={patternId === '1-2-3-4' ? 2 : 1}
          activeLabel={activeStep ? `Casa ${activeStep.fret} · ${FINGER_SHORT[activeStep.finger] ?? `Dedo ${activeStep.finger}`}` : `3ª corda · ${region.label}`}
          clickEnabled={part1ClickOn}
          onToggleClick={() => setPart1ClickOn((v) => !v)}
          guideEnabled={part1NoteOn}
          guideLabel="Nota guia"
          onToggleGuide={() => setPart1NoteOn((v) => !v)}
        />

        <TactileStepper
          label="BPM Parte 1"
          value={part1Bpm}
          min={40}
          max={120}
          step={1}
          bigStep={5}
          hugeStep={10}
          unit="BPM"
          presets={[48, 56, 64, 72, 84, 96]}
          onChange={setPart1Bpm}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={playExampleOnce}
            className="h-10 px-3.5 rounded-lg bg-[#1B2431] border border-[#38BDF8]/60 text-[#E0F2FE] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Volume2 className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
            Ouvir exemplo
          </button>
          <button
            type="button"
            onClick={togglePart1Loop}
            className={`h-10 px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              part1Running
                ? 'bg-[#FBBF24] text-[#0B0F14]'
                : part1Paused
                  ? 'bg-[#34D399] text-[#0B0F14]'
                  : 'bg-[#FF8A00] text-[#0B0F14]'
            }`}
          >
            {part1Running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {part1Running ? 'Pausar' : part1Paused ? 'Continuar' : `Tocar (${part1Bpm} BPM)`}
          </button>
          {(part1Running || part1Paused) && (
            <button
              type="button"
              onClick={stopPart1}
              className="h-10 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-semibold text-[#F4F1EA] hover:border-[#FF8A00] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Recomeçar
            </button>
          )}
        </div>

        <QuickGuideCard guide={part1Guide} />
      </div>
      )}

      {/* ==================== PARTE 2 — SÓ MÃO DIREITA ==================== */}
      {activePart === 2 && (
      <div className="rounded-xl bg-[#10161F] border border-[#38BDF8]/40 p-4 space-y-3" data-testid="warmup-panel-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="text-[11px] font-mono font-bold uppercase text-[#38BDF8]">
              Parte 2 (1 min) · Só Mão Direita
            </span>
            <h3 className="text-base font-bold text-[#F4F1EA]">
              Pêndulo no Metrônomo
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setPart2Mode('downs')}
              className={`h-8 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                part2Mode === 'downs'
                  ? 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0F14]'
                  : 'bg-[#141B24] border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA]'
              }`}
            >
              Só descidas (1, 2, 3, 4)
            </button>
            <button
              type="button"
              onClick={() => setPart2Mode('full')}
              className={`h-8 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                part2Mode === 'full'
                  ? 'bg-[#FF8A00] border-[#FF8A00] text-[#0B0F14]'
                  : 'bg-[#141B24] border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA]'
              }`}
            >
              Vai-e-vem completo (1 e 2 e 3 e 4 e)
            </button>
          </div>
        </div>

        <p className="text-xs text-[#E2E8F0] leading-relaxed">
          Encoste a mão esquerda de leve sobre todas as cordas <strong>SEM apertar</strong> (som abafado
          &ldquo;chuc-chuc&rdquo;). Aperte <strong>&ldquo;Tocar Metrônomo&rdquo;</strong> e acompanhe o clique.
        </p>
        <p className="text-xs text-[#9BA6B2] leading-relaxed">
          Para descer nos 4 cliques (1, 2, 3, 4), a mão precisa subir de volta nos &ldquo;e&rdquo; — nas batidas lá na
          frente, esse mesmo vai-e-vem continua (só que alguns golpes passam no ar).
        </p>

        <BeatCompassoStrip
          timeSignature="4/4"
          isPlaying={part2Running}
          isCountIn={part2CountIn}
          barIndex={part2Bar}
          beatInBar={part2Beat}
          activeLabel={part2Mode === 'downs' ? 'Só descidas' : 'Vai-e-vem'}
          clickEnabled={part2ClickOn}
          onToggleClick={() => setPart2ClickOn((v) => !v)}
          guideEnabled={part2ChucOn}
          guideLabel="Chuc-chuc"
          onToggleGuide={() => setPart2ChucOn((v) => !v)}
        />

        <PendulumSVG pattern={part2Pattern} isPlaying={part2Running} />

        <TactileStepper
          label="BPM Parte 2"
          value={part2Bpm}
          min={40}
          max={140}
          step={1}
          bigStep={5}
          hugeStep={10}
          unit="BPM"
          presets={[52, 60, 68, 76, 84, 96, 108]}
          onChange={setPart2Bpm}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={togglePart2Metro}
            className={`inline-flex items-center gap-2 h-10 px-4 rounded-lg text-sm font-bold cursor-pointer ${
              part2Running
                ? 'bg-[#FBBF24] text-[#0B0F14]'
                : part2Paused
                  ? 'bg-[#34D399] text-[#0B0F14]'
                  : 'bg-[#FF8A00] text-[#0B0F14]'
            }`}
          >
            {part2Running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {part2Running ? 'Pausar' : part2Paused ? 'Continuar' : `Tocar Metrônomo (${part2Bpm} BPM)`}
          </button>
          {(part2Running || part2Paused) && (
            <button
              type="button"
              onClick={stopPart2}
              className="h-10 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-semibold text-[#F4F1EA] hover:border-[#38BDF8] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Recomeçar
            </button>
          )}
        </div>

        <QuickGuideCard guide={part2Guide} />
      </div>
      )}

      {/* ==================== RODAPÉ DO BLOCO 1 (SEMPRE VISÍVEL NO FIM) ==================== */}
      <div
        className="rounded-xl bg-[#10161F] border border-[#243040] p-3.5 space-y-2.5"
        data-testid="warmup-footer-actions"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const res = recordStretchWarmupOutcome(state, 'clean');
              onUpdateState((prev) => recordStretchWarmupOutcome(prev, 'clean').state);
              setInlineFeedback((prev) => ({
                kind: 'clean',
                messagePt: res.messagePt,
                count: (prev?.kind === 'clean' ? prev.count : 0) + 1,
              }));
              onWarmupOutcome('clean', res.messagePt);
            }}
            className="h-10 px-3.5 rounded-lg bg-[#34D399] text-[#0B0F14] text-xs font-bold cursor-pointer"
          >
            {inlineFeedback?.kind === 'clean'
              ? '✓ Concluir Bloco 1: Limpo (+10 XP)'
              : 'Concluir Bloco 1: Limpo (+10 XP)'}
          </button>
          <button
            type="button"
            onClick={() => {
              const res = recordStretchWarmupOutcome(state, 'tight');
              onUpdateState((prev) => recordStretchWarmupOutcome(prev, 'tight').state);
              setInlineFeedback((prev) => ({
                kind: 'tight',
                messagePt: res.messagePt,
                count: (prev?.kind === 'tight' ? prev.count : 0) + 1,
              }));
              onWarmupOutcome('tight', res.messagePt);
            }}
            className={`h-10 px-3.5 rounded-lg border text-xs font-bold cursor-pointer ${
              inlineFeedback?.kind === 'tight'
                ? 'bg-[#FBBF24]/20 border-[#FBBF24] text-[#FDE68A]'
                : 'bg-[#1B2431] border-[#FBBF24]/60 text-[#FDE68A] hover:bg-[#FBBF24]/15'
            }`}
          >
            {inlineFeedback?.kind === 'tight' ? '✓ Abertura apertada registrada' : 'Abertura apertada'}
          </button>
        </div>

        {inlineFeedback && (
          <div
            role="status"
            data-testid="warmup-inline-feedback"
            className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed space-y-2 ${
              inlineFeedback.kind === 'clean'
                ? 'bg-[#102420] border-[#34D399]/60 text-[#A7F3D0]'
                : 'bg-[#2D2210] border-[#FBBF24]/60 text-[#FDE68A]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>{inlineFeedback.kind === 'clean' ? 'Registrado:' : 'Anotado:'}</strong>{' '}
                {inlineFeedback.messagePt}
              </span>
              {inlineFeedback.count > 1 && (
                <span className="font-mono text-[10px] opacity-80">
                  ({inlineFeedback.count}x)
                </span>
              )}
            </div>

            {inlineFeedback.kind === 'tight' && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {part1Bpm > 48 && (
                  <button
                    type="button"
                    onClick={() => setPart1Bpm(48)}
                    className="h-8 px-2.5 rounded-lg bg-[#FBBF24] text-[#0B0F14] font-bold text-[11px] cursor-pointer"
                  >
                    Reduzir p/ 48 BPM
                  </button>
                )}
                {onGoToVault && (
                  <button
                    type="button"
                    onClick={onGoToVault}
                    className="h-8 px-2.5 rounded-lg bg-[#141B24] border border-[#38BDF8]/50 text-[#BAE6FD] font-semibold text-[11px] cursor-pointer"
                  >
                    Dificuldade na troca de acordes? Ir para o Cofre (Bloco 5) →
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {sug && (
          <div
            role="status"
            className="rounded-xl bg-[#1A2433] border border-[#38BDF8]/60 p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs text-[#E0F2FE]"
          >
            <span>{sug.messagePt}</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onUpdateState((prev) => acceptStretchSuggestion(prev))}
                className="h-8 px-3 rounded-lg bg-[#38BDF8] text-[#0B0F14] font-bold cursor-pointer"
              >
                Mudar para {getStretchRegion(sug.targetFret).label}
              </button>
              <button
                type="button"
                onClick={() => onUpdateState((prev) => dismissStretchSuggestion(prev))}
                className="h-8 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-[#9BA6B2] cursor-pointer"
              >
                Manter {region.label}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
