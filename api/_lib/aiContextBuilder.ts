import type { PublicStaffOption } from '../../src/types.js';
import type { QualityReviewLanguage } from './reviewQualityCore.js';

export interface PrunedAiContextInput {
  businessName: string;
  category?: string;
  subcategoryName?: string;
  customBusinessType?: string;
  secondaryActivities?: string[];
  locality?: string;
  city?: string;
  address?: string;
  productsOffered?: string[];
  servicesOffered?: string[];
  specialtiesSummary?: string[];
  amenitiesSummary?: string[];
  publicStaffOptions?: PublicStaffOption[];
  selectedStaffMember?: string;
  responses: Array<{ question: string; answers: string[] }>;
  additionalComments?: string;
  seoKeywords?: string[];
  language: QualityReviewLanguage;
}

export interface VerifiedStaffSelection {
  fullName: string;
  designation: string;
}

export interface PreparedAiReviewContext {
  effectiveBusinessType: string;
  secondaryActivities: string[];
  cleanLocation: string;
  selectedProducts: string[];
  selectedServices: string[];
  fallbackSignatureOfferings: string[];
  relevantSpecialties: string[];
  relevantAmenities: string[];
  verifiedSelectedStaff: VerifiedStaffSelection | null;
  relevantSeoKeywords: string[];
  staffPromptRule: string;
  compactContextBlock: string;
}

const SKIP_STAFF_ANSWERS = new Set([
  'whole team / not sure',
  'not sure / whole team',
  'not sure',
  'no preference',
  'anyone',
  'none',
  'skip',
  'poori team / yaad nahi',
  'पूरी टीम / याद नहीं',
  'संपूर्ण टीम / आठवत नाही',
]);

const STAFF_QUESTION_HINT_REGEX =
  /\b(who assisted|which stylist|which trainer|which doctor|which dentist|which technician|which advisor|which designer|which therapist|staff member|attended to you|assisted you|किस स्टाफ|कोणत्या स्टाफ)\b/i;

const SECTOR_PHASE_REGEX =
  /\b(?:sector|sec|phase|block|plot|ward|zone)\s*[-#.]?\s*(?:\d+[a-z-]*|[a-z])\b(?:\s*[-,])?/gi;

const HYPE_WORDS_REGEX =
  /\b(best|top-rated|top rated|number one|#1|no\.?\s*1|most popular|world class)\b/gi;

function cleanAreaToken(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .replace(SECTOR_PHASE_REGEX, ' ')
    .replace(/\b\d{5,6}\b/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[,.\-\s]+|[,.\-\s]+$/g, '')
    .trim();
}

function parseStaffAnswerLabel(raw: string): VerifiedStaffSelection | null {
  const trimmed = raw.trim();
  if (!trimmed || SKIP_STAFF_ANSWERS.has(trimmed.toLowerCase())) return null;

  // Strip any accidental employeeId pattern like "(EMP-102)" or "[ID: 12]"
  const stripped = trimmed
    .replace(/\((?:emp|id|code)[^)]*\)/gi, '')
    .replace(/\[(?:emp|id|code)[^\]]*\]/gi, '')
    .trim();

  const parts = stripped.split(/\s*(?:—|–|-|\|)\s*/);
  const fullName = (parts[0] || '').trim().slice(0, 60);
  const designation = (parts[1] || '').trim().slice(0, 60);
  if (!fullName || fullName.length < 2) return null;
  if (SKIP_STAFF_ANSWERS.has(fullName.toLowerCase())) return null;
  return { fullName, designation };
}

/**
 * Builds a token-efficient, strictly grounded AI review context per request.
 *
 * Guarantees:
 * - Prunes catalog to customer-selected products & services (never dumps irrelevant full menus).
 * - Includes a staff member ONLY when explicitly selected by the customer AND verified against
 *   `publicStaffOptions` (when provided). Never exposes `employeeId` or private fields.
 * - Selects at most 2 relevant approved SEO keywords (0 if none fit naturally).
 */
