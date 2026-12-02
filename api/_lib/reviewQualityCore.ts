export type QualityReviewLanguage = 'en' | 'hi' | 'mr' | 'hinglish';

export type QualityIssueType =
  | 'invented_claim'
  | 'contradiction'
  | 'repetition'
  | 'script_mismatch'
  | 'ai_cliche'
  | 'formatting_violation'
  | 'empty_output';

export interface QualityIssue {
  type: QualityIssueType;
  severity: 'error' | 'warning';
  message: string;
  evidence?: string;
}

export interface ReviewQualityReport {
  score: number;
  passed: boolean;
  language: QualityReviewLanguage;
  inventedClaimCount: number;
  contradictionCount: number;
  repetitionCount: number;
  scriptCompliant: boolean;
  clicheCount: number;
  groundedFactCount: number;
  autoRepaired: boolean;
  copiedReferenceCount?: number;
  ownerHallucinationCount?: number;
  originalityPassed?: boolean;
  issues: QualityIssue[];
}

export interface QualityValidationInput {
  reviewText: string;
  language: QualityReviewLanguage;
  businessName?: string;
  category?: string;
  ownerName?: string;
  servicesOffered?: string[];
  productsOffered?: string[];
  seoKeywords?: string[];
  responses: Array<{ question: string; answers: string[] }>;
  additionalComments?: string;
  previousDrafts?: string[];
  referenceReviews?: string[];
  autoRepaired?: boolean;
}

const DEVANAGARI_REGEX = /[\u0900-\u097F]/g;
const LATIN_WORD_REGEX = /[A-Za-z]+/g;

const BANNED_AI_CLICHES = [
  'absolutely amazing experience',
  'absolutely delightful',
  'delightful experience',
  'amazing experience',
  'truly amazing',
  'exceptional hospitality',
  'outstanding hospitality',
  'exceptional service',
  'outstanding service',
  'perfect blend',
  'epitome of excellence',
  'exceeded all expectations',
  'exceeded my expectations',
  'beyond expectations',
  'hidden gem',
  'must-visit destination',
  'must-visit',
  'must visit',
  'highly recommended to everyone',
  'would highly recommend',
  'highly recommended',
  'cannot recommend enough',
  'can not recommend enough',
  'one of the best places ever',
  'overall experience was amazing',
  'overall customer experience',
  'top-notch',
  'top notch',
  'world-class',
  'seamless experience',
  'truly unforgettable',
  'unforgettable experience',
  'everything was perfect',
  'everything was just perfect',
  'zero complaints',
  'no complaints at all',
  'well-organized process',
  'from start to finish',
  'well-coordinated',
  'overseen smoothly',
  'clear guidance regarding',
  'stood out nicely',
  'both the quality of work and',
  'overall pace felt',
  'upkeep looked neglected',
  'dedicated team',
  'a perfect blend',
  'must-visit destination',
  'nothing felt rushed',
  'warm without being pushy',
  'walked out feeling pleased',
  'everything was simple and clear',
  'everything was kept simple and clear',
  'kept everything simple and clear',
];

const HINGLISH_STIFF_VOCAB = [
  'cuisine',
  'hospitality',
  'personnel',
  'establishment',
  'assistance',
  'satisfactory',
  'remarkable',
  'hassle-free',
  'extremely satisfied',
  'exquisite',
  'impeccable',
  'delectable',
  'extraordinary',
  'unparalleled',
  'stellar',
  'phenomenal',
  'once again',
];

const UNGROUNDED_SPECIFIC_TERMS = [
  'biryani',
  'paneer',
  'butter chicken',
  'pasta',
  'pizza',
  'burger',
  'coffee',
  'latte',
  'dessert',
  'haircut',
  'keratin',
  'balayage',
  'manicure',
  'pedicure',
  'facial',
  'massage',
  'sauna',
  'parking',
  'valet',
  'wifi',
  'wi-fi',
  'delivery',
  'wheelchair',
  'discount',
  'coupon',
];

const MONEY_CLAIM_PATTERNS = [
  /₹\s*\d+/i,
  /\$\s*\d+/i,
  /\brs\.?\s*\d+/i,
  /\brupees\b/i,
  /\bcheap\b/i,
  /\boverpriced\b/i,
  /\bpaisa vasool\b/i,
  /\baffordable\b/i,
  /\bworth the price\b/i,
  /\bworth every penny\b/i,
];

