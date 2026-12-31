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
  buildVoiceWelcomeGreeting,
  detectLiveSpokenLanguage,
  primeVoiceSpeechSynthesis,
  speakVoiceResponse,
  stopVoiceResponse,
} from '../utils/voiceSpeechResponse';
import { VOICE_SECTION_THEMES, type SectionThemeDefinition } from '../data/sectionTemplates';
import { resolveConnectedGoogleReviewUrl } from '../utils/googleConnection';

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
  theme?: SectionThemeDefinition;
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
 * Plays a short female welcome greeting, captures speech via adaptive VAD with live transcript,
 * auto-detects the customer's spoken language, crafts a faithful review in one fast request,
 * speaks a short thank-you prompt, and supports post-generation language switching & regeneration.
 */
export function VoiceReviewPage({
  profile,
  language,
  onLanguageChange,
  isPreview = false,
  greetOnMount = true,
  autoStartOnMount = false,
  visitorId,
  standId,
  sessionId,
  theme,
  onReviewGenerated,
  onAnalyticsEvent,
}: VoiceReviewPageProps) {
  const shouldReduceMotion = useReducedMotion();
  const activeTheme = theme ?? VOICE_SECTION_THEMES[0];
  const packageTier: PackageTier = sanitizePackageTier(profile.packageTier);
  const allowedLanguages = useMemo(
    () => getAllowedLanguagesForTier(packageTier),
    [packageTier]
  );

  const effectiveLang: ReviewLanguage = allowedLanguages.includes(language)
    ? language
    : allowedLanguages[0] || 'en';

  const primaryColor = activeTheme.accent || profile.branding?.primaryColor || '#38BDF8';

  const [recordingStatus, setRecordingStatus] =
    useState<RecordingLifecycleStatus>('ready');
  const [liveSpeakingText, setLiveSpeakingText] = useState('');
  const [transcript, setTranscript] = useState('');
  const [generatedReview, setGeneratedReview] = useState('');
  const [reviewLanguage, setReviewLanguage] = useState<ReviewLanguage>(effectiveLang);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showManualEditorFallback, setShowManualEditorFallback] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [isAssistantGreetingPlaying, setIsAssistantGreetingPlaying] = useState(false);
  const [isAssistantSpeaking, setIsAssistantSpeaking] = useState(false);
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
  const [autoStartTrigger, setAutoStartTrigger] = useState(0);

  const hasLoggedSessionStartRef = useRef(false);
  const generationInFlightRef = useRef(false);
  const spokenGenerationTokenRef = useRef<string>('');
  const baseTranscriptBeforeAppendRef = useRef('');
  const reviewCacheByLangRef = useRef<Partial<Record<ReviewLanguage, string>>>({});
  const greetingHandledRef = useRef(false);
  const greetingSafetyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!generatedReview) {
      setReviewLanguage(effectiveLang);
    }
  }, [effectiveLang, generatedReview]);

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

  const finishGreetingAndStartMic = useCallback(
    (shouldStartMic: boolean) => {
      if (greetingSafetyTimerRef.current !== null) {
        window.clearTimeout(greetingSafetyTimerRef.current);
        greetingSafetyTimerRef.current = null;
      }
      setIsAssistantGreetingPlaying(false);
      if (shouldStartMic) {
        setAutoStartTrigger((prev) => (prev === 0 ? 1 : prev + 1));
      }
    },
    []
  );

  // Short welcoming female voice on Voice entry, opening mic cleanly as soon as greeting ends
  useEffect(() => {
    if (greetingHandledRef.current) return;
    greetingHandledRef.current = true;

    const shouldSpeakGreeting = greetOnMount && !isPreview;
    if (!shouldSpeakGreeting) {
      if (autoStartOnMount) {
        setAutoStartTrigger(1);
      }
      return;
    }

    const greetingText = buildVoiceWelcomeGreeting(effectiveLang, profile.name);
    let completed = false;
    let micDelayTimer: number | null = null;
    const maxSpeechDurationMs = Math.max(12000, greetingText.length * 165);
    const completeOnce = () => {
      if (completed) return;
      completed = true;
      if (greetingSafetyTimerRef.current !== null) {
        window.clearTimeout(greetingSafetyTimerRef.current);
        greetingSafetyTimerRef.current = null;
      }
      if (autoStartOnMount) {
        // Brief 280ms pause so speaker tail fades cleanly before the Allow/mic prompt opens
        micDelayTimer = window.setTimeout(() => {
          finishGreetingAndStartMic(true);
        }, 280);
      } else {
        finishGreetingAndStartMic(false);
      }
    };

    setIsAssistantGreetingPlaying(true);
    // Start-watchdog only triggers if audio playback fails to begin at all (e.g. blocked/offline)
    greetingSafetyTimerRef.current = window.setTimeout(completeOnce, 5500);

    void speakVoiceResponse(greetingText, effectiveLang, {
      businessId: profile.businessId,
      businessName: profile.name,
      visitorId,
      onStart: () => {
        if (completed) return;
        setIsAssistantGreetingPlaying(true);
        // Once playback actually starts, cancel the short start-watchdog and let the FULL sentence finish
        if (greetingSafetyTimerRef.current !== null) {
          window.clearTimeout(greetingSafetyTimerRef.current);
        }
        greetingSafetyTimerRef.current = window.setTimeout(completeOnce, maxSpeechDurationMs);
      },
      onEnd: completeOnce,
      onError: completeOnce,
    }).then((started) => {
      if (!started) {
        completeOnce();
      }
    });

    return () => {
      if (greetingSafetyTimerRef.current !== null) {
        window.clearTimeout(greetingSafetyTimerRef.current);
        greetingSafetyTimerRef.current = null;
      }
      if (micDelayTimer !== null) {
        window.clearTimeout(micDelayTimer);
        micDelayTimer = null;
      }
    };
  }, [
    autoStartOnMount,
    effectiveLang,
    finishGreetingAndStartMic,
    greetOnMount,
    isPreview,
    profile.businessId,
    profile.name,
    visitorId,
  ]);

  // Cleanly stop any female voice playback on unmount
  useEffect(() => {
    return () => {
      if (greetingSafetyTimerRef.current !== null) {
        window.clearTimeout(greetingSafetyTimerRef.current);
      }
      stopVoiceResponse();
    };
  }, []);

  const speakThankYouAfterGeneration = useCallback(
    (generationToken: string, spokenLang: ReviewLanguage) => {
      if (spokenGenerationTokenRef.current === generationToken) return;
      spokenGenerationTokenRef.current = generationToken;
      const thankYou = buildPostGenerationThankYou(spokenLang);
      void speakVoiceResponse(thankYou, spokenLang, {
        businessId: profile.businessId,
        businessName: profile.name,
        visitorId,
        onStart: () => setIsAssistantSpeaking(true),
        onEnd: () => setIsAssistantSpeaking(false),
        onError: () => setIsAssistantSpeaking(false),
      });
    },
    [profile.businessId, profile.name, visitorId]
  );

  const applyGeneratedResult = useCallback(
    (params: {
      review: string;
      resolvedLang: ReviewLanguage;
      sentiment: 'positive' | 'neutral' | 'mixed' | 'negative';
      starRating: number;
      emotionLabel?: string;
      generationToken: string;
      speakThankYou: boolean;
    }) => {
      reviewCacheByLangRef.current = { [params.resolvedLang]: params.review };
      setGeneratedReview(params.review);
      setReviewLanguage(params.resolvedLang);
      if (params.resolvedLang !== effectiveLang) {
        onLanguageChange?.(params.resolvedLang);
      }
      setLastSentiment(params.sentiment);
      setLastStarRating(params.starRating);
      setShowManualEditorFallback(false);
      setRecordingStatus('ready');
      onReviewGenerated?.();

      if (!isPreview) {
        onAnalyticsEvent?.({
          eventType: 'generate',
          sentiment: params.sentiment,
          language: params.resolvedLang,
          selectedHighlights: [
            'voice-review',
            `Rating: ${params.starRating}★`,
            ...(params.emotionLabel ? [`voice-emotion:${params.emotionLabel}`] : []),
          ],
          generatedReview: params.review,
        });
      }

      if (params.speakThankYou) {
        speakThankYouAfterGeneration(params.generationToken, params.resolvedLang);
      }
    },
    [
      effectiveLang,
      isPreview,
      onAnalyticsEvent,
      onLanguageChange,
      onReviewGenerated,
      speakThankYouAfterGeneration,
    ]
  );

  const runReviewGeneration = useCallback(
    async (params: {
      targetTranscript: string;
      nextSeed: number;
      targetLang?: ReviewLanguage;
      autoDetect?: boolean;
      sttDurationMs?: number;
      acoustics?: ClientVoiceAcousticMetrics;
      emotionLabel?: string;
      generationToken: string;
      speakThankYou?: boolean;
    }) => {
      if (generationInFlightRef.current) return;
      const cleanTarget = params.targetTranscript.trim();
      if (cleanTarget.length < 3) {
        setErrorMsg('Please share a few words so we can craft your review.');
        setShowManualEditorFallback(true);
        setRecordingStatus('ready');
        return;
      }

      const initialLang = params.targetLang || reviewLanguage || effectiveLang;
      const detectedIfAuto = params.autoDetect
        ? detectLiveSpokenLanguage(cleanTarget, allowedLanguages, initialLang)
        : initialLang;

      generationInFlightRef.current = true;
      setIsGenerating(true);
      setRecordingStatus('processing');
      setErrorMsg(null);

      try {
        const res = await VoiceReviewClientService.generateReviewFromTranscript({
          profile,
          language: detectedIfAuto,
          allowedLanguages,
          autoDetectLanguage: Boolean(params.autoDetect),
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

        const resolvedLang =
          res.detectedLanguage && allowedLanguages.includes(res.detectedLanguage)
            ? res.detectedLanguage
            : detectedIfAuto;

        applyGeneratedResult({
          review: draft,
          resolvedLang,
          sentiment: res.sentiment || 'positive',
          starRating: res.starRating || 5,
          emotionLabel: params.emotionLabel,
          generationToken: params.generationToken,
          speakThankYou: params.speakThankYou ?? true,
        });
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
      allowedLanguages,
      applyGeneratedResult,
      effectiveLang,
      isPreview,
      lastAcoustics,
      profile,
      reviewLanguage,
      sessionId,
      speechDurationMs,
      standId,
      visitorId,
    ]
  );

  const handleRecordingComplete = useCallback(
    async (result: RecordingCompleteResult) => {
      if (generationInFlightRef.current) return;

      const recMs = Math.max(400, (result.durationSec || 1) * 1000);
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

      // Single fast round trip (audio + live hint -> language detect + transcript + review)
      generationInFlightRef.current = true;
      setIsGenerating(true);
      setRecordingStatus('processing');
      setErrorMsg(null);

      try {
        const res = await VoiceReviewClientService.processAudioToReview({
          profile,
          language: effectiveLang,
          allowedLanguages,
          audioBlob: result.audioBlob,
          durationSec: result.durationSec,
          liveTranscript: liveClean,
          voiceAcoustics: result.acousticMetrics,
          variationSeed: 1,
          visitorId,
          standId,
          sessionId,
          isPreview,
        });

        const freshTranscript = (res.transcript || liveClean).trim();
        const mergedTranscript = basePrefix
          ? `${basePrefix} ${freshTranscript}`.replace(/\s+/g, ' ').trim()
          : freshTranscript;

        setIsAppendingSpeech(false);
        baseTranscriptBeforeAppendRef.current = '';
        setSpeechDurationMs(res.speechDurationMs || recMs);

        if (!mergedTranscript || mergedTranscript.length < 3) {
          setErrorMsg('We could not catch clear speech. Please tap to try again or type your review.');
          setShowManualEditorFallback(true);
          setRecordingStatus('ready');
          return;
        }

        setTranscript(mergedTranscript);
        const detectedLang =
          res.detectedLanguage && allowedLanguages.includes(res.detectedLanguage)
            ? res.detectedLanguage
            : detectLiveSpokenLanguage(mergedTranscript, allowedLanguages, effectiveLang);

        if (!isPreview) {
          onAnalyticsEvent?.({
            eventType: 'form_start',
            sentiment: 'voice_transcribed',
            language: detectedLang,
            selectedHighlights: [
              'voice-review',
              'voice-transcribed',
              `voice-stt-ms:${res.speechDurationMs || recMs}`,
            ],
          });
        }

        // If user appended via "Speak More", regenerate from combined transcript
        if (basePrefix) {
          generationInFlightRef.current = false;
          await runReviewGeneration({
            targetTranscript: mergedTranscript,
            nextSeed: variationSeed + 1,
            targetLang: detectedLang,
            autoDetect: true,
            sttDurationMs: res.speechDurationMs || recMs,
            acoustics: result.acousticMetrics,
            emotionLabel: res.emotionLabel || result.liveEmotion?.label,
            generationToken,
          });
          return;
        }

        const draft = (res.review || '').trim();
        if (!draft) {
          throw new Error(res.errorMessage || 'Could not craft your review.');
        }

        applyGeneratedResult({
          review: draft,
          resolvedLang: detectedLang,
          sentiment: res.sentiment || 'positive',
          starRating: res.starRating || 5,
          emotionLabel: res.emotionLabel || result.liveEmotion?.label,
          generationToken,
          speakThankYou: true,
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'We could not catch clear speech. Please try again or type your review.';
        setErrorMsg(msg);
        setShowManualEditorFallback(true);
        setRecordingStatus('ready');
      } finally {
        setIsGenerating(false);
        generationInFlightRef.current = false;
      }
    },
    [
      allowedLanguages,
      applyGeneratedResult,
      effectiveLang,
      isAppendingSpeech,
      isPreview,
      onAnalyticsEvent,
      profile,
      runReviewGeneration,
      sessionId,
      standId,
      variationSeed,
      visitorId,
    ]
  );

  const handleManualFallbackGenerate = () => {
    void runReviewGeneration({
      targetTranscript: transcript,
      nextSeed: variationSeed + 1,
      autoDetect: true,
      generationToken: `manual_${Date.now()}`,
    });
  };

  const handleRegenerateWording = () => {
    const nextSeed = variationSeed + 1;
    setVariationSeed(nextSeed);
    void runReviewGeneration({
      targetTranscript: transcript || generatedReview,
      nextSeed,
      targetLang: reviewLanguage,
      autoDetect: false,
      generationToken: `regen_${Date.now()}`,
      speakThankYou: false,
    });
  };

  const handleSwitchReviewLanguage = async (nextLang: ReviewLanguage) => {
    if (nextLang === reviewLanguage || isTranslating || isGenerating) return;
    stopVoiceResponse();
    setIsAssistantSpeaking(false);

    const cached = reviewCacheByLangRef.current[nextLang];
    if (cached) {
      setGeneratedReview(cached);
      setReviewLanguage(nextLang);
      onLanguageChange?.(nextLang);
      return;
    }

    setIsTranslating(true);
    try {
      const translated = await VoiceReviewClientService.translateGeneratedReview({
        profile,
        reviewText: generatedReview,
        targetLanguage: nextLang,
        isPreview,
      });
      if (translated.trim()) {
        reviewCacheByLangRef.current = {
          ...reviewCacheByLangRef.current,
          [nextLang]: translated.trim(),
        };
        setGeneratedReview(translated.trim());
        setReviewLanguage(nextLang);
        onLanguageChange?.(nextLang);
      }
    } finally {
      setIsTranslating(false);
    }
  };

  const handleRecordAgain = () => {
    stopVoiceResponse();
    setIsAssistantSpeaking(false);
    reviewCacheByLangRef.current = {};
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
    setIsAssistantSpeaking(false);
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
      language: reviewLanguage,
      selectedHighlights: ['voice-review', `Rating: ${lastStarRating}★`],
      generatedReview: copiedText,
    });
  };

  const handleLanguagePick = (nextLang: ReviewLanguage) => {
    stopVoiceResponse();
    setIsAssistantGreetingPlaying(false);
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
      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
      className="w-full max-w-2xl mx-auto flex-1 flex flex-col items-center justify-center px-2 sm:px-4 py-4"
    >
      {/* Compact frosted language switcher shown only when idle before recording */}
      {recordingStatus === 'ready' &&
        !isBusyGenerating &&
        !generatedReview &&
        allowedLanguages.length > 1 && (
          <div
            className="mb-5 inline-flex flex-wrap items-center justify-center gap-1 p-1 rounded-full"
            style={{
              backgroundColor: activeTheme.subtleBg,
              border: `1px solid ${activeTheme.subtleBorder}`,
            }}
          >
            <span
              className="inline-flex items-center pl-2 pr-0.5"
              style={{ color: activeTheme.accentText }}
            >
              <Globe2 className="w-3.5 h-3.5" />
            </span>
            {LANGUAGE_PILLS.filter((l) => allowedLanguages.includes(l.id)).map((l) => {
              const active = l.id === effectiveLang;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => handleLanguagePick(l.id)}
                  className="px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer"
                  style={
                    active
                      ? {
                          backgroundColor: activeTheme.accentSoft,
                          border: `1px solid ${activeTheme.accentBorder}`,
                          color: activeTheme.text,
                        }
                      : {
                          border: '1px solid transparent',
                          color: activeTheme.textMuted,
                        }
                  }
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
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="w-full"
          >
            {activeStageKey === 'loader' ? (
              <ReviewGenerationLoader
                primaryColor={primaryColor}
                isDarkTemplate={activeTheme.isDark}
                theme={activeTheme}
                label="Crafting your review..."
              />
            ) : activeStageKey === 'preview' ? (
              <GeneratedReviewPreview
                reviewText={generatedReview}
                language={reviewLanguage}
                allowedLanguages={allowedLanguages}
                businessName={profile.name}
                googleReviewUrl={resolveConnectedGoogleReviewUrl(profile)}
                primaryColor={primaryColor}
                isDarkTemplate={activeTheme.isDark}
                theme={activeTheme}
                isPreview={isPreview}
                isRegenerating={isGenerating}
                isTranslating={isTranslating}
                isAssistantSpeaking={isAssistantSpeaking}
                spokenTranscript={transcript}
                onChangeReviewText={(nextText) => {
                  setGeneratedReview(nextText);
                  reviewCacheByLangRef.current = { [reviewLanguage]: nextText };
                }}
                onSwitchLanguage={(nextLang) => {
                  void handleSwitchReviewLanguage(nextLang);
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
                isDarkTemplate={activeTheme.isDark}
                theme={activeTheme}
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
                allowedLanguages={allowedLanguages}
                status={recordingStatus}
                primaryColor={primaryColor}
                isDarkTemplate={activeTheme.isDark}
                theme={activeTheme}
                centerTitle="Tell us about your experience"
                liveTranscript={liveSpeakingText}
                isAssistantGreetingPlaying={isAssistantGreetingPlaying}
                autoStartTrigger={autoStartTrigger}
                autoStopOnSilence
                onStatusChange={setRecordingStatus}
                onLiveTranscriptChange={(live) => setLiveSpeakingText(live)}
                onInterruptGreeting={() => {
                  stopVoiceResponse();
                  finishGreetingAndStartMic(false);
                }}
                onRecordingComplete={handleRecordingComplete}
                onRecordingStarted={() => {
                  stopVoiceResponse();
                  setIsAssistantGreetingPlaying(false);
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

