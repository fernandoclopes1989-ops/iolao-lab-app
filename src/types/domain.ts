export type AppTab = 'home' | 'track' | 'lab' | 'exams' | 'vault';

export type TrafficLight = 'red' | 'yellow' | 'green';

export type IntervalRole =
  | 'tonic'
  | 'third-major'
  | 'third-minor'
  | 'fifth'
  | 'seventh'
  | 'tension';

export type TimeSignature = '2/4' | '3/4' | '4/4' | '6/8';

export type FeelMode = 'straight' | 'swing';

export type GapClickMode = 'off' | 'every2' | 'every4';

export type ReverbMode = 'dry' | 'room';

export type DidacticSpeed = 0.5 | 0.75 | 1;

export type NotationRegion = 'BR' | 'US';

export type LessonRating = 'stuck' | 1 | 2 | 3;

export type LadderStep = 1 | 2 | 3 | 4;

export interface ParsedChord {
  raw: string;
  root: string;
  accidental: '' | '#' | 'b' | '𝄪' | '𝄫';
  quality: string;
  tensions: string;
  bassNote: string | null;
}

export type SymptomTag =
  | 'limpo'
  | 'abafou'
  | 'abertura'
  | 'escadinha'
  | 'pestana'
  | 'perdi_pendulo'
  | 'travou_troca'
  | 'tchac_sujo';

export type PracticeLens = 'xray' | 'strum' | 'fingerpick' | 'combo';

export interface BarreInfo {
  fret: number;
  fromString: number; // 0 = 6th (E2), 5 = 1st (e4)
  toString: number;
}

export interface ChordVoicing {
  id: string;
  symbol: string;
  label: string;
  root: string;
  /** 6 strings: index 0 = 6th (E2), index 5 = 1st (e4). -1 = muted, 0 = open, >0 = fret. */
  frets: [number, number, number, number, number, number];
  /** 0 = open/muted, 1..4 = finger */
  fingers: [number, number, number, number, number, number];
  baseFret: number;
  barre?: BarreInfo;
  category: 'open' | 'barre' | 'movable' | 'triad' | 'shell' | 'slash' | 'mpb';
  difficulty: 1 | 2 | 3 | 4;
  cagedShape?: 'C' | 'A' | 'G' | 'E' | 'D';
  expectedPitchClasses?: number[];
  allowOmittedRoot?: boolean;
  allowOmittedFifth?: boolean;
  notes?: string;
}

export interface MorphStep {
  chordId: string;
  label: string;
  changedDegree: string;
  moodNote: string;
}

export interface MorphGroup {
  id: string;
  title: string;
  description: string;
  steps: MorphStep[];
}

export interface SwapFingerVector {
  finger: 1 | 2 | 3 | 4;
  role: 'pivot' | 'guide' | 'jump' | 'leave';
  fromString: number; // 0..5 or -1 if finger enters fresh from air
  fromFret: number;
  toString: number; // 0..5 or -1 if finger leaves chord
  toFret: number;
  landingOrder: 1 | 2 | 3;
  blockLabel?: string; // e.g., "Em pinça · #1" or "Em bloco · #2"
  note: string;
}

export interface SwapXRayData {
  id: string;
  fromChordId: string;
  toChordId: string;
  pairLabel: string;
  protocol: 'pivot' | 'guide' | 'block' | 'slide' | 'release';
  protocolTitle: string;
  protocolTip: string;
  landingTip: string;
  fingers: SwapFingerVector[];
}

export type StrokeAction = 'D' | 'U' | 'ghostD' | 'ghostU' | 'X' | 'ant';

export type StringZone = 'bordoes' | 'meio' | 'primas' | 'cheio';

export interface PatternStep {
  label: string;
  beatIndex: number;
  subdivision: number;
  action: StrokeAction;
  zone?: StringZone;
  accent?: boolean;
}

