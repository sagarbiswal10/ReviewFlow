import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  Edit3,
  FileText,
  Filter,
  Globe,
  Image as ImageIcon,
  Lock,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  Users,
  Wand2,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import type {
  Business,
  BusinessKnowledgeProfile,
  KnowledgeAttributeItem,
  KnowledgeProductItem,
  KnowledgeServiceItem,
  ReviewLanguage,
  SeoBucketKey,
  SeoIntelligenceItem,
  ServiceActivityKind,
  StaffMemberProfile,
  VerificationStatus,
} from '../types';
import { updateBusiness } from '../services/businessService';
import {
  analyzeBusinessDescriptionApi,
  extractBusinessDocumentsApi,
  importBusinessFromWebsiteApi,
  readFilesForExtraction,
} from '../services/businessIntelligenceClient';
import {
  saveBusinessKnowledgeProfile,
  setVerificationOnAllSuggestedItems,
  useBusinessKnowledgeProfile,
} from '../services/knowledgeProfileService';
import { getAllowedLanguagesForTier, sanitizePackageTier } from '../utils/domainHelpers';
import { generateDynamicQuestionsFromProfile } from '../utils/dynamicQuestionEngine';
import { compressLogoFile } from '../utils/qrAndPdf';
import {
  buildSevenBucketSeoIntelligence,
  sanitizeSeoKeywordPhrase,
  syncApprovedSeoItemsToLegacyFields,
} from '../utils/seoKeywordEngine';
import { useAutoDismiss } from '../hooks/useAutoDismiss';

export type IntelligenceSubTab =
  | 'overview'
  | 'products'
  | 'services'
  | 'staff'
  | 'attributes'
  | 'seo';

interface BusinessIntelligenceWorkspaceProps {
  business: Business;
  initialSubTab?: IntelligenceSubTab;
  readOnly?: boolean;
}

const SEO_BUCKET_LABELS: Record<SeoBucketKey, string> = {
  primary: 'Primary',
  secondary: 'Secondary',
  productBased: 'Product-Based',
  serviceBased: 'Service-Based',
  locationBased: 'Location-Based',
  longTail: 'Long-Tail',
  localSearchPhrases: 'Local Search Phrases',
};

const LANGUAGE_LABELS: Record<ReviewLanguage, string> = {
  en: 'English',
  hi: 'हिंदी (Hindi)',
  mr: 'मराठी (Marathi)',
  hinglish: 'Hinglish',
};

function ItemVerificationPill({
  status,
  confidence,
}: {
  status: VerificationStatus;
  confidence: number;
}) {
  const pct = Math.round(Math.max(0, Math.min(1, confidence || 0.9)) * 100);
  if (status === 'owner_confirmed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
        <Check className="w-2.5 h-2.5" /> Verified
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-semibold text-rose-600">
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
      <Sparkles className="w-2.5 h-2.5" /> AI Suggested · {pct}%
    </span>
  );
}

