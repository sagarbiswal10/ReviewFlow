import type { QualityReviewLanguage } from './reviewQualityCore.js';

export type FallbackReviewStyle = 'short' | 'detailed' | 'professional';

export type FallbackSentimentLevel =
  | 'very_positive'
  | 'positive'
  | 'neutral'
  | 'mixed'
  | 'negative'
  | 'very_negative';

export interface FallbackReviewInput {
  businessName: string;
  category?: string;
  subcategoryName?: string;
  businessDescription?: string;
  responses: Array<{ question: string; answers: string[] }>;
  additionalComments?: string;
  style: FallbackReviewStyle;
  language: QualityReviewLanguage;
  variationSeed?: number;
  servicesOffered?: string[];
  productsOffered?: string[];
  seoKeywords?: string[];
  selectedOptionCount?: number;
}

export interface FallbackReviewOutput {
  reviewText: string;
  script: 'roman' | 'devanagari';
  sentiment: FallbackSentimentLevel;
  groundedFacts: string[];
  keywordsUsed: string[];
}

const VERY_POSITIVE_TERMS = [
  'excellent',
  'awesome',
  'fantastic',
  'loved',
  'love it',
  'outstanding',
  'superb',
  'great',
  'wonderful',
  'amazing',
  'best',
  '5 star',
  '5/5',
  'very good',
  'very happy',
  'very satisfied',
  'highly satisfied',
  'definitely',
  'delicious',
  'fresh',
  'friendly',
  'polite',
  'clean',
  'quick',
  'fast',
  'helpful',
  'comfortable',
  'professional',
  'bahut accha',
  'bohot accha',
  'shandar',
  'jabardast',
];

const POSITIVE_TERMS = [
  'good',
  'nice',
  'pleasant',
  'smooth',
  'warm',
  'attentive',
  'neat',
  'tidy',
  'prompt',
  'welcoming',
  'happy',
  'satisfied',
  'tasty',
  'cozy',
  'calm',
  'relaxing',
  'reliable',
  'helpful',
  'courteous',
  'accha',
  'badiya',
  'badhiya',
  'sahi',
];

const NEUTRAL_TERMS = [
  'average',
  'okay',
  'ok',
  'decent',
  'fine',
  'moderate',
  'normal',
  'ordinary',
  'theek',
  'thik',
  'chal gaya',
  'so-so',
  'nothing special',
];

const NEGATIVE_TERMS = [
  'bad',
  'poor',
  'slow',
  'rude',
  'dirty',
  'unclean',
  'cold',
  'stale',
  'late',
  'delay',
  'delayed',
  'wait',
  'long wait',
  'noisy',
  'unhelpful',
  'disappoint',
  'disappointed',
  'disappointing',
  'not good',
  'needs improvement',
  'could be better',
  'underwhelming',
  'issue',
  'problem',
  'kharab',
  'bura',
  'ganda',
];

const VERY_NEGATIVE_TERMS = [
  'terrible',
  'horrible',
  'worst',
  'awful',
  'unacceptable',
  'never again',
  'waste',
  'very bad',
  'very poor',
  'extremely bad',
  'disgusting',
  'pathetic',
  '1 star',
  '1/5',
  'bahut kharab',
  'bilkul accha nahi',
];

const TRIVIAL_ANSWERS = new Set([
  'yes',
  'no',
  'maybe',
  'n/a',
  'na',
  'none',
  'other',
  'ok',
  'okay',
]);

