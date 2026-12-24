import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Compass,
  HelpCircle,
  Maximize2,
  Music,
  Play,
  RefreshCw,
  Shuffle,
  Volume2,
  Zap,
} from 'lucide-react';
import { ChordVoicing, NotationRegion, SongEntry, StorageState } from '../../types/domain';
import { CHORD_LIBRARY, SWAP_XRAY_DATA, computeChordNotes, getChordById } from '../../data/chords';
import {
  HARMONIC_FIELD_TIPS,
  INTERVAL_TONES_TABLE,
  SHARP11_VS_B5_NOTE,
  analyzeInversion,
  convertNotationRegion,
  fretToMidi,
  generateAll24Permutations,
  getDiatonicField,
  getMajorScale,
  getNaturalMinorScale,
  midiToNoteName,
  noteNameToPitchClass,
  normalizePc,
  pitchClassToNoteName,
} from '../../data/musicTheory';
import { DEFAULT_SONGS } from '../../data/songs';
import { mergeSongCatalog } from '../../engine/storage';
import { audioEngine } from '../../engine/audioEngine';
import { FretboardSVG, FretHighlight } from '../visuals/FretboardSVG';
import { StaffSVG, StaffNoteItem } from '../visuals/StaffSVG';
import { ChordDiagramMini } from '../visuals/ChordDiagramMini';
import { ChordMorphSVG } from '../visuals/ChordMorphSVG';
import { SwapXRaySVG } from '../visuals/SwapXRaySVG';
import { PostureDiagSVG } from '../visuals/PostureDiagSVG';
import { TactileStepper } from '../ui/TactileStepper';
import { DiagramZoomModal } from '../modals/DiagramZoomModal';

interface LabFretboardViewProps {
  state: StorageState;
  onUpdateState: (updater: (prev: StorageState) => StorageState) => void;
}

type LabMode = 'explore' | 'chord' | 'scale' | 'challenge';
type ExtraTool = 'none' | 'xray' | 'morph' | 'perms' | 'posture' | 'repertoire' | 'notation';

const ALL_24_PERMS = generateAll24Permutations();

const BRIDGE_PAIRS = [
  { id: 'c_bridge', label: 'C7M ↔ Cm7(b5)', aId: 'C7M_Ashape', bId: 'Cm7b5_Ashape', note: 'Casa 3 (5ª corda): mantenha C fixo na tônica; E→Eb, G→Gb e B→Bb descem ½ tom!' },
  { id: 'f_bridge', label: 'F7M ↔ Fm7(b5)', aId: 'F7M_shell', bId: 'Fm7b5', note: 'Casa 1 (6ª corda): mantenha F fixo; A→Ab, C→Cb (corda Si solta!) e E→Eb descem ½ tom!' },
];

