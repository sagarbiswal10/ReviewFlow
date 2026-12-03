import type { BusinessCategory, PackageTier, ReviewLanguage } from '../types';
import { DEFAULT_SEO_KEYWORDS_BY_CATEGORY } from '../data/categoryPresets';
import { sanitizePackageTier } from './domainHelpers';

// Unsupported hype/superlative claims blocked by SEO rules
const DISALLOWED_SUPERLATIVES_REGEX =
  /\b(best|top-rated|top rated|number one|#1|no\.?\s*1|most popular|world class|finest|unmatched)\b/gi;

export interface SeoEngineContextInput {
  businessName: string;
  category: BusinessCategory | string;
  address?: string;
  locality?: string;
  city?: string;
  servicesOffered?: string[];
  productsOffered?: string[];
  businessHighlights?: string;
  packageTier?: PackageTier;
  language?: ReviewLanguage;
}

/**
 * Strips unsupported hype words ("best", "top-rated", "number one", "most popular")
 * and cleans spacing while keeping accurate location & service search terms.
 */
export function sanitizeSeoKeywordPhrase(raw: string): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw
    .replace(DISALLOWED_SUPERLATIVES_REGEX, '')
    .replace(/[#*@]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[,.\-–—\s]+|[,.\-–—\s]+$/g, '')
    .trim()
    .slice(0, 55);
  // Require at least 3 chars so stripping "best" doesn't leave stray junk
  return cleaned.length >= 3 ? cleaned : '';
}

export function sanitizeSeoSuggestionList(items: unknown, max = 12): string[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of items) {
    if (typeof raw !== 'string') continue;
    const phrase = sanitizeSeoKeywordPhrase(raw);
    const key = phrase.toLowerCase();
    if (phrase && !seen.has(key)) {
      seen.add(key);
      out.push(phrase);
      if (out.length >= max) break;
    }
  }
  return out;
}

const LANGUAGE_LOCAL_TEMPLATES: Record<
  ReviewLanguage,
  {
    inArea: (noun: string, loc: string) => string;
    qualityService: (noun: string) => string;
  }
> = {
  en: {
    inArea: (noun, loc) => `${noun} in ${loc}`,
    qualityService: (noun) => `${noun} service`,
  },
  hi: {
    inArea: (noun, loc) => `${loc} में ${noun}`,
    qualityService: (noun) => `${noun} सेवा`,
  },
  mr: {
    inArea: (noun, loc) => `${loc} मधील ${noun}`,
    qualityService: (noun) => `${noun} सेवा`,
  },
  hinglish: {
    inArea: (noun, loc) => `${loc} mein ${noun}`,
    qualityService: (noun) => `accha ${noun}`,
  },
};

function deriveCategoryNoun(category: string, language: ReviewLanguage): string {
  const lower = category.toLowerCase();
  if (language === 'hi') {
    if (lower.includes('fast food') || lower.includes('street food')) return 'फास्ट फूड और स्नैक्स कॉर्नर';
    if (lower.includes('cafe') || lower.includes('bakery')) return 'कैफे और बेकरी';
    if (lower.includes('salon') || lower.includes('beauty')) return 'सैलून';
    if (lower.includes('clothing') || lower.includes('apparel')) return 'कपड़ों की दुकान';
    if (lower.includes('jewelry') || lower.includes('gold')) return 'ज्वेलरी और सोने की दुकान';
    if (lower.includes('local shop') || lower.includes('retail')) return 'स्थानीय दुकान';
    if (lower.includes('restaurant')) return 'रेस्टोरेंट';
    if (lower.includes('hotel')) return 'होटल';
    if (lower.includes('spa')) return 'स्पा';
    if (lower.includes('gym')) return 'जिम';
    if (lower.includes('health')) return 'क्लिनिक';
    if (lower.includes('auto')) return 'ऑटो सर्विस सेंटर';
    return category;
  }
  if (language === 'mr') {
    if (lower.includes('fast food') || lower.includes('street food')) return 'फास्ट फूड आणि स्नॅक्स कॉर्नर';
    if (lower.includes('cafe') || lower.includes('bakery')) return 'कॅफे आणि बेकरी';
    if (lower.includes('salon') || lower.includes('beauty')) return 'सलून';
    if (lower.includes('clothing') || lower.includes('apparel')) return 'कपड्यांचे दुकान';
    if (lower.includes('jewelry') || lower.includes('gold')) return 'सोन्याचे व दागिन्यांचे दुकान';
    if (lower.includes('local shop') || lower.includes('retail')) return 'स्थानिक दुकान';
    if (lower.includes('restaurant')) return 'रेस्टॉरंट';
    if (lower.includes('hotel')) return 'हॉटेल';
    if (lower.includes('spa')) return 'स्पा';
    if (lower.includes('gym')) return 'जिम';
    if (lower.includes('health')) return 'क्लिनिक';
    if (lower.includes('auto')) return 'ऑटो सर्व्हिस सेंटर';
    return category;
  }
  if (language === 'hinglish') {
    if (lower.includes('fast food') || lower.includes('street food')) return 'fast food aur snacks spot';
    if (lower.includes('cafe') || lower.includes('bakery')) return 'cafe aur bakery jagah';
    if (lower.includes('salon') || lower.includes('beauty')) return 'hair aur grooming dukaan';
    if (lower.includes('clothing') || lower.includes('apparel')) return 'kapde ki dukaan';
    if (lower.includes('jewelry') || lower.includes('gold')) return 'sone chandi ki dukaan';
    if (lower.includes('local shop') || lower.includes('retail')) return 'local dukaan';
    if (lower.includes('restaurant')) return 'khane ki jagah';
    if (lower.includes('hotel')) return 'hotel aur thikana';
    if (lower.includes('spa')) return 'aaram aur spa jagah';
    if (lower.includes('gym')) return 'kasrat aur fitness jagah';
    if (lower.includes('health')) return 'doctor aur jaanch seva';
    if (lower.includes('auto')) return 'gaadi servicing dukaan';
    return 'bharosemand dukaan';
  }
  if (lower.includes('fast food') || lower.includes('street food')) return 'fast food spot';
  if (lower.includes('cafe') || lower.includes('bakery')) return 'cafe and bakery';
  if (lower.includes('hair salon')) return 'hair salon';
  if (lower.includes('beauty salon')) return 'beauty salon';
  if (lower.includes('clothing') || lower.includes('apparel')) return 'clothing store';
  if (lower.includes('jewelry') || lower.includes('gold')) return 'gold jewellery shop';
  if (lower.includes('local shop')) return 'local shop';
  if (lower.includes('restaurant')) return 'restaurant';
  if (lower.includes('hotel')) return 'hotel';
  if (lower.includes('automobile')) return 'auto service center';
  return category.toLowerCase().replace(/s$/, '');
}

const HINGLISH_CATEGORY_PHRASES: Record<string, string[]> = {
  salon: [
    'baal katwane ki acchi jagah',
    'saaf-suthra salon aur staff',
    'sahi daam mein haircut',
    'aaramdayak grooming seva',
  ],
  fast_food: [
    'garam aur taaza fast food',
    'jaldi parcel aur snacks jagah',
    'doston ke sath khane ki jagah',
    'saaf-suthra counter aur swaad',
  ],
  cafe_bakery: [
    'taaza cake aur coffee jagah',
    'shaam ki coffee aur snacks',
    'custom cake aur pastry dukaan',
    'shaant mahaul aur swadisht snacks',
  ],
  clothing: [
    'kapde ki bharosemand dukaan',
    'shaadi aur tyohaar ke kapde',
    'accha kapda aur sahi fitting',
    'sahi daam mein naye kapde',
  ],
  jewelry: [
    'sone chandi ke shuddh gehne',
    'hallmark gehno ki dukaan',
    'naye sone ke design',
    'bharosemand jeweller aur saaf hisab',
  ],
  shop: [
    'rozana zarurat ki acchi dukaan',
    'bharosemand local dukaan',
    'sahi daam aur taaza samaan',
    'parivar ke liye acchi dukaan',
  ],
  restaurant: [
    'taza aur swadisht khana',
    'parivar ke sath khane ki jagah',
    'tezi aur achhi sewa',
    'saaf-suthra khana aur mahaul',
  ],
  generic: [
    'bharosemand sewa aur staff',
    'sahi daam mein accha kaam',
    'saaf jagah aur badhiya bartaav',
    'samay par kaam aur madad',
  ],
};

function getHinglishPhrasePool(category: string): string[] {
  const lower = category.toLowerCase();
  if (lower.includes('fast food') || lower.includes('street food')) {
    return HINGLISH_CATEGORY_PHRASES.fast_food;
  }
  if (lower.includes('cafe') || lower.includes('bakery')) {
    return HINGLISH_CATEGORY_PHRASES.cafe_bakery;
  }
  if (lower.includes('salon') || lower.includes('beauty') || lower.includes('spa')) {
    return HINGLISH_CATEGORY_PHRASES.salon;
  }
  if (lower.includes('clothing') || lower.includes('apparel')) {
    return HINGLISH_CATEGORY_PHRASES.clothing;
  }
  if (lower.includes('jewelry') || lower.includes('gold')) {
    return HINGLISH_CATEGORY_PHRASES.jewelry;
  }
  if (lower.includes('shop') || lower.includes('retail') || lower.includes('store')) {
    return HINGLISH_CATEGORY_PHRASES.shop;
  }
  if (lower.includes('restaurant')) {
    return HINGLISH_CATEGORY_PHRASES.restaurant;
  }
  return HINGLISH_CATEGORY_PHRASES.generic;
}

/**
 * Generates contextual local SEO suggestions deterministically using business identity
 * fields, enforcing package entitlements (STANDARD = English only, STANDARD PLUS = EN/HI/MR/Hinglish)
 * and zero unsupported superlatives.
 */
export function buildContextualSeoSuggestions(
  input: SeoEngineContextInput,
): Partial<Record<ReviewLanguage, string[]>> {
  const tier = sanitizePackageTier(input.packageTier);
  const allowedLangs: ReviewLanguage[] =
    tier === 'standard' ? ['en'] : ['en', 'hi', 'mr', 'hinglish'];

  const SECTOR_PHASE_TOKEN_REGEX =
    /\b(?:sector|sec|phase|block|plot|ward|zone)\s*[-#.]?\s*(?:\d+[a-z-]*|[a-z])\b(?:\s*[-,])?/gi;
  const stripGenericAreaTokens = (raw: string): string =>
    raw
      .replace(SECTOR_PHASE_TOKEN_REGEX, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[,.\-\s]+|[,.\-\s]+$/g, '')
      .trim();

  const rawLocality = stripGenericAreaTokens(input.locality || '');
  const rawCity = stripGenericAreaTokens(input.city || '');
  const cleanAddressTokens = (input.address || '')
    .split(',')
    .map((p) => stripGenericAreaTokens(p.replace(/\b\d{5,6}\b/g, '').trim()))
    .filter(
      (p) =>
        p.length >= 3 &&
        p.length <= 40 &&
        !/^\d+$/.test(p) &&
        !/^(?:shop|plot|flat|unit|office|room|gala|sr\.?\s*no|no\.?)\s*[\dA-Za-z/-]+$/i.test(p),
    );

  const subLocalityFromAddress =
    cleanAddressTokens.find((t) => t.toLowerCase() !== rawCity.toLowerCase()) || '';
  const cityFallback =
    cleanAddressTokens.length > 0 ? cleanAddressTokens[cleanAddressTokens.length - 1] : '';

  const specificCity = rawCity || cityFallback;
  const primaryArea = rawLocality || subLocalityFromAddress || specificCity;

  const secondaryArea =
    specificCity &&
    specificCity.toLowerCase() !== primaryArea.toLowerCase() &&
    !primaryArea.toLowerCase().includes(specificCity.toLowerCase())
      ? specificCity
      : '';

  const services = (input.servicesOffered || [])
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);
  const products = (input.productsOffered || [])
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 3);
  const baseDefaults =
    DEFAULT_SEO_KEYWORDS_BY_CATEGORY[input.category as BusinessCategory] ?? [];

  const result: Partial<Record<ReviewLanguage, string[]>> = {};

  for (const lang of allowedLangs) {
    const candidates: string[] = [];
    const noun = deriveCategoryNoun(String(input.category || ''), lang);
    const tpl = LANGUAGE_LOCAL_TEMPLATES[lang];

    const formatSeoHeadLower = (phrase: string): string =>
      phrase
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map((word) => (/^(?:[A-Z]{2,}|\d+[A-Za-z]+|[A-Z]+\d+)$/.test(word) ? word : word.toLowerCase()))
        .join(' ');

    if (lang === 'en') {
      const cleanNoun = formatSeoHeadLower(noun);
      for (const p of products) {
        const cleanProd = formatSeoHeadLower(p);
        candidates.push(primaryArea ? tpl.inArea(cleanProd, primaryArea) : cleanProd);
        candidates.push(cleanProd);
      }
      if (primaryArea) {
        candidates.push(tpl.inArea(cleanNoun, primaryArea));
      }
      if (secondaryArea) {
        candidates.push(tpl.inArea(cleanNoun, secondaryArea));
      }
      for (const s of services) {
        const cleanSvc = formatSeoHeadLower(s);
        candidates.push(primaryArea ? tpl.inArea(cleanSvc, primaryArea) : cleanSvc);
      }
      candidates.push(...baseDefaults);
    } else if (lang === 'hinglish') {
      for (const p of products.slice(0, 3)) {
        candidates.push(primaryArea ? `${primaryArea} mein ${p}` : `garam aur taaza ${p}`);
      }
      if (primaryArea) {
        candidates.push(`${primaryArea} mein ${noun}`);
        candidates.push(`${primaryArea} ki bharosemand dukaan`);
      }
      if (secondaryArea) {
        candidates.push(`${secondaryArea} mein ${noun}`);
      }
      candidates.push(...getHinglishPhrasePool(String(input.category || '')));
      for (const s of services.slice(0, 3)) {
        candidates.push(primaryArea ? `${primaryArea} mein ${s} sewa` : `accha ${s} kaam`);
      }
      if (input.businessName.trim()) {
        candidates.push(
          primaryArea
            ? `${input.businessName.trim()} ${primaryArea} mein`
            : `${input.businessName.trim()} bharosemand`,
        );
      }
    } else {
      for (const p of products.slice(0, 3)) {
        candidates.push(primaryArea ? `${p} ${primaryArea}` : p);
      }
      if (input.businessName.trim()) {
        candidates.push(input.businessName.trim());
      }
      if (primaryArea) {
        candidates.push(tpl.inArea(noun, primaryArea));
      }
      if (secondaryArea) {
        candidates.push(tpl.inArea(noun, secondaryArea));
      }
      candidates.push(tpl.qualityService(noun));
      for (const s of services.slice(0, 2)) {
        candidates.push(primaryArea ? `${s} ${primaryArea}` : s);
      }
      if (input.businessName.trim() && primaryArea) {
        candidates.push(`${input.businessName.trim()} ${primaryArea}`);
      }
    }

    result[lang] = sanitizeSeoSuggestionList(candidates, 10);
  }

  return result;
}

