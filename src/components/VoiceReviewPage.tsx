import { useEffect, useMemo, useRef, useState } from 'react';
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
import {
  buildVoiceThankYouResponse,
  speakVoiceResponse,
  stopVoiceResponse,
} from '../utils/voiceSpeechResponse';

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
  activeTemplate: _activeTemplate = 'classic_cards',
  isDarkTemplate: _isDarkTemplate = false,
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
  const [liveSpeakingText, setLiveSpeakingText] = useState('');
  const [showManualEditorFallback, setShowManualEditorFallback] = useState(false);
  const [speechDurationMs, setSpeechDurationMs] = useState(0);
  const [recordingDurationMs, setRecordingDurationMs] = useState(0);
  const [lastAcoustics, setLastAcoustics] = useState<ClientVoiceAcousticMetrics | undefined>(undefined);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [generatedReview, setGeneratedReview] = useState('');
  const [assistantMessage, setAssistantMessage] = useState('');
  const [isAssistantSpeaking, setIsAssistantSpeaking] = useState(false);
  const [isAppendingSpeech, setIsAppendingSpeech] = useState(false);
  const [autoStartTrigger, setAutoStartTrigger] = useState(0);

  const [lastSentiment, setLastSentiment] = useState<'positive' | 'neutral' | 'mixed' | 'negative'>('positive');
  const [lastStarRating, setLastStarRating] = useState<number>(5);
  const [lastMentionedItems, setLastMentionedItems] = useState<string[]>([]);
  const [variationSeed, setVariationSeed] = useState(1);

  const baseTranscriptRef = useRef('');
  const loggedSessionRef = useRef(false);
  const primaryColor = profile.branding?.primaryColor || '#0F766E';

  useEffect(() => {
    return () => {
      stopVoiceResponse();
    };
  }, []);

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

  const speakThankYouReply = (sentiment: 'positive' | 'neutral' | 'mixed' | 'negative') => {
    const reply = buildVoiceThankYouResponse({
      businessName: profile.name,
      sentiment,
      language: effectiveLang,
    });
    setAssistantMessage(reply);
    speakVoiceResponse({
      text: reply,
      language: effectiveLang,
      onStart: () => setIsAssistantSpeaking(true),
      onEnd: () => setIsAssistantSpeaking(false),
    });
  };

  const runReviewGeneration = async (params: {
    targetTranscript: string;
    nextSeed: number;
    sttDurationMs?: number;
    recDurationMs?: number;
    acoustics?: ClientVoiceAcousticMetrics;
    shouldSpeakReply?: boolean;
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
      setLastSentiment(res.sentiment);
      setLastStarRating(res.starRating);
      setLastMentionedItems(res.mentionedItems);
      setShowManualEditorFallback(false);

      if (params.shouldSpeakReply !== false) {
        speakThankYouReply(res.sentiment);
      }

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
    setLiveSpeakingText('');

    if (!isPreview) {
      onAnalyticsEvent?.({
        eventType: 'form_start',
        sentiment: 'voice_recorded',
        language: effectiveLang,
        selectedHighlights: ['voice-review', 'voice-recorded', `voice-rec-ms:${recMs}`],
      });
    }

    const previousBase = baseTranscriptRef.current.trim();
    const mergeTranscript = (incoming: string) => {
      const cleanIncoming = incoming.trim();
      if (!previousBase) return cleanIncoming;
      if (!cleanIncoming) return previousBase;
      return `${previousBase}. ${cleanIncoming}`.replace(/\s+/g, ' ').trim();
    };

    const liveTrimmed = result.liveTranscript.trim();
    if (liveTrimmed) {
      const combinedTranscript = mergeTranscript(liveTrimmed);
      baseTranscriptRef.current = '';
      setIsAppendingSpeech(false);
      setTranscript(combinedTranscript);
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
        targetTranscript: combinedTranscript,
        nextSeed: 1,
        sttDurationMs: 0,
        recDurationMs: recMs,
        acoustics: result.acoustics,
        shouldSpeakReply: true,
      });
      return;
    }

    if (!result.hadAudioSignal && !result.audioBlob) {
      baseTranscriptRef.current = '';
      setIsAppendingSpeech(false);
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
        const combinedTranscript = mergeTranscript(sttRes.transcript);
        baseTranscriptRef.current = '';
        setIsAppendingSpeech(false);
        setTranscript(combinedTranscript);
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
          targetTranscript: combinedTranscript,
          nextSeed: 1,
          sttDurationMs: sttRes.speechDurationMs,
          recDurationMs: recMs,
          acoustics: result.acoustics,
          shouldSpeakReply: true,
        });
        return;
      }

      baseTranscriptRef.current = '';
      setIsAppendingSpeech(false);
      setRecordingStatus('ready');
      setErrorMsg(
        sttRes.errorMessage ||
          'No clear speech detected in the recording. Please speak again or type your experience below.',
      );
      setShowManualEditorFallback(true);
      return;
    }

    baseTranscriptRef.current = '';
    setIsAppendingSpeech(false);
    setRecordingStatus('ready');
    setShowManualEditorFallback(true);
    setErrorMsg('Microphone speech was empty — tap the mic to try again or type your experience below.');
  };

  const handleManualFallbackGenerate = () => {
    stopVoiceResponse();
    setVariationSeed(1);
    void runReviewGeneration({
      targetTranscript: transcript,
      nextSeed: 1,
      shouldSpeakReply: true,
    });
  };

  const handleRegenerateWording = () => {
    stopVoiceResponse();
    const nextSeed = variationSeed + 1;
    setVariationSeed(nextSeed);
    void runReviewGeneration({
      targetTranscript: transcript,
      nextSeed,
      shouldSpeakReply: false,
    });
  };

  const handleRecordAgain = () => {
    stopVoiceResponse();
    baseTranscriptRef.current = '';
    setIsAssistantSpeaking(false);
    setIsAppendingSpeech(false);
    setAssistantMessage('');
    setGeneratedReview('');
    setTranscript('');
    setLiveSpeakingText('');
    setShowManualEditorFallback(false);
    setRecordingStatus('ready');
    setErrorMsg(null);
    setSpeechDurationMs(0);
    setRecordingDurationMs(0);
  };

  const handleInterruptAndSpeakMore = () => {
    stopVoiceResponse();
    setIsAssistantSpeaking(false);
    baseTranscriptRef.current = transcript.trim();
    setIsAppendingSpeech(Boolean(baseTranscriptRef.current));
    setGeneratedReview('');
    setAssistantMessage('');
    setLiveSpeakingText('');
    setShowManualEditorFallback(false);
    setRecordingStatus('ready');
    setErrorMsg(null);
    setAutoStartTrigger((n) => n + 1);
  };

  const handleCopiedAndContinue = () => {
    stopVoiceResponse();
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

  return (
    <div className="flex-1 flex flex-col">
      <div
        aria-label="Tell us about your experience"
        className="rf-voice-stage flex-1 flex flex-col justify-between text-[#111114]"
      >
        {/* Minimal Business Identity (only when standalone) */}
        {showBusinessHeader && (
          <div className="flex items-center justify-center gap-2.5 pb-3 border-b border-black/[0.06]">
            <BusinessLogo
              src={profile.logoDataUrl}
              name={profile.name}
              primaryColor={primaryColor}
              sizeClass="w-8 h-8"
            />
            <p className="text-sm font-semibold text-[#111114] truncate">{profile.name}</p>
          </div>
        )}

        {/* Minimal Floating Frosted Language Pills */}
        {allowedLanguages.length > 1 && onLanguageChange && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 pb-2">
            {LANGUAGE_PILLS.filter((l) => allowedLanguages.includes(l.id)).map((l) => {
              const active = effectiveLang === l.id;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => {
                    stopVoiceResponse();
                    onLanguageChange(l.id);
                  }}
                  className={`px-3.5 py-1.5 rounded-full border text-xs font-medium cursor-pointer transition-all backdrop-blur-md ${
                    active
                      ? 'bg-white/95 text-[#111114] border-[#FF3D8B]/45 shadow-[0_6px_18px_-6px_rgba(255,61,139,0.35)]'
                      : 'bg-white/45 border-white/80 text-[#111114]/60 hover:text-[#111114] hover:bg-white/75'
                  }`}
                >
                  {l.label}
                </button>
              );
            })}
          </div>
        )}

        {/* Main Fluid Stage */}
        <div className="flex-1 flex flex-col">
          {isGenerating ? (
            <ReviewGenerationLoader
              primaryColor={primaryColor}
              isDarkTemplate={false}
              label="Crafting review..."
            />
          ) : generatedReview ? (
            <GeneratedReviewPreview
              reviewText={generatedReview}
              language={effectiveLang}
              businessName={profile.name}
              googleReviewUrl={profile.googleReviewUrl}
              primaryColor={primaryColor}
              isDarkTemplate={false}
              isPreview={isPreview}
              isRegenerating={isGenerating}
              spokenTranscript={transcript}
              assistantMessage={assistantMessage}
              isAssistantSpeaking={isAssistantSpeaking}
              onChangeReviewText={setGeneratedReview}
              onUpdateSpokenTranscript={(corrected) => {
                setTranscript(corrected);
                setVariationSeed(1);
                void runReviewGeneration({
                  targetTranscript: corrected,
                  nextSeed: 1,
                  shouldSpeakReply: true,
                });
              }}
              onRegenerateWording={handleRegenerateWording}
              onRecordAgain={handleRecordAgain}
              onInterruptAndSpeakMore={handleInterruptAndSpeakMore}
              onCopiedAndContinue={handleCopiedAndContinue}
            />
          ) : showManualEditorFallback && recordingStatus !== 'listening' ? (
            <div className="flex-1 flex flex-col justify-center space-y-5 py-4">
              <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight text-[#111114] text-center">
                Share Your Experience
              </h1>
              <TranscriptEditor
                transcript={transcript}
                language={effectiveLang}
                primaryColor={primaryColor}
                isDarkTemplate={false}
                isBusy={recordingStatus === 'processing'}
                errorMsg={errorMsg}
                onChangeTranscript={(val) => {
                  setTranscript(val);
                  setErrorMsg(null);
                }}
                onConfirmAndGenerate={handleManualFallbackGenerate}
                onRecordAgain={handleRecordAgain}
              />
            </div>
          ) : (
            <AudioRecorder
              language={effectiveLang}
              status={recordingStatus}
              primaryColor={primaryColor}
              isDarkTemplate={false}
              centerTitle={isAppendingSpeech ? 'Tell me more...' : 'Share Your Experience'}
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
              onSwitchToManualType={() => {
                stopVoiceResponse();
                setShowManualEditorFallback(true);
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
