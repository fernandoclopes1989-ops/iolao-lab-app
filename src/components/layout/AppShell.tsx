import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  Cloud,
  CloudOff,
  Compass,
  Ear,
  Flame,
  Gauge,
  Home,
  Minus,
  Plus,
  RefreshCw,
  Shield,
  Volume2,
  VolumeX,
  ZoomIn,
} from 'lucide-react';
import { AppTab, ReverbMode } from '../../types/domain';
import { CloudSyncStatus } from '../../engine/supabaseSync';
import { getXpLevelInfo } from '../../engine/progressEngine';
import { ZOOM_PRESETS } from '../../engine/storage';

interface AppShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenTuner: () => void;
  onOpenAudioSettings: () => void;
  onOpenCloudSync?: () => void;
  cloudStatus?: CloudSyncStatus;
  cloudStatusMessage?: string;
  xp: number;
  streakCurrent: number;
  shieldAvailable: boolean;
  reverbMode: ReverbMode;
  muted: boolean;
  onToggleMute: () => void;
  deviceZoomPct?: number;
  onChangeDeviceZoomPct?: (pct: number) => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  shortLabel: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'home', label: 'Hoje', shortLabel: 'Hoje', icon: Home },
  { id: 'track', label: 'Trilha', shortLabel: 'Trilha', icon: BookOpen },
  { id: 'lab', label: 'Lab & Braço', shortLabel: 'Braço', icon: Compass },
  { id: 'exams', label: 'Ouvido & Provas', shortLabel: 'Provas', icon: Ear },
  { id: 'vault', label: 'Cofre & Progresso', shortLabel: 'Cofre', icon: Award },
];

