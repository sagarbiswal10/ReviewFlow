import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Globe2 } from 'lucide-react';
import {
  FormTemplateId,
  PackageTier,
  PublicProfile,
  ReviewLanguage,
} from '../types';
import {
  getAllowedLanguagesForTier,
  sanitizePackageTier,
} from '../utils/domainHelpers';
import {
  VoiceReviewClientService,
  type ClientVoiceAcousticMetrics,
} from '../services/voiceReviewService';
import {
  AudioRecorder,
  type RecordingCompleteResult,
  type RecordingLifecycleStatus,
} from './voice/AudioRecorder';
import { TranscriptEditor } from './voice/TranscriptEditor';
import { ReviewGenerationLoader } from './voice/ReviewGenerationLoader';
import { GeneratedReviewPreview } from './voice/GeneratedReviewPreview';
import {
  buildPostGenerationThankYou,
  primeVoiceSpeechSynthesis,
  speakVoiceResponse,
  stopVoiceResponse,
} from '../utils/voiceSpeechResponse';

export interface VoiceAnalyticsEventPayload {
  eventType: 'form_start' | 'generate' | 'copy_redirect';
  sentiment: string;
  language: ReviewLanguage;
  selectedHighlights: string[];
  generatedReview?: string;
}

export interface VoiceReviewPageProps {
  profile: PublicProfile;
  language: ReviewLanguage;
  onLanguageChange?: (lang: ReviewLanguage) => void;
  activeTemplate?: FormTemplateId;
  isDarkTemplate?: boolean;
  isPreview?: boolean;
  showBusinessHeader?: boolean;
  greetOnMount?: boolean;
  autoStartOnMount?: boolean;
  visitorId?: string;
  standId?: string;
  sessionId?: string;
  onReviewGenerated?: () => void;
  onAnalyticsEvent?: (payload: VoiceAnalyticsEventPayload) => void;
}

const LANGUAGE_PILLS: Array<{ id: ReviewLanguage; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'mr', label: 'मराठी' },
  { id: 'hinglish', label: 'Hinglish' },
];

/**
 * Review Bolo — Zero-Click Voice Pipeline
 * Displays minimal "Share Your Experience" listening interface, captures speech via adaptive VAD,
 * transcribes automatically, generates a faithful review in one Gemini call, and speaks
 * "Thank you for sharing your experience!" strictly after generation succeeds.
 */
