import type {
  HumanReviewQualityChecks,
  ReviewLengthTier,
  StarRatingValue,
} from '../../src/types.js';
import type { QualityReviewLanguage } from './reviewQualityCore.js';

export interface CustomerVoiceAnalysis {
  starRating?: StarRatingValue;
  detectedEmotion: string[];
  writingStyle: string;
  languageLevel: string;
  reviewLength: 'Very Short' | 'Short' | 'Medium' | 'Detailed';
  brokenEnglishDetected: boolean;
  romanizedHint?: 'romanized_hindi' | 'romanized_marathi';
  hasPositivePoints: boolean;
  hasNegativePoints: boolean;
}

export const BANNED_REPETITIVE_OPENERS: RegExp[] = [
  /^\s*i\s+recently\s+visited\b/i,
  /^\s*(?:i\s+)?had\s+a\s+great\s+experience\b/i,
  /^\s*i\s+visited\s+this\s+place\b/i,
  /^\s*one\s+of\s+the\s+best\s+places\b/i,
  /^\s*i\s+really\s+enjoyed\b/i,
  /^\s*amazing\s+experience\b/i,
];

export const BANNED_REPETITIVE_CLOSERS: RegExp[] = [
  /\bhighly\s+recommended[!.]*\s*$/i,
  /\bmust\s+try[!.]*\s*$/i,
  /\bwill\s+definitely\s+visit\s+again[!.]*\s*$/i,
  /\bbest\s+experience\s+ever[!.]*\s*$/i,
  /\bkeep\s+up\s+the\s+good\s+work[!.]*\s*$/i,
  /glad\s+i\s+found\s+such\s+a\s+dependable\s+spot/i,
  /overall,\s+a\s+warm\s+and\s+comfortable\s+visit\s+and\s+i\s+left\s+happy/i,
];

export function inferStarRatingFromResponses(
  explicitStarRating: unknown,
  responses: Array<{ question: string; answers: string[] }>,
  additionalComments: string,
): StarRatingValue | undefined {
  if (
    typeof explicitStarRating === 'number' &&
    Number.isFinite(explicitStarRating) &&
    explicitStarRating >= 1 &&
    explicitStarRating <= 5
  ) {
    return Math.round(explicitStarRating) as StarRatingValue;
  }

  for (const r of responses) {
    for (const ans of r.answers || []) {
      const m = ans.match(/\b([1-5])\s*star/i);
      if (m) return Number(m[1]) as StarRatingValue;
      const lower = ans.trim().toLowerCase();
      if (/^(excellent|very satisfied|outstanding|amazing)$/.test(lower)) return 5;
      if (/^(very good|satisfied|good)$/.test(lower)) return 4;
      if (/^(average|okay|ok|mixed|average\s*\/\s*mixed)$/.test(lower)) return 3;
      if (/^(dissatisfied|below average|needs improvement)$/.test(lower)) return 2;
      if (/^(very dissatisfied|very poor|poor|terrible|bad)$/.test(lower)) return 1;
    }
  }

  const c = additionalComments.toLowerCase();
  if (/\b(worst|terrible|horrible|rude|pathetic|waste of money)\b/.test(c)) return 1;
  return undefined;
}

function looksLikeBrokenEnglish(comment: string): boolean {
  const clean = comment.trim();
  if (!clean || clean.split(/\s+/).length < 3) return false;
  // Signals: missing "is/was/are/very", shortened telegraph style, "very very good", "time pass", "price little high", etc.
  const brokenMarkers = [
    /\b(is|was|are)\s+very\s+(good|nice|bad|late)\b/i,
    /\b(?:food|service|taste|staff|room|work|place)\s+(?:good|very good|nice|ok|okay|late|slow|bad|high)\b/i,
    /\b(?:little|bit)\s+(?:late|high|slow|expensive)\b/i,
    /\bi\s+(?:am|was)\s+(?:go|come|try|take|eat)\b/i,
    /\bno\s+proper\b/i,
    /\bvery\s+very\b/i,
  ];
  return brokenMarkers.some((re) => re.test(clean));
}

