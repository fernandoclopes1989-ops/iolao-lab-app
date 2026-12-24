import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { SongEntry, TimeSignature } from '../../types/domain';
import { CIRCLE_OF_FIFTHS_KEYS } from '../../data/musicTheory';
import { RIGHT_HAND_PATTERNS } from '../../data/patterns';

interface SongEditorModalProps {
  isOpen: boolean;
  song: SongEntry | null; // null = create new
  onClose: () => void;
  onSave: (entry: SongEntry) => void;
}

export const SongEditorModal: React.FC<SongEditorModalProps> = ({
  isOpen,
  song,
  onClose,
  onSave,
}) => {
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [originalKey, setOriginalKey] = useState('G');
  const [timeSignature, setTimeSignature] = useState<TimeSignature>('4/4');
  const [bpm, setBpm] = useState(84);
  const [phase, setPhase] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [patternId, setPatternId] = useState('strum_pop_basica');
  const [barsText, setBarsText] = useState('G D Em C');
  const [courseText, setCourseText] = useState('G D Em C');
  const [capoTip, setCapoTip] = useState('');
  const [whyHere, setWhyHere] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (song) {
      setTitle(song.title);
      setArtist(song.artist);
      setOriginalKey(song.originalKey);
      setTimeSignature(song.timeSignature);
      setBpm(song.bpm);
      setPhase(song.phase);
      setPatternId(song.patternId);
      setBarsText(song.simplifiedBars.map((s) => s.bars.join(' ')).join(' | '));
      setCourseText(song.courseBars.map((s) => s.bars.join(' ')).join(' | '));
      setCapoTip(song.capoTip);
      setWhyHere(song.whyHere);
    } else {
      setTitle('');
      setArtist('');
      setOriginalKey('G');
      setTimeSignature('4/4');
      setBpm(84);
      setPhase(1);
      setPatternId('strum_pop_basica');
      setBarsText('G D Em C');
      setCourseText('G D Em C');
      setCapoTip('Sem capo.');
      setWhyHere('Ficha personalizada do meu repertório.');
    }
    setError(null);
  }, [isOpen, song]);

  if (!isOpen) return null;

  const parseSections = (text: string, fallbackLabel: string) =>
    text
      .split('|')
      .map((part) => part.trim())
      .filter(Boolean)
      .map((part, idx) => ({
        name: idx === 0 ? fallbackLabel : `Parte ${idx + 1}`,
        bars: part.split(/\s+/).filter(Boolean),
      }));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Informe o nome da música.');
      return;
    }
    const simplified = parseSections(barsText, 'Base');
    const course = parseSections(courseText || barsText, 'Completa');
    if (simplified.length === 0 || simplified[0].bars.length === 0) {
      setError('Informe ao menos um acorde separado por espaço (ex.: G D Em C).');
      return;
    }

    onSave({
      id: song?.id ?? `custom_${Date.now()}`,
      title: title.trim(),
      artist: artist.trim() || 'Artista / Estudo',
      phase,
      originalKey,
      timeSignature,
      bpm: Math.max(40, Math.min(180, Number(bpm) || 80)),
      mqmRef: song?.mqmRef ?? 'Ficha do usuário',
      patternId,
      simplifiedBars: simplified,
      courseBars: course,
      compactBars: course,
      capoTip: capoTip.trim() || 'Sem capo.',
      whyHere: whyHere.trim() || 'Prática personalizada de harmonia e ritmo.',
      auditAlert: 'Ficha salva localmente no navegador e incluída no backup .json.',
      isUserEdited: Boolean(song),
      isCustom: !song,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={song ? 'Editar ficha harmônica' : 'Nova ficha harmônica'}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-[#141B24] border border-[#243040] p-5 space-y-4 my-auto"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#F4F1EA]">
            {song ? `Editar: ${song.title}` : 'Nova Ficha Harmônica'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="h-10 w-10 rounded-lg inline-flex items-center justify-center text-[#9BA6B2] hover:text-[#F4F1EA] cursor-pointer"
            aria-label="Fechar editor"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-xs text-[#9BA6B2]">
          Apenas acordes (sem letras). Separe seções com <span className="font-mono">|</span>.
        </p>

        {error && (
          <div className="rounded-lg bg-[#3B181A] border border-[#F87171]/50 p-2.5 text-xs text-[#FCA5A5]">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs text-[#9BA6B2] space-y-1">
            <span>Título</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-10 rounded-lg bg-[#10161F] border border-[#243040] px-3 text-sm text-[#F4F1EA]"
              placeholder="Ex.: Minha Música"
            />
          </label>
          <label className="text-xs text-[#9BA6B2] space-y-1">
            <span>Artista</span>
            <input
              type="text"
              value={artist}
              onChange={(e) => setArtist(e.target.value)}
              className="w-full h-10 rounded-lg bg-[#10161F] border border-[#243040] px-3 text-sm text-[#F4F1EA]"
              placeholder="Ex.: Autor"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="text-xs text-[#9BA6B2] space-y-1">
            <span>Tom</span>
            <select
              value={originalKey}
              onChange={(e) => setOriginalKey(e.target.value)}
              className="w-full h-10 rounded-lg bg-[#10161F] border border-[#243040] px-2 text-sm text-[#F4F1EA]"
            >
              {CIRCLE_OF_FIFTHS_KEYS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[#9BA6B2] space-y-1">
            <span>Compasso</span>
            <select
              value={timeSignature}
              onChange={(e) => setTimeSignature(e.target.value as TimeSignature)}
              className="w-full h-10 rounded-lg bg-[#10161F] border border-[#243040] px-2 text-sm text-[#F4F1EA]"
            >
              {(['2/4', '3/4', '4/4', '6/8'] as TimeSignature[]).map((ts) => (
                <option key={ts} value={ts}>
                  {ts}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-[#9BA6B2] space-y-1">
            <span>BPM</span>
            <input
              type="number"
              min={40}
              max={180}
              value={bpm}
              onChange={(e) => setBpm(Number(e.target.value))}
              className="w-full h-10 rounded-lg bg-[#10161F] border border-[#243040] px-3 text-sm text-[#F4F1EA] font-mono tabular-nums"
            />
          </label>
          <label className="text-xs text-[#9BA6B2] space-y-1">
            <span>Fase</span>
            <select
              value={phase}
              onChange={(e) => setPhase(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
              className="w-full h-10 rounded-lg bg-[#10161F] border border-[#243040] px-2 text-sm text-[#F4F1EA]"
            >
              {[1, 2, 3, 4, 5].map((p) => (
                <option key={p} value={p}>
                  Fase {p}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block text-xs text-[#9BA6B2] space-y-1">
          <span>Padrão rítmico sugerido</span>
          <select
            value={patternId}
            onChange={(e) => setPatternId(e.target.value)}
            className="w-full h-10 rounded-lg bg-[#10161F] border border-[#243040] px-2 text-sm text-[#F4F1EA]"
          >
            {RIGHT_HAND_PATTERNS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.kind === 'fingerpick' ? 'Dedilhado: ' : 'Batida: '}
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs text-[#9BA6B2] space-y-1">
          <span>Acordes — Camada Simplificada</span>
          <input
            type="text"
            value={barsText}
            onChange={(e) => setBarsText(e.target.value)}
            className="w-full h-10 rounded-lg bg-[#10161F] border border-[#243040] px-3 text-sm font-mono text-[#F4F1EA]"
            placeholder="Ex.: G D Em C | C D G"
          />
        </label>

        <label className="block text-xs text-[#9BA6B2] space-y-1">
          <span>Acordes — Versão do Curso</span>
          <input
            type="text"
            value={courseText}
            onChange={(e) => setCourseText(e.target.value)}
            className="w-full h-10 rounded-lg bg-[#10161F] border border-[#243040] px-3 text-sm font-mono text-[#F4F1EA]"
            placeholder="Ex.: G D Em C | Bm C D"
          />
        </label>

        <label className="block text-xs text-[#9BA6B2] space-y-1">
          <span>Dica de Capo / Estudo</span>
          <input
            type="text"
            value={capoTip}
            onChange={(e) => setCapoTip(e.target.value)}
            className="w-full h-10 rounded-lg bg-[#10161F] border border-[#243040] px-3 text-sm text-[#F4F1EA]"
          />
        </label>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-lg border border-[#243040] text-sm text-[#9BA6B2] hover:text-[#F4F1EA] cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="h-10 px-5 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-sm font-semibold hover:bg-[#ff9c24] cursor-pointer"
          >
            Salvar ficha
          </button>
        </div>
      </form>
    </div>
  );
};