export function BusinessIntelligenceWorkspace({
  business,
  initialSubTab = 'overview',
  readOnly = false,
}: BusinessIntelligenceWorkspaceProps) {
  const { profile: liveProfile, loading } = useBusinessKnowledgeProfile(business);
  const [subTab, setSubTab] = useState<IntelligenceSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  useAutoDismiss(toast, () => setToast(''), 4000);
  useAutoDismiss(error, () => setError(''), 6000);

  // Quick AI Intake Drawer inside Dashboard
  const [intakeDrawer, setIntakeDrawer] = useState<'none' | 'ai' | 'website' | 'docs'>('none');
  const [aiDescText, setAiDescText] = useState('');
  const [importUrlText, setImportUrlText] = useState(business.website || '');
  const docUploadRef = useRef<HTMLInputElement>(null);

  // Products form state
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodCategory, setProdCategory] = useState('');
  const [prodDescription, setProdDescription] = useState('');
  const [prodVariations, setProdVariations] = useState('');
  const [prodPackages, setProdPackages] = useState('');
  const [prodAddOns, setProdAddOns] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodImageUrl, setProdImageUrl] = useState('');
  const prodImgRef = useRef<HTMLInputElement>(null);

  // Services form state
  const [editingServiceId, setEditingServiceId] = useState<string | null>(null);
  const [svcName, setSvcName] = useState('');
  const [svcCategory, setSvcCategory] = useState('');
  const [svcKind, setSvcKind] = useState<ServiceActivityKind>('general');
  const [svcDescription, setSvcDescription] = useState('');
  const [svcDuration, setSvcDuration] = useState('');
  const [svcPrice, setSvcPrice] = useState('');
  const [svcStaffIds, setSvcStaffIds] = useState<string[]>([]);

  // Staff & Team form + search/filter state
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [staffSearch, setStaffSearch] = useState('');
  const [staffRoleFilter, setStaffRoleFilter] = useState('all');
  const [staffDeptFilter, setStaffDeptFilter] = useState('all');
  const [stFullName, setStFullName] = useState('');
  const [stDesignation, setStDesignation] = useState('');
  const [stDepartment, setStDepartment] = useState('');
  const [stSpecializations, setStSpecializations] = useState('');
  const [stServiceIds, setStServiceIds] = useState<string[]>([]);
  const [stBio, setStBio] = useState('');
  const [stExperience, setStExperience] = useState('');
  const [stQualifications, setStQualifications] = useState('');
  const [stEmployeeId, setStEmployeeId] = useState('');
  const [stAvatarUrl, setStAvatarUrl] = useState('');
  const [stCustomerFacing, setStCustomerFacing] = useState(true);
  const [stActive, setStActive] = useState(true);
  const staffImgRef = useRef<HTMLInputElement>(null);

  // Specialties & Amenities state
  const [newSpecialtyText, setNewSpecialtyText] = useState('');
  const [newAmenityText, setNewAmenityText] = useState('');
  const [customTypeDraft, setCustomTypeDraft] = useState('');
  const [secondaryDraft, setSecondaryDraft] = useState('');

  // 7-Bucket SEO state
  const effectiveTier = sanitizePackageTier(business.packageTier);
  const allowedLanguages = useMemo(
    () => getAllowedLanguagesForTier(effectiveTier),
    [effectiveTier],
  );
  const [seoLang, setSeoLang] = useState<ReviewLanguage>('en');
  const [seoBucketFilter, setSeoBucketFilter] = useState<'all' | SeoBucketKey>('all');
  const [seoSearch, setSeoSearch] = useState('');
  const [newSeoPhrase, setNewSeoPhrase] = useState('');
  const [newSeoBucket, setNewSeoBucket] = useState<SeoBucketKey>('primary');
  const [editingSeoId, setEditingSeoId] = useState<string | null>(null);
  const [editingSeoText, setEditingSeoText] = useState('');

  useEffect(() => {
    if (liveProfile) {
      setCustomTypeDraft(liveProfile.businessIdentity.customBusinessType || '');
      if (!aiDescText) {
        setAiDescText(liveProfile.businessDescription || business.businessDescription || '');
      }
    }
  }, [liveProfile?.businessId, liveProfile?.profileVersion]);

  if (loading || !liveProfile) {
    return (
      <div className="rounded-2xl border border-[#E9EBF0] bg-white p-8 flex items-center justify-center gap-2 text-sm text-[#737887]">
        <Loader2 className="w-4 h-4 animate-spin text-[#5146E5]" />
        Loading Business Knowledge Profile...
      </div>
    );
  }

  const ui = liveProfile.uiConfiguration;
  const nowIso = () => new Date().toISOString();

  const persistProfile = async (
    nextProfile: BusinessKnowledgeProfile,
    summary: string,
    extraBusinessPatch?: Partial<Business>,
  ) => {
    if (readOnly) return;
    setSaving(true);
    setError('');
    try {
      await saveBusinessKnowledgeProfile(
        {
          id: business.id,
          ownerId: business.ownerId,
          clientEmail: business.clientEmail,
          slug: business.slug,
        },
        nextProfile,
        { changeSummary: summary, syncBusinessSummary: true },
      );
      if (extraBusinessPatch && Object.keys(extraBusinessPatch).length > 0) {
        await updateBusiness(business, extraBusinessPatch);
      }
      setToast(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save knowledge profile changes.');
    } finally {
      setSaving(false);
    }
  };

  const pendingSuggestionsCount =
    liveProfile.products.filter((i) => i.verificationStatus === 'ai_suggested').length +
    liveProfile.services.filter((i) => i.verificationStatus === 'ai_suggested').length +
    liveProfile.staffMembers.filter((i) => i.verificationStatus === 'ai_suggested').length +
    liveProfile.specialties.filter((i) => i.verificationStatus === 'ai_suggested').length +
    liveProfile.amenities.filter((i) => i.verificationStatus === 'ai_suggested').length;

  const mergeExtractedItems = async (
    intelligence: Awaited<ReturnType<typeof analyzeBusinessDescriptionApi>>,
    label: string,
  ) => {
    const existingProdNames = new Set(liveProfile.products.map((p) => p.name.toLowerCase()));
    const existingSvcNames = new Set(liveProfile.services.map((s) => s.name.toLowerCase()));
    const existingStaffNames = new Set(liveProfile.staffMembers.map((s) => s.fullName.toLowerCase()));
    const existingSpecNames = new Set(liveProfile.specialties.map((s) => s.name.toLowerCase()));
    const existingAmenNames = new Set(liveProfile.amenities.map((a) => a.name.toLowerCase()));

    const addedProds = intelligence.products.filter((p) => !existingProdNames.has(p.name.toLowerCase()));
    const addedSvcs = intelligence.services.filter((s) => !existingSvcNames.has(s.name.toLowerCase()));
    const addedStaff = intelligence.staffMembers.filter((st) => !existingStaffNames.has(st.fullName.toLowerCase()));
    const addedSpecs = intelligence.specialties.filter((sp) => !existingSpecNames.has(sp.name.toLowerCase()));
    const addedAmens = intelligence.amenities.filter((am) => !existingAmenNames.has(am.name.toLowerCase()));

    const next: BusinessKnowledgeProfile = {
      ...liveProfile,
      businessIdentity: {
        ...liveProfile.businessIdentity,
        customBusinessType:
          intelligence.businessIdentity.customBusinessType ||
          liveProfile.businessIdentity.customBusinessType,
        secondaryActivities: Array.from(
          new Set([
            ...(liveProfile.businessIdentity.secondaryActivities || []),
            ...(intelligence.businessIdentity.secondaryActivities || []),
          ]),
        ),
      },
      products: [...liveProfile.products, ...addedProds],
      services: [...liveProfile.services, ...addedSvcs],
      staffMembers: [...liveProfile.staffMembers, ...addedStaff],
      specialties: [...liveProfile.specialties, ...addedSpecs],
      amenities: [...liveProfile.amenities, ...addedAmens],
      informationSources: [
        ...(liveProfile.informationSources || []).slice(-9),
        intelligence.informationSource,
      ],
    };

    await persistProfile(next, `${label} — review & confirm newly suggested items`);
    setIntakeDrawer('none');
  };

  // ---------------- PRODUCTS CRUD ----------------
  const resetProductForm = () => {
    setEditingProductId(null);
    setProdName('');
    setProdCategory('');
    setProdDescription('');
    setProdVariations('');
    setProdPackages('');
    setProdAddOns('');
    setProdPrice('');
    setProdImageUrl('');
  };

  const startEditProduct = (item: KnowledgeProductItem) => {
    setEditingProductId(item.id);
    setProdName(item.name);
    setProdCategory(item.category);
    setProdDescription(item.description || '');
    setProdVariations((item.variations || []).join(', '));
    setProdPackages((item.packages || []).join(', '));
    setProdAddOns((item.addOns || []).join(', '));
    setProdPrice(item.priceLabel || '');
    setProdImageUrl(item.imageUrl || '');
  };

  const handleSaveProduct = async () => {
    if (!prodName.trim()) {
      setError('Product name is required.');
      return;
    }
    const splitCsv = (raw: string) =>
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    const nextItem: KnowledgeProductItem = {
      id: editingProductId || `prod_${Date.now()}`,
      name: prodName.trim(),
      category: prodCategory.trim() || ui.productsCategoryPresets[0] || 'Featured',
      description: prodDescription.trim() || undefined,
      variations: splitCsv(prodVariations),
      packages: splitCsv(prodPackages),
      addOns: splitCsv(prodAddOns),
      priceLabel: prodPrice.trim() || undefined,
      imageUrl: prodImageUrl || undefined,
      active: true,
      source: 'manual',
      confidenceScore: 1,
      verificationStatus: 'owner_confirmed',
      updatedAt: nowIso(),
    };

    const nextProducts = editingProductId
      ? liveProfile.products.map((p) => (p.id === editingProductId ? { ...p, ...nextItem } : p))
      : [...liveProfile.products, nextItem];

    resetProductForm();
    await persistProfile(
      { ...liveProfile, products: nextProducts },
      editingProductId ? `Updated product "${nextItem.name}"` : `Added product "${nextItem.name}"`,
    );
  };

  // ---------------- SERVICES CRUD ----------------
  const resetServiceForm = () => {
    setEditingServiceId(null);
    setSvcName('');
    setSvcCategory('');
    setSvcKind('general');
    setSvcDescription('');
    setSvcDuration('');
    setSvcPrice('');
    setSvcStaffIds([]);
  };

  const startEditService = (svc: KnowledgeServiceItem) => {
    setEditingServiceId(svc.id);
    setSvcName(svc.name);
    setSvcCategory(svc.category);
    setSvcKind(svc.serviceKind || 'general');
    setSvcDescription(svc.description || '');
    setSvcDuration(svc.durationLabel || '');
    setSvcPrice(svc.priceLabel || '');
    setSvcStaffIds(svc.assignedStaffIds || []);
  };

  const handleSaveService = async () => {
    if (!svcName.trim()) {
      setError('Service name is required.');
      return;
    }
    const serviceId = editingServiceId || `svc_${Date.now()}`;
    const nextSvc: KnowledgeServiceItem = {
      id: serviceId,
      name: svcName.trim(),
      category: svcCategory.trim() || ui.servicesCategoryPresets[0] || 'Services',
      serviceKind: svcKind,
      description: svcDescription.trim() || undefined,
      durationLabel: svcDuration.trim() || undefined,
      priceLabel: svcPrice.trim() || undefined,
      assignedStaffIds: svcStaffIds,
      active: true,
      source: 'manual',
      confidenceScore: 1,
      verificationStatus: 'owner_confirmed',
      updatedAt: nowIso(),
    };

    const nextServices = editingServiceId
      ? liveProfile.services.map((s) => (s.id === editingServiceId ? { ...s, ...nextSvc } : s))
      : [...liveProfile.services, nextSvc];

    // Sync bidirectional staff -> assignedServiceIds
    const nextStaff = liveProfile.staffMembers.map((st) => {
      const shouldHave = svcStaffIds.includes(st.id);
      const currentlyHas = (st.assignedServiceIds || []).includes(serviceId);
      if (shouldHave && !currentlyHas) {
        return { ...st, assignedServiceIds: [...(st.assignedServiceIds || []), serviceId] };
      }
      if (!shouldHave && currentlyHas) {
        return {
          ...st,
          assignedServiceIds: (st.assignedServiceIds || []).filter((id) => id !== serviceId),
        };
      }
      return st;
    });

    resetServiceForm();
    await persistProfile(
      { ...liveProfile, services: nextServices, staffMembers: nextStaff },
      editingServiceId ? `Updated service "${nextSvc.name}"` : `Added service "${nextSvc.name}"`,
    );
  };

  // ---------------- STAFF CRUD & FILTERS ----------------
  const resetStaffForm = () => {
    setEditingStaffId(null);
    setStFullName('');
    setStDesignation('');
    setStDepartment('');
    setStSpecializations('');
    setStServiceIds([]);
    setStBio('');
    setStExperience('');
    setStQualifications('');
    setStEmployeeId('');
    setStAvatarUrl('');
    setStCustomerFacing(true);
    setStActive(true);
  };

  const startEditStaff = (st: StaffMemberProfile) => {
    setEditingStaffId(st.id);
    setStFullName(st.fullName);
    setStDesignation(st.designation);
    setStDepartment(st.department || '');
    setStSpecializations((st.specializations || []).join(', '));
    setStServiceIds(st.assignedServiceIds || []);
    setStBio(st.bio || '');
    setStExperience(st.experienceLabel || '');
    setStQualifications((st.verifiedQualifications || []).join(', '));
    setStEmployeeId(st.employeeId || '');
    setStAvatarUrl(st.avatarUrl || '');
    setStCustomerFacing(st.customerFacing !== false);
    setStActive(st.active !== false);
  };

  const handleSaveStaff = async () => {
    if (!stFullName.trim()) {
      setError('Staff member Full Name is required.');
      return;
    }
    const staffId = editingStaffId || `staff_${Date.now()}`;
    const splitCsv = (raw: string) =>
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

    const nextStaffItem: StaffMemberProfile = {
      id: staffId,
      fullName: stFullName.trim(),
      designation: stDesignation.trim() || ui.staffRoleLabel || 'Team Member',
      department: stDepartment.trim() || undefined,
      specializations: splitCsv(stSpecializations),
      assignedServiceIds: stServiceIds,
      bio: stBio.trim() || undefined,
      active: stActive,
      customerFacing: stCustomerFacing,
      avatarUrl: stAvatarUrl || undefined,
      experienceLabel: stExperience.trim() || undefined,
      verifiedQualifications: splitCsv(stQualifications),
      employeeId: stEmployeeId.trim() || undefined,
      source: 'manual',
      confidenceScore: 1,
      verificationStatus: 'owner_confirmed',
      updatedAt: nowIso(),
    };

    const nextStaffList = editingStaffId
      ? liveProfile.staffMembers.map((m) => (m.id === editingStaffId ? nextStaffItem : m))
      : [...liveProfile.staffMembers, nextStaffItem];

    // Bidirectional sync with services.assignedStaffIds
    const nextServices = liveProfile.services.map((svc) => {
      const shouldHave = stServiceIds.includes(svc.id);
      const currentlyHas = (svc.assignedStaffIds || []).includes(staffId);
      if (shouldHave && !currentlyHas) {
        return { ...svc, assignedStaffIds: [...(svc.assignedStaffIds || []), staffId] };
      }
      if (!shouldHave && currentlyHas) {
        return {
          ...svc,
          assignedStaffIds: (svc.assignedStaffIds || []).filter((id) => id !== staffId),
        };
      }
      return svc;
    });

    resetStaffForm();
    await persistProfile(
      { ...liveProfile, staffMembers: nextStaffList, services: nextServices },
      editingStaffId
        ? `Updated team member "${nextStaffItem.fullName}"`
        : `Added team member "${nextStaffItem.fullName}"`,
    );
  };

  const uniqueDesignations = Array.from(
    new Set(liveProfile.staffMembers.map((s) => s.designation).filter(Boolean)),
  );
  const uniqueDepartments = Array.from(
    new Set(liveProfile.staffMembers.map((s) => s.department || '').filter(Boolean)),
  );

  const filteredStaff = liveProfile.staffMembers.filter((st) => {
    if (
      staffSearch.trim() &&
      !st.fullName.toLowerCase().includes(staffSearch.trim().toLowerCase()) &&
      !st.designation.toLowerCase().includes(staffSearch.trim().toLowerCase())
    ) {
      return false;
    }
    if (staffRoleFilter !== 'all' && st.designation !== staffRoleFilter) return false;
    if (staffDeptFilter !== 'all' && (st.department || '') !== staffDeptFilter) return false;
    return true;
  });

  // ---------------- 7-BUCKET SEO ACTIONS ----------------
  const currentSeoItems = liveProfile.seoConfiguration?.items || [];
  const filteredSeoItems = currentSeoItems.filter((item) => {
    if (item.language !== seoLang) return false;
    if (seoBucketFilter !== 'all' && item.bucket !== seoBucketFilter) return false;
    if (seoSearch.trim() && !item.phrase.toLowerCase().includes(seoSearch.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  const handleRegenerateSevenBucketSeo = async () => {
    const generated = buildSevenBucketSeoIntelligence(liveProfile, effectiveTier);
    const synced = syncApprovedSeoItemsToLegacyFields(generated.items, effectiveTier);
    const nextProfile: BusinessKnowledgeProfile = {
      ...liveProfile,
      seoConfiguration: {
        items: generated.items,
        bucketsByLanguage: generated.bucketsByLanguage,
      },
    };
    await persistProfile(
      nextProfile,
      'Regenerated 7-Bucket SEO Intelligence from verified profile',
      {
        seoKeywords: synced.seoKeywords,
        seoKeywordsByLanguage: synced.seoKeywordsByLanguage,
      },
    );
  };

  const handleUpdateSeoItems = async (nextItems: SeoIntelligenceItem[], summary: string) => {
    const synced = syncApprovedSeoItemsToLegacyFields(nextItems, effectiveTier);
    const nextProfile: BusinessKnowledgeProfile = {
      ...liveProfile,
      seoConfiguration: {
        items: nextItems,
        bucketsByLanguage: synced.bucketsByLanguage,
      },
    };
    await persistProfile(nextProfile, summary, {
      seoKeywords: synced.seoKeywords,
      seoKeywordsByLanguage: synced.seoKeywordsByLanguage,
    });
  };

  const handleSyncDynamicFeedbackQuestions = async () => {
    const generatedQuestions = generateDynamicQuestionsFromProfile(liveProfile);
    await updateBusiness(business, {
      questions: generatedQuestions,
    });
    setToast(
      `Synced ${generatedQuestions.length} dynamic feedback questions from verified Products, Services & Staff.`,
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Adaptive Business Intelligence Header */}
      <div className="rounded-2xl border border-[#E9EBF0] bg-white p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5146E5]/10 px-2.5 py-0.5 text-xs font-semibold text-[#5146E5]">
                <Sparkles className="w-3.5 h-3.5" />
                {ui.archetypeLabel}
              </span>
              <span className="rounded-full border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-0.5 text-[11px] font-medium text-[#737887]">
                Knowledge Profile v{liveProfile.profileVersion || 1}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  liveProfile.verificationStatus === 'verified'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}
              >
                {liveProfile.verificationStatus === 'verified'
                  ? 'Owner Verified'
                  : liveProfile.verificationStatus === 'partially_verified'
                    ? 'Partially Verified'
                    : 'Setup Draft'}
              </span>
            </div>
            <h2 className="text-lg font-semibold text-[#171923]">
              {liveProfile.businessIdentity.customBusinessType || business.name} — Dynamic Workspace
            </h2>
            <p className="text-xs text-[#737887]">
              Configure Products, Services, Staff & Team Members, Specialties, Amenities, and 7-Bucket Local SEO. Only owner-confirmed items power live customer forms and AI review drafts.
            </p>
          </div>

          {!readOnly && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIntakeDrawer(intakeDrawer === 'ai' ? 'none' : 'ai')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] px-3 py-2 text-xs font-medium text-[#171923] hover:border-[#5146E5]"
              >
                <Wand2 className="w-3.5 h-3.5 text-[#5146E5]" />
                AI Understand
              </button>
              <button
                type="button"
                onClick={() => setIntakeDrawer(intakeDrawer === 'website' ? 'none' : 'website')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] px-3 py-2 text-xs font-medium text-[#171923] hover:border-[#5146E5]"
              >
                <Globe className="w-3.5 h-3.5 text-[#5146E5]" />
                Import Website
              </button>
              <button
                type="button"
                onClick={() => setIntakeDrawer(intakeDrawer === 'docs' ? 'none' : 'docs')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] px-3 py-2 text-xs font-medium text-[#171923] hover:border-[#5146E5]"
              >
                <Upload className="w-3.5 h-3.5 text-[#5146E5]" />
                Upload PDF / Menu
              </button>
            </div>
          )}
        </div>

        {/* AI Re-scan / Import Drawer */}
        {intakeDrawer !== 'none' && !readOnly && (
          <div className="rounded-xl border border-[#5146E5]/25 bg-[#F8F9FB] p-4 space-y-3">
            {intakeDrawer === 'ai' && (
              <>
                <div className="text-xs font-semibold text-[#171923]">
                  Let AI Extract Offerings & Roles from Natural-Language Description
                </div>
                <textarea
                  rows={3}
                  value={aiDescText}
                  onChange={(e) => setAiDescText(e.target.value)}
                  placeholder="Describe new dishes, products, repair/treatment services, staff roles, or specialties..."
                  className="w-full rounded-xl border border-[#E9EBF0] bg-white px-3 py-2 text-xs"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIntakeDrawer('none')}
                    className="rounded-lg px-3 py-1.5 text-xs text-[#737887]"
                  >
                    Close
                  </button>
                  <button
                    type="button"
                    disabled={extracting}
                    onClick={async () => {
                      setExtracting(true);
                      try {
                        const res = await analyzeBusinessDescriptionApi({
                          businessName: business.name,
                          description: aiDescText,
                          locality: business.locality,
                          city: business.city,
                        });
                        await mergeExtractedItems(res, 'AI Description Extraction');
                      } catch (e) {
                        setError(e instanceof Error ? e.message : 'AI analysis failed.');
                      } finally {
                        setExtracting(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#5146E5] px-3.5 py-1.5 text-xs font-semibold text-white"
                  >
                    {extracting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Extract Suggestions
                  </button>
                </div>
              </>
            )}

            {intakeDrawer === 'website' && (
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={importUrlText}
                  onChange={(e) => setImportUrlText(e.target.value)}
                  placeholder="https://yourbusiness.com"
                  className="flex-1 rounded-xl border border-[#E9EBF0] bg-white px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={extracting}
                  onClick={async () => {
                    setExtracting(true);
                    try {
                      const res = await importBusinessFromWebsiteApi({
                        businessName: business.name,
                        websiteUrl: importUrlText,
                        locality: business.locality,
                        city: business.city,
                      });
                      await mergeExtractedItems(res, 'Website Import');
                    } catch (e) {
                      setError(e instanceof Error ? e.message : 'Website import failed.');
                    } finally {
                      setExtracting(false);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#5146E5] px-4 py-2 text-xs font-semibold text-white"
                >
                  {extracting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Scan Public Website
                </button>
              </div>
            )}

            {intakeDrawer === 'docs' && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#737887]">
                  Select PDF catalogues, menu photos, or service price cards (max 5 MB/file).
                </span>
                <input
                  ref={docUploadRef}
                  type="file"
                  multiple
                  accept=".pdf,image/png,image/jpeg,image/webp,.txt,.csv"
                  onChange={async (e) => {
                    const files = Array.from(e.target.files || []);
                    if (files.length === 0) return;
                    setExtracting(true);
                    try {
                      const docs = await readFilesForExtraction(files);
                      const res = await extractBusinessDocumentsApi({
                        businessName: business.name,
                        locality: business.locality,
                        city: business.city,
                        documents: docs,
                      });
                      await mergeExtractedItems(res, 'Document Upload Extraction');
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Document extraction failed.');
                    } finally {
                      setExtracting(false);
                    }
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => docUploadRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5146E5] px-4 py-2 text-xs font-semibold text-white"
                >
                  {extracting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileText className="w-3.5 h-3.5" />
                  )}
                  {extracting ? 'Extracting...' : 'Choose Documents'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Pending AI Suggestions Banner */}
        {pendingSuggestionsCount > 0 && !readOnly && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-amber-900">
              <strong>{pendingSuggestionsCount} AI-suggested items</strong> are awaiting your confirmation. Unconfirmed items are never used in public forms or AI reviews.
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                const confirmed = setVerificationOnAllSuggestedItems(liveProfile, 'owner_confirmed');
                await persistProfile(confirmed, 'Confirmed all AI-suggested offerings & attributes');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Confirm All Suggestions
            </button>
          </div>
        )}

        {/* Sub-Navigation Pills */}
        <div className="flex flex-wrap gap-1.5 border-t border-[#E9EBF0] pt-3.5">
          {(
            [
              ['overview', 'Intelligence Summary', Briefcase],
              ['products', `${ui.productsSectionTitle} (${liveProfile.products.length})`, Package],
              ['services', `${ui.servicesSectionTitle} (${liveProfile.services.length})`, Wrench],
              ['staff', `${ui.staffSectionTitle} (${liveProfile.staffMembers.length})`, Users],
              [
                'attributes',
                `Specialties & Amenities (${liveProfile.specialties.length + liveProfile.amenities.length})`,
                Award,
              ],
              ['seo', `7-Bucket SEO (${currentSeoItems.length})`, Tag],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-medium transition ${
                subTab === id
                  ? 'bg-[#5146E5] text-white shadow-xs'
                  : 'bg-[#F8F9FB] text-[#737887] hover:text-[#171923]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 1: INTELLIGENCE SUMMARY & HYBRID BUSINESS TYPE
         ==================================================================== */}
      {subTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 rounded-2xl border border-[#E9EBF0] bg-white p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#171923]">
              Business Type & Multi-Activity Identity
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[#737887] mb-1">
                  Exact Business Type (Supports Any Custom Business)
                </label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={customTypeDraft}
                  onChange={(e) => setCustomTypeDraft(e.target.value)}
                  placeholder="e.g. Shawarma Shop, Computer Sales & Repair, Custom 3D Studio"
                  className="w-full rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#737887] mb-1">
                  Add Secondary Activity (Hybrid Operations)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    disabled={readOnly}
                    value={secondaryDraft}
                    onChange={(e) => setSecondaryDraft(e.target.value)}
                    placeholder="e.g. Chip-Level Repair, Catering"
                    className="flex-1 rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                  />
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!secondaryDraft.trim()) return;
                        const nextActs = Array.from(
                          new Set([
                            ...(liveProfile.businessIdentity.secondaryActivities || []),
                            secondaryDraft.trim(),
                          ]),
                        );
                        setSecondaryDraft('');
                        await persistProfile(
                          {
                            ...liveProfile,
                            businessIdentity: {
                              ...liveProfile.businessIdentity,
                              customBusinessType:
                                customTypeDraft.trim() ||
                                liveProfile.businessIdentity.customBusinessType,
                              secondaryActivities: nextActs,
                            },
                          },
                          'Updated business activities',
                        );
                      }}
                      className="rounded-xl bg-[#171923] px-3 py-2 text-xs font-medium text-white"
                    >
                      Add
                    </button>
                  )}
                </div>
              </div>
            </div>

            {(liveProfile.businessIdentity.secondaryActivities || []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {liveProfile.businessIdentity.secondaryActivities.map((act) => (
                  <span
                    key={act}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs text-[#171923]"
                  >
                    {act}
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={async () => {
                          const nextActs = liveProfile.businessIdentity.secondaryActivities.filter(
                            (x) => x !== act,
                          );
                          await persistProfile(
                            {
                              ...liveProfile,
                              businessIdentity: {
                                ...liveProfile.businessIdentity,
                                secondaryActivities: nextActs,
                              },
                            },
                            `Removed secondary activity "${act}"`,
                          );
                        }}
                      >
                        <X className="w-3 h-3 text-[#737887]" />
                      </button>
                    )}
                  </span>
                ))}
              </div>
            )}

            {!readOnly && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E9EBF0]">
                <button
                  type="button"
                  onClick={handleSyncDynamicFeedbackQuestions}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#5146E5]/30 bg-[#5146E5]/[0.05] px-3.5 py-2 text-xs font-semibold text-[#5146E5] hover:bg-[#5146E5]/10"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Sync Customer Questions from Verified Profile
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    persistProfile(
                      {
                        ...liveProfile,
                        businessIdentity: {
                          ...liveProfile.businessIdentity,
                          customBusinessType: customTypeDraft.trim() || business.category,
                        },
                      },
                      'Saved custom business type & recomputed dynamic UI',
                    )
                  }
                  className="rounded-xl bg-[#5146E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA]"
                >
                  Save Business Identity
                </button>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E9EBF0] bg-white p-5 space-y-3">
            <h3 className="text-sm font-semibold text-[#171923]">Configured Dashboard Widgets</h3>
            <div className="space-y-2">
              {ui.dashboardWidgets.map((w) => (
                <div
                  key={w}
                  className="flex items-center justify-between rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] px-3 py-2 text-xs"
                >
                  <span className="font-medium text-[#171923]">{w}</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                </div>
              ))}
            </div>
            <div className="pt-2 border-t border-[#E9EBF0] text-[11px] text-[#737887]">
              Google Business Profile Status:{' '}
              <strong className="text-[#171923]">Optional · Coming Soon</strong>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 2: PRODUCTS OFFERED (PART 5)
         ==================================================================== */}
      {subTab === 'products' && (
        <div className="space-y-4">
          {!readOnly && (
            <div className="rounded-2xl border border-[#E9EBF0] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#171923]">
                  {editingProductId ? 'Edit Product' : `Add to ${ui.productsSectionTitle}`}
                </h3>
                {editingProductId && (
                  <button
                    type="button"
                    onClick={resetProductForm}
                    className="text-xs text-[#737887] hover:text-[#171923]"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#737887] mb-1">
                    Product / Item Name *
                  </label>
                  <input
                    type="text"
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    placeholder="e.g. Chicken Rumali Shawarma, RTX 4060 Gaming PC"
                    className="w-full rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#737887] mb-1">
                    Product Category
                  </label>
                  <input
                    type="text"
                    list="rf-prod-cat-presets"
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    placeholder={ui.productsCategoryPresets[0] || 'Featured'}
                    className="w-full rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                  />
                  <datalist id="rf-prod-cat-presets">
                    {ui.productsCategoryPresets.map((preset) => (
                      <option key={preset} value={preset} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#737887] mb-1">
                    Price (Optional)
                  </label>
                  <input
                    type="text"
                    value={prodPrice}
                    onChange={(e) => setProdPrice(e.target.value)}
                    placeholder="e.g. ₹160 or ₹45,000"
                    className="w-full rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={prodVariations}
                  onChange={(e) => setProdVariations(e.target.value)}
                  placeholder="Variations (comma-separated, e.g. Regular, Jumbo)"
                  className="rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={prodPackages}
                  onChange={(e) => setProdPackages(e.target.value)}
                  placeholder="Packages / Combos (optional)"
                  className="rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={prodAddOns}
                  onChange={(e) => setProdAddOns(e.target.value)}
                  placeholder="Add-ons (e.g. Extra Cheese, Garlic Dip)"
                  className="rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <input
                  type="text"
                  value={prodDescription}
                  onChange={(e) => setProdDescription(e.target.value)}
                  placeholder="Short product description (optional)"
                  className="flex-1 rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
                <input
                  ref={prodImgRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const dataUrl = await compressLogoFile(f);
                    setProdImageUrl(dataUrl);
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => prodImgRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] px-3 py-2 text-xs font-medium text-[#171923]"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  {prodImageUrl ? 'Image Attached' : 'Product Image'}
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveProduct}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#5146E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingProductId ? 'Update Product' : 'Add Product'}
                </button>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-[#E9EBF0] bg-white p-5">
            <h3 className="text-sm font-semibold text-[#171923] mb-3">{ui.productsSectionTitle}</h3>
            {liveProfile.products.length === 0 ? (
              <p className="text-xs text-[#737887] py-4">{ui.productsEmptyState}</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {liveProfile.products.map((prod) => (
                  <div
                    key={prod.id}
                    className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 ${
                      prod.active === false
                        ? 'border-slate-200 bg-slate-50 opacity-65'
                        : 'border-[#E9EBF0] bg-[#F8F9FB]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {prod.imageUrl && (
                        <img
                          src={prod.imageUrl}
                          alt={prod.name}
                          className="h-11 w-11 rounded-lg object-cover border border-[#E9EBF0] shrink-0"
                        />
                      )}
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#171923]">{prod.name}</span>
                          <span className="rounded-md bg-white border border-[#E9EBF0] px-2 py-0.5 text-[10px] text-[#737887]">
                            {prod.category}
                          </span>
                          {prod.priceLabel && (
                            <span className="text-xs font-medium text-[#5146E5]">
                              {prod.priceLabel}
                            </span>
                          )}
                          <ItemVerificationPill
                            status={prod.verificationStatus}
                            confidence={prod.confidenceScore}
                          />
                        </div>
                        {prod.description && (
                          <p className="text-[11px] text-[#737887]">{prod.description}</p>
                        )}
                        {((prod.variations?.length || 0) > 0 || (prod.addOns?.length || 0) > 0) && (
                          <div className="text-[11px] text-[#737887]">
                            {prod.variations && prod.variations.length > 0 && (
                              <span>Variants: {prod.variations.join(', ')} </span>
                            )}
                            {prod.addOns && prod.addOns.length > 0 && (
                              <span>· Add-ons: {prod.addOns.join(', ')}</span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {!readOnly && (
                      <div className="flex items-center gap-1 shrink-0">
                        {prod.verificationStatus !== 'owner_confirmed' && (
                          <button
                            type="button"
                            onClick={() =>
                              persistProfile(
                                {
                                  ...liveProfile,
                                  products: liveProfile.products.map((p) =>
                                    p.id === prod.id
                                      ? { ...p, verificationStatus: 'owner_confirmed', updatedAt: nowIso() }
                                      : p,
                                  ),
                                },
                                `Confirmed product "${prod.name}"`,
                              )
                            }
                            className="rounded-lg bg-emerald-600 p-1.5 text-white"
                            title="Confirm product"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            persistProfile(
                              {
                                ...liveProfile,
                                products: liveProfile.products.map((p) =>
                                  p.id === prod.id ? { ...p, active: !p.active } : p,
                                ),
                              },
                              `${prod.active ? 'Paused' : 'Activated'} product "${prod.name}"`,
                            )
                          }
                          className="rounded-lg border border-[#E9EBF0] bg-white px-2 py-1 text-[10px] font-medium text-[#171923]"
                        >
                          {prod.active ? 'Active' : 'Inactive'}
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditProduct(prod)}
                          className="rounded-lg border border-[#E9EBF0] bg-white p-1.5 text-[#737887] hover:text-[#171923]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            persistProfile(
                              {
                                ...liveProfile,
                                products: liveProfile.products.filter((p) => p.id !== prod.id),
                              },
                              `Deleted product "${prod.name}"`,
                            )
                          }
                          className="rounded-lg border border-[#E9EBF0] bg-white p-1.5 text-[#737887] hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 3: SERVICES OFFERED (PART 6 — STRICTLY SEPARATE FROM PRODUCTS)
         ==================================================================== */}
      {subTab === 'services' && (
        <div className="space-y-4">
          {!readOnly && (
            <div className="rounded-2xl border border-[#E9EBF0] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#171923]">
                  {editingServiceId ? 'Edit Service' : `Add to ${ui.servicesSectionTitle}`}
                </h3>
                {editingServiceId && (
                  <button
                    type="button"
                    onClick={resetServiceForm}
                    className="text-xs text-[#737887] hover:text-[#171923]"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-[#737887] mb-1">
                    Service / Treatment / Repair Name *
                  </label>
                  <input
                    type="text"
                    value={svcName}
                    onChange={(e) => setSvcName(e.target.value)}
                    placeholder="e.g. Keratin Hair Spa, Motherboard Repair, Root Canal"
                    className="w-full rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#737887] mb-1">
                    Service Category
                  </label>
                  <input
                    type="text"
                    list="rf-svc-cat-presets"
                    value={svcCategory}
                    onChange={(e) => setSvcCategory(e.target.value)}
                    placeholder={ui.servicesCategoryPresets[0] || 'Core Services'}
                    className="w-full rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                  />
                  <datalist id="rf-svc-cat-presets">
                    {ui.servicesCategoryPresets.map((preset) => (
                      <option key={preset} value={preset} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#737887] mb-1">
                    Activity Kind
                  </label>
                  <select
                    value={svcKind}
                    onChange={(e) => setSvcKind(e.target.value as ServiceActivityKind)}
                    className="w-full rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs bg-white"
                  >
                    <option value="general">General Service</option>
                    <option value="treatment">Treatment / Care</option>
                    <option value="repair">Repair / Maintenance</option>
                    <option value="consultation">Consultation</option>
                    <option value="training">Training / Session</option>
                    <option value="installation">Installation / Setup</option>
                    <option value="dining">Dine-In / Catering</option>
                    <option value="delivery">Delivery / Takeaway</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={svcDescription}
                  onChange={(e) => setSvcDescription(e.target.value)}
                  placeholder="Service description (optional)"
                  className="rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={svcDuration}
                  onChange={(e) => setSvcDuration(e.target.value)}
                  placeholder="Duration (optional, e.g. 45 mins)"
                  className="rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={svcPrice}
                  onChange={(e) => setSvcPrice(e.target.value)}
                  placeholder="Optional Price (e.g. ₹999)"
                  className="rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
              </div>

              {liveProfile.staffMembers.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-[#737887]">
                    Assign Staff Members Who Perform This Service:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {liveProfile.staffMembers.map((st) => {
                      const checked = svcStaffIds.includes(st.id);
                      return (
                        <label
                          key={st.id}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSvcStaffIds((prev) =>
                                e.target.checked
                                  ? [...prev, st.id]
                                  : prev.filter((id) => id !== st.id),
                              )
                            }
                          />
                          {st.fullName} ({st.designation})
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveService}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5146E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingServiceId ? 'Update Service' : 'Add Service'}
                </button>
              </div>
            </div>
          )}

          <div className="rounded-2xl border border-[#E9EBF0] bg-white p-5">
            <h3 className="text-sm font-semibold text-[#171923] mb-3">{ui.servicesSectionTitle}</h3>
            {liveProfile.services.length === 0 ? (
              <p className="text-xs text-[#737887] py-4">{ui.servicesEmptyState}</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {liveProfile.services.map((svc) => {
                  const assignedNames = liveProfile.staffMembers
                    .filter((st) => (svc.assignedStaffIds || []).includes(st.id))
                    .map((st) => st.fullName);
                  return (
                    <div
                      key={svc.id}
                      className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 ${
                        svc.active === false
                          ? 'border-slate-200 bg-slate-50 opacity-65'
                          : 'border-[#E9EBF0] bg-[#F8F9FB]'
                      }`}
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#171923]">{svc.name}</span>
                          <span className="rounded-md bg-white border border-[#E9EBF0] px-2 py-0.5 text-[10px] text-[#737887]">
                            {svc.category}
                          </span>
                          {svc.durationLabel && (
                            <span className="text-[11px] text-[#737887]">· {svc.durationLabel}</span>
                          )}
                          {svc.priceLabel && (
                            <span className="text-xs font-medium text-[#5146E5]">
                              {svc.priceLabel}
                            </span>
                          )}
                          <ItemVerificationPill
                            status={svc.verificationStatus}
                            confidence={svc.confidenceScore}
                          />
                        </div>
                        {svc.description && (
                          <p className="text-[11px] text-[#737887]">{svc.description}</p>
                        )}
                        {assignedNames.length > 0 && (
                          <div className="text-[11px] text-[#5146E5]">
                            Handled by: {assignedNames.join(', ')}
                          </div>
                        )}
                      </div>

                      {!readOnly && (
                        <div className="flex items-center gap-1 shrink-0">
                          {svc.verificationStatus !== 'owner_confirmed' && (
                            <button
                              type="button"
                              onClick={() =>
                                persistProfile(
                                  {
                                    ...liveProfile,
                                    services: liveProfile.services.map((s) =>
                                      s.id === svc.id
                                        ? {
                                            ...s,
                                            verificationStatus: 'owner_confirmed',
                                            updatedAt: nowIso(),
                                          }
                                        : s,
                                    ),
                                  },
                                  `Confirmed service "${svc.name}"`,
                                )
                              }
                              className="rounded-lg bg-emerald-600 p-1.5 text-white"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              persistProfile(
                                {
                                  ...liveProfile,
                                  services: liveProfile.services.map((s) =>
                                    s.id === svc.id ? { ...s, active: !s.active } : s,
                                  ),
                                },
                                `${svc.active ? 'Paused' : 'Activated'} service "${svc.name}"`,
                              )
                            }
                            className="rounded-lg border border-[#E9EBF0] bg-white px-2 py-1 text-[10px] font-medium text-[#171923]"
                          >
                            {svc.active ? 'Active' : 'Inactive'}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditService(svc)}
                            className="rounded-lg border border-[#E9EBF0] bg-white p-1.5 text-[#737887] hover:text-[#171923]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              persistProfile(
                                {
                                  ...liveProfile,
                                  services: liveProfile.services.filter((s) => s.id !== svc.id),
                                },
                                `Deleted service "${svc.name}"`,
                              )
                            }
                            className="rounded-lg border border-[#E9EBF0] bg-white p-1.5 text-[#737887] hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 4: STAFF & TEAM MEMBERS MANAGEMENT (PART 7 — MANDATORY)
         ==================================================================== */}
      {subTab === 'staff' && (
        <div className="space-y-4">
          {/* Privacy & Customer Feedback Behaviour Banner */}
          <div className="rounded-2xl border border-[#E9EBF0] bg-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#171923]">
                <Lock className="w-3.5 h-3.5 text-[#5146E5]" />
                <span>Staff Privacy & AI Mention Safeguards Active</span>
              </div>
              <p className="text-xs text-[#737887]">
                Internal Employee IDs and non-customer-facing staff are never exposed publicly. AI reviews mention a staff member <strong>only</strong> when selected by the customer, and personal names never auto-enter SEO keywords.
              </p>
            </div>
            {!readOnly && (
              <label className="inline-flex items-center gap-2 rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] px-3 py-2 text-xs font-medium text-[#171923] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={liveProfile.feedbackConfiguration?.autoIncludeStaffQuestion !== false}
                  onChange={(e) =>
                    persistProfile(
                      {
                        ...liveProfile,
                        feedbackConfiguration: {
                          ...liveProfile.feedbackConfiguration,
                          autoIncludeStaffQuestion: e.target.checked,
                        },
                      },
                      'Updated customer staff-selection question preference',
                    )
                  }
                />
                Ask "{ui.staffQuestionPrompt}"
              </label>
            )}
          </div>

          {!readOnly && (
            <div className="rounded-2xl border border-[#E9EBF0] bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#171923]">
                  {editingStaffId ? 'Edit Staff Member' : `Add ${ui.staffRoleLabel} / Team Member`}
                </h3>
                {editingStaffId && (
                  <button
                    type="button"
                    onClick={resetStaffForm}
                    className="text-xs text-[#737887] hover:text-[#171923]"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#737887] mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={stFullName}
                    onChange={(e) => setStFullName(e.target.value)}
                    placeholder="e.g. Rahul Verma"
                    className="w-full rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#737887] mb-1">
                    Designation / Role
                  </label>
                  <input
                    type="text"
                    value={stDesignation}
                    onChange={(e) => setStDesignation(e.target.value)}
                    placeholder={`e.g. Senior ${ui.staffRoleLabel}`}
                    className="w-full rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#737887] mb-1">
                    Department
                  </label>
                  <input
                    type="text"
                    value={stDepartment}
                    onChange={(e) => setStDepartment(e.target.value)}
                    placeholder="e.g. Hair Coloring, Chip Repair, Dental"
                    className="w-full rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={stSpecializations}
                  onChange={(e) => setStSpecializations(e.target.value)}
                  placeholder="Specializations (comma-separated, e.g. Balayage, Painless RCT)"
                  className="rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={stExperience}
                  onChange={(e) => setStExperience(e.target.value)}
                  placeholder="Work Experience (optional, e.g. 6+ Years)"
                  className="rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={stQualifications}
                  onChange={(e) => setStQualifications(e.target.value)}
                  placeholder="Verified Qualifications (optional, e.g. BDS, Certified Trainer)"
                  className="rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={stBio}
                  onChange={(e) => setStBio(e.target.value)}
                  placeholder="Short Bio (optional)"
                  className="sm:col-span-2 rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
                <div>
                  <input
                    type="text"
                    value={stEmployeeId}
                    onChange={(e) => setStEmployeeId(e.target.value)}
                    placeholder="Internal Employee ID (Private — never public)"
                    className="w-full rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {liveProfile.services.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-medium text-[#737887]">
                    Services Handled by This Staff Member:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {liveProfile.services.map((svc) => (
                      <label
                        key={svc.id}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={stServiceIds.includes(svc.id)}
                          onChange={(e) =>
                            setStServiceIds((prev) =>
                              e.target.checked
                                ? [...prev, svc.id]
                                : prev.filter((id) => id !== svc.id),
                            )
                          }
                        />
                        {svc.name}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E9EBF0]">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#171923] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stActive}
                      onChange={(e) => setStActive(e.target.checked)}
                    />
                    Active Status
                  </label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#171923] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={stCustomerFacing}
                      onChange={(e) => setStCustomerFacing(e.target.checked)}
                    />
                    Customer-Facing Role
                  </label>
                  <input
                    ref={staffImgRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const dataUrl = await compressLogoFile(f);
                      setStAvatarUrl(dataUrl);
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => staffImgRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1.5 text-xs font-medium text-[#171923]"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    {stAvatarUrl ? 'Photo Attached' : 'Profile Photo'}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveStaff}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5146E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {editingStaffId ? 'Update Staff Member' : 'Add Staff Member'}
                </button>
              </div>
            </div>
          )}

          {/* Staff Directory with Search & Role/Department Filters */}
          <div className="rounded-2xl border border-[#E9EBF0] bg-white p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h3 className="text-sm font-semibold text-[#171923]">
                {ui.staffSectionTitle} ({filteredStaff.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#737887] absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={staffSearch}
                    onChange={(e) => setStaffSearch(e.target.value)}
                    placeholder="Search staff by name..."
                    className="rounded-xl border border-[#E9EBF0] pl-8 pr-3 py-1.5 text-xs"
                  />
                </div>
                <select
                  value={staffRoleFilter}
                  onChange={(e) => setStaffRoleFilter(e.target.value)}
                  className="rounded-xl border border-[#E9EBF0] px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="all">All Designations</option>
                  {uniqueDesignations.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
                <select
                  value={staffDeptFilter}
                  onChange={(e) => setStaffDeptFilter(e.target.value)}
                  className="rounded-xl border border-[#E9EBF0] px-2.5 py-1.5 text-xs bg-white"
                >
                  <option value="all">All Departments</option>
                  {uniqueDepartments.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredStaff.length === 0 ? (
              <p className="text-xs text-[#737887] py-4">
                No staff members added yet. Staff is completely optional — businesses without individual customer-facing staff operate normally.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredStaff.map((st) => (
                  <div
                    key={st.id}
                    className={`rounded-xl border p-3.5 flex items-start justify-between gap-3 ${
                      st.active === false
                        ? 'border-slate-200 bg-slate-50 opacity-65'
                        : 'border-[#E9EBF0] bg-[#F8F9FB]'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      {st.avatarUrl ? (
                        <img
                          src={st.avatarUrl}
                          alt={st.fullName}
                          className="h-10 w-10 rounded-full object-cover border border-[#E9EBF0] shrink-0"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-full bg-[#5146E5]/10 text-[#5146E5] flex items-center justify-center text-xs font-bold shrink-0">
                          {st.fullName.charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-[#171923]">{st.fullName}</span>
                          <span className="text-xs text-[#737887]">· {st.designation}</span>
                          {st.department && (
                            <span className="rounded-md bg-white border border-[#E9EBF0] px-2 py-0.5 text-[10px] text-[#737887]">
                              {st.department}
                            </span>
                          )}
                          <ItemVerificationPill
                            status={st.verificationStatus}
                            confidence={st.confidenceScore}
                          />
                        </div>
                        {st.specializations && st.specializations.length > 0 && (
                          <div className="text-[11px] text-[#737887]">
                            Specializations: {st.specializations.join(', ')}
                          </div>
                        )}
                        <div className="flex flex-wrap items-center gap-2 text-[10px] text-[#737887]">
                          <span>
                            {st.customerFacing !== false ? 'Customer-Facing' : 'Internal Only'}
                          </span>
                          {st.employeeId && (
                            <span className="inline-flex items-center gap-1 rounded bg-slate-200/70 px-1.5 py-0.5 text-slate-700">
                              <Lock className="w-2.5 h-2.5" /> ID: {st.employeeId} (Private)
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {!readOnly && (
                      <div className="flex items-center gap-1 shrink-0">
                        {st.verificationStatus !== 'owner_confirmed' && (
                          <button
                            type="button"
                            onClick={() =>
                              persistProfile(
                                {
                                  ...liveProfile,
                                  staffMembers: liveProfile.staffMembers.map((m) =>
                                    m.id === st.id
                                      ? {
                                          ...m,
                                          verificationStatus: 'owner_confirmed',
                                          updatedAt: nowIso(),
                                        }
                                      : m,
                                  ),
                                },
                                `Confirmed staff member "${st.fullName}"`,
                              )
                            }
                            className="rounded-lg bg-emerald-600 p-1.5 text-white"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEditStaff(st)}
                          className="rounded-lg border border-[#E9EBF0] bg-white p-1.5 text-[#737887] hover:text-[#171923]"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            persistProfile(
                              {
                                ...liveProfile,
                                staffMembers: liveProfile.staffMembers.filter(
                                  (m) => m.id !== st.id,
                                ),
                              },
                              `Removed staff member "${st.fullName}"`,
                            )
                          }
                          className="rounded-lg border border-[#E9EBF0] bg-white p-1.5 text-[#737887] hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 5: SPECIALTIES & EXPERTISE vs AMENITIES & FACILITIES (PART 8)
         ==================================================================== */}
      {subTab === 'attributes' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Specialties & Expertise */}
          <div className="rounded-2xl border border-[#E9EBF0] bg-white p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#171923] flex items-center gap-2">
                <Award className="w-4 h-4 text-[#5146E5]" />
                {ui.specialtiesSectionTitle}
              </h3>
              <p className="text-xs text-[#737887] mt-0.5">
                Core craftsmanship, signature strengths, and domain expertise that set your business apart.
              </p>
            </div>

            {!readOnly && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSpecialtyText}
                  onChange={(e) => setNewSpecialtyText(e.target.value)}
                  placeholder="e.g. Authentic Lebanese Charcoal Grill, Chip-Level Repair"
                  className="flex-1 rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newSpecialtyText.trim()) return;
                    const item: KnowledgeAttributeItem = {
                      id: `spec_${Date.now()}`,
                      name: newSpecialtyText.trim(),
                      kind: 'specialty',
                      active: true,
                      source: 'manual',
                      confidenceScore: 1,
                      verificationStatus: 'owner_confirmed',
                      updatedAt: nowIso(),
                    };
                    setNewSpecialtyText('');
                    await persistProfile(
                      { ...liveProfile, specialties: [...liveProfile.specialties, item] },
                      `Added specialty "${item.name}"`,
                    );
                  }}
                  className="rounded-xl bg-[#5146E5] px-4 py-2 text-xs font-semibold text-white"
                >
                  Add
                </button>
              </div>
            )}

            <div className="space-y-2">
              {liveProfile.specialties.map((sp) => (
                <div
                  key={sp.id}
                  className="flex items-center justify-between rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[#171923]">{sp.name}</span>
                    <ItemVerificationPill
                      status={sp.verificationStatus}
                      confidence={sp.confidenceScore}
                    />
                  </div>
                  {!readOnly && (
                    <div className="flex items-center gap-1">
                      {sp.verificationStatus !== 'owner_confirmed' && (
                        <button
                          type="button"
                          onClick={() =>
                            persistProfile(
                              {
                                ...liveProfile,
                                specialties: liveProfile.specialties.map((x) =>
                                  x.id === sp.id
                                    ? { ...x, verificationStatus: 'owner_confirmed', updatedAt: nowIso() }
                                    : x,
                                ),
                              },
                              `Confirmed specialty "${sp.name}"`,
                            )
                          }
                          className="rounded-md bg-emerald-600 p-1 text-white"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          persistProfile(
                            {
                              ...liveProfile,
                              specialties: liveProfile.specialties.filter((x) => x.id !== sp.id),
                            },
                            `Removed specialty "${sp.name}"`,
                          )
                        }
                        className="text-[#737887] hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Amenities & Facilities (Strictly Separate from Services!) */}
          <div className="rounded-2xl border border-[#E9EBF0] bg-white p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-[#171923] flex items-center gap-2">
                <Wifi className="w-4 h-4 text-[#5146E5]" />
                {ui.amenitiesSectionTitle}
              </h3>
              <p className="text-xs text-[#737887] mt-0.5">
                On-site customer comforts (Wi-Fi, Parking, AC, Wheelchair Access, Kids Area) — kept strictly separate from Services.
              </p>
            </div>

            {!readOnly && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newAmenityText}
                  onChange={(e) => setNewAmenityText(e.target.value)}
                  placeholder="e.g. Free Wi-Fi, Dedicated Parking, AC Seating"
                  className="flex-1 rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newAmenityText.trim()) return;
                    const item: KnowledgeAttributeItem = {
                      id: `amen_${Date.now()}`,
                      name: newAmenityText.trim(),
                      kind: 'amenity',
                      active: true,
                      source: 'manual',
                      confidenceScore: 1,
                      verificationStatus: 'owner_confirmed',
                      updatedAt: nowIso(),
                    };
                    setNewAmenityText('');
                    await persistProfile(
                      { ...liveProfile, amenities: [...liveProfile.amenities, item] },
                      `Added amenity "${item.name}"`,
                    );
                  }}
                  className="rounded-xl bg-[#5146E5] px-4 py-2 text-xs font-semibold text-white"
                >
                  Add
                </button>
              </div>
            )}

            <div className="space-y-2">
              {liveProfile.amenities.map((am) => (
                <div
                  key={am.id}
                  className="flex items-center justify-between rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[#171923]">{am.name}</span>
                    <ItemVerificationPill
                      status={am.verificationStatus}
                      confidence={am.confidenceScore}
                    />
                  </div>
                  {!readOnly && (
                    <div className="flex items-center gap-1">
                      {am.verificationStatus !== 'owner_confirmed' && (
                        <button
                          type="button"
                          onClick={() =>
                            persistProfile(
                              {
                                ...liveProfile,
                                amenities: liveProfile.amenities.map((x) =>
                                  x.id === am.id
                                    ? { ...x, verificationStatus: 'owner_confirmed', updatedAt: nowIso() }
                                    : x,
                                ),
                              },
                              `Confirmed amenity "${am.name}"`,
                            )
                          }
                          className="rounded-md bg-emerald-600 p-1 text-white"
                        >
                          <Check className="w-3 h-3" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          persistProfile(
                            {
                              ...liveProfile,
                              amenities: liveProfile.amenities.filter((x) => x.id !== am.id),
                            },
                            `Removed amenity "${am.name}"`,
                          )
                        }
                        className="text-[#737887] hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          SUB-TAB 6: 7-BUCKET INTELLIGENT SEO ENGINE (PART 10)
         ==================================================================== */}
      {subTab === 'seo' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#E9EBF0] bg-white p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#171923]">
                  7-Bucket Local SEO Keyword Intelligence
                </h3>
                <p className="text-xs text-[#737887]">
                  Generated strictly from verified offerings & location. Staff personal names are excluded automatically; verified specializations are supported. No search ranking guarantees are made, and keywords are never forced into every review.
                </p>
              </div>
              {!readOnly && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleRegenerateSevenBucketSeo}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5146E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA] shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Regenerate 7-Bucket SEO
                </button>
              )}
            </div>

            {/* Language Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E9EBF0]">
              <div className="flex flex-wrap gap-1.5">
                {allowedLanguages.map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setSeoLang(lang)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                      seoLang === lang
                        ? 'bg-[#171923] text-white'
                        : 'bg-[#F8F9FB] text-[#737887] hover:text-[#171923]'
                    }`}
                  >
                    {LANGUAGE_LABELS[lang]}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Filter className="w-3.5 h-3.5 text-[#737887] absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={seoSearch}
                  onChange={(e) => setSeoSearch(e.target.value)}
                  placeholder="Search keywords..."
                  className="rounded-xl border border-[#E9EBF0] pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
            </div>

            {/* 7 Bucket Filter Pills */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSeoBucketFilter('all')}
                className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                  seoBucketFilter === 'all'
                    ? 'bg-[#5146E5] text-white'
                    : 'bg-[#F8F9FB] text-[#737887]'
                }`}
              >
                All Buckets
              </button>
              {(Object.keys(SEO_BUCKET_LABELS) as SeoBucketKey[]).map((bk) => (
                <button
                  key={bk}
                  type="button"
                  onClick={() => setSeoBucketFilter(bk)}
                  className={`rounded-full px-3 py-1 text-[11px] font-medium ${
                    seoBucketFilter === bk
                      ? 'bg-[#5146E5] text-white'
                      : 'bg-[#F8F9FB] text-[#737887]'
                  }`}
                >
                  {SEO_BUCKET_LABELS[bk]}
                </button>
              ))}
            </div>

            {/* Manual Add Keyword Row */}
            {!readOnly && (
              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <input
                  type="text"
                  value={newSeoPhrase}
                  onChange={(e) => setNewSeoPhrase(e.target.value)}
                  placeholder="Add custom local search keyword (superlatives like 'best' stripped automatically)"
                  className="flex-1 rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs"
                />
                <select
                  value={newSeoBucket}
                  onChange={(e) => setNewSeoBucket(e.target.value as SeoBucketKey)}
                  className="rounded-xl border border-[#E9EBF0] px-3 py-2 text-xs bg-white"
                >
                  {(Object.keys(SEO_BUCKET_LABELS) as SeoBucketKey[]).map((bk) => (
                    <option key={bk} value={bk}>
                      {SEO_BUCKET_LABELS[bk]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={async () => {
                    const cleaned = sanitizeSeoKeywordPhrase(newSeoPhrase);
                    if (!cleaned) {
                      setError('Please enter a descriptive 3+ character phrase without hype words.');
                      return;
                    }
                    const newItem: SeoIntelligenceItem = {
                      id: `seo_custom_${Date.now()}`,
                      phrase: cleaned,
                      bucket: newSeoBucket,
                      language: seoLang,
                      approved: true,
                      source: 'manual',
                    };
                    setNewSeoPhrase('');
                    await handleUpdateSeoItems(
                      [...currentSeoItems, newItem],
                      `Added custom SEO keyword "${cleaned}"`,
                    );
                  }}
                  className="rounded-xl bg-[#171923] px-4 py-2 text-xs font-semibold text-white"
                >
                  Add Keyword
                </button>
              </div>
            )}

            {/* SEO Keyword Items List */}
            {filteredSeoItems.length === 0 ? (
              <p className="text-xs text-[#737887] py-4">
                No SEO keywords in this bucket yet. Click <strong>Regenerate 7-Bucket SEO</strong> to build contextual suggestions from your verified profile.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {filteredSeoItems.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                      item.approved
                        ? 'border-[#E9EBF0] bg-[#F8F9FB]'
                        : 'border-slate-200 bg-slate-50 opacity-60'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      {editingSeoId === item.id ? (
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={editingSeoText}
                            onChange={(e) => setEditingSeoText(e.target.value)}
                            className="flex-1 rounded border border-[#5146E5] bg-white px-2 py-0.5 text-xs"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const cleaned = sanitizeSeoKeywordPhrase(editingSeoText);
                              if (!cleaned) return;
                              setEditingSeoId(null);
                              await handleUpdateSeoItems(
                                currentSeoItems.map((x) =>
                                  x.id === item.id ? { ...x, phrase: cleaned } : x,
                                ),
                                `Edited SEO keyword to "${cleaned}"`,
                              );
                            }}
                            className="rounded bg-[#5146E5] px-2 py-0.5 text-white text-[11px]"
                          >
                            Save
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="font-medium text-[#171923] truncate">{item.phrase}</div>
                          <div className="text-[10px] text-[#737887]">
                            {SEO_BUCKET_LABELS[item.bucket]}
                          </div>
                        </>
                      )}
                    </div>

                    {!readOnly && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateSeoItems(
                              currentSeoItems.map((x) =>
                                x.id === item.id ? { ...x, approved: !x.approved } : x,
                              ),
                              `${item.approved ? 'Paused' : 'Approved'} keyword "${item.phrase}"`,
                            )
                          }
                          className={`rounded-lg px-2 py-1 text-[10px] font-semibold ${
                            item.approved
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-white text-[#737887] border border-[#E9EBF0]'
                          }`}
                        >
                          {item.approved ? 'Approved' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSeoId(item.id);
                            setEditingSeoText(item.phrase);
                          }}
                          className="rounded-lg border border-[#E9EBF0] bg-white p-1 text-[#737887] hover:text-[#171923]"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateSeoItems(
                              currentSeoItems.filter((x) => x.id !== item.id),
                              `Deleted keyword "${item.phrase}"`,
                            )
                          }
                          className="rounded-lg border border-[#E9EBF0] bg-white p-1 text-[#737887] hover:text-rose-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
