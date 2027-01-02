import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  ChevronDown,
  Cloud,
  CloudOff,
  Compass,
  Ear,
  Gauge,
  Home,
  Minus,
  Music2,
  Play,
  Plus,
  RefreshCw,
  Settings2,
  Volume2,
  VolumeX,
  ZoomIn,
} from 'lucide-react';
import { AppTab, ReverbMode } from '../../types/domain';
import { CloudSyncStatus } from '../../engine/supabaseSync';
import { ZOOM_PRESETS } from '../../engine/storage';

interface AppShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenSoloLab?: () => void;
  onOpenClassicMission?: () => void;
  onOpenTuner: () => void;
  onOpenAudioSettings: () => void;
  onOpenCloudSync?: () => void;
  cloudStatus?: CloudSyncStatus;
  cloudStatusMessage?: string;
  reverbMode: ReverbMode;
  onToggleReverb?: () => void;
  volumeBoostPct?: number;
  onChangeVolumeBoostPct?: (pct: number) => void;
  muted: boolean;
  onToggleMute: () => void;
  deviceZoomPct?: number;
  onChangeDeviceZoomPct?: (pct: number) => void;
  children: React.ReactNode;
}

const VOLUME_PRESETS = [70, 100, 130, 160] as const;

const EXPLORE_ITEMS: Array<{
  id: Extract<AppTab, 'track' | 'lab' | 'exams' | 'vault'>;
  label: string;
  description: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'track', label: 'Trilha', description: '51 lições em ordem progressiva', icon: BookOpen },
  { id: 'lab', label: 'Lab & Braço', description: 'Acordes, escalas e campo harmônico', icon: Compass },
  { id: 'exams', label: 'Ouvido & Provas', description: 'Percepção auditiva e avaliações', icon: Ear },
  { id: 'vault', label: 'Cofre', description: 'Backup, nuvem e histórico', icon: Award },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  onOpenSoloLab,
  onOpenClassicMission,
  onOpenTuner,
  onOpenAudioSettings,
  onOpenCloudSync,
  cloudStatus = 'local_only',
  cloudStatusMessage = 'Modo local (sem nuvem configurada)',
  reverbMode,
  onToggleReverb,
  volumeBoostPct = 100,
  onChangeVolumeBoostPct,
  muted,
  onToggleMute,
  deviceZoomPct = 100,
  onChangeDeviceZoomPct,
  children,
}) => {
  const [exploreOpen, setExploreOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const exploreWrapRef = useRef<HTMLDivElement | null>(null);
  const settingsWrapRef = useRef<HTMLDivElement | null>(null);

  const isExploreActive =
    activeTab === 'track' || activeTab === 'lab' || activeTab === 'exams' || activeTab === 'vault';
  const activeExploreItem = EXPLORE_ITEMS.find((item) => item.id === activeTab);

  useEffect(() => {
    if (!exploreOpen && !settingsOpen) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (exploreOpen && exploreWrapRef.current && !exploreWrapRef.current.contains(target)) {
        setExploreOpen(false);
      }
      if (settingsOpen && settingsWrapRef.current && !settingsWrapRef.current.contains(target)) {
        setSettingsOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExploreOpen(false);
        setSettingsOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [exploreOpen, settingsOpen]);

  return (
    <div className="min-h-screen bg-[#0B0F14] text-[#F4F1EA] flex flex-col">
      {/* Clean 1-line sticky header */}
      <header className="sticky top-0 z-40 h-14 bg-[#0B0F14]/95 backdrop-blur border-b border-[#243040] pt-safe">
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-5 flex items-center justify-between gap-2">
          {/* Left: Brand */}
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-2 shrink-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8A00] rounded-lg px-1 py-1 cursor-pointer"
          >
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#FF8A00] text-[#0B0F14] font-bold text-sm font-mono">
              V1
            </span>
            <span className="hidden sm:inline text-sm font-bold tracking-tight text-[#F4F1EA] whitespace-nowrap">
              Violão Lab
            </span>
          </button>

          {/* Center: Hoje | Solo Lab | Explorar ▾ */}
          <nav
            aria-label="Navegação principal"
            className="hidden sm:flex items-center gap-1 shrink-0"
          >
            <button
              type="button"
              onClick={() => onSelectTab('home')}
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'home'
                  ? 'bg-[#1B2431] text-[#FF8A00] border border-[#FF8A00]/45'
                  : 'text-[#9BA6B2] hover:text-[#F4F1EA] hover:bg-[#141B24] border border-transparent'
              }`}
            >
              <Home className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hoje</span>
            </button>

            <button
              type="button"
              data-testid="header-solo-lab"
              onClick={() => onOpenSoloLab?.()}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer text-[#CBD5E1] hover:text-[#FF8A00] hover:bg-[#141B24] border border-transparent"
            >
              <Music2 className="w-3.5 h-3.5 text-[#FF8A00]" aria-hidden="true" />
              <span>Solo Lab</span>
            </button>

            <div className="relative" ref={exploreWrapRef}>
              <button
                type="button"
                data-testid="header-explore-button"
                aria-expanded={exploreOpen}
                onClick={() => {
                  setSettingsOpen(false);
                  setExploreOpen((o) => !o);
                }}
                className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isExploreActive || exploreOpen
                    ? 'bg-[#1B2431] text-[#FF8A00] border border-[#FF8A00]/45'
                    : 'text-[#9BA6B2] hover:text-[#F4F1EA] hover:bg-[#141B24] border border-transparent'
                }`}
              >
                <span>{activeExploreItem ? activeExploreItem.label : 'Explorar'}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${exploreOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {exploreOpen && (
                <div
                  data-testid="header-explore-popover"
                  className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-64 rounded-2xl bg-[#141B24] border border-[#243040] p-2 shadow-2xl z-50 space-y-1"
                >
                  {EXPLORE_ITEMS.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setExploreOpen(false);
                          onSelectTab(item.id);
                        }}
                        className={`w-full flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1B2431] border border-[#FF8A00]/45 text-[#FF8A00]'
                            : 'hover:bg-[#1B2431] border border-transparent text-[#F4F1EA]'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 mt-0.5 ${active ? 'text-[#FF8A00]' : 'text-[#9BA6B2]'}`}
                          aria-hidden="true"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold">{item.label}</div>
                          <div className="text-[11px] text-[#9BA6B2] leading-tight mt-0.5">
                            {item.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}

                  {onOpenClassicMission && (
                    <div className="pt-1 mt-1 border-t border-[#243040]">
                      <button
                        type="button"
                        data-testid="header-classic-mission"
                        onClick={() => {
                          setExploreOpen(false);
                          onOpenClassicMission();
                        }}
                        className="w-full flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-left hover:bg-[#1B2431] border border-transparent text-[#CBD5E1] transition-colors cursor-pointer"
                      >
                        <Play className="w-4 h-4 shrink-0 mt-0.5 text-[#9BA6B2]" aria-hidden="true" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold">Missão Clássica</div>
                          <div className="text-[11px] text-[#9BA6B2] leading-tight mt-0.5">
                            Sessão antiga de 5 blocos
                          </div>
                        </div>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </nav>

          {/* Right: Cloud, Mute, Ajustes */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCloudSync ?? (() => onSelectTab('vault'))}
              data-testid="header-cloud-status"
              title={cloudStatusMessage}
              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                cloudStatus === 'synced'
                  ? 'bg-[#34D399]/10 border-[#34D399]/40 text-[#6EE7B7]'
                  : cloudStatus === 'conflict'
                    ? 'bg-[#FBBF24]/15 border-[#FBBF24]/50 text-[#FDE68A]'
                    : cloudStatus === 'error'
                      ? 'bg-[#F87171]/15 border-[#F87171]/45 text-[#FCA5A5]'
                      : cloudStatus === 'syncing'
                        ? 'bg-[#38BDF8]/15 border-[#38BDF8]/45 text-[#BAE6FD]'
                        : cloudStatus === 'logged_out'
                          ? 'bg-[#141B24] border-[#38BDF8]/35 text-[#BAE6FD] hover:border-[#38BDF8]'
                          : 'bg-[#141B24] border-[#243040] text-[#9BA6B2] hover:border-[#FF8A00] hover:text-[#F4F1EA]'
              }`}
              aria-label={`Status da nuvem: ${cloudStatusMessage}`}
            >
              {cloudStatus === 'local_only' ? (
                <CloudOff className="w-4 h-4" aria-hidden="true" />
              ) : cloudStatus === 'syncing' ? (
                <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : cloudStatus === 'conflict' ? (
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Cloud className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#141B24] border border-[#243040] hover:border-[#FF8A00] text-[#9BA6B2] hover:text-[#F4F1EA] transition-colors cursor-pointer"
              aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
              title={muted ? 'Ativar áudio' : 'Silenciar áudio'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-[#F87171]" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <div className="relative" ref={settingsWrapRef}>
              <button
                type="button"
                data-testid="header-settings-button"
                aria-expanded={settingsOpen}
                onClick={() => {
                  setExploreOpen(false);
                  setSettingsOpen((o) => !o);
                }}
                className={`inline-flex items-center gap-1.5 h-9 px-2.5 sm:px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  settingsOpen
                    ? 'bg-[#1B2431] border-[#FF8A00]/60 text-[#FF8A00]'
                    : 'bg-[#141B24] border-[#243040] hover:border-[#FF8A00] text-[#F4F1EA]'
                }`}
              >
                <Settings2 className="w-4 h-4 text-[#FF8A00]" aria-hidden="true" />
                <span>Ajustes</span>
              </button>

              {settingsOpen && (
                <div
                  data-testid="header-settings-popover"
                  className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-72 max-w-[calc(100vw-24px)] rounded-2xl bg-[#141B24] border border-[#243040] p-3.5 shadow-2xl space-y-3 z-50"
                >
                  {/* Tactile volume */}
                  {onChangeVolumeBoostPct && (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#F4F1EA]">
                          <Volume2 className="w-3.5 h-3.5 text-[#FF8A00]" aria-hidden="true" />
                          Volume
                        </span>
                        <span className="font-mono text-[11px] font-bold text-[#FF8A00] tabular-nums">
                          {volumeBoostPct}%
                        </span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        {VOLUME_PRESETS.map((vol) => (
                          <button
                            key={vol}
                            type="button"
                            data-testid={`header-volume-${vol}`}
                            onClick={() => onChangeVolumeBoostPct(vol)}
                            className={`h-8 rounded-lg font-mono text-[11px] font-bold border cursor-pointer ${
                              volumeBoostPct === vol
                                ? 'bg-[#FF8A00] border-[#FF8A00] text-[#0B0F14]'
                                : 'bg-[#10161F] border-[#243040] text-[#CBD5E1] hover:border-[#3A4B63]'
                            }`}
                          >
                            {vol}%
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick tools: Sala/Seco & Afinar */}
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#243040]">
                    <button
                      type="button"
                      onClick={() => {
                        if (onToggleReverb) {
                          onToggleReverb();
                        } else {
                          setSettingsOpen(false);
                          onOpenAudioSettings();
                        }
                      }}
                      className="h-10 px-2.5 rounded-xl bg-[#10161F] border border-[#243040] hover:border-[#FF8A00] text-xs font-semibold text-[#F4F1EA] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                      <span>{reverbMode === 'room' ? 'Sala' : 'Seco'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsOpen(false);
                        onOpenTuner();
                      }}
                      className="h-10 px-2.5 rounded-xl bg-[#10161F] border border-[#243040] hover:border-[#FF8A00] text-xs font-semibold text-[#F4F1EA] flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Gauge className="w-3.5 h-3.5 text-[#FF8A00]" aria-hidden="true" />
                      <span>Afinar</span>
                    </button>
                  </div>

                  {/* Tactile Zoom Controls (local-only) */}
                  {onChangeDeviceZoomPct && (
                    <div className="pt-2 border-t border-[#243040] space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[#F4F1EA]">
                          <ZoomIn className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                          Zoom da Tela
                        </span>
                        <span className="text-[10px] font-mono text-[#9BA6B2]">Só neste aparelho</span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onChangeDeviceZoomPct(deviceZoomPct - 5)}
                          disabled={deviceZoomPct <= 85}
                          className="h-9 w-9 rounded-lg bg-[#10161F] border border-[#243040] hover:border-[#FF8A00] inline-flex items-center justify-center text-[#F4F1EA] disabled:opacity-35 cursor-pointer"
                          aria-label="Diminuir zoom da tela"
                        >
                          <Minus className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <span className="font-mono text-sm font-bold text-[#FF8A00] tabular-nums">
                          {deviceZoomPct}%
                        </span>
                        <button
                          type="button"
                          onClick={() => onChangeDeviceZoomPct(deviceZoomPct + 5)}
                          disabled={deviceZoomPct >= 150}
                          className="h-9 w-9 rounded-lg bg-[#10161F] border border-[#243040] hover:border-[#FF8A00] inline-flex items-center justify-center text-[#F4F1EA] disabled:opacity-35 cursor-pointer"
                          aria-label="Aumentar zoom da tela"
                        >
                          <Plus className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {ZOOM_PRESETS.map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => onChangeDeviceZoomPct(p)}
                            className={`flex-1 min-w-[44px] h-8 rounded-lg font-mono text-[11px] font-bold border cursor-pointer ${
                              deviceZoomPct === p
                                ? 'bg-[#FF8A00] border-[#FF8A00] text-[#0B0F14]'
                                : 'bg-[#10161F] border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA]'
                            }`}
                          >
                            {p}%
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setSettingsOpen(false);
                      onOpenAudioSettings();
                    }}
                    className="w-full h-9 rounded-xl bg-transparent hover:bg-[#10161F] text-[11px] font-semibold text-[#9BA6B2] hover:text-[#F4F1EA] cursor-pointer"
                  >
                    Mais ajustes de áudio…
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-5 pt-4 sm:pt-5 pb-20 sm:pb-8">
        {children}
      </main>

      {/* Narrow Portrait Mobile Bottom Navigation (<640px) */}
      <nav
        aria-label="Navegação inferior"
        className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0F14]/95 backdrop-blur border-t border-[#243040] pb-safe"
      >
        <div className="grid grid-cols-5 h-15 px-1">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold cursor-pointer ${
              activeTab === 'home' ? 'text-[#FF8A00]' : 'text-[#9BA6B2]'
            }`}
          >
            <Home className="w-5 h-5" aria-hidden="true" />
            <span>Hoje</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenSoloLab?.()}
            className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-bold text-[#FF8A00] cursor-pointer"
          >
            <Music2 className="w-5 h-5" aria-hidden="true" />
            <span>Solo</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('track')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold cursor-pointer ${
              activeTab === 'track' ? 'text-[#FF8A00]' : 'text-[#9BA6B2]'
            }`}
          >
            <BookOpen className="w-5 h-5" aria-hidden="true" />
            <span>Trilha</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('exams')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold cursor-pointer ${
              activeTab === 'exams' ? 'text-[#FF8A00]' : 'text-[#9BA6B2]'
            }`}
          >
            <Ear className="w-5 h-5" aria-hidden="true" />
            <span>Ouvido</span>
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('vault')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold cursor-pointer ${
              activeTab === 'vault' ? 'text-[#FF8A00]' : 'text-[#9BA6B2]'
            }`}
          >
            <Award className="w-5 h-5" aria-hidden="true" />
            <span>Cofre</span>
          </button>
        </div>
      </nav>
    </div>
  );
};
