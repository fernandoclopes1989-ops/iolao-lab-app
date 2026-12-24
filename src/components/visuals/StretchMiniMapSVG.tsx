import React from 'react';

interface StretchMiniMapSVGProps {
  startFret: number; // e.g., 7 -> 7–9, 5 -> 5–8, 3 -> 3–6, 1 -> 1–4
  fretCount?: 3 | 4;
  regionLabel?: string;
}

/** Visual mini-map of the adaptive stretch ladder for Warmup Block 1. */
export const StretchMiniMapSVG: React.FC<StretchMiniMapSVGProps> = ({
  startFret,
  fretCount = 4,
  regionLabel,
}) => {
  const safeStart = Math.max(1, Math.min(9, startFret));
  const count = fretCount;
  const frets = Array.from({ length: count }, (_, i) => safeStart + i);
  const fingerLabels = count === 3 ? [1, 2, 3] : [1, 2, 3, 4];
  const displayLabel = regionLabel ?? `${safeStart}–${safeStart + count - 1}`;
  const svgW = 360;
  const svgH = 92;
  const padX = 48;
  const gridW = svgW - padX - 20;
  const colW = gridW / count;

  return (
    <div className="rounded-xl bg-[#10161F] border border-[#243040] p-3">
      <div className="flex items-center justify-between gap-2 mb-1.5 text-xs">
        <span className="font-bold text-[#F4F1EA]">
          Escada de Abertura · Casas {displayLabel}
        </span>
        <span className="font-mono text-[11px] text-[#FF8A00]">
          {count === 3 ? '3 dedos (conforto)' : '1 dedo por casa (1–4)'}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full max-w-md h-auto block select-none"
        role="img"
        aria-label={`Mapa de abertura nas casas ${displayLabel}`}
      >
        {/* Neck backdrop */}
        <rect x={padX} y={14} width={gridW} height={48} rx={6} fill="#141B24" stroke="#334155" strokeWidth={1.2} />
        {/* Fret bars */}
        {Array.from({ length: count - 1 }, (_, i) => i + 1).map((i) => (
          <line
            key={i}
            x1={padX + i * colW}
            y1={14}
            x2={padX + i * colW}
            y2={62}
            stroke="#475569"
            strokeWidth={1.5}
          />
        ))}
        {/* Single focus string line (3ª G) */}
        <line x1={padX} y1={38} x2={padX + gridW} y2={38} stroke="#64748B" strokeWidth={2.4} />
        <text
          x={padX - 10}
          y={42}
          textAnchor="end"
          fill="#9BA6B2"
          fontSize={11}
          fontFamily="IBM Plex Mono, monospace"
        >
          3ª G
        </text>
        {/* Fingers on consecutive frets */}
        {frets.map((fret, idx) => {
          const cx = padX + idx * colW + colW / 2;
          return (
            <g key={fret}>
              <circle
                cx={cx}
                cy={38}
                r={12}
                fill={idx === 0 ? '#FF8A00' : '#38BDF8'}
                stroke="#0B0F14"
                strokeWidth={1.6}
              />
              <text
                x={cx}
                y={42}
                textAnchor="middle"
                fill="#0B0F14"
                fontSize={11}
                fontWeight="800"
                fontFamily="IBM Plex Mono, monospace"
              >
                {fingerLabels[idx]}
              </text>
              <text
                x={cx}
                y={80}
                textAnchor="middle"
                fill="#9BA6B2"
                fontSize={10}
                fontFamily="IBM Plex Mono, monospace"
              >
                Casa {fret}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
