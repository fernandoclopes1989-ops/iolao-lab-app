import { useEffect, useRef } from 'react';
import { BuiltSoloDrill, SoloGuideMode, SoloLabelMode, SoloNoteEvent } from './soloTypes';
import { STRING_LABELS_PT, STRING_LETTERS } from './soloDrills';
import { soloAudioEngine } from './soloAudioEngine';

interface SoloHighwayCanvasProps {
  drill: BuiltSoloDrill;
  labelMode: SoloLabelMode;
  guideMode: SoloGuideMode;
  isPlaying: boolean;
}

/** Progressive real-guitar thickness (1ª Mi thin nylon -> 6ª Mi thick wound bass). */
const STRING_WIDTHS = [1.0, 1.35, 1.75, 2.35, 3.0, 3.75] as const;

/** Subtle material tint: treble nylon (cool silver) vs bass wound (warm bronze). */
const STRING_COLORS = [
  'rgba(226, 232, 240, 0.34)',
  'rgba(226, 232, 240, 0.31)',
  'rgba(226, 232, 240, 0.28)',
  'rgba(217, 179, 130, 0.34)',
  'rgba(217, 179, 130, 0.39)',
  'rgba(217, 179, 130, 0.45)',
] as const;

const STRING_ACTIVE_COLORS = [
  'rgba(248, 250, 252, 0.85)',
  'rgba(248, 250, 252, 0.85)',
  'rgba(248, 250, 252, 0.85)',
  'rgba(251, 191, 36, 0.82)',
  'rgba(251, 191, 36, 0.86)',
  'rgba(251, 191, 36, 0.92)',
] as const;

/**
 * Unified semantic color palette across Highway, Fretboard, TOQUE AGORA & Legend:
 * - T (Tônica): Amber (#FF8A00)
 * - 3 / b3 / 5 (Chord tones): Sky blue (#38BDF8)
 * - Other scale notes: Neutral slate (#64748B)
 * - Target note (isTargetNote): Bright golden ring + ★ ALVO pill (#FBBF24)
 */
const FINGER_SHORT = ['SOLTA', 'Ind', 'Méd', 'Ane', 'Mín'] as const;

function formatHighwayLabel(
  ev: SoloNoteEvent,
  mode: SoloLabelMode,
  blockWidth: number
): string {
  if (mode === 'notes') return ev.noteName;
  if (mode === 'fret_finger') {
    if (ev.fret === 0) return 'SOLTA';
    const fingerName = FINGER_SHORT[ev.finger] ?? '';
    return blockWidth >= 62 && fingerName ? `${ev.fret} · ${fingerName}` : String(ev.fret);
  }
  return ev.degree;
}

