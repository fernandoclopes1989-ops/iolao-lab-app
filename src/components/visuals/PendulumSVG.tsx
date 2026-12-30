import React, { useEffect, useState } from 'react';
import { ChordVoicing, RightHandPattern } from '../../types/domain';
import { audioEngine } from '../../engine/audioEngine';
import { FingerpickTabSVG } from './FingerpickTabSVG';

interface PendulumSVGProps {
  pattern: RightHandPattern;
  isPlaying: boolean;
  activeChord?: ChordVoicing | null;
  activeBarIndex?: number | null;
  onBarChange?: (barIndex: number, beatInBar: number) => void;
  hideOnGapBar?: boolean;
}

export const PendulumSVG: React.FC<PendulumSVGProps> = ({
  pattern,
  isPlaying,
  activeChord,
  activeBarIndex = null,
  onBarChange,
  hideOnGapBar = false,
}) => {
  // STRICT RULE: Dedilhado ≠ Batida. NEVER render arrows (↓/↑) for fingerpicking!
  if (pattern.kind === 'fingerpick') {
    return (
      <FingerpickTabSVG
        pattern={pattern}
        activeChord={activeChord}
        isPlaying={isPlaying}
        activeBarIndex={activeBarIndex}
        onBarChange={onBarChange}
      />
    );
  }

  return (
    <StrumPendulumInner
      pattern={pattern}
      isPlaying={isPlaying}
      onBarChange={onBarChange}
      hideOnGapBar={hideOnGapBar}
    />
  );
};