function stripLeadingDecorations(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
    .replace(/^[\s\-–—•*:]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSentenceEnd(text: string, devanagari = false): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  if (/[.!?।]$/.test(trimmed)) return trimmed;
  return `${trimmed}${devanagari ? '।' : '.'}`;
}

function classifySentiment(
  responses: Array<{ question: string; answers: string[] }>,
  additionalComments: string,
): FallbackSentimentLevel {
  const combined = [
    ...responses.flatMap((r) => r.answers),
    additionalComments,
  ]
    .join(' ')
    .toLowerCase();

  // Explicit 1-5 Star Rating anchors the tone cleanly (§2, §4)
  if (/\b1\s*star\b|\bvery\s+dissatisfied\b/.test(combined)) return 'very_negative';
  if (/\b2\s*stars?\b|\bdissatisfied\b/.test(combined)) return 'negative';
  if (/\b3\s*stars?\b|\baverage\s*\/\s*mixed\b/.test(combined)) return 'mixed';

  let veryPos = 0;
  let pos = 0;
  let neu = 0;
  let neg = 0;
  let veryNeg = 0;

  for (const term of VERY_NEGATIVE_TERMS) {
    if (combined.includes(term)) veryNeg += 1;
  }
  for (const term of NEGATIVE_TERMS) {
    if (combined.includes(term)) neg += 1;
  }
  for (const term of NEUTRAL_TERMS) {
    if (combined.includes(term)) neu += 1;
  }
  for (const term of VERY_POSITIVE_TERMS) {
    if (combined.includes(term)) veryPos += 1;
  }
  for (const term of POSITIVE_TERMS) {
    if (combined.includes(term)) pos += 1;
  }

  const totalPos = veryPos + pos;
  const totalNeg = veryNeg + neg;

  if (totalPos > 0 && totalNeg > 0) return 'mixed';
  if (veryNeg > 0) return 'very_negative';
  if (totalNeg > 0) return 'negative';
  if (neu > 0 && totalPos === 0) return 'neutral';
  if (veryPos >= 2) return 'very_positive';
  if (totalPos > 0) return 'positive';
  return 'positive';
}

function extractHighlights(
  responses: Array<{ question: string; answers: string[] }>,
): { cleanAnswers: string[]; groundedFacts: string[]; totalOptionCount: number } {
  const seen = new Set<string>();
  const cleanAnswers: string[] = [];
  const groundedFacts: string[] = [];
  let totalOptionCount = 0;

  for (const r of responses) {
    const cleanQ = stripLeadingDecorations(r.question);
    const cleaned = r.answers
      .map((a) => stripLeadingDecorations(a))
      .filter((a) => a.length > 0);
    totalOptionCount += cleaned.length;

    for (const ans of cleaned) {
      const lower = ans.toLowerCase();
      if (!seen.has(lower) && !TRIVIAL_ANSWERS.has(lower)) {
        seen.add(lower);
        cleanAnswers.push(ans);
      }
    }

    if (cleaned.length > 0) {
      groundedFacts.push(
        cleanQ ? `${cleanQ}: ${cleaned.join(', ')}`.slice(0, 120) : cleaned.join(', ').slice(0, 120),
      );
    }
  }

  return {
    cleanAnswers: cleanAnswers.slice(0, 8),
    groundedFacts: groundedFacts.slice(0, 10),
    totalOptionCount,
  };
}

function joinNaturalList(items: string[], conjunction: string): string {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} ${conjunction} ${items[1]}`;
  return `${items.slice(0, -1).join(', ')} ${conjunction} ${items[items.length - 1]}`;
}

function lowercaseInitialIfPhrase(phrase: string): string {
  if (!phrase) return '';
  // Keep acronyms and Title Case product names (e.g. "Mexican Salad") intact.
  if (/^[A-Z]{2,}/.test(phrase) || /\s[A-Z][a-z]/.test(phrase)) return phrase;
  return phrase.charAt(0).toLowerCase() + phrase.slice(1);
}

const HUMAN_FEEL_PATTERN =
  /\.\.\.|sooo|reallyy|niiiice|superr|honestlyy|didn't|wasn't|it's|don't|couldn't|i'm|i've/i;

/** Short drafts must still read like a person typing on a phone: guarantee one soft pause. */
function ensureHumanTypingFeel(text: string): string {
  if (!text || HUMAN_FEEL_PATTERN.test(text)) return text;
  return text.replace(/^(\S+(?:\s+\S+){2,}?)\.(\s|$)/, '$1...$2');
}

function pickBySeed<T>(items: T[], seed: number): T {
  const idx = Math.abs(Math.floor(seed) || 1) % items.length;
  return items[idx];
}

const BARE_SENTIMENT_WORDS = new Set([
  'good', 'very good', 'great', 'awesome', 'excellent', 'nice', 'amazing', 'fantastic', 'wonderful',
  'fine', 'okay', 'ok', 'decent', 'average', 'normal', 'mixed', 'bad', 'very bad', 'poor', 'very poor',
]);

function pickContextualProduct(
  productsOffered: string[] | undefined,
  highlights: string[],
  seed: number,
): string {
  const cleanProducts = (Array.isArray(productsOffered) ? productsOffered : [])
    .map((p) => p.trim())
    .filter((p) => p.length >= 2);
  if (cleanProducts.length === 0) return '';
  const highlightCorpus = highlights.join(' ').toLowerCase();
  const matched = cleanProducts.filter((p) =>
    p
      .toLowerCase()
      .split(/\s+/)
      .some((tok) => tok.length >= 4 && highlightCorpus.includes(tok)),
  );
  const candidates = matched.length > 0 ? matched : cleanProducts;
  return pickBySeed(candidates, seed);
}

function pickCleanSeo(
  seoKeywords: string[] | undefined,
  seed: number,
): string {
  const banned = /\b(best|top-rated|top rated|number one|#1|no\.?\s*1|most popular|world class)\b/i;
  const clean = (Array.isArray(seoKeywords) ? seoKeywords : [])
    .map((k) => k.trim())
    .filter((k) => k.length >= 3 && !banned.test(k));
  if (clean.length === 0) return '';
  return pickBySeed(clean, seed);
}

function buildEnglishReview(
  businessName: string,
  highlights: string[],
  comment: string,
  sentiment: FallbackSentimentLevel,
  style: FallbackReviewStyle,
  seed: number,
  extraContext: {
    topProduct: string;
    seoPhrase: string;
    isExpanded: boolean;
  },
): string {
  const substantiveHighlights = highlights
    .map(lowercaseInitialIfPhrase)
    .filter((h) => !BARE_SENTIMENT_WORDS.has(h.trim().toLowerCase()));
  const topList = joinNaturalList(substantiveHighlights.slice(0, 3), 'and');
  const extraList = joinNaturalList(substantiveHighlights.slice(3, 7), 'and');
  const cleanComment = comment ? normalizeSentenceEnd(comment) : '';
  const isPositiveMood = sentiment === 'very_positive' || sentiment === 'positive';
  const effectiveDetailed = style === 'detailed' || extraContext.isExpanded;

  const openings: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      `Reallyyy happy with how everything went at ${businessName}... honestly lifted my mood today.`,
      `Sooo satisfied with my visit to ${businessName}... turned out nicer than I expected.`,
      `${businessName} did a superr job today, genuinely walked out with a big smile.`,
      `Glad I picked ${businessName}... left genuinely comforted and happy with how it went.`,
    ],
    positive: [
      `Pretty happy with my visit to ${businessName}...`,
      `Things went reallyy smoothly at ${businessName} and left a nice impression.`,
      `${businessName} worked out niiiice for me today.`,
      `Warm, easygoing experience at ${businessName}.`,
    ],
    neutral: [
      `Pretty decent overall at ${businessName}...`,
      `${businessName} was okay, nothing too special.`,
      `Things were alright overall at ${businessName}.`,
    ],
    mixed: [
      `Experience at ${businessName} felt a bit mixed...`,
      `Some parts were good at ${businessName}, while a couple things could be better.`,
      `${businessName} had good parts, though a few areas felt a bit slow.`,
    ],
    negative: [
      `Things at ${businessName} didn't go as well as I hoped...`,
      `Wasn't really satisfied with ${businessName} this time.`,
      `Honestly a bit disappointed with my visit to ${businessName}.`,
    ],
    very_negative: [
      `Wasn't happy with how things went at ${businessName}...`,
      `${businessName} fell pretty short of what I expected.`,
      `Left quite disappointed with ${businessName}.`,
    ],
  };

  const highlightLines = topList
    ? sentiment === 'negative' || sentiment === 'very_negative'
      ? [
          `Main issue for me was ${topList}.`,
          `What bothered me was ${topList}.`,
        ]
      : sentiment === 'mixed'
        ? [
            `Noticed ${topList}.`,
            `Here, ${topList}.`,
          ]
        : [
            `Reallyyy appreciated the ${topList}... you can feel the care put into it.`,
            `Was so pleased with ${topList}, everything felt genuinely welcoming.`,
            `What stood out right away was ${topList}.`,
          ]
    : [];

  const closings: Record<FallbackSentimentLevel, Record<FallbackReviewStyle, string[]>> = {
    very_positive: {
      short: [
        'Would go back again.',
        'Happy to come back next time.',
      ],
      detailed: [
        'Overall, felt genuinely worth it and I am definitely coming back soon.',
        'Walked away feeling really looked after, and I would gladly visit again.',
      ],
      professional: [
        'Steady work and polite people, happy to go back.',
        'Left really satisfied with both the warmth and consistency.',
      ],
    },
    positive: {
      short: [
        'Would visit again.',
        'Will probably come back.',
        'Good stuff, thanks team.',
        'Happy with it overall.',
      ],
      detailed: [
        'Overall, a warm and comfortable visit and I left happy.',
        'All in all, felt really comfortable here and happy to come back.',
        'Already planning to bring a friend along next time.',
        'Left with a good feeling and no complaints at all.',
        'Easy to see why people keep coming back here.',
      ],
      professional: [
        'Overall, a calm and steady experience.',
        'Everything went smoothly and matched what I needed.',
        'Reliable service and a courteous team, thank you.',
        'Consistent quality and a pleasant visit overall.',
      ],
    },
    neutral: {
      short: [
        'It worked fine overall.',
        'Fairly standard overall.',
      ],
      detailed: [
        'Nothing major went wrong, though a bit more care would make it nicer.',
        'Overall it was okay and got the basic job done.',
      ],
      professional: [
        'Overall it was okay and met basic needs.',
        'Straightforward visit with small room to improve.',
      ],
    },
    mixed: {
      short: [
        'Hope it feels smoother next time.',
        'Hope the weaker parts get better.',
      ],
      detailed: [
        'There are clear positives, and fixing a few small gaps would make it much nicer.',
        'Mixed overall, and sorting out the slower parts would help next time.',
      ],
      professional: [
        'A bit more steadiness across the board would make it much better.',
        'Smoothing out the weak spots would really help next time.',
      ],
    },
    negative: {
      short: [
        'Hope things go better next time.',
        'Hope these parts improve soon.',
      ],
      detailed: [
        'With a little more care on the basics, I hope things go smoother next time.',
        'Hope the team works on these points so future visits go much better.',
      ],
      professional: [
        'Hope to see these issues fixed for a smoother visit next time.',
        'Sharing this honestly in the hope that things improve soon.',
      ],
    },
    very_negative: {
      short: [
        'Hope things run much smoother next time.',
        'Hope they fix these issues soon.',
      ],
      detailed: [
        'With proper care on these points, I hope people have a much better experience next time.',
        'Sharing this honestly and hoping things improve a lot before my next visit.',
      ],
      professional: [
        'Sharing this feedback honestly in the hope of real improvements ahead.',
        'Hoping to see a much better experience next time around.',
      ],
    },
  };

  const parts: string[] = [pickBySeed(openings[sentiment], seed)];

  if (highlightLines.length > 0) {
    parts.push(pickBySeed(highlightLines, seed + 1));
  }

  if (cleanComment) {
    parts.push(cleanComment);
  }

  if (extraList && (style !== 'short' || effectiveDetailed)) {
    parts.push(
      sentiment === 'negative' || sentiment === 'very_negative'
        ? `On top of that, ${extraList} also stood out as an issue.`
        : `Also noticed ${extraList}, which made the whole experience feel even nicer.`,
    );
  }

  if (isPositiveMood && extraContext.topProduct && (style !== 'short' || effectiveDetailed || seed % 2 === 0)) {
    parts.push(
      pickBySeed(
        [
          `If you are coming for the first time, you must try their ${extraContext.topProduct}... honestly made the visit.`,
          `Definitely try the ${extraContext.topProduct} on your first visit, superr good.`,
          `Special shoutout to their ${extraContext.topProduct} — worth trying if it's your first time here.`,
        ],
        seed + 3,
      ),
    );
  }

  // SEO keyword is woven in only some of the time (detailed reviews more often) and with rotating phrasing.
  const seoAllowedThisTime = effectiveDetailed ? seed % 3 !== 0 : seed % 4 === 1;
  if (isPositiveMood && extraContext.seoPhrase && seoAllowedThisTime) {
    const seoClean = lowercaseInitialIfPhrase(extraContext.seoPhrase);
    if (!parts.join(' ').toLowerCase().includes(seoClean.toLowerCase())) {
      parts.push(
        pickBySeed(
          [
            `Easily one of the better places I have tried for ${seoClean}.`,
            `If you are around and need ${seoClean}, this one is worth a stop.`,
            `Good pick if you are looking for ${seoClean} nearby.`,
            `Friends keep asking me about ${seoClean} and I will point them here.`,
            `Solid choice for ${seoClean}, I will be back.`,
            `Made for a nice stop when you want ${seoClean}.`,
          ],
          seed + 7,
        ),
      );
    }
  }

  // Closers are optional for non-short drafts so reviews do not all end on the same note.
  const closerAllowed = style === 'short' ? parts.length < 2 : effectiveDetailed ? seed % 4 !== 2 : seed % 3 !== 1;
  if (closerAllowed || parts.length < 2) {
    parts.push(pickBySeed(closings[sentiment][effectiveDetailed ? 'detailed' : style], seed + 2));
  }

  return ensureHumanTypingFeel(parts.join(' ').replace(/\s+/g, ' ').trim());
}

