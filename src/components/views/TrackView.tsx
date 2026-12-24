import React, { useEffect, useMemo, useState } from 'react';
import { Star } from 'lucide-react';
import {
  AchievementBadge,
  AppTab,
  DidacticSpeed,
  Lesson6Block,
  LessonTrack,
  StorageState,
} from '../../types/domain';
import { CURRICULUM_LESSONS, getLessonByCode } from '../../data/curriculum';
import { audioEngine } from '../../engine/audioEngine';
import { LessonBodyPanel } from './LessonBodyPanel';

interface TrackViewProps {
  state: StorageState;
  initialLessonId?: string | null;
  onUpdateState: (updater: (prev: StorageState) => StorageState) => void;
  onNavigateTab: (tab: AppTab) => void;
  onNotifyBadge?: (badges: AchievementBadge[]) => void;
}

const PHASE_TITLES: Record<1 | 2 | 3 | 4 | 5, { title: string; subtitle: string }> = {
  1: { title: 'Fase 1 — Base Limpa', subtitle: 'A, D, E, G, C · P-i-m-a em "X" · Balada/POP reta' },
  2: { title: 'Fase 2 — Pestanas & TCHAC', subtitle: 'Xm · bico de pato · C↔F · F#m↔Bm · POP TCHAC' },
  3: { title: 'Fase 3 — Tétrades & Reggae', subtitle: 'X7M↔Xm7(b5) · Vai e Vem · 6/8 cheio · Campo' },
  4: { title: 'Fase 4 — Bossa, Samba & Swing', subtitle: 'Síncopa 4ª semicolcheia · ghost note · tensões' },
  5: { title: 'Fase 5 — Chord Melody & Provas', subtitle: 'Ponte Nível II · afinação fina · Provas I' },
};

