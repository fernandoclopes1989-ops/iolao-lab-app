import React, { useState } from 'react';
import { ArrowRight, Play, Volume2 } from 'lucide-react';
import { MORPH_GROUPS, computeChordNotes, getChordById } from '../../data/chords';
import { ROLE_COLORS } from '../../data/musicTheory';
import { audioEngine } from '../../engine/audioEngine';

export const ChordMorphSVG: React.FC = () => {
  const [groupId, setGroupId] = useState(MORPH_GROUPS[0].id);
  const [stepIdx, setStepIdx] = useState(0);
  const [prevIdx, setPrevIdx] = useState(0);

  const group = MORPH_GROUPS.find((g) => g.id === groupId) ?? MORPH_GROUPS[0];
  const currStep = group.steps[Math.min(stepIdx, group.steps.length - 1)];
  const prevStep = group.steps[Math.min(prevIdx, group.steps.length - 1)];
  const currChord = getChordById(currStep.chordId)!;
  const prevChord = getChordById(prevStep.chordId)!;

  const currNotes = computeChordNotes(currChord);
  const noteByString = new Map(currNotes.map((n) => [n.stringIndex, n]));

  const minDisplayFret = Math.min(
    ...group.steps
      .map((s) => getChordById(s.chordId)?.baseFret ?? 1)
      .filter((f) => f > 0)
  );
  const startFret = Math.max(1, minDisplayFret);
  const numFrets = 4;

  const svgW = 360;
  const svgH = 225;
  const padX = 56;
  const padTop = 44;
  const gridW = svgW - padX * 2;
  const gridH = 148;
  const stepX = gridW / 5;
  const stepY = gridH / numFrets;

  const handleSelectGroup = (id: string) => {
    setGroupId(id);
    setPrevIdx(0);
    setStepIdx(0);
  };

  const handleSelectStep = (idx: number) => {
    const oldChord = getChordById(group.steps[stepIdx].chordId);
    const newChord = getChordById(group.steps[idx].chordId);
    setPrevIdx(stepIdx);
    setStepIdx(idx);
    if (oldChord && newChord && idx !== stepIdx) {
      audioEngine.playChordSequence([oldChord, newChord], 0.85);
    } else if (newChord) {
      audioEngine.playChord(newChord);
    }
  };

  const handlePlayCompare = () => {
    if (prevChord.id !== currChord.id) {
      audioEngine.playChordSequence([prevChord, currChord], 0.9);
    } else {
      audioEngine.playChord(currChord);
    }
  };

  return (
    <div className="space-y-4">
      {/* Group switcher */}
      <div className="flex flex-wrap gap-2">
        {MORPH_GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => handleSelectGroup(g.id)}
            className={`px-3 h-10 rounded-lg text-xs sm:text-sm font-medium border transition-colors cursor-pointer ${
              g.id === groupId
                ? 'bg-[#FF8A00] text-[#0B0F14] border-[#FF8A00]'
                : 'bg-[#141B24] text-[#F4F1EA] border-[#243040] hover:border-[#FF8A00]/60'
            }`}
          >
            {g.title}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: animated SVG stage */}
        <div className="lg:col-span-7 rounded-2xl bg-[#10161F] border border-[#243040] p-4">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div>
              <h3 className="text-lg font-semibold text-[#F4F1EA]">
                {currChord.symbol}{' '}
                <span className="text-xs font-normal text-[#9BA6B2]">
                  · {currStep.changedDegree}
                </span>
              </h3>
            </div>
            <button
              type="button"
              onClick={handlePlayCompare}
              className="inline-flex items-center gap-1.5 px-3 h-9 rounded-lg bg-[#1B2431] border border-[#243040] text-xs font-medium text-[#F4F1EA] hover:border-[#FF8A00] cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-[#FF8A00]" aria-hidden="true" />
              {prevChord.id !== currChord.id
                ? `Ouvir ${prevChord.symbol} → ${currChord.symbol}`
                : `Ouvir ${currChord.symbol}`}
            </button>
          </div>

          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full max-w-md mx-auto h-auto block select-none"
            role="img"
            aria-label={`Transformação animada para ${currChord.symbol}`}
          >
            {/* Nut or base fret */}
            {startFret === 1 ? (
              <line
                x1={padX - 2}
                y1={padTop}
                x2={padX + gridW + 2}
                y2={padTop}
                stroke="#F4F1EA"
                strokeWidth={4}
              />
            ) : (
              <text
                x={padX - 14}
                y={padTop + stepY * 0.65}
                textAnchor="end"
                fill="#9BA6B2"
                fontSize={13}
                fontFamily="IBM Plex Mono, monospace"
              >
                {startFret}ª casa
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
                strokeWidth={1.5}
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
                strokeWidth={Math.max(1, 2.3 - s * 0.25)}
              />
            ))}

            {/* Animated Barre */}
            {currChord.barre &&
              currChord.barre.fret >= startFret &&
              currChord.barre.fret < startFret + numFrets && (
                <rect
                  x={padX + currChord.barre.fromString * stepX - 14}
                  y={padTop + (currChord.barre.fret - startFret + 0.5) * stepY - 14}
                  width={
                    (currChord.barre.toString - currChord.barre.fromString) * stepX + 28
                  }
                  height={28}
                  rx={14}
                  fill="#FF8A00"
                  fillOpacity={0.22}
                  stroke="#FF8A00"
                  strokeWidth={1.6}
                  style={{ transition: 'all 320ms cubic-bezier(0.16, 1, 0.3, 1)' }}
                />
              )}

            {/* Open / Mute indicators */}
            {currChord.frets.map((fret, s) => {
              const x = padX + s * stepX;
              const y = padTop - 16;
              if (fret < 0) {
                return (
                  <text
                    key={`m_${s}`}
                    x={x}
                    y={y + 4}
                    textAnchor="middle"
                    fill="#9BA6B2"
                    fontSize={13}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    ×
                  </text>
                );
              }
              if (fret === 0) {
                const n = noteByString.get(s);
                const role = n ? ROLE_COLORS[n.role] : ROLE_COLORS.tonic;
                return (
                  <g key={`o_${s}`}>
                    <circle
                      cx={x}
                      cy={y}
                      r={6.5}
                      fill="none"
                      stroke={role.fill}
                      strokeWidth={2}
                    />
                    <text
                      x={x}
                      y={y - 11}
                      textAnchor="middle"
                      fill={role.stroke}
                      fontSize={9.5}
                      fontWeight="700"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {n?.intervalLabel}
                    </text>
                  </g>
                );
              }
              return null;
            })}

            {/* Moving / Anchored / Lifting Finger Dots (persistent keys for true slide & fade animation) */}
            {Array.from({ length: 6 }).map((_, s) => {
              const currFret = currChord.frets[s];
              const prevFret = prevChord.frets[s];
              const currRel = currFret > 0 ? currFret - startFret : -1;
              const prevRel = prevFret > 0 ? prevFret - startFret : -1;
              const isVisibleNow = currRel >= 0 && currRel < numFrets;
              const wasVisibleBefore = prevRel >= 0 && prevRel < numFrets;
              if (!isVisibleNow && !wasVisibleBefore) return null;

              const targetRel = isVisibleNow ? currRel : prevRel;
              const x = padX + s * stepX;
              const y = padTop + (targetRel + 0.5) * stepY;
              const wasSame = prevFret === currFret;
              const isLifting = !isVisibleNow && wasVisibleBefore;
              const n = noteByString.get(s);
              const role = n ? ROLE_COLORS[n.role] : ROLE_COLORS.tonic;

              return (
                <g
                  key={`dot_${s}`}
                  style={{
                    transform: `translate(${x}px, ${isLifting ? y - 16 : y}px)`,
                    opacity: isVisibleNow ? 1 : 0,
                    transformBox: 'view-box',
                    transition:
                      'transform 360ms cubic-bezier(0.16, 1, 0.3, 1), opacity 280ms ease-out',
                    pointerEvents: 'none',
                  }}
                >
                  <circle
                    cx={0}
                    cy={0}
                    r={wasSame ? 13 : 15}
                    fill={isLifting ? '#475569' : role.fill}
                    stroke={wasSame ? role.stroke : '#F4F1EA'}
                    strokeWidth={wasSame ? 1.5 : 2.6}
                    style={{ transition: 'fill 260ms ease, r 260ms ease, stroke 260ms ease' }}
                  />
                  {!isLifting && (
                    <>
                      <text
                        x={0}
                        y={4}
                        textAnchor="middle"
                        fill={role.text}
                        fontSize={10.5}
                        fontWeight="700"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {n?.intervalLabel}
                      </text>
                      <text
                        x={0}
                        y={24}
                        textAnchor="middle"
                        fill="#9BA6B2"
                        fontSize={9}
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {n?.noteName}
                      </text>
                    </>
                  )}
                </g>
              );
            })}
          </svg>

          <p className="mt-3 text-sm text-[#F4F1EA] leading-relaxed text-center">
            {currStep.moodNote}
          </p>
          <p className="mt-1 text-xs text-[#9BA6B2] text-center">
            {prevChord.id !== currChord.id
              ? 'Borda branca destacada = nota/dedo que acabou de mudar · Demais permanecem ancorados.'
              : 'Clique em outro acorde da família para animar a transformação.'}
          </p>
        </div>

        {/* Right: Step selector */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="text-xs text-[#9BA6B2] mb-1">{group.description}</div>
          {group.steps.map((st, idx) => {
            const active = idx === stepIdx;
            return (
              <button
                key={st.chordId}
                type="button"
                onClick={() => handleSelectStep(idx)}
                className={`w-full text-left rounded-xl p-3 border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                  active
                    ? 'bg-[#1B2431] border-[#FF8A00]'
                    : 'bg-[#141B24] border-[#243040] hover:border-[#475569]'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-base text-[#F4F1EA]">
                      {st.label}
                    </span>
                    <span className="text-xs text-[#9BA6B2]">{st.changedDegree}</span>
                  </div>
                  <p className="text-xs text-[#9BA6B2] mt-0.5 line-clamp-2">{st.moodNote}</p>
                </div>
                {active ? (
                  <Play className="w-4 h-4 text-[#FF8A00] shrink-0" aria-hidden="true" />
                ) : (
                  <ArrowRight className="w-4 h-4 text-[#9BA6B2] shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
