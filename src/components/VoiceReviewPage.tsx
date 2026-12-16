import { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, MapPin, Mic } from 'lucide-react';
import type {
  FormTemplateId,
  PackageTier,
  PublicProfile,
  ReviewLanguage,
} from '../types';
import { getAllowedLanguagesForTier, sanitizePackageTier } from '../utils/domainHelpers';
import {
  VoiceReviewClientService,
  type ClientVoiceAcousticMetrics,
  type LiveVoiceEmotionIndicator,
} from '../services/voiceReviewService';
import { BusinessLogo } from './BusinessLogo';
import { AudioRecorder, type RecordingLifecycleStatus } from './voice/AudioRecorder';
import { TranscriptEditor } from './voice/TranscriptEditor';
import { ReviewGenerationLoader } from './voice/ReviewGenerationLoader';
import { GeneratedReviewPreview } from './voice/GeneratedReviewPreview';

export interface VoiceAnalyticsEventPayload {
  eventType: 'form_start' | 'generate' | 'copy_redirect';
  sentiment: string;
  language: ReviewLanguage;
  selectedHighlights: string[];
}

export interface VoiceReviewPageProps {
  profile: PublicProfile;
  language: ReviewLanguage;
  onLanguageChange?: (lang: ReviewLanguage) => void;
  activeTemplate?: FormTemplateId;
  isDarkTemplate?: boolean;
  isPreview?: boolean;
  showBusinessHeader?: boolean;
  visitorId?: string;
  standId?: string;
  sessionId?: string;
  onAnalyticsEvent?: (payload: VoiceAnalyticsEventPayload) => void;
}

const LANGUAGE_PILLS: Array<{ id: ReviewLanguage; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिंदी' },
  { id: 'mr', label: 'मराठी' },
  { id: 'hinglish', label: 'Hinglish' },
];