const HINGLISH_ROMAN_MARKERS = [
  'tha',
  'thi',
  'hai',
  'hain',
  'raha',
  'rahi',
  'aur',
  'bhi',
  'kaafi',
  'kafi',
  'bahut',
  'bohot',
  'accha',
  'acha',
  'badhiya',
  'badiya',
  'theek',
  'thaak',
  'thik',
  'dobara',
  'zaroor',
  'zarur',
  'pasand',
  'karunga',
  'karungi',
  'aayenge',
  'ayenge',
  'yahan',
  'yaha',
  'thoda',
  'thodi',
  'lekin',
  'zyada',
  'jyada',
  'sab',
  'ekdum',
  'bilkul',
  'nahi',
  'nahin',
  'mast',
  'maza',
  'khush',
  'jagah',
  'khana',
  'dikkat',
  'bina',
  'bhai',
  'yaar',
  'gaya',
  'gayi',
  'laga',
  'lagi',
  'pada',
  'jaldi',
  'sahi',
  'bura',
  'khaas',
  'utna',
  'sach',
  'kahun',
  'toh',
  'kul',
  'milakar',
  'anubhav',
  'tajurba',
  'karmchari',
  'sewa',
  'madad',
  'bartaav',
  'mahaul',
  'daam',
  'safai',
  'kamra',
  'suvidhayein',
  'aaramdayak',
  'aasaan',
  'aasani',
  'niraash',
  'jaane',
  'layak',
  'pakka',
  'paise',
  'vasool',
  'logon',
  'wahan',
  'cheezein',
  'behtar',
  'shuruaat',
  'ummeed',
  'mann',
  'prakriya',
  'swaad',
  'gunvatta',
  'hisaab',
  'mila',
  'jula',
  'nikla',
  'alag',
  'lagta',
  'bhot',
  'bohot',
  'ekdm',
  'idhr',
  'idhrich',
  'idhar',
  'hogya',
  'hogye',
  'agaya',
  'rha',
  'acha',
  'muje',
  'kia',
  'masttt',
  'bhari',
  'kadak',
  'kadakkk',
  'jhakaas',
  'majja',
  'mai',
  'apun',
  'bhendi',
  'bachi',
  're',
  'arey',
  'areyyy',
  'bhaiii',
  'yaarrr',
  'samjhaya',
  'karwaya',
  'aane',
  'jaane',
];

const ROMAN_HINDI_DISALLOWED_ENGLISH = new Set([
  'honestly',
  'overall',
  'experience',
  'service',
  'services',
  'behaviour',
  'behavior',
  'food',
  'quality',
  'ambience',
  'ambiance',
  'location',
  'price',
  'pricing',
  'value',
  'money',
  'clean',
  'cleanliness',
  'hygiene',
  'booking',
  'checkin',
  'checkout',
  'room',
  'rooms',
  'stay',
  'facilities',
  'facility',
  'support',
  'helpful',
  'help',
  'comfortable',
  'convenient',
  'satisfied',
  'disappointed',
  'disappointing',
  'amazing',
  'excellent',
  'average',
  'poor',
  'recommended',
  'recommend',
  'definitely',
  'worth',
  'good',
  'great',
  'bad',
  'nice',
  'quick',
  'fast',
  'slow',
  'time',
  'wait',
  'waiting',
  'visit',
  'visited',
  'place',
  'team',
  'repair',
  'delivery',
  'clearly',
  'communication',
  'concierge',
  'doctor',
  'hospital',
  'clinic',
  'salon',
  'hotel',
  'restaurant',
  'workout',
  'gym',
  'everything',
  'nothing',
  'best',
  'worst',
  'perfect',
  'wonderful',
  'awesome',
  'super',
  'okay',
  'fine',
  'friendly',
  'polite',
  'courteous',
  'skilled',
  'fresh',
  'tasty',
  'taste',
  'quantity',
  'issue',
  'problem',
  'easily',
  'really',
  'very',
  'was',
  'were',
  'the',
  'and',
  'but',
  'with',
  'for',
  'from',
  'they',
  'their',
  'this',
  'that',
  'here',
  'there',
]);

