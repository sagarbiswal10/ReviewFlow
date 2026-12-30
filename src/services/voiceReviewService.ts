import type {
  PackageTier,
  PublicProfile,
  ReviewLanguage,
} from '../types';
import { apiFetch, formatApiError } from '../utils/apiClient';
import { sanitizePackageTier } from '../utils/domainHelpers';

import {
  inferLiveSpokenEmotion,
  type ClientVoiceAcousticMetrics,
  type LiveVoiceEmotionIndicator,
  type SpokenEmotionKey,
} from '../utils/voiceEmotionPure';

export {
  inferLiveSpokenEmotion,
  type ClientVoiceAcousticMetrics,
  type LiveVoiceEmotionIndicator,
  type SpokenEmotionKey,
};

export interface VoiceTranscriptionResponse {
  ok: boolean;
  transcript: string;
  vocalEmotion?: SpokenEmotionKey;
  speechDurationMs: number;
  errorMessage?: string;
  noSpeechDetected?: boolean;
}

export interface VoiceReviewGenerationResponse {
  ok: boolean;
  review: string;
  transcript?: string;
  detectedLanguage?: ReviewLanguage;
  sentiment: 'positive' | 'neutral' | 'mixed' | 'negative';
  starRating: number;
  emotion?: SpokenEmotionKey;
  emotionLabel?: string;
  seoBudget?: number;
  mentionedItems: string[];
  matchedKeywords: string[];
  source: 'ai-voice' | 'template-fallback';
  generationDurationMs: number;
  speechDurationMs: number;
  totalDurationMs: number;
  aiFailed: boolean;
  insufficientDetails?: boolean;
  errorMessage?: string;
}

interface CachedClientContextPayload {
  businessId: string;
  businessName: string;
  category: string;
  subcategoryName?: string;
  customBusinessType?: string;
  secondaryActivities?: string[];
  businessDescription?: string;
  address?: string;
  locality?: string;
  city?: string;
  productsOffered: string[];
  servicesOffered: string[];
  seoKeywords: string[];
  googleReviewUrl: string;
  fingerprint: string;
}

const clientContextCache = new Map<string, CachedClientContextPayload>();

export function buildCachedBusinessContextPayload(
  profile: PublicProfile,
  language: ReviewLanguage,
): CachedClientContextPayload {
  const seoKeywords =
    profile.seoKeywordsByLanguage?.[language]?.length
      ? profile.seoKeywordsByLanguage[language]!
      : profile.seoKeywords || [];

  const payloadWithoutSig = {
    businessId: profile.businessId || '',
    businessName: profile.name || '',
    category: profile.category || 'Other Businesses',
    subcategoryName: profile.customBusinessType || profile.subcategoryName || '',
    customBusinessType: profile.customBusinessType || '',
    secondaryActivities: (profile.secondaryActivities || []).slice(0, 12),
    businessDescription: (profile.businessDescription || '').slice(0, 400),
    address: profile.address || '',
    locality: profile.locality || '',
    city: profile.city || '',
    productsOffered: (profile.productsOffered || []).slice(0, 15),
    servicesOffered: (profile.servicesOffered || []).slice(0, 15),
    seoKeywords: seoKeywords.slice(0, 15),
    googleReviewUrl: profile.googleReviewUrl || '',
  };

  const fingerprint = `${payloadWithoutSig.businessId}|${language}|${payloadWithoutSig.businessName}|${payloadWithoutSig.customBusinessType}|${payloadWithoutSig.secondaryActivities.join(',')}|${payloadWithoutSig.locality}|${payloadWithoutSig.productsOffered.join(',')}|${payloadWithoutSig.servicesOffered.join(',')}|${payloadWithoutSig.seoKeywords.join(',')}`;
  const cacheKey = `${payloadWithoutSig.businessId}:${language}`;
  const existing = clientContextCache.get(cacheKey);
  if (existing && existing.fingerprint === fingerprint) {
    return existing;
  }

  const fresh: CachedClientContextPayload = {
    ...payloadWithoutSig,
    fingerprint,
  };
  clientContextCache.set(cacheKey, fresh);
  return fresh;
}

export function getSpeechRecognitionLocale(language: ReviewLanguage): string {
  if (language === 'hi') return 'hi-IN';
  if (language === 'mr') return 'mr-IN';
  return 'en-IN';
}

export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to encode recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

