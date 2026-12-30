import crypto from 'node:crypto';
import type { ReviewLanguage } from '../../src/types.js';
import {
  SHORTLISTED_CATEGORY_CURRICULUM,
  detectTeacherCategory,
  enforceShopNameOverCity,
} from './categoryReviewTeacher.js';

export type SpokenEmotionType =
  | 'excited_delighted'
  | 'warm_grateful'
  | 'calm_satisfied'
  | 'mixed_honest'
  | 'disappointed_frustrated'
  | 'neutral_factual';

export interface VoiceAcousticMetrics {
  /** Average vocal energy / loudness (0–100) from Web Audio AnalyserNode */
  energyLevel?: number;
  /** Peak vocal amplitude (0–100) */
  peakEnergy?: number;
  /** Energy variance / dynamic expressiveness (0–100) */
  pitchVariance?: number;
  /** Words per minute spoken by the customer */
  speakingPaceWpm?: number;
}

export interface DetectedVoiceEmotion {
  primary: SpokenEmotionType;
  label: string;
  intensity: 'subtle' | 'moderate' | 'strong';
  toneDirective: string;
  emojiHint?: string;
}

export interface VoiceBusinessContextInput {
  businessId?: string;
  businessName: string;
  category: string;
  subcategoryName?: string;
  customBusinessType?: string;
  secondaryActivities?: string[];
  businessDescription?: string;
  address?: string;
  locality?: string;
  city?: string;
  productsOffered?: string[];
  servicesOffered?: string[];
  seoKeywords?: string[];
  googleReviewUrl?: string;
  language?: ReviewLanguage;
}

export interface CachedBusinessContext {
  businessId: string;
  businessName: string;
  category: string;
  subcategoryName: string;
  customBusinessType: string;
  secondaryActivities: string[];
  businessDescription: string;
  locationLabel: string;
  locality: string;
  city: string;
  catalogueItems: string[];
  seoKeywords: string[];
  googleReviewUrl: string;
  fingerprint: string;
}

const BUSINESS_CONTEXT_CACHE_TTL_MS = 5 * 60 * 1000;
const businessContextCache = new Map<
  string,
  { context: CachedBusinessContext; expiresAt: number }
>();

/**
 * Per-business voice SEO cadence counter: [1, 0, 1, 0, 2, 0]
 * Ensures at least half of generated voice reviews contain ZERO SEO keywords so a
 * business's Google profile never looks keyword-stuffed, while the remaining reviews
 * weave 1 (or occasionally 2) natural contextual keywords.
 */
const VOICE_SEO_DENSITY_CADENCE = [1, 0, 1, 0, 2, 0] as const;
const voiceSeoCadenceMap = new Map<string, number>();

function cleanToken(val: unknown, maxLen = 120): string {
  if (typeof val !== 'string') return '';
  return val.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function cleanStringList(raw: unknown, maxItems = 25, maxLen = 80): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    const clean = cleanToken(item, maxLen);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out;
}

export const BusinessContextService = {
  resolveAndCache(input: VoiceBusinessContextInput): {
    context: CachedBusinessContext;
    cacheHit: boolean;
  } {
    const businessId = cleanToken(input.businessId, 128) || 'default';
    const businessName = cleanToken(input.businessName, 120) || 'this business';
    const category = cleanToken(input.category, 80) || 'Other Businesses';
    const customBusinessType = cleanToken(input.customBusinessType, 120);
    const subcategoryName = customBusinessType || cleanToken(input.subcategoryName, 100);
    const secondaryActivities = cleanStringList(input.secondaryActivities, 12, 80);
    const businessDescription = cleanToken(input.businessDescription, 400);
    const locality = cleanToken(input.locality, 100);
    const city = cleanToken(input.city, 100);
    const address = cleanToken(input.address, 220);

    const locationParts = [locality, city].filter(Boolean);
    const locationLabel =
      locationParts.length > 0
        ? Array.from(new Set(locationParts.map((p) => p.trim()))).join(', ')
        : address;

    const catalogueItems = cleanStringList(
      [...(input.productsOffered || []), ...(input.servicesOffered || [])],
      30,
      70,
    );
    const seoKeywords = cleanStringList(input.seoKeywords, 20, 90);
    const googleReviewUrl = cleanToken(input.googleReviewUrl, 500);

    const fingerprint = crypto
      .createHash('sha1')
      .update(
        JSON.stringify({
          businessId,
          businessName,
          category,
          subcategoryName,
          customBusinessType,
          secondaryActivities,
          locationLabel,
          catalogueItems,
          seoKeywords,
        }),
      )
      .digest('hex')
      .slice(0, 16);

    const now = Date.now();
    const cached = businessContextCache.get(businessId);
    if (
      cached &&
      cached.expiresAt > now &&
      cached.context.fingerprint === fingerprint
    ) {
      return { context: cached.context, cacheHit: true };
    }

    const context: CachedBusinessContext = {
      businessId,
      businessName,
      category,
      subcategoryName,
      customBusinessType,
      secondaryActivities,
      businessDescription,
      locationLabel,
      locality,
      city,
      catalogueItems,
      seoKeywords,
      googleReviewUrl,
      fingerprint,
    };
    businessContextCache.set(businessId, {
      context,
      expiresAt: now + BUSINESS_CONTEXT_CACHE_TTL_MS,
    });
    return { context, cacheHit: false };
  },

  invalidate(businessId: string): void {
    const key = cleanToken(businessId, 128);
    if (key) businessContextCache.delete(key);
  },

  clearForTest(): void {
    businessContextCache.clear();
    voiceSeoCadenceMap.clear();
  },
};

