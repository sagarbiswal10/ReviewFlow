import dns from 'node:dns/promises';
import net from 'node:net';
import { GoogleGenAI, Type } from '@google/genai';
import type {
  AiBusinessClassification,
  BusinessCategory,
  InformationSourceRecord,
  InformationSourceType,
  KnowledgeAttributeItem,
  KnowledgeProductItem,
  KnowledgeServiceItem,
  StaffMemberProfile,
  VerificationStatus,
} from '../../src/types.js';
import {
  buildDynamicDashboardConfig,
  mapToClosestLegacyCategory,
} from '../../src/utils/dynamicUiEngine.js';
import {
  computeClassificationSourceHash,
  reconcileBusinessClassification,
  validateAndDedupeClassification,
  type ClassificationReconciliationDiff,
} from '../../src/utils/knowledgeProfilePure.js';

export interface UploadedDocumentInput {
  fileName: string;
  mimeType: string;
  /** Base64 payload (without data:...;base64, prefix, or with prefix — normalized automatically) */
  base64Data?: string;
  /** Optional extracted plain text (for .txt / .csv or client-side text preview) */
  textContent?: string;
}

export interface BusinessIntelligenceRequest {
  action: 'analyze_description' | 'import_website' | 'extract_documents' | 'classify_business';
  businessId?: string;
  businessName?: string;
  location?: string;
  locality?: string;
  city?: string;
  websiteUrl?: string;
  description?: string;
  products?: string[];
  services?: string[];
  specialties?: string[];
  amenities?: string[];
  existingClassification?: Partial<Pick<AiBusinessClassification, 'primaryCategory' | 'subcategories'>>;
  documents?: UploadedDocumentInput[];
}

export interface ExtractedBusinessIntelligence {
  businessIdentity: {
    businessName: string;
    mainCategory: string;
    legacyCategory: BusinessCategory;
    customBusinessType: string;
    secondaryActivities: string[];
    businessDescription: string;
    locality: string;
    city: string;
    targetCustomers: string[];
  };
  aiClassification?: AiBusinessClassification;
  classificationDiff?: ClassificationReconciliationDiff;
  products: KnowledgeProductItem[];
  services: KnowledgeServiceItem[];
  staffMembers: StaffMemberProfile[];
  specialties: KnowledgeAttributeItem[];
  amenities: KnowledgeAttributeItem[];
  experienceAttributes: KnowledgeAttributeItem[];
  uniqueSellingPoints: string[];
  uiConfiguration: ReturnType<typeof buildDynamicDashboardConfig>;
  informationSource: InformationSourceRecord;
  usedAiModel?: string;
}

const ALLOWED_DOCUMENT_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'text/plain',
  'text/csv',
  'text/markdown',
]);

function cleanEnvSecret(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/^["']|["']$/g, '').trim();
}

function getGeminiKey(): string {
  return cleanEnvSecret(process.env.GEMINI_API_KEY) || cleanEnvSecret(process.env.API_KEY);
}

/**
 * Checks whether an IPv4 or IPv6 literal belongs to loopback, private, link-local,
 * CGNAT, cloud metadata, multicast, or reserved address space.
 */
export function isPrivateOrReservedIp(ipRaw: string): boolean {
  const ip = ipRaw.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!ip) return true;

  // Handle IPv4-mapped IPv6 (e.g., ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (ip.startsWith('::ffff:')) {
    const tail = ip.slice(7);
    if (net.isIPv4(tail)) {
      return isPrivateOrReservedIp(tail);
    }
    const hexMatch = tail.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (hexMatch) {
      const hi = parseInt(hexMatch[1], 16);
      const lo = parseInt(hexMatch[2], 16);
      const v4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
      return isPrivateOrReservedIp(v4);
    }
    return true;
  }

  const version = net.isIP(ip);
  if (version === 4) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b, c] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 private
    if (a === 192 && b === 168) return true; // 192.168.0.0/16 private
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // IETF / TEST-NET-1
    if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmark
    if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
    if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
    if (a >= 224) return true; // Multicast & Reserved
    return false;
  }

  if (version === 6) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true; // Unique local fc00::/7
    if (
      ip.startsWith('fe8') ||
      ip.startsWith('fe9') ||
      ip.startsWith('fea') ||
      ip.startsWith('feb')
    ) {
      return true; // Link-local fe80::/10
    }
    if (ip.startsWith('ff')) return true; // Multicast
    if (ip.startsWith('2001:db8')) return true; // Documentation
    return false;
  }

  return true;
}

export async function validatePublicHttpUrlAgainstSsrf(
  rawUrl: string,
  options: { skipDnsLookupForTesting?: boolean } = {},
): Promise<{ ok: true; normalizedUrl: URL } | { ok: false; error: string }> {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'Website URL is required.' };
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return { ok: false, error: 'Only http:// and https:// public website URLs are permitted.' };
  }
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return { ok: false, error: 'Invalid website URL format.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// public website URLs are permitted.' };
  }

  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Website URLs containing embedded credentials are blocked.' };
  }

  if (parsed.port && !['80', '443'].includes(parsed.port)) {
    return { ok: false, error: 'Only standard public HTTP/HTTPS ports (80, 443) are allowed.' };
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === 'metadata' ||
    !host.includes('.')
  ) {
    return { ok: false, error: 'Private, local, or internal hostnames are blocked for security.' };
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      return { ok: false, error: 'Private, loopback, or metadata IP addresses are blocked.' };
    }
    return { ok: true, normalizedUrl: parsed };
  }

  if (!options.skipDnsLookupForTesting) {
    try {
      const records = await dns.lookup(host, { all: true });
      if (!records || records.length === 0) {
        return { ok: false, error: `Could not resolve public DNS for "${host}".` };
      }
      for (const rec of records) {
        if (isPrivateOrReservedIp(rec.address)) {
          return {
            ok: false,
            error: 'Website hostname resolved to a private or reserved network address.',
          };
        }
      }
    } catch {
      return { ok: false, error: `Unable to reach public DNS for "${host}".` };
    }
  }

  return { ok: true, normalizedUrl: parsed };
}

async function fetchPublicPageSafely(url: URL, maxRedirects = 3): Promise<{ html: string; finalUrl: URL }> {
  let currentUrl = url;
  for (let hop = 0; hop <= maxRedirects; hop += 1) {
    const check = await validatePublicHttpUrlAgainstSsrf(currentUrl.toString());
    if (!check.ok) {
      throw new Error(check.error);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 7000);
    let res: Response;
    try {
      res = await fetch(check.normalizedUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'ReviewFlowBusinessProfileBot/2.0 (+https://myreviewflow.in)',
          Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9',
        },
      });
    } finally {
      clearTimeout(timeout);
    }

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      const loc = res.headers.get('location');
      if (!loc) throw new Error('Website returned an empty redirect.');
      currentUrl = new URL(loc, currentUrl);
      continue;
    }

    if (!res.ok) {
      throw new Error(`Website returned HTTP ${res.status}.`);
    }

    const reader = res.body?.getReader();
    if (!reader) {
      const txt = (await res.text()).slice(0, 350_000);
      return { html: txt, finalUrl: currentUrl };
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    const MAX_BYTES = 350_000;
    while (totalBytes < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      totalBytes += value.byteLength;
    }
    await reader.cancel().catch(() => undefined);
    const merged = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const html = new TextDecoder('utf-8', { fatal: false }).decode(merged);
    return { html, finalUrl: currentUrl };
  }

  throw new Error('Too many redirects while reading website.');
}