export interface RightHandPattern {
  id: string;
  kind: 'strum' | 'fingerpick';
  order: number;
  name: string;
  shortName: string;
  phase: 1 | 2 | 3 | 4 | 5;
  timeSignature: TimeSignature;
  defaultFeel: FeelMode;
  defaultBpm: number;
  zoneHint: string;
  techniqueTip: string;
  exampleSongs: string[];
  steps: PatternStep[];
  pickSequence?: Array<'P' | 'i' | 'm' | 'a' | 'Pi' | 'ghost'>;
  isStaccatoDemo?: boolean;
  isGhostNote?: boolean;
}

export interface TrackedItemProgress {
  id: string;
  label: string;
  category: 'pair' | 'chord' | 'strum' | 'fingerpick' | 'agility';
  phase: 1 | 2 | 3 | 4 | 5;
  chordIds?: string[];
  status: TrafficLight;
  locked?: boolean;
  unlockRequirementId?: string;
  /** Unique local YYYY-MM-DD calendar days with at least one clean pass. */
  cleanDayDates: string[];
  consecutiveCleanToday: number;
  consecutiveFailsSession: number;
  stuckBpmDays: number;
  lastBpmRecord: number;
  lastBpmChangeDate: string;
  currentBpm: number;
  targetBpm: number;
  srsIntervalDays: number; // 0, 1, 3, 7, 14 (and legacy 4, 30 migrated cleanly)
  nextReviewDate: string; // local YYYY-MM-DD
  symptomCounts: Record<SymptomTag, number>;
  ladderStep: 1 | 2 | 3 | 4;
  packagingMode?: 'standard' | 'ghost_landing' | 'xray_pluck' | 'random_beat3';
  notes?: string;
}

export type EarCategoryId =
  | 'feel'
  | 'meter'
  | 'intervals'
  | 'triads'
  | 'tetrads'
  | 'dominant_target'
  | 'progressions'
  | 'cents';

export interface EarCategoryStats {
  id: EarCategoryId;
  label: string;
  attempts: number;
  correct: number;
  confusedWith: Record<string, number>;
  srsIntervalDays: number;
  nextReviewDate: string;
}

export interface SongSection {
  name: string;
  bars: string[];
  note?: string;
}

export interface SongEntry {
  id: string;
  title: string;
  artist: string;
  phase: 1 | 2 | 3 | 4 | 5;
  originalKey: string;
  timeSignature: TimeSignature;
  bpm: number;
  mqmRef: string;
  patternId: string;
  secondaryPatternId?: string;
  simplifiedBars: SongSection[];
  courseBars: SongSection[];
  compactBars: SongSection[];
  capoTip: string;
  whyHere: string;
  auditAlert?: string;
  isCustom?: boolean;
  isUserEdited?: boolean;
  isLevel2Bridge?: boolean;
}

export interface SessionHistoryEntry {
  id: string;
  date: string; // local YYYY-MM-DD
  durationSec: number;
  mode: '15min' | '25min' | '40min' | '18min' | '4min';
  focusItemId?: string;
  focusLabel: string;
  cleanCount: number;
  failCount: number;
  fatigueTriggered?: boolean;
  xpEarned?: number;
}

export interface SessionBlock {
  id: string;
  order: number;
  title: string;
  durationSec: number;
  kind: 'warmup' | 'srs' | 'lesson' | 'focus' | 'theory' | 'ear' | 'vault' | 'song';
  bucket: '70' | '20' | '10';
  description: string;
  instruction: string;
  itemId?: string;
  lessonId?: string;
  chordPair?: [string, string];
  patternId?: string;
  songId?: string;
  angleLabel?: string;
  requiresPhysical: boolean;
}

export interface SessionPlan {
  id: string;
  mode: '15min' | '25min' | '40min' | '18min' | '4min';
  createdDate: string;
  totalDurationSec: number;
  blocks: SessionBlock[];
  srsPickedLabel?: string;
  teaserLabel?: string;
  rotationAngle?: string;
}