import type { BusinessSubcategoryTemplate, CategorizedSeoSuggestions } from '../types';
import { getResolvedSubcategoryTemplate } from '../data/businessTaxonomy';

export interface CategorizedSeoEngineInput extends SeoEngineContextInput {
  subcategoryId?: string;
  businessDescription?: string;
  liveTemplates?: BusinessSubcategoryTemplate[];
}

export interface CategorizedSeoResult {
  byLanguage: Partial<Record<ReviewLanguage, string[]>>;
  bucketsByLanguage: Partial<Record<ReviewLanguage, CategorizedSeoSuggestions>>;
}

function interpolateSeoPattern(
  pattern: string,
  vars: {
    locality: string;
    city: string;
    businessName: string;
    subcategory: string;
    product: string;
    service: string;
  },
): string {
  return pattern
    .replace(/\{locality\}/gi, vars.locality)
    .replace(/\{city\}/gi, vars.city)
    .replace(/\{businessName\}/gi, vars.businessName)
    .replace(/\{subcategory\}/gi, vars.subcategory)
    .replace(/\{product\}/gi, vars.product)
    .replace(/\{service\}/gi, vars.service)
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildCategorizedSeoSuggestions(
  input: CategorizedSeoEngineInput,
): CategorizedSeoResult {
  const template = getResolvedSubcategoryTemplate(
    input.subcategoryId,
    input.category,
    input.liveTemplates,
  );
  const legacyByLang = buildContextualSeoSuggestions(input);
  const languages: ReviewLanguage[] =
    input.packageTier === 'standard' ? ['en'] : ['en', 'hinglish', 'hi', 'mr'];

  const locality = (input.locality || '').trim() || (input.city || '').trim() || 'your area';
  const city = (input.city || '').trim() || locality;
  const businessName = (input.businessName || '').trim();
  const topProduct = (input.productsOffered || [])[0] || template.productsSchema.suggestions[0] || '';
  const topService = (input.servicesOffered || [])[0] || template.servicesSchema.suggestions[0] || '';
  const descWords = (input.businessDescription || '')
    .split(/[,.;\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 4 && s.length <= 42)
    .slice(0, 2);

  const bucketsByLanguage: Partial<Record<ReviewLanguage, CategorizedSeoSuggestions>> = {};
  const byLanguage: Partial<Record<ReviewLanguage, string[]>> = {};

  for (const lang of languages) {
    const legacy = legacyByLang[lang] || [];
    const primaryRaw: string[] = [];
    const secondaryRaw: string[] = [];
    const locationRaw: string[] = [];

    if (lang === 'en') {
      for (const p of template.seoConfiguration.primaryPatterns) {
        primaryRaw.push(
          interpolateSeoPattern(p, {
            locality,
            city,
            businessName,
            subcategory: template.subcategoryName.toLowerCase(),
            product: topProduct,
            service: topService,
          }),
        );
      }
      if (topProduct) {
        primaryRaw.push(`${topProduct.toLowerCase()} in ${locality}`);
      }
      if (topService) {
        primaryRaw.push(`${topService.toLowerCase()} ${locality}`);
      }

      secondaryRaw.push(...template.seoConfiguration.secondaryKeywords);
      for (const item of [...(input.productsOffered || []).slice(0, 3), ...(input.servicesOffered || []).slice(0, 3), ...descWords]) {
        secondaryRaw.push(item);
      }

      for (const p of template.seoConfiguration.locationPatterns) {
        locationRaw.push(
          interpolateSeoPattern(p, {
            locality,
            city,
            businessName,
            subcategory: template.subcategoryName.toLowerCase(),
            product: topProduct,
            service: topService,
          }),
        );
      }
      if (businessName && locality !== 'your area') {
        locationRaw.push(`${businessName} ${locality}`);
      }
      if (city && city.toLowerCase() !== locality.toLowerCase()) {
        locationRaw.push(`${template.subcategoryName.toLowerCase()} in ${city}`);
      }
    } else if (lang === 'hinglish') {
      primaryRaw.push(...template.seoConfiguration.hinglishPhrases);
      if (topProduct) primaryRaw.push(`${topProduct} try karein ${locality} mein`);
      secondaryRaw.push(...legacy.slice(0, 4));
      if (locality !== 'your area') {
        locationRaw.push(`${locality} ka trusted ${template.subcategoryName.toLowerCase()}`);
      }
    } else {
      const nativeNouns =
        lang === 'hi'
          ? template.seoConfiguration.hindiNouns || []
          : template.seoConfiguration.marathiNouns || [];
      primaryRaw.push(...nativeNouns, ...legacy.slice(0, 3));
      secondaryRaw.push(...legacy.slice(2, 6));
      if (locality !== 'your area') {
        locationRaw.push(`${locality} ${nativeNouns[0] || template.subcategoryName}`.trim());
      }
    }

    const primary = sanitizeSeoSuggestionList([...primaryRaw, ...legacy.slice(0, 3)], 6);
    const secondary = sanitizeSeoSuggestionList(
      secondaryRaw.filter((k) => !primary.includes(k)),
      6,
    );
    const locationBased = sanitizeSeoSuggestionList(
      [...locationRaw, ...legacy.filter((k) => locality !== 'your area' && k.toLowerCase().includes(locality.toLowerCase()))].filter(
        (k) => !primary.includes(k) && !secondary.includes(k),
      ),
      6,
    );
    const all = sanitizeSeoSuggestionList([...primary, ...locationBased, ...secondary, ...legacy], 12);

    bucketsByLanguage[lang] = { primary, secondary, locationBased, all };
    byLanguage[lang] = all;
  }

  return { byLanguage, bucketsByLanguage };
}

// ============================================================================
// REVIEWFLOW 2.0 — 7-BUCKET INTELLIGENT SEO ENGINE
// ============================================================================

import type {
  BusinessKnowledgeProfile,
  SeoBucketKey,
  SeoIntelligenceItem,
  SevenBucketSeoSet,
} from '../types';

export interface SevenBucketSeoGenerationResult {
  items: SeoIntelligenceItem[];
  bucketsByLanguage: Partial<Record<ReviewLanguage, SevenBucketSeoSet>>;
  byLanguage: Partial<Record<ReviewLanguage, string[]>>;
}

function stripSectorTokensForSeo(raw: string): string {
  return raw
    .replace(
      /\b(?:sector|sec|phase|block|plot|ward|zone)\s*[-#.]?\s*(?:\d+[a-z-]*|[a-z])\b(?:\s*[-,])?/gi,
      ' ',
    )
    .replace(/\s+/g, ' ')
    .replace(/^[,.\-\s]+|[,.\-\s]+$/g, '')
    .trim();
}

function buildStaffNameGuard(profile: BusinessKnowledgeProfile): (phrase: string) => boolean {
  const fullNames: string[] = [];
  const personalTokens: string[] = [];

  for (const staff of profile.staffMembers || []) {
    const cleanFull = (staff.fullName || '').trim().toLowerCase();
    if (cleanFull.length >= 2) {
      fullNames.push(cleanFull);
      for (const token of cleanFull.split(/\s+/)) {
        const cleanTok = token.replace(/[^a-z0-9\u0900-\u097F]/gi, '');
        if (
          cleanTok.length >= 3 &&
          !['dr', 'mr', 'mrs', 'ms', 'chef', 'coach', 'trainer', 'stylist', 'tech', 'senior', 'lead'].includes(
            cleanTok,
          )
        ) {
          personalTokens.push(cleanTok);
        }
      }
    }
  }

  return (phrase: string): boolean => {
    const lower = phrase.toLowerCase();
    for (const full of fullNames) {
      if (lower.includes(full)) return true;
    }
    const words = lower.split(/[^a-z0-9\u0900-\u097F]+/).filter(Boolean);
    for (const tok of personalTokens) {
      if (words.includes(tok)) return true;
    }
    return false;
  };
}

/**
 * Generates 7-bucket SEO keyword intelligence strictly from owner-confirmed
 * products, services, specialties, verified staff specializations, and location.
 *
 * Enforces:
 * 1. Staff personal names NEVER automatically become SEO keywords.
 * 2. Verified staff specializations MAY enrich secondary & service-based buckets.
 * 3. Unconfirmed `ai_suggested` / `rejected` items are excluded unless `includeSuggestedPreview` is true.
 * 4. Hype superlatives ("best", "#1", "top-rated") and sector/phase numbers are stripped.
 */
export function buildSevenBucketSeoIntelligence(
  profile: BusinessKnowledgeProfile,
  packageTier?: PackageTier,
  options?: { includeSuggestedPreview?: boolean },
): SevenBucketSeoGenerationResult {
  const tier = sanitizePackageTier(packageTier);
  const allowedLangs: ReviewLanguage[] =
    tier === 'standard' ? ['en'] : ['en', 'hi', 'mr', 'hinglish'];
  const allowSuggested = Boolean(options?.includeSuggestedPreview);

  const isEligible = (status: string, active: boolean) =>
    active && (status === 'owner_confirmed' || (allowSuggested && status === 'ai_suggested'));

  const containsStaffName = buildStaffNameGuard(profile);

  const confirmedProducts = (profile.products || [])
    .filter((p) => isEligible(p.verificationStatus, p.active))
    .map((p) => p.name.trim())
    .filter((n) => n.length >= 2 && !containsStaffName(n));

  const confirmedServices = (profile.services || [])
    .filter((s) => isEligible(s.verificationStatus, s.active))
    .map((s) => s.name.trim())
    .filter((n) => n.length >= 2 && !containsStaffName(n));

  const confirmedSpecialties = (profile.specialties || [])
    .filter((sp) => isEligible(sp.verificationStatus, sp.active))
    .map((sp) => sp.name.trim())
    .filter((n) => n.length >= 2 && !containsStaffName(n));

  const verifiedStaffSpecializations = Array.from(
    new Set(
      (profile.staffMembers || [])
        .filter((st) => isEligible(st.verificationStatus, st.active))
        .flatMap((st) => st.specializations || [])
        .map((sp) => sp.trim())
        .filter((sp) => sp.length >= 3 && !containsStaffName(sp)),
    ),
  );

  const locality = stripSectorTokensForSeo(profile.businessIdentity.locality || '');
  const city = stripSectorTokensForSeo(profile.businessIdentity.city || '');
  const primaryLoc = locality || city;
  const secondaryLoc =
    city && locality && city.toLowerCase() !== locality.toLowerCase() ? city : '';

  const customTypeRaw = (
    profile.businessIdentity.customBusinessType ||
    profile.businessIdentity.mainCategory ||
    'local business'
  ).trim();
  const customTypeLower = customTypeRaw.toLowerCase();
  const secondaryActivities = (profile.businessIdentity.secondaryActivities || [])
    .map((a) => a.trim())
    .filter((a) => a.length >= 3 && !containsStaffName(a));

  const cleanList = (rawItems: string[], max: number): string[] => {
    const cleaned = sanitizeSeoSuggestionList(rawItems, max * 2);
    return cleaned.filter((phrase) => !containsStaffName(phrase)).slice(0, max);
  };

  const bucketsByLanguage: Partial<Record<ReviewLanguage, SevenBucketSeoSet>> = {};
  const byLanguage: Partial<Record<ReviewLanguage, string[]>> = {};
  const allItems: SeoIntelligenceItem[] = [];
  let seq = 1;

  for (const lang of allowedLangs) {
    let primary: string[] = [];
    let secondary: string[] = [];
    let productBased: string[] = [];
    let serviceBased: string[] = [];
    let locationBased: string[] = [];
    let longTail: string[] = [];
    let localSearchPhrases: string[] = [];

    const catNoun = deriveCategoryNoun(customTypeRaw, lang);

    if (lang === 'en') {
      primary = cleanList(
        [
          primaryLoc ? `${customTypeLower} in ${primaryLoc}` : customTypeLower,
          secondaryLoc ? `${customTypeLower} in ${secondaryLoc}` : '',
          confirmedProducts[0] && primaryLoc
            ? `${confirmedProducts[0].toLowerCase()} in ${primaryLoc}`
            : confirmedProducts[0]?.toLowerCase() || '',
          confirmedServices[0] && primaryLoc
            ? `${confirmedServices[0].toLowerCase()} in ${primaryLoc}`
            : confirmedServices[0]?.toLowerCase() || '',
        ],
        6,
      );

      secondary = cleanList(
        [
          ...secondaryActivities.map((a) => a.toLowerCase()),
          ...confirmedSpecialties.slice(0, 4).map((s) => s.toLowerCase()),
          ...verifiedStaffSpecializations.slice(0, 3).map((s) => s.toLowerCase()),
          ...(profile.uniqueSellingPoints || [])
            .filter((u) => !containsStaffName(u))
            .slice(0, 2)
            .map((u) => u.toLowerCase()),
        ],
        6,
      );

      productBased = cleanList(
        confirmedProducts.slice(0, 8).flatMap((prod) => {
          const pLow = prod.toLowerCase();
          return primaryLoc ? [pLow, `${pLow} ${primaryLoc}`] : [pLow];
        }),
        8,
      );

      serviceBased = cleanList(
        [
          ...confirmedServices.slice(0, 6).flatMap((svc) => {
            const sLow = svc.toLowerCase();
            return primaryLoc ? [sLow, `${sLow} in ${primaryLoc}`] : [sLow];
          }),
          ...verifiedStaffSpecializations.slice(0, 4).map((sp) =>
            primaryLoc ? `${sp.toLowerCase()} in ${primaryLoc}` : sp.toLowerCase(),
          ),
        ],
        8,
      );

      locationBased = cleanList(
        [
          primaryLoc ? `${customTypeLower} near ${primaryLoc}` : '',
          primaryLoc && secondaryLoc ? `${customTypeLower} ${primaryLoc} ${secondaryLoc}` : '',
          secondaryLoc ? `trusted ${customTypeLower} in ${secondaryLoc}` : '',
          primaryLoc && profile.businessIdentity.businessName
            ? `${profile.businessIdentity.businessName} ${primaryLoc}`
            : '',
        ],
        6,
      );

      longTail = cleanList(
        [
          confirmedProducts[0] && confirmedSpecialties[0] && primaryLoc
            ? `${confirmedSpecialties[0].toLowerCase()} ${confirmedProducts[0].toLowerCase()} in ${primaryLoc}`
            : '',
          confirmedServices[0] && primaryLoc
            ? `reliable ${confirmedServices[0].toLowerCase()} service in ${primaryLoc}`
            : '',
          confirmedProducts[0] && secondaryLoc
            ? `fresh ${confirmedProducts[0].toLowerCase()} in ${secondaryLoc}`
            : '',
          secondaryActivities[0] && primaryLoc
            ? `${secondaryActivities[0].toLowerCase()} and ${customTypeLower} in ${primaryLoc}`
            : '',
          verifiedStaffSpecializations[0] && primaryLoc
            ? `experienced ${verifiedStaffSpecializations[0].toLowerCase()} specialist in ${primaryLoc}`
            : '',
        ],
        6,
      );

      localSearchPhrases = cleanList(
        [
          primaryLoc ? `recommended ${customTypeLower} in ${primaryLoc}` : `trusted ${customTypeLower}`,
          confirmedProducts[0] && primaryLoc
            ? `where to get ${confirmedProducts[0].toLowerCase()} in ${primaryLoc}`
            : '',
          confirmedServices[0] && primaryLoc
            ? `trusted ${confirmedServices[0].toLowerCase()} near ${primaryLoc}`
            : '',
          primaryLoc ? `affordable ${customTypeLower} in ${primaryLoc}` : '',
        ],
        6,
      );
    } else if (lang === 'hinglish') {
      primary = cleanList(
        [
          primaryLoc ? `${primaryLoc} mein ${catNoun}` : `trusted ${catNoun}`,
          primaryLoc ? `${primaryLoc} ka ${customTypeLower}` : customTypeLower,
        ],
        5,
      );
      secondary = cleanList(
        [
          ...confirmedSpecialties.slice(0, 3).map((s) => `accha ${s.toLowerCase()}`),
          ...verifiedStaffSpecializations.slice(0, 2).map((s) => `${s.toLowerCase()} expert`),
          ...getHinglishPhrasePool(customTypeRaw).slice(0, 3),
        ],
        5,
      );
      productBased = cleanList(
        confirmedProducts.slice(0, 5).map((p) =>
          primaryLoc ? `${primaryLoc} mein ${p.toLowerCase()}` : `taaza ${p.toLowerCase()}`,
        ),
        6,
      );
      serviceBased = cleanList(
        confirmedServices.slice(0, 5).map((s) =>
          primaryLoc ? `${primaryLoc} mein ${s.toLowerCase()} service` : `bharosemand ${s.toLowerCase()}`,
        ),
        6,
      );
      locationBased = cleanList(
        [
          primaryLoc ? `${primaryLoc} ke paas ${customTypeLower}` : '',
          secondaryLoc ? `${secondaryLoc} mein bharosemand ${customTypeLower}` : '',
        ],
        5,
      );
      longTail = cleanList(
        [
          confirmedProducts[0] && primaryLoc
            ? `family aur friends ke liye ${confirmedProducts[0].toLowerCase()} in ${primaryLoc}`
            : '',
          confirmedServices[0] && primaryLoc
            ? `sahi daam mein ${confirmedServices[0].toLowerCase()} ${primaryLoc} mein`
            : '',
        ],
        5,
      );
      localSearchPhrases = cleanList(
        [
          primaryLoc ? `${primaryLoc} ki bharosemand jagah` : 'bharosemand sewa aur sahi daam',
          confirmedProducts[0] ? `${confirmedProducts[0].toLowerCase()} zaroor try karein` : '',
        ],
        5,
      );
    } else if (lang === 'hi') {
      primary = cleanList(
        [
          primaryLoc ? `${primaryLoc} में ${catNoun}` : catNoun,
          secondaryLoc ? `${secondaryLoc} में ${catNoun}` : '',
        ],
        5,
      );
      secondary = cleanList(
        [
          ...confirmedSpecialties.slice(0, 3),
          ...verifiedStaffSpecializations.slice(0, 2),
          `${catNoun} सेवा`,
        ],
        5,
      );
      productBased = cleanList(
        confirmedProducts.slice(0, 5).map((p) => (primaryLoc ? `${primaryLoc} में ${p}` : p)),
        5,
      );
      serviceBased = cleanList(
        confirmedServices.slice(0, 5).map((s) => (primaryLoc ? `${primaryLoc} में ${s}` : s)),
        5,
      );
      locationBased = cleanList(
        [
          primaryLoc ? `${primaryLoc} के पास ${catNoun}` : '',
          primaryLoc && profile.businessIdentity.businessName
            ? `${profile.businessIdentity.businessName} ${primaryLoc}`
            : '',
        ],
        5,
      );
      longTail = cleanList(
        [
          confirmedServices[0] && primaryLoc ? `${primaryLoc} में भरोसेमंद ${confirmedServices[0]}` : '',
          confirmedProducts[0] && primaryLoc ? `${primaryLoc} में ताज़ा ${confirmedProducts[0]}` : '',
        ],
        4,
      );
      localSearchPhrases = cleanList(
        [
          primaryLoc ? `${primaryLoc} में विश्वसनीय ${catNoun}` : `विश्वसनीय ${catNoun}`,
        ],
        4,
      );
    } else {
      // Marathi ('mr')
      primary = cleanList(
        [
          primaryLoc ? `${primaryLoc} मधील ${catNoun}` : catNoun,
          secondaryLoc ? `${secondaryLoc} मधील ${catNoun}` : '',
        ],
        5,
      );
      secondary = cleanList(
        [
          ...confirmedSpecialties.slice(0, 3),
          ...verifiedStaffSpecializations.slice(0, 2),
          `${catNoun} सेवा`,
        ],
        5,
      );
      productBased = cleanList(
        confirmedProducts.slice(0, 5).map((p) => (primaryLoc ? `${primaryLoc} मधील ${p}` : p)),
        5,
      );
      serviceBased = cleanList(
        confirmedServices.slice(0, 5).map((s) => (primaryLoc ? `${primaryLoc} मधील ${s}` : s)),
        5,
      );
      locationBased = cleanList(
        [
          primaryLoc ? `${primaryLoc} जवळील ${catNoun}` : '',
          primaryLoc && profile.businessIdentity.businessName
            ? `${profile.businessIdentity.businessName} ${primaryLoc}`
            : '',
        ],
        5,
      );
      longTail = cleanList(
        [
          confirmedServices[0] && primaryLoc ? `${primaryLoc} मधील विश्वासार्ह ${confirmedServices[0]}` : '',
          confirmedProducts[0] && primaryLoc ? `${primaryLoc} मधील ताजे ${confirmedProducts[0]}` : '',
        ],
        4,
      );
      localSearchPhrases = cleanList(
        [
          primaryLoc ? `${primaryLoc} मधील खात्रीशीर ${catNoun}` : `खात्रीशीर ${catNoun}`,
        ],
        4,
      );
    }

    const all = cleanList(
      [
        ...primary,
        ...productBased,
        ...serviceBased,
        ...locationBased,
        ...secondary,
        ...longTail,
        ...localSearchPhrases,
      ],
      16,
    );

    const bucketSet: SevenBucketSeoSet = {
      primary,
      secondary,
      productBased,
      serviceBased,
      locationBased,
      longTail,
      localSearchPhrases,
      all,
    };

    bucketsByLanguage[lang] = bucketSet;
    byLanguage[lang] = all;

    const bucketEntries: Array<[SeoBucketKey, string[]]> = [
      ['primary', primary],
      ['secondary', secondary],
      ['productBased', productBased],
      ['serviceBased', serviceBased],
      ['locationBased', locationBased],
      ['longTail', longTail],
      ['localSearchPhrases', localSearchPhrases],
    ];

    const seenInLang = new Set<string>();
    for (const [bucketKey, phrases] of bucketEntries) {
      for (const phrase of phrases) {
        const norm = phrase.toLowerCase();
        if (seenInLang.has(norm)) continue;
        seenInLang.add(norm);
        allItems.push({
          id: `seo_${lang}_${bucketKey}_${seq++}`,
          phrase,
          bucket: bucketKey,
          language: lang,
          approved: true,
          source: 'manual',
        });
      }
    }
  }

  return {
    items: allItems,
    bucketsByLanguage,
    byLanguage,
  };
}

/**
 * Converts approved `SeoIntelligenceItem[]` into legacy `seoKeywords` & `seoKeywordsByLanguage`
 * + `bucketsByLanguage` so existing customer review routes and public profiles remain 100% compatible.
 */
export function syncApprovedSeoItemsToLegacyFields(
  items: SeoIntelligenceItem[],
  packageTier?: PackageTier,
): {
  seoKeywords: string[];
  seoKeywordsByLanguage: Partial<Record<ReviewLanguage, string[]>>;
  bucketsByLanguage: Partial<Record<ReviewLanguage, SevenBucketSeoSet>>;
} {
  const tier = sanitizePackageTier(packageTier);
  const allowedLangs: ReviewLanguage[] =
    tier === 'standard' ? ['en'] : ['en', 'hi', 'mr', 'hinglish'];

  const seoKeywordsByLanguage: Partial<Record<ReviewLanguage, string[]>> = {};
  const bucketsByLanguage: Partial<Record<ReviewLanguage, SevenBucketSeoSet>> = {};

  for (const lang of allowedLangs) {
    const approvedForLang = items.filter((item) => item.language === lang && item.approved);
    if (approvedForLang.length === 0) continue;

    const bucketMap: SevenBucketSeoSet = {
      primary: [],
      secondary: [],
      productBased: [],
      serviceBased: [],
      locationBased: [],
      longTail: [],
      localSearchPhrases: [],
      all: [],
    };

    for (const entry of approvedForLang) {
      const clean = sanitizeSeoKeywordPhrase(entry.phrase);
      if (!clean) continue;
      if (!bucketMap[entry.bucket].includes(clean)) {
        bucketMap[entry.bucket].push(clean);
      }
      if (!bucketMap.all.includes(clean)) {
        bucketMap.all.push(clean);
      }
    }

    bucketsByLanguage[lang] = bucketMap;
    seoKeywordsByLanguage[lang] = bucketMap.all.slice(0, 16);
  }

  const seoKeywords = (seoKeywordsByLanguage.en || []).slice(0, 12);
  return {
    seoKeywords,
    seoKeywordsByLanguage,
    bucketsByLanguage,
  };
}


