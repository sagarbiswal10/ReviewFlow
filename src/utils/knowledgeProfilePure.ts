import type {
  Business,
  BusinessKnowledgeProfile,
  FeedbackQuestion,
  InformationSourceType,
  KnowledgeAttributeItem,
  KnowledgeProductItem,
  KnowledgeServiceItem,
  PublicStaffOption,
  ReviewLanguage,
  SeoIntelligenceItem,
  StaffMemberProfile,
  VerificationStatus,
} from '../types';
import { buildDynamicDashboardConfig } from './dynamicUiEngine';

function makeItemId(prefix: string, index: number, seedText: string): string {
  const slug = seedText
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 24);
  return `${prefix}_${slug || index}_${index + 1}`;
}

/**
 * Strict Staff Privacy Filter (Part 7.7):
 * - Excludes inactive, non-customer-facing, and unconfirmed (ai_suggested / rejected) staff.
 * - Strips internal `employeeId`, contact details, unverified notes, and avatar blobs.
 */
export function sanitizePublicStaffOptions(
  staffMembers: StaffMemberProfile[] | undefined,
): PublicStaffOption[] {
  if (!Array.isArray(staffMembers)) return [];
  return staffMembers
    .filter(
      (s) =>
        s &&
        s.active !== false &&
        s.customerFacing !== false &&
        s.verificationStatus === 'owner_confirmed' &&
        typeof s.fullName === 'string' &&
        s.fullName.trim().length > 0,
    )
    .slice(0, 30)
    .map((s) => ({
      id: s.id,
      fullName: s.fullName.trim().slice(0, 80),
      designation: (s.designation || 'Team Member').trim().slice(0, 80),
      ...(s.department && s.department.trim()
        ? { department: s.department.trim().slice(0, 60) }
        : {}),
      ...(Array.isArray(s.assignedServiceIds) && s.assignedServiceIds.length > 0
        ? { assignedServiceIds: s.assignedServiceIds.slice(0, 20) }
        : {}),
    }));
}

export function computeOverallVerificationStatus(
  profile: Pick<
    BusinessKnowledgeProfile,
    'products' | 'services' | 'staffMembers' | 'specialties' | 'amenities'
  >,
): 'draft' | 'partially_verified' | 'verified' {
  const allItems = [
    ...profile.products,
    ...profile.services,
    ...profile.staffMembers,
    ...profile.specialties,
    ...profile.amenities,
  ].filter((item) => item.verificationStatus !== 'rejected');

  if (allItems.length === 0) return 'draft';
  const confirmed = allItems.filter((item) => item.verificationStatus === 'owner_confirmed').length;
  if (confirmed === 0) return 'draft';
  if (confirmed === allItems.length) return 'verified';
  return 'partially_verified';
}

export function extractVerifiedSummariesForBusinessSync(profile: BusinessKnowledgeProfile): {
  productsOffered: string[];
  servicesOffered: string[];
  publicStaffOptions: PublicStaffOption[];
  specialtiesSummary: string[];
  amenitiesSummary: string[];
  customBusinessType: string;
  secondaryActivities: string[];
  businessDescription: string;
  knowledgeProfileVersion: number;
} {
  const productsOffered = profile.products
    .filter((p) => p.active !== false && p.verificationStatus === 'owner_confirmed')
    .map((p) => p.name.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 15);

  const servicesOffered = profile.services
    .filter((s) => s.active !== false && s.verificationStatus === 'owner_confirmed')
    .map((s) => s.name.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 15);

  const specialtiesSummary = profile.specialties
    .filter((sp) => sp.active !== false && sp.verificationStatus === 'owner_confirmed')
    .map((sp) => sp.name.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 15);

  const amenitiesSummary = profile.amenities
    .filter((am) => am.active !== false && am.verificationStatus === 'owner_confirmed')
    .map((am) => am.name.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, 15);

  return {
    productsOffered,
    servicesOffered,
    publicStaffOptions: sanitizePublicStaffOptions(profile.staffMembers),
    specialtiesSummary,
    amenitiesSummary,
    customBusinessType: (profile.businessIdentity.customBusinessType || '').trim().slice(0, 120),
    secondaryActivities: (profile.businessIdentity.secondaryActivities || [])
      .map((a) => a.trim().slice(0, 60))
      .filter(Boolean)
      .slice(0, 10),
    businessDescription: (profile.businessDescription || '').trim().slice(0, 800),
    knowledgeProfileVersion: Math.max(1, profile.profileVersion || 1),
  };
}

