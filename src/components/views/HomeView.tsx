import React, { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Clock,
  Compass,
  Ear,
  Flame,
  Play,
  Shield,
  Sparkles,
} from 'lucide-react';
import { AppTab, SessionPlan, StorageState } from '../../types/domain';
import {
  buildMissionPlan,
  getDueSrsQueue,
  getLessonTrackBreakdown,
  getTrafficLightSummary,
  getXpLevelInfo,
} from '../../engine/progressEngine';
import { CURRICULUM_LESSONS } from '../../data/curriculum';

interface HomeViewProps {
  state: StorageState;
  onSelectMissionMinutes: (minutes: 15 | 25 | 40) => void;
  onStartMission: (plan: SessionPlan) => void;
  onOpenLesson: (lessonId: string) => void;
  onNavigateTab: (tab: AppTab) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  onSelectMissionMinutes,
  onStartMission,
  onOpenLesson,
  onNavigateTab,
}) => {
  const minutes = state.missionMinutes;
  const mission = useMemo(() => buildMissionPlan(state, minutes), [state, minutes]);
  const dueQueue = useMemo(() => getDueSrsQueue(state), [state]);
  const levelInfo = useMemo(() => getXpLevelInfo(state.xp), [state.xp]);
  const traffic = useMemo(() => getTrafficLightSummary(state), [state]);

  const completedLessons = Object.values(state.lessons).filter((l) => l.stars >= 1).length;
  const totalLessons = CURRICULUM_LESSONS.length;
  const trackBreak = useMemo(() => getLessonTrackBreakdown(state), [state]);

  return (
    <div className="space-y-4">
      {/* Top Greeting + XP / Level / Streak strip */}
      <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#FF8A00]">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Missão do Dia · Nível I Offline-First
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F4F1EA]">
            Seu treino guiado de violão e harmonia
          </h1>
          <p className="text-xs sm:text-sm text-[#9BA6B2]">
            <strong className="text-[#F4F1EA] font-mono">{completedLessons}/{totalLessons}</strong> aulas concluídas ·{' '}
            {dueQueue.length === 0
              ? 'Nenhuma revisão espaçada pendente hoje.'
              : dueQueue.length === 1
                ? '1 revisão espaçada vencida hoje.'
                : `${dueQueue.length} revisões espaçadas vencidas hoje.`}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px] font-mono">
            {([
              { key: 'T', label: 'Teoria', color: 'text-[#38BDF8] border-[#38BDF8]/30 bg-[#38BDF8]/10' },
              { key: 'V', label: 'Violão', color: 'text-[#FF8A00] border-[#FF8A00]/30 bg-[#FF8A00]/10' },
              { key: 'P', label: 'Percepção', color: 'text-[#34D399] border-[#34D399]/30 bg-[#34D399]/10' },
              { key: 'B', label: 'Bônus', color: 'text-[#C084FC] border-[#C084FC]/30 bg-[#C084FC]/10' },
            ] as const).map((t) => (
              <span key={t.key} className={`px-2 py-0.5 rounded-md border ${t.color}`}>
                {t.label} ({t.key}): {trackBreak[t.key].done}/{trackBreak[t.key].total}
              </span>
            ))}
          </div>
        </div>

        {/* XP & Streak Compact Readout */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="rounded-xl bg-[#10161F] border border-[#243040] px-3.5 py-2.5 min-w-[140px]">
            <div className="flex items-center justify-between text-[11px] text-[#9BA6B2]">
              <span className="font-semibold text-[#F4F1EA]">Nível {levelInfo.level}</span>
              <span className="font-mono tabular-nums">{levelInfo.currentXp} XP</span>
            </div>
            <div className="text-[10px] text-[#FF8A00] font-medium truncate">{levelInfo.title}</div>
            <div className="h-1.5 rounded-full bg-[#243040] mt-1.5 overflow-hidden">
              <div
                className="h-full bg-[#FF8A00] transition-all"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#10161F] border border-[#243040] px-3 py-2.5 text-center">
            <div className="flex items-center justify-center gap-1 font-mono text-base font-bold text-[#F4F1EA] tabular-nums">
              <Flame className="w-4 h-4 text-[#FF8A00]" aria-hidden="true" />
              {state.streak.current}d
            </div>
            <div className="flex items-center justify-center gap-1 text-[10px] text-[#38BDF8] mt-0.5">
              <Shield className="w-3 h-3" aria-hidden="true" />
              {state.streak.weeklyShieldAvailable ? '1 escudo' : 'usado'}
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Balanced Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left: 5-Block Missão do Dia */}
        <section className="lg:col-span-7 rounded-2xl bg-[#141B24] border border-[#243040] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#FF8A00]" aria-hidden="true" />
                <h2 className="text-base font-bold text-[#F4F1EA]">Escolha seu tempo hoje</h2>
              </div>

              {/* 15 / 25 / 40 min Preset Buttons */}
              <div className="flex items-center gap-1.5 bg-[#10161F] border border-[#243040] rounded-xl p-1">
                {([15, 25, 40] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onSelectMissionMinutes(m)}
                    className={`h-9 px-3 rounded-lg font-mono text-xs font-bold transition-colors cursor-pointer ${
                      minutes === m
                        ? 'bg-[#FF8A00] text-[#0B0F14]'
                        : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {m} min
                  </button>
                ))}
              </div>
            </div>

            {/* 5 Exact Mission Blocks */}
            <div className="space-y-2">
              {mission.blocks.map((block) => (
                <div
                  key={block.id}
                  onClick={() => {
                    if (block.kind === 'lesson' && block.lessonId) onOpenLesson(block.lessonId);
                    else if (block.kind === 'ear') onNavigateTab('exams');
                    else if (block.kind === 'vault') onNavigateTab('vault');
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (block.kind === 'lesson' && block.lessonId) onOpenLesson(block.lessonId);
                      else if (block.kind === 'ear') onNavigateTab('exams');
                      else if (block.kind === 'vault') onNavigateTab('vault');
                    }
                  }}
                  className="rounded-xl bg-[#10161F] border border-[#243040] hover:border-[#FF8A00]/60 px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-[#1B2431] font-mono text-[11px] font-bold text-[#FF8A00] shrink-0 mt-0.5">
                      {block.order}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-[#F4F1EA] truncate">
                        {block.title}
                      </div>
                      <div className="text-[11px] text-[#9BA6B2] truncate">{block.description}</div>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-xs font-semibold text-[#9BA6B2] tabular-nums">
                    {Math.round(block.durationSec / 60)} min
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onStartMission(mission)}
              className="flex-1 min-w-[180px] h-12 rounded-xl bg-[#FF8A00] hover:bg-[#ff9b24] text-[#0B0F14] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" aria-hidden="true" />
              Iniciar Missão ({minutes} min)
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('lab')}
              className="h-12 px-4 rounded-xl bg-[#1B2431] border border-[#243040] hover:border-[#FF8A00] text-[#F4F1EA] font-semibold text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Compass className="w-4 h-4 text-[#FF8A00]" aria-hidden="true" />
              Abrir Lab
            </button>
          </div>
        </section>

        {/* Right: Quick Access Status Grid */}
        <section className="lg:col-span-5 flex flex-col gap-3">
          {/* Semáforo Compacto */}
          <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#F4F1EA]">Semáforo & Cofre</h2>
              <button
                type="button"
                onClick={() => onNavigateTab('vault')}
                className="text-xs font-semibold text-[#FF8A00] inline-flex items-center gap-1 cursor-pointer"
              >
                Ver Cofre <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-[#F87171]/10 border border-[#F87171]/30 py-2.5">
                <div className="font-mono text-xl font-bold text-[#F87171] tabular-nums">{traffic.red}</div>
                <div className="text-[11px] text-[#9BA6B2]">Vermelho</div>
              </div>
              <div className="rounded-xl bg-[#FBBF24]/10 border border-[#FBBF24]/30 py-2.5">
                <div className="font-mono text-xl font-bold text-[#FBBF24] tabular-nums">{traffic.yellow}</div>
                <div className="text-[11px] text-[#9BA6B2]">Amarelo</div>
              </div>
              <div className="rounded-xl bg-[#34D399]/10 border border-[#34D399]/30 py-2.5">
                <div className="font-mono text-xl font-bold text-[#34D399] tabular-nums">{traffic.green}</div>
                <div className="text-[11px] text-[#9BA6B2]">Verde</div>
              </div>
            </div>
            <p className="text-[11px] text-[#9BA6B2] leading-snug">
              {traffic.red + traffic.yellow + traffic.green === 0
                ? 'Cofre zerado — marque "Travando" nas aulas ou restaure o perfil inicial no Cofre.'
                : 'Base inicial para quem já chegou às pestanas — você pode zerar no Cofre quando quiser.'}
            </p>
          </div>

          {/* Provas Oficiais Card */}
          <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 flex-1 flex flex-col justify-between gap-3">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-[#F4F1EA]">Provas Oficiais Nível I</h2>
                <span className="text-[11px] font-mono text-[#9BA6B2]">Meta ≥ 70</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-[#10161F] border border-[#243040] p-3">
                  <div className="text-[11px] text-[#9BA6B2]">Harmonia I</div>
                  <div className="font-mono text-lg font-bold text-[#F4F1EA] tabular-nums mt-0.5">
                    {state.quizScores.harmony1Best100 ?? '—'}
                    <span className="text-xs text-[#9BA6B2]">/100</span>
                  </div>
                </div>
                <div className="rounded-xl bg-[#10161F] border border-[#243040] p-3">
                  <div className="text-[11px] text-[#9BA6B2]">Percepção I</div>
                  <div className="font-mono text-lg font-bold text-[#F4F1EA] tabular-nums mt-0.5">
                    {state.quizScores.ear1Best100 ?? '—'}
                    <span className="text-xs text-[#9BA6B2]">/100</span>
                  </div>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('exams')}
              className="w-full h-10 rounded-xl bg-[#1B2431] border border-[#243040] hover:border-[#38BDF8] text-xs font-semibold text-[#F4F1EA] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Ear className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
              Abrir Ouvido & Provas
            </button>
          </div>

          {/* Direct Shortcuts */}
          <div className="grid grid-cols-2 gap-2 mt-auto">
            <button
              type="button"
              onClick={() => onNavigateTab('track')}
              className="rounded-xl bg-[#141B24] border border-[#243040] hover:border-[#FF8A00] p-3 text-left cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-[#FF8A00]" aria-hidden="true" />
              <div className="text-xs font-bold text-[#F4F1EA] mt-1.5">Trilha 1–5</div>
              <div className="text-[10px] text-[#9BA6B2]">{completedLessons}/{totalLessons} aulas</div>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('vault')}
              className="rounded-xl bg-[#141B24] border border-[#243040] hover:border-[#34D399] p-3 text-left cursor-pointer"
            >
              <Award className="w-4 h-4 text-[#34D399]" aria-hidden="true" />
              <div className="text-xs font-bold text-[#F4F1EA] mt-1.5">Conquistas</div>
              <div className="text-[10px] text-[#9BA6B2]">
                {Object.keys(state.unlockedAchievements).length}/8 selos
              </div>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
