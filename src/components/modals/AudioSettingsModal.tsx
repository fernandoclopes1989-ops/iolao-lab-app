import React from 'react';
import { Monitor, Volume2, X } from 'lucide-react';
import { DidacticSpeed, ReverbMode, UserSettings } from '../../types/domain';
import { ZOOM_PRESETS } from '../../engine/storage';
import { TactileStepper } from '../ui/TactileStepper';

interface AudioSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: UserSettings;
  onChange: (next: Partial<UserSettings>) => void;
  deviceZoomPct?: number;
  onChangeDeviceZoomPct?: (pct: number) => void;
}

export const AudioSettingsModal: React.FC<AudioSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onChange,
  deviceZoomPct = 100,
  onChangeDeviceZoomPct,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Ajustes de áudio, reverb e zoom da tela"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#141B24] border border-[#243040] p-5 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Volume2 className="w-5 h-5 text-[#FF8A00]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[#F4F1EA]">Áudio Nylon & Tela</h2>
              <p className="text-xs text-[#9BA6B2]">Controles táteis (zero sliders) · 440 Hz</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 rounded-lg inline-flex items-center justify-center text-[#9BA6B2] hover:text-[#F4F1EA] cursor-pointer"
            aria-label="Fechar ajustes de áudio"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <TactileStepper
          label="Volume Geral"
          value={Math.round(settings.masterVolume * 100)}
          min={0}
          max={70}
          step={5}
          bigStep={10}
          unit="%"
          presets={[25, 45, 65]}
          onChange={(pct) => onChange({ masterVolume: pct / 100 })}
        />

        <div className="space-y-2">
          <span className="text-xs font-medium text-[#9BA6B2]">Ambiente (Reverb Natural)</span>
          <div className="grid grid-cols-2 gap-2">
            {([
              { id: 'dry', label: 'Seco (Estúdio)' },
              { id: 'room', label: 'Sala Natural' },
            ] as Array<{ id: ReverbMode; label: string }>).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChange({ reverbMode: m.id })}
                className={`h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                  settings.reverbMode === m.id
                    ? 'bg-[#FF8A00] border-[#FF8A00] text-[#0B0F14]'
                    : 'bg-[#10161F] border-[#243040] text-[#9BA6B2]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {settings.reverbMode === 'room' && (
          <TactileStepper
            label="Intensidade da Sala (Mix)"
            value={Math.round(settings.reverbMix * 100)}
            min={5}
            max={40}
            step={5}
            unit="%"
            presets={[10, 16, 25, 35]}
            onChange={(pct) => onChange({ reverbMix: pct / 100 })}
          />
        )}

        <TactileStepper
          label="Compassos de Preparação (Count-in)"
          value={settings.countInBars}
          min={0}
          max={2}
          step={1}
          displayValue={(n) => (n === 0 ? 'Sem' : `${n} comp.`)}
          onChange={(n) => onChange({ countInBars: n as 0 | 1 | 2 })}
        />

        <div className="space-y-2">
          <span className="text-xs font-medium text-[#9BA6B2]">Velocidade Didática Padrão</span>
          <div className="grid grid-cols-3 gap-2">
            {([0.5, 0.75, 1] as DidacticSpeed[]).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => onChange({ defaultSpeed: sp })}
                className={`h-10 rounded-xl border font-mono text-xs font-bold cursor-pointer ${
                  settings.defaultSpeed === sp
                    ? 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0F14]'
                    : 'bg-[#10161F] border-[#243040] text-[#9BA6B2]'
                }`}
              >
                {Math.round(sp * 100)}%
              </button>
            ))}
          </div>
        </div>

        {onChangeDeviceZoomPct && (
          <div className="pt-3 border-t border-[#243040] space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#F4F1EA]">
                <Monitor className="w-3.5 h-3.5 text-[#38BDF8]" aria-hidden="true" />
                Zoom da Tela (só neste aparelho)
              </span>
              <span className="text-[10px] font-mono text-[#9BA6B2]">Não vai p/ nuvem</span>
            </div>
            <TactileStepper
              label="Tamanho de letras e botões"
              value={deviceZoomPct}
              min={85}
              max={150}
              step={5}
              bigStep={15}
              unit="%"
              presets={[...ZOOM_PRESETS]}
              onChange={onChangeDeviceZoomPct}
            />
          </div>
        )}
      </div>
    </div>
  );
};