const HYPE_PREFIX_RE = /^(?:best|top[- ]?rated|top|#1|number\s+one|no\.?\s*1|most\s+popular|finest|famous)\s+/i;
const HYPE_ANY_RE = /\b(best|#1|number\s+one|no\.?\s*1|top[- ]?rated|world[- ]?class|most\s+popular|unmatched)\b/i;

export function sanitizeSeoPhraseForAuthenticity(rawKeyword: string): string {
  let clean = cleanToken(rawKeyword, 90);
  if (!clean) return '';
  // Strip hype prefixes ("Best shawarma in Kamothe" -> "shawarma in Kamothe")
  clean = clean.replace(HYPE_PREFIX_RE, '').trim();
  if (!clean || HYPE_ANY_RE.test(clean)) return '';
  if (clean.length < 4) return '';
  return clean;
}

const STOP_WORDS = new Set([
  'in', 'at', 'on', 'for', 'the', 'a', 'an', 'of', 'and', 'to', 'with', 'near', 'good', 'nice',
]);

function tokenizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

export const SEOKeywordMatcher = {
  /**
   * Advances per-business SEO cadence `[1, 0, 1, 0, 2, 0]` so NOT every voice review
   * contains SEO keywords. Negative or mixed reviews automatically force `0` SEO keywords.
   */
  nextVoiceSeoKeywordBudget(
    businessId: string,
    sentiment: 'positive' | 'neutral' | 'mixed' | 'negative',
  ): number {
    if (sentiment === 'negative' || sentiment === 'mixed') {
      return 0;
    }
    const key = cleanToken(businessId, 128) || 'default';
    const prev = voiceSeoCadenceMap.get(key);
    const idx = prev === undefined ? 0 : prev + 1;
    voiceSeoCadenceMap.set(key, idx);
    if (voiceSeoCadenceMap.size > 1500) {
      const oldest = voiceSeoCadenceMap.keys().next().value;
      if (oldest !== undefined) voiceSeoCadenceMap.delete(oldest);
    }
    return VOICE_SEO_DENSITY_CADENCE[idx % VOICE_SEO_DENSITY_CADENCE.length];
  },

  resetCadenceForTest(): void {
    voiceSeoCadenceMap.clear();
  },

  /**
   * Matches business SEO keywords strictly against what the customer actually spoke about,
   * returning up to `maxResults` natural local search suggestions without promotional hype.
   * When `maxResults === 0`, returns `[]` so the review remains completely SEO-free.
   */
  matchRelevantKeywords(params: {
    transcript: string;
    context: CachedBusinessContext;
    maxResults?: number;
  }): string[] {
    if (params.maxResults === 0) return [];
    const maxResults = Math.max(1, Math.min(3, params.maxResults ?? 2));
    const transcriptLower = params.transcript.toLowerCase();
    const transcriptTokens = new Set(tokenizeWords(params.transcript));
    const localityLower = params.context.locality.toLowerCase();
    const cityLower = params.context.city.toLowerCase();
    const catTokens = new Set(tokenizeWords(`${params.context.category} ${params.context.subcategoryName}`));

    const scored: Array<{ phrase: string; score: number }> = [];
    const seen = new Set<string>();

    for (const rawKw of params.context.seoKeywords) {
      const safePhrase = sanitizeSeoPhraseForAuthenticity(rawKw);
      if (!safePhrase) continue;
      const key = safePhrase.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const kwTokens = tokenizeWords(safePhrase);
      let score = 0;

      // Strong boost when the customer explicitly mentioned a token inside this SEO phrase (e.g., paneer shawarma)
      for (const tok of kwTokens) {
        if (transcriptTokens.has(tok)) {
          score += 4;
        } else if (catTokens.has(tok)) {
          score += 1;
        }
      }

      // Bonus if the SEO keyword matches mentioned locality/city or provides local context for an already positive experience
      if (
        (localityLower && key.includes(localityLower)) ||
        (cityLower && key.includes(cityLower))
      ) {
        score += transcriptLower.includes(localityLower) || transcriptLower.includes(cityLower) ? 3 : 1;
      }

      if (score >= 2) {
        scored.push({ phrase: safePhrase, score });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, maxResults).map((s) => s.phrase);
  },
};

const EXCITED_CUE_RE =
  /!|\b(loved|love|super|awesome|amazing|fantastic|delicious|mouthwatering|wow|sooo|really+|very\s+happy|thrilled|ekdam\s+mast|bahut\s+badhiya|bhot\s+mast|mazaa\s+aa\s+gaya|maza\s+aaya|khatarnak|jabardस्त|zabardast|bhari|खूप\s+आवडलं|मजा\s+आली|जबरदस्त|बहुत\s+मज़ा)\b/i;
const GRATEFUL_CUE_RE =
  /\b(thank|thanks|grateful|appreciate|kind|patient|caring|helped\s+me|explained\s+calmly|polite|humble|sweet|supportive|dhanyawad|shukriya|madad|विनम्र|मदत|धन्यवाद|शुक्रिया)\b/i;
const FRUSTRATED_CUE_RE =
  /\b(worst|terrible|horrible|angry|frustrated|rude|pathetic|waste|disappointed|never\s+again|so\s+slow|very\s+bad|bekar|ghatiya|bakwas|dimag\s+kharab|नाराज़|निराश|बेकार|खराब|वाईट)\b/i;

export const EmotionDetectionService = {
  /**
   * Combines real-time vocal acoustics (energy, peak amplitude, pitch variance, speaking pace)
   * with spoken lexical cues across EN / HI / MR / Hinglish to detect the customer's authentic
   * emotional state while speaking.
   */
  detectEmotion(params: {
    transcript: string;
    sentiment: 'positive' | 'neutral' | 'mixed' | 'negative';
    acoustics?: VoiceAcousticMetrics;
    category?: string;
  }): DetectedVoiceEmotion {
    const text = cleanToken(params.transcript, 2400);
    const energy = Math.max(0, Math.min(100, Number(params.acoustics?.energyLevel ?? 0)));
    const variance = Math.max(0, Math.min(100, Number(params.acoustics?.pitchVariance ?? 0)));
    const pace = Math.max(0, Number(params.acoustics?.speakingPaceWpm ?? 0));
    const isHighVocalEnergy = energy >= 52 || variance >= 38 || pace >= 145;
    const isFood = /food|restaurant|cafe|café|bakery|shawarma|pizza|burger|sweet|dhaba/i.test(
      params.category || '',
    );

    if (params.sentiment === 'negative') {
      const strongFrustration = FRUSTRATED_CUE_RE.test(text) || isHighVocalEnergy;
      return {
        primary: 'disappointed_frustrated',
        label: strongFrustration ? 'Frustrated & Disappointed' : 'Disappointed',
        intensity: strongFrustration ? 'strong' : 'moderate',
        toneDirective: strongFrustration
          ? 'Customer sounded genuinely frustrated and let down. Reflect their honest disappointment clearly and directly without sugarcoating or softening complaints. ZERO emojis.'
          : 'Customer sounded mildly disappointed. Keep the wording candid, grounded, and honest about what fell short. ZERO emojis.',
      };
    }

    if (params.sentiment === 'mixed') {
      return {
        primary: 'mixed_honest',
        label: 'Balanced & Honest',
        intensity: 'moderate',
        toneDirective:
          'Customer sounded balanced and candid — appreciating what went well while pointing out what lagged. Use a natural conversational contrast ("though", "par", "हालांकि") so both sides feel genuine. ZERO emojis.',
      };
    }

    if (params.sentiment === 'positive') {
      if (EXCITED_CUE_RE.test(text) || isHighVocalEnergy) {
        return {
          primary: 'excited_delighted',
          label: 'Excited & Happy',
          intensity: 'strong',
          toneDirective:
            'Customer spoke with upbeat, happy energy and genuine delight! Let warm, lively human emotion come through naturally (like someone genuinely smiling after a great experience, without sounding like a corporate ad).',
          emojiHint: isFood ? '😋' : '😊',
        };
      }
      if (GRATEFUL_CUE_RE.test(text)) {
        return {
          primary: 'warm_grateful',
          label: 'Warm & Appreciative',
          intensity: 'moderate',
          toneDirective:
            'Customer spoke with warm appreciation and gratitude toward the people/service. Give the review a heartfelt, appreciative human warmth.',
          emojiHint: '🙌',
        };
      }
      return {
        primary: 'calm_satisfied',
        label: 'Calm & Satisfied',
        intensity: 'subtle',
        toneDirective:
          'Customer sounded relaxed, pleased, and quietly satisfied. Write with easygoing, grounded warmth — pleasant and real, not over-the-top.',
      };
    }

    return {
      primary: 'neutral_factual',
      label: 'Calm & Matter-of-Fact',
      intensity: 'subtle',
      toneDirective:
        'Customer spoke in a straightforward, matter-of-fact tone. Keep the review simple, natural, and factual without adding extra emotion. ZERO emojis.',
    };
  },
};

export interface ExperienceAnalysisResult {
  sufficient: boolean;
  insufficientReason?: string;
  sentiment: 'positive' | 'neutral' | 'mixed' | 'negative';
  starRating: 2 | 3 | 4 | 5;
  mentionedItems: string[];
  aspectsDetected: string[];
  mentionsRevisit: boolean;
  emotion: DetectedVoiceEmotion;
}

const POSITIVE_CUE_RE =
  /\b(good|great|nice|loved|love|enjoyed|tasty|delicious|fresh|polite|helpful|friendly|clean|hygienic|reasonable|worth|decent|accha|acha|badhiya|badiya|mast|sahi|pasand|khush|best|smooth|fast|quick)\b|अच्छा|बढ़िया|पसंद|ताज़ा|स्वादिष्ट|छान|मस्त|योग्य|विनम्र/i;
const NEGATIVE_CUE_RE =
  /\b(bad|poor|slow|rude|unhelpful|dirty|cold|stale|overpriced|expensive|costly|disappointed|didn't\s+like|did\s+not\s+like|not\s+good|not\s+great|wait(?:ed)?\s+(?:long|too)|delayed|kharab|bekar|ganda|mehenga|mehnga|zyada\s+wait|thoda\s+slow|kam\s+laga|nahi\s+laga|nahi\s+aaya|average)\b|खराब|महंगा|धीमा|देरी|संतुष्ट\s+नहीं|निराश|वाट|महाग|समाधानी\s+नाही/i;
const REVISIT_CUE_RE =
  /\b(visit\s+again|come\s+back|again\s+soon|dobara|phir\s+aaunga|fir\s+aau|punha\s+yein)\b|दोबारा|पुन्हा/i;

export const ExperienceAnalysisService = {
  analyzeTranscript(params: {
    transcript: string;
    context: CachedBusinessContext;
    language: ReviewLanguage;
    acoustics?: VoiceAcousticMetrics;
  }): ExperienceAnalysisResult {
    const clean = cleanToken(params.transcript, 2400);
    const words = clean.split(/\s+/).filter(Boolean);
    const hasDevanagari = /[\u0900-\u097F]/.test(clean);

    if (clean.length < 12 || words.length < (hasDevanagari ? 2 : 3)) {
      const reason =
        params.language === 'hi'
          ? 'कृपया अपने अनुभव के बारे में थोड़ा और बताएं (जैसे क्या लिया, स्वाद/सेवा या स्टाफ कैसा लगा)।'
          : params.language === 'mr'
            ? 'कृपया तुमच्या अनुभवाबद्दल थोडे अधिक सांगा (उदा. काय घेतले, चव, सेवा किंवा स्टाफ कसा होता).'
            : params.language === 'hinglish'
              ? 'Please apne experience ke baare mein thoda aur batayein (jaise kya try kiya, taste, staff ya pricing kaisi lagi).'
              : 'Please share a bit more detail about what you tried or how the service, staff, or pricing felt.';
      return {
        sufficient: false,
        insufficientReason: reason,
        sentiment: 'neutral',
        starRating: 3,
        mentionedItems: [],
        aspectsDetected: [],
        mentionsRevisit: false,
        emotion: EmotionDetectionService.detectEmotion({
          transcript: clean,
          sentiment: 'neutral',
          acoustics: params.acoustics,
          category: params.context.category,
        }),
      };
    }

    const lower = clean.toLowerCase();
    const mentionedItems = params.context.catalogueItems.filter((item) => {
      const itemLower = item.toLowerCase();
      if (lower.includes(itemLower)) return true;
      const itemWords = tokenizeWords(item);
      if (itemWords.length >= 2) {
        const matched = itemWords.filter((w) => lower.includes(w));
        return matched.length === itemWords.length;
      }
      return false;
    });

    const aspectsDetected: string[] = [];
    if (/\b(taste|food|flavor|flavour|tasty|portion|quantity|fresh|swad|swaad)\b|स्वाद|चव|ताज़ा/i.test(lower)) {
      aspectsDetected.push('taste/quality');
    }
    if (/\b(staff|team|waiter|stylist|trainer|doctor|behaviour|behavior|polite|helpful|friendly|rude)\b|स्टाफ/i.test(lower)) {
      aspectsDetected.push('staff');
    }
    if (/\b(service|wait|waiting|slow|quick|fast|delivery|billing)\b|सेवा|सर्व्हिस/i.test(lower)) {
      aspectsDetected.push('service');
    }
    if (/\b(price|pricing|cost|rate|value|reasonable|expensive|cheap|mehenga)\b|दाम|कीमत|दर/i.test(lower)) {
      aspectsDetected.push('pricing');
    }
    if (/\b(clean|ambience|atmosphere|hygiene|hygienic|dirty|place|seating)\b|सफाई|स्वच्छ/i.test(lower)) {
      aspectsDetected.push('cleanliness/ambience');
    }

    const hasPos = POSITIVE_CUE_RE.test(clean);
    const hasNeg = NEGATIVE_CUE_RE.test(clean);
    let sentiment: ExperienceAnalysisResult['sentiment'] = 'positive';
    let starRating: 2 | 3 | 4 | 5 = 5;

    if (hasPos && hasNeg) {
      sentiment = 'mixed';
      starRating = 4;
    } else if (hasNeg && !hasPos) {
      sentiment = 'negative';
      starRating = 2;
    } else if (!hasPos && !hasNeg) {
      sentiment = 'neutral';
      starRating = 3;
    }

    const emotion = EmotionDetectionService.detectEmotion({
      transcript: clean,
      sentiment,
      acoustics: params.acoustics,
      category: params.context.category,
    });

    return {
      sufficient: true,
      sentiment,
      starRating,
      mentionedItems,
      aspectsDetected,
      mentionsRevisit: REVISIT_CUE_RE.test(lower),
      emotion,
    };
  },
};

export const ALLOWED_AUDIO_MIMES = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/m4a',
  'audio/x-m4a',
  'audio/ogg',
  'audio/wav',
  'audio/wave',
  'audio/mpeg',
  'audio/mp3',
  'audio/aac',
]);

export const MAX_AUDIO_BASE64_LENGTH = 760_000;
export const MAX_VOICE_DURATION_SEC = 60;

export const SpeechToTextService = {
  validateAudioInput(rawAudioBase64: unknown, rawMimeType: unknown, durationSec?: unknown): {
    ok: boolean;
    base64Data?: string;
    mimeType?: string;
    error?: string;
  } {
    if (typeof rawAudioBase64 !== 'string' || !rawAudioBase64.trim()) {
      return { ok: false, error: 'Audio recording payload is empty. Please record again.' };
    }

    let cleaned = rawAudioBase64.trim();
    let detectedMime = typeof rawMimeType === 'string' ? rawMimeType.split(';')[0].trim().toLowerCase() : '';

    const dataUrlMatch = cleaned.match(/^data:([^;]+);base64,(.+)$/i);
    if (dataUrlMatch) {
      if (!detectedMime) detectedMime = dataUrlMatch[1].trim().toLowerCase();
      cleaned = dataUrlMatch[2].trim();
    }

    if (!detectedMime || !ALLOWED_AUDIO_MIMES.has(detectedMime)) {
      return {
        ok: false,
        error: 'Unsupported audio format. Please record using your microphone again.',
      };
    }

    if (cleaned.length > MAX_AUDIO_BASE64_LENGTH) {
      return {
        ok: false,
        error: 'Recording is too large. Please keep your voice note under 60 seconds.',
      };
    }

    const parsedDuration = Number(durationSec);
    if (Number.isFinite(parsedDuration) && parsedDuration > MAX_VOICE_DURATION_SEC + 3) {
      return {
        ok: false,
        error: 'Voice recordings are limited to 60 seconds.',
      };
    }

    return { ok: true, base64Data: cleaned, mimeType: detectedMime };
  },

  buildTranscriptionInstruction(language: ReviewLanguage, context: CachedBusinessContext): string {
    const langDirective =
      language === 'hi'
        ? 'Transcribe accurately in Hindi (Devanagari script) keeping familiar English/menu words intact if spoken.'
        : language === 'mr'
          ? 'Transcribe accurately in Marathi (Devanagari script) keeping familiar English/menu words intact if spoken.'
          : language === 'hinglish'
            ? 'Transcribe in clean Hinglish (Romanized Hindi + English words using Roman letters ONLY, zero Devanagari).'
            : 'Transcribe in natural English (Roman script). If the speaker mixes a few Hindi/Marathi words, keep them understandable in Roman script.';

    const hints = [
      context.businessName,
      context.locality,
      ...context.catalogueItems.slice(0, 12),
    ]
      .filter(Boolean)
      .join(', ');

    return [
      'You are a fast, accurate speech-to-text and vocal emotion detector for Indian customer voice notes.',
      langDirective,
      hints ? `Context spelling hints (only use if actually heard): ${hints}.` : '',
      'Preserve exact meaning, positive/negative sentiment, emotional expressions, and spoken pauses as clean punctuation.',
      'Also classify the speaker\'s vocal emotion from their tone of voice into one of: "excited_delighted", "warm_grateful", "calm_satisfied", "mixed_honest", "disappointed_frustrated", or "neutral_factual".',
      'If no clear human speech is heard, return empty transcript "".',
      'Return ONLY valid JSON: {"transcript": string, "vocalEmotion": string}.',
    ]
      .filter(Boolean)
      .join('\n');
  },
};

export const CORE_VOICE_SYSTEM_PROMPT = `ROLE:
You are ReviewFlow's Customer Experience-to-Review Writing Engine — trained like a master teacher on real Indian Google reviews.
Your responsibility is to convert genuine customer experiences, provided through voice transcription and detected vocal emotion, into one cool, emotionally authentic, readable review that makes the customer proud to share it.

INPUT DATA:
- Customer's spoken transcription
- Detected vocal emotion & intensity while speaking
- Selected language
- Business name (primary anchor), category, and optional neighborhood
- Relevant business SEO keywords (ONLY when SEO budget > 0)

TASK:
1. Understand the customer's actual experience, spoken story arc, and feelings.
2. Mirror their genuine vocal emotion naturally in the writing (e.g., lively & warm when excited, heartfelt when grateful, calm & pleasant when quietly satisfied, candid & direct when disappointed).
3. Give clear preference to the Shop Name over any City Name — NEVER omit the shop name to forcefully insert a city name!
4. Identify products and services mentioned.
5. Preserve positive, negative, mixed, and neutral sentiment accurately.
6. Keep human phone-typing warmth natural (at most 1 subtle conversational pause "..." when fitting; NEVER stack exaggerated typos or 4-letter stretches).
7. Respect the SEO instruction strictly: if SEO Keywords are marked "OMIT / NONE FOR THIS REVIEW", do NOT insert local search keywords; if provided, weave at most 1–2 naturally anchored to the shop name.
8. Generate exactly one natural review in the selected language.

STRICT RULES:
- Never invent customer experiences, dishes, services, or staff details.
- Never change negative feedback into positive feedback or hide complaints.
- Never add revisit intentions unless explicitly mentioned.
- Never force standalone city names or SEO keywords; authenticity and human emotion always come first.
- Never add corporate advertising clichés ("best", "must visit", "#1", "hidden gem", "world-class", "highly experienced", "premium products", "dropped by").
- Never generate multiple options or alternatives.

Return ONLY valid JSON: {"review": string}.`;

const FORBIDDEN_PROMO_RE = /\b(best|top[- ]?rated|number\s+one|#1|hidden\s+gem|must\s+visit|absolutely\s+loved\s+everything)\b/i;

export const VoiceReviewGenerator = {
  buildSingleRequestPrompt(params: {
    transcript: string;
    language: ReviewLanguage;
    context: CachedBusinessContext;
    matchedKeywords: string[];
    seoBudget: number;
    analysis: ExperienceAnalysisResult;
    variationSeed?: number;
  }): string {
    const langLabel =
      params.language === 'hi'
        ? 'Hindi (Natural spoken Hindi in Devanagari script ONLY)'
        : params.language === 'mr'
          ? 'Marathi (Natural spoken Marathi in Devanagari script ONLY)'
          : params.language === 'hinglish'
            ? 'Hinglish (Natural everyday conversational Hindi + English in Roman letters ONLY, zero Devanagari)'
            : 'English (Natural conversational everyday English)';

    const seoLine =
      params.seoBudget > 0 && params.matchedKeywords.length > 0
        ? `Contextual SEO Suggestions (weave at most ${Math.min(params.seoBudget, params.matchedKeywords.length)} naturally anchored to "${params.context.businessName}", never force): ${params.matchedKeywords.join(' | ')}`
        : 'Contextual SEO Suggestions: OMIT / NONE FOR THIS REVIEW — focus purely on the customer\'s personal feeling and story without local SEO phrases.';

    const teacherCat = detectTeacherCategory({
      category: params.context.category,
      subcategoryName: params.context.subcategoryName,
      businessName: params.context.businessName,
      productsOffered: params.context.catalogueItems,
    });
    const curriculum = SHORTLISTED_CATEGORY_CURRICULUM[teacherCat];

    const primaryTypeLabel = params.context.customBusinessType || params.context.subcategoryName || params.context.category;
    const secondarySubsLabel =
      params.context.secondaryActivities.length > 0
        ? ` | Subcategories: ${params.context.secondaryActivities.join(', ')}`
        : '';

    return [
      `Selected Language: ${langLabel}`,
      `Shop Name (Primary Anchor — prefer over city name): ${params.context.businessName}`,
      `Business Classification (context only — NEVER claim unmentioned items): ${primaryTypeLabel}${secondarySubsLabel}`,
      params.context.locality && params.seoBudget > 0
        ? `Optional Neighborhood (pair ONLY with "${params.context.businessName}", never standalone city "${params.context.city}"): ${params.context.locality}`
        : '',
      `Category Emotion & SEO Lesson (${curriculum.datasetCategoryName}): ${curriculum.emotionalHooks[0]} | ${curriculum.seoLesson.replace(/\[Shop Name\]/g, params.context.businessName)}`,
      params.analysis.mentionedItems.length > 0
        ? `Confirmed Products/Services Mentioned By Customer: ${params.analysis.mentionedItems.join(', ')}`
        : 'Confirmed Products/Services Mentioned By Customer: Use only what appears in the transcript.',
      seoLine,
      `Detected Vocal Emotion (${params.analysis.emotion.label} · ${params.analysis.emotion.intensity} intensity): ${params.analysis.emotion.toneDirective}`,
      `Detected Sentiment: ${params.analysis.sentiment}${params.analysis.mentionsRevisit ? ' (customer mentioned revisit intention)' : ' (do NOT add revisit intention)'}`,
      `Customer's Spoken Experience:\n"${params.transcript}"`,
      params.variationSeed && params.variationSeed > 1
        ? `Variation Seed: ${params.variationSeed} (use fresh wording while keeping all facts, emotion, and sentiment identical)`
        : '',
    ]
      .filter(Boolean)
      .join('\n');
  },

  validateGeneratedReview(params: {
    reviewText: string;
    language: ReviewLanguage;
    analysis: ExperienceAnalysisResult;
    context: CachedBusinessContext;
    transcript: string;
  }): { valid: boolean; cleaned: string; issues: string[] } {
    let cleaned = enforceShopNameOverCity(
      cleanToken(params.reviewText, 1200)
        .replace(/^["']|["']$/g, '')
        .trim(),
      {
        businessName: params.context.businessName,
        city: params.context.city,
        locality: params.context.locality,
        language: params.language,
      },
    );
    const issues: string[] = [];

    if (!cleaned || cleaned.length < 12) {
      issues.push('Generated review was too short.');
    }

    if (FORBIDDEN_PROMO_RE.test(cleaned) && !FORBIDDEN_PROMO_RE.test(params.transcript)) {
      issues.push('Contains promotional phrases absent from customer transcript.');
    }

    if (
      params.analysis.sentiment === 'negative' &&
      /\b(amazing|awesome|excellent|fantastic|great overall|loved it)\b/i.test(cleaned)
    ) {
      issues.push('Contradicts negative sentiment.');
    }

    if ((params.language === 'hi' || params.language === 'mr') && !/[\u0900-\u097F]/.test(cleaned)) {
      issues.push('Missing Devanagari script for Hindi/Marathi.');
    }

    if (params.language === 'hinglish' && /[\u0900-\u097F]/.test(cleaned)) {
      issues.push('Hinglish review must use Roman script only.');
    }

    // Ensure no unmentioned catalogue item was hallucinated into the review
    const transcriptLower = params.transcript.toLowerCase();
    const reviewLower = cleaned.toLowerCase();
    for (const item of params.context.catalogueItems) {
      const itemLower = item.toLowerCase();
      if (itemLower.length >= 4 && reviewLower.includes(itemLower) && !transcriptLower.includes(itemLower)) {
        issues.push(`Introduced unmentioned catalogue item "${item}".`);
      }
    }

    // When emotion is excited/grateful positive and review has no emoji yet, add 1 subtle authentic emoji occasionally
    if (
      issues.length === 0 &&
      params.analysis.sentiment === 'positive' &&
      params.analysis.emotion.emojiHint &&
      !/\p{Extended_Pictographic}/u.test(cleaned)
    ) {
      cleaned = `${cleaned} ${params.analysis.emotion.emojiHint}`.trim();
    }

    return {
      valid: issues.length === 0,
      cleaned,
      issues,
    };
  },

  /**
   * Grounded deterministic fallback when Gemini is unavailable or fails, preserving
   * the customer's spoken emotion, facts, sentiment, and selective SEO budget faithfully.
   */
  buildDeterministicFallback(params: {
    transcript: string;
    language: ReviewLanguage;
    context: CachedBusinessContext;
    matchedKeywords: string[];
    seoBudget?: number;
    analysis: ExperienceAnalysisResult;
  }): string {
    const base = cleanToken(params.transcript, 900);
    if (!base) return '';

    const seoBudget = params.seoBudget ?? params.matchedKeywords.length;
    const normalized = base
      .replace(/\s+/g, ' ')
      .replace(/\s+([.,!?।])/g, '$1')
      .trim();
    const capitalized = normalized.charAt(0).toUpperCase() + normalized.slice(1);
    const isExcited = params.analysis.emotion.primary === 'excited_delighted';
    const defaultPunct = params.language === 'hi' ? '।' : isExcited ? '!' : '.';
    const hasEndPunct = /[.!?।]$/.test(capitalized);
    const bodySentence = hasEndPunct ? capitalized : `${capitalized}${defaultPunct}`;

    const mentionsBiz = normalized.toLowerCase().includes(params.context.businessName.toLowerCase());
    let output = bodySentence;
    if (!mentionsBiz) {
      if (params.language === 'hi') {
        output = `${params.context.businessName} का अनुभव: ${bodySentence}`;
      } else if (params.language === 'mr') {
        output = `${params.context.businessName} चा अनुभव: ${bodySentence}`;
      } else if (params.language === 'hinglish') {
        output = `${params.context.businessName} pe mera experience: ${bodySentence}`;
      } else {
        const locPart =
          seoBudget > 0 && params.context.locality
            ? ` in ${params.context.locality}`
            : '';
        output = isExcited
          ? `Really happy with ${params.context.businessName}${locPart}! ${bodySentence}`
          : `Experience at ${params.context.businessName}${locPart}: ${bodySentence}`;
      }
    }

    output = enforceShopNameOverCity(output, {
      businessName: params.context.businessName,
      city: params.context.city,
      locality: params.context.locality,
      language: params.language,
    });

    // Only weave an SEO keyword when this review's rotated seoBudget > 0 and sentiment is positive
    if (
      seoBudget > 0 &&
      params.language === 'en' &&
      params.analysis.sentiment === 'positive' &&
      params.matchedKeywords.length > 0 &&
      !output.toLowerCase().includes(params.matchedKeywords[0].toLowerCase())
    ) {
      output = `${output} A nice option at ${params.context.businessName} if you're looking for ${params.matchedKeywords[0]}.`;
    }

    if (
      params.analysis.sentiment === 'positive' &&
      params.analysis.emotion.emojiHint &&
      !/\p{Extended_Pictographic}/u.test(output)
    ) {
      output = `${output} ${params.analysis.emotion.emojiHint}`;
    }

    return output.trim();
  },

  buildSinglePassAudioToReviewPrompt(params: {
    context: CachedBusinessContext;
    allowedLanguages: ReviewLanguage[];
    preferredLanguage?: ReviewLanguage;
    liveTranscriptHint?: string;
    variationSeed?: number;
  }): string {
    const hints = [
      params.context.businessName,
      params.context.locality,
      ...params.context.catalogueItems.slice(0, 12),
    ]
      .filter(Boolean)
      .join(', ');

    const allowedList = params.allowedLanguages.length > 0
      ? params.allowedLanguages.join(', ')
      : 'en, hi, mr, hinglish';

    const teacherCat = detectTeacherCategory({
      category: params.context.category,
      subcategoryName: params.context.subcategoryName,
      businessName: params.context.businessName,
      productsOffered: params.context.catalogueItems,
    });
    const curriculum = SHORTLISTED_CATEGORY_CURRICULUM[teacherCat];

    const primaryAudioLabel = params.context.customBusinessType || params.context.subcategoryName || params.context.category;
    const secondaryAudioLabel =
      params.context.secondaryActivities.length > 0
        ? ` | Subcategories: ${params.context.secondaryActivities.join(', ')}`
        : '';

    return [
      'You are listening to a customer voice note right after their visit.',
      'Do ALL of the following in ONE fast JSON response:',
      `1. AUTO-DETECT the exact language spoken by the customer from allowed languages [${allowedList}]:`,
      '   - "hi" if spoken primarily in Hindi (output Devanagari script).',
      '   - "mr" if spoken primarily in Marathi (output Devanagari script).',
      '   - "hinglish" if spoken in mixed conversational Hindi+English / Indian colloquial mix (output Roman script ONLY, zero Devanagari).',
      '   - "en" if spoken in English (output natural conversational English).',
      '2. Transcribe accurately what the customer actually said into "transcript" in that detectedLanguage.',
      '3. Detect vocal emotion into "vocalEmotion": "excited_delighted" | "warm_grateful" | "calm_satisfied" | "mixed_honest" | "disappointed_frustrated" | "neutral_factual".',
      '4. Detect "sentiment": "positive" | "neutral" | "mixed" | "negative" and "starRating" (2..5).',
      '5. Craft ONE authentic, concise, emotionally real Google review into "review" in the EXACT detectedLanguage, anchored to the Shop Name below.',
      '',
      `Shop Name (Primary Anchor): ${params.context.businessName}`,
      `Classification (context only — NEVER claim unmentioned items): ${primaryAudioLabel}${secondaryAudioLabel}`,
      hints ? `Context spelling hints (use ONLY if clearly spoken by customer): ${hints}` : '',
      `Category guidance (${curriculum.datasetCategoryName}): ${curriculum.emotionalHooks[0]}`,
      params.liveTranscriptHint
        ? `Optional browser live-caption hint (trust actual audio if audio differs): "${cleanToken(params.liveTranscriptHint, 600)}"`
        : '',
      params.variationSeed && params.variationSeed > 1
        ? `Variation Seed: ${params.variationSeed}`
        : '',
      'STRICT RULES: Never invent unmentioned items/services; never turn negative feedback positive; never add promo hype ("best", "#1", "hidden gem", "must visit"); if no clear human speech is heard, return transcript "" and review "".',
      'Return ONLY valid JSON: {"transcript": string, "detectedLanguage": "en"|"hi"|"mr"|"hinglish", "vocalEmotion": string, "sentiment": "positive"|"neutral"|"mixed"|"negative", "starRating": number, "review": string}.',
    ]
      .filter(Boolean)
      .join('\n');
  },

  buildTranslateReviewPrompt(params: {
    reviewText: string;
    targetLanguage: ReviewLanguage;
    businessName: string;
  }): string {
    const targetDesc =
      params.targetLanguage === 'hi'
        ? 'Hindi (natural everyday spoken Hindi in Devanagari script ONLY)'
        : params.targetLanguage === 'mr'
          ? 'Marathi (natural everyday spoken Marathi in Devanagari script ONLY)'
          : params.targetLanguage === 'hinglish'
            ? 'Hinglish (natural conversational Hindi + English in Roman letters ONLY, ZERO Devanagari)'
            : 'English (natural conversational English)';

    return [
      `Translate the following customer review into ${targetDesc}.`,
      `Keep the Shop Name "${params.businessName}" intact.`,
      'CRITICAL: Keep the EXACT SAME meaning, customer facts, mentioned items, tone, emotion, and sentiment. Do NOT add new compliments, new items, or promo hype.',
      `Original review:\n"${cleanToken(params.reviewText, 1200)}"`,
      'Return ONLY valid JSON: {"review": string}.',
    ].join('\n');
  },
};

const MARATHI_DEVANAGARI_RE =
  /(?:^|\s)(?:आहे|आहेत|होते|होता|होती|खूप|छान|चांगले|चांगली|माझं|माझे|तुम्ही|आम्ही|मला|पुन्हा|सर्व्हिस|अप्रतिम|येथे|नाहीतर|झालं|केलं|दिलं|लागलं|आवडलं)(?=\s|$|[.,!?।])/u;
const HINGLISH_LATIN_RE =
  /\b(?:bahut|bhot|accha|acha|badiya|badhiya|mast|tha|thi|the|hai|hain|nahi|nhi|kaafi|kafi|laga|lagi|humne|maine|aap|yaar|bhai|ekdam|paisa|vasool|behtareen|swad|swadisht|khana|thoda|bilkul|zaroor|shukriya|dhanyawad|seva|jagah|maza|mazaa|khush|bekar|mehenga|mehnga)\b/i;
const MARATHI_LATIN_RE =
  /\b(?:khup|chhan|chaan|aahe|ahet|hote|bhari|majha|punha|avdl|aavadla|changla|changli|mastach)\b/i;

export function detectSpokenLanguageFromText(
  text: string,
  fallback: ReviewLanguage = 'en',
): ReviewLanguage {
  const clean = cleanToken(text, 2000);
  if (!clean) return fallback;
  if (/[\u0900-\u097F]/.test(clean)) {
    return MARATHI_DEVANAGARI_RE.test(clean) ? 'mr' : 'hi';
  }
  if (MARATHI_LATIN_RE.test(clean) && !HINGLISH_LATIN_RE.test(clean)) {
    return 'mr';
  }
  if (HINGLISH_LATIN_RE.test(clean)) {
    return 'hinglish';
  }
  return 'en';
}

