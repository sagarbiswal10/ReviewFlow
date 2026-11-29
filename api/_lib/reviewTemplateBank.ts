import type { QualityReviewLanguage } from './reviewQualityCore.js';

export interface ContextualReadyDraftInput {
  businessName: string;
  category?: string;
  ownerName?: string;
  locality?: string;
  city?: string;
  address?: string;
  servicesOffered?: string[];
  productsOffered?: string[];
  seoKeywords?: string[];
  referenceReviews?: Array<{ language?: QualityReviewLanguage; sentiment?: string; text: string }>;
  language: QualityReviewLanguage;
  count?: number;
  seed?: number;
}

interface ContextualSlotValues {
  biz: string;
  service: string;
  area: string;
  owner: string;
  seo: string;
  seoIsPlace?: boolean;
}

type TemplateBuilder = (
  s: ContextualSlotValues,
  flags: { useBiz: boolean; useArea: boolean; useOwner: boolean; useSeo: boolean },
) => string;

const SUPERLATIVE_BLOCK_REGEX =
  /\b(best|top-rated|top rated|number one|#1|no\.?\s*1|most popular|world class|finest|unmatched)\b/gi;

function sanitizePhraseNoSuperlatives(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(SUPERLATIVE_BLOCK_REGEX, '')
    .replace(/[#*@]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[,.\-–—\s]+|[,.\-–—\s]+$/g, '')
    .trim();
}

export function extractLocationCandidates(
  locality?: string,
  city?: string,
  address?: string,
): string[] {
  const candidates: string[] = [];
  const seen = new Set<string>();

  const stripGenericArea = (raw: string): string =>
    raw
      .replace(/\b(?:sector|sec|phase|block|plot|ward|zone)\s*[-#.]?\s*(?:\d+[a-z-]*|[a-z])\b(?:\s*[-,])?/gi, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[,.\-\s]+|[,.\-\s]+$/g, '')
      .trim();

  const push = (val: string) => {
    const clean = stripGenericArea(val);
    if (clean.length < 3 || clean.length > 44) return;
    if (/^\d+$/.test(clean)) return;
    if (/^(shop|plot|flat|unit|office|room|gala|sr\.?\s*no|no\.?)\s*[\dA-Za-z/-]+$/i.test(clean)) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      candidates.push(clean);
    }
  };

  const cleanLocality = (locality || '').trim();
  if (cleanLocality && cleanLocality.length <= 40) push(cleanLocality);

  const addressTokens = address
    ? address
        .split(',')
        .map((p) => p.replace(/\b\d{5,6}\b/g, '').trim())
        .filter((p) => p.length >= 3 && p.length <= 44 && !/^\d+$/.test(p))
    : [];

  for (const item of addressTokens) push(item);

  const cleanCity = (city || '').trim();
  if (cleanCity && cleanCity.length <= 35) push(cleanCity);

  return candidates.slice(0, 6);
}

export function extractShortArea(
  locality?: string,
  city?: string,
  address?: string,
): string {
  const candidates = extractLocationCandidates(locality, city, address);
  return candidates[0] || '';
}

type BusinessReviewDomain = 'salon' | 'bakery' | 'cafe' | 'general';

function detectBusinessDomain(
  category?: string,
  businessName?: string,
  servicesOffered?: string[],
  productsOffered?: string[],
): BusinessReviewDomain {
  const haystack = [
    category || '',
    businessName || '',
    ...(Array.isArray(servicesOffered) ? servicesOffered : []),
    ...(Array.isArray(productsOffered) ? productsOffered : []),
  ]
    .join(' ')
    .toLowerCase();

  if (/\b(cake|cakes|bakery|bake|pastry|pastries|patisserie|confection|cupcake|dessert|mithai)\b/.test(haystack)) {
    return 'bakery';
  }
  if (/\b(cafe|coffee|espresso|bistro|roast|cappuccino|latte|chai)\b/.test(haystack)) {
    return 'cafe';
  }
  if (/\b(salon|parlour|parlor|bridal|makeup|haircut|keratin|facial|manicure|pedicure|beauty|unisex|spa)\b/.test(haystack)) {
    return 'salon';
  }
  return 'general';
}

function defaultServiceNoun(
  category: string | undefined,
  language: QualityReviewLanguage,
  businessName?: string,
  servicesOffered?: string[],
  productsOffered?: string[],
): string {
  const domain = detectBusinessDomain(category, businessName, servicesOffered, productsOffered);
  const lower = (category || '').toLowerCase();
  if (language === 'hi') {
    if (domain === 'bakery') return 'केक और पेस्ट्री';
    if (domain === 'cafe') return 'कॉफी और स्नॅक्स';
    if (domain === 'salon' || lower.includes('salon') || lower.includes('beauty')) return 'हेयरकट और ग्रूमिंग';
    if (lower.includes('clothing') || lower.includes('apparel')) return 'कपड़ों और फिटिंग';
    if (lower.includes('jewelry') || lower.includes('gold')) return 'ज्वेलरी और डिज़ाइन';
    if (lower.includes('local shop') || lower.includes('retail')) return 'खरीदारी और सामान';
    if (lower.includes('restaurant')) return 'खाना और सर्विस';
    if (lower.includes('hotel')) return 'कमरा और ठहरने की व्यवस्था';
    if (lower.includes('spa')) return 'स्पा सेशन';
    if (lower.includes('gym')) return 'वर्कआउट और ट्रेनिंग';
    if (lower.includes('health')) return 'चेकअप और सलाह';
    if (lower.includes('auto')) return 'गाड़ी की सर्विसिंग';
    return 'सर्विस';
  }
  if (language === 'mr') {
    if (domain === 'bakery') return 'केक आणि पेस्ट्री';
    if (domain === 'cafe') return 'कॉफी आणि स्नॅक्स';
    if (domain === 'salon' || lower.includes('salon') || lower.includes('beauty')) return 'हेअरकट आणि ग्रूमिंग';
    if (lower.includes('clothing') || lower.includes('apparel')) return 'कपडे आणि फिटिंग';
    if (lower.includes('jewelry') || lower.includes('gold')) return 'दागिने आणि डिझाइन';
    if (lower.includes('local shop') || lower.includes('retail')) return 'खरेदी आणि वस्तू';
    if (lower.includes('restaurant')) return 'जेवण आणि सर्व्हिस';
    if (lower.includes('hotel')) return 'रूम आणि राहण्याची सोय';
    if (lower.includes('spa')) return 'स्पा सेशन';
    if (lower.includes('gym')) return 'वर्कआउट आणि गाईडन्स';
    if (lower.includes('health')) return 'तपासणी आणि सल्ला';
    if (lower.includes('auto')) return 'गाडीची सर्व्हिसिंग';
    return 'सर्व्हिस';
  }
  if (language === 'hinglish') {
    if (domain === 'bakery') return 'cake aur pastry';
    if (domain === 'cafe') return 'coffee aur snacks';
    if (domain === 'salon' || lower.includes('salon') || lower.includes('beauty')) return 'baal aur grooming ka kaam';
    if (lower.includes('clothing') || lower.includes('apparel')) return 'kapde aur fitting';
    if (lower.includes('jewelry') || lower.includes('gold')) return 'gehne aur design';
    if (lower.includes('local shop') || lower.includes('retail')) return 'samaan aur kharidari';
    if (lower.includes('restaurant')) return 'khana';
    if (lower.includes('hotel')) return 'kamra aur suvidha';
    if (lower.includes('spa')) return 'aaram';
    if (lower.includes('gym')) return 'kasrat ka mahaul';
    if (lower.includes('health')) return 'jaanch aur madad';
    if (lower.includes('auto')) return 'gaadi ka kaam';
    return 'kaam';
  }
  if (domain === 'bakery') return 'custom cake';
  if (domain === 'cafe') return 'coffee and snacks';
  if (lower.includes('hair salon')) return 'haircut';
  if (lower.includes('beauty salon') || domain === 'salon') return 'beauty service';
  if (lower.includes('clothing') || lower.includes('apparel')) return 'outfit selection';
  if (lower.includes('jewelry') || lower.includes('gold')) return 'jewellery selection';
  if (lower.includes('local shop')) return 'shopping visit';
  if (lower.includes('restaurant')) return 'meal';
  if (lower.includes('hotel')) return 'stay';
  if (lower.includes('spa')) return 'spa session';
  if (lower.includes('gym')) return 'workout';
  if (lower.includes('health')) return 'consultation';
  if (lower.includes('retail')) return 'shopping';
  if (lower.includes('auto')) return 'vehicle service';
  return 'service';
}

// =============================================================================
// 55+ AUTHENTIC ENGLISH REVIEW TEMPLATES
// Natural conversational Indian-English & everyday tones; zero AI clichés
// =============================================================================
const EN_REVIEW_BANK: TemplateBuilder[] = [
  (s, f) =>
    `${f.useBiz ? `Really happy with ${s.biz}.` : 'Really happy with how things went.'} ${s.service.charAt(0).toUpperCase() + s.service.slice(1)} turned out nicely without any rush.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} listened carefully to what I wanted.` : 'They listened carefully to what I had in mind.'} Pleased with how my ${s.service} came out${f.useBiz ? ` at ${s.biz}` : ''}.`,
  (s, f) =>
    `Polite people and neat work${f.useBiz ? ` at ${s.biz}` : ''}.${f.useSeo ? ` Worked out nicely for ${s.seo}.` : ` My ${s.service} was finished nicely.`}`,
  (s, f) =>
    `Simple, relaxed vibe${f.useArea ? ` around ${s.area}` : ''}. They gave helpful advice without pushing anything extra.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} felt calm and comfortable.` : 'Felt calm and comfortable here.'} My ${s.service} turned out well.`,
  (s, f) =>
    `Everything felt clean and well looked after${f.useBiz ? ` at ${s.biz}` : ''}.${f.useSeo ? ` Good pick for ${s.seo}.` : ''}`,
  (s, f) =>
    `Easy process overall.${f.useOwner ? ` ${s.owner} checked in to make sure everything felt alright.` : ' Staff checked if I was comfortable along the way.'}`,
  (s, f) =>
    `Fair rates and steady work.${f.useArea ? ` Handy place in ${s.area} for ${s.service}.` : ` Happy to return for ${s.service}.`}`,
  (s, f) =>
    `Everything went well with my ${s.service}${f.useBiz ? ` at ${s.biz}` : ''}. Polite staff and calm atmosphere.`,
  (s, f) =>
    `First time picking this place${f.useBiz ? ` (${s.biz})` : ''} and it worked out well.${f.useSeo ? ` Satisfied with ${s.seo}.` : ` Happy with the ${s.service}.`}`,
  (s, f) =>
    `Straightforward and polite.${f.useBiz ? ` Thank you ${s.biz}` : ' Thanks'} for keeping things easy.`,
  (s, f) =>
    `${f.useArea ? `Handy find in ${s.area} for ${s.service}.` : `My ${s.service} went smoothly today.`} Happy with how it looks.`,
  (s, f) =>
    `Fair price for the work done. Everything about my ${s.service} was explained properly beforehand.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} was really helpful and answered my questions.` : 'Staff answered my questions properly.'} Nice place overall.`,
  (s, f) =>
    `Not my first time back${f.useBiz ? ` to ${s.biz}` : ''}, and the work has stayed steady. Always decent.`,
  (s, f) =>
    `Liked the relaxed pace here. My ${s.service} came out just how I pictured it.`,
  (s, f) =>
    `Nice seating and helpful team.${f.useSeo ? ` Good option for ${s.seo}.` : ' Left satisfied.'}`,
  (s, f) =>
    `Small details were taken care of properly, didn't feel hurried.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} feels comfortable right when you walk in.` : 'Felt comfortable as soon as I stepped in.'} ${s.service.charAt(0).toUpperCase() + s.service.slice(1)} went smoothly.`,
  (s, f) =>
    `Wasn't quite sure what to go with, and they suggested simple options patiently. Turned out natural.`,
  (s, f) =>
    `${f.useArea ? `Dependable spot in ${s.area}.` : 'Simple and dependable place.'} Clean workspace and friendly faces.`,
  (s, f) =>
    `Honest work without pushy sales talk.${f.useBiz ? ` ${s.biz}` : ' They'} focus on doing a good job.`,
  (s, f) =>
    `Nice calm visit for my ${s.service}.${f.useSeo ? ` Really glad I tried ${s.seo}.` : ' Careful work from start to wrap-up.'}`,
  (s, f) =>
    `They knew what they were doing and checked my preference along the way.${f.useOwner ? ` ${s.owner} was easy to talk to.` : ''}`,
  (s, f) =>
    `Work area stayed clean and neat throughout my visit${f.useBiz ? ` at ${s.biz}` : ''}. Would come back.`,
  (s, f) =>
    `My ${s.service} was handled with patience and genuine care. No confusion, just smooth service.`,
  (s, f) =>
    `Calm setting and didn't take too long.${f.useSeo ? ` Pleased with ${s.seo}.` : ''}`,
  (s, f) =>
    `They respected my time and still kept the finish clean and neat.`,
  (s, f) =>
    `Matched what I was hoping for${f.useBiz ? ` at ${s.biz}` : ''}. Polite people and tidy setup.`,
  (s, f) =>
    `Liked the simple, relaxed atmosphere. Good care for ${s.service} and polite behaviour.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} helped keep things moving smoothly.` : 'Everything went smoothly.'} Walked out happy.`,
  (s, f) =>
    `Neat work, clear talk, and fair pricing.${f.useArea ? ` Easy spot in ${s.area} too.` : ''}`,
  (s, f) =>
    `They focus on steady work rather than rushing people out. Glad I picked${f.useBiz ? ` ${s.biz}` : ' this place'}.`,
  (s, f) =>
    `Place looked clean and orderly, and the work felt steady.`,
  (s, f) =>
    `Staff actually listen instead of guessing.${f.useSeo ? ` Really happy with ${s.seo}.` : ` Happy with my ${s.service}.`}`,
  (s, f) =>
    `Easygoing vibe and steady pace.${f.useBiz ? ` ${s.biz}` : ' They'} got the small things right.`,
  (s, f) =>
    `Friendly people and satisfactory ${s.service}${f.useArea ? ` in ${s.area}` : ''}. Clean and orderly.`,
  (s, f) =>
    `Appreciated the honest advice tailored to what I needed, nothing extra pushed.`,
  (s, f) =>
    `Calm and steady service.${f.useOwner ? ` ${s.owner} and team kept everything moving well.` : ' Team kept everything smooth.'} Would visit again.`,
  (s, f) =>
    `Pleasantly surprised by how careful and patient the work was for my ${s.service}.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'This spot'} has become my usual place.${f.useSeo ? ` Always satisfied with ${s.seo}.` : ' Clean and friendly every time.'}`,
  (s, f) =>
    `Clean interiors and staff who respect your preference. Made the whole ${s.service} comfortable.`,
  (s, f) =>
    `Wasn't sure trying somewhere new${f.useArea ? ` in ${s.area}` : ''}, but it worked out cleanly.`,
  (s, f) =>
    `Clear pricing, tidy area, and polite talk. Just easy and comfortable.`,
  (s, f) =>
    `Good pace on my ${s.service} without feeling hurried.${f.useBiz ? ` Thank you ${s.biz}.` : ' Appreciate the care.'}`,
  (s, f) =>
    `Consistent cleanliness and calm service.${f.useSeo ? ` Good experience for ${s.seo}.` : ''}`,
  (s, f) =>
    `${f.useOwner ? `Thanks to ${s.owner} for taking care of my request.` : 'Thanks to the team for taking care of my request.'} Came out nicely.`,
  (s, f) =>
    `Easygoing staff who make you feel relaxed. Clean setup and good ${s.service}.`,
  (s, f) =>
    `Very clear from the start — no surprises at the end. Happy with${f.useBiz ? ` ${s.biz}` : ' how it went'}.`,
  (s, f) =>
    `Nice mix of polite and relaxed.${f.useArea ? ` Good spot in ${s.area}.` : ''} Everything felt put together.`,
  (s, f) =>
    `Things were ready when my turn came, so my ${s.service} finished comfortably.`,
  (s, f) =>
    `Zero hassle, clean place, and kind follow-through.${f.useSeo ? ` Satisfied with ${s.seo}.` : ' Would visit again.'}`,
  (s, f) =>
    `Took the time to hear the small preferences I mentioned and got them right.`,
  (s, f) =>
    `Calm place and genuine effort by the staff.${f.useBiz ? ` Happy with ${s.biz}.` : ' Happy with the quality.'}`,
  (s, f) =>
    `Appreciated how calm and welcoming the whole place felt during my ${s.service}${f.useArea ? ` near ${s.area}` : ''}.`,
];

