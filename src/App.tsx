import { useCallback, useEffect, useMemo, useState } from 'react';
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
import { buildMissionPlan } from './engine/progressEngine';
import {
  CloudExtensions,
  PROFESSOR_STORAGE_KEY,
  ProfessorState,
  buildDailyPlan,
  loadProfessorState,
  saveProfessorState,
  startExtraRoundPlan,
} from './engine/professorEngine';
import { loadSoloState } from './soloLab/soloDrills';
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
import { ProfessorSessionView } from './components/views/ProfessorSessionView';
import { TrackView } from './components/views/TrackView';
import { LabFretboardView } from './components/views/LabFretboardView';
import { ExamsEarView } from './components/views/ExamsEarView';
import { VaultProgressView } from './components/views/VaultProgressView';
import { SessionRunnerView } from './components/views/SessionRunnerView';
import { TunerModal } from './components/modals/TunerModal';
import { AudioSettingsModal } from './components/modals/AudioSettingsModal';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { SoloLabView } from './soloLab/SoloLabView';

function formatClockBrief(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export default function App() {
  const [state, setState] = useState<StorageState>(() => localStorageAdapter.load());
  const [professorState, setProfessorState] = useState<ProfessorState>(() => loadProfessorState());
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<SessionPlan | null>(null);
  const [professorOpen, setProfessorOpen] = useState(false);
  const [missionSnapshot, setMissionSnapshot] = useState<ActiveMissionSnapshot | null>(() =>
    loadActiveMissionDraft()
  );
  const [returnToMission, setReturnToMission] = useState<boolean>(() =>
    Boolean(loadActiveMissionDraft())
  );
  const [deviceZoomPct, setDeviceZoomPct] = useState<number>(() => loadDeviceZoomPct());
  const [volumeBoostPct, setVolumeBoostPct] = useState<number>(() =>
    audioEngine.getVolumeBoostPct()
  );
  const [cloudExtRevision, setCloudExtRevision] = useState(0);
  const [isTunerOpen, setIsTunerOpen] = useState(false);
  const [isAudioOpen, setIsAudioOpen] = useState(false);
  const [soloLabOpen, setSoloLabOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [badgeToast, setBadgeToast] = useState<AchievementBadge | null>(null);

  const replaceStateFromCloud = useCallback((nextState: StorageState) => {
    setState(nextState);
  }, []);

  const handleExtensionsMerged = useCallback((merged: CloudExtensions) => {
    if (merged.professor) {
      setProfessorState(merged.professor);
    }
    if (typeof merged.audioVolumePct === 'number') {
      setVolumeBoostPct(merged.audioVolumePct);
    }
  }, []);

  const extensionSyncKey = `${professorState.lastPracticedAt}|${professorState.todaySeconds}|${professorState.completedSessions}|${volumeBoostPct}|${cloudExtRevision}`;

  const cloudSync = useCloudSync(state, replaceStateFromCloud, {
    extensionSyncKey,
    onExtensionsMerged: handleExtensionsMerged,
  });

  useEffect(() => {
    localStorageAdapter.save(state);
  }, [state]);

  useEffect(() => {
    saveProfessorState(professorState);
  }, [professorState]);

  useEffect(() => {
    const px = (16 * deviceZoomPct) / 100;
    document.documentElement.style.fontSize = `${px}px`;
  }, [deviceZoomPct]);

  useEffect(() => {
    audioEngine.setMasterVolume(muted ? 0 : state.settings.masterVolume);
    audioEngine.setReverb(state.settings.reverbMode, state.settings.reverbMix);
  }, [muted, state.settings.masterVolume, state.settings.reverbMode, state.settings.reverbMix]);

  const dailyPlan = useMemo(() => {
    const solo = loadSoloState();
    return buildDailyPlan(state, professorState, solo);
  }, [state, professorState, cloudExtRevision]);

  const bumpCloudExtRevision = useCallback(() => {
    setCloudExtRevision((v) => v + 1);
  }, []);

  const handleChangeDeviceZoomPct = useCallback((nextPct: number) => {
    const saved = saveDeviceZoomPct(nextPct);
    setDeviceZoomPct(saved);
  }, []);

  const handleChangeVolumeBoostPct = useCallback((pct: number) => {
    audioEngine.setVolumeBoostPct(pct);
    setVolumeBoostPct(audioEngine.getVolumeBoostPct());
    setCloudExtRevision((v) => v + 1);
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
      setProfessorOpen(false);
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
    try {
      window.localStorage.removeItem(PROFESSOR_STORAGE_KEY);
    } catch {
      // ignore
    }
    clearActiveMissionDraft();
    setState(fresh);
    setProfessorState(loadProfessorState());
    setMissionSnapshot(null);
    setReturnToMission(false);
    setActiveSession(null);
    setProfessorOpen(false);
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
    setProfessorOpen(false);
    setActiveSession(missionSnapshot.plan);
    setReturnToMission(false);
  }, [missionSnapshot]);

  const handleStartProfessor = useCallback(() => {
    audioEngine.unlock();
    audioEngine.stopAll();
    const solo = loadSoloState();
    const ensured = buildDailyPlan(state, professorState, solo);
    if (!professorState.dailyPlan || professorState.dailyPlan.date !== ensured.date) {
      setProfessorState((prev) => ({ ...prev, dailyPlan: ensured }));
    }
    setActiveSession(null);
    setSoloLabOpen(false);
    setProfessorOpen(true);
  }, [state, professorState]);

  const handleStartExtraRound = useCallback(() => {
    audioEngine.unlock();
    audioEngine.stopAll();
    const solo = loadSoloState();
    const nextProf = startExtraRoundPlan(state, professorState, solo);
    setProfessorState(nextProf);
    setActiveSession(null);
    setSoloLabOpen(false);
    setProfessorOpen(true);
  }, [state, professorState]);

  const handleOpenClassicMission = useCallback(() => {
    audioEngine.unlock();
    audioEngine.stopAll();
    clearActiveMissionDraft();
    setMissionSnapshot(null);
    setReturnToMission(false);
    setProfessorOpen(false);
    setActiveSession(buildMissionPlan(state, state.missionMinutes));
  }, [state]);

  return (
    <ErrorBoundary
      onRecoverHome={() => {
        audioEngine.stopAll();
        setSoloLabOpen(false);
        setProfessorOpen(false);
        setActiveSession(null);
        setActiveTab('home');
      }}
      onResetStorage={handleResetAll}
    >
      {soloLabOpen ? (
        <SoloLabView
          onBack={() => setSoloLabOpen(false)}
          onDataChanged={bumpCloudExtRevision}
        />
      ) : professorOpen ? (
        <ProfessorSessionView
          appState={state}
          professorState={professorState}
          plan={dailyPlan}
          onUpdateAppState={handleUpdateState}
          onUpdateProfessorState={setProfessorState}
          onDataChanged={bumpCloudExtRevision}
          onExit={() => {
            audioEngine.stopMetronome();
            setProfessorOpen(false);
            setActiveTab('home');
          }}
          onOpenFreeSoloLab={() => {
            audioEngine.stopAll();
            setProfessorOpen(false);
            setSoloLabOpen(true);
          }}
        />
      ) : (
        <AppShell
          activeTab={activeTab}
          onSelectTab={leaveActiveSessionToTab}
          onOpenSoloLab={() => {
            audioEngine.stopAll();
            setSoloLabOpen(true);
          }}
          onOpenClassicMission={handleOpenClassicMission}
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
          reverbMode={state.settings.reverbMode}
          onToggleReverb={() =>
            handleUpdateSettings({
              reverbMode: state.settings.reverbMode === 'room' ? 'dry' : 'room',
            })
          }
          volumeBoostPct={volumeBoostPct}
          onChangeVolumeBoostPct={handleChangeVolumeBoostPct}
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
              professorState={professorState}
              dailyPlan={dailyPlan}
              onStartProfessor={handleStartProfessor}
              onStartExtraRound={handleStartExtraRound}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenSoloLab={() => {
                audioEngine.stopAll();
                setSoloLabOpen(true);
              }}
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
      )}
    </ErrorBoundary>
  );
}