export function extractStructuredSignalsFromHtml(html: string, baseUrl: URL): {
  title: string;
  metaDescription: string;
  headings: string[];
  listItems: string[];
  bodyExcerpt: string;
  internalSublinks: URL[];
} {
  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ');

  const titleMatch = withoutScripts.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = (titleMatch?.[1] || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);

  const metaMatch =
    withoutScripts.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ||
    withoutScripts.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i) ||
    withoutScripts.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']*)["']/i);
  const metaDescription = (metaMatch?.[1] || '').replace(/\s+/g, ' ').trim().slice(0, 400);

  const headings: string[] = [];
  const headingRegex = /<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/gi;
  let hm: RegExpExecArray | null;
  while ((hm = headingRegex.exec(withoutScripts)) !== null && headings.length < 30) {
    const clean = hm[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (clean.length >= 3 && clean.length <= 90 && !headings.includes(clean)) {
      headings.push(clean);
    }
  }

  const listItems: string[] = [];
  const liRegex = /<li[^>]*>([\s\S]*?)<\/li>/gi;
  let lm: RegExpExecArray | null;
  while ((lm = liRegex.exec(withoutScripts)) !== null && listItems.length < 50) {
    const clean = lm[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    if (clean.length >= 3 && clean.length <= 90 && !listItems.includes(clean)) {
      listItems.push(clean);
    }
  }

  const internalSublinks: URL[] = [];
  const seenPaths = new Set<string>([baseUrl.pathname]);
  const linkRegex = /<a[^>]+href=["']([^"'#]+)["']/gi;
  let am: RegExpExecArray | null;
  while ((am = linkRegex.exec(withoutScripts)) !== null && internalSublinks.length < 3) {
    try {
      const candidate = new URL(am[1], baseUrl);
      if (
        candidate.origin === baseUrl.origin &&
        !seenPaths.has(candidate.pathname) &&
        /\b(about|menu|service|services|product|products|catalogue|catalog|pricing|packages|team|contact)\b/i.test(
          candidate.pathname,
        )
      ) {
        seenPaths.add(candidate.pathname);
        internalSublinks.push(candidate);
      }
    } catch {
      // ignore malformed href
    }
  }

  const bodyExcerpt = withoutScripts
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 5000);

  return { title, metaDescription, headings, listItems, bodyExcerpt, internalSublinks };
}

function makeConfidenceStatus(confidence: number): VerificationStatus {
  return confidence >= 0.68 ? 'ai_suggested' : 'needs_review';
}

function makeExtractedId(prefix: string, idx: number, text: string): string {
  const slug = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 22);
  return `${prefix}_${slug || idx}_${idx + 1}`;
}

/**
 * Deterministic NLP/Heuristic Analyzer:
 * Ensures accurate multi-activity & custom-business extraction even when offline or in unit tests,
 * and enriches/validates LLM outputs.
 */
