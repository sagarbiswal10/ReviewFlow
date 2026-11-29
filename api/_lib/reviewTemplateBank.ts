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

function defaultServiceNoun(category: string | undefined, language: QualityReviewLanguage): string {
  const lower = (category || '').toLowerCase();
  if (language === 'hi') {
    if (lower.includes('salon') || lower.includes('beauty')) return 'हेयर और ग्रूमिंग सर्विस';
    if (lower.includes('clothing') || lower.includes('apparel')) return 'कपड़ों और फिटिंग की सर्विस';
    if (lower.includes('jewelry') || lower.includes('gold')) return 'ज्वेलरी और डिज़ाइन की जानकारी';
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
    if (lower.includes('salon') || lower.includes('beauty')) return 'हेअर आणि ग्रूमिंग सर्व्हिस';
    if (lower.includes('clothing') || lower.includes('apparel')) return 'कपडे आणि फिटिंगची सर्व्हिस';
    if (lower.includes('jewelry') || lower.includes('gold')) return 'दागिने आणि डिझाइनची माहिती';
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
    if (lower.includes('salon') || lower.includes('beauty')) return 'kaam';
    if (lower.includes('clothing') || lower.includes('apparel')) return 'kapde aur fitting';
    if (lower.includes('jewelry') || lower.includes('gold')) return 'gehne aur design';
    if (lower.includes('local shop') || lower.includes('retail')) return 'samaan aur kharidari';
    if (lower.includes('restaurant')) return 'khana';
    if (lower.includes('hotel')) return 'jagah aur suvidha';
    if (lower.includes('spa')) return 'aaram';
    if (lower.includes('gym')) return 'kasrat ka mahaul';
    if (lower.includes('health')) return 'jaanch aur madad';
    if (lower.includes('auto')) return 'gaadi ka kaam';
    return 'kaam';
  }
  if (lower.includes('hair salon')) return 'haircut';
  if (lower.includes('beauty salon')) return 'beauty service';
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
    `${f.useOwner ? `${s.owner} के मार्गदर्शन में` : 'पूरी टीम के साथ'} मेरा ${s.service} बहुत बढ़िया रहा।`,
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
    `सफाई और अनुशासन देखकर काफी अच्छा लगा। ज़रूर फिर से आना चाहूंगा।`,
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
    `${f.useOwner ? `${s.owner} यांनी माझी गरज नीट समजून घेतली आणि योग्य मार्गदर्शन केले.` : 'इथल्या स्टाफने मला नेमकं काय हवंय ते नीट ऐकून घेतलं.'} कामाचा दर्जा खूपच चांगला वाटला.`,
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
    `${f.useSeo ? `${s.seo} साठी` : ''} खूप व्यवस्थित आणि नियोजनबद्ध पद्धत वापरली जाते. घाईगडबड अजिबात नाही.`,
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
    `योग्य मार्गदर्शन आणि साधी वागणूक हीच यांची ओळख आहे. माझे ${s.service} आरामात झाले.`,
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
    `Saaf-safai aur bartaav dono pasand aaye.${f.useSeo ? ` ${s.seo} ke liye aaye the aur kaam poori tarah theek raha.` : ` Mera ${s.service} samay par poora ho gaya.`}`,
  (s, f) =>
    `Pehli baar${f.useBiz ? ` ${s.biz}` : ' yahan'} aaye the aur mahaul kaafi shaant aur aaramdayak laga. Koi faltu cheez thopne ki koshish nahi ki gayi.`,
  (s, f) =>
    `${f.useArea ? `${s.area} ke paas` : 'Yahan'} sahi samay par kaam aur theek daam dono mile. Wahan ke log kaafi milansaar aur madad karne wale hain.`,
  (s, f) =>
    `Mera ${s.service} bahut hi saleeke se kiya gaya.${f.useBiz ? ` ${s.biz} ki poori toli` : ' Yahan ke log'} har chhoti baat ka dhyan rakhte hain.`,
  (s, f) =>
    `Andar aate hi accha laga kyunki poori jagah saaf-suthri rakhi hui thi.${f.useSeo ? ` ${s.seo} ke liye aaye the aur ummeed ke hisaab se madad mili.` : ''}`,
  (s, f) =>
    `Zyada intezar nahi karna pada aur kaam ki gunvatta bhi kaafi acchi lagi.${f.useOwner ? ` ${s.owner} ne khud dhyan diya ki sab theek rahe.` : ''}`,
  (s, f) =>
    `Dobara aane layak jagah hai. Kaam mein safai dikhti hai aur pehle se hi saari baat saaf bata di jaati hai.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} mein` : 'Yahan'} mera tajurba bahut aaramdayak raha. Sabhi ke baat karne ka dhang bahut narm tha.`,
  (s, f) =>
    `Gharwalon ke saath aaye the aur kisi ko koi shikayat nahi hui.${f.useArea ? ` ${s.area} mein yeh ek bharosemand jagah hai.` : ''}`,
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
        `${f.useBiz ? `${s.biz}` : 'यहाँ'}${f.useArea ? ` (${s.area})` : ''} में ${f.useSeo && s.seo ? s.seo : s.service} का अनुभव बहुत बढ़िया रहा। काम साफ और समय पर हुआ।`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} के लिए एक अच्छी और साफ जगह। स्टाफ का व्यवहार विनम्र और मददगार लगा।`,
      (s, f) =>
        `जल्दी और बिना किसी झंझट के ${f.useSeo && s.seo ? s.seo : s.service} पूरा हो गया।${f.useBiz ? ` ${s.biz}` : ' यहाँ'} की व्यवस्था पसंद आई।`,
      (s, f) =>
        `साफ-सफाई और समय की पाबंदी अच्छी लगी। ${f.useSeo && s.seo ? s.seo : s.service} से पूरी तरह संतुष्ट हूँ।`,
      (s, f) =>
        `${f.useArea ? `${s.area} में ` : ''}${f.useSeo && s.seo ? s.seo : s.service} के लिए बढ़िया विकल्प। बिल्कुल आरामदायक अनुभव रहा।`,
      (s, f) =>
        `कम समय में अच्छा काम और सही दाम। ${f.useSeo && s.seo ? s.seo : s.service} के लिए फिर आना चाहूंगा।`,
    ],
    professional: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} में` : 'यहाँ'} ${f.useSeo && s.seo ? s.seo : s.service} की गुणवत्ता और कार्यप्रणाली काफी व्यवस्थित रही।${f.useOwner ? ` ${s.owner} के मार्गदर्शन में` : ''} हर जानकारी स्पष्ट रूप से दी गई।`,
      (s, f) =>
        `${f.useArea ? `${s.area} क्षेत्र में ` : ''}${f.useSeo && s.seo ? s.seo : s.service} के लिए यह एक भरोसेमंद स्थान है। स्टाफ ने समयबद्ध और संतुलित ढंग से पूरा कार्य संभाला।`,
      (s, f) =>
        `प्रवेश से लेकर काम पूरा होने तक अनुशासन और स्वच्छता का स्तर बना रहा। ${f.useSeo && s.seo ? s.seo : s.service} को लेकर पारदर्शी सलाह और उचित सेवा मिली।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} की टीम` : 'यहाँ की टीम'} ने मेरी आवश्यकता को ध्यान से समझकर ${f.useSeo && s.seo ? s.seo : s.service} का काम समय पर पूरा किया।`,
      (s, f) =>
        `सधे हुए व्यवहार, स्वच्छ वातावरण और स्पष्ट बिलिंग के कारण ${f.useSeo && s.seo ? s.seo : s.service} का अनुभव संतोषजनक रहा।`,
      (s, f) =>
        `नियमित मानकों और समय के प्रति सजगता यहाँ साफ दिखाई देती है। ${f.useSeo && s.seo ? s.seo : s.service} के लिए निश्चिंत होकर चुना जा सकता है।`,
    ],
    detailed: [
      (s, f) =>
        `आज मैं${f.useBiz ? ` ${s.biz}` : ''}${f.useArea ? ` (${s.area})` : ''} में ${f.useSeo && s.seo ? s.seo : s.service} के लिए गया था और पूरा अनुभव काफी सुखद रहा। स्टाफ ने पहले मेरी बात आराम से सुनी और हर विकल्प को साफ तरीके से समझाया। पूरी जगह साफ-सुथरी थी और काम में बिल्कुल जल्दबाज़ी नहीं की गई।`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} करवाने के लिए${f.useBiz ? ` ${s.biz}` : ' यहाँ'} जाने का अनुभव उम्मीद से अच्छा रहा।${f.useOwner ? ` ${s.owner} ने खुद ध्यान दिया कि कोई दिक्कत न हो।` : ''} प्रतीक्षा समय बहुत कम रहा, माहौल शांत था और कीमत भी पहले से तय बात के अनुसार ही रही।`,
      (s, f) =>
        `दोस्त के सुझाव पर${f.useArea ? ` ${s.area} में` : ''} यहाँ ${f.useSeo && s.seo ? s.seo : s.service} के लिए आया था। स्वागत अच्छा रहा, साफ-सफाई का पूरा ध्यान रखा गया और काम के बीच में भी मेरी पसंद पूछी गई। बिना किसी परेशानी के काम पूरा हो गया, दोबारा जरूर आऊंगा।`,
      (s, f) =>
        `भीड़ होने के बावजूद${f.useBiz ? ` ${s.biz}` : ' यहाँ'} के कर्मचारियों ने शांत रहकर हर ग्राहक को सही समय दिया। मेरा ${f.useSeo && s.seo ? s.seo : s.service} पूरे ध्यान से किया गया और अंत में फीडबैक भी पूछा गया। कुल मिलाकर भरोसेमंद अनुभव रहा।`,
      (s, f) =>
        `परिवार के साथ आकर ${f.useSeo && s.seo ? s.seo : s.service} लिया और सभी को व्यवस्था पसंद आई। बैठने की अच्छी जगह, स्वच्छ उपकरण और मिलनसार स्टाफ के कारण पूरा समय आराम से बीता। किसी भी तरह की छुपी शर्त नहीं थी।`,
      (s, f) =>
        `काम की बारीकी और साफ-सफाई दोनों ही स्तर पर यह जगह खरी उतरी। ${f.useSeo && s.seo ? s.seo : s.service} के दौरान उन्होंने समय लेकर सही परिणाम दिया। जो लोग साफ और भरोसेमंद सेवा चाहते हैं, उनके लिए सही स्थान है।`,
    ],
    average: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} में` : 'यहाँ'} कुल मिलाकर अनुभव ठीक-ठाक रहा। ${s.service} का काम तो हो गया, लेकिन थोड़ा ज्यादा इंतजार करना पड़ा।`,
      (s, f) =>
        `सामान्य अनुभव था—स्टाफ का व्यवहार सही था, पर काम की गति थोड़ी और बेहतर हो सकती थी।`,
      (s, f) =>
        `जगह ठीक थी और ${s.service} औसत रहा। न बहुत खास लगा और न ही कोई बड़ी शिकायत रही।`,
      (s, f) =>
        `दाम और सेवा दोनों औसत स्तर के लगे। रिसेप्शन पर तालमेल थोड़ा और सुधर सकता है।`,
      (s, f) =>
        `जरूरत का काम आराम से हो गया, लेकिन साफ-सफाई और समय प्रबंधन थोड़ा और बेहतर हो सकता था।`,
      (s, f) =>
        `${f.useArea ? `${s.area} में` : 'यहाँ'} सेवा कामचलाऊ और सामान्य रही। अगली बार थोड़ी तेज़ सर्विस की उम्मीद रहेगी।`,
    ],
    poor: [
      (s, f) =>
        `आज का अनुभव निराशाजनक रहा${f.useBiz ? ` (${s.biz})` : ''}। काफी देर इंतजार करने के बाद भी सही जानकारी नहीं मिली और ${s.service} जल्दबाज़ी में निपटाया गया।`,
      (s, f) =>
        `साफ-सफाई और समय के प्रबंधन में बहुत कमी दिखी। एक ही बात बार-बार कहने के बाद भी स्टाफ ने ध्यान नहीं दिया।`,
      (s, f) =>
        `उम्मीद के मुकाबले काम काफी कमज़ोर रहा। कम भीड़ होने के बावजूद सर्विस बहुत धीमी थी और व्यवहार भी सहयोगी नहीं लगा।`,
      (s, f) =>
        `${s.service} के लिए आए थे लेकिन व्यवस्था पूरी तरह अस्त-व्यस्त लगी। समय की बर्बादी हुई और परिणाम भी संतोषजनक नहीं था।`,
      (s, f) =>
        `जो समय और गुणवत्ता बताई गई थी, वैसा बिल्कुल नहीं मिला। यहाँ की देखभाल और सेवा स्तर में काफी सुधार की ज़रूरत है।`,
      (s, f) =>
        `बिलिंग और सर्विस दोनों में उलझन रही। ग्राहक की बात ध्यान से नहीं सुनी गई, जिससे अनुभव काफी खराब रहा।`,
    ],
  },

  mr: {
    short: [
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'येथे'}${f.useArea ? ` (${s.area})` : ''} मध्ये ${f.useSeo && s.seo ? s.seo : s.service} चा अनुभव खूप छान होता. काम स्वच्छ आणि वेळेत झाले.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} साठी उत्तम आणि स्वच्छ जागा. कर्मचारी खूप नम्र आणि मदतगार आहेत.`,
      (s, f) =>
        `कोणताही त्रास न होता ${f.useSeo && s.seo ? s.seo : s.service} आरामात पूर्ण झाले.${f.useBiz ? ` ${s.biz}` : ' इथली'} व्यवस्था आवडली.`,
      (s, f) =>
        `स्वच्छता आणि वेळेचे नियोजन उत्तम होते. ${f.useSeo && s.seo ? s.seo : s.service} बद्दल मी पूर्ण समाधानी आहे.`,
      (s, f) =>
        `${f.useArea ? `${s.area} मध्ये ` : ''}${f.useSeo && s.seo ? s.seo : s.service} साठी खूप योग्य ठिकाण. नक्की पुन्हा भेट देईन.`,
      (s, f) =>
        `कमी वेळेत दर्जेदार काम आणि योग्य दर. ${f.useSeo && s.seo ? s.seo : s.service} चा अनुभव समाधानकारक होता.`,
    ],
    professional: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये` : 'येथे'} ${f.useSeo && s.seo ? s.seo : s.service} ची गुणवत्ता आणि काम करण्याची पद्धत अत्यंत व्यवस्थित होती.${f.useOwner ? ` ${s.owner} यांच्या मार्गदर्शनाखाली` : ''} प्रत्येक माहिती स्पष्ट देण्यात आली.`,
      (s, f) =>
        `${f.useArea ? `${s.area} परिसरात ` : ''}${f.useSeo && s.seo ? s.seo : s.service} साठी ही एक विश्वासार्ह जागा आहे. कर्मचाऱ्यांनी वेळेत आणि शिस्तबद्ध सेवा दिली.`,
      (s, f) =>
        `आल्यापासून काम पूर्ण होईपर्यंत स्वच्छता आणि व्यावसायिक शिस्त कायम राखली गेली. ${f.useSeo && s.seo ? s.seo : s.service} साठी योग्य मार्गदर्शन मिळाले.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} च्या टीमने` : 'इथल्या टीमने'} आमची गरज नीट समजून घेऊन ${f.useSeo && s.seo ? s.seo : s.service} चे काम अचूक पूर्ण केले.`,
      (s, f) =>
        `नम्र संवाद, स्वच्छ परिसर आणि पारदर्शक दर यामुळे ${f.useSeo && s.seo ? s.seo : s.service} चा अनुभव खूप सकारात्मक ठरला.`,
      (s, f) =>
        `वेळेचे अचूक पालन आणि कामाचा दर्जा या दोन गोष्टी येथे प्रकर्षाने जाणवतात. ${f.useSeo && s.seo ? s.seo : s.service} साठी खात्रीशीर पर्याय.`,
    ],
    detailed: [
      (s, f) =>
        `आज मी${f.useBiz ? ` ${s.biz}` : ''}${f.useArea ? ` (${s.area})` : ''} येथे ${f.useSeo && s.seo ? s.seo : s.service} साठी आलो होतो आणि संपूर्ण अनुभव खूप आरामदायी होता. कर्मचाऱ्यांनी आधी माझी गरज शांतपणे ऐकून घेतली आणि सर्व पर्याय समजावून सांगितले. संपूर्ण जागा स्वच्छ होती आणि कामात अजिबात घाई केली नाही.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} साठी${f.useBiz ? ` ${s.biz}` : ' येथे'} येण्याचा अनुभव अपेक्षेपेक्षा छान होता.${f.useOwner ? ` ${s.owner} यांनी स्वतः सर्व व्यवस्थेकडे लक्ष दिले.` : ''} प्रतीक्षा वेळ कमी होता, वातावरण शांत होते आणि दरही आधी सांगितल्याप्रमाणेच राहिले.`,
      (s, f) =>
        `मित्राच्या सल्ल्याने${f.useArea ? ` ${s.area} मध्ये` : ''} ${f.useSeo && s.seo ? s.seo : s.service} साठी भेट दिली. स्वागत खूप चांगले झाले, स्वच्छतेची पूर्ण काळजी घेतली गेली आणि कामादरम्यान माझे मतही विचारले गेले. कोणताही त्रास न होता काम वेळेत पूर्ण झाले.`,
      (s, f) =>
        `थोडी गर्दी असूनही${f.useBiz ? ` ${s.biz}` : ' इथल्या'} कर्मचाऱ्यांनी शांत राहून प्रत्येक ग्राहकाकडे नीट लक्ष दिले. माझे ${f.useSeo && s.seo ? s.seo : s.service} अगदी मन लावून केले गेले. एकंदरीत शांत आणि विश्वासार्ह अनुभव मिळाला.`,
      (s, f) =>
        `कुटुंबासोबत येथे आलो होतो आणि सगळ्यांनाच ${f.useSeo && s.seo ? s.seo : s.service} चा अनुभव आवडला. बसण्याची सोय, नीटनेटका परिसर आणि आपुलकीची वागणूक यामुळे वेळ छान गेला. कोणताही छुप्या खर्चाचा प्रकार नव्हता.`,
      (s, f) =>
        `कामाची बारीक काळजी आणि स्वच्छ वातावरण या दोन्ही बाबतीत ही जागा उत्तम वाटली. ${f.useSeo && s.seo ? s.seo : s.service} च्या संपूर्ण प्रक्रियेत कर्मचाऱ्यांनी पूर्ण सहकार्य केले. दर्जेदार सेवेसाठी नक्की विचार करण्यासारखे ठिकाण.`,
    ],
    average: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} मधील` : 'इथला'} अनुभव एकंदरीत सामान्य होता. ${s.service} चे काम व्यवस्थित झाले, पण थोडा जास्त वेळ थांबावे लागले.`,
      (s, f) =>
        `ठीकठाक अनुभव होता—स्टाफची वागणूक चांगली होती, मात्र कामाचा वेग थोडा अधिक चांगला असू शकला असता.`,
      (s, f) =>
        `जागा बऱ्यापैकी स्वच्छ होती आणि ${s.service} सामान्य दर्जाचे वाटले. फार वेगळे असे काही जाणवले नाही, पण काम झाले.`,
      (s, f) =>
        `दर आणि सेवा सामान्य वाटली. रिसेप्शनवरील नियोजनात थोडी सुधारणा होऊ शकते.`,
      (s, f) =>
        `दैनंदिन कामासाठी ठीक जागा आहे, पण स्वच्छता आणि वेळेच्या व्यवस्थापनात आणखी सुधारणेला वाव आहे.`,
      (s, f) =>
        `${f.useArea ? `${s.area} परिसरात` : 'येथे'} सेवा सर्वसाधारण राहिली. पुढच्या वेळी थोडी अधिक तत्परता अपेक्षित आहे.`,
    ],
    poor: [
      (s, f) =>
        `आजचा अनुभव निराशाजनक होता${f.useBiz ? ` (${s.biz})` : ''}. बराच वेळ थांबावे लागले, कोणीच नीट माहिती दिली नाही आणि ${s.service} चे काम घाईघाईत उरकले गेले.`,
      (s, f) =>
        `स्वच्छता आणि वेळेच्या नियोजनात खूप त्रुटी जाणवल्या. एकच गोष्ट दोनदा सांगूनही कर्मचाऱ्यांनी नीट लक्ष दिले नाही.`,
      (s, f) =>
        `अपेक्षेप्रमाणे सेवा मिळाली नाही. गर्दी नसतानाही काम खूप संथ झाले आणि संवादही अजिबात मदतगार नव्हता.`,
      (s, f) =>
        `${s.service} साठी आलो होतो पण सगळी व्यवस्था विस्कळीत वाटली. बराच वेळ वाया गेला आणि निकालही समाधानकारक नव्हता.`,
      (s, f) =>
        `जे सांगितले गेले होते तशी गुणवत्ता प्रत्यक्ष अनुभवायला मिळाली नाही. येथील स्वच्छता आणि देखभालीत तातडीने सुधारणा हवी आहे.`,
      (s, f) =>
        `बिलिंग आणि सर्व्हिस दोन्हीमध्ये गोंधळ होता. ग्राहकांच्या गरजेकडे नीट लक्ष न दिल्याने अनुभव वाईट ठरला.`,
    ],
  },

  hinglish: {
    short: [
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'Yahan'}${f.useArea ? ` (${s.area})` : ''} par ${f.useSeo && s.seo ? s.seo : s.service} ka anubhav bahut badhiya raha. Kaam saaf aur samay par hua.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} ke liye ekdum saaf aur badhiya jagah hai. Log kaafi milansaar aur madadgaar lage.`,
      (s, f) =>
        `Bina kisi jhanjhat ke ${f.useSeo && s.seo ? s.seo : s.service} aasani se poora ho gaya.${f.useBiz ? ` ${s.biz}` : ' Yahan'} ki vyavastha acchi lagi.`,
      (s, f) =>
        `Safai aur samay ki pabandi dono pasand aaye. ${f.useSeo && s.seo ? s.seo : s.service} se poori tarah khush hoon.`,
      (s, f) =>
        `${f.useArea ? `${s.area} ke paas ` : ''}${f.useSeo && s.seo ? s.seo : s.service} ke liye accha thikana hai. Dobara aane layak jagah hai.`,
      (s, f) =>
        `Kam samay mein badhiya kaam aur sahi daam mila. ${f.useSeo && s.seo ? s.seo : s.service} ke liye dil khush ho gaya.`,
    ],
    professional: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} mein` : 'Yahan'} ${f.useSeo && s.seo ? s.seo : s.service} ka star aur kaam karne ka dhang kaafi vyavasthit laga.${f.useOwner ? ` ${s.owner} ki dekhrekh mein` : ''} har baat pehle hi saaf bata di gayi.`,
      (s, f) =>
        `${f.useArea ? `${s.area} ilake mein ` : ''}${f.useSeo && s.seo ? s.seo : s.service} ke liye yeh ek bharosemand jagah hai. Sabhi logon ne samay par aur sahi tareeke se kaam sambhala.`,
      (s, f) =>
        `Aane se lekar kaam khatam hone tak safai aur niyam dono dikhe. ${f.useSeo && s.seo ? s.seo : s.service} ke baare mein seedhi aur imaandar salah mili.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} ke logon` : 'Yahan ke logon'} ne meri zaroorat ko dhyan se samjha aur ${f.useSeo && s.seo ? s.seo : s.service} ka kaam bina deri ke poora kiya.`,
      (s, f) =>
        `Narm bartaav, saaf-suthra mahol aur bina chhupe kharch wale hisaab ki wajah se ${f.useSeo && s.seo ? s.seo : s.service} ka tajurba santoshjanak raha.`,
      (s, f) =>
        `Kaam ki gunvatta aur samay ki keemat dono par yahan dhyan diya jaata hai. ${f.useSeo && s.seo ? s.seo : s.service} ke liye bharosa kiya ja sakta hai.`,
    ],
    detailed: [
      (s, f) =>
        `Aaj main${f.useBiz ? ` ${s.biz}` : ''}${f.useArea ? ` (${s.area})` : ''} par ${f.useSeo && s.seo ? s.seo : s.service} ke liye gaya tha aur poora tajurba kaafi aaramdayak raha. Wahan ke logon ne pehle meri baat dhyan se suni aur har option aasani se samjhaya. Poori jagah saaf rakhi hui thi aur kisi ne bilkul jaldbazi nahi ki.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} ke liye${f.useBiz ? ` ${s.biz}` : ' yahan'} aane ka anubhav ummeed se kaafi accha raha.${f.useOwner ? ` ${s.owner} ne khud dhyan diya ki kisi cheez ki kami na rahe.` : ''} Intezaar bahut kam karna pada, mahol shaant tha aur daam bhi wahi laga jo shuru mein bataya gaya tha.`,
      (s, f) =>
        `Dost ke kehne par${f.useArea ? ` ${s.area} mein` : ''} yahan ${f.useSeo && s.seo ? s.seo : s.service} ke liye aaya tha. Swagat acche se hua, safai ka poora khayal rakha gaya aur kaam ke beech mein meri pasand bhi poochi gayi. Bina kisi dikkat ke kaam samay par nipat gaya.`,
      (s, f) =>
        `Thodi bheed hone ke bawajood${f.useBiz ? ` ${s.biz}` : ' yahan'} ke logon ne shaanti se sabhi grahakon ko barabar samay diya. Mera ${f.useSeo && s.seo ? s.seo : s.service} poore dhyan se kiya gaya aur aakhir mein poocha bhi gaya ki sab theek laga ya nahi. Bharosemand jagah hai.`,
      (s, f) =>
        `Gharwalon ke saath aakar ${f.useSeo && s.seo ? s.seo : s.service} liya aur sabhi ko yahan ki vyavastha pasand aayi. Baithne ki saaf jagah, shaant mahol aur apnaapan wale bartaav se samay bahut accha beeta. Koi jhanjhat nahi tha.`,
      (s, f) =>
        `Chhoti-chhoti baaton par dhyan aur safai dono hi is jagah ki khaasiyat lagi. ${f.useSeo && s.seo ? s.seo : s.service} karwate waqt unhone poora samay diya taaki nateeja bilkul sahi aaye. Saaf aur seedha kaam pasand karne walon ke liye sahi jagah hai.`,
    ],
    average: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} mein` : 'Yahan'} kul milakar tajurba theek-thak raha. ${s.service} ka kaam toh ho gaya, lekin thoda zyada intezaar karna pada.`,
      (s, f) =>
        `Saadhaaran anubhav tha—logon ka bartaav theek tha, par kaam ki raftar thodi aur behtar ho sakti thi.`,
      (s, f) =>
        `Jagah lagbhag saaf thi aur ${s.service} theek-thak raha. Na kuch bahut khaas laga aur na hi koi badi dikkat aayi.`,
      (s, f) =>
        `Daam aur kaam dono aam level ke lage. Reception par taalmel thoda aur sudhar sakta hai.`,
      (s, f) =>
        `Rozmarra ke kaam ke liye theek hai, lekin safai aur samay ke hisaab se thoda aur behtar ho sakta tha.`,
      (s, f) =>
        `${f.useArea ? `${s.area} mein` : 'Yahan'} kaam chalta-firta aur saadhaaran raha. Agli baar thodi aur tezi ki ummeed rahegi.`,
    ],
    poor: [
      (s, f) =>
        `Aaj ka tajurba kaafi kharab raha${f.useBiz ? ` (${s.biz})` : ''}. Bahut der tak intezaar karna pada, kisi ne sahi jankari nahi di aur ${s.service} jaldbazi mein nipta diya gaya.`,
      (s, f) =>
        `Safai aur samay dono mein bahut kami dikhi. Ek hi baat do baar bolne par bhi kisi ne dhyan se nahi suna.`,
      (s, f) =>
        `Ummeed ke hisaab se kaam bilkul kamzor tha. Kam bheed hone par bhi kaam bahut dheema chala aur bartaav bhi madadgaar nahi laga.`,
      (s, f) =>
        `${s.service} ke liye aaye the par poori vyavastha bikhri hui lagi. Samay bhi barbad hua aur nateeja bhi theek nahi aaya.`,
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
        : defaultServiceNoun(input.category, input.language);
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

  const exemplars: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const idx = ((seed - 1) * 7 + i * 7) % bank.length;
    const rawSvc =
      servicePool.length > 0
        ? servicePool[(seed + i) % servicePool.length]
        : defaultServiceNoun(input.category, input.language);
    const rendered = bank[idx](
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
 * Builds a large, deduplicated contextual review pool (~75-85 unique reviews per language)
 * combining all PATTERN_BANKS rounds, all 55+ language-bank templates, and business referenceReviews.
 */
export function buildBackendPoolReviewsForLanguage(
  input: ContextualReadyDraftInput,
): string[] {
  const bank = getBankForLanguage(input.language);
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

  // 2. Positive contextual drafts from PATTERN_BANKS across seeds 1..6 (short, professional, detailed)
  const baseSeed = Math.max(1, Math.round(input.seed ?? 1));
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

  // 3. Full 55-per-language template bank rendered contextually for this business
  for (let i = 0; i < bank.length; i += 1) {
    const idx = (i * 7 + baseSeed) % bank.length;
    const rawSvc =
      servicePool.length > 0
        ? servicePool[(i + baseSeed) % servicePool.length]
        : defaultServiceNoun(input.category, input.language);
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
