export interface VadFrameInput {
  /** Byte frequency bins from AnalyserNode.getByteFrequencyData() (0..255) */
  frequencyData: Uint8Array;
  /** Byte time-domain waveform from AnalyserNode.getByteTimeDomainData() (0..255, centered at 128) */
  timeDomainData: Uint8Array;
  /** AudioContext sampleRate in Hz (typically 44100 or 48000) */
  sampleRate: number;
  /** Timestamp in milliseconds (e.g., performance.now() or Date.now()) */
  nowMs: number;
}

export interface VadFrameResult {
  /** Speech-band energy normalized to 0..100 for UI visualization & acoustic tracking */
  voiceAvg: number;
  /** Peak speech-band bin value (0..255) */
  voicePeak: number;
  /** Full-band time-domain RMS normalized 0..100 */
  timeRms: number;
  /** Estimated background ambient noise floor in speech band (0..100) */
  noiseFloor: number;
  /** Computed SNR margin over noise floor */
  speechSignal: number;
  /** True when the current frame looks like speech (with hysteresis + hangover) */
  isSpeechFrame: boolean;
  /** True once customer has produced verified speech in this session */
  hasSpoken: boolean;
  /** True when customer has spoken meaningfully and been silent continuously for silenceTimeoutMs */
  shouldAutoStop: boolean;
  /** Milliseconds of continuous silence since last detected speech (0 if not spoken or active) */
  silenceDurationMs: number;
  /** True when customer paused briefly after speaking (e.g., >= 450ms) */
  pauseDetected: boolean;
  /** Total elapsed recording milliseconds */
  elapsedMs: number;
}

export interface VadEngineOptions {
  /** Minimum continuous silence after meaningful speech before shouldAutoStop triggers (default 1400ms) */
  silenceTimeoutMs?: number;
  /** Initial noise floor calibration period in ms (default 240ms) */
  calibrationMs?: number;
  /** Hangover duration in ms to bridge brief inter-word / thinking pauses (default 300ms) */
  hangoverMs?: number;
  /** Minimum speech duration required before auto-stop is allowed (default 260ms) */
  minSpeechMs?: number;
  /** Consecutive above-threshold frames required to trigger speech onset (default 4) */
  onsetFramesRequired?: number;
}

/**
 * Adaptive Voice Activity Detection (VAD) engine hardened for noisy venues (cafes, salons, restaurants).
 * - Isolates human speech frequencies (250 Hz – 3600 Hz) while penalizing low-frequency rumble (<190 Hz).
 * - Strictly compares speech energy and peak spikes against the adaptive `noiseFloor` (never hardcoded blind thresholds).
 * - Continuously tracks steady background noise even if ambient noise rises mid-session (rolling minimum energy window),
 *   so constant AC, fan, music, or crowd chatter never prevents auto-stop and automatic review generation.
 * - Auto-expires external SpeechRecognition hints so a stalled browser event can never lock recording open.
 */
export class VadEngine {
  private readonly silenceTimeoutMs: number;
  private readonly calibrationMs: number;
  private readonly hangoverMs: number;
  private readonly minSpeechMs: number;
  private readonly onsetFramesRequired: number;

  private startedAtMs: number | null = null;
  private lastFrameMs: number | null = null;
  private noiseFloor = 6.5;
  private calibrated = false;
  private consecutiveSpeechFrames = 0;
  private isCurrentlySpeaking = false;
  private lastSpeechAtMs: number | null = null;
  private totalSpeechMs = 0;
  private hasSpoken = false;
  private externalSpeechExpiresAtMs = 0;

  // Tracks steady background noise while `isCurrentlySpeaking` so flat elevated hum never traps VAD open
  private continuousSpeakingMs = 0;
  private inSpeechWindowMin = 100;
  private inSpeechWindowMax = 0;
  private inSpeechWindowStartedAtMs: number | null = null;

  constructor(options: VadEngineOptions = {}) {
    this.silenceTimeoutMs = options.silenceTimeoutMs ?? 1400;
    this.calibrationMs = options.calibrationMs ?? 240;
    this.hangoverMs = options.hangoverMs ?? 300;
    this.minSpeechMs = options.minSpeechMs ?? 260;
    this.onsetFramesRequired = options.onsetFramesRequired ?? 4;
  }

  public reset(nowMs?: number): void {
    this.startedAtMs = nowMs ?? null;
    this.lastFrameMs = nowMs ?? null;
    this.noiseFloor = 6.0;
    this.calibrated = false;
    this.consecutiveSpeechFrames = 0;
    this.isCurrentlySpeaking = false;
    this.lastSpeechAtMs = null;
    this.totalSpeechMs = 0;
    this.hasSpoken = false;
    this.externalSpeechExpiresAtMs = 0;
    this.continuousSpeakingMs = 0;
    this.inSpeechWindowMin = 100;
    this.inSpeechWindowMax = 0;
    this.inSpeechWindowStartedAtMs = null;
  }