export function analyzeRawBusinessTextDeterministically(input: {
  businessName?: string;
  description: string;
  locality?: string;
  city?: string;
  sourceType: InformationSourceType;
  sourceLabel: string;
  sourceRef?: string;
}): ExtractedBusinessIntelligence {
  const nowIso = new Date().toISOString();
  const rawText = (input.description || '').trim();
  const lower = rawText.toLowerCase();

  // Detect custom business type & main category without forcing predefined limits
  let mainCategory = 'Custom Local Business';
  let customBusinessType = 'Specialized Local Business';
  const secondaryActivities: string[] = [];

  const domainMatchers: Array<{
    regex: RegExp;
    main: string;
    type: string;
    activity: string;
  }> = [
    { regex: /computer|gaming\s*pc|laptop\s*repair|pc\s*assembly|hardware\s*upgrade|gpu|motherboard/, main: 'Electronics & IT', type: 'Computer Store & Repair Workshop', activity: 'IT Hardware & Technical Support' },
    { regex: /shawarma|al\s*faham|falafel|wraps|sliders|loaded\s*fries/, main: 'Food & Restaurants', type: 'Shawarma & Quick Service Outlet', activity: 'Quick Service & Takeaway' },
    { regex: /restaurant|dining|biryani|thali|curry|tandoor|starters/, main: 'Food & Restaurants', type: 'Restaurant & Dining Kitchen', activity: 'Dine-In & Food Delivery' },
    { regex: /bakery|cake|pastry|croissant|cookies|dessert/, main: 'Food & Restaurants', type: 'Bakery & Custom Cake Studio', activity: 'Fresh Bakes & Custom Orders' },
    { regex: /coffee|cafe|espresso|latte|cold\s*brew/, main: 'Food & Restaurants', type: 'Specialty Coffee Shop & Café', activity: 'Beverages & Café Bites' },
    { regex: /hair\s*salon|haircut|keratin|hair\s*colou?r|hair\s*botox|stylist|barber/, main: 'Beauty & Personal Care', type: 'Hair Salon & Grooming Studio', activity: 'Hair Styling & Retail Haircare' },
    { regex: /bridal\s*makeup|nail|facial|skincare|spa|massage/, main: 'Beauty & Personal Care', type: 'Beauty, Bridal & Wellness Studio', activity: 'Skin, Makeup & Spa Care' },
    { regex: /sports?\s*(shop|store|goods|gear|equipment)|sportswear|activewear|\b(nike|puma|adidas|reebok|asics|yonex)\b|cricket\s*bat|badminton\s*racket|sports?\s*shoes?|jersey|tracksuit/, main: 'Retail & Shopping', type: 'Sports Shop & Sportswear Store', activity: 'Branded Sportswear, Footwear & Gear' },
    { regex: /yoga|pranayama|pilates|mindfulness|meditation/, main: 'Fitness & Gyms', type: 'Yoga & Mindfulness Studio', activity: 'Yoga & Wellness Batches' },
    { regex: /gym|personal\s*train|workout|crossfit|strength/, main: 'Fitness & Gyms', type: 'Gym & Personal Training Studio', activity: 'Strength, Cardio & Coaching' },
    { regex: /car\s*service|engine\s*repair|ac\s*repair|car\s*wash|denting|painting|wheel\s*alignment|garage/, main: 'Automotive & Mobility', type: 'Car Service & Repair Centre', activity: 'Vehicle Servicing & Detailing' },
    { regex: /interior\s*design|modular\s*kitchen|3d\s*visual|turnkey|space\s*planning|wardrobe/, main: 'Home & Design Services', type: 'Interior Design & Turnkey Studio', activity: 'Residential & Commercial Interiors' },
    { regex: /dental|dentist|root\s*canal|aligner|teeth|scaling|implant/, main: 'Healthcare & Medical', type: 'Dental & Orthodontics Clinic', activity: 'Dental Procedures & Preventive Care' },
    { regex: /hotel|resort|suite|room\s*service|check-in|homestay/, main: 'Hospitality & Stays', type: 'Hotel & Guest Stay', activity: 'Rooms, Dining & Guest Hospitality' },
    { regex: /clothing|shirt|jeans|dress|footwear|boutique|saree|kurt[ia]|apparel/, main: 'Retail & Shopping', type: 'Clothing & Fashion Store', activity: 'Apparel Retail & Alterations' },
  ];

  const matchedDomains = domainMatchers.filter((d) => d.regex.test(lower));
  if (matchedDomains.length > 0) {
    mainCategory = matchedDomains[0].main;
    customBusinessType = matchedDomains[0].type;
    for (const m of matchedDomains.slice(1)) {
      if (!secondaryActivities.includes(m.activity)) {
        secondaryActivities.push(m.activity);
      }
    }
  } else {
    // Extract custom business phrase from "We operate a <X> offering..." or "We are a <X>..."
    const customMatch = rawText.match(
      /\b(?:we\s+(?:operate|run|are|manage)\s+(?:a|an)\s+|specialized\s+in\s+)([A-Za-z0-9\s,&-]{4,55}?)(?:\s+(?:offering|providing|that|where|with|in\b)|[.,;]|$)/i,
    );
    if (customMatch && customMatch[1].trim().length >= 3) {
      const formatted = customMatch[1]
        .trim()
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
      customBusinessType = formatted;
      mainCategory = formatted;
    }
  }

  // Extract comma / bullet / clause phrases
  const rawPhrases: string[] = [];
  const listTriggerRegex =
    /(?:offering|offers|provide|providing|include|includes|products\s*[:\-]|services\s*[:\-]|menu\s*[:\-]|specialize\s+in|selling|sell|such\s+as)\s+([^.!?\n]+)/gi;
  let m: RegExpExecArray | null;
  while ((m = listTriggerRegex.exec(rawText)) !== null) {
    const parts = m[1]
      .split(/,|;|\band\b|\bplus\b|\|/i)
      .map((s) => s.replace(/^[\s•\-*]+|[\s.]+$/g, '').trim())
      .filter((s) => s.length >= 3 && s.length <= 65);
    rawPhrases.push(...parts);
  }

  // Also extract bulleted or newline-colon lines (e.g. from menus/brochures)
  for (const line of rawText.split(/\n+/)) {
    const cleanLine = line.replace(/^[\s•\-*\d.)]+/, '').trim();
    if (cleanLine.length >= 3 && cleanLine.length <= 65 && !cleanLine.includes('http')) {
      if (/^[A-Z0-9]/.test(cleanLine) && cleanLine.split(/\s+/).length <= 7) {
        rawPhrases.push(cleanLine);
      }
    }
  }

  const serviceSignalRegex =
    /\b(repair|repairs|assembly|upgrade|upgrades|support|service|servicing|consultation|treatment|haircut|coloring|colouring|spa|botox|keratin|massage|facial|cleaning|washing|denting|painting|diagnostics|dine-in|takeaway|delivery|catering|stitching|alteration|installation|design|planning|visualization|training|coaching|classes|prototyping|engraving|calibration|recovery|checkup|root canal|scaling)\b/i;
  const amenitySignalRegex =
    /\b(wi-?fi|parking|valet|air\s*condition|ac\s+seating|waiting\s*area|wheelchair|washroom|changing\s*room|trial\s*room|locker|elevator|lift|outdoor\s*seating)\b/i;
  const staffLineRegex =
    /\b([A-Z][a-z]{2,20}(?:\s+[A-Z][a-z]{2,20})?)\s*[–—\-:]\s*((?:head\s+chef|chef|manager|stylist|colour\s*specialist|barber|trainer|instructor|coach|mechanic|service\s*advisor|technician|doctor|dentist|designer|architect|executive|consultant|specialist)[A-Za-z\s]{0,30})/g;

  const products: KnowledgeProductItem[] = [];
  const services: KnowledgeServiceItem[] = [];
  const specialties: KnowledgeAttributeItem[] = [];
  const amenities: KnowledgeAttributeItem[] = [];
  const staffMembers: StaffMemberProfile[] = [];

  const seenNames = new Set<string>();

  let sm: RegExpExecArray | null;
  while ((sm = staffLineRegex.exec(rawText)) !== null && staffMembers.length < 15) {
    const fullName = sm[1].trim();
    const designation = sm[2].trim();
    const key = fullName.toLowerCase();
    if (!seenNames.has(`staff:${key}`)) {
      seenNames.add(`staff:${key}`);
      staffMembers.push({
        id: makeExtractedId('staff', staffMembers.length, fullName),
        fullName,
        designation,
        specializations: [],
        assignedServiceIds: [],
        active: true,
        customerFacing: true,
        source: input.sourceType,
        confidenceScore: 0.84,
        verificationStatus: 'ai_suggested',
        updatedAt: nowIso,
      });
    }
  }

  for (const phrase of rawPhrases) {
    const normalized = phrase
      .replace(/\s+/g, ' ')
      .replace(/^(?:a|an|the|our|fresh|custom)\s+/i, (match) =>
        /custom/i.test(match) ? match : '',
      )
      .trim();
    if (normalized.length < 3) continue;
    const key = normalized.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);

    const priceMatch = normalized.match(/(₹\s?\d[\d,]*|\bRs\.?\s?\d[\d,]*)/i);
    const priceLabel = priceMatch ? priceMatch[1].trim() : undefined;
    const titleCased = normalized
      .replace(/(₹\s?\d[\d,]*|\bRs\.?\s?\d[\d,]*)/gi, '')
      .replace(/[-–:]+$/, '')
      .trim()
      .replace(/\b[a-z]/g, (c) => c.toUpperCase());

    if (!titleCased || titleCased.length < 2) continue;

    if (amenitySignalRegex.test(titleCased)) {
      amenities.push({
        id: makeExtractedId('amen', amenities.length, titleCased),
        name: titleCased,
        kind: 'amenity',
        active: true,
        source: input.sourceType,
        confidenceScore: 0.85,
        verificationStatus: 'ai_suggested',
        updatedAt: nowIso,
      });
    } else if (serviceSignalRegex.test(titleCased)) {
      services.push({
        id: makeExtractedId('svc', services.length, titleCased),
        name: titleCased,
        category: 'Extracted Services',
        serviceKind: /repair|upgrade|recovery/i.test(titleCased)
          ? 'repair'
          : /consult|design|planning/i.test(titleCased)
            ? 'consultation'
            : /dine|takeaway|delivery/i.test(titleCased)
              ? 'dining'
              : /train|workout|yoga/i.test(titleCased)
                ? 'training'
                : 'treatment',
        ...(priceLabel ? { priceLabel } : {}),
        assignedStaffIds: [],
        active: true,
        source: input.sourceType,
        confidenceScore: 0.86,
        verificationStatus: 'ai_suggested',
        updatedAt: nowIso,
      });
    } else {
      products.push({
        id: makeExtractedId('prod', products.length, titleCased),
        name: titleCased,
        category: 'Extracted Products',
        ...(priceLabel ? { priceLabel } : {}),
        active: true,
        source: input.sourceType,
        confidenceScore: 0.84,
        verificationStatus: 'ai_suggested',
        updatedAt: nowIso,
      });
    }
  }

  if (products.length > 0 && services.length > 0 && !secondaryActivities.includes('Products & Services Hybrid')) {
    secondaryActivities.push('Retail Products & Specialized Services');
  }

  if (specialties.length === 0) {
    const topSpecialties = [...services.slice(0, 2), ...products.slice(0, 2)].map((x) => x.name);
    topSpecialties.forEach((spName, idx) => {
      specialties.push({
        id: makeExtractedId('spec', idx, spName),
        name: spName,
        kind: 'specialty',
        active: true,
        source: input.sourceType,
        confidenceScore: 0.76,
        verificationStatus: 'ai_suggested',
        updatedAt: nowIso,
      });
    });
  }

  // Build specific, deduplicated deterministic classification (used only when Gemini API key is absent/offline)
  const inferredSubs: string[] = [...secondaryActivities];
  let inferredPrimary = customBusinessType;
  const inferredTerms: string[] = [];

  if (/\b(cricket|badminton|football|racket|tennis|sports?\s*(equipment|gear|goods|shop|store|shoes?)|sportswear|activewear|gym\s*accessories|nike|puma|adidas|yonex)\b/i.test(lower)) {
    inferredPrimary = 'Sports Equipment & Gear Retailer';
    if (/\bcricket\b/i.test(lower)) {
      inferredSubs.push('Cricket Equipment & Accessories');
      inferredTerms.push('bat balance', 'cricket kit', 'batting gloves');
    }
    if (/\b(badminton|racket|racquet|shuttle|yonex)\b/i.test(lower)) {
      inferredSubs.push('Badminton & Racket Equipment');
      inferredTerms.push('racket stringing', 'grip feel', 'shuttlecock quality');
    }
    if (/\bfootball|soccer|studs|cleats\b/i.test(lower)) {
      inferredSubs.push('Football Equipment');
      inferredTerms.push('football grip', 'match ball quality');
    }
    if (/\b(sportswear|activewear|jersey|tracksuit|apparel|t-?shirt|shorts)\b/i.test(lower)) {
      inferredSubs.push('Sportswear & Athletic Apparel');
      inferredTerms.push('breathable fabric', 'athletic fit');
    }
    if (/\b(shoes?|sneakers?|footwear|running\s*shoes?)\b/i.test(lower)) {
      inferredSubs.push('Sports Footwear');
      inferredTerms.push('shoe cushioning', 'sizing fit');
    }
    if (/\b(gym\s*accessor(?:y|ies)|dumbbells?|resistance\s*bands?|fitness\s*(?:gear|equip(?:ment)?|accessor(?:y|ies))|yoga\s*mats?)\b/i.test(lower)) {
      inferredSubs.push('Fitness Equipment & Accessories');
      inferredTerms.push('training gear', 'workout durability');
    }
    // Strip redundant generic/coaching labels for a sports retail shop (unless explicitly a workout gym/academy)
    const isExplicitGymClub = /\b(gym\s*(?:membership|club|studio)|personal\s*train|crossfit|workout\s*classes|coaching\s*batch)\b/i.test(lower);
    const filteredSubs = inferredSubs.filter(
      (s) =>
        !/^branded sportswear, footwear & gear$/i.test(s) &&
        (isExplicitGymClub || !/^strength,\s*cardio\s*&\s*coaching$/i.test(s)),
    );
    inferredSubs.length = 0;
    inferredSubs.push(...filteredSubs);
  } else if (/\b(cake|bakery|pastry|bread|puff|cookie|rusk|croissant)\b/i.test(lower)) {
    const hasCake = /\bcakes?\b/i.test(lower);
    const hasBakery = /\b(bakery|bread|puff|cookie|rusk|croissant|khari|buns?)\b/i.test(lower);
    if (hasCake && hasBakery) {
      inferredPrimary = 'Cake Shop & Artisan Bakery';
      inferredSubs.push('Custom & Celebration Cakes', 'Fresh Breads & Bakery Items');
      inferredTerms.push('custom cake finish', 'fresh bake aroma', 'eggless options');
    } else if (hasCake) {
      inferredPrimary = 'Custom Cake Shop';
      inferredSubs.push('Birthday & Celebration Cakes', 'Pastries & Desserts');
      inferredTerms.push('custom design', 'sponge freshness', 'eggless cakes');
    } else {
      inferredPrimary = 'Artisan Bakery';
      inferredSubs.push('Fresh Breads & Buns', 'Savouries, Puffs & Cookies');
      inferredTerms.push('oven-fresh bakes', 'flaky crust');
    }
  } else {
    // Derive up to 5 clean subcategories from extracted products/services when none matched above
    for (const p of products.slice(0, 3)) inferredSubs.push(p.name);
    for (const s of services.slice(0, 2)) inferredSubs.push(s.name);
  }

  for (const sp of specialties.slice(0, 5)) inferredTerms.push(sp.name.toLowerCase());

  const validatedClass = validateAndDedupeClassification(
    {
      primaryCategory: inferredPrimary,
      subcategories: inferredSubs,
      industryTerminology: inferredTerms,
      reviewContextSummary: `${(input.businessName || '').trim() || inferredPrimary} specializes in ${[inferredPrimary, ...inferredSubs.slice(0, 3)].join(', ')}.`,
      confidenceScore: matchedDomains.length > 0 ? 0.84 : 0.72,
    },
    inferredPrimary,
  );

  const resolvedCustomType = validatedClass.primaryCategory;
  const resolvedSecondary = validatedClass.subcategories;

  const legacyCategory = mapToClosestLegacyCategory({
    mainCategory,
    customBusinessType: resolvedCustomType,
    businessDescription: rawText,
  });

  const cleanBizName = (input.businessName || '').trim() || resolvedCustomType;
  const uiConfiguration = buildDynamicDashboardConfig({
    businessName: cleanBizName,
    mainCategory,
    customBusinessType: resolvedCustomType,
    secondaryActivities: resolvedSecondary,
    businessDescription: rawText,
    products,
    services,
    staffMembers,
  });

  const aiClassification: AiBusinessClassification = {
    primaryCategory: validatedClass.primaryCategory,
    subcategories: validatedClass.subcategories,
    description: rawText.slice(0, 800),
    industryTerminology: validatedClass.industryTerminology,
    reviewContextSummary: validatedClass.reviewContextSummary,
    sourceDescriptionHash: computeClassificationSourceHash({
      businessName: cleanBizName,
      description: rawText,
      products: products.map((p) => p.name),
      services: services.map((s) => s.name),
    }),
    source: input.sourceType,
    model: 'deterministic-fallback',
    confidenceScore: validatedClass.confidenceScore,
    status: 'classified',
    classifiedAt: nowIso,
    confirmedByOwner: false,
  };

  return {
    businessIdentity: {
      businessName: cleanBizName,
      mainCategory,
      legacyCategory,
      customBusinessType: resolvedCustomType,
      secondaryActivities: resolvedSecondary,
      businessDescription: rawText.slice(0, 800),
      locality: (input.locality || '').trim(),
      city: (input.city || '').trim(),
      targetCustomers: ['Local Residents', 'Walk-in & Repeat Customers'],
    },
    aiClassification,
    products: products.slice(0, 25),
    services: services.slice(0, 25),
    staffMembers: staffMembers.slice(0, 15),
    specialties: specialties.slice(0, 12),
    amenities: amenities.slice(0, 12),
    experienceAttributes: [],
    uniqueSellingPoints: specialties.slice(0, 4).map((s) => s.name),
    uiConfiguration,
    informationSource: {
      id: `src_${Date.now().toString(36)}`,
      sourceType: input.sourceType,
      label: input.sourceLabel,
      ...(input.sourceRef ? { urlOrFilename: input.sourceRef } : {}),
      extractedAt: nowIso,
      itemCount: products.length + services.length + staffMembers.length + specialties.length + amenities.length,
    },
    usedAiModel: 'deterministic-fallback',
  };
}

