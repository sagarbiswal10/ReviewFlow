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
  responses: Array<{ question: string; answers: string[] }>;
  additionalComments?: string;
  style: FallbackReviewStyle;
  language: QualityReviewLanguage;
  variationSeed?: number;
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
): { cleanAnswers: string[]; groundedFacts: string[] } {
  const seen = new Set<string>();
  const cleanAnswers: string[] = [];
  const groundedFacts: string[] = [];

  for (const r of responses) {
    const cleanQ = stripLeadingDecorations(r.question);
    const cleaned = r.answers
      .map((a) => stripLeadingDecorations(a))
      .filter((a) => a.length > 0);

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
    cleanAnswers: cleanAnswers.slice(0, 5),
    groundedFacts: groundedFacts.slice(0, 8),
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
  if (/^[A-Z]{2,}/.test(phrase)) return phrase;
  return phrase.charAt(0).toLowerCase() + phrase.slice(1);
}

function pickBySeed<T>(items: T[], seed: number): T {
  const idx = Math.abs(Math.floor(seed) || 1) % items.length;
  return items[idx];
}

const BARE_SENTIMENT_WORDS = new Set([
  'good', 'very good', 'great', 'awesome', 'excellent', 'nice', 'amazing', 'fantastic', 'wonderful',
  'fine', 'okay', 'ok', 'decent', 'average', 'normal', 'mixed', 'bad', 'very bad', 'poor', 'very poor',
]);

function buildEnglishReview(
  businessName: string,
  highlights: string[],
  comment: string,
  sentiment: FallbackSentimentLevel,
  style: FallbackReviewStyle,
  seed: number,
): string {
  const substantiveHighlights = highlights
    .map(lowercaseInitialIfPhrase)
    .filter((h) => !BARE_SENTIMENT_WORDS.has(h.trim().toLowerCase()));
  const topList = joinNaturalList(substantiveHighlights.slice(0, 3), 'and');
  const extraList = joinNaturalList(substantiveHighlights.slice(3, 5), 'and');
  const cleanComment = comment ? normalizeSentenceEnd(comment) : '';

  const openings: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      `Really happy with how things turned out at ${businessName}.`,
      `Pretty satisfied with my visit to ${businessName}... turned out nicer than I expected.`,
      `${businessName} did a really good job.`,
      `Glad I picked ${businessName}, left happy with the result.`,
    ],
    positive: [
      `Pretty happy with ${businessName}.`,
      `Things went smoothly at ${businessName}.`,
      `${businessName} worked out nicely for me.`,
      `Good, simple experience at ${businessName}.`,
    ],
    neutral: [
      `Pretty decent overall at ${businessName}.`,
      `${businessName} was okay, nothing too special.`,
      `Things were alright overall at ${businessName}.`,
    ],
    mixed: [
      `Experience at ${businessName} felt a bit mixed.`,
      `Some parts were good at ${businessName}, while a couple things could be better.`,
      `${businessName} had good parts, though a few areas felt a bit slow.`,
    ],
    negative: [
      `Things at ${businessName} didn't go as well as I hoped.`,
      `Wasn't really satisfied with ${businessName} this time.`,
      `Honestly a bit disappointed with my visit to ${businessName}.`,
    ],
    very_negative: [
      `Wasn't happy with how things went at ${businessName}.`,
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
            `Liked the ${topList}.`,
            `Really appreciated the ${topList}.`,
            `Was glad with ${topList}.`,
          ]
    : [];

  const closings: Record<FallbackSentimentLevel, Record<FallbackReviewStyle, string[]>> = {
    very_positive: {
      short: [
        'Would go back again.',
        'Happy to come back next time.',
      ],
      detailed: [
        'Overall, felt really worth it and I will probably go back.',
        'Everything went well and I would gladly visit again.',
      ],
      professional: [
        'Steady work and polite people, happy to go back.',
        'Left really satisfied with how everything went.',
      ],
    },
    positive: {
      short: [
        'Would visit again.',
        'Will probably come back.',
      ],
      detailed: [
        'Overall, a comfortable visit and I left happy.',
        'All in all, a solid visit and happy to come back.',
      ],
      professional: [
        'Overall, a calm and steady experience.',
        'Everything went smoothly and matched what I needed.',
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

  if (style === 'detailed' && extraList) {
    parts.push(`Also noticed ${extraList}.`);
  }

  if (style !== 'short' || parts.length < 2) {
    parts.push(pickBySeed(closings[sentiment][style], seed + 2));
  }

  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

function buildHinglishReview(
  businessName: string,
  comment: string,
  sentiment: FallbackSentimentLevel,
  style: FallbackReviewStyle,
  seed: number,
): string {
  const openings: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      `${businessName} par aakar bhot mast laga, sach mai majja aagaya.`,
      `${businessName} ka kaam ekdm kadak tha, bilkul jhakaas.`,
      `Pehli baar ${businessName} aya tha aur bhot acha laga yaar.`,
    ],
    positive: [
      `${businessName} idhr kaam bhot acha rha.`,
      `${businessName} par sab kuch ekdm sahi aur aaram se hogya.`,
      `${businessName} ka scene kaafi bhari aur sahi hai.`,
    ],
    neutral: [
      `${businessName} par kaam theek-thaak hogya, koi jhanjhat nahi rha.`,
      `${businessName} mai sab normal aur theek laga.`,
      `Bas chal gaya yaar, ${businessName} ka kaam theek tha.`,
    ],
    mixed: [
      `${businessName} mai kuch cheezein bhot achi thi par kuch aur behtar ho sakti thi.`,
      `${businessName} par mera anubhav thoda mila-jula rha.`,
      `Ek baat hai, ${businessName} mai kuch baatein sahi lagi par thoda sudhaar zaroori hai.`,
    ],
    negative: [
      `${businessName} par kaam utna acha nahi laga yaar.`,
      `${businessName} mai isse behtar ummeed thi, sach mai maza nahi aya.`,
      `${businessName} par sach bolu toh kuch khaas nahi rha.`,
    ],
    very_negative: [
      `${businessName} par bhot hi kharab anubhav rha.`,
      `${businessName} mai bilkul acha nahi laga, kaafi niraash hogya.`,
      `Jaisa socha tha usse bilkul alag nikla ${businessName}, bhot bura laga.`,
    ],
  };

  const middles: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      'Staff ne ache se samjhaya aur jaisa bola tha waisa hi kia.',
      'Kaam ekdm time par aur poora paisa vasool hogya.',
    ],
    positive: [
      'Idhr ka mahaul shaant tha aur staff ka bartaav bhot acha laga.',
      'Sab kuch bina kisi dikkat ke aaram se hogya.',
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
      'Idhr ki suvidha aur time par aur dhyan dene ki zaroorat hai.',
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
      'Next time mauka mila toh idhr hi wapas aayenge.',
      'Kul milakar bhot acha laga, sahi hai.',
    ],
    neutral: [
      'Kul milakar theek rha.',
      'Aam zaroorat ke liye jagah theek hai.',
    ],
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
  if (style === 'detailed') {
    parts.push(
      sentiment === 'negative' || sentiment === 'very_negative'
        ? 'Chhoti-chhoti baaton par dhyan dene se poori vyavastha kaafi sudhar sakti hai, isliye yeh feedback share kia.'
        : 'Staff ka bartaav aur poore kaam ka tareeka bhot samajhdari bhara aur aasaan laga, bilkul jaldbazi nahi dikhi.',
    );
  }
  if (style !== 'short' || parts.length < 2) {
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
): string {
  const openings: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      `${businessName} में काम करवाके सही में मजा आ गया...`,
      `${businessName} का काम एकदम मस्त लगा, दिल खुश कर दिया।`,
      `क्या काम किया है भाई ${businessName} में, एकदम जबरदस्त।`,
    ],
    positive: [
      `${businessName} में अनुभव बहुत अच्छा लगा।`,
      `${businessName} का काम बढ़िया लगा, कोई झंझट नहीं हुई।`,
      `सही में ${businessName} में काम एकदम बढ़िया कर दिया।`,
    ],
    neutral: [
      `${businessName} में अनुभव ठीक-ठाक रहा।`,
      `${businessName} में सब कुछ सामान्य और ठीक लगा।`,
    ],
    mixed: [
      `${businessName} में कुछ चीजें बहुत बढ़िया थीं, बस कुछ बातें और बेहतर हो सकती थीं।`,
      `${businessName} का काम ठीक था... पर थोड़ा और ध्यान दिया जा सकता था।`,
    ],
    negative: [
      `${businessName} में जैसा सोचा था वैसा अनुभव नहीं रहा।`,
      `${businessName} में इस बार काम थोड़ा कमजोर लगा...`,
    ],
    very_negative: [
      `${businessName} का अनुभव बिल्कुल अच्छा नहीं रहा।`,
      `${businessName} में इस बार बहुत दिक्कत हुई... उम्मीद से काफी अलग रहा।`,
    ],
  };

  const middles: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      'आप लोगों का व्यवहार बहुत अच्छा है और काम में कोई जल्दबाजी नहीं थी।',
      'सब कुछ टाइम पर और एकदम सफाई से कर दिया, पूरा पैसा वसूल लगा।',
    ],
    positive: [
      'यहाँ का माहौल अपना सा लगा और काम भी आराम से निपट गया।',
      'लोगों ने बात ध्यान से सुनी और जैसा चाहिए था वैसा ही करके दिया।',
    ],
    neutral: [
      'कोई बड़ी दिक्कत नहीं हुई, काम ठीक से हो गया।',
      'सामान्य काम के लिए जगह ठीक है।',
    ],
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
    very_positive: ['अब तो इधर ही आने का, फिर से आऊँगा।', 'अब बार बार यहीं आने का मन करेगा।'],
    positive: ['आगे भी इधर ही आना पसंद करूँगा।', 'सही में बढ़िया जगह है, फिर से आऊँगा।'],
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
  if (style === 'detailed') {
    parts.push(
      sentiment === 'negative' || sentiment === 'very_negative'
        ? 'छोटी-छोटी बातों पर ध्यान देने से पूरा अनुभव काफी बेहतर हो सकता है।'
        : 'इधर का सहज माहौल और साफ-सुथरा काम देखकर बहुत अच्छा लगा।',
    );
  }
  if (style !== 'short' || parts.length < 2) {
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
): string {
  const openings: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      `${businessName} येथे येण्याचा अनुभव खूप छान होता.`,
      `${businessName} मधील माझा अनुभव अत्यंत चांगला होता.`,
    ],
    positive: [
      `${businessName} येथे येऊन छान वाटले.`,
      `${businessName} मधील अनुभव चांगला आणि सोयीस्कर होता.`,
    ],
    neutral: [
      `${businessName} चा अनुभव ठीकठाक होता.`,
      `${businessName} मध्ये सर्व काही साधारण आणि ठीक होते.`,
    ],
    mixed: [
      `${businessName} मध्ये काही गोष्टी छान होत्या पण काही बाबी अजून चांगल्या होऊ शकतात.`,
      `${businessName} मध्ये काही गोष्टी आवडल्या आणि काही ठिकाणी अजून सुधारणा हवी असं वाटलं.`,
    ],
    negative: [
      `${businessName} येथील अनुभव अपेक्षेइतका चांगला नव्हता.`,
      `${businessName} मध्ये यापेक्षा चांगल्या सेवेची अपेक्षा होती.`,
    ],
    very_negative: [
      `${businessName} मधील अनुभव खूपच खराब होता.`,
      `${businessName} येथील अनुभवामुळे निराशा झाली.`,
    ],
  };

  const middles: Record<FallbackSentimentLevel, string[]> = {
    very_positive: [
      'येथील व्यवस्था आणि वागणूक दोन्ही खूप आवडल्या.',
      'सर्व काही वेळेत आणि नीटनेटके पार पडले.',
    ],
    positive: [
      'येथील वातावरण आणि कामाची पद्धत चांगली वाटली.',
      'कोणत्याही अडचणीशिवाय सर्व काही व्यवस्थित झाले.',
    ],
    neutral: [
      'कोणतीही मोठी अडचण आली नाही आणि काम व्यवस्थित झाले.',
      'एकूणच सर्व काही नेहमीसारखे ठीक होते.',
    ],
    mixed: [
      'थोडे अजून लक्ष दिल्यास एकूण अनुभव नक्कीच अधिक चांगला होईल.',
      'काही बाबी चांगल्या आहेत पण काही ठिकाणी सुधारणा हवी आहे.',
    ],
    negative: [
      'येथील व्यवस्था आणि सेवेत सुधारणा होणे गरजेचे आहे.',
      'मूलभूत गोष्टींकडे अधिक लक्ष देणे आवश्यक वाटले.',
    ],
    very_negative: [
      'येथील व्यवस्थेत बऱ्याच उणिवा जाणवल्या.',
      'या गोष्टींकडे तातडीने लक्ष देण्याची गरज आहे.',
    ],
  };

  const closings: Record<FallbackSentimentLevel, string[]> = {
    very_positive: ['पुन्हा नक्कीच येथे यायला आवडेल.', 'एकूणच खूप समाधानकारक अनुभव होता.'],
    positive: ['पुढेही येथे येणे नक्कीच आवडेल.', 'एकूण अनुभव चांगला होता.'],
    neutral: ['एकूण अनुभव ठीक होता.', 'साधारण कामासाठी जागा ठीक आहे.'],
    mixed: ['पुढच्या वेळी अनुभव अजून चांगला असेल अशी अपेक्षा आहे.', 'सुधारणा झाल्यास नक्कीच छान वाटेल.'],
    negative: ['पुढे या गोष्टी सुधारल्या जातील आणि पुढच्या वेळी अनुभव नक्कीच अधिक चांगला राहील अशी अपेक्षा आहे.', 'थोड्या सुधारणांसह भविष्यात येथील सेवा नक्कीच अधिक छान होईल.'],
    very_negative: ['या अडचणी लवकर दूर होतील आणि पुढच्या वेळी चांगला अनुभव मिळेल अशी आशा आहे.', 'सकारात्मक सुधारणांनंतर पुन्हा चांगला अनुभव मिळण्याची अपेक्षा आहे.'],
  };

  const parts: string[] = [pickBySeed(openings[sentiment], seed)];
  if (comment && /[\u0900-\u097F]/.test(comment)) {
    parts.push(normalizeSentenceEnd(comment, false));
  } else {
    parts.push(pickBySeed(middles[sentiment], seed + 1));
  }
  if (style === 'detailed') {
    parts.push(
      sentiment === 'negative' || sentiment === 'very_negative'
        ? 'लहानसहान गोष्टींवर थोडे अधिक लक्ष दिल्यास संपूर्ण व्यवस्था अधिक उत्तम होऊ शकते.'
        : 'येथील शांत वातावरण आणि काम करण्याची सहज पद्धत मनाला भावली.',
    );
  }
  if (style !== 'short' || parts.length < 2) {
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
  const { cleanAnswers, groundedFacts } = extractHighlights(input.responses || []);

  if (additionalComments) {
    groundedFacts.push(`Note: ${additionalComments.slice(0, 100)}`);
  }

  let reviewText = '';
  const script: 'roman' | 'devanagari' =
    input.language === 'hi' || input.language === 'mr' ? 'devanagari' : 'roman';

  if (input.language === 'hi') {
    reviewText = buildHindiReview(businessName, additionalComments, sentiment, input.style, seed);
  } else if (input.language === 'mr') {
    reviewText = buildMarathiReview(businessName, additionalComments, sentiment, input.style, seed);
  } else if (input.language === 'hinglish') {
    reviewText = buildHinglishReview(businessName, additionalComments, sentiment, input.style, seed);
  } else {
    reviewText = buildEnglishReview(
      businessName,
      cleanAnswers,
      additionalComments,
      sentiment,
      input.style,
      seed,
    );
  }

  return {
    reviewText,
    script,
    sentiment,
    groundedFacts: groundedFacts.slice(0, 8),
    keywordsUsed: cleanAnswers.slice(0, 3),
  };
}
