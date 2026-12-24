import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react';
import { IntervalRole } from '../../types/domain';
import { OPEN_STRING_SHORT, ROLE_COLORS, fretToMidi, pitchClassToNoteName } from '../../data/musicTheory';
import { DiagramZoomModal } from '../modals/DiagramZoomModal';

export interface FretHighlight {
  stringIndex: number; // 0 (s6) .. 5 (s1)
  fret: number;
  label?: string;
  role?: IntervalRole;
  outlineOnly?: boolean;
  pulse?: boolean;
}

interface FretboardSVGProps {
  highlights?: FretHighlight[];
  onFretClick?: (stringIndex: number, fret: number, midi: number) => void;
  showNoteNames?: boolean;
  naturalOnly?: boolean;
  preferFlats?: boolean;
  initialStartFret?: number;
  showLegend?: boolean;
  maxFret?: number;
  highlightGBBoundary?: boolean;
  hideZoomButton?: boolean;
}

export const FretboardSVG: React.FC<FretboardSVGProps> = ({
  highlights = [],
  onFretClick,
  showNoteNames = false,
  naturalOnly = false,
  preferFlats = false,
  initialStartFret = 0,
  showLegend = true,
  maxFret = 12,
  highlightGBBoundary = false,
  hideZoomButton = false,
}) => {
  const [isNarrow, setIsNarrow] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [windowStart, setWindowStart] = useState(initialStartFret);
  const [zoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    const onResize = () => setIsNarrow(window.innerWidth < 640);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    setWindowStart(initialStartFret);
  }, [initialStartFret]);

  const visibleCount = !hideZoomButton && isNarrow ? 6 : maxFret + 1;
  const maxStart = Math.max(0, maxFret + 1 - visibleCount);
  const safeStart = Math.min(Math.max(0, windowStart), maxStart);
  const frets = Array.from({ length: visibleCount }, (_, i) => safeStart + i);

  // Display top = string 1 (e4, index 5), bottom = string 6 (E2, index 0) — standard guitar diagram orientation
  const stringOrder = [5, 4, 3, 2, 1, 0];

  const colW = isNarrow && !hideZoomButton ? 54 : 68;
  const leftPad = 36;
  const topPad = 24;
  const rowH = isNarrow && !hideZoomButton ? 42 : 34; // >= 40px touch target on mobile!
  const svgW = leftPad + frets.length * colW + 16;
  const svgH = topPad + 6 * rowH + 28;

  const fretMarkers = new Set([3, 5, 7, 9, 12]);
  const highlightMap = new Map<string, FretHighlight>();
  for (const h of highlights) {
    highlightMap.set(`${h.stringIndex}_${h.fret}`, h);
  }

  return (
    <div className="w-full">
      {/* Sliding window + Ampliar controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        {isNarrow && maxStart > 0 && !hideZoomButton ? (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeStart === 0}
              onClick={() => setWindowStart((s) => Math.max(0, s - 2))}
              className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-medium disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              Voltar
            </button>
            <span className="text-xs text-[#9BA6B2] tabular-nums font-mono">
              Casas {safeStart}–{safeStart + visibleCount - 1}
            </span>
            <button
              type="button"
              disabled={safeStart >= maxStart}
              onClick={() => setWindowStart((s) => Math.min(maxStart, s + 2))}
              className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-medium disabled:opacity-40 cursor-pointer"
            >
              Avançar
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <span className="text-[11px] font-mono text-[#9BA6B2]">
            Braço (casas 0–{maxFret})
          </span>
        )}

        {!hideZoomButton && (
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            data-testid="fretboard-ampliar"
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-[#10161F] border border-[#243040] hover:border-[#38BDF8] text-[11px] font-semibold text-[#38BDF8] cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            Ampliar braço
          </button>
        )}
      </div>

      <div className="w-full rounded-xl bg-[#10161F] border border-[#243040] overflow-hidden p-2">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full h-auto block select-none"
          role="img"
          aria-label="Braço interativo do violão"
        >
          {/* Fretboard wood backdrop */}
          <rect
            x={leftPad}
            y={topPad}
            width={frets.length * colW}
            height={6 * rowH}
            rx={6}
            fill="#141B24"
          />

          {/* Subtle G->B tuning boundary indicator */}
          {highlightGBBoundary && (
            <line
              x1={leftPad}
              y1={topPad + 2 * rowH}
              x2={leftPad + frets.length * colW}
              y2={topPad + 2 * rowH}
              stroke="#FBBF24"
              strokeWidth={1.6}
              strokeDasharray="6 4"
              opacity={0.75}
            />
          )}

          {/* Fret vertical bars and numbers */}
          {frets.map((fret, ci) => {
            const xEnd = leftPad + (ci + 1) * colW;
            const xMid = leftPad + (ci + 0.5) * colW;
            return (
              <g key={`f_${fret}`}>
                {fret === 0 ? (
                  <rect
                    x={leftPad + ci * colW}
                    y={topPad}
                    width={colW}
                    height={6 * rowH}
                    fill="#0B0F14"
                    fillOpacity={0.55}
                  />
                ) : null}
                <line
                  x1={xEnd}
                  y1={topPad}
                  x2={xEnd}
                  y2={topPad + 6 * rowH}
                  stroke={fret === 0 ? '#F4F1EA' : '#334155'}
                  strokeWidth={fret === 0 ? 4 : 1.4}
                />
                {fretMarkers.has(fret) && (
                  <circle
                    cx={xMid}
                    cy={topPad + 3 * rowH}
                    r={fret === 12 ? 5.5 : 4.5}
                    fill="#243040"
                  />
                )}
                <text
                  x={xMid}
                  y={topPad + 6 * rowH + 18}
                  textAnchor="middle"
                  fill={fretMarkers.has(fret) ? '#F4F1EA' : '#9BA6B2'}
                  fontSize={isNarrow ? 12 : 11}
                  fontWeight={fretMarkers.has(fret) ? '600' : '400'}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {fret === 0 ? 'Solta' : fret}
                </text>
              </g>
            );
          })}

          {/* Horizontal strings (thickness increases toward E2) */}
          {stringOrder.map((sIdx, ri) => {
            const y = topPad + (ri + 0.5) * rowH;
            const strokeW = 1 + (5 - sIdx) * 0.35;
            return (
              <g key={`s_${sIdx}`}>
                <text
                  x={leftPad - 12}
                  y={y + 4}
                  textAnchor="end"
                  fill="#9BA6B2"
                  fontSize={isNarrow ? 12 : 11}
                  fontWeight="600"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {OPEN_STRING_SHORT[sIdx]}
                </text>
                <line
                  x1={leftPad}
                  y1={y}
                  x2={leftPad + frets.length * colW}
                  y2={y}
                  stroke={sIdx === 3 || sIdx === 4 ? (highlightGBBoundary ? '#FBBF24' : '#64748B') : '#64748B'}
                  strokeWidth={strokeW}
                  strokeOpacity={0.9}
                />
              </g>
            );
          })}

          {/* Interactive tappable cells & highlights */}
          {stringOrder.map((sIdx, ri) => {
            const cy = topPad + (ri + 0.5) * rowH;
            return frets.map((fret, ci) => {
              const cx = leftPad + (ci + 0.5) * colW;
              const midi = fretToMidi(sIdx, fret);
              const hl = highlightMap.get(`${sIdx}_${fret}`);
              const noteLabel = pitchClassToNoteName(midi, preferFlats);
              const role = hl?.role ? ROLE_COLORS[hl.role] : ROLE_COLORS.tonic;

              return (
                <g
                  key={`c_${sIdx}_${fret}`}
                  className={onFretClick ? 'cursor-pointer' : ''}
                  onClick={() => onFretClick?.(sIdx, fret, midi)}
                  role={onFretClick ? 'button' : undefined}
                  tabIndex={onFretClick ? 0 : undefined}
                  aria-label={`Corda ${6 - sIdx}, casa ${fret}, nota ${noteLabel}`}
                  onKeyDown={(e) => {
                    if (onFretClick && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      onFretClick(sIdx, fret, midi);
                    }
                  }}
                >
                  {/* Generous invisible hit area */}
                  <rect
                    x={leftPad + ci * colW}
                    y={topPad + ri * rowH}
                    width={colW}
                    height={rowH}
                    fill="transparent"
                  />

                  {hl ? (
                    <>
                      <circle
                        cx={cx}
                        cy={cy}
                        r={isNarrow ? 15 : 13}
                        fill={hl.outlineOnly ? '#0B0F14' : role.fill}
                        stroke={role.stroke}
                        strokeWidth={hl.outlineOnly ? 2.5 : 1.6}
                      />
                      <text
                        x={cx}
                        y={cy + 4}
                        textAnchor="middle"
                        fill={hl.outlineOnly ? role.stroke : role.text}
                        fontSize={isNarrow ? 11 : 10}
                        fontWeight="700"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {hl.label ?? noteLabel}
                      </text>
                    </>
                  ) : showNoteNames ? (() => {
                    const isAccidental = noteLabel.includes('#') || noteLabel.includes('b');
                    if (naturalOnly && isAccidental) return null;
                    return (
                      <g>
                        <rect
                          x={cx - 12}
                          y={cy - 8.5}
                          width={24}
                          height={17}
                          rx={5}
                          fill={isAccidental ? '#161F2C' : '#243245'}
                          stroke={isAccidental ? '#334155' : '#475569'}
                          strokeWidth={0.9}
                          opacity={isAccidental ? 0.68 : 0.96}
                        />
                        <text
                          x={cx}
                          y={cy + 3.5}
                          textAnchor="middle"
                          fill={isAccidental ? '#9BA6B2' : '#F4F1EA'}
                          fillOpacity={isAccidental ? 0.8 : 1}
                          fontSize={isNarrow ? 10 : 9.5}
                          fontWeight={isAccidental ? '500' : '700'}
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {noteLabel}
                        </text>
                      </g>
                    );
                  })() : null}
                </g>
              );
            });
          })}
        </svg>
      </div>

      {showLegend && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#9BA6B2]">
          {(['tonic', 'third-major', 'third-minor', 'fifth', 'seventh'] as IntervalRole[]).map(
            (role) => (
              <span key={role} className="inline-flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className="inline-block w-2.5 h-2.5 rounded-full"
                  style={{
                    backgroundColor: ROLE_COLORS[role].fill,
                    boxShadow:
                      role === 'third-minor' ? `0 0 0 1.5px ${ROLE_COLORS[role].stroke}` : undefined,
                  }}
                />
                <span>{ROLE_COLORS[role].label.split(' (')[0]}</span>
              </span>
            )
          )}
          {highlightGBBoundary && (
            <span className="text-[#FBBF24]">
              · Linha tracejada: fronteira G → B (+1 casa)
            </span>
          )}
        </div>
      )}

      {!hideZoomButton && (
        <DiagramZoomModal
          isOpen={zoomOpen}
          onClose={() => setZoomOpen(false)}
          title="Braço do Violão Ampliado (Casas 0–12)"
          subtitle="Clique em qualquer casa para ouvir a corda de nylon"
          renderContent={() => (
            <FretboardSVG
              highlights={highlights}
              onFretClick={onFretClick}
              showNoteNames={showNoteNames}
              naturalOnly={naturalOnly}
              preferFlats={preferFlats}
              initialStartFret={0}
              showLegend={showLegend}
              maxFret={maxFret}
              highlightGBBoundary={highlightGBBoundary}
              hideZoomButton
            />
          )}
        />
      )}
    </div>
  );
};