export function VoiceReviewPage({
  profile,
  language,
  onLanguageChange,
  activeTemplate = 'classic_cards',
  isDarkTemplate = false,
  isPreview = false,
  showBusinessHeader = true,
  visitorId,
  standId,
  sessionId,
  onAnalyticsEvent,
}: VoiceReviewPageProps) {
  const packageTier: PackageTier = sanitizePackageTier(profile.packageTier);
  const allowedLanguages = useMemo(
    () => getAllowedLanguagesForTier(packageTier),
    [packageTier],
  );
  const effectiveLang: ReviewLanguage = allowedLanguages.includes(language)
    ? language
    : 'en';

  const [recordingStatus, setRecordingStatus] = useState<RecordingLifecycleStatus>('ready');
  const [transcript, setTranscript] = useState('');
  const [showManualEditorFallback, setShowManualEditorFallback] = useState(false);
  const [speechDurationMs, setSpeechDurationMs] = useState(0);
  const [recordingDurationMs, setRecordingDurationMs] = useState(0);
  const [lastAcoustics, setLastAcoustics] = useState<ClientVoiceAcousticMetrics | undefined>(undefined);
  const [liveEmotionLabel, setLiveEmotionLabel] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [generatedReview, setGeneratedReview] = useState('');
  const [detectedEmotionLabel, setDetectedEmotionLabel] = useState<string>('');
  const [lastSentiment, setLastSentiment] = useState<'positive' | 'neutral' | 'mixed' | 'negative'>('positive');
  const [lastStarRating, setLastStarRating] = useState<number>(5);
  const [lastMentionedItems, setLastMentionedItems] = useState<string[]>([]);
  const [variationSeed, setVariationSeed] = useState(1);

  const loggedSessionRef = useRef(false);
  const primaryColor = profile.branding?.primaryColor || '#0F766E';
  const locationText = [profile.locality, profile.city].filter(Boolean).join(', ') || profile.address || '';

  useEffect(() => {
    if (loggedSessionRef.current || isPreview) return;
    loggedSessionRef.current = true;
    onAnalyticsEvent?.({
      eventType: 'form_start',
      sentiment: 'voice_session',
      language: effectiveLang,
      selectedHighlights: ['voice-review', 'voice-session'],
    });
  }, [effectiveLang, isPreview, onAnalyticsEvent]);

  const runReviewGeneration = async (params: {
    targetTranscript: string;
    nextSeed: number;
    sttDurationMs?: number;
    recDurationMs?: number;
    acoustics?: ClientVoiceAcousticMetrics;
  }) => {
    setErrorMsg(null);
    setIsGenerating(true);
    try {
      const res = await VoiceReviewClientService.generateReviewFromTranscript({
        profile,
        language: effectiveLang,
        transcript: params.targetTranscript,
        speechDurationMs: params.sttDurationMs ?? speechDurationMs,
        voiceAcoustics: params.acoustics ?? lastAcoustics,
        variationSeed: params.nextSeed,
        visitorId,
        standId,
        sessionId,
        isPreview,
      });

      if (!res.ok) {
        setErrorMsg(res.errorMessage || 'Please share a bit more detail about your visit.');
        setShowManualEditorFallback(true);
        return;
      }

      setGeneratedReview(res.review);
      setDetectedEmotionLabel(res.emotionLabel || liveEmotionLabel);
      setLastSentiment(res.sentiment);
      setLastStarRating(res.starRating);
      setLastMentionedItems(res.mentionedItems);
      setShowManualEditorFallback(false);

      if (!isPreview) {
        const activeRecMs = params.recDurationMs ?? recordingDurationMs;
        onAnalyticsEvent?.({
          eventType: 'generate',
          sentiment: res.sentiment,
          language: effectiveLang,
          selectedHighlights: [
            'voice-review',
            `Rating: ${res.starRating}★`,
            `voice-gen-ms:${res.generationDurationMs}`,
            ...(res.emotion ? [`voice-emotion:${res.emotion}`] : []),
            ...(activeRecMs > 0 ? [`voice-rec-ms:${activeRecMs}`] : []),
            ...(res.aiFailed ? ['voice-ai-fallback'] : []),
            ...res.mentionedItems,
          ].slice(0, 15),
        });
      }
    } finally {
      setIsGenerating(false);
    }
  };

  /**
   * Zero-Click Voice Pipeline:
   * As soon as the customer finishes speaking (via automatic 2.3s natural pause or mic tap),
   * immediately resolve speech + vocal emotion and compose the review automatically —
   * NO extra "Confirm & Generate Review" click needed.
   */
  const handleRecordingComplete = async (result: {
    liveTranscript: string;
    audioBlob: Blob | null;
    durationSec: number;
    hadAudioSignal: boolean;
    acoustics: ClientVoiceAcousticMetrics;
    liveEmotion: LiveVoiceEmotionIndicator;
  }) => {
    setErrorMsg(null);
    const recMs = Math.max(1000, Math.round(result.durationSec * 1000));
    setRecordingDurationMs(recMs);
    setLastAcoustics(result.acoustics);
    setLiveEmotionLabel(result.liveEmotion.label);

    if (!isPreview) {
      onAnalyticsEvent?.({
        eventType: 'form_start',
        sentiment: 'voice_recorded',
        language: effectiveLang,
        selectedHighlights: ['voice-review', 'voice-recorded', `voice-rec-ms:${recMs}`],
      });
    }

    const liveTrimmed = result.liveTranscript.trim();
    if (liveTrimmed) {
      setTranscript(liveTrimmed);
      setSpeechDurationMs(0);
      setRecordingStatus('transcription_ready');
      if (!isPreview) {
        onAnalyticsEvent?.({
          eventType: 'form_start',
          sentiment: 'voice_transcribed',
          language: effectiveLang,
          selectedHighlights: ['voice-review', 'voice-transcribed'],
        });
      }
      // Immediately generate the review without making the user click Generate!
      setVariationSeed(1);
      await runReviewGeneration({
        targetTranscript: liveTrimmed,
        nextSeed: 1,
        sttDurationMs: 0,
        recDurationMs: recMs,
        acoustics: result.acoustics,
      });
      return;
    }

    if (!result.hadAudioSignal && !result.audioBlob) {
      setRecordingStatus('ready');
      setErrorMsg('No speech was detected. Tap the microphone and speak clearly, or type a quick note below.');
      setShowManualEditorFallback(true);
      return;
    }

    if (result.audioBlob && !isPreview) {
      setRecordingStatus('processing');
      const sttRes = await VoiceReviewClientService.transcribeAudio({
        profile,
        language: effectiveLang,
        audioBlob: result.audioBlob,
        durationSec: result.durationSec,
        visitorId,
        standId,
        sessionId,
      });
      setSpeechDurationMs(sttRes.speechDurationMs);

      if (sttRes.ok && sttRes.transcript) {
        setTranscript(sttRes.transcript);
        setRecordingStatus('transcription_ready');
        onAnalyticsEvent?.({
          eventType: 'form_start',
          sentiment: 'voice_transcribed',
          language: effectiveLang,
          selectedHighlights: ['voice-review', 'voice-transcribed', `voice-stt-ms:${sttRes.speechDurationMs}`],
        });
        // Immediately generate the review hands-free!
        setVariationSeed(1);
        await runReviewGeneration({
          targetTranscript: sttRes.transcript,
          nextSeed: 1,
          sttDurationMs: sttRes.speechDurationMs,
          recDurationMs: recMs,
          acoustics: result.acoustics,
        });
        return;
      }

      setRecordingStatus('ready');
      setErrorMsg(
        sttRes.errorMessage ||
          'No clear speech detected in the recording. Please speak again or type your experience below.',
      );
      setShowManualEditorFallback(true);
      return;
    }

    setRecordingStatus('ready');
    setShowManualEditorFallback(true);
    setErrorMsg('Microphone speech was empty — tap the mic to try again or type your experience below.');
  };

  const handleManualFallbackGenerate = () => {
    setVariationSeed(1);
    void runReviewGeneration({
      targetTranscript: transcript,
      nextSeed: 1,
    });
  };

  const handleRegenerateWording = () => {
    const nextSeed = variationSeed + 1;
    setVariationSeed(nextSeed);
    void runReviewGeneration({
      targetTranscript: transcript,
      nextSeed,
    });
  };

  const handleRecordAgain = () => {
    setGeneratedReview('');
    setDetectedEmotionLabel('');
    setTranscript('');
    setShowManualEditorFallback(false);
    setRecordingStatus('ready');
    setErrorMsg(null);
    setSpeechDurationMs(0);
    setRecordingDurationMs(0);
  };

  const handleCopiedAndContinue = () => {
    if (isPreview) return;
    onAnalyticsEvent?.({
      eventType: 'copy_redirect',
      sentiment: lastSentiment,
      language: effectiveLang,
      selectedHighlights: [
        'voice-review',
        `Rating: ${lastStarRating}★`,
        ...lastMentionedItems,
      ].slice(0, 15),
    });
  };

  const isBrutal = activeTemplate === 'neo_brutal_3d';
  const cardSurface = isBrutal
    ? 'rounded-2xl bg-white border-2 border-slate-900 shadow-[6px_6px_0px_#0F172A] p-5 sm:p-7 text-slate-950'
    : isDarkTemplate
      ? 'rounded-2xl bg-[#131C31] border border-slate-800 p-5 sm:p-7 text-slate-100'
      : 'rounded-2xl bg-white border border-slate-200 shadow-xs p-5 sm:p-7 text-slate-900';

  return (
    <div className="space-y-4">
      <div className={cardSurface}>
        {/* Step 1: Business Landing Header */}
        {showBusinessHeader && (
          <div className="flex items-start justify-between gap-3 pb-4 mb-4 border-b border-slate-200/70">
            <div className="flex items-center gap-3 min-w-0">
              <BusinessLogo
                src={profile.logoDataUrl}
                name={profile.name}
                primaryColor={primaryColor}
                sizeClass="w-11 h-11"
              />
              <div className="min-w-0">
                <p className={`text-base font-bold truncate ${isDarkTemplate ? 'text-white' : 'text-slate-900'}`}>
                  {profile.name}
                </p>
                <div className={`flex flex-wrap items-center gap-2 text-xs mt-0.5 ${isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}`}>
                  <span>{profile.subcategoryName || profile.category}</span>
                  {locationText && (
                    <span className="inline-flex items-center gap-1 truncate">
                      <MapPin className="w-3 h-3 shrink-0" />
                      {locationText}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-white shrink-0"
              style={{ backgroundColor: primaryColor }}
            >
              <Mic className="w-3 h-3" />
              <span>Voice Review</span>
            </span>
          </div>
        )}

        {/* Heading + Language Selector */}
        <div className="space-y-4">
          <div>
            <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight">
              Share Your Experience
            </h1>
            <p className={`text-sm sm:text-base mt-1 ${isDarkTemplate ? 'text-slate-300' : 'text-slate-600'}`}>
              Just speak naturally and pause — we&apos;ll sense your emotion and create your review automatically.
            </p>
          </div>

          {allowedLanguages.length > 1 && onLanguageChange && (
            <div className="space-y-2">
              <div className={`flex items-center gap-1.5 text-xs font-semibold ${isDarkTemplate ? 'text-slate-300' : 'text-slate-600'}`}>
                <Globe className="w-3.5 h-3.5" style={{ color: primaryColor }} />
                <span>Review Language</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {LANGUAGE_PILLS.filter((l) => allowedLanguages.includes(l.id)).map((l) => {
                  const active = effectiveLang === l.id;
                  return (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => onLanguageChange(l.id)}
                      style={
                        active
                          ? {
                              borderColor: primaryColor,
                              backgroundColor: isDarkTemplate ? `${primaryColor}30` : `${primaryColor}14`,
                            }
                          : undefined
                      }
                      className={`px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                        active
                          ? isDarkTemplate
                            ? 'text-white'
                            : 'text-slate-900'
                          : isDarkTemplate
                            ? 'border-slate-700 bg-[#0F172A] text-slate-300'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {l.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Main Stage */}
        <div className="mt-6">
          {isGenerating ? (
            <ReviewGenerationLoader
              primaryColor={primaryColor}
              isDarkTemplate={isDarkTemplate}
              label={
                liveEmotionLabel
                  ? `Crafting your review with ${liveEmotionLabel.toLowerCase()}...`
                  : 'Turning your spoken words and emotion into a natural review...'
              }
            />
          ) : generatedReview ? (
            <GeneratedReviewPreview
              reviewText={generatedReview}
              language={effectiveLang}
              businessName={profile.name}
              googleReviewUrl={profile.googleReviewUrl}
              primaryColor={primaryColor}
              isDarkTemplate={isDarkTemplate}
              isPreview={isPreview}
              isRegenerating={isGenerating}
              emotionLabel={detectedEmotionLabel}
              spokenTranscript={transcript}
              onChangeReviewText={setGeneratedReview}
              onUpdateSpokenTranscript={(corrected) => {
                setTranscript(corrected);
                setVariationSeed(1);
                void runReviewGeneration({
                  targetTranscript: corrected,
                  nextSeed: 1,
                });
              }}
              onRegenerateWording={handleRegenerateWording}
              onRecordAgain={handleRecordAgain}
              onCopiedAndContinue={handleCopiedAndContinue}
            />
          ) : (
            <div className="space-y-5">
              <div className="space-y-1">
                <h2 className={`text-base sm:text-lg font-bold ${isDarkTemplate ? 'text-white' : 'text-slate-900'}`}>
                  Tell us about your experience
                </h2>
                <p className={`text-xs sm:text-sm leading-relaxed ${isDarkTemplate ? 'text-slate-300' : 'text-slate-600'}`}>
                  Tap the mic, speak naturally about what you tried, liked or disliked, and pause when finished — your review appears automatically.
                </p>
              </div>

              <AudioRecorder
                language={effectiveLang}
                status={recordingStatus}
                primaryColor={primaryColor}
                isDarkTemplate={isDarkTemplate}
                autoStopOnSilence
                onStatusChange={setRecordingStatus}
                onLiveTranscriptChange={(live) => setTranscript(live)}
                onLiveEmotionChange={(emo) => setLiveEmotionLabel(emo.label)}
                onRecordingComplete={handleRecordingComplete}
                onRecordingStarted={() => {
                  setErrorMsg(null);
                  setShowManualEditorFallback(false);
                }}
                onResetTranscript={() => {
                  setTranscript('');
                  setErrorMsg(null);
                }}
                onSwitchToManualType={() => setShowManualEditorFallback(true)}
              />

              {/* Live floating caption while speaking — zero clicks required */}
              {recordingStatus === 'listening' && transcript.trim() && (
                <div
                  aria-live="polite"
                  className={`rounded-2xl border px-4 py-3 text-sm leading-relaxed ${
                    isDarkTemplate
                      ? 'border-slate-700 bg-[#0B1221] text-slate-100'
                      : 'border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  <span className="text-[11px] font-semibold uppercase tracking-wide opacity-60 block mb-1">
                    Live Speech
                  </span>
                  <span>&ldquo;{transcript}&rdquo;</span>
                </div>
              )}

              {/* Manual editor only appears as fallback if mic denied, speech too short, or user clicked Type Instead */}
              {showManualEditorFallback && recordingStatus !== 'listening' && (
                <TranscriptEditor
                  transcript={transcript}
                  language={effectiveLang}
                  primaryColor={primaryColor}
                  isDarkTemplate={isDarkTemplate}
                  isBusy={recordingStatus === 'processing'}
                  errorMsg={errorMsg}
                  onChangeTranscript={(val) => {
                    setTranscript(val);
                    setErrorMsg(null);
                  }}
                  onConfirmAndGenerate={handleManualFallbackGenerate}
                  onRecordAgain={handleRecordAgain}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
