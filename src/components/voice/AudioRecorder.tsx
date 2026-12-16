import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ExternalLink,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
  Volume2,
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
  primaryColor,
  isDarkTemplate = false,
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

  const startWaveformLoop = (stream: MediaStream) => {
    try {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) return;
      const ctx = new AudioCtxCtor();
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

      startWaveformLoop(stream);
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

  const statusMeta: Record<RecordingLifecycleStatus, { label: string; dot: string; chip: string }> = {
    ready: {
      label: 'Tap mic & just speak',
      dot: 'bg-slate-400',
      chip: isDarkTemplate
        ? 'border-slate-700 bg-slate-800/80 text-slate-200'
        : 'border-slate-200 bg-slate-100 text-slate-700',
    },
    listening: {
      label: pauseDetected
        ? 'Finished speaking — generating your review...'
        : 'Listening · Auto-generates when you finish',
      dot: pauseDetected ? 'bg-emerald-500 animate-ping' : 'bg-rose-500 animate-pulse',
      chip: pauseDetected
        ? isDarkTemplate
          ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
          : 'border-emerald-200 bg-emerald-50 text-emerald-800'
        : isDarkTemplate
          ? 'border-rose-500/40 bg-rose-950/50 text-rose-200'
          : 'border-rose-200 bg-rose-50 text-rose-700',
    },
    paused: {
      label: 'Paused',
      dot: 'bg-amber-400',
      chip: isDarkTemplate
        ? 'border-amber-500/40 bg-amber-950/50 text-amber-200'
        : 'border-amber-200 bg-amber-50 text-amber-800',
    },
    processing: {
      label: 'Understanding speech & emotion...',
      dot: 'bg-indigo-500 animate-pulse',
      chip: isDarkTemplate
        ? 'border-indigo-500/40 bg-indigo-950/50 text-indigo-200'
        : 'border-indigo-200 bg-indigo-50 text-indigo-800',
    },
    transcription_ready: {
      label: 'Speech captured',
      dot: 'bg-emerald-500',
      chip: isDarkTemplate
        ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-200'
        : 'border-emerald-200 bg-emerald-50 text-emerald-800',
    },
  };

  const badge = statusMeta[status];
  const isRecordingActive = status === 'listening' || status === 'paused';

  return (
    <div className="space-y-4">
      {/* Status + Live Vocal Emotion Indicator + Timer Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold ${badge.chip}`}
          >
            <span className={`w-2 h-2 rounded-full ${badge.dot}`} />
            <span>{badge.label}</span>
          </span>

          {isRecordingActive && (
            <span
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-semibold transition-all ${
                isDarkTemplate
                  ? 'border-indigo-500/40 bg-indigo-950/40 text-indigo-200'
                  : 'border-indigo-200 bg-indigo-50 text-indigo-800'
              }`}
            >
              <span>{liveEmotion.emoji}</span>
              <span>{liveEmotion.label}</span>
            </span>
          )}
        </div>

        <span
          className={`font-mono text-xs sm:text-sm font-semibold tabular-nums ${
            isDarkTemplate ? 'text-slate-300' : 'text-slate-600'
          }`}
        >
          {formatTimer(elapsedSec)} / {formatTimer(MAX_RECORDING_SECONDS)}
        </span>
      </div>

      {/* Interactive Mic + Real-time Waveform Stage */}
      <div
        className={`rounded-2xl border p-5 sm:p-6 flex flex-col items-center gap-5 ${
          isDarkTemplate
            ? 'border-slate-800 bg-[#0B1221]/90'
            : 'border-slate-200/90 bg-slate-50/70'
        }`}
      >
        <div className="relative flex items-center justify-center">
          {status === 'listening' && (
            <span
              className="absolute w-24 h-24 rounded-full animate-ping opacity-25"
              style={{ backgroundColor: primaryColor }}
            />
          )}
          <button
            type="button"
            disabled={status === 'processing'}
            onClick={isRecordingActive ? handleStopRecording : handleStartRecording}
            aria-label={isRecordingActive ? 'Stop recording' : 'Start voice recording'}
            style={{
              backgroundColor: status === 'listening' ? '#E11D48' : primaryColor,
            }}
            className="relative w-20 h-20 rounded-full text-white shadow-lg flex items-center justify-center transition-transform duration-150 hover:scale-105 active:scale-95 cursor-pointer disabled:opacity-60"
          >
            {status === 'processing' ? (
              <Loader2 className="w-8 h-8 animate-spin" />
            ) : isRecordingActive ? (
              <Square className="w-7 h-7 fill-current" />
            ) : (
              <Mic className="w-8 h-8" />
            )}
          </button>
        </div>

        {/* 24-Bar Audio Waveform */}
        <div
          aria-label="Audio level waveform"
          className="w-full max-w-sm h-12 flex items-center justify-center gap-1 px-2"
        >
          {waveformBars.map((heightPct, idx) => (
            <div
              key={idx}
              className="flex-1 rounded-full transition-all duration-75"
              style={{
                height: `${status === 'listening' ? heightPct : status === 'paused' ? 20 : 14}%`,
                backgroundColor:
                  status === 'listening'
                    ? primaryColor
                    : isDarkTemplate
                      ? '#334155'
                      : '#CBD5E1',
                opacity: status === 'listening' ? 0.9 : 0.65,
              }}
            />
          ))}
        </div>

        {/* Recording Controls */}
        {isRecordingActive ? (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleTogglePause}
              className={`min-h-[42px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                isDarkTemplate
                  ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-100'
              }`}
            >
              {status === 'paused' ? (
                <>
                  <Play className="w-4 h-4" />
                  <span>Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-4 h-4" />
                  <span>Pause</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleStopRecording}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Done Speaking</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {status === 'transcription_ready' && (
              <button
                type="button"
                onClick={handleStartRecording}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  isDarkTemplate
                    ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Record Again</span>
              </button>
            )}
          </div>
        )}

        <p className={`text-[11px] text-center flex items-center gap-1.5 ${isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}`}>
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
          <span>Just speak and pause — your review generates automatically without extra clicks.</span>
        </p>

        {/* Explicit Allow Microphone button when browser hasn't granted mic yet (great for Android Chrome) */}
        {!isRecordingActive && status !== 'processing' && !micError && micPermissionState === 'prompt' && (
          <div
            className={`w-full rounded-xl border p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
              isDarkTemplate
                ? 'border-teal-500/40 bg-teal-950/30 text-teal-100'
                : 'border-teal-200 bg-teal-50/70 text-teal-950'
            }`}
          >
            <div className="flex items-start gap-2 text-xs leading-relaxed">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-teal-600" />
              <span>
                <strong>Mic Permission Needed:</strong> Tap <strong>Allow Microphone</strong> and choose <strong>Allow</strong> when your phone asks.
              </span>
            </div>
            <button
              type="button"
              onClick={handleStartRecording}
              style={{ backgroundColor: primaryColor }}
              className="px-3.5 py-2 rounded-lg text-white text-xs font-semibold shrink-0 cursor-pointer hover:opacity-95"
            >
              Allow Microphone &amp; Speak
            </button>
          </div>
        )}
      </div>

      {(micError || (!isRecordingActive && micPermissionState === 'denied')) && (
        <div
          role="alert"
          className={`rounded-xl border p-3.5 text-xs sm:text-sm space-y-2.5 ${
            isDarkTemplate
              ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-semibold">
                {micError || 'Microphone is turned off on your browser/phone.'}
              </p>
              {mobileEnv.isAndroid && (
                <p className="text-[11px] opacity-90 leading-relaxed">
                  Android tip: Tap the <strong>Lock / Settings icon</strong> at the top-left of Chrome → <strong>Permissions</strong> → enable <strong>Microphone</strong>, then tap <strong>Check &amp; Allow Mic</strong>.
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pl-6">
            <button
              type="button"
              onClick={handleStartRecording}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer hover:bg-rose-700"
            >
              Check &amp; Allow Mic
            </button>
            {mobileEnv.isAndroid && mobileEnv.isInAppWebView && typeof window !== 'undefined' && (
              <a
                href={buildAndroidChromeIntentUrl(window.location.href)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <span>Open in Chrome</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            {onSwitchToManualType && (
              <button
                type="button"
                onClick={onSwitchToManualType}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                  isDarkTemplate
                    ? 'border-slate-700 bg-slate-900 text-slate-200'
                    : 'border-rose-200 bg-white text-rose-900'
                }`}
              >
                Type Experience Instead
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
