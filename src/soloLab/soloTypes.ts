export type SoloDegree =
  | 'T'
  | '2'
  | 'b3'
  | '3'
  | '4'
  | 'b5'
  | '5'
  | 'b6'
  | '6'
  | 'b7'
  | '7';

export type SoloPicking = 'i' | 'm' | '↓' | '↑';

export type SoloRole = 'root' | 'chordTone' | 'scale' | 'tension';

export type SoloTechnique = 'normal' | 'hammer' | 'pull' | 'slide' | 'rest';

export type SoloKey = 'Am' | 'Em' | 'Dm' | 'G' | 'C' | 'A';

export type SoloGrooveStyle = 'pop_rock' | 'balada' | 'mpb_bossa';

export type SoloGuideMode = 'always' | 'call_response' | 'free';

export type SoloLabelMode = 'degrees' | 'notes' | 'fret_finger';

export type SoloDrillId =
  | 'island_3'
  | 'pentatonic_motifs'
  | 'target_tones'
  | 'speed_ladder';

export type SoloDrillVariationId = 'ascending' | 'groups_of_3' | 'legato';

export type SoloCycleOption = 4 | 8 | 'free';

export type SoloRating = 'clean' | 'almost' | 'stuck';

export type SoloLadderStage = 'base' | 'burst' | 'consolidate';

export interface SoloNoteEvent {
  id: string;
  beat: number; // 0-based position in beats within the drill loop
  durationBeats: number;
  stringIndex: number; // 0 = e1 (thinnest top) .. 5 = E6 (thickest bottom)
  fret: number; // 0 = open string ("SOLTA")
  degree: SoloDegree;
  noteName: string;
  finger: 0 | 1 | 2 | 3 | 4; // 0 if open or rest
  picking: SoloPicking;
  role: SoloRole;
  isTargetNote: boolean;
  technique: SoloTechnique;
}

export interface SoloChordSlot {
  bar: number; // 0-based bar index inside loop
  symbol: string;
  rootMidi: number;
  intervals: number[]; // semitones from chord root
  pitchClasses: number[]; // 0..11
}

export interface SoloFretWindow {
  minFret: number;
  maxFret: number;
  hasOpenNotes: boolean;
}

export interface SoloMapNode {
  stringIndex: number;
  fret: number;
  degree: SoloDegree;
  noteName: string;
  finger: 0 | 1 | 2 | 3 | 4;
  role: SoloRole;
  isTargetNote: boolean;
}

export interface SoloDrillVariationMeta {
  id: SoloDrillVariationId;
  label: string;
}

export interface SoloDrillMeta {
  id: SoloDrillId;
  level: 1 | 2 | 3 | 4;
  title: string;
  shortTitle: string;
  tip: string;
  defaultBpm: number;
  minBpm: number;
  maxBpm: number;
  bars: number;
  beatsPerBar: number;
  isMinor: boolean;
  variations?: SoloDrillVariationMeta[];
}

export interface BuiltSoloDrill {
  meta: SoloDrillMeta;
  key: SoloKey;
  variationId?: SoloDrillVariationId;
  totalBeats: number;
  bars: number;
  beatsPerBar: number;
  events: SoloNoteEvent[];
  chords: SoloChordSlot[];
  mapNodes: SoloMapNode[];
  fretWindow: SoloFretWindow;
  hasOpenNotes: boolean;
}

export interface SoloAudioLayers {
  groove: boolean;
  harmony: boolean;
  guide: boolean;
}

export type SoloVolumePct = 70 | 100 | 130 | 160;

export interface SoloTransportSnapshot {
  isPlaying: boolean;
  isPaused: boolean;
  isCountIn: boolean;
  countInBeat: number; // 1..4 while counting in
  loopBeat: number; // 0..totalBeats
  totalBeats: number;
  barIndex: number; // 0-based inside loop
  beatInBar: number; // 0-based inside bar
  absoluteBar: number; // 0-based since playback started
  completedCycles: number;
  effectiveBpm: number;
  ladderStage: SoloLadderStage | null;
  isCallPhase: boolean; // true = ESCUTE, false = SUA VEZ (when call_response)
  audioTime: number;
  currentChord: SoloChordSlot | null;
  nextChord: SoloChordSlot | null;
  activeEvent: SoloNoteEvent | null;
  nextEvent: SoloNoteEvent | null;
}

export interface SoloDrillProgress {
  stars: 0 | 1 | 2 | 3;
  bestCleanBpm: number | null;
  lastBpm: number;
  attempts: number;
  totalSeconds?: number;
  lastSessionSeconds?: number;
  sessionsCount?: number;
  lastPracticedAt?: string;
}

export interface SoloStorageState {
  version: 1;
  lastDrillId: SoloDrillId;
  lastKey: SoloKey;
  lastVariationId: SoloDrillVariationId;
  lastGroove: SoloGrooveStyle;
  lastGuideMode: SoloGuideMode;
  lastLabelMode: SoloLabelMode;
  lastCycles: SoloCycleOption;
  volumePct?: SoloVolumePct;
  layers: SoloAudioLayers;
  progress: Record<SoloDrillId, SoloDrillProgress>;
}
