import { useCallback, useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import {
  AchievementBadge,
  ActiveMissionSnapshot,
  AppTab,
  SessionPlan,
  StorageState,
  UserSettings,
} from './types/domain';
import { audioEngine } from './engine/audioEngine';
import {
  clearActiveMissionDraft,
  loadActiveMissionDraft,
  loadDeviceZoomPct,
  localStorageAdapter,
  saveActiveMissionDraft,
  saveDeviceZoomPct,
} from './engine/storage';
import { useCloudSync } from './engine/useCloudSync';
import { AppShell } from './components/layout/AppShell';
import { HomeView } from './components/views/HomeView';
import { TrackView } from './components/views/TrackView';
import { LabFretboardView } from './components/views/LabFretboardView';
import { ExamsEarView } from './components/views/ExamsEarView';
import { VaultProgressView } from './components/views/VaultProgressView';
import { SessionRunnerView } from './components/views/SessionRunnerView';
import { TunerModal } from './components/modals/TunerModal';
import { AudioSettingsModal } from './components/modals/AudioSettingsModal';
import { ErrorBoundary } from './components/ui/ErrorBoundary';

function formatClockBrief(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function App() {
  const [state, setState] = useState<StorageState>(() => localStorageAdapter.load());
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<SessionPlan | null>(null);
  const [missionSnapshot, setMissionSnapshot] = useState<ActiveMissionSnapshot | null>(() =>
    loadActiveMissionDraft()
  );
  const [returnToMission, setReturnToMission] = useState<boolean>(() =>
    Boolean(loadActiveMissionDraft())
  );
  const [deviceZoomPct, setDeviceZoomPct] = useState<number>(() => loadDeviceZoomPct());
  const [isTunerOpen, setIsTunerOpen] = useState(false);
  const [isAudioOpen, setIsAudioOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [badgeToast, setBadgeToast] = useState<AchievementBadge | null>(null);

  const replaceStateFromCloud = useCallback((nextState: StorageState) => {
    setState(nextState);
  }, []);

  const cloudSync = useCloudSync(state, replaceStateFromCloud);

  useEffect(() => {
    localStorageAdapter.save(state);
  }, [state]);

  useEffect(() => {
    const px = (16 * deviceZoomPct) / 100;
    document.documentElement.style.fontSize = `${px}px`;
  }, [deviceZoomPct]);

  useEffect(() => {
    audioEngine.setMasterVolume(muted ? 0 : state.settings.masterVolume);
    audioEngine.setReverb(state.settings.reverbMode, state.settings.reverbMix);
  }, [muted, state.settings.masterVolume, state.settings.reverbMode, state.settings.reverbMix]);

  const handleChangeDeviceZoomPct = useCallback((nextPct: number) => {
    const saved = saveDeviceZoomPct(nextPct);
    setDeviceZoomPct(saved);
  }, []);

  const handleUpdateState = useCallback((updater: (prev: StorageState) => StorageState) => {
    setState((prev) => updater(prev));
  }, []);

  const handleUpdateSettings = useCallback((partial: Partial<UserSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...partial },
    }));
  }, []);

  const handleNotifyBadge = useCallback((badges: AchievementBadge[]) => {
    if (badges.length === 0) return;
    setBadgeToast(badges[0]);
    window.setTimeout(() => setBadgeToast(null), 4200);
  }, []);

  const handleSaveMissionSnapshot = useCallback((snap: ActiveMissionSnapshot) => {
    saveActiveMissionDraft(snap);
    setMissionSnapshot(snap);
  }, []);

  const handleClearMissionDraft = useCallback(() => {
    clearActiveMissionDraft();
    setMissionSnapshot(null);
    setReturnToMission(false);
  }, []);

  const leaveActiveSessionToTab = useCallback(
    (tab: AppTab) => {
      audioEngine.stopMetronome();
      if (activeSession) {
        setReturnToMission(true);
        setActiveSession(null);
      }
      setActiveTab(tab);
    },
    [activeSession]
  );

  const handleResetAll = useCallback(() => {
    audioEngine.stopAll();
    const fresh = localStorageAdapter.reset();
    clearActiveMissionDraft();
    setState(fresh);
    setMissionSnapshot(null);
    setReturnToMission(false);
    setActiveSession(null);
    setActiveTab('home');
  }, []);

  const handleOpenLesson = useCallback(
    (lessonId: string) => {
      setSelectedLessonId(lessonId);
      leaveActiveSessionToTab('track');
    },
    [leaveActiveSessionToTab]
  );

  const handleResumeMission = useCallback(() => {
    if (!missionSnapshot) return;
    audioEngine.unlock();
    setActiveSession(missionSnapshot.plan);
    setReturnToMission(false);
  }, [missionSnapshot]);

  return (
    <ErrorBoundary
      onRecoverHome={() => {
        audioEngine.stopAll();
        setActiveSession(null);
        setActiveTab('home');
      }}
      onResetStorage={handleResetAll}
    >
    <AppShell
      activeTab={activeTab}
      onSelectTab={leaveActiveSessionToTab}
      onOpenTuner={() => setIsTunerOpen(true)}
      onOpenAudioSettings={() => setIsAudioOpen(true)}
      onOpenCloudSync={() => {
        leaveActiveSessionToTab('vault');
        window.setTimeout(() => {
          document.getElementById('cloud-sync-panel')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 60);
      }}
      cloudStatus={cloudSync.status}
      cloudStatusMessage={cloudSync.statusMessage}
      xp={state.xp}
      streakCurrent={state.streak.current}
      shieldAvailable={state.streak.weeklyShieldAvailable}
      reverbMode={state.settings.reverbMode}
      muted={muted}
      onToggleMute={() => setMuted((m) => !m)}
      deviceZoomPct={deviceZoomPct}
      onChangeDeviceZoomPct={handleChangeDeviceZoomPct}
    >
      {badgeToast && (
        <div className="fixed top-16 right-4 z-50 rounded-2xl bg-[#141B24] border border-[#FBBF24] px-4 py-3 shadow-lg flex items-center gap-3 max-w-xs">
          <Award className="w-6 h-6 text-[#FBBF24] shrink-0" aria-hidden="true" />
          <div>
            <div className="text-[11px] font-mono text-[#FBBF24]">CONQUISTA DESBLOQUEADA!</div>
            <div className="text-xs font-bold text-[#F4F1EA]">{badgeToast.title}</div>
            <div className="text-[10px] text-[#9BA6B2]">+{badgeToast.xpBonus} XP</div>
          </div>
        </div>
      )}

      {!activeSession && returnToMission && missionSnapshot && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#FF8A00]/12 border border-[#FF8A00]/55 px-3.5 py-2.5">
          <button
            type="button"
            data-testid="return-to-mission-banner"
            onClick={handleResumeMission}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl bg-[#FF8A00] hover:bg-[#ff9b24] text-[#0B0F14] font-bold text-xs sm:text-sm cursor-pointer"
          >
            <span>← Voltar para a Missão (Bloco {missionSnapshot.blocoAtual + 1})</span>
          </button>
          <div className="flex items-center gap-3 text-xs text-[#F4F1EA]">
            <span className="font-mono text-[11px] text-[#FDBA74] tabular-nums">
              {missionSnapshot.plan.blocks[missionSnapshot.blocoAtual]?.title} ·{' '}
              {formatClockBrief(missionSnapshot.tempoRestante)} · Degrau {missionSnapshot.degrauAtual}
            </span>
            <button
              type="button"
              onClick={handleClearMissionDraft}
              className="text-[11px] text-[#9BA6B2] hover:text-[#F4F1EA] underline cursor-pointer"
            >
              Descartar
            </button>
          </div>
        </div>
      )}

      {activeSession ? (
        <SessionRunnerView
          plan={activeSession}
          state={state}
          initialSnapshot={
            missionSnapshot && missionSnapshot.plan.id === activeSession.id
              ? missionSnapshot
              : null
          }
          onSaveSnapshot={handleSaveMissionSnapshot}
          onMissionComplete={handleClearMissionDraft}
          onUpdateState={handleUpdateState}
          onClose={() => {
            audioEngine.stopMetronome();
            handleClearMissionDraft();
            setActiveSession(null);
          }}
          onJumpToEar={() => leaveActiveSessionToTab('exams')}
          onJumpToExplore={() => leaveActiveSessionToTab('lab')}
          onOpenLesson={handleOpenLesson}
        />
      ) : activeTab === 'home' ? (
        <HomeView
          state={state}
          onSelectMissionMinutes={(minutes) =>
            handleUpdateState((prev) => ({ ...prev, missionMinutes: minutes }))
          }
          onStartMission={(plan) => {
            audioEngine.unlock();
            clearActiveMissionDraft();
            setMissionSnapshot(null);
            setReturnToMission(false);
            setActiveSession(plan);
          }}
          onOpenLesson={handleOpenLesson}
          onNavigateTab={(tab) => setActiveTab(tab)}
        />
      ) : activeTab === 'track' ? (
        <TrackView
          state={state}
          initialLessonId={selectedLessonId}
          onUpdateState={handleUpdateState}
          onNavigateTab={(tab) => setActiveTab(tab)}
          onNotifyBadge={handleNotifyBadge}
        />
      ) : activeTab === 'lab' ? (
        <LabFretboardView state={state} onUpdateState={handleUpdateState} />
      ) : activeTab === 'exams' ? (
        <ExamsEarView
          state={state}
          onUpdateState={handleUpdateState}
          onNotifyBadge={handleNotifyBadge}
        />
      ) : (
        <VaultProgressView
          state={state}
          onUpdateState={handleUpdateState}
          onResetAll={handleResetAll}
          onOpenLesson={handleOpenLesson}
          cloudSync={cloudSync}
        />
      )}

      <TunerModal isOpen={isTunerOpen} onClose={() => setIsTunerOpen(false)} />
      <AudioSettingsModal
        isOpen={isAudioOpen}
        onClose={() => setIsAudioOpen(false)}
        settings={state.settings}
        onChange={handleUpdateSettings}
        deviceZoomPct={deviceZoomPct}
        onChangeDeviceZoomPct={handleChangeDeviceZoomPct}
      />
    </AppShell>
    </ErrorBoundary>
  );
}
