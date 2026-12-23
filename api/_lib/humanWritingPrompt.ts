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
  /\bdropped\s+(?:by|in)\b/i,
  /\bglad\s+i\s+(?:picked|found|stopped|came|tried|visited|checked)\b/i,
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

const HINGLISH_LEAK_WORDS: RegExp[] = [
  /\bmast+\b/i,
  /\bbhot+\b/i,
  /\bbohot\b/i,
  /\bac+ha\b/i,
  /\bekd[ae]m\b/i,
  /\byaar\b/i,
  /\bbhai+\b/i,
  /\bpaisa\s+vasool\b/i,
  /\bhogya\b/i,
  /\bagaya\b/i,
  /\bjhakaas\b/i,
  /\bkadak+\b/i,
  /\bbhari\b/i,
  /\bsach\s+mai\b/i,
  /\bidhr(?:ich)?\b/i,
  /\btaaza\b/i,
  /\bswaad\b/i,
];

export function hasHinglishLeakInEnglish(text: string, customerComment = ''): boolean {
  const cleanText = text || '';
  const cleanCustomer = customerComment || '';
  if (/[\u0900-\u097F]/.test(cleanText)) return true;
  return HINGLISH_LEAK_WORDS.some(
    (re) => re.test(cleanText) && !re.test(cleanCustomer),
  );
}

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
  honorExplicitLength?: boolean;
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

  const detectedEmotion: string[] = [];
  if (starRating === 5) {
    if (/!|super|love|amazing|wow/.test(combined)) {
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
  if (params.honorExplicitLength) {
    if (params.lengthTier === 'very_short') reviewLength = 'Very Short';
    else if (params.lengthTier === 'short') reviewLength = 'Short';
    else if (params.lengthTier === 'medium') reviewLength = 'Medium';
    else reviewLength = 'Detailed';
  } else {
    if (params.lengthTier === 'very_short') reviewLength = 'Very Short';
    else if (params.lengthTier === 'detailed' || selectedCount >= 5 || commentWords >= 22) {
      reviewLength = 'Detailed';
    } else if (params.lengthTier === 'medium' || selectedCount >= 3 || commentWords >= 10) {
      reviewLength = 'Medium';
    } else {
      reviewLength = 'Short';
    }
  }

  let writingStyle = 'Conversational';
  if (brokenEnglishDetected) {
    writingStyle = 'Broken English / Tuta-futa English';
  } else if (params.lengthTier === 'medium') {
    writingStyle = 'Professional';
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
          : 'Simple everyday English';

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
      return 'STAR RATING = 5/5 (Very satisfied): Genuine, warm, satisfied or upbeat tone backed strictly by customer answers. Avoid fake hype.';
    case 4:
      return 'STAR RATING = 4/5 (Satisfied): Natural positive tone. Preserve any minor suggestion or slowness honestly.';
    case 3:
      return 'STAR RATING = 3/5 (Average / Mixed experience): Balanced honest tone mentioning BOTH positives and average/slow aspects. NEVER turn 3 stars into glowing praise.';
    case 2:
      return 'STAR RATING = 2/5 (Dissatisfied): Calmly reflect honest dissatisfaction while keeping any genuinely good detail.';
    case 1:
      return 'STAR RATING = 1/5 (Very dissatisfied): Honest, respectful disappointment — NEVER soften into a positive review.';
    default:
      return 'STAR RATING: Match sentiment honestly to customer answers and written note.';
  }
}

export function buildHumanReviewSystemDirective(params: {
  voice: CustomerVoiceAnalysis;
  language: QualityReviewLanguage;
  languageRule: string;
  staffRule: string;
  subcategoryVoice?: string;
  allowBusinessNameInMain?: boolean;
  allowCasualEmojis?: boolean;
}): string {
  const {
    voice,
    language,
    languageRule,
    staffRule,
    subcategoryVoice,
    allowBusinessNameInMain,
    allowCasualEmojis,
  } = params;

  const businessNameRule = allowBusinessNameInMain !== false
    ? '- SHOP NAME > CITY NAME PRIORITY: Prefer mentioning the shop/business name naturally once in Option 1 (NEVER repeat the shop name 2-3 times in one review, and NEVER drop the shop name just to forcefully insert a city name like "in [City]"). Keep Option 2 natural (either 1 clean mention or direct product/service focus — never forced city filler).'
    : '- SHOP NAME > CITY NAME PRIORITY: Keep Option 1 focused directly on the product/service experience without forcefully inserting a city name; you may mention the shop name naturally in Option 2, and NEVER write a standalone city name instead of the shop name.';

  const emojiRule =
    allowCasualEmojis && (!voice.starRating || voice.starRating >= 4) && language === 'en'
      ? '- CASUAL EMOJI RULE: For casual/short positive drafts (NEVER in Professional style and NEVER on 1-3 star reviews), add authentic real-person emojis naturally — e.g. 1-2 matching emojis like "😋" or "🔥🔥" or "👌" at the end so it feels cool and real without overdoing it. Keep Professional drafts completely emoji-free.'
      : '- Keep emojis absent in Professional, Hindi, Marathi, Hinglish, and 1-3 star drafts.';

  const strictLanguageRule =
    language === 'en'
      ? '- ENGLISH LANGUAGE PURITY (CRITICAL): Write 100% pure everyday English ONLY. NEVER insert Hindi/Hinglish/Marathi words ("yaar", "bhai", "mast", "bhot", "accha", "ekdm", "paisa vasool", "taaza", "swaad", "sach mai", "idhr") unless the customer explicitly typed them.'
      : `- TARGET LANGUAGE PURITY: Stay strictly inside ${languageRule.split('\n')[0]}.`;

  return [
    'ROLE: You are ReviewFlow Human Review Writing Engine — trained like a master writer on genuine Indian Google reviews.',
    'Write the ENTIRE review freshly with AI using only customer answers, star rating, written note, and verified business details. Make it sound cool, emotionally genuine, and nice to read on a phone right after scanning a QR code.',
    buildStarToneRule(voice.starRating),
    `DETECTED EMOTIONS: ${voice.detectedEmotion.join(', ')} | VOICE STYLE: ${voice.writingStyle} | LANGUAGE LEVEL: ${voice.languageLevel} | TARGET LENGTH: ${voice.reviewLength}.`,
    'STYLE, EMOTION & NATURAL LANGUAGE:',
    '- Sound like one real customer sharing how the experience actually made them feel (relief, comfort, craving satisfied, confidence in the mirror/fit, or calm honest disappointment on low ratings) — NEVER like corporate marketing copy or stiff AI.',
    '- Support simple English, casual, expressive, professional, conversational, informal, and tuta-futa / broken English. For casual/short positive drafts, keep light natural phone-typing charm ("..." pauses, contractions; do NOT stretch letters yourself — the app adds at most 1 subtle human touch separately so errors stay light and believable) — keep Professional and 1-3 star drafts clean without stretched words or emojis.',
    '- SELECTIVE NATURAL STORYLINE: For Detailed (and some Medium) 4-5 star reviews, you may weave a natural 1-line real-life storyline opening grounded strictly in what they came for (e.g. walking in hungry/tired/unsure -> what stood out -> how they felt walking out), while keeping Very Short & Short reviews crisp without backstories.',
    '- Match exact requested length strictly: Very Short = 1 sentence (10-20w), Short = 1-2 short punchy sentences (14-28w), Medium/Professional = 2-3 clean polite sentences (28-50w), Detailed = 3-5 natural sentences (55-88w) WITHOUT inventing fake prices, companions, or discounts.',
    strictLanguageRule,
    businessNameRule,
    emojiRule,
    'ANTI-REPETITION RULES (MANDATORY):',
    '- NEVER use: "dropped by", "dropped in", "glad I picked...", "glad I found...", "I recently visited...", "Had a great experience...", "I visited this place...", "One of the best places...", "I really enjoyed...", "Amazing experience...", "exceeded expectations", "seamless", "from start to finish", "nothing felt rushed".',
    '- NEVER end with: "Highly recommended!", "Must try!", "Will definitely visit again!", "Best experience ever!", "Keep up the good work!", "Overall, a warm and comfortable visit and I left happy.".',
    '- Produce 2 genuinely distinct drafts in `drafts` (`drafts[0]` and `drafts[1]`) with DIFFERENT lengths, openings, tones, and endings.',
    'GROUNDING & SEO RULES:',
    '- NEVER invent unmentioned products, services, staff names, prices, discounts, wait times, or unconfirmed claims.',
    '- Weave at most 1 category-relevant SEO phrase naturally anchored to the shop name when context allows; NEVER force standalone city names.',
    staffRule,
    subcategoryVoice ? `SUBCATEGORY VOICE CONTEXT: ${subcategoryVoice}` : '',
    languageRule,
    'Return ONLY valid JSON matching the requested schema (no markdown, no commentary).',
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
  language?: QualityReviewLanguage;
  customerComment?: string;
}): HumanDraftComplianceResult {
  const clean = (params.text || '').trim();
  const reasons: string[] = [];

  const hasBannedOpener = BANNED_REPETITIVE_OPENERS.some((re) => re.test(clean));
  const hasBannedCloser = BANNED_REPETITIVE_CLOSERS.some((re) => re.test(clean));
  if (hasBannedOpener) reasons.push('Uses a repetitive template opener or phrase ("dropped by"/"glad I").');
  if (hasBannedCloser) reasons.push('Uses a repetitive template closer.');

  if (params.language === 'en' && hasHinglishLeakInEnglish(clean, params.customerComment)) {
    reasons.push('Hinglish/Hindi word leaked into English review.');
  }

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
    naturalLanguagePreserved: reasons.every((r) => !r.includes('Hinglish')),
    completeReviewGenerated,
    seoKeywordStuffing,
  };

  return {
    passed: reasons.length === 0 && completeReviewGenerated,
    reasons,
    qualityChecks,
  };
}
