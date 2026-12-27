import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Mic,
  RotateCcw,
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
  detectLiveSpokenLanguage,
  primeVoiceSpeechSynthesis,
  stopVoiceResponse,
} from '../../utils/voiceSpeechResponse';
import { VOICE_SECTION_THEMES, type SectionThemeDefinition } from '../../data/sectionTemplates';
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
  allowedLanguages?: ReviewLanguage[];
  status: RecordingLifecycleStatus;
  primaryColor: string;
  isDarkTemplate?: boolean;
  centerTitle?: string;
  liveTranscript?: string;
  isAssistantGreetingPlaying?: boolean;
  autoStartTrigger?: number;
  autoStopOnSilence?: boolean;
  theme?: SectionThemeDefinition;
  onStatusChange: (status: RecordingLifecycleStatus) => void;
  onLiveTranscriptChange?: (transcript: string) => void;
  onRecordingComplete: (payload: RecordingCompleteResult) => void;
  onRecordingStarted?: () => void;
  onResetTranscript?: () => void;
  onInterruptGreeting?: () => void;
  onError: (msg: string) => void;
  onFallbackToEditor?: () => void;
}

export const MAX_RECORDING_SECONDS = 60;
export const AUTO_SILENCE_STOP_MS = 1400;

const WAVEFORM_BAR_COUNT = 18;

const LIVE_LANGUAGE_LABEL: Record<ReviewLanguage, string> = {
  en: 'English',
  hi: 'हिन्दी',
  mr: 'मराठी',
  hinglish: 'Hinglish',
};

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

function isAppleTouchDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

