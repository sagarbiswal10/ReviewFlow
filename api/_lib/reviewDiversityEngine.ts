import type {
  ReviewLengthTier,
  ReviewStructureType,
  ReviewWritingStyle,
  SimilarityDiagnostic,
} from '../../src/types.js';
import type { QualityReviewLanguage } from './reviewQualityCore.js';

export const ALL_REVIEW_LENGTH_TIERS: ReviewLengthTier[] = [
  'very_short',
  'short',
  'medium',
  'detailed',
];

export const ALL_REVIEW_WRITING_STYLES: ReviewWritingStyle[] = [
  'casual',
  'conversational',
  'professional',
  'warm',
  'enthusiastic',
  'personal_experience',
  'product_focused',
  'service_focused',
];

export const ALL_REVIEW_STRUCTURES: ReviewStructureType[] = [
  'product_first',
  'experience_first',
  'conversational_opening',
  'overall_impression',
  'one_sentence',
  'two_sentence',
  'detailed_multi',
  'storytelling',
];

const OVERUSED_EXPRESSION_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  { label: 'exceeded expectations', regex: /\bexceeded\s+(?:all\s+|my\s+)?expectations\b/i },
  { label: 'from start to finish', regex: /\bfrom\s+start\s+to\s+finish\b/i },
  { label: 'seamless experience', regex: /\bseamless\s+(?:experience|process|service)\b/i },
  { label: 'highly recommended', regex: /\bhighly\s+recommended\b/i },
  { label: 'must visit', regex: /\bmust[-\s]visit\b/i },
  { label: 'world-class', regex: /\bworld[-\s]class\b/i },
  { label: 'top-notch', regex: /\btop[-\s]notch\b/i },
  { label: 'nothing felt rushed', regex: /\bnothing\s+felt\s+rushed\b/i },
  { label: 'walked out feeling pleased', regex: /\bwalked\s+out\s+feeling\s+pleased\b/i },
  { label: 'everything was perfect', regex: /\beverything\s+was\s+(?:just\s+)?perfect\b/i },
  { label: 'i recently visited', regex: /^\s*i\s+recently\s+visited\b/i },
  { label: 'had a great experience', regex: /^\s*(?:i\s+)?had\s+a\s+great\s+experience\b/i },
  { label: 'i visited this place', regex: /^\s*i\s+visited\s+this\s+place\b/i },
  { label: 'one of the best places', regex: /^\s*one\s+of\s+the\s+best\s+places\b/i },
  { label: 'i really enjoyed', regex: /^\s*i\s+really\s+enjoyed\b/i },
  { label: 'amazing experience', regex: /^\s*amazing\s+experience\b/i },
  { label: 'will definitely visit again', regex: /\bwill\s+definitely\s+visit\s+again\b/i },
  { label: 'best experience ever', regex: /\bbest\s+experience\s+ever\b/i },
  { label: 'keep up the good work', regex: /\bkeep\s+up\s+the\s+good\s+work\b/i },
];

interface RecentBusinessDraftEntry {
  text: string;
  structureType: ReviewStructureType;
  writingStyle: ReviewWritingStyle;
  createdAt: number;
}

export interface BusinessDiversityTelemetrySummary {
  businessId: string;
  totalEvaluated: number;
  regenerationsTriggered: number;
  averageSimilarity: number;
  lastSimilarity: number;
  lastPassed: boolean;
  updatedAt: string;
}

const MAX_RECENT_PER_BUSINESS = 30;
const recentDraftRingBuffer = new Map<string, RecentBusinessDraftEntry[]>();
const telemetryByBusiness = new Map<
  string,
  {
    totalEvaluated: number;
    regenerationsTriggered: number;
    cumulativeSimilarity: number;
    lastSimilarity: number;
    lastPassed: boolean;
    updatedAt: string;
  }
>();

