import React, { useState } from 'react';
import { Play, Volume2 } from 'lucide-react';
import {
  CIRCLE_OF_FIFTHS_KEYS,
  getDiatonicField,
  getMajorScale,
} from '../../data/musicTheory';
import { getChordBySymbol } from '../../data/chords';
import { audioEngine } from '../../engine/audioEngine';

interface CircleOfFifthsSVGProps {
  onTrainKey: (chords: string[], keyName: string) => void;
}

export const CircleOfFifthsSVG: React.FC<CircleOfFifthsSVGProps> = ({ onTrainKey }) => {
  const [selectedKey, setSelectedKey] = useState<string>('C');
  const field = getDiatonicField(selectedKey);
  const scale = getMajorScale(selectedKey);

  const selectedIdx = CIRCLE_OF_FIFTHS_KEYS.indexOf(
    selectedKey as (typeof CIRCLE_OF_FIFTHS_KEYS)[number]
  );
  const ivIdx = (selectedIdx - 1 + 12) % 12;
  const vIdx = (selectedIdx + 1) % 12;

  const size = 340;
  const cx = size / 2;
  const cy = size / 2;
  const outerR = 148;
  const innerR = 96;
  const holeR = 52;

  const playChordSym = (sym: string) => {
    const v = getChordBySymbol(sym);
    if (v) audioEngine.playChord(v, { velocity: 0.44 });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Interactive SVG Wheel */}
      <div className="lg:col-span-6 flex flex-col items-center rounded-2xl bg-[#10161F] border border-[#243040] p-4">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="w-full max-w-[340px] h-auto select-none"
          role="img"
          aria-label="Círculo das Quintas interativo"
        >
          {CIRCLE_OF_FIFTHS_KEYS.map((keyName, i) => {
            const angleStart = ((i * 30 - 105) * Math.PI) / 180;
            const angleEnd = (((i + 1) * 30 - 105) * Math.PI) / 180;
            const mid = (angleStart + angleEnd) / 2;

            const x1 = cx + outerR * Math.cos(angleStart);
            const y1 = cy + outerR * Math.sin(angleStart);
            const x2 = cx + outerR * Math.cos(angleEnd);
            const y2 = cy + outerR * Math.sin(angleEnd);
            const x3 = cx + innerR * Math.cos(angleEnd);
            const y3 = cy + innerR * Math.sin(angleEnd);
            const x4 = cx + innerR * Math.cos(angleStart);
            const y4 = cy + innerR * Math.sin(angleStart);

            const pathD = [
              `M ${x1} ${y1}`,
              `A ${outerR} ${outerR} 0 0 1 ${x2} ${y2}`,
              `L ${x3} ${y3}`,
              `A ${innerR} ${innerR} 0 0 0 ${x4} ${y4}`,
              'Z',
            ].join(' ');

            const isI = i === selectedIdx;
            const isIV = i === ivIdx;
            const isV = i === vIdx;

            const fill = isI
              ? '#FF8A00'
              : isIV || isV
                ? '#1E3A52'
                : '#141B24';
            const stroke = isI
              ? '#FFB347'
              : isIV || isV
                ? '#38BDF8'
                : '#243040';
            const txtColor = isI ? '#0B0F14' : isIV || isV ? '#F4F1EA' : '#9BA6B2';

            const labelX = cx + ((outerR + innerR) / 2) * Math.cos(mid);
            const labelY = cy + ((outerR + innerR) / 2) * Math.sin(mid);

            // Relative minor inner wedge
            const relMinor = getDiatonicField(keyName)[5]?.triad ?? '';
            const mx1 = cx + innerR * Math.cos(angleStart);
            const my1 = cy + innerR * Math.sin(angleStart);
            const mx2 = cx + innerR * Math.cos(angleEnd);
            const my2 = cy + innerR * Math.sin(angleEnd);
            const mx3 = cx + holeR * Math.cos(angleEnd);
            const my3 = cy + holeR * Math.sin(angleEnd);
            const mx4 = cx + holeR * Math.cos(angleStart);
            const my4 = cy + holeR * Math.sin(angleStart);
            const mPathD = [
              `M ${mx1} ${my1}`,
              `A ${innerR} ${innerR} 0 0 1 ${mx2} ${my2}`,
              `L ${mx3} ${my3}`,
              `A ${holeR} ${holeR} 0 0 0 ${mx4} ${my4}`,
              'Z',
            ].join(' ');
            const mLabelX = cx + ((innerR + holeR) / 2) * Math.cos(mid);
            const mLabelY = cy + ((innerR + holeR) / 2) * Math.sin(mid);
            const isMinorNeighbor = isI || isIV || isV;

            return (
              <g key={keyName}>
                <path
                  d={pathD}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={1.5}
                  className="cursor-pointer transition-colors"
                  onClick={() => {
                    setSelectedKey(keyName);
                    playChordSym(keyName);
                  }}
                />
                <text
                  x={labelX}
                  y={labelY + 5}
                  textAnchor="middle"
                  fill={txtColor}
                  fontSize={13}
                  fontWeight={isI || isIV || isV ? '700' : '500'}
                  fontFamily="IBM Plex Mono, monospace"
                  className="pointer-events-none"
                >
                  {keyName}
                </text>

                <path
                  d={mPathD}
                  fill={isMinorNeighbor ? '#152A26' : '#10161F'}
                  stroke={isMinorNeighbor ? '#34D399' : '#243040'}
                  strokeWidth={1.2}
                  className="cursor-pointer"
                  onClick={() => playChordSym(relMinor)}
                />
                <text
                  x={mLabelX}
                  y={mLabelY + 4}
                  textAnchor="middle"
                  fill={isMinorNeighbor ? '#34D399' : '#64748B'}
                  fontSize={9.5}
                  fontWeight="600"
                  fontFamily="IBM Plex Mono, monospace"
                  className="pointer-events-none"
                >
                  {relMinor}
                </text>
              </g>
            );
          })}

          {/* Center label */}
          <circle cx={cx} cy={cy} r={holeR - 2} fill="#0B0F14" stroke="#243040" strokeWidth={1.5} />
          <text
            x={cx}
            y={cy - 4}
            textAnchor="middle"
            fill="#FF8A00"
            fontSize={22}
            fontWeight="700"
            fontFamily="IBM Plex Mono, monospace"
          >
            {selectedKey}
          </text>
          <text x={cx} y={cy + 14} textAnchor="middle" fill="#9BA6B2" fontSize={9.5}>
            Tom maior
          </text>
        </svg>

        <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[11px] text-[#9BA6B2]">
          <span className="text-[#FF8A00]">■ I (Tônica)</span>
          <span className="text-[#38BDF8]">■ IV e V (vizinhos maiores)</span>
          <span className="text-[#34D399]">■ IIm · IIIm · VIm (menores)</span>
        </div>
      </div>

      {/* Right: 7 Diatonic Degrees */}
      <div className="lg:col-span-6 space-y-4">
        <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-lg font-semibold text-[#F4F1EA]">
                Campo Harmônico de {selectedKey} Maior
              </h3>
              <p className="text-xs text-[#9BA6B2] font-mono">
                Escala: {scale.join(' · ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onTrainKey(
                  [field[0].triad, field[3].triad, field[4].triad, field[5].triad],
                  selectedKey
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 h-10 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-xs font-semibold hover:bg-[#ff9c24] cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              Treinar este campo
            </button>
          </div>

          <div className="divide-y divide-[#243040]">
            {field.map((deg) => {
              const color =
                deg.qualityGroup === 'major'
                  ? 'text-[#38BDF8]'
                  : deg.qualityGroup === 'minor'
                    ? 'text-[#34D399]'
                    : 'text-[#C084FC]';
              return (
                <div
                  key={deg.degreeTriad}
                  className="py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2.5">
                      <span className={`font-mono text-xs font-semibold w-14 ${color}`}>
                        {deg.degreeTriad}
                      </span>
                      <span className="font-mono text-sm font-semibold text-[#F4F1EA]">
                        {deg.triad}
                      </span>
                      <span className="font-mono text-xs text-[#9BA6B2]">
                        / {deg.tetrad}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9BA6B2] pl-[66px] truncate">
                      {deg.functionLabel}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => playChordSym(deg.triad)}
                    className="inline-flex items-center gap-1 h-9 px-2.5 rounded-lg bg-[#10161F] border border-[#243040] text-xs text-[#F4F1EA] hover:border-[#FF8A00] cursor-pointer shrink-0"
                    aria-label={`Ouvir acorde ${deg.triad}`}
                  >
                    <Volume2 className="w-3.5 h-3.5 text-[#FF8A00]" aria-hidden="true" />
                    Ouvir
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
