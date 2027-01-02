import React, { useMemo } from 'react';
import { CheckCircle2, Compass, Music2, Play } from 'lucide-react';
import { AppTab, StorageState } from '../../types/domain';
import {
  ProfessorDailyPlan,
  ProfessorState,
  formatMinutesLabel,
  getProfessorPositionLabel,
  readPracticeTime,
} from '../../engine/professorEngine';
import { loadSoloState } from '../../soloLab/soloDrills';

interface HomeViewProps {
  state: StorageState;
  professorState: ProfessorState;
  dailyPlan: ProfessorDailyPlan;
  onStartProfessor: () => void;
  onStartExtraRound: () => void;
  onNavigateTab: (tab: AppTab) => void;
  onOpenSoloLab: () => void;
}

function getTotalPracticedSeconds(professorState: ProfessorState): number {
  const practice = readPracticeTime();
  const solo = loadSoloState();
  const soloTotal = Object.values(solo.progress ?? {}).reduce(
    (acc, p) => acc + (p?.totalSeconds ?? 0),
    0
  );
  return Math.max(practice.totalSeconds + soloTotal, professorState.todaySeconds);
}

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  professorState,
  dailyPlan,
  onStartProfessor,
  onStartExtraRound,
  onNavigateTab,
  onOpenSoloLab,
}) => {
  const position = useMemo(
    () => getProfessorPositionLabel(state, professorState),
    [state, professorState]
  );

  const practicedLabel = useMemo(() => {
    const total = getTotalPracticedSeconds(professorState);
    return formatMinutesLabel(total);
  }, [professorState]);

  const completedCount = dailyPlan.steps.filter((s) => Boolean(s.completedAt)).length;
  const allDone = Boolean(dailyPlan.completedAt) || completedCount === 3;

  const ctaLabel = allDone
    ? 'Treinar rodada extra'
    : completedCount > 0
      ? 'Continuar treino de hoje'
      : 'Começar treino de hoje';

  return (
    <div className="min-h-[calc(100dvh-6rem)] flex flex-col items-center justify-center py-2 sm:py-4">
      <div className="w-full max-w-xl space-y-3 sm:space-y-4">
        {/* 1 discreet progress line */}
        <p
          data-testid="home-progress-line"
          className="text-center font-mono text-xs text-[#9BA6B2] tracking-wide tabular-nums"
        >
          Fase {position.phase} · Passo {position.stepNumber} de {position.totalSteps}
          {practicedLabel ? ` · ${practicedLabel}` : ''}
        </p>

        {/* Single centered main card: Treino de Hoje (~15 min) */}
        <section
          data-testid="home-today-card"
          className="rounded-3xl bg-[#141B24] border border-[#243040] p-4 sm:p-6 shadow-2xl space-y-3.5 sm:space-y-5"
        >
          <div className="space-y-1 text-center sm:text-left">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F1EA]">
              Treino de Hoje{' '}
              <span className="text-[#9BA6B2] font-normal text-lg sm:text-xl">(~15 min)</span>
            </h1>
            {allDone && (
              <p className="text-xs font-semibold text-[#34D399]">
                Sessão de hoje concluída! Bom descanso ou faça uma rodada extra.
              </p>
            )}
          </div>

          {/* 3 clean steps */}
          <ol className="space-y-2">
            {dailyPlan.steps.map((step) => {
              const done = Boolean(step.completedAt);
              const heading =
                step.kind === 'review'
                  ? `1. Revisar (~${step.estimatedMinutes} min)`
                  : step.kind === 'lesson'
                    ? `2. Passo +1 (~${step.estimatedMinutes} min)`
                    : `3. Solar junto (~${step.estimatedMinutes} min)`;
              return (
                <li
                  key={step.id}
                  className={`rounded-2xl border px-3.5 py-2.5 sm:px-4 sm:py-3 flex items-center justify-between gap-3 transition-colors ${
                    done
                      ? 'bg-[#34D399]/8 border-[#34D399]/35'
                      : 'bg-[#0E141C] border-[#243040]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[#9BA6B2]">
                      {heading}
                    </div>
                    <div className="text-sm sm:text-base font-semibold text-[#F4F1EA] truncate mt-0.5">
                      {step.title}
                    </div>
                  </div>
                  {done && (
                    <CheckCircle2
                      className="w-5 h-5 text-[#34D399] shrink-0"
                      aria-label="Concluído"
                    />
                  )}
                </li>
              );
            })}
          </ol>

          {/* Giant CTA */}
          <button
            type="button"
            data-testid="home-start-professor"
            onClick={allDone ? onStartExtraRound : onStartProfessor}
            className="w-full h-14 rounded-2xl bg-[#FF8A00] hover:bg-[#ff9b24] text-[#0B0F14] font-bold text-base inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" aria-hidden="true" />
            <span>{ctaLabel}</span>
          </button>
        </section>

        {/* 2 discreet 1-line links */}
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-semibold text-[#9BA6B2]">
          <button
            type="button"
            data-testid="home-open-solo-lab"
            onClick={onOpenSoloLab}
            className="inline-flex items-center gap-1.5 hover:text-[#FF8A00] transition-colors cursor-pointer py-1"
          >
            <Music2 className="w-3.5 h-3.5 text-[#FF8A00]" aria-hidden="true" />
            <span>Abrir Solo Lab livre</span>
          </button>

          <span className="text-[#2B394E]" aria-hidden="true">
            |
          </span>

          <button
            type="button"
            data-testid="home-explore-all"
            onClick={() => onNavigateTab('track')}
            className="inline-flex items-center gap-1.5 hover:text-[#F4F1EA] transition-colors cursor-pointer py-1"
          >
            <Compass className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
            <span>Explorar tudo</span>
          </button>
        </div>
      </div>
    </div>
  );
};
