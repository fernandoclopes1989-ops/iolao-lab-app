import React, { useEffect, useState } from 'react';
import { Repeat, Square, Volume2, X } from 'lucide-react';
import { TUNING_STRINGS } from '../../data/musicTheory';
import { audioEngine } from '../../engine/audioEngine';

interface TunerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TunerModal: React.FC<TunerModalProps> = ({ isOpen, onClose }) => {
  const [activeNote, setActiveNote] = useState<string | null>(null);
  const [loopMode, setLoopMode] = useState(true);

  useEffect(() => {
    if (!isOpen) {
      audioEngine.stopTunerTone();
      setActiveNote(null);
    }
    return () => {
      audioEngine.stopTunerTone();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handlePluck = (note: string, midi: number) => {
    if (activeNote === note && loopMode) {
      audioEngine.stopTunerTone();
      setActiveNote(null);
      return;
    }
    setActiveNote(note);
    audioEngine.playReferenceTunerTone(midi, loopMode);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Afinador de referência E-A-D-G-B-E"
    >
      <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-[#141B24] border border-[#243040] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#F4F1EA]">
              Afinador de Referência
            </h2>
            <p className="text-xs text-[#9BA6B2]">
              Afinação padrão (A4 = 440 Hz) · sem microfone na V1
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 rounded-lg inline-flex items-center justify-center text-[#9BA6B2] hover:text-[#F4F1EA] hover:bg-[#1B2431] cursor-pointer"
            aria-label="Fechar afinador"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={() => {
              audioEngine.stopTunerTone();
              setActiveNote(null);
              setLoopMode((l) => !l);
            }}
            className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border font-medium cursor-pointer ${
              loopMode
                ? 'bg-[#FF8A00]/15 border-[#FF8A00] text-[#FF8A00]'
                : 'bg-[#10161F] border-[#243040] text-[#9BA6B2]'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" aria-hidden="true" />
            {loopMode ? 'Repetição automática: Ligada' : 'Toque único'}
          </button>

          {activeNote && (
            <button
              type="button"
              onClick={() => {
                audioEngine.stopTunerTone();
                setActiveNote(null);
              }}
              className="inline-flex items-center gap-1 h-9 px-3 rounded-lg bg-[#1B2431] text-[#F4F1EA] cursor-pointer"
            >
              <Square className="w-3 h-3" aria-hidden="true" />
              Parar
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {TUNING_STRINGS.map((str) => {
            const active = activeNote === str.note;
            return (
              <button
                key={str.note}
                type="button"
                onClick={() => handlePluck(str.note, str.midi)}
                className={`flex flex-col items-start rounded-xl border p-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#FF8A00]/15 border-[#FF8A00]'
                    : 'bg-[#10161F] border-[#243040] hover:border-[#475569]'
                }`}
              >
                <div className="w-full flex items-center justify-between">
                  <span className="font-mono text-lg font-bold text-[#F4F1EA]">
                    {str.note}
                  </span>
                  <Volume2
                    className={`w-4 h-4 ${active ? 'text-[#FF8A00]' : 'text-[#9BA6B2]'}`}
                    aria-hidden="true"
                  />
                </div>
                <span className="text-[11px] text-[#9BA6B2] mt-1">{str.label}</span>
                <span className="text-[10px] font-mono text-[#9BA6B2] tabular-nums">
                  {str.freq.toFixed(2)} Hz
                </span>
              </button>
            );
          })}
        </div>

        <div className="rounded-xl bg-[#10161F] border border-[#243040] p-3 text-xs text-[#9BA6B2] leading-relaxed">
          <strong className="text-[#F4F1EA]">Dica de regulagem e conforto:</strong> Sempre afine
          subindo a nota (de baixo para cima) para manter a tensão firme na tarraxa. Se sentir
          pestanas muito duras, verifique a altura das cordas na casa 1 ou use capotraste na casa 2.
        </div>
      </div>
    </div>
  );
};