export const VoiceReviewClientService = {
  async transcribeAudio(params: {
    profile: PublicProfile;
    language: ReviewLanguage;
    audioBlob: Blob;
    durationSec: number;
    visitorId?: string;
    standId?: string;
    sessionId?: string;
  }): Promise<VoiceTranscriptionResponse> {
    const startedAt = Date.now();
    try {
      const base64Audio = await blobToBase64(params.audioBlob);
      const ctx = buildCachedBusinessContextPayload(params.profile, params.language);
      const packageTier: PackageTier = sanitizePackageTier(params.profile.packageTier);

      const res = await apiFetch('/api/generate-review', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'voice_transcribe',
          ...ctx,
          packageTier,
          language: params.language,
          visitorId: params.visitorId,
          standId: params.standId,
          sessionId: params.sessionId,
          voiceAudioBase64: base64Audio,
          voiceAudioMimeType: params.audioBlob.type || 'audio/webm',
          voiceDurationSec: params.durationSec,
          responses: [],
          style: 'short',
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        transcript?: unknown;
        vocalEmotion?: unknown;
        speechDurationMs?: unknown;
        error?: unknown;
        noSpeechDetected?: unknown;
      };

      if (!res.ok) {
        return {
          ok: false,
          transcript: '',
          speechDurationMs: Number(data.speechDurationMs) || Date.now() - startedAt,
          noSpeechDetected: Boolean(data.noSpeechDetected),
          errorMessage:
            typeof data.error === 'string' && data.error.trim()
              ? data.error.trim()
              : await formatApiError(res, 'Could not convert speech to text. Please try again or type your notes.'),
        };
      }

      const transcript = typeof data.transcript === 'string' ? data.transcript.trim() : '';
      const vocalEmotion =
        typeof data.vocalEmotion === 'string' ? (data.vocalEmotion as SpokenEmotionKey) : undefined;
      return {
        ok: Boolean(transcript),
        transcript,
        ...(vocalEmotion ? { vocalEmotion } : {}),
        speechDurationMs: Number(data.speechDurationMs) || Date.now() - startedAt,
        noSpeechDetected: !transcript,
        ...(transcript
          ? {}
          : { errorMessage: 'No clear speech was detected. Please record again or type a quick note.' }),
      };
    } catch {
      return {
        ok: false,
        transcript: '',
        speechDurationMs: Date.now() - startedAt,
        errorMessage: 'Network issue while processing voice. You can record again or type your experience below.',
      };
    }
  },

  async processAudioToReview(params: {
    profile: PublicProfile;
    language: ReviewLanguage;
    allowedLanguages?: ReviewLanguage[];
    audioBlob: Blob | null;
    durationSec: number;
    liveTranscript?: string;
    voiceAcoustics?: ClientVoiceAcousticMetrics;
    variationSeed?: number;
    visitorId?: string;
    standId?: string;
    sessionId?: string;
    isPreview?: boolean;
  }): Promise<VoiceReviewGenerationResponse> {
    const cleanHint = (params.liveTranscript || '').trim();
    const recMs = Math.max(400, (params.durationSec || 1) * 1000);
    const allowedLangs =
      params.allowedLanguages && params.allowedLanguages.length > 0
        ? params.allowedLanguages
        : ([params.language] as ReviewLanguage[]);

    if (params.isPreview || !params.profile.businessId) {
      return VoiceReviewClientService.generateReviewFromTranscript({
        profile: params.profile,
        language: params.language,
        allowedLanguages: allowedLangs,
        autoDetectLanguage: true,
        transcript: cleanHint,
        speechDurationMs: recMs,
        voiceAcoustics: params.voiceAcoustics,
        variationSeed: params.variationSeed,
        isPreview: params.isPreview,
      });
    }

    const reqStart = Date.now();
    try {
      const base64Audio =
        params.audioBlob && params.audioBlob.size > 0
          ? await blobToBase64(params.audioBlob)
          : '';
      const ctx = buildCachedBusinessContextPayload(params.profile, params.language);
      const packageTier: PackageTier = sanitizePackageTier(params.profile.packageTier);

      const res = await apiFetch('/api/generate-review', {
        method: 'POST',
        body: JSON.stringify({
          mode: base64Audio ? 'voice_audio_to_review' : 'voice_review',
          ...ctx,
          packageTier,
          language: params.language,
          allowedLanguages: allowedLangs,
          autoDetectLanguage: true,
          voiceTranscript: cleanHint,
          ...(base64Audio
            ? {
                voiceAudioBase64: base64Audio,
                voiceAudioMimeType: params.audioBlob?.type || 'audio/webm',
                voiceDurationSec: params.durationSec,
              }
            : {}),
          speechDurationMs: recMs,
          ...(params.voiceAcoustics ? { voiceAcoustics: params.voiceAcoustics } : {}),
          variationSeed: params.variationSeed || 1,
          visitorId: params.visitorId,
          standId: params.standId,
          sessionId: params.sessionId,
          responses: [],
          style: 'short',
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        transcript?: unknown;
        review?: unknown;
        language?: unknown;
        detectedLanguage?: unknown;
        sentiment?: unknown;
        starRating?: unknown;
        emotion?: unknown;
        emotionLabel?: unknown;
        seoBudget?: unknown;
        mentionedItems?: unknown;
        matchedKeywords?: unknown;
        source?: unknown;
        generationDurationMs?: unknown;
        speechDurationMs?: unknown;
        totalDurationMs?: unknown;
        aiFailed?: unknown;
        insufficientDetails?: unknown;
        noSpeechDetected?: unknown;
        error?: unknown;
      };

      const detectedLang =
        data.detectedLanguage === 'en' ||
        data.detectedLanguage === 'hi' ||
        data.detectedLanguage === 'mr' ||
        data.detectedLanguage === 'hinglish'
          ? data.detectedLanguage
          : data.language === 'en' ||
              data.language === 'hi' ||
              data.language === 'mr' ||
              data.language === 'hinglish'
            ? data.language
            : params.language;

      const resolvedTranscript =
        typeof data.transcript === 'string' && data.transcript.trim()
          ? data.transcript.trim()
          : cleanHint;

      if (!res.ok) {
        if (res.status === 422 && (data.insufficientDetails || data.noSpeechDetected)) {
          return {
            ok: false,
            review: '',
            transcript: resolvedTranscript,
            detectedLanguage: detectedLang,
            sentiment: 'neutral',
            starRating: 3,
            mentionedItems: [],
            matchedKeywords: [],
            source: 'template-fallback',
            generationDurationMs: Date.now() - reqStart,
            speechDurationMs: recMs,
            totalDurationMs: Date.now() - reqStart,
            aiFailed: false,
            insufficientDetails: true,
            errorMessage:
              typeof data.error === 'string' && data.error.trim()
                ? data.error.trim()
                : 'We could not catch clear speech. Please try again or type your review.',
          };
        }
        return VoiceReviewClientService.generateReviewFromTranscript({
          profile: params.profile,
          language: detectedLang,
          allowedLanguages: allowedLangs,
          autoDetectLanguage: true,
          transcript: resolvedTranscript,
          speechDurationMs: recMs,
          voiceAcoustics: params.voiceAcoustics,
          variationSeed: params.variationSeed,
          isPreview: true,
        });
      }

      const reviewText = typeof data.review === 'string' ? data.review.trim() : '';
      if (!reviewText) {
        return VoiceReviewClientService.generateReviewFromTranscript({
          profile: params.profile,
          language: detectedLang,
          allowedLanguages: allowedLangs,
          autoDetectLanguage: true,
          transcript: resolvedTranscript,
          speechDurationMs: recMs,
          voiceAcoustics: params.voiceAcoustics,
          variationSeed: params.variationSeed,
          isPreview: true,
        });
      }

      const sentiment =
        data.sentiment === 'mixed' || data.sentiment === 'negative' || data.sentiment === 'neutral'
          ? data.sentiment
          : 'positive';

      return {
        ok: true,
        review: reviewText,
        transcript: resolvedTranscript,
        detectedLanguage: detectedLang,
        sentiment,
        starRating: typeof data.starRating === 'number' ? data.starRating : 5,
        emotion: typeof data.emotion === 'string' ? (data.emotion as SpokenEmotionKey) : undefined,
        emotionLabel: typeof data.emotionLabel === 'string' ? data.emotionLabel : undefined,
        seoBudget: typeof data.seoBudget === 'number' ? data.seoBudget : undefined,
        mentionedItems: Array.isArray(data.mentionedItems)
          ? data.mentionedItems.filter((x): x is string => typeof x === 'string')
          : [],
        matchedKeywords: Array.isArray(data.matchedKeywords)
          ? data.matchedKeywords.filter((x): x is string => typeof x === 'string')
          : [],
        source: data.source === 'ai-voice' ? 'ai-voice' : 'template-fallback',
        generationDurationMs: Number(data.generationDurationMs) || Date.now() - reqStart,
        speechDurationMs: Number(data.speechDurationMs) || recMs,
        totalDurationMs: Number(data.totalDurationMs) || Date.now() - reqStart,
        aiFailed: Boolean(data.aiFailed),
      };
    } catch {
      return VoiceReviewClientService.generateReviewFromTranscript({
        profile: params.profile,
        language: params.language,
        allowedLanguages: allowedLangs,
        autoDetectLanguage: true,
        transcript: cleanHint,
        speechDurationMs: recMs,
        voiceAcoustics: params.voiceAcoustics,
        variationSeed: params.variationSeed,
        isPreview: true,
      });
    }
  },

  async translateGeneratedReview(params: {
    profile: PublicProfile;
    reviewText: string;
    targetLanguage: ReviewLanguage;
    isPreview?: boolean;
  }): Promise<string> {
    const clean = params.reviewText.trim();
    if (!clean) return clean;
    if (params.isPreview || !params.profile.businessId) {
      return clean;
    }
    try {
      const ctx = buildCachedBusinessContextPayload(params.profile, params.targetLanguage);
      const packageTier: PackageTier = sanitizePackageTier(params.profile.packageTier);
      const res = await apiFetch('/api/generate-review', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'translate_review',
          ...ctx,
          packageTier,
          language: params.targetLanguage,
          reviewTextToTranslate: clean,
          responses: [],
          style: 'short',
        }),
      });
      if (!res.ok) return clean;
      const data = (await res.json().catch(() => ({}))) as { review?: unknown };
      return typeof data.review === 'string' && data.review.trim()
        ? data.review.trim()
        : clean;
    } catch {
      return clean;
    }
  },

  async generateReviewFromTranscript(params: {
    profile: PublicProfile;
    language: ReviewLanguage;
    allowedLanguages?: ReviewLanguage[];
    autoDetectLanguage?: boolean;
    transcript: string;
    speechDurationMs: number;
    voiceAcoustics?: ClientVoiceAcousticMetrics;
    variationSeed?: number;
    visitorId?: string;
    standId?: string;
    sessionId?: string;
    isPreview?: boolean;
  }): Promise<VoiceReviewGenerationResponse> {
    const cleanTranscript = params.transcript.trim();
    const ctx = buildCachedBusinessContextPayload(params.profile, params.language);
    const packageTier: PackageTier = sanitizePackageTier(params.profile.packageTier);

    const buildLocalOfflineFallback = (): VoiceReviewGenerationResponse => {
      const base = cleanTranscript.replace(/\s+/g, ' ').trim();
      const liveEmotion = inferLiveSpokenEmotion({
        liveTranscript: base,
        energyLevel: params.voiceAcoustics?.energyLevel ?? 0,
        pitchVariance: params.voiceAcoustics?.pitchVariance ?? 0,
      });
      const capitalized = base.charAt(0).toUpperCase() + base.slice(1);
      const endP =
        /[.!?।]$/.test(capitalized)
          ? ''
          : params.language === 'hi'
            ? '।'
            : liveEmotion.key === 'excited_delighted'
              ? '!'
              : '.';
      const mentionsBiz = base.toLowerCase().includes(ctx.businessName.toLowerCase());
      const review = mentionsBiz
        ? `${capitalized}${endP}`
        : `Visited ${ctx.businessName}. ${capitalized}${endP}`;
      return {
        ok: Boolean(base && base.split(/\s+/).length >= 3),
        review,
        transcript: base,
        detectedLanguage: params.language,
        sentiment: liveEmotion.key === 'disappointed_frustrated' ? 'negative' : 'positive',
        starRating: liveEmotion.key === 'disappointed_frustrated' ? 2 : 5,
        emotion: liveEmotion.key,
        emotionLabel: liveEmotion.label,
        mentionedItems: [],
        matchedKeywords: [],
        source: 'template-fallback',
        generationDurationMs: 12,
        speechDurationMs: params.speechDurationMs,
        totalDurationMs: params.speechDurationMs + 12,
        aiFailed: true,
        ...(base.split(/\s+/).length < 3
          ? {
              insufficientDetails: true,
              errorMessage: 'Please add a few more words about what you tried or how your visit went.',
            }
          : {}),
      };
    };

    if (params.isPreview || !ctx.businessId) {
      return buildLocalOfflineFallback();
    }

    const reqStart = Date.now();
    try {
      const res = await apiFetch('/api/generate-review', {
        method: 'POST',
        body: JSON.stringify({
          mode: 'voice_review',
          ...ctx,
          packageTier,
          language: params.language,
          ...(params.allowedLanguages ? { allowedLanguages: params.allowedLanguages } : {}),
          ...(params.autoDetectLanguage ? { autoDetectLanguage: true } : {}),
          voiceTranscript: cleanTranscript,
          speechDurationMs: params.speechDurationMs,
          ...(params.voiceAcoustics ? { voiceAcoustics: params.voiceAcoustics } : {}),
          variationSeed: params.variationSeed || 1,
          visitorId: params.visitorId,
          standId: params.standId,
          sessionId: params.sessionId,
          responses: [],
          style: 'short',
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        review?: unknown;
        language?: unknown;
        detectedLanguage?: unknown;
        sentiment?: unknown;
        starRating?: unknown;
        emotion?: unknown;
        emotionLabel?: unknown;
        seoBudget?: unknown;
        mentionedItems?: unknown;
        matchedKeywords?: unknown;
        source?: unknown;
        generationDurationMs?: unknown;
        speechDurationMs?: unknown;
        totalDurationMs?: unknown;
        aiFailed?: unknown;
        insufficientDetails?: unknown;
        error?: unknown;
      };

      if (!res.ok) {
        if (res.status === 422 && data.insufficientDetails) {
          return {
            ok: false,
            review: '',
            sentiment: 'neutral',
            starRating: 3,
            mentionedItems: [],
            matchedKeywords: [],
            source: 'template-fallback',
            generationDurationMs: Date.now() - reqStart,
            speechDurationMs: params.speechDurationMs,
            totalDurationMs: params.speechDurationMs + (Date.now() - reqStart),
            aiFailed: false,
            insufficientDetails: true,
            errorMessage:
              typeof data.error === 'string' && data.error.trim()
                ? data.error.trim()
                : 'Please share a bit more detail about your visit.',
          };
        }
        return {
          ...buildLocalOfflineFallback(),
          errorMessage:
            res.status === 429 && typeof data.error === 'string' ? data.error : undefined,
        };
      }

      const reviewText = typeof data.review === 'string' ? data.review.trim() : '';
      if (!reviewText) {
        return buildLocalOfflineFallback();
      }

      const detectedLang =
        data.detectedLanguage === 'en' ||
        data.detectedLanguage === 'hi' ||
        data.detectedLanguage === 'mr' ||
        data.detectedLanguage === 'hinglish'
          ? data.detectedLanguage
          : data.language === 'en' ||
              data.language === 'hi' ||
              data.language === 'mr' ||
              data.language === 'hinglish'
            ? data.language
            : params.language;

      const sentiment =
        data.sentiment === 'mixed' || data.sentiment === 'negative' || data.sentiment === 'neutral'
          ? data.sentiment
          : 'positive';

      return {
        ok: true,
        review: reviewText,
        transcript: cleanTranscript,
        detectedLanguage: detectedLang,
        sentiment,
        starRating: typeof data.starRating === 'number' ? data.starRating : 5,
        emotion: typeof data.emotion === 'string' ? (data.emotion as SpokenEmotionKey) : undefined,
        emotionLabel: typeof data.emotionLabel === 'string' ? data.emotionLabel : undefined,
        seoBudget: typeof data.seoBudget === 'number' ? data.seoBudget : undefined,
        mentionedItems: Array.isArray(data.mentionedItems)
          ? data.mentionedItems.filter((x): x is string => typeof x === 'string')
          : [],
        matchedKeywords: Array.isArray(data.matchedKeywords)
          ? data.matchedKeywords.filter((x): x is string => typeof x === 'string')
          : [],
        source: data.source === 'ai-voice' ? 'ai-voice' : 'template-fallback',
        generationDurationMs: Number(data.generationDurationMs) || Date.now() - reqStart,
        speechDurationMs: Number(data.speechDurationMs) || params.speechDurationMs,
        totalDurationMs: Number(data.totalDurationMs) || params.speechDurationMs + (Date.now() - reqStart),
        aiFailed: Boolean(data.aiFailed),
      };
    } catch {
      return buildLocalOfflineFallback();
    }
  },
};
