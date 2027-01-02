import {
  ChordVoicing,
  DidacticSpeed,
  FeelMode,
  GapClickMode,
  ReverbMode,
  RightHandPattern,
  TimeSignature,
} from '../types/domain';
import { fretToMidi, midiToFreq } from '../data/musicTheory';

export interface ScheduledBeatEvent {
  audioTime: number;
  barIndex: number;
  beatInBar: number; // 0-based main beat
  subdivisionIndex: number; // 0-based step index inside bar
  totalSteps: number;
  isMutedByGap: boolean;
  isCountIn: boolean;
  accent: boolean;
}

export interface MetronomeConfig {
  bpm: number;
  speedMultiplier?: DidacticSpeed;
  timeSignature: TimeSignature;
  feel: FeelMode;
  gapClick: GapClickMode;
  countInBars?: 0 | 1 | 2;
  metronomeEnabled: boolean;
  guitarGuideEnabled: boolean;
  pattern?: RightHandPattern | null;
  activeChord?: ChordVoicing | null;
  chordProvider?: (barIndex: number) => ChordVoicing | null;
  stepSoundProvider?: (evt: {
    barIndex: number;
    beatInBar: number;
    stepIndex: number;
    audioTime: number;
    durationSec: number;
    isCountIn: boolean;
    isMainBeat: boolean;
  }) => void;
  backingStyle?: 'groove_pop' | 'groove_balada' | 'groove_bossa' | 'click';
  backingEnabled?: boolean;
  subdivisionsPerBeat?: number; // 2 for eighths, 1 for quarters/6-8 eighths
}

const MAX_CACHE_SIZE = 96;

interface ActiveVoice {
  src: AudioBufferSourceNode;
  gain: GainNode;
  filter: BiquadFilterNode;
  stringKey?: string;
}

class GuitarAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private eqLow: BiquadFilterNode | null = null;
  private eqMid: BiquadFilterNode | null = null;
  private eqPresence: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private stringBufferCache = new Map<string, AudioBuffer>();
  private activeVoices = new Set<ActiveVoice>();
  private voiceByString = new Map<string, ActiveVoice>();
  private activeOscillators = new Set<OscillatorNode>();

  // Reverb settings
  private reverbMode: ReverbMode = 'room';
  private reverbMix = 0.16;

  // Scheduler state
  private schedulerTimer: number | null = null;
  private isRunning = false;
  private nextNoteTime = 0;
  private currentStepInBar = 0;
  private currentBarIndex = 0;
  private remainingCountInBars = 0;
  private config: MetronomeConfig | null = null;
  private beatQueue: ScheduledBeatEvent[] = [];
  private beatHistoryForTap: number[] = [];
  private noiseBuffer: AudioBuffer | null = null;
  private isPaused = false;
  private volumeBoostPct = (() => {
    if (typeof window === 'undefined') return 100;
    try {
      const saved = Number(window.localStorage.getItem('violao_lab_audio_volume_pct'));
      if (saved === 70 || saved === 100 || saved === 130 || saved === 160) return saved;
    } catch {
      // ignore
    }
    return 100;
  })();
  private masterVolume = 0.65;

  // Tuner sustain timer
  private tunerTimer: number | null = null;
  private tunerSource: AudioBufferSourceNode | null = null;
  private unlockedOnce = false;
  private visualTimers: number[] = [];

  public getContext(): AudioContext | null {
    return this.ctx;
  }

  public isUnlocked(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  public getCurrentTime(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  public getOutputLatency(): number {
    if (!this.ctx) return 0;
    const anyCtx = this.ctx as AudioContext & { outputLatency?: number; baseLatency?: number };
    const lat = (anyCtx.outputLatency ?? 0) + (anyCtx.baseLatency ?? 0);
    return Number.isFinite(lat) ? Math.min(0.25, Math.max(0, lat)) : 0;
  }

  private buildRoomImpulse(ctx: AudioContext, durationSec = 1.15, decay = 2.8): AudioBuffer {
    const rate = ctx.sampleRate || 44100;
    const length = Math.max(1024, Math.floor(rate * durationSec));
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let prev = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        // Subtle low-pass darkening so room feels wooden, never metallic
        const white = (Math.random() * 2 - 1) * env;
        const smooth = 0.42 * white + 0.58 * prev;
        prev = smooth;
        data[i] = smooth * 0.48;
      }
    }
    return impulse;
  }

  public unlock(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      const now = this.ctx.currentTime;

      // Subtle classical nylon body resonance EQ (~110 Hz warm body, ~220 Hz wood, ~2.2 kHz clarity)
      this.eqLow = this.ctx.createBiquadFilter();
      this.eqLow.type = 'peaking';
      this.eqLow.frequency.setValueAtTime(112, now);
      this.eqLow.Q.setValueAtTime(1.1, now);
      this.eqLow.gain.setValueAtTime(2.6, now);

      this.eqMid = this.ctx.createBiquadFilter();
      this.eqMid.type = 'peaking';
      this.eqMid.frequency.setValueAtTime(220, now);
      this.eqMid.Q.setValueAtTime(1.4, now);
      this.eqMid.gain.setValueAtTime(-1.8, now); // scoops boxiness / muddiness

      this.eqPresence = this.ctx.createBiquadFilter();
      this.eqPresence.type = 'peaking';
      this.eqPresence.frequency.setValueAtTime(2250, now);
      this.eqPresence.Q.setValueAtTime(0.9, now);
      this.eqPresence.gain.setValueAtTime(2.1, now);

      // Strong limiter/compressor before destination so loud boost stays clean across ALL sounds
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.setValueAtTime(-12, now);
      this.compressor.knee.setValueAtTime(10, now);
      this.compressor.ratio.setValueAtTime(8, now);
      this.compressor.attack.setValueAtTime(0.003, now);
      this.compressor.release.setValueAtTime(0.15, now);

      this.dryGain = this.ctx.createGain();
      this.wetGain = this.ctx.createGain();
      this.convolver = this.ctx.createConvolver();
      this.convolver.buffer = this.buildRoomImpulse(this.ctx);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.computeEffectiveMasterGain(), now);

      // Routing: eqLow -> eqMid -> eqPresence -> [dry, convolver -> wet] -> masterGain -> limiter -> destination
      this.eqLow.connect(this.eqMid);
      this.eqMid.connect(this.eqPresence);

      this.eqPresence.connect(this.dryGain);
      this.eqPresence.connect(this.convolver);
      this.convolver.connect(this.wetGain);

      this.dryGain.connect(this.masterGain);
      this.wetGain.connect(this.masterGain);
      this.masterGain.connect(this.compressor);
      this.compressor.connect(this.ctx.destination);

      this.noiseBuffer = this.buildNoiseBuffer(this.ctx);
      this.applyReverbGains();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.unlockedOnce) {
      this.unlockedOnce = true;
      try {
        const silent = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
        const node = this.ctx.createBufferSource();
        node.buffer = silent;
        node.connect(this.ctx.destination);
        node.start(0);
      } catch {
        // ignore if refused
      }
    }
    return this.ctx;
  }

  private applyReverbGains() {
    if (!this.ctx || !this.dryGain || !this.wetGain) return;
    const wet = this.reverbMode === 'room' ? Math.max(0, Math.min(0.45, this.reverbMix)) : 0;
    this.dryGain.gain.setTargetAtTime(1 - wet * 0.35, this.ctx.currentTime, 0.03);
    this.wetGain.gain.setTargetAtTime(wet, this.ctx.currentTime, 0.03);
  }

  public setReverb(mode: ReverbMode, mix = 0.16) {
    this.reverbMode = mode;
    this.reverbMix = Math.max(0, Math.min(0.45, mix));
    this.applyReverbGains();
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor((ctx.sampleRate || 44100) * 0.45);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate || 44100);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private computeEffectiveMasterGain(): number {
    if (this.masterVolume <= 0) return 0;
    // Strong ~3x boost over legacy 0.65 cap, protected by DynamicsCompressorNode limiter
    return Math.max(0.15, Math.min(4.2, this.masterVolume * 3.1 * (this.volumeBoostPct / 100)));
  }

  public getVolumeBoostPct(): number {
    return this.volumeBoostPct;
  }

  public setVolumeBoostPct(pct: number) {
    const safe = Number.isFinite(pct) ? Math.max(30, Math.min(200, pct)) : 100;
    this.volumeBoostPct = safe;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.computeEffectiveMasterGain(), this.ctx.currentTime, 0.02);
    }
    try {
      window.localStorage.setItem('violao_lab_audio_volume_pct', String(safe));
    } catch {
      // ignore
    }
  }

  public setMasterVolume(vol: number) {
    const safe = Number.isFinite(vol) ? Math.max(0, Math.min(1, vol)) : 0.65;
    this.masterVolume = safe;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.computeEffectiveMasterGain(), this.ctx.currentTime, 0.02);
    }
  }

  /** High-resolution zero-mean Karplus-Strong nylon buffer with hybrid warm fundamental. */
  private getOrCreateKarplusBuffer(midi: number, durationSec: number): AudioBuffer | null {
    const ctx = this.unlock();
    if (!ctx) return null;
    const safeMidi = Number.isFinite(midi) ? Math.max(28, Math.min(96, midi)) : 60;
    const quantMidi = Math.round(safeMidi * 100) / 100; // supports fine cents tuning tests
    const durBucket = Math.round(Math.max(0.5, Math.min(3.5, durationSec)) * 2) / 2;
    const key = `${quantMidi}_${durBucket}`;

    const cached = this.stringBufferCache.get(key);
    if (cached) return cached;

    const sampleRate = ctx.sampleRate || 44100;
    const freq = midiToFreq(safeMidi);
    const exactPeriod = sampleRate / Math.max(20, freq);
    const period = Math.max(2, Math.floor(exactPeriod));
    const totalSamples = Math.max(period + 16, Math.floor(sampleRate * durBucket));

    const buffer = ctx.createBuffer(1, totalSamples, sampleRate);
    const data = buffer.getChannelData(0);

    // Nylon strings: balanced warmth on basses, crisp silky singing tone on trebles
    const brightness = Math.min(0.49, Math.max(0.36, 0.37 + ((safeMidi - 40) / 36) * 0.11));
    const decay = safeMidi < 48 ? 0.9968 : safeMidi < 60 ? 0.9952 : 0.9935;

    const ring = new Float32Array(period);
    let prevSeed = 0;
    let sum = 0;
    for (let i = 0; i < period; i++) {
      // Blend shaped soft noise + subtle sine fundamental for crystallized nylon body
      const white = Math.random() * 2 - 1;
      const smooth = 0.52 * white + 0.48 * prevSeed;
      prevSeed = smooth;
      const pluckShape = Math.sin((i / period) * Math.PI * 2) * 0.28 + smooth * 0.72;
      const val = Number.isFinite(pluckShape) ? pluckShape : 0;
      ring[i] = val;
      sum += val;
    }
    const mean = sum / period;
    for (let i = 0; i < period; i++) {
      ring[i] -= mean;
    }

    let idx = 0;
    let prev = ring[period - 1];
    const phaseInc = (2 * Math.PI * freq) / sampleRate;
    for (let i = 0; i < totalSamples; i++) {
      const curr = ring[idx];
      let next = (curr * brightness + prev * (1 - brightness)) * decay;
      if (!Number.isFinite(next)) next = 0;
      next = Math.max(-1, Math.min(1, next));
      ring[idx] = next;
      prev = curr;

      // Tiny pure fundamental reinforcement keeps chords singing & in-tune at 440Hz
      const fundamental = Math.sin(i * phaseInc) * 0.14 * Math.exp(-i / (sampleRate * 1.1));

      let env = 1;
      if (i < 64) env = i / 64;
      const fadeStart = Math.floor(totalSamples * 0.76);
      if (i > fadeStart) {
        env *= Math.max(0, 1 - (i - fadeStart) / Math.max(1, totalSamples - fadeStart));
      }
      data[i] = (curr * 0.86 + fundamental) * env * 0.58;
      idx = (idx + 1) % period;
    }

    if (this.stringBufferCache.size >= MAX_CACHE_SIZE) {
      const firstKey = this.stringBufferCache.keys().next().value;
      if (firstKey) this.stringBufferCache.delete(firstKey);
    }
    this.stringBufferCache.set(key, buffer);
    return buffer;
  }

  private fadeOutVoice(voice: ActiveVoice, fadeMs = 30) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    try {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(Math.max(0.0001, voice.gain.gain.value), now);
      voice.gain.gain.linearRampToValueAtTime(0.0001, now + fadeMs / 1000);
      voice.src.stop(now + fadeMs / 1000 + 0.008);
    } catch {
      // already stopped
    }
    this.activeVoices.delete(voice);
    if (voice.stringKey && this.voiceByString.get(voice.stringKey) === voice) {
      this.voiceByString.delete(voice.stringKey);
    }
  }

  public playNote(
    midi: number,
    when?: number,
    durationSec = 2.0,
    velocity = 0.65,
    options?: { stringKey?: string; centsOffset?: number }
  ): AudioBufferSourceNode | null {
    const ctx = this.unlock();
    if (!ctx || !this.eqLow) return null;

    const effectiveMidi = midi + (options?.centsOffset ?? 0) / 100;
    const buffer = this.getOrCreateKarplusBuffer(effectiveMidi, durationSec);
    if (!buffer) return null;

    // Anti-mud: if re-attacking the same string immediately, cross-fade out previous voice in 30 ms
    const isImmediate = when === undefined || when <= ctx.currentTime + 0.05;
    if (options?.stringKey && isImmediate) {
      const existing = this.voiceByString.get(options.stringKey);
      if (existing) this.fadeOutVoice(existing, 28);
    }

    // Soft polyphony cap (20 simultaneous voices keeps chords lush yet crystalline)
    if (this.activeVoices.size >= 20) {
      const oldest = this.activeVoices.values().next().value;
      if (oldest) this.fadeOutVoice(oldest, 32);
    }

    const t = when !== undefined && Number.isFinite(when) ? Math.max(ctx.currentTime, when) : ctx.currentTime;
    const safeDur = Math.max(0.22, durationSec);
    const safeVel = Number.isFinite(velocity) ? Math.max(0.05, Math.min(0.88, velocity)) : 0.62;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    // Dynamic lowpass filter: bright pluck attack -> smooth warm decay (high harmonics fade faster)
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const startCutoff = effectiveMidi < 50 ? 3400 : effectiveMidi < 60 ? 4600 : 5600;
    const endCutoff = effectiveMidi < 50 ? 920 : effectiveMidi < 60 ? 1350 : 1850;
    filter.frequency.setValueAtTime(startCutoff, t);
    filter.frequency.exponentialRampToValueAtTime(endCutoff, t + Math.min(safeDur * 0.85, 1.35));
    filter.Q.setValueAtTime(0.65, t);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(safeVel, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.001, t + safeDur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.eqLow);

    const voice: ActiveVoice = { src, gain, filter, stringKey: options?.stringKey };
    this.activeVoices.add(voice);
    if (options?.stringKey) {
      this.voiceByString.set(options.stringKey, voice);
    }

    src.onended = () => {
      this.activeVoices.delete(voice);
      if (voice.stringKey && this.voiceByString.get(voice.stringKey) === voice) {
        this.voiceByString.delete(voice.stringKey);
      }
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    src.start(t);
    src.stop(t + safeDur + 0.04);
    return src;
  }

  public fadeAllStrings(fadeMs = 35) {
    [...this.activeVoices].forEach((v) => this.fadeOutVoice(v, fadeMs));
  }

  private clearVisualTimers() {
    this.visualTimers.forEach((id) => window.clearTimeout(id));
    this.visualTimers = [];
  }

  public playChord(
    voicing: ChordVoicing | null | undefined,
    options?: {
      direction?: 'down' | 'up';
      when?: number;
      durationSec?: number;
      velocity?: number;
      staggerMs?: number;
      onlyThinStrings?: boolean;
      onStringSound?: (stringIndex: number, fret: number, midi: number) => void;
    }
  ) {
    if (!voicing) return;
    const ctx = this.unlock();
    if (!ctx) return;

    const dir = options?.direction ?? 'down';
    const isNow = options?.when === undefined || options.when <= ctx.currentTime + 0.04;
    if (isNow) {
      this.fadeAllStrings(32);
    }
    const startTime =
      options?.when !== undefined && Number.isFinite(options.when)
        ? Math.max(ctx.currentTime, options.when)
        : ctx.currentTime;
    const dur = options?.durationSec ?? 2.0;
    const vel = options?.velocity ?? 0.44;
    const staggerMs = options?.staggerMs ?? 24; // natural 18-32 ms hand sweep
    const stagger = staggerMs / 1000;

    let indices = voicing.frets
      .map((f, idx) => (f >= 0 ? idx : -1))
      .filter((i) => i >= 0);

    if (options?.onlyThinStrings && indices.length > 4) {
      indices = indices.slice(indices.length - 4);
    }
    if (dir === 'up') {
      indices = [...indices].reverse();
    }

    const perStringVel = vel * (4 / Math.max(4, indices.length));
    indices.forEach((sIdx, i) => {
      const midi = fretToMidi(sIdx, voicing.frets[sIdx]);
      this.playNote(midi, startTime + i * stagger, dur, perStringVel, {
        stringKey: `s_${sIdx}`,
      });
      if (options?.onStringSound) {
        const delayMs = Math.max(0, Math.round((startTime + i * stagger - ctx.currentTime) * 1000));
        const tid = window.setTimeout(() => options.onStringSound?.(sIdx, voicing.frets[sIdx], midi), delayMs);
        this.visualTimers.push(tid);
      }
    });
  }

  /** Play chord string-by-string slowly for Raio-X audit with live UI callback. */
  public playChordXRay(
    voicing: ChordVoicing | null | undefined,
    gapSec = 0.28,
    onStringSound?: (stringIndex: number, fret: number, midi: number) => void,
    onFinish?: () => void
  ) {
    if (!voicing) return;
    const ctx = this.unlock();
    if (!ctx) return;
    this.clearVisualTimers();
    const t0 = ctx.currentTime + 0.02;
    let step = 0;
    for (let s = 0; s < 6; s++) {
      const fret = voicing.frets[s];
      if (fret < 0) continue;
      const midi = fretToMidi(s, fret);
      this.playNote(midi, t0 + step * gapSec, 1.45, 0.58, { stringKey: `s_${s}` });
      if (onStringSound) {
        const tid = window.setTimeout(
          () => onStringSound(s, fret, midi),
          Math.max(0, Math.round(step * gapSec * 1000 + 20))
        );
        this.visualTimers.push(tid);
      }
      step++;
    }
    if (onFinish) {
      const tid = window.setTimeout(onFinish, Math.ceil((step * gapSec + 0.35) * 1000));
      this.visualTimers.push(tid);
    }
  }

  /** Play a single fingerpicking stroke for P/i/m/a dynamic bass logic. */
  public playFingerpickSymbol(
    voicing: ChordVoicing,
    symbol: 'P' | 'i' | 'm' | 'a' | 'Pi' | 'ghost',
    when?: number,
    velocity = 0.62
  ) {
    if (symbol === 'ghost') {
      this.playGhostNote(when, 0.22);
      return;
    }
    const sounding = voicing.frets
      .map((f, idx) => (f >= 0 ? idx : -1))
      .filter((i) => i >= 0);
    const bassIdx = sounding.length > 0 ? Math.min(...sounding) : 0;

    if (symbol === 'P' || symbol === 'Pi') {
      this.playNote(fretToMidi(bassIdx, voicing.frets[bassIdx]), when, 1.7, velocity, {
        stringKey: `s_${bassIdx}`,
      });
      if (symbol === 'Pi' && voicing.frets[3] >= 0) {
        this.playNote(fretToMidi(3, voicing.frets[3]), when, 1.45, velocity * 0.72, {
          stringKey: 's_3',
        });
      }
      return;
    }
    const targetMap = { i: 3, m: 4, a: 5 } as const;
    const sIdx = targetMap[symbol];
    if (voicing.frets[sIdx] >= 0) {
      this.playNote(fretToMidi(sIdx, voicing.frets[sIdx]), when, 1.35, velocity * 0.85, {
        stringKey: `s_${sIdx}`,
      });
    } else if (sounding.length > 0) {
      const fallback = sounding[Math.min(sounding.length - 1, sIdx - 1)];
      this.playNote(fretToMidi(fallback, voicing.frets[fallback]), when, 1.35, velocity * 0.78, {
        stringKey: `s_${fallback}`,
      });
    }
  }

  /** Clean percussive palm mute ("TCHAC" / X). */
  public playPercussiveMute(when?: number, velocity = 0.42) {
    const ctx = this.unlock();
    if (!ctx || !this.eqLow) return;
    const t = when !== undefined && Number.isFinite(when) ? Math.max(ctx.currentTime, when) : ctx.currentTime;
    const dur = 0.048;
    const len = Math.max(128, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 2.3);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1750, t);
    filter.Q.setValueAtTime(1.25, t);

    const gain = ctx.createGain();
    const peak = Math.max(0.05, Math.min(0.58, velocity));
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.eqLow);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  /** Short deadened reggae left-hand muted scrape ("chika"). */
  public playReggaeMuted(when?: number, velocity = 0.34) {
    const ctx = this.unlock();
    if (!ctx || !this.eqLow) return;
    const t = when !== undefined && Number.isFinite(when) ? Math.max(ctx.currentTime, when) : ctx.currentTime;
    const dur = 0.032;
    const len = Math.max(96, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.0);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2900, t);
    filter.Q.setValueAtTime(1.8, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(velocity, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.eqLow);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  /** Subtle muted thumb/finger ghost note for swing fingerpicking ("gaguejado"). */
  public playGhostNote(when?: number, velocity = 0.2) {
    const ctx = this.unlock();
    if (!ctx || !this.eqLow) return;
    const t = when !== undefined && Number.isFinite(when) ? Math.max(ctx.currentTime, when) : ctx.currentTime;
    const dur = 0.038;
    const len = Math.max(96, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(820, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(velocity, t + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.eqLow);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  public playClick(accent: boolean, when?: number, muted = false, isOffbeat = false) {
    if (muted) return;
    const ctx = this.unlock();
    if (!ctx || !this.masterGain) return;
    const t = when !== undefined && Number.isFinite(when) ? Math.max(ctx.currentTime, when) : ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const freq = accent ? 1480 : isOffbeat ? 720 : 980;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.52, t + 0.032);

    const peak = accent ? 0.56 : isOffbeat ? 0.22 : 0.38;
    gain.gain.setValueAtTime(peak, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.044);

    osc.connect(gain);
    gain.connect(this.masterGain);
    this.activeOscillators.add(osc);
    osc.onended = () => {
      this.activeOscillators.delete(osc);
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(t);
    osc.stop(t + 0.046);
  }

  private playGrooveKick(when: number, level: number) {
    const ctx = this.unlock();
    if (!ctx || !this.masterGain) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, when);
    osc.frequency.exponentialRampToValueAtTime(48, when + 0.11);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(level, when + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.2);
    osc.connect(gain);
    gain.connect(this.masterGain);
    this.activeOscillators.add(osc);
    osc.onended = () => {
      this.activeOscillators.delete(osc);
      osc.disconnect();
      gain.disconnect();
    };
    osc.start(when);
    osc.stop(when + 0.22);
  }

  private playGrooveRim(when: number, level: number) {
    const ctx = this.unlock();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1750, when);
    filter.Q.setValueAtTime(3.0, when);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(level, when + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    src.start(when);
    src.stop(when + 0.055);
  }

  private playGrooveShaker(when: number, level: number) {
    const ctx = this.unlock();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(5800, when);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(level, when + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    src.start(when);
    src.stop(when + 0.05);
  }

  public playMelodicSequence(midiNotes: number[], gapSec = 0.44, onFinish?: () => void) {
    const ctx = this.unlock();
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.02;
    midiNotes.forEach((m, idx) => {
      this.playNote(m, t0 + idx * gapSec, Math.max(0.75, gapSec * 1.9), 0.62);
    });
    if (onFinish) {
      const tid = window.setTimeout(onFinish, Math.ceil((midiNotes.length * gapSec + 0.35) * 1000));
      this.visualTimers.push(tid);
    }
  }

  public playChordSequence(voicings: ChordVoicing[], gapSec = 0.95, onChordIndex?: (idx: number) => void) {
    const ctx = this.unlock();
    if (!ctx) return;
    this.clearVisualTimers();
    const t0 = ctx.currentTime + 0.02;
    voicings.forEach((v, idx) => {
      this.playChord(v, { when: t0 + idx * gapSec, durationSec: gapSec * 0.92, velocity: 0.43, staggerMs: 22 });
      if (onChordIndex) {
        const tid = window.setTimeout(() => onChordIndex(idx), Math.round(idx * gapSec * 1000 + 20));
        this.visualTimers.push(tid);
      }
    });
  }

  /** Plays a reference pitch followed by the same pitch detuned by `centsOffset` (for Phase 5 fine tuning bonus). */
  public playDetunedPair(midi: number, centsOffset: number, gapSec = 0.72) {
    const ctx = this.unlock();
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.02;
    this.playNote(midi, t0, 0.9, 0.66, { stringKey: 'tune_ref' });
    this.playNote(midi, t0 + gapSec, 0.9, 0.66, { stringKey: 'tune_cmp', centsOffset });
  }

  /** Plays a rhythmic pattern using 16th-note cells (`true` = pluck/clap tone) at a given BPM. */
  public playSixteenthCells(
    cells: boolean[],
    bpm: number,
    options?: { pitchMidi?: number; includeMetronome?: boolean; onStep?: (stepIdx: number) => void; onFinish?: () => void }
  ) {
    const ctx = this.unlock();
    if (!ctx) return;
    this.clearVisualTimers();
    const t0 = ctx.currentTime + 0.04;
    const safeBpm = Math.max(40, Math.min(160, bpm));
    const sixteenthSec = 60 / safeBpm / 4;
    const pitch = options?.pitchMidi ?? 64;

    cells.forEach((active, idx) => {
      const t = t0 + idx * sixteenthSec;
      if (options?.includeMetronome && idx % 4 === 0) {
        this.playClick(idx % 16 === 0, t, false, false);
      }
      if (active) {
        this.playNote(pitch, t, 0.24, 0.56, { stringKey: 'rhythm_cell' });
      }
      if (options?.onStep) {
        const tid = window.setTimeout(() => options.onStep?.(idx), Math.round((t - ctx.currentTime) * 1000));
        this.visualTimers.push(tid);
      }
    });
    if (options?.onFinish) {
      const tid = window.setTimeout(options.onFinish, Math.ceil((cells.length * sixteenthSec + 0.3) * 1000));
      this.visualTimers.push(tid);
    }
  }

  /** Plays Straight vs Swing or 4/4 vs 6/8 groove demo audio. */
  public playGrooveDemo(mode: 'straight' | 'swing' | '4/4' | '6/8', bpm = 86) {
    const ctx = this.unlock();
    if (!ctx) return;
    const t0 = ctx.currentTime + 0.03;
    const beatSec = 60 / Math.max(45, Math.min(160, bpm));
    if (mode === '6/8') {
      const e = beatSec * 0.62;
      for (let bar = 0; bar < 2; bar++) {
        for (let i = 0; i < 6; i++) {
          const t = t0 + (bar * 6 + i) * e;
          this.playClick(i === 0, t, false, i !== 0 && i !== 3);
          if (i === 0) this.playNote(45, t, 0.5, 0.6, { stringKey: 'demo_b' });
          if (i === 3) this.playNote(57, t, 0.4, 0.52, { stringKey: 'demo_m' });
          if (i === 2 || i === 5) this.playNote(64, t, 0.25, 0.38, { stringKey: 'demo_h' });
        }
      }
      return;
    }
    if (mode === '4/4') {
      for (let bar = 0; bar < 2; bar++) {
        for (let b = 0; b < 4; b++) {
          const t = t0 + (bar * 4 + b) * beatSec;
          this.playClick(b === 0, t, false, false);
          if (b === 0 || b === 2) this.playNote(45, t, 0.42, 0.58, { stringKey: 'demo_b' });
          else this.playPercussiveMute(t, 0.38);
        }
      }
      return;
    }
    // Straight vs Swing
    const ratio = mode === 'swing' ? 0.66 : 0.5;
    for (let b = 0; b < 8; b++) {
      const bt = t0 + b * beatSec;
      this.playClick(b % 4 === 0, bt, false, false);
      this.playNote(52, bt, 0.32, 0.52, { stringKey: 'demo_1' });
      this.playNote(59, bt + beatSec * ratio, 0.24, 0.46, { stringKey: 'demo_2' });
    }
  }

  public playReferenceTunerTone(midi: number, loop = false) {
    this.stopTunerTone();
    this.tunerSource = this.playNote(midi, undefined, 2.4, 0.72, { stringKey: 'tuner' });
    if (loop) {
      this.tunerTimer = window.setInterval(() => {
        if (this.tunerSource) {
          try {
            this.tunerSource.stop();
            this.tunerSource.disconnect();
          } catch {
            // already stopped
          }
          this.tunerSource = null;
        }
        this.tunerSource = this.playNote(midi, undefined, 2.2, 0.65, { stringKey: 'tuner' });
      }, 2250);
    }
  }

  public stopTunerTone() {
    if (this.tunerTimer !== null) {
      window.clearInterval(this.tunerTimer);
      this.tunerTimer = null;
    }
    if (this.tunerSource) {
      try {
        this.tunerSource.stop();
        this.tunerSource.disconnect();
      } catch {
        // already stopped
      }
      this.tunerSource = null;
    }
  }

  // ===================== LOOKAHEAD METRONOME SCHEDULER =====================

  private getBeatsPerBar(sig: TimeSignature): number {
    switch (sig) {
      case '2/4':
        return 2;
      case '3/4':
        return 3;
      case '6/8':
        return 6;
      case '4/4':
      default:
        return 4;
    }
  }

  private getStepTiming(stepIdx: number, totalSteps: number): { durationSec: number; isMainBeat: boolean; beatInBar: number } {
    const cfg = this.config;
    if (!cfg) return { durationSec: 0.5, isMainBeat: true, beatInBar: 0 };
    const mult = cfg.speedMultiplier ?? 1;
    const effectiveBpm = Math.max(25, Math.min(220, (cfg.bpm || 80) * mult));
    const beatSec = 60 / effectiveBpm;

    if (cfg.timeSignature === '6/8') {
      const eighthSec = beatSec * 0.65;
      return { durationSec: eighthSec, isMainBeat: true, beatInBar: stepIdx % 6 };
    }

    const beatsPerBar = this.getBeatsPerBar(cfg.timeSignature);
    const subPerBeat = totalSteps === beatsPerBar ? 1 : 2;
    if (subPerBeat === 1) {
      return { durationSec: beatSec, isMainBeat: true, beatInBar: stepIdx % beatsPerBar };
    }
    const isEven = stepIdx % 2 === 0;
    const ratio = cfg.feel === 'swing' ? 0.66 : 0.5;
    return {
      durationSec: isEven ? beatSec * ratio : beatSec * (1 - ratio),
      isMainBeat: isEven,
      beatInBar: Math.floor(stepIdx / 2),
    };
  }

  public startMetronome(config: MetronomeConfig) {
    const ctx = this.unlock();
    if (!ctx) return;
    this.stopMetronome();

    this.config = { ...config };
    this.isRunning = true;
    this.isPaused = false;
    this.currentStepInBar = 0;
    this.currentBarIndex = 0;
    this.remainingCountInBars = config.countInBars ?? 0;
    this.beatQueue = [];
    this.beatHistoryForTap = [];
    this.nextNoteTime = ctx.currentTime + 0.06;

    this.runSchedulerLoop();
  }

  private runSchedulerLoop() {
    const lookaheadMs = 25;
    const scheduleAheadSec = 0.12;

    const scheduleTick = () => {
      if (!this.isRunning || !this.ctx || !this.config) return;
      while (this.nextNoteTime < this.ctx.currentTime + scheduleAheadSec) {
        this.scheduleSingleStep(this.nextNoteTime);
      }
      this.schedulerTimer = window.setTimeout(scheduleTick, lookaheadMs);
    };

    scheduleTick();
  }

  public pauseMetronome() {
    if (!this.isRunning) return;
    this.isRunning = false;
    this.isPaused = true;
    if (this.schedulerTimer !== null) {
      window.clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    this.fadeAllStrings(20);
  }

  public resumeMetronome() {
    if (!this.isPaused || !this.config) return;
    const ctx = this.unlock();
    if (!ctx) return;
    this.isRunning = true;
    this.isPaused = false;
    this.nextNoteTime = ctx.currentTime + 0.05;
    this.runSchedulerLoop();
  }

  public isMetronomePaused(): boolean {
    return this.isPaused;
  }

  public updateMetronomeConfig(partial: Partial<MetronomeConfig>) {
    if (!this.config) return;
    this.config = { ...this.config, ...partial };
  }

  private scheduleSingleStep(audioTime: number) {
    const cfg = this.config;
    if (!cfg) return;

    const pattern = cfg.pattern ?? null;
    const beatsPerBar = this.getBeatsPerBar(cfg.timeSignature);
    const totalSteps =
      pattern && pattern.steps.length > 0
        ? pattern.steps.length
        : cfg.timeSignature === '6/8'
          ? 6
          : beatsPerBar * (cfg.subdivisionsPerBeat ?? 2);

    const stepIdx = this.currentStepInBar % totalSteps;
    const { durationSec, isMainBeat, beatInBar } = this.getStepTiming(stepIdx, totalSteps);
    const isCountIn = this.remainingCountInBars > 0;

    const gapMuted =
      !isCountIn &&
      ((cfg.gapClick === 'every2' && this.currentBarIndex % 2 === 1) ||
        (cfg.gapClick === 'every4' && this.currentBarIndex % 4 === 3));

    const isAccent =
      cfg.timeSignature === '6/8'
        ? stepIdx === 0 || stepIdx === 3
        : isMainBeat && beatInBar === 0;

    this.beatQueue.push({
      audioTime,
      barIndex: this.currentBarIndex,
      beatInBar,
      subdivisionIndex: stepIdx,
      totalSteps,
      isMutedByGap: gapMuted,
      isCountIn,
      accent: isAccent,
    });
    if (this.beatQueue.length > 64) {
      this.beatQueue.splice(0, this.beatQueue.length - 48);
    }

    if (isMainBeat && !isCountIn) {
      this.beatHistoryForTap.push(audioTime);
      if (this.beatHistoryForTap.length > 32) {
        this.beatHistoryForTap.shift();
      }
    }

    const backingStyle = cfg.backingStyle ?? 'click';
    const useGroove = !isCountIn && !gapMuted && backingStyle !== 'click';

    if ((cfg.metronomeEnabled || isCountIn) && !gapMuted) {
      if (cfg.timeSignature === '6/8') {
        this.playClick(stepIdx === 0, audioTime, false, stepIdx !== 0 && stepIdx !== 3);
      } else if (isMainBeat && (!useGroove || beatInBar === 0)) {
        // Subtle beat 1 anchor click when groove drums are active, full click in click mode/count-in
        this.playClick(beatInBar === 0, audioTime, false, false);
      }
    }

    if (useGroove && isMainBeat) {
      const subDur = durationSec;
      if (backingStyle === 'groove_pop') {
        if (beatInBar === 0 || beatInBar === 2) this.playGrooveKick(audioTime, beatInBar === 0 ? 0.42 : 0.34);
        if (beatInBar === 1 || beatInBar === 3) this.playGrooveRim(audioTime, 0.24);
        this.playGrooveShaker(audioTime, 0.08);
        this.playGrooveShaker(audioTime + subDur * 0.5, 0.06);
      } else if (backingStyle === 'groove_balada') {
        if (beatInBar === 0) this.playGrooveKick(audioTime, 0.38);
        else if (beatInBar === 1) this.playGrooveKick(audioTime + subDur * 0.5, 0.24);
        else if (beatInBar === 2) this.playGrooveRim(audioTime, 0.2);
        this.playGrooveShaker(audioTime, 0.055);
      } else if (backingStyle === 'groove_bossa') {
        if (beatInBar === 0 || beatInBar === 2) this.playGrooveKick(audioTime, 0.32);
        else this.playGrooveKick(audioTime + subDur * 0.5, 0.18);
        if (this.currentBarIndex % 2 === 0) {
          if (beatInBar === 0 || beatInBar === 3) this.playGrooveRim(audioTime, 0.19);
          if (beatInBar === 1) this.playGrooveRim(audioTime + subDur * 0.5, 0.19);
        } else {
          if (beatInBar === 0) this.playGrooveRim(audioTime + subDur * 0.5, 0.18);
          if (beatInBar === 2) this.playGrooveRim(audioTime, 0.19);
        }
        this.playGrooveShaker(audioTime, 0.055);
        this.playGrooveShaker(audioTime + subDur * 0.5, 0.04);
      }
    }

    if (cfg.backingEnabled && !isCountIn && !gapMuted && isMainBeat && beatInBar === 0) {
      const baseChord = cfg.chordProvider ? cfg.chordProvider(this.currentBarIndex) : cfg.activeChord;
      if (baseChord && !cfg.guitarGuideEnabled) {
        this.playChord(baseChord, { direction: 'down', when: audioTime, durationSec: 2.1, velocity: 0.32, staggerMs: 28 });
      }
    }

    if (cfg.stepSoundProvider) {
      cfg.stepSoundProvider({
        barIndex: this.currentBarIndex,
        beatInBar,
        stepIndex: stepIdx,
        audioTime,
        durationSec,
        isCountIn,
        isMainBeat,
      });
    }

    if (cfg.guitarGuideEnabled && !isCountIn && !cfg.stepSoundProvider) {
      const chord = cfg.chordProvider ? cfg.chordProvider(this.currentBarIndex) : cfg.activeChord;
      if (chord && pattern) {
        if (pattern.kind === 'fingerpick' && pattern.pickSequence && pattern.pickSequence.length > 0) {
          const sym = pattern.pickSequence[stepIdx % pattern.pickSequence.length];
          this.playFingerpickSymbol(chord, sym, audioTime, isAccent ? 0.66 : 0.54);
        } else {
          const stepDef = pattern.steps[stepIdx];
          if (stepDef) {
            if (stepDef.action === 'D') {
              this.playChord(chord, {
                direction: 'down',
                when: audioTime,
                durationSec: pattern.isStaccatoDemo ? 0.2 : 1.05,
                velocity: stepDef.accent ? 0.45 : 0.35,
                staggerMs: 22,
              });
            } else if (stepDef.action === 'U' || stepDef.action === 'ant') {
              this.playChord(chord, {
                direction: 'up',
                when: audioTime,
                durationSec: pattern.isStaccatoDemo ? 0.17 : 0.68,
                velocity: stepDef.accent ? 0.38 : 0.29,
                staggerMs: 18,
                onlyThinStrings: true,
              });
            } else if (stepDef.action === 'X') {
              if (pattern.isStaccatoDemo) this.playReggaeMuted(audioTime, 0.35);
              else this.playPercussiveMute(audioTime, 0.4);
            }
          }
        }
      } else if (chord && isMainBeat && beatInBar === 0) {
        this.playChord(chord, { direction: 'down', when: audioTime, durationSec: 1.65, velocity: 0.4 });
      }
    }

    this.nextNoteTime += Math.max(0.05, durationSec);
    this.currentStepInBar += 1;
    if (this.currentStepInBar >= totalSteps) {
      this.currentStepInBar = 0;
      if (this.remainingCountInBars > 0) {
        this.remainingCountInBars -= 1;
      } else {
        this.currentBarIndex += 1;
      }
    }
  }

  public getActiveBeatEvent(): ScheduledBeatEvent | null {
    if (!this.ctx || this.beatQueue.length === 0) return null;
    const now = this.ctx.currentTime;
    let latest: ScheduledBeatEvent | null = null;
    for (let i = this.beatQueue.length - 1; i >= 0; i--) {
      if (this.beatQueue[i].audioTime <= now + 0.015) {
        latest = this.beatQueue[i];
        break;
      }
    }
    return latest;
  }

  public getTapOffsetMs(tapAudioTime: number, targetAudioTimes?: number[]): number | null {
    const list = targetAudioTimes && targetAudioTimes.length > 0 ? targetAudioTimes : this.beatHistoryForTap;
    if (list.length === 0) return null;
    const adjustedTap = tapAudioTime - this.getOutputLatency() * 0.5;
    let bestDiff = Infinity;
    for (const target of list) {
      const diff = (adjustedTap - target) * 1000;
      if (Math.abs(diff) < Math.abs(bestDiff)) {
        bestDiff = diff;
      }
    }
    return Math.round(bestDiff);
  }

  public stopMetronome() {
    this.isRunning = false;
    this.isPaused = false;
    if (this.schedulerTimer !== null) {
      window.clearTimeout(this.schedulerTimer);
      this.schedulerTimer = null;
    }
  }

  public stopAll() {
    this.stopMetronome();
    this.stopTunerTone();
    this.clearVisualTimers();
    [...this.activeVoices].forEach((v) => {
      try {
        v.src.stop();
        v.src.disconnect();
        v.filter.disconnect();
        v.gain.disconnect();
      } catch {
        // already stopped
      }
    });
    this.activeVoices.clear();
    this.voiceByString.clear();
    this.activeOscillators.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // already stopped
      }
    });
    this.activeOscillators.clear();
  }
}

export const audioEngine = new GuitarAudioEngine();