export function normalizeReviewLengthTier(
  rawLength: unknown,
  legacyStyle?: 'short' | 'detailed' | 'professional',
  selectedOptionCount = 0,
): ReviewLengthTier {
  if (
    rawLength === 'very_short' ||
    rawLength === 'short' ||
    rawLength === 'medium' ||
    rawLength === 'detailed'
  ) {
    return rawLength;
  }
  if (legacyStyle === 'detailed') return 'detailed';
  if (legacyStyle === 'professional') return 'medium';
  if (selectedOptionCount >= 4) return 'detailed';
  if (selectedOptionCount >= 3) return 'medium';
  return 'short';
}

export function normalizeReviewWritingStyle(
  rawStyle: unknown,
  legacyStyle?: 'short' | 'detailed' | 'professional',
  variationSeed = 1,
): ReviewWritingStyle {
  if (
    typeof rawStyle === 'string' &&
    (ALL_REVIEW_WRITING_STYLES as string[]).includes(rawStyle)
  ) {
    return rawStyle as ReviewWritingStyle;
  }
  if (legacyStyle === 'professional') return 'professional';
  if (legacyStyle === 'detailed') {
    const detailedRotation: ReviewWritingStyle[] = [
      'personal_experience',
      'warm',
      'conversational',
      'product_focused',
      'enthusiastic',
    ];
    return detailedRotation[Math.max(0, variationSeed - 1) % detailedRotation.length];
  }
  const shortRotation: ReviewWritingStyle[] = [
    'casual',
    'conversational',
    'warm',
    'product_focused',
    'service_focused',
    'enthusiastic',
  ];
  return shortRotation[Math.max(0, variationSeed - 1) % shortRotation.length];
}

export function selectDiverseReviewStructure(params: {
  businessId?: string;
  lengthTier: ReviewLengthTier;
  writingStyle: ReviewWritingStyle;
  variationSeed?: number;
  requestedStructure?: unknown;
}): ReviewStructureType {
  if (
    typeof params.requestedStructure === 'string' &&
    (ALL_REVIEW_STRUCTURES as string[]).includes(params.requestedStructure)
  ) {
    return params.requestedStructure as ReviewStructureType;
  }

  if (params.lengthTier === 'very_short') {
    return 'one_sentence';
  }

  const recent = params.businessId ? recentDraftRingBuffer.get(params.businessId) || [] : [];
  const lastStructure = recent.length > 0 ? recent[recent.length - 1].structureType : null;

  let candidates: ReviewStructureType[];
  if (params.lengthTier === 'short') {
    candidates = [
      'product_first',
      'conversational_opening',
      'two_sentence',
      'experience_first',
      'overall_impression',
    ];
  } else if (params.lengthTier === 'medium') {
    candidates = [
      'experience_first',
      'product_first',
      'conversational_opening',
      'overall_impression',
      'storytelling',
      'two_sentence',
    ];
  } else {
    candidates = [
      'storytelling',
      'detailed_multi',
      'product_first',
      'experience_first',
      'conversational_opening',
      'overall_impression',
    ];
  }

  if (params.writingStyle === 'product_focused') {
    candidates = ['product_first', ...candidates.filter((c) => c !== 'product_first')];
  } else if (params.writingStyle === 'service_focused') {
    candidates = ['experience_first', ...candidates.filter((c) => c !== 'experience_first')];
  }

  const filtered = lastStructure
    ? candidates.filter((c) => c !== lastStructure)
    : candidates;
  const pool = filtered.length > 0 ? filtered : candidates;
  const idx = (Math.max(1, params.variationSeed || 1) - 1 + recent.length) % pool.length;
  return pool[idx];
}