export function synthesizeFallbackKnowledgeProfile(
  business: Pick<
    Business,
    | 'id'
    | 'ownerId'
    | 'clientEmail'
    | 'name'
    | 'category'
    | 'subcategoryName'
    | 'customBusinessType'
    | 'secondaryActivities'
    | 'businessDescription'
    | 'locality'
    | 'city'
    | 'address'
    | 'website'
    | 'productsOffered'
    | 'servicesOffered'
    | 'businessHighlights'
    | 'seoKeywords'
    | 'seoKeywordsByLanguage'
  >,
  source: InformationSourceType = 'legacy_migration',
): BusinessKnowledgeProfile {
  const nowIso = new Date().toISOString();
  const customType =
    business.customBusinessType?.trim() ||
    business.subcategoryName?.trim() ||
    business.category;

  const products: KnowledgeProductItem[] = (business.productsOffered || []).map((name, idx) => ({
    id: makeItemId('prod', idx, name),
    name,
    category: 'Featured Offerings',
    active: true,
    source,
    confidenceScore: 1,
    verificationStatus: 'owner_confirmed',
    updatedAt: nowIso,
  }));

  const services: KnowledgeServiceItem[] = (business.servicesOffered || []).map((name, idx) => ({
    id: makeItemId('svc', idx, name),
    name,
    category: 'Core Services',
    serviceKind: 'general',
    assignedStaffIds: [],
    active: true,
    source,
    confidenceScore: 1,
    verificationStatus: 'owner_confirmed',
    updatedAt: nowIso,
  }));

  const highlightParts = (business.businessHighlights || '')
    .split(/[,;\n]+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter((s) => {
      if (s.length < 3 || s.length > 48) return false;
      const words = s.split(/\s+/).filter(Boolean);
      if (words.length > 6) return false;
      if (/\.\s+\S|[.…]$/.test(s)) return false;
      if (/\b(is a|are a|offering|provides?|we offer|with experienced|modern salon|located in)\b/i.test(s)) {
        return false;
      }
      return true;
    })
    .slice(0, 10);

  const specialties: KnowledgeAttributeItem[] = highlightParts.map((name, idx) => ({
    id: makeItemId('spec', idx, name),
    name,
    kind: 'specialty',
    active: true,
    source,
    confidenceScore: 1,
    verificationStatus: 'owner_confirmed',
    updatedAt: nowIso,
  }));

  const seoItems: SeoIntelligenceItem[] = [];
  const baseSeo = business.seoKeywords || [];
  baseSeo.forEach((phrase, idx) => {
    seoItems.push({
      id: makeItemId('seo_en', idx, phrase),
      phrase,
      bucket: idx < 3 ? 'primary' : 'secondary',
      language: 'en',
      approved: true,
      source,
    });
  });

  const byLang = business.seoKeywordsByLanguage || {};
  (['hi', 'mr', 'hinglish'] as ReviewLanguage[]).forEach((lang) => {
    (byLang[lang] || []).forEach((phrase, idx) => {
      seoItems.push({
        id: makeItemId(`seo_${lang}`, idx, phrase),
        phrase,
        bucket: idx < 2 ? 'primary' : 'localSearchPhrases',
        language: lang,
        approved: true,
        source,
      });
    });
  });

  const uiConfiguration = buildDynamicDashboardConfig({
    businessName: business.name,
    mainCategory: business.category,
    customBusinessType: customType,
    secondaryActivities: business.secondaryActivities,
    businessDescription: business.businessDescription,
    products,
    services,
    staffMembers: [],
  });

  return {
    businessId: business.id,
    ownerId: business.ownerId,
    clientEmail: business.clientEmail || '',
    profileVersion: 1,
    businessIdentity: {
      businessName: business.name,
      mainCategory: business.category,
      customBusinessType: customType,
      secondaryActivities: business.secondaryActivities || [],
      locality: business.locality || '',
      city: business.city || '',
      address: business.address || '',
      websiteUrl: business.website || '',
      targetCustomers: [],
      gbpStatus: 'not_connected_coming_soon',
    },
    businessDescription: business.businessDescription || '',
    categories: [business.category],
    businessTypes: [customType],
    products,
    services,
    staffMembers: [],
    specialties,
    amenities: [],
    experienceAttributes: [],
    targetCustomers: [],
    uniqueSellingPoints: highlightParts.slice(0, 5),
    uiConfiguration,
    seoConfiguration: {
      items: seoItems,
    },
    feedbackConfiguration: {
      autoIncludeStaffQuestion: true,
      staffQuestionRequired: false,
      preferredQuestionIds: [],
    },
    aiConfiguration: {
      defaultLength: 'short',
      allowedWritingStyles: [
        'casual',
        'conversational',
        'warm',
        'personal_experience',
        'product_focused',
        'service_focused',
        'professional',
        'enthusiastic',
      ],
      similarityThreshold: 0.62,
      maxRegenerationAttempts: 2,
    },
    informationSources: [
      {
        id: `src_${Date.now()}`,
        sourceType: source,
        label: source === 'legacy_migration' ? 'Existing Business Profile' : 'Initial Setup',
        extractedAt: nowIso,
        itemCount: products.length + services.length + specialties.length,
      },
    ],
    verificationStatus: products.length + services.length > 0 ? 'verified' : 'draft',
  };
}

export function setVerificationOnAllSuggestedItems(
  profile: BusinessKnowledgeProfile,
  targetStatus: VerificationStatus,
): BusinessKnowledgeProfile {
  const nowIso = new Date().toISOString();
  const mapStatus = <T extends { verificationStatus: VerificationStatus; updatedAt: string }>(
    items: T[],
  ): T[] =>
    items.map((item) =>
      item.verificationStatus === 'ai_suggested' || item.verificationStatus === 'needs_review'
        ? { ...item, verificationStatus: targetStatus, updatedAt: nowIso }
        : item,
    );

  return {
    ...profile,
    products: mapStatus(profile.products),
    services: mapStatus(profile.services),
    staffMembers: mapStatus(profile.staffMembers),
    specialties: mapStatus(profile.specialties),
    amenities: mapStatus(profile.amenities),
    experienceAttributes: mapStatus(profile.experienceAttributes),
    verificationStatus: computeOverallVerificationStatus({
      products: mapStatus(profile.products),
      services: mapStatus(profile.services),
      staffMembers: mapStatus(profile.staffMembers),
      specialties: mapStatus(profile.specialties),
      amenities: mapStatus(profile.amenities),
    }),
  };
}

/**
 * Keeps Question Builder staff options (`q-staff-assisted`) automatically synced
 * with `publicStaffOptions` (`Name · Role`) without requiring a manual question rebuild.
 */
export function mergeStaffOptionsIntoQuestions(
  existingQuestions: FeedbackQuestion[] | undefined,
  publicStaff: PublicStaffOption[] | undefined,
  options: {
    autoIncludeStaff?: boolean;
    staffPrompt?: string;
  } = {},
): FeedbackQuestion[] {
  const base = Array.isArray(existingQuestions) ? existingQuestions.map((q) => ({ ...q })) : [];
  const cleanStaff = (publicStaff || [])
    .map((s) => ({
      fullName: (s.fullName || '').trim(),
      designation: (s.designation || '').trim(),
    }))
    .filter((s) => s.fullName.length > 0);
  const formattedStaffOptions = cleanStaff
    .slice(0, 15)
    .map((s) => (s.designation ? `${s.fullName} · ${s.designation}` : s.fullName));
  const includeStaff = options.autoIncludeStaff !== false;
  const fullOptions =
    formattedStaffOptions.length > 0
      ? [...formattedStaffOptions, 'Whole team / Not sure']
      : [];

  const staffQuestionIdx = base.findIndex(
    (q) =>
      q.id === 'q-staff-assisted' ||
      (q.type === 'single' && /\b(?:who helped|who assisted|staff member|team member)\b/i.test(q.prompt)),
  );

  if (staffQuestionIdx >= 0) {
    const existingQ = base[staffQuestionIdx];
    if (!includeStaff || fullOptions.length === 0) {
      if (existingQ.id === 'q-staff-assisted') {
        base[staffQuestionIdx] = { ...existingQ, enabled: false };
      }
      return base;
    }

    const updatedTranslations = existingQ.translations
      ? {
          ...existingQ.translations,
          ...(existingQ.translations.hi
            ? {
                hi: {
                  ...existingQ.translations.hi,
                  options: [...formattedStaffOptions, 'पूरी टीम'],
                },
              }
            : {}),
          ...(existingQ.translations.mr
            ? {
                mr: {
                  ...existingQ.translations.mr,
                  options: [...formattedStaffOptions, 'संपूर्ण टीम'],
                },
              }
            : {}),
          ...(existingQ.translations.hinglish
            ? {
                hinglish: {
                  ...existingQ.translations.hinglish,
                  options: [...formattedStaffOptions, 'Poori team / Sabhi'],
                },
              }
            : {}),
        }
      : {
          hi: { prompt: 'आज आपकी मदद किसने की?', options: [...formattedStaffOptions, 'पूरी टीम'] },
          mr: { prompt: 'आज तुम्हाला कोणी मदत केली?', options: [...formattedStaffOptions, 'संपूर्ण टीम'] },
          hinglish: { prompt: 'Aaj aapki help kisne ki?', options: [...formattedStaffOptions, 'Poori team / Sabhi'] },
        };

    base[staffQuestionIdx] = {
      ...existingQ,
      options: fullOptions,
      enabled: true,
      translations: updatedTranslations,
    };
    return base;
  }

  if (!includeStaff || fullOptions.length === 0) {
    return base;
  }

  const prompt = (options.staffPrompt || '').trim() || 'Who helped you today?';
  const newStaffQuestion: FeedbackQuestion = {
    id: 'q-staff-assisted',
    prompt,
    type: 'single',
    options: fullOptions,
    required: false,
    enabled: true,
    translations: {
      hi: { prompt: 'आज आपकी मदद किसने की?', options: [...formattedStaffOptions, 'पूरी टीम'] },
      mr: { prompt: 'आज तुम्हाला कोणी मदत केली?', options: [...formattedStaffOptions, 'संपूर्ण टीम'] },
      hinglish: { prompt: 'Aaj aapki help kisne ki?', options: [...formattedStaffOptions, 'Poori team / Sabhi'] },
    },
  };

  // Insert right before open-ended text feedback if present so survey flow stays natural
  const textIdx = base.findIndex((q) => q.type === 'text' || q.id === 'q-open-feedback');
  if (textIdx >= 0) {
    base.splice(textIdx, 0, newStaffQuestion);
  } else {
    base.push(newStaffQuestion);
  }
  return base;
}
