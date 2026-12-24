import React from 'react';
import { midiToTrebleClefPosition, trebleStepToNaturalMidi } from '../../data/musicTheory';

export interface StaffNoteItem {
  midi: number;
  label?: string;
  color?: string;
  preferFlats?: boolean;
  /** Optional x-slot for melodic sequences (0, 1, 2...). If omitted, stacks as chord! */
  slot?: number;
}

interface StaffSVGProps {
  notes: StaffNoteItem[];
  title?: string;
  preferFlats?: boolean;
  /** Enables clicking directly on lines/spaces to enter or answer notes (Harmony Exam I). */
  interactive?: boolean;
  onStepClick?: (diatonicStep: number, naturalMidi: number, noteName: string) => void;
  /** Selected diatonic steps shown with subtle amber ring */
  showNoteLabels?: boolean;
  /** Shows optional note guide labels (Dó central, Sol 2ª linha, Mi-Sol-Si-Ré-Fá) */
  showNoteGuide?: boolean;
  compact?: boolean;
}

/**
 * Large, legible SVG Treble Clef (Clave de Sol) staff with ledger lines,
 * accidentals (#/b), chord stacking, melodic slots, and optional click entry.
 */
export const StaffSVG: React.FC<StaffSVGProps> = ({
  notes,
  title,
  preferFlats = false,
  interactive = false,
  onStepClick,
  showNoteLabels = true,
  showNoteGuide = false,
  compact = false,
}) => {
  // Diatonic step range: -4 (A3) .. 12 (C6)
  // Standard 5 staff lines: 0 (E4), 2 (G4), 4 (B4), 6 (D5), 8 (F5)
  const stepGap = compact ? 7 : 8.5; // half-space height
  const topLineY = compact ? 34 : 40; // y of F5 (step 8)
  const stepToY = (step: number) => topLineY + (8 - step) * stepGap;

  const isMelodic = notes.some((n) => n.slot !== undefined);
  const maxSlot = isMelodic ? Math.max(...notes.map((n) => n.slot ?? 0), 0) : 0;

  const svgW = isMelodic ? Math.max(640, 160 + (maxSlot + 1) * 76) : 640;
  const svgH = compact ? 132 : 154;
  const staffLeft = 24;
  const staffRight = svgW - 24;

  const clickableSteps = Array.from({ length: 17 }, (_, i) => i - 4); // -4..12

  // Prevent accidental overlap when chord notes are a 2nd apart
  const sortedForX = [...notes].map((n, idx) => {
    const pos = midiToTrebleClefPosition(n.midi, n.preferFlats ?? preferFlats);
    return { ...n, pos, idx };
  });

  return (
    <div className="w-full rounded-xl bg-[#10161F] border border-[#243040] p-3">
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 px-1">
          <span className="text-xs font-semibold text-[#F4F1EA]">{title}</span>
          <span className="text-[11px] font-mono text-[#FF8A00]">
            8vb: violão soa 1 oitava abaixo da escrita
          </span>
        </div>
      )}

      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className={`w-full h-auto block select-none ${compact ? 'max-h-[155px]' : 'max-h-[195px]'}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={title ?? 'Pentagrama em Clave de Sol'}
      >
        {/* 5 Staff lines (crisp high-contrast) */}
        {[0, 2, 4, 6, 8].map((lineStep) => (
          <line
            key={`ln_${lineStep}`}
            x1={staffLeft}
            y1={stepToY(lineStep)}
            x2={staffRight}
            y2={stepToY(lineStep)}
            stroke={lineStep === 2 && showNoteGuide ? '#FF8A00' : '#64748B'}
            strokeWidth={lineStep === 2 && showNoteGuide ? 1.8 : 1.5}
          />
        ))}

        {/* Left barline */}
        <line
          x1={staffLeft}
          y1={stepToY(8)}
          x2={staffLeft}
          y2={stepToY(0)}
          stroke="#CBD5E1"
          strokeWidth={2.2}
        />

        {/* Stylized Treble Clef glyph */}
        <text
          x={staffLeft + 10}
          y={stepToY(1.2)}
          fill="#FF8A00"
          fontSize={compact ? 58 : 68}
          fontFamily="Georgia, 'Times New Roman', serif"
          style={{ pointerEvents: 'none' }}
        >
          𝄞
        </text>

        {/* Reference label */}
        <text
          x={staffRight - 2}
          y={stepToY(8) - 10}
          textAnchor="end"
          fill="#9BA6B2"
          fontSize={10.5}
          fontFamily="IBM Plex Mono, monospace"
        >
          {showNoteGuide ? 'Linhas: Mi–Sol–Si–Ré–Fá · Sol = 2ª linha' : 'Sol = 2ª linha'}
        </text>

        {/* Optional Note Guide markers (Mi-Sol-Si-Ré-Fá + Dó central C4) */}
        {showNoteGuide && (
          <g style={{ pointerEvents: 'none' }}>
            {[
              { step: 0, label: 'Mi' },
              { step: 2, label: 'Sol' },
              { step: 4, label: 'Si' },
              { step: 6, label: 'Ré' },
              { step: 8, label: 'Fá' },
            ].map((ln) => (
              <text
                key={`g_${ln.step}`}
                x={staffLeft + 72}
                y={stepToY(ln.step) + 3.5}
                fill={ln.step === 2 ? '#FF8A00' : '#CBD5E1'}
                stroke="#10161F"
                strokeWidth={4}
                strokeLinejoin="round"
                style={{ paintOrder: 'stroke' }}
                fontSize={10}
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
              >
                {ln.label}
              </text>
            ))}
            {/* Middle C (C4, step -2) ledger guide */}
            <line
              x1={staffLeft + 62}
              y1={stepToY(-2)}
              x2={staffLeft + 88}
              y2={stepToY(-2)}
              stroke="#38BDF8"
              strokeWidth={1.3}
              strokeDasharray="3 2"
            />
            <text
              x={staffLeft + 94}
              y={stepToY(-2) + 3.5}
              fill="#38BDF8"
              stroke="#10161F"
              strokeWidth={3.5}
              style={{ paintOrder: 'stroke' }}
              fontSize={9.5}
              fontWeight="600"
              fontFamily="IBM Plex Mono, monospace"
            >
              Dó central (C4)
            </text>
          </g>
        )}

        {/* Interactive hit zones (click to enter/toggle note) */}
        {interactive &&
          onStepClick &&
          clickableSteps.map((step) => {
            const info = trebleStepToNaturalMidi(step);
            const cy = stepToY(step);
            return (
              <g
                key={`hit_${step}`}
                className="cursor-pointer group"
                onClick={() => onStepClick(step, info.midi, info.noteName)}
                role="button"
                tabIndex={0}
                aria-label={`Inserir nota ${info.noteName}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onStepClick(step, info.midi, info.noteName);
                  }
                }}
              >
                <rect
                  x={92}
                  y={cy - stepGap * 0.5}
                  width={staffRight - 96}
                  height={stepGap}
                  fill="transparent"
                  className="hover:fill-[#FF8A00]/15 transition-colors"
                />
              </g>
            );
          })}

        {/* Rendered Notes */}
        {sortedForX.map((item, renderIdx) => {
          const baseX = isMelodic
            ? 128 + (item.slot ?? renderIdx) * 68
            : Math.round((96 + staffRight) / 2);

          // Check vertical collision with another note in the same chord slot
          const collides = sortedForX.some(
            (other) =>
              other.idx !== item.idx &&
              (other.slot ?? 0) === (item.slot ?? 0) &&
              Math.abs(other.pos.diatonicStep - item.pos.diatonicStep) === 1 &&
              other.pos.diatonicStep < item.pos.diatonicStep
          );
          const nx = collides ? baseX + 18 : baseX;
          const ny = stepToY(item.pos.diatonicStep);
          const color = item.color ?? '#FF8A00';

          return (
            <g key={`n_${item.midi}_${item.slot ?? 0}_${renderIdx}`} style={{ pointerEvents: 'none' }}>
              {/* Ledger lines */}
              {item.pos.ledgerLines.map((ls) => (
                <line
                  key={`ld_${ls}`}
                  x1={nx - 16}
                  y1={stepToY(ls)}
                  x2={nx + 16}
                  y2={stepToY(ls)}
                  stroke="#9BA6B2"
                  strokeWidth={1.5}
                />
              ))}

              {/* Accidental */}
              {item.pos.accidental && (
                <text
                  x={nx - 16}
                  y={ny + 5}
                  textAnchor="end"
                  fill="#FBBF24"
                  fontSize={16}
                  fontWeight="700"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {item.pos.accidental === '#' ? '♯' : '♭'}
                </text>
              )}

              {/* Notehead (whole-note oval style for crystal clarity) */}
              <ellipse
                cx={nx}
                cy={ny}
                rx={9.5}
                ry={6.8}
                transform={`rotate(-14 ${nx} ${ny})`}
                fill={color}
                stroke="#0B0F14"
                strokeWidth={1.6}
              />

              {/* Subtle stem for melodic sequence notes */}
              {isMelodic && (
                <line
                  x1={item.pos.diatonicStep >= 4 ? nx - 8.5 : nx + 8.5}
                  y1={ny}
                  x2={item.pos.diatonicStep >= 4 ? nx - 8.5 : nx + 8.5}
                  y2={item.pos.diatonicStep >= 4 ? ny + 32 : ny - 32}
                  stroke={color}
                  strokeWidth={2}
                />
              )}

              {/* Label pill */}
              {showNoteLabels && (
                <text
                  x={isMelodic ? nx : nx + (collides ? 32 : 28)}
                  y={isMelodic ? svgH - 8 : ny + 4}
                  textAnchor={isMelodic ? 'middle' : 'start'}
                  fill="#F4F1EA"
                  fontSize={11}
                  fontWeight="600"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {item.label ?? item.pos.noteName}
                </text>
              )}
            </g>
          );
        })}

        {notes.length === 0 && (
          <text
            x={Math.round((92 + staffRight) / 2)}
            y={stepToY(4) + 4}
            textAnchor="middle"
            fill="#64748B"
            fontSize={12}
          >
            {interactive ? 'Clique nas linhas ou espaços para inserir notas' : 'Clique em uma corda/casa no braço'}
          </text>
        )}
      </svg>
    </div>
  );
};
