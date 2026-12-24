import React from 'react';
import { ChordVoicing } from '../../types/domain';
import { computeChordNotes } from '../../data/chords';
import { ROLE_COLORS } from '../../data/musicTheory';
import { audioEngine } from '../../engine/audioEngine';

interface ChordDiagramMiniProps {
  voicing: ChordVoicing;
  showIntervals?: boolean;
  size?: 'sm' | 'md';
  fluid?: boolean;
  onClick?: () => void;
  onPlay?: () => void;
  className?: string;
}

export const ChordDiagramMini: React.FC<ChordDiagramMiniProps> = ({
  voicing,
  showIntervals = true,
  size = 'md',
  fluid = false,
  onClick,
  onPlay,
  className = '',
}) => {
  const notes = computeChordNotes(voicing);
  const noteByString = new Map(notes.map((n) => [n.stringIndex, n]));
  const numFrets = 4;
  const startFret = Math.max(1, voicing.baseFret);

  const w = size === 'sm' ? 116 : 154;
  const h = size === 'sm' ? 142 : 178;
  const padX = size === 'sm' ? 20 : 26;
  const padTop = size === 'sm' ? 36 : 44;
  const gridW = w - padX * 2;
  const gridH = size === 'sm' ? 84 : 108;
  const stepX = gridW / 5;
  const stepY = gridH / numFrets;
  const dotR = size === 'sm' ? 7.5 : 9.5;

  const handlePress = () => {
    if (onPlay) {
      onPlay();
    } else {
      audioEngine.playChord(voicing, { velocity: 0.42 });
    }
    onClick?.();
  };

  return (
    <button
      type="button"
      onClick={handlePress}
      className={`group flex flex-col items-center rounded-xl bg-[#141B24] border border-[#243040] hover:border-[#FF8A00]/70 p-2 transition-colors cursor-pointer ${className}`}
      aria-label={`Ouvir acorde ${voicing.symbol} (${voicing.label})`}
    >
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width={fluid ? undefined : w}
        height={fluid ? undefined : h}
        className={fluid ? 'w-full h-auto select-none' : 'select-none'}
        role="img"
        aria-label={`Diagrama do acorde ${voicing.symbol}`}
      >
        <text
          x={w / 2}
          y={size === 'sm' ? 15 : 19}
          textAnchor="middle"
          fill="#F4F1EA"
          fontSize={size === 'sm' ? 13 : 16}
          fontWeight="700"
          fontFamily="IBM Plex Mono, monospace"
        >
          {voicing.symbol}
        </text>

        {/* Nut or base fret number */}
        {startFret === 1 ? (
          <line
            x1={padX - 1}
            y1={padTop}
            x2={padX + gridW + 1}
            y2={padTop}
            stroke="#F4F1EA"
            strokeWidth={3.5}
          />
        ) : (
          <text
            x={padX - 8}
            y={padTop + stepY * 0.65}
            textAnchor="end"
            fill="#9BA6B2"
            fontSize={size === 'sm' ? 9 : 11}
            fontFamily="IBM Plex Mono, monospace"
          >
            {startFret}ª
          </text>
        )}

        {/* Frets */}
        {Array.from({ length: numFrets + 1 }).map((_, f) => (
          <line
            key={f}
            x1={padX}
            y1={padTop + f * stepY}
            x2={padX + gridW}
            y2={padTop + f * stepY}
            stroke="#334155"
            strokeWidth={1.2}
          />
        ))}

        {/* Strings */}
        {Array.from({ length: 6 }).map((_, s) => (
          <line
            key={s}
            x1={padX + s * stepX}
            y1={padTop}
            x2={padX + s * stepX}
            y2={padTop + gridH}
            stroke="#64748B"
            strokeWidth={Math.max(0.8, 2 - s * 0.22)}
          />
        ))}

        {/* Barre line */}
        {voicing.barre &&
          voicing.barre.fret >= startFret &&
          voicing.barre.fret < startFret + numFrets && (
            <rect
              x={padX + voicing.barre.fromString * stepX - dotR}
              y={padTop + (voicing.barre.fret - startFret + 0.5) * stepY - dotR}
              width={(voicing.barre.toString - voicing.barre.fromString) * stepX + dotR * 2}
              height={dotR * 2}
              rx={dotR}
              fill="#FF8A00"
              fillOpacity={0.28}
              stroke="#FF8A00"
              strokeWidth={1.4}
            />
          )}

        {/* Open / Mute markers above nut */}
        {voicing.frets.map((fret, s) => {
          const x = padX + s * stepX;
          const y = padTop - 9;
          if (fret < 0) {
            return (
              <text
                key={`x_${s}`}
                x={x}
                y={y + 3}
                textAnchor="middle"
                fill="#9BA6B2"
                fontSize={size === 'sm' ? 9 : 11}
                fontFamily="IBM Plex Mono, monospace"
              >
                ×
              </text>
            );
          }
          if (fret === 0) {
            const n = noteByString.get(s);
            const isTonic = n?.role === 'tonic';
            const col = showIntervals && n ? ROLE_COLORS[n.role].fill : '#F4F1EA';
            return (
              <g key={`o_${s}`}>
                <circle
                  cx={x}
                  cy={y}
                  r={size === 'sm' ? (isTonic ? 5 : 3.6) : isTonic ? 6 : 4.4}
                  fill={isTonic ? col : 'none'}
                  stroke={col}
                  strokeWidth={isTonic ? 1.8 : 1.6}
                />
                {isTonic && (
                  <text
                    x={x}
                    y={y + (size === 'sm' ? 2.5 : 3)}
                    textAnchor="middle"
                    fill="#0B0F14"
                    fontSize={size === 'sm' ? 6.5 : 7.5}
                    fontWeight="800"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    T
                  </text>
                )}
              </g>
            );
          }
          return null;
        })}

        {/* Pressed fingers */}
        {voicing.frets.map((fret, s) => {
          if (fret <= 0) return null;
          const rel = fret - startFret;
          if (rel < 0 || rel >= numFrets) return null;
          const x = padX + s * stepX;
          const y = padTop + (rel + 0.5) * stepY;
          const n = noteByString.get(s);
          const role = n ? ROLE_COLORS[n.role] : ROLE_COLORS.tonic;
          const label = showIntervals && n ? n.intervalLabel : voicing.fingers[s] || '';
          return (
            <g key={`d_${s}`}>
              <circle
                cx={x}
                cy={y}
                r={dotR}
                fill={role.fill}
                stroke={role.stroke}
                strokeWidth={1.4}
              />
              <text
                x={x}
                y={y + (size === 'sm' ? 2.8 : 3.4)}
                textAnchor="middle"
                fill={role.text}
                fontSize={size === 'sm' ? 6.5 : 8}
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
              >
                {label}
              </text>
            </g>
          );
        })}

        {/* Bottom note letters */}
        <text
          x={w / 2}
          y={h - 6}
          textAnchor="middle"
          fill="#9BA6B2"
          fontSize={size === 'sm' ? 8 : 9.5}
          fontFamily="IBM Plex Mono, monospace"
        >
          {notes.map((n) => n.noteName).slice(0, 6).join(' ')}
        </text>
      </svg>
    </button>
  );
};