export const AppShell: React.FC<AppShellProps> = ({
  activeTab,
  onSelectTab,
  onOpenTuner,
  onOpenAudioSettings,
  onOpenCloudSync,
  cloudStatus = 'local_only',
  cloudStatusMessage = 'Modo local (sem nuvem configurada)',
  xp,
  streakCurrent,
  shieldAvailable,
  reverbMode,
  muted,
  onToggleMute,
  deviceZoomPct = 100,
  onChangeDeviceZoomPct,
  children,
}) => {
  const levelInfo = getXpLevelInfo(xp);
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const zoomWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!zoomMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (zoomWrapRef.current && !zoomWrapRef.current.contains(e.target as Node)) {
        setZoomMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [zoomMenuOpen]);

  return (
    <div className="min-h-screen bg-[#0B0F14] text-[#F4F1EA] flex flex-col">
      {/* Compact Sticky Header (52px) */}
      <header className="sticky top-0 z-40 h-14 bg-[#0B0F14]/95 backdrop-blur border-b border-[#243040] pt-safe">
        <div className="max-w-7xl mx-auto h-full px-3 sm:px-5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-2 shrink-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF8A00] rounded-lg px-1 py-1 cursor-pointer"
          >
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#FF8A00] text-[#0B0F14] font-bold text-sm font-mono">
              V1
            </span>
            <div className="hidden lg:block leading-tight">
              <div className="text-sm font-bold tracking-tight text-[#F4F1EA]">
                Violão Lab
              </div>
              <div className="text-[10px] text-[#9BA6B2] font-mono">
                Nível {levelInfo.level} · {levelInfo.currentXp} XP
              </div>
            </div>
          </button>

          {/* Desktop / Landscape Mobile 5 Lean Navigation Tabs */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-1"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`inline-flex items-center gap-1.5 h-9 px-2.5 lg:px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#1B2431] text-[#FF8A00] border border-[#FF8A00]/45'
                      : 'text-[#9BA6B2] hover:text-[#F4F1EA] hover:bg-[#141B24]'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span className="lg:hidden">{item.shortLabel}</span>
                  <span className="hidden lg:inline">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Compact Action Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCloudSync ?? (() => onSelectTab('vault'))}
              data-testid="header-cloud-status"
              title={cloudStatusMessage}
              className={`inline-flex items-center gap-1.5 h-9 px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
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
                <CloudOff className="w-3.5 h-3.5" aria-hidden="true" />
              ) : cloudStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : cloudStatus === 'conflict' ? (
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden lg:inline">
                {cloudStatus === 'local_only'
                  ? 'Local'
                  : cloudStatus === 'logged_out'
                    ? 'Nuvem'
                    : cloudStatus === 'syncing'
                      ? 'Sincr.'
                      : cloudStatus === 'synced'
                        ? 'Nuvem OK'
                        : cloudStatus === 'conflict'
                          ? 'Conflito'
                          : 'Erro Nuvem'}
              </span>
            </button>

            <span
              className="hidden lg:inline-flex items-center gap-1 h-8 px-2 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-mono text-[#F4F1EA]"
              title="Sequência diária com 1 escudo semanal"
            >
              <Flame className="w-3.5 h-3.5 text-[#FF8A00]" aria-hidden="true" />
              <span className="tabular-nums">{streakCurrent}d</span>
              {shieldAvailable && (
                <Shield className="w-3 h-3 text-[#38BDF8] ml-0.5" aria-hidden="true" />
              )}
            </span>

            {onChangeDeviceZoomPct && (
              <div className="relative" ref={zoomWrapRef}>
                <button
                  type="button"
                  onClick={() => setZoomMenuOpen((o) => !o)}
                  data-testid="header-zoom-button"
                  aria-expanded={zoomMenuOpen}
                  aria-label={`Zoom da tela: ${deviceZoomPct}%`}
                  title="Ajustar zoom da tela neste aparelho"
                  className={`inline-flex items-center gap-1 h-9 px-2 rounded-lg border text-xs font-mono font-semibold transition-colors cursor-pointer ${
                    deviceZoomPct !== 100
                      ? 'bg-[#38BDF8]/15 border-[#38BDF8]/50 text-[#BAE6FD]'
                      : 'bg-[#141B24] border-[#243040] hover:border-[#FF8A00] text-[#F4F1EA]'
                  }`}
                >
                  <ZoomIn className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                  <span className="tabular-nums">{deviceZoomPct}%</span>
                </button>

                {zoomMenuOpen && (
                  <div
                    className="absolute right-0 mt-2 w-64 rounded-2xl bg-[#141B24] border border-[#243040] p-3.5 shadow-2xl space-y-2.5 z-50"
                    data-testid="header-zoom-popover"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#F4F1EA]">Zoom da Tela</span>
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
              </div>
            )}

            <button
              type="button"
              onClick={onOpenAudioSettings}
              className="inline-flex items-center gap-1 h-9 px-2 lg:px-2.5 rounded-lg bg-[#141B24] border border-[#243040] hover:border-[#FF8A00] text-xs font-medium text-[#F4F1EA] transition-colors cursor-pointer"
              title="Ajustar volume, reverb e zoom (botões táteis)"
              aria-label={`Sala e Áudio (${reverbMode === 'room' ? 'Sala' : 'Seco'})`}
            >
              <span className="hidden lg:inline">{reverbMode === 'room' ? 'Sala' : 'Seco'}</span>
              <span className="lg:hidden text-[11px] font-mono">{reverbMode === 'room' ? 'SALA' : 'SECO'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#141B24] border border-[#243040] hover:border-[#FF8A00] text-[#9BA6B2] hover:text-[#F4F1EA] transition-colors cursor-pointer"
              aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
            >
              {muted ? (
                <VolumeX className="w-4 h-4 text-[#F87171]" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenTuner}
              className="inline-flex items-center gap-1.5 h-9 px-2 lg:px-3 rounded-lg bg-[#141B24] border border-[#243040] hover:border-[#FF8A00] text-xs font-medium text-[#F4F1EA] transition-colors whitespace-nowrap cursor-pointer"
              aria-label="Abrir afinador de referência"
            >
              <Gauge className="w-4 h-4 text-[#FF8A00]" aria-hidden="true" />
              <span className="hidden lg:inline">Afinar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-5 pt-4 pb-24 md:pb-10 overflow-x-auto">
        {children}
      </main>

      {/* Mobile Bottom Navigation Bar (5 thumb targets >= 44px) */}
      <nav
        aria-label="Navegação inferior"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0B0F14]/95 backdrop-blur border-t border-[#243040] pb-safe"
      >
        <div className="grid grid-cols-5 h-15 px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[10px] font-semibold transition-colors cursor-pointer ${
                  active ? 'text-[#FF8A00]' : 'text-[#9BA6B2]'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
