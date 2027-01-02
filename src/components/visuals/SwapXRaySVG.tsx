import React, { useState } from 'react';
import { ArrowRight, ChevronDown, Maximize2, Volume2 } from 'lucide-react';
import { SWAP_XRAY_DATA, getChordById } from '../../data/chords';
import { GChordStyle, SwapFingerVector } from '../../types/domain';
import { audioEngine } from '../../engine/audioEngine';
import { ChordDiagramMini } from './ChordDiagramMini';
import { DiagramZoomModal } from '../modals/DiagramZoomModal';

interface SwapXRaySVGProps {
  pairId: string;
  activeHighlight?: 'A' | 'B' | null;
  gStyle?: GChordStyle;
  onChangeGStyle?: (next: GChordStyle) => void;
}

const STRING_SHORT_TOP = ['6ª E', '5ª A', '4ª D', '3ª G', '2ª B', '1ª e'] as const;

const CLASSIC_G_FINGERS: SwapFingerVector[] = [
  { finger: 2, role: 'jump', fromString: 2, fromFret: 2, toString: 0, toFret: 3, landingOrder: 1, note: 'Pula para 6ª corda, casa 3 (dedo médio)' },
  { finger: 1, role: 'jump', fromString: 4, fromFret: 1, toString: 1, toFret: 2, landingOrder: 1, note: 'Pula para 5ª corda, casa 2 (dedo indicador)' },
  { finger: 3, role: 'jump', fromString: 1, fromFret: 3, toString: 5, toFret: 3, landingOrder: 2, note: 'Pula para 1ª corda, casa 3 (dedo anelar)' },
];

const FOUR_FINGER_G_FINGERS: SwapFingerVector[] = [
  { finger: 2, role: 'jump', fromString: 2, fromFret: 2, toString: 0, toFret: 3, landingOrder: 1, blockLabel: 'Base 2–1 · #1', note: 'Sobe para 6ª corda, casa 3 (dedo médio)' },
  { finger: 1, role: 'jump', fromString: 4, fromFret: 1, toString: 1, toFret: 2, landingOrder: 1, blockLabel: 'Base 2–1 · #1', note: 'Sobe para 5ª corda, casa 2 (dedo indicador)' },
  { finger: 3, role: 'jump', fromString: 1, fromFret: 3, toString: 4, toFret: 3, landingOrder: 2, note: 'Pula para 2ª corda, casa 3 (nota Ré, dedo 3)' },
  { finger: 4, role: 'jump', fromString: -1, fromFret: 0, toString: 5, toFret: 3, landingOrder: 2, note: 'Entra do ar na 1ª corda, casa 3 (dedo 4)' },
];