export function VoiceReviewPage({
  profile,
  language,
  onLanguageChange,
  isPreview = false,
  autoStartOnMount = false,
  visitorId,
  standId,
  sessionId,
  onReviewGenerated,
  onAnalyticsEvent,
}: VoiceReviewPageProps) {
  const shouldReduceMotion = useReducedMotion();
  const packageTier: PackageTier = sanitizePackageTier(profile.packageTier);
  const allowedLanguages = useMemo(
    () => getAllowedLanguagesForTier(packageTier),
    [packageTier]
  );

  const effectiveLang: ReviewLanguage = allowedLanguages.includes(language)
    ? language
    : allowedLanguages[0] || 'en';

  const primaryColor = profile.branding?.primaryColor || '#38BDF8';

  const [recordingStatus, setRecordingStatus] =
    useState<RecordingLifecycleStatus>('ready');
  const [liveSpeakingText, setLiveSpeakingText] = useState('');
  const [transcript, setTranscript] = useState('');
  const [generatedReview, setGeneratedReview] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showManualEditorFallback, setShowManualEditorFallback] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [variationSeed, setVariationSeed] = useState(0);
  const [speechDurationMs, setSpeechDurationMs] = useState(0);
  const [lastAcoustics, setLastAcoustics] = useState<
    ClientVoiceAcousticMetrics | undefined
  >(undefined);
  const [lastSentiment, setLastSentiment] = useState<
    'positive' | 'neutral' | 'mixed' | 'negative'
  >('positive');
  const [lastStarRating, setLastStarRating] = useState(5);
  const [isAppendingSpeech, setIsAppendingSpeech] = useState(false);
  const [autoStartTrigger, setAutoStartTrigger] = useState(() =>
    autoStartOnMount ? 1 : 0
  );

  const hasLoggedSessionStartRef = useRef(false);
  const generationInFlightRef = useRef(false);
  const spokenGenerationTokenRef = useRef<string>('');
  const baseTranscriptBeforeAppendRef = useRef('');

  useEffect(() => {
    if (isPreview || hasLoggedSessionStartRef.current) return;
    hasLoggedSessionStartRef.current = true;
    onAnalyticsEvent?.({
      eventType: 'form_start',
      sentiment: 'voice_session',
      language: effectiveLang,
      selectedHighlights: ['voice-review', 'voice-session'],
    });
  }, [effectiveLang, isPreview, onAnalyticsEvent]);

  // Cleanly stop any female voice playback on unmount
  useEffect(() => {
    return () => {
      stopVoiceResponse();
    };
  }, []);

  const speakThankYouAfterGeneration = useCallback(
    (generationToken: string) => {
      if (spokenGenerationTokenRef.current === generationToken) return;
      spokenGenerationTokenRef.current = generationToken;
      const thankYou = buildPostGenerationThankYou(effectiveLang);
      void speakVoiceResponse(thankYou, effectiveLang, {
        businessId: profile.businessId,
        businessName: profile.name,
        visitorId,
      });
    },
    [effectiveLang, profile.businessId, profile.name, visitorId]
  );

  const runReviewGeneration = useCallback(
    async (params: {
      targetTranscript: string;
      nextSeed: number;
      sttDurationMs?: number;
      acoustics?: ClientVoiceAcousticMetrics;
      emotionLabel?: string;
      generationToken: string;
    }) => {
      if (generationInFlightRef.current) return;
      const cleanTarget = params.targetTranscript.trim();
      if (cleanTarget.length < 3) {
        setErrorMsg('Please share a few words so we can craft your review.');
        setShowManualEditorFallback(true);
        setRecordingStatus('ready');
        return;
      }

      generationInFlightRef.current = true;
      setIsGenerating(true);
      setRecordingStatus('processing');
      setErrorMsg(null);

      try {
        const res = await VoiceReviewClientService.generateReviewFromTranscript({
          profile,
          language: effectiveLang,
          transcript: cleanTarget,
          speechDurationMs: params.sttDurationMs ?? speechDurationMs,
          voiceAcoustics: params.acoustics ?? lastAcoustics,
          variationSeed: params.nextSeed,
          visitorId,
          standId,
          sessionId,
          isPreview,
        });

        const draft = (res.review || '').trim();
        if (!draft) {
          throw new Error(res.errorMessage || 'Could not generate review.');
        }

        setGeneratedReview(draft);
        setLastSentiment(res.sentiment || 'positive');
        setLastStarRating(res.starRating || 5);
        setShowManualEditorFallback(false);
        setRecordingStatus('ready');
        onReviewGenerated?.();

        if (!isPreview) {
          onAnalyticsEvent?.({
            eventType: 'generate',
            sentiment: res.sentiment || 'positive',
            language: effectiveLang,
            selectedHighlights: [
              'voice-review',
              `Rating: ${res.starRating || 5}★`,
              ...(params.emotionLabel ? [`voice-emotion:${params.emotionLabel}`] : []),
            ],
            generatedReview: draft,
          });
        }

        // Play short warm female voice strictly AFTER review generation succeeds
        speakThankYouAfterGeneration(params.generationToken);
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to craft your review right now. Please try again.';
        setErrorMsg(msg);
        setShowManualEditorFallback(true);
        setRecordingStatus('ready');
      } finally {
        setIsGenerating(false);
        generationInFlightRef.current = false;
      }
    },
    [
      effectiveLang,
      isPreview,
      lastAcoustics,
      onAnalyticsEvent,
      onReviewGenerated,
      profile,
      sessionId,
      speakThankYouAfterGeneration,
      speechDurationMs,
      standId,
      visitorId,
    ]
  );

  const handleRecordingComplete = useCallback(
    async (result: RecordingCompleteResult) => {
      if (generationInFlightRef.current) return;

      const recMs = Math.max(500, (result.durationSec || 1) * 1000);
      const generationToken = `gen_${Date.now()}_${recMs}`;
      setLastAcoustics(result.acousticMetrics);

      if (!isPreview) {
        onAnalyticsEvent?.({
          eventType: 'form_start',
          sentiment: 'voice_recorded',
          language: effectiveLang,
          selectedHighlights: ['voice-review', 'voice-recorded', `voice-rec-ms:${recMs}`],
        });
      }

      const liveClean = (result.liveTranscript || '').trim();
      const basePrefix = isAppendingSpeech ? baseTranscriptBeforeAppendRef.current.trim() : '';

      let finalTranscript = liveClean;
      let sttDurationMs = recMs;

      if (result.audioBlob && result.audioBlob.size > 0) {
        const sttRes = await VoiceReviewClientService.transcribeAudio({
          profile,
          language: effectiveLang,
          audioBlob: result.audioBlob,
          durationSec: result.durationSec,
          visitorId,
          standId,
          sessionId,
        });

        sttDurationMs = sttRes.speechDurationMs || recMs;
        if (sttRes.transcript && sttRes.transcript.trim().length > 0) {
          finalTranscript = sttRes.transcript.trim();
        }
      }

      const mergedTranscript = basePrefix
        ? `${basePrefix} ${finalTranscript}`.replace(/\s+/g, ' ').trim()
        : finalTranscript;

      setIsAppendingSpeech(false);
      baseTranscriptBeforeAppendRef.current = '';
      setSpeechDurationMs(sttDurationMs);

      if (!mergedTranscript || mergedTranscript.length < 3) {
        setErrorMsg('We could not catch clear speech. Please tap Retry or type your review.');
        setShowManualEditorFallback(true);
        setRecordingStatus('ready');
        return;
      }

      setTranscript(mergedTranscript);
      if (!isPreview) {
        onAnalyticsEvent?.({
          eventType: 'form_start',
          sentiment: 'voice_transcribed',
          language: effectiveLang,
          selectedHighlights: [
            'voice-review',
            'voice-transcribed',
            `voice-stt-ms:${sttDurationMs}`,
          ],
        });
      }

      await runReviewGeneration({
        targetTranscript: mergedTranscript,
        nextSeed: 0,
        sttDurationMs,
        acoustics: result.acousticMetrics,
        emotionLabel: result.liveEmotion?.label,
        generationToken,
      });
    },
    [
      effectiveLang,
      isAppendingSpeech,
      isPreview,
      onAnalyticsEvent,
      profile,
      runReviewGeneration,
      sessionId,
      standId,
      visitorId,
    ]
  );

  const handleManualFallbackGenerate = () => {
    void runReviewGeneration({
      targetTranscript: transcript,
      nextSeed: variationSeed + 1,
      generationToken: `manual_${Date.now()}`,
    });
  };

  const handleRegenerateWording = () => {
    const nextSeed = variationSeed + 1;
    setVariationSeed(nextSeed);
    void runReviewGeneration({
      targetTranscript: transcript || generatedReview,
      nextSeed,
      generationToken: `regen_${Date.now()}`,
    });
  };

  const handleRecordAgain = () => {
    stopVoiceResponse();
    setGeneratedReview('');
    setTranscript('');
    setLiveSpeakingText('');
    setErrorMsg(null);
    setIsAppendingSpeech(false);
    baseTranscriptBeforeAppendRef.current = '';
    setShowManualEditorFallback(false);
    setRecordingStatus('ready');
  };

  const handleInterruptAndSpeakMore = () => {
    stopVoiceResponse();
    primeVoiceSpeechSynthesis();
    baseTranscriptBeforeAppendRef.current = transcript;
    setIsAppendingSpeech(true);
    setGeneratedReview('');
    setLiveSpeakingText('');
    setErrorMsg(null);
    setShowManualEditorFallback(false);
    setAutoStartTrigger((prev) => prev + 1);
  };

  const handleCopiedAndContinue = (copiedText: string) => {
    if (isPreview) return;
    onAnalyticsEvent?.({
      eventType: 'copy_redirect',
      sentiment: lastSentiment,
      language: effectiveLang,
      selectedHighlights: ['voice-review', `Rating: ${lastStarRating}★`],
      generatedReview: copiedText,
    });
  };

  const handleLanguagePick = (nextLang: ReviewLanguage) => {
    stopVoiceResponse();
    onLanguageChange?.(nextLang);
  };

  const isBusyGenerating = isGenerating || recordingStatus === 'processing';
  const activeStageKey = isBusyGenerating
    ? 'loader'
    : generatedReview
      ? 'preview'
      : showManualEditorFallback && recordingStatus !== 'listening'
        ? 'fallback'
        : 'recorder';

  return (
    <motion.div
      aria-label="Share Your Experience"
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
      className="w-full max-w-2xl mx-auto flex-1 flex flex-col items-center justify-center px-2 sm:px-4 py-4"
    >
      {/* Compact frosted language switcher shown only when idle before recording */}
      {recordingStatus === 'ready' &&
        !isBusyGenerating &&
        !generatedReview &&
        allowedLanguages.length > 1 && (
          <div className="mb-5 inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-full rf-glass-pill">
            <span className="inline-flex items-center pl-2 pr-0.5 text-sky-300/80">
              <Globe2 className="w-3.5 h-3.5" />
            </span>
            {LANGUAGE_PILLS.filter((l) => allowedLanguages.includes(l.id)).map((l) => {
              const active = l.id === effectiveLang;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => handleLanguagePick(l.id)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-sky-400/20 text-white border border-sky-300/40 shadow-[0_0_14px_rgba(56,189,248,0.22)]'
                      : 'text-slate-300/75 hover:text-white border border-transparent'
                  }`}
                >
                  {l.label}
                </button>
              );
            })}
          </div>
        )}

      {/* Smooth stage transitions without layout jumps */}
      <div className="w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeStageKey}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="w-full"
          >
            {activeStageKey === 'loader' ? (
              <ReviewGenerationLoader
                primaryColor={primaryColor}
                isDarkTemplate={true}
                label="Crafting your review..."
              />
            ) : activeStageKey === 'preview' ? (
              <GeneratedReviewPreview
                reviewText={generatedReview}
                language={effectiveLang}
                businessName={profile.name}
                googleReviewUrl={profile.googleReviewUrl}
                primaryColor={primaryColor}
                isDarkTemplate={true}
                isPreview={isPreview}
                isRegenerating={isGenerating}
                spokenTranscript={transcript}
                onChangeReviewText={setGeneratedReview}
                onUpdateSpokenTranscript={(corrected) => {
                  setTranscript(corrected);
                  const nextSeed = variationSeed + 1;
                  setVariationSeed(nextSeed);
                  void runReviewGeneration({
                    targetTranscript: corrected,
                    nextSeed,
                    generationToken: `edit_${Date.now()}`,
                  });
                }}
                onRegenerateWording={handleRegenerateWording}
                onRecordAgain={handleRecordAgain}
                onInterruptAndSpeakMore={handleInterruptAndSpeakMore}
                onCopiedAndContinue={handleCopiedAndContinue}
              />
            ) : activeStageKey === 'fallback' ? (
              <TranscriptEditor
                transcript={transcript}
                language={effectiveLang}
                primaryColor={primaryColor}
                isDarkTemplate={true}
                isBusy={isBusyGenerating}
                errorMsg={errorMsg}
                onChangeTranscript={(val) => {
                  setTranscript(val);
                  setErrorMsg(null);
                }}
                onConfirmAndGenerate={handleManualFallbackGenerate}
                onRecordAgain={handleRecordAgain}
              />
            ) : (
              <AudioRecorder
                language={effectiveLang}
                status={recordingStatus}
                primaryColor={primaryColor}
                isDarkTemplate={true}
                centerTitle="Tell us about your experience"
                liveTranscript={liveSpeakingText}
                autoStartTrigger={autoStartTrigger}
                autoStopOnSilence
                onStatusChange={setRecordingStatus}
                onLiveTranscriptChange={(live) => setLiveSpeakingText(live)}
                onRecordingComplete={handleRecordingComplete}
                onRecordingStarted={() => {
                  stopVoiceResponse();
                  setErrorMsg(null);
                  setShowManualEditorFallback(false);
                }}
                onResetTranscript={() => {
                  setLiveSpeakingText('');
                  if (!isAppendingSpeech) {
                    setTranscript('');
                  }
                  setErrorMsg(null);
                }}
                onError={(msg) => setErrorMsg(msg)}
                onFallbackToEditor={() => setShowManualEditorFallback(true)}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
