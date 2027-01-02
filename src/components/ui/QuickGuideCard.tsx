import React from 'react';
import { ChevronDown, Compass } from 'lucide-react';
import { QuickGuideSpec } from '../../types/domain';

interface QuickGuideCardProps {
  guide: QuickGuideSpec;
  title?: string;
}

/**
 * Compact contract displayed on practical exercises:
 *  - Shows the direct success check ("Como saber se acertou") immediately.
 *  - Keeps detailed left/right hand notes and beat map inside a collapsible
 *    <details> so the screen stays uncluttered above the fold.
 */
export const QuickGuideCard: React.FC<QuickGuideCardProps> = ({
  guide,
  title = 'Guia Rápido: Onde, Como e Quando Tocar',
}) => {
  const actionStyle = (action: QuickGuideSpec['mapaDeTempos'][number]['action']) => {
    if (action === 'NO AR') return 'bg-[#10161F] border-[#334155] border-dashed text-[#94A3B8]';
    if (action === 'TCHAC') return 'bg-[#2D1F11] border-[#FBBF24]/60 text-[#FDE68A]';
    if (action === 'ABAFADO') return 'bg-[#1B2431] border-[#FF8A00]/50 text-[#FDBA74]';
    if (action === 'DEDO') return 'bg-[#102420] border-[#34D399]/60 text-[#A7F3D0]';
    return 'bg-[#142030] border-[#38BDF8]/60 text-[#E0F2FE]';
  };

  return (
    <div
      data-testid="quick-guide-card"
      className="rounded-xl bg-[#0E141D] border border-[#2A394D] p-3 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#FF8A00]">
          <Compass className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{title}</span>
        </div>
      </div>

      <div className="text-xs text-[#CBD5E1] bg-[#141B24]/80 border border-[#243040] rounded-lg px-3 py-2 leading-relaxed">
        <strong className="text-[#34D399]">Como saber se acertou:</strong>{' '}
        {guide.comoSaberSeAcertou}
      </div>

      <details className="rounded-lg bg-[#141B24]/60 border border-[#243040] px-3 py-2 group">
        <summary className="flex items-center justify-between text-xs font-semibold text-[#9BA6B2] hover:text-[#F4F1EA] cursor-pointer list-none">
          <span>Ver explicação e tempos</span>
          <ChevronDown
            className="w-4 h-4 transition-transform group-open:rotate-180 shrink-0"
            aria-hidden="true"
          />
        </summary>

        <div className="space-y-2.5 pt-2.5 mt-2 border-t border-[#243040]">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs leading-relaxed">
            <div className="rounded-lg bg-[#10161F] border border-[#243040] px-3 py-2">
              <strong className="text-[#F4F1EA]">Mão esquerda:</strong>{' '}
              <span className="text-[#CBD5E1]">{guide.maoEsquerda}</span>
            </div>
            <div className="rounded-lg bg-[#10161F] border border-[#243040] px-3 py-2">
              <strong className="text-[#F4F1EA]">Mão direita (direção):</strong>{' '}
              <span className="text-[#CBD5E1]">{guide.maoDireitaDirecao}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-[#F4F1EA]">Quando tocar (Tempos):</div>
            <div className="flex flex-wrap gap-1.5">
              {guide.mapaDeTempos.map((st, idx) => (
                <div
                  key={`${st.beat}_${idx}`}
                  className={`rounded-lg border px-2 py-1.5 text-[10.5px] font-mono leading-tight min-w-[78px] ${actionStyle(st.action)}`}
                >
                  <div className="font-bold text-[#F4F1EA]">{st.beat}</div>
                  <div className="font-semibold">{st.direction}</div>
                  <div className="text-[10px] opacity-95">
                    {st.action}
                    {st.detail ? ` · ${st.detail}` : ''}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </details>
    </div>
  );
};