export const LabFretboardView: React.FC<LabFretboardViewProps> = ({ state, onUpdateState }) => {
  const [mode, setMode] = useState<LabMode>('explore');
  const [extraTool, setExtraTool] = useState<ExtraTool>('none');
  const [startFret, setStartFret] = useState(0);
  const [showNoteNames, setShowNoteNames] = useState(false);
  const [naturalOnly, setNaturalOnly] = useState(false);
  const [showNoteGuide, setShowNoteGuide] = useState(false);
  const [preferFlats, setPreferFlats] = useState(false);
  const [region, setRegion] = useState<NotationRegion>(state.settings.notationRegion);

  // Explore mode
  const [lastClicked, setLastClicked] = useState<{
    stringIndex: number;
    fret: number;
    midi: number;
    noteName: string;
  } | null>({ stringIndex: 1, fret: 3, midi: 48, noteName: 'C3' });

  // Chord mode + X7M <-> Xm7(b5) live bridge
  const [selectedChordId, setSelectedChordId] = useState('C7M_Ashape');
  const [highlightedString, setHighlightedString] = useState<number | null>(null);
  const [bridgeIdx, setBridgeIdx] = useState(0);
  const [bridgeSide, setBridgeSide] = useState<'a' | 'b'>('a');
  const [bridgeActive, setBridgeActive] = useState(false);

  // Scale / Interval mode
  const [scaleRoot, setScaleRoot] = useState('C');
  const [scaleType, setScaleType] = useState<'major' | 'minor' | 'interval'>('major');
  const [selectedSemi, setSelectedSemi] = useState(4); // 3M default

  // Quick Challenge mode (+XP!)
  const [challengeTarget, setChallengeTarget] = useState<{ midi: number; label: string; pc: number }>(() => ({
    midi: 55,
    label: 'G',
    pc: 7,
  }));
  const [challengeFeedback, setChallengeFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Extra tools states
  const [selectedXrayId, setSelectedXrayId] = useState('pair_c_g');
  const [permIdx, setPermIdx] = useState(0);
  const [slashInput, setSlashInput] = useState('D7/F#');
  const [fieldKey, setFieldKey] = useState('A');
  const [showLevel2Only, setShowLevel2Only] = useState(false);
  const [chordZoomOpen, setChordZoomOpen] = useState(false);

  const selectedChord: ChordVoicing = useMemo(() => {
    if (bridgeActive) {
      const pair = BRIDGE_PAIRS[bridgeIdx];
      return getChordById(bridgeSide === 'a' ? pair.aId : pair.bId) ?? CHORD_LIBRARY[0];
    }
    return getChordById(selectedChordId) ?? CHORD_LIBRARY[0];
  }, [bridgeActive, bridgeIdx, bridgeSide, selectedChordId]);

  const chordNotes = useMemo(() => computeChordNotes(selectedChord), [selectedChord]);
  const allSongs: SongEntry[] = useMemo(
    () => mergeSongCatalog(DEFAULT_SONGS, state.customSongs),
    [state.customSongs]
  );

  const handleFretClick = (stringIndex: number, fret: number, midi: number) => {
    const noteName = midiToNoteName(midi, preferFlats);
    audioEngine.playNote(midi, undefined, 2.0, 0.72, { stringKey: `s_${stringIndex}` });
    setLastClicked({ stringIndex, fret, midi, noteName });

    if (mode === 'challenge') {
      const pc = normalizePc(midi);
      const ok = pc === challengeTarget.pc;
      setChallengeFeedback({
        ok,
        text: ok
          ? `Acertou! ${pitchClassToNoteName(midi, preferFlats)} na corda ${6 - stringIndex}, casa ${fret} (+15 XP).`
          : `Você tocou ${pitchClassToNoteName(midi, preferFlats)}. Procure a nota ${challengeTarget.label}!`,
      });
      onUpdateState((prev) => ({
        ...prev,
        xp: prev.xp + (ok ? 15 : 2),
        labChallengeCorrect: prev.labChallengeCorrect + (ok ? 1 : 0),
        labChallengeAttempts: prev.labChallengeAttempts + 1,
      }));
      if (ok) {
        window.setTimeout(() => pickNextChallenge(), 700);
      }
    }
  };

  const pickNextChallenge = () => {
    const pool = [
      { label: 'C', pc: 0, midi: 48 },
      { label: 'D', pc: 2, midi: 50 },
      { label: 'E', pc: 4, midi: 52 },
      { label: 'F', pc: 5, midi: 53 },
      { label: 'G', pc: 7, midi: 55 },
      { label: 'A', pc: 9, midi: 57 },
      { label: 'B', pc: 11, midi: 59 },
      { label: 'F#', pc: 6, midi: 54 },
      { label: 'Bb', pc: 10, midi: 58 },
    ];
    const next = pool[Math.floor(Math.random() * pool.length)];
    setChallengeTarget(next);
    setChallengeFeedback(null);
    audioEngine.playNote(next.midi, undefined, 1.4, 0.65, { stringKey: 'chal' });
  };

  const fretboardHighlights: FretHighlight[] = useMemo(() => {
    if (mode === 'explore') {
      if (!lastClicked) return [];
      return [
        {
          stringIndex: lastClicked.stringIndex,
          fret: lastClicked.fret,
          label: pitchClassToNoteName(lastClicked.midi, preferFlats),
          role: 'tonic',
        },
      ];
    }
    if (mode === 'chord') {
      return chordNotes.map((n) => ({
        stringIndex: n.stringIndex,
        fret: n.fret,
        label: n.finger > 0 ? String(n.finger) : n.intervalLabel,
        role: highlightedString === n.stringIndex ? 'tension' : n.role,
        pulse: highlightedString === n.stringIndex,
      }));
    }
    if (mode === 'scale') {
      const rootPc = noteNameToPitchClass(scaleRoot);
      if (scaleType === 'interval') {
        const list: FretHighlight[] = [];
        for (let s = 0; s < 6; s++) {
          for (let f = 0; f <= 12; f++) {
            const pc = normalizePc(fretToMidi(s, f));
            if (pc === rootPc) {
              list.push({ stringIndex: s, fret: f, label: 'T', role: 'tonic' });
            } else if (pc === normalizePc(rootPc + selectedSemi)) {
              const info = INTERVAL_TONES_TABLE.find((i) => i.semitones === selectedSemi);
              list.push({ stringIndex: s, fret: f, label: info?.label ?? '?', role: 'third-major' });
            }
          }
        }
        return list;
      }
      const notes = scaleType === 'major' ? getMajorScale(scaleRoot) : getNaturalMinorScale(scaleRoot);
      const pcSet = new Map<number, string>();
      notes.forEach((n, idx) => pcSet.set(noteNameToPitchClass(n), idx === 0 ? 'T' : n));
      const list: FretHighlight[] = [];
      for (let s = 0; s < 6; s++) {
        for (let f = 0; f <= 12; f++) {
          const pc = normalizePc(fretToMidi(s, f));
          const lbl = pcSet.get(pc);
          if (lbl) {
            list.push({
              stringIndex: s,
              fret: f,
              label: lbl,
              role: lbl === 'T' ? 'tonic' : 'fifth',
            });
          }
        }
      }
      return list;
    }
    // challenge mode
    if (lastClicked && challengeFeedback?.ok) {
      return [
        {
          stringIndex: lastClicked.stringIndex,
          fret: lastClicked.fret,
          label: challengeTarget.label,
          role: 'fifth',
        },
      ];
    }
    return [];
  }, [mode, lastClicked, preferFlats, chordNotes, highlightedString, scaleRoot, scaleType, selectedSemi, challengeFeedback, challengeTarget]);

  // Synchronized Treble Clef Staff notes
  const staffNotes: StaffNoteItem[] = useMemo(() => {
    if (mode === 'explore' && lastClicked) {
      return [{ midi: lastClicked.midi + 12, label: lastClicked.noteName, preferFlats, color: '#FF8A00' }];
    }
    if (mode === 'chord') {
      return chordNotes.map((n) => ({
        midi: Math.min(79, Math.max(52, n.midi + 12)),
        label: `${n.noteName} (${n.intervalLabel})`,
        preferFlats,
        color: highlightedString === n.stringIndex ? '#FBBF24' : '#38BDF8',
      }));
    }
    if (mode === 'scale') {
      const rootPc = noteNameToPitchClass(scaleRoot);
      const baseMidi = 60 + rootPc;
      if (scaleType === 'interval') {
        const info = INTERVAL_TONES_TABLE.find((i) => i.semitones === selectedSemi);
        return [
          { midi: baseMidi, slot: 0, label: scaleRoot, color: '#FF8A00' },
          { midi: baseMidi + selectedSemi, slot: 1, label: info?.label ?? '', color: '#38BDF8' },
        ];
      }
      const semis = scaleType === 'major' ? [0, 2, 4, 5, 7, 9, 11, 12] : [0, 2, 3, 5, 7, 8, 10, 12];
      return semis.map((s, idx) => ({
        midi: baseMidi + s,
        slot: idx,
        label: pitchClassToNoteName(baseMidi + s, preferFlats),
        color: idx === 0 || idx === 7 ? '#FF8A00' : '#34D399',
      }));
    }
    if (mode === 'challenge') {
      return [{ midi: 60 + challengeTarget.pc, label: '?', color: '#FBBF24' }];
    }
    return [];
  }, [mode, lastClicked, preferFlats, chordNotes, highlightedString, scaleRoot, scaleType, selectedSemi, challengeTarget]);

  const playActiveScaleAudio = () => {
    const rootPc = noteNameToPitchClass(scaleRoot);
    const baseMidi = 48 + rootPc;
    if (scaleType === 'interval') {
      audioEngine.playMelodicSequence([baseMidi, baseMidi + selectedSemi, baseMidi + selectedSemi, baseMidi], 0.55);
      return;
    }
    const semis = scaleType === 'major' ? [0, 2, 4, 5, 7, 9, 11, 12] : [0, 2, 3, 5, 7, 8, 10, 12];
    const asc = semis.map((s) => baseMidi + s);
    audioEngine.playMelodicSequence([...asc, ...asc.slice(0, -1).reverse()], 0.28);
  };

  const playChordWithStringHighlight = (arpeggiate: boolean) => {
    if (arpeggiate) {
      audioEngine.playChordXRay(
        selectedChord,
        0.34,
        (sIdx) => setHighlightedString(sIdx),
        () => window.setTimeout(() => setHighlightedString(null), 450)
      );
    } else {
      audioEngine.playChord(selectedChord, {
        durationSec: 2.2,
        velocity: 0.45,
        staggerMs: 24,
        onStringSound: (sIdx) => setHighlightedString(sIdx),
      });
      window.setTimeout(() => setHighlightedString(null), 900);
    }
  };

  const inversionInfo = useMemo(() => analyzeInversion(slashInput), [slashInput]);
  const harmonicField = useMemo(() => getDiatonicField(fieldKey), [fieldKey]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#F4F1EA]">
            Lab & Braço Interativo
          </h1>
          <p className="text-xs sm:text-sm text-[#9BA6B2]">
            Clique no braço para ouvir cordas de nylon e ver a nota instantaneamente na Clave de Sol.
          </p>
        </div>

        {/* BR/EU vs US Toggle */}
        <div className="flex items-center gap-1.5 bg-[#141B24] border border-[#243040] rounded-xl p-1 self-start">
          {(['BR', 'US'] as NotationRegion[]).map((reg) => (
            <button
              key={reg}
              type="button"
              onClick={() => {
                setRegion(reg);
                onUpdateState((prev) => ({
                  ...prev,
                  settings: { ...prev.settings, notationRegion: reg },
                }));
              }}
              className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                region === reg ? 'bg-[#FF8A00] text-[#0B0F14]' : 'text-[#9BA6B2] hover:text-[#F4F1EA]'
              }`}
            >
              {reg === 'BR' ? 'Cifra BR/EU' : 'Cifra EUA'}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Primary Interactive Modes */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {[
          { id: 'explore' as LabMode, label: 'Explorar', sub: 'Som + Pauta ao vivo', icon: Compass },
          { id: 'chord' as LabMode, label: 'Acorde', sub: 'Ponte X7M ↔ Xm7(b5)', icon: Music },
          { id: 'scale' as LabMode, label: 'Escala / Intervalo', sub: 'Asc. e Desc.', icon: ArrowLeftRight },
          { id: 'challenge' as LabMode, label: 'Desafio Rápido', sub: '+15 XP por acerto', icon: Zap },
        ].map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setMode(m.id);
                if (m.id === 'challenge') pickNextChallenge();
              }}
              className={`flex items-center gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[#FF8A00]/15 border-[#FF8A00] text-[#F4F1EA]'
                  : 'bg-[#141B24] border-[#243040] text-[#9BA6B2] hover:border-[#475569]'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#FF8A00]' : ''}`} aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{m.label}</div>
                <div className="text-[10px] text-[#9BA6B2] truncate">{m.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* MAIN SYNCED WORKSPACE: Fretboard + Instant Treble Clef Staff */}
      <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-4">
        {/* Controls strip per mode */}
        {mode === 'explore' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              <span className="text-[#9BA6B2]">Última nota: </span>
              <strong className="font-mono text-[#FF8A00] text-base">
                {lastClicked ? `${lastClicked.noteName} (corda ${6 - lastClicked.stringIndex}, casa ${lastClicked.fret})` : '—'}
              </strong>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowNoteNames((v) => !v)}
                className={`h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                  showNoteNames ? 'bg-[#38BDF8]/15 border-[#38BDF8] text-[#38BDF8]' : 'bg-[#10161F] border-[#243040] text-[#9BA6B2]'
                }`}
              >
                {showNoteNames ? 'Ocultar nomes' : 'Mostrar notas no braço'}
              </button>
              {showNoteNames && (
                <button
                  type="button"
                  onClick={() => setNaturalOnly((v) => !v)}
                  className={`h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                    naturalOnly ? 'bg-[#34D399]/15 border-[#34D399] text-[#34D399]' : 'bg-[#10161F] border-[#243040] text-[#9BA6B2]'
                  }`}
                >
                  Mostrar só notas naturais
                </button>
              )}
              <button
                type="button"
                onClick={() => setPreferFlats((v) => !v)}
                className="h-9 px-3 rounded-lg bg-[#10161F] border border-[#243040] text-xs font-mono text-[#F4F1EA] cursor-pointer"
              >
                {preferFlats ? 'Bemóis (♭)' : 'Sustenidos (♯)'}
              </button>
              <button
                type="button"
                onClick={() => setShowNoteGuide((v) => !v)}
                className={`h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                  showNoteGuide ? 'bg-[#FF8A00]/15 border-[#FF8A00] text-[#FF8A00]' : 'bg-[#10161F] border-[#243040] text-[#9BA6B2]'
                }`}
              >
                Guia de notas
              </button>
            </div>
          </div>
        )}

        {mode === 'chord' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Escolher acorde"
                  value={selectedChordId}
                  onChange={(e) => {
                    setBridgeActive(false);
                    setSelectedChordId(e.target.value);
                  }}
                  className="h-10 px-3 rounded-lg bg-[#0B0F14] border border-[#243040] text-sm font-semibold text-[#F4F1EA]"
                >
                  {CHORD_LIBRARY.map((c) => (
                    <option key={c.id} value={c.id}>
                      {convertNotationRegion(c.symbol, region)} — {c.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => playChordWithStringHighlight(false)}
                  className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-xs font-bold cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  Ouvir acorde
                </button>
                <button
                  type="button"
                  onClick={() => playChordWithStringHighlight(true)}
                  className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#1B2431] border border-[#243040] hover:border-[#FF8A00] text-xs font-semibold text-[#F4F1EA] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Arpejar corda a corda
                </button>
              </div>
            </div>

            {/* Live X7M <-> Xm7(b5) Morph Bridge */}
            <div className="rounded-xl bg-[#10161F] border border-[#C084FC]/35 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#C084FC]">
                  Ponte ao vivo: X7M ↔ Xm7(b5) (tônica fixa, 3 notas caem ½ tom!)
                </div>
                <div className="flex items-center gap-1.5">
                  {BRIDGE_PAIRS.map((bp, i) => (
                    <button
                      key={bp.id}
                      type="button"
                      onClick={() => {
                        setBridgeActive(true);
                        setBridgeIdx(i);
                      }}
                      className={`h-8 px-2.5 rounded-lg text-[11px] font-mono font-bold border cursor-pointer ${
                        bridgeActive && bridgeIdx === i
                          ? 'bg-[#C084FC] border-[#C084FC] text-[#0B0F14]'
                          : 'bg-[#141B24] border-[#243040] text-[#9BA6B2]'
                      }`}
                    >
                      {bp.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBridgeActive(true);
                    const nextSide = bridgeSide === 'a' ? 'b' : 'a';
                    setBridgeSide(nextSide);
                    const pair = BRIDGE_PAIRS[bridgeIdx];
                    const nextChord = getChordById(nextSide === 'a' ? pair.aId : pair.bId);
                    if (nextChord) audioEngine.playChord(nextChord, { durationSec: 2.0, velocity: 0.45 });
                  }}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#C084FC]/20 border border-[#C084FC] text-xs font-bold text-[#F4F1EA] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Alternar: {convertNotationRegion(selectedChord.symbol, region)}
                </button>
                <span className="text-xs text-[#9BA6B2]">{BRIDGE_PAIRS[bridgeIdx].note}</span>
              </div>
            </div>
          </div>
        )}

        {mode === 'scale' && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Tônica da escala"
                value={scaleRoot}
                onChange={(e) => setScaleRoot(e.target.value)}
                className="h-10 px-3 rounded-lg bg-[#0B0F14] border border-[#243040] text-sm font-mono font-bold text-[#FF8A00]"
              >
                {['C', 'G', 'D', 'A', 'E', 'B', 'F', 'Bb', 'Eb', 'Ab'].map((k) => (
                  <option key={k} value={k}>{k}</option>
                ))}
              </select>
              {(['major', 'minor', 'interval'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setScaleType(t)}
                  className={`h-10 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                    scaleType === t ? 'bg-[#34D399] border-[#34D399] text-[#0B0F14]' : 'bg-[#10161F] border-[#243040] text-[#9BA6B2]'
                  }`}
                >
                  {t === 'major' ? 'Escala Maior' : t === 'minor' ? 'Menor Natural' : 'Intervalo'}
                </button>
              ))}
              {scaleType === 'interval' && (
                <select
                  aria-label="Intervalo"
                  value={selectedSemi}
                  onChange={(e) => setSelectedSemi(Number(e.target.value))}
                  className="h-10 px-3 rounded-lg bg-[#0B0F14] border border-[#243040] text-xs font-mono text-[#F4F1EA]"
                >
                  {INTERVAL_TONES_TABLE.filter((i) => i.semitones > 0).map((it) => (
                    <option key={it.semitones} value={it.semitones}>
                      {it.label} — {it.tonsLabel}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <button
              type="button"
              onClick={playActiveScaleAudio}
              className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-xs font-bold cursor-pointer"
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              Ouvir asc./desc.
            </button>
          </div>
        )}

        {mode === 'challenge' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#10161F] border border-[#FBBF24]/40 p-3">
            <div>
              <div className="text-xs text-[#FBBF24] font-bold">
                Encontre no braço (+15 XP por acerto):
              </div>
              <div className="text-lg font-bold font-mono text-[#F4F1EA]">
                Clique em qualquer nota <span className="text-[#FF8A00]">{challengeTarget.label}</span>
              </div>
              {challengeFeedback && (
                <div className={`text-xs mt-1 font-medium ${challengeFeedback.ok ? 'text-[#34D399]' : 'text-[#F87171]'}`}>
                  {challengeFeedback.text}
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => audioEngine.playNote(challengeTarget.midi, undefined, 1.5, 0.7)}
                className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#1B2431] border border-[#243040] text-xs font-semibold text-[#F4F1EA] cursor-pointer"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                Ouvir nota
              </button>
              <button
                type="button"
                onClick={pickNextChallenge}
                className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-xs font-bold cursor-pointer"
              >
                <Shuffle className="w-4 h-4" aria-hidden="true" />
                Sortear outra
              </button>
            </div>
          </div>
        )}

        {/* Tactile Fret Window Stepper (mobile only — desktop shows frets 0–12) */}
        <div className="md:hidden max-w-xs">
          <TactileStepper
            label="Casa inicial"
            value={startFret}
            min={0}
            max={7}
            step={1}
            compact
            onChange={setStartFret}
          />
        </div>

        {/* Interactive Guitar Fretboard SVG */}
        <FretboardSVG
          highlights={fretboardHighlights}
          onFretClick={handleFretClick}
          showNoteNames={showNoteNames}
          naturalOnly={naturalOnly}
          preferFlats={preferFlats}
          initialStartFret={startFret}
          highlightGBBoundary={mode === 'scale'}
        />

        {/* Instant Synced Treble Clef Staff + Optional Chord Diagram */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-start">
          <div className={mode === 'chord' ? 'lg:col-span-2' : 'lg:col-span-3'}>
            <StaffSVG
              notes={staffNotes}
              preferFlats={preferFlats}
              showNoteGuide={showNoteGuide}
              title={
                mode === 'chord'
                  ? `Pentagrama do acorde ${convertNotationRegion(selectedChord.symbol, region)}`
                  : mode === 'scale'
                    ? scaleType === 'interval'
                      ? `Intervalo na pauta (${scaleRoot})`
                      : `Escala ${scaleType === 'major' ? 'Maior' : 'Menor Natural'} de ${scaleRoot}`
                    : 'Sincronia instantânea com o Braço'
              }
            />
          </div>

          {mode === 'chord' && (
            <div className="rounded-xl bg-[#10161F] border border-[#243040] p-3 flex flex-col items-center gap-2">
              <div className="w-full flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-[#9BA6B2]">Diagrama</span>
                <button
                  type="button"
                  onClick={() => setChordZoomOpen(true)}
                  className="inline-flex items-center gap-1 h-7 px-2 rounded-lg bg-[#141B24] border border-[#243040] hover:border-[#38BDF8] text-[11px] font-semibold text-[#38BDF8] cursor-pointer"
                >
                  <Maximize2 className="w-3 h-3" aria-hidden="true" />
                  Ampliar
                </button>
              </div>
              <ChordDiagramMini
                voicing={selectedChord}
                size="md"
                showIntervals
                onPlay={() => playChordWithStringHighlight(false)}
              />
              <div className="text-[11px] text-[#9BA6B2] text-center leading-relaxed">
                {selectedChord.notes ?? 'Toque corda a corda para confirmar zero trastejo.'}
              </div>
            </div>
          )}
        </div>
      </div>

      <DiagramZoomModal
        isOpen={chordZoomOpen}
        onClose={() => setChordZoomOpen(false)}
        title={`Acorde ${convertNotationRegion(selectedChord.symbol, region)} · ${selectedChord.label}`}
        subtitle="Clique no diagrama para ouvir o acorde"
        showChordLegend
        renderContent={() => (
          <div className="flex flex-col items-center gap-3">
            <ChordDiagramMini
              voicing={selectedChord}
              fluid
              showIntervals
              className="w-full max-w-[260px]"
              onPlay={() => playChordWithStringHighlight(false)}
            />
            {selectedChord.notes && (
              <p className="text-xs text-[#9BA6B2] text-center">{selectedChord.notes}</p>
            )}
          </div>
        )}
      />

      {/* SECONDARY TOOL DRAWERS (Preserving Swap X-Ray, Morph, 24 Perms, Posture, BR/US, Repertório!) */}
      <div className="rounded-2xl bg-[#141B24] border border-[#243040] p-4 space-y-3">
        <div className="text-xs font-bold uppercase tracking-wider text-[#9BA6B2]">
          Ferramentas Extras do Laboratório
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'xray' as ExtraTool, label: 'Raio-X da Troca' },
            { id: 'morph' as ExtraTool, label: 'Desmonta-Shapes' },
            { id: 'perms' as ExtraTool, label: '24 Permutações & Abertura' },
            { id: 'posture' as ExtraTool, label: 'Postura & Pestana' },
            { id: 'notation' as ExtraTool, label: 'Campo, Inversões & BR/US' },
            { id: 'repertoire' as ExtraTool, label: 'Repertório & Ponte Nível II' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setExtraTool((prev) => (prev === t.id ? 'none' : t.id))}
              className={`h-9 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                extraTool === t.id
                  ? 'bg-[#FF8A00] border-[#FF8A00] text-[#0B0F14]'
                  : 'bg-[#10161F] border-[#243040] text-[#F4F1EA] hover:border-[#FF8A00]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {extraTool === 'xray' && (
          <div className="space-y-3 pt-2 border-t border-[#243040]">
            <div className="flex flex-wrap gap-1.5">
              {Object.values(SWAP_XRAY_DATA).map((x) => (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => setSelectedXrayId(x.id)}
                  className={`h-9 px-3 rounded-lg border text-xs font-mono font-bold cursor-pointer ${
                    selectedXrayId === x.id
                      ? 'bg-[#FF8A00]/20 border-[#FF8A00] text-[#FF8A00]'
                      : 'bg-[#10161F] border-[#243040] text-[#9BA6B2]'
                  }`}
                >
                  {x.pairLabel}
                </button>
              ))}
            </div>
            {SWAP_XRAY_DATA[selectedXrayId] && (
              <SwapXRaySVG
                pairId={selectedXrayId}
                gStyle={state.settings.gChordStyle ?? 'pincer'}
                onChangeGStyle={(next) =>
                  onUpdateState((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, gChordStyle: next },
                  }))
                }
              />
            )}
          </div>
        )}

        {extraTool === 'morph' && (
          <div className="pt-2 border-t border-[#243040]">
            <ChordMorphSVG />
          </div>
        )}

        {extraTool === 'perms' && (
          <div className="space-y-3 pt-2 border-t border-[#243040]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono text-2xl font-bold text-[#FF8A00]">
                {ALL_24_PERMS[permIdx].join(' – ')}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPermIdx((i) => (i + 1) % ALL_24_PERMS.length)}
                  className="h-9 px-3 rounded-lg bg-[#1B2431] border border-[#243040] text-xs font-semibold cursor-pointer"
                >
                  Próxima ({permIdx + 1}/24)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const seq = ALL_24_PERMS[permIdx];
                    const fretBase = state.stretchLadderFret;
                    audioEngine.playMelodicSequence(seq.map((f) => fretToMidi(2, fretBase + f - 1)), 0.34);
                  }}
                  className="h-9 px-3 rounded-lg bg-[#FF8A00] text-[#0B0F14] text-xs font-bold cursor-pointer"
                >
                  Ouvir sequência
                </button>
              </div>
            </div>
            <div className="max-w-sm">
              <TactileStepper
                label="Escada de Abertura (comece na 7 e desça até a 1)"
                value={state.stretchLadderFret}
                min={1}
                max={9}
                step={1}
                unit="ª casa"
                presets={[9, 7, 5, 3, 1]}
                onChange={(val) =>
                  onUpdateState((prev) => ({ ...prev, stretchLadderFret: val }))
                }
              />
            </div>
            <p className="text-xs text-[#9BA6B2]">
              Aterrissagem Fantasma: monte o formato do acorde 2 mm acima das cordas antes de pousar os dedos juntos no tempo 1!
            </p>
          </div>
        )}

        {extraTool === 'posture' && (
          <div className="pt-2 border-t border-[#243040]">
            <PostureDiagSVG />
          </div>
        )}

        {extraTool === 'notation' && (
          <div className="space-y-4 pt-2 border-t border-[#243040]">
            {/* Harmonic Field 12 Keys */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-[#F4F1EA]">Campo Harmônico Maior</h3>
                <select
                  aria-label="Tom do campo harmônico"
                  value={fieldKey}
                  onChange={(e) => setFieldKey(e.target.value)}
                  className="h-9 px-3 rounded-lg bg-[#0B0F14] border border-[#243040] font-mono text-xs text-[#FF8A00]"
                >
                  {['C', 'G', 'D', 'A', 'E', 'B', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F'].map((k) => (
                    <option key={k} value={k}>Tom: {k}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                {harmonicField.map((deg) => (
                  <div
                    key={deg.degree}
                    className="rounded-lg bg-[#10161F] border border-[#243040] p-2 text-center"
                  >
                    <div className="text-[10px] font-mono text-[#9BA6B2]">{deg.degreeTetrad}</div>
                    <div className="text-xs sm:text-sm font-bold font-mono text-[#F4F1EA]">
                      {convertNotationRegion(deg.tetrad, region)}
                    </div>
                  </div>
                ))}
              </div>
              <div className="text-[11px] text-[#9BA6B2] space-y-0.5">
                {HARMONIC_FIELD_TIPS.map((t, i) => (
                  <div key={i}>• {t}</div>
                ))}
              </div>
            </div>

            {/* Inversion vs Pedal Comparator */}
            <div className="rounded-xl bg-[#10161F] border border-[#243040] p-3 space-y-2">
              <div className="text-xs font-bold text-[#F4F1EA]">
                Inversão Verdadeira vs. Baixo Pedal
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['F7M/E', 'D7/C', 'D7/F#', 'C/E', 'G/A', 'Dm7/F#'].map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => setSlashInput(sym)}
                    className={`h-8 px-2.5 rounded-lg border font-mono text-xs cursor-pointer ${
                      slashInput === sym ? 'bg-[#38BDF8] border-[#38BDF8] text-[#0B0F14] font-bold' : 'bg-[#141B24] border-[#243040] text-[#F4F1EA]'
                    }`}
                  >
                    {sym}
                  </button>
                ))}
              </div>
              <div className="text-xs">
                <strong className={inversionInfo.isTrueInversion ? 'text-[#34D399]' : 'text-[#FBBF24]'}>
                  {inversionInfo.labelPt}:
                </strong>{' '}
                <span className="text-[#9BA6B2]">{inversionInfo.detailPt}</span>
              </div>
            </div>

            {/* BR vs US + #11 vs b5 note */}
            <div className="rounded-xl bg-[#10161F] border border-[#243040] p-3 text-xs space-y-1 text-[#9BA6B2]">
              <div className="font-bold text-[#F4F1EA] flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-[#FF8A00]" aria-hidden="true" />
                Equivalência BR/EU ↔ EUA & Errata #11 vs b5
              </div>
              <div>• <strong className="text-[#F4F1EA]">BR D9</strong> = <strong className="text-[#38BDF8]">EUA Dadd9</strong> (sem 7m) · <strong className="text-[#F4F1EA]">EUA D9</strong> = <strong className="text-[#38BDF8]">BR D7(9)</strong> (com 7m).</div>
              <div>• {SHARP11_VS_B5_NOTE.sharp11}</div>
              <div>• {SHARP11_VS_B5_NOTE.b5}</div>
            </div>
          </div>
        )}

        {extraTool === 'repertoire' && (
          <div className="space-y-3 pt-2 border-t border-[#243040]">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs text-[#9BA6B2]">
                {allSongs.filter((s) => s.isLevel2Bridge).length} peças marcadas como Ponte / Nível II
              </div>
              <button
                type="button"
                onClick={() => setShowLevel2Only((v) => !v)}
                className={`h-8 px-3 rounded-lg border text-xs font-semibold cursor-pointer ${
                  showLevel2Only ? 'bg-[#C084FC] border-[#C084FC] text-[#0B0F14]' : 'bg-[#10161F] border-[#243040] text-[#F4F1EA]'
                }`}
              >
                {showLevel2Only ? 'Mostrar todas' : 'Só Ponte / Nível II'}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {allSongs
                .filter((s) => (!showLevel2Only ? true : Boolean(s.isLevel2Bridge)))
                .map((song) => (
                  <div
                    key={song.id}
                    className={`rounded-xl border p-3 space-y-1.5 ${
                      song.isLevel2Bridge
                        ? 'bg-[#C084FC]/10 border-[#C084FC]/35'
                        : 'bg-[#10161F] border-[#243040]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-[#F4F1EA]">{song.title}</div>
                        <div className="text-[11px] text-[#9BA6B2]">{song.artist} · {song.originalKey} · {song.timeSignature}</div>
                      </div>
                      {song.isLevel2Bridge && (
                        <span className="shrink-0 text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#C084FC]/25 text-[#E9D5FF]">
                          Nível II
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-[#FF8A00]">
                      {song.simplifiedBars[0]?.bars.map((b) => convertNotationRegion(b, region)).join(' | ')}
                    </div>
                    <div className="text-[11px] text-[#9BA6B2] leading-snug">{song.whyHere}</div>
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
