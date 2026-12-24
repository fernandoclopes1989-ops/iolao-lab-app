import { useCallback, useEffect, useState } from 'react';
import { Award } from 'lucide-react';
import { AchievementBadge, AppTab, SessionPlan, StorageState, UserSettings } from './types/domain';
import { audioEngine } from './engine/audioEngine';
import { localStorageAdapter } from './engine/storage';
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

export default function App() {
  const [state, setState] = useState<StorageState>(() => localStorageAdapter.load());
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [activeSession, setActiveSession] = useState<SessionPlan | null>(null);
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
    audioEngine.setMasterVolume(muted ? 0 : state.settings.masterVolume);
    audioEngine.setReverb(state.settings.reverbMode, state.settings.reverbMix);
  }, [muted, state.settings.masterVolume, state.settings.reverbMode, state.settings.reverbMix]);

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

  const handleResetAll = useCallback(() => {
    audioEngine.stopAll();
    const fresh = localStorageAdapter.reset();
    setState(fresh);
    setActiveSession(null);
    setActiveTab('home');
  }, []);

  const handleOpenLesson = useCallback((lessonId: string) => {
    setSelectedLessonId(lessonId);
    setActiveSession(null);
    setActiveTab('track');
  }, []);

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
      onSelectTab={(tab) => {
        audioEngine.stopMetronome();
        setActiveSession(null);
        setActiveTab(tab);
      }}
      onOpenTuner={() => setIsTunerOpen(true)}
      onOpenAudioSettings={() => setIsAudioOpen(true)}
      onOpenCloudSync={() => {
        audioEngine.stopMetronome();
        setActiveSession(null);
        setActiveTab('vault');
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

      {activeSession ? (
        <SessionRunnerView
          plan={activeSession}
          state={state}
          onUpdateState={handleUpdateState}
          onClose={() => {
            audioEngine.stopMetronome();
            setActiveSession(null);
          }}
          onJumpToEar={() => {
            audioEngine.stopMetronome();
            setActiveSession(null);
            setActiveTab('exams');
          }}
          onJumpToExplore={() => {
            audioEngine.stopMetronome();
            setActiveSession(null);
            setActiveTab('lab');
          }}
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
      />
    </AppShell>
    </ErrorBoundary>
  );
}