export function buildDiversityPromptDirective(params: {
  lengthTier: ReviewLengthTier;
  writingStyle: ReviewWritingStyle;
  structureType: ReviewStructureType;
  language: QualityReviewLanguage;
}): string {
  const lengthInstruction: Record<ReviewLengthTier, string> = {
    very_short:
      'LENGTH (very_short): 12–22 words (1 crisp, genuine phone-typed sentence with zero fluff).',
    short:
      'LENGTH (short): 24–42 words (1–2 natural everyday sentences with a conversational pause "..." or contraction where natural).',
    medium:
      'LENGTH (medium): 45–72 words (2–4 smooth, relatable sentences covering the chosen highlights naturally).',
    detailed:
      'LENGTH (detailed): 72–112 words (4–6 emotionally warm, real customer sentences weaving every selected detail + subtle human phone-typing feel like "..." pauses and an occasional light stretched word).',
  };

  const styleInstruction: Record<ReviewWritingStyle, string> = {
    casual:
      'TONE (casual): Laid-back, effortless everyday texting tone — contractions, relaxed phrasing, zero formality.',
    conversational:
      'TONE (conversational): Friendly chatty tone as if telling a friend on WhatsApp/Google Maps ("honestly...", "pretty happy with...").',
    professional:
      'TONE (professional): Clear, articulate, balanced everyday review — polite and specific without stiff PR buzzwords.',
    warm:
      'TONE (warm): Appreciative, heartfelt, emotionally genuine customer warmth toward the experience and care.',
    enthusiastic:
      'TONE (enthusiastic): Upbeat, genuinely excited energy (occasional light stretched word like "sooo" / "reallyy" / "masttt" / "खूपप" sparingly, zero emojis).',
    personal_experience:
      'TONE (personal_experience): First-person personal moment focusing on how the visit felt in real life.',
    product_focused:
      'TONE (product_focused): Anchor the review around the specific item/product tried, its quality/taste/build, and why first-timers should try it.',
    service_focused:
      'TONE (service_focused): Focus on how smoothly the service/work was handled, attention to detail, and helpfulness.',
  };

  const structureInstruction: Record<ReviewStructureType, string> = {
    product_first:
      'OPENING STRUCTURE (product_first): Start Sentence 1 directly with the specific product/item/treatment name — do NOT start with "Visited" or "I went to".',
    experience_first:
      'OPENING STRUCTURE (experience_first): Open directly with how the service or atmosphere felt during the visit.',
    conversational_opening:
      'OPENING STRUCTURE (conversational_opening): Open with a natural spoken aside ("Honestly didn\'t expect...", "Sach bataun toh...", "खरं सांगायचं तर...", "सच कहूँ तो...") followed by the main point.',
    overall_impression:
      'OPENING STRUCTURE (overall_impression): Lead with a concise everyday takeaway on the visit, then back it up with specific details.',
    one_sentence:
      'OPENING STRUCTURE (one_sentence): Deliver the entire review in ONE natural, punchy human sentence (use "..." pause if helpful).',
    two_sentence:
      'OPENING STRUCTURE (two_sentence): Write strictly TWO distinct, natural sentences — Sentence 1 on what you got, Sentence 2 on how it turned out.',
    detailed_multi:
      'OPENING STRUCTURE (detailed_multi): Multi-sentence varied rhythm (mix a short punchy sentence with a longer descriptive sentence).',
    storytelling:
      'OPENING STRUCTURE (storytelling): Briefly frame why you dropped in or ordered, what you picked, and how satisfied you felt walking out.',
  };

  return [
    lengthInstruction[params.lengthTier],
    styleInstruction[params.writingStyle],
    structureInstruction[params.structureType],
    'HUMAN TYPING AUTHENTICITY: Keep real human phone-typing charm ("..." pauses, contractions, and at most 1 light stretched word when positive/enthusiastic) — NEVER sound like a polished corporate template.',
  ].join('\n');
}

