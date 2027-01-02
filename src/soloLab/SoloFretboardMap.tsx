import { useEffect, useState } from 'react';
import { BuiltSoloDrill, SoloLabelMode, SoloNoteEvent } from './soloTypes';
import {
  formatLiveInstruction,
  midiFromStringFret,
  STRING_LABELS_PT,
  STRING_LETTERS,
} from './soloDrills';

import { soloAudioEngine } from './soloAudioEngine';

const FINGER_SHORT = ['SOLTA', 'Ind', 'Méd', 'Ane', 'Mín'] as const;

function getFretLabel(
  node: Pick<SoloNoteEvent, 'degree' | 'noteName' | 'fret' | 'finger'>,
  mode: SoloLabelMode
): string {
  if (mode === 'notes') return node.noteName;
  if (mode === 'fret_finger') {
    if (node.fret === 0) return 'SOLTA';
    return FINGER_SHORT[node.finger] ?? '';
  }
  return node.degree;
}

export type SoloFretboardMode = 'focus' | 'map';

interface SoloFretboardMapProps {
  drill: BuiltSoloDrill;
  labelMode: SoloLabelMode;
  viewMode: SoloFretboardMode;
  isPlaying: boolean;
}

/** Progressive real-guitar thickness (1ª Mi thin nylon -> 6ª Mi thick wound bass). */
const STRING_THICKNESS = [1.0, 1.35, 1.8, 2.4, 3.05, 3.85] as const;

/** Treble nylon (silver) vs wound bass (warm bronze). */
const STRING_COLORS = [
  'rgba(226, 232, 240, 0.45)',
  'rgba(226, 232, 240, 0.42)',
  'rgba(226, 232, 240, 0.39)',
  'rgba(217, 179, 130, 0.48)',
  'rgba(217, 179, 130, 0.54)',
  'rgba(217, 179, 130, 0.62)',
] as const;

const INLAY_FRETS = new Set([3, 5, 7, 9, 12, 15, 17]);

/**
 * Unified semantic color palette across Highway, Fretboard, TOQUE AGORA & Legend:
 * - T (Tônica): Amber (#FF8A00)
 * - 3 / b3 / 5 (Chord tones): Sky blue (#38BDF8)
 * - Other scale notes: Neutral slate (#64748B)
 */
function getNodeColor(role: SoloNoteEvent['role']): string {
  if (role === 'root') return '#FF8A00';
  if (role === 'chordTone') return '#38BDF8';
  return '#64748B';
}