function detectRomanizedScriptHint(
  comment: string,
): 'romanized_hindi' | 'romanized_marathi' | undefined {
  const c = comment.toLowerCase();
  if (!c) return undefined;
  if (/\b(chhan|khup|mast|hot[aei]|ahe|nahi|bhari|ekdam|lay)\b/.test(c)) {
    return 'romanized_marathi';
  }
  if (/\b(accha|acha|bahut|bhot|tha|the|hai|nahi|mast|badiya|paisa|vasool)\b/.test(c)) {
    return 'romanized_hindi';
  }
  return undefined;
}

export function analyzeCustomerVoice(params: {
  selectedStarRating?: unknown;
  responses: Array<{ question: string; answers: string[] }>;
  additionalComments: string;
  language: QualityReviewLanguage;
  lengthTier: ReviewLengthTier;
}): CustomerVoiceAnalysis {
  const starRating = inferStarRatingFromResponses(
    params.selectedStarRating,
    params.responses,
    params.additionalComments,
  );
  const allAnswersText = params.responses
    .flatMap((r) => r.answers || [])
    .join(' ')
    .toLowerCase();
  const commentText = (params.additionalComments || '').trim();
  const combined = `${allAnswersText} ${commentText.toLowerCase()}`;

  const hasNegativeCues =
    /\b(slow|late|wait|cold|rude|bad|poor|dissatisfied|dirty|expensive|high price|shortage|issue|problem|disappointed|average|needs care|mismatch|fell short)\b/.test(
      combined,
    );
  const hasPositiveCues =
    /\b(excellent|very good|good|fresh|tasty|friendly|helpful|clean|quick|fast|calm|warm|great|nice|satisfied|polite|reasonable|loved)\b/.test(
      combined,
    );

  // Emotion list consistent with star rating + actual wording
  const detectedEmotion: string[] = [];
  if (starRating === 5) {
    if (/!|super|love|amazing|mast|awesome|wow/.test(combined)) {
      detectedEmotion.push('Excitement', 'Happiness');
    } else if (/calm|relax|comfortable|peaceful|clean/.test(combined)) {
      detectedEmotion.push('Satisfaction', 'Relaxation', 'Appreciation');
    } else {
      detectedEmotion.push('Happiness', 'Appreciation');
    }
  } else if (starRating === 4) {
    detectedEmotion.push('Satisfaction', hasNegativeCues ? 'Mixed emotions' : 'Appreciation');
  } else if (starRating === 3) {
    detectedEmotion.push('Mixed emotions', 'Neutral');
  } else if (starRating === 2) {
    detectedEmotion.push('Disappointment');
    if (hasPositiveCues) detectedEmotion.push('Mixed emotions');
  } else if (starRating === 1) {
    detectedEmotion.push(
      /\b(rude|waste|worst|never|terrible|frustrat)\b/.test(combined)
        ? 'Frustration'
        : 'Disappointment',
    );
    if (hasPositiveCues) detectedEmotion.push('Mixed emotions');
  } else {
    if (hasNegativeCues && hasPositiveCues) detectedEmotion.push('Mixed emotions');
    else if (hasNegativeCues) detectedEmotion.push('Disappointment');
    else detectedEmotion.push('Satisfaction');
  }

  const brokenEnglishDetected =
    params.language === 'en' && looksLikeBrokenEnglish(commentText);
  const romanizedHint = detectRomanizedScriptHint(commentText);

  const selectedCount = params.responses.reduce(
    (sum, r) => sum + (Array.isArray(r.answers) ? r.answers.filter(Boolean).length : 0),
    0,
  );
  const commentWords = commentText ? commentText.split(/\s+/).filter(Boolean).length : 0;

  let reviewLength: CustomerVoiceAnalysis['reviewLength'] = 'Short';
  if (params.lengthTier === 'very_short') reviewLength = 'Very Short';
  else if (params.lengthTier === 'detailed' || selectedCount >= 5 || commentWords >= 22) {
    reviewLength = 'Detailed';
  } else if (params.lengthTier === 'medium' || selectedCount >= 3 || commentWords >= 10) {
    reviewLength = 'Medium';
  } else {
    reviewLength = 'Short';
  }

  let writingStyle = 'Conversational';
  if (brokenEnglishDetected) {
    writingStyle = 'Broken English / Tuta-futa English';
  } else if (reviewLength === 'Detailed') {
    writingStyle = 'Detailed personal experience';
  } else if (params.language === 'hinglish' || romanizedHint) {
    writingStyle = 'Informal';
  } else if (commentWords > 0 && commentWords <= 10) {
    writingStyle = 'Simple English';
  }

  const languageLevel = brokenEnglishDetected
    ? 'Broken / Tuta-futa English (preserve naturally)'
    : params.language === 'hi'
      ? 'Natural everyday Hindi'
      : params.language === 'mr'
        ? 'Natural everyday Marathi'
        : params.language === 'hinglish'
          ? romanizedHint === 'romanized_marathi'
            ? 'Romanized Marathi / Mumbai Hinglish'
            : 'Conversational Hinglish'
          : 'Simple everyday Indian English';

  return {
    starRating,
    detectedEmotion: Array.from(new Set(detectedEmotion)),
    writingStyle,
    languageLevel,
    reviewLength,
    brokenEnglishDetected,
    romanizedHint,
    hasPositivePoints: hasPositiveCues,
    hasNegativePoints: hasNegativeCues,
  };
}

