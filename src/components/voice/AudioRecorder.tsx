import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ExternalLink,
  Mic,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import { ReviewLanguage } from '../../types';
import { getSpeechRecognitionLocale } from '../../services/voiceReviewService';
import {
  buildAndroidChromeIntentUrl,
  ClientVoiceAcousticMetrics,
  detectMobileMicEnvironment,
  inferLiveSpokenEmotion,
  LiveVoiceEmotionIndicator,
} from '../../utils/voiceEmotionPure';
import {
  primeVoiceSpeechSynthesis,
  stopVoiceResponse,
} from '../../utils/voiceSpeechResponse';
import { VadEngine } from '../../utils/vadEngine';
import { VoiceOrb } from './VoiceOrb';

export type RecordingLifecycleStatus = 'ready' | 'listening' | 'paused' | 'processing';

export interface RecordingCompleteResult {
  audioBlob: Blob | null;
  mimeType: string;
  durationSec: number;
  liveTranscript?: string;
  acousticMetrics?: ClientVoiceAcousticMetrics;
  liveEmotion?: LiveVoiceEmotionIndicator;
}

interface SpeechRecognitionAlternative {
  transcript: string;
}

interface SpeechRecognitionResultItem {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionResultEvent extends Event {
  results: ArrayLike<SpeechRecognitionResultItem>;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error?: string;
}

interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

interface AudioRecorderProps {
  language: ReviewLanguage;
  status: RecordingLifecycleStatus;
  primaryColor: string;
  isDarkTemplate?: boolean;
  centerTitle?: string;
  liveTranscript?: string;
  autoStartTrigger?: number;
  autoStopOnSilence?: boolean;
  onStatusChange: (status: RecordingLifecycleStatus) => void;
  onLiveTranscriptChange?: (transcript: string) => void;
  onRecordingComplete: (payload: RecordingCompleteResult) => void;
  onRecordingStarted?: () => void;
  onResetTranscript?: () => void;
  onError: (msg: string) => void;
  onFallbackToEditor?: () => void;
}

export const MAX_RECORDING_SECONDS = 60;
export const AUTO_SILENCE_STOP_MS = 1700;

const WAVEFORM_BAR_COUNT = 18;

function pickBestSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return '';
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

export function AudioRecorder({
  language,
  status,
  centerTitle,
  liveTranscript = '',
  autoStartTrigger = 0,
  autoStopOnSilence = true,
  onStatusChange,
  onLiveTranscriptChange,
  onRecordingComplete,
  onRecordingStarted,
  onResetTranscript,
  onError,
  onFallbackToEditor,
}: AudioRecorderProps) {
  const shouldReduceMotion = useReducedMotion();

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [energyLevel, setEnergyLevel] = useState(0);
  const [waveBars, setWaveBars] = useState<number[]>(
    () => new Array(WAVEFORM_BAR_COUNT).fill(0.14)
  );
  const [pauseDetected, setPauseDetected] = useState(false);
  const [micPermissionError, setMicPermissionError] = useState<string | null>(null);
  const [liveEmotion, setLiveEmotion] = useState<LiveVoiceEmotionIndicator>(() =>
    inferLiveSpokenEmotion({ liveTranscript: '', energyLevel: 0, pitchVariance: 0 })
  );

  const mobileEnv = useMemo(
    () =>
      detectMobileMicEnvironment(
        typeof navigator !== 'undefined' ? navigator.userAgent : '',
        typeof window !== 'undefined' ? window.isSecureContext : true,
        typeof window !== 'undefined' ? window.location.hostname : ''
      ),
    []
  );
  const isAndroidWebView = mobileEnv.isAndroid && mobileEnv.isInAppWebView;

  // Refs for cleanup, session locking & avoiding stale closures
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const timerIntervalRef = useRef<number | null>(null);
  const vadEngineRef = useRef<VadEngine>(
    new VadEngine({ silenceTimeoutMs: AUTO_SILENCE_STOP_MS })
  );

  const chunksRef = useRef<Blob[]>([]);
  const mimeTypeRef = useRef<string>('audio/webm');
  const startTimeRef = useRef<number>(0);
  const liveTranscriptRef = useRef<string>('');
  const committedTranscriptRef = useRef<string>('');
  const isStoppingRef = useRef<boolean>(false);
  const isStartingRef = useRef<boolean>(false);
  const sessionTokenRef = useRef<number>(0);
  const hasUserTappedToStopRef = useRef<boolean>(false);
  const prevSpeakingFrameRef = useRef<boolean>(false);

  // Acoustic aggregation for internal client-portal emotion analytics
  const acousticStatsRef = useRef({
    sampleCount: 0,
    energySum: 0,
    energyPeak: 0,
    speakingFrames: 0,
    pauseCount: 0,
    lastFrameAtMs: 0,
  });

  const isListening = status === 'listening';
  const isProcessing = status === 'processing';
  const isReady = status === 'ready' || status === 'paused';

  const cleanupHardwareAndTimers = useCallback(() => {
    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (timerIntervalRef.current !== null) {
      window.clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      try {
        rec.onresult = null;
        rec.onspeechstart = null;
        rec.onspeechend = null;
        rec.onerror = null;
        rec.onend = null;
        rec.stop();
      } catch {
        // Ignore stop errors on unmounted recognition
      }
    }

    if (analyserRef.current) {
      try {
        analyserRef.current.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      analyserRef.current = null;
    }

    if (audioContextRef.current) {
      const ctx = audioContextRef.current;
      audioContextRef.current = null;
      if (ctx.state !== 'closed') {
        void ctx.close().catch(() => {});
      }
    }

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      });
      mediaStreamRef.current = null;
    }

    setEnergyLevel(0);
    setWaveBars(new Array(WAVEFORM_BAR_COUNT).fill(0.14));
  }, []);

  // Ensure hardware streams are ALWAYS released on component unmount
  useEffect(() => {
    return () => {
      sessionTokenRef.current += 1;
      cleanupHardwareAndTimers();
    };
  }, [cleanupHardwareAndTimers]);

  const finalizeAndEmitRecording = useCallback(
    async (recordedBlob: Blob | null, recordedMime: string) => {
      const durationSec = Math.max(
        1,
        Math.round((Date.now() - (startTimeRef.current || Date.now())) / 1000)
      );

      const stats = acousticStatsRef.current;
      const energyMean =
        stats.sampleCount > 0 ? stats.energySum / stats.sampleCount : 0;

      const spokenText = (
        liveTranscriptRef.current ||
        committedTranscriptRef.current ||
        ''
      ).trim();

      const wordCount = spokenText.split(/\s+/).filter(Boolean).length;
      const speakingPaceWpm = Math.round((wordCount / Math.max(1, durationSec)) * 60);
      const pitchVariance = Math.round(Math.max(0, stats.energyPeak - energyMean) * 10) / 10;

      const acousticMetrics: ClientVoiceAcousticMetrics = {
        energyLevel: Math.round(energyMean * 10) / 10,
        peakEnergy: Math.round(stats.energyPeak * 10) / 10,
        pitchVariance,
        speakingPaceWpm,
      };

      const validBlob = recordedBlob && recordedBlob.size > 0 ? recordedBlob : null;
      const finalEmotion = inferLiveSpokenEmotion({
        liveTranscript: spokenText,
        energyLevel: acousticMetrics.energyLevel,
        pitchVariance: acousticMetrics.pitchVariance,
      });

      isStoppingRef.current = false;

      if (!validBlob && spokenText.length < 3) {
        onStatusChange('ready');
        setMicPermissionError(
          'No clear audio was captured. Please hold the phone closer and speak naturally.'
        );
        return;
      }

      onStatusChange('processing');
      onRecordingComplete({
        audioBlob: validBlob,
        mimeType: recordedMime || validBlob?.type || 'audio/webm',
        durationSec,
        liveTranscript: spokenText || undefined,
        acousticMetrics,
        liveEmotion: finalEmotion,
      });
    },
    [onRecordingComplete, onStatusChange]
  );

  const stopRecordingSession = useCallback(
    (manualStop = false) => {
      if (isStoppingRef.current) return;
      isStoppingRef.current = true;
      hasUserTappedToStopRef.current = manualStop;

      const activeRecorder = mediaRecorderRef.current;
      mediaRecorderRef.current = null;

      // Capture latest live text before teardown
      if (liveTranscriptRef.current.trim().length > committedTranscriptRef.current.length) {
        committedTranscriptRef.current = liveTranscriptRef.current.trim();
      }

      if (activeRecorder && activeRecorder.state !== 'inactive') {
        activeRecorder.onstop = () => {
          const blob =
            chunksRef.current.length > 0
              ? new Blob(chunksRef.current, {
                  type: mimeTypeRef.current || activeRecorder.mimeType || 'audio/webm',
                })
              : null;
          const finalMime = mimeTypeRef.current || activeRecorder.mimeType || 'audio/webm';
          chunksRef.current = [];
          cleanupHardwareAndTimers();
          void finalizeAndEmitRecording(blob, finalMime);
        };
        try {
          activeRecorder.stop();
          return;
        } catch {
          // Fall through to immediate cleanup
        }
      }

      const fallbackBlob =
        chunksRef.current.length > 0
          ? new Blob(chunksRef.current, { type: mimeTypeRef.current || 'audio/webm' })
          : null;
      chunksRef.current = [];
      cleanupHardwareAndTimers();
      void finalizeAndEmitRecording(fallbackBlob, mimeTypeRef.current);
    },
    [cleanupHardwareAndTimers, finalizeAndEmitRecording]
  );

  const startRecordingSession = useCallback(async () => {
    if (isStartingRef.current || isListening || isProcessing || isStoppingRef.current) {
      return;
    }

    isStartingRef.current = true;
    const myToken = ++sessionTokenRef.current;

    // Synchronously unlock playback & halt any greeting TTS on tap
    stopVoiceResponse();
    primeVoiceSpeechSynthesis();

    // Synchronously create & resume AudioContext during gesture so iOS Safari grants live mic FFT
    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    let audioCtx: AudioContext | null = null;
    if (AudioCtxCtor) {
      try {
        audioCtx = new AudioCtxCtor();
        if (audioCtx.state === 'suspended') {
          void audioCtx.resume().catch(() => {});
        }
      } catch {
        audioCtx = null;
      }
    }

    setMicPermissionError(null);
    setPauseDetected(false);
    setElapsedSeconds(0);
    chunksRef.current = [];
    liveTranscriptRef.current = '';
    committedTranscriptRef.current = '';
    prevSpeakingFrameRef.current = false;
    hasUserTappedToStopRef.current = false;
    acousticStatsRef.current = {
      sampleCount: 0,
      energySum: 0,
      energyPeak: 0,
      speakingFrames: 0,
      pauseCount: 0,
      lastFrameAtMs: performance.now(),
    };
    vadEngineRef.current.reset(performance.now());
    onResetTranscript?.();
    onRecordingStarted?.();

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('UNSUPPORTED_MIC');
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      // If another session or unmount happened during permission dialog, discard cleanly
      if (sessionTokenRef.current !== myToken) {
        stream.getTracks().forEach((t) => t.stop());
        if (audioCtx && audioCtx.state !== 'closed') {
          void audioCtx.close().catch(() => {});
        }
        isStartingRef.current = false;
        return;
      }

      mediaStreamRef.current = stream;

      // Setup AnalyserNode for adaptive DSP VAD & real-time waveform
      if (audioCtx) {
        try {
          if (audioCtx.state === 'suspended') {
            await audioCtx.resume();
          }
          const source = audioCtx.createMediaStreamSource(stream);
          const analyser = audioCtx.createAnalyser();
          analyser.fftSize = 512;
          analyser.smoothingTimeConstant = 0.68;
          source.connect(analyser);
          audioContextRef.current = audioCtx;
          analyserRef.current = analyser;
        } catch {
          analyserRef.current = null;
        }
      }

      // Start MediaRecorder
      const supportedMime = pickBestSupportedMimeType();
      mimeTypeRef.current = supportedMime || 'audio/webm';
      const recorder = supportedMime
        ? new MediaRecorder(stream, { mimeType: supportedMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.start(250);
      startTimeRef.current = Date.now();
      isStartingRef.current = false;
      onStatusChange('listening');

      // Start browser SpeechRecognition concurrently for instant live captions & VAD boost
      const RecognitionCtor = getSpeechRecognitionCtor();
      if (RecognitionCtor) {
        try {
          const recognition = new RecognitionCtor();
          recognition.lang = getSpeechRecognitionLocale(language);
          recognition.continuous = true;
          recognition.interimResults = true;
          recognition.maxAlternatives = 1;

          recognition.onspeechstart = () => {
            vadEngineRef.current.notifyExternalSpeechActivity(performance.now(), 2);
          };

          recognition.onspeechend = () => {
            vadEngineRef.current.clearExternalSpeechActivity();
          };

          recognition.onresult = (event: SpeechRecognitionResultEvent) => {
            let finalSegment = '';
            let interimSegment = '';
            for (let i = 0; i < event.results.length; i += 1) {
              const res = event.results[i];
              const chunk = res[0]?.transcript || '';
              if (res.isFinal) {
                finalSegment += chunk + ' ';
              } else {
                interimSegment += chunk;
              }
            }
            const combined = `${finalSegment}${interimSegment}`.replace(/\s+/g, ' ').trim();
            if (combined) {
              liveTranscriptRef.current = combined;
              committedTranscriptRef.current = combined;
              onLiveTranscriptChange?.(combined);
              vadEngineRef.current.notifyExternalSpeechActivity(
                performance.now(),
                combined.length
              );
            }
          };

          recognition.onerror = () => {
            vadEngineRef.current.clearExternalSpeechActivity();
          };

          recognition.start();
          recognitionRef.current = recognition;
        } catch {
          recognitionRef.current = null;
        }
      }

      // Timer for elapsed seconds + MAX_RECORDING_SECONDS safety cap
      timerIntervalRef.current = window.setInterval(() => {
        if (sessionTokenRef.current !== myToken) return;
        const sec = Math.floor((Date.now() - startTimeRef.current) / 1000);
        setElapsedSeconds(sec);
        if (sec >= MAX_RECORDING_SECONDS) {
          stopRecordingSession(false);
        }
      }, 250);

      // High-precision DSP VAD + Real-time Equalizer Loop
      const freqBuffer = new Uint8Array(
        analyserRef.current ? analyserRef.current.frequencyBinCount : 256
      );
      const timeBuffer = new Uint8Array(
        analyserRef.current ? analyserRef.current.fftSize : 512
      );

      const sampleLoop = () => {
        if (sessionTokenRef.current !== myToken || isStoppingRef.current) return;

        const analyser = analyserRef.current;
        const nowMs = performance.now();

        if (analyser) {
          analyser.getByteFrequencyData(freqBuffer);
          analyser.getByteTimeDomainData(timeBuffer);
          const sampleRate = audioContextRef.current?.sampleRate || 48000;

          const vad = vadEngineRef.current.processFrame({
            frequencyData: freqBuffer,
            timeDomainData: timeBuffer,
            sampleRate,
            nowMs,
          });

          // Map normalized voiceAvg (0..100) to 0..1 orb energy
          const normEnergy = Math.min(1, Math.max(0.06, vad.voiceAvg / 58));
          setEnergyLevel(normEnergy);
          setPauseDetected(vad.pauseDetected);

          // Drive 18 real-time spectrum bars from human vocal formant bins (approx bins 3..46)
          const bars: number[] = [];
          const half = Math.floor(WAVEFORM_BAR_COUNT / 2);
          for (let i = 0; i < WAVEFORM_BAR_COUNT; i += 1) {
            const distFromCenter = Math.abs(i - (half - 0.5)) / half; // symmetric curve
            const binIndex = Math.min(freqBuffer.length - 1, 3 + Math.floor(i * 2.1));
            const binRaw = (freqBuffer[binIndex] || 0) / 255;
            const neighborRaw =
              (freqBuffer[Math.min(freqBuffer.length - 1, binIndex + 1)] || 0) / 255;
            const avgBin = binRaw * 0.65 + neighborRaw * 0.35;
            const shaped =
              0.14 + Math.min(0.86, avgBin * (1.18 - distFromCenter * 0.35) + normEnergy * 0.22);
            bars.push(Math.round(shaped * 100) / 100);
          }
          setWaveBars(bars);

          // Update hidden acoustic telemetry for analytics
          const stats = acousticStatsRef.current;
          stats.sampleCount += 1;
          stats.energySum += vad.voiceAvg;
          if (vad.voiceAvg > stats.energyPeak) stats.energyPeak = vad.voiceAvg;
          if (vad.isSpeechFrame) stats.speakingFrames += 1;
          if (prevSpeakingFrameRef.current && !vad.isSpeechFrame && vad.hasSpoken) {
            stats.pauseCount += 1;
          }
          prevSpeakingFrameRef.current = vad.isSpeechFrame;

          if (stats.sampleCount % 8 === 0) {
            const energyMeanNow = stats.energySum / Math.max(1, stats.sampleCount);
            const pitchVarianceNow = Math.max(0, stats.energyPeak - energyMeanNow);
            setLiveEmotion(
              inferLiveSpokenEmotion({
                liveTranscript: liveTranscriptRef.current,
                energyLevel: energyMeanNow,
                pitchVariance: pitchVarianceNow,
              })
            );
          }

          if (autoStopOnSilence && vad.shouldAutoStop) {
            stopRecordingSession(false);
            return;
          }
        }

        animationFrameRef.current = requestAnimationFrame(sampleLoop);
      };

      animationFrameRef.current = requestAnimationFrame(sampleLoop);
    } catch (err) {
      if (audioCtx && audioCtx.state !== 'closed') {
        void audioCtx.close().catch(() => {});
      }
      cleanupHardwareAndTimers();
      isStartingRef.current = false;
      onStatusChange('ready');

      const errorName = err instanceof DOMException ? err.name : '';
      let friendlyMsg =
        'Microphone access is needed so we can listen to your review. Please allow microphone permission and try again.';

      if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
        friendlyMsg = isAndroidWebView
          ? 'This in-app browser blocked the microphone. Open this page in Chrome to use voice recording, or type your experience below.'
          : 'Microphone permission was blocked. Enable microphone access in your browser settings and tap Retry.';
      } else if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
        friendlyMsg = 'No microphone was detected on this device. You can type your experience instead.';
      } else if (err instanceof Error && err.message === 'UNSUPPORTED_MIC') {
        friendlyMsg = 'Voice recording is not supported in this browser. You can type your experience instead.';
      }

      setMicPermissionError(friendlyMsg);
      onError(friendlyMsg);
    }
  }, [
    autoStopOnSilence,
    cleanupHardwareAndTimers,
    isAndroidWebView,
    isListening,
    isProcessing,
    language,
    onError,
    onLiveTranscriptChange,
    onRecordingStarted,
    onResetTranscript,
    onStatusChange,
    stopRecordingSession,
  ]);

  // Trigger auto-start when parent increments autoStartTrigger (e.g. Speak More flow)
  const lastAutoTriggerRef = useRef(0);
  useEffect(() => {
    if (autoStartTrigger > 0 && autoStartTrigger !== lastAutoTriggerRef.current) {
      lastAutoTriggerRef.current = autoStartTrigger;
      void startRecordingSession();
    }
  }, [autoStartTrigger, startRecordingSession]);

  const handleOrbTap = () => {
    if (isListening) {
      stopRecordingSession(true);
    } else if (isReady) {
      void startRecordingSession();
    }
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${rem.toString().padStart(2, '0')}`;
  };

  const headingCopy = centerTitle?.includes('Tell me more')
    ? 'Tell us a bit more'
    : 'Tell us about your experience';

  const statusHeadline = isListening
    ? pauseDetected
      ? 'Wrapping up when you finish...'
      : 'Speak naturally. We’re listening.'
    : 'Tap the microphone to begin speaking naturally.';

  const chromeIntentHref = isAndroidWebView
    ? buildAndroidChromeIntentUrl(typeof window !== 'undefined' ? window.location.href : '')
    : '';

  return (
    <div className="w-full max-w-lg mx-auto rf-glass-card rounded-[32px] p-6 sm:p-8 flex flex-col items-center text-center relative overflow-hidden">
      {/* Subtle atmospheric aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-sky-400/12 blur-3xl"
      />

      {/* Screen-reader / internal analytics telemetry */}
      <span className="sr-only" aria-hidden="true">
        {liveEmotion.label}
      </span>

      {/* Clear Recording Status Pill */}
      <div className="relative mb-5">
        <span
          className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-300 ${
            isListening
              ? pauseDetected
                ? 'bg-amber-400/15 border border-amber-300/35 text-amber-200'
                : 'bg-sky-400/18 border border-sky-300/40 text-sky-200 shadow-[0_0_20px_rgba(56,189,248,0.22)]'
              : 'rf-glass-pill text-slate-300'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isListening
                ? pauseDetected
                  ? 'bg-amber-300 animate-pulse'
                  : 'bg-sky-300 animate-ping'
                : 'bg-slate-400'
            }`}
          />
          <span>
            {isListening
              ? pauseDetected
                ? `Auto-finishing • ${formatTimer(elapsedSeconds)}`
                : `Listening live • ${formatTimer(elapsedSeconds)}`
              : 'Voice Studio Ready'}
          </span>
        </span>
      </div>

      {/* Main Heading & Supporting Copy */}
      <div className="relative space-y-2 max-w-sm">
        <h1 className="font-manrope text-2xl sm:text-[28px] font-bold tracking-[-0.025em] text-white leading-tight">
          {headingCopy}
        </h1>
        <p className="text-sm text-slate-300/80 leading-relaxed">{statusHeadline}</p>
      </div>

      {/* Center Volumetric Glass Orb */}
      <div className="relative my-6 sm:my-7 flex items-center justify-center">
        <VoiceOrb
          state={isListening ? 'listening' : isProcessing ? 'processing' : 'ready'}
          energyLevel={energyLevel}
          size="lg"
          onClick={handleOrbTap}
          disabled={isProcessing}
          ariaLabel={isListening ? 'Stop recording' : 'Start speaking'}
        />
      </div>

      {/* Real Microphone-Driven Waveform Equalizer */}
      <div
        aria-hidden="true"
        className="w-full max-w-xs h-14 rounded-2xl bg-white/[0.035] border border-white/[0.09] px-4 flex items-center justify-center gap-1.5"
      >
        {waveBars.map((barScale, idx) => (
          <motion.span
            key={idx}
            className={`w-1.5 rounded-full origin-center ${
              isListening
                ? 'bg-gradient-to-t from-blue-500 via-sky-400 to-cyan-200'
                : 'bg-white/25'
            }`}
            style={{ height: '36px' }}
            animate={
              shouldReduceMotion
                ? { scaleY: isListening ? barScale : 0.2 }
                : { scaleY: isListening ? barScale : 0.18 }
            }
            transition={{ duration: 0.08, ease: 'easeOut' }}
          />
        ))}
      </div>

      {/* Live Speech Preview */}
      {liveTranscript && (
        <div className="mt-4 w-full rounded-2xl px-4 py-3 bg-white/[0.045] border border-white/12 text-left">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-sky-300 mb-1">
            <Volume2 className="w-3 h-3" />
            <span>Hearing you live</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-100/90 leading-relaxed line-clamp-3">
            &ldquo;{liveTranscript}&rdquo;
          </p>
        </div>
      )}

      {/* Primary Action Controls: Start Mic or Manual Stop Backup */}
      <div className="mt-5 w-full flex flex-col items-center gap-3">
        {isListening ? (
          <button
            type="button"
            onClick={() => stopRecordingSession(true)}
            aria-label="Finished speaking"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-2xl text-sm font-semibold rf-glass-pill text-white hover:bg-white/15 hover:border-sky-300/45 transition-all"
          >
            <Square className="w-3.5 h-3.5 fill-white" />
            <span>Finished speaking</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void startRecordingSession()}
            disabled={isProcessing}
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-semibold rf-glass-cta disabled:opacity-45"
          >
            <Mic className="w-4 h-4" />
            <span>Tap to Speak</span>
          </button>
        )}

        {isListening && (
          <p className="text-[11px] text-slate-400">
            Stops automatically after a brief pause, or tap &ldquo;Finished speaking&rdquo;
          </p>
        )}
      </div>

      {/* Permission / Error Recovery Panel */}
      {micPermissionError && (
        <div
          role="alert"
          className="mt-5 w-full rounded-2xl p-4 bg-rose-500/12 border border-rose-400/30 text-left space-y-3"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
            <p className="text-xs text-rose-100 leading-relaxed">{micPermissionError}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMicPermissionError(null);
                void startRecordingSession();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/15 text-white hover:bg-white/25 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry Mic</span>
            </button>

            {chromeIntentHref && (
              <a
                href={chromeIntentHref}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-sky-500/25 border border-sky-300/35 text-sky-100 hover:bg-sky-500/35 transition-colors"
              >
                <span>Open in Chrome</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}

            {onFallbackToEditor && (
              <button
                type="button"
                onClick={onFallbackToEditor}
                className="text-xs font-medium text-slate-300 hover:text-white underline underline-offset-2 ml-auto"
              >
                Type instead
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
