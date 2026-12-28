import type { QualityReviewLanguage } from './reviewQualityCore.js';
import { enforceShopNameOverCity } from './categoryReviewTeacher.js';

export interface ContextualReadyDraftInput {
  businessName: string;
  category?: string;
  subcategoryId?: string;
  subcategoryName?: string;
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
  product: string;
  area: string;
  owner: string;
  seo: string;
  seoIsPlace?: boolean;
}

type TemplateBuilder = (
  s: ContextualSlotValues,
  flags: {
    useBiz: boolean;
    useArea: boolean;
    useOwner: boolean;
    useSeo: boolean;
    useProduct?: boolean;
  },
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

type BusinessReviewDomain =
  | 'salon'
  | 'mens_salon'
  | 'sports_shop'
  | 'clothing'
  | 'bakery'
  | 'cafe'
  | 'fast_food'
  | 'general';

function detectBusinessDomain(
  category?: string,
  businessName?: string,
  servicesOffered?: string[],
  productsOffered?: string[],
): BusinessReviewDomain {
  const primary = `${category || ''} ${businessName || ''}`.toLowerCase();
  const offerings = [
    ...(Array.isArray(servicesOffered) ? servicesOffered : []),
    ...(Array.isArray(productsOffered) ? productsOffered : []),
  ]
    .join(' ')
    .toLowerCase();
  const haystack = `${primary} ${offerings}`;

  if (/\b(shawarma|roll|rolls|wrap|wraps|momos|burger|burgers|fries|vada pav|chaat|frankie|fast food|street food|kebab|biryani|tikka|snack bar|food truck)\b/.test(haystack)) {
    return 'fast_food';
  }
  if (/\b(sports\s*shop|sports\s*store|sports\s*goods|sports\s*gear|sportswear|activewear|nike|puma|adidas|reebok|asics|yonex|cricket\s*bat|badminton\s*racket|shuttlecock|football\s*boots|running\s*shoes?|jersey|jerseys|tracksuit)\b/.test(haystack)) {
    return 'sports_shop';
  }
  if (/\b(clothing|apparel|garment|garments|menswear|womenswear|kidswear|boutique|saree|sarees|lehenga|kurti|kurta|ethnic wear|readymade|suiting|shirting|denim|jeans|linen shirt|textile|textiles)\b/.test(haystack)) {
    return 'clothing';
  }
  if (/\b(cake|cakes|bakery|bake|pastry|pastries|patisserie|confection|cupcake|dessert|mithai)\b/.test(haystack)) {
    return 'bakery';
  }
  if (/\b(cafe|café|coffee|espresso|bistro|roast|cappuccino|latte|chai|frappe|sundae)\b/.test(haystack)) {
    return 'cafe';
  }
  if (/\b(salon|saloon|parlour|parlor|barber|barbershop|bridal|makeup|haircut|keratin|facial|manicure|pedicure|beauty|unisex|spa|beard|fade|grooming)\b/.test(haystack)) {
    const isMensPrimary =
      /\b(men's salon|mens salon|men's saloon|mens saloon|barber|barbershop|gents parlour|gents salon|for men|men only)\b/.test(
        primary,
      );
    const isWomensPrimary =
      /\b(women's|womens|ladies|women only|bridal|beauty parlour|beauty parlor|makeup studio|waxing|saree draping)\b/.test(
        primary,
      );
    const isMensOfferingOnly =
      !isWomensPrimary &&
      /\b(beard trim|beard styling|beard grooming|low fade|skin fade|razor shave)\b/.test(offerings) &&
      !/\b(bridal|waxing|eyebrow|pedicure|facial)\b/.test(offerings);

    return isMensPrimary || isMensOfferingOnly ? 'mens_salon' : 'salon';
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
    if (domain === 'fast_food') return 'रैप्स और स्नैक्स';
    if (domain === 'sports_shop') return 'स्पोर्ट्स शूज़ और गियर';
    if (domain === 'bakery') return 'केक और पेस्ट्री';
    if (domain === 'cafe') return 'कॉफी और स्नैक्स';
    if (domain === 'mens_salon') return 'हेयरकट और बियर्ड ग्रूमिंग';
    if (domain === 'salon' || lower.includes('salon') || lower.includes('beauty')) return 'हेयरकट और ग्रूमिंग';
    if (domain === 'clothing' || lower.includes('clothing') || lower.includes('apparel')) return 'कपड़ों और फिटिंग';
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
    if (domain === 'fast_food') return 'रॅप्स आणि स्नॅक्स';
    if (domain === 'sports_shop') return 'स्पोर्ट्स शूज आणि साहित्य';
    if (domain === 'bakery') return 'केक आणि पेस्ट्री';
    if (domain === 'cafe') return 'कॉफी आणि स्नॅक्स';
    if (domain === 'mens_salon') return 'हेअरकट आणि दाढी ग्रूमिंग';
    if (domain === 'salon' || lower.includes('salon') || lower.includes('beauty')) return 'हेअरकट आणि ग्रूमिंग';
    if (domain === 'clothing' || lower.includes('clothing') || lower.includes('apparel')) return 'कपडे आणि फिटिंग';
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
    if (domain === 'fast_food') return 'garam snacks aur rolls';
    if (domain === 'sports_shop') return 'sports shoes aur gear';
    if (domain === 'bakery') return 'cake aur pastry';
    if (domain === 'cafe') return 'coffee aur snacks';
    if (domain === 'mens_salon') return 'baal cutting aur daadhi set';
    if (domain === 'salon' || lower.includes('salon') || lower.includes('beauty')) return 'baal aur grooming ka kaam';
    if (domain === 'clothing' || lower.includes('clothing') || lower.includes('apparel')) return 'kapde aur silai';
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
  if (domain === 'fast_food') return 'quick bites';
  if (domain === 'sports_shop') return 'sports shoes and gear';
  if (domain === 'bakery') return 'custom cake';
  if (domain === 'cafe') return 'coffee and snacks';
  if (domain === 'mens_salon') return 'haircut and beard trim';
  if (domain === 'clothing' || lower.includes('clothing') || lower.includes('apparel')) return 'outfit selection';
  if (lower.includes('hair salon')) return 'haircut';
  if (lower.includes('beauty salon') || domain === 'salon') return 'beauty service';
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
    `Simple, relaxed vibe${f.useBiz ? ` at ${s.biz}` : ''}${f.useArea && f.useBiz ? ` in ${s.area}` : ''}. They gave helpful advice without pushing anything extra.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} felt calm and comfortable.` : 'Felt calm and comfortable here.'} My ${s.service} turned out well.`,
  (s, f) =>
    `Everything felt clean and well looked after${f.useBiz ? ` at ${s.biz}` : ''}.${f.useSeo ? ` Good pick for ${s.seo}.` : ''}`,
  (s, f) =>
    `Easy process overall.${f.useOwner ? ` ${s.owner} checked in to make sure everything felt alright.` : ' Staff checked if I was comfortable along the way.'}`,
  (s, f) =>
    `Fair rates and steady work.${f.useBiz ? ` Handy spot at ${s.biz}${f.useArea ? ` in ${s.area}` : ''} for ${s.service}.` : ` Happy to return for ${s.service}.`}`,
  (s, f) =>
    `Everything went well with my ${s.service}${f.useBiz ? ` at ${s.biz}` : ''}. Polite staff and calm atmosphere.`,
  (s, f) =>
    `First time picking${f.useBiz ? ` ${s.biz}` : ' this place'} and it worked out well.${f.useSeo ? ` Satisfied with ${s.seo}.` : ` Happy with the ${s.service}.`}`,
  (s, f) =>
    `Straightforward and polite.${f.useBiz ? ` Thank you ${s.biz}` : ' Thanks'} for keeping things easy.`,
  (s, f) =>
    `${f.useBiz ? `Great find at ${s.biz}${f.useArea ? ` in ${s.area}` : ''} for ${s.service}.` : `My ${s.service} went smoothly today.`} Happy with how it looks.`,
  (s, f) =>
    `Fair price for the work done. Everything about my ${s.service} was explained properly beforehand.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} was really helpful and answered my questions.` : 'Staff answered my questions properly.'} Nice place overall.`,
  (s, f) =>
    `Not my first time back${f.useBiz ? ` to ${s.biz}` : ''}, and the work has stayed steady. Always decent.`,
  (s, f) =>
    `Liked the relaxed pace${f.useBiz ? ` at ${s.biz}` : ' here'}. My ${s.service} came out just how I pictured it.`,
  (s, f) =>
    `Nice seating and helpful team${f.useBiz ? ` at ${s.biz}` : ''}.${f.useSeo ? ` Good option for ${s.seo}.` : ' Left satisfied.'}`,
  (s, f) =>
    `Small details were taken care of properly${f.useBiz ? ` at ${s.biz}` : ''}, didn't feel hurried.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} feels comfortable right when you walk in.` : 'Felt comfortable as soon as I stepped in.'} ${s.service.charAt(0).toUpperCase() + s.service.slice(1)} went smoothly.`,
  (s, f) =>
    `Wasn't quite sure what to go with, and they suggested simple options patiently${f.useBiz ? ` at ${s.biz}` : ''}. Turned out natural.`,
  (s, f) =>
    `${f.useBiz ? `Dependable spot — ${s.biz}${f.useArea ? ` in ${s.area}` : ''}.` : 'Simple and dependable place.'} Clean workspace and friendly faces.`,
  (s, f) =>
    `Honest work without pushy sales talk.${f.useBiz ? ` ${s.biz}` : ' They'} focus on doing a good job.`,
  (s, f) =>
    `Nice calm visit for my ${s.service}${f.useBiz ? ` at ${s.biz}` : ''}.${f.useSeo ? ` Really glad I tried ${s.seo}.` : ' Careful work from start to wrap-up.'}`,
  (s, f) =>
    `They knew what they were doing and checked my preference along the way.${f.useOwner ? ` ${s.owner} was easy to talk to.` : ''}`,
  (s, f) =>
    `Work area stayed clean and neat throughout my visit${f.useBiz ? ` at ${s.biz}` : ''}. Would come back.`,
  (s, f) =>
    `My ${s.service} was handled with patience and genuine care${f.useBiz ? ` at ${s.biz}` : ''}. No confusion, just smooth service.`,
  (s, f) =>
    `Calm setting${f.useBiz ? ` at ${s.biz}` : ''} and didn't take too long.${f.useSeo ? ` Pleased with ${s.seo}.` : ''}`,
  (s, f) =>
    `They respected my time${f.useBiz ? ` at ${s.biz}` : ''} and still kept the finish clean and neat.`,
  (s, f) =>
    `Matched what I was hoping for${f.useBiz ? ` at ${s.biz}` : ''}. Polite people and tidy setup.`,
  (s, f) =>
    `Liked the simple, relaxed atmosphere${f.useBiz ? ` at ${s.biz}` : ''}. Good care for ${s.service} and polite behaviour.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} helped keep things moving smoothly.` : 'Everything went smoothly.'} Walked out happy.`,
  (s, f) =>
    `Neat work, clear talk, and fair pricing${f.useBiz ? ` at ${s.biz}` : ''}.${f.useArea && f.useBiz ? ` Easy to reach in ${s.area} too.` : ''}`,
  (s, f) =>
    `They focus on steady work rather than rushing people out. Happy with${f.useBiz ? ` ${s.biz}` : ' this place'}.`,
  (s, f) =>
    `Place looked clean and orderly${f.useBiz ? ` at ${s.biz}` : ''}, and the work felt steady.`,
  (s, f) =>
    `Staff actually listen instead of guessing${f.useBiz ? ` at ${s.biz}` : ''}.${f.useSeo ? ` Really happy with ${s.seo}.` : ` Happy with my ${s.service}.`}`,
  (s, f) =>
    `Easygoing vibe and steady pace.${f.useBiz ? ` ${s.biz}` : ' They'} got the small things right.`,
  (s, f) =>
    `Friendly people and satisfactory ${s.service}${f.useBiz ? ` at ${s.biz}` : ''}${f.useArea && f.useBiz ? ` in ${s.area}` : ''}. Clean and orderly.`,
  (s, f) =>
    `Appreciated the honest advice tailored to what I needed${f.useBiz ? ` at ${s.biz}` : ''}, nothing extra pushed.`,
  (s, f) =>
    `Calm and steady service.${f.useOwner ? ` ${s.owner} and team kept everything moving well.` : ' Team kept everything smooth.'} Would visit again.`,
  (s, f) =>
    `Pleasantly surprised by how careful and patient the work was for my ${s.service}${f.useBiz ? ` at ${s.biz}` : ''}.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'This spot'} has become my usual place.${f.useSeo ? ` Always satisfied with ${s.seo}.` : ' Clean and friendly every time.'}`,
  (s, f) =>
    `Clean interiors and staff who respect your preference${f.useBiz ? ` at ${s.biz}` : ''}. Made the whole ${s.service} comfortable.`,
  (s, f) =>
    `Wasn't sure trying somewhere new${f.useBiz ? ` like ${s.biz}` : ''}${f.useArea && f.useBiz ? ` in ${s.area}` : ''}, and it worked out cleanly.`,
  (s, f) =>
    `Clear pricing, tidy area, and polite talk${f.useBiz ? ` at ${s.biz}` : ''}. Just easy and comfortable.`,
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
    `${f.useBiz ? `${s.biz} में` : 'इधर'}${f.useArea ? ` (${s.area})` : ''} ${s.service} करवाया। काम एकदम बढ़िया और सफाई से कर दिया, कोई जल्दबाजी नहीं थी।`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ने बात ध्यान से सुनी और सही सलाह दी।` : 'इधर के स्टाफ ने अच्छे से समझाया और सही सलाह दी।'} सही में बहुत अच्छा लगा।`,
  (s, f) =>
    `साफ-सफाई और आप लोगों का व्यवहार दोनों एकदम मस्त लगे।${f.useSeo ? ` ${s.seo} के लिए आए थे और काम बिल्कुल मन का हो गया।` : ` मेरा ${s.service} भी टाइम पर निपट गया।`}`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} में` : 'इधर'} आकर मजा आ गया। माहौल अपना सा लगा, किसी ने बेवजह कुछ बेचने की कोशिश नहीं की।`,
  (s, f) =>
    `${f.useArea ? `${s.area} के पास` : 'इधर'} टाइम पर काम और सही दाम दोनों मिल गए। लोग भी बड़े मिलनसार हैं।`,
  (s, f) =>
    `${s.service} एकदम बढ़िया कर दिया।${f.useBiz ? ` ${s.biz} वाले` : ' यहाँ के लोग'} हर छोटी बात का ध्यान रखते हैं... क्या बात है।`,
  (s, f) =>
    `अंदर आते ही साफ-सफाई देखकर दिल खुश कर दिया।${f.useSeo ? ` ${s.seo} के लिए आए थे और बढ़िया काम मिल गया।` : ''}`,
  (s, f) =>
    `ज्यादा इंतजार नहीं करना पड़ा और काम भी जबरदस्त हुआ।${f.useOwner ? ` ${s.owner} ने खुद ध्यान रखा कि सब बढ़िया रहे।` : ''}`,
  (s, f) =>
    `अब तो इधर ही आने का... काम की फिनिश साफ है और पहले से सारी बात बता देते हैं।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} में` : 'इधर'} बहुत अच्छा लगा। सभी का बात करने का तरीका बहुत अपनापन वाला है।`,
  (s, f) =>
    `घरवालों के साथ आए थे और सबको यहाँ का काम पसंद आया।${f.useArea ? ` ${s.area} में बढ़िया जगह है।` : ''}`,
  (s, f) =>
    `जैसा मैंने बोला था, बिल्कुल वैसा ही ${s.service} कर दिया। काम देखकर सही में अच्छा लगा।`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} के लिए` : `${s.service} के लिए`} कमाल की जगह है। साफ सामान, शांत माहौल और टाइम की कद्र।`,
  (s, f) =>
    `दाम के हिसाब से काम एकदम पैसा वसूल लगा। बिना किसी झंझट के सब निपट गया।`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} का व्यवहार बहुत अच्छा लगा।` : 'इधर के लोगों का नेचर बहुत बढ़िया लगा।'} फिर से आऊँगा पक्का।`,
  (s, f) =>
    `भीड़ होने के बाद भी किसी ने हड़बड़ी नहीं की... मेरा ${s.service} आराम से और ध्यान से किया गया।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} में` : 'इधर'} सफाई का पूरा ध्यान रखते हैं। काम शुरू करने से पहले सब साफ बता दिया गया।`,
  (s, f) =>
    `मेरे दोस्त भी अब यहीं आते हैं${f.useArea ? ` (${s.area})` : ''}... काम देखकर सही में मजा आ गया।`,
  (s, f) =>
    `सीधी और सच्ची सलाह मिली, कोई दिखावा नहीं।${f.useSeo ? ` ${s.seo} का अनुभव एकदम झकास रहा।` : ` ${s.service} से मुझे बहुत अच्छा लगा।`}`,
  (s, f) =>
    `बैठने की जगह साफ और आरामदायक है। आते ही अच्छे से बात की और पूरा काम बढ़िया संभाला।`,
  (s, f) =>
    `काफी टाइम से${f.useBiz ? ` ${s.biz}` : ' इधर'} आ रहा हूँ और काम हमेशा एक जैसा मस्त रहता है।`,
  (s, f) =>
    `छोटी-छोटी बातों पर ध्यान देना इनकी खास बात है... काम में पूरी सफाई दिखती है।`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ने आराम से पूरा टाइम दिया।` : 'टीम ने मेरी पसंद का पूरा ख्याल रखा।'} काम बहुत बढ़िया हुआ।`,
  (s, f) =>
    `${s.service} करवाते वक्त बिल्कुल आराम से काम हुआ। माहौल शांत और अच्छा लगा।`,
  (s, f) =>
    `${f.useArea ? `${s.area} साइड` : 'आस-पास'} अगर कोई बढ़िया और भरोसेमंद जगह ढूंढ रहे हो, तो इधर जरूर आओ।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} में` : 'इधर'} सबसे अच्छी बात ये लगी कि ये आराम से ग्राहक की बात सुनते हैं।`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} करवाके` : `अपना ${s.service} करवाके`} मुझे बहुत अच्छा लगा। काम सादगी और ईमानदारी से हुआ।`,
  (s, f) =>
    `मेरे पास टाइम कम था, फिर भी इन्होंने वक्त पर और एकदम बढ़िया काम कर दिया।`,
  (s, f) =>
    `सब पहले से तय था, कोई फालतू का एक्स्ट्रा चार्ज नहीं। काम और व्यवहार दोनों बहुत अच्छे लगे।`,
  (s, f) =>
    `साफ-सफाई देखकर मन खुश हो गया।${f.useBiz ? ` ${s.biz}` : ' इधर'} के लोग काम को दिल से करते हैं।`,
  (s, f) =>
    `जैसा सोचा था उससे भी बढ़िया काम कर दिया, क्या काम किया है भाई।`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} खुद हर काम पर ध्यान रखते हैं, बात करके बहुत अच्छा लगा।` : 'पूरी टीम अच्छे तालमेल से काम करती है, कोई कंफ्यूजन नहीं।'}`,
  (s, f) =>
    `शाम के वक्त आया था, ज्यादा शोर नहीं था और काम भी फटाफट मिल गया।`,
  (s, f) =>
    `${f.useArea ? `${s.area} में` : 'इधर'} अब तो बार बार आने का मन करता है, काम हमेशा एक नंबर मिलता है।`,
  (s, f) =>
    `आराम से बैठने की जगह और मिलनसार स्टाफ... पूरा अनुभव एकदम मस्त रहा।`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} के लिए` : ''} इन्होंने जो तरीका अपनाया वो अलग ही लेवल का लगा, कोई जल्दबाजी नहीं।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} वाले` : 'इधर के लोग'} ग्राहक की पसंद को पहले रखते हैं। नतीजा उम्मीद से अच्छा आया।`,
  (s, f) =>
    `पहली बार आया था इधर, पर काम देखकर पूरा भरोसा बन गया। टाइम और पैसे दोनों की कद्र है।`,
  (s, f) =>
    `मेरे हर सवाल का बिना चिढ़े आराम से जवाब दिया और सही जानकारी दी।`,
  (s, f) =>
    `इंतजार कम और काम पर ध्यान ज्यादा... इसी वजह से इधर का अनुभव इतना अच्छा लगा।`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ने खुद ध्यान दिया, इसलिए` : 'पूरी टीम के साथ'} मेरा ${s.service} गजब हो गया।`,
  (s, f) =>
    `किसी ने जल्दबाजी नहीं की और आखिर में पूछा भी कि सब ठीक लगा या नहीं। बहुत अच्छा लगा।`,
  (s, f) =>
    `आने में कोई दिक्कत नहीं हुई${f.useArea ? `, ${s.area} में आसानी से जगह मिल गई` : ''}। काम भी साफ-सुथरा हुआ।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} में` : 'इधर'} आकर लगा कि ग्राहक के टाइम की सही कीमत समझी जाती है।`,
  (s, f) =>
    `अच्छा माहौल और बढ़िया काम${f.useSeo ? ` — ${s.seo} के लिए जबरदस्त जगह` : ''}। दिल खुश कर दिया।`,
  (s, f) =>
    `काम के बीच में भी पूछते रहे कि सब सही लग रहा है या नहीं, आखिर में रिजल्ट एकदम झकास आया।`,
  (s, f) =>
    `सफाई और काम करने का ढंग देखकर बहुत अच्छा लगा। फिर से आऊँगा इधर।`,
  (s, f) =>
    `सच्ची सलाह और सीधा व्यवहार ही इधर की पहचान है। मेरा ${s.service} बड़े आराम से हो गया।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} के लोग` : 'इधर का स्टाफ'} काम को बोझ समझकर नहीं बल्कि अच्छे मन से करता है।`,
  (s, f) =>
    `${f.useArea ? `${s.area}` : 'इधर'} में शांत और बढ़िया सर्विस के लिए यह मेरी फिक्स जगह बन गई है।`,
  (s, f) =>
    `काम की स्पीड और सफाई दोनों सही रहीं। बिना किसी टेंशन के बढ़िया काम निपट गया।`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ने खुद संभाला` : 'स्टाफ ने खुद ध्यान दिया'} और काम जैसा चाहा था वैसा हो गया।`,
  (s, f) =>
    `सीधा, साफ और भरोसेमंद काम${f.useSeo ? ` (${s.seo})` : ''}। किसी बात की कमी नहीं लगी।`,
  (s, f) =>
    `जो बोला गया वही मिला और काम भी बहुत बढ़िया दिखा। पैसा वसूल हो गया।`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'इधर'} से बाहर निकलते वक्त सही में बहुत अच्छा लगा... सबका व्यवहार मस्त था।`,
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
    `${f.useBiz ? `${s.biz}` : 'Idhr'}${f.useArea ? ` (${s.area})` : ''} aakar ${s.service} karwaya. Kaam ekdm aaram aur safai se kia, bilkul jaldbazi nahi rhi.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ne muje ache se samjhaya aur sahi salah di.` : 'Idhr ke staff ne meri baat dhyan se suni aur ache se samjhaya.'} Sach mai bhot acha laga.`,
  (s, f) =>
    `Saaf-safai aur bartaav dono kadak lage.${f.useSeo ? ` ${s.seo} try karne aya tha aur experience sahi mai mast rha.` : ` Poora experience ekdm mast rha.`}`,
  (s, f) =>
    `Pehli baar${f.useBiz ? ` ${s.biz}` : ' yaha'} aya tha aur mahaul bhot shaant aur sahi hai. Kisi ne faltu ki jaldi nahi ki.`,
  (s, f) =>
    `${f.useArea ? `${s.area} side` : 'Idhr'} quality aur theek daam dono mile. Staff bhi kaafi milansaar aur madadgar hai.`,
  (s, f) =>
    `Yaha ka ${s.service} ekdm saleeke se mila.${f.useBiz ? ` ${s.biz} ke log` : ' Idhr ke log'} har chhoti baat ka dhyan rakhte hai.`,
  (s, f) =>
    `Andar aate hi acha laga kyunki poori jagah saaf-suthri rakhi thi.${f.useSeo ? ` ${s.seo} ke hisaab se ummeed se badhkar experience rha.` : ''}`,
  (s, f) =>
    `Zyada rukna nahi pada aur quality bhot badhiya rhi.${f.useOwner ? ` ${s.owner} ne khud dhyan diya ki sab sahi rahe.` : ''}`,
  (s, f) =>
    `Ab next time idhrich aane ka yaar. Safai dikhti hai aur sabhi ache se handle karte hai.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} mai` : 'Idhr'} bhot aaram se time bita. Sabhi ke baat karne ka dhang ekdm mast aur apnaapan wala tha.`,
  (s, f) =>
    `Gharwalon ke saath aya tha, kisi ko koi dikkat nahi hui.${f.useArea ? ` ${s.area} mai bharosemand jagah hai.` : ''}`,
  (s, f) =>
    `Jaisa socha tha bilkul waisa hi ${s.service} mila. Experience dekhkar sach mai dil khush hogya.`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} ke liye` : `${s.service} ke liye`} sahi jagah hai bhai. Saaf setup, shaant mahaul aur sab ekdm jhakaas.`,
  (s, f) =>
    `Daam ke hisaab se poora paisa vasool laga. Bina kisi jhanjhat ke kaam time par nipat gaya.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ka bartaav bhot bhari laga.` : 'Staff ka bartaav bhot bhari aur madad karne wala tha.'} Next time bhi yahin aane ka hai.`,
  (s, f) =>
    `Bheed hone ke baad bhi kisi ne ghai nahi ki aur mera ${s.service} poore dhyan se kia gaya.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'Yeh jagah'} safai par bhot dhyan deti hai. Kaam shuru karne se pehle har baat clear bata di gayi.`,
  (s, f) =>
    `Dost ke bolne par${f.useArea ? ` ${s.area} mai` : ''} yaha aya tha... sach mai majja aagaya yaar.`,
  (s, f) =>
    `Seedhi aur sachchi salah mili, koi faltu dikhawa nahi tha.${f.useSeo ? ` ${s.seo} se bhot khush hoon.` : ''}`,
  (s, f) =>
    `Baithne ki jagah ekdm saaf thi. Staff ne pyaar se baat ki aur poora kaam ache se sambhala.`,
  (s, f) =>
    `Second time${f.useBiz ? ` ${s.biz}` : ' idhr'} aya hoon aur kaam aaj bhi utna hi kadak bana hua hai.`,
  (s, f) =>
    `Ek baat hai... chhoti-chhoti baaton par dhyan dena inki sabse badi khaasiyat hai.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ne muje poora time diya.` : 'Staff ne meri suvidha ka poora khayal rakha.'} Kaam bhot aasani se hogya.`,
  (s, f) =>
    `${s.service} karwate waqt bilkul awkward nahi laga. Mahaul bhot shaant aur mast tha.`,
  (s, f) =>
    `${f.useArea ? `${s.area} mai` : 'Aas-paas'} agar koi saaf-suthri aur bharosemand jagah dhoondh rha hai toh idhr aa sakta hai.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} ki` : 'Yaha ki'} sabse badi baat yeh hai ki woh customer ki baat aaram se sunte hai.`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} se` : `Apne ${s.service} se`} ekdm khush hoon bhai. Bina dikhawe ke imaandari se kaam kia.`,
  (s, f) =>
    `Mere paas time kam tha lekin phir bhi unhone bina jhanjhat time par mast kaam kar diya.`,
  (s, f) =>
    `Har cheez pehle se clear thi, koi extra kharch nahi joda. Bartaav aur kaam dono sahi hai.`,
  (s, f) =>
    `Saaf-safai dekhkar hi mood ban gaya.${f.useBiz ? ` ${s.biz}` : ' Idhr'} ke log apne kaam mai ekdm mahir hai.`,
  (s, f) =>
    `Jaisa muje chahiye tha bilkul waisa hi kia bhai. Sach mai bohot acha laga.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} khud har kaam dekhte hai, dekhkar bharosa banta hai.` : 'Yaha sab staff ache taalmel ke saath kaam karte hai.'}`,
  (s, f) =>
    `Shaam ko aya tha, shor bilkul kam tha aur kaam bhi jaldi hogya.`,
  (s, f) =>
    `${f.useArea ? `${s.area} mai` : 'Idhr'} pehle bhi aa chuka hoon, har baar ek jaisa mast kaam milta hai.`,
  (s, f) =>
    `Aaram se baithne ki jagah, saaf setup aur bhari staff — overall acha tha yaar.`,
  (s, f) =>
    `${f.useSeo ? `${s.seo} ke liye` : ''} bhot suljha hua tareeka hai inka. Koi hadbadi nahi dikhi.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'Yeh jagah'} customer ki pasand ko aage rakhti hai. Nateeja ekdm sahi nikla.`,
  (s, f) =>
    `Pehli baar mai hi bharosa bangaya. Kaam saaf, time par aur sahi daam mai hogya.`,
  (s, f) =>
    `Muje jo doubt tha uska bina chidhe aaram se jawab diya aur poori baat samjhayi.`,
  (s, f) =>
    `Waiting kam aur kaam par dhyan zyada — isliye yaha ka scene bhot sahi lagta hai.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ki dekhrekh mai` : 'Staff ki madad se'} mera ${s.service} ekdm jhakaas rha.`,
  (s, f) =>
    `Kisi ne jaldi nahi machayi aur last mai poocha bhi ki sab theek laga ya nahi.`,
  (s, f) =>
    `Aane mai koi dikkat nahi hui${f.useArea ? `, ${s.area} mai aasani se mil gaya` : ''} aur kaam bhi kadak hua.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'Idhr'} aakar laga ki customer ke time ki keemat samjhte hai yeh log.`,
  (s, f) =>
    `Mast mahaul aur saaf kaam${f.useSeo ? ` — ${s.seo} ke liye bhari jagah` : ''}. Sach mai khush hoon.`,
  (s, f) =>
    `Kaam ke beech mai meri pasand poochi, jisse last mai result ekdm sahi aya.`,
  (s, f) =>
    `Safai aur kaam karne ka tareeka dekhkar dil khush hogya. Pakka wapas aayenge.`,
  (s, f) =>
    `Sahi salah aur saada bartaav idhr ki pehchaan hai. Mera ${s.service} bina tension poora hogya.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz} ke log` : 'Yaha ka staff'} kaam ko bojh nahi samjhte, dil se aur dhyan se karte hai.`,
  (s, f) =>
    `${f.useArea ? `${s.area} side` : 'Idhr'} shaant aur bharosemand kaam ke liye yeh jagah bhot sahi hai.`,
  (s, f) =>
    `Speed aur safai dono ekdm balanced thi. Bina thake poora kaam mast hogya.`,
  (s, f) =>
    `${f.useOwner ? `${s.owner} ne khud poora dhyan diya` : 'Sabhi logon ne khud poora dhyan diya'} aur kaam ummeed se acha hua.`,
  (s, f) =>
    `Simple, saaf aur bharosemand jagah${f.useSeo ? ` (${s.seo})` : ''}. Kisi cheez ki kami nahi lagi.`,
  (s, f) =>
    `Jo bataya wahi kia bhai, kaam ka level bhot acha tha. Time mast beeta.`,
  (s, f) =>
    `${f.useBiz ? `${s.biz}` : 'Idhr'} se nikalte waqt sach mai acha laga. Sabka nature bhot sahi hai.`,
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

function formatSeoWithPlace(seo: string, biz: string, _useBiz: boolean, seoIsPlace?: boolean): string {
  const clean = seo.trim();
  if (!clean || seoIsPlace) return clean;
  const m = clean.match(/^(.*?)\s+\b(in|at|near|around|across)\b\s+(.+)$/i);
  if (!m) return clean;
  const head = m[1].trim();
  const prep = m[2].toLowerCase();
  const loc = m[3].trim();
  if (!head || !loc) return clean;
  if (biz && biz !== 'this business' && !head.toLowerCase().includes(biz.toLowerCase())) {
    return `${head} at ${biz} ${prep} ${loc}`;
  }
  return `${head} ${prep} ${loc}`;
}

const PATTERN_BANKS: Record<QualityReviewLanguage, Record<PatternKey, TemplateBuilder[]>> = {
  en: {
    short: [
      (s, f) =>
        `${f.useBiz ? `Reallyy happy with ${s.biz}.` : 'Really happy with how it turned out.'} ${f.useProduct && s.product ? `You must try their ${s.product} if you're coming for the first time.` : `They did a neat job on my ${s.service}.`} ${f.useSeo && s.seo ? (s.seoIsPlace ? `${f.useBiz ? `${s.biz} is a solid` : 'Solid'} ${s.seo}.` : `Great spot for ${s.seo}.`) : ''}`,
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `${f.useProduct && s.product ? `Tried the ${s.product}` : svcEarly ? `My ${s.service} turned out really nice` : 'Turned out really nice'}${f.useBiz ? ` at ${s.biz}` : ''} and honestly lifted my mood. ${f.useSeo && s.seo ? (s.seoIsPlace ? `Great ${s.seo} to count on.` : `Solid spot for ${formatSeoWithPlace(s.seo, s.biz, false, s.seoIsPlace)}.`) : `${f.useArea && f.useBiz ? `Easy to reach in ${s.area}.` : 'Definitely coming back.'}`}`;
      },
      (s, f) =>
        `Pretty impressed${f.useBiz ? ` with ${s.biz}` : ''}. ${f.useProduct && s.product ? `If it's your first visit, go for ${s.product}... ` : ''}${f.useSeo && s.seo ? (s.seoIsPlace ? `Solid ${s.seo} for ${s.service}.` : `Great choice for ${s.seo}.`) : 'Will probably go back.'}`,
      (s, f) =>
        `They genuinely cared about getting it right${f.useBiz ? ` at ${s.biz}` : ''}. ${f.useProduct && s.product ? `Loved the ${s.product}` : 'Turned out just how I wanted'}${f.useSeo && s.seo ? (s.seoIsPlace ? ` — a reliable ${s.seo}.` : ` — reliable place for ${s.seo}.`) : '.'}`,
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Honestly made my day${f.useBiz ? ` stopping at ${s.biz}` : ''}. ${f.useProduct && s.product ? `The ${s.product} was superr good.` : svcEarly ? `My ${s.service} went smoothly.` : 'Everything went smoothly.'} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Happy I tried this ${s.seo}.` : `Good place for ${s.seo}.`) : ''}`;
      },
      (s, f) =>
        `${f.useBiz ? `${s.biz} nailed it today.` : 'Nailed the details today.'} ${f.useProduct && s.product ? `Do try ${s.product} if you're visiting for the first time. ` : ''}${f.useSeo && s.seo ? (s.seoIsPlace ? `Helpful ${s.seo} for ${s.service}.` : `Really happy with ${formatSeoWithPlace(s.seo, s.biz, f.useBiz, s.seoIsPlace)}.`) : 'Would visit again.'}`,
    ],
    professional: [
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `${f.useBiz ? `${s.biz} handled things warmly and properly.` : 'Everything felt welcoming and well cared for.'} ${f.useOwner ? `${s.owner} listened patiently before starting.` : `They actually listened to what I wanted${svcEarly ? ` for my ${s.service}` : ''}.`} ${f.useProduct && s.product ? `If you are visiting for the first time, definitely try ${s.product}.` : ''} ${f.useSeo && s.seo ? (s.seoIsPlace ? `A dependable ${s.seo} to keep in mind.` : `A dependable spot for ${s.seo}.`) : 'Will visit again.'}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `They walked me through things clearly before starting${svcEarly ? ` my ${s.service}` : ''}${f.useBiz ? ` at ${s.biz}` : ''}, which instantly put me at ease. ${f.useProduct && s.product ? `The ${s.product} stood out right away.` : ''} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Nice ${s.seo} around here.` : `Great place for ${s.seo}.`) : `${f.useArea && f.useBiz ? `Easy to find in ${s.area}.` : 'Worked out well.'}`}`;
      },
      (s, f) =>
        `${f.useBiz ? `${s.biz} genuinely takes pride in their work.` : 'You can tell they care about what they do here.'} ${f.useOwner ? `${s.owner} made sure we were comfortable.` : 'Staff answered all my questions without rushing.'} ${f.useProduct && s.product ? `Try ${s.product} on your first visit.` : ''} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Reliable ${s.seo} for ${s.service}.` : `Reliable place for ${s.seo}.`) : 'Happy with the result.'}`,
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `No guesswork or pushy attitude${f.useBiz ? ` at ${s.biz}` : ''}, just honest care. ${f.useProduct && s.product ? `You must try ${s.product} if you're coming for the first time.` : svcEarly ? `My ${s.service} turned out nicely.` : 'It turned out well.'} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Good ${s.seo} overall.` : `Good choice for ${s.seo}.`) : 'Would go back.'}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Such a smooth, comforting experience${f.useBiz ? ` at ${s.biz}` : ''}. ${svcEarly ? `They paid proper attention to my ${s.service}.` : 'They listened well and got it right.'} ${f.useProduct && s.product ? `Loved their ${s.product} too.` : ''} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Worth keeping in mind as a ${s.seo}.` : `Nice spot for ${s.seo}.`) : 'All good overall.'}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Genuinely happy${f.useBiz ? ` with ${s.biz}` : ''}. ${f.useOwner ? `${s.owner} made sure I got what I asked for.` : `Left feeling well looked after${svcEarly ? ` with my ${s.service}` : ''}.`} ${f.useProduct && s.product ? `Go for ${s.product} if it's your first visit.` : ''} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Nice ${s.seo} overall.` : `Solid option for ${s.seo}.`) : `${f.useArea && f.useBiz ? `Handy around ${s.area}.` : 'Turned out well.'}`}`;
      },
    ],
    detailed: [
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Walked into${f.useBiz ? ` ${s.biz}` : ' this place'} after a long day hoping things wouldn't feel rushed, and they actually paused to hear what I wanted${svcEarly ? ` for my ${s.service}` : ''} first. ${f.useProduct && s.product ? `If you are coming for the first time, you must try their ${s.product}... easily the highlight for me.` : 'Everything felt warm and unhurried from start to end.'} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Good ${s.seo} if you value thoughtful work.` : `Happy I tried ${formatSeoWithPlace(s.seo, s.biz, f.useBiz, s.seoIsPlace)}.`) : `${f.useArea && f.useBiz ? `Easy to spot in ${s.area} too.` : 'Would go back.'}`}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Reallyy loved how everything came together${f.useBiz ? ` at ${s.biz}` : ''}${svcEarly ? ` for my ${s.service}` : ''}. ${f.useOwner ? `${s.owner} listened patiently and explained the options before starting.` : 'You don’t often find folks who pause and explain things kindly first, which meant a lot.'} Didn't take too long either, and I walked out smiling. ${f.useProduct && s.product ? `Definitely try ${s.product} on your first visit.` : ''} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Great ${s.seo} to keep in mind.` : `Would go back again for ${formatSeoWithPlace(s.seo, s.biz, f.useBiz, s.seoIsPlace)}.`) : `${f.useArea && f.useBiz ? `Handy spot in ${s.area}.` : 'Happy overall.'}`}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `${svcEarly ? `My ${s.service}` : 'The whole experience'}${f.useBiz ? ` at ${s.biz}` : ''} turned out way nicer than I expected. Was slightly unsure what to go with when I stepped in, so getting honest suggestions without any sales pressure genuinely helped. ${f.useProduct && s.product ? `Tried ${s.product} and honestly... if it's your first time here, start with that.` : ''} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Nice ${s.seo} for dependable work.` : `Really happy with ${formatSeoWithPlace(s.seo, s.biz, f.useBiz, s.seoIsPlace)}.`) : 'Everything felt easygoing and thoughtful.'}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `${f.useBiz ? `${s.biz} kept ${svcEarly ? `my ${s.service}` : 'the whole visit'} easygoing and comfortable.` : `Everything felt relaxed and warm${svcEarly ? ` for my ${s.service}` : ''}.`} Nobody pushed extra stuff I didn't ask for, and they checked if I was happy before wrapping up. ${f.useProduct && s.product ? `Special shoutout to ${s.product} — worth trying right on your first visit.` : ''} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Steady ${s.seo} for regular visits.` : `Enjoyed ${formatSeoWithPlace(s.seo, s.biz, f.useBiz, s.seoIsPlace)}.`) : 'Left genuinely happy.'}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `I've been${f.useBiz ? ` to ${s.biz}` : ' here'} before${svcEarly ? ` for ${s.service}` : ''}... and that warm consistency is why I keep coming back. They hear you out, keep things super clean, and genuinely care that you leave happy. ${f.useProduct && s.product ? `If you're bringing someone new, get the ${s.product} first.` : ''} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Nice to have a reliable ${s.seo} nearby.` : `Great spot for ${formatSeoWithPlace(s.seo, s.biz, f.useBiz, s.seoIsPlace)}.`) : `${f.useArea && f.useBiz ? `Convenient around ${s.area}.` : 'Steady every time.'}`}`;
      },
      (s, f) => {
        const svcEarly = !f.useSeo || !s.seo || s.seoIsPlace;
        return `Stepped into${f.useBiz ? ` ${s.biz}` : ' this spot'} hoping for calm, genuine attention, and nobody made me feel like just another token in line. They answered my questions kindly${svcEarly ? ` about ${s.service}` : ''} and got the small details spot on. ${f.useProduct && s.product ? `And seriously, you must try their ${s.product} on your first visit.` : ''} ${f.useSeo && s.seo ? (s.seoIsPlace ? `Good ${s.seo} overall.` : `Happy with ${formatSeoWithPlace(s.seo, s.biz, f.useBiz, s.seoIsPlace)}.`) : `${f.useArea && f.useBiz ? `Nice spot in ${s.area}.` : 'Worth coming back.'}`}`;
      },
    ],
    average: [
      (s, f) =>
        `Overall a decent experience${f.useBiz ? ` at ${s.biz}` : ''}. The ${s.service} turned out fine and the staff were polite, though wait times could be slightly more streamlined.`,
      (s, f) =>
        `It was okay overall${f.useBiz ? ` at ${s.biz}` : ''}. The ${s.service} was satisfactory and billing was straightforward, even if nothing stood out as special.`,
      (s, f) =>
        `${s.service.charAt(0).toUpperCase() + s.service.slice(1)} was average${f.useBiz ? ` at ${s.biz}` : ''}. Cleanliness and basic service were fine, though coordination could be a little smoother.`,
      (s, f) =>
        `Fair visit overall${f.useBiz ? ` at ${s.biz}` : ''}. The team was courteous and things were okay, though there is mild room to improve pacing.`,
      (s, f) =>
        `Things went fine for ${s.service}${f.useBiz ? ` at ${s.biz}` : ''}. Everything was acceptable and orderly, just fairly standard compared to expectations.`,
      (s, f) =>
        `Decent enough${f.useBiz ? ` at ${s.biz}` : ''}${f.useArea ? ` around ${s.area}` : ''}. The ${s.service} result was alright, with small room to improve overall consistency.`,
    ],
    poor: [
      (s, f) =>
        `Honestly disappointed with my ${s.service}${f.useBiz ? ` at ${s.biz}` : ''}. Didn't turn out as hoped.`,
      (s, f) =>
        `Not satisfied with my ${s.service}${f.useBiz ? ` at ${s.biz}` : ''}. Felt rushed overall.`,
      (s, f) =>
        `Left frustrated after my ${s.service}${f.useBiz ? ` at ${s.biz}` : ''}. Wasn't happy with the finish.`,
      (s, f) =>
        `Below what I expected today${f.useBiz ? ` at ${s.biz}` : ''}. Hope the ${s.service} improves next time.`,
      (s, f) =>
        `Would not recommend based on today's ${s.service}${f.useBiz ? ` at ${s.biz}` : ''}.`,
      (s, f) =>
        `Disappointed overall${f.useBiz ? ` with ${s.biz}` : ''}. The ${s.service} didn't work out well today.`,
    ],
  },

  hi: {
    short: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} में` : 'इधर'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} ${f.useProduct && s.product ? `${s.product} ट्राई किया... सच में मन खुश हो गया।` : `${f.useSeo && s.seo ? s.seo : s.service} करवाकर बहुतत अच्छा लगा।`} ${f.useSeo && s.seo ? `${s.seo} के लिए एकदम सही जगह है,` : 'बढ़िया काम कर दिया वो भी'} टाइम पर।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} ` : ''}${f.useSeo && s.seo ? s.seo : s.service} के लिए एकदम मस्त जगह है। ${f.useProduct && s.product ? `पहली बार आ रहे हो तो ${s.product} जरूर लेना, ` : ''}स्टाफ का व्यवहार बहुत अपनापन वाला लगा।`,
      (s, f) =>
        `बिना किसी झंझट के ${f.useSeo && s.seo ? s.seo : s.service} आराम से हो गया...${f.useBiz ? ` ${s.biz}` : ' इधर'} की सफाई और माहौल कमाल के लगे। ${f.useProduct && s.product ? `${s.product} तो लाजवाब था।` : ''}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} में ` : ''}साफ-सफाई और टाइम दोनों का पूरा ध्यान रखा। ${f.useProduct && s.product ? `पहली बार विजिट कर रहे हैं तो ${s.product} जरूर ट्राई करें — ` : ''}${f.useSeo && s.seo ? s.seo : s.service} उम्मीद से भी बढ़िया निकला।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'इधर'}${f.useArea && f.useBiz ? ` (${s.area} के पास)` : ''} में ${f.useSeo && s.seo ? s.seo : s.service} के लिए अब तो यहीं आने का... ${f.useProduct && s.product ? `${s.product} ने दिल जीत लिया,` : ''} फिर से आऊँगा।`,
      (s, f) =>
        `थकान भरे दिन के बाद${f.useBiz ? ` ${s.biz}` : ' इधर'} आकर सही में सुकून मिला। ${f.useProduct && s.product ? `${s.product} लाजवाब था,` : ''} ${f.useSeo && s.seo ? `${s.seo} के लिए` : ''} सही दाम और दिल से किया हुआ काम।`,
    ],
    professional: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} में` : 'इधर'} ${f.useSeo && s.seo ? s.seo : s.service} बहुत आराम से और दिल लगाकर किया।${f.useOwner ? ` ${s.owner} ने खुद हर चीज अच्छे से समझाई` : ' स्टाफ ने भी पहले से सब साफ बता दिया'} जिससे मन को बड़ा सुकून मिला। ${f.useProduct && s.product ? `पहली बार आ रहे हो तो ${s.product} जरूर ट्राई करना।` : ''}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'यह जगह'}${f.useArea && f.useBiz ? ` (${s.area} साइड)` : ''} ${f.useSeo && s.seo ? s.seo : s.service} के लिए काफी भरोसेमंद लगी। आप लोगों का व्यवहार बहुत बढ़िया लगा और किसी ने फालतू कुछ बेचने की कोशिश नहीं की। ${f.useProduct && s.product ? `खासकर ${s.product} बहुत पसंद आया।` : ''}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} के ` : ''}अंदर आते ही सफाई और अपनापन देखकर दिल खुश हो गया। ${f.useSeo && s.seo ? s.seo : s.service} के लिए सही सलाह मिली और ${f.useProduct && s.product ? `${s.product} भी उम्मीद से ज्यादा बढ़िया निकला।` : 'काम टाइम पर पूरा हो गया।'}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} के लोगों` : 'इधर के स्टाफ'} ने मेरी बात ध्यान से सुनी और वैसा ही काम कर दिया। ${f.useProduct && s.product ? `पहली बार आने वालों को ${s.product} जरूर ट्राई करना चाहिए।` : ''} ${f.useSeo && s.seo ? `${s.seo} के हिसाब से` : ''} दाम भी ठीक लगे।`,
      (s, f) =>
        `बढ़िया नेचर, साफ-सुथरी जगह और सीधी बात... यही वजह है कि${f.useBiz ? ` ${s.biz} में` : ''} ${f.useSeo && s.seo ? s.seo : s.service} से मुझे बहुत अपनापन और खुशी मिली। ${f.useProduct && s.product ? `${s.product} भी कमाल का था।` : ''}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} में ` : ''}छोटी-छोटी बातों पर ध्यान और काम में सफाई साफ दिखती है। ${f.useProduct && s.product ? `${s.product} तो पहली विजिट में ही लेना बनता है।` : ''} ${f.useSeo && s.seo ? s.seo : s.service} के लिए बिना टेंशन इधर आ सकते हैं।`,
    ],
    detailed: [
      (s, f) =>
        `आज${f.useBiz ? ` ${s.biz}` : ' इधर'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} में ${f.useSeo && s.seo ? s.seo : s.service} के लिए आया था और सच में दिल खुश हो गया... सबसे अच्छी बात ये लगी कि स्टाफ ने पहले आराम से मेरी बात सुनी और सारे ऑप्शन समझाए। ${f.useProduct && s.product ? `अगर आप पहली बार आ रहे हो तो यहाँ का ${s.product} जरूर ट्राई करना, टेस्ट और क्वालिटी लाजवाब लगी। ` : ''}पूरी जगह साफ-सुथरी थी और भीड़ होने के बाद भी किसी ने हड़बड़ी नहीं की। क्या काम किया है भाईी, फिर से आऊँगा।`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} के लिए${f.useBiz ? ` ${s.biz}` : ' इधर'} आकर सच में सुकून मिला।${f.useOwner ? ` ${s.owner} ने खुद ध्यान रखा कि सब आराम से हो जाए।` : ''} ज्यादा इंतजार भी नहीं करना पड़ा, माहौल बहुत अच्छा था और जो दाम पहले बताया वही लिया गया। ${f.useProduct && s.product ? `${s.product} का अनुभव सबसे खास रहा, पहली बार आने वाले जरूर आज़माएं।` : 'काम में पूरी सफाई दिखी और पैसा वसूल रहा।'}`,
      (s, f) =>
        `मेरे दोस्त भी अब${f.useBiz ? ` ${s.biz}` : ' यहीं'} आते हैं${f.useArea && f.useBiz ? ` (${s.area})` : ''}, उन्हीं के कहने पर ${f.useSeo && s.seo ? s.seo : s.service} के लिए आया था। आते ही स्टाफ ने बहुत अच्छे से बात की, हर जगह साफ-सफाई थी और बीच में भी पूछते रहे कि सब सही लग रहा है या नहीं। ${f.useProduct && s.product ? `यहाँ का ${s.product} ट्राई करके सच में मजा आ गया... पहली विजिट पर ये जरूर लें।` : 'बिना झंझट टाइम पर काम हो गया, बहुत अच्छा लगा।'}`,
      (s, f) =>
        `शाम को अचानक मूड बना तो${f.useBiz ? ` ${s.biz}` : ' इधर'} चला आया और काम सच में गजब रहा। थोड़ी भीड़ होने पर भी स्टाफ ने बिना चिढ़े सबको बराबर टाइम दिया। ${f.useProduct && s.product ? `${s.product} ने तो पूरा मूड ही फ्रेश कर दिया।` : `मेरा ${s.service} बड़े ध्यान से किया`} और आखिर में पूछा भी कि सब ठीक लगा या नहीं। ${f.useSeo && s.seo ? `${s.seo} के लिए` : 'अब तो'} ये अपनी पक्की जगह है।`,
      (s, f) =>
        `घर में सबको${f.useBiz ? ` ${s.biz}` : ' यहाँ'} का काम पसंद है, साथ आकर ${f.useSeo && s.seo ? s.seo : s.service} लिया था। आरामदायक जगह, साफ सेटअप और मिलनसार लोगों की वजह से बहुत बढ़िया लगा। ${f.useProduct && s.product ? `पहली बार आएं तो ${s.product} जरूर ट्राई करें — ` : ''}कोई छिपा खर्च भी नहीं था, एकदम मस्तत अनुभव रहा।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} में ` : ''}काम और अपनापन देखकर पूरा भरोसा बन गया... ${f.useSeo && s.seo ? s.seo : s.service} में इन्होंने जल्दी निपटाने की बजाय सही क्वालिटी और सफाई पर ध्यान दिया। ${f.useProduct && s.product ? `${s.product} तो जरूर ट्राई करना बनता है।` : ''} अगर आपको बिना दिखावे के ईमानदार और बढ़िया काम चाहिए तो इधर जरूर आना।`,
    ],
    average: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} में` : 'इधर'} अनुभव ठीक-ठाक रहा। ${s.service} का काम तो सही कर दिया, पर थोड़ा ज्यादा इंतजार करना पड़ा।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} में ` : ''}काम ठीक था और स्टाफ का नेचर भी अच्छा लगा, बस स्पीड थोड़ी और तेज हो सकती थी।`,
      (s, f) =>
        `जगह साफ थी और${f.useBiz ? ` ${s.biz} में` : ''} ${s.service} ठीक-ठाक हो गया। बहुत कुछ खास तो नहीं लगा, पर काम निपट गया।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} पर ` : ''}रेट और काम दोनों सामान्य लगे। काउंटर पर थोड़ा बेहतर तालमेल होता तो और अच्छा लगता।`,
      (s, f) =>
        `काम के हिसाब से${f.useBiz ? ` ${s.biz}` : ' जगह'} ठीक है, पर सफाई और टाइम का थोड़ा और ध्यान रखा जा सकता है।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'इधर'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} में अनुभव मिला-जुला रहा। अगली बार थोड़ी तेज सर्विस की उम्मीद रहेगी।`,
    ],
    poor: [
      (s, f) =>
        `आज का अनुभव उतना अच्छा नहीं रहा${f.useBiz ? ` (${s.biz})` : ''}। काफी देर इंतजार करना पड़ा, सही जानकारी भी नहीं मिली और ${s.service} जल्दबाजी में निपटा दिया।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} में ` : ''}साफ-सफाई और टाइम का बिल्कुल ध्यान नहीं दिखा। एक ही बात दो बार बोलने के बाद भी किसी ने ठीक से सुना नहीं।`,
      (s, f) =>
        `जैसी उम्मीद थी वैसा काम${f.useBiz ? ` ${s.biz} में` : ''} नहीं हुआ। भीड़ कम होने के बाद भी काम बहुत धीरे था और बात करने का तरीका भी सही नहीं लगा।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} पर ` : ''}${s.service} के लिए आए थे पर पूरी व्यवस्था बिखरी हुई लगी। टाइम काफी खराब हुआ और नतीजा भी ठीक नहीं निकला।`,
      (s, f) =>
        `जो बोला गया था वैसा काम${f.useBiz ? ` ${s.biz} में` : ''} बिल्कुल नहीं दिखा। यहाँ काम करने के तरीके और ध्यान देने में सुधार की बहुत जरूरत है।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} में ` : ''}बिल और काम दोनों में काफी कंफ्यूजन था। ग्राहक की बात ध्यान से नहीं सुनी गई, जिससे मन खराब हो गया।`,
    ],
  },

  mr: {
    short: [
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'इथे'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} मध्ये ${f.useProduct && s.product ? `${s.product} ट्राय केलं आणि मूड एकदमम फ्रेश झाला.` : `${f.useSeo && s.seo ? s.seo : s.service} खूप मस्तत झालं.`} ${f.useSeo && s.seo ? `${s.seo} साठी भारी जागा आहे.` : 'काम स्वच्छ आणि वेळेत करून दिलं.'}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} हे ` : ''}${f.useSeo && s.seo ? s.seo : s.service} साठी एकदम छान आणि स्वच्छ ठिकाण आहे. ${f.useProduct && s.product ? `पहिल्यांदा येत असाल तर ${s.product} नक्की घ्या, ` : ''}स्टाफ खूप मनमिळाऊ वाटला.`,
      (s, f) =>
        `काहीही गडबड न होता ${f.useSeo && s.seo ? s.seo : s.service} आरामात पार पडलं...${f.useBiz ? ` ${s.biz}` : ' इथली'} व्यवस्था मनापासून आवडली. ${f.useProduct && s.product ? `${s.product} तर एकदम मस्त होतं.` : ''}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये ` : ''}स्वच्छता आणि वेळेचं नियोजन दोन्ही मस्त होतं. ${f.useProduct && s.product ? `पहिल्या भेटीतच ${s.product} आवर्जून ट्राय करा — ` : ''}${f.useSeo && s.seo ? s.seo : s.service} अगदी मनासारखं झालं.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'इथे'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} मध्ये ${f.useSeo && s.seo ? s.seo : s.service} साठी भारी जागा आहे... ${f.useProduct && s.product ? `${s.product} घेऊन खूप छान वाटलं,` : ''} परत नक्की येईन.`,
      (s, f) =>
        `दिवसभराच्या धावपळीनंतर${f.useBiz ? ` ${s.biz} मध्ये` : ' इथे'} येऊन खूप छान वाटलं. ${f.useProduct && s.product ? `${s.product} एकदम झकास होतं,` : ''} ${f.useSeo && s.seo ? s.seo : s.service} चा अनुभव पैसा वसूल होता.`,
    ],
    professional: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये` : 'इथे'} ${f.useSeo && s.seo ? s.seo : s.service} खूप निवांत आणि आपुलकीने करून मिळालं.${f.useOwner ? ` ${s.owner} यांनी स्वतः सगळं समजावून सांगितलं.` : ' स्टाफनेही आधीच सगळी माहिती नीट दिली.'} ${f.useProduct && s.product ? `पहिल्यांदा येत असाल तर इथला ${s.product} नक्की ट्राय करा.` : ''}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'ही जागा'}${f.useArea && f.useBiz ? ` (${s.area} भागात)` : ''} ${f.useSeo && s.seo ? s.seo : s.service} साठी खरंच विश्वासार्ह आहे. कोणाचीही घाई नाही आणि उगाच काही एक्स्ट्रा घ्यायची सक्ती नाही. ${f.useProduct && s.product ? `मला तर ${s.product} खूप आवडलं.` : ''}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये ` : ''}आत येताच स्वच्छता आणि आपुलकीचं वातावरण पाहून खूप छान वाटलं. ${f.useSeo && s.seo ? s.seo : s.service} बद्दल प्रामाणिक सल्ला मिळाला आणि ${f.useProduct && s.product ? `${s.product} तर अपेक्षेपेक्षा भारी निघालं.` : 'कामही वेळेत पूर्ण झालं.'}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} च्या टीमने` : 'इथल्या लोकांनी'} माझं म्हणणं शांतपणे ऐकून घेतलं आणि अगदी मनासारखं काम केलं. ${f.useProduct && s.product ? `पहिल्यांदा येणाऱ्यांसाठी ${s.product} उत्तम पर्याय आहे.` : ''} ${f.useSeo && s.seo ? `${s.seo} साठी` : ''} छान जागा.`,
      (s, f) =>
        `आपुलकीचं बोलणं, स्वच्छ जागा आणि स्पष्ट व्यवहार यामुळे${f.useBiz ? ` ${s.biz} मधील` : ''} ${f.useSeo && s.seo ? s.seo : s.service} चा अनुभव एकदम मस्त राहिला. ${f.useProduct && s.product ? `${s.product} नक्कीच वेगळं वाटलं.` : ''}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये ` : ''}छोट्या गोष्टींकडे लक्ष आणि वेळेची कदर लगेच जाणवते. ${f.useProduct && s.product ? `पहिल्या भेटीत ${s.product} घ्यायला विसरू नका.` : ''} ${f.useSeo && s.seo ? s.seo : s.service} साठी निवांतपणे इथे येऊ शकता.`,
    ],
    detailed: [
      (s, f) =>
        `आज${f.useBiz ? ` ${s.biz}` : ' इथे'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} मध्ये ${f.useSeo && s.seo ? s.seo : s.service} साठी आलो होतो आणि अनुभव मनाला खूप भावला... स्टाफने आधी मला नेमकं काय हवंय ते शांतपणे विचारून घेतलं आणि सगळे पर्याय नीट समजावून सांगितले. ${f.useProduct && s.product ? `पहिल्यांदा येत असाल तर इथला ${s.product} नक्की ट्राय करा, दर्जा आणि चव एकदम भारी होती. ` : ''}जागा अगदी स्वच्छ होती आणि गर्दी असूनही अजिबात घाई केली नाही. कामाचा दर्जा आणि वागणूक दोन्ही खूप आवडलं.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} साठी${f.useBiz ? ` ${s.biz}` : ' इथे'} येण्याचा अनुभव अपेक्षेपेक्षा जास्त चांगला होता.${f.useOwner ? ` ${s.owner} यांनी स्वतः सगळ्या गोष्टींकडे लक्ष दिलं.` : ''} फार वेळ थांबावं लागलं नाही, वातावरण शांत होतं आणि जे दर आधी ठरले होते अगदी तेवढेच घेतले. ${f.useProduct && s.product ? `${s.product} तर इतका आवडला की मी घरी सुद्धा सांगितलं — पहिल्यांदा आलात तर नक्की घ्या.` : 'काम एकदम मस्त झालं.'}`,
      (s, f) =>
        `मित्राने सांगितलं म्हणून${f.useBiz ? ` ${s.biz}` : ' इथे'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} ${f.useSeo && s.seo ? s.seo : s.service} साठी आलो होतो. आत येताच आपुलकीने स्वागत झालं, स्वच्छतेची पूर्ण काळजी घेतली गेली आणि कामाच्या मध्ये मला पसंतीही विचारली गेली. ${f.useProduct && s.product ? `${s.product} चा अनुभव खूपच छान आला, पहिल्या भेटीत तेच ट्राय करा.` : 'कोणतीही कटकट न होता सगळं काम वेळेत पूर्ण झालं, परत नक्की येईन.'}`,
      (s, f) =>
        `संध्याकाळी थोडी गर्दी असूनही${f.useBiz ? ` ${s.biz}` : ' इथल्या'} स्टाफने शांत राहून प्रत्येक ग्राहकाकडे नीट लक्ष दिलं. ${f.useProduct && s.product ? `त्यांचं ${s.product} मनापासून आवडलं.` : `माझं ${s.seo && f.useSeo ? s.seo : s.service} अगदी मन लावून करून दिलं`} आणि शेवटी सगळं बरोबर वाटलं का हेही विचारलं. आजकाल असा नम्र स्वभाव आणि चांगलं काम पाहून खरंच समाधान वाटतं.`,
      (s, f) =>
        `फॅमिलीसोबत${f.useBiz ? ` ${s.biz}` : ' इथे'} आलो होतो आणि घरातल्या सगळ्यांनाच ${f.useSeo && s.seo ? s.seo : s.service} चा अनुभव आवडला. बसायची नीटनेटकी सोय, स्वच्छ परिसर आणि मदत करणाऱ्या स्टाफमुळे वेळ खूप छान गेला. ${f.useProduct && s.product ? `पहिल्यांदाच येत असाल तर ${s.product} नक्की घ्या — ` : ''}पैशांचा योग्य मोबदला मिळाला.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मधला ` : ''}कामातला नीटनेटकेपणा आणि आपुलकी पाहून खूपप छान वाटलं... ${f.useSeo && s.seo ? s.seo : s.service} करताना त्यांनी वेळ देऊन चांगलं रिझल्ट दिलं. ${f.useProduct && s.product ? `${s.product} हा इथला खास अनुभव ठरला.` : ''} ज्यांना दिखाव्याशिवाय प्रामाणिक आणि व्यवस्थित काम हवंय त्यांच्यासाठी ही जागा उत्तम आहे.`,
    ],
    average: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} मधील` : 'इथला'} अनुभव एकंदरीत ठीकठाक होता. ${s.service} चं काम व्यवस्थित झालं, पण थोडं जास्त थांबावं लागलं.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये ` : ''}ठीकठाक अनुभव होता — स्टाफची वागणूक चांगली होती, फक्त कामाचा वेग थोडा अजून वाढू शकतो.`,
      (s, f) =>
        `जागा बऱ्यापैकी स्वच्छ होती आणि${f.useBiz ? ` ${s.biz} मध्ये` : ''} ${s.service} साधारण ठीक वाटलं. फार वेगळं काही नाही पण काम झालं.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} चे ` : ''}दर आणि काम दोन्ही ठीक होते. रिसेप्शनवरचं नियोजन थोडं अजून नीट होऊ शकतं.`,
      (s, f) =>
        `नेहमीच्या कामासाठी${f.useBiz ? ` ${s.biz}` : ' जागा'} ठीक आहे, पण स्वच्छता आणि वेळेच्या व्यवस्थापनात थोडी सुधारणा हवी.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'इथे'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} अनुभव सर्वसाधारण होता. पुढच्या वेळी थोडी जास्त तत्परता अपेक्षित आहे.`,
    ],
    poor: [
      (s, f) =>
        `आजचा अनुभव तितकासा चांगला नव्हता${f.useBiz ? ` (${s.biz})` : ''}. बराच वेळ थांबावं लागलं, कोणी नीट माहिती दिली नाही आणि ${s.service} घाईघाईत उरकलं गेलं.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये ` : ''}स्वच्छता आणि वेळेचं नियोजन अजिबात ठीक वाटलं नाही. एकच गोष्ट दोनदा सांगूनही कोणी लक्ष दिलं नाही.`,
      (s, f) =>
        `अपेक्षेप्रमाणे काम${f.useBiz ? ` ${s.biz} मध्ये` : ''} झालं नाही. गर्दी नसतानाही काम खूप संथ चालू होतं आणि बोलण्याची पद्धतही मदतगार नव्हती.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} ला ` : ''}${s.service} साठी आलो होतो पण सगळी व्यवस्था गोंधळलेली वाटली. बराच वेळ वाया गेला आणि निकालही समाधानकारक नव्हता.`,
      (s, f) =>
        `जे सांगितलं होतं तशी क्वालिटी${f.useBiz ? ` ${s.biz} मध्ये` : ''} अजिबात मिळाली नाही. इथल्या देखभालीत आणि कामाच्या पद्धतीत सुधारणा होणं गरजेचं आहे.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये ` : ''}बिलिंग आणि सर्व्हिस दोन्हीत खूप गोंधळ होता. ग्राहकाच्या बोलण्याकडे लक्ष न दिल्यामुळे पूर्ण मूड खराब झाला.`,
    ],
  },

  hinglish: {
    short: [
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'Idhr'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} par ${f.useProduct && s.product ? `${s.product} lia... sach mai dil khush hogya yaar.` : `${f.useSeo && s.seo ? s.seo : s.service} karwaya, bhottt acha laga.`} ${f.useSeo && s.seo ? `${s.seo} ke liye ekdm kadak jagah hai.` : 'Badiya kaam hua waqt par.'}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} ` : ''}${f.useSeo && s.seo ? s.seo : s.service} ke liye sahi jagah hai bhai. ${f.useProduct && s.product ? `Pehli baar aa rhe ho toh ${s.product} zaroor try karna... ` : ''}Sabka bartaav ekdm mast hai.`,
      (s, f) =>
        `Pehli baar aya tha${f.useBiz ? ` ${s.biz}` : ' idhr'}, mera ${f.useSeo && s.seo ? s.seo : s.service} ekdm aaram se hogya. ${f.useProduct && s.product ? `${s.product} lekar majja aagaya! ` : ''}${f.useBiz ? `${s.biz}` : 'Idhr'} ka scene bhot sahi hai.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} par ` : ''}safai aur waqt dono par dhyan dia inhone. ${f.useProduct && s.product ? `Pehli baar aao toh ${s.product} lena mat bhoolna — ` : ''}${f.useSeo && s.seo ? s.seo : s.service} se sach mai dil khush hogya.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'Idhr'}${f.useArea && f.useBiz ? ` (${s.area} side)` : ''} ${f.useSeo && s.seo ? s.seo : s.service} ke liye jhakaas jagah hai. ${f.useProduct && s.product ? `${s.product} toh ekdm kadak tha, ` : ''}agli baar bhi idhrich aane ka.`,
      (s, f) =>
        `Thakan ke baad${f.useBiz ? ` ${s.biz}` : ' idhr'} aakar mood ban gaya yaar. ${f.useProduct && s.product ? `${s.product} sach mai lajawab tha, ` : ''}${f.useSeo && s.seo ? `${s.seo} ke liye ` : ''}ekdm sahi hai.`,
    ],
    professional: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} mai` : 'Idhr'} ${f.useSeo && s.seo ? s.seo : s.service} bhot aaram aur pyar se hogya.${f.useOwner ? ` ${s.owner} ne muje ache se samjhaya.` : ' Staff ne pehle hi har baat ache se samjhaya.'} ${f.useProduct && s.product ? `Agar pehli baar aa rhe ho toh inka ${s.product} zaroor try karna.` : ''}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'Yeh jagah'}${f.useArea && f.useBiz ? ` (${s.area} mai)` : ''} ${f.useSeo && s.seo ? s.seo : s.service} ke liye ekdm bharosemand hai yaar. Kisi ne faltu cheez chipkane ki koshish nahi ki. ${f.useProduct && s.product ? `Mujhe toh ${s.product} sabse zyada pasand aya.` : 'Kaam waqt par hogya.'}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} ke ` : ''}andar aate hi saaf-safai aur apnapan dekhkar acha laga. ${f.useSeo && s.seo ? s.seo : s.service} ko lekar seedhi aur sachchi salah di aur ${f.useProduct && s.product ? `${s.product} ummeed se zyada bhari nikla.` : 'kaam bhi bhot sahi hua.'}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} ke logon` : 'Idhr ke staff'} ne meri zaroorat dhyan se suni aur jaisa maine bola bilkul waisa hi kar ke diya. ${f.useProduct && s.product ? `Pehli baar walo ke liye ${s.product} ekdm sahi pasand hai.` : ''} ${f.useSeo && s.seo ? `${s.seo} ke liye` : ''} bhot sahi hai.`,
      (s, f) =>
        `Acha bartaav, saaf jagah aur bina jhanjhat ka hisaab — isi wajah se${f.useBiz ? ` ${s.biz} mai` : ''} ${f.useSeo && s.seo ? s.seo : s.service} ka tajurba ekdm kadak rha. ${f.useProduct && s.product ? `${s.product} sach mai dil khush karne wala hai.` : ''}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} par ` : ''}chhoti-chhoti baaton par dhyan aur customer ke waqt ki keemat saaf dikhti hai. ${f.useProduct && s.product ? `Pehli baar aao toh ${s.product} lena na bhoolna.` : ''} ${f.useSeo && s.seo ? s.seo : s.service} ke liye bina soche idhr aa sakte ho.`,
    ],
    detailed: [
      (s, f) =>
        `Pehli baar${f.useBiz ? ` ${s.biz}` : ' idhr'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} aya tha ${f.useSeo && s.seo ? s.seo : s.service} ke liye aur sach mai dil khush hogya yaar. Sabse bhari baat yeh lagi ki staff ne pehle meri baat dhyan se suni aur ache se samjhaya. ${f.useProduct && s.product ? `Agar tum pehli baar aa rhe ho toh ${s.product} zaroor try karna... sach mai swaad aur kaam dono masttt hain. ` : ''}Poori jagah ekdm saaf thi aur bheed hone par bhi kisi ne bilkul ghai nahi ki. Agli baar bhi idhrich aane ka pakka hai.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} ke liye${f.useBiz ? ` ${s.biz}` : ' yaha'} aane ka faisla ekdm kadak nikla bhai.${f.useOwner ? ` ${s.owner} ne khud dhyan rakha ki muje koi dikkat na ho.` : ''} Zyada intezar bhi nahi karna pada aur mahaul bhot apnapan wala tha. ${f.useProduct && s.product ? `Inka ${s.product} itna bhari laga ki pehli baar aane walo ko wahi try karna chahiye.` : 'Jaisa bola tha bilkul waisa hi nateeja mila, sach mai bhot acha laga.'}`,
      (s, f) =>
        `Dost ke bolne par${f.useBiz ? ` ${s.biz}` : ' yaha'}${f.useArea && f.useBiz ? ` (${s.area} mai)` : ''} ${f.useSeo && s.seo ? s.seo : s.service} ke liye aya tha aur bilkul niraash nahi hua. Andar jaate hi pyaar se baat hui, sab saaf rakha tha aur beech mai meri pasand bhi poochi gayi. ${f.useProduct && s.product ? `Aur sach kahun toh ${s.product} try karke mood ekdm khush hogya... pehli baar mai zaroor lena.` : 'Bina kisi jhanjhat ke poora kaam waqt par nipat gaya, ekdm jhakaas.'}`,
      (s, f) =>
        `Shaam ko thodi bheed thi phir bhi${f.useBiz ? ` ${s.biz}` : ' idhr'} ke logon ne bina chidhe sabko barabar waqt diya. ${f.useProduct && s.product ? `${s.product} ka swaad aur kaam dono dil chu gaya.` : `Mera ${s.seo && f.useSeo ? s.seo : s.service} poore dhyan se kia gaya`} aur aakhir mai poocha bhi ki sab theek laga ya nahi. Aajkal itna acha bartaav aur imaandar kaam kam hi jagah milta hai.`,
      (s, f) =>
        `Gharwalon ke saath${f.useBiz ? ` ${s.biz}` : ' yaha'} aya tha ${f.useSeo && s.seo ? s.seo : s.service} ke liye aur sach mai sabko mahaul aur kaam dono bhot pasand aye. Baithne ki aaramdayak jagah aur bhari staff ki wajah se waqt kab nikal gaya pata hi nahi chala. ${f.useProduct && s.product ? `Pehli baar aa rhe ho toh ${s.product} pakka try karna, ekdm sahi hai.` : 'Sab ekdm saaf aur jhakaas rha.'}`,
      (s, f) =>
        `Pehli baar${f.useBiz ? ` ${s.biz}` : ' idhr'} aya tha par pehli hi baar mai poora bharosa bangaya. ${f.useSeo && s.seo ? s.seo : s.service} ke dauran unhone jaldi niptane ke bajay sahi nateeje aur safai par dhyan diya. ${f.useProduct && s.product ? `Yaha ka ${s.product} toh zaroor try karna banta hai bhai.` : ''} Agar tumhe bina dikhawe ke bhari aur seedha kaam chahiye toh yeh jagah ekdm sahi hai.`,
    ],
    average: [
      (s, f) =>
        `${f.useBiz ? `${s.biz} mai` : 'Idhr'} sab milakar acha tha par kuch khaas alag nahi laga yaar. ${s.service} ka kaam toh hogya, lekin thoda zyada intezaar karna pada.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} par ` : ''}theek-thaak scene tha bhai — staff ka bartaav sahi laga, par kaam ki raftar thodi aur tezz ho sakti thi.`,
      (s, f) =>
        `Jagah saaf thi aur${f.useBiz ? ` ${s.biz} mai` : ''} ${s.service} theek-thaak rha. Na bhot mast laga aur na hi koi badi dikkat aayi, bas chal gaya.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} par ` : ''}daam aur kaam dono theek-thaak lage. Counter par dhyan thoda aur sudhar jaye toh bhot acha hoga.`,
      (s, f) =>
        `Roz ke hisaab se${f.useBiz ? ` ${s.biz}` : ' jagah'} theek hai, par safai aur waqt par thoda aur dhyan diya jaata toh aur bhari lagta.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'Idhr'}${f.useArea && f.useBiz ? ` (${s.area} mai)` : ''} kaam mila-jula rha. Agli baar thodi aur tezzi aur behtar dhyan ki ummeed rahegi.`,
    ],
    poor: [
      (s, f) =>
        `Aaj sach mai maza nahi aya${f.useBiz ? ` ${s.biz} mai` : ''}. Bhot der tak rukna pada, kisi ne seedhe jankari nahi di aur ${s.service} jaldbazi mai nipta diya yaar.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} par ` : ''}safai aur waqt dono mai bhot kami dikhi bhai. Ek hi baat do baar bolne ke baad bhi kisi ne dhyan se nahi suna.`,
      (s, f) =>
        `Jaisa socha tha waisa${f.useBiz ? ` ${s.biz} mai` : ''} bilkul nahi nikla. Bheed kam hone ke baad bhi kaam bhot dheema chala aur staff ka mood bhi off laga.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} par ` : ''}${s.service} ke liye aya tha par poori vyavastha bikhri hui lagi. Waqt bhi kharab hua aur nateeja bhi theek nahi aya.`,
      (s, f) =>
        `Jo bataya gaya tha waisa kaam${f.useBiz ? ` ${s.biz} mai` : ''} bilkul nahi mila. Idhr ki dekhrekh aur tareeke mai bhot sudhaar chahiye.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} mai ` : ''}hisaab aur kaam dono mai uljhan thi. Grahak ki baat par dhyan nahi diya gaya, jisse poora mood kharab hogya.`,
    ],
  },
};

const SLOT_ORDER: PatternKey[] = ['professional', 'detailed', 'detailed', 'average', 'poor'];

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
        `Tried ${f.useBiz ? s.biz : 'this salon'} for ${f.useSeo && s.seo ? s.seo : s.service} and walked out genuinely loving how natural it looks. ${f.useOwner ? `${s.owner} listened patiently before picking up the scissors` : 'The stylist checked what length and look I wanted before starting'}, tools were sanitized properly, and the styling sat super neat.`,
      (s, f) =>
        `Clean chairs, fresh towels, and calm staff who don't push unnecessary packages. Got a cleanup and haircut done${f.useBiz ? ` at ${s.biz}` : ''}${f.useArea && f.useBiz ? ` around ${s.area}` : ''} — skin felt relaxed after and my hair still feels soft days later.`,
      (s, f) =>
        `Booked${f.useBiz ? ` ${s.biz}` : ' here'} for sister's bridal makeup and family hair styling. Timing was sorted, look came out natural rather than cakey, and everyone stayed comfortable till the end.`,
      (s, f) =>
        `Was lowkey nervous about trying a facial and hair treatment before an event, so having gentle hands${f.useBiz ? ` at ${s.biz}` : ''} and honest advice helped a lot. ${f.useSeo && s.seo ? `Really happy with ${s.seo}.` : 'Hygiene was taken seriously right at the wash station.'}`,
      (s, f) =>
        `Walked into${f.useBiz ? ` ${s.biz}` : ' this salon'} hoping for a fresh haircut without losing too much length. The stylist checked in the mirror midway, kept the layers light, and wrapped up right on time.`,
      (s, f) =>
        `Even on a busy weekend evening${f.useBiz ? ` at ${s.biz}` : ''}, hygiene around brushes, capes, and combs stayed proper. ${f.useOwner ? `${s.owner} checked once the blow-dry finished to see if the layers looked alright.` : 'The team checked if the layers sat well before wrapping up.'}`,
    ],
    hi: [
      (s, f) =>
        `आज${f.useBiz ? ` ${s.biz}` : ' इधर'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} में ${f.useSeo && s.seo ? s.seo : 'हेयरकट और हेयर स्टाइलिंग'} करवाया और सही में मजा आ गया। ${f.useOwner ? `${s.owner} ने पहले आराम से पूछा कि कैसा लुक चाहिए` : 'स्टाफ ने अच्छे से समझाया और पहले सुना कि मुझे कैसा लुक चाहिए'}, उसके बाद काम शुरू किया। बाल एकदम बढ़िया कर दिया, अब तो इधर ही आने का।`,
      (s, f) =>
        `घर के फंक्शन के लिए${f.useBiz ? ` ${s.biz} में` : ' यहाँ'} क्लीनअप और हाइड्रा फेशियल करवाया था। आमतौर पर फेशियल के बाद जलन होती है... पर इधर बहुत हल्के हाथ से काम किया और चेहरे पर बढ़िया ग्लो आ गया। साफ-सफाई देखकर दिल खुश हो गया।`,
      (s, f) =>
        `दीदी के ब्राइडल मेकअप और हेयर ट्रीटमेंट के लिए${f.useBiz ? ` ${s.biz}` : ' यहाँ'} आए थे। टाइम पर सब रेडी हो गया और मेकअप बिल्कुल नेचुरल लगा, जरा भी ओवर नहीं था। आप लोगों का व्यवहार बहुत अच्छा लगा।`,
      (s, f) =>
        `हेयरकट और हेयर स्पा के लिए${f.useBiz ? ` ${s.biz}` : ' इधर'}${f.useArea && f.useBiz ? ` (${s.area} साइड)` : ''} आई थी। ज्यादा इंतजार नहीं करना पड़ा, जैसा बोला था बिल्कुल वैसा ही लुक दिया और दाम भी एकदम पैसा वसूल लगा।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} में ` : ''}${f.useSeo && s.seo ? s.seo : s.service} के दौरान सबसे बढ़िया बात ये लगी कि इन्होंने फालतू कुछ एक्स्ट्रा बेचने की कोशिश नहीं की। बालों के हिसाब से हेयर बोटॉक्स या केरास्मूथ के बारे में सीधी सलाह दी, काम एकदम झकास हुआ।`,
      (s, f) =>
        `वीकेंड पर थोड़ी भीड़ थी फिर भी${f.useBiz ? ` ${s.biz} में` : ''} किसी ने जल्दबाजी नहीं की... कैंची से लेकर हेयर वॉश चेयर तक सब एकदम साफ था। फेशियल और हेयर कलर के बाद लुक देखकर सच में मन खुश हो गया।`,
    ],
    mr: [
      (s, f) =>
        `आज मी${f.useBiz ? ` ${s.biz}` : ' इथे'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} मध्ये ${f.useSeo && s.seo ? s.seo : 'हेअरकट आणि स्टायलिंग'} करून घेतलं आणि रिझल्ट खरंच खूप छान आला. ${f.useOwner ? `${s.owner} यांनी आधी शांतपणे मला कसा लुक हवाय ते विचारून घेतलं` : 'स्टाफने आधी मला नक्की काय हवंय ते नीट ऐकून घेतलं'} आणि अगदी मनासारखं करून दिलं. टॉवेल आणि बाकी सामान एकदम स्वच्छ होतं.`,
      (s, f) =>
        `लग्नाच्या कार्यक्रमासाठी${f.useBiz ? ` ${s.biz} मध्ये` : ' इथे'} फेशियल आणि क्लीनअप केलं होतं. कुठेही घाई न करता अगदी निवांत हाताने मसाज आणि क्लीनअप केलं, त्यामुळे चेहऱ्यावर छान नॅचरल ग्लो आला. पार्लरमध्ये स्वच्छता आणि शांत वातावरण खूप चांगलं ठेवलंय.`,
      (s, f) =>
        `ताईच्या ब्राइडल मेकअपसाठी${f.useBiz ? ` ${s.biz}` : ' इथे'} बुकिंग केलं होतं. ठरलेल्या वेळेवर सगळी तयारी पूर्ण झाली आणि मेकअप अजिबात हेवी किंवा खोटा वाटला नाही, एकदम नॅचरल लुक राहिला. स्टाफची बोलण्याची पद्धत आणि संयम खूप आवडला.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'इथे'}${f.useArea && f.useBiz ? ` (${s.area} भागात)` : ''} पहिल्यांदाच हेअरकट आणि हेअर स्पा करायला आले होते. मी दाखवलेल्या फोटोप्रमाणेच कटिंग केली आणि मध्यंतरी आरशात दाखवून माझं मतही विचारलं. रेट पण अगदी योग्य आहेत, परत नक्की येईन.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये ` : ''}${f.useSeo && s.seo ? s.seo : s.service} करताना इथल्या लोकांनी अजिबात उगाच महागडे पॅकेज घ्यायची सक्ती केली नाही. माझ्या केसांना जे सूट होईल तसाच प्रामाणिक सल्ला दिला. स्वच्छता आणि वागणूक दोन्ही खूप मस्त आहेत.`,
      (s, f) =>
        `संध्याकाळी थोडी गर्दी असूनही${f.useBiz ? ` ${s.biz} मध्ये` : ''} कुठेही घाईगडबड न करता काम नीट करून दिलं. चेअरपासून ते हेअर वॉश स्टेशनपर्यंत सगळीकडे स्वच्छता होती, त्यामुळे खूप छान वाटलं.`,
    ],
    hinglish: [
      (s, f) =>
        `Aaj${f.useBiz ? ` ${s.biz}` : ' idhr'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} pe haircut aur hair styling karwaya tha, sach mai nateeja ekdm kadak aaya. ${f.useOwner ? `${s.owner} ne pehle ache se samjhaya aur suna ki muje kaisa look chahiye` : 'Staff ne pehle dhyan se suna ki muje kaisa look chahiye'}, fir kaam shuru kia. Baal ekdm smooth hogye, ab agli baar idhrich aane ka.`,
      (s, f) =>
        `Ghar ke function ke liye${f.useBiz ? ` ${s.biz} mai` : ' idhr'} Hydra facial aur cleanup karwaya. Bhot halke haath se aur bina jaldbazi ke kaam kia, skin pe thodi bhi jalan nahi hui aur chehre pe masttt glow agaya. Safai dekhkar hi majja aagaya, koi faltu cheez thopne ki zidd bhi nahi ki.`,
      (s, f) =>
        `Behen ke bridal makeup look ke liye${f.useBiz ? ` ${s.biz}` : ' idhr'} aya tha. Waqt pe poori tayari hogayi aur makeup ekdm natural lag rha tha, bilkul bhari nahi laga. Sabhi staff ka bartaav bhot acha tha aur mahaul kaafi shaant rha.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'Idhr'}${f.useArea && f.useBiz ? ` (${s.area} side)` : ''} pehli baar aya tha hair wash aur cutting ke liye. Jyada intezar nahi karna pada, jaisa bola tha waisa hi kia aur daam bhi sahi hai. Ekdm paisa vasool kaam hogya yaar.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} par ` : ''}${f.useSeo && s.seo ? s.seo : s.service} karwaya aur ek baat hai... inhone bekaar ka kharch nahi karwaya. Baal aur skin ke hisaab se sach mai seedhi salah di. Kaam waqt pe aur poori saaf-safai ke saath hogya, bilkul jhakaas.`,
      (s, f) =>
        `Weekend pe bheed hone ke bawajood${f.useBiz ? ` ${s.biz} mai` : ''} kisi ne jaldbazi nahi ki. Blow-dry ke baad staff ne khud poocha ki baal sahi set hue ya nahi. Sach mai bhari kaam kia, paisa vasool tajurba rha.`,
    ],
  },

  mens_salon: {
    en: [
      (s, f) =>
        `Walked into${f.useBiz ? ` ${s.biz}` : ' this barbershop'} needing a proper cleanup before the week kicked off, and the fade plus beard trim came out super sharp. ${f.useOwner ? `${s.owner} checked the top length in the mirror before blending` : 'The barber actually listened to the length I wanted instead of rushing'}, and clippers were sanitized properly.`,
      (s, f) =>
        `Usually struggle to find a barber who doesn't cut shorter than asked, so${f.useBiz ? ` ${s.biz}` : ' their stylist'} checking midway in the mirror was a breath of fresh air. Clean edges, relaxed vibe, and sensible rates${f.useSeo && s.seo ? ` for ${s.seo}` : ''}.`,
      (s, f) =>
        `Sharp fade and neat beard line-up${f.useBiz ? ` at ${s.biz}` : ''}${f.useArea && f.useBiz ? ` around ${s.area}` : ''}. Fresh cape, tidy station, and zero unnecessary package pushing while you're in the chair.`,
      (s, f) =>
        `Stopped into${f.useBiz ? ` ${s.biz}` : ' here'} after work for ${f.useSeo && s.seo ? s.seo : s.service} and walked out feeling genuinely fresh. Calm music, steady hands on the razor edges, and hardly any wait.`,
      (s, f) =>
        `Solid men's grooming spot${f.useBiz ? ` — ${s.biz}` : ''} gets the small details right around the neckline and beard shape. ${f.useProduct && s.product ? `Tried ${s.product} too and it felt great.` : 'Everything stayed neat and unhurried even during evening hours.'}`,
      (s, f) =>
        `First time trying${f.useBiz ? ` ${s.biz}` : ' this men\'s salon'} for ${s.service} and reallyy liked the precision. Barber checked how my hair naturally parts before cutting, and the fade blended cleanly without harsh lines.`,
    ],
    hi: [
      (s, f) =>
        `हफ्ते की शुरुआत से पहले${f.useBiz ? ` ${s.biz}` : ' इधर'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} में फेड हेयरकट और दाढ़ी सेट करवाई, सच में लुक एकदम शार्प आया। ${f.useOwner ? `${s.owner} ने पहले शीशे में लंबाई पूछकर ही कैंची चलाई` : 'स्टाफ ने ध्यान से सुना कि ऊपर के बाल कितने रखने हैं और साइड फेड कैसा चाहिए'}।`,
      (s, f) =>
        `अक्सर सैलून में बोलने के बाद भी बाल ज्यादा छोटे कर देते हैं, पर${f.useBiz ? ` ${s.biz}` : ' यहाँ'} बीच में शीशे में दिखाकर पूछा कि सब सही लग रहा है या नहीं। मशीन, ट्रिमर और तौलिया एकदम साफ थे, दिल खुश हो गया।`,
      (s, f) =>
        `ऑफिस के बाद थक कर${f.useBiz ? ` ${s.biz}` : ' इधर'} ${f.useSeo && s.seo ? s.seo : s.service} के लिए गया था। शांत माहौल, बढ़िया म्यूजिक और दाढ़ी की लाइन एकदम बराबर सेट कर दी। दाम भी बिल्कुल वाजिब हैं।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} में ` : ''}जेंट्स ग्रूमिंग और हेयर वॉश करवाकर पूरा मूड फ्रेश हो गया भाईी। किसी ने फालतू महंगे पैकेज बेचने की कोशिश नहीं की और काम पूरी सफाई से किया।`,
      (s, f) =>
        `शाम की भीड़ होने के बाद भी${f.useBiz ? ` ${s.biz}` : ' यहाँ'} बार्बर ने हड़बड़ी नहीं दिखाई। गर्दन और साइड की फिनिशिंग बहुत साफ रखी — अब हेयरकट के लिए अपनी पक्की जगह मिल गई।`,
      (s, f) =>
        `पहली बार${f.useBiz ? ` ${s.biz}` : ' इधर'} ${f.useSeo && s.seo ? s.seo : 'हेयरकट और बियर्ड ट्रिम'} करवाया। बिना ज्यादा इंतजार के नंबर आ गया और कटिंग बिल्कुल वैसी ही मिली जैसी फोटो में दिखाई थी।`,
    ],
    mr: [
      (s, f) =>
        `आठवड्याच्या सुरुवातीलाच${f.useBiz ? ` ${s.biz}` : ' इथे'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} मध्ये फेड हेअरकट आणि दाढी सेट करून घेतली आणि लुक एकदम शार्प आला. ${f.useOwner ? `${s.owner} यांनी आधी केसांची लांबी विचारूनच कटिंग सुरू केली` : 'बार्बरने मला नेमका कसा कट हवाय ते शांतपणे ऐकून घेतलं'} आणि ट्रिमर एकदम स्वच्छ होता.`,
      (s, f) =>
        `बऱ्याच ठिकाणी सांगितल्यापेक्षा केस जास्त बारीक कापतात, पण${f.useBiz ? ` ${s.biz}` : ' इथे'} मधेच आरशात दाखवून विचारलं की कट बरोबर वाटतोय का. ही गोष्ट मनाला खूप भावली.`,
      (s, f) =>
        `ऑफिसनंतर${f.useBiz ? ` ${s.biz} मध्ये` : ' इथे'} ${f.useSeo && s.seo ? s.seo : s.service} साठी गेलो होतो. शांत वातावरण, स्वच्छ टॉवेल आणि दाढीची लाइन एकदम नीटनेटकी करून दिली. दर सुद्धा अगदी योग्य आहेत.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये ` : ''}हेअरकट आणि ग्रूमिंग करून मूड एकदमम फ्रेश झाला. उगाच कोणते महागडे पॅकेज घ्यायची सक्ती केली नाही आणि काम वेळेत पूर्ण झालं.`,
      (s, f) =>
        `संध्याकाळी गर्दी असूनही${f.useBiz ? ` ${s.biz}` : ' इथल्या'} स्टाफने घाई न करता साईड फेड आणि फिनिशिंगवर बारीक लक्ष दिलं. मेन्स हेअरकटसाठी खरंच भरवशाची जागा.`,
      (s, f) =>
        `पहिल्यांदाच${f.useBiz ? ` ${s.biz}` : ' इथे'} ${f.useSeo && s.seo ? s.seo : 'हेअरकट आणि दाढी ट्रिम'} करून घेतली. दाखवलेल्या फोटोप्रमाणेच स्टाईल सेट करून दिली, परत नक्की येईन.`,
    ],
    hinglish: [
      (s, f) =>
        `Aaj${f.useBiz ? ` ${s.biz}` : ' idhr'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} par ${f.useSeo && s.seo ? s.seo : 'fade haircut aur beard trim'} karwaya, sach mai look ekdm kadak aaya. ${f.useOwner ? `${s.owner} ne pehle poocha ki baal kitne chhote rakhne hain` : 'Barber ne pehle dhyan se suna ki side fade aur upar baal kaise chahiye'}, fir aaram se kaam kia. Agli baar bhi idhrich aane ka.`,
      (s, f) =>
        `Hafte ki shuruaat se pehle${f.useBiz ? ` ${s.biz}` : ' idhr'} baal aur daadhi set karwane aya tha. Aksar log cutting jyada chhoti kar dete hain, par yaha barber ne beech mai sheeshe mai dikhakar poocha ki sab sahi lag rha hai ya nahi. Machine aur kainchi ekdm saaf thi, majja aagaya.`,
      (s, f) =>
        `Kaam ke baad thak kar${f.useBiz ? ` ${s.biz}` : ' idhr'} gaya tha ${s.service} ke liye. Mahaul ekdm shaant tha, jyada intezar nahi karna pada aur daadhi ki line ekdm barabar banayi. Daam bhi sahi hai yaar, poora paisa vasool rha.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} mai ` : ''}${f.useSeo && s.seo ? s.seo : 'mens grooming aur cutting'} karwa ke mood ekdm masttt hogya. Kisi ne faltu mehenga kaam chipkane ki zidd nahi ki aur safai ka poora dhyan rakha.`,
      (s, f) =>
        `Shaam ko bheed hone par bhi${f.useBiz ? ` ${s.biz} ke` : ' idhr ke'} barber ne jaldbazi nahi dikhayi. Side fade aur gardan ki finishing bhot bariki se ki, ab har baar idhrich aane ka pakka hai.`,
      (s, f) =>
        `Pehli baar${f.useBiz ? ` ${s.biz}` : ' idhr'} aya tha haircut aur beard setting ke liye. Jaisa photo dikhaya tha bilkul waisa hi look set kar ke diya, sabka bartaav bhi ekdm jhakaas rha.`,
    ],
  },

  sports_shop: {
    en: [
      (s, f) =>
        `Picked up${f.useProduct && s.product ? ` ${s.product}` : ' sports shoes and gear'}${f.useBiz ? ` from ${s.biz}` : ''}${f.useArea && f.useBiz ? ` in ${s.area}` : ''}. Original branded stock, proper size availability, and the staff helped check the fit properly without rushing.`,
      (s, f) =>
        `Visited${f.useBiz ? ` ${s.biz}` : ' this sports shop'} looking for comfortable footwear and jerseys. Good variety across brands and sizes, honest guidance on what suits your playing style, and straightforward billing.`,
      (s, f) =>
        `Really happy with my shopping visit${f.useBiz ? ` at ${s.biz}` : ''}. ${f.useProduct && s.product ? `${s.product} felt authentic and comfortable right away.` : 'Everything felt genuine and well-stocked.'} ${f.useSeo && s.seo ? `A reliable spot for ${s.seo}` : 'Fair prices and helpful counter team'}.`,
      (s, f) =>
        `Zero pushy selling${f.useBiz ? ` at ${s.biz}` : ''}${f.useOwner ? ` — ${s.owner} helped compare options patiently` : ' — staff patiently showed multiple sizes and models'}. Walked out with exactly the gear I needed.`,
    ],
    hi: [
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'यहाँ'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} से ${f.useProduct && s.product ? s.product : 'स्पोर्ट्स शूज़ और सामान'} लिया। बिल्कुल ओरिजिनल ब्रांडेड स्टॉक है और स्टाफ ने बिना जल्दबाजी के सही साइज चुनने में मदद की।`,
      (s, f) =>
        `अच्छे स्पोर्ट्स शूज़ और जर्सी ढूँढते हुए${f.useBiz ? ` ${s.biz}` : ' इस शॉप'} पर आया था। वैरायटी बहुत अच्छी है, रेट बिल्कुल सही हैं और बिलिंग भी एकदम साफ रही।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} पर ` : ''}${f.useSeo && s.seo ? s.seo : s.service} का कलेक्शन बहुत बढ़िया लगा। क्वालिटी पर भरोसा बनता है और हर साइज आसानी से मिल गया।`,
      (s, f) =>
        `कोई फालतू महंगी चीज़ थोपने की कोशिश नहीं की।${f.useOwner ? ` ${s.owner} ने खुद सही फिटिंग और ऑप्शन बताए।` : ' स्टाफ ने बड़े धैर्य से अलग-अलग मॉडल दिखाए।'} आगे से स्पोर्ट्स सामान के लिए यहीं आना है।`,
    ],
    mr: [
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'इथे'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} मधून ${f.useProduct && s.product ? s.product : 'स्पोर्ट्स शूज आणि साहित्य'} घेतलं. ओरिजिनल ब्रँडेड स्टॉक आहे आणि स्टाफने घाई न करता योग्य साईज निवडायला मदत केली.`,
      (s, f) =>
        `चांगले स्पोर्ट्स शूज आणि जर्सीसाठी${f.useBiz ? ` ${s.biz}` : ' या दुकानात'} गेलो होतो. भरपूर व्हरायटी आहे, दर योग्य आहेत आणि बिलिंग सुद्धा एकदम स्पष्ट होतं.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये ` : ''}${f.useSeo && s.seo ? s.seo : s.service} चा दर्जा खूप छान वाटला. सर्व साईज आणि मॉडेल्स सहज उपलब्ध होते.`,
      (s, f) =>
        `उगाच महागडे प्रॉडक्ट घेण्याचा आग्रह नाही केला.${f.useOwner ? ` ${s.owner} यांनी स्वतः योग्य फिटिंग आणि पर्याय दाखवले.` : ' स्टाफने संयमाने वेगवेगळे मॉडेल्स दाखवले.'} पुन्हा खरेदीसाठी नक्की येईन.`,
    ],
    hinglish: [
      (s, f) =>
        `${f.useBiz ? `${s.biz}` : 'Idhr'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} se ${f.useProduct && s.product ? s.product : 'sports shoes aur saman'} liya. Ekdm original branded stock hai aur staff ne sahi size check karne mein bhot madad ki.`,
      (s, f) =>
        `Sports shoes aur jersey lene gaya tha${f.useBiz ? ` ${s.biz}` : ' is shop'} par. Variety mast hai, daam bhi sahi lagaya aur billing mein koi jhanjhat nahi rha.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} pe ` : ''}${f.useSeo && s.seo ? s.seo : s.service} ka collection bhot badhiya laga. Fitting aur comfort dono ekdm sahi nikle.`,
      (s, f) =>
        `Koi zabardasti mehenga saman chipkane ki koshish nahi ki.${f.useOwner ? ` ${s.owner} ne khud ache options bataye.` : ' Staff ne aaram se sab sizes dikhaye.'} Agli baar bhi yahin aane ka.`,
    ],
  },

  clothing: {
    en: [
      (s, f) =>
        `Walked into${f.useBiz ? ` ${s.biz}` : ' this store'} hunting for just one outfit and honestly ended up loving almost everything they pulled out in my size. Breathable fabric, sharp fitting, and patient staff who never hover or push expensive pieces.`,
      (s, f) =>
        `Had a family occasion coming up and was struggling to find the right look until the team${f.useBiz ? ` at ${s.biz}` : ''} helped match the colour and cut in minutes. ${f.useProduct && s.product ? `The ${s.product} fit spot on right out of the trial room.` : 'Trial rooms were clean and billing was completely straightforward.'}`,
      (s, f) =>
        `Reallyy liked the fresh collection and fabric comfort${f.useBiz ? ` at ${s.biz}` : ''}${f.useArea && f.useBiz ? ` in ${s.area}` : ''}. ${f.useProduct && s.product ? `Picked up ${s.product} — ` : ''}stitching feels durable on the skin and pricing makes sense for the finish${f.useSeo && s.seo ? ` (${s.seo})` : ''}.`,
      (s, f) =>
        `Zero sales pressure${f.useBiz ? ` at ${s.biz}` : ''}, which made browsing so much easier. ${f.useOwner ? `${s.owner} patiently showed sizes without rushing us` : 'Staff pulled out multiple sizes and colours with a smile'} and got minor alterations sorted neatly on time.`,
      (s, f) =>
        `Stopped into${f.useBiz ? ` ${s.biz}` : ' here'} for casual shopping and walked out genuinely happy with the variety. Good range across sizes, neat display racks, and ${f.useSeo && s.seo ? `a dependable spot for ${s.seo}` : 'honest guidance on what actually suits you'}.`,
      (s, f) =>
        `First time shopping${f.useBiz ? ` at ${s.biz}` : ' here'} for ${f.useProduct && s.product ? s.product : s.service} and the fit worked right away. Colors look rich in natural light, fabric feels soft rather than stiff, and checkout took two minutes.`,
    ],
    hi: [
      (s, f) =>
        `सिर्फ एक ड्रेस देखने के सोच से${f.useBiz ? ` ${s.biz}` : ' यहाँ'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} गया था और कलेक्शन इतना बढ़िया निकला कि तुरंत पसंद आ गया। कपड़ा पहनने में बहुत आरामदायक है और फिटिंग एकदम परफेक्ट आई।`,
      (s, f) =>
        `घर के फंक्शन के लिए अच्छे कपड़े ढूँढ रहा था और${f.useBiz ? ` ${s.biz}` : ' यहाँ'} की टीम ने बिना किसी जल्दबाजी के सही साइज और कलर दिखाए। ${f.useProduct && s.product ? `${s.product} की सिलाई और कपड़ा दोनों कमाल के लगे।` : 'ट्रायल रूम साफ था और किसी ने महंगे कपड़े थोपने की कोशिश नहीं की।'}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} में ` : ''}${f.useSeo && s.seo ? s.seo : s.service} की वैरायटी और नए डिजाइन देखकर सच में दिल खुश हो गया... दाम भी कपड़े के हिसाब से बिल्कुल वाजिब हैं और स्टाफ का व्यवहार बहुतत अपनापन वाला है।`,
      (s, f) =>
        `कपड़ों की शॉपिंग करते वक्त जब कोई बार-बार दबाव न डाले तो मजा आता है, और${f.useBiz ? ` ${s.biz}` : ' इधर'} बिल्कुल वैसा ही सुकून मिला।${f.useOwner ? ` ${s.owner} ने खुद सही फिटिंग चुनने में मदद की।` : ' छोटी ऑल्टरेशन भी टाइम पर साफ करके दे दी।'}`,
      (s, f) =>
        `पहली बार${f.useBiz ? ` ${s.biz}` : ' इस दुकान'} से ${f.useProduct && s.product ? s.product : s.service} लिया। रंग और फैब्रिक दोनों बहुत फ्रेश लगे और बिलिंग में भी कोई झंझट नहीं रहा — अब कपड़ों के लिए यहीं आना है।`,
      (s, f) =>
        `हर साइज में अच्छे ऑप्शन और साफ-सुथरा डिस्प्ले${f.useBiz ? ` ${s.biz} की` : ' यहाँ की'} खासियत है। परिवार के साथ आराम से शॉपिंग हो गई और सबको अपनी पसंद की फिटिंग मिल गई।`,
    ],
    mr: [
      (s, f) =>
        `फक्त एक ड्रेस बघायचा म्हणून${f.useBiz ? ` ${s.biz}` : ' इथे'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} मध्ये गेलो होतो आणि इथलं कलेक्शन इतकं आवडलं की लगेच खरेदी झाली. कापड अंगावर खूप सुटसुटीत वाटतं आणि फिटिंग एकदम अचूक बसली.`,
      (s, f) =>
        `घरच्या कार्यक्रमासाठी कपडे शोधत होतो आणि${f.useBiz ? ` ${s.biz}` : ' इथल्या'} स्टाफने अजिबात घाई न करता योग्य साईज आणि रंग दाखवले. ${f.useProduct && s.product ? `${s.product} ची शिलाई आणि फिनिशिंग खूप मस्त आहे.` : 'ट्रायल रूम स्वच्छ होती आणि उगाच महागडे कपडे घेण्याचा आग्रह केला नाही.'}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये ` : ''}${f.useSeo && s.seo ? s.seo : s.service} चे नवीन डिझाइन्स आणि कापडाचा दर्जा पाहून खूपप छान वाटलं... दर सुद्धा अगदी योग्य आहेत आणि स्टाफ मनमिळाऊ आहे.`,
      (s, f) =>
        `शॉपिंग करताना कोणाचं दडपण नसलं की निवांत निवडता येतं, आणि${f.useBiz ? ` ${s.biz}` : ' इथे'} तोच चांगला अनुभव आला.${f.useOwner ? ` ${s.owner} यांनी स्वतः योग्य फिटिंग निवडायला मदत केली.` : ' थोडी ऑल्टरेशन होती ती पण वेळेत नीट करून दिली.'}`,
      (s, f) =>
        `पहिल्यांदाच${f.useBiz ? ` ${s.biz}` : ' या दुकानातून'} ${f.useProduct && s.product ? s.product : s.service} घेतलं. रंग आणि कापड दोन्ही उत्तम निघाले, परत खरेदीसाठी नक्की इथेच येईन.`,
      (s, f) =>
        `प्रत्येक साईजमध्ये भरपूर पर्याय आणि नीटनेटकी मांडणी${f.useBiz ? ` ${s.biz} मध्ये` : ' इथे'} पाहायला मिळते. फॅमिलीसोबत निवांत शॉपिंग झाली आणि सगळ्यांना मनासारखे कपडे मिळाले.`,
    ],
    hinglish: [
      (s, f) =>
        `Sirf ek kapda dekhne ke hisaab se${f.useBiz ? ` ${s.biz}` : ' is dukaan'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} mai gaya tha, par inke naye design dekhkar dil khush hogya yaar. Kapda pehenne mai bhot halka hai aur fitting ekdm kadak aayi.`,
      (s, f) =>
        `Ghar ke function ke liye kapde dhoondh rha tha toh${f.useBiz ? ` ${s.biz}` : ' idhr'} ke staff ne bina kisi jaldbazi ke sahi size aur rang dikhaye. ${f.useProduct && s.product ? `${s.product} ki silai aur kapda dono bhari lage.` : 'Trial ki jagah saaf thi aur kisi ne mehengi cheez chipkane ki zidd nahi ki.'}`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} par ` : ''}${f.useSeo && s.seo ? s.seo : s.service} ke naye design aur kapde ki majbooti dekhkar majja aagaya... daam bhi sahi hai aur sabka bartaav ekdm masttt rha.`,
      (s, f) =>
        `Kapde lete waqt jab koi sar par khada hokar zidd na kare toh shopping aaram se hoti hai, aur${f.useBiz ? ` ${s.biz}` : ' idhr'} bilkul wahi sukoon mila.${f.useOwner ? ` ${s.owner} ne khud sahi fitting chunne mai madad ki.` : ' Chhoti silai setting bhi waqt par saaf kar ke de di.'}`,
      (s, f) =>
        `Pehli baar${f.useBiz ? ` ${s.biz}` : ' idhr'} se ${f.useProduct && s.product ? s.product : s.service} lia. Rang aur kapda dono bhot bhari nikle aur hisaab mai bhi koi jhanjhat nahi rha — agli baar bhi idhrich aane ka.`,
      (s, f) =>
        `Har size mai bhari choice aur saaf-suthri dukaan${f.useBiz ? ` ${s.biz} ki` : ' idhr ki'} pehchan hai. Gharwalon ke saath aaram se kapde mil gaye aur poora paisa vasool rha.`,
    ],
  },

  bakery: {
    en: [
      (s, f) =>
        `Ordered a custom chocolate truffle cake${f.useBiz ? ` from ${s.biz}` : ''} for my dad's birthday, and it arrived right on time. The sponge was super soft, sweetness was balanced rather than overly sugary, and the packing kept the icing intact.`,
      (s, f) =>
        `Picked up an anniversary photo cake${f.useBiz ? ` from ${s.biz}` : ''}${f.useArea && f.useBiz ? ` around ${s.area}` : ''} last minute and the finish looked sharp. Everyone at home liked how fresh the cream and filling tasted, and the sturdy box made carrying it home easy.`,
      (s, f) =>
        `Picked up fresh pastries, brownies, and garlic loaves${f.useBiz ? ` at ${s.biz}` : ''}. Everything smelled warm out of the kitchen, neat hygienic counter display, and ${f.useOwner ? `${s.owner} helped pack the boxes carefully so nothing smudged.` : 'staff packed everything carefully so nothing moved around.'}`,
      (s, f) =>
        `Ordered a two-tier theme cake${f.useBiz ? ` from ${s.biz}` : ''} for my daughter's birthday party. The cartoon design matched the reference pic closely, delivery reached 15 minutes ahead of cake cutting, and kids polished off almost every slice.`,
      (s, f) =>
        `Whenever we need eggless pastries or tea-time muffins${f.useBiz ? ` from ${s.biz}` : ''}${f.useSeo && s.seo ? ` (${s.seo})` : ''}, they deliver steady quality. Fresh cream, neat lettering on the cake, and sensible rates.`,
      (s, f) =>
        `Really neat presentation and clean packaging${f.useBiz ? ` from ${s.biz}` : ''}. The butterscotch cake stayed light without leaving heavy oiliness on the palate — solid spot for celebrations.`,
    ],
    hi: [
      (s, f) =>
        `पापा के बर्थडे के लिए${f.useBiz ? ` ${s.biz}` : ' यहाँ'} से चॉकलेट ट्रफल केक ऑर्डर किया था और टेस्ट सच में लाजवाब था। स्पंज एकदम ताज़ा और नरम था, मीठा भी ज़्यादा नहीं लगा। पैकिंग इतनी मजबूत थी कि घर लाते समय क्रीम बिल्कुल खराब नहीं हुई और डिलीवरी भी टाइम पर मिल गई।`,
      (s, f) =>
        `मम्मी-पापा की एनिवर्सरी के लिए${f.useBiz ? ` ${s.biz} से` : ''} कस्टमाइज्ड केक बनवाया था। जैसा डिज़ाइन फोन पर दिखाया था बिल्कुल वैसा ही बनाकर दिया। ऊपर की फिनिशिंग बहुत साफ थी और घर में सबको फ्लेवर पसंद आया। काउंटर भी एकदम साफ-सुथरा था और स्टाफ ने बॉक्स संभालकर पैक किया।`,
      (s, f) =>
        `बेटे के बर्थडे पर${f.useBiz ? ` ${s.biz}` : ' यहाँ'} से थीम केक और कुछ पेस्ट्रीज़ मँगवाई थीं${f.useArea && f.useBiz ? ` (${s.area})` : ''}। केक कटने के समय से पहले ही फ्रेश डिलीवरी हो गई और बच्चों को टेस्ट इतना पसंद आया कि एक टुकड़ा भी नहीं बचा। दाम के हिसाब से क्वालिटी बहुत अच्छी लगी।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} से ` : 'यहाँ से '}एगलेस पाइनएप्पल केक और ब्राउनी ली थी। अक्सर बेकरी में केक पुराना मिलता है पर यहाँ का स्पंज बिल्कुल फ्रेश और हल्का था। ${f.useOwner ? `${s.owner} ने खुद ध्यान रखकर केक अच्छे से पैक करवाया।` : 'स्टाफ ने नाम भी बहुत साफ लिखा और बॉक्स को अच्छे से पैक किया।'}`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} के लिए काफी बार${f.useBiz ? ` ${s.biz}` : ' यहाँ'} से ऑर्डर किया है। ताज़ी बेकिंग की खुशबू बाहर से ही आती है, क्रीम हल्की और स्वादिष्ट होती है और छोटे-बड़े हर सेलिब्रेशन के लिए बढ़िया ऑप्शन है।`,
      (s, f) =>
        `अचानक शाम को केक की ज़रूरत पड़ी थी और${f.useBiz ? ` ${s.biz} में` : ''} इन्होंने आधे घंटे में फ्रेश केक तैयार करके दे दिया। पैकिंग बहुत अच्छी थी, नाइफ और कैंडल सब साथ में रखा था, और टेस्ट भी घर में सबको बहुत भाया।`,
    ],
    mr: [
      (s, f) =>
        `बाबांच्या वाढदिवसासाठी${f.useBiz ? ` ${s.biz}` : ' इथून'} चॉकलेट ट्रफल केक ऑर्डर केला होता आणि चव खरंच खूप मस्त होती. केकचा स्पंज एकदम ताजा आणि मऊ होता, गोडवाही अगदी बेताचा होता. पॅकिंग इतकी व्यवस्थित होती की घरी आणताना डिझाइन अजिबात हलली नाही आणि डिलिव्हरीही वेळेत मिळाली.`,
      (s, f) =>
        `अॅनिव्हर्सरीसाठी${f.useBiz ? ` ${s.biz} मधून` : ''} कस्टमाइज्ड केक बनवून घेतला होता. आम्ही दाखवलेल्या फोटोप्रमाणेच डिझाइन आणि रंग अगदी तंतोतंत बनवून दिले. केकवरचं नाव सुबक लिहिलं होतं आणि घरच्या सगळ्यांनाच फ्लेवर खूप आवडला.`,
      (s, f) =>
        `मुलाच्या बर्थडे पार्टीसाठी${f.useBiz ? ` ${s.biz}` : ' इथून'} थीम केक आणि पेस्ट्रीज घेतल्या होत्या${f.useArea && f.useBiz ? ` (${s.area})` : ''}. ठरलेल्या वेळेच्या आधीच फ्रेश केक मिळाला, पॅकिंग एकदम सेफ होती आणि लहान मुलांना चव इतकी आवडली की सगळा केक लगेच संपला.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मधला ` : 'इथला '}एगलेस रसमलाई केक आणि ब्राउनी ट्राय केली होती. क्रीम अजिबात जड किंवा तेलकट नव्हती, एकदम ताजी आणि हलकी होती. ${f.useOwner ? `${s.owner} यांनी स्वतः बॉक्स नीट पॅक करून दिला.` : 'काउंटरवर स्वच्छता खूप छान ठेवली आहे आणि स्टाफही आपुलकीने बोलतो.'}`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} साठी घरगुती कार्यक्रमांना आम्ही नेहमी${f.useBiz ? ` ${s.biz}` : ' इथूनच'} केक घेतो. प्रत्येक वेळी ताजी चव, स्वच्छ पॅकिंग आणि वेळेवर ऑर्डर मिळते, हेच इथलं वैशिष्ट्य आहे.`,
      (s, f) =>
        `ऐनवेळी संध्याकाळी सरप्राइज बर्थडेसाठी केक हवा होता आणि${f.useBiz ? ` ${s.biz} मध्ये` : ''} यांनी पटकन ताजा केक तयार करून दिला. मेणबत्ती, सुरी आणि मजबूत बॉक्स सगळं नीट दिलं होतं, खूप छान वाटलं.`,
    ],
    hinglish: [
      (s, f) =>
        `Papa ke birthday ke liye${f.useBiz ? ` ${s.biz}` : ' idhr'} se chocolate truffle cake mangwaya tha aur swaad sach mai kadakkk tha. Sponge ekdm taaza aur naram tha, meetha bhi jyada nahi laga. Packing itni majboot thi ki ghar laate waqt icing bilkul nahi bigdi aur order bhi waqt pe mil gya.`,
      (s, f) =>
        `Mummy-papa ki anniversary ke liye${f.useBiz ? ` ${s.biz} se` : ''} custom cake banwaya tha. Jaisa design phone pe dikhaya tha bilkul waisa hi bana ke diya. Upar naam bhi saaf likha tha aur ghar mai sabko flavour bhot acha laga. Counter ekdm saaf-suthra tha aur staff ne box sambhal ke pack kia.`,
      (s, f) =>
        `Beti ki birthday party pe${f.useBiz ? ` ${s.biz}` : ' idhr'}${f.useArea && f.useBiz ? ` (${s.area} mai)` : ''} se cartoon wala cake aur pastries li thi. Cake katne se pehle hi taaza order mil gya aur bachchon ko swaad itna pasand aya ki ek piece bhi nahi bacha. Daam ke hisaab se ekdm paisa vasool rha.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} ki ` : 'Idhr ki '}eggless pastry aur brownie khayi thi. Aksar cake purana lagta hai par idhr ka sponge ekdm halka aur taaza tha, cream bhi bhari nahi lagi. ${f.useOwner ? `${s.owner} ne khud dhyan dekar box pack karwaya.` : 'Staff ne bhot pyar se baat ki aur sahi salah di, majja aagaya.'}`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} ke liye kai baar${f.useBiz ? ` ${s.biz}` : ' idhrich'} se cake mangwaya hai. Taaze cake ki mehek bahar se hi aati hai, packing ekdm safe milti hai aur har celebration ke liye sahi hai bhai.`,
      (s, f) =>
        `Achanak shaam ko surprise ke liye cake chahiye tha aur${f.useBiz ? ` ${s.biz} par` : ''} inhone adhe ghante mai taaza cake ready kar diya. Box ke saath knife aur candle bhi diya, aur swaad bhi ghar mai sabko jhakaas laga.`,
    ],
  },

  cafe: {
    en: [
      (s, f) =>
        `Stepped into${f.useBiz ? ` ${s.biz}` : ' this cafe'}${f.useArea && f.useBiz ? ` around ${s.area}` : ''} thinking we'd just grab one cold coffee and grilled sandwich, and ended up staying two hours. Cozy seating, steady Wi-Fi, and the brew had proper roasted flavour without too much sugar.`,
      (s, f) =>
        `Chill vibe${f.useBiz ? ` at ${s.biz}` : ''} with soft music where you can actually talk to friends without shouting. Cappuccino came out hot with nice foam, snacks were served crisp, and ${f.useOwner ? `${s.owner} made sure the table stayed comfortable.` : 'staff kept the table tidy without hovering.'}`,
      (s, f) =>
        `Cool hangout spot${f.useBiz ? ` — ${s.biz}` : ''} for evening coffee${f.useSeo && s.seo ? ` (${s.seo})` : ''}. Good natural light, power sockets near seats, reliable Wi-Fi, and quick service at the counter even when the evening crowd walked in.`,
      (s, f) =>
        `Tried their hazelnut latte and cheese toast${f.useBiz ? ` at ${s.biz}` : ''} after work. Both came out fresh, portions were satisfying, and the relaxed ambience made it easy to unwind for a bit.`,
      (s, f) =>
        `Really liked the calm aesthetic and clean seating${f.useBiz ? ` at ${s.biz}` : ''}. Coffee tasted balanced, food didn't feel greasy, and pricing felt pocket-friendly for hanging out regularly.`,
      (s, f) =>
        `Brought my laptop${f.useBiz ? ` to ${s.biz}` : ''} to catch up on emails and the quiet corner table plus stable Wi-Fi worked smoothly. Staff were polite about refilling water and never rushed anyone to vacate.`,
    ],
    hi: [
      (s, f) =>
        `दोस्तों के साथ शाम को${f.useBiz ? ` ${s.biz}` : ' यहाँ'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} में कोल्ड कॉफी और सैंडविच लेने आया था और माहौल इतना मस्त लगा कि दो घंटे आराम से बैठ गए। सीटिंग काफी आरामदायक है, वाईफाई भी बिना रुके चलता है और कॉफी का टेस्ट बिल्कुल बैलेंस था।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} की ` : 'यहाँ की '}सबसे अच्छी बात इसकी चिल वाइब और हल्का म्यूजिक है, जहाँ बैठकर आराम से बात हो सकती है। कैपुचीनो गरम और बढ़िया फोम के साथ आई, फ्राइज़ और पास्ता भी क्रिस्पी थे। स्टाफ का व्यवहार बहुत अच्छा लगा और किसी ने उठने की जल्दी नहीं दिखाई।`,
      (s, f) =>
        `ऑफिस का थोड़ा काम निपटाने लैपटॉप लेकर${f.useBiz ? ` ${s.biz}` : ' यहाँ'} आया था। कोने वाली टेबल पर चार्जिंग सॉकेट और तेज़ वाईफाई दोनों मिल गए। ${f.useOwner ? `${s.owner} ने खुद पूछा कि कॉफी ठीक बनी है या नहीं।` : 'काउंटर पर स्टाफ बहुत जल्दी और प्यार से ऑर्डर दे देता है।'} वाइब एकदम शांत और साफ है।`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} के लिए${f.useBiz ? ` ${s.biz}` : ' ये कैफे'} बहुत सही लगा। मैंने हेज़लनट कॉफी और गार्लिक ब्रेड ट्राई की — दोनों फ्रेश थीं और ज़्यादा मीठी या ऑयली नहीं लगीं। दोस्तों के साथ हैंगआउट करने के लिए बढ़िया जगह है।`,
      (s, f) =>
        `छोटी सी पर बहुत साफ और सुंदर जगह है${f.useBiz ? ` (${s.biz})` : ''}। सीटिंग अरेंजमेंट आरामदायक है और कॉलेज या ऑफिस के बाद रिलैक्स होने के लिए बढ़िया माहौल मिलता है। दाम भी जेब के हिसाब से बिल्कुल सही हैं।`,
      (s, f) =>
        `वीकेंड पर थोड़ी भीड़ थी फिर भी${f.useBiz ? ` ${s.biz} में` : ''} ऑर्डर समय पर आ गया। कोल्ड ब्रू की खुशबू और स्वाद दोनों असली कॉफी जैसे थे, न कि सिर्फ शक्कर वाला दूध। दोबारा पक्का आऊंगा।`,
    ],
    mr: [
      (s, f) =>
        `मित्रांसोबत संध्याकाळी${f.useBiz ? ` ${s.biz}` : ' इथे'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} मध्ये कोल्ड कॉफी आणि सँडविच घ्यायला आलो होतो आणि इथली वाइब इतकी छान वाटली की दोन तास मस्त गप्पा मारत बसलो. बसायची सोय आरामदायी आहे, वायफायही फास्ट चालतो आणि कॉफीची चव एकदम कडक होती.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मधलं ` : 'इथलं '}शांत वातावरण आणि हलकं म्युझिक खूप आवडलं, मित्रांसोबत निवांत बोलता येतं. गरमागरम कॅपुचिनो आणि पास्ता दोन्ही वेळेत आणि फ्रेश मिळाले. स्टाफ खूप मनमिळाऊ आहे आणि कितीही वेळ बसलं तरी अजिबात घाई करत नाही.`,
      (s, f) =>
        `लॅपटॉपवर थोडं ऑफिसचं काम करण्यासाठी${f.useBiz ? ` ${s.biz} मध्ये` : ' इथे'} आलो होतो. बसायच्या बाजूलाच चार्जिंग पॉईंट आणि उत्तम वायफाय मिळाला. ${f.useOwner ? `${s.owner} यांनी स्वतः कॉफी कशी झाली ते विचारलं.` : 'काउंटरवरचे लोक खूप समजूतदार आणि तत्पर आहेत.'} शांत कामासाठी एकदम मस्त जागा.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} साठी${f.useBiz ? ` ${s.biz}` : ' हा कॅफे'} खूप भारी वाटला. आम्ही हेझलनट कॉफी आणि गार्लिक ब्रेड घेतली होती — अजिबात तेलकट नव्हतं आणि चव एकदम ताजी होती. पॉकेट-फ्रेंडली दर आणि स्वच्छ जागा.`,
      (s, f) =>
        `सुंदर इंटिरियर, स्वच्छ टेबलं आणि निवांत सीटिंग यामुळे${f.useBiz ? ` ${s.biz}` : ' इथे'} यायला नेहमी आवडतं. कॉलेज किंवा ऑफिसनंतर फ्रेश व्हायला हवं असेल तर नक्की येऊन बघा.`,
      (s, f) =>
        `वीकेंडला थोडी गर्दी असूनही${f.useBiz ? ` ${s.biz} मध्ये` : ''} ऑर्डर फार वेळ न लावता मिळाली. कॉफीचा सुगंध आणि चव अगदी ओरिजिनल होती. पुन्हा नक्की येईन.`,
    ],
    hinglish: [
      (s, f) =>
        `Doston ke saath shaam ko${f.useBiz ? ` ${s.biz}` : ' idhr'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} pe cold coffee aur sandwich lene gaya tha aur vibe itni masttt lagi ki do ghante aaram se nikal gaye. Seating kaafi aaramdayak hai, wifi bina ruke chalta hai aur coffee ka swaad ekdm kadak tha.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} ki ` : 'Idhr ki '}sabse achi baat yahan ka shaant mahaul aur halka music hai jahan baithkar aaram se baat ho sakti hai. Cappuccino garam aur bhari foam ke saath aayi, fries bhi ekdm taaza lage. Staff ka bartaav bhot acha rha aur kisi ne uthne ki jaldi nahi ki.`,
      (s, f) =>
        `Laptop pe thoda kaam niptane${f.useBiz ? ` ${s.biz}` : ' idhr'} aya tha. Corner table pe charging plug aur bina ruke chalne wala wifi dono mil gya. ${f.useOwner ? `${s.owner} ne khud poocha ki coffee sahi bani hai ya nahi.` : 'Counter pe staff jaldi sunte hain aur muskura kar order dete hain.'} Chill karne aur kaam karne dono ke liye sahi jagah hai.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} ke liye${f.useBiz ? ` ${s.biz}` : ' yeh jagah'} bhot pasand aayi. Hazelnut coffee aur garlic bread lia tha, bilkul taaza laga aur jyada meetha ya bhari nahi tha. Doston ke saath baithne ke liye jhakaas vibe aur daam bhi sahi hai.`,
      (s, f) =>
        `Chhoti si par ekdm saaf-suthri aur pyari jagah hai${f.useBiz ? ` (${s.biz})` : ''}. Baithne ka hisaab kaafi sahi rakha hai aur shaam ko thakan utaarne ke liye mahaul ekdm shaant milta hai. Ab agli baar idhrich aane ka.`,
      (s, f) =>
        `Weekend pe thodi bheed hone ke bawajood${f.useBiz ? ` ${s.biz} mai` : ''} order waqt pe agaya. Coffee ki mehek aur swaad dono asli lage, sirf meetha doodh nahi tha. Sach mai majja aagaya, dobara pakka aunga.`,
    ],
  },

  fast_food: {
    en: [
      (s, f) =>
        `Walked up starving after work${f.useBiz ? ` to ${s.biz}` : ''}${f.useArea && f.useBiz ? ` around ${s.area}` : ''} and honestly their ${s.product || s.service} hit the spot. Served piping hot right off the grill, filling was superr generous, and that first bite genuinely fixed my mood... ${f.useSeo && s.seo ? `Solid pick for ${s.seo}.` : 'Worth every bite.'}`,
      (s, f) =>
        `Saw a small evening crowd${f.useBiz ? ` at ${s.biz}` : ''} and decided to try ${f.useSeo && s.seo ? s.seo : s.service} — totally understood why people queue up. ${f.useProduct && s.product ? `The ${s.product} came out juicy, well-spiced, and not overly greasy at all.` : 'Everything tasted fresh and crisp rather than reheated.'} Packing stayed neat on the way home too.`,
      (s, f) =>
        `Honestly my new comfort bite spot${f.useBiz ? ` — ${s.biz}` : ''}${f.useArea && f.useBiz ? ` in ${s.area}` : ''}. Even during evening rush, the prep counter stayed clean and rolls moved fast. ${s.product ? `Go straight for the ${s.product} first.` : ''} ${f.useSeo && s.seo ? `Easy go-to for ${s.seo}.` : ''}`,
      (s, f) =>
        `Stopped in with friends for quick bites${f.useBiz ? ` at ${s.biz}` : ''} and ended up ordering seconds of ${s.product || s.service}. Nice smoky grill flavour, crisp wrap, and garlic mayo felt balanced without drowning the taste. ${f.useSeo && s.seo ? `Reallyy happy with the ${s.seo} here.` : 'Will be back soon.'}`,
      (s, f) =>
        `Clean prep counter${f.useBiz ? ` at ${s.biz}` : ''}, warm folks behind the grill, and zero waiting drama. ${f.useProduct && s.product ? `Tried their ${s.product} fresh off the skewer...` : `Enjoyed the ${s.service} thoroughly.`} ${f.useSeo && s.seo ? `Great find for ${s.seo}.` : 'Lifted my mood right away.'}`,
      (s, f) =>
        `Late evening hunger pangs brought me${f.useBiz ? ` to ${s.biz}` : ' here'} and they didn't disappoint one bit. Freshly prepared ${s.product || s.service}, hygienic counter you can actually see, and quick polite billing. ${f.useSeo && s.seo ? `Solid spot for ${s.seo}.` : 'Coming back again.'}`,
    ],
    hi: [
      (s, f) =>
        `शाम को तेज भूख लगने पर${f.useBiz ? ` ${s.biz}` : ' यहाँ'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} से ${s.product || s.service} ट्राई किया और सच में मजा आ गया... बिल्कुल गरमा-गरम ग्रिल से उतार कर ताज़ा बना दिया। स्वाद और फिलिंग दोनों लाजवाब हैं। ${f.useSeo && s.seo ? `${s.seo} के लिए एकदम सही जगह है।` : ''}`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} का मन कर रहा था और${f.useBiz ? ` ${s.biz}` : ' यहाँ'} आकर दिल खुश हो गया। ${f.useProduct && s.product ? `पहली बार आ रहे हैं तो ${s.product} जरूर लें — ` : ''}फिलिंग भरपूर थी और बिल्कुल भी ज़्यादा ऑयली नहीं लगा। पैकिंग भी इतनी साफ थी कि घर तक गरम रहा।`,
      (s, f) =>
        `शाम के टाइम थोड़ी भीड़ थी फिर भी${f.useBiz ? ` ${s.biz} के` : ''} काउंटर पर सफाई और स्पीड दोनों बहुत बढ़िया दिखी। ${s.product ? `${s.product} इतना स्वादिष्ट था कि एक ही बार में पूरा खत्म कर दिया।` : `${s.service} का स्वाद एकदम कमाल का था।`} ${f.useSeo && s.seo ? `${s.seo} के लिए अब यही अपनी पक्की जगह है।` : ''}`,
      (s, f) =>
        `दोस्तों के साथ${f.useBiz ? ` ${s.biz}` : ' इधर'} कुछ खाने आया था और ${s.product || s.service} खाकर पूरा मूड फ्रेश हो गया भाईी। ${f.useOwner ? `${s.owner} खुद सबका ध्यान रखते हैं।` : 'स्टाफ बहुत मिलनसार है और जल्दी ऑर्डर दे देता है।'} पहली बार आओ तो यही ऑर्डर करना।`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} का ` : ''}काउंटर एकदम साफ-सुथरा था और सामने ही फ्रेश ग्रिल करके दे रहे थे। ${f.useProduct && s.product ? `पहली बार में ${s.product} जरूर ट्राई करें...` : ''} सॉस और मसालों का बैलेंस बहुत अच्छा था। ${f.useSeo && s.seo ? `${s.seo} के लिए जरूर आएं।` : 'दोबारा पक्का आऊँगा।'}`,
      (s, f) =>
        `ऑफिस से लौटते वक्त काफी थक गया था, पर${f.useBiz ? ` ${s.biz}` : ' यहाँ'} का गरमा-गरम ${s.product || s.service} खाकर सारा दिन बन गया। दाम के हिसाब से क्वांटिटी बहुत अच्छी है और स्वाद एकदम मस्त है।`,
    ],
    mr: [
      (s, f) =>
        `संध्याकाळी भूक लागली म्हणून${f.useBiz ? ` ${s.biz}` : ' इथे'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} मध्ये ${s.product || s.service} घेतलं आणि पहिला घास घेताच खूप छान वाटलं... अगदी गरमागरम आणि ताजं बनवून दिलं. क्वांटिटी आणि चव एकदम मस्तत आहे.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} खाण्याची इच्छा होती आणि${f.useBiz ? ` ${s.biz} मध्ये` : ' इथे'} येऊन मन अगदी तृप्त झालं. ${f.useProduct && s.product ? `पहिल्या भेटीत ${s.product} घ्यायला अजिबात विसरू नका — ` : ''}मसाले आणि गार्लिक मेयो अगदी परफेक्ट होते, अजिबात तेलकट नव्हतं. पार्सल पॅकिंगही मजबूत होतं.`,
      (s, f) =>
        `संध्याकाळची गर्दी असूनही${f.useBiz ? ` ${s.biz} च्या` : ''} काउंटरवर स्वच्छता आणि ऑर्डरचा वेग दोन्ही खूप भारी होतं. ${s.product ? `${s.product} इतकं आवडलं की मित्रांनाही पुन्हा घेऊन येणार आहे.` : `${s.service} ची चव मनापासून आवडली.`} ${f.useSeo && s.seo ? `${s.seo} साठी नक्की भेट द्या.` : ''}`,
      (s, f) =>
        `मित्रांसोबत${f.useBiz ? ` ${s.biz}` : ' इथे'} स्नॅक्ससाठी आलो होतो आणि ${s.product || s.service} ने तर पूर्ण मूड फ्रेश केला. ${f.useOwner ? `${s.owner} स्वतः ग्राहकांची काळजी घेतात.` : 'स्टाफ खूप हसमुख आणि तत्पर आहे.'} पहिल्यांदा येत असाल तर आवर्जून ट्राय करा.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} मध्ये ` : ''}समोरच स्वच्छतेत ताजं बनवून देतात हे पाहून खूप छान वाटलं. ${f.useProduct && s.product ? `${s.product} आणि सॉसेसचं कॉम्बिनेशन एकदम झकास होतं... ` : ''}${f.useSeo && s.seo ? `${s.seo} साठी ही जागा` : 'दर आणि चव दोन्ही'} पैसा वसूल आहे.`,
      (s, f) =>
        `कामावरून थकून येताना${f.useBiz ? ` ${s.biz} मधला` : ' इथला'} गरमागरम ${s.product || s.service} खाल्ला आणि एकदम छान वाटलं. भरपूर फिलिंग, ताजी चव आणि मनमिळाऊ सर्व्हिस — परत नक्की येईन.`,
    ],
    hinglish: [
      (s, f) =>
        `Shaam ko bhook lagi thi toh${f.useBiz ? ` ${s.biz}` : ' idhr'}${f.useArea && f.useBiz ? ` (${s.area})` : ''} se ${s.product || s.service} try kia aur sach mai dil khush hogya yaar... ekdm garam aur taaza banakar diya. Agar pehli baar aa rhe ho toh ${s.product || s.service} zaroor try karna, swaad aur hisaab dono kadakkk hain.`,
      (s, f) =>
        `${f.useSeo && s.seo ? s.seo : s.service} khane ka mann tha aur${f.useBiz ? ` ${s.biz}` : ' yaha'} aakar mood ekdm masttt hogya bhai. ${f.useProduct && s.product ? `Pehli baar aao toh ${s.product} pakka try karna... ` : ''}filling bharpoor thi aur bilkul tel wala nahi laga. Packing bhi itni sahi thi ki ghar tak garam rha.`,
      (s, f) =>
        `Shaam ko bheed hone ke baad bhi${f.useBiz ? ` ${s.biz} ke` : ''} counter par safai aur kaam ki raftar dono bhot sahi thi. ${s.product ? `${s.product} itna bhari laga ki agli baar doston ko bhi yahin laane wala hoon.` : `${s.service} ka swaad ekdm jhakaas tha.`} ${f.useSeo && s.seo ? `${s.seo} ke liye ekdm bhari jagah hai.` : ''}`,
      (s, f) =>
        `Doston ke saath${f.useBiz ? ` ${s.biz}` : ' idhr'} halka khane aya tha aur ${s.product || s.service} khakar majja aagaya. ${f.useOwner ? `${s.owner} khud sab par dhyan dete hain.` : 'Counter par sab log bhot pyaar se baat karte hain.'} Pehli baar aane walo ke liye yeh pakka sahi choice hai.`,
      (s, f) =>
        `${f.useBiz ? `${s.biz} par ` : ''}saamne hi saaf-suthre counter par taaza banakar diya, dekhkar hi bharosa bangaya. ${f.useProduct && s.product ? `Meri maano toh pehli baar mai ${s.product} zaroor lena... ` : ''}${f.useSeo && s.seo ? `${s.seo} ke liye` : 'Swaad aur daam dono mai'} poora paisa vasool rha.`,
      (s, f) =>
        `Kaam ke baad thak kar${f.useBiz ? ` ${s.biz}` : ' idhr'} aya tha, par inka garam ${s.product || s.service} khakar saari thakan utar gayi yaar. Taaza swaad aur mast mahaul — agli baar bhi idhrich aane ka.`,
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

function normalizeHinglishSeoKeyword(raw: string): string {
  const base = stripSectorPhaseTokens(sanitizePhraseNoSuperlatives(raw)).replace(/\s+/g, ' ').trim();
  if (!base) return '';
  return base
    .replace(/\s+\bin\s+([A-Za-z][A-Za-z0-9\s-]{1,})$/i, ' $1 mai')
    .replace(/\s+\bnear\s+([A-Za-z][A-Za-z0-9\s-]{1,})$/i, ' $1 ke paas')
    .replace(/\s+\baround\s+([A-Za-z][A-Za-z0-9\s-]{1,})$/i, ' $1 side')
    .replace(/\band\b/gi, 'aur')
    .replace(/\bfor\b/gi, 'ke liye')
    .replace(/\bwith\b/gi, 'ke saath')
    .replace(/\bthe\b/gi, '')
    .replace(/\bsalon\b/gi, 'studio')
    .replace(/\brestaurant\b/gi, 'outlet')
    .replace(/\bhotel\b/gi, 'stay')
    .replace(/\bplace\b/gi, 'jagah')
    .replace(/\bfresh\b/gi, 'taaza')
    .replace(/\btasty\b/gi, 'swaadisht')
    .replace(/\bclean\b/gi, 'saaf')
    .replace(/\bgood\b/gi, 'acha')
    .replace(/\bnice\b/gi, 'bhari')
    .replace(/\bservice\b/gi, 'kaam')
    .replace(/\bservices\b/gi, 'kaam')
    .replace(/\bquality\b/gi, 'gunvatta')
    .replace(/\bprice\b/gi, 'daam')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeSeoKeywordForLanguage(
  raw: string,
  language: QualityReviewLanguage,
  areaPool: string[],
  servicePool: string[],
  distinguishingArea?: string,
): string {
  if (language === 'en') {
    return normalizeEnglishSeoKeyword(raw, areaPool, servicePool, distinguishingArea);
  }
  if (language === 'hinglish') {
    return normalizeHinglishSeoKeyword(raw);
  }
  return stripSectorPhaseTokens(sanitizePhraseNoSuperlatives(raw));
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

function pickPreferredNeighborhood(
  areaPool: string[],
  distinguishingArea: string,
  city: string | undefined,
  step: number,
): { areaChoice: string; hasSpecificNeighborhood: boolean } {
  const cleanCity = stripSectorPhaseTokens(city || '').toLowerCase();
  const specificNeighborhoods = cleanCity
    ? areaPool.filter((a) => a.toLowerCase() !== cleanCity)
    : areaPool;
  if (specificNeighborhoods.length > 0) {
    return {
      areaChoice: specificNeighborhoods[step % specificNeighborhoods.length],
      hasSpecificNeighborhood: true,
    };
  }
  return {
    areaChoice: distinguishingArea || (areaPool.length > 0 ? areaPool[0] : ''),
    hasSpecificNeighborhood: false,
  };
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

  const productPool = (Array.isArray(input.productsOffered) ? input.productsOffered : [])
    .map((p) => p.trim())
    .filter(Boolean);

  const seoPool = (Array.isArray(input.seoKeywords) ? input.seoKeywords : [])
    .map((k) =>
      normalizeSeoKeywordForLanguage(k, input.language, areaPool, servicePool, distinguishingArea),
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
    const rawProd =
      productPool.length > 0
        ? productPool[(seed + i) % productPool.length]
        : '';
    const prod = rawProd
      ? input.language === 'en'
        ? formatEnglishPhraseLower(rawProd)
        : rawProd
      : '';
    const seo = seoPool.length > 0 ? seoPool[(seed + i) % seoPool.length] : '';
    const { areaChoice, hasSpecificNeighborhood } = pickPreferredNeighborhood(
      areaPool,
      distinguishingArea,
      input.city,
      seed + i,
    );

    // Mention owner/staff name in at most 1 draft and only occasionally (never forced in every draft)
    const allowOwnerThisCard =
      Boolean(cleanOwner) && ownerMentionsUsed < 1 && i === 1 && seed % 2 === 0;
    if (allowOwnerThisCard) ownerMentionsUsed += 1;

    const slotKey = SLOT_ORDER[i];
    let builder: TemplateBuilder;
    let allowSeoThisCard = false;

    if (slotKey) {
      const slotList = patternBank[slotKey];
      const slotIdx = (seed - 1 + (i === 2 ? 4 : i)) % slotList.length;
      builder = slotList[slotIdx];
      // Enforce clean SEO keywords on Balanced, Very Good Detailed, and Good Detailed slots when configured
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
      /\b(?:salon|parlour|parlor|spa|clinic|hospital|hotel|residency|resort|restaurant|cafe|bistro|bakery|dhaba|kitchen|eatery|shop|store|mart|emporium|showroom|center|centre|studio|gym|academy|institute|school|garage|workshop|dealership|agency|consultancy|stay|spot|corner)$/i.test(
        seoHeadBeforeLocation,
      );

    // Avoid stuffing a second area token when the SEO keyword already carries a location phrase
    const seoAlreadyHasPlace =
      allowSeoThisCard &&
      Boolean(seo) &&
      (/\bin\b|\bat\b|\bnear\b|\baround\b/i.test(seo) ||
        areaPool.some((a) => seo.toLowerCase().includes(a.toLowerCase())) ||
        seo.trim().split(/\s+/).length >= 3);

    // Shop Name > City Name: only include area sparingly (max 1 card, and never bare city unless specific neighborhood exists)
    const allowAreaThisCard =
      !seoAlreadyHasPlace &&
      Boolean(areaChoice) &&
      hasSpecificNeighborhood &&
      areaMentionsUsed < 1 &&
      (i === 0 || i === 2);
    if (allowAreaThisCard) areaMentionsUsed += 1;

    // Give strong preference to the shop name on drafted reviews (always on cards 1..4, and whenever area is used)
    const allowBizThisCard = allowAreaThisCard || (i < 4 ? true : (i + seed) % 2 === 0);
    const allowProductThisCard =
      Boolean(prod) &&
      (!allowSeoThisCard || prod.toLowerCase() !== seo.toLowerCase());

    const rawRendered = builder(
      {
        biz: cleanBiz,
        service: svc,
        product: prod || svc,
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
        useProduct: allowProductThisCard,
      },
    )
      .replace(/\s+/g, ' ')
      .replace(/\s+([.,!?])/g, '$1')
      .trim();

    const rendered = enforceShopNameOverCity(rawRendered, {
      businessName: cleanBiz,
      city: input.city,
      locality: distinguishingArea,
      language: input.language,
    });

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
  const productPool = (Array.isArray(input.productsOffered) ? input.productsOffered : [])
    .map((p) => p.trim())
    .filter(Boolean);
  const seoPool = (Array.isArray(input.seoKeywords) ? input.seoKeywords : [])
    .map((k) =>
      normalizeSeoKeywordForLanguage(k, input.language, areaPool, servicePool, distinguishingArea),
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
    const rawProd =
      productPool.length > 0
        ? productPool[(seed + i) % productPool.length]
        : '';
    const { areaChoice, hasSpecificNeighborhood } = pickPreferredNeighborhood(
      areaPool,
      distinguishingArea,
      input.city,
      seed + i,
    );
    const useArea =
      hasSpecificNeighborhood && Boolean(areaChoice) && i === 1 && !(seoPool.length > 0);
    const useBiz = useArea || (i + seed) % 5 !== 4;
    const rawRendered = builder(
      {
        biz: cleanBiz,
        service: input.language === 'en' ? formatEnglishPhraseLower(rawSvc) : rawSvc,
        product: rawProd
          ? input.language === 'en'
            ? formatEnglishPhraseLower(rawProd)
            : rawProd
          : input.language === 'en'
            ? formatEnglishPhraseLower(rawSvc)
            : rawSvc,
        area: areaChoice,
        owner: cleanOwner,
        seo: seoPool.length > 0 ? seoPool[(seed + i) % seoPool.length] : '',
      },
      {
        useBiz,
        useArea,
        useOwner: false,
        useSeo: seoPool.length > 0 && i % 2 === 0,
        useProduct: Boolean(rawProd),
      },
    )
      .replace(/\s+/g, ' ')
      .replace(/\s+([.,!?])/g, '$1')
      .trim();
    const rendered = enforceShopNameOverCity(rawRendered, {
      businessName: cleanBiz,
      city: input.city,
      locality: distinguishingArea,
      language: input.language,
    });
    if (rendered && !exemplars.includes(rendered)) {
      exemplars.push(rendered);
    }
  }
  return exemplars;
}

/**
 * Builds a large, deduplicated contextual review pool (~75-95 unique reviews per language)
 * combining business referenceReviews, domain-specific templates (Salon/Men's Salon/Clothing/Bakery/Cafe/Fast Food),
 * all PATTERN_BANKS rounds (with signature products + SEO + human emotion), and all 55+ language-bank templates.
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
    ...(Array.isArray(input.productsOffered) ? input.productsOffered : []),
    ...(Array.isArray(input.servicesOffered) ? input.servicesOffered : []),
  ]
    .map((s) => s.trim())
    .filter(Boolean);
  const productPool = (Array.isArray(input.productsOffered) ? input.productsOffered : [])
    .map((p) => p.trim())
    .filter(Boolean);
  const seoPool = (Array.isArray(input.seoKeywords) ? input.seoKeywords : [])
    .map((k) =>
      normalizeSeoKeywordForLanguage(k, input.language, areaPool, servicePool, distinguishingArea),
    )
    .filter((k) => k.length >= 3 && k.toLowerCase() !== cleanBiz.toLowerCase());

  const seen = new Set<string>();
  const pool: string[] = [];
  const pushUnique = (rawText: string) => {
    const cleaned = enforceShopNameOverCity(
      stripSectorPhaseTokens(sanitizePhraseNoSuperlatives(rawText))
        .replace(/\s+/g, ' ')
        .replace(/\s+([.,!?])/g, '$1')
        .trim(),
      {
        businessName: cleanBiz,
        city: input.city,
        locality: distinguishingArea,
        language: input.language,
      },
    );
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

  // 2. Priority-domain specialized reviews rendered with products + SEO + shop-name priority
  const baseSeed = Math.max(1, Math.round(input.seed ?? 1));
  const domainPassCount = productPool.length > 1 ? domainBank.length * 2 : domainBank.length;
  for (let dIdx = 0; dIdx < domainPassCount; dIdx += 1) {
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
    const rawProd =
      productPool.length > 0
        ? productPool[(dIdx + baseSeed) % productPool.length]
        : '';
    const prod = rawProd
      ? input.language === 'en'
        ? formatEnglishPhraseLower(rawProd)
        : rawProd
      : '';
    const seo = seoPool.length > 0 ? seoPool[(dIdx + baseSeed) % seoPool.length] : '';
    const { areaChoice, hasSpecificNeighborhood } = pickPreferredNeighborhood(
      areaPool,
      distinguishingArea,
      input.city,
      dIdx + baseSeed,
    );
    const seoAlreadyHasPlace =
      Boolean(seo) &&
      (/\bin\b|\bat\b|\bnear\b|\baround\b/i.test(seo) ||
        areaPool.some((a) => seo.toLowerCase().includes(a.toLowerCase())) ||
        seo.trim().split(/\s+/).length >= 3);
    const seoIsPlace =
      input.language === 'en' &&
      Boolean(seo) &&
      /\b(?:salon|parlour|parlor|spa|clinic|hospital|hotel|residency|resort|restaurant|cafe|bistro|bakery|dhaba|kitchen|eatery|shop|store|mart|emporium|showroom|center|centre|studio|gym|academy|institute|school|garage|workshop|dealership|agency|consultancy|stay|spot|corner)$/i.test(
        seo.replace(/\s+\b(?:in|at|near|around|across)\b\s+.+$/i, '').trim(),
      );
    const useArea =
      !seoAlreadyHasPlace && hasSpecificNeighborhood && Boolean(areaChoice) && dIdx % 6 === 0;
    const useBiz = useArea || dIdx % 6 !== 5;
    const rendered = domainBank[(dIdx + baseSeed - 1) % domainBank.length](
      {
        biz: cleanBiz,
        service: svc,
        product: prod || svc,
        area: areaChoice,
        owner: cleanOwner,
        seo,
        seoIsPlace,
      },
      {
        useBiz,
        useArea,
        useOwner: Boolean(cleanOwner) && dIdx % 6 === 0,
        useSeo: Boolean(seo) && dIdx % 4 !== 3,
        useProduct: Boolean(prod),
      },
    );
    pushUnique(rendered);
  }

  // 3. All 5 slot tiers from PATTERN_BANKS across seeds 1..6 (Balanced, 2x Detailed, Average Professional, Poor Short)
  for (let roundOffset = 0; roundOffset < 6; roundOffset += 1) {
    const roundDrafts = selectContextualReadyDrafts({
      ...input,
      count: 5,
      seed: baseSeed + roundOffset,
    });
    for (const txt of roundDrafts) {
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
    const rawProd =
      productPool.length > 0
        ? productPool[(i + baseSeed) % productPool.length]
        : '';
    const prod = rawProd
      ? input.language === 'en'
        ? formatEnglishPhraseLower(rawProd)
        : rawProd
      : '';
    const seo = seoPool.length > 0 ? seoPool[(i + baseSeed) % seoPool.length] : '';
    const { areaChoice, hasSpecificNeighborhood } = pickPreferredNeighborhood(
      areaPool,
      distinguishingArea,
      input.city,
      i + baseSeed,
    );
    const seoAlreadyHasPlace =
      Boolean(seo) &&
      (/\bin\b|\bat\b|\bnear\b|\baround\b/i.test(seo) ||
        areaPool.some((a) => seo.toLowerCase().includes(a.toLowerCase())) ||
        seo.trim().split(/\s+/).length >= 3);
    const useArea =
      !seoAlreadyHasPlace && hasSpecificNeighborhood && Boolean(areaChoice) && i % 8 === 0;
    const useBiz = useArea || (i + baseSeed) % 6 !== 5;
    const rendered = bank[idx](
      {
        biz: cleanBiz,
        service: svc,
        product: prod || svc,
        area: areaChoice,
        owner: cleanOwner,
        seo,
      },
      {
        useBiz,
        useArea,
        useOwner: Boolean(cleanOwner) && i % 9 === 1,
        useSeo: Boolean(seo) && i % 5 !== 4,
        useProduct: Boolean(prod),
      },
    );
    pushUnique(rendered);
  }

  return pool;
}

export type ReviewQualityTier = 'excellent' | 'very_good' | 'good' | 'average' | 'poor';
export type BucketedReviewPools = Record<ReviewQualityTier, string[]>;

/**
 * Builds 5 disjoint, experience-tiered review buckets for backend storage so each
 * tier (`excellent`, `very_good`, `good`, `average`, `poor`) tracks usage and triggers
 * targeted AI refills independently once exhausted.
 */
export function buildBucketedBackendPoolsForLanguage(
  input: ContextualReadyDraftInput,
): BucketedReviewPools {
  const buckets: BucketedReviewPools = {
    excellent: [],
    very_good: [],
    good: [],
    average: [],
    poor: [],
  };

  const bank = getBankForLanguage(input.language);
  const patternBank = PATTERN_BANKS[input.language] || PATTERN_BANKS.en;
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
    ...(Array.isArray(input.productsOffered) ? input.productsOffered : []),
    ...(Array.isArray(input.servicesOffered) ? input.servicesOffered : []),
  ]
    .map((s) => s.trim())
    .filter(Boolean);
  const productPool = (Array.isArray(input.productsOffered) ? input.productsOffered : [])
    .map((p) => p.trim())
    .filter(Boolean);
  const seoPool = (Array.isArray(input.seoKeywords) ? input.seoKeywords : [])
    .map((k) =>
      normalizeSeoKeywordForLanguage(k, input.language, areaPool, servicePool, distinguishingArea),
    )
    .filter((k) => k.length >= 3 && k.toLowerCase() !== cleanBiz.toLowerCase());

  const seen = new Set<string>();
  const pushToBucket = (tier: ReviewQualityTier, rawText: string) => {
    const cleaned = enforceShopNameOverCity(
      stripSectorPhaseTokens(sanitizePhraseNoSuperlatives(rawText))
        .replace(/\s+/g, ' ')
        .replace(/\s+([.,!?])/g, '$1')
        .trim(),
      {
        businessName: cleanBiz,
        city: input.city,
        locality: distinguishingArea,
        language: input.language,
      },
    );
    if (cleaned.length < 18) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    buckets[tier].push(cleaned);
  };

  const makeCtx = (step: number) => {
    const rawSvc =
      servicePool.length > 0
        ? servicePool[step % servicePool.length]
        : defaultServiceNoun(
            input.category,
            input.language,
            input.businessName,
            input.servicesOffered,
            input.productsOffered,
          );
    const svc = input.language === 'en' ? formatEnglishPhraseLower(rawSvc) : rawSvc;
    const rawProd =
      productPool.length > 0 ? productPool[(step + 1) % productPool.length] : '';
    const prod = rawProd
      ? input.language === 'en'
        ? formatEnglishPhraseLower(rawProd)
        : rawProd
      : '';
    const seo = seoPool.length > 0 ? seoPool[step % seoPool.length] : '';
    const { areaChoice, hasSpecificNeighborhood } = pickPreferredNeighborhood(
      areaPool,
      distinguishingArea,
      input.city,
      step,
    );
    const seoHeadBeforeLocation = seo
      .replace(/\s+\b(?:in|at|near|around|across)\b\s+.+$/i, '')
      .trim();
    const seoIsPlace =
      input.language === 'en' &&
      Boolean(seo) &&
      /\b(?:salon|parlour|parlor|spa|clinic|hospital|hotel|residency|resort|restaurant|cafe|bistro|bakery|dhaba|kitchen|eatery|shop|store|mart|emporium|showroom|center|centre|studio|gym|academy|institute|school|garage|workshop|dealership|agency|consultancy|stay|spot|corner)$/i.test(
        seoHeadBeforeLocation,
      );
    const seoAlreadyHasPlace =
      Boolean(seo) &&
      (/\bin\b|\bat\b|\bnear\b|\baround\b/i.test(seo) ||
        areaPool.some((a) => seo.toLowerCase().includes(a.toLowerCase())) ||
        seo.trim().split(/\s+/).length >= 3);

    const useArea =
      !seoAlreadyHasPlace && hasSpecificNeighborhood && Boolean(areaChoice) && step % 8 === 0;
    const useBiz = useArea || step % 8 !== 7;

    return {
      ctx: {
        biz: cleanBiz,
        service: svc,
        product: prod || svc,
        area: areaChoice,
        owner: cleanOwner,
        seo,
        seoIsPlace,
      },
      opts: {
        useBiz,
        useArea,
        useOwner: Boolean(cleanOwner) && step % 7 === 1,
        useSeo: Boolean(seo) && step % 3 !== 2,
        useProduct: Boolean(prod),
      },
    };
  };

  const baseSeed = Math.max(1, Math.round(input.seed ?? 1));

  // Reference reviews feed the positive excellent / very_good buckets
  if (Array.isArray(input.referenceReviews)) {
    input.referenceReviews.forEach((ref, idx) => {
      if (!ref || typeof ref.text !== 'string') return;
      if (ref.language && ref.language !== input.language) return;
      pushToBucket(idx % 2 === 0 ? 'excellent' : 'very_good', ref.text);
    });
  }

  // Front-load Domain-specialized templates (Cafés, Shawarma, Clothing, Women's Salon, Men's Salon, Bakery) with shop name anchored
  const domainRuns = productPool.length > 1 ? domainBank.length * 2 : domainBank.length;
  for (let d = 0; d < domainRuns; d += 1) {
    const builder = domainBank[(d + baseSeed) % domainBank.length];
    const { ctx, opts } = makeCtx(d + baseSeed * 5);
    const tier: ReviewQualityTier =
      d % 3 === 0 ? 'excellent' : d % 3 === 1 ? 'very_good' : 'good';
    pushToBucket(tier, builder(ctx, { ...opts, useBiz: true }));
  }

  // Excellent tier: balanced / glowing natural highlights
  const excRuns = Math.max(12, patternBank.professional.length * 2);
  for (let i = 0; i < excRuns; i += 1) {
    const builder = patternBank.professional[(i + baseSeed) % patternBank.professional.length];
    const { ctx, opts } = makeCtx(i + baseSeed);
    pushToBucket('excellent', builder(ctx, { ...opts, useBiz: true }));
  }

  // Very Good & Good tiers: detailed varied reviews split cleanly across templates/seeds
  const detRuns = Math.max(24, patternBank.detailed.length * 4);
  for (let i = 0; i < detRuns; i += 1) {
    const builder = patternBank.detailed[(i + baseSeed) % patternBank.detailed.length];
    const { ctx, opts } = makeCtx(i + baseSeed * 3);
    pushToBucket(i % 2 === 0 ? 'very_good' : 'good', builder(ctx, { ...opts, useBiz: opts.useArea || i % 7 !== 6 }));
  }

  // Average & Poor tiers: dedicated honest mixed / critical reviews (12+ variations each)
  const avgRuns = Math.max(12, patternBank.average.length * 3);
  for (let i = 0; i < avgRuns; i += 1) {
    const builder = patternBank.average[(i + baseSeed) % patternBank.average.length];
    const { ctx, opts } = makeCtx(i + baseSeed * 2);
    pushToBucket('average', builder(ctx, { ...opts, useBiz: opts.useArea || i % 6 !== 5 }));
  }

  // Poor tier also prefers mentioning shop name rather than bare city
  const poorRuns = Math.max(12, patternBank.poor.length * 3);
  for (let i = 0; i < poorRuns; i += 1) {
    const builder = patternBank.poor[(i + baseSeed) % patternBank.poor.length];
    const { ctx, opts } = makeCtx(i + baseSeed * 4);
    pushToBucket('poor', builder(ctx, { ...opts, useBiz: opts.useArea || i % 5 !== 4 }));
  }

  // Language bank overflow for extra depth across excellent / very_good / good
  for (let i = 0; i < bank.length; i += 1) {
    const idx = (i * 7 + baseSeed) % bank.length;
    const { ctx, opts } = makeCtx(i + baseSeed * 7);
    const rendered = bank[idx](ctx, opts);
    const tier: ReviewQualityTier =
      rendered.length < 95 ? 'excellent' : i % 2 === 0 ? 'very_good' : 'good';
    pushToBucket(tier, rendered);
  }

  return buckets;
}