export const TrackView: React.FC<TrackViewProps> = ({
  state,
  initialLessonId,
  onUpdateState,
  onNavigateTab,
  onNotifyBadge,
}) => {
  const initialLesson =
    CURRICULUM_LESSONS.find((l) => l.id === initialLessonId) ?? CURRICULUM_LESSONS[0];

  const [selectedPhase, setSelectedPhase] = useState<1 | 2 | 3 | 4 | 5>(initialLesson.phase);
  const [trackFilter, setTrackFilter] = useState<'ALL' | LessonTrack>('ALL');
  const [selectedLessonId, setSelectedLessonId] = useState<string>(initialLesson.id);
  const [speed, setSpeed] = useState<DidacticSpeed>(state.settings.defaultSpeed);

  useEffect(() => {
    if (initialLessonId) {
      const found = getLessonByCode(initialLessonId);
      if (found) {
        setSelectedPhase(found.phase);
        setTrackFilter('ALL');
        setSelectedLessonId(found.id);
      }
    }
  }, [initialLessonId]);

  const phaseAllLessons = useMemo(
    () => CURRICULUM_LESSONS.filter((l) => l.phase === selectedPhase),
    [selectedPhase]
  );

  const phaseLessons = useMemo(
    () => (trackFilter === 'ALL' ? phaseAllLessons : phaseAllLessons.filter((l) => l.track === trackFilter)),
    [phaseAllLessons, trackFilter]
  );

  const lesson: Lesson6Block = useMemo(
    () =>
      CURRICULUM_LESSONS.find((l) => l.id === selectedLessonId) ??
      phaseLessons[0] ??
      phaseAllLessons[0] ??
      CURRICULUM_LESSONS[0],
    [selectedLessonId, phaseLessons, phaseAllLessons]
  );

  const selectLesson = (target: Lesson6Block) => {
    audioEngine.stopMetronome();
    setSelectedPhase(target.phase);
    setSelectedLessonId(target.id);
  };

  return (
    <div className="space-y-4">
      {/* Header + 5 Phase Selector */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F4F1EA]">
            Trilha Integrada (Fases 1–5)
          </h1>
          <p className="text-xs sm:text-sm text-[#9BA6B2]">
            Grade Nível I completa (Aulas 1–37 + Violão págs. 1–76) · Mão esquerda e direita sempre juntas.
          </p>
        </div>

        {/* Didactic Speed Toggle (50% / 75% / 100%) */}
        <div className="flex items-center gap-1 bg-[#141B24] border border-[#243040] rounded-xl p-1 self-start">
          <span className="text-[10px] font-mono text-[#9BA6B2] px-1.5">Velocidade:</span>
          {([0.5, 0.75, 1] as DidacticSpeed[]).map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => setSpeed(sp)}
              className={`h-8 px-2.5 rounded-lg font-mono text-xs font-bold cursor-pointer ${
                speed === sp ? 'bg-[#FF8A00] text-[#0B0F14]' : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
              }`}
            >
              {Math.round(sp * 100)}%
            </button>
          ))}
        </div>
      </div>

      {/* Phase Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {([1, 2, 3, 4, 5] as const).map((p) => {
          const active = selectedPhase === p;
          const ls = CURRICULUM_LESSONS.filter((l) => l.phase === p);
          const doneCount = ls.filter((l) => (state.lessons[l.id]?.stars ?? 0) >= 1).length;
          return (
            <button
              key={p}
              type="button"
              onClick={() => {
                setSelectedPhase(p);
                const first = CURRICULUM_LESSONS.find((l) => l.phase === p);
                if (first) selectLesson(first);
              }}
              className={`rounded-xl border p-2.5 text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#FF8A00]/15 border-[#FF8A00]'
                  : 'bg-[#141B24] border-[#243040] hover:border-[#475569]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-bold ${active ? 'text-[#FF8A00]' : 'text-[#F4F1EA]'}`}>
                  Fase {p}
                </span>
                <span className="text-[10px] font-mono text-[#9BA6B2]">
                  {doneCount}/{ls.length}
                </span>
              </div>
              <div className="text-[10px] text-[#9BA6B2] line-clamp-1 mt-0.5">
                {PHASE_TITLES[p].subtitle}
              </div>
            </button>
          );
        })}
      </div>

      {/* Track Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        {([
          { id: 'ALL', label: `Todas (${phaseAllLessons.length})` },
          { id: 'T', label: `Teoria (T) · ${phaseAllLessons.filter((l) => l.track === 'T').length}` },
          { id: 'V', label: `Violão (V) · ${phaseAllLessons.filter((l) => l.track === 'V').length}` },
          { id: 'P', label: `Percepção (P) · ${phaseAllLessons.filter((l) => l.track === 'P').length}` },
          { id: 'B', label: `Bônus (B) · ${phaseAllLessons.filter((l) => l.track === 'B').length}` },
        ] as const).map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => {
              setTrackFilter(f.id);
              const nextFirst =
                f.id === 'ALL'
                  ? phaseAllLessons[0]
                  : phaseAllLessons.find((l) => l.track === f.id);
              if (nextFirst) selectLesson(nextFirst);
            }}
            className={`h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
              trackFilter === f.id
                ? 'bg-[#FF8A00] border-[#FF8A00] text-[#0B0F14]'
                : 'bg-[#141B24] border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Lesson List Sidebar */}
        <div className="lg:col-span-4 space-y-2">
          <div className="text-xs font-bold text-[#9BA6B2] px-1">
            {PHASE_TITLES[selectedPhase].title}
          </div>
          {phaseLessons.length === 0 ? (
            <div className="rounded-xl bg-[#141B24] border border-dashed border-[#243040] p-3 text-xs text-[#9BA6B2]">
              Nenhuma aula desta trilha nesta fase.
            </div>
          ) : (
            phaseLessons.map((item) => {
              const lp = state.lessons[item.id];
              const active = item.id === lesson.id;
              const badgeColor =
                item.track === 'T'
                  ? 'bg-[#38BDF8]/15 text-[#38BDF8]'
                  : item.track === 'V'
                    ? 'bg-[#FF8A00]/15 text-[#FF8A00]'
                    : item.track === 'P'
                      ? 'bg-[#34D399]/15 text-[#34D399]'
                      : 'bg-[#C084FC]/15 text-[#C084FC]';
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectLesson(item)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1B2431] border-[#FF8A00]'
                      : 'bg-[#141B24] border-[#243040] hover:border-[#475569]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-bold text-[#F4F1EA] leading-snug">
                      <span className={`inline-block font-mono text-[10px] px-1.5 py-0.5 rounded mr-1.5 ${badgeColor}`}>
                        {item.code}
                      </span>
                      {item.title}
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`w-3.5 h-3.5 ${
                            (lp?.stars ?? 0) >= s ? 'text-[#FBBF24] fill-[#FBBF24]' : 'text-[#334155]'
                          }`}
                          aria-hidden="true"
                        />
                      ))}
                    </div>
                  </div>
                  <div className="text-[11px] text-[#9BA6B2] mt-1 font-mono">{item.mqmRef}</div>
                </button>
              );
            })
          )}
        </div>

        {/* Shared 6-Block Lesson Panel */}
        <div className="lg:col-span-8">
          <LessonBodyPanel
            lesson={lesson}
            state={state}
            onUpdateState={onUpdateState}
            speed={speed}
            onSpeedChange={setSpeed}
            onSelectCrossLesson={(target) => {
              setTrackFilter('ALL');
              selectLesson(target);
            }}
            onNavigateToExams={() => onNavigateTab('exams')}
            onNotifyBadge={onNotifyBadge}
            showPhase5ExamShortcut={selectedPhase === 5}
          />
        </div>
      </div>
    </div>
  );
};