export interface LessonProgressRecord {
  lessonId: string;
  stars: 0 | 1 | 2 | 3;
  bestCleanBpm: number;
  ladderStep: LadderStep;
  attempts: number;
  cleanStreak: number;
  stuckCount: number;
  lastPracticedDate: string;
  srsIntervalDays: number;
  nextReviewDate: string;
  completed: boolean;
}

export type AchievementId =
  | 'pulso_de_aco'
  | 'dedilhado_x_limpo'
  | 'domador_de_triades'
  | 'zero_erro_x7m'
  | 'pestana_sem_bico'
  | 'ouvido_de_ouro'
  | 'aprovado_harmonia_1'
  | 'aprovado_percepcao_1';

export interface AchievementBadge {
  id: AchievementId;
  title: string;
  description: string;
  unlockedAt?: string;
  xpBonus: number;
}

export interface StreakState {
  current: number;
  best: number;
  lastActiveDate: string | null;
  weeklyShieldAvailable: boolean;
  shieldResetWeekKey: string;
  shieldUsedDate?: string | null;
}

export interface HarmonyExamRecord {
  date: string;
  score100: number;
  passed: boolean;
  sectionScores: Record<string, { earned: number; max: number }>;
}

export interface EarExamRecord {
  date: string;
  score100: number;
  score10: number;
  passed: boolean;
  sectionScores: Record<string, { earned: number; max: number }>;
  diagnosticMode?: boolean;
}

export interface AudioCompareExample {
  id: string;
  label: string;
  description: string;
  kind: 'chord' | 'chordSeq' | 'melodic' | 'pattern' | 'intervals' | 'st_sw' | 'meter' | 'cents';
  chordId?: string;
  chordIds?: string[];
  midiNotes?: number[];
  patternId?: string;
  bpm?: number;
  feel?: FeelMode;
  timeSignature?: TimeSignature;
  centsOffset?: number;
}

export type LessonTrack = 'T' | 'V' | 'P' | 'B';

export interface LessonCrossLink {
  lessonId: string;
  label: string;
}

export interface LessonQuizOption {
  id: string;
  label: string;
}

export interface Lesson6Block {
  id: string;
  code: string;
  track: LessonTrack;
  phase: 1 | 2 | 3 | 4 | 5;
  order: number;
  mqmRef: string;
  title: string;
  /** Block 1: 1-sentence objective ("Nesta aula você vai aprender...") */
  objective: string;
  /** Block 2: Practical purpose (1-2 lines connecting to Prova I & guitar) */
  whyItMatters: string;
  /** Block 3: Clickable inline audio examples + A vs B comparison */
  audioExamples: AudioCompareExample[];
  compareNotePt?: string;
  /** Block 4: Step-by-step 1-2-3 hands instructions */
  steps123: [string, string, string];
  chordIds: string[];
  fretboardHighlightMode?: 'chord' | 'scale' | 'interval' | 'open_strings';
  visualKind?: 'strum' | 'fingerpick' | 'staff' | 'chord' | 'ear' | 'stretch' | 'bonus';
  patternId?: string;
  patternBpm: number;
  timeSignature: TimeSignature;
  defaultFeel: FeelMode;
  /** Block 5: Integrated practical mission (left + right together) */
  missionPrompt: string;
  targetBpm: number;
  ladderSteps: [string, string, string, string];
  /** Block 6: Advancement criterion */
  advanceCriteria: string;
  /** Collapsible dense theory drawer ("Ver detalhe técnico") */
  technicalDetailPt: string;
  /** Cross-links connecting theory, guitar, ear, and bonus lessons */
  crossLinks?: LessonCrossLink[];
  /** Optional inline quick quiz for T/P/B lessons */
  quizPrompt?: string;
  quizOptions?: LessonQuizOption[];
  quizAnswerId?: string;
  quizExplainPt?: string;
  /** Optional linked vault item id for synced SRS/TrafficLight */
  linkedItemId?: string;
  tags: string[];
}

