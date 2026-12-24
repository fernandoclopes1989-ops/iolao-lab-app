import React, { useEffect, useState } from 'react';
import { Maximize2 } from 'lucide-react';
import { ChordVoicing, RightHandPattern } from '../../types/domain';
import { getFingerpickBeatLabels } from '../../data/quickGuides';
import { audioEngine } from '../../engine/audioEngine';
import { DiagramZoomModal } from '../modals/DiagramZoomModal';

interface FingerpickTabSVGProps {
  pattern: RightHandPattern;
  activeChord?: ChordVoicing | null;
  isPlaying: boolean;
  activeBarIndex?: number | null;
  onBarChange?: (barIndex: number, beatInBar: number) => void;
  hideZoomButton?: boolean;
}

const STRING_LABELS = ['e', 'B', 'G', 'D', 'A', 'E'] as const; // top (1ª) -> bottom (6ª)

/** Determines the bass row index (0=1ª e .. 5=6ª E) for thumb (P) based on active chord. */
function getBassRowIndex(chord?: ChordVoicing | null): number {
  if (!chord) return 5; // 6ª E default
  const firstSounding = chord.frets.findIndex((f) => f >= 0);
  if (firstSounding === 0) return 5; // 6ª corda
  if (firstSounding === 1) return 4; // 5ª corda
  if (firstSounding === 2) return 3; // 4ª corda
  return 5;
}

/**
 * 6-string horizontal fingerpicking tablature (P, i, m, a) synced to the metronome.
 * NEVER displays strumming arrows (↓/↑) — strictly dedicated to fingerpicking!
 */