export function buildPrunedAiReviewContext(input: PrunedAiContextInput): PreparedAiReviewContext {
  const effectiveBusinessType = (
    input.customBusinessType ||
    input.subcategoryName ||
    input.category ||
    'Local Business'
  ).trim();

  const secondaryActivities = (input.secondaryActivities || [])
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 4);

  const locParts = [cleanAreaToken(input.locality), cleanAreaToken(input.city)].filter(Boolean);
  const uniqueLocs: string[] = [];
  for (const part of locParts) {
    if (!uniqueLocs.some((u) => u.toLowerCase() === part.toLowerCase())) {
      uniqueLocs.push(part);
    }
  }
  const cleanLocation = uniqueLocs.join(', ');

  const allAnswerStrings = input.responses
    .flatMap((r) => r.answers || [])
    .map((a) => a.trim())
    .filter(Boolean);
  const combinedCustomerCorpus = [
    ...allAnswerStrings,
    input.additionalComments || '',
  ]
    .join(' | ')
    .toLowerCase();

  const verifiedProducts = (input.productsOffered || []).map((p) => p.trim()).filter(Boolean);
  const verifiedServices = (input.servicesOffered || []).map((s) => s.trim()).filter(Boolean);
  const verifiedSpecialties = (input.specialtiesSummary || []).map((s) => s.trim()).filter(Boolean);
  const verifiedAmenities = (input.amenitiesSummary || []).map((a) => a.trim()).filter(Boolean);

  // Match customer-selected products & services
  const selectedProducts = verifiedProducts.filter((prod) =>
    combinedCustomerCorpus.includes(prod.toLowerCase()),
  );
  const selectedServices = verifiedServices.filter((svc) =>
    combinedCustomerCorpus.includes(svc.toLowerCase()),
  );

  // Only provide up to 2 fallback signature offerings when the customer didn't pick specific products/services
  const fallbackSignatureOfferings =
    selectedProducts.length === 0 && selectedServices.length === 0
      ? [...verifiedProducts.slice(0, 2), ...verifiedServices.slice(0, 1)].slice(0, 2)
      : [];

  const relevantSpecialties = verifiedSpecialties
    .filter((sp) => combinedCustomerCorpus.includes(sp.toLowerCase()))
    .concat(verifiedSpecialties.slice(0, 2))
    .filter((v, idx, arr) => arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === idx)
    .slice(0, 3);

  const relevantAmenities = verifiedAmenities
    .filter((am) => combinedCustomerCorpus.includes(am.toLowerCase()))
    .slice(0, 2);

  // Resolve verified customer-selected staff member
  let candidateStaff: VerifiedStaffSelection | null = null;
  if (typeof input.selectedStaffMember === 'string' && input.selectedStaffMember.trim()) {
    candidateStaff = parseStaffAnswerLabel(input.selectedStaffMember);
  } else {
    for (const resp of input.responses) {
      if (STAFF_QUESTION_HINT_REGEX.test(resp.question || '')) {
        const firstAns = (resp.answers || [])[0];
        if (firstAns) {
          candidateStaff = parseStaffAnswerLabel(firstAns);
          if (candidateStaff) break;
        }
      }
    }
  }

  let verifiedSelectedStaff: VerifiedStaffSelection | null = null;
  if (candidateStaff) {
    const allowlist = Array.isArray(input.publicStaffOptions) ? input.publicStaffOptions : [];
    if (allowlist.length > 0) {
      const matched = allowlist.find(
        (st) => st.fullName.trim().toLowerCase() === candidateStaff!.fullName.toLowerCase(),
      );
      if (matched) {
        verifiedSelectedStaff = {
          fullName: matched.fullName.trim(),
          designation: (matched.designation || candidateStaff.designation || '').trim(),
        };
      }
    } else {
      // Backward compatibility when publicStaffOptions wasn't passed separately but question had verified option
      verifiedSelectedStaff = candidateStaff;
    }
  }

  const staffPromptRule = verifiedSelectedStaff
    ? `STAFF RULE: Customer specifically selected staff member "${verifiedSelectedStaff.fullName}"${verifiedSelectedStaff.designation ? ` (${verifiedSelectedStaff.designation})` : ''}. Mention ${verifiedSelectedStaff.fullName} naturally once for helpful/attentive service; NEVER invent degrees, awards, or any other employee names.`
    : 'STAFF RULE: Customer did NOT select a specific staff member. Do NOT invent or mention any individual staff/employee names.';

  // Score and select at most 2 relevant SEO keywords (excluding staff names and hype words)
  const relevanceTokens = new Set(
    [
      ...selectedProducts,
      ...selectedServices,
      ...fallbackSignatureOfferings,
      effectiveBusinessType,
      ...uniqueLocs,
    ]
      .join(' ')
      .toLowerCase()
      .split(/[^a-z0-9\u0900-\u097F]+/)
      .filter((t) => t.length >= 3),
  );

  const staffNameLower = verifiedSelectedStaff?.fullName.toLowerCase() || '';
  const allPublicStaffNames = (input.publicStaffOptions || []).map((s) =>
    s.fullName.trim().toLowerCase(),
  );

  const cleanCityLower = cleanAreaToken(input.city).toLowerCase();
  const cleanLocality = cleanAreaToken(input.locality);

  const scoredSeo = (input.seoKeywords || [])
    .map((raw) =>
      raw
        .replace(HYPE_WORDS_REGEX, '')
        .replace(SECTOR_PHASE_REGEX, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter((kw) => {
      if (kw.length < 3) return false;
      const low = kw.toLowerCase();
      if (low === input.businessName.trim().toLowerCase()) return false;
      if (staffNameLower && low.includes(staffNameLower)) return false;
      if (allPublicStaffNames.some((n) => n.length >= 3 && low.includes(n))) return false;
      return true;
    })
    .map((kw, idx) => {
      const lowKw = kw.toLowerCase();
      const tokens = lowKw
        .split(/[^a-z0-9\u0900-\u097F]+/)
        .filter((t) => t.length >= 3);
      let score = 0;
      for (const t of tokens) {
        if (relevanceTokens.has(t)) score += 2;
      }
      if (selectedProducts.some((p) => lowKw.includes(p.toLowerCase()))) score += 6;
      if (selectedServices.some((s) => lowKw.includes(s.toLowerCase()))) score += 6;
      if (cleanLocality && lowKw.includes(cleanLocality.toLowerCase())) score += 2;
      // Deprioritize generic city-stamped keywords when neighborhood/product keywords exist
      if (cleanCityLower && lowKw.includes(cleanCityLower) && (!cleanLocality || !lowKw.includes(cleanLocality.toLowerCase()))) {
        score -= 2;
      }
      return { kw, score, idx };
    })
    .sort((a, b) => b.score - a.score || a.idx - b.idx);

  const relevantSeoKeywords: string[] = [];
  for (const item of scoredSeo) {
    if (!relevantSeoKeywords.some((existing) => existing.toLowerCase() === item.kw.toLowerCase())) {
      relevantSeoKeywords.push(item.kw);
      if (relevantSeoKeywords.length >= 2) break;
    }
  }

  const lines: string[] = [
    `Business Identity (Shop Name — primary anchor): ${input.businessName} — ${effectiveBusinessType}${
      secondaryActivities.length > 0 ? ` (Also: ${secondaryActivities.join(', ')})` : ''
    }`,
    cleanLocality
      ? `Optional Neighborhood Context (only mention occasionally & ALWAYS paired with "${input.businessName}"): ${cleanLocality}`
      : cleanLocation
        ? `Background City Context (do NOT substitute city name "${cleanLocation}" in place of shop name "${input.businessName}"): ${cleanLocation}`
        : '',
    `Shop Name Priority Rule: Give clear preference to "${input.businessName}" over any city name; never write standalone city name without "${input.businessName}".`,
    selectedProducts.length > 0
      ? `Customer-Selected Products (mention naturally): ${selectedProducts.join(', ')}`
      : '',
    selectedServices.length > 0
      ? `Customer-Selected Services (mention naturally): ${selectedServices.join(', ')}`
      : '',
    fallbackSignatureOfferings.length > 0
      ? `Verified Signature Offerings (optional first-visit mention if positive): ${fallbackSignatureOfferings.join(', ')}`
      : '',
    verifiedSelectedStaff
      ? `Customer-Assisted Staff Member: ${verifiedSelectedStaff.fullName}${
          verifiedSelectedStaff.designation ? ` (${verifiedSelectedStaff.designation})` : ''
        }`
      : '',
    relevantSpecialties.length > 0 ? `Verified Specialties: ${relevantSpecialties.join(', ')}` : '',
    relevantAmenities.length > 0 ? `Selected Amenities: ${relevantAmenities.join(', ')}` : '',
    relevantSeoKeywords.length > 0
      ? `Optional Local SEO Context (weave at most 1 naturally anchored to "${input.businessName}", never force): ${relevantSeoKeywords.join(' | ')}`
      : '',
  ].filter(Boolean);

  return {
    effectiveBusinessType,
    secondaryActivities,
    cleanLocation,
    selectedProducts,
    selectedServices,
    fallbackSignatureOfferings,
    relevantSpecialties,
    relevantAmenities,
    verifiedSelectedStaff,
    relevantSeoKeywords,
    staffPromptRule,
    compactContextBlock: lines.join('\n'),
  };
}
