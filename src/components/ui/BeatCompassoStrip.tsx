import React from 'react';
import { TimeSignature } from '../../types/domain';
import { Volume2, VolumeX } from 'lucide-react';

interface BeatCompassoStripProps {
  timeSignature: TimeSignature;
  isPlaying: boolean;
  isCountIn?: boolean;
  barIndex: number;
  beatInBar: number;
  totalBarsInCycle?: number;
  activeLabel?: string;
  clickEnabled?: boolean;
  onToggleClick?: () => void;
  guideEnabled?: boolean;
  guideLabel?: string;
  onToggleGuide?: () => void;
  className?: string;
}

function getBeatLabels(sig: TimeSignature): string[] {
  if (sig === '2/4') return ['1', '2'];
  if (sig === '3/4') return ['1', '2', '3'];
  if (sig === '6/8') return ['1', '2', '3', '4', '5', '6'];
  return ['1', '2', '3', '4'];
}

export const BeatCompassoStrip: React.FC<BeatCompassoStripProps> = ({
  timeSignature,
  isPlaying,
  isCountIn = false,
  barIndex,
  beatInBar,
  totalBarsInCycle,
  activeLabel,
  clickEnabled,
  onToggleClick,
  guideEnabled,
  guideLabel = 'Violão guia',
  onToggleGuide,
  className = '',
}) => {
  const beats = getBeatLabels(timeSignature);
  const displayBar = totalBarsInCycle ? (barIndex % totalBarsInCycle) + 1 : barIndex + 1;

  return (
    <div
      className={`rounded-xl bg-[#141B24] border border-[#243040] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5 ${className}`}
      data-testid="beat-compasso-strip"
    >
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1" role="status" aria-live="off">
          {beats.map((lbl, idx) => {
            const isNow = isPlaying && beatInBar === idx;
            const isStrong = idx === 0 || (timeSignature === '6/8' && idx === 3);
            return (
              <span
                key={lbl}
                className={`inline-flex items-center justify-center rounded-lg font-mono text-xs font-extrabold transition-colors ${
                  beats.length === 6 ? 'w-7 h-7' : 'w-8 h-8'
                } ${
                  isNow
                    ? isCountIn
                      ? 'bg-[#38BDF8] text-[#0B0F14] border border-[#BAE6FD]'
                      : isStrong
                        ? 'bg-[#FF8A00] text-[#0B0F14] border border-[#FDE68A]'
                        : 'bg-[#34D399] text-[#0B0F14] border border-[#A7F3D0]'
                    : isStrong
                      ? 'bg-[#10161F] text-[#FF8A00] border border-[#FF8A00]/45'
                      : 'bg-[#10161F] text-[#9BA6B2] border border-[#243040]'
                }`}
              >
                {lbl}
              </span>
            );
          })}
        </div>

        <div className="text-[11px] font-mono leading-tight">
          {isPlaying ? (
            isCountIn ? (
              <span className="font-bold text-[#38BDF8]">
                Contagem: {beatInBar + 1}/{beats.length} (prepare a mão)
              </span>
            ) : (
              <span className="font-bold text-[#F4F1EA]">
                Compasso {displayBar}
                {totalBarsInCycle ? `/${totalBarsInCycle}` : ''} · Tempo {beatInBar + 1}/{beats.length}
                {activeLabel ? <span className="text-[#FF8A00]"> · {activeLabel}</span> : null}
              </span>
            )
          ) : (
            <span className="text-[#9BA6B2]">
              Compasso <strong className="text-[#F4F1EA]">{timeSignature}</strong>
              {' '}· Tempo <strong className="text-[#FF8A00]">1 forte</strong>
              {activeLabel ? <span> · {activeLabel}</span> : null}
            </span>
          )}
        </div>
      </div>

      {(onToggleClick || onToggleGuide) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {onToggleClick && (
            <button
              type="button"
              onClick={onToggleClick}
              aria-pressed={Boolean(clickEnabled)}
              className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                clickEnabled
                  ? 'bg-[#FF8A00]/15 border-[#FF8A00]/60 text-[#FDBA74]'
                  : 'bg-[#10161F] border-[#243040] text-[#64748B]'
              }`}
            >
              {clickEnabled ? (
                <Volume2 className="w-3 h-3" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3 h-3" aria-hidden="true" />
              )}
              Clique {clickEnabled ? 'ON' : 'OFF'}
            </button>
          )}
          {onToggleGuide && (
            <button
              type="button"
              onClick={onToggleGuide}
              aria-pressed={Boolean(guideEnabled)}
              className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                guideEnabled
                  ? 'bg-[#34D399]/15 border-[#34D399]/60 text-[#6EE7B7]'
                  : 'bg-[#10161F] border-[#243040] text-[#64748B]'
              }`}
            >
              {guideEnabled ? (
                <Volume2 className="w-3 h-3" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3 h-3" aria-hidden="true" />
              )}
              {guideLabel} {guideEnabled ? 'ON' : 'OFF'}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