const POSITIVE_INPUT_CUES = [
  'excellent',
  'very good',
  'great',
  'good',
  'quick',
  'fast',
  'friendly',
  'helpful',
  'clean',
  'spotless',
  'fresh',
  'flavorful',
  'warm',
  'courteous',
  'skilled',
  'yes',
  'definitely',
];

const NEGATIVE_OR_MIXED_INPUT_CUES = [
  'poor',
  'bad',
  'slow',
  'average',
  'okay',
  'ok',
  'delayed',
  'wait',
  'long',
  'rude',
  'cold',
  'noisy',
  'crowded',
  'expensive',
  'underwhelming',
  'could be better',
  'needs improvement',
];

function tokenizeNormalized(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

function jaccardSimilarity(a: string, b: string): number {
  const setA = new Set(tokenizeNormalized(a));
  const setB = new Set(tokenizeNormalized(b));
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function findCopiedNgramPhrase(candidate: string, reference: string, minWords = 6): string | null {
  const candWords = tokenizeNormalized(candidate);
  const refWords = tokenizeNormalized(reference);
  if (candWords.length < minWords || refWords.length < minWords) return null;
  const refShingles = new Set<string>();
  for (let i = 0; i <= refWords.length - minWords; i += 1) {
    refShingles.add(refWords.slice(i, i + minWords).join(' '));
  }
  for (let i = 0; i <= candWords.length - minWords; i += 1) {
    const shingle = candWords.slice(i, i + minWords).join(' ');
    if (refShingles.has(shingle)) return shingle;
  }
  return null;
}

export function validateReviewQuality(input: QualityValidationInput): ReviewQualityReport {
  const reviewText = (input.reviewText || '').trim();
  const language = input.language || 'en';
  const issues: QualityIssue[] = [];

  if (!reviewText) {
    return {
      score: 0,
      passed: false,
      language,
      inventedClaimCount: 0,
      contradictionCount: 0,
      repetitionCount: 0,
      scriptCompliant: false,
      clicheCount: 0,
      groundedFactCount: 0,
      autoRepaired: Boolean(input.autoRepaired),
      issues: [
        {
          type: 'empty_output',
          severity: 'error',
          message: 'Generated review text is empty.',
        },
      ],
    };
  }

  const lowerReview = reviewText.toLowerCase();
  const inputChunks: string[] = [];
  for (const r of input.responses || []) {
    if (r?.question) inputChunks.push(r.question);
    if (Array.isArray(r?.answers)) inputChunks.push(...r.answers);
  }
  if (input.additionalComments) inputChunks.push(input.additionalComments);
  const userFactsCorpus = inputChunks.join(' ').toLowerCase();
  const offeredContextCorpus = [
    ...(Array.isArray(input.servicesOffered) ? input.servicesOffered : []),
    ...(Array.isArray(input.productsOffered) ? input.productsOffered : []),
    ...(Array.isArray(input.seoKeywords) ? input.seoKeywords : []),
  ]
    .join(' ')
    .toLowerCase();
  const fullContextCorpus = `${userFactsCorpus} ${(input.businessName || '').toLowerCase()} ${(input.category || '').toLowerCase()} ${offeredContextCorpus}`;

  // 1. Grounded fact count
  const groundedFacts = new Set<string>();
  for (const r of input.responses || []) {
    for (const ans of r.answers || []) {
      const words = tokenizeNormalized(ans).filter((w) => w.length >= 3);
      if (words.some((w) => lowerReview.includes(w))) {
        groundedFacts.add(ans.trim());
      }
    }
  }
  if (input.additionalComments && input.additionalComments.trim().length > 2) {
    const commentWords = tokenizeNormalized(input.additionalComments).filter((w) => w.length >= 4);
    if (commentWords.some((w) => lowerReview.includes(w))) {
      groundedFacts.add('customer_comment');
    }
  }

  // 2. Script compliance check
  let scriptCompliant = true;
  const devanagariMatches = reviewText.match(DEVANAGARI_REGEX) || [];
  const latinWords = reviewText.match(LATIN_WORD_REGEX) || [];
  const latinChars = latinWords.join('').length;
  const totalScriptChars = devanagariMatches.length + latinChars;

  if (language === 'hi' || language === 'mr') {
    const devanagariRatio = totalScriptChars > 0 ? devanagariMatches.length / totalScriptChars : 0;
    if (devanagariMatches.length < 6 || devanagariRatio < 0.45) {
      scriptCompliant = false;
      issues.push({
        type: 'script_mismatch',
        severity: 'error',
        message: `${language === 'hi' ? 'Hindi' : 'Marathi'} review must be written primarily in Devanagari script.`,
        evidence: reviewText.slice(0, 80),
      });
    }
  } else if (language === 'hinglish') {
    if (devanagariMatches.length > 0) {
      scriptCompliant = false;
      issues.push({
        type: 'script_mismatch',
        severity: 'error',
        message: 'Roman Hindi review must use English letters only (no Devanagari script).',
        evidence: devanagariMatches.slice(0, 6).join(''),
      });
    } else if (latinChars < 10) {
      scriptCompliant = false;
      issues.push({
        type: 'script_mismatch',
        severity: 'error',
        message: 'Roman Hindi review must contain readable Roman-script words.',
      });
    } else {
      const businessNameTokens = new Set(tokenizeNormalized(input.businessName || ''));
      const reviewWords = tokenizeNormalized(reviewText);
      const hasHindiMarker = reviewWords.some((w) => HINGLISH_ROMAN_MARKERS.includes(w));
      if (!hasHindiMarker && reviewWords.length >= 6) {
        scriptCompliant = false;
        issues.push({
          type: 'script_mismatch',
          severity: 'error',
          message: 'Output did not use natural everyday Roman Hindi phrasing.',
          evidence: reviewText.slice(0, 90),
        });
      }

      const disallowedEnglishFound = Array.from(
        new Set(
          reviewWords.filter(
            (w) => ROMAN_HINDI_DISALLOWED_ENGLISH.has(w) && !businessNameTokens.has(w),
          ),
        ),
      );
      if (/\bcheck-in\b|\bcheck-out\b/i.test(lowerReview)) {
        disallowedEnglishFound.push('check-in/check-out');
      }
      if (disallowedEnglishFound.length > 0) {
        scriptCompliant = false;
        issues.push({
          type: 'script_mismatch',
          severity: 'error',
          message: `Roman Hindi review must not contain English vocabulary (${disallowedEnglishFound.slice(0, 4).join(', ')}). Use everyday Hindi words in English letters instead.`,
          evidence: disallowedEnglishFound.slice(0, 4).join(', '),
        });
      }
    }
  } else if (language === 'en') {
    if (devanagariMatches.length > 0) {
      scriptCompliant = false;
      issues.push({
        type: 'script_mismatch',
        severity: 'error',
        message: 'English review contains Devanagari script characters.',
      });
    }
  }

  // 3. Invented claims detection
  let inventedClaimCount = 0;
  const userMentionedPrice =
    /price|value|money|cost|cheap|expensive|budget|affordable|rate|bill|charges|₹|\$|rs/i.test(
      userFactsCorpus,
    );
  if (!userMentionedPrice) {
    for (const pattern of MONEY_CLAIM_PATTERNS) {
      const m = reviewText.match(pattern);
      if (m) {
        inventedClaimCount += 1;
        issues.push({
          type: 'invented_claim',
          severity: 'error',
          message: 'Review mentioned pricing or money claims not present in customer feedback.',
          evidence: m[0],
        });
        break;
      }
    }
  }

  for (const term of UNGROUNDED_SPECIFIC_TERMS) {
    const regex = new RegExp(`\\b${term.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`, 'i');
    if (regex.test(lowerReview) && !regex.test(fullContextCorpus)) {
      inventedClaimCount += 1;
      issues.push({
        type: 'invented_claim',
        severity: 'error',
        message: `Mentioned "${term}" which did not appear in customer answers or business context.`,
        evidence: term,
      });
      if (inventedClaimCount >= 3) break;
    }
  }

  // 4. AI cliché & formal/corporate jargon detection
  let clicheCount = 0;
  for (const phrase of BANNED_AI_CLICHES) {
    if (lowerReview.includes(phrase)) {
      clicheCount += 1;
      issues.push({
        type: 'ai_cliche',
        severity: 'warning',
        message: `Avoid generic AI phrase "${phrase}" so the review reads naturally.`,
        evidence: phrase,
      });
    }
  }

  if (language === 'hinglish') {
    for (const stiffWord of HINGLISH_STIFF_VOCAB) {
      const stiffRegex = new RegExp(`\\b${stiffWord.replace(/\s+/g, '\\s+')}\\b`, 'i');
      if (stiffRegex.test(lowerReview) && !stiffRegex.test(userFactsCorpus)) {
        clicheCount += 1;
        issues.push({
          type: 'ai_cliche',
          severity: 'warning',
          message: `Prefer simple Hinglish wording instead of formal/corporate term "${stiffWord}".`,
          evidence: stiffWord,
        });
      }
    }
  }

  // 4b. Output formatting & meta-output rules (no hashtags, emojis unless in user note, titles, or "human-written" claims)
  const hashtagMatch = reviewText.match(/(?:^|\s)(#[\p{L}\p{N}_]+)/u);
  if (hashtagMatch) {
    issues.push({
      type: 'formatting_violation',
      severity: 'warning',
      message: 'Review should not contain hashtags.',
      evidence: hashtagMatch[1],
    });
  }

  const userCommentHasEmoji = Boolean(
    input.additionalComments && /\p{Extended_Pictographic}/u.test(input.additionalComments),
  );
  const emojiMatch = reviewText.match(/\p{Extended_Pictographic}/u);
  if (emojiMatch && !userCommentHasEmoji) {
    issues.push({
      type: 'formatting_violation',
      severity: 'warning',
      message: 'Do not include emojis unless explicitly requested by the customer.',
      evidence: emojiMatch[0],
    });
  }

  const metaOrTitleMatch = reviewText.match(
    /^(?:#+\s|\*\*[^*\n]+\*\*|(?:review|title)\s*:|here(?:'s| is)\s+(?:a|your)\s+review)/i,
  );
  if (metaOrTitleMatch) {
    issues.push({
      type: 'formatting_violation',
      severity: 'warning',
      message: 'Review output should not include a title, markdown header, or explanation preamble.',
      evidence: metaOrTitleMatch[0].slice(0, 40),
    });
  }

  const humanClaimMatch = reviewText.match(
    /\b(human-written|written by a human|not ai[- ]generated|as a human customer)\b/i,
  );
  if (humanClaimMatch) {
    issues.push({
      type: 'formatting_violation',
      severity: 'error',
      message: 'Output must never claim to be human-written.',
      evidence: humanClaimMatch[0],
    });
  }

  // 4c. Version 2.0 Minimal punctuation & robotic sentence construction checks
  if (language === 'hinglish') {
    const ellipsisMatches = reviewText.match(/\.{3,}|…/g) || [];
    if (/;|!{2,}|\?{2,}|!\?|\?!/.test(reviewText) || ellipsisMatches.length > 2) {
      issues.push({
        type: 'formatting_violation',
        severity: 'warning',
        message: 'Keep Hinglish punctuation minimal (avoid semicolons, repeated exclamation marks, or too many ellipses).',
      });
    }

    const roboticSentences = reviewText
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter((s) => /\b(?:was|were|is|are)\s+(?:good|bad|average|okay|great|satisfactory|nice)\b/i.test(s) && s.split(/\s+/).length <= 6);
    if (roboticSentences.length >= 3) {
      clicheCount += 1;
      issues.push({
        type: 'ai_cliche',
        severity: 'warning',
        message: 'Combine points into natural Hinglish flow instead of repeating short "X was good" template sentences.',
        evidence: roboticSentences.slice(0, 3).join('. '),
      });
    }
  }

  // 5. Contradiction detection
  let contradictionCount = 0;
  const hasNegativeOrMixedInput = NEGATIVE_OR_MIXED_INPUT_CUES.some((cue) =>
    userFactsCorpus.includes(cue),
  );
  const hasPositiveInput = POSITIVE_INPUT_CUES.some((cue) => userFactsCorpus.includes(cue));

  // Return visit negative check
  const returnVisitNo = (input.responses || []).some(
    (r) =>
      /return|visit again|come back|recommend/i.test(r.question) &&
      r.answers.some((a) => /^(no|unlikely|not sure|never)$/i.test(a.trim())),
  );
  if (
    returnVisitNo &&
    /\b(definitely come back|definitely return|dobara zaroor|dobara visit|will visit again|पुन्हा नक्की येईन|दोबारा ज़रूर)\b/i.test(
      lowerReview,
    )
  ) {
    contradictionCount += 1;
    issues.push({
      type: 'contradiction',
      severity: 'error',
      message: 'Draft promised a return visit even though the customer did not select Yes to returning.',
    });
  }

  // Overall positive input but strongly negative output
  if (hasPositiveInput && !hasNegativeOrMixedInput) {
    const negOutMatch = lowerReview.match(
      /\b(terrible|horrible|worst|pathetic|waste of money|rude staff|never coming back|disappointed)\b/i,
    );
    if (negOutMatch) {
      contradictionCount += 1;
      issues.push({
        type: 'contradiction',
        severity: 'error',
        message: 'Draft introduced negative complaints despite positive customer feedback.',
        evidence: negOutMatch[0],
      });
    }
  }

  // Negative/mixed/average input glossed over as "flawless / excellent / no complaints"
  if (hasNegativeOrMixedInput) {
    const glossOverMatch = lowerReview.match(
      /\b(flawless|no complaints|nothing wrong|everything was perfect|zero flaws|ekdum perfect|best place ever)\b/i,
    );
    if (glossOverMatch) {
      contradictionCount += 1;
      issues.push({
        type: 'contradiction',
        severity: 'error',
        message: 'Draft claimed perfection while ignoring average or slow feedback from the customer.',
        evidence: glossOverMatch[0],
      });
    }
  }

  // If customer explicitly rated something average/okay/poor without saying excellent, do not inflate it to excellent/best ever
  const hasAverageOrPoorInput = /\b(average|okay|ok|poor|bad|disappointing)\b/i.test(userFactsCorpus);
  const userSaidExcellent = /\b(excellent|zabardast|best)\b/i.test(userFactsCorpus);
  if (hasAverageOrPoorInput && !userSaidExcellent) {
    const inflatedMatch = lowerReview.match(/\b(excellent|laajawab|superb|best ever|outstanding)\b/i);
    if (inflatedMatch) {
      contradictionCount += 1;
      issues.push({
        type: 'contradiction',
        severity: 'error',
        message: 'Draft exaggerated average or sub-par feedback into "excellent/outstanding".',
        evidence: inflatedMatch[0],
      });
    }
  }

  // 6. Repetition detection (within draft + across previous drafts)
  let repetitionCount = 0;
  const words = tokenizeNormalized(reviewText);
  if (words.length >= 9) {
    const trigramCounts = new Map<string, number>();
    for (let i = 0; i <= words.length - 3; i += 1) {
      const tri = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
      trigramCounts.set(tri, (trigramCounts.get(tri) || 0) + 1);
    }
    for (const [tri, count] of trigramCounts.entries()) {
      if (count >= 2) {
        repetitionCount += 1;
        issues.push({
          type: 'repetition',
          severity: 'warning',
          message: `Repeated phrase "${tri}" (${count}x) inside the same draft.`,
          evidence: tri,
        });
        break;
      }
    }
  }

  const sentences = reviewText
    .split(/[.!?।]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);
  if (sentences.length >= 2) {
    let foundDuplicateSentence = false;
    for (let i = 0; i < sentences.length && !foundDuplicateSentence; i += 1) {
      for (let j = i + 1; j < sentences.length; j += 1) {
        if (jaccardSimilarity(sentences[i], sentences[j]) > 0.72) {
          repetitionCount += 1;
          foundDuplicateSentence = true;
          issues.push({
            type: 'repetition',
            severity: 'warning',
            message: 'Two sentences in the draft express nearly identical wording.',
            evidence: sentences[j].slice(0, 60),
          });
          break;
        }
      }
    }
  }

  if (Array.isArray(input.previousDrafts)) {
    for (const prev of input.previousDrafts) {
      if (!prev || !prev.trim()) continue;
      if (jaccardSimilarity(reviewText, prev) > 0.78) {
        repetitionCount += 1;
        issues.push({
          type: 'repetition',
          severity: 'warning',
          message: 'Regenerated draft closely mirrors a previous variation.',
        });
        break;
      }
    }
  }

  // 5. Reference review zero-copying originality check
  let copiedReferenceCount = 0;
  if (Array.isArray(input.referenceReviews)) {
    for (const refText of input.referenceReviews) {
      if (!refText || !refText.trim()) continue;
      const copiedPhrase = findCopiedNgramPhrase(reviewText, refText, 6);
      const sim = jaccardSimilarity(reviewText, refText);
      if (copiedPhrase || sim > 0.65) {
        copiedReferenceCount += 1;
        repetitionCount += 1;
        issues.push({
          type: 'repetition',
          severity: 'error',
          message: 'Draft reused wording from a reference review instead of composing independently.',
          evidence: copiedPhrase || refText.slice(0, 60),
        });
        break;
      }
    }
  }

  // 6. Owner Name Intelligence check: never invent personal owner interaction
  let ownerHallucinationCount = 0;
  const trimmedOwner = (input.ownerName || '').trim();
  if (trimmedOwner.length >= 2) {
    const ownerTokens = trimmedOwner
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 3);
    const fullBizLower = (input.businessName || '').toLowerCase();
    for (const token of ownerTokens) {
      // Skip if owner's name is also part of the business's own brand name
      if (fullBizLower.includes(token)) continue;
      const escaped = token.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
      const tokenRegex = new RegExp(`\\b${escaped}\\b`, 'i');
      if (tokenRegex.test(lowerReview) && !tokenRegex.test(userFactsCorpus)) {
        ownerHallucinationCount += 1;
        inventedClaimCount += 1;
        issues.push({
          type: 'invented_claim',
          severity: 'error',
          message: `Mentioned owner "${trimmedOwner}" even though customer feedback did not mention interacting with the owner.`,
          evidence: token,
        });
        break;
      }
    }
  }

  // 7. Unsupported superlative SEO hype check
  const DISALLOWED_SUPERLATIVE_PATTERNS = [
    /\btop-rated\b/i,
    /\bnumber one\b/i,
    /\bmost popular\b/i,
    /#1\b/i,
    /\bbest\s+(?:in|out there|salon|studio|restaurant|clinic|hotel|place)\b/i,
  ];
  for (const supPattern of DISALLOWED_SUPERLATIVE_PATTERNS) {
    const supMatch = reviewText.match(supPattern);
    if (supMatch && !supPattern.test(userFactsCorpus)) {
      inventedClaimCount += 1;
      issues.push({
        type: 'invented_claim',
        severity: 'error',
        message: 'Avoid unsupported superlative claims like "best", "top-rated", "number one", or "most popular".',
        evidence: supMatch[0],
      });
      break;
    }
  }

  // Score calculation
  let score = 100;
  for (const issue of issues) {
    if (issue.severity === 'error') {
      score -= 28;
    } else {
      score -= 12;
    }
  }
  score = Math.max(0, Math.min(100, score));
  const hasErrors = issues.some((i) => i.severity === 'error');
  const passed = !hasErrors && score >= 75;
  const originalityPassed = copiedReferenceCount === 0 && repetitionCount === 0;

  return {
    score,
    passed,
    language,
    inventedClaimCount,
    contradictionCount,
    repetitionCount,
    scriptCompliant,
    clicheCount,
    groundedFactCount: groundedFacts.size,
    autoRepaired: Boolean(input.autoRepaired),
    copiedReferenceCount,
    ownerHallucinationCount,
    originalityPassed,
    issues,
  };
}

export interface CuratedExampleLike {
  language: QualityReviewLanguage;
  category?: string;
  responsesSummary: string;
  additionalComments?: string;
  finalReview: string;
}

export function formatConsentedDatasetAsJsonl(examples: CuratedExampleLike[]): string {
  return examples
    .filter((ex) => ex && ex.finalReview && ex.responsesSummary)
    .map((ex) => {
      const userPrompt = [
        `Language: ${ex.language}`,
        ex.category ? `Category: ${ex.category}` : '',
        `Customer Feedback:\n${ex.responsesSummary}`,
        ex.additionalComments ? `Additional Comment: "${ex.additionalComments}"` : '',
      ]
        .filter(Boolean)
        .join('\n');
      return JSON.stringify({
        contents: [
          { role: 'user', parts: [{ text: userPrompt }] },
          { role: 'model', parts: [{ text: JSON.stringify({ review: ex.finalReview }) }] },
        ],
      });
    })
    .join('\n');
}
