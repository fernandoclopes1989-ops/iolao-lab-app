import {
  BuiltSoloDrill,
  SoloAudioLayers,
  SoloChordSlot,
  SoloCycleOption,
  SoloGrooveStyle,
  SoloGuideMode,
  SoloLadderStage,
  SoloNoteEvent,
  SoloTransportSnapshot,
} from './soloTypes';
import { midiFromStringFret } from './soloDrills';

export interface SoloEngineConfig {
  drill: BuiltSoloDrill;
  baseBpm: number;
  grooveStyle: SoloGrooveStyle;
  guideMode: SoloGuideMode;
  layers: SoloAudioLayers;
  targetCycles: SoloCycleOption;
  onCycleComplete?: (completedCycles: number) => void;
  onBarChange?: (info: {
    barIndex: number;
    absoluteBar: number;
    completedCycles: number;
    effectiveBpm: number;
    ladderStage: SoloLadderStage | null;
    isCallPhase: boolean;
    currentChord: SoloChordSlot | null;
    nextChord: SoloChordSlot | null;
  }) => void;
}

const LOOKAHEAD_SEC = 0.14;
const SCHEDULER_INTERVAL_MS = 25;

interface ScheduledStepState {
  isCountIn: boolean;
  countInBeat: number; // 0..3
  absBeat: number; // integer 0..∞
  loopBeat: number; // 0..totalBeats
  barIndex: number;
  beatInBar: number;
  absoluteBar: number;
  completedCycles: number;
  startAudioTime: number;
  durationSec: number;
  effectiveBpm: number;
  ladderStage: SoloLadderStage | null;
  isCallPhase: boolean;
}

function getLadderInfo(
  drillId: string,
  barIndex: number,
  baseBpm: number
): { effectiveBpm: number; stage: SoloLadderStage | null } {
  if (drillId !== 'speed_ladder') {
    return { effectiveBpm: baseBpm, stage: null };
  }
  const modBar = ((barIndex % 6) + 6) % 6;
  if (modBar <= 1) return { effectiveBpm: baseBpm, stage: 'base' };
  if (modBar <= 3) return { effectiveBpm: baseBpm + 10, stage: 'burst' };
  return { effectiveBpm: baseBpm + 5, stage: 'consolidate' };
}

class SoloAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timerId: number | null = null;
  private activeNodes = new Set<AudioNode>();
  private config: SoloEngineConfig | null = null;
  private barTimers = new Set<number>();

  private volumePct = 100;
  private isPlaying = false;
  private isPaused = false;
  private isCountIn = false;
  private countInBeatCursor = 0; // next count-in beat to schedule (0..3)
  private nextAbsBeat = 0; // next integer beat to schedule after count-in
  private nextBeatTime = 0;
  private currentStep: ScheduledStepState | null = null;
  private frozenSnapshot: SoloTransportSnapshot | null = null;
  private lastReportedBar = -1;
  private lastSnapshotTime = 0;
  private finishTimeoutId: number | null = null;

  private computeMasterGain(): number {
    // ~3.2x boost vs old 0.78, safely bounded by the DynamicsCompressorNode limiter
    return Math.max(0.2, Math.min(4.2, 2.45 * (this.volumePct / 100)));
  }

  public getVolumePct(): number {
    return this.volumePct;
  }

  public setVolumePct(pct: number): void {
    const safe = Number.isFinite(pct) ? Math.max(30, Math.min(200, pct)) : 100;
    this.volumePct = safe;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.computeMasterGain(), this.ctx.currentTime, 0.02);
    }
    try {
      window.localStorage.setItem('violao_lab_audio_volume_pct', String(safe));
    } catch {
      // Ignore storage errors
    }
  }

  public isPausedState(): boolean {
    return this.isPaused;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      const now = this.ctx.currentTime;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.computeMasterGain(), now);

      this.limiter = this.ctx.createDynamicsCompressor();
      this.limiter.threshold.setValueAtTime(-12, now);
      this.limiter.knee.setValueAtTime(10, now);
      this.limiter.ratio.setValueAtTime(8, now);
      this.limiter.attack.setValueAtTime(0.003, now);
      this.limiter.release.setValueAtTime(0.15, now);

      this.masterGain.connect(this.limiter);
      this.limiter.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private trackNode<T extends AudioNode>(node: T): T {
    this.activeNodes.add(node);
    return node;
  }

  private untrackNode(node: AudioNode): void {
    this.activeNodes.delete(node);
  }

  private clearBarTimers(): void {
    for (const tid of this.barTimers) {
      window.clearTimeout(tid);
    }
    this.barTimers.clear();
  }

  private stopActiveVoices(): void {
    for (const node of this.activeNodes) {
      try {
        if ('stop' in node && typeof (node as AudioScheduledSourceNode).stop === 'function') {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeNodes.clear();
  }

  public updateConfig(config: SoloEngineConfig): void {
    this.config = config;
  }

  public play(config: SoloEngineConfig): void {
    this.start(config);
  }

  public restart(config: SoloEngineConfig): void {
    this.start(config);
  }

  public start(config: SoloEngineConfig): void {
    this.stop();
    this.config = config;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.isPlaying = true;
    this.isPaused = false;
    this.isCountIn = true;
    this.countInBeatCursor = 0;
    this.nextAbsBeat = 0;
    this.lastReportedBar = -1;
    this.nextBeatTime = ctx.currentTime + 0.08;
    this.currentStep = null;
    this.frozenSnapshot = null;

    this.scheduler();
    this.timerId = window.setInterval(() => this.scheduler(), SCHEDULER_INTERVAL_MS);
  }

  public pause(): void {
    if (!this.isPlaying) return;
    // Capture exact visual position BEFORE stopping voices so UI stays frozen right there
    this.frozenSnapshot = {
      ...this.getTransportSnapshot(),
      isPlaying: false,
      isPaused: true,
    };
    this.isPlaying = false;
    this.isPaused = true;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.finishTimeoutId !== null) {
      window.clearTimeout(this.finishTimeoutId);
      this.finishTimeoutId = null;
    }
    this.clearBarTimers();
    this.stopActiveVoices();
  }

  public resume(): void {
    if (!this.isPaused || !this.config) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Rewind nextAbsBeat by 1 only if we were mid-beat, or continue cleanly from frozen bar/beat
    if (this.frozenSnapshot && !this.frozenSnapshot.isCountIn && this.currentStep) {
      this.nextAbsBeat = this.currentStep.absBeat + 1;
    }

    this.isPlaying = true;
    this.isPaused = false;
    this.frozenSnapshot = null;
    this.nextBeatTime = ctx.currentTime + 0.05;
    // Allow bar callback to fire right away on next scheduled step if needed
    this.lastReportedBar = -1;

    this.scheduler();
    this.timerId = window.setInterval(() => this.scheduler(), SCHEDULER_INTERVAL_MS);
  }

  public stop(): void {
    this.isPlaying = false;
    this.isPaused = false;
    this.isCountIn = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.finishTimeoutId !== null) {
      window.clearTimeout(this.finishTimeoutId);
      this.finishTimeoutId = null;
    }
    this.clearBarTimers();
    this.stopActiveVoices();
    this.currentStep = null;
    this.frozenSnapshot = null;
    this.lastReportedBar = -1;
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        // Ignore close error
      }
      this.ctx = null;
      this.masterGain = null;
      this.limiter = null;
      this.noiseBuffer = null;
    }
  }

  public previewNote(midi: number): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.scheduleNylonPluck(ctx, midi, ctx.currentTime + 0.01, 0.72, 0.42, false);
  }

  private scheduler(): void {
    if (!this.isPlaying || !this.ctx || !this.config) return;

    const now = this.ctx.currentTime;
    while (this.nextBeatTime < now + LOOKAHEAD_SEC) {
      const cfg = this.config;
      const drill = cfg.drill;
      const beatsPerBar = drill.beatsPerBar;
      const totalBeats = drill.totalBeats;

      if (this.isCountIn) {
        const beatIdx = this.countInBeatCursor; // 0..3
        const beatDur = 60 / Math.max(40, cfg.baseBpm);
        this.scheduleCountInClick(this.ctx, this.nextBeatTime, beatIdx === 0);

        this.currentStep = {
          isCountIn: true,
          countInBeat: beatIdx,
          absBeat: -4 + beatIdx,
          loopBeat: 0,
          barIndex: 0,
          beatInBar: beatIdx,
          absoluteBar: -1,
          completedCycles: 0,
          startAudioTime: this.nextBeatTime,
          durationSec: beatDur,
          effectiveBpm: cfg.baseBpm,
          ladderStage: drill.meta.id === 'speed_ladder' ? 'base' : null,
          isCallPhase: cfg.guideMode === 'call_response',
        };

        this.countInBeatCursor += 1;
        this.nextBeatTime += beatDur;
        if (this.countInBeatCursor >= 4) {
          this.isCountIn = false;
        }
        continue;
      }

      const absBeat = this.nextAbsBeat;
      const loopBeat = absBeat % totalBeats;
      const barIndex = Math.floor(loopBeat / beatsPerBar);
      const beatInBar = loopBeat % beatsPerBar;
      const absoluteBar = Math.floor(absBeat / beatsPerBar);
      const completedCycles = Math.floor(absBeat / totalBeats);

      // Finite cycle stop check right at the start of the extra cycle
      if (
        cfg.targetCycles !== 'free' &&
        completedCycles >= cfg.targetCycles &&
        beatInBar === 0 &&
        barIndex === 0
      ) {
        const delayMs = Math.max(0, (this.nextBeatTime - now) * 1000);
        const finalCycles = completedCycles;
        const cb = cfg.onCycleComplete;
        this.isPlaying = false;
        if (this.timerId !== null) {
          window.clearInterval(this.timerId);
          this.timerId = null;
        }
        this.finishTimeoutId = window.setTimeout(() => {
          this.finishTimeoutId = null;
          this.stopActiveVoices();
          this.currentStep = null;
          cb?.(finalCycles);
        }, delayMs);
        return;
      }

      const { effectiveBpm, stage } = getLadderInfo(drill.meta.id, barIndex, cfg.baseBpm);
      const beatDur = 60 / Math.max(40, effectiveBpm);
      const isCallPhase =
        cfg.guideMode === 'always'
          ? true
          : cfg.guideMode === 'free'
            ? false
            : absoluteBar % 2 === 0;

      const currentChord = drill.chords[barIndex] ?? drill.chords[0] ?? null;
      const nextChord = drill.chords[(barIndex + 1) % drill.chords.length] ?? currentChord;

      this.currentStep = {
        isCountIn: false,
        countInBeat: 4,
        absBeat,
        loopBeat,
        barIndex,
        beatInBar,
        absoluteBar,
        completedCycles,
        startAudioTime: this.nextBeatTime,
        durationSec: beatDur,
        effectiveBpm,
        ladderStage: stage,
        isCallPhase,
      };

      if (this.lastReportedBar !== absoluteBar) {
        this.lastReportedBar = absoluteBar;
        const notifyTime = Math.max(0, (this.nextBeatTime - now) * 1000);
        const payload = {
          barIndex,
          absoluteBar,
          completedCycles,
          effectiveBpm,
          ladderStage: stage,
          isCallPhase,
          currentChord,
          nextChord,
        };
        const tid = window.setTimeout(() => {
          this.barTimers.delete(tid);
          if (this.isPlaying && this.config?.onBarChange) {
            this.config.onBarChange(payload);
          }
        }, notifyTime);
        this.barTimers.add(tid);
      }

      // 1) Groove layer (kick + rimshot + subtle shaker)
      if (cfg.layers.groove) {
        this.scheduleGrooveBeat(this.ctx, this.nextBeatTime, beatInBar, absoluteBar, beatDur, cfg.grooveStyle);
      }

      // 2) Harmony layer (warm bass root + soft nylon chord pad)
      if (cfg.layers.harmony && currentChord) {
        this.scheduleHarmonyBeat(this.ctx, this.nextBeatTime, beatInBar, beatDur, currentChord);
      }

      // 3) Guide melody layer (warm synthesized nylon pluck)
      const shouldPlayGuide = cfg.layers.guide && isCallPhase;
      if (shouldPlayGuide) {
        this.scheduleGuideNotesForBeat(this.ctx, this.nextBeatTime, loopBeat, beatDur, drill.events);
      }

      this.nextAbsBeat += 1;
      this.nextBeatTime += beatDur;
    }
  }

  private scheduleCountInClick(ctx: AudioContext, time: number, accent: boolean): void {
    if (!this.masterGain) return;
    const osc = this.trackNode(ctx.createOscillator());
    const gain = this.trackNode(ctx.createGain());
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(accent ? 1050 : 760, time);
    osc.frequency.exponentialRampToValueAtTime(accent ? 620 : 480, time + 0.045);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(accent ? 0.28 : 0.17, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.08);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.onended = () => {
      this.untrackNode(osc);
      this.untrackNode(gain);
    };
    osc.start(time);
    osc.stop(time + 0.09);
  }

  private scheduleGrooveBeat(
    ctx: AudioContext,
    time: number,
    beatInBar: number,
    absoluteBar: number,
    beatDur: number,
    style: SoloGrooveStyle
  ): void {
    if (style === 'pop_rock') {
      if (beatInBar === 0 || beatInBar === 2) {
        this.scheduleKick(ctx, time, beatInBar === 0 ? 0.42 : 0.34);
      }
      if (beatInBar === 1 || beatInBar === 3) {
        this.scheduleRim(ctx, time, 0.2);
      }
      this.scheduleShaker(ctx, time, 0.06);
      this.scheduleShaker(ctx, time + beatDur * 0.5, 0.045);
      return;
    }

    if (style === 'balada') {
      if (beatInBar === 0) {
        this.scheduleKick(ctx, time, 0.36);
      } else if (beatInBar === 1) {
        this.scheduleKick(ctx, time + beatDur * 0.5, 0.24);
      } else if (beatInBar === 2) {
        this.scheduleRim(ctx, time, 0.16);
      }
      this.scheduleShaker(ctx, time, 0.04);
      if (beatInBar === 1 || beatInBar === 3) {
        this.scheduleShaker(ctx, time + beatDur * 0.5, 0.032);
      }
      return;
    }

    // mpb_bossa: warm gentle syncopated bossa pulse
    if (beatInBar === 0 || beatInBar === 2) {
      this.scheduleKick(ctx, time, 0.32);
    } else {
      this.scheduleKick(ctx, time + beatDur * 0.5, 0.18);
    }
    const isEvenBar = absoluteBar % 2 === 1;
    if (!isEvenBar) {
      if (beatInBar === 0) this.scheduleRim(ctx, time, 0.15);
      if (beatInBar === 1) this.scheduleRim(ctx, time + beatDur * 0.5, 0.16);
      if (beatInBar === 3) this.scheduleRim(ctx, time, 0.14);
    } else {
      if (beatInBar === 0) this.scheduleRim(ctx, time + beatDur * 0.5, 0.14);
      if (beatInBar === 2) this.scheduleRim(ctx, time, 0.16);
      if (beatInBar === 3) this.scheduleRim(ctx, time + beatDur * 0.5, 0.12);
    }
    this.scheduleShaker(ctx, time, 0.042);
    this.scheduleShaker(ctx, time + beatDur * 0.5, 0.032);
  }

  private scheduleKick(ctx: AudioContext, time: number, level: number): void {
    if (!this.masterGain) return;
    const osc = this.trackNode(ctx.createOscillator());
    const gain = this.trackNode(ctx.createGain());
    osc.type = 'sine';
    osc.frequency.setValueAtTime(132, time);
    osc.frequency.exponentialRampToValueAtTime(46, time + 0.11);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.onended = () => {
      this.untrackNode(osc);
      this.untrackNode(gain);
    };
    osc.start(time);
    osc.stop(time + 0.22);
  }

  private scheduleRim(ctx: AudioContext, time: number, level: number): void {
    if (!this.masterGain || !this.noiseBuffer) return;
    const noise = this.trackNode(ctx.createBufferSource());
    noise.buffer = this.noiseBuffer;

    const filter = this.trackNode(ctx.createBiquadFilter());
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1750, time);
    filter.Q.setValueAtTime(3.2, time);

    const gain = this.trackNode(ctx.createGain());
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.onended = () => {
      this.untrackNode(noise);
      this.untrackNode(filter);
      this.untrackNode(gain);
    };
    noise.start(time);
    noise.stop(time + 0.055);
  }

  private scheduleShaker(ctx: AudioContext, time: number, level: number): void {
    if (!this.masterGain || !this.noiseBuffer) return;
    const noise = this.trackNode(ctx.createBufferSource());
    noise.buffer = this.noiseBuffer;

    const filter = this.trackNode(ctx.createBiquadFilter());
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(6200, time);

    const gain = this.trackNode(ctx.createGain());
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.onended = () => {
      this.untrackNode(noise);
      this.untrackNode(filter);
      this.untrackNode(gain);
    };
    noise.start(time);
    noise.stop(time + 0.05);
  }

  private scheduleHarmonyBeat(
    ctx: AudioContext,
    time: number,
    beatInBar: number,
    beatDur: number,
    chord: SoloChordSlot
  ): void {
    if (beatInBar === 0) {
      // Warm plucked bass root
      this.scheduleBassNote(ctx, chord.rootMidi - 12, time, beatDur * 1.9, 0.24);
      // Soft chord pad voicing
      const chordMidis = chord.intervals.map((iv) => chord.rootMidi + iv + 12);
      chordMidis.forEach((m, i) => {
        this.scheduleChordPad(ctx, m, time + i * 0.022, beatDur * 3.85, 0.055);
      });
    } else if (beatInBar === 2) {
      // Gentle bass pulse on beat 3
      const fifthOrRoot = chord.rootMidi - 12 + (chord.intervals.includes(7) ? 7 : 0);
      this.scheduleBassNote(ctx, fifthOrRoot, time, beatDur * 1.4, 0.16);
    }
  }

  private scheduleBassNote(
    ctx: AudioContext,
    midi: number,
    time: number,
    durSec: number,
    level: number
  ): void {
    if (!this.masterGain) return;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const osc = this.trackNode(ctx.createOscillator());
    const filter = this.trackNode(ctx.createBiquadFilter());
    const gain = this.trackNode(ctx.createGain());

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level * 1.15, time + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.18, durSec));

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.onended = () => {
      this.untrackNode(osc);
      this.untrackNode(filter);
      this.untrackNode(gain);
    };
    osc.start(time);
    osc.stop(time + Math.max(0.2, durSec + 0.03));
  }

  private scheduleChordPad(
    ctx: AudioContext,
    midi: number,
    time: number,
    durSec: number,
    level: number
  ): void {
    if (!this.masterGain) return;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);
    const osc = this.trackNode(ctx.createOscillator());
    const filter = this.trackNode(ctx.createBiquadFilter());
    const gain = this.trackNode(ctx.createGain());

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, time);
    filter.frequency.exponentialRampToValueAtTime(1050, time + durSec);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level * 1.25, time + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.3, durSec));

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc.onended = () => {
      this.untrackNode(osc);
      this.untrackNode(filter);
      this.untrackNode(gain);
    };
    osc.start(time);
    osc.stop(time + Math.max(0.35, durSec + 0.04));
  }

  private scheduleGuideNotesForBeat(
    ctx: AudioContext,
    beatTime: number,
    loopBeat: number,
    beatDur: number,
    events: SoloNoteEvent[]
  ): void {
    for (const ev of events) {
      if (ev.technique === 'rest') continue;
      if (ev.beat >= loopBeat && ev.beat < loopBeat + 1) {
        const offsetBeats = ev.beat - loopBeat;
        const when = beatTime + offsetBeats * beatDur;
        const durSec = Math.max(0.14, ev.durationBeats * beatDur * 0.96);
        const midi = midiFromStringFret(ev.stringIndex, ev.fret);
        const isLegato = ev.technique === 'hammer' || ev.technique === 'pull' || ev.technique === 'slide';
        const level = ev.isTargetNote ? 0.36 : isLegato ? 0.22 : 0.29;
        this.scheduleNylonPluck(ctx, midi, when, durSec, level, isLegato);
      }
    }
  }

  private scheduleNylonPluck(
    ctx: AudioContext,
    midi: number,
    time: number,
    durSec: number,
    level: number,
    isLegato: boolean
  ): void {
    if (!this.masterGain) return;
    const freq = 440 * Math.pow(2, (midi - 69) / 12);

    const osc1 = this.trackNode(ctx.createOscillator());
    const osc2 = this.trackNode(ctx.createOscillator());
    const harmonicGain = this.trackNode(ctx.createGain());
    const filter = this.trackNode(ctx.createBiquadFilter());
    const gain = this.trackNode(ctx.createGain());

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, time);
    harmonicGain.gain.value = isLegato ? 0.22 : 0.34;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isLegato ? Math.max(1500, freq * 3.8) : Math.max(2400, freq * 5.8), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(1100, freq * 2.4), time + Math.min(0.45, durSec));

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(level * 1.15, time + (isLegato ? 0.012 : 0.005));
    gain.gain.exponentialRampToValueAtTime(0.0001, time + Math.max(0.18, durSec + 0.12));

    osc1.connect(filter);
    osc2.connect(harmonicGain);
    harmonicGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc1.onended = () => {
      this.untrackNode(osc1);
      this.untrackNode(osc2);
      this.untrackNode(harmonicGain);
      this.untrackNode(filter);
      this.untrackNode(gain);
    };

    const stopAt = time + Math.max(0.22, durSec + 0.16);
    osc1.start(time);
    osc2.start(time);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  public getTransportSnapshot(): SoloTransportSnapshot {
    const cfg = this.config;
    const drill = cfg?.drill;
    const totalBeats = drill?.totalBeats ?? 8;
    const now = this.ctx?.currentTime ?? 0;

    if (this.isPaused && this.frozenSnapshot) {
      return { ...this.frozenSnapshot };
    }

    if (!this.isPlaying || !this.currentStep || !drill || !cfg) {
      const firstChord = drill?.chords[0] ?? null;
      const secondChord = drill?.chords[1] ?? firstChord;
      const sorted = drill?.events.filter((e) => e.technique !== 'rest') ?? [];
      return {
        isPlaying: false,
        isPaused: false,
        isCountIn: false,
        countInBeat: 1,
        loopBeat: 0,
        totalBeats,
        barIndex: 0,
        beatInBar: 0,
        absoluteBar: 0,
        completedCycles: 0,
        effectiveBpm: cfg?.baseBpm ?? 72,
        ladderStage: drill?.meta.id === 'speed_ladder' ? 'base' : null,
        isCallPhase: true,
        audioTime: now,
        currentChord: firstChord,
        nextChord: secondChord,
        activeEvent: null,
        nextEvent: sorted[0] ?? null,
      };
    }

    const st = this.currentStep;
    const frac = Math.max(0, Math.min(0.999, (now - st.startAudioTime) / Math.max(0.05, st.durationSec)));
    this.lastSnapshotTime = now;

    if (st.isCountIn) {
      return {
        isPlaying: true,
        isPaused: false,
        isCountIn: true,
        countInBeat: st.countInBeat + 1,
        loopBeat: 0,
        totalBeats,
        barIndex: 0,
        beatInBar: st.countInBeat,
        absoluteBar: 0,
        completedCycles: 0,
        effectiveBpm: st.effectiveBpm,
        ladderStage: st.ladderStage,
        isCallPhase: st.isCallPhase,
        audioTime: this.lastSnapshotTime,
        currentChord: drill.chords[0] ?? null,
        nextChord: drill.chords[1] ?? drill.chords[0] ?? null,
        activeEvent: null,
        nextEvent: drill.events.find((e) => e.technique !== 'rest') ?? null,
      };
    }

    const smoothLoopBeat = (st.loopBeat + frac) % totalBeats;
    const barIndex = Math.floor(smoothLoopBeat / drill.beatsPerBar);
    const beatInBar = Math.floor(smoothLoopBeat % drill.beatsPerBar);
    const currentChord = drill.chords[barIndex] ?? drill.chords[0] ?? null;
    const nextChord = drill.chords[(barIndex + 1) % drill.chords.length] ?? currentChord;

    let activeEvent: SoloNoteEvent | null = null;
    let nextEvent: SoloNoteEvent | null = null;
    let minNextDist = Infinity;

    for (const ev of drill.events) {
      if (ev.technique === 'rest') continue;
      const start = ev.beat;
      const end = ev.beat + ev.durationBeats;
      if (smoothLoopBeat >= start && smoothLoopBeat < end) {
        activeEvent = ev;
      }
      let dist = start - smoothLoopBeat;
      if (dist <= 0.001) dist += totalBeats;
      if (dist < minNextDist) {
        minNextDist = dist;
        nextEvent = ev;
      }
    }

    return {
      isPlaying: true,
      isPaused: false,
      isCountIn: false,
      countInBeat: 4,
      loopBeat: smoothLoopBeat,
      totalBeats,
      barIndex,
      beatInBar,
      absoluteBar: st.absoluteBar,
      completedCycles: st.completedCycles,
      effectiveBpm: st.effectiveBpm,
      ladderStage: st.ladderStage,
      isCallPhase: st.isCallPhase,
      audioTime: this.lastSnapshotTime,
      currentChord,
      nextChord,
      activeEvent,
      nextEvent,
    };
  }
}

export const soloAudioEngine = new SoloAudioEngine();