function buildHinglishReview(
  businessName: string,
  comment: string,
  sentiment: FallbackSentimentLevel,
  style: FallbackReviewStyle,
  seed: number,
  extraContext: {
    topProduct: string;
    seoPhrase: string;
    isExpanded: boolean;
  },
): string {
  const isPositiveMood = sentiment === 'very_positive' || sentiment === 'positive';
  const effectiveDetailed = style === 'detailed' || extraContext.isExpanded;

  const openings: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      `${businessName} par aakar bhottt masttt laga... sach mai dil khush hogya.`,
      `${businessName} ka kaam ekdm kadakkk tha, bilkul jhakaas.`,
      `Pehli baar ${businessName} aya tha... aur sach mai mood ban gaya yaar.`,
    ],
    positive: [
      `${businessName} idhr kaam bhottt acha rha...`,
      `${businessName} par sab kuch ekdm masttt aur aaram se hogya.`,
      `${businessName} ka scene kaafi bhari aur sahi hai...`,
    ],
    neutral: [
      `${businessName} par kaam theek-thaak hogya... koi jhanjhat nahi rha.`,
      `${businessName} mai sab normal aur theek laga.`,
      `Bas chal gaya yaar, ${businessName} ka kaam theek tha.`,
    ],
    mixed: [
      `${businessName} mai kuch cheezein bhot achi thi... par kuch aur behtar ho sakti thi.`,
      `${businessName} par mera anubhav thoda mila-jula rha.`,
      `Ek baat hai... ${businessName} mai kuch baatein sahi lagi par thoda sudhaar zaroori hai.`,
    ],
    negative: [
      `${businessName} par kaam utna acha nahi laga yaar...`,
      `${businessName} mai isse behtar ummeed thi, sach mai maza nahi aya.`,
      `${businessName} par sach bolu toh kuch khaas nahi rha...`,
    ],
    very_negative: [
      `${businessName} par bhot hi kharab anubhav rha...`,
      `${businessName} mai bilkul acha nahi laga, kaafi niraash hogya.`,
      `Jaisa socha tha usse bilkul alag nikla ${businessName}... bhot bura laga.`,
    ],
  };

  const middles: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      'Staff ne ache se samjhaya aur jaisa bola tha waisa hi kia, bilkul ghai nahi dikhayi.',
      'Saaf-safai aur apnapan dono dekhkar dil khush hogya, poora kaam waqt par hogya.',
    ],
    positive: [
      'Idhr ka mahaul shaant tha aur logon ka bartaav bhot pyaar bhara laga.',
      'Sab kuch bina kisi dikkat ke aaram se nipat gaya.',
    ],
    neutral: [
      'Koi badi dikkat nahi hui par kuch alag bhi nahi laga.',
      'Aam taur par sab theek rha aur kaam nipat gaya.',
    ],
    mixed: [
      'Thoda aur dhyan diya jaye toh poora kaam aur kadak ho sakta hai.',
      'Kuch hisse pasand aye par baaki cheezon mai sudhaar chahiye.',
    ],
    negative: [
      'Idhr ki suvidha aur waqt par aur dhyan dene ki zaroorat hai.',
      'Agar buniyadi cheezon ko sudhara jaye toh behtar hoga.',
    ],
    very_negative: [
      'Idhr ke kaam aur dhyan dono mai kaafi kami mehsoos hui.',
      'Is tarah ke haal ke baad sudhaar bhot zaroori lagta hai.',
    ],
  };

  const closings: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      'Ab next time idhrich aane ka, bilkul sahi jagah hai.',
      'Sach mai dobara zaroor aana chahunga.',
    ],
    positive: [
      'Agli baar mauka mila toh idhr hi wapas aayenge.',
      'Kul milakar bhot acha laga, sahi hai.',
    ],
    neutral: ['Kul milakar theek rha.', 'Aam zaroorat ke liye jagah theek hai.'],
    mixed: [
      'Ummeed hai agli baar sab cheezein aur behtar milengi.',
      'Sudhaar hone par agli baar aur acha lagega.',
    ],
    negative: [
      'Ummeed hai aage is par dhyan diya jayega aur agli baar anubhav behtar hoga.',
      'Thode sudhaar ke saath agli baar acha hone ki ummeed hai.',
    ],
    very_negative: [
      'Ummeed hai in kamiyon ko jaldi sudhara jayega aur aage sab theek milega.',
      'Sudhaar ke saath aane wale waqt mai yeh jagah behtar ho sakti hai.',
    ],
  };

  const parts: string[] = [pickBySeed(openings[sentiment], seed)];
  if (comment) {
    parts.push(normalizeSentenceEnd(comment));
  } else {
    parts.push(pickBySeed(middles[sentiment], seed + 1));
  }
  if (isPositiveMood && extraContext.topProduct) {
    parts.push(
      `Agar pehli baar aa rhe ho toh ${extraContext.topProduct} zaroor try karna, swaad aur kaam dono ekdm jhakaas hain.`,
    );
  }
  if (effectiveDetailed) {
    parts.push(
      sentiment === 'negative' || sentiment === 'very_negative'
        ? 'Chhoti-chhoti baaton par dhyan dene se poori vyavastha kaafi sudhar sakti hai, isliye yeh baat share ki.'
        : 'Logon ka bartaav aur poori jagah ki safai dekhkar sach mai apnapan mehsoos hua, kisi ne bilkul jaldbazi nahi dikhayi.',
    );
  }
  if (isPositiveMood && extraContext.seoPhrase && (effectiveDetailed ? seed % 3 !== 0 : seed % 4 === 1)) {
    const seoClean = extraContext.seoPhrase;
    if (!parts.join(' ').toLowerCase().includes(seoClean.toLowerCase())) {
      parts.push(`${seoClean} ke liye bharosemand aur sahi jagah hai.`);
    }
  }
  if (style !== 'short' || effectiveDetailed || parts.length < 2) {
    parts.push(pickBySeed(closings[sentiment], seed + 2));
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function buildHindiReview(
  businessName: string,
  comment: string,
  sentiment: FallbackSentimentLevel,
  style: FallbackReviewStyle,
  seed: number,
  extraContext: {
    topProduct: string;
    seoPhrase: string;
    isExpanded: boolean;
  },
): string {
  const isPositiveMood = sentiment === 'very_positive' || sentiment === 'positive';
  const effectiveDetailed = style === 'detailed' || extraContext.isExpanded;

  const openings: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      `${businessName} में काम करवाके सही में मजा आ गया... मन बहुतत खुश हुआ।`,
      `${businessName} का काम एकदम मस्तत लगा, दिल खुश कर दिया।`,
      `क्या काम किया है भाईी ${businessName} में, एकदम जबरदस्त।`,
    ],
    positive: [
      `${businessName} में अनुभव बहुतत अच्छा लगा...`,
      `${businessName} का काम बढ़ियाा लगा, कोई झंझट नहीं हुई।`,
      `सही में ${businessName} में काम एकदम बढ़िया कर दिया।`,
    ],
    neutral: [
      `${businessName} में अनुभव ठीक-ठाक रहा...`,
      `${businessName} में सब कुछ सामान्य और ठीक लगा।`,
    ],
    mixed: [
      `${businessName} में कुछ चीजें बहुत बढ़िया थीं, बस कुछ बातें और बेहतर हो सकती थीं।`,
      `${businessName} का काम ठीक था... पर थोड़ा और ध्यान दिया जा सकता था।`,
    ],
    negative: [
      `${businessName} में जैसा सोचा था वैसा अनुभव नहीं रहा...`,
      `${businessName} में इस बार काम थोड़ा कमजोर लगा...`,
    ],
    very_negative: [
      `${businessName} का अनुभव बिल्कुल अच्छा नहीं रहा...`,
      `${businessName} में इस बार बहुत दिक्कत हुई... उम्मीद से काफी अलग रहा।`,
    ],
  };

  const middles: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      'आप लोगों का व्यवहार बहुत अपनापन वाला है और काम में कोई जल्दबाजी नहीं थी।',
      'सब कुछ टाइम पर और एकदम सफाई से कर दिया, उम्मीद से बढ़कर लगा।',
    ],
    positive: [
      'यहाँ का माहौल अपना सा लगा और काम भी आराम से निपट गया।',
      'लोगों ने बात ध्यान से सुनी और जैसा चाहिए था वैसा ही करके दिया।',
    ],
    neutral: ['कोई बड़ी दिक्कत नहीं हुई, काम ठीक से हो गया।', 'सामान्य काम के लिए जगह ठीक है।'],
    mixed: [
      'कुछ चीजें अच्छी रहीं पर थोड़ा इंतजार या तालमेल और सही हो सकता था।',
      'जगह और लोग ठीक हैं, बस कुछ जगह सुधार की गुंजाइश है।',
    ],
    negative: [
      'थोड़ा और ध्यान दिया जाए तो अनुभव काफी सुधर सकता है।',
      'ग्राहक की बात और काम दोनों पर ध्यान देने की जरूरत है।',
    ],
    very_negative: [
      'काम के तरीके और ग्राहक की सुनवाई दोनों में काफी कमी लगी।',
      'इन बातों पर जल्दी ध्यान देना बहुत जरूरी है।',
    ],
  };

  const closings: Record<FallbackSentimentLevel, string[]> = {
    very_positive: ['अब तो इधर ही आने का... फिर से आऊँगा।', 'अब बार बार यहीं आने का मन करेगा।'],
    positive: ['आगे भी इधर ही आना पसंद करूँगा।', 'सही में बढ़ियाा जगह है, फिर से आऊँगा।'],
    neutral: ['कुल मिलाकर अनुभव ठीक रहा।', 'काम चल गया, अनुभव ठीक था।'],
    mixed: ['उम्मीद है अगली बार और बेहतर अनुभव मिलेगा।', 'थोड़े सुधार के बाद काफी अच्छा हो जाएगा।'],
    negative: ['उम्मीद है आगे इन बातों में सुधार होगा और अगली बार अनुभव अच्छा रहेगा।', 'थोड़े और ध्यान के साथ आगे यहाँ का अनुभव सुधर सकता है।'],
    very_negative: ['उम्मीद है इन कमियों को जल्द सुधारा जाएगा ताकि आगे लोगों को अच्छा अनुभव मिले।', 'सकारात्मक सुधार के बाद ही आगे अच्छा अनुभव हो पाएगा।'],
  };

  const parts: string[] = [pickBySeed(openings[sentiment], seed)];
  if (comment && /[\u0900-\u097F]/.test(comment)) {
    parts.push(normalizeSentenceEnd(comment, true));
  } else {
    parts.push(pickBySeed(middles[sentiment], seed + 1));
  }
  if (isPositiveMood && extraContext.topProduct) {
    parts.push(
      `अगर आप पहली बार आ रहे हो तो ${extraContext.topProduct} जरूर ट्राई करना... बहुत ही लाजवाब लगा।`,
    );
  }
  if (effectiveDetailed) {
    parts.push(
      sentiment === 'negative' || sentiment === 'very_negative'
        ? 'छोटी-छोटी बातों पर ध्यान देने से पूरा अनुभव काफी बेहतर हो सकता है।'
        : 'इधर का सहज माहौल, साफ-सफाई और लोगों का व्यवहार देखकर सच में बहुत अच्छा लगा।',
    );
  }
  if (isPositiveMood && extraContext.seoPhrase && /[\u0900-\u097F]/.test(extraContext.seoPhrase) && (effectiveDetailed || seed % 2 === 1)) {
    parts.push(`${extraContext.seoPhrase} के लिए भरोसेमंद और बढ़िया जगह है।`);
  }
  if (style !== 'short' || effectiveDetailed || parts.length < 2) {
    parts.push(pickBySeed(closings[sentiment], seed + 2));
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function buildMarathiReview(
  businessName: string,
  comment: string,
  sentiment: FallbackSentimentLevel,
  style: FallbackReviewStyle,
  seed: number,
  extraContext: {
    topProduct: string;
    seoPhrase: string;
    isExpanded: boolean;
  },
): string {
  const isPositiveMood = sentiment === 'very_positive' || sentiment === 'positive';
  const effectiveDetailed = style === 'detailed' || extraContext.isExpanded;

  const openings: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      `${businessName} मध्ये येऊन खरंच खूपप छान वाटलं... मनापासून समाधान मिळालं.`,
      `${businessName} मधला अनुभव एकदम मस्तत होता, मूड फ्रेश झाला.`,
    ],
    positive: [
      `${businessName} इथे येऊन खूप छानन वाटलं...`,
      `${businessName} मधलं काम एकदमम नीट आणि सोयीस्कर झालं.`,
    ],
    neutral: [
      `${businessName} चा अनुभव ठीकठाक होता...`,
      `${businessName} मध्ये सगळं नेहमीसारखं आणि ठीक होतं.`,
    ],
    mixed: [
      `${businessName} मध्ये काही गोष्टी मस्त होत्या, पण काही बाबी अजून चांगल्या होऊ शकतात...`,
      `${businessName} चं काम ठीक होतं... फक्त थोडं अजून लक्ष द्यायला हवं होतं.`,
    ],
    negative: [
      `${businessName} मधला अनुभव अपेक्षेइतका चांगला नव्हता...`,
      `${businessName} मध्ये यापेक्षा चांगल्या कामाची अपेक्षा होती.`,
    ],
    very_negative: [
      `${businessName} मधला अनुभव अजिबात चांगला नव्हता...`,
      `${businessName} इथे या वेळी खूप अडचण आली...`,
    ],
  };

  const middles: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      'इथली व्यवस्था आणि बोलण्याची पद्धत दोन्ही खूप आपुलकीची वाटली.',
      'सगळं वेळेत आणि स्वच्छतेने करून दिलं, अजिबात घाई नाही.',
    ],
    positive: [
      'इथलं वातावरण छान वाटलं आणि काम पण आरामात झालं.',
      'कोणत्याही कटकटीशिवाय सगळं नीट पार पडलं.',
    ],
    neutral: ['कोणतीही मोठी अडचण आली नाही, काम ठीक झालं.', 'साधारण कामासाठी जागा ठीक आहे.'],
    mixed: [
      'थोडं अजून लक्ष दिल्यास अनुभव नक्कीच अजून मस्त होईल.',
      'काही गोष्टी चांगल्या आहेत पण थोडी सुधारणा हवी आहे.',
    ],
    negative: [
      'इथली व्यवस्था आणि सेवेत सुधारणा होणं गरजेचं आहे.',
      'मूलभूत गोष्टींकडे जास्त लक्ष द्यायला हवं.',
    ],
    very_negative: [
      'इथल्या व्यवस्थेत बऱ्याच उणिवा जाणवल्या.',
      'या गोष्टींकडे तातडीने लक्ष देण्याची गरज आहे.',
    ],
  };

  const closings: Record<FallbackSentimentLevel, string[]> = {
    very_positive: ['परत नक्कीच इथे येईन...', 'एकदम भारीचच आणि छानन अनुभव होता.'],
    positive: ['पुढेही इथे यायला नक्की आवडेल.', 'एकूण अनुभव खूपप छान होता.'],
    neutral: ['एकूण अनुभव ठीक होता.', 'काम व्यवस्थित झालं.'],
    mixed: ['पुढच्या वेळी अनुभव अजून छान असेल अशी अपेक्षा आहे.', 'सुधारणा झाल्यावर नक्कीच छान वाटेल.'],
    negative: ['पुढे या गोष्टी सुधारल्या जातील आणि पुढच्या वेळी अनुभव नक्की चांगला राहील अशी अपेक्षा आहे.', 'थोड्या सुधारणांनंतर इथला अनुभव चांगला होऊ शकतो.'],
    very_negative: ['या अडचणी लवकर दूर होतील आणि पुढच्या वेळी चांगला अनुभव मिळेल अशी आशा आहे.', 'सुधारणा झाल्यासच पुढे चांगला अनुभव मिळू शकेल.'],
  };

  const parts: string[] = [pickBySeed(openings[sentiment], seed)];
  if (comment && /[\u0900-\u097F]/.test(comment)) {
    parts.push(normalizeSentenceEnd(comment, false));
  } else {
    parts.push(pickBySeed(middles[sentiment], seed + 1));
  }
  if (isPositiveMood && extraContext.topProduct) {
    parts.push(
      `पहिल्यांदाच येत असाल तर इथला ${extraContext.topProduct} नक्की ट्राय करा... चव आणि दर्जा खूप भारी आहे.`,
    );
  }
  if (effectiveDetailed) {
    parts.push(
      sentiment === 'negative' || sentiment === 'very_negative'
        ? 'लहान गोष्टींकडे थोडं लक्ष दिल्यास सगळी व्यवस्था खूप चांगली होऊ शकते.'
        : 'इथलं शांत वातावरण, स्वच्छता आणि स्टाफची आपुलकी खरंच मस्त वाटली.',
    );
  }
  if (isPositiveMood && extraContext.seoPhrase && /[\u0900-\u097F]/.test(extraContext.seoPhrase) && (effectiveDetailed || seed % 2 === 1)) {
    parts.push(`${extraContext.seoPhrase} साठी ही एक विश्वासार्ह जागा आहे.`);
  }
  if (style !== 'short' || effectiveDetailed || parts.length < 2) {
    parts.push(pickBySeed(closings[sentiment], seed + 2));
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

export function composeGroundedFallbackReview(
  input: FallbackReviewInput,
): FallbackReviewOutput {
  const businessName = input.businessName.trim() || 'this business';
  const additionalComments = (input.additionalComments || '').trim();
  const seed = Number.isFinite(input.variationSeed) ? Number(input.variationSeed) : 1;
  const sentiment = classifySentiment(input.responses || [], additionalComments);
  const { cleanAnswers, groundedFacts, totalOptionCount } = extractHighlights(input.responses || []);

  if (additionalComments) {
    groundedFacts.push(`Note: ${additionalComments.slice(0, 100)}`);
  }

  const effectiveOptionCount = Math.max(totalOptionCount, input.selectedOptionCount || 0);
  const topProduct = pickContextualProduct(input.productsOffered, cleanAnswers, seed);
  const seoPhrase = pickCleanSeo(input.seoKeywords, seed);
  // Round-robin lengths: 'short' stays short, 'professional' only expands for very rich answers.
  const isExpanded =
    input.style === 'short'
      ? false
      : input.style === 'professional'
        ? effectiveOptionCount >= 5 || cleanAnswers.length >= 6
        : effectiveOptionCount >= 3 || cleanAnswers.length >= 4;

  const extraContext = {
    topProduct,
    seoPhrase,
    isExpanded,
  };

  let reviewText = '';
  const script: 'roman' | 'devanagari' =
    input.language === 'hi' || input.language === 'mr' ? 'devanagari' : 'roman';

  if (input.language === 'hi') {
    reviewText = buildHindiReview(businessName, additionalComments, sentiment, input.style, seed, extraContext);
  } else if (input.language === 'mr') {
    reviewText = buildMarathiReview(businessName, additionalComments, sentiment, input.style, seed, extraContext);
  } else if (input.language === 'hinglish') {
    reviewText = buildHinglishReview(businessName, additionalComments, sentiment, input.style, seed, extraContext);
  } else {
    reviewText = buildEnglishReview(
      businessName,
      cleanAnswers,
      additionalComments,
      sentiment,
      input.style,
      seed,
      extraContext,
    );
  }

  const keywordsUsed = [
    ...cleanAnswers.slice(0, 3),
    ...(topProduct ? [topProduct] : []),
    ...(seoPhrase ? [seoPhrase] : []),
  ].slice(0, 5);

  return {
    reviewText,
    script,
    sentiment,
    groundedFacts: groundedFacts.slice(0, 8),
    keywordsUsed,
  };
}