// =============================================================================
// 55+ AUTHENTIC HINDI (DEVANAGARI) REVIEW TEMPLATES
// =============================================================================
const HI_REVIEW_BANK: TemplateBuilder[] = [
  (s, f) =>
    `${f.useBiz ? `${s.biz} में` : 'यहाँ'}${f.useArea ? ` (${s.area})` : ''} ${s.service} करवाया। काम बहुत आराम से और सफाई के साथ किया गया, बिल्कुल जल्दबाज़ी नहीं थी।`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ने मेरी बात ध्यान से सुनी और सही सलाह दी।` : 'यहाँ के स्टाफ ने मेरी ज़रूरत को ध्यान से सुना और सही सुझाव दिए।'} कुल मिलाकर बहुत अच्छा अनुभव रहा।`,
  (s, f) =>
    `साफ-सफाई और व्यवहार दोनों ही बढ़िया थे।${f.useSeo ? ` ${s.seo} के लिए आए थे और काम पूरी तरह संतोषजनक रहा।` : ` मेरा ${s.service} बिल्कुल समय पर पूरा हुआ।`}`,
  (s, f) =>
    `पहली बार${f.useBiz ? ` ${s.biz}` : ' यहाँ'} आए थे और माहौल काफी शांत व सहज लगा। कोई बेवजह की चीज़ बेचने की कोशिश नहीं की।`,
  (s, f) =>
    `${f.useArea ? `${s.area} के पास` : 'यहाँ'} समय पर काम और सही दाम दोनों मिले। स्टाफ काफी मिलनसार और मददगार है।`,
  (s, f) =>
    `मेरा ${s.service} बहुत ही व्यवस्थित तरीके से किया गया।${f.useBiz ? ` ${s.biz} की टीम` : ' यहाँ के लोग'} हर छोटी बात का ध्यान रखते हैं।`,
  (s, f) =>
    `अंदर आते ही अच्छा लगा क्योंकि पूरी जगह साफ-सुथरी थी।${f.useSeo ? ` ${s.seo} की तलाश थी और उम्मीद के मुताबिक सर्विस मिली।` : ''}`,
  (s, f) =>
    `इंतजार ज़्यादा नहीं करना पड़ा और काम की गुणवत्ता भी काफ़ी अच्छी रही।${f.useOwner ? ` ${s.owner} ने खुद ध्यान रखा कि सब ठीक रहे।` : ''}`,
  (s, f) =>
    `दोबारा आने लायक जगह है। काम की फिनिशिंग साफ है और पहले से सारी बात स्पष्ट बता दी जाती है।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} में` : 'यहाँ'} मेरा अनुभव बहुत आरामदायक रहा। सभी का बात करने का तरीका बहुत विनम्र है।`,
  (s, f) =>
    `परिवार के साथ आए थे और किसी को कोई शिकायत नहीं हुई।${f.useArea ? ` ${s.area} में यह एक भरोसेमंद जगह है।` : ''}`,
  (s, f) =>
    `जैसा मैंने बताया था, बिल्कुल वैसा ही ${s.service} मिला। स्टाफ का काम के प्रति ध्यान देखकर अच्छा लगा।`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} के लिए` : `${s.service} के लिए`} एक भरोसेमंद जगह। साफ उपकरण, शांत माहौल और समय की पाबंदी।`,
  (s, f) =>
    `दाम के हिसाब से काम बहुत संतोषजनक लगा। बिना किसी परेशानी के पूरा काम समय पर हो गया।`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} का व्यवहार बहुत सहज और मददगार लगा।` : 'यहाँ काम करने वालों का व्यवहार बहुत सहज था।'} आगे भी यहीं आना पसंद करूंगा।`,
  (s, f) =>
    `भीड़ होने के बावजूद किसी के साथ जल्दबाज़ी नहीं की गई और मेरा ${s.service} पूरे ध्यान से किया गया।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'यह जगह'} स्वच्छता पर काफी ध्यान देती है। काम शुरू करने से पहले हर जानकारी साफ तौर पर दी गई।`,
  (s, f) =>
    `दोस्त के कहने पर${f.useArea ? ` ${s.area} में` : ''} यहाँ आया था और अनुभव वाकई अच्छा रहा। समय और पैसे दोनों की सही कद्र है।`,
  (s, f) =>
    `सीधे और ईमानदार सुझाव मिले, कोई दिखावा नहीं।${f.useSeo ? ` ${s.seo} के लिए संतोषजनक अनुभव।` : ` ${s.service} से काफी खुश हूँ।`}`,
  (s, f) =>
    `बैठने की व्यवस्था साफ और आरामदायक है। स्टाफ ने विनम्रता से स्वागत किया और पूरा काम अच्छे से संभाला।`,
  (s, f) =>
    `दूसरी बार${f.useBiz ? ` ${s.biz}` : ' यहाँ'} आया हूँ और गुणवत्ता पहले जैसी ही अच्छी बनी हुई है।`,
  (s, f) =>
    `छोटी-छोटी बातों पर ध्यान देना इनकी सबसे अच्छी खूबी लगी। काम में पूरी तरह सफाई और सलीका दिखता है।`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ने मेरी सुविधा के अनुसार पूरा समय दिया।` : 'टीम ने मेरी सुविधा का पूरा ख्याल रखा।'} अनुभव बहुत सहज रहा।`,
  (s, f) =>
    `${s.service} करवाते समय बिल्कुल भी असहज महसूस नहीं हुआ। माहौल शांत और सुकून भरा था।`,
  (s, f) =>
    `${f.useArea ? `${s.area} इलाके में` : 'आस-पास'} अगर कोई व्यवस्थित जगह ढूंढ रहा है, तो यह एक अच्छा विकल्प है।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} की` : 'यहाँ की'} सबसे अच्छी बात यह है कि ये ग्राहकों की बात धैर्य से सुनते हैं।`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} के अनुभव से` : `अपने ${s.service} के अनुभव से`} पूरी तरह संतुष्ट हूँ। काम सादगी और ईमानदारी से किया गया।`,
  (s, f) =>
    `समय बहुत कम था मेरे पास, फिर भी उन्होंने वक्त पर और बिना गुणवत्ता कम किए बढ़िया काम कर दिया।`,
  (s, f) =>
    `हर चीज़ पहले से तय थी, कोई छिपा हुआ खर्च नहीं था। व्यवहार और काम दोनों से खुश हूँ।`,
  (s, f) =>
    `साफ-सफाई देखकर मन खुश हो गया।${f.useBiz ? ` ${s.biz}` : ' यहाँ'} के लोग अपने काम में काफी निपुण हैं।`,
  (s, f) =>
    `मैंने जैसा चाहा था उससे बिल्कुल भटके बिना, सटीक और साफ काम किया गया। धन्यवाद।`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} से बात करके अच्छा लगा, वे खुद हर काम की देखरेख करते हैं।` : 'पूरी टीम बहुत अच्छे तालमेल के साथ काम करती है।'}`,
  (s, f) =>
    `शाम के वक्त आया था, ज़्यादा शोर नहीं था और सेवा भी फुर्ती से मिल गई।`,
  (s, f) =>
    `${f.useArea ? `${s.area} में` : 'यहाँ'} कई बार आ चुका हूँ और हर बार काम का स्तर एक जैसा अच्छा मिलता है।`,
  (s, f) =>
    `आराम से बैठने की जगह, साफ पानी और विनम्र स्टाफ — अनुभव हर तरह से सहज रहा।`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} के लिए` : ''} काफ़ी सोचा-समझा और पेशेवर तरीका अपनाया जाता है। किसी तरह की हड़बड़ी नहीं दिखी।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'यह सेंटर'} ग्राहक की पसंद को प्राथमिकता देता है। नतीजा उम्मीद के मुताबिक रहा।`,
  (s, f) =>
    `पहली बार में ही भरोसा बन गया। काम साफ, समय पर और उचित दाम में हो गया।`,
  (s, f) =>
    `मेरे सवालों का बिना झुंझलाए आराम से जवाब दिया गया और सही जानकारी दी गई।`,
  (s, f) =>
    `इंतजार कम और काम पर ध्यान ज़्यादा — इसी वजह से यहाँ का अनुभव खास लगा।`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ने खुद मेरी मदद की, इसलिए` : 'पूरी टीम के साथ'} मेरा ${s.service} बहुत बढ़िया रहा।`,
  (s, f) =>
    `किसी ने जल्दबाज़ी नहीं की और आख़िर में यह भी पूछा कि सब ठीक लगा या नहीं। अच्छा अनुभव रहा।`,
  (s, f) =>
    `यहाँ आने में कोई झंझट नहीं हुई${f.useArea ? `, ${s.area} में आसानी से मिल गया` : ''}। काम भी साफ-सुथरा हुआ।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'यहाँ'} आकर लगा कि ग्राहक के समय की कीमत समझी जाती है।`,
  (s, f) =>
    `अच्छा माहौल और साफ काम${f.useSeo ? ` — ${s.seo} के लिए बढ़िया विकल्प` : ''}। पूरी तरह से संतुष्ट हूँ।`,
  (s, f) =>
    `काम के दौरान बीच-बीच में मेरी पसंद पूछी गई, जिससे अंतिम नतीजा बिल्कुल सही आया।`,
  (s, f) =>
    `सफाई और काम का तरीका देखकर काफी अच्छा लगा। ज़रूर फिर से आना चाहूंगा।`,
  (s, f) =>
    `सही सलाह और सादा व्यवहार ही इस जगह की पहचान है। मेरा ${s.service} आसानी से निपट गया।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} की टीम` : 'यहाँ के कर्मचारी'} काम को बोझ समझकर नहीं बल्कि ध्यान से करते हैं।`,
  (s, f) =>
    `${f.useArea ? `${s.area}` : 'इस क्षेत्र'} में शांत और व्यवस्थित सेवा के लिए यह जगह काफी सही लगी।`,
  (s, f) =>
    `काम की रफ्तार और सफाई दोनों संतुलित थीं। बिना थकान या परेशानी के पूरा समय अच्छा बीता।`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ने खुद स्थिति संभाली` : 'स्टाफ ने खुद पूरा ध्यान दिया'} और काम उम्मीद के अनुसार पूरा हुआ।`,
  (s, f) =>
    `सादा, स्वच्छ और भरोसेमंद अनुभव${f.useSeo ? ` (${s.seo})` : ''}। किसी बात की कमी नहीं लगी।`,
  (s, f) =>
    `जो बताया गया वही मिला और काम की गुणवत्ता भी साफ दिखी। समय अच्छा बीता।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'यहाँ'} से बाहर निकलते वक्त पूरी संतुष्टि महसूस हुई। सभी का व्यवहार अच्छा रहा।`,
];

// =============================================================================
// 55+ AUTHENTIC MARATHI (DEVANAGARI) REVIEW TEMPLATES
// =============================================================================
const MR_REVIEW_BANK: TemplateBuilder[] = [
  (s, f) =>
    `${f.useBiz ? `${s.biz} मध्ये` : 'इथे'}${f.useArea ? ` (${s.area})` : ''} ${s.service} साठी आलो होतो. काम खूप शांतपणे आणि स्वच्छतेने करून मिळाले.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} यांनी माझी गरज नीट समजून घेतली आणि योग्य सल्ला दिला.` : 'इथल्या स्टाफने मला नेमकं काय हवंय ते नीट ऐकून घेतलं.'} कामाचा दर्जा खूपच चांगला वाटला.`,
  (s, f) =>
    `स्वच्छता आणि वागणूक दोन्ही मनापासून आवडलं.${f.useSeo ? ` ${s.seo} साठी आलो होतो आणि अनुभव अगदी समाधानकारक होता.` : ` माझे ${s.service} अगदी वेळेत पूर्ण झाले.`}`,
  (s, f) =>
    `पहिल्यांदाच${f.useBiz ? ` ${s.biz}` : ' इथे'} भेट दिली आणि वातावरण खूप शांत वाटले. कोणतीही अनावश्यक गोष्ट घ्यायची सक्ती केली नाही.`,
  (s, f) =>
    `${f.useArea ? `${s.area} भागात` : 'इथे'} वेळ आणि पैशांचा योग्य मोबदला मिळतो. कर्मचारी खूप मदत करणारे आणि नम्र आहेत.`,
  (s, f) =>
    `माझे ${s.service} खूप व्यवस्थित पार पडले.${f.useBiz ? ` ${s.biz} मधील टीम` : ' इथले लोक'} प्रत्येक छोट्या गोष्टीकडे लक्ष देतात.`,
  (s, f) =>
    `आत येताच स्वच्छ जागा पाहून छान वाटलं.${f.useSeo ? ` ${s.seo} चा अनुभव अपेक्षेप्रमाणे छान राहिला.` : ''}`,
  (s, f) =>
    `फार वेळ थांबावे लागले नाही आणि कामात नीटनेटकेपणा होता.${f.useOwner ? ` ${s.owner} यांनी स्वतः लक्ष दिले.` : ''}`,
  (s, f) =>
    `पुन्हा यायला आवडेल अशी ही जागा आहे. प्रत्येक गोष्ट आधी स्पष्ट सांगितली जाते आणि कामाचा दर्जाही टिकवून ठेवला आहे.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} मध्ये` : 'इथे'} मला खूप निवांत वाटले. सगळ्यांची बोलण्याची पद्धत खूप सभ्य आणि आपुलकीची होती.`,
  (s, f) =>
    `कुटुंबासोबत आलो होतो आणि सगळ्यांनाच अनुभव छान वाटला.${f.useArea ? ` ${s.area} मध्ये ही एक विश्वासार्ह जागा आहे.` : ''}`,
  (s, f) =>
    `जसे मी सांगितले होते तंतोतंत तसेच ${s.service} मिळाले. कामाबद्दलचा प्रामाणिकपणा स्पष्ट जाणवला.`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} साठी` : `${s.service} साठी`} एक चांगला पर्याय. स्वच्छ साधने, शांत वातावरण आणि वेळेचे नियोजन उत्तम आहे.`,
  (s, f) =>
    `किंमतीच्या मानाने काम खूप समाधानकारक आहे. कोणताही गोंधळ न होता सगळं काम वेळेवर पूर्ण झालं.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} यांचा स्वभाव खूप मनमिळाऊ आहे.` : 'इथल्या कर्मचाऱ्यांचा स्वभाव खूप मनमिळाऊ आहे.'} पुढच्या वेळीही नक्की इथेच येईन.`,
  (s, f) =>
    `गर्दी असूनही अजिबात घाईगडबड न करता माझे ${s.service} अगदी लक्षपूर्वक पूर्ण केले.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'हे ठिकाण'} स्वच्छतेला खूप महत्त्व देते. काम सुरू करण्यापूर्वी सर्व माहिती नीट दिली जाते.`,
  (s, f) =>
    `मित्राच्या सांगण्यावरून${f.useArea ? ` ${s.area} मध्ये` : ''} आलो होतो आणि अनुभव खरोखरच छान आला.`,
  (s, f) =>
    `प्रामाणिक आणि योग्य सल्ला मिळाला, उगाच मोठेपणा नव्हता.${f.useSeo ? ` ${s.seo} चा चांगला अनुभव मिळाला.` : ''}`,
  (s, f) =>
    `बसण्याची सोय नीटनेटकी आणि आरामदायक होती. स्टाफने आपुलकीने विचारपूस करून काम पूर्ण केले.`,
  (s, f) =>
    `दुसऱ्यांदा${f.useBiz ? ` ${s.biz}` : ' इथे'} आलोय आणि आजही कामाचा दर्जा तितकाच चांगला टिकून आहे.`,
  (s, f) =>
    `छोट्या छोट्या तपशिलांकडे लक्ष देणे ही यांची खासियत वाटली. कामात अजिबात निष्काळजीपणा नव्हता.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} यांनी माझ्या सोयीनुसार वेळ दिला.` : 'टीमने माझ्या सोयीची पूर्ण काळजी घेतली.'} अनुभव खूप सोपा आणि सुखद होता.`,
  (s, f) =>
    `${s.service} करताना अजिबात दडपण जाणवले नाही. सगळं काम शांत आणि मोकळ्या वातावरणात पार पडलं.`,
  (s, f) =>
    `${f.useArea ? `${s.area} परिसरात` : 'जवळपास'} नीटनेटकी आणि शांत जागा हवी असेल तर नक्की विचार करू शकता.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} चं` : 'इथलं'} वैशिष्ट्य म्हणजे हे ग्राहकाचं म्हणणं शांतपणे ऐकून घेतात.`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} बद्दलचा` : `माझ्या ${s.service} बद्दलचा`} अनुभव पूर्णपणे समाधानकारक राहिला. काम साधेपणाने पण नीट केले गेले.`,
  (s, f) =>
    `माझ्याकडे वेळ कमी होता, तरीही त्यांनी कामाच्या दर्जात तडजोड न करता वेळेत काम पूर्ण करून दिलं.`,
  (s, f) =>
    `सर्व काही पारदर्शक होतं — वेळेचा आणि खर्चाचा अंदाज आधीच दिला गेला. वागणूक आणि काम दोन्ही छान.`,
  (s, f) =>
    `स्वच्छता पाहूनच मन प्रसन्न झालं.${f.useBiz ? ` ${s.biz}` : ' इथले'} कर्मचारी आपल्या कामात खरंच कुशल आहेत.`,
  (s, f) =>
    `माझ्या पसंतीनुसार काम करून मिळालं, कुठेही मनाविरुद्ध काही झालं नाही. धन्यवाद.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} स्वतः सगळ्या कामावर लक्ष ठेवतात, हे पाहून छान वाटलं.` : 'संपूर्ण टीम एकमेकांशी खूप छान समन्वय ठेवून काम करते.'}`,
  (s, f) =>
    `संध्याकाळी आलो होतो, शांत वातावरण होतं आणि कामही लवकर आटोपलं.`,
  (s, f) =>
    `${f.useArea ? `${s.area} मध्ये` : 'इथे'} मी बऱ्याचदा येतो आणि प्रत्येक वेळी कामात सातत्य दिसून येतं.`,
  (s, f) =>
    `आरामदायी जागा, स्वच्छता आणि नम्र संवाद — यामुळे एकूण अनुभव खूप चांगला झाला.`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} साठी` : ''} खूप शांतपणे आणि व्यवस्थित काम केले जाते. घाईगडबड अजिबात नाही.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'हे ठिकाण'} ग्राहकांच्या आवडीला प्राधान्य देतं. निकाल मला हवा तसाच मिळाला.`,
  (s, f) =>
    `पहिल्याच भेटीत विश्वास वाटला. काम नीट, वेळेवर आणि योग्य दरात पूर्ण झालं.`,
  (s, f) =>
    `मी विचारलेल्या प्रत्येक प्रश्नाचे त्यांनी शांतपणे आणि स्पष्ट उत्तर दिले.`,
  (s, f) =>
    `थांबायला कमी वेळ लागला आणि कामावर लक्ष जास्त दिले गेले — ही गोष्ट मला खूप आवडली.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} यांच्या देखरेखीखाली` : 'संपूर्ण स्टाफसोबत'} माझा ${s.service} चा अनुभव छान राहिला.`,
  (s, f) =>
    `कोणीही घाई केली नाही आणि काम झाल्यावर सगळं व्यवस्थित वाटलं का याची विचारपूसही केली.`,
  (s, f) =>
    `येणं खूप सोपं होतं${f.useArea ? `, ${s.area} मध्ये सहज शोधता आलं` : ''} आणि कामही समाधानकारक झालं.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} मध्ये` : 'इथे'} ग्राहकांच्या वेळेचा आदर केला जातो, हे अनुभवायला मिळालं.`,
  (s, f) =>
    `चांगलं वातावरण आणि स्वच्छ काम${f.useSeo ? ` — ${s.seo} साठी उत्तम सोय` : ''}. अगदी समाधानी आहे.`,
  (s, f) =>
    `कामाच्या दरम्यान मधोमध माझं मत विचारलं गेलं, त्यामुळे शेवटचा परिणाम अगदी बरोबर आला.`,
  (s, f) =>
    `इथली शिस्त आणि नीटनेटकेपणा खूप आवडला. नक्की पुन्हा भेट देईन.`,
  (s, f) =>
    `योग्य सल्ला आणि साधी वागणूक हीच यांची ओळख आहे. माझे ${s.service} आरामात झाले.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} ची टीम` : 'इथले लोक'} काम कंटाळा न करता अगदी मनापासून करतात.`,
  (s, f) =>
    `${f.useArea ? `${s.area}` : 'या भागात'} शांत आणि व्यवस्थित सेवेसाठी ही जागा खूप योग्य वाटली.`,
  (s, f) =>
    `कामाचा वेग आणि स्वच्छता दोन्हीचा छान समतोल होता. कोणताही त्रास न होता वेळ छान गेला.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} यांनी स्वतः सगळं पाहिले` : 'स्टाफने स्वतः लक्ष दिले'} आणि काम मनासारखे झाले.`,
  (s, f) =>
    `साधा, स्वच्छ आणि विश्वासार्ह अनुभव${f.useSeo ? ` (${s.seo})` : ''}. कशाचीच कमतरता जाणवली नाही.`,
  (s, f) =>
    `जे सांगितले तसेच काम झाले आणि दर्जाही उत्तम राखला गेला. समाधानकारक भेट होती.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'इथून'} बाहेर पडताना खूप छान वाटलं. सगळ्यांची वागणूक आपुलकीची होती.`,
];

// =============================================================================
// 55+ AUTHENTIC HINGLISH (PURE ROMAN HINDI) REVIEW TEMPLATES
// Zero Devanagari, natural everyday conversational phrasing
// =============================================================================
const HINGLISH_REVIEW_BANK: TemplateBuilder[] = [
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'Yahan'}${f.useArea ? ` (${s.area})` : ''} aakar ${s.service} karwaya. Kaam bahut aaram aur safai ke saath kiya gaya, bilkul jaldbazi nahi thi.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ne meri baat dhyan se suni aur sahi salah di.` : 'Yahan ke logon ne meri zaroorat ko dhyan se suna aur sahi bataya.'} Kul milakar tajurba kaafi accha raha.`,
  (s, f) =>
    `Saaf-safai aur bartaav dono pasand aaye.${f.useSeo ? ` ${s.seo} ke liye gaya tha aur kaam poori tarah theek raha.` : ` Mera ${s.service} samay par poora ho gaya.`}`,
  (s, f) =>
    `Pehli baar${f.useBiz ? ` ${s.biz}` : ' yahan'} aaya tha aur mahaul kaafi shaant aur aaramdayak laga. Koi faltu cheez thopne ki koshish nahi ki gayi.`,
  (s, f) =>
    `${f.useArea ? `${s.area} ke paas` : 'Yahan'} sahi samay par kaam aur theek daam dono mile. Wahan ke log kaafi milansaar aur madad karne wale hain.`,
  (s, f) =>
    `Mera ${s.service} bahut hi saleeke se kiya gaya.${f.useBiz ? ` ${s.biz} ki poori toli` : ' Yahan ke log'} har chhoti baat ka dhyan rakhte hain.`,
  (s, f) =>
    `Andar aate hi accha laga kyunki poori jagah saaf-suthri rakhi hui thi.${f.useSeo ? ` ${s.seo} ke liye gaya tha aur ummeed ke hisaab se madad mili.` : ''}`,
  (s, f) =>
    `Zyada intezar nahi karna pada aur kaam ki gunvatta bhi kaafi acchi lagi.${f.useOwner ? ` ${s.owner} ne khud dhyan diya ki sab theek rahe.` : ''}`,
  (s, f) =>
    `Dobara aane layak jagah hai. Kaam mein safai dikhti hai aur pehle se hi saari baat saaf bata di jaati hai.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} mein` : 'Yahan'} mera tajurba bahut aaramdayak raha. Sabhi ke baat karne ka dhang bahut narm tha.`,
  (s, f) =>
    `Gharwalon ke saath gaya tha aur kisi ko koi shikayat nahi hui.${f.useArea ? ` ${s.area} mein yeh ek bharosemand jagah hai.` : ''}`,
  (s, f) =>
    `Jaisa maine bataya tha bilkul waisa hi ${s.service} mila. Kaam ke prati unka dhyan dekhkar dil khush ho gaya.`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} ke liye` : `${s.service} ke liye`} ek badhiya jagah hai. Saaf saaman, shaant mahaul aur samay ki pabandi acchi lagi.`,
  (s, f) =>
    `Daam ke hisaab se kaam kaafi santoshjanak laga. Bina kisi jhanjhat ke poora kaam samay par nipat gaya.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ka bartaav bahut apnaapan wala laga.` : 'Yahan kaam karne walon ka bartaav bahut apnaapan wala tha.'} Aage bhi yahin aana pasand karunga.`,
  (s, f) =>
    `Bheed hone ke bawajood kisi ne jaldbazi nahi dikhayi aur mera ${s.service} poore dhyan se kiya gaya.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'Yeh jagah'} safai par kaafi zor deti hai. Kaam shuru karne se pehle har baat saaf taur par samjhayi gayi.`,
  (s, f) =>
    `Dost ke kehne par${f.useArea ? ` ${s.area} mein` : ''} yahan aaya tha aur sach kahun toh anubhav waqai accha raha.`,
  (s, f) =>
    `Seedhe aur sachche sujhav mile, koi dikhawa nahi tha.${f.useSeo ? ` ${s.seo} se kaafi khush hoon.` : ''}`,
  (s, f) =>
    `Baithne ki jagah saaf aur aaramdayak thi. Logon ne muskura kar swagat kiya aur poora kaam acche se sambhala.`,
  (s, f) =>
    `Doosri baar${f.useBiz ? ` ${s.biz}` : ' yahan'} aaya hoon aur kaam ka star aaj bhi pehle jaisa hi badhiya bana hua hai.`,
  (s, f) =>
    `Chhoti-chhoti baaton par dhyan dena inki sabse badi khoobi lagi. Kaam mein poori safai aur dhyan dikhta hai.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ne meri suvidha ke hisaab se poora samay diya.` : 'Wahan ke logon ne meri suvidha ka poora khayal rakha.'} Anubhav bahut aasaan raha.`,
  (s, f) =>
    `${s.service} karwate waqt bilkul jhijhak mehsoos nahi hui. Mahaul kaafi shaant aur sukoon bhara tha.`,
  (s, f) =>
    `${f.useArea ? `${s.area} ilake mein` : 'Aas-paas'} agar koi saaf-suthri jagah dhoondh raha hai toh yahan aa sakta hai.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} ki` : 'Yahan ki'} sabse acchi baat yeh hai ki woh grahak ki baat dhairya se sunte hain.`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} ke tajurbe se` : `Apne ${s.service} ke tajurbe se`} poori tarah khush hoon. Kaam bina dikhawe ke imaandari se kiya gaya.`,
  (s, f) =>
    `Mere paas samay kam tha lekin phir bhi unhone gunvatta kam kiye bina waqt par kaam poora kar diya.`,
  (s, f) =>
    `Har cheez pehle se saaf thi, koi chhupa hua kharch nahi tha. Bartaav aur kaam dono se poora santosh mila.`,
  (s, f) =>
    `Saaf-safai dekhkar hi mann khush ho gaya.${f.useBiz ? ` ${s.biz}` : ' Yahan'} ke log apne kaam mein kaafi maahir hain.`,
  (s, f) =>
    `Jaisa maine socha tha usse bilkul bhatke bina, sateek aur saaf kaam kiya gaya. Shukriya.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} khud har kaam ki dekhrekh karte hain, yeh dekhkar bharosa badha.` : 'Yahan sabhi log acche taalmel ke saath kaam karte hain.'}`,
  (s, f) =>
    `Shaam ke waqt aaya tha, shor-sharaba kam tha aur sewa bhi jaldi mil gayi.`,
  (s, f) =>
    `${f.useArea ? `${s.area} mein` : 'Yahan'} main pehle bhi aa chuka hoon aur har baar kaam ek jaisa accha milta hai.`,
  (s, f) =>
    `Baithne ki sahi suvidha, saaf jagah aur narm bartaav — kul milakar sab kuch badhiya raha.`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} ke liye` : ''} kaafi suljha hua tareeka apnaya jaata hai. Kisi tarah ki hadbadi nahi dikhi.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'Yeh jagah'} grahak ki pasand ko aage rakhti hai. Nateeja jaisa chahiye tha waisa hi nikla.`,
  (s, f) =>
    `Pehli hi mulaqat mein bharosa ban gaya. Kaam saaf, samay par aur sahi daam mein ho gaya.`,
  (s, f) =>
    `Mere har sawal ka bina chidhe aaram se jawab diya gaya aur poori jankari mili.`,
  (s, f) =>
    `Intezar kam aur kaam par dhyan zyada — isi wajah se yahan ka tajurba khaas laga.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ke bharose aur dekhrekh mein` : 'Wahan ke logon ki madad se'} mera ${s.service} badhiya raha.`,
  (s, f) =>
    `Kisi ne jaldi nahi machayi aur aakhir mein yeh bhi poocha ki sab theek laga ya nahi.`,
  (s, f) =>
    `Aane mein koi dikkat nahi hui${f.useArea ? `, ${s.area} mein aasani se mil gaya` : ''} aur kaam bhi badhiya hua.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'Yahan'} aakar mehsoos hua ki grahak ke samay ki keemat samjhi jaati hai.`,
  (s, f) =>
    `Accha mahaul aur saaf kaam${f.useSeo ? ` — ${s.seo} ke liye badhiya jagah` : ''}. Poori tarah santusht hoon.`,
  (s, f) =>
    `Kaam ke beech mein meri pasand poochi gayi, jisse aakhiri nateeja bilkul sahi aaya.`,
  (s, f) =>
    `Safai aur dhang dekhkar bahut accha laga. Pakka phir se aana chahunga.`,
  (s, f) =>
    `Sahi salah aur saada bartaav hi is jagah ki pehchaan hai. Mera ${s.service} aasani se poora ho gaya.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} ke log` : 'Yahan ke log'} kaam ko bojh samajhkar nahi balki dil se aur dhyan se karte hain.`,
  (s, f) =>
    `${f.useArea ? `${s.area}` : 'Is taraf'} shaant aur vyavasthit sewa ke liye yeh jagah kaafi sahi lagi.`,
  (s, f) =>
    `Kaam ki raftar aur safai dono mein accha taalmel tha. Bina thakaan ke poora kaam nipat gaya.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ne khud poora dhyan diya` : 'Sabhi logon ne khud poora dhyan diya'} aur kaam ummeed ke mutabik poora hua.`,
  (s, f) =>
    `Saada, swachh aur bharosemand tajurba${f.useSeo ? ` (${s.seo})` : ''}. Kisi cheez ki kami mehsoos nahi hui.`,
  (s, f) =>
    `Jo bataya gaya wahi mila aur kaam ka star bhi saaf dikha. Samay accha beeta.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'Yahan'} se bahar nikalte waqt poori khushi mehsoos hui. Sabka bartaav accha tha.`,
];

// =============================================================================
// 5-SLOT PATTERN BANKS:
// Slot 0 (Top / #5 from bottom): Short (+SEO)
// Slot 1 (#4 from bottom): Professional (+SEO)
// Slot 2 (#3 from bottom): Detailed (+SEO)
// Slot 3 (#2 from bottom): Average
// Slot 4 (Bottom / #1 from bottom): Poor
// =============================================================================
type PatternKey = 'short' | 'professional' | 'detailed' | 'average' | 'poor';

const PATTERN_BANKS: Record<QualityReviewLanguage, Record<PatternKey, TemplateBuilder[]>> = {
  en: {
    short: [
      (s, f) =>
        `${f.useBiz ? `Happy with ${s.biz}.` : 'Happy with how it turned out.'} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Good ${s.seo} for ${s.service}.` : `Needed ${s.seo} and they did a nice job.`) : `They did a good job on my ${s.service}.`}`,
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `${svcEarly ? `My ${s.service} turned out nicely` : 'Turned out really nicely'}${f.useBiz ? ` at ${s.biz}` : ''}. ${f.useSeo && s.seo ? (s.seoIsPlace ? `Reliable ${s.seo}.` : `Tried ${s.seo} and liked how it came out.`) : `${f.useArea ? `Handy spot in ${s.area}.` : 'Will go back.'}`}`;
      },
      (s, f) =>
        `Pretty pleased${f.useBiz ? ` with ${s.biz}` : ''}. ${f.useSeo && s.seo ? (s.seoIsPlace ? `Solid ${s.seo} for ${s.service}.` : `Happy with how ${s.seo} turned out.`) : 'Will probably go back.'}`,
      (s, f) =>
        `They did clean work${f.useBiz ? ` at ${s.biz}` : ''}. ${f.useSeo && s.seo ? (s.seoIsPlace ? `Nice ${s.seo} for ${s.service}...` : `Got ${s.seo} done... turned out how I wanted.`) : 'Turned out just how I wanted.'}`,
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Liked how ${svcEarly ? `my ${s.service}` : 'it all'} went${f.useBiz ? ` at ${s.biz}` : ''}. ${f.useSeo && s.seo ? (s.seoIsPlace ? `Glad I checked out this ${s.seo}.` : `Tried ${s.seo} and was happy with it.`) : 'Pricing felt fair.'}`;
      },
      (s, f) =>
        `${f.useBiz ? `${s.biz} did a decent job.` : 'Did a decent job.'} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Helpful ${s.seo} for ${s.service}.` : `Really happy with ${s.seo}.`) : 'Would visit again.'}`,
    ],
    professional: [
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `${f.useBiz ? `${s.biz} handled things properly.` : 'Everything went smoothly.'} ${f.useOwner ? `${s.owner} was really helpful... explained everything properly before starting.` : `They listened properly to what I wanted${svcEarly ? ` for my ${s.service}` : ''}.`} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Good ${s.seo} to go to.` : `Happy with how ${s.seo} came out.`) : 'Will visit again.'}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `They explained everything properly before starting${svcEarly ? ` my ${s.service}` : ''}${f.useBiz ? ` at ${s.biz}` : ''}. ${f.useSeo && s.seo ? (s.seoIsPlace ? `Nice ${s.seo} for ${s.service}.` : `Tried ${s.seo} and liked the result.`) : `${f.useArea ? `Easy spot in ${s.area}.` : 'Worked out fine.'}`}`;
      },
      (s, f) =>
        `${f.useBiz ? `${s.biz} did a good job.` : 'They did a good job here.'} ${f.useOwner ? `${s.owner} was really helpful... explained everything properly before starting.` : `Staff answered my questions properly without rushing.`} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Reliable ${s.seo} for ${s.service}.` : `Liked how my ${s.seo} turned out.`) : 'Happy with the result.'}`,
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Pricing was clear right from the start${f.useBiz ? ` at ${s.biz}` : ''}. ${svcEarly ? `My ${s.service} turned out nicely.` : 'It turned out well.'} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Good ${s.seo} overall.` : `Tried ${s.seo} and had no issues.`) : 'Would go back.'}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Pretty smooth experience${f.useBiz ? ` at ${s.biz}` : ''}. ${svcEarly ? `They paid proper attention to my ${s.service}.` : 'They listened well and got it right.'} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Worth keeping in mind as a ${s.seo}.` : `Happy with my ${s.seo}.`) : 'All good overall.'}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Honestly satisfied${f.useBiz ? ` with ${s.biz}` : ''}. ${f.useOwner ? `${s.owner} made sure I got what I asked for.` : `The result matched what I asked for${svcEarly ? ` on my ${s.service}` : ''}.`} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Nice ${s.seo} overall.` : `Needed ${s.seo} and it worked out well.`) : `${f.useArea ? `Handy around ${s.area}.` : 'Turned out well.'}`}`;
      },
    ],
    detailed: [
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Honestly glad I picked${f.useBiz ? ` ${s.biz}` : ' this place'}. They took a minute to hear what I wanted${svcEarly ? ` for my ${s.service}` : ''} instead of guessing. The rates were fair and the finish matched what I had in mind. ${f.useSeo && s.seo ? (s.seoIsPlace ? `Good ${s.seo} if you want straightforward work.` : `Happy with how ${s.seo} came out.`) : `${f.useArea ? `Easy to find in ${s.area} too.` : 'Would go back.'}`}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Really liked the outcome${f.useBiz ? ` at ${s.biz}` : ''}${svcEarly ? ` for my ${s.service}` : ''}. ${f.useOwner ? `${s.owner} listened properly and explained the steps before starting.` : 'They listened properly first instead of guessing, which helped.'} Didn't take too long either, and it looks natural. ${f.useSeo && s.seo ? (s.seoIsPlace ? `Good ${s.seo} to keep in mind.` : `Would go back again for ${s.seo}.`) : `${f.useArea ? `Handy place in ${s.area}.` : 'Happy overall.'}`}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `${svcEarly ? `My ${s.service}` : 'Things'}${f.useBiz ? ` at ${s.biz}` : ''} turned out well. Wasn't sure what to go with at first, so having plain honest suggestions actually helped. ${f.useSeo && s.seo ? (s.seoIsPlace ? `Nice ${s.seo} for straightforward work.` : `Got ${s.seo} done and liked the result.`) : 'Everything felt easy from start to wrap-up.'} Would return.`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `${f.useBiz ? `${s.biz} made ${svcEarly ? `my ${s.service}` : 'things'} easy.` : `Things felt straightforward${svcEarly ? ` for my ${s.service}` : ''}.`} Nobody pushed extra stuff I didn't ask for, and they checked if it looked right before finishing. ${f.useSeo && s.seo ? (s.seoIsPlace ? `Steady ${s.seo} for regular visits.` : `Tried ${s.seo} and was happy with it.`) : 'Left pretty happy.'}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Been${f.useBiz ? ` to ${s.biz}` : ' here'} before${svcEarly ? ` for ${s.service}` : ''} and the work stays consistent. They tell you the rate upfront, listen to what you prefer, and take proper care. ${f.useSeo && s.seo ? (s.seoIsPlace ? `Glad to have a good ${s.seo} nearby.` : `Needed ${s.seo} and it went smoothly.`) : `${f.useArea ? `Convenient around ${s.area}.` : 'Decent every time.'}`}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Liked how relaxed it felt${f.useBiz ? ` at ${s.biz}` : ''}... nobody hurried me at all. They answered my questions properly${svcEarly ? ` about ${s.service}` : ''} and got the finish right. ${f.useSeo && s.seo ? (s.seoIsPlace ? `Good ${s.seo} overall.` : `Happy with how ${s.seo} went.`) : `${f.useArea ? `Nice spot in ${s.area}.` : 'Worth coming back.'}`}`;
      },
    ],
    average: [
      (s, f) =>
        `Pretty decent overall${f.useBiz ? ` at ${s.biz}` : ''}. The ${s.service} turned out fine.`,
      (s, f) =>
        `It was okay overall... the ${s.service} turned out alright, nothing too special.`,
      (s, f) =>
        `${s.service.charAt(0).toUpperCase() + s.service.slice(1)} was average${f.useBiz ? ` at ${s.biz}` : ''}. Basics were fine, though it could be smoother.`,
      (s, f) =>
        `Fair visit overall${f.useBiz ? ` at ${s.biz}` : ''}. Things were okay, though nothing stood out.`,
      (s, f) =>
        `Things went fine for ${s.service}... not bad at all, pretty standard.`,
      (s, f) =>
        `Decent enough${f.useArea ? ` around ${s.area}` : ''}. Result was alright, with small room to improve.`,
    ],
    poor: [
      (s, f) =>
        `Honestly disappointed with my ${s.service}${f.useBiz ? ` at ${s.biz}` : ''}. Didn't turn out as well as I hoped.`,
      (s, f) =>
        `Not satisfied with how my ${s.service} went${f.useBiz ? ` at ${s.biz}` : ''}. Felt a bit rushed overall.`,
      (s, f) =>
        `Left pretty frustrated after my ${s.service}${f.useBiz ? ` at ${s.biz}` : ''}. Just wasn't happy with the finish.`,
      (s, f) =>
        `Below what I expected today${f.useBiz ? ` at ${s.biz}` : ''}. The ${s.service} felt uneven... hope it improves next time.`,
      (s, f) =>
        `Would not recommend based on today's ${s.service}${f.useBiz ? ` at ${s.biz}` : ''}. Didn't match what I asked for.`,
      (s, f) =>
        `Disappointed overall${f.useBiz ? ` with ${s.biz}` : ''}. The ${s.service} didn't work out well for me today.`,
    ],
  },

  hi: {
    short: [
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'यहाँ'}${f.useArea ? ` (${s.area})` : ''} से ${f.useSeo && s.seo ? s.seo : s.service} करवाकर बहुत अच्छा लगा। काम एक नंबर और टाइम पर हुआ।`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} के लिए काफी बढ़िया जगह है। स्टाफ का नेचर अच्छा है और काम में कोई जल्दबाज़ी नहीं थी।`,
      (s, f) =>
        `आराम से और बिना किसी झंझट के ${f.useSeo && s.seo ? s.seo : s.service} हो गया।${f.useBiz ? ` ${s.biz}` : ' यहाँ'} की सफाई और वाइब दोनों पसंद आई।`,
      (s, f) =>
        `साफ-सफाई और समय की पाबंदी दोनों बढ़िया लगीं। ${f.useSeo && s.seo ? s.seo : s.service} जैसा चाहा था वैसा ही मिला।`,
      (s, f) =>
        `${f.useArea ? `${s.area} के पास ` : ''}${f.useSeo && s.seo ? s.seo : s.service} के लिए सही जगह है। दोबारा ज़रूर आऊंगा।`,
      (s, f) =>
        `कम टाइम में बढ़िया काम और सही दाम। ${f.useSeo && s.seo ? s.seo : s.service} का अनुभव एकदम पैसा वसूल रहा।`,
    ],
    professional: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} में` : 'यहाँ'} ${f.useSeo && s.seo ? s.seo : s.service} काफी आराम से और सलीके से किया गया।${f.useOwner ? ` ${s.owner} ने खुद हर चीज़ अच्छे से समझाई` : ' स्टाफ ने भी पहले ही सारी बात साफ बता दी'}, कोई उलझन नहीं रही।`,
      (s, f) =>
        `${f.useArea ? `${s.area} साइड ` : ''}${f.useSeo && s.seo ? s.seo : s.service} के लिए यह जगह काफी भरोसेमंद लगी। काम करने का तरीका अच्छा है और किसी ने बिना वजह कुछ एक्स्ट्रा बेचने की कोशिश नहीं की।`,
      (s, f) =>
        `अंदर जाते ही सफाई और अच्छा माहौल देखकर बढ़िया लगा। ${f.useSeo && s.seo ? s.seo : s.service} के लिए इन्होंने सही सलाह दी और काम भी समय पर निपट गया।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} के लोगों` : 'यहाँ के स्टाफ'} ने मेरी बात आराम से सुनी और वैसा ही ${f.useSeo && s.seo ? s.seo : s.service} कर के दिया। रेट भी ठीक लगे।`,
      (s, f) =>
        `अच्छा नेचर, साफ-सुथरी जगह और क्लियर बिलिंग — यही वजह है कि ${f.useSeo && s.seo ? s.seo : s.service} का पूरा अनुभव बहुत अच्छा रहा।`,
      (s, f) =>
        `छोटी-छोटी बातों पर ध्यान और समय की कद्र यहाँ साफ दिखती है। ${f.useSeo && s.seo ? s.seo : s.service} के लिए बिना टेंशन के यहाँ आया जा सकता है।`,
    ],
    detailed: [
      (s, f) =>
        `आज मैं${f.useBiz ? ` ${s.biz}` : ''}${f.useArea ? ` (${s.area})` : ''} में ${f.useSeo && s.seo ? s.seo : s.service} के लिए आया था और सच में बहुत अच्छा लगा। सबसे अच्छी बात ये थी कि स्टाफ ने पहले आराम से मेरी बात सुनी और सारे ऑप्शन समझाए। पूरी जगह साफ-सुथरी थी और भीड़ होने के बावजूद किसी ने जल्दबाज़ी नहीं की। रिजल्ट एकदम मन का मिला, दोबारा ज़रूर आऊंगा।`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} के लिए${f.useBiz ? ` ${s.biz}` : ' यहाँ'} आने का फैसला एकदम सही रहा।${f.useOwner ? ` ${s.owner} ने खुद ध्यान रखा कि सब आराम से हो जाए।` : ''} ज़्यादा इंतज़ार भी नहीं करना पड़ा, माहौल काफी शांत था और जो दाम पहले तय हुआ था बिल्कुल वही लिया गया। काम में पूरी सफाई और ध्यान दिखा।`,
      (s, f) =>
        `दोस्त के कहने पर${f.useArea ? ` ${s.area} में` : ''} यहाँ ${f.useSeo && s.seo ? s.seo : s.service} करवाने आया था। आते ही स्टाफ ने अच्छे से बात की, हर जगह साफ-सफाई थी और काम के बीच में भी मुझसे पूछा कि सब ठीक लग रहा है या नहीं। बिना किसी झंझट के समय पर पूरा काम हो गया और काफी संतुष्टि मिली।`,
      (s, f) =>
        `शाम के टाइम थोड़ी भीड़ थी फिर भी${f.useBiz ? ` ${s.biz}` : ' यहाँ'} के स्टाफ ने बिना चिढ़े सबको बराबर समय दिया। मेरा ${f.useSeo && s.seo ? s.seo : s.service} बड़े ध्यान से और आराम से किया गया और आखिर में पूछा भी कि कोई बदलाव चाहिए क्या। आजकल इतना अच्छा नेचर और काम कम ही जगह दिखता है।`,
      (s, f) =>
        `फैमिली के साथ आकर ${f.useSeo && s.seo ? s.seo : s.service} लिया और घर में सबको यहाँ का काम और माहौल पसंद आया। बैठने की आरामदायक जगह, साफ-सुथरा सेटअप और मिलनसार लोगों की वजह से पूरा समय अच्छा बीता। कोई छिपा हुआ खर्च भी नहीं था, दाम के हिसाब से काम बढ़िया रहा।`,
      (s, f) =>
        `पहली बार यहाँ आया था पर काम देखकर पूरा भरोसा बन गया। ${f.useSeo && s.seo ? s.seo : s.service} के दौरान इन्होंने जल्दी निपटाने की बजाय सही फिनिश और सफाई पर ध्यान दिया। अगर आप बिना दिखावे के बढ़िया और ईमानदार काम चाहते हैं तो यह जगह काफी अच्छी है।`,
    ],
    average: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} में` : 'यहाँ'} कुल मिलाकर अनुभव ठीक-ठाक रहा। ${s.service} का काम तो सही हो गया, लेकिन थोड़ा ज़्यादा इंतज़ार करना पड़ा।`,
      (s, f) =>
        `काम ठीक था और स्टाफ का नेचर भी अच्छा था, बस स्पीड थोड़ी और तेज़ हो सकती थी।`,
      (s, f) =>
        `जगह साफ थी और ${s.service} ठीक-ठाक रहा। बहुत कुछ खास तो नहीं लगा, पर काम आराम से निपट गया।`,
      (s, f) =>
        `रेट और काम दोनों सामान्य लगे। बुकिंग और काउंटर पर थोड़ा बेहतर तालमेल होता तो और अच्छा लगता।`,
      (s, f) =>
        `ज़रूरत के हिसाब से जगह ठीक है, लेकिन सफाई और टाइम मैनेजमेंट पर थोड़ा और ध्यान दिया जा सकता है।`,
      (s, f) =>
        `${f.useArea ? `${s.area} में` : 'यहाँ'} अनुभव मिला-जुला रहा। अगली बार थोड़ी तेज़ सर्विस की उम्मीद रहेगी।`,
    ],
    poor: [
      (s, f) =>
        `आज का अनुभव उतना अच्छा नहीं रहा${f.useBiz ? ` (${s.biz})` : ''}। काफी देर इंतज़ार करना पड़ा, सही जानकारी भी नहीं मिली और ${s.service} जल्दबाज़ी में कर दिया गया।`,
      (s, f) =>
        `साफ-सफाई और समय का बिल्कुल ध्यान नहीं दिखा। एक ही बात दो बार बोलने के बाद भी किसी ने ठीक से सुना नहीं।`,
      (s, f) =>
        `जैसी उम्मीद थी वैसा काम नहीं मिला। भीड़ कम होने के बाद भी सर्विस बहुत धीमी थी और बात करने का तरीका भी अच्छा नहीं लगा।`,
      (s, f) =>
        `${s.service} के लिए आए थे पर पूरी व्यवस्था बिखरी हुई लगी। समय काफी खराब हुआ और नतीजा भी ठीक नहीं निकला।`,
      (s, f) =>
        `जो बोला गया था वैसी क्वालिटी बिल्कुल नहीं दिखी। यहाँ काम के तरीके और देखभाल में सुधार की बहुत ज़रूरत है।`,
      (s, f) =>
        `बिलिंग और सर्विस दोनों में काफी कन्फ्यूजन था। ग्राहक की बात ध्यान से नहीं सुनी गई, जिससे पूरा मूड खराब हो गया।`,
    ],
  },

  mr: {
    short: [
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'इथे'}${f.useArea ? ` (${s.area})` : ''} मध्ये ${f.useSeo && s.seo ? s.seo : s.service} खूप मस्त झालं. काम स्वच्छ आणि वेळेत करून दिलं.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} साठी एकदम छान आणि स्वच्छ ठिकाण आहे. स्टाफ खूप मनमिळाऊ आणि समजूतदार वाटला.`,
      (s, f) =>
        `काहीही गडबड न होता ${f.useSeo && s.seo ? s.seo : s.service} आरामात पार पडलं.${f.useBiz ? ` ${s.biz}` : ' इथली'} व्यवस्था मनापासून आवडली.`,
      (s, f) =>
        `स्वच्छता आणि वेळेचं नियोजन दोन्ही मस्त होतं. ${f.useSeo && s.seo ? s.seo : s.service} अगदी हवं तसं झालं.`,
      (s, f) =>
        `${f.useArea ? `${s.area} मध्ये ` : ''}${f.useSeo && s.seo ? s.seo : s.service} साठी उत्तम जागा आहे. परत नक्की येईन.`,
      (s, f) =>
        `कमी वेळेत चांगलं काम आणि योग्य दर. ${f.useSeo && s.seo ? s.seo : s.service} चा अनुभव एकदम पैसा वसूल होता.`,
    ],
    professional: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये` : 'इथे'} ${f.useSeo && s.seo ? s.seo : s.service} खूप निवांत आणि नीटनेटकेपणाने करून मिळालं.${f.useOwner ? ` ${s.owner} यांनी स्वतः सगळं समजावून सांगितलं` : ' स्टाफनेही आधीच सगळी माहिती नीट दिली'}, कुठेही गोंधळ झाला नाही.`,
      (s, f) =>
        `${f.useArea ? `${s.area} भागात ` : ''}${f.useSeo && s.seo ? s.seo : s.service} साठी ही जागा खरंच विश्वासार्ह आहे. कोणाचीही घाई नाही आणि उगाच काही एक्स्ट्रा घ्यायची सक्ती नाही.`,
      (s, f) =>
        `आत येताच स्वच्छता आणि शांत वातावरण पाहून खूप छान वाटलं. ${f.useSeo && s.seo ? s.seo : s.service} बद्दल प्रामाणिक सल्ला मिळाला आणि कामही वेळेत पूर्ण झालं.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} च्या टीमने` : 'इथल्या लोकांनी'} माझं म्हणणं शांतपणे ऐकून घेतलं आणि अगदी तसंच ${f.useSeo && s.seo ? s.seo : s.service} करून दिलं.`,
      (s, f) =>
        `आपुलकीचं बोलणं, स्वच्छ जागा आणि स्पष्ट बिलिंग यामुळे ${f.useSeo && s.seo ? s.seo : s.service} चा अनुभव खूप सकारात्मक राहिला.`,
      (s, f) =>
        `छोट्या गोष्टींकडे लक्ष आणि वेळेची कदर इथे लगेच जाणवते. ${f.useSeo && s.seo ? s.seo : s.service} साठी निवांतपणे इथे येऊ शकता.`,
    ],
    detailed: [
      (s, f) =>
        `आज मी${f.useBiz ? ` ${s.biz}` : ''}${f.useArea ? ` (${s.area})` : ''} इथे ${f.useSeo && s.seo ? s.seo : s.service} साठी आलो होतो आणि अनुभव खूपच छान आला. स्टाफने आधी मला नेमकं काय हवंय ते शांतपणे विचारून घेतलं आणि सगळे पर्याय नीट समजावून सांगितले. जागा अगदी स्वच्छ होती आणि गर्दी असूनही अजिबात घाई केली नाही. कामाचा दर्जा आणि वागणूक दोन्ही खूप आवडलं.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} साठी${f.useBiz ? ` ${s.biz}` : ' इथे'} येण्याचा अनुभव अपेक्षेपेक्षा जास्त चांगला होता.${f.useOwner ? ` ${s.owner} यांनी स्वतः सगळ्या गोष्टींकडे लक्ष दिलं.` : ''} फार वेळ थांबावं लागलं नाही, वातावरण शांत होतं आणि जे दर आधी ठरले होते अगदी तेवढेच घेतले. कामात कुठेही निष्काळजीपणा नव्हता.`,
      (s, f) =>
        `मित्राने सांगितलं म्हणून${f.useArea ? ` ${s.area} मध्ये` : ''} ${f.useSeo && s.seo ? s.seo : s.service} साठी आलो होतो. आत येताच आपुलकीने स्वागत झालं, स्वच्छतेची पूर्ण काळजी घेतली गेली आणि कामाच्या मध्ये मला पसंतीही विचारली गेली. कोणतीही कटकट न होता सगळं काम वेळेत पूर्ण झालं, परत नक्की येईन.`,
      (s, f) =>
        `संध्याकाळी थोडी गर्दी असूनही${f.useBiz ? ` ${s.biz}` : ' इथल्या'} स्टाफने शांत राहून प्रत्येक ग्राहकाकडे नीट लक्ष दिलं. माझं ${f.useSeo && s.seo ? s.seo : s.service} अगदी मन लावून करून दिलं आणि शेवटी सगळं बरोबर वाटलं का हेही विचारलं. आजकाल असा नम्र स्वभाव आणि चांगलं काम पाहून खरंच समाधान वाटतं.`,
      (s, f) =>
        `फॅमिलीसोबत इथे आलो होतो आणि घरातल्या सगळ्यांनाच ${f.useSeo && s.seo ? s.seo : s.service} चा अनुभव आवडला. बसायची नीटनेटकी सोय, स्वच्छ परिसर आणि मदत करणाऱ्या स्टाफमुळे वेळ खूप छान गेला. कोणताही छुपा खर्च नव्हता आणि पैशांचा योग्य मोबदला मिळाला.`,
      (s, f) =>
        `पहिल्यांदाच आलो होतो पण कामातला नीटनेटकेपणा आणि स्वच्छता पाहून खूप छान वाटलं. ${f.useSeo && s.seo ? s.seo : s.service} करताना त्यांनी वेळ देऊन चांगलं रिझल्ट दिलं. ज्यांना दिखाव्याशिवाय प्रामाणिक आणि व्यवस्थित काम हवंय त्यांच्यासाठी ही जागा उत्तम आहे.`,
    ],
    average: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} मधील` : 'इथला'} अनुभव एकंदरीत ठीकठाक होता. ${s.service} चं काम व्यवस्थित झालं, पण थोडं जास्त थांबावं लागलं.`,
      (s, f) =>
        `ठीकठाक अनुभव होता — स्टाफची वागणूक चांगली होती, फक्त कामाचा वेग थोडा अजून वाढू शकतो.`,
      (s, f) =>
        `जागा बऱ्यापैकी स्वच्छ होती आणि ${s.service} साधारण ठीक वाटलं. फार वेगळं काही नाही पण काम झालं.`,
      (s, f) =>
        `दर आणि काम दोन्ही ठीक होते. रिसेप्शनवरचं नियोजन थोडं अजून नीट होऊ शकतं.`,
      (s, f) =>
        `नेहमीच्या कामासाठी जागा ठीक आहे, पण स्वच्छता आणि वेळेच्या व्यवस्थापनात थोडी सुधारणा हवी.`,
      (s, f) =>
        `${f.useArea ? `${s.area} मध्ये` : 'इथे'} अनुभव सर्वसाधारण होता. पुढच्या वेळी थोडी जास्त तत्परता अपेक्षित आहे.`,
    ],
    poor: [
      (s, f) =>
        `आजचा अनुभव तितकासा चांगला नव्हता${f.useBiz ? ` (${s.biz})` : ''}. बराच वेळ थांबावं लागलं, कोणी नीट माहिती दिली नाही आणि ${s.service} घाईघाईत उरकलं गेलं.`,
      (s, f) =>
        `स्वच्छता आणि वेळेचं नियोजन अजिबात ठीक वाटलं नाही. एकच गोष्ट दोनदा सांगूनही कोणी लक्ष दिलं नाही.`,
      (s, f) =>
        `अपेक्षेप्रमाणे काम झालं नाही. गर्दी नसतानाही काम खूप संथ चालू होतं आणि बोलण्याची पद्धतही मदतगार नव्हती.`,
      (s, f) =>
        `${s.service} साठी आलो होतो पण सगळी व्यवस्था गोंधळलेली वाटली. बराच वेळ वाया गेला आणि निकालही समाधानकारक नव्हता.`,
      (s, f) =>
        `जे सांगितलं होतं तशी क्वालिटी अजिबात मिळाली नाही. इथल्या देखभालीत आणि कामाच्या पद्धतीत सुधारणा होणं गरजेचं आहे.`,
      (s, f) =>
        `बिलिंग आणि सर्व्हिस दोन्हीत खूप गोंधळ होता. ग्राहकाच्या बोलण्याकडे लक्ष न दिल्यामुळे पूर्ण मूड खराब झाला.`,
    ],
  },

  hinglish: {
    short: [
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'Yahan'}${f.useArea ? ` (${s.area})` : ''} par ${f.useSeo && s.seo ? s.seo : s.service} karwa ke kaafi khush hoon. Kaam ekdum saaf aur samay par hua.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} ke liye ekdum badiya aur saaf-suthri jagah hai. Logon ka bartaav bhi kaafi apnaapan wala tha.`,
      (s, f) =>
        `Bina kisi jhanjhat ke mera ${f.useSeo && s.seo ? s.seo : s.service} aasani se ho gaya.${f.useBiz ? ` ${s.biz}` : ' Yahan'} ka mahaul kaafi pasand aaya.`,
      (s, f) =>
        `Safai aur samay ki kadar dono dekhar dil khush ho gaya. ${f.useSeo && s.seo ? s.seo : s.service} ekdum sahi raha.`,
      (s, f) =>
        `${f.useArea ? `${s.area} ke paas ` : ''}${f.useSeo && s.seo ? s.seo : s.service} ke liye sahi jagah hai. Dobara zaroor aayenge.`,
      (s, f) =>
        `Kam waqt mein mast kaam aur theek daam. ${f.useSeo && s.seo ? s.seo : s.service} poora paisa vasool raha.`,
    ],
    professional: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} mein` : 'Yahan'} ${f.useSeo && s.seo ? s.seo : s.service} kaafi aaram aur saleeke se hua.${f.useOwner ? ` ${s.owner} ne pehle saari baat saaf samjha di` : ' Wahan ke logon ne pehle hi saari baat saaf bata di'}, bilkul uljhan nahi rahi.`,
      (s, f) =>
        `${f.useArea ? `${s.area} side ` : ''}${f.useSeo && s.seo ? s.seo : s.service} ke liye yeh ek bharosemand jagah lagi. Kisi ne bhi faltu cheez thopne ki koshish nahi ki aur kaam waqt par poora ho gaya.`,
      (s, f) =>
        `Andar aate hi saaf-safai aur shaant mahaul dekhkar accha laga. ${f.useSeo && s.seo ? s.seo : s.service} ke baare mein seedhi aur sachchi salah mili.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} ke logon` : 'Wahan ke logon'} ne meri zaroorat dhyan se suni aur jaisa kaha tha bilkul waisa hi ${f.useSeo && s.seo ? s.seo : s.service} kar ke diya.`,
      (s, f) =>
        `Narm bartaav, saaf jagah aur bina chhupe kharch wale hisaab ki wajah se ${f.useSeo && s.seo ? s.seo : s.service} ka tajurba kaafi accha raha.`,
      (s, f) =>
        `Chhoti-chhoti baaton par dhyan aur samay ki keemat yahan saaf dikhti hai. ${f.useSeo && s.seo ? s.seo : s.service} ke liye bina soche yahan aa sakte ho.`,
    ],
    detailed: [
      (s, f) =>
        `Aaj main${f.useBiz ? ` ${s.biz}` : ''}${f.useArea ? ` (${s.area})` : ''} par ${f.useSeo && s.seo ? s.seo : s.service} ke liye gaya tha aur sach kahun toh poora tajurba kaafi mast raha. Sabse acchi baat yeh lagi ki wahan ke logon ne pehle meri baat dhyan se suni aur har cheez aaram se samjhayi. Poori jagah saaf-suthri thi aur bheed hone ke baad bhi kisi ne bilkul jaldbazi nahi dikhayi. Dobara pakka aunga.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} ke liye${f.useBiz ? ` ${s.biz}` : ' yahan'} jaane ka faisla ekdum sahi nikla.${f.useOwner ? ` ${s.owner} ne khud dhyan rakha ki kisi cheez ki kami na rahe.` : ''} Intezaar bilkul zyada nahi karna pada, mahaul shaant tha aur daam bhi wahi laga jo shuru mein bataya gaya tha. Nateeja bilkul ummeed ke hisaab se aaya.`,
      (s, f) =>
        `Dost ke kehne par${f.useArea ? ` ${s.area} mein` : ''} yahan ${f.useSeo && s.seo ? s.seo : s.service} karwane aaya tha. Andar jaate hi acche se baat hui, har cheez saaf rakhi hui thi aur kaam ke beech mein bhi meri pasand poochi gayi. Bina kisi dikkat ke poora kaam waqt par ho gaya aur daam ke hisaab se poora paisa vasool laga.`,
      (s, f) =>
        `Shaam ko thodi bheed thi phir bhi${f.useBiz ? ` ${s.biz}` : ' yahan'} ke logon ne shaanti se sabhi ko poora samay diya. Mera ${f.useSeo && s.seo ? s.seo : s.service} bade dhyan se kiya gaya aur aakhir mein poocha bhi gaya ki sab theek laga ya nahi. Aajkal itna accha bartaav aur imaandar kaam kam hi jagah dekhne ko milta hai.`,
      (s, f) =>
        `Gharwalon ke saath aakar ${f.useSeo && s.seo ? s.seo : s.service} liya aur sabko yahan ka kaam aur mahaul dono pasand aaye. Baithne ki aaramdayak jagah, saaf saaman aur milansaar logon ki wajah se waqt kab nikal gaya pata hi nahi chala. Koi faltu kharch bhi nahi tha.`,
      (s, f) =>
        `Pehli baar aaya tha par pehli hi mulaqat mein bharosa ban gaya. ${f.useSeo && s.seo ? s.seo : s.service} ke dauran unhone jaldi niptane ke bajay sahi nateeje aur safai par dhyan diya. Saaf aur seedha kaam pasand karne walon ke liye yeh jagah kaafi sahi hai.`,
    ],
    average: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} mein` : 'Yahan'} kul milakar tajurba theek-thaak raha. ${s.service} ka kaam toh ho gaya, lekin thoda zyada intezaar karna pada.`,
      (s, f) =>
        `Saadhaaran anubhav tha — logon ka bartaav theek tha, par kaam ki raftar thodi aur tezz ho sakti thi.`,
      (s, f) =>
        `Jagah lagbhag saaf thi aur ${s.service} theek-thaak raha. Na kuch bahut khaas laga aur na hi koi badi dikkat aayi.`,
      (s, f) =>
        `Daam aur kaam dono aam lage. Counter par taalmel thoda aur sudhar sakta hai.`,
      (s, f) =>
        `Rozmarra ke kaam ke liye theek hai, lekin safai aur samay ke hisaab se thoda aur behtar ho sakta tha.`,
      (s, f) =>
        `${f.useArea ? `${s.area} mein` : 'Yahan'} kaam chalta-firta aur saadhaaran raha. Agli baar thodi aur tezi ki ummeed rahegi.`,
    ],
    poor: [
      (s, f) =>
        `Aaj ka tajurba utna accha nahi raha${f.useBiz ? ` (${s.biz})` : ''}. Bahut der tak intezaar karna pada, kisi ne sahi jankari nahi di aur ${s.service} jaldbazi mein nipta diya gaya.`,
      (s, f) =>
        `Safai aur samay dono mein kaafi kami dikhi. Ek hi baat do baar bolne par bhi kisi ne dhyan se nahi suna.`,
      (s, f) =>
        `Ummeed ke hisaab se kaam bilkul kamzor tha. Kam bheed hone par bhi kaam bahut dheema chala aur bartaav bhi madadgaar nahi laga.`,
      (s, f) =>
        `${s.service} ke liye aaye the par poori vyavastha bikhri hui lagi. Waqt bhi zaya hua aur nateeja bhi theek nahi aaya.`,
      (s, f) =>
        `Jaisa bataya gaya tha waisa bilkul nahi mila. Yahan ki dekhrekh aur kaam ke tareeke mein kaafi sudhaar ki zaroorat hai.`,
      (s, f) =>
        `Hisaab aur kaam dono mein uljhan thi. Grahak ki baat par dhyan nahi diya gaya, jisse poora mood kharab ho gaya.`,
    ],
  },
};