function tokenizeWords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[.,!?;:"'()[\]{}—–…]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

function buildNgrams(words: string[], n: number): Set<string> {
  const out = new Set<string>();
  if (words.length < n) return out;
  for (let i = 0; i <= words.length - n; i += 1) {
    out.add(words.slice(i, i + n).join(' '));
  }
  return out;
}

function computeCosineSimilarity(wordsA: string[], wordsB: string[]): number {
  if (wordsA.length === 0 || wordsB.length === 0) return 0;
  // Combine word unigrams + 2-word bigrams for stronger semantic/phrasing sensitivity
  const featuresA = [...wordsA, ...Array.from(buildNgrams(wordsA, 2))];
  const featuresB = [...wordsB, ...Array.from(buildNgrams(wordsB, 2))];

  const freqA = new Map<string, number>();
  const freqB = new Map<string, number>();
  for (const f of featuresA) freqA.set(f, (freqA.get(f) || 0) + 1);
  for (const f of featuresB) freqB.set(f, (freqB.get(f) || 0) + 1);

  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (const [k, va] of freqA.entries()) {
    normA += va * va;
    const vb = freqB.get(k) || 0;
    if (vb > 0) dot += va * vb;
  }
  for (const vb of freqB.values()) {
    normB += vb * vb;
  }
  if (normA === 0 || normB === 0) return 0;
  return Number((dot / (Math.sqrt(normA) * Math.sqrt(normB))).toFixed(3));
}

function countSentences(text: string): number {
  const clean = text.replace(/\.{2,}/g, ' ').trim();
  if (!clean) return 0;
  const parts = clean.split(/[.!?।]+/).map((s) => s.trim()).filter(Boolean);
  return Math.max(1, parts.length);
}

/**
 * Multi-layer similarity & repetition detector evaluating candidate draft against
 * recent drafts for the same business + caller-supplied `previousDrafts`.
 */
export function evaluateDraftDiversity(params: {
  candidateText: string;
  businessId?: string;
  previousDrafts?: string[];
  threshold?: number;
  regenerationAttempt?: number;
}): SimilarityDiagnostic {
  const threshold =
    typeof params.threshold === 'number' && params.threshold >= 0.35 && params.threshold <= 0.9
      ? params.threshold
      : 0.64;
  const regenerationAttempt = params.regenerationAttempt ?? 0;

  const recentEntries = params.businessId
    ? (recentDraftRingBuffer.get(params.businessId) || []).map((e) => e.text)
    : [];
  const comparisonCorpus = Array.from(
    new Set(
      [...(params.previousDrafts || []), ...recentEntries]
        .map((t) => t.trim())
        .filter((t) => t.length >= 12),
    ),
  );

  const candWords = tokenizeWords(params.candidateText);
  const cand4Grams = buildNgrams(candWords, 4);
  const candOpening = candWords.slice(0, 3).join(' ');
  const candSentences = countSentences(params.candidateText);

  let maxSimilarity = 0;
  let maxPhraseOverlap = 0;
  let repeatedOpening = false;
  let structuralCollision = false;

  for (let idx = 0; idx < comparisonCorpus.length; idx += 1) {
    const prev = comparisonCorpus[idx];
    const prevWords = tokenizeWords(prev);
    const cos = computeCosineSimilarity(candWords, prevWords);
    if (cos > maxSimilarity) maxSimilarity = cos;

    if (cand4Grams.size > 0) {
      const prev4Grams = buildNgrams(prevWords, 4);
      let shared = 0;
      for (const g of cand4Grams) {
        if (prev4Grams.has(g)) shared += 1;
      }
      const overlapRatio = Number((shared / cand4Grams.size).toFixed(3));
      if (overlapRatio > maxPhraseOverlap) maxPhraseOverlap = overlapRatio;
    }

    const prevOpening = prevWords.slice(0, 3).join(' ');
    if (candOpening.length >= 6 && candOpening === prevOpening) {
      repeatedOpening = true;
    }

    if (idx === comparisonCorpus.length - 1 && candSentences >= 2) {
      const prevSentences = countSentences(prev);
      if (
        prevSentences === candSentences &&
        candWords[0] &&
        prevWords[0] &&
        candWords[0] === prevWords[0]
      ) {
        structuralCollision = true;
      }
    }
  }

  const overusedExpressions: string[] = [];
  for (const item of OVERUSED_EXPRESSION_PATTERNS) {
    if (item.regex.test(params.candidateText)) {
      overusedExpressions.push(item.label);
    }
  }

  const passed =
    maxSimilarity <= threshold &&
    maxPhraseOverlap <= 0.4 &&
    !repeatedOpening &&
    overusedExpressions.length === 0;

  return {
    maxSimilarity,
    exactPhraseOverlap: maxPhraseOverlap,
    repeatedOpening,
    overusedExpressions,
    structuralCollision,
    passed,
    threshold,
    regenerationAttempt,
  };
}

export function recordAcceptedBusinessDraft(params: {
  businessId?: string;
  reviewText: string;
  structureType: ReviewStructureType;
  writingStyle: ReviewWritingStyle;
  diagnostic: SimilarityDiagnostic;
}): void {
  const bizId = (params.businessId || '').trim();
  if (!bizId || !params.reviewText.trim()) return;

  const current = recentDraftRingBuffer.get(bizId) || [];
  current.push({
    text: params.reviewText.trim(),
    structureType: params.structureType,
    writingStyle: params.writingStyle,
    createdAt: Date.now(),
  });
  if (current.length > MAX_RECENT_PER_BUSINESS) {
    current.splice(0, current.length - MAX_RECENT_PER_BUSINESS);
  }
  recentDraftRingBuffer.set(bizId, current);

  const prevTel = telemetryByBusiness.get(bizId) || {
    totalEvaluated: 0,
    regenerationsTriggered: 0,
    cumulativeSimilarity: 0,
    lastSimilarity: 0,
    lastPassed: true,
    updatedAt: new Date().toISOString(),
  };

  prevTel.totalEvaluated += 1;
  if (params.diagnostic.regenerationAttempt > 0) {
    prevTel.regenerationsTriggered += params.diagnostic.regenerationAttempt;
  }
  prevTel.cumulativeSimilarity += params.diagnostic.maxSimilarity;
  prevTel.lastSimilarity = params.diagnostic.maxSimilarity;
  prevTel.lastPassed = params.diagnostic.passed;
  prevTel.updatedAt = new Date().toISOString();
  telemetryByBusiness.set(bizId, prevTel);
}

export function getAllDiversityTelemetrySummaries(): BusinessDiversityTelemetrySummary[] {
  const summaries: BusinessDiversityTelemetrySummary[] = [];
  for (const [businessId, stats] of telemetryByBusiness.entries()) {
    summaries.push({
      businessId,
      totalEvaluated: stats.totalEvaluated,
      regenerationsTriggered: stats.regenerationsTriggered,
      averageSimilarity:
        stats.totalEvaluated > 0
          ? Number((stats.cumulativeSimilarity / stats.totalEvaluated).toFixed(3))
          : 0,
      lastSimilarity: stats.lastSimilarity,
      lastPassed: stats.lastPassed,
      updatedAt: stats.updatedAt,
    });
  }
  return summaries;
}

export function clearDiversityBufferForTesting(businessId?: string): void {
  if (businessId) {
    recentDraftRingBuffer.delete(businessId);
    telemetryByBusiness.delete(businessId);
  } else {
    recentDraftRingBuffer.clear();
    telemetryByBusiness.clear();
  }
}

/**
 * Adapts a grounded fallback review when a specific `ReviewLengthTier`, `ReviewWritingStyle`,
 * `ReviewStructureType`, or `verifiedSelectedStaff` is requested so offline/fallback generation
 * also delivers diverse openings, lengths, staff mentions, and preserved human `...` quirks.
 */
export function shapeFallbackDraftWithDiversity(params: {
  baseReviewText: string;
  businessName: string;
  language: QualityReviewLanguage;
  lengthTier: ReviewLengthTier;
  writingStyle: ReviewWritingStyle;
  structureType: ReviewStructureType;
  selectedProducts: string[];
  selectedServices: string[];
  verifiedSelectedStaff: { fullName: string; designation: string } | null;
  sentiment: string;
  variationSeed?: number;
}): string {
  let text = params.baseReviewText.trim();
  if (!text) return text;

  const isPositive = params.sentiment === 'very_positive' || params.sentiment === 'positive';
  const seed = Math.max(1, params.variationSeed || 1);

  // Inject verified selected staff naturally when customer selected them and base draft didn't mention them yet
  if (
    params.verifiedSelectedStaff &&
    !text.toLowerCase().includes(params.verifiedSelectedStaff.fullName.toLowerCase())
  ) {
    const staffName = params.verifiedSelectedStaff.fullName;
    const roleBit = params.verifiedSelectedStaff.designation
      ? ` (${params.verifiedSelectedStaff.designation})`
      : '';
    if (params.language === 'hi') {
      text = `${text} ${staffName} जी ने बहुत अच्छे से मदद की।`;
    } else if (params.language === 'mr') {
      text = `${text} ${staffName} यांनी खूप छान मदत केली.`;
    } else if (params.language === 'hinglish') {
      text = `${text} ${staffName} ne kaafi acche se guide aur help kiya.`;
    } else {
      const staffNoteVariants = [
        `${staffName}${roleBit} was really helpful throughout.`,
        `Special mention to ${staffName} for handling everything smoothly.`,
        `Got assisted by ${staffName}... super patient and clear.`,
      ];
      text = `${text} ${staffNoteVariants[(seed - 1) % staffNoteVariants.length]}`;
    }
  }

  // Rotate opening for English when structureType demands a distinct lead so consecutive drafts never share openings
  if (params.language === 'en' && isPositive) {
    const leadItem = params.selectedProducts[0] || params.selectedServices[0] || '';
    if (
      params.structureType === 'product_first' &&
      leadItem &&
      !text.toLowerCase().startsWith(leadItem.toLowerCase().slice(0, 6))
    ) {
      const strippedLead = text.replace(/^(?:Tried|Got|Had|Ordered|Picked up|Dropped by)\s+/i, '');
      text = `${leadItem} at ${params.businessName} reallyy hit the spot... ${strippedLead.charAt(0).toLowerCase()}${strippedLead.slice(1)}`;
    } else if (params.structureType === 'conversational_opening') {
      const asides = [
        'Honestly glad I stopped by here... ',
        'Didn\'t expect things to go this smoothly... ',
        'Pretty happy with how this visit turned out... ',
        'Walking in today turned out to be a solid call... ',
      ];
      const prefix = asides[(seed - 1) % asides.length];
      if (!text.toLowerCase().startsWith('honestly') && !text.toLowerCase().startsWith("didn't")) {
        text = `${prefix}${text}`;
      }
    } else if (params.structureType === 'storytelling' && params.lengthTier === 'detailed') {
      const storyLeads = [
        `Was looking around for a reliable spot and ended up at ${params.businessName}... `,
        `Dropped in earlier today after hearing good things about ${params.businessName}... `,
      ];
      const lead = storyLeads[(seed - 1) % storyLeads.length];
      if (!text.toLowerCase().startsWith('was looking') && !text.toLowerCase().startsWith('dropped in')) {
        text = `${lead}${text}`;
      }
    }
  }

  // Trim cleanly for `very_short` / `one_sentence` while preserving `...` human pause
  if (params.lengthTier === 'very_short' || params.structureType === 'one_sentence') {
    // Temporarily protect ellipsis before splitting sentences
    const protectedText = text.replace(/\.{3}/g, '⟪ELLIPSIS⟫');
    const firstSentence = protectedText.split(/[.!?।]+/)[0]?.trim() || protectedText;
    const restored = firstSentence.replace(/⟪ELLIPSIS⟫/g, '...');
    const endPunct = params.language === 'hi' || params.language === 'mr' ? '।' : '.';
    if (restored.length >= 14) {
      // Ensure human pause or stretched word survives for TC-QUAL-24 compatibility
      if (!restored.includes('...')) {
        const words = restored.split(/\s+/);
        if (words.length >= 5) {
          const mid = Math.min(3, Math.floor(words.length / 2));
          return `${words.slice(0, mid).join(' ')}... ${words.slice(mid).join(' ')}${endPunct}`;
        }
      }
      return `${restored}${endPunct}`;
    }
  }

  return text;
}
