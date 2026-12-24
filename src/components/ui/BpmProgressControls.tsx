import React from 'react';
import { BpmEvaluation, BpmProgressEntry } from '../../types/domain';

interface BpmProgressControlsProps {
  entry?: BpmProgressEntry;
  currentBpm: number;
  defaultTargetBpm: number;
  onEvaluate: (evaluation: BpmEvaluation) => void;
  highlightReady?: boolean;
  lastMessage?: string | null;
}

export const BpmProgressControls: React.FC<BpmProgressControlsProps> = ({
  entry,
  currentBpm,
  defaultTargetBpm,
  onEvaluate,
  highlightReady = false,
  lastMessage = null,
}) => {
  const ultimo = entry?.ultimoBpm ?? null;
  const metaHoje = entry?.proximoBpmSugerido ?? currentBpm ?? defaultTargetBpm;
  const melhor = entry?.melhorBpmLimpo ?? null;

  return (
    <div
      className={`rounded-xl border px-3.5 py-3 space-y-2 transition-colors ${
        highlightReady
          ? 'bg-[#141B24] border-[#FF8A00]/60'
          : 'bg-[#10161F] border-[#243040]'
      }`}
      data-testid="bpm-progress-controls"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
        <span className="text-[#9BA6B2]">
          {ultimo !== null ? (
            <>
              Último: <strong className="text-[#F4F1EA]">{ultimo} BPM</strong> · Meta de hoje:{' '}
              <strong className="text-[#FF8A00]">{metaHoje} BPM</strong>
            </>
          ) : (
            <>
              Último: <strong className="text-[#F4F1EA]">—</strong> · Meta de hoje:{' '}
              <strong className="text-[#FF8A00]">{metaHoje} BPM</strong>
            </>
          )}
        </span>
        {melhor !== null && (
          <span className="text-[#34D399]">
            Melhor limpo: <strong>{melhor} BPM</strong>
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onEvaluate('limpo')}
          className="flex-1 min-w-[115px] h-9 px-3 rounded-lg bg-[#34D399]/15 border border-[#34D399]/50 hover:bg-[#34D399]/25 text-xs font-bold text-[#6EE7B7] cursor-pointer"
        >
          Saiu limpo ({currentBpm < 80 ? '+4' : '+2'} BPM)
        </button>
        <button
          type="button"
          onClick={() => onEvaluate('quase')}
          className="flex-1 min-w-[100px] h-9 px-3 rounded-lg bg-[#FBBF24]/15 border border-[#FBBF24]/50 hover:bg-[#FBBF24]/25 text-xs font-bold text-[#FDE68A] cursor-pointer"
        >
          Quase lá (manter)
        </button>
        <button
          type="button"
          onClick={() => onEvaluate('travou')}
          className="flex-1 min-w-[140px] h-9 px-3 rounded-lg bg-[#F87171]/15 border border-[#F87171]/50 hover:bg-[#F87171]/25 text-xs font-bold text-[#FCA5A5] cursor-pointer"
        >
          Travei / rápido demais (−4)
        </button>
      </div>

      {lastMessage && (
        <p className="text-[11px] font-medium text-[#34D399]">{lastMessage}</p>
      )}
    </div>
  );
};
