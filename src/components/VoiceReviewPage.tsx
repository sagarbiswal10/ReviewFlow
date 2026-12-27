import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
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
import { BusinessLogo } from './BusinessLogo';
import {
  AudioRecorder,
  type RecordingCompleteResult,
  type RecordingLifecycleStatus,
} from './voice/AudioRecorder';
import { TranscriptEditor } from './voice/TranscriptEditor';
import { ReviewGenerationLoader } from './voice/ReviewGenerationLoader';
import { GeneratedReviewPreview } from './voice/GeneratedReviewPreview';
import {
  buildVoicePreparingConfirmation,
  buildVoiceThankYouResponse,
  buildVoiceWelcomeGreeting,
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
  visitorId?: string;
  standId?: string;
  sessionId?: string;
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
 * Orchestrates natural female greeting, real-time adaptive VAD capture,
 * automatic STT transcription, single-call Gemini generation, and instant Google review handoff.
 */
export function VoiceReviewPage({
  profile,
  language,
  onLanguageChange,
  isPreview = false,
  showBusinessHeader = false,
  greetOnMount = true,
  visitorId,
  standId,
  sessionId,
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
  const [assistantMessage, setAssistantMessage] = useState('');
  const [isAssistantSpeaking, setIsAssistantSpeaking] = useState(false);
  const [isAppendingSpeech, setIsAppendingSpeech] = useState(false);
  const [autoStartTrigger, setAutoStartTrigger] = useState(0);

  const hasLoggedSessionStartRef = useRef(false);
  const hasPlayedWelcomeRef = useRef(false);
  const generationInFlightRef = useRef(false);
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

  // Play natural warm female greeting once on arrival ("Thank you for visiting <businessName>...")
  useEffect(() => {
    if (isPreview || !greetOnMount || hasPlayedWelcomeRef.current) return;
    hasPlayedWelcomeRef.current = true;
    const greeting = buildVoiceWelcomeGreeting(effectiveLang, profile.name);
    void speakVoiceResponse(greeting, effectiveLang, {
      businessId: profile.businessId,
      businessName: profile.name,
      visitorId,
      onStart: () => setIsAssistantSpeaking(true),
      onEnd: () => setIsAssistantSpeaking(false),
      onError: () => setIsAssistantSpeaking(false),
    });

    return () => {
      stopVoiceResponse();
    };
  }, [effectiveLang, greetOnMount, isPreview, profile.businessId, profile.name, visitorId]);

  // Stop any voice playback cleanly on unmount
  useEffect(() => {
    return () => {
      stopVoiceResponse();
    };
  }, []);

  const speakThankYouReply = useCallback(() => {
    const reply = buildVoiceThankYouResponse(effectiveLang, profile.name);
    setAssistantMessage(reply);
    void speakVoiceResponse(reply, effectiveLang, {
      businessId: profile.businessId,
      businessName: profile.name,
      visitorId,
      onStart: () => setIsAssistantSpeaking(true),
      onEnd: () => setIsAssistantSpeaking(false),
      onError: () => setIsAssistantSpeaking(false),
    });
  }, [effectiveLang, profile.businessId, profile.name, visitorId]);

  const runReviewGeneration = useCallback(
    async (params: {
      targetTranscript: string;
      nextSeed: number;
      sttDurationMs?: number;
      acoustics?: ClientVoiceAcousticMetrics;
      emotionLabel?: string;
      shouldSpeakReply?: boolean;
    }) => {
      if (generationInFlightRef.current) return;
      const cleanTarget = params.targetTranscript.trim();
      if (cleanTarget.length < 3) {
        setErrorMsg('Please share a few words about your visit so we can craft your review.');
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
          throw new Error(res.errorMessage || 'Could not generate review from what was heard.');
        }

        setGeneratedReview(draft);
        setLastSentiment(res.sentiment || 'positive');
        setLastStarRating(res.starRating || 5);
        setShowManualEditorFallback(false);
        setRecordingStatus('ready');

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

        if (params.shouldSpeakReply !== false) {
          speakThankYouReply();
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Unable to prepare your review right now. You can review your words and retry.';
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
      profile,
      sessionId,
      speakThankYouReply,
      speechDurationMs,
      standId,
      visitorId,
    ]
  );

  const handleRecordingComplete = useCallback(
    async (result: RecordingCompleteResult) => {
      if (generationInFlightRef.current) return;

      const recMs = Math.max(500, (result.durationSec || 1) * 1000);
      setLastAcoustics(result.acousticMetrics);

      if (!isPreview) {
        onAnalyticsEvent?.({
          eventType: 'form_start',
          sentiment: 'voice_recorded',
          language: effectiveLang,
          selectedHighlights: ['voice-review', 'voice-recorded', `voice-rec-ms:${recMs}`],
        });
      }

      // Speak brief, warm female confirmation right after customer stops speaking
      const confirmMsg = buildVoicePreparingConfirmation(effectiveLang);
      void speakVoiceResponse(confirmMsg, effectiveLang, {
        businessId: profile.businessId,
        businessName: profile.name,
        visitorId,
        onStart: () => setIsAssistantSpeaking(true),
        onEnd: () => setIsAssistantSpeaking(false),
        onError: () => setIsAssistantSpeaking(false),
      });

      const liveClean = (result.liveTranscript || '').trim();
      const basePrefix = isAppendingSpeech ? baseTranscriptBeforeAppendRef.current.trim() : '';

      // If browser SpeechRecognition captured rich text cleanly and audioBlob is tiny/missing, use live text directly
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
        setErrorMsg(
          'We could not catch clear speech. Please tap Try Voice Again or type a quick note.'
        );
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
        shouldSpeakReply: true,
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
      shouldSpeakReply: true,
    });
  };

  const handleRegenerateWording = () => {
    const nextSeed = variationSeed + 1;
    setVariationSeed(nextSeed);
    void runReviewGeneration({
      targetTranscript: transcript || generatedReview,
      nextSeed,
      shouldSpeakReply: false,
    });
  };

  const handleRecordAgain = () => {
    stopVoiceResponse();
    setGeneratedReview('');
    setTranscript('');
    setLiveSpeakingText('');
    setErrorMsg(null);
    setAssistantMessage('');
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
      selectedHighlights: [
        'voice-review',
        `Rating: ${lastStarRating}★`,
      ],
      generatedReview: copiedText,
    });
  };

  const handleLanguagePick = (nextLang: ReviewLanguage) => {
    stopVoiceResponse();
    onLanguageChange?.(nextLang);
  };

  const isBusyGenerating = isGenerating || recordingStatus === 'processing';

  return (
    <motion.div
      aria-label="Share Your Experience"
      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
      className="w-full max-w-2xl mx-auto px-4 pt-3 pb-10 sm:pt-5 flex flex-col items-center"
    >
      {/* Standalone business pill (renders once cleanly when top bar is suppressed) */}
      {showBusinessHeader && (
        <div className="rf-glass-pill inline-flex items-center gap-3 px-3.5 py-2 rounded-2xl mb-4">
          <BusinessLogo
            src={profile.logoDataUrl}
            name={profile.name}
            primaryColor={primaryColor}
            sizeClass="w-8 h-8"
          />
          <div className="text-left min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-white truncate max-w-[215px] sm:max-w-[300px]">
              {profile.name}
            </p>
            {(profile.category || profile.locality || profile.city) && (
              <p className="text-[11px] text-slate-300/75 truncate max-w-[215px] sm:max-w-[300px]">
                {[profile.category, profile.locality || profile.city].filter(Boolean).join(' • ')}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Compact Frosted Language Bar (hidden while actively generating/recording for clean focus) */}
      {recordingStatus === 'ready' && !isBusyGenerating && allowedLanguages.length > 1 && (
        <div className="mb-5 inline-flex flex-wrap items-center justify-center gap-1.5 p-1 rounded-full rf-glass-pill">
          <span className="inline-flex items-center pl-2.5 pr-0.5 text-sky-300/80">
            <Globe2 className="w-3.5 h-3.5" />
          </span>
          {LANGUAGE_PILLS.filter((l) => allowedLanguages.includes(l.id)).map((l) => {
            const active = l.id === effectiveLang;
            return (
              <button
                key={l.id}
                type="button"
                onClick={() => handleLanguagePick(l.id)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-all duration-200 ${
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

      {/* Active Voice Screen */}
      <div className="w-full">
        {isBusyGenerating ? (
          <ReviewGenerationLoader
            primaryColor={primaryColor}
            isDarkTemplate={true}
            label="Preparing your review..."
          />
        ) : generatedReview ? (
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
            assistantMessage={assistantMessage}
            isAssistantSpeaking={isAssistantSpeaking}
            onChangeReviewText={setGeneratedReview}
            onUpdateSpokenTranscript={(corrected) => {
              setTranscript(corrected);
              const nextSeed = variationSeed + 1;
              setVariationSeed(nextSeed);
              void runReviewGeneration({
                targetTranscript: corrected,
                nextSeed,
                shouldSpeakReply: true,
              });
            }}
            onRegenerateWording={handleRegenerateWording}
            onRecordAgain={handleRecordAgain}
            onInterruptAndSpeakMore={handleInterruptAndSpeakMore}
            onCopiedAndContinue={handleCopiedAndContinue}
          />
        ) : showManualEditorFallback && recordingStatus !== 'listening' ? (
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
            centerTitle={
              isAppendingSpeech ? 'Tell me more...' : 'Tell us about your experience'
            }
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
      </div>
    </motion.div>
  );
}