function getRoleColors(role: SoloNoteEvent['role']): {
  fill: string;
  border: string;
  text: string;
} {
  switch (role) {
    case 'root':
      return { fill: 'rgba(255, 138, 0, 0.96)', border: '#FDBA74', text: '#0B0F14' };
    case 'chordTone':
      return { fill: 'rgba(56, 189, 248, 0.95)', border: '#BAE6FD', text: '#0B0F14' };
    default:
      return { fill: 'rgba(92, 112, 138, 0.96)', border: '#CBD5E1', text: '#F8FAFC' };
  }
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

export function SoloHighwayCanvas({
  drill,
  labelMode,
  guideMode,
  isPlaying,
}: SoloHighwayCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({ drill, labelMode, guideMode, isPlaying });

  useEffect(() => {
    propsRef.current = { drill, labelMode, guideMode, isPlaying };
  }, [drill, labelMode, guideMode, isPlaying]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let width = 800;
    let height = 240;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(300, Math.floor(rect.width));
      height = Math.max(140, Math.floor(rect.height));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;

    const render = () => {
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const { drill: activeDrill, labelMode: mode, guideMode: gMode } = propsRef.current;
      const snap = soloAudioEngine.getTransportSnapshot();

      // Clear background
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#0E141C';
      ctx.fillRect(0, 0, width, height);

      // Fixed opaque left column width so note bars NEVER cover string names
      const leftPad = width < 520 ? 68 : 88;
      const rightPad = 14;
      const topPad = 48;
      const bottomPad = 20;
      const innerH = height - topPad - bottomPad;
      const laneGap = innerH / 5;
      const playheadX = leftPad + (width - leftPad - rightPad) * 0.2;
      const visibleBeatsAhead = 4.5;
      const pixelsPerBeat = (width - playheadX - rightPad) / visibleBeatsAhead;

      const currentBeat = snap.isPlaying && !snap.isCountIn ? snap.loopBeat : 0;

      // === CLIPPED SCROLLABLE LANE AREA (strictly right of leftPad) ===
      ctx.save();
      ctx.beginPath();
      ctx.rect(leftPad, 0, width - leftPad, height);
      ctx.clip();

      // 1) Vertical beat & bar grid
      const startBeatDraw = Math.floor(currentBeat - 1.5);
      const endBeatDraw = Math.ceil(currentBeat + visibleBeatsAhead + 1);

      for (let b = startBeatDraw; b <= endBeatDraw; b++) {
        const x = playheadX + (b - currentBeat) * pixelsPerBeat;
        if (x < leftPad || x > width - rightPad) continue;
        const wrappedBarBeat =
          ((b % activeDrill.beatsPerBar) + activeDrill.beatsPerBar) % activeDrill.beatsPerBar;
        const isBarLine = wrappedBarBeat === 0;

        ctx.beginPath();
        ctx.moveTo(x, topPad - 10);
        ctx.lineTo(x, height - bottomPad + 6);
        ctx.strokeStyle = isBarLine ? 'rgba(244, 241, 234, 0.24)' : 'rgba(148, 163, 184, 0.09)';
        ctx.lineWidth = isBarLine ? 1.5 : 1;
        ctx.stroke();

        if (isBarLine) {
          const wrappedBarIdx =
            ((Math.floor(b / activeDrill.beatsPerBar) % activeDrill.bars) + activeDrill.bars) %
            activeDrill.bars;
          const barNum = wrappedBarIdx + 1;
          const barChord = activeDrill.chords[wrappedBarIdx]?.symbol ?? '';
          const barLabel = barChord ? `C${barNum} · ${barChord}` : `C${barNum}`;
          ctx.fillStyle = '#CBD5E1';
          ctx.font = '700 10.5px "IBM Plex Mono", monospace';
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillText(barLabel, x + 6, topPad - 15);
        }
      }

      // 2) 6 Horizontal string lines (1ª Mi thin nylon top -> 6ª Mi thick bass bottom)
      for (let s = 0; s < 6; s++) {
        const y = topPad + s * laneGap;
        const isStrActive = snap.activeEvent?.stringIndex === s;
        ctx.beginPath();
        ctx.moveTo(leftPad, y);
        ctx.lineTo(width - rightPad, y);
        ctx.strokeStyle = isStrActive ? STRING_ACTIVE_COLORS[s] : STRING_COLORS[s];
        ctx.lineWidth = isStrActive ? STRING_WIDTHS[s] + 0.8 : STRING_WIDTHS[s];
        ctx.stroke();
      }

      // 3) Scrolling note blocks
      const blockH = Math.max(22, Math.min(30, laneGap * 0.78));
      const totalBeats = activeDrill.totalBeats;

      for (const offsetCycle of [-1, 0, 1]) {
        for (const ev of activeDrill.events) {
          if (ev.technique === 'rest') continue;
          const evBeat = ev.beat + offsetCycle * totalBeats;
          const relBeat = evBeat - currentBeat;
          const x = playheadX + relBeat * pixelsPerBeat;
          const w = Math.max(38, ev.durationBeats * pixelsPerBeat - 4);

          if (x + w < leftPad || x > width - rightPad) continue;

          const yCenter = topPad + ev.stringIndex * laneGap;
          const y = yCenter - blockH / 2;
          const isCurrent =
            snap.isPlaying &&
            !snap.isCountIn &&
            relBeat <= 0.02 &&
            relBeat + ev.durationBeats >= 0;
          const isPast = relBeat < -0.15;
          const colors = getRoleColors(ev.role);

          ctx.save();
          if (ev.isTargetNote || isCurrent) {
            ctx.shadowColor = isCurrent ? colors.fill : '#FBBF24';
            ctx.shadowBlur = isCurrent ? 18 : 11;
          }

          drawRoundedRect(ctx, x, y, w, blockH, 8);
          ctx.fillStyle = isPast ? '#273446' : colors.fill;
          ctx.globalAlpha = isCurrent ? 1 : isPast ? 0.88 : 0.96;
          ctx.fill();

          // Border: Target notes get bright golden ring; active note gets crisp white ring
          ctx.lineWidth = isCurrent ? 2.4 : ev.isTargetNote ? 2.3 : 1.2;
          ctx.strokeStyle = isCurrent
            ? '#FFFFFF'
            : isPast
              ? colors.fill
              : ev.isTargetNote
                ? '#FBBF24'
                : colors.border;
          ctx.stroke();

          // Open string subtle dashed amber outer cue
          if (ev.fret === 0 && !isPast) {
            ctx.beginPath();
            ctx.setLineDash([4, 2.5]);
            drawRoundedRect(ctx, x - 2.5, y - 2.5, w + 5, blockH + 5, 9.5);
            ctx.strokeStyle = '#FDE047';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.setLineDash([]);
          }
          ctx.restore();

          // Note label inside block (crisp & high contrast, even after passing playhead)
          const label = formatHighwayLabel(ev, mode, w);
          ctx.fillStyle = isPast ? '#F1F5F9' : colors.text;
          ctx.globalAlpha = isPast ? 0.92 : 1;
          ctx.font =
            mode === 'fret_finger'
              ? '700 11.5px "IBM Plex Mono", monospace'
              : '700 13px "IBM Plex Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(label, x + w / 2, yCenter + 0.5);
          ctx.globalAlpha = 1;

          // Readable high-contrast ★ ALVO pill above target notes (min 11px bold)
          if (ev.isTargetNote && !isPast) {
            const pillText = '★ ALVO';
            ctx.font = '700 10.5px "IBM Plex Mono", monospace';
            const pw = ctx.measureText(pillText).width + 12;
            const ph = 16;
            const px = Math.max(leftPad + 2, Math.min(width - rightPad - pw, x + w / 2 - pw / 2));
            const py = Math.max(2, y - ph - 3);
            drawRoundedRect(ctx, px, py, pw, ph, 8);
            ctx.fillStyle = '#FBBF24';
            ctx.fill();
            ctx.fillStyle = '#0B0F14';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(pillText, px + pw / 2, py + ph / 2 + 0.5);
          }

          // Technique micro-tag (H / P / /)
          if (ev.technique === 'hammer' || ev.technique === 'pull' || ev.technique === 'slide') {
            const tag = ev.technique === 'hammer' ? 'H' : ev.technique === 'pull' ? 'P' : '/';
            ctx.fillStyle = '#0B0F14';
            ctx.beginPath();
            ctx.arc(x + w - 5, y + 4, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FBBF24';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = '#FBBF24';
            ctx.font = '700 9px "IBM Plex Mono", monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(tag, x + w - 5, y + 4.5);
          }
        }
      }

      // 4) Vertical "AGORA" playhead line
      const hitPulse = Boolean(snap.activeEvent);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(playheadX, topPad - 16);
      ctx.lineTo(playheadX, height - bottomPad + 8);
      ctx.strokeStyle = hitPulse ? '#FFFFFF' : 'rgba(255, 138, 0, 0.85)';
      ctx.lineWidth = hitPulse ? 2.8 : 2;
      if (hitPulse) {
        ctx.shadowColor = '#FF8A00';
        ctx.shadowBlur = 14;
      }
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#FF8A00';
      ctx.font = '700 10px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('AGORA', playheadX, 6);

      ctx.restore(); // END CLIP

      // === FIXED OPAQUE LEFT COLUMN (guaranteed on top of everything) ===
      ctx.fillStyle = '#0B0F14';
      ctx.fillRect(0, 0, leftPad, height);

      ctx.beginPath();
      ctx.moveTo(leftPad, 0);
      ctx.lineTo(leftPad, height);
      ctx.strokeStyle = '#263244';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#64748B';
      ctx.font = '700 9px "IBM Plex Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText('CORDAS', leftPad / 2, 8);

      for (let s = 0; s < 6; s++) {
        const y = topPad + s * laneGap;
        const isStrActive = snap.activeEvent?.stringIndex === s;

        if (isStrActive) {
          drawRoundedRect(ctx, 4, y - 11, leftPad - 8, 22, 6);
          ctx.fillStyle = 'rgba(255, 138, 0, 0.16)';
          ctx.fill();
        }

        // Portuguese clear string label ("1ª Mi" .. "6ª Mi")
        ctx.fillStyle = isStrActive ? '#FF8A00' : s < 3 ? '#E2E8F0' : '#E7CBA6';
        ctx.font = width < 520 ? '700 10.5px "Plus Jakarta Sans", sans-serif' : '700 11.5px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(STRING_LABELS_PT[s], 9, y + 0.5);

        // Subtle tuning letter on the right inside fixed column
        if (width >= 520) {
          ctx.fillStyle = isStrActive ? '#FDBA74' : '#64748B';
          ctx.font = '600 10px "IBM Plex Mono", monospace';
          ctx.textAlign = 'right';
          ctx.textBaseline = 'middle';
          ctx.fillText(STRING_LETTERS[s], leftPad - 9, y + 0.5);
        }
      }

      // Top-right status chip (CONTAGEM / ESCUTE / SUA VEZ / RAJADA / CONSOLIDAR)
      let statusText = '';
      let statusBg = 'rgba(20, 27, 36, 0.92)';
      let statusColor = '#9BA6B2';
      let statusBorder = 'rgba(148, 163, 184, 0.25)';

      if (snap.isPlaying && snap.isCountIn) {
        statusText = `CONTAGEM ${snap.countInBeat} / 4`;
        statusBg = 'rgba(255, 138, 0, 0.22)';
        statusColor = '#FF8A00';
        statusBorder = 'rgba(255, 138, 0, 0.75)';
      } else if (snap.isPlaying && activeDrill.meta.id === 'speed_ladder' && snap.ladderStage) {
        if (snap.ladderStage === 'base') {
          statusText = `BASE · ${snap.effectiveBpm} BPM`;
          statusBg = 'rgba(56, 189, 248, 0.18)';
          statusColor = '#38BDF8';
          statusBorder = 'rgba(56, 189, 248, 0.6)';
        } else if (snap.ladderStage === 'burst') {
          statusText = `RAJADA +10 BPM · ${snap.effectiveBpm}`;
          statusBg = 'rgba(255, 138, 0, 0.24)';
          statusColor = '#FF8A00';
          statusBorder = 'rgba(255, 138, 0, 0.8)';
        } else {
          statusText = `CONSOLIDAR +5 BPM · ${snap.effectiveBpm}`;
          statusBg = 'rgba(56, 189, 248, 0.22)';
          statusColor = '#BAE6FD';
          statusBorder = 'rgba(56, 189, 248, 0.7)';
        }
      } else if (snap.isPlaying && gMode === 'call_response') {
        if (snap.isCallPhase) {
          statusText = 'ESCUTE';
          statusBg = 'rgba(255, 138, 0, 0.22)';
          statusColor = '#FF8A00';
          statusBorder = 'rgba(255, 138, 0, 0.7)';
        } else {
          statusText = 'SUA VEZ';
          statusBg = 'rgba(56, 189, 248, 0.22)';
          statusColor = '#38BDF8';
          statusBorder = 'rgba(56, 189, 248, 0.7)';
        }
      }

      if (statusText) {
        ctx.font = '700 10.5px "IBM Plex Mono", monospace';
        const tw = ctx.measureText(statusText).width + 18;
        const bx = width - rightPad - tw;
        const by = 6;
        drawRoundedRect(ctx, bx, by, tw, 22, 11);
        ctx.fillStyle = statusBg;
        ctx.fill();
        ctx.strokeStyle = statusBorder;
        ctx.lineWidth = 1.2;
        ctx.stroke();

        ctx.fillStyle = statusColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(statusText, bx + tw / 2, by + 11.5);
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-0 rounded-2xl overflow-hidden border border-[#243041] bg-[#0E141C]"
    >
      <canvas ref={canvasRef} className="block w-full h-full" />
    </div>
  );
}
