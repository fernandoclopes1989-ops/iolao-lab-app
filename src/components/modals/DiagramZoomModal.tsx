import React, { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';

interface DiagramZoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  showChordLegend?: boolean;
  renderContent: (zoomPct: number) => React.ReactNode;
}

export const DiagramZoomModal: React.FC<DiagramZoomModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  showChordLegend = false,
  renderContent,
}) => {
  const [zoomPct, setZoomPct] = useState(140);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B0F14]/95 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Diagrama ampliado: ${title}`}
      data-testid="diagram-zoom-modal"
    >
      <div className="w-full max-w-5xl max-h-[94dvh] rounded-2xl bg-[#141B24] border border-[#243040] flex flex-col overflow-hidden shadow-2xl">
        {/* Sticky Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#243040] bg-[#10161F] shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-[#F4F1EA] truncate">{title}</h3>
            {subtitle && (
              <p className="text-[11px] text-[#9BA6B2] truncate">{subtitle}</p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center gap-1 bg-[#141B24] border border-[#243040] rounded-xl p-1">
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.max(100, z - 20))}
                disabled={zoomPct <= 100}
                className="h-9 w-9 rounded-lg inline-flex items-center justify-center text-[#F4F1EA] hover:bg-[#1B2431] disabled:opacity-35 cursor-pointer"
                aria-label="Diminuir ampliação"
              >
                <Minus className="w-4 h-4" aria-hidden="true" />
              </button>
              <span className="font-mono text-xs font-bold text-[#FF8A00] w-12 text-center tabular-nums">
                {zoomPct}%
              </span>
              <button
                type="button"
                onClick={() => setZoomPct((z) => Math.min(220, z + 20))}
                disabled={zoomPct >= 220}
                className="h-9 w-9 rounded-lg inline-flex items-center justify-center text-[#F4F1EA] hover:bg-[#1B2431] disabled:opacity-35 cursor-pointer"
                aria-label="Aumentar ampliação"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl bg-[#FF8A00] text-[#0B0F14] text-xs font-bold cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
              Fechar
            </button>
          </div>
        </div>

        {/* Scrollable Zoom Viewport */}
        <div className="flex-1 overflow-auto p-4 sm:p-6 space-y-4">
          <div
            className="mx-auto transition-[width] duration-150"
            style={{
              width: zoomPct <= 100 ? '100%' : `${Math.round((zoomPct / 100) * 580)}px`,
              maxWidth: zoomPct <= 100 ? '640px' : 'none',
            }}
          >
            {renderContent(zoomPct)}
          </div>

          {showChordLegend && (
            <div className="w-full max-w-2xl mx-auto rounded-xl bg-[#10161F] border border-[#243040] px-3.5 py-2.5 text-xs text-[#9BA6B2] flex flex-wrap gap-x-4 gap-y-1.5 justify-center">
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
          )}
        </div>
      </div>
    </div>
  );
};