  /**
   * Records short-lived external speech activity from browser SpeechRecognition
   * with a strict 420ms TTL so a missed onspeechend event can never stall silence detection.
   */
  public notifyExternalSpeechActivity(nowMs: number, meaningfulTextLength = 0): void {
    if (this.startedAtMs === null) {
      this.startedAtMs = nowMs;
    }
    this.externalSpeechExpiresAtMs = nowMs + 420;
    this.lastSpeechAtMs = nowMs;
    if (meaningfulTextLength >= 2) {
      this.isCurrentlySpeaking = true;
      this.hasSpoken = true;
      this.totalSpeechMs = Math.max(this.totalSpeechMs, this.minSpeechMs);
    }
  }

  public clearExternalSpeechActivity(): void {
    this.externalSpeechExpiresAtMs = 0;
  }

  public processFrame(input: VadFrameInput): VadFrameResult {
    const { frequencyData, timeDomainData, sampleRate, nowMs } = input;

    if (this.startedAtMs === null) {
      this.startedAtMs = nowMs;
    }
    const elapsedMs = Math.max(0, nowMs - this.startedAtMs);
    const frameDeltaMs =
      this.lastFrameMs === null ? 33 : Math.min(120, Math.max(5, nowMs - this.lastFrameMs));
    this.lastFrameMs = nowMs;

    // 1. Speech-band FFT extraction (250 Hz – 3600 Hz)
    const binCount = frequencyData.length;
    const nyquist = Math.max(8000, sampleRate / 2);
    const hzPerBin = binCount > 0 ? nyquist / binCount : 80;
    const startBin = Math.max(1, Math.floor(250 / hzPerBin));
    const endBin = Math.min(binCount - 1, Math.max(startBin + 1, Math.ceil(3600 / hzPerBin)));

    let speechSum = 0;
    let speechBins = 0;
    let voicePeak = 0;
    for (let i = startBin; i <= endBin; i += 1) {
      const val = frequencyData[i] || 0;
      speechSum += val;
      speechBins += 1;
      if (val > voicePeak) voicePeak = val;
    }

    // Discount low-frequency rumble / handling thumps / AC drone (<190Hz)
    let rumbleSum = 0;
    let rumbleBins = 0;
    const rumbleEnd = Math.min(binCount - 1, Math.max(0, Math.floor(190 / hzPerBin)));
    for (let i = 0; i <= rumbleEnd; i += 1) {
      rumbleSum += frequencyData[i] || 0;
      rumbleBins += 1;
    }
    const rumbleAvg255 = rumbleBins > 0 ? rumbleSum / rumbleBins : 0;
    const speechAvg255 = speechBins > 0 ? speechSum / speechBins : 0;

    // Time-domain RMS (0..100)
    let rmsSq = 0;
    if (timeDomainData.length > 0) {
      for (let i = 0; i < timeDomainData.length; i += 1) {
        const centered = (timeDomainData[i] - 128) / 128;
        rmsSq += centered * centered;
      }
    }
    const timeRms =
      timeDomainData.length > 0
        ? Math.min(100, Math.sqrt(rmsSq / timeDomainData.length) * 260)
        : 0;

    const rawVoiceAvg = Math.min(100, (speechAvg255 / 255) * 145);
    const voicePeakNorm = Math.min(100, (voicePeak / 255) * 100);
    const rumblePenalty = rumbleAvg255 > speechAvg255 * 1.85 ? 0.62 : 1;
    const speechEnergy = Math.min(
      100,
      (rawVoiceAvg * 0.72 + Math.min(voicePeakNorm, 85) * 0.28 + Math.min(timeRms, 40) * 0.15) *
        rumblePenalty
    );

    // 2. Adaptive noise floor calibration
    // - During initial window, ignore clear loud immediate speech spikes so speaking immediately never skews floor.
    // - Allow higher venue noise ceiling (up to 58) for noisy cafes, salons, and streets.
    // - During prolonged speech, detect steady flat ambient noise (low modulation variance) and adapt floor upward so VAD never gets trapped.
    if (elapsedMs < this.calibrationMs) {
      if (speechEnergy <= Math.max(36, this.noiseFloor * 1.85)) {
        const boundedEnergy = Math.min(36, Math.max(3, speechEnergy));
        this.noiseFloor =
          elapsedMs < 60
            ? boundedEnergy
            : this.noiseFloor * 0.62 + boundedEnergy * 0.38;
      }
      if (elapsedMs >= this.calibrationMs - 40) {
        this.calibrated = true;
      }
    } else if (!this.isCurrentlySpeaking) {
      const targetFloor = Math.min(58, Math.max(3, speechEnergy));
      const alpha = targetFloor < this.noiseFloor ? 0.1 : 0.045;
      this.noiseFloor = this.noiseFloor * (1 - alpha) + targetFloor * alpha;
      this.continuousSpeakingMs = 0;
      this.inSpeechWindowMin = 100;
      this.inSpeechWindowMax = 0;
      this.inSpeechWindowStartedAtMs = null;
    } else {
      this.continuousSpeakingMs += frameDeltaMs;
      if (this.inSpeechWindowStartedAtMs === null) {
        this.inSpeechWindowStartedAtMs = nowMs;
      }
      if (speechEnergy < this.inSpeechWindowMin) this.inSpeechWindowMin = speechEnergy;
      if (speechEnergy > this.inSpeechWindowMax) this.inSpeechWindowMax = speechEnergy;

      // Every 850ms of continuous active state, check if energy is flat ambient noise (crowd/fan/music)
      if (nowMs - this.inSpeechWindowStartedAtMs >= 850) {
        const spread = this.inSpeechWindowMax - this.inSpeechWindowMin;
        const steadyBackground = spread < Math.max(6.5, this.inSpeechWindowMin * 0.22);
        if (steadyBackground && this.hasSpoken && this.inSpeechWindowMin > this.noiseFloor) {
          const drifted = Math.min(58, this.inSpeechWindowMin * 1.05);
          this.noiseFloor = this.noiseFloor * 0.45 + drifted * 0.55;
        }
        this.inSpeechWindowMin = 100;
        this.inSpeechWindowMax = 0;
        this.inSpeechWindowStartedAtMs = nowMs;
      }
    }

    // 3. Strictly noise-floor-relative SNR thresholds (NO hardcoded blind voicePeak/timeRms bypass)
    const onsetThreshold = Math.max(this.noiseFloor * 1.48 + 4.2, 10.0);
    const sustainThreshold = Math.max(this.noiseFloor * 1.24 + 2.8, 7.2);
    const speechSignal = Math.max(0, speechEnergy - this.noiseFloor);
    const externalActive = nowMs < this.externalSpeechExpiresAtMs;

    const peakAboveFloorOnset =
      voicePeakNorm >= Math.max(this.noiseFloor * 1.42 + 14, 24) &&
      timeRms >= Math.max(this.noiseFloor * 0.45, 5.0);
    const peakAboveFloorSustain =
      voicePeakNorm >= Math.max(this.noiseFloor * 1.25 + 10, 18) &&
      timeRms >= Math.max(this.noiseFloor * 0.36, 3.8);

    const frameExceedsOnset = speechEnergy >= onsetThreshold || peakAboveFloorOnset;
    const frameExceedsSustain =
      speechEnergy >= sustainThreshold || peakAboveFloorSustain || externalActive;

    if (!this.isCurrentlySpeaking) {
      if (frameExceedsOnset) {
        this.consecutiveSpeechFrames += 1;
        if (this.consecutiveSpeechFrames >= this.onsetFramesRequired) {
          this.isCurrentlySpeaking = true;
          this.lastSpeechAtMs = nowMs;
          this.totalSpeechMs += this.onsetFramesRequired * frameDeltaMs;
          if (this.totalSpeechMs >= this.minSpeechMs) {
            this.hasSpoken = true;
          }
        }
      } else {
        this.consecutiveSpeechFrames = Math.max(0, this.consecutiveSpeechFrames - 1);
      }
    } else {
      if (frameExceedsSustain) {
        this.lastSpeechAtMs = nowMs;
        this.totalSpeechMs += frameDeltaMs;
        if (this.totalSpeechMs >= this.minSpeechMs) {
          this.hasSpoken = true;
        }
      } else if (
        this.lastSpeechAtMs !== null &&
        nowMs - this.lastSpeechAtMs > this.hangoverMs
      ) {
        this.isCurrentlySpeaking = false;
        this.consecutiveSpeechFrames = 0;
      }
    }

    const silenceDurationMs =
      this.lastSpeechAtMs !== null && !this.isCurrentlySpeaking
        ? Math.max(0, nowMs - this.lastSpeechAtMs)
        : 0;

    const shouldAutoStop =
      this.hasSpoken &&
      !this.isCurrentlySpeaking &&
      silenceDurationMs >= this.silenceTimeoutMs;

    const pauseDetected =
      this.hasSpoken && !this.isCurrentlySpeaking && silenceDurationMs >= 450;

    return {
      voiceAvg: Math.round(speechEnergy * 10) / 10,
      voicePeak: Math.round(voicePeak),
      timeRms: Math.round(timeRms * 10) / 10,
      noiseFloor: Math.round(this.noiseFloor * 10) / 10,
      speechSignal: Math.round(speechSignal * 10) / 10,
      isSpeechFrame: this.isCurrentlySpeaking,
      hasSpoken: this.hasSpoken,
      shouldAutoStop,
      silenceDurationMs,
      pauseDetected,
      elapsedMs,
    };
  }
}
