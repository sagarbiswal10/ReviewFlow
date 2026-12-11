import crypto from 'node:crypto';
import type { ReviewLanguage } from '../../src/types.js';

export interface VoiceBusinessContextInput {
  businessId?: string;
  businessName: string;
  category: string;
  subcategoryName?: string;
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
    const subcategoryName = cleanToken(input.subcategoryName, 100);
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
   * Matches business SEO keywords strictly against what the customer actually spoke about,
   * returning up to `maxResults` natural local search suggestions without promotional hype.
   */
  matchRelevantKeywords(params: {
    transcript: string;
    context: CachedBusinessContext;
    maxResults?: number;
  }): string[] {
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

export interface ExperienceAnalysisResult {
  sufficient: boolean;
  insufficientReason?: string;
  sentiment: 'positive' | 'neutral' | 'mixed' | 'negative';
  starRating: 2 | 3 | 4 | 5;
  mentionedItems: string[];
  aspectsDetected: string[];
  mentionsRevisit: boolean;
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

    return {
      sufficient: true,
      sentiment,
      starRating,
      mentionedItems,
      aspectsDetected,
      mentionsRevisit: REVISIT_CUE_RE.test(lower),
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
      'You are a fast, accurate speech-to-text transcriber for Indian customer voice notes.',
      langDirective,
      hints ? `Context spelling hints (only use if actually heard): ${hints}.` : '',
      'Preserve exact meaning, positive/negative sentiment, and spoken pauses as clean punctuation.',
      'If no clear human speech is heard, return empty transcript "".',
      'Return ONLY valid JSON: {"transcript": string}.',
    ]
      .filter(Boolean)
      .join('\n');
  },
};

export const CORE_VOICE_SYSTEM_PROMPT = `ROLE:
You are ReviewFlow's Customer Experience-to-Review Writing Engine.
Your responsibility is to convert genuine customer experiences, provided through voice transcription, into one natural, personalized, readable review.

INPUT DATA:
- Customer's confirmed speech transcription
- Selected language
- Business name
- Business category
- Business location
- Business product and service catalogue
- Relevant business SEO keywords

TASK:
1. Understand the customer's actual experience.
2. Identify products and services mentioned.
3. Extract the customer's genuine opinions.
4. Preserve positive, negative, and neutral sentiment.
5. Correct grammar and improve sentence flow.
6. Select relevant SEO keywords contextually.
7. Generate exactly one natural review.
8. Maintain the selected language.
9. Avoid repetitive AI writing patterns.
10. Return only the generated review text in the requested JSON output format.

STRICT RULES:
- Never invent customer experiences.
- Never fabricate product quality, taste, freshness, or service details.
- Never change negative feedback into positive feedback.
- Never remove complaints to improve business reputation.
- Never add revisit intentions unless explicitly mentioned.
- Never force SEO keywords.
- Never add promotional language ("best", "must visit", "#1", "hidden gem", "amazing experience", "highly recommended", "absolutely loved everything").
- Never add unsupported claims.
- Never use business catalogue information as proof that a customer purchased or experienced something.
- Never generate a review from business information alone.
- Never generate multiple options or alternatives.
- Write naturally in simple conversational customer prose.

Return ONLY valid JSON: {"review": string}.`;

const FORBIDDEN_PROMO_RE = /\b(best|top[- ]?rated|number\s+one|#1|hidden\s+gem|must\s+visit|absolutely\s+loved\s+everything)\b/i;

export const VoiceReviewGenerator = {
  buildSingleRequestPrompt(params: {
    transcript: string;
    language: ReviewLanguage;
    context: CachedBusinessContext;
    matchedKeywords: string[];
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

    return [
      `Selected Language: ${langLabel}`,
      `Business Name: ${params.context.businessName}`,
      `Business Category: ${params.context.category}${params.context.subcategoryName ? ` (${params.context.subcategoryName})` : ''}`,
      params.context.locationLabel ? `Business Location: ${params.context.locationLabel}` : '',
      params.analysis.mentionedItems.length > 0
        ? `Confirmed Products/Services Mentioned By Customer: ${params.analysis.mentionedItems.join(', ')}`
        : 'Confirmed Products/Services Mentioned By Customer: Use only what appears in the transcript.',
      params.matchedKeywords.length > 0
        ? `Optional Contextual SEO Suggestions (use only 0–2 if they fit naturally, never force): ${params.matchedKeywords.join(' | ')}`
        : 'Optional Contextual SEO Suggestions: None needed unless natural.',
      `Detected Sentiment: ${params.analysis.sentiment}${params.analysis.mentionsRevisit ? ' (customer mentioned revisit intention)' : ' (do NOT add revisit intention)'}`,
      `Customer's Confirmed Speech Transcription:\n"${params.transcript}"`,
      params.variationSeed && params.variationSeed > 1
        ? `Variation Seed: ${params.variationSeed} (use fresh wording while keeping all facts and sentiment identical)`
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
    const cleaned = cleanToken(params.reviewText, 1200)
      .replace(/^["']|["']$/g, '')
      .trim();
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

    return {
      valid: issues.length === 0,
      cleaned,
      issues,
    };
  },

  /**
   * Grounded deterministic fallback when Gemini is unavailable or fails, cleaning punctuation
   * and preserving the customer's spoken experience, facts, and sentiment faithfully.
   */
  buildDeterministicFallback(params: {
    transcript: string;
    language: ReviewLanguage;
    context: CachedBusinessContext;
    matchedKeywords: string[];
    analysis: ExperienceAnalysisResult;
  }): string {
    const base = cleanToken(params.transcript, 900);
    if (!base) return '';

    const normalized = base
      .replace(/\s+/g, ' ')
      .replace(/\s+([.,!?।])/g, '$1')
      .trim();
    const capitalized = normalized.charAt(0).toUpperCase() + normalized.slice(1);
    const hasEndPunct = /[.!?।]$/.test(capitalized);
    const bodySentence = hasEndPunct
      ? capitalized
      : `${capitalized}${params.language === 'hi' ? '।' : '.'}`;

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
        output = `Visited ${params.context.businessName}${params.context.locationLabel ? ` in ${params.context.locationLabel}` : ''}. ${bodySentence}`;
      }
    }

    // Only add natural local context if sentiment is positive and a clean keyword fits English text
    if (
      params.language === 'en' &&
      params.analysis.sentiment === 'positive' &&
      params.matchedKeywords.length > 0 &&
      !output.toLowerCase().includes(params.matchedKeywords[0].toLowerCase())
    ) {
      output = `${output} A solid option if you're looking for ${params.matchedKeywords[0]}.`;
    }

    return output.trim();
  },
};