export const SwapXRaySVG: React.FC<SwapXRaySVGProps> = ({
  pairId,
  activeHighlight = null,
  gStyle: controlledGStyle,
  onChangeGStyle,
}) => {
  const [reversed, setReversed] = useState(false);
  // Side-by-side "Antes -> Depois" is default for instant clarity; "Ver com Setas" shows biomechanical trajectories
  const [viewMode, setViewMode] = useState<'side_by_side' | 'xray'>('side_by_side');
  const [localGStyle, setLocalGStyle] = useState<GChordStyle>('pincer');
  const [zoomOpen, setZoomOpen] = useState(false);

  const gStyle = controlledGStyle ?? localGStyle;
  const setGStyle = (next: GChordStyle) => {
    if (onChangeGStyle) onChangeGStyle(next);
    else setLocalGStyle(next);
  };

  const data = SWAP_XRAY_DATA[pairId] ?? SWAP_XRAY_DATA.pair_c_g;
  const isCG = data.id === 'pair_c_g';

  const effectiveToId = isCG
    ? gStyle === 'pincer'
      ? 'G_pincer'
      : gStyle === 'four_fingers'
        ? 'G_alt'
        : 'G'
    : data.toChordId;
  const effectiveFingers =
    isCG && gStyle === 'classic'
      ? CLASSIC_G_FINGERS
      : isCG && gStyle === 'four_fingers'
        ? FOUR_FINGER_G_FINGERS
        : data.fingers;

  const chordA = getChordById(reversed ? effectiveToId : data.fromChordId);
  const chordB = getChordById(reversed ? data.fromChordId : effectiveToId);
  if (!chordA || !chordB) return null;

  const baseFret = Math.max(1, Math.min(chordA.baseFret, chordB.baseFret));
  const maxFret = Math.max(
    baseFret + 3,
    ...chordA.frets.filter((f) => f > 0),
    ...chordB.frets.filter((f) => f > 0)
  );
  const numFrets = Math.max(4, Math.min(6, maxFret - baseFret + 1));

  // Generous viewBox & padding so #1/#2 labels, string names, fret numbers & borders NEVER clip
  const svgW = 460;
  const svgH = numFrets > 4 ? 310 : 284;
  const padLeft = 64;
  const padRight = 44;
  const padTop = 64;
  const padBottom = 34;
  const gridW = svgW - padLeft - padRight;
  const gridH = svgH - padTop - padBottom;
  const stepX = gridW / 5;
  const stepY = gridH / numFrets;

  const resolveVectorColor = (
    fromS: number,
    fromF: number,
    toS: number,
    toF: number
  ): { kind: 'pivot' | 'guide' | 'jump' | 'leave'; color: string } => {
    if (toS < 0 || toF <= 0) return { kind: 'leave', color: '#94A3B8' };
    if (fromS >= 0 && fromF > 0 && fromS === toS && fromF === toF) {
      return { kind: 'pivot', color: '#34D399' }; // green solid: same string + same fret
    }
    if (fromS >= 0 && fromF > 0 && fromS === toS && fromF !== toF) {
      return { kind: 'guide', color: '#FBBF24' }; // yellow dashed: strictly same string
    }
    return { kind: 'jump', color: '#38BDF8' }; // blue: cross-string jump or enters from air
  };

  // Determine which legend entries actually occur in this pair
  const resolvedList = effectiveFingers.map((fa) => {
    const fromS = reversed ? fa.toString : fa.fromString;
    const fromF = reversed ? fa.toFret : fa.fromFret;
    const toS = reversed ? fa.fromString : fa.toString;
    const toF = reversed ? fa.fromFret : fa.toFret;
    return { fa, fromS, fromF, toS, toF, ...resolveVectorColor(fromS, fromF, toS, toF) };
  });

  const hasPivot = resolvedList.some((r) => r.kind === 'pivot');
  const hasGuide = resolvedList.some((r) => r.kind === 'guide');
  const hasJump = resolvedList.some((r) => r.kind === 'jump');
  const hasLeave = resolvedList.some((r) => r.kind === 'leave');

  const isHighlightedA = activeHighlight === (reversed ? 'B' : 'A');
  const isHighlightedB = activeHighlight === (reversed ? 'A' : 'B');

  return (
    <div className="rounded-xl bg-[#10161F] border border-[#243040] p-4 space-y-3" data-testid="swap-xray">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-sm font-semibold text-[#F4F1EA]">
            Raio-X da Troca · {chordA.symbol} → {chordB.symbol}
          </h4>
          <p className="text-xs text-[#9BA6B2]">
            {isCG && gStyle === 'classic'
              ? 'Troca para G clássico (dedos 2-1-3)'
              : isCG && gStyle === 'four_fingers'
                ? 'Troca para G 4 dedos (com Ré dobrado na 2ª corda)'
                : data.protocolTitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1 bg-[#141B24] border border-[#243040] rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('side_by_side')}
              className={`h-8 px-2.5 rounded-md text-xs font-semibold cursor-pointer ${
                viewMode === 'side_by_side'
                  ? 'bg-[#FF8A00] text-[#0B0F14]'
                  : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
              }`}
            >
              Lado a Lado: Antes → Depois
            </button>
            <button
              type="button"
              onClick={() => setViewMode('xray')}
              className={`h-8 px-2.5 rounded-md text-xs font-semibold cursor-pointer ${
                viewMode === 'xray'
                  ? 'bg-[#FF8A00] text-[#0B0F14]'
                  : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
              }`}
            >
              Ver com Setas
            </button>
          </div>
          <button
            type="button"
            onClick={() => setReversed((r) => !r)}
            className="h-9 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs text-[#F4F1EA] hover:border-[#FF8A00] cursor-pointer"
          >
            Inverter ({chordB.symbol} → {chordA.symbol})
          </button>
          <button
            type="button"
            onClick={() => audioEngine.playChordSequence([chordA, chordB], 0.9)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#1B2431] border border-[#243040] text-xs text-[#F4F1EA] hover:border-[#FF8A00] cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-[#FF8A00]" aria-hidden="true" />
            Ouvir
          </button>
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            data-testid="swap-xray-ampliar"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#141B24] border border-[#243040] text-xs font-semibold text-[#38BDF8] hover:border-[#38BDF8] cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            Ampliar
          </button>
        </div>
      </div>

      {/* Pincer vs Classic vs 4-finger G toggle specifically for C ↔ G */}
      {isCG && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 bg-[#141B24] border border-[#243040] rounded-xl p-1.5">
          <button
            type="button"
            onClick={() => setGStyle('pincer')}
            className={`h-9 px-2.5 rounded-lg text-xs font-bold cursor-pointer ${
              gStyle === 'pincer'
                ? 'bg-[#FF8A00] text-[#0B0F14]'
                : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
            }`}
          >
            G em pinça 2–3–4
          </button>
          <button
            type="button"
            onClick={() => setGStyle('classic')}
            className={`h-9 px-2.5 rounded-lg text-xs font-bold cursor-pointer ${
              gStyle === 'classic'
                ? 'bg-[#38BDF8] text-[#0B0F14]'
                : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
            }`}
          >
            G clássico 1–2–3
          </button>
          <button
            type="button"
            onClick={() => setGStyle('four_fingers')}
            className={`h-9 px-2.5 rounded-lg text-xs font-bold cursor-pointer ${
              gStyle === 'four_fingers'
                ? 'bg-[#34D399] text-[#0B0F14]'
                : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
            }`}
          >
            G 4 dedos (com Ré na 2ª)
          </button>
        </div>
      )}

      {viewMode === 'side_by_side' ? (
        <div className="space-y-3 py-1">
          <div className="flex flex-wrap items-center justify-center gap-4">
            <div
              className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-colors ${
                isHighlightedA
                  ? 'bg-[#FF8A00]/15 border-[#FF8A00]'
                  : 'bg-[#141B24] border-[#243040]'
              }`}
            >
              <span className="text-[11px] font-mono uppercase text-[#9BA6B2]">
                {isHighlightedA ? 'TOQUE AGORA · Antes' : 'Antes'}
              </span>
              <ChordDiagramMini
                voicing={chordA}
                size="md"
                showIntervals={false}
                onPlay={() => audioEngine.playChord(chordA, { velocity: 0.45 })}
              />
              <span className="text-[11px] text-[#9BA6B2]">{chordA.label}</span>
            </div>

            <ArrowRight className="w-6 h-6 text-[#FF8A00] shrink-0" aria-hidden="true" />

            <div
              className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 transition-colors ${
                isHighlightedB
                  ? 'bg-[#FF8A00]/15 border-[#FF8A00]'
                  : 'bg-[#141B24] border-[#243040]'
              }`}
            >
              <span className="text-[11px] font-mono uppercase text-[#FF8A00]">
                {isHighlightedB ? 'TOQUE AGORA · Depois' : 'Depois'}
              </span>
              <ChordDiagramMini
                voicing={chordB}
                size="md"
                showIntervals={false}
                onPlay={() => audioEngine.playChord(chordB, { velocity: 0.45 })}
              />
              <span className="text-[11px] text-[#9BA6B2]">{chordB.label}</span>
            </div>
          </div>

          {/* Per-finger movement summary strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
            {resolvedList.map(({ fa, kind, color, fromS, fromF, toS, toF }) => {
              const tag =
                kind === 'pivot'
                  ? 'Fica parado'
                  : kind === 'guide'
                    ? 'Desliza na mesma corda'
                    : kind === 'leave'
                      ? `${fa.finger} × sai do acorde`
                      : fromS < 0
                        ? `Entra do ar · #${fa.landingOrder}`
                        : fa.blockLabel ?? `Pula · #${fa.landingOrder}`;
              const posText =
                kind === 'leave'
                  ? `${STRING_SHORT_TOP[fromS]} casa ${fromF} → solta`
                  : fromS < 0
                    ? `ar → ${STRING_SHORT_TOP[toS]} casa ${toF}`
                    : kind === 'pivot'
                      ? `${STRING_SHORT_TOP[toS]} casa ${toF}`
                      : `${STRING_SHORT_TOP[fromS]} Casa ${fromF} → ${STRING_SHORT_TOP[toS]} Casa ${toF}`;
              return (
                <div
                  key={`sum_${fa.finger}`}
                  className="rounded-lg bg-[#141B24] border border-[#243040] px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <span className="font-mono font-bold" style={{ color }}>
                    Dedo {fa.finger} · {tag}
                  </span>
                  <span className="font-mono text-[#9BA6B2]">{posText}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="w-full max-w-lg mx-auto h-auto block select-none"
          role="img"
          aria-label={`Raio-X de troca de ${chordA.symbol} para ${chordB.symbol}`}
        >
          <defs>
            <marker id="arrowJump" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill="#38BDF8" />
            </marker>
            <marker id="arrowGuide" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill="#FBBF24" />
            </marker>
          </defs>

          {/* Top string labels (6ª E – 1ª e) */}
          {STRING_SHORT_TOP.map((lbl, s) => (
            <text
              key={`sl_${s}`}
              x={padLeft + s * stepX}
              y={24}
              textAnchor="middle"
              fill="#9BA6B2"
              fontSize={10.5}
              fontWeight="600"
              fontFamily="IBM Plex Mono, monospace"
            >
              {lbl}
            </text>
          ))}

          {/* Nut */}
          {baseFret === 1 && (
            <line
              x1={padLeft - 2}
              y1={padTop}
              x2={padLeft + gridW + 2}
              y2={padTop}
              stroke="#F4F1EA"
              strokeWidth={4}
            />
          )}

          {/* Fret lines & fret numbers */}
          {Array.from({ length: numFrets + 1 }).map((_, f) => (
            <line
              key={f}
              x1={padLeft}
              y1={padTop + f * stepY}
              x2={padLeft + gridW}
              y2={padTop + f * stepY}
              stroke="#334155"
              strokeWidth={1.3}
            />
          ))}
          {Array.from({ length: numFrets }).map((_, f) => (
            <text
              key={`fn_${f}`}
              x={padLeft - 14}
              y={padTop + (f + 0.5) * stepY + 4}
              textAnchor="end"
              fill="#9BA6B2"
              fontSize={11.5}
              fontWeight="600"
              fontFamily="IBM Plex Mono, monospace"
            >
              {baseFret + f}ª
            </text>
          ))}

          {/* 6 Vertical strings */}
          {Array.from({ length: 6 }).map((_, s) => (
            <line
              key={s}
              x1={padLeft + s * stepX}
              y1={padTop}
              x2={padLeft + s * stepX}
              y2={padTop + gridH}
              stroke="#64748B"
              strokeWidth={Math.max(1, 2.2 - s * 0.2)}
            />
          ))}

          {/* Explicit translucent horizontal BARRE bars (origin ghost + target highlight) */}
          {chordA.barre && (() => {
            const rel = chordA.barre.fret - baseFret;
            if (rel < 0 || rel >= numFrets) return null;
            const x1 = padLeft + chordA.barre.fromString * stepX - 11;
            const x2 = padLeft + chordA.barre.toString * stepX + 11;
            const cy = padTop + (rel + 0.5) * stepY;
            const isSameAsTarget =
              chordB.barre &&
              chordB.barre.fret === chordA.barre.fret &&
              chordB.barre.fromString === chordA.barre.fromString &&
              chordB.barre.toString === chordA.barre.toString;
            if (isSameAsTarget) return null;
            return (
              <rect
                x={x1}
                y={cy - 11}
                width={x2 - x1}
                height={22}
                rx={11}
                fill="#94A3B8"
                fillOpacity={0.14}
                stroke="#94A3B8"
                strokeOpacity={0.55}
                strokeWidth={1.3}
                strokeDasharray="4 3"
              />
            );
          })()}
          {chordB.barre && (() => {
            const rel = chordB.barre.fret - baseFret;
            if (rel < 0 || rel >= numFrets) return null;
            const x1 = padLeft + chordB.barre.fromString * stepX - 12;
            const x2 = padLeft + chordB.barre.toString * stepX + 12;
            const cy = padTop + (rel + 0.5) * stepY;
            const midX = (x1 + x2) / 2;
            const labelY = rel === 0 ? 43 : cy - 18;
            return (
              <g data-testid="xray-barre-bar">
                <rect
                  x={x1}
                  y={cy - 13}
                  width={x2 - x1}
                  height={26}
                  rx={13}
                  fill="#FF8A00"
                  fillOpacity={0.22}
                  stroke="#FF8A00"
                  strokeOpacity={0.85}
                  strokeWidth={2}
                />
                <text
                  x={midX}
                  y={labelY}
                  textAnchor="middle"
                  fill="#FDBA74"
                  stroke="#10161F"
                  strokeWidth={3.5}
                  style={{ paintOrder: 'stroke' }}
                  fontSize={9.5}
                  fontWeight="700"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  Pestana · dedo 1 (casa {chordB.barre.fret})
                </text>
              </g>
            );
          })()}

          {/* Dashed destination rings */}
          {chordB.frets.map((fret, s) => {
            if (fret <= 0) return null;
            const rel = fret - baseFret;
            if (rel < 0 || rel >= numFrets) return null;
            return (
              <circle
                key={`dest_${s}`}
                cx={padLeft + s * stepX}
                cy={padTop + (rel + 0.5) * stepY}
                r={12}
                fill="none"
                stroke="#64748B"
                strokeWidth={1.5}
                strokeDasharray="3 2"
              />
            );
          })}

          {/* Finger vectors */}
          {resolvedList.map(({ fa, fromS, fromF, toS, toF, kind, color }) => {
            // Exiting finger: leaves the chord (e.g. finger 1 leaving 2ª B in C -> G)
            if (kind === 'leave') {
              if (fromS < 0 || fromF <= 0) return null;
              const lx = padLeft + fromS * stepX;
              const ly = padTop + (fromF - baseFret + 0.5) * stepY;
              return (
                <g key={`fv_leave_${fa.finger}`} data-testid={`xray-leave-${fa.finger}`}>
                  <circle
                    cx={lx}
                    cy={ly}
                    r={11.5}
                    fill="#141B24"
                    stroke="#94A3B8"
                    strokeWidth={1.8}
                    strokeDasharray="3 2"
                  />
                  <text
                    x={lx}
                    y={ly + 3.5}
                    textAnchor="middle"
                    fill="#94A3B8"
                    fontSize={10.5}
                    fontWeight="700"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {fa.finger}
                  </text>
                  <text
                    x={lx}
                    y={ly + 22}
                    textAnchor="middle"
                    fill="#94A3B8"
                    stroke="#10161F"
                    strokeWidth={3}
                    style={{ paintOrder: 'stroke' }}
                    fontSize={9}
                    fontWeight="700"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {fa.finger} × sai
                  </text>
                </g>
              );
            }

            if (toS < 0 || toF <= 0) return null;
            const tx = padLeft + toS * stepX;
            const ty = padTop + (toF - baseFret + 0.5) * stepY;
            const edgeAnchor = toS === 0 ? 'start' : toS === 5 ? 'end' : 'middle';

            // Enters from air (did not exist in chord A)
            if (fromS < 0 || fromF <= 0) {
              const hasSameFretBlock = resolvedList.some(
                (other) =>
                  other.fa.finger !== fa.finger &&
                  other.toF === toF &&
                  Math.abs(other.toS - toS) <= 1 &&
                  Boolean(other.fa.blockLabel)
              );
              return (
                <g key={`fv_${fa.finger}`} data-testid={`xray-air-${fa.finger}`}>
                  <circle cx={tx} cy={ty} r={13} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={2.2} />
                  <text
                    x={tx}
                    y={ty + 4}
                    textAnchor="middle"
                    fill="#F4F1EA"
                    fontSize={11}
                    fontWeight="700"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {fa.finger}
                  </text>
                  <text
                    x={tx}
                    y={hasSameFretBlock ? ty + 23 : ty - 17}
                    textAnchor={edgeAnchor}
                    fill={color}
                    stroke="#10161F"
                    strokeWidth={3}
                    style={{ paintOrder: 'stroke' }}
                    fontSize={9.2}
                    fontWeight="700"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    entra do ar · #{fa.landingOrder}
                  </text>
                </g>
              );
            }

            const fx = padLeft + fromS * stepX;
            const fy = padTop + (fromF - baseFret + 0.5) * stepY;
            const isSame = kind === 'pivot';
            // Deduplicate identical blockLabel when 2 adjacent same-fret fingers share the same block
            const sameBlockSiblings = fa.blockLabel
              ? resolvedList.filter(
                  (other) =>
                    other.kind === kind &&
                    other.fromS >= 0 &&
                    other.fa.blockLabel === fa.blockLabel &&
                    other.toF === toF
                )
              : [];
            const isSecondarySibling =
              sameBlockSiblings.length > 1 && sameBlockSiblings[0]?.fa.finger !== fa.finger;
            const blockCenterX =
              sameBlockSiblings.length > 1 && !isSecondarySibling
                ? padLeft +
                  ((Math.min(...sameBlockSiblings.map((o) => o.toS)) +
                    Math.max(...sameBlockSiblings.map((o) => o.toS))) /
                    2) *
                    stepX
                : tx;
            const moveLabel = fa.blockLabel ?? `#${fa.landingOrder}`;

            return (
              <g key={`fv_${fa.finger}`}>
                {!isSame && (
                  <line
                    x1={fx}
                    y1={fy}
                    x2={tx}
                    y2={ty}
                    stroke={color}
                    strokeWidth={2.6}
                    strokeDasharray={kind === 'guide' ? '6 4' : undefined}
                    markerEnd={kind === 'guide' ? 'url(#arrowGuide)' : 'url(#arrowJump)'}
                  />
                )}
                <circle
                  cx={fx}
                  cy={fy}
                  r={isSame ? 13.5 : 10.5}
                  fill={isSame ? color : '#141B24'}
                  stroke={color}
                  strokeWidth={2.2}
                />
                <text
                  x={fx}
                  y={fy + 3.8}
                  textAnchor="middle"
                  fill={isSame ? '#0B0F14' : '#F4F1EA'}
                  fontSize={10.5}
                  fontWeight="700"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {fa.finger}
                </text>
                {!isSame && !isSecondarySibling && (
                  <text
                    x={sameBlockSiblings.length > 1 ? blockCenterX : tx}
                    y={ty - 16}
                    textAnchor={sameBlockSiblings.length > 1 ? 'middle' : edgeAnchor}
                    fill={color}
                    stroke="#10161F"
                    strokeWidth={3}
                    style={{ paintOrder: 'stroke' }}
                    fontSize={9.2}
                    fontWeight="700"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {moveLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}

      {/* Strictly accurate PT-BR legend */}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium">
        {hasPivot && <span className="text-[#34D399]">● Fica parado (verde · mesma corda e casa)</span>}
        {hasGuide && <span className="text-[#FBBF24]">┄ Desliza na mesma corda (amarelo)</span>}
        {hasJump && <span className="text-[#38BDF8]">→ Levanta e pula / muda de corda (azul)</span>}
        {hasLeave && <span className="text-[#94A3B8]">× Sai do acorde (cinza)</span>}
      </div>

      {/* Chord diagram symbols legend (× / ○ / T) */}
      <div
        className="rounded-lg bg-[#141B24] border border-[#243040] px-3 py-2 text-[11px] text-[#9BA6B2] flex flex-wrap gap-x-4 gap-y-1"
        data-testid="swap-xray-chord-legend"
      >
        <span>
          <strong className="font-mono text-[#F4F1EA]">×</strong> = não tocar (corda muda)
        </span>
        <span>
          <strong className="font-mono text-[#F4F1EA]">○</strong> = corda solta
        </span>
        <span>
          <strong className="font-mono text-[#FF8A00]">T</strong> = tônica (nota que dá nome ao acorde)
        </span>
      </div>

      {isCG && (
        <details
          className="rounded-lg bg-[#141B24]/70 border border-[#243040] px-3 py-2 text-xs text-[#CBD5E1] leading-relaxed group"
          data-testid="g-voicing-explanation"
        >
          <summary className="flex items-center justify-between font-semibold text-[#34D399] cursor-pointer list-none">
            <span>Por que funciona?</span>
            <ChevronDown
              className="w-4 h-4 transition-transform group-open:rotate-180 shrink-0"
              aria-hidden="true"
            />
          </summary>
          <p className="mt-2 pt-2 border-t border-[#243040]">
            <strong className="text-[#34D399]">Por que G com 3 e 4 dedos são o mesmo acorde?</strong>{' '}
            Todo Sol maior (G) usa só a tríade <strong>G–B–D</strong>. Na versão de 3 dedos, a 2ª corda fica solta (<strong>B</strong>) e a pinça 2–3 facilita o C ↔ G; na de 4 dedos, o dedo 3 prende a casa 3 da 2ª corda (dobrando o <strong>D</strong>), deixando o som mais cheio e preparando pontes para D, C9 e Em7.
          </p>
        </details>
      )}

      <p className="text-xs text-[#F4F1EA] leading-relaxed">
        {isCG && gStyle === 'classic'
          ? 'No G clássico, os dedos 2-1-3 substituem a forma do C. Prefira a pinça 2-3-4 quando vier direto de C!'
          : isCG && gStyle === 'four_fingers'
            ? 'No G de 4 dedos, suba 2 e 1 para os bordões e ancore 3 e 4 juntos na casa 3 das cordas 2ª e 1ª.'
            : data.protocolTip}{' '}
        {!(isCG && (gStyle === 'classic' || gStyle === 'four_fingers')) && (
          <span className="text-[#9BA6B2]">{data.landingTip}</span>
        )}
      </p>

      <DiagramZoomModal
        isOpen={zoomOpen}
        onClose={() => setZoomOpen(false)}
        title={`Raio-X Ampliado · ${chordA.symbol} → ${chordB.symbol}`}
        subtitle={viewMode === 'side_by_side' ? 'Clique em qualquer diagrama para ouvir o acorde' : 'Setas de movimento dedo a dedo'}
        showChordLegend
        renderContent={() =>
          viewMode === 'side_by_side' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full">
              <div className="rounded-xl bg-[#10161F] border border-[#243040] p-4 flex flex-col items-center gap-2">
                <span className="text-xs font-mono uppercase text-[#9BA6B2]">Antes · {chordA.symbol}</span>
                <ChordDiagramMini
                  voicing={chordA}
                  fluid
                  showIntervals={false}
                  className="w-full"
                  onPlay={() => audioEngine.playChord(chordA, { velocity: 0.45 })}
                />
                <span className="text-xs text-[#9BA6B2] text-center">{chordA.label}</span>
              </div>
              <div className="rounded-xl bg-[#10161F] border border-[#FF8A00]/45 p-4 flex flex-col items-center gap-2">
                <span className="text-xs font-mono uppercase text-[#FF8A00]">Depois · {chordB.symbol}</span>
                <ChordDiagramMini
                  voicing={chordB}
                  fluid
                  showIntervals={false}
                  className="w-full"
                  onPlay={() => audioEngine.playChord(chordB, { velocity: 0.45 })}
                />
                <span className="text-xs text-[#9BA6B2] text-center">{chordB.label}</span>
              </div>
            </div>
          ) : (
            <svg
              viewBox={`0 0 ${svgW} ${svgH}`}
              className="w-full mx-auto h-auto block select-none bg-[#10161F] rounded-xl border border-[#243040] p-2"
              role="img"
              aria-label={`Raio-X ampliado de troca de ${chordA.symbol} para ${chordB.symbol}`}
            >
              <defs>
                <marker id="arrowJumpZoom" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 Z" fill="#38BDF8" />
                </marker>
                <marker id="arrowGuideZoom" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto">
                  <path d="M0,0 L8,4 L0,8 Z" fill="#FBBF24" />
                </marker>
              </defs>
              {STRING_SHORT_TOP.map((lbl, s) => (
                <text key={`zsl_${s}`} x={padLeft + s * stepX} y={24} textAnchor="middle" fill="#9BA6B2" fontSize={10.5} fontWeight="600" fontFamily="IBM Plex Mono, monospace">
                  {lbl}
                </text>
              ))}
              {baseFret === 1 && (
                <line x1={padLeft - 2} y1={padTop} x2={padLeft + gridW + 2} y2={padTop} stroke="#F4F1EA" strokeWidth={4} />
              )}
              {Array.from({ length: numFrets + 1 }).map((_, f) => (
                <line key={`zf_${f}`} x1={padLeft} y1={padTop + f * stepY} x2={padLeft + gridW} y2={padTop + f * stepY} stroke="#334155" strokeWidth={1.3} />
              ))}
              {Array.from({ length: numFrets }).map((_, f) => (
                <text key={`zfn_${f}`} x={padLeft - 14} y={padTop + (f + 0.5) * stepY + 4} textAnchor="end" fill="#9BA6B2" fontSize={11.5} fontWeight="600" fontFamily="IBM Plex Mono, monospace">
                  {baseFret + f}ª
                </text>
              ))}
              {Array.from({ length: 6 }).map((_, s) => (
                <line key={`zs_${s}`} x1={padLeft + s * stepX} y1={padTop} x2={padLeft + s * stepX} y2={padTop + gridH} stroke="#64748B" strokeWidth={Math.max(1, 2.2 - s * 0.2)} />
              ))}
              {chordB.barre && (() => {
                const rel = chordB.barre.fret - baseFret;
                if (rel < 0 || rel >= numFrets) return null;
                const x1 = padLeft + chordB.barre.fromString * stepX - 12;
                const x2 = padLeft + chordB.barre.toString * stepX + 12;
                const cy = padTop + (rel + 0.5) * stepY;
                return (
                  <rect x={x1} y={cy - 13} width={x2 - x1} height={26} rx={13} fill="#FF8A00" fillOpacity={0.22} stroke="#FF8A00" strokeOpacity={0.85} strokeWidth={2} />
                );
              })()}
              {resolvedList.map(({ fa, fromS, fromF, toS, toF, kind, color }) => {
                if (kind === 'leave' || toS < 0 || toF <= 0) return null;
                const tx = padLeft + toS * stepX;
                const ty = padTop + (toF - baseFret + 0.5) * stepY;
                if (fromS < 0 || fromF <= 0) {
                  return (
                    <g key={`zfv_${fa.finger}`}>
                      <circle cx={tx} cy={ty} r={13} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={2.2} />
                      <text x={tx} y={ty + 4} textAnchor="middle" fill="#F4F1EA" fontSize={11} fontWeight="700" fontFamily="IBM Plex Mono, monospace">{fa.finger}</text>
                    </g>
                  );
                }
                const fx = padLeft + fromS * stepX;
                const fy = padTop + (fromF - baseFret + 0.5) * stepY;
                const isSame = kind === 'pivot';
                return (
                  <g key={`zfv_${fa.finger}`}>
                    {!isSame && (
                      <line x1={fx} y1={fy} x2={tx} y2={ty} stroke={color} strokeWidth={2.6} strokeDasharray={kind === 'guide' ? '6 4' : undefined} markerEnd={kind === 'guide' ? 'url(#arrowGuideZoom)' : 'url(#arrowJumpZoom)'} />
                    )}
                    <circle cx={fx} cy={fy} r={isSame ? 13.5 : 10.5} fill={isSame ? color : '#141B24'} stroke={color} strokeWidth={2.2} />
                    <text x={fx} y={fy + 3.8} textAnchor="middle" fill={isSame ? '#0B0F14' : '#F4F1EA'} fontSize={10.5} fontWeight="700" fontFamily="IBM Plex Mono, monospace">{fa.finger}</text>
                  </g>
                );
              })}
            </svg>
          )
        }
      />
    </div>
  );
};