export function SoloFretboardMap({
  drill,
  labelMode,
  viewMode,
  isPlaying,
}: SoloFretboardMapProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [nextKey, setNextKey] = useState<string | null>(null);

  const playable = drill.events.filter((e) => e.technique !== 'rest');
  const firstFallback = playable[0]
    ? `${playable[0].stringIndex}_${playable[0].fret}`
    : null;
  const secondFallback = playable[1]
    ? `${playable[1].stringIndex}_${playable[1].fret}`
    : null;

  useEffect(() => {
    let rafId = 0;
    let lastActive: string | null = null;
    let lastNext: string | null = null;

    const tick = () => {
      const snap = soloAudioEngine.getTransportSnapshot();
      const a =
        snap.isPlaying && !snap.isCountIn && snap.activeEvent
          ? `${snap.activeEvent.stringIndex}_${snap.activeEvent.fret}`
          : null;
      const n =
        snap.isPlaying && !snap.isCountIn && snap.nextEvent
          ? `${snap.nextEvent.stringIndex}_${snap.nextEvent.fret}`
          : null;
      if (a !== lastActive) {
        lastActive = a;
        setActiveKey(a);
      }
      if (n !== lastNext) {
        lastNext = n;
        setNextKey(n);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [drill, isPlaying]);

  // Before pressing Play, clearly highlight the FIRST note (and preview the second as dashed)
  const displayActiveKey = isPlaying ? activeKey ?? firstFallback : firstFallback;
  const displayNextKey = isPlaying
    ? nextKey && nextKey !== displayActiveKey
      ? nextKey
      : null
    : secondFallback && secondFallback !== displayActiveKey
      ? secondFallback
      : null;

  const { minFret, maxFret, hasOpenNotes } = drill.fretWindow;
  const fretCount = Math.max(4, maxFret - minFret + 1);

  const vbW = 800;
  const vbH = 180;
  const openColumnW = hasOpenNotes ? 74 : 0;
  const leftPad = 94 + openColumnW;
  const rightPad = 24;
  const topPad = 22;
  const bottomPad = 28;
  const boardW = vbW - leftPad - rightPad;
  const boardH = vbH - topPad - bottomPad;
  const fretW = boardW / fretCount;
  const stringGap = boardH / 5;

  const getFretCenterX = (fret: number): number => {
    if (fret === 0) return leftPad - 39;
    return leftPad + (fret - minFret + 0.5) * fretW;
  };

  const getStringY = (stringIndex: number): number => topPad + stringIndex * stringGap;

  const isFocus = viewMode === 'focus';

  return (
    <div className="w-full rounded-2xl border border-[#243041] bg-[#101620] px-2 py-1 sm:px-3 sm:py-1.5 overflow-hidden">
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        className="w-full h-auto max-h-[175px] block select-none"
        role="img"
        aria-label="Mapa sincronizado do braço do violão"
      >
        {/* Neck wood background */}
        <rect
          x={leftPad}
          y={topPad - 10}
          width={boardW}
          height={boardH + 20}
          rx={8}
          fill="#141B24"
          stroke="#263244"
          strokeWidth={1.2}
        />

        {/* Nut bar when starting at fret 1 */}
        {minFret === 1 && (
          <rect
            x={leftPad - 4}
            y={topPad - 10}
            width={6}
            height={boardH + 20}
            rx={2}
            fill="#E5E1D8"
            opacity={0.92}
          />
        )}

        {/* Fret wires */}
        {Array.from({ length: fretCount + 1 }).map((_, idx) => {
          const x = leftPad + idx * fretW;
          return (
            <line
              key={`wire_${idx}`}
              x1={x}
              y1={topPad - 10}
              x2={x}
              y2={topPad + boardH + 10}
              stroke="#334155"
              strokeWidth={idx === 0 && minFret === 1 ? 0 : 1.5}
              opacity={0.85}
            />
          );
        })}

        {/* Fret inlay markers & numbers */}
        {Array.from({ length: fretCount }).map((_, idx) => {
          const fret = minFret + idx;
          const cx = leftPad + (idx + 0.5) * fretW;
          const isInlay = INLAY_FRETS.has(fret);
          return (
            <g key={`fret_${fret}`}>
              {isInlay && fret !== 12 && (
                <circle
                  cx={cx}
                  cy={topPad + boardH / 2}
                  r={5}
                  fill="#F4F1EA"
                  opacity={0.1}
                />
              )}
              {fret === 12 && (
                <>
                  <circle cx={cx} cy={topPad + boardH * 0.28} r={4.5} fill="#F4F1EA" opacity={0.12} />
                  <circle cx={cx} cy={topPad + boardH * 0.72} r={4.5} fill="#F4F1EA" opacity={0.12} />
                </>
              )}
              <text
                x={cx}
                y={vbH - 6}
                textAnchor="middle"
                fill="#8A99AA"
                fontSize="11"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="700"
              >
                Casa {fret}
              </text>
            </g>
          );
        })}

        {/* Open column header */}
        {hasOpenNotes && (
          <text
            x={leftPad - 39}
            y={10}
            textAnchor="middle"
            fill="#FBBF24"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, monospace"
            fontWeight="700"
          >
            SOLTA
          </text>
        )}

        {/* 6 Strings (1ª Mi top thin nylon -> 6ª Mi bottom thick wound bass) */}
        {Array.from({ length: 6 }).map((_, s) => {
          const y = getStringY(s);
          return (
            <g key={`str_${s}`}>
              <text
                x={12}
                y={y + 4}
                textAnchor="start"
                fill={s < 3 ? '#E2E8F0' : '#E7CBA6'}
                fontSize="11.5"
                fontFamily="Plus Jakarta Sans, sans-serif"
                fontWeight="700"
              >
                {STRING_LABELS_PT[s]}
              </text>
              <text
                x={82}
                y={y + 4}
                textAnchor="end"
                fill="#64748B"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="600"
              >
                {STRING_LETTERS[s]}
              </text>
              <line
                x1={leftPad - (hasOpenNotes ? 6 : 0)}
                y1={y}
                x2={vbW - rightPad}
                y2={y}
                stroke={STRING_COLORS[s]}
                strokeWidth={STRING_THICKNESS[s]}
              />
            </g>
          );
        })}

        {/* Synchronized Map Nodes — Clean Focus vs Map (zero micro-badges or corner stars!) */}
        {drill.mapNodes.map((node) => {
          const key = `${node.stringIndex}_${node.fret}`;
          const isCurrent = displayActiveKey === key;
          const isNext = displayNextKey === key && !isCurrent;
          const cx = getFretCenterX(node.fret);
          const cy = getStringY(node.stringIndex);
          const color = getNodeColor(node.role);
          const midi = midiFromStringFret(node.stringIndex, node.fret);
          const text = getFretLabel(node, labelMode);
          const tipInfo = formatLiveInstruction(node);

          // Opacity: In Focus mode, background notes remain clearly legible guide shadows (~0.42)
          const bgOpacity = isFocus ? 0.44 : 0.9;

          if (node.fret === 0) {
            return (
              <g
                key={key}
                data-testid={`open-chip-${node.stringIndex}`}
                className="cursor-pointer"
                onClick={() => soloAudioEngine.previewNote(midi)}
              >
                <title>{`${tipInfo.locationText} — ${tipInfo.roleText}`}</title>
                {isCurrent && (
                  <rect
                    x={cx - 33}
                    y={cy - 14.5}
                    width={66}
                    height={29}
                    rx={14}
                    fill={color}
                    opacity={0.34}
                  />
                )}
                {isNext && (
                  <rect
                    x={cx - 31}
                    y={cy - 12.5}
                    width={62}
                    height={25}
                    rx={12.5}
                    fill="none"
                    stroke={color}
                    strokeWidth={2.2}
                    strokeDasharray="4 2.5"
                  />
                )}
                <rect
                  x={cx - 28}
                  y={cy - 10.5}
                  width={56}
                  height={21}
                  rx={10.5}
                  fill={isCurrent ? color : '#1B2532'}
                  stroke={isCurrent ? '#FFFFFF' : color}
                  strokeWidth={isCurrent ? 2.2 : isNext ? 1.8 : 1.2}
                  opacity={isCurrent ? 1 : isNext ? 0.96 : bgOpacity}
                />
                <text
                  x={cx}
                  y={cy + 3.5}
                  textAnchor="middle"
                  fill={isCurrent ? '#0B0F14' : '#F1F5F9'}
                  fontSize="9.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="700"
                  opacity={isCurrent ? 1 : isNext ? 1 : isFocus ? 0.78 : 1}
                >
                  {labelMode === 'fret_finger' ? 'SOLTA' : `${text} · SOL`}
                </text>
              </g>
            );
          }

          return (
            <g
              key={key}
              data-testid={isCurrent ? 'fretboard-active-node' : isNext ? 'fretboard-next-node' : 'fretboard-bg-node'}
              className="cursor-pointer"
              onClick={() => soloAudioEngine.previewNote(midi)}
            >
              <title>{`${tipInfo.locationText} — ${tipInfo.roleText}`}</title>

              {/* Current pulsing outer halo */}
              {isCurrent && (
                <circle cx={cx} cy={cy} r={22} fill={color} opacity={0.35} />
              )}

              {/* Next note crisp dashed anticipation outline */}
              {isNext && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={18}
                  fill="none"
                  stroke={color}
                  strokeWidth={2.3}
                  strokeDasharray="4 2.5"
                  opacity={0.98}
                />
              )}

              <circle
                cx={cx}
                cy={cy}
                r={isCurrent ? 15 : isNext ? 14 : labelMode === 'fret_finger' ? 13 : isFocus ? 12 : 12.5}
                fill={isCurrent ? color : isFocus ? '#1D2736' : '#1A2431'}
                stroke={isCurrent ? '#FFFFFF' : color}
                strokeWidth={isCurrent ? 2.5 : isNext ? 2 : 1.3}
                opacity={isCurrent ? 1 : isNext ? 0.98 : bgOpacity}
              />

              <text
                x={cx}
                y={cy + (isCurrent ? 4 : 3.7)}
                textAnchor="middle"
                fill={isCurrent ? '#0B0F14' : '#F1F5F9'}
                fontSize={labelMode === 'fret_finger' ? (isCurrent ? '10' : '9') : isCurrent ? '11.5' : isNext ? '11' : '10.5'}
                fontFamily="IBM Plex Mono, monospace"
                fontWeight="700"
                opacity={isCurrent ? 1 : isNext ? 1 : isFocus ? 0.8 : 0.98}
              >
                {text}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