const EXTRACTION_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    businessName: { type: Type.STRING },
    primaryCategory: { type: Type.STRING },
    subcategories: { type: Type.ARRAY, items: { type: Type.STRING } },
    industryTerminology: { type: Type.ARRAY, items: { type: Type.STRING } },
    reviewContextSummary: { type: Type.STRING },
    confidenceScore: { type: Type.NUMBER },
    mainCategory: { type: Type.STRING },
    customBusinessType: { type: Type.STRING },
    secondaryActivities: { type: Type.ARRAY, items: { type: Type.STRING } },
    businessDescription: { type: Type.STRING },
    targetCustomers: { type: Type.ARRAY, items: { type: Type.STRING } },
    uniqueSellingPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
    products: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          category: { type: Type.STRING },
          description: { type: Type.STRING },
          variations: { type: Type.ARRAY, items: { type: Type.STRING } },
          priceLabel: { type: Type.STRING },
          confidenceScore: { type: Type.NUMBER },
        },
        required: ['name', 'category'],
      },
    },
    services: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          category: { type: Type.STRING },
          description: { type: Type.STRING },
          durationLabel: { type: Type.STRING },
          priceLabel: { type: Type.STRING },
          confidenceScore: { type: Type.NUMBER },
        },
        required: ['name', 'category'],
      },
    },
    staffMembers: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          fullName: { type: Type.STRING },
          designation: { type: Type.STRING },
          department: { type: Type.STRING },
          specializations: { type: Type.ARRAY, items: { type: Type.STRING } },
          confidenceScore: { type: Type.NUMBER },
        },
        required: ['fullName', 'designation'],
      },
    },
    specialties: { type: Type.ARRAY, items: { type: Type.STRING } },
    amenities: { type: Type.ARRAY, items: { type: Type.STRING } },
    experienceAttributes: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    'primaryCategory',
    'subcategories',
    'mainCategory',
    'customBusinessType',
    'products',
    'services',
    'specialties',
    'amenities',
  ],
};