const StrumPendulumInner: React.FC<{
  pattern: RightHandPattern;
  isPlaying: boolean;
  onBarChange?: (barIndex: number, beatInBar: number) => void;
  hideOnGapBar: boolean;
}> = ({ pattern, isPlaying, onBarChange, hideOnGapBar }) => {
  const [activeStep, setActiveStep] = useState<number>(-1);
  const [isGapMuted, setIsGapMuted] = useState(false);

  const onBarChangeRef = React.useRef(onBarChange);
  onBarChangeRef.current = onBarChange;
  const lastBarRef = React.useRef(-1);
  const lastBeatRef = React.useRef(-1);

  useEffect(() => {
    if (!isPlaying) {
      setActiveStep(-1);
      setIsGapMuted(false);
      lastBarRef.current = -1;
      lastBeatRef.current = -1;
      return;
    }

    let rafId = 0;
    const tick = () => {
      const evt = audioEngine.getActiveBeatEvent();
      if (evt) {
        setActiveStep(evt.subdivisionIndex % Math.max(1, pattern.steps.length));
        setIsGapMuted(evt.isMutedByGap);
        if (evt.barIndex !== lastBarRef.current || evt.beatInBar !== lastBeatRef.current) {
          lastBarRef.current = evt.barIndex;
          lastBeatRef.current = evt.beatInBar;
          onBarChangeRef.current?.(evt.barIndex, evt.beatInBar);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPlaying, pattern.steps.length]);

  const count = pattern.steps.length;
  const colW = count <= 4 ? 98 : count <= 6 ? 82 : 68;
  const svgW = Math.max(360, count * colW + 24);
  const svgH = 140;

  const hasSolid = pattern.steps.some((s) => s.action === 'D' || s.action === 'U');
  const hasGhost = pattern.steps.some((s) => s.action === 'ghostD' || s.action === 'ghostU');
  const hasX = pattern.steps.some((s) => s.action === 'X');
  const hasAnt = pattern.steps.some((s) => s.action === 'ant');

  return (
    <div className="w-full rounded-xl bg-[#10161F] border border-[#243040] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
        <span className="font-medium text-[#F4F1EA]">
          Pêndulo Fantasma · {pattern.shortName} ({pattern.timeSignature})
        </span>
        <span className="text-[#9BA6B2]">
          {isGapMuted ? 'Compasso no silêncio (confie no pulso!)' : pattern.zoneHint}
        </span>
      </div>

      {isGapMuted && hideOnGapBar ? (
        <div className="h-[116px] flex items-center justify-center text-sm text-[#9BA6B2] border border-dashed border-[#334155] rounded-lg">
          Gap Click ativo — mantenha o pêndulo no ar!
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className={`w-full h-auto block mx-auto select-none ${
            count <= 4 ? 'max-w-xl' : count <= 6 ? 'max-w-2xl' : 'max-w-3xl'
          }`}
          role="img"
          aria-label={`Padrão rítmico ${pattern.name}`}
        >
          {pattern.steps.map((step, idx) => {
            const x = 12 + idx * colW + colW / 2;
            const isNow = idx === activeStep;
            const isGhost = step.action === 'ghostD' || step.action === 'ghostU';
            const isDown =
              step.action === 'D' || step.action === 'ghostD' || step.action === 'X';
            const isX = step.action === 'X';
            const isAnt = step.action === 'ant';

            const dirText = isX ? '× Abafo' : isDown ? '↓ Baixo' : '↑ Cima';
            const actText = isX ? 'TCHAC' : isGhost ? 'NO AR' : isAnt ? '^ ANTEC.' : 'TOCA';

            const color = isNow
              ? '#FF8A00'
              : isX
                ? '#FBBF24'
                : isAnt
                  ? '#38BDF8'
                  : isGhost
                    ? '#64748B'
                    : '#F4F1EA';

            return (
              <g key={`${step.label}_${idx}`} opacity={isGhost && !isNow ? 0.52 : 1}>
                {/* Active highlight band */}
                <rect
                  x={12 + idx * colW + 4}
                  y={6}
                  width={colW - 8}
                  height={svgH - 12}
                  rx={8}
                  fill={isNow ? '#FF8A00' : 'transparent'}
                  fillOpacity={isNow ? 0.14 : 0}
                  stroke={isNow ? '#FF8A00' : 'transparent'}
                  strokeWidth={1.2}
                />

                {/* Beat label */}
                <text
                  x={x}
                  y={24}
                  textAnchor="middle"
                  fill={step.accent || isNow ? '#F4F1EA' : '#9BA6B2'}
                  fontSize={13}
                  fontWeight={step.accent ? '700' : '600'}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {step.label}
                </text>

                {/* Arrow line */}
                {isX ? (
                  <g stroke={color} strokeWidth={3} strokeLinecap="round">
                    <line x1={x - 10} y1={46} x2={x + 10} y2={74} />
                    <line x1={x + 10} y1={46} x2={x - 10} y2={74} />
                  </g>
                ) : (
                  <g>
                    <line
                      x1={x}
                      y1={40}
                      x2={x}
                      y2={80}
                      stroke={color}
                      strokeWidth={isGhost ? 1.8 : 3}
                      strokeDasharray={isGhost ? '4 4' : undefined}
                      strokeLinecap="round"
                    />
                    {isDown ? (
                      <path
                        d={`M ${x - 8} 70 L ${x} 82 L ${x + 8} 70`}
                        fill="none"
                        stroke={color}
                        strokeWidth={isGhost ? 1.8 : 3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ) : (
                      <path
                        d={`M ${x - 8} 50 L ${x} 38 L ${x + 8} 50`}
                        fill="none"
                        stroke={color}
                        strokeWidth={isGhost ? 1.8 : 3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    )}
                  </g>
                )}

                {/* Explicit written direction */}
                <text
                  x={x}
                  y={104}
                  textAnchor="middle"
                  fill={isNow ? '#FF8A00' : isGhost ? '#94A3B8' : '#E2E8F0'}
                  fontSize={9.5}
                  fontWeight="700"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {dirText}
                </text>

                {/* Explicit action (TOCA / NO AR / TCHAC) */}
                <text
                  x={x}
                  y={120}
                  textAnchor="middle"
                  fill={
                    isX
                      ? '#FBBF24'
                      : isAnt
                        ? '#38BDF8'
                        : isGhost
                          ? '#94A3B8'
                          : '#34D399'
                  }
                  fontSize={9}
                  fontWeight="700"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {actText}
                </text>
              </g>
            );
          })}
        </svg>
      )}

      {/* STRICTLY DYNAMIC LEGEND — shows ONLY symbols actually used in this pattern */}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#9BA6B2]">
        {hasSolid && <span className="text-[#34D399]">Seta sólida = TOCA as cordas</span>}
        {hasGhost && <span>Tracejada = NO AR (movimento fantasma)</span>}
        {hasX && <span className="text-[#FBBF24]">× = TCHAC percussivo (abafa com a palma)</span>}
        {hasAnt && <span className="text-[#38BDF8]">^ = antecipação no contratempo</span>}
      </div>
    </div>
  );
};
