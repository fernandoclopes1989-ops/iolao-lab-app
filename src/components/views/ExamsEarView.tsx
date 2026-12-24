import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Ear,
  FileText,
  Music,
  Play,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';
import { AchievementBadge, DidacticSpeed, StorageState } from '../../types/domain';
import {
  DICTATION_ANSWER_2BAR,
  EAR_EXAM_CHORD_ITEMS,
  EAR_EXAM_INTERVAL_ITEMS,
  EAR_EXAM_METER_ITEMS,
  EAR_EXAM_SCALE_ITEMS,
  EAR_EXAM_ST_SW_ITEMS,
  EAR_EXAM_WEIGHTS,
  HARMONY_EXAM_ITEMS,
  HARMONY_EXAM_SECTIONS,
  SEMI4_TARGET_CELLS,
} from '../../data/exams';
import { getChordById } from '../../data/chords';
import { audioEngine } from '../../engine/audioEngine';
import { recordEarAttempt, recordEarExam, recordHarmonyExam } from '../../engine/progressEngine';
import { StaffSVG } from '../visuals/StaffSVG';

interface ExamsEarViewProps {
  state: StorageState;
  onUpdateState: (updater: (prev: StorageState) => StorageState) => void;
  onNotifyBadge?: (badges: AchievementBadge[]) => void;
}

type ExamTab = 'drills' | 'harmony' | 'ear' | 'bonus';

const PIANO_MINOR_TRIADS = [
  { id: 'Am', label: 'Am (A–C–E)', midis: [57, 60, 64] },
  { id: 'Dm', label: 'Dm (D–F–A)', midis: [62, 65, 69] },
  { id: 'Em', label: 'Em (E–G–B)', midis: [64, 67, 71] },
  { id: 'Cm', label: 'Cm (C–Eb–G)', midis: [60, 63, 67] },
  { id: 'Bm', label: 'Bm (B–D–F#)', midis: [59, 62, 66] },
];