export function AudioRecorder({
  language,
  allowedLanguages = ['en', 'hi', 'mr', 'hinglish'],
  status,
  liveTranscript = '',
  isAssistantGreetingPlaying = false,
  autoStartTrigger = 0,
  autoStopOnSilence = true,
  theme,
  onStatusChange,
  onLiveTranscriptChange,
  onRecordingComplete,
  onRecordingStarted,
  onResetTranscript,
  onInterruptGreeting,
  onError,
  onFallbackToEditor,
}: AudioRecorderProps) {
  const activeTheme = theme ?? VOICE_SECTION_THEMES[0];
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [energyLevel, setEnergyLevel] = useState(0);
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

  // Hardware & DOM refs for glitch-free 60fps animation without React re-renders
  const waveBarRefs = useRef<Array<HTMLSpanElement | null>>([]);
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
  const lastElapsedSecRef = useRef<number>(0);
  const lastPauseRef = useRef<boolean>(false);
  const lastOrbUpdateAtRef = useRef<number>(0);

  const acousticStatsRef = useRef({
    sampleCount: 0,
    energySum: 0,
    energyPeak: 0,
    speakingFrames: 0,
    pauseCount: 0,
  });

  const isListening = status === 'listening';
  const isProcessing = status === 'processing';
  const isReady = status === 'ready' || status === 'paused';

  const resetWaveformDom = useCallback(() => {
    for (let i = 0; i < WAVEFORM_BAR_COUNT; i += 1) {
      const el = waveBarRefs.current[i];
      if (el) {
        el.style.transform = 'scaleY(0.18)';
      }
    }
  }, []);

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
        // Ignore stop errors on recognition cleanup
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
    resetWaveformDom();
  }, [resetWaveformDom]);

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
          'No clear audio detected. Tap to try again.'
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

    stopVoiceResponse();
    primeVoiceSpeechSynthesis();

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
    lastPauseRef.current = false;
    setPauseDetected(false);
    lastElapsedSecRef.current = 0;
    setElapsedSeconds(0);
    chunksRef.current = [];
    liveTranscriptRef.current = '';
    committedTranscriptRef.current = '';
    prevSpeakingFrameRef.current = false;
    hasUserTappedToStopRef.current = false;
    lastOrbUpdateAtRef.current = 0;
    acousticStatsRef.current = {
      sampleCount: 0,
      energySum: 0,
      energyPeak: 0,
      speakingFrames: 0,
      pauseCount: 0,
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

      if (sessionTokenRef.current !== myToken) {
        stream.getTracks().forEach((t) => t.stop());
        if (audioCtx && audioCtx.state !== 'closed') {
          void audioCtx.close().catch(() => {});
        }
        isStartingRef.current = false;
        return;
      }

      mediaStreamRef.current = stream;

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

      // Run concurrent browser SpeechRecognition only on non-iOS browsers so iOS Safari's AudioSession never mutes MediaRecorder
      const RecognitionCtor = !isAppleTouchDevice() ? getSpeechRecognitionCtor() : null;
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

      // Update timer only when integer second changes
      timerIntervalRef.current = window.setInterval(() => {
        if (sessionTokenRef.current !== myToken) return;
        const sec = Math.floor((Date.now() - startTimeRef.current) / 1000);
        if (sec !== lastElapsedSecRef.current) {
          lastElapsedSecRef.current = sec;
          setElapsedSeconds(sec);
        }
        if (sec >= MAX_RECORDING_SECONDS) {
          stopRecordingSession(false);
        }
      }, 250);

      // Zero-rerender 60fps VAD & Direct DOM Equalizer Loop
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

          const normEnergy = Math.min(1, Math.max(0.06, vad.voiceAvg / 58));

          // Update Orb energy gently at ~12Hz to avoid React reconciliation overhead
          if (nowMs - lastOrbUpdateAtRef.current >= 80) {
            lastOrbUpdateAtRef.current = nowMs;
            setEnergyLevel(normEnergy);
          }

          if (vad.pauseDetected !== lastPauseRef.current) {
            lastPauseRef.current = vad.pauseDetected;
            setPauseDetected(vad.pauseDetected);
          }

          // Drive 18 spectrum bars directly in DOM via GPU scaleY (zero React re-renders!)
          const half = Math.floor(WAVEFORM_BAR_COUNT / 2);
          for (let i = 0; i < WAVEFORM_BAR_COUNT; i += 1) {
            const barEl = waveBarRefs.current[i];
            if (!barEl) continue;
            const distFromCenter = Math.abs(i - (half - 0.5)) / half;
            const binIndex = Math.min(freqBuffer.length - 1, 3 + Math.floor(i * 2.1));
            const binRaw = (freqBuffer[binIndex] || 0) / 255;
            const neighborRaw =
              (freqBuffer[Math.min(freqBuffer.length - 1, binIndex + 1)] || 0) / 255;
            const avgBin = binRaw * 0.65 + neighborRaw * 0.35;
            const shaped =
              0.16 + Math.min(0.84, avgBin * (1.18 - distFromCenter * 0.35) + normEnergy * 0.22);
            barEl.style.transform = `scaleY(${shaped.toFixed(3)})`;
          }

          const stats = acousticStatsRef.current;
          stats.sampleCount += 1;
          stats.energySum += vad.voiceAvg;
          if (vad.voiceAvg > stats.energyPeak) stats.energyPeak = vad.voiceAvg;
          if (vad.isSpeechFrame) stats.speakingFrames += 1;
          if (prevSpeakingFrameRef.current && !vad.isSpeechFrame && vad.hasSpoken) {
            stats.pauseCount += 1;
          }
          prevSpeakingFrameRef.current = vad.isSpeechFrame;

          if (stats.sampleCount % 16 === 0) {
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
      let friendlyMsg = 'Microphone access is required. Please allow access and tap Retry.';

      if (errorName === 'NotAllowedError' || errorName === 'PermissionDeniedError') {
        friendlyMsg = isAndroidWebView
          ? 'This in-app browser blocked the microphone. Open this page in Chrome to speak your review.'
          : 'Microphone permission was blocked. Enable mic access in settings and tap Retry.';
      } else if (errorName === 'NotFoundError' || errorName === 'DevicesNotFoundError') {
        friendlyMsg = 'No microphone detected on this device. You can type instead.';
      } else if (err instanceof Error && err.message === 'UNSUPPORTED_MIC') {
        friendlyMsg = 'Voice recording is not supported in this browser.';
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
      if (isAssistantGreetingPlaying) {
        onInterruptGreeting?.();
      }
      void startRecordingSession();
    }
  };

  const detectedLiveLang = useMemo(
    () =>
      liveTranscript.trim()
        ? detectLiveSpokenLanguage(liveTranscript, allowedLanguages, language)
        : null,
    [allowedLanguages, language, liveTranscript]
  );

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${rem.toString().padStart(2, '0')}`;
  };

  const chromeIntentHref = isAndroidWebView
    ? buildAndroidChromeIntentUrl(typeof window !== 'undefined' ? window.location.href : '')
    : '';

  return (
    <div
      className="w-full max-w-lg mx-auto rounded-[32px] p-6 sm:p-8 flex flex-col items-center text-center relative overflow-hidden"
      style={{
        background: activeTheme.surface,
        border: `1px solid ${activeTheme.surfaceBorder}`,
        boxShadow: activeTheme.surfaceShadow,
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full"
        style={{
          background: `radial-gradient(circle, ${activeTheme.orbA} 0%, transparent 70%)`,
        }}
      />

      {/* Hidden internal analytics emotion label */}
      <span className="sr-only" aria-hidden="true">
        {liveEmotion.label}
      </span>

      {/* Minimal Status Indicator */}
      <div className="relative mb-5">
        <span
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors"
          style={
            isListening
              ? pauseDetected
                ? {
                    backgroundColor: activeTheme.isDark ? 'rgba(251,191,36,0.16)' : '#FEF3C7',
                    border: `1px solid ${activeTheme.isDark ? 'rgba(251,191,36,0.38)' : '#FCD34D'}`,
                    color: activeTheme.isDark ? '#FDE68A' : '#92400E',
                  }
                : {
                    backgroundColor: activeTheme.accentSoft,
                    border: `1px solid ${activeTheme.accentBorder}`,
                    color: activeTheme.accentText,
                  }
              : isAssistantGreetingPlaying
                ? {
                    backgroundColor: activeTheme.accentSoft,
                    border: `1px solid ${activeTheme.accentBorder}`,
                    color: activeTheme.accentText,
                  }
                : {
                    backgroundColor: activeTheme.subtleBg,
                    border: `1px solid ${activeTheme.subtleBorder}`,
                    color: activeTheme.textMuted,
                  }
          }
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isListening
                ? pauseDetected
                  ? 'animate-pulse'
                  : 'animate-ping'
                : isAssistantGreetingPlaying
                  ? 'animate-pulse'
                  : ''
            }`}
            style={{
              backgroundColor: isListening
                ? pauseDetected
                  ? '#F59E0B'
                  : activeTheme.accent
                : isAssistantGreetingPlaying
                  ? activeTheme.accent
                  : activeTheme.textSoft,
            }}
          />
          <span>
            {isListening
              ? `Listening • ${formatTimer(elapsedSeconds)}`
              : isAssistantGreetingPlaying
                ? 'Welcome — mic opens next'
                : 'Ready'}
          </span>
        </span>
      </div>

      {/* Minimal Heading */}
      <h1
        className="relative font-glass-display text-2xl sm:text-[32px] font-bold tracking-[-0.025em] leading-tight"
        style={{ color: activeTheme.text }}
      >
        Share your experience
      </h1>

      {/* Center Audio-Reactive Microphone Orb */}
      <div className="relative my-6 sm:my-7 flex items-center justify-center">
        <VoiceOrb
          state={isListening ? 'listening' : isProcessing ? 'processing' : 'ready'}
          energyLevel={energyLevel}
          size="lg"
          accentColor={activeTheme.accent}
          onClick={handleOrbTap}
          disabled={isProcessing}
          ariaLabel={isListening ? 'Stop recording' : 'Start speaking'}
        />
      </div>

      {/* Real-Time GPU-Accelerated Waveform Equalizer */}
      <div
        aria-hidden="true"
        className="w-full max-w-xs h-14 rounded-2xl px-4 flex items-center justify-center gap-1.5"
        style={{
          backgroundColor: activeTheme.subtleBg,
          border: `1px solid ${activeTheme.subtleBorder}`,
        }}
      >
        {Array.from({ length: WAVEFORM_BAR_COUNT }).map((_, idx) => (
          <span
            key={idx}
            ref={(el) => {
              waveBarRefs.current[idx] = el;
            }}
            className="w-1.5 rounded-full origin-center transition-colors duration-200"
            style={{
              height: '36px',
              transform: 'scaleY(0.18)',
              willChange: 'transform',
              backgroundColor: isListening
                ? activeTheme.accent
                : activeTheme.isDark
                  ? 'rgba(255,255,255,0.22)'
                  : 'rgba(28,25,23,0.18)',
            }}
          />
        ))}
      </div>

      {/* Live Speech-to-Text Transcript Caption Box */}
      {isListening && (
        <div
          aria-live="polite"
          className="mt-4 w-full rounded-2xl px-4 py-3 text-left space-y-1.5"
          style={{
            backgroundColor: activeTheme.subtleBg,
            border: `1px solid ${activeTheme.subtleBorder}`,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="text-[10px] font-semibold uppercase tracking-[0.14em]"
              style={{ color: activeTheme.accentText }}
            >
              {liveTranscript.trim() ? 'Live Transcript' : 'Listening...'}
            </span>
            {detectedLiveLang && (
              <span
                className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                style={{
                  backgroundColor: activeTheme.accentSoft,
                  border: `1px solid ${activeTheme.accentBorder}`,
                  color: activeTheme.accentText,
                }}
              >
                {LIVE_LANGUAGE_LABEL[detectedLiveLang]}
              </span>
            )}
          </div>
          {liveTranscript.trim() ? (
            <p
              className="text-sm leading-relaxed review-text-multilingual break-words"
              style={{ color: activeTheme.text }}
            >
              {liveTranscript}
              <span
                className="inline-block w-1.5 h-4 ml-1 align-middle animate-pulse rounded-xs"
                style={{ backgroundColor: activeTheme.accent }}
              />
            </p>
          ) : (
            <p className="text-xs" style={{ color: activeTheme.textSoft }}>
              {isAppleTouchDevice()
                ? 'Capturing your voice — stops automatically when you pause.'
                : 'Your words appear here as you speak...'}
            </p>
          )}
        </div>
      )}

      {/* Auto-Stop Status / Start Action */}
      <div className="mt-5 flex flex-col items-center">
        {isListening ? (
          <p className="text-xs font-medium tracking-wide" style={{ color: activeTheme.textMuted }}>
            {pauseDetected
              ? 'Finishing up...'
              : 'Stops automatically when you stop speaking'}
          </p>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (isAssistantGreetingPlaying) {
                onInterruptGreeting?.();
              }
              void startRecordingSession();
            }}
            disabled={isProcessing}
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-semibold disabled:opacity-45 cursor-pointer transition-opacity hover:opacity-95"
            style={{
              background: activeTheme.ctaBg,
              color: activeTheme.ctaText,
              boxShadow: activeTheme.ctaShadow,
            }}
          >
            <Mic className="w-4 h-4" />
            <span>{isAssistantGreetingPlaying ? 'Speak Now' : 'Tap to Speak'}</span>
          </button>
        )}
      </div>

      {/* Permission / Mic Error Recovery */}
      {micPermissionError && (
        <div
          role="alert"
          className="mt-5 w-full rounded-2xl p-4 text-left space-y-3"
          style={{
            backgroundColor: activeTheme.isDark ? 'rgba(244,63,94,0.12)' : '#FFF1F2',
            border: `1px solid ${activeTheme.isDark ? 'rgba(251,113,133,0.34)' : '#FECDD3'}`,
          }}
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="w-4 h-4 shrink-0 mt-0.5"
              style={{ color: activeTheme.isDark ? '#FDA4AF' : '#E11D48' }}
            />
            <p
              className="text-xs leading-relaxed"
              style={{ color: activeTheme.isDark ? '#FFE4E6' : '#881337' }}
            >
              {micPermissionError}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMicPermissionError(null);
                void startRecordingSession();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              style={{
                backgroundColor: activeTheme.isDark ? 'rgba(255,255,255,0.14)' : '#FFFFFF',
                border: `1px solid ${activeTheme.subtleBorder}`,
                color: activeTheme.text,
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>

            {chromeIntentHref && (
              <a
                href={chromeIntentHref}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors"
                style={{
                  backgroundColor: activeTheme.accentSoft,
                  border: `1px solid ${activeTheme.accentBorder}`,
                  color: activeTheme.accentText,
                }}
              >
                <span>Open in Chrome</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}

            {onFallbackToEditor && (
              <button
                type="button"
                onClick={onFallbackToEditor}
                className="text-xs font-medium underline underline-offset-2 ml-auto cursor-pointer"
                style={{ color: activeTheme.textMuted }}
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