export type GChordStyle = 'pincer' | 'classic' | 'four_fingers';

export type BpmEvaluation = 'limpo' | 'quase' | 'travou';

export interface BpmProgressEntry {
  ultimoBpm: number;
  melhorBpmLimpo: number | null;
  ultimaAvaliacao: BpmEvaluation;
  tentativas: number;
  proximoBpmSugerido: number;
}

export interface ActiveMissionSnapshot {
  plan: SessionPlan;
  blocoAtual: number; // 0-based index
  degrauAtual: number; // 1..4
  tempoRestante: number; // seconds left in current block
  itensConcluidos: number[]; // completed block indices
  cleanCount: number;
  failCount: number;
  fatigueDiverted: boolean;
  savedDate: string;
  savedAt: string;
}

export interface UserSettings {
  masterVolume: number; // 0..0.7
  reverbMode: ReverbMode;
  reverbMix: number; // 0..0.5
  metronomeEnabled: boolean;
  guitarGuideEnabled: boolean;
  bluetoothAlertDismissed: boolean;
  showIntervalColors: boolean;
  defaultFeel: FeelMode;
  notationRegion: NotationRegion;
  defaultSpeed: DidacticSpeed;
  countInBars: 0 | 1 | 2;
  gChordStyle?: GChordStyle;
}

export interface StorageState {
  schemaVersion: 2;
  lastUpdated: string;
  currentPhase: 1 | 2 | 3 | 4 | 5;
  rotationDayIndex: number;
  missionMinutes: 15 | 25 | 40;
  items: Record<string, TrackedItemProgress>;
  lessons: Record<string, LessonProgressRecord>;
  earStats: Record<EarCategoryId, EarCategoryStats>;
  permBpmRecords: Record<string, number>;
  oneMinChangeRecords: Record<string, number>;
  bpmProgress: Record<string, BpmProgressEntry>;
  stretchLadderFret: number; // 7 (7-9), 5 (5-8), 3 (3-6), 1 (1-4)
  stretchCleanStreak: number; // consecutive "Limpo" completions at current stretch region
  stretchPattern: StretchPatternId; // '1-2-3' | '2-3-4' | '1-2-3-4'
  stretchSuggestion: {
    direction: 'down' | 'up';
    targetFret: number;
    messagePt: string;
  } | null;
  customSongs: SongEntry[];
  quizScores: {
    harmony1Best: number | null; // 0..10 legacy scaled from 0..100
    ear1Best: number | null; // 0..10
    harmony1Best100: number | null;
    ear1Best100: number | null;
  };
  harmonyExamHistory: HarmonyExamRecord[];
  earExamHistory: EarExamRecord[];
  xp: number;
  streak: StreakState;
  unlockedAchievements: Record<string, string>; // AchievementId -> ISO date
  tapRhythmBestAccuracy: number | null;
  intervalHunterCorrect: number;
  intervalHunterAttempts: number;
  labChallengeCorrect: number;
  labChallengeAttempts: number;
  history: SessionHistoryEntry[];
  settings: UserSettings;
}

export type StretchPatternId = '1-2-3' | '2-3-4' | '1-2-3-4';

export interface QuickGuideStep {
  beat: string;
  direction: string;
  action: 'TOCA' | 'NO AR' | 'TCHAC' | 'ABAFADO' | 'DEDO';
  detail?: string;
}

export interface QuickGuideSpec {
  maoEsquerda: string;
  maoDireitaDirecao: string;
  mapaDeTempos: QuickGuideStep[];
  comoSaberSeAcertou: string;
  legendaLimpa: boolean;
}

export interface StorageAdapter {
  load(): StorageState;
  save(state: StorageState): void;
  clear(): void;
}