export const ExamsEarView: React.FC<ExamsEarViewProps> = ({
  state,
  onUpdateState,
  onNotifyBadge,
}) => {
  const [tab, setTab] = useState<ExamTab>('drills');
  const [speed, setSpeed] = useState<DidacticSpeed>(1);

  // Micro-drills state
  const [drillFeedback, setDrillFeedback] = useState<string | null>(null);
  const [drillTarget, setDrillTarget] = useState<{ label: string; kind: 'M' | 'm' | '7M' | '7' | 'dim'; chordId: string }>({
    label: 'C7M',
    kind: '7M',
    chordId: 'C7M',
  });

  // Harmony Exam I state
  const [hAnswers, setHAnswers] = useState<Record<string, string>>({});
  const [hStaffPicked, setHStaffPicked] = useState<Record<string, number[]>>({});
  const [hSubmitted, setHSubmitted] = useState<{
    score100: number;
    passed: boolean;
    sectionScores: Record<string, { earned: number; max: number }>;
  } | null>(null);

  // Ear Exam I state
  const [diagnosticMode, setDiagnosticMode] = useState(false);
  const [eAnswers, setEAnswers] = useState<Record<string, string>>({});
  const [semi4Answers, setSemi4Answers] = useState<Record<string, boolean[]>>(() => ({
    s4_c1: [true, false, true, false],
    s4_c2: [true, true, true, true],
    s4_c3: [true, false, true, false],
    s4_c4: [true, false, false, true],
  }));
  const [dictationGrid, setDictationGrid] = useState<boolean[]>(() => Array(16).fill(false));
  const [dictationReplays, setDictationReplays] = useState(0);
  const [eSubmitted, setESubmitted] = useState<{
    score10: number;
    score100: number;
    passed: boolean;
    sectionScores: Record<string, { earned: number; max: number }>;
  } | null>(null);

  // Cents mini-bonus + Minor triad piano visualizer
  const [centsTarget, setCentsTarget] = useState<number>(18);
  const [centsMsg, setCentsMsg] = useState<string | null>(null);
  const [selectedPianoTriad, setSelectedPianoTriad] = useState(PIANO_MINOR_TRIADS[0]);

  const rollDrill = () => {
    const pool: Array<{ label: string; kind: 'M' | 'm' | '7M' | '7' | 'dim'; chordId: string }> = [
      { label: 'C', kind: 'M', chordId: 'C' },
      { label: 'Am', kind: 'm', chordId: 'Am' },
      { label: 'C7M', kind: '7M', chordId: 'C7M' },
      { label: 'C7', kind: '7', chordId: 'C7' },
      { label: 'Dm', kind: 'm', chordId: 'Dm' },
      { label: 'F7M', kind: '7M', chordId: 'F7M_open' },
      { label: 'G7', kind: '7', chordId: 'G7' },
      { label: 'D', kind: 'M', chordId: 'D' },
      { label: 'Ddim (Dº)', kind: 'dim', chordId: 'Ddim' },
      { label: 'Cº (Cdim)', kind: 'dim', chordId: 'Cdim' },
    ];
    const next = pool[Math.floor(Math.random() * pool.length)];
    setDrillTarget(next);
    setDrillFeedback(null);
    const c = getChordById(next.chordId);
    if (c) audioEngine.playChord(c, { durationSec: 2.0 / speed, velocity: 0.46 });
  };

  const answerDrill = (guess: 'M' | 'm' | '7M' | '7' | 'dim') => {
    const ok = guess === drillTarget.kind;
    setDrillFeedback(
      ok
        ? `Acertou! Era ${drillTarget.label} (${guess}). +12 XP.`
        : `Era ${drillTarget.label} (${drillTarget.kind}). Ouça novamente comparando com A vs. B!`
    );
    onUpdateState((prev) =>
      recordEarAttempt(prev, guess === 'M' || guess === 'm' || guess === 'dim' ? 'triads' : 'tetrads', ok, drillTarget.label)
    );
  };

  const gradeHarmonyExam = () => {
    const sectionScores: Record<string, { earned: number; max: number }> = {};
    for (const s of HARMONY_EXAM_SECTIONS) sectionScores[s.id] = { earned: 0, max: s.maxPoints };

    let total = 0;
    for (const item of HARMONY_EXAM_ITEMS) {
      let earned = 0;
      if (item.kind === 'choice') {
        if (hAnswers[item.id] === item.correctOptionId) earned = item.points;
      } else if (item.kind === 'staff_pick_note') {
        const picked = hStaffPicked[item.id]?.[0];
        if (picked !== undefined && item.targetNoteLetters) {
          const letters = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
          const letter = letters[((picked % 12) + 12) % 12];
          if (item.targetNoteLetters.includes(letter)) earned = item.points;
        }
      } else if (item.kind === 'staff_build_chord') {
        const picked = (hStaffPicked[item.id] ?? []).map((m) => ((m % 12) + 12) % 12);
        const pcs = new Set(picked);
        const expected = item.targetPitchClasses ?? [];
        const allOk = expected.length > 0 && expected.every((pc) => pcs.has(pc)) && pcs.size === expected.length;
        if (allOk) earned = item.points;
      }
      total += earned;
      sectionScores[item.sectionId].earned += earned;
    }

    const passed = total >= 70;
    setHSubmitted({ score100: total, passed, sectionScores });
    let unlocked: AchievementBadge[] = [];
    onUpdateState((prev) => {
      const res = recordHarmonyExam(prev, total, sectionScores);
      unlocked = res.newlyUnlocked;
      return res.state;
    });
    if (unlocked.length > 0 && onNotifyBadge) onNotifyBadge(unlocked);
  };

  const playEarItem = (item: { kind: string; grooveMode?: 'straight' | 'swing' | '4/4' | '6/8'; midiNotes?: number[]; chordId?: string }) => {
    if (item.grooveMode) {
      audioEngine.playGrooveDemo(item.grooveMode, 86 * speed);
    } else if (item.midiNotes) {
      audioEngine.playMelodicSequence(item.midiNotes, (item.kind === 'scale_mm' ? 0.28 : 0.56) / speed);
    } else if (item.chordId) {
      const c = getChordById(item.chordId);
      audioEngine.playChord(c, { durationSec: 2.1, velocity: 0.46 });
    }
  };

  const gradeEarExam = () => {
    const calcSimple = (items: typeof EAR_EXAM_ST_SW_ITEMS, maxPts: number) => {
      const hits = items.filter((it) => eAnswers[it.id] === it.answerId).length;
      return Math.round(((hits / items.length) * maxPts) * 100) / 100;
    };

    const s1 = calcSimple(EAR_EXAM_ST_SW_ITEMS, EAR_EXAM_WEIGHTS.st_sw.maxPts);
    const s2 = calcSimple(EAR_EXAM_METER_ITEMS, EAR_EXAM_WEIGHTS.meter.maxPts);
    const s3 = calcSimple(EAR_EXAM_INTERVAL_ITEMS, EAR_EXAM_WEIGHTS.intervals.maxPts);
    const s4 = calcSimple(EAR_EXAM_SCALE_ITEMS, EAR_EXAM_WEIGHTS.scale_mm.maxPts);

    // Section 5: Leitura de Semicolcheia 4 (-0.2 per wrong cell, max 2.5)
    let wrongSemi4 = 0;
    SEMI4_TARGET_CELLS.forEach((cell) => {
      const ans = semi4Answers[cell.id] ?? [false, false, false, false];
      cell.pattern.forEach((v, i) => {
        if (ans[i] !== v) wrongSemi4 += 1;
      });
    });
    const s5 = Math.max(0, Math.round((2.5 - wrongSemi4 * 0.2) * 100) / 100);

    const s6 = calcSimple(EAR_EXAM_CHORD_ITEMS, EAR_EXAM_WEIGHTS.chords.maxPts);

    // Section 7: 2-bar dictation (2.0 pts, proportional to matching slots)
    let dictHits = 0;
    DICTATION_ANSWER_2BAR.cells16.forEach((target, i) => {
      if (dictationGrid[i] === target) dictHits += 1;
    });
    const s7 = Math.round(((dictHits / 16) * 2.0) * 100) / 100;

    const total10 = Math.min(10, Math.round((s1 + s2 + s3 + s4 + s5 + s6 + s7) * 10) / 10);
    const score100 = Math.round(total10 * 10);
    const passed = score100 >= 70;
    const sectionScores = {
      st_sw: { earned: s1, max: 0.6 },
      meter: { earned: s2, max: 0.4 },
      intervals: { earned: s3, max: 2.0 },
      scale_mm: { earned: s4, max: 0.5 },
      semi4: { earned: s5, max: 2.5 },
      chords: { earned: s6, max: 2.0 },
      dictation: { earned: s7, max: 2.0 },
    };

    setESubmitted({ score10: total10, score100, passed, sectionScores });
    let unlocked: AchievementBadge[] = [];
    onUpdateState((prev) => {
      const res = recordEarExam(prev, total10, sectionScores, diagnosticMode);
      unlocked = res.newlyUnlocked;
      return res.state;
    });
    if (unlocked.length > 0 && onNotifyBadge) onNotifyBadge(unlocked);
  };

  const pianoWhiteKeys = useMemo(
    () => [
      { midi: 59, name: 'B' },
      { midi: 60, name: 'C' },
      { midi: 62, name: 'D' },
      { midi: 64, name: 'E' },
      { midi: 65, name: 'F' },
      { midi: 67, name: 'G' },
      { midi: 69, name: 'A' },
      { midi: 71, name: 'B' },
    ],
    []
  );
  const pianoBlackKeys = [
    { midi: 61, name: 'C#', leftPct: 21 },
    { midi: 63, name: 'Eb', leftPct: 33.5 },
    { midi: 66, name: 'F#', leftPct: 58.5 },
    { midi: 68, name: 'Ab', leftPct: 71 },
    { midi: 70, name: 'Bb', leftPct: 83.5 },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F4F1EA]">
            Ouvido & Provas Oficiais
          </h1>
          <p className="text-xs sm:text-sm text-[#9BA6B2]">
            100% Web Audio offline · Harmonia I (0–100) e Percepção I (10,0 pts → 0–100) com meta ≥ 70.
          </p>
        </div>

        {/* Didactic Speed */}
        <div className="flex items-center gap-1 bg-[#141B24] border border-[#243040] rounded-xl p-1 self-start">
          <span className="text-[10px] font-mono text-[#9BA6B2] px-1.5">Vel.:</span>
          {([0.5, 0.75, 1] as DidacticSpeed[]).map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSpeed(sp)}
              className={`h-8 px-2.5 rounded-lg font-mono text-xs font-bold cursor-pointer ${
                speed === sp ? 'bg-[#FF8A00] text-[#0B0F14]' : 'text-[#9BA6B2]'
              }`}
            >
              {Math.round(sp * 100)}%
            </button>
          ))}
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { id: 'drills' as ExamTab, label: 'Micro-Treinos', icon: Ear },
          { id: 'harmony' as ExamTab, label: 'Prova de Harmonia I', icon: FileText },
          { id: 'ear' as ExamTab, label: 'Prova de Percepção I', icon: Award },
          { id: 'bonus' as ExamTab, label: 'Cents & Teclado', icon: Music },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-11 px-3 rounded-xl border text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                active
                  ? 'bg-[#FF8A00] border-[#FF8A00] text-[#0B0F14]'
                  : 'bg-[#141B24] border-[#243040] text-[#F4F1EA] hover:border-[#FF8A00]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* ========== TAB 1: MICRO-DRILLS ========== */}
      {tab === 'drills' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-5 space-y-4">
            <h2 className="text-base font-bold text-[#F4F1EA]">
              Treino Rápido: Qualidade do Acorde (M / m / 7M / 7 / Xº)
            </h2>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const c = getChordById(drillTarget.chordId);
                  if (c) audioEngine.playChord(c, { durationSec: 2.0 / speed, velocity: 0.46 });
                }}
                className="h-10 px-4 rounded-xl bg-[#FF8A00] text-[#0B0F14] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                Ouvir ({Math.round(speed * 100)}%)
              </button>
              <button
                type="button"
                onClick={() => {
                  const c = getChordById(drillTarget.chordId);
                  if (c) audioEngine.playChordXRay(c, 0.3 / speed);
                }}
                className="h-10 px-3 rounded-xl bg-[#1B2431] border border-[#243040] text-xs font-semibold cursor-pointer"
              >
                Arpejar
              </button>
              <button
                type="button"
                onClick={rollDrill}
                className="h-10 px-3 rounded-xl bg-[#1B2431] border border-[#243040] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Sortear outro
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {([
                { id: 'M', label: 'Maior (X)' },
                { id: 'm', label: 'Menor (Xm)' },
                { id: '7M', label: '7ª Maior (X7M)' },
                { id: '7', label: 'Dominante (X7)' },
                { id: 'dim', label: 'Diminuto (Xº / Xdim)' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => answerDrill(opt.id)}
                  className="h-11 rounded-xl bg-[#10161F] border border-[#243040] hover:border-[#FF8A00] text-xs font-bold text-[#F4F1EA] cursor-pointer"
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {drillFeedback && (
              <div className="rounded-xl bg-[#10161F] border border-[#243040] p-3 text-xs text-[#F4F1EA]">
                {drillFeedback}
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-5 space-y-3">
            <h2 className="text-base font-bold text-[#F4F1EA]">Comparar A vs. B</h2>
            <p className="text-xs text-[#9BA6B2]">Ouça lado a lado os contrastes mais cobrados na Prova de Percepção I.</p>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  audioEngine.playGrooveDemo('straight', 86 * speed);
                  window.setTimeout(() => audioEngine.playGrooveDemo('swing', 86 * speed), Math.round(3000 / speed));
                }}
                className="w-full h-11 px-3.5 rounded-xl bg-[#10161F] border border-[#243040] hover:border-[#34D399] text-left text-xs font-semibold flex items-center justify-between cursor-pointer"
              >
                <span>A: Straight (50/50) ↔ B: Swing (66/34)</span>
                <Play className="w-4 h-4 text-[#34D399]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  audioEngine.playGrooveDemo('4/4', 84 * speed);
                  window.setTimeout(() => audioEngine.playGrooveDemo('6/8', 84 * speed), Math.round(3200 / speed));
                }}
                className="w-full h-11 px-3.5 rounded-xl bg-[#10161F] border border-[#243040] hover:border-[#34D399] text-left text-xs font-semibold flex items-center justify-between cursor-pointer"
              >
                <span>A: Compasso 4/4 ↔ B: Compasso 6/8</span>
                <Play className="w-4 h-4 text-[#34D399]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const a = getChordById('C7M_Ashape');
                  const b = getChordById('Cm7b5_Ashape');
                  if (a && b) audioEngine.playChordSequence([a, b], 1.15 / speed);
                }}
                className="w-full h-11 px-3.5 rounded-xl bg-[#10161F] border border-[#243040] hover:border-[#C084FC] text-left text-xs font-semibold flex items-center justify-between cursor-pointer"
              >
                <span>A: C7M ↔ B: Cm7(b5) (Ponte de ½ tom)</span>
                <Play className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========== TAB 2: PROVA DE HARMONIA I (0–100, ≥70) ========== */}
      {tab === 'harmony' && (
        <div className="space-y-4">
          {hSubmitted && (
            <div
              className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 ${
                hSubmitted.passed
                  ? 'bg-[#34D399]/15 border-[#34D399]/45'
                  : 'bg-[#F87171]/15 border-[#F87171]/45'
              }`}
            >
              <div>
                <div className="text-lg font-bold text-[#F4F1EA]">
                  Nota Final: <span className="font-mono">{hSubmitted.score100}/100</span>{' '}
                  {hSubmitted.passed ? '— APROVADO! 🎉' : '— Meta: ≥ 70'}
                </div>
                <div className="text-xs text-[#9BA6B2] mt-0.5">
                  Revise os gabaritos comentados logo abaixo de cada questão.
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHSubmitted(null);
                  setHAnswers({});
                  setHStaffPicked({});
                }}
                className="h-9 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-bold cursor-pointer"
              >
                Refazer Prova
              </button>
            </div>
          )}

          {HARMONY_EXAM_SECTIONS.map((sec) => {
            const items = HARMONY_EXAM_ITEMS.filter((it) => it.sectionId === sec.id);
            const secScore = hSubmitted?.sectionScores[sec.id];
            return (
              <div key={sec.id} className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-[#243040] pb-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#F4F1EA]">{sec.title}</h3>
                    <p className="text-[11px] text-[#9BA6B2]">{sec.description}</p>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#FF8A00]">
                    {secScore ? `${secScore.earned}/${secScore.max}` : `${sec.maxPoints} pts`}
                  </span>
                </div>

                {items.map((q) => (
                  <div key={q.id} className="space-y-2.5 pt-1">
                    <p className="text-xs sm:text-sm font-semibold text-[#F4F1EA]">
                      {q.prompt} <span className="text-[#9BA6B2] font-mono text-[11px]">({q.points} pts)</span>
                    </p>

                    {q.displayStaffNotes && (
                      <StaffSVG notes={q.displayStaffNotes} compact />
                    )}

                    {q.kind === 'choice' && q.options && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {q.options.map((opt) => {
                          const selected = hAnswers[q.id] === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setHAnswers((prev) => ({ ...prev, [q.id]: opt.id }))}
                              className={`min-h-[42px] px-3 py-2 rounded-xl border text-left text-xs font-medium cursor-pointer ${
                                selected
                                  ? 'bg-[#FF8A00]/20 border-[#FF8A00] text-[#F4F1EA] font-bold'
                                  : 'bg-[#10161F] border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {(q.kind === 'staff_pick_note' || q.kind === 'staff_build_chord') && (
                      <div className="space-y-2">
                        <StaffSVG
                          interactive
                          compact
                          notes={(hStaffPicked[q.id] ?? []).map((m) => ({ midi: m, color: '#FF8A00' }))}
                          onStepClick={(_step, naturalMidi) => {
                            audioEngine.playNote(naturalMidi, undefined, 0.9, 0.6);
                            setHStaffPicked((prev) => {
                              const curr = prev[q.id] ?? [];
                              if (q.kind === 'staff_pick_note') {
                                return { ...prev, [q.id]: [naturalMidi] };
                              }
                              const exists = curr.includes(naturalMidi);
                              return {
                                ...prev,
                                [q.id]: exists
                                  ? curr.filter((x) => x !== naturalMidi)
                                  : [...curr, naturalMidi].slice(-4),
                              };
                            });
                          }}
                        />
                        {(hStaffPicked[q.id]?.length ?? 0) > 0 && (
                          <button
                            type="button"
                            onClick={() => setHStaffPicked((prev) => ({ ...prev, [q.id]: [] }))}
                            className="text-[11px] text-[#9BA6B2] underline cursor-pointer"
                          >
                            Limpar notas marcadas
                          </button>
                        )}
                      </div>
                    )}

                    {hSubmitted && (
                      <div className="rounded-lg bg-[#10161F] border border-[#243040] px-3 py-2 text-[11px] text-[#9BA6B2]">
                        <strong className="text-[#34D399]">Gabarito:</strong> {q.explanationPt}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            );
          })}

          <button
            type="button"
            onClick={gradeHarmonyExam}
            className="w-full h-12 rounded-xl bg-[#FF8A00] hover:bg-[#ff9b24] text-[#0B0F14] font-bold text-sm cursor-pointer"
          >
            Corrigir Prova de Harmonia I (0–100)
          </button>
        </div>
      )}

      {/* ========== TAB 3: PROVA DE PERCEPÇÃO I (10,0 pts → 0–100) ========== */}
      {tab === 'ear' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#141B24] border border-[#243040] p-3">
            <div className="text-xs text-[#9BA6B2]">
              100% Web Audio · Peso total: <strong className="text-[#F4F1EA]">10,0 pts (= 100)</strong> · Aprovação ≥ 70
            </div>
            <button
              type="button"
              onClick={() => setDiagnosticMode((v) => !v)}
              className={`h-8 px-3 rounded-lg border text-xs font-bold cursor-pointer ${
                diagnosticMode
                  ? 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0F14]'
                  : 'bg-[#10161F] border-[#243040] text-[#9BA6B2]'
              }`}
            >
              Modo Diagnóstico: {diagnosticMode ? 'Ligado' : 'Desligado'}
            </button>
          </div>

          {eSubmitted && (
            <div
              className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-2 ${
                eSubmitted.passed
                  ? 'bg-[#34D399]/15 border-[#34D399]/45'
                  : 'bg-[#F87171]/15 border-[#F87171]/45'
              }`}
            >
              <div>
                <div className="text-lg font-bold text-[#F4F1EA]">
                  Percepção I: <span className="font-mono">{eSubmitted.score10.toFixed(1)}/10</span> ({eSubmitted.score100}/100){' '}
                  {eSubmitted.passed ? '— APROVADO! 🎉' : '— Meta: ≥ 70'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setESubmitted(null);
                  setEAnswers({});
                  setDictationReplays(0);
                  setDictationGrid(Array(16).fill(false));
                }}
                className="h-9 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-bold cursor-pointer"
              >
                Refazer Prova
              </button>
            </div>
          )}

          {/* Sections 1, 2, 3, 4, 6 helper */}
          {[
            { key: 'st_sw', items: EAR_EXAM_ST_SW_ITEMS },
            { key: 'meter', items: EAR_EXAM_METER_ITEMS },
            { key: 'intervals', items: EAR_EXAM_INTERVAL_ITEMS },
            { key: 'scale_mm', items: EAR_EXAM_SCALE_ITEMS },
            { key: 'chords', items: EAR_EXAM_CHORD_ITEMS },
          ].map(({ key, items }) => {
            const meta = EAR_EXAM_WEIGHTS[key as keyof typeof EAR_EXAM_WEIGHTS];
            const secScore = eSubmitted?.sectionScores[key];
            return (
              <div key={key} className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-[#243040] pb-2">
                  <h3 className="text-sm font-bold text-[#F4F1EA]">{meta.title}</h3>
                  <span className="font-mono text-xs font-bold text-[#FF8A00]">
                    {secScore ? `${secScore.earned.toFixed(1)}/${meta.maxPts.toFixed(1)}` : `${meta.maxPts.toFixed(1)} pts`}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {items.map((it) => {
                    const ans = eAnswers[it.id];
                    const showCheck = eSubmitted || (diagnosticMode && ans);
                    const isRight = ans === it.answerId;
                    return (
                      <div key={it.id} className="rounded-xl bg-[#10161F] border border-[#243040] p-3 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#F4F1EA]">{it.prompt}</span>
                          <button
                            type="button"
                            onClick={() => playEarItem(it)}
                            className="h-8 px-2.5 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Ouvir
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {it.options.map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setEAnswers((p) => ({ ...p, [it.id]: opt.id }))}
                              className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                                ans === opt.id
                                  ? 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0F14]'
                                  : 'bg-[#141B24] border-[#243040] text-[#9BA6B2]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                        {showCheck && (
                          <div className={`text-[11px] flex items-center gap-1 ${isRight ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                            {isRight ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5" />}
                            <span>{isRight ? 'Correto!' : `Correto: ${it.answerLabel}`}</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Section 5: Leitura de Semicolcheia 4 (-0.2 per wrong cell, max 2.5) */}
          <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#243040] pb-2">
              <h3 className="text-sm font-bold text-[#F4F1EA]">
                {EAR_EXAM_WEIGHTS.semi4.title} (-0,2 por célula errada)
              </h3>
              <span className="font-mono text-xs font-bold text-[#FF8A00]">
                {eSubmitted ? `${eSubmitted.sectionScores.semi4.earned.toFixed(1)}/2.5` : '2.5 pts'}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SEMI4_TARGET_CELLS.map((cell) => {
                const ans = semi4Answers[cell.id] ?? [false, false, false, false];
                return (
                  <div key={cell.id} className="rounded-xl bg-[#10161F] border border-[#243040] p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#F4F1EA]">{cell.label} ({cell.hint})</span>
                      <button
                        type="button"
                        onClick={() => audioEngine.playSixteenthCells(cell.pattern, 78, { includeMetronome: true })}
                        className="h-8 px-2.5 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-[11px] font-bold cursor-pointer"
                      >
                        Ouvir
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      {['1', 'e', '&', 'a'].map((lbl, idx) => (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() =>
                            setSemi4Answers((prev) => {
                              const nextArr = [...(prev[cell.id] ?? [false, false, false, false])];
                              nextArr[idx] = !nextArr[idx];
                              return { ...prev, [cell.id]: nextArr };
                            })
                          }
                          className={`h-10 rounded-lg border font-mono text-xs font-bold cursor-pointer ${
                            ans[idx]
                              ? 'bg-[#34D399] border-[#34D399] text-[#0B0F14]'
                              : 'bg-[#141B24] border-[#243040] text-[#64748B]'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 7: 2-Bar Dictation (max 10 replays, 2.0 pts) */}
          <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#243040] pb-2">
              <div>
                <h3 className="text-sm font-bold text-[#F4F1EA]">{EAR_EXAM_WEIGHTS.dictation.title}</h3>
                <p className="text-[11px] text-[#9BA6B2]">Grade de 2 compassos em colcheias (4/4). Máximo 10 reproduções.</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={dictationReplays >= 10}
                  onClick={() => {
                    setDictationReplays((r) => r + 1);
                    audioEngine.playSixteenthCells(DICTATION_ANSWER_2BAR.cells16, 156 * 0.5, { includeMetronome: true, pitchMidi: 62 });
                  }}
                  className="h-9 px-3 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  Ouvir Ditado ({dictationReplays}/10)
                </button>
                {eSubmitted && (
                  <button
                    type="button"
                    onClick={() =>
                      audioEngine.playSixteenthCells(DICTATION_ANSWER_2BAR.cells16, 78, { includeMetronome: true, pitchMidi: 67 })
                    }
                    className="h-9 px-3 rounded-lg bg-[#34D399]/20 border border-[#34D399] text-xs font-bold text-[#6EE7B7] cursor-pointer"
                  >
                    Comparar c/ gabarito
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
              {dictationGrid.map((on, i) => {
                const bar = i < 8 ? 1 : 2;
                const local = i % 8;
                const lbl = local % 2 === 0 ? `${Math.floor(local / 2) + 1}` : 'e';
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() =>
                      setDictationGrid((prev) => {
                        const copy = [...prev];
                        copy[i] = !copy[i];
                        return copy;
                      })
                    }
                    className={`h-11 rounded-lg border font-mono text-xs font-bold cursor-pointer ${
                      on
                        ? 'bg-[#FF8A00] border-[#FF8A00] text-[#0B0F14]'
                        : 'bg-[#10161F] border-[#243040] text-[#64748B]'
                    }`}
                  >
                    C{bar}:{lbl}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={gradeEarExam}
            className="w-full h-12 rounded-xl bg-[#FF8A00] hover:bg-[#ff9b24] text-[#0B0F14] font-bold text-sm cursor-pointer"
          >
            Corrigir Prova de Percepção I (10,0 pts → 0–100)
          </button>
        </div>
      )}

      {/* ========== TAB 4: MINI-BÔNUS FASE 5 (CENTS + TECLADO DE TRÍADES MENORES) ========== */}
      {tab === 'bonus' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-5 space-y-4">
            <h2 className="text-base font-bold text-[#F4F1EA]">
              Mini-Bônus: Afinação Fina (cents)
            </h2>
            <p className="text-xs text-[#9BA6B2]">
              Ouça o Lá 440 Hz de referência seguido da 2ª nota e diga se ela está baixa (bemol), afinada ou alta (sustenida).
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => audioEngine.playDetunedPair(69, centsTarget)}
                className="h-10 px-4 rounded-xl bg-[#FF8A00] text-[#0B0F14] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                Ouvir par A4
              </button>
              <button
                type="button"
                onClick={() => {
                  const choices = [-22, -14, 0, 14, 22];
                  const next = choices[Math.floor(Math.random() * choices.length)];
                  setCentsTarget(next);
                  setCentsMsg(null);
                  audioEngine.playDetunedPair(69, next);
                }}
                className="h-10 px-3 rounded-xl bg-[#1B2431] border border-[#243040] text-xs font-semibold cursor-pointer"
              >
                Sortear outro
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'low', label: 'Mais baixa (♭)' },
                { id: 'ok', label: 'Afinada (0)' },
                { id: 'high', label: 'Mais alta (♯)' },
              ].map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    const truth = centsTarget < -4 ? 'low' : centsTarget > 4 ? 'high' : 'ok';
                    const ok = b.id === truth;
                    setCentsMsg(
                      ok
                        ? `Acertou! Diferença real: ${centsTarget > 0 ? `+${centsTarget}` : centsTarget} cents.`
                        : `Diferença real era ${centsTarget > 0 ? `+${centsTarget}` : centsTarget} cents (${truth === 'low' ? 'baixa' : truth === 'high' ? 'alta' : 'afinada'}).`
                    );
                    onUpdateState((prev) => recordEarAttempt(prev, 'cents', ok));
                  }}
                  className="h-11 rounded-xl bg-[#10161F] border border-[#243040] hover:border-[#FF8A00] text-xs font-bold cursor-pointer"
                >
                  {b.label}
                </button>
              ))}
            </div>
            {centsMsg && <div className="text-xs text-[#34D399] font-medium">{centsMsg}</div>}
          </div>

          {/* Minor Triad Keyboard Visualizer */}
          <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-5 space-y-4">
            <h2 className="text-base font-bold text-[#F4F1EA]">
              Visualizador de Tríades Menores no Teclado
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {PIANO_MINOR_TRIADS.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => {
                    setSelectedPianoTriad(tr);
                    audioEngine.playMelodicSequence(tr.midis, 0.22);
                  }}
                  className={`h-9 px-3 rounded-lg border text-xs font-mono font-bold cursor-pointer ${
                    selectedPianoTriad.id === tr.id
                      ? 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0F14]'
                      : 'bg-[#10161F] border-[#243040] text-[#F4F1EA]'
                  }`}
                >
                  {tr.id}
                </button>
              ))}
            </div>
            <div className="text-xs font-mono text-[#9BA6B2]">{selectedPianoTriad.label}</div>

            {/* Clean CSS SVG-free relative Piano Keys */}
            <div className="relative h-32 w-full rounded-xl overflow-hidden border border-[#243040] flex">
              {pianoWhiteKeys.map((wk) => {
                const active = selectedPianoTriad.midis.includes(wk.midi);
                return (
                  <button
                    key={wk.midi}
                    type="button"
                    onClick={() => audioEngine.playNote(wk.midi, undefined, 1.2, 0.65)}
                    className={`flex-1 border-r border-[#243040] flex items-end justify-center pb-2 text-[11px] font-mono font-bold cursor-pointer ${
                      active ? 'bg-[#38BDF8] text-[#0B0F14]' : 'bg-[#F4F1EA] text-[#0B0F14]'
                    }`}
                  >
                    {wk.name}
                  </button>
                );
              })}
              {pianoBlackKeys.map((bk) => {
                const active = selectedPianoTriad.midis.includes(bk.midi);
                return (
                  <button
                    key={bk.midi}
                    type="button"
                    onClick={() => audioEngine.playNote(bk.midi, undefined, 1.2, 0.65)}
                    style={{ left: `${bk.leftPct}%`, width: '8%' }}
                    className={`absolute top-0 h-20 rounded-b-md border border-[#0B0F14] flex items-end justify-center pb-1.5 text-[9px] font-mono font-bold cursor-pointer ${
                      active ? 'bg-[#FF8A00] text-[#0B0F14]' : 'bg-[#0B0F14] text-[#9BA6B2]'
                    }`}
                  >
                    {bk.name}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