export const FingerpickTabSVG: React.FC<FingerpickTabSVGProps> = ({
  pattern,
  activeChord,
  isPlaying,
  activeBarIndex = null,
  onBarChange,
  hideZoomButton = false,
}) => {
  const sequence = pattern.pickSequence ?? ['P', 'i', 'm', 'a'];
  const [activeCol, setActiveCol] = useState<number>(-1);
  const [zoomOpen, setZoomOpen] = useState(false);
  const onBarChangeRef = React.useRef(onBarChange);
  onBarChangeRef.current = onBarChange;
  const lastBarRef = React.useRef(-1);
  const lastBeatRef = React.useRef(-1);

  useEffect(() => {
    if (!isPlaying) {
      setActiveCol(-1);
      lastBarRef.current = -1;
      lastBeatRef.current = -1;
      return;
    }
    let rafId = 0;
    const tick = () => {
      const evt = audioEngine.getActiveBeatEvent();
      if (evt) {
        setActiveCol(evt.subdivisionIndex % Math.max(1, sequence.length));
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
  }, [isPlaying, sequence.length]);

  const bassRow = getBassRowIndex(activeChord);
  const bassStringNum = bassRow + 1; // 4, 5 or 6

  const colCount = sequence.length;
  const beatLabels = getFingerpickBeatLabels(colCount, pattern.timeSignature);
  const leftPad = 56;
  const rightPad = 24;
  const colW = colCount <= 4 ? 92 : colCount <= 6 ? 76 : 62;
  const svgW = Math.max(400, leftPad + rightPad + colCount * colW);
  const topPad = 36;
  const rowH = 26;
  const gridH = rowH * 5;
  const svgH = topPad + gridH + 46;

  const getRowsForSymbol = (sym: 'P' | 'i' | 'm' | 'a' | 'Pi' | 'ghost'): Array<{ row: number; label: string; color: string; dashed?: boolean }> => {
    if (sym === 'P') return [{ row: bassRow, label: 'P', color: '#FF8A00' }];
    if (sym === 'i') return [{ row: 2, label: 'i', color: '#38BDF8' }];
    if (sym === 'm') return [{ row: 1, label: 'm', color: '#34D399' }];
    if (sym === 'a') return [{ row: 0, label: 'a', color: '#C084FC' }];
    if (sym === 'Pi') {
      return [
        { row: bassRow, label: 'P', color: '#FF8A00' },
        { row: 2, label: 'i', color: '#38BDF8' },
      ];
    }
    return [{ row: 2, label: '(·)', color: '#64748B', dashed: true }];
  };

  return (
    <div className="w-full rounded-xl bg-[#10161F] border border-[#243040] p-3" data-testid="fingerpick-tab">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs">
        <span className="font-semibold text-[#F4F1EA]">
          Tablatura de Dedilhado · {pattern.shortName} ({pattern.timeSignature})
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[#FF8A00] font-mono text-[11px] font-semibold">
            {activeChord
              ? activeBarIndex !== null
                ? `Compasso ${(activeBarIndex % 2) + 1} (${activeChord.symbol}): P na ${bassStringNum}ª corda`
                : `Baixo (P) em ${activeChord.symbol}: ${bassStringNum}ª corda`
              : 'P nos bordões · i-m-a nas primas'}
          </span>
          {!hideZoomButton && (
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              data-testid="fingerpick-ampliar"
              className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-[#141B24] border border-[#243040] hover:border-[#38BDF8] text-[11px] font-semibold text-[#38BDF8] cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" aria-hidden="true" />
              Ampliar
            </button>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full h-auto block select-none"
        role="img"
        aria-label={`Tablatura de dedilhado ${pattern.name} sem setas de batida`}
      >
        {/* Active column highlight */}
        {sequence.map((_, ci) => {
          const x = leftPad + ci * colW;
          const isNow = ci === activeCol;
          return (
            <rect
              key={`bg_${ci}`}
              x={x + 4}
              y={topPad - 20}
              width={colW - 8}
              height={gridH + 54}
              rx={8}
              fill={isNow ? '#FF8A00' : 'transparent'}
              fillOpacity={isNow ? 0.14 : 0}
              stroke={isNow ? '#FF8A00' : 'transparent'}
              strokeWidth={1.4}
            />
          );
        })}

        {/* 6 Horizontal Guitar Strings (e, B, G, D, A, E) */}
        {STRING_LABELS.map((lbl, row) => {
          const y = topPad + row * rowH;
          const isBass = row === bassRow;
          return (
            <g key={`str_${lbl}_${row}`}>
              <text
                x={leftPad - 12}
                y={y + 4}
                textAnchor="end"
                fill={isBass ? '#FF8A00' : '#9BA6B2'}
                fontSize={12}
                fontWeight={isBass ? '700' : '500'}
                fontFamily="IBM Plex Mono, monospace"
              >
                {row + 1}ª {lbl}
              </text>
              <line
                x1={leftPad}
                y1={y}
                x2={svgW - rightPad}
                y2={y}
                stroke={isBass ? '#FF8A00' : '#475569'}
                strokeOpacity={isBass ? 0.55 : 0.85}
                strokeWidth={1 + row * 0.25}
              />
            </g>
          );
        })}

        {/* Pluck Dots per Column */}
        {sequence.map((sym, ci) => {
          const cx = leftPad + ci * colW + colW / 2;
          const isNow = ci === activeCol;
          const dots = getRowsForSymbol(sym);

          return (
            <g key={`col_${sym}_${ci}`}>
              {/* Beat label top (Tempos: 1, e, 2, e... or 1, 2, 3, 4) */}
              <text
                x={cx}
                y={topPad - 12}
                textAnchor="middle"
                fill={isNow ? '#FF8A00' : '#CBD5E1'}
                fontSize={11}
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
              >
                {beatLabels[ci] ?? ci + 1}
              </text>

              {/* Connect P+i simultaneously */}
              {dots.length === 2 && (
                <line
                  x1={cx}
                  y1={topPad + dots[0].row * rowH}
                  x2={cx}
                  y2={topPad + dots[1].row * rowH}
                  stroke="#FF8A00"
                  strokeWidth={2}
                  strokeDasharray="3 2"
                />
              )}

              {dots.map((d, di) => {
                const cy = topPad + d.row * rowH;
                return (
                  <g key={di}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={isNow ? 11.5 : 10}
                      fill={d.dashed ? '#10161F' : d.color}
                      stroke={d.dashed ? '#64748B' : '#0B0F14'}
                      strokeDasharray={d.dashed ? '3 2' : undefined}
                      strokeWidth={1.8}
                    />
                    <text
                      x={cx}
                      y={cy + 3.8}
                      textAnchor="middle"
                      fill={d.dashed ? '#9BA6B2' : '#0B0F14'}
                      fontSize={d.dashed ? 9 : 11}
                      fontWeight="800"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {d.label}
                    </text>
                  </g>
                );
              })}

              {/* Finger + direction label bottom (P ↓ / i ↑ / m ↑ / a ↑) */}
              <text
                x={cx}
                y={topPad + gridH + 25}
                textAnchor="middle"
                fill={isNow ? '#FF8A00' : '#E2E8F0'}
                fontSize={10.5}
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
              >
                {sym === 'Pi'
                  ? 'P↓+i↑'
                  : sym === 'P'
                    ? 'P ↓'
                    : sym === 'ghost'
                      ? 'pausa'
                      : `${sym} ↑`}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#9BA6B2]">
        <span className="text-[#FF8A00] font-semibold">● P ↓ = Polegar desce (baixo {bassStringNum}ª)</span>
        <span className="text-[#38BDF8]">● i ↑ = Indicador puxa (3ª G)</span>
        <span className="text-[#34D399]">● m ↑ = Médio puxa (2ª B)</span>
        <span className="text-[#C084FC]">● a ↑ = Anelar puxa (1ª e)</span>
        {sequence.includes('ghost') && <span>(·) = pausa sem tocar</span>}
      </div>

      {!hideZoomButton && (
        <DiagramZoomModal
          isOpen={zoomOpen}
          onClose={() => setZoomOpen(false)}
          title={`Tablatura Ampliada · ${pattern.name}`}
          subtitle="Polegar P nos bordões e i-m-a nas cordas primas"
          renderContent={() => (
            <FingerpickTabSVG
              pattern={pattern}
              activeChord={activeChord}
              isPlaying={isPlaying}
              activeBarIndex={activeBarIndex}
              hideZoomButton
            />
          )}
        />
      )}
    </div>
  );
};