async function runGeminiStructuredExtraction(params: {
  parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }>;
  strictGemini?: boolean;
  existingClassification?: Partial<Pick<AiBusinessClassification, 'primaryCategory' | 'subcategories'>>;
  fallbackInput: {
    businessName?: string;
    description: string;
    locality?: string;
    city?: string;
    sourceType: InformationSourceType;
    sourceLabel: string;
    sourceRef?: string;
  };
}): Promise<ExtractedBusinessIntelligence> {
  const deterministic = analyzeRawBusinessTextDeterministically(params.fallbackInput);
  const geminiKey = getGeminiKey();
  if (!geminiKey || geminiKey === 'MY_GEMINI_API_KEY') {
    if (params.existingClassification) {
      deterministic.classificationDiff = reconcileBusinessClassification(
        {
          primaryCategory: params.existingClassification.primaryCategory || '',
          subcategories: params.existingClassification.subcategories || [],
        },
        deterministic.aiClassification!,
      );
    }
    return deterministic;
  }

  try {
    const ai = new GoogleGenAI({ apiKey: geminiKey });
    const systemInstruction = [
      'You are the ReviewFlow 2.0 AI Business Classification & Understanding Engine.',
      'Analyze the provided business information (natural-language description, website content, or uploaded menu/catalogue/document) and classify the business dynamically.',
      'DYNAMIC CLASSIFICATION RULES:',
      '1. Generate an exact, accurate, business-specific `primaryCategory` (e.g. "Sports Equipment & Gear Retailer", "Custom Birthday Cake Studio", "Multi-Specialty Dental Clinic", "Laptop Sales & Chip-Level Repair"). NEVER force the business into a generic predefined bucket like "Other", "General", or "Fitness & Sports" for a retail sports shop.',
      '2. Generate 2–10 clean, distinct, non-repetitive `subcategories` reflecting what the business ACTUALLY sells or does (e.g. for cricket, badminton, football, shoes, gym accessories, sportswear → ["Cricket Equipment & Accessories", "Badminton & Racket Equipment", "Football Equipment", "Sports Footwear", "Fitness Equipment & Accessories", "Sportswear & Athletic Apparel"]). NEVER repeat `primaryCategory` inside `subcategories`, and NEVER include irrelevant, overly broad, or duplicate items.',
      '3. Set `customBusinessType` equal to `primaryCategory` and `secondaryActivities` equal to `subcategories`. Set `mainCategory` to the concise parent industry label.',
      '4. Provide `industryTerminology` (4–12 domain-specific terms customers naturally mention in reviews, such as "bat balance", "racket stringing", "cushioning fit", "eggless sponge") and a 1–2 sentence `reviewContextSummary` describing the business factually for review generation context.',
      '5. Strictly separate physical/menu/digital Products from Services, Specialties, and Amenities (e.g., Wi-Fi, Parking, AC, Trial Rooms are Amenities — NOT Services).',
      '6. Extract prices ONLY when explicitly stated in the input — NEVER invent prices.',
      '7. Extract staffMembers ONLY when real person names and roles are explicitly present in the input — NEVER invent employee names, titles, or qualifications.',
      '8. Assign realistic `confidenceScore` values between 0.55 and 0.96.',
    ].join('\n');

    const modelId = cleanEnvSecret(process.env.GEMINI_MODEL) || 'gemini-2.5-flash';
    const response = await ai.models.generateContent({
      model: modelId,
      contents: [{ role: 'user', parts: params.parts }],
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: EXTRACTION_RESPONSE_SCHEMA,
        temperature: 0.2,
      },
    });

    const parsed = JSON.parse(response.text || '{}') as Record<string, unknown>;
    const nowIso = new Date().toISOString();
    const srcType = params.fallbackInput.sourceType;

    const aiProducts: KnowledgeProductItem[] = Array.isArray(parsed.products)
      ? parsed.products
          .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object' && typeof p.name === 'string'))
          .slice(0, 30)
          .map((p, idx) => {
            const conf = typeof p.confidenceScore === 'number' ? Math.min(0.98, Math.max(0.5, p.confidenceScore)) : 0.85;
            return {
              id: makeExtractedId('prod', idx, String(p.name)),
              name: String(p.name).trim().slice(0, 80),
              category: String(p.category || 'General').trim().slice(0, 60),
              ...(typeof p.description === 'string' && p.description.trim()
                ? { description: p.description.trim().slice(0, 200) }
                : {}),
              ...(Array.isArray(p.variations) && p.variations.length > 0
                ? { variations: p.variations.map(String).slice(0, 10) }
                : {}),
              ...(typeof p.priceLabel === 'string' && p.priceLabel.trim()
                ? { priceLabel: p.priceLabel.trim().slice(0, 40) }
                : {}),
              active: true,
              source: srcType,
              confidenceScore: conf,
              verificationStatus: makeConfidenceStatus(conf),
              updatedAt: nowIso,
            };
          })
      : deterministic.products;

    const aiServices: KnowledgeServiceItem[] = Array.isArray(parsed.services)
      ? parsed.services
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object' && typeof s.name === 'string'))
          .slice(0, 30)
          .map((s, idx) => {
            const conf = typeof s.confidenceScore === 'number' ? Math.min(0.98, Math.max(0.5, s.confidenceScore)) : 0.85;
            return {
              id: makeExtractedId('svc', idx, String(s.name)),
              name: String(s.name).trim().slice(0, 80),
              category: String(s.category || 'Services').trim().slice(0, 60),
              ...(typeof s.description === 'string' && s.description.trim()
                ? { description: s.description.trim().slice(0, 200) }
                : {}),
              ...(typeof s.durationLabel === 'string' && s.durationLabel.trim()
                ? { durationLabel: s.durationLabel.trim().slice(0, 40) }
                : {}),
              ...(typeof s.priceLabel === 'string' && s.priceLabel.trim()
                ? { priceLabel: s.priceLabel.trim().slice(0, 40) }
                : {}),
              assignedStaffIds: [],
              active: true,
              source: srcType,
              confidenceScore: conf,
              verificationStatus: makeConfidenceStatus(conf),
              updatedAt: nowIso,
            };
          })
      : deterministic.services;

    const aiStaff: StaffMemberProfile[] = Array.isArray(parsed.staffMembers)
      ? parsed.staffMembers
          .filter((st): st is Record<string, unknown> => Boolean(st && typeof st === 'object' && typeof st.fullName === 'string'))
          .slice(0, 20)
          .map((st, idx) => {
            const conf = typeof st.confidenceScore === 'number' ? Math.min(0.95, Math.max(0.5, st.confidenceScore)) : 0.8;
            return {
              id: makeExtractedId('staff', idx, String(st.fullName)),
              fullName: String(st.fullName).trim().slice(0, 80),
              designation: String(st.designation || 'Team Member').trim().slice(0, 80),
              ...(typeof st.department === 'string' && st.department.trim()
                ? { department: st.department.trim().slice(0, 60) }
                : {}),
              specializations: Array.isArray(st.specializations)
                ? st.specializations.map(String).slice(0, 8)
                : [],
              assignedServiceIds: [],
              active: true,
              customerFacing: true,
              source: srcType,
              confidenceScore: conf,
              verificationStatus: makeConfidenceStatus(conf),
              updatedAt: nowIso,
            };
          })
      : deterministic.staffMembers;

    const toAttrList = (rawArr: unknown, kind: KnowledgeAttributeItem['kind'], prefix: string): KnowledgeAttributeItem[] =>
      Array.isArray(rawArr)
        ? rawArr
            .map((v) => String(v || '').trim())
            .filter((v) => v.length >= 2)
            .slice(0, 15)
            .map((name, idx) => ({
              id: makeExtractedId(prefix, idx, name),
              name: name.slice(0, 80),
              kind,
              active: true,
              source: srcType,
              confidenceScore: 0.82,
              verificationStatus: 'ai_suggested',
              updatedAt: nowIso,
            }))
        : [];

    const mainCategory = String(parsed.mainCategory || deterministic.businessIdentity.mainCategory).trim();
    const rawPrimaryCategory = String(
      parsed.primaryCategory || parsed.customBusinessType || deterministic.businessIdentity.customBusinessType,
    ).trim();
    const rawSubcategories = Array.isArray(parsed.subcategories) && parsed.subcategories.length > 0
      ? parsed.subcategories
      : Array.isArray(parsed.secondaryActivities) && parsed.secondaryActivities.length > 0
        ? parsed.secondaryActivities
        : deterministic.businessIdentity.secondaryActivities;

    const validatedClass = validateAndDedupeClassification(
      {
        primaryCategory: rawPrimaryCategory,
        subcategories: rawSubcategories,
        industryTerminology: parsed.industryTerminology,
        reviewContextSummary: parsed.reviewContextSummary,
        confidenceScore: parsed.confidenceScore,
      },
      deterministic.businessIdentity.customBusinessType,
    );

    const customBusinessType = validatedClass.primaryCategory;
    const secondaryActivities = validatedClass.subcategories;
    const businessDescription = String(
      parsed.businessDescription || params.fallbackInput.description || '',
    )
      .trim()
      .slice(0, 800);

    const legacyCategory = mapToClosestLegacyCategory({
      mainCategory,
      customBusinessType,
      businessDescription,
    });

    const businessName =
      (params.fallbackInput.businessName || '').trim() ||
      String(parsed.businessName || '').trim() ||
      deterministic.businessIdentity.businessName;

    const specialties = toAttrList(parsed.specialties, 'specialty', 'spec');
    const amenities = toAttrList(parsed.amenities, 'amenity', 'amen');
    const experienceAttributes = toAttrList(parsed.experienceAttributes, 'experience', 'exp');

    const uiConfiguration = buildDynamicDashboardConfig({
      businessName,
      mainCategory,
      customBusinessType,
      secondaryActivities,
      businessDescription,
      products: aiProducts,
      services: aiServices,
      staffMembers: aiStaff,
    });

    const aiClassification: AiBusinessClassification = {
      primaryCategory: validatedClass.primaryCategory,
      subcategories: validatedClass.subcategories,
      description: businessDescription,
      industryTerminology: validatedClass.industryTerminology,
      reviewContextSummary:
        validatedClass.reviewContextSummary ||
        `${businessName} specializes in ${[validatedClass.primaryCategory, ...validatedClass.subcategories.slice(0, 3)].join(', ')}.`,
      sourceDescriptionHash: computeClassificationSourceHash({
        businessName,
        description: params.fallbackInput.description || businessDescription,
        products: aiProducts.map((p) => p.name),
        services: aiServices.map((s) => s.name),
      }),
      source: srcType,
      model: modelId,
      confidenceScore: validatedClass.confidenceScore,
      status: 'classified',
      classifiedAt: nowIso,
      confirmedByOwner: false,
    };

    const classificationDiff = params.existingClassification
      ? reconcileBusinessClassification(
          {
            primaryCategory: params.existingClassification.primaryCategory || '',
            subcategories: params.existingClassification.subcategories || [],
          },
          aiClassification,
        )
      : undefined;

    return {
      businessIdentity: {
        businessName,
        mainCategory,
        legacyCategory,
        customBusinessType,
        secondaryActivities,
        businessDescription,
        locality: (params.fallbackInput.locality || '').trim(),
        city: (params.fallbackInput.city || '').trim(),
        targetCustomers: Array.isArray(parsed.targetCustomers)
          ? parsed.targetCustomers.map(String).slice(0, 6)
          : deterministic.businessIdentity.targetCustomers,
      },
      aiClassification,
      ...(classificationDiff ? { classificationDiff } : {}),
      products: aiProducts,
      services: aiServices,
      staffMembers: aiStaff,
      specialties: specialties.length > 0 ? specialties : deterministic.specialties,
      amenities,
      experienceAttributes,
      uniqueSellingPoints: Array.isArray(parsed.uniqueSellingPoints)
        ? parsed.uniqueSellingPoints.map(String).slice(0, 6)
        : deterministic.uniqueSellingPoints,
      uiConfiguration,
      informationSource: {
        id: `src_${Date.now().toString(36)}`,
        sourceType: srcType,
        label: params.fallbackInput.sourceLabel,
        ...(params.fallbackInput.sourceRef ? { urlOrFilename: params.fallbackInput.sourceRef } : {}),
        extractedAt: nowIso,
        itemCount:
          aiProducts.length +
          aiServices.length +
          aiStaff.length +
          specialties.length +
          amenities.length,
      },
      usedAiModel: modelId,
    };
  } catch (err) {
    if (params.strictGemini) {
      throw err instanceof Error
        ? err
        : new Error('Gemini classification failed. Existing business categories were kept.');
    }
    return deterministic;
  }
}

