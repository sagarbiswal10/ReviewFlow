import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';
import type { ReviewLanguage } from '../../types';
import { getSpeechRecognitionLocale } from '../../services/voiceReviewService';

export type RecordingLifecycleStatus =
  | 'ready'
  | 'listening'
  | 'paused'
  | 'processing'
  | 'transcription_ready';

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
  onStatusChange: (status: RecordingLifecycleStatus) => void;
  onLiveTranscriptChange: (text: string) => void;
  onRecordingComplete: (result: {
    liveTranscript: string;
    audioBlob: Blob | null;
    durationSec: number;
    hadAudioSignal: boolean;
  }) => void;
  onRecordingStarted?: () => void;
  onResetTranscript?: () => void;
  onSwitchToManualType?: () => void;
}

const MAX_RECORDING_SECONDS = 60;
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
  onStatusChange,
  onLiveTranscriptChange,
  onRecordingComplete,
  onRecordingStarted,
  onResetTranscript,
  onSwitchToManualType,
}: AudioRecorderProps) {
  const [elapsedSec, setElapsedSec] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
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
  const elapsedRef = useRef(0);
  const isPausedRef = useRef(false);
  const isStoppingRef = useRef(false);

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
    return () => {
      isStoppingRef.current = true;
      cleanupAudioHardware();
    };
  }, []);

  const startWaveformLoop = (stream: MediaStream) => {
    try {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) return;
      const ctx = new AudioCtxCtor();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;

      const data = new Uint8Array(analyser.frequencyBinCount);
      const draw = () => {
        if (!analyserRef.current) return;
        if (isPausedRef.current) {
          setWaveformBars(Array.from({ length: WAVEFORM_BAR_COUNT }, () => 16));
        } else {
          analyserRef.current.getByteFrequencyData(data);
          let sum = 0;
          const nextBars: number[] = [];
          for (let i = 0; i < WAVEFORM_BAR_COUNT; i += 1) {
            const val = data[i % data.length] || 0;
            sum += val;
            nextBars.push(Math.max(14, Math.min(100, Math.round((val / 255) * 100))));
          }
          const avg = sum / WAVEFORM_BAR_COUNT;
          if (avg > peakLevelRef.current) {
            peakLevelRef.current = avg;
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
          onLiveTranscriptChange(combined);
        }
      };
      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
          setMicError(
            'Microphone access was blocked. Allow microphone permission in your browser settings, or type your experience below.',
          );
        }
      };
      rec.onend = () => {
        if (!isStoppingRef.current && !isPausedRef.current && recognitionRef.current === rec) {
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

  const handleStopRecording = () => {
    if (isStoppingRef.current) return;
    isStoppingRef.current = true;
    isPausedRef.current = false;

    const capturedSpeech = `${finalTranscriptRef.current} ${interimTranscriptRef.current}`
      .replace(/\s+/g, ' ')
      .trim();
    const durationSec = Math.max(1, elapsedRef.current);
    const hadSignal = peakLevelRef.current >= 4 || capturedSpeech.length > 0;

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
    });
  };

  const handleStartRecording = async () => {
    setMicError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicError(
        'Microphone recording is not supported in this browser. Please open in Chrome/Safari or type your experience below.',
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
    elapsedRef.current = 0;
    setElapsedSec(0);
    onResetTranscript?.();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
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
        if (elapsedRef.current >= MAX_RECORDING_SECONDS) {
          handleStopRecording();
        }
      }, 1000);
    } catch (err) {
      cleanupAudioHardware();
      const msg = err instanceof Error ? err.message.toLowerCase() : '';
      if (msg.includes('denied') || msg.includes('permission') || msg.includes('notallowed')) {
        setMicError(
          'Microphone permission was denied. Allow mic access in browser settings and tap Record Again, or type your experience below.',
        );
      } else if (msg.includes('found') || msg.includes('device')) {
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
      label: 'Ready to record',
      dot: 'bg-slate-400',
      chip: isDarkTemplate
        ? 'border-slate-700 bg-slate-800/80 text-slate-200'
        : 'border-slate-200 bg-slate-100 text-slate-700',
    },
    listening: {
      label: 'Listening...',
      dot: 'bg-rose-500 animate-pulse',
      chip: isDarkTemplate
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
      label: 'Processing speech',
      dot: 'bg-indigo-500 animate-pulse',
      chip: isDarkTemplate
        ? 'border-indigo-500/40 bg-indigo-950/50 text-indigo-200'
        : 'border-indigo-200 bg-indigo-50 text-indigo-800',
    },
    transcription_ready: {
      label: 'Transcription ready',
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
      {/* Status + Timer Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-xs font-semibold ${badge.chip}`}
        >
          <span className={`w-2 h-2 rounded-full ${badge.dot}`} />
          <span>{badge.label}</span>
        </span>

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
              <span>Stop Recording</span>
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
          <span>Speak naturally in your preferred language. Audio is never stored.</span>
        </p>
      </div>

      {micError && (
        <div
          role="alert"
          className={`rounded-xl border p-3.5 text-xs sm:text-sm space-y-2 ${
            isDarkTemplate
              ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{micError}</span>
          </div>
          <div className="flex flex-wrap gap-2 pl-6">
            <button
              type="button"
              onClick={handleStartRecording}
              className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold cursor-pointer hover:bg-rose-700"
            >
              Try Again
            </button>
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