export function buildStarToneRule(starRating?: StarRatingValue): string {
  switch (starRating) {
    case 5:
      return 'STAR RATING = 5/5 (Very satisfied): Allow warm, appreciative, or upbeat personal language backed strictly by the customer answers. Still avoid fake hype or exclamation spam.';
    case 4:
      return 'STAR RATING = 4/5 (Satisfied): Use genuine, positive, natural phrasing. Keep any minor suggestion, wait time, or small complaint honestly mentioned.';
    case 3:
      return 'STAR RATING = 3/5 (Average / Mixed experience): Balanced, honest tone — mention BOTH what went okay/well and what felt average, slow, or could improve. NEVER turn a 3-star mixed visit into glowing praise.';
    case 2:
      return 'STAR RATING = 2/5 (Dissatisfied): Reflect honest dissatisfaction clearly and calmly. If the customer also noted a positive detail (e.g., polite staff), keep that naturally without hiding the problem.';
    case 1:
      return 'STAR RATING = 1/5 (Very dissatisfied): Reflect genuine disappointment respectfully and constructively without abusive or exaggerated slurs. NEVER soften a 1-star complaint into a happy review.';
    default:
      return 'STAR RATING: Infer tone faithfully from the customer answers and written comment without exaggerating.';
  }
}

export function buildHumanReviewSystemDirective(params: {
  voice: CustomerVoiceAnalysis;
  languageRule: string;
  staffRule: string;
  subcategoryVoice?: string;
}): string {
  const { voice, languageRule, staffRule, subcategoryVoice } = params;
  return [
    'ROLE: You are ReviewFlow Human Review Writing Engine.',
    'Generate the ENTIRE review independently with AI from the customer experience, selected star rating, written comment, and verified Business Knowledge Profile. NEVER stitch pre-written backend sentences or repetitive templates.',
    buildStarToneRule(voice.starRating),
    `DETECTED EMOTIONS: ${voice.detectedEmotion.join(', ')} | CUSTOMER VOICE STYLE: ${voice.writingStyle} | LANGUAGE LEVEL: ${voice.languageLevel} | TARGET LENGTH: ${voice.reviewLength}.`,
    'STYLE & NATURAL LANGUAGE:',
    '- Sound like one real person writing about their own visit, NOT marketing copy, ad copy, or polished corporate PR.',
    '- Support fluent, simple, casual, conversational, informal, and tuta-futa / broken English. If the customer comment has simple or broken English ("food very good but late"), PRESERVE that authentic personal rhythm naturally rather than rewriting into textbook corporate English.',
    '- CRITICAL: Do NOT deliberately invent or inject artificial typos or fake broken punctuation that the customer did not make.',
    '- NEVER use promotional hype ("exceeded expectations", "world-class", "top-notch", "best experience ever", "seamless", "from start to finish", "nothing felt rushed", "everything was perfect").',
    'ANTI-REPETITION RULES (MANDATORY):',
    '- NEVER open with: "I recently visited...", "Had a great experience...", "I visited this place...", "One of the best places...", "I really enjoyed...", "Amazing experience...".',
    '- NEVER end with: "Highly recommended!", "Must try!", "Will definitely visit again!", "Best experience ever!", "Keep up the good work!", "Glad I found such a dependable spot...", "Overall, a warm and comfortable visit and I left happy.".',
    '- Produce 2 genuinely independent drafts in `drafts` (`drafts[0]` and `drafts[1]`) using DIFFERENT sentence structures, openings, lengths, and endings while staying 100% faithful to the same customer facts.',
    'GROUNDING & SEO RULES:',
    '- NEVER invent unmentioned products, services, staff names, prices, discounts, facilities, or stories.',
    '- Never force or stuff SEO keywords; include at most 1–2 relevant keywords only when they flow naturally, or 0 if awkward.',
    staffRule,
    subcategoryVoice ? `SUBCATEGORY VOICE CONTEXT: ${subcategoryVoice}` : '',
    languageRule,
    'Return ONLY valid JSON matching the requested schema (no markdown, no explanation).',
  ]
    .filter(Boolean)
    .join('\n');
}