export async function processBusinessIntelligenceRequest(
  body: Partial<BusinessIntelligenceRequest>,
): Promise<{ status: number; data: Record<string, unknown> }> {
  const action = body.action;
  const businessName = typeof body.businessName === 'string' ? body.businessName.trim().slice(0, 120) : '';
  const locality = typeof body.locality === 'string' ? body.locality.trim().slice(0, 120) : '';
  const city = typeof body.city === 'string' ? body.city.trim().slice(0, 120) : '';

  if (action === 'classify_business') {
    const description = typeof body.description === 'string' ? body.description.trim().slice(0, 5000) : '';
    if (description.length < 10) {
      return {
        status: 400,
        data: { error: 'Please describe your business in at least a short sentence so AI can classify it accurately.' },
      };
    }

    const extraProducts = Array.isArray(body.products)
      ? body.products.map((p) => String(p || '').trim()).filter(Boolean).slice(0, 25)
      : [];
    const extraServices = Array.isArray(body.services)
      ? body.services.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 25)
      : [];
    const extraSpecialties = Array.isArray(body.specialties)
      ? body.specialties.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 15)
      : [];
    const extraAmenities = Array.isArray(body.amenities)
      ? body.amenities.map((a) => String(a || '').trim()).filter(Boolean).slice(0, 15)
      : [];
    const existingClassification =
      body.existingClassification && typeof body.existingClassification === 'object'
        ? {
            primaryCategory:
              typeof body.existingClassification.primaryCategory === 'string'
                ? body.existingClassification.primaryCategory.trim().slice(0, 120)
                : '',
            subcategories: Array.isArray(body.existingClassification.subcategories)
              ? body.existingClassification.subcategories.map(String).filter(Boolean).slice(0, 12)
              : [],
          }
        : undefined;

    try {
      const intelligence = await runGeminiStructuredExtraction({
        strictGemini: true,
        existingClassification,
        parts: [
          {
            text: [
              businessName ? `Business Name: ${businessName}` : '',
              locality || city ? `Location: ${[locality, city].filter(Boolean).join(', ')}` : '',
              `Business Description:\n${description}`,
              extraProducts.length > 0 ? `Existing Products: ${extraProducts.join(', ')}` : '',
              extraServices.length > 0 ? `Existing Services: ${extraServices.join(', ')}` : '',
              extraSpecialties.length > 0 ? `Existing Specialties: ${extraSpecialties.join(', ')}` : '',
              extraAmenities.length > 0 ? `Existing Facilities/Amenities: ${extraAmenities.join(', ')}` : '',
              existingClassification?.primaryCategory
                ? `Previous Classification (update any categories that are no longer relevant, keep relevant ones, add newly identified ones, avoid duplicates): Primary="${existingClassification.primaryCategory}", Subcategories=[${(existingClassification.subcategories || []).join(', ')}]`
                : '',
            ]
              .filter(Boolean)
              .join('\n\n'),
          },
        ],
        fallbackInput: {
          businessName,
          description: [
            description,
            extraProducts.length > 0 ? `Products: ${extraProducts.join(', ')}` : '',
            extraServices.length > 0 ? `Services: ${extraServices.join(', ')}` : '',
          ]
            .filter(Boolean)
            .join('\n'),
          locality,
          city,
          sourceType: 'ai_description',
          sourceLabel: 'Gemini Dynamic Classification',
        },
      });

      return {
        status: 200,
        data: {
          intelligence,
          classification: intelligence.aiClassification,
          diff: intelligence.classificationDiff,
        },
      };
    } catch (err) {
      return {
        status: 502,
        data: {
          error:
            err instanceof Error
              ? `AI classification could not complete (${err.message.slice(0, 140)}). Your previous saved categories were preserved.`
              : 'AI classification is temporarily unavailable. Your previous saved categories were preserved.',
        },
      };
    }
  }

  if (action === 'analyze_description') {
    const description = typeof body.description === 'string' ? body.description.trim().slice(0, 5000) : '';
    if (description.length < 10) {
      return {
        status: 400,
        data: { error: 'Please enter at least a short sentence describing your business operations.' },
      };
    }

    const intelligence = await runGeminiStructuredExtraction({
      parts: [
        {
          text: [
            businessName ? `Business Name: ${businessName}` : '',
            locality || city ? `Location: ${[locality, city].filter(Boolean).join(', ')}` : '',
            `Owner Business Description:\n${description}`,
          ]
            .filter(Boolean)
            .join('\n\n'),
        },
      ],
      fallbackInput: {
        businessName,
        description,
        locality,
        city,
        sourceType: 'ai_description',
        sourceLabel: 'Natural-Language Business Description',
      },
    });

    return { status: 200, data: { intelligence } };
  }

  if (action === 'import_website') {
    const rawUrl = typeof body.websiteUrl === 'string' ? body.websiteUrl.trim() : '';
    const ssrfCheck = await validatePublicHttpUrlAgainstSsrf(rawUrl);
    if (!ssrfCheck.ok) {
      return { status: 400, data: { error: ssrfCheck.error } };
    }

    try {
      const home = await fetchPublicPageSafely(ssrfCheck.normalizedUrl);
      const homeSignals = extractStructuredSignalsFromHtml(home.html, home.finalUrl);

      const subpageSnippets: string[] = [];
      for (const subUrl of homeSignals.internalSublinks.slice(0, 2)) {
        try {
          const sub = await fetchPublicPageSafely(subUrl);
          const sig = extractStructuredSignalsFromHtml(sub.html, sub.finalUrl);
          subpageSnippets.push(
            `Subpage (${subUrl.pathname}) — ${sig.title}:\nHeadings: ${sig.headings.slice(0, 12).join(' | ')}\nItems: ${sig.listItems.slice(0, 20).join(' | ')}\nExcerpt: ${sig.bodyExcerpt.slice(0, 1500)}`,
          );
        } catch {
          // Ignore individual subpage timeouts
        }
      }

      const combinedCorpus = [
        `Website URL: ${home.finalUrl.toString()}`,
        homeSignals.title ? `Page Title: ${homeSignals.title}` : '',
        homeSignals.metaDescription ? `Meta Description: ${homeSignals.metaDescription}` : '',
        homeSignals.headings.length > 0 ? `Headings: ${homeSignals.headings.join(' | ')}` : '',
        homeSignals.listItems.length > 0 ? `Menu / Catalogue Items: ${homeSignals.listItems.join(', ')}` : '',
        `Homepage Content: ${homeSignals.bodyExcerpt.slice(0, 2500)}`,
        ...subpageSnippets,
      ]
        .filter(Boolean)
        .join('\n\n');

      const intelligence = await runGeminiStructuredExtraction({
        parts: [{ text: combinedCorpus }],
        fallbackInput: {
          businessName: businessName || homeSignals.title.split(/[|\-–]/)[0]?.trim(),
          description: [
            homeSignals.metaDescription,
            homeSignals.listItems.length > 0 ? `Offering ${homeSignals.listItems.slice(0, 18).join(', ')}.` : '',
            homeSignals.bodyExcerpt.slice(0, 1200),
          ]
            .filter(Boolean)
            .join(' '),
          locality,
          city,
          sourceType: 'website_import',
          sourceLabel: `Website Import (${home.finalUrl.hostname})`,
          sourceRef: home.finalUrl.toString(),
        },
      });

      return { status: 200, data: { intelligence } };
    } catch (err) {
      return {
        status: 422,
        data: {
          error:
            err instanceof Error
              ? `Could not extract website content: ${err.message}`
              : 'Unable to fetch public website content.',
        },
      };
    }
  }

  if (action === 'extract_documents') {
    const docs = Array.isArray(body.documents) ? body.documents.slice(0, 5) : [];
    if (docs.length === 0) {
      return { status: 400, data: { error: 'Please attach at least one document, menu image, or PDF.' } };
    }

    const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
    const textAccumulator: string[] = [];
    const fileNames: string[] = [];

    for (const docItem of docs) {
      const mime = (docItem.mimeType || '').toLowerCase().trim();
      if (!ALLOWED_DOCUMENT_MIMES.has(mime)) {
        return {
          status: 400,
          data: {
            error: `Unsupported file type "${mime || docItem.fileName}". Allowed: PDF, PNG, JPEG, WebP, TXT, CSV.`,
          },
        };
      }
      fileNames.push((docItem.fileName || 'document').slice(0, 80));

      if (typeof docItem.textContent === 'string' && docItem.textContent.trim()) {
        const snippet = docItem.textContent.trim().slice(0, 12_000);
        textAccumulator.push(`Document (${docItem.fileName}):\n${snippet}`);
        parts.push({ text: `Uploaded Document (${docItem.fileName}):\n${snippet}` });
      } else if (typeof docItem.base64Data === 'string' && docItem.base64Data.trim()) {
        const strippedBase64 = docItem.base64Data
          .trim()
          .replace(/^data:[^;]+;base64,/, '');
        if (strippedBase64.length > 7_000_000) {
          return {
            status: 413,
            data: { error: `Document "${docItem.fileName}" exceeds the 5 MB per-file upload limit.` },
          };
        }
        if (mime.startsWith('text/')) {
          const decoded = Buffer.from(strippedBase64, 'base64').toString('utf8').slice(0, 12_000);
          textAccumulator.push(decoded);
          parts.push({ text: `Uploaded Document (${docItem.fileName}):\n${decoded}` });
        } else {
          parts.push({
            inlineData: {
              mimeType: mime === 'image/jpg' ? 'image/jpeg' : mime,
              data: strippedBase64,
            },
          });
        }
      }
    }

    parts.unshift({
      text: [
        'Extract all business offerings (products/dishes/items, prices if shown, services, staff members if named, specialties, and amenities) from the uploaded business documents/menus.',
        businessName ? `Business Name: ${businessName}` : '',
        locality || city ? `Location: ${[locality, city].filter(Boolean).join(', ')}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    });

    const intelligence = await runGeminiStructuredExtraction({
      parts,
      fallbackInput: {
        businessName,
        description:
          textAccumulator.join('\n') ||
          (typeof body.description === 'string' ? body.description : '') ||
          `Uploaded business catalogue: ${fileNames.join(', ')}`,
        locality,
        city,
        sourceType: 'document_upload',
        sourceLabel: `Uploaded Documents (${fileNames.join(', ')})`,
        sourceRef: fileNames.join(', '),
      },
    });

    return { status: 200, data: { intelligence } };
  }

  return { status: 400, data: { error: 'Unsupported business intelligence action.' } };
}
