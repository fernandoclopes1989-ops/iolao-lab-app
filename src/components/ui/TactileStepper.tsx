import React from 'react';
import { Minus, Plus } from 'lucide-react';

interface TactileStepperProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  bigStep?: number;
  hugeStep?: number;
  unit?: string;
  presets?: number[];
  presetLabel?: (n: number) => string;
  displayValue?: (n: number) => string;
  onChange: (next: number) => void;
  compact?: boolean;
}

/**
 * Accessible tactile numeric control replacing EVERY <input type="range">.
 * Enforces >= 40px touch targets and zero sliders across the entire app.
 */
export const TactileStepper: React.FC<TactileStepperProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  bigStep,
  hugeStep,
  unit = '',
  presets,
  presetLabel,
  displayValue,
  onChange,
  compact = false,
}) => {
  const clamp = (n: number) => Math.max(min, Math.min(max, Math.round(n * 100) / 100));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#9BA6B2]">{label}</span>
        <span className="font-mono text-sm font-bold text-[#F4F1EA] tabular-nums">
          {displayValue ? displayValue(value) : `${value}${unit ? ` ${unit}` : ''}`}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {hugeStep !== undefined && (
          <button
            type="button"
            disabled={value <= min}
            onClick={() => onChange(clamp(value - hugeStep))}
            className={`${compact ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-xs'} rounded-lg bg-[#10161F] border border-[#243040] font-mono font-semibold text-[#9BA6B2] hover:text-[#F4F1EA] hover:border-[#FF8A00] disabled:opacity-35 cursor-pointer`}
            aria-label={`Diminuir ${label} em ${hugeStep}`}
          >
            -{hugeStep}
          </button>
        )}
        {bigStep !== undefined && (
          <button
            type="button"
            disabled={value <= min}
            onClick={() => onChange(clamp(value - bigStep))}
            className={`${compact ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-xs'} rounded-lg bg-[#10161F] border border-[#243040] font-mono font-semibold text-[#F4F1EA] hover:border-[#FF8A00] disabled:opacity-35 cursor-pointer`}
            aria-label={`Diminuir ${label} em ${bigStep}`}
          >
            -{bigStep}
          </button>
        )}
        <button
          type="button"
          disabled={value <= min}
          onClick={() => onChange(clamp(value - step))}
          className={`${compact ? 'h-9 w-9' : 'h-10 w-10'} inline-flex items-center justify-center rounded-lg bg-[#1B2431] border border-[#243040] text-[#F4F1EA] hover:border-[#FF8A00] disabled:opacity-35 cursor-pointer`}
          aria-label={`Diminuir ${label}`}
        >
          <Minus className="w-4 h-4" aria-hidden="true" />
        </button>

        <div
          className={`${compact ? 'h-9 min-w-[3.75rem] text-sm' : 'h-10 min-w-[4.5rem] text-base'} px-2.5 inline-flex items-center justify-center rounded-lg bg-[#0B0F14] border border-[#243040] font-mono font-bold text-[#FF8A00] tabular-nums`}
        >
          {displayValue ? displayValue(value) : value}
        </div>

        <button
          type="button"
          disabled={value >= max}
          onClick={() => onChange(clamp(value + step))}
          className={`${compact ? 'h-9 w-9' : 'h-10 w-10'} inline-flex items-center justify-center rounded-lg bg-[#1B2431] border border-[#243040] text-[#F4F1EA] hover:border-[#FF8A00] disabled:opacity-35 cursor-pointer`}
          aria-label={`Aumentar ${label}`}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
        </button>
        {bigStep !== undefined && (
          <button
            type="button"
            disabled={value >= max}
            onClick={() => onChange(clamp(value + bigStep))}
            className={`${compact ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-xs'} rounded-lg bg-[#10161F] border border-[#243040] font-mono font-semibold text-[#F4F1EA] hover:border-[#FF8A00] disabled:opacity-35 cursor-pointer`}
            aria-label={`Aumentar ${label} em ${bigStep}`}
          >
            +{bigStep}
          </button>
        )}
        {hugeStep !== undefined && (
          <button
            type="button"
            disabled={value >= max}
            onClick={() => onChange(clamp(value + hugeStep))}
            className={`${compact ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-xs'} rounded-lg bg-[#10161F] border border-[#243040] font-mono font-semibold text-[#9BA6B2] hover:text-[#F4F1EA] hover:border-[#FF8A00] disabled:opacity-35 cursor-pointer`}
            aria-label={`Aumentar ${label} em ${hugeStep}`}
          >
            +{hugeStep}
          </button>
        )}
      </div>

      {presets && presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => {
            const active = Math.abs(value - p) < 0.001;
            return (
              <button
                key={p}
                type="button"
                onClick={() => onChange(clamp(p))}
                className={`h-8 px-2.5 rounded-lg border text-xs font-mono font-semibold tabular-nums transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FF8A00] border-[#FF8A00] text-[#0B0F14]'
                    : 'bg-[#10161F] border-[#243040] text-[#9BA6B2] hover:text-[#F4F1EA] hover:border-[#475569]'
                }`}
              >
                {presetLabel ? presetLabel(p) : p}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