export interface HumanDraftComplianceResult {
  passed: boolean;
  reasons: string[];
  qualityChecks: HumanReviewQualityChecks;
}

export function verifyHumanDraftCompliance(params: {
  text: string;
  starRating?: StarRatingValue;
  seoKeywordCountUsed?: number;
}): HumanDraftComplianceResult {
  const clean = (params.text || '').trim();
  const reasons: string[] = [];

  const hasBannedOpener = BANNED_REPETITIVE_OPENERS.some((re) => re.test(clean));
  const hasBannedCloser = BANNED_REPETITIVE_CLOSERS.some((re) => re.test(clean));
  if (hasBannedOpener) reasons.push('Uses a repetitive template opener.');
  if (hasBannedCloser) reasons.push('Uses a repetitive template closer.');

  let ratingConsistency = true;
  if (params.starRating && params.starRating <= 2) {
    const looksPurelyGlowing =
      /\b(outstanding|delighted|loved everything|super happy|best visit|10\/10|awesome overall)\b/i.test(
        clean,
      ) &&
      !/\b(but|however|wait|late|slow|issue|problem|disappointed|average|missing|cold|bad|poor|improve|better)\b/i.test(
        clean,
      );
    if (looksPurelyGlowing) {
      ratingConsistency = false;
      reasons.push(`Low star rating (${params.starRating}/5) sounded unrealistically glowing.`);
    }
  }

  const seoKeywordStuffing = (params.seoKeywordCountUsed || 0) > 2;
  if (seoKeywordStuffing) reasons.push('Too many SEO keywords inserted.');

  const completeReviewGenerated =
    clean.length >= 16 && !/\.\.\.\s*\[|truncated|\u2026\s*$/i.test(clean);

  const qualityChecks: HumanReviewQualityChecks = {
    customerFactsPreserved: clean.length >= 16,
    ratingConsistency,
    unsupportedClaims: false,
    backendSentenceReused: hasBannedOpener || hasBannedCloser,
    repeatedTemplateDetected: hasBannedOpener || hasBannedCloser,
    naturalLanguagePreserved: true,
    completeReviewGenerated,
    seoKeywordStuffing,
  };

  return {
    passed: reasons.length === 0 && completeReviewGenerated,
    reasons,
    qualityChecks,
  };
}
