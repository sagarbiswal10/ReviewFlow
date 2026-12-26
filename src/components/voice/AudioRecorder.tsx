import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  AudioLines,
  Check,
  ExternalLink,
  Keyboard,
  Loader2,
  Mic,
  Pause,
  Play,
  Square,
} from 'lucide-react';
import type { ReviewLanguage } from '../../types';
import {
  getSpeechRecognitionLocale,
  inferLiveSpokenEmotion,
  type ClientVoiceAcousticMetrics,
  type LiveVoiceEmotionIndicator,
} from '../../services/voiceReviewService';
import {
  buildAndroidChromeIntentUrl,
  detectMobileMicEnvironment,
} from '../../utils/voiceEmotionPure';
import { VoiceOrb } from './VoiceOrb';
import { primeVoiceSpeechSynthesis } from '../../utils/voiceSpeechResponse';

export type RecordingLifecycleStatus =
  | 'ready'
  | 'listening'
  | 'paused'
  | 'processing'
  | 'transcription_ready';

export type MicPermissionUiState = 'prompt' | 'granted' | 'denied' | 'unsupported';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onspeechend?: (() => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface AudioRecorderProps {
  language: ReviewLanguage;
  status: RecordingLifecycleStatus;
  primaryColor: string;
  isDarkTemplate?: boolean;
  centerTitle?: string;
  liveTranscript?: string;
  autoStartTrigger?: number;
  /** Automatically stop recording and compose review after natural silence pause once customer has spoken */
  autoStopOnSilence?: boolean;
  onStatusChange: (status: RecordingLifecycleStatus) => void;
  onLiveTranscriptChange: (text: string) => void;
  onLiveEmotionChange?: (emotion: LiveVoiceEmotionIndicator) => void;
  onRecordingComplete: (result: {
    liveTranscript: string;
    audioBlob: Blob | null;
    durationSec: number;
    hadAudioSignal: boolean;
    acoustics: ClientVoiceAcousticMetrics;
    liveEmotion: LiveVoiceEmotionIndicator;
  }) => void;
  onRecordingStarted?: () => void;
  onResetTranscript?: () => void;
  onSwitchToManualType?: () => void;
}

const MAX_RECORDING_SECONDS = 60;
const AUTO_SILENCE_STOP_MS = 1700;
const WAVEFORM_BAR_COUNT = 24;

function formatTimer(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function AudioRecorder({
  language,
  status,
  primaryColor: _primaryColor,
  isDarkTemplate: _isDarkTemplate = false,
  centerTitle = 'Share Your Experience',
  liveTranscript = '',
  autoStartTrigger = 0,
  autoStopOnSilence = true,
  onStatusChange,
  onLiveTranscriptChange,
  onLiveEmotionChange,
  onRecordingComplete,
  onRecordingStarted,
  onResetTranscript,
  onSwitchToManualType,
}: AudioRecorderProps) {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [pauseDetected, setPauseDetected] = useState(false);
  const [micPermissionState, setMicPermissionState] = useState<MicPermissionUiState>(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return 'unsupported';
    }
    return 'prompt';
  });
  const mobileEnv = useMemo(() => {
    if (typeof navigator === 'undefined' || typeof window === 'undefined') {
      return { isAndroid: false, isInAppWebView: false, isSecureContextOk: true };
    }
    return detectMobileMicEnvironment(
      navigator.userAgent,
      window.isSecureContext,
      window.location?.hostname || '',
    );
  }, []);
  const [liveEmotion, setLiveEmotion] = useState<LiveVoiceEmotionIndicator>({
    key: 'neutral_factual',
    label: 'Listening to Your Tone...',
    emoji: '🎙️',
  });
  const [waveformBars, setWaveformBars] = useState<number[]>(() =>
    Array.from({ length: WAVEFORM_BAR_COUNT }, () => 18),
  );

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const chunksRef = useRef<BlobPart[]>([]);
  const finalTranscriptRef = useRef('');
  const interimTranscriptRef = useRef('');
  const peakLevelRef = useRef(0);
  const energySamplesRef = useRef<number[]>([]);
  const lastActiveSpeechMsRef = useRef(0);
  const hasSpokenMeaningfullyRef = useRef(false);
  const activeSpeechFramesRef = useRef(0);
  const elapsedRef = useRef(0);
  const isPausedRef = useRef(false);
  const isStoppingRef = useRef(false);

  const computeAcousticsSnapshot = (spokenText: string, durationSec: number): ClientVoiceAcousticMetrics => {
    const samples = energySamplesRef.current;
    const avgRaw =
      samples.length > 0
        ? samples.reduce((sum, v) => sum + v, 0) / samples.length
        : 0;
    const varianceRaw =
      samples.length > 1
        ? Math.sqrt(
            samples.reduce((sum, v) => sum + (v - avgRaw) ** 2, 0) / samples.length,
          )
        : 0;
    const energyLevel = Math.min(100, Math.round((avgRaw / 140) * 100));
    const peakEnergy = Math.min(100, Math.round((peakLevelRef.current / 180) * 100));
    const pitchVariance = Math.min(100, Math.round((varianceRaw / 75) * 100));
    const wordCount = spokenText.trim().split(/\s+/).filter(Boolean).length;
    const speakingPaceWpm =
      durationSec > 0 && wordCount > 0
        ? Math.round((wordCount / Math.max(1, durationSec)) * 60)
        : 0;

    return {
      energyLevel,
      peakEnergy,
      pitchVariance,
      speakingPaceWpm,
    };
  };

  const updateLiveEmotionBadge = (currentTranscript: string) => {
    const snap = computeAcousticsSnapshot(currentTranscript, Math.max(1, elapsedRef.current));
    const nextEmotion = inferLiveSpokenEmotion({
      liveTranscript: currentTranscript,
      energyLevel: snap.energyLevel,
      pitchVariance: snap.pitchVariance,
    });
    setLiveEmotion(nextEmotion);
    onLiveEmotionChange?.(nextEmotion);
    return { snap, nextEmotion };
  };

  const cleanupAudioHardware = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore cleanup stop errors
      }
      recognitionRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // Ignore AudioContext close errors
      }
      audioCtxRef.current = null;
      analyserRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {
          // Ignore track stop errors
        }
      }
      streamRef.current = null;
    }
    setWaveformBars(Array.from({ length: WAVEFORM_BAR_COUNT }, () => 18));
  };

  useEffect(() => {
    let active = true;
    let permStatus: PermissionStatus | null = null;

    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'microphone' as PermissionName })
        .then((res) => {
          if (!active) return;
          permStatus = res;
          setMicPermissionState(
            res.state === 'granted' ? 'granted' : res.state === 'denied' ? 'denied' : 'prompt',
          );
          res.onchange = () => {
            if (!active) return;
            const nextState =
              res.state === 'granted' ? 'granted' : res.state === 'denied' ? 'denied' : 'prompt';
            setMicPermissionState(nextState);
            if (nextState === 'granted') {
              setMicError(null);
            }
          };
        })
        .catch(() => {
          // Some Android WebViews / Safari omit Permissions API for microphone; keep prompt state
        });
    }

    return () => {
      active = false;
      if (permStatus) {
        permStatus.onchange = null;
      }
      isStoppingRef.current = true;
      cleanupAudioHardware();
    };
  }, []);

  const handleStopRecording = () => {
    if (isStoppingRef.current) return;
    isStoppingRef.current = true;
    isPausedRef.current = false;
    activeSpeechFramesRef.current = 0;
    setPauseDetected(false);

    const capturedSpeech = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`
      .replace(/\s+/g, ' ')
      .trim();
    const durationSec = Math.max(1, elapsedRef.current);
    const hadSignal = peakLevelRef.current >= 4 || capturedSpeech.length > 0;
    const { snap: acoustics, nextEmotion } = updateLiveEmotionBadge(capturedSpeech);

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }

    const activeRec = recorderRef.current;
    if (activeRec && activeRec.state !== 'inactive') {
      onStatusChange('processing');
      activeRec.onstop = () => {
        const mimeType = activeRec.mimeType || 'audio/webm';
        const blob =
          chunksRef.current.length > 0 ? new Blob(chunksRef.current, { type: mimeType }) : null;
        chunksRef.current = [];
        recorderRef.current = null;
        cleanupAudioHardware();
        onRecordingComplete({
          liveTranscript: capturedSpeech,
          audioBlob: blob,
          durationSec,
          hadAudioSignal: hadSignal,
          acoustics,
          liveEmotion: nextEmotion,
        });
      };
      try {
        activeRec.stop();
      } catch {
        cleanupAudioHardware();
        onRecordingComplete({
          liveTranscript: capturedSpeech,
          audioBlob: null,
          durationSec,
          hadAudioSignal: hadSignal,
          acoustics,
          liveEmotion: nextEmotion,
        });
      }
      return;
    }

    cleanupAudioHardware();
    onRecordingComplete({
      liveTranscript: capturedSpeech,
      audioBlob: null,
      durationSec,
      hadAudioSignal: hadSignal,
      acoustics,
      liveEmotion: nextEmotion,
    });
  };

  const startWaveformLoop = (stream: MediaStream, preUnlockedCtx?: AudioContext | null) => {
    try {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      const ctx = preUnlockedCtx || (AudioCtxCtor ? new AudioCtxCtor() : null);
      if (!ctx) return;
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      let frameTick = 0;
      const draw = () => {
        if (!analyserRef.current || isStoppingRef.current) return;
        if (isPausedRef.current) {
          setWaveformBars(Array.from({ length: WAVEFORM_BAR_COUNT }, () => 16));
        } else {
          analyserRef.current.getByteFrequencyData(data);
          let sum = 0;
          let voiceSum = 0;
          let voicePeak = 0;
          const voiceBinCount = Math.min(16, data.length);
          const nextBars: number[] = [];
          for (let i = 0; i < WAVEFORM_BAR_COUNT; i += 1) {
            const val = data[i % data.length] || 0;
            sum += val;
            nextBars.push(Math.max(14, Math.min(100, Math.round((val / 255) * 100))));
          }
          for (let j = 0; j < voiceBinCount; j += 1) {
            const v = data[j] || 0;
            voiceSum += v;
            if (v > voicePeak) voicePeak = v;
          }
          const avg = sum / WAVEFORM_BAR_COUNT;
          const voiceAvg = voiceBinCount > 0 ? voiceSum / voiceBinCount : avg;
          if (avg > peakLevelRef.current) {
            peakLevelRef.current = avg;
          }
          if (voiceAvg >= 7 || voicePeak >= 22) {
            lastActiveSpeechMsRef.current = Date.now();
            activeSpeechFramesRef.current += 1;
            setPauseDetected((prev) => (prev ? false : prev));
            if (activeSpeechFramesRef.current >= 5) {
              hasSpokenMeaningfullyRef.current = true;
            }
          }
          frameTick += 1;
          if (frameTick % 4 === 0) {
            energySamplesRef.current.push(avg);
            if (energySamplesRef.current.length > 240) {
              energySamplesRef.current.shift();
            }
          }
          if (frameTick % 12 === 0) {
            const combined = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`
              .replace(/\s+/g, ' ')
              .trim();
            updateLiveEmotionBadge(combined);

            const silenceElapsedMs =
              lastActiveSpeechMsRef.current > 0 ? Date.now() - lastActiveSpeechMsRef.current : 0;

            if (autoStopOnSilence && hasSpokenMeaningfullyRef.current && silenceElapsedMs >= 700) {
              setPauseDetected(true);
            }

            // Hands-free auto-stop: once customer has spoken meaningful content and pauses naturally (~1.7s), auto-finish!
            if (
              autoStopOnSilence &&
              hasSpokenMeaningfullyRef.current &&
              lastActiveSpeechMsRef.current > 0 &&
              silenceElapsedMs >= AUTO_SILENCE_STOP_MS
            ) {
              const wordCount = combined.split(/\s+/).filter(Boolean).length;
              if (wordCount >= 2 || activeSpeechFramesRef.current >= 5 || elapsedRef.current >= 2) {
                handleStopRecording();
                return;
              }
            }
          }
          setWaveformBars(nextBars);
        }
        rafRef.current = requestAnimationFrame(draw);
      };
      rafRef.current = requestAnimationFrame(draw);
    } catch {
      // Fallback subtle visual if Web Audio API unavailable
    }
  };

  const startLiveSpeechRecognition = () => {
    if (typeof window === 'undefined') return;
    const SpeechRecCtor =
      (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionLike }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionLike })
        .webkitSpeechRecognition;
    if (!SpeechRecCtor) return;

    try {
      const rec = new SpeechRecCtor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = getSpeechRecognitionLocale(language);
      rec.onresult = (event) => {
        let finalAdd = '';
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const item = event.results[i];
          const txt = item?.[0]?.transcript || '';
          if (item?.isFinal) {
            finalAdd += `${txt} `;
          } else {
            interim += txt;
          }
        }
        if (finalAdd) {
          finalTranscriptRef.current = `${finalTranscriptRef.current} ${finalAdd}`
            .replace(/\s+/g, ' ')
            .trim();
        }
        interimTranscriptRef.current = interim.trim();
        const combined = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`
          .replace(/\s+/g, ' ')
          .trim();
        if (combined) {
          lastActiveSpeechMsRef.current = Date.now();
          setPauseDetected(false);
          if (combined.split(/\s+/).filter(Boolean).length >= 2) {
            hasSpokenMeaningfullyRef.current = true;
          }
          onLiveTranscriptChange(combined);
          updateLiveEmotionBadge(combined);
        }
      };
      rec.onspeechend = () => {
        if (autoStopOnSilence && hasSpokenMeaningfullyRef.current) {
          lastActiveSpeechMsRef.current = Math.min(
            lastActiveSpeechMsRef.current || Date.now(),
            Date.now() - 1000,
          );
          setPauseDetected(true);
        }
      };
      rec.onerror = (ev) => {
        // On Android, SpeechRecognition can emit audio-capture/not-allowed even while MediaRecorder is actively capturing.
        // Only treat it as fatal if MediaRecorder doesn't have an active stream.
        if (
          !streamRef.current &&
          (ev.error === 'not-allowed' || ev.error === 'service-not-allowed')
        ) {
          setMicPermissionState('denied');
          setMicError(
            mobileEnv.isAndroid
              ? 'Microphone access is off on your phone. Tap Allow Microphone or turn on Chrome Mic permission in site settings.'
              : 'Microphone access was blocked. Allow microphone permission in your browser settings, or type your experience below.',
          );
        }
      };
      rec.onend = () => {
        // Avoid repeated restart beep loops on Android Chrome; MediaRecorder audio blob handles transcription reliably
        if (
          !mobileEnv.isAndroid &&
          !isStoppingRef.current &&
          !isPausedRef.current &&
          recognitionRef.current === rec
        ) {
          try {
            rec.start();
          } catch {
            // Browser rejected restart; audio recorder blob remains active as fallback
          }
        }
      };
      rec.start();
      recognitionRef.current = rec;
    } catch {
      // Rely cleanly on MediaRecorder + server STT fallback
    }
  };

  const acquireAudioStream = async (): Promise<MediaStream> => {
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (firstErr) {
      const name = firstErr instanceof Error ? firstErr.name.toLowerCase() : '';
      if (name.includes('notallowed') || name.includes('permission')) {
        throw firstErr;
      }
      return await navigator.mediaDevices.getUserMedia({ audio: true });
    }
  };

  const handleStartRecording = async () => {
    setMicError(null);
    if (!mobileEnv.isSecureContextOk) {
      setMicError(
        'Microphone access requires an HTTPS link. Open this page with https:// or type your experience below.',
      );
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicPermissionState('unsupported');
      setMicError(
        mobileEnv.isAndroid && mobileEnv.isInAppWebView
          ? 'This in-app browser does not support microphone recording. Tap "Open in Chrome" below or type your experience.'
          : 'Microphone recording is not supported in this browser. Please open in Chrome/Safari or type your experience below.',
      );
      return;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setMicError('You appear to be offline. Reconnect to the internet and try again.');
      return;
    }

    isStoppingRef.current = false;
    isPausedRef.current = false;
    chunksRef.current = [];
    finalTranscriptRef.current = '';
    interimTranscriptRef.current = '';
    peakLevelRef.current = 0;
    energySamplesRef.current = [];
    lastActiveSpeechMsRef.current = Date.now();
    hasSpokenMeaningfullyRef.current = false;
    activeSpeechFramesRef.current = 0;
    setPauseDetected(false);
    elapsedRef.current = 0;
    setElapsedSec(0);
    setLiveEmotion({
      key: 'neutral_factual',
      label: 'Listening to Your Tone...',
      emoji: '🎙️',
    });
    onResetTranscript?.();

    // Unlock Web Audio and Speech Synthesis synchronously within the user tap gesture (iOS Safari / Code Scanner)
    primeVoiceSpeechSynthesis();
    let unlockedCtx: AudioContext | null = null;
    try {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtxCtor) {
        unlockedCtx = new AudioCtxCtor();
        if (unlockedCtx.state === 'suspended') {
          void unlockedCtx.resume().catch(() => undefined);
        }
      }
    } catch {
      unlockedCtx = null;
    }

    try {
      const stream = await acquireAudioStream();
      setMicPermissionState('granted');
      streamRef.current = stream;

      if (typeof MediaRecorder !== 'undefined') {
        const preferredTypes = [
          'audio/webm;codecs=opus',
          'audio/webm',
          'audio/mp4',
          'audio/ogg;codecs=opus',
        ];
        const chosenMime = preferredTypes.find((t) => MediaRecorder.isTypeSupported?.(t));
        const recorder = chosenMime
          ? new MediaRecorder(stream, { mimeType: chosenMime, audioBitsPerSecond: 32000 })
          : new MediaRecorder(stream, { audioBitsPerSecond: 32000 });
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            chunksRef.current.push(ev.data);
          }
        };
        recorder.onerror = () => {
          setMicError('Recording was interrupted. Please tap Try Again.');
          handleStopRecording();
        };
        recorder.start(500);
        recorderRef.current = recorder;
      }

      startWaveformLoop(stream, unlockedCtx);
      startLiveSpeechRecognition();
      onStatusChange('listening');
      onRecordingStarted?.();

      timerRef.current = setInterval(() => {
        if (isPausedRef.current) return;
        elapsedRef.current += 1;
        setElapsedSec(elapsedRef.current);

        // Fallback silence check inside 1s timer in case requestAnimationFrame throttles on mobile background
        if (
          autoStopOnSilence &&
          hasSpokenMeaningfullyRef.current &&
          lastActiveSpeechMsRef.current > 0 &&
          Date.now() - lastActiveSpeechMsRef.current >= AUTO_SILENCE_STOP_MS
        ) {
          handleStopRecording();
          return;
        }

        if (elapsedRef.current >= MAX_RECORDING_SECONDS) {
          handleStopRecording();
        }
      }, 1000);
    } catch (err) {
      cleanupAudioHardware();
      const errName = err instanceof Error ? err.name.toLowerCase() : '';
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (
        errName.includes('notallowed') ||
        errName.includes('permission') ||
        msg.includes('denied') ||
        msg.includes('permission') ||
        msg.includes('notallowed')
      ) {
        setMicPermissionState('denied');
        setMicError(
          mobileEnv.isAndroid
            ? 'Microphone is off on your Android phone. Tap the lock/tune icon in Chrome’s address bar → Permissions → Microphone → Allow, then tap Check & Allow Mic.'
            : 'Microphone permission was denied. Allow mic access in browser settings and tap Record Again, or type your experience below.',
        );
      } else if (errName.includes('notfound') || msg.includes('found') || msg.includes('device')) {
        setMicError(
          'No microphone was detected on this device. You can connect a mic or type your experience directly below.',
        );
      } else {
        setMicError(
          'Could not start microphone recording. Check browser mic access and try again.',
        );
      }
      onStatusChange('ready');
    }
  };

  const lastAutoTriggerRef = useRef(0);
  useEffect(() => {
    if (autoStartTrigger > 0 && autoStartTrigger !== lastAutoTriggerRef.current) {
      lastAutoTriggerRef.current = autoStartTrigger;
      if (status === 'ready' || status === 'transcription_ready') {
        void handleStartRecording();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartTrigger]);

  const handleTogglePause = () => {
    if (status === 'listening') {
      isPausedRef.current = true;
      onStatusChange('paused');
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        try {
          recorderRef.current.pause();
        } catch {
          // Ignore pause errors on browsers without pause support
        }
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
        recognitionRef.current = null;
      }
    } else if (status === 'paused') {
      isPausedRef.current = false;
      lastActiveSpeechMsRef.current = Date.now();
      onStatusChange('listening');
      if (recorderRef.current && recorderRef.current.state === 'paused') {
        try {
          recorderRef.current.resume();
        } catch {
          // Ignore
        }
      }
      startLiveSpeechRecognition();
    }
  };

  const isRecordingActive = status === 'listening' || status === 'paused';
  const liveEnergy =
    status === 'listening' && waveformBars.length > 0
      ? Math.round(waveformBars.reduce((acc, v) => acc + v, 0) / waveformBars.length)
      : 0;
  const orbState =
    status === 'processing'
      ? 'processing'
      : status === 'listening'
        ? 'listening'
        : status === 'paused'
          ? 'paused'
          : 'ready';

  return (
    <div className="flex-1 flex flex-col items-center justify-between gap-6 w-full">
      {/* Center Volumetric Glass Orb + Minimal Prompt */}
      <div className="my-auto py-4 flex flex-col items-center text-center gap-6 sm:gap-7">
        <VoiceOrb
          state={orbState}
          energyLevel={liveEnergy}
          size="lg"
          disabled={status === 'processing'}
          ariaLabel={isRecordingActive ? 'Stop recording' : 'Start voice recording'}
          onClick={isRecordingActive ? handleStopRecording : handleStartRecording}
        />

        <AnimatePresence mode="wait">
          {status === 'listening' ? (
            <motion.div
              key="listening"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="flex flex-col items-center gap-2.5"
            >
              <div className="inline-flex items-center gap-2 text-sm sm:text-base font-medium text-[#111114]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    pauseDetected ? 'bg-[#22C55E] animate-ping' : 'bg-[#FF3D8B] animate-pulse'
                  }`}
                />
                <span>{pauseDetected ? 'Finished speaking...' : 'Listening...'}</span>
                <span className="font-mono text-xs text-[#111114]/45 tabular-nums">
                  {formatTimer(elapsedSec)}
                </span>
              </div>

              <span className="sr-only">{liveEmotion.label}</span>
            </motion.div>
          ) : status === 'paused' ? (
            <motion.div
              key="paused"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="inline-flex items-center gap-2 text-sm sm:text-base font-medium text-[#111114]/80"
            >
              <span className="w-2 h-2 rounded-full bg-[#FACC15]" />
              <span>Paused</span>
              <span className="font-mono text-xs text-[#111114]/45 tabular-nums">
                {formatTimer(elapsedSec)}
              </span>
            </motion.div>
          ) : status === 'processing' ? (
            <motion.p
              key="processing"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.22 }}
              className="text-sm sm:text-base font-medium text-[#111114]/75 tracking-tight"
            >
              Processing...
            </motion.p>
          ) : (
            <motion.h1
              key="ready"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              className="font-display text-[26px] sm:text-[34px] font-bold tracking-tight text-[#111114] leading-tight max-w-xs"
            >
              {centerTitle}
            </motion.h1>
          )}
        </AnimatePresence>

        {/* Live Speech Translucent Glass Bubble */}
        <AnimatePresence>
          {status === 'listening' && liveTranscript.trim() && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 4, scale: 0.98 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              aria-live="polite"
              className="w-full max-w-md rf-voice-glass-card rounded-2xl px-4 py-3 text-sm text-[#111114]/90 leading-relaxed text-center"
            >
              &ldquo;{liveTranscript.trim()}&rdquo;
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Frosted Liquid-Glass Capsule */}
      <div className="w-full max-w-md space-y-3 pb-1">
        {isRecordingActive ? (
          <motion.div
            initial={{ opacity: 0.85, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            className="rf-voice-pill rounded-full px-3.5 py-2 flex items-center gap-3"
          >
            {/* 60fps GPU-composited 24-Bar Waveform */}
            <div
              aria-label="Audio level waveform"
              className="flex-1 h-8 flex items-center gap-[3px] px-1.5"
            >
              {waveformBars.map((heightPct, idx) => {
                const scale = status === 'listening' ? Math.max(0.16, heightPct / 100) : 0.2;
                return (
                  <div
                    key={idx}
                    className="flex-1 h-7 rounded-full origin-center"
                    style={{
                      transform: `scaleY(${scale.toFixed(3)})`,
                      transition: 'transform 95ms cubic-bezier(0.22, 1, 0.36, 1)',
                      willChange: 'transform',
                      background:
                        status === 'listening'
                          ? 'linear-gradient(180deg, #FF3D8B 0%, #2454FF 100%)'
                          : 'rgba(17, 17, 20, 0.2)',
                      opacity: status === 'listening' ? 0.92 : 0.5,
                    }}
                  />
                );
              })}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleTogglePause}
                aria-label={status === 'paused' ? 'Resume' : 'Pause'}
                className="w-10 h-10 rounded-full bg-white/75 hover:bg-white border border-black/[0.08] text-[#111114] flex items-center justify-center transition-colors cursor-pointer shadow-xs"
              >
                {status === 'paused' ? (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                ) : (
                  <Pause className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={handleStopRecording}
                aria-label="Done Speaking"
                className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#FF3D8B] to-[#2454FF] text-white flex items-center justify-center shadow-[0_6px_18px_-4px_rgba(36,84,255,0.55)] transition-transform active:scale-95 cursor-pointer"
              >
                {status === 'paused' ? (
                  <Check className="w-4 h-4 stroke-[2.5]" />
                ) : (
                  <Square className="w-3.5 h-3.5 fill-current" />
                )}
              </button>
            </div>
          </motion.div>
        ) : (
          <div className="rf-voice-pill rounded-full p-1.5 pl-2 flex items-center gap-2">
            {onSwitchToManualType && (
              <button
                type="button"
                onClick={onSwitchToManualType}
                aria-label="Type instead"
                title="Type instead"
                className="w-9 h-9 rounded-full bg-[#111114]/[0.05] hover:bg-[#111114]/[0.1] text-[#111114]/60 hover:text-[#111114] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <Keyboard className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              disabled={status === 'processing'}
              onClick={handleStartRecording}
              className="group flex-1 min-h-[44px] flex items-center justify-between gap-3 pl-2 pr-0.5 text-left cursor-pointer disabled:opacity-60"
            >
              <span className="text-sm text-[#111114]/55 truncate">
                {status === 'processing'
                  ? 'Processing...'
                  : 'Tell us about your experience...'}
              </span>
              <span
                className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 transition-transform duration-200 group-hover:scale-105 group-active:scale-95"
                style={{
                  background:
                    'linear-gradient(135deg, #FF3D8B 0%, #2454FF 100%)',
                  boxShadow: '0 6px 20px -4px rgba(36, 84, 255, 0.45)',
                }}
              >
                {status === 'processing' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <AudioLines className="w-4 h-4" />
                )}
              </span>
            </button>
          </div>
        )}

        {(micError || (!isRecordingActive && micPermissionState === 'denied')) && (
          <div
            role="alert"
            className="rf-voice-glass-card rounded-2xl p-3.5 text-xs text-[#111114]/85 space-y-2.5 border-[#FF3D8B]/35"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#FF3D8B]" />
              <p className="leading-relaxed">
                {micError || 'Microphone access is off.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2 pl-6">
              <button
                type="button"
                onClick={handleStartRecording}
                className="px-3.5 py-1.5 rounded-full bg-[#111114] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Mic className="w-3.5 h-3.5" />
                <span>Allow Mic</span>
              </button>
              {mobileEnv.isAndroid && mobileEnv.isInAppWebView && typeof window !== 'undefined' && (
                <a
                  href={buildAndroidChromeIntentUrl(window.location.href)}
                  className="px-3.5 py-1.5 rounded-full bg-white/80 border border-black/10 text-[#111114] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <span>Open in Chrome</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              {onSwitchToManualType && (
                <button
                  type="button"
                  onClick={onSwitchToManualType}
                  className="px-3.5 py-1.5 rounded-full bg-white/80 border border-black/10 text-[#111114]/85 text-xs font-semibold cursor-pointer hover:bg-white"
                >
                  Type
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