const SLOT_ORDER: PatternKey[] = ['short', 'professional', 'detailed', 'average', 'poor'];

export const BACKEND_REVIEW_TEMPLATE_COUNTS: Record<QualityReviewLanguage, number> = {
  en: EN_REVIEW_BANK.length,
  hi: HI_REVIEW_BANK.length,
  mr: MR_REVIEW_BANK.length,
  hinglish: HINGLISH_REVIEW_BANK.length,
};

const DOMAIN_SPECIALIZED_BANKS: Record<
  Exclude<BusinessReviewDomain, 'general'>,
  Record<QualityReviewLanguage, TemplateBuilder[]>
> = {
  salon: {
    en: [
      (s, f) =>
        `Tried ${f.useBiz ? s.biz : 'this salon'} for ${f.useSeo && s.seo ? s.seo : s.service} and left really happy with the result. ${f.useOwner ? `${s.owner} listened patiently before picking up the scissors` : 'The stylist checked what length and look I wanted before starting'}, tools were sanitized properly, and nothing felt rushed.`,
      (s, f) =>
        `Clean chairs, fresh towels, and calm staff who don't push unnecessary packages. Got a cleanup and haircut done${f.useArea ? ` around ${s.area}` : ''} — skin felt relaxed after and the styling stayed neat for days.`,
      (s, f) =>
        `Booked here for sister's bridal makeup and family hair styling${f.useBiz ? ` at ${s.biz}` : ''}. Timing was sorted, look came out natural rather than cakey, and everyone stayed comfortable till the end.`,
      (s, f) =>
        `Was nervous about trying a facial before an event, so having gentle hands and clear advice helped a lot. ${f.useSeo && s.seo ? `Really glad with ${s.seo} here.` : 'Hygiene was taken seriously right at the wash station.'}`,
      (s, f) =>
        `Went in for a quick trim and beard shape-up${f.useBiz ? ` at ${s.biz}` : ''}. Neat fade, quiet music, and they cleaned up straightaway without keeping anyone waiting too long.`,
      (s, f) =>
        `Even on a busy weekend evening, hygiene around brushes, capes, and combs stayed proper. ${f.useOwner ? `${s.owner} checked once the blow-dry finished to see if the layers looked alright.` : 'The team checked if the layers sat well before wrapping up.'}`,
    ],
    hi: [
      (s, f) =>
        `आज मैं${f.useBiz ? ` ${s.biz}` : ' यहाँ'}${f.useArea ? ` (${s.area})` : ''} में ${f.useSeo && s.seo ? s.seo : 'हेयरकट और ग्रूमिंग'} करवाने आया था और रिजल्ट सच में बहुत बढ़िया निकला। ${f.useOwner ? `${s.owner} ने पहले आराम से पूछा कि कैसा लुक चाहिए` : 'स्टाफ ने पहले आराम से समझा कि मुझे कैसा लुक चाहिए'}, उसके बाद ही काम शुरू किया। तौलिए और सारे टूल्स एकदम साफ थे, बिल्कुल जल्दबाज़ी नहीं की गई।`,
      (s, f) =>
        `फैमिली फंक्शन के लिए यहाँ क्लीनअप और फेशियल करवाया था। आमतौर पर फेशियल के बाद जलन होती है, पर यहाँ प्रोडक्ट्स अच्छे थे और हाथ भी बहुत हल्का चलाया गया। चेहरे पर नेचुरल ग्लो आया और पूरी जगह का हाइजीन देखकर मन खुश हो गया।`,
      (s, f) =>
        `दीदी के ब्राइडल मेकअप और हेयर स्टाइलिंग के लिए${f.useBiz ? ` ${s.biz}` : ' यहाँ'} बुक किया था। सबसे अच्छी बात ये रही कि टाइम की पूरी पाबंदी रखी गई और मेकअप बिल्कुल ओवर या केकी नहीं लगा, एकदम नेचुरल और फ्रेश लुक आया। पूरा स्टाफ बहुत सपोर्टिव था।`,
      (s, f) =>
        `बॉयज़ हेयरकट और बियर्ड सेटिंग के लिए${f.useArea ? ` ${s.area} साइड` : ' यहाँ'} आया था। ज्यादा इंतज़ार नहीं करना पड़ा, जो स्टाइल फोटो में दिखाया था बिल्कुल वैसा ही काटकर दिया और दाम भी जायज़ लगे। दोबारा पक्का यहीं आऊंगा।`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} के दौरान सबसे अच्छा ये लगा कि इन्होंने फालतू महंगे पैकेज बेचने की ज़िद नहीं की। मेरी स्किन के हिसाब से जो सही था बस वही सजेस्ट किया। साफ-सफाई और व्यवहार दोनों एक नंबर हैं।`,
      (s, f) =>
        `रविवार की शाम थोड़ी भीड़ थी फिर भी किसी को हड़बड़ी में नहीं निपटाया। कैंची से लेकर हेयर वॉश चेयर तक सब कुछ साफ था। बाहर निकलते वक्त लुक देखकर पूरा पैसा वसूल लगा।`,
    ],
    mr: [
      (s, f) =>
        `आज मी${f.useBiz ? ` ${s.biz}` : ' इथे'}${f.useArea ? ` (${s.area})` : ''} मध्ये ${f.useSeo && s.seo ? s.seo : 'हेअरकट आणि ग्रूमिंग'} करून घेतलं आणि रिझल्ट खरंच खूप छान आला. ${f.useOwner ? `${s.owner} यांनी आधी शांतपणे मला कसा लुक हवाय ते विचारून घेतलं` : 'स्टाफने आधी मला नक्की काय हवंय ते नीट ऐकून घेतलं'} आणि अगदी मनासारखं करून दिलं. टॉवेल आणि बाकी सामान एकदम स्वच्छ होतं.`,
      (s, f) =>
        `लग्नाच्या कार्यक्रमासाठी इथे फेशियल आणि क्लीनअप केलं होतं. कुठेही घाई न करता अगदी निवांत हाताने मसाज आणि क्लीनअप केलं, त्यामुळे चेहऱ्यावर छान नॅचरल ग्लो आला. पार्लरमध्ये स्वच्छता आणि शांत वातावरण खूप चांगलं ठेवलंय.`,
      (s, f) =>
        `ताईच्या ब्राइडल मेकअपसाठी${f.useBiz ? ` ${s.biz}` : ' इथे'} बुकिंग केलं होतं. ठरलेल्या वेळेवर सगळी तयारी पूर्ण झाली आणि मेकअप अजिबात हेवी किंवा खोटा वाटला नाही, एकदम नॅचरल लुक राहिला. स्टाफची बोलण्याची पद्धत आणि संयम खूप आवडला.`,
      (s, f) =>
        `${f.useArea ? `${s.area} भागात` : 'इथे'} पहिल्यांदाच हेअरकट आणि दाढी सेट करायला आलो होतो. मी दाखवलेल्या फोटोप्रमाणेच कटिंग केली आणि मध्यंतरी आरशात दाखवून माझं मतही विचारलं. रेट पण अगदी योग्य आहेत, परत नक्की येईन.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} करताना इथल्या लोकांनी अजिबात उगाच महागडे पॅकेज घ्यायची सक्ती केली नाही. माझ्या केसांना जे सूट होईल तसाच प्रामाणिक सल्ला दिला. स्वच्छता आणि वागणूक दोन्ही खूप मस्त आहेत.`,
      (s, f) =>
        `संध्याकाळी थोडी गर्दी असूनही कुठेही घाईगडबड न करता काम नीट करून दिलं. चेअरपासून ते हेअर वॉश स्टेशनपर्यंत सगळीकडे स्वच्छता होती, त्यामुळे खूप छान वाटलं.`,
    ],
    hinglish: [
      (s, f) =>
        `Aaj main${f.useBiz ? ` ${s.biz}` : ' yahan'}${f.useArea ? ` (${s.area})` : ''} par baal katwane aur setting ke liye gaya tha, aur sach kahun toh nateeja ekdum mast aaya. ${f.useOwner ? `${s.owner} ne pehle aaram se samjha ki mujhe kaisa look chahiye` : 'Wahan ke logon ne pehle dhyan se suna ki mujhe kaisa style chahiye'}, uske baad hi kaam shuru kiya. Towel aur saaman ekdum saaf-suthra tha.`,
      (s, f) =>
        `Ghar ke function ke liye facial aur cleanup karwaya tha. Bilkul halke haath se aur aaram se kaam kiya gaya, skin par thodi si bhi jalan nahi hui aur chehre par glow dikh raha hai. Safai dekhkar hi dil khush ho gaya, koi faltu cheez thopne ki zidd bhi nahi ki.`,
      (s, f) =>
        `Behen ke bridal makeup look ke liye${f.useBiz ? ` ${s.biz}` : ' yahan'} aaya tha. Waqt par poori tayari ho gayi aur makeup bilkul natural lag raha tha, zyada bhari nahi tha. Sabhi logon ka bartaav bahut apnaapan wala tha aur mahaul kaafi shaant laga.`,
      (s, f) =>
        `${f.useArea ? `${s.area} side` : 'Yahan'} pehli baar cutting aur beard set karwane gaya tha. Zyada intezar nahi karna pada, jaisa style bataya tha bilkul waisa hi bana ke diya aur daam bhi theek lage. Dobara zaroor aunga.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} ke liye gaya tha aur sabse acchi baat yeh lagi ki unhone bekaar ka kharch nahi karwaya. Baal aur skin ke hisaab se seedhi aur sachchi salah di. Poora kaam waqt par aur saaf-safai ke saath poora hua.`,
      (s, f) =>
        `Weekend par bheed hone ke bawajood kisi ne jaldbazi nahi dikhayi. Shampoo aur blow-dry ke baad aakhir mein poocha bhi ki baal sahi set hue ya nahi. Poora paisa vasool tajurba raha.`,
    ],
  },

  bakery: {
    en: [
      (s, f) =>
        `Ordered a custom chocolate truffle cake${f.useBiz ? ` from ${s.biz}` : ''} for my dad's birthday, and it arrived right on time. The sponge was super soft, sweetness was balanced rather than overly sugary, and the packing kept the icing intact.`,
      (s, f) =>
        `Picked up an anniversary photo cake${f.useArea ? ` around ${s.area}` : ''} last minute and the finish looked sharp. Everyone at home liked how fresh the cream and filling tasted, and the sturdy box made carrying it home easy.`,
      (s, f) =>
        `Picked up fresh pastries, brownies, and garlic loaves from here. Everything smelled warm out of the kitchen, neat hygienic counter display, and ${f.useOwner ? `${s.owner} helped pack the boxes carefully so nothing smudged.` : 'staff packed everything carefully so nothing moved around.'}`,
      (s, f) =>
        `Ordered a two-tier theme cake for my daughter's birthday party. The cartoon design matched the reference pic closely, delivery reached 15 minutes ahead of cake cutting, and kids polished off almost every slice.`,
      (s, f) =>
        `Whenever we need eggless pastries or tea-time muffins${f.useSeo ? ` (${s.seo})` : ''}, this place delivers steady quality. Fresh cream, neat lettering on the cake, and sensible rates.`,
      (s, f) =>
        `Really neat presentation and clean packaging${f.useBiz ? ` from ${s.biz}` : ''}. The butterscotch cake stayed light without leaving heavy oiliness on the palate — solid spot for celebrations.`,
    ],
    hi: [
      (s, f) =>
        `पापा के बर्थडे के लिए${f.useBiz ? ` ${s.biz}` : ' यहाँ'} से चॉकलेट ट्रफल केक ऑर्डर किया था और टेस्ट सच में लाजवाब था। स्पंज एकदम ताज़ा और नरम था, मीठा भी ज़्यादा नहीं लगा। पैकिंग इतनी मजबूत थी कि घर लाते समय क्रीम बिल्कुल खराब नहीं हुई और डिलीवरी भी टाइम पर मिल गई।`,
      (s, f) =>
        `मम्मी-पापा की एनिवर्सरी के लिए कस्टमाइज्ड केक बनवाया था। जैसा डिज़ाइन फोन पर दिखाया था बिल्कुल वैसा ही बनाकर दिया। ऊपर की फिनिशिंग बहुत साफ थी और घर में सबको फ्लेवर पसंद आया। काउंटर भी एकदम साफ-सुथरा था और स्टाफ ने बॉक्स संभालकर पैक किया।`,
      (s, f) =>
        `बेटे के बर्थडे पर थीम केक और कुछ पेस्ट्रीज़ मँगवाई थीं${f.useArea ? ` (${s.area})` : ''}। केक कटने के समय से पहले ही फ्रेश डिलीवरी हो गई और बच्चों को टेस्ट इतना पसंद आया कि एक टुकड़ा भी नहीं बचा। दाम के हिसाब से क्वालिटी बहुत अच्छी लगी।`,
      (s, f) =>
        `यहाँ से एगलेस पाइनएप्पल केक और ब्राउनी ली थी। अक्सर बेकरी में केक पुराना मिलता है पर यहाँ का स्पंज बिल्कुल फ्रेश और हल्का था। ${f.useOwner ? `${s.owner} ने खुद ध्यान रखकर केक अच्छे से पैक करवाया।` : 'स्टाफ ने नाम भी बहुत साफ लिखा और बॉक्स को अच्छे से पैक किया।'}`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} के लिए काफी बार यहाँ से ऑर्डर किया है। ताज़ी बेकिंग की खुशबू बाहर से ही आती है, क्रीम हल्की और स्वादिष्ट होती है और छोटे-बड़े हर सेलिब्रेशन के लिए बढ़िया ऑप्शन है।`,
      (s, f) =>
        `अचानक शाम को केक की ज़रूरत पड़ी थी और इन्होंने आधे घंटे में फ्रेश केक तैयार करके दे दिया। पैकिंग बहुत अच्छी थी, नाइफ और कैंडल सब साथ में रखा था, और टेस्ट भी घर में सबको बहुत भाया।`,
    ],
    mr: [
      (s, f) =>
        `बाबांच्या वाढदिवसासाठी${f.useBiz ? ` ${s.biz}` : ' इथून'} चॉकलेट ट्रफल केक ऑर्डर केला होता आणि चव खरंच खूप मस्त होती. केकचा स्पंज एकदम ताजा आणि मऊ होता, गोडवाही अगदी बेताचा होता. पॅकिंग इतकी व्यवस्थित होती की घरी आणताना डिझाइन अजिबात हलली नाही आणि डिलिव्हरीही वेळेत मिळाली.`,
      (s, f) =>
        `अॅनिव्हर्सरीसाठी कस्टमाइज्ड केक बनवून घेतला होता. आम्ही दाखवलेल्या फोटोप्रमाणेच डिझाइन आणि रंग अगदी तंतोतंत बनवून दिले. केकवरचं नाव सुबक लिहिलं होतं आणि घरच्या सगळ्यांनाच फ्लेवर खूप आवडला.`,
      (s, f) =>
        `मुलाच्या बर्थडे पार्टीसाठी इथून थीम केक आणि पेस्ट्रीज घेतल्या होत्या${f.useArea ? ` (${s.area})` : ''}. ठरलेल्या वेळेच्या आधीच फ्रेश केक मिळाला, पॅकिंग एकदम सेफ होती आणि लहान मुलांना चव इतकी आवडली की सगळा केक लगेच संपला.`,
      (s, f) =>
        `इथला एगलेस रसमलाई केक आणि ब्राउनी ट्राय केली होती. क्रीम अजिबात जड किंवा तेलकट नव्हती, एकदम ताजी आणि हलकी होती. ${f.useOwner ? `${s.owner} यांनी स्वतः बॉक्स नीट पॅक करून दिला.` : 'काउंटरवर स्वच्छता खूप छान ठेवली आहे आणि स्टाफही आपुलकीने बोलतो.'}`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} साठी घरगुती कार्यक्रमांना आम्ही नेहमी इथूनच केक घेतो. प्रत्येक वेळी ताजी चव, स्वच्छ पॅकिंग आणि वेळेवर ऑर्डर मिळते, हेच इथलं वैशिष्ट्य आहे.`,
      (s, f) =>
        `ऐनवेळी संध्याकाळी सरप्राइज बर्थडेसाठी केक हवा होता आणि यांनी पटकन ताजा केक तयार करून दिला. मेणबत्ती, सुरी आणि मजबूत बॉक्स सगळं नीट दिलं होतं, खूप छान वाटलं.`,
    ],
    hinglish: [
      (s, f) =>
        `Papa ke birthday ke liye${f.useBiz ? ` ${s.biz}` : ' yahan'} se chocolate truffle cake mangwaya tha aur swaad sach mein lajawab tha. Sponge ekdum taaza aur naram tha, meetha bhi zyada nahi laga. Packing itni majboot thi ki ghar laate waqt icing bilkul nahi bigdi aur order bhi waqt par mil gaya.`,
      (s, f) =>
        `Mummy-papa ki anniversary ke liye theme cake banwaya tha. Jaisa design phone par dikhaya tha bilkul waisa hi bana ke diya. Upar naam bhi saaf likha tha aur ghar mein sabko flavour pasand aaya. Counter ekdum saaf-suthra tha aur box sambhal ke pack kiya gaya.`,
      (s, f) =>
        `Beti ke birthday party par${f.useArea ? ` ${s.area} mein` : ' yahan'} se cartoon wala cake aur pastries li thi. Cake katne ke waqt se pehle hi taaza order mil gaya aur bachchon ko swaad itna pasand aaya ki ek piece bhi nahi bacha. Daam ke hisaab se poora paisa vasool raha.`,
      (s, f) =>
        `Yahan ki eggless pastry aur brownie li thi. Aksar cake purana lagta hai par yahan ka sponge ekdum halka aur taaza tha, cream bhi bhari nahi lagi. ${f.useOwner ? `${s.owner} ne khud dhyan dekar box pack karwaya.` : 'Wahan ke logon ne bahut pyar se baat ki aur sahi salah di.'}`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} ke liye kai baar yahan se cake liya hai. Taaze cake ki mehek bahar se hi aati hai, packing bilkul safe milti hai aur har celebration ke liye yeh ek bharosemand jagah hai.`,
      (s, f) =>
        `Achanak shaam ko surprise celebration ke liye cake chahiye tha aur unhone adhe ghante mein taaza cake ready kar diya. Box ke saath knife aur candle bhi diya, aur swaad bhi sabko pasand aaya.`,
    ],
  },

  cafe: {
    en: [
      (s, f) =>
        `Dropped in${f.useBiz ? ` to ${s.biz}` : ''}${f.useArea ? ` around ${s.area}` : ''} for a cold coffee and grilled sandwich, and ended up staying two hours. Cozy seating, steady Wi-Fi for getting work done, and the brew had proper roasted flavour without too much sugar.`,
      (s, f) =>
        `Chill vibe with soft music where you can actually talk to friends without shouting. Cappuccino came out hot with nice foam, snacks were served crisp, and ${f.useOwner ? `${s.owner} made sure the table stayed comfortable.` : 'staff kept the table tidy without hovering.'}`,
      (s, f) =>
        `Great hangout spot for evening coffee${f.useSeo ? ` (${s.seo})` : ''}. Good natural light, power sockets near seats, reliable Wi-Fi, and quick service at the counter even when college folks dropped in.`,
      (s, f) =>
        `Tried their hazelnut latte and cheese toast after work. Both came out fresh, portions were satisfying, and the relaxed ambience made it easy to unwind for a bit.`,
      (s, f) =>
        `Really liked the calm aesthetic and clean seating${f.useBiz ? ` at ${s.biz}` : ''}. Coffee tasted balanced, food didn't feel greasy, and pricing felt pocket-friendly for hanging out regularly.`,
      (s, f) =>
        `Came with a laptop to catch up on emails and the quiet corner table plus stable Wi-Fi worked smoothly. Staff were polite about refilling water and didn't rush anyone to vacate.`,
    ],
    hi: [
      (s, f) =>
        `दोस्तों के साथ शाम को${f.useBiz ? ` ${s.biz}` : ' यहाँ'}${f.useArea ? ` (${s.area})` : ''} में कोल्ड कॉफी और सैंडविच लेने आया था और माहौल इतना मस्त लगा कि दो घंटे आराम से बैठ गए। सीटिंग काफी आरामदायक है, वाईफाई भी बिना रुके चलता है और कॉफी का टेस्ट बिल्कुल बैलेंस था।`,
      (s, f) =>
        `यहाँ की सबसे अच्छी बात इसकी चिल वाइब और हल्का म्यूजिक है, जहाँ बैठकर आराम से बात हो सकती है। कैपुचीनो गरम और बढ़िया फोम के साथ आई, फ्राइज़ और पास्ता भी क्रिस्पी थे। स्टाफ का व्यवहार बहुत अच्छा लगा और किसी ने उठने की जल्दी नहीं दिखाई।`,
      (s, f) =>
        `ऑफिस का थोड़ा काम निपटाने लैपटॉप लेकर आया था। कोने वाली टेबल पर चार्जिंग सॉकेट और तेज़ वाईफाई दोनों मिल गए। ${f.useOwner ? `${s.owner} ने खुद पूछा कि कॉफी ठीक बनी है या नहीं।` : 'काउंटर पर स्टाफ बहुत जल्दी और प्यार से ऑर्डर दे देता है।'} वाइब एकदम शांत और साफ है।`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} के लिए ये कैफे बहुत सही लगा। मैंने हेज़लनट कॉफी और गार्लिक ब्रेड ट्राई की — दोनों फ्रेश थीं और ज़्यादा मीठी या ऑयली नहीं लगीं। दोस्तों के साथ हैंगआउट करने के लिए परफेक्ट जगह है।`,
      (s, f) =>
        `छोटी सी पर बहुत साफ और सुंदर जगह है${f.useBiz ? ` (${s.biz})` : ''}। सीटिंग अरेंजमेंट आरामदायक है और कॉलेज या ऑफिस के बाद रिलैक्स होने के लिए बढ़िया माहौल मिलता है। दाम भी जेब के हिसाब से बिल्कुल सही हैं।`,
      (s, f) =>
        `वीकेंड पर थोड़ी भीड़ थी फिर भी ऑर्डर समय पर आ गया। कोल्ड ब्रू की खुशबू और स्वाद दोनों असली कॉफी जैसे थे, न कि सिर्फ शक्कर वाला दूध। दोबारा पक्का आऊंगा।`,
    ],
    mr: [
      (s, f) =>
        `मित्रांसोबत संध्याकाळी${f.useBiz ? ` ${s.biz}` : ' इथे'}${f.useArea ? ` (${s.area})` : ''} मध्ये कोल्ड कॉफी आणि सँडविच घ्यायला आलो होतो आणि इथली वाइब इतकी छान वाटली की दोन तास मस्त गप्पा मारत बसलो. बसायची सोय आरामदायी आहे, वायफायही फास्ट चालतो आणि कॉफीची चव एकदम कडक होती.`,
      (s, f) =>
        `इथलं शांत वातावरण आणि हलकं म्युझिक खूप आवडलं, मित्रांसोबत निवांत बोलता येतं. गरमागरम कॅपुचिनो आणि पास्ता दोन्ही वेळेत आणि फ्रेश मिळाले. स्टाफ खूप मनमिळाऊ आहे आणि कितीही वेळ बसलं तरी अजिबात घाई करत नाही.`,
      (s, f) =>
        `लॅपटॉपवर थोडं ऑफिसचं काम करण्यासाठी इथे आलो होतो. बसायच्या बाजूलाच चार्जिंग पॉईंट आणि उत्तम वायफाय मिळाला. ${f.useOwner ? `${s.owner} यांनी स्वतः कॉफी कशी झाली ते विचारलं.` : 'काउंटरवरचे लोक खूप समजूतदार आणि तत्पर आहेत.'} शांत कामासाठी एकदम मस्त जागा.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} साठी हा कॅफे खूप भारी वाटला. आम्ही हेझलनट कॉफी आणि गार्लिक ब्रेड घेतली होती — अजिबात तेलकट नव्हतं आणि चव एकदम ताजी होती. पॉकेट-फ्रेंडली दर आणि स्वच्छ जागा.`,
      (s, f) =>
        `सुंदर इंटिरियर, स्वच्छ टेबलं आणि निवांत सीटिंग यामुळे${f.useBiz ? ` ${s.biz}` : ' इथे'} यायला नेहमी आवडतं. कॉलेज किंवा ऑफिसनंतर फ्रेश व्हायला हवं असेल तर नक्की येऊन बघा.`,
      (s, f) =>
        `वीकेंडला थोडी गर्दी असूनही ऑर्डर फार वेळ न लावता मिळाली. कॉफीचा सुगंध आणि चव अगदी ओरिजिनल होती. पुन्हा नक्की येईन.`,
    ],
    hinglish: [
      (s, f) =>
        `Doston ke saath shaam ko${f.useBiz ? ` ${s.biz}` : ' yahan'}${f.useArea ? ` (${s.area})` : ''} par cold coffee aur snacks lene gaya tha aur vibe itni chill lagi ki do ghante aaram se nikal gaye. Seating kaafi aaramdayak hai, wifi bina ruke chalta hai aur coffee ka swaad ekdum mast tha.`,
      (s, f) =>
        `Yahan ki sabse acchi baat yahan ka shaant mahaul aur halka music hai jahan baithkar aaram se baat ho sakti hai. Cappuccino garam aur badhiya foam ke saath aayi, sandwich aur fries bhi ekdum taaza lage. Logon ka bartaav bahut apnaapan wala hai aur kisi ne uthne ki jaldi nahi dikhayi.`,
      (s, f) =>
        `Laptop par thoda kaam niptane yahan aaya tha. Corner table par charging plug aur bina ruke chalne wala wifi dono mil gaya. ${f.useOwner ? `${s.owner} ne khud poocha ki coffee sahi bani hai ya nahi.` : 'Counter par log jaldi sunte hain aur muskura kar order dete hain.'} Chill karne aur kaam karne dono ke liye sahi jagah hai.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} ke liye yeh jagah kaafi pasand aayi. Hazelnut coffee aur garlic bread liya tha — bilkul taaza laga aur zyada meetha ya bhari nahi tha. Doston ke saath baithne ke liye bilkul sahi vibe aur daam bhi theek hain.`,
      (s, f) =>
        `Chhoti si par ekdum saaf-suthri aur pyari jagah hai${f.useBiz ? ` (${s.biz})` : ''}. Baithne ka hisaab kaafi sahi rakha hai aur shaam ko thakan utaarne ke liye mahaul ekdum shaant milta hai.`,
      (s, f) =>
        `Weekend par thodi bheed hone ke bawajood order samay par aa gaya. Coffee ki mehek aur swaad dono asli lage, sirf meetha doodh nahi tha. Dobara zaroor aayenge.`,
    ],
  },
};

function getBankForLanguage(lang: QualityReviewLanguage): TemplateBuilder[] {
  if (lang === 'hi') return HI_REVIEW_BANK;
  if (lang === 'mr') return MR_REVIEW_BANK;
  if (lang === 'hinglish') return HINGLISH_REVIEW_BANK;
  return EN_REVIEW_BANK;
}

/**
 * Generates exact ordered pattern drafts (default 5):
 * Top-to-bottom:
 * 1. Short (+SEO)
 * 2. Professional (+SEO)
 * 3. Detailed (+SEO)
 * 4. Average
 * 5. Poor
 * (Counting from bottom/last: 1=Poor, 2=Average, 3=Detailed, 4=Professional, 5=Short)
 */
const COMMON_TRAILING_NON_PLACE_WORDS = new Set([
  'service', 'services', 'repair', 'repairs', 'spa', 'salon', 'studio', 'care', 'center', 'centre',
  'clinic', 'clean', 'cleaning', 'rooms', 'room', 'food', 'foods', 'cut', 'haircut', 'coloring',
  'colouring', 'styling', 'grooming', 'treatment', 'treatments', 'massage', 'facial', 'facials',
  'makeup', 'design', 'printing', 'dental', 'cafe', 'hotel', 'hotels', 'bakery', 'shop', 'store',
  'mart', 'works', 'class', 'classes', 'training', 'coaching', 'stay', 'stays', 'wash', 'detailing',
  'plumbing', 'wiring', 'men', 'women', 'kids', 'pro', 'plus', 'express', 'home', 'visit', 'pack',
  'package', 'packages', 'plan', 'plans', 'work', 'and', 'for',
]);

function formatEnglishPhraseLower(phrase: string): string {
  return phrase
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (/^(?:[A-Z]{2,}|\d+[A-Za-z]+|[A-Z]+\d+)$/.test(word) ? word : word.toLowerCase()))
    .join(' ');
}

const SECTOR_PHASE_TOKEN_REGEX =
  /\b(?:sector|sec|phase|block|plot|ward|zone)\s*[-#.]?\s*(?:\d+[a-z-]*|[a-z])\b(?:\s*[-,])?/gi;

export function stripSectorPhaseTokens(raw: string): string {
  return raw
    .replace(SECTOR_PHASE_TOKEN_REGEX, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[,.\-\s]+|[,.\-\s]+$/g, '')
    .trim();
}

function resolveSpecificLoc(loc: string, distinguishingArea?: string): string {
  const cleanLoc = stripSectorPhaseTokens(loc);
  if (cleanLoc) return cleanLoc;
  const fallback = stripSectorPhaseTokens(distinguishingArea || '');
  return fallback;
}

export function normalizeEnglishSeoKeyword(
  raw: string,
  areaPool: string[],
  servicePool: string[],
  distinguishingArea?: string,
): string {
  const clean = sanitizePhraseNoSuperlatives(raw).replace(/\s+/g, ' ').trim();
  if (clean.length < 3) return '';

  // 1. Already uses a location preposition ("in Sector 19", "near Kamothe", "around Baner")
  const prepMatch = clean.match(/^(.*?)\s+\b(in|at|near|around|across)\b\s+(.+)$/i);
  if (prepMatch) {
    const head = formatEnglishPhraseLower(prepMatch[1]);
    const prep = prepMatch[2].toLowerCase();
    const resolvedTail = resolveSpecificLoc(prepMatch[3].trim(), distinguishingArea);
    if (!resolvedTail) return head;
    return head ? `${head} ${prep} ${resolvedTail}` : `${prep} ${resolvedTail}`;
  }

  // 2. Ends with one of the business's known locality/city candidates (longest first)
  const sortedAreas = [...areaPool].sort((a, b) => b.length - a.length);
  for (const candidate of sortedAreas) {
    const escaped = candidate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const areaSuffixRegex = new RegExp(`^(.+?)\\s+(${escaped})$`, 'i');
    const m = clean.match(areaSuffixRegex);
    if (m && m[1].trim().length >= 2) {
      const resolved = resolveSpecificLoc(candidate, distinguishingArea);
      const head = formatEnglishPhraseLower(m[1]);
      return resolved ? `${head} in ${resolved}` : head;
    }
  }

  // 3. Ends with structured locality label like "Sector 19", "Phase 2", "Block C" -> drop sector and use neighborhood/city or omit
  const structuredLocMatch = clean.match(
    /^(.+?)\s+((?:sector|sec|phase|block|plot|ward|zone)\s*[-#.]?\s*(?:\d+[a-z-]*|[a-z])(?:\s*,\s*.*)?)$/i,
  );
  if (structuredLocMatch && structuredLocMatch[1].trim().length >= 2) {
    const resolved = resolveSpecificLoc(structuredLocMatch[2], distinguishingArea);
    const head = formatEnglishPhraseLower(structuredLocMatch[1]);
    return resolved ? `${head} in ${resolved}` : head;
  }

  // 4. Starts with a configured service/product followed by a trailing place token ("Hair Coloring Kamothe")
  const sortedServices = [...servicePool].filter((s) => s.length >= 3).sort((a, b) => b.length - a.length);
  for (const knownSvc of sortedServices) {
    const escaped = knownSvc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const svcPrefixRegex = new RegExp(`^(${escaped})\\s+([A-Za-z][A-Za-z0-9\\s-]{2,})$`, 'i');
    const m = clean.match(svcPrefixRegex);
    if (m && m[2].trim()) {
      const rest = m[2].trim();
      const restWords = rest.toLowerCase().split(/\s+/);
      if (restWords.length <= 3 && !restWords.every((w) => COMMON_TRAILING_NON_PLACE_WORDS.has(w))) {
        const resolved = resolveSpecificLoc(rest, distinguishingArea);
        const head = formatEnglishPhraseLower(m[1]);
        return resolved ? `${head} in ${resolved}` : head;
      }
    }
  }

  // 5. Sentence-cased phrase ending with a capitalized proper-noun area ("Clean hotel rooms Pune", "Keratin treatment Kamothe")
  const trailingPlaceMatch = clean.match(/^(.+?\s+[a-z][a-z'&-]*)\s+([A-Z][a-z]{2,}(?:\s+[A-Z][a-z]{2,})?)$/);
  if (trailingPlaceMatch) {
    const tailTokens = trailingPlaceMatch[2].toLowerCase().split(/\s+/);
    const tailLooksGeneric = tailTokens.some((t) => COMMON_TRAILING_NON_PLACE_WORDS.has(t));
    if (!tailLooksGeneric) {
      const resolved = resolveSpecificLoc(trailingPlaceMatch[2].trim(), distinguishingArea);
      const head = formatEnglishPhraseLower(trailingPlaceMatch[1]);
      return resolved ? `${head} in ${resolved}` : head;
    }
  }

  return formatEnglishPhraseLower(stripSectorPhaseTokens(clean) || clean);
}

function getDistinguishingArea(locality?: string, city?: string, address?: string): string {
  const cleanLocality = stripSectorPhaseTokens(locality || '');
  if (cleanLocality) return cleanLocality;

  const cleanCity = stripSectorPhaseTokens(city || '');
  if (address) {
    const tokens = address
      .split(',')
      .map((p) => stripSectorPhaseTokens(p.replace(/\b\d{5,6}\b/g, '').trim()))
      .filter(
        (p) =>
          p.length >= 3 &&
          p.length <= 44 &&
          !/^\d+$/.test(p) &&
          !/^(?:shop|plot|flat|unit|office|room|gala|sr\.?\s*no|no\.?)\s*[\dA-Za-z/-]+$/i.test(p),
      );
    // Prefer specific neighborhood/sub-locality over broad city if present in address
    const subLocality = tokens.find((t) => t.toLowerCase() !== cleanCity.toLowerCase());
    if (subLocality) return subLocality;
    if (tokens.length > 0) return tokens[tokens.length - 1];
  }
  return cleanCity;
}

export function selectContextualReadyDrafts(
  input: ContextualReadyDraftInput,
): string[] {
  const bank = getBankForLanguage(input.language);
  const patternBank = PATTERN_BANKS[input.language] || PATTERN_BANKS.en;
  const count = Math.max(5, Math.min(10, Math.round(input.count ?? 5)));
  const seed = Math.max(1, Math.round(input.seed ?? 1));

  const cleanBiz = (input.businessName || '').trim() || 'this business';
  const cleanOwner = (input.ownerName || '').trim();
  const areaPool = extractLocationCandidates(input.locality, input.city, input.address);
  const distinguishingArea = getDistinguishingArea(input.locality, input.city, input.address);

  const servicePool = [
    ...(Array.isArray(input.servicesOffered) ? input.servicesOffered : []),
    ...(Array.isArray(input.productsOffered) ? input.productsOffered : []),
  ]
    .map((s) => s.trim())
    .filter(Boolean);

  const seoPool = (Array.isArray(input.seoKeywords) ? input.seoKeywords : [])
    .map((k) =>
      input.language === 'en'
        ? normalizeEnglishSeoKeyword(k, areaPool, servicePool, distinguishingArea)
        : stripSectorPhaseTokens(sanitizePhraseNoSuperlatives(k)),
    )
    .filter((k) => k.length >= 3 && k.toLowerCase() !== cleanBiz.toLowerCase());

  const drafts: string[] = [];
  let ownerMentionsUsed = 0;
  let areaMentionsUsed = 0;

  for (let i = 0; i < count; i += 1) {
    const rawSvc =
      servicePool.length > 0
        ? servicePool[(seed + i) % servicePool.length]
        : defaultServiceNoun(
            input.category,
            input.language,
            input.businessName,
            input.servicesOffered,
            input.productsOffered,
          );
    const svc = input.language === 'en' ? formatEnglishPhraseLower(rawSvc) : rawSvc;
    const seo = seoPool.length > 0 ? seoPool[(seed + i) % seoPool.length] : '';
    const areaChoice = areaPool.length > 0 ? areaPool[(seed + i) % areaPool.length] : '';

    // Mention owner/staff name in at most 1 draft and only occasionally (never forced in every draft)
    const allowOwnerThisCard =
      Boolean(cleanOwner) && ownerMentionsUsed < 1 && i === 1 && seed % 2 === 0;
    if (allowOwnerThisCard) ownerMentionsUsed += 1;

    const slotKey = SLOT_ORDER[i];
    let builder: TemplateBuilder;
    let allowSeoThisCard = false;

    if (slotKey) {
      const slotList = patternBank[slotKey];
      const slotIdx = (seed - 1 + i) % slotList.length;
      builder = slotList[slotIdx];
      // Enforce clean SEO keywords on Short, Professional, and Detailed slots when configured
      allowSeoThisCard = Boolean(seo) && (slotKey === 'short' || slotKey === 'professional' || slotKey === 'detailed');
    } else {
      const fallbackIdx = ((seed - 1) * 7 + i * 5) % bank.length;
      builder = bank[fallbackIdx];
      allowSeoThisCard = Boolean(seo) && (i + seed) % 2 === 0;
    }

    const seoHeadBeforeLocation = seo
      .replace(/\s+\b(?:in|at|near|around|across)\b\s+.+$/i, '')
      .trim();
    const seoIsPlace =
      input.language === 'en' &&
      /\b(?:salon|parlour|parlor|spa|clinic|hospital|hotel|residency|resort|restaurant|cafe|bistro|bakery|dhaba|kitchen|eatery|shop|store|mart|emporium|showroom|center|centre|studio|gym|academy|institute|school|garage|workshop|dealership|agency|consultancy|stay)$/i.test(
        seoHeadBeforeLocation,
      );

    // Avoid stuffing a second area token when the SEO keyword already carries a location phrase
    const seoAlreadyHasPlace =
      allowSeoThisCard &&
      Boolean(seo) &&
      (/\bin\b|\bat\b|\bnear\b|\baround\b/i.test(seo) ||
        areaPool.some((a) => seo.toLowerCase().includes(a.toLowerCase())) ||
        seo.trim().split(/\s+/).length >= 3);

    const allowAreaThisCard =
      !seoAlreadyHasPlace &&
      Boolean(areaChoice) &&
      areaMentionsUsed < 2 &&
      (i === 0 || i === 2 || i === 3);
    if (allowAreaThisCard) areaMentionsUsed += 1;

    // Include business name naturally in ~75% of drafts (not every single card)
    const allowBizThisCard = (i + seed) % 4 !== 3;

    const rendered = builder(
      {
        biz: cleanBiz,
        service: svc,
        area: areaChoice,
        owner: cleanOwner,
        seo,
        seoIsPlace,
      },
      {
        useBiz: allowBizThisCard,
        useArea: allowAreaThisCard,
        useOwner: allowOwnerThisCard,
        useSeo: allowSeoThisCard,
      },
    )
      .replace(/\s+/g, ' ')
      .replace(/\s+([.,!?])/g, '$1')
      .trim();

    if (rendered && !drafts.includes(rendered)) {
      drafts.push(rendered);
    }
  }

  return drafts;
}

/**
 * Provides diverse human-style exemplars from the 55-per-language training bank
 * so AI prompt calibration produces humanly phrasing as usage grows.
 */
export function getTrainingExemplarsFromBank(
  input: ContextualReadyDraftInput,
): string[] {
  const bank = getBankForLanguage(input.language);
  const count = Math.min(8, Math.max(5, input.count ?? 6));
  const seed = Math.max(1, Math.round(input.seed ?? 1));
  const cleanBiz = (input.businessName || '').trim() || 'this business';
  const cleanOwner = (input.ownerName || '').trim();
  const areaPool = extractLocationCandidates(input.locality, input.city, input.address);
  const distinguishingArea = getDistinguishingArea(input.locality, input.city, input.address);
  const servicePool = [
    ...(Array.isArray(input.servicesOffered) ? input.servicesOffered : []),
    ...(Array.isArray(input.productsOffered) ? input.productsOffered : []),
  ]
    .map((s) => s.trim())
    .filter(Boolean);
  const seoPool = (Array.isArray(input.seoKeywords) ? input.seoKeywords : [])
    .map((k) =>
      input.language === 'en'
        ? normalizeEnglishSeoKeyword(k, areaPool, servicePool, distinguishingArea)
        : stripSectorPhaseTokens(sanitizePhraseNoSuperlatives(k)),
    )
    .filter((k) => k.length >= 3 && k.toLowerCase() !== cleanBiz.toLowerCase());

  const domain = detectBusinessDomain(
    input.category,
    input.businessName,
    input.servicesOffered,
    input.productsOffered,
  );
  const domainBank =
    domain !== 'general' ? DOMAIN_SPECIALIZED_BANKS[domain][input.language] || [] : [];

  const exemplars: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const useDomainExemplar = domainBank.length > 0 && i < Math.min(2, domainBank.length);
    const builder = useDomainExemplar
      ? domainBank[(seed - 1 + i) % domainBank.length]
      : bank[((seed - 1) * 7 + i * 7) % bank.length];
    const rawSvc =
      servicePool.length > 0
        ? servicePool[(seed + i) % servicePool.length]
        : defaultServiceNoun(
            input.category,
            input.language,
            input.businessName,
            input.servicesOffered,
            input.productsOffered,
          );
    const rendered = builder(
      {
        biz: cleanBiz,
        service: input.language === 'en' ? formatEnglishPhraseLower(rawSvc) : rawSvc,
        area: areaPool.length > 0 ? areaPool[(seed + i) % areaPool.length] : '',
        owner: cleanOwner,
        seo: seoPool.length > 0 ? seoPool[(seed + i) % seoPool.length] : '',
      },
      {
        useBiz: (i + seed) % 3 !== 2,
        useArea: areaPool.length > 0 && i % 2 === 0 && !(seoPool.length > 0 && i % 2 === 0),
        useOwner: false,
        useSeo: seoPool.length > 0 && i % 2 === 0,
      },
    )
      .replace(/\s+/g, ' ')
      .replace(/\s+([.,!?])/g, '$1')
      .trim();
    if (rendered && !exemplars.includes(rendered)) {
      exemplars.push(rendered);
    }
  }
  return exemplars;
}

/**
 * Builds a large, deduplicated contextual review pool (~75-90 unique reviews per language)
 * combining business referenceReviews, domain-specific templates (Salon/Bakery/Cafe),
 * all PATTERN_BANKS rounds, and all 55+ language-bank templates.
 */
export function buildBackendPoolReviewsForLanguage(
  input: ContextualReadyDraftInput,
): string[] {
  const bank = getBankForLanguage(input.language);
  const domain = detectBusinessDomain(
    input.category,
    input.businessName,
    input.servicesOffered,
    input.productsOffered,
  );
  const domainBank =
    domain !== 'general' ? DOMAIN_SPECIALIZED_BANKS[domain][input.language] || [] : [];
  const cleanBiz = (input.businessName || '').trim() || 'this business';
  const cleanOwner = (input.ownerName || '').trim();
  const areaPool = extractLocationCandidates(input.locality, input.city, input.address);
  const distinguishingArea = getDistinguishingArea(input.locality, input.city, input.address);
  const servicePool = [
    ...(Array.isArray(input.servicesOffered) ? input.servicesOffered : []),
    ...(Array.isArray(input.productsOffered) ? input.productsOffered : []),
  ]
    .map((s) => s.trim())
    .filter(Boolean);
  const seoPool = (Array.isArray(input.seoKeywords) ? input.seoKeywords : [])
    .map((k) =>
      input.language === 'en'
        ? normalizeEnglishSeoKeyword(k, areaPool, servicePool, distinguishingArea)
        : stripSectorPhaseTokens(sanitizePhraseNoSuperlatives(k)),
    )
    .filter((k) => k.length >= 3 && k.toLowerCase() !== cleanBiz.toLowerCase());

  const seen = new Set<string>();
  const pool: string[] = [];
  const pushUnique = (rawText: string) => {
    const cleaned = stripSectorPhaseTokens(sanitizePhraseNoSuperlatives(rawText))
      .replace(/\s+/g, ' ')
      .replace(/\s+([.,!?])/g, '$1')
      .trim();
    if (cleaned.length < 18) return;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      pool.push(cleaned);
    }
  };

  // 1. Business-specific reference reviews in this language (skipping any superlatives/sector tokens)
  if (Array.isArray(input.referenceReviews)) {
    for (const ref of input.referenceReviews) {
      if (!ref || typeof ref.text !== 'string') continue;
      if (ref.language && ref.language !== input.language) continue;
      pushUnique(ref.text);
    }
  }

  // 2. Priority-domain specialized reviews (Salon, Cake Shop/Bakery, Cafe) rendered cleanly with context
  const baseSeed = Math.max(1, Math.round(input.seed ?? 1));
  for (let dIdx = 0; dIdx < domainBank.length; dIdx += 1) {
    const rawSvc =
      servicePool.length > 0
        ? servicePool[(dIdx + baseSeed) % servicePool.length]
        : defaultServiceNoun(
            input.category,
            input.language,
            input.businessName,
            input.servicesOffered,
            input.productsOffered,
          );
    const svc = input.language === 'en' ? formatEnglishPhraseLower(rawSvc) : rawSvc;
    const seo = seoPool.length > 0 ? seoPool[(dIdx + baseSeed) % seoPool.length] : '';
    const areaChoice = areaPool.length > 0 ? areaPool[(dIdx + baseSeed) % areaPool.length] : '';
    const seoAlreadyHasPlace =
      Boolean(seo) &&
      (/\bin\b|\bat\b|\bnear\b|\baround\b/i.test(seo) ||
        areaPool.some((a) => seo.toLowerCase().includes(a.toLowerCase())) ||
        seo.trim().split(/\s+/).length >= 3);
    const rendered = domainBank[(dIdx + baseSeed - 1) % domainBank.length](
      {
        biz: cleanBiz,
        service: svc,
        area: areaChoice,
        owner: cleanOwner,
        seo,
      },
      {
        useBiz: dIdx % 3 !== 2,
        useArea: !seoAlreadyHasPlace && Boolean(areaChoice) && dIdx % 2 === 0,
        useOwner: Boolean(cleanOwner) && dIdx % 5 === 0,
        useSeo: Boolean(seo) && dIdx % 2 === 1,
      },
    );
    pushUnique(rendered);
  }

  // 3. Positive contextual drafts from PATTERN_BANKS across seeds 1..6 (short, professional, detailed)
  for (let roundOffset = 0; roundOffset < 6; roundOffset += 1) {
    const roundDrafts = selectContextualReadyDrafts({
      ...input,
      count: 5,
      seed: baseSeed + roundOffset,
    });
    // Include the 3 positive slots + 1 average across rounds so Ready AI Drafts stay helpful & varied
    for (const txt of roundDrafts.slice(0, roundOffset % 2 === 0 ? 4 : 3)) {
      pushUnique(txt);
    }
  }

  // 4. Full 55-per-language template bank rendered contextually for this business
  for (let i = 0; i < bank.length; i += 1) {
    const idx = (i * 7 + baseSeed) % bank.length;
    const rawSvc =
      servicePool.length > 0
        ? servicePool[(i + baseSeed) % servicePool.length]
        : defaultServiceNoun(
            input.category,
            input.language,
            input.businessName,
            input.servicesOffered,
            input.productsOffered,
          );
    const svc = input.language === 'en' ? formatEnglishPhraseLower(rawSvc) : rawSvc;
    const seo = seoPool.length > 0 ? seoPool[(i + baseSeed) % seoPool.length] : '';
    const areaChoice = areaPool.length > 0 ? areaPool[(i + baseSeed) % areaPool.length] : '';
    const seoAlreadyHasPlace =
      Boolean(seo) &&
      (/\bin\b|\bat\b|\bnear\b|\baround\b/i.test(seo) ||
        areaPool.some((a) => seo.toLowerCase().includes(a.toLowerCase())) ||
        seo.trim().split(/\s+/).length >= 3);
    const rendered = bank[idx](
      {
        biz: cleanBiz,
        service: svc,
        area: areaChoice,
        owner: cleanOwner,
        seo,
      },
      {
        useBiz: (i + baseSeed) % 4 !== 3,
        useArea: !seoAlreadyHasPlace && Boolean(areaChoice) && i % 3 === 0,
        useOwner: Boolean(cleanOwner) && i % 9 === 1,
        useSeo: Boolean(seo) && i % 2 === 0,
      },
    );
    pushUnique(rendered);
  }

  return pool;
}
