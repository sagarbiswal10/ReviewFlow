import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Globe,
  Loader2,
  MapPin,
  Package,
  Plus,
  QrCode,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Wand2,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import type {
  BusinessCategory,
  BusinessKnowledgeProfile,
  BusinessQrMetadata,
  EnabledFeatures,
  FormTemplateId,
  GoogleBusinessConnection,
  InformationSourceRecord,
  KnowledgeAttributeItem,
  KnowledgeProductItem,
  KnowledgeServiceItem,
  PackageTier,
  ReviewFlowMode,
  ReviewStyle,
  StaffMemberProfile,
} from '../types';
import {
  createCategoryQuestions,
  DEFAULT_ENABLED_FEATURES,
  DEMO_BISTRO_LOGO,
  DEMO_SALON_LOGO,
} from '../data/categoryPresets';
import { getResolvedSubcategoryTemplate } from '../data/businessTaxonomy';
import { getCategoryFieldConfig } from '../data/categoryUiConfig';
import { getStarterReferenceReviewsForCategory } from '../data/realReviewDatasets';
import {
  createBusiness,
  generateRandomToken,
  sanitizeSlug,
} from '../services/businessService';
import {
  analyzeBusinessDescriptionApi,
  classifyBusinessApi,
  extractBusinessDocumentsApi,
  importBusinessFromWebsiteApi,
  readFilesForExtraction,
} from '../services/businessIntelligenceClient';
import { useCategoryCatalog } from '../services/categoryCatalogService';
import {
  computeOverallVerificationStatus,
  extractVerifiedSummariesForBusinessSync,
  saveBusinessKnowledgeProfile,
} from '../services/knowledgeProfileService';
import { getPublicAppUrl } from '../utils/apiClient';
import { copyToClipboard } from '../utils/clipboard';
import { sanitizePackageTier, sanitizeReviewFlowModeForTier } from '../utils/domainHelpers';
import { generateDynamicQuestionsFromProfile } from '../utils/dynamicQuestionEngine';
import {
  buildDynamicDashboardConfig,
  mapToClosestLegacyCategory,
} from '../utils/dynamicUiEngine';
import {
  buildBusinessReviewLandingUrl,
  clearPendingGoogleConnection,
  readPendingGoogleConnection,
  resolveConnectedGoogleReviewUrl,
} from '../utils/googleConnection';
import { validateAndDedupeClassification } from '../utils/knowledgeProfilePure';
import { compressLogoFile } from '../utils/qrAndPdf';
import {
  buildSevenBucketSeoIntelligence,
  syncApprovedSeoItemsToLegacyFields,
} from '../utils/seoKeywordEngine';
import { sanitizeExternalUrl } from '../utils/urlAndAuth';
import { useAutoDismiss } from '../hooks/useAutoDismiss';
import { BusinessLogo } from './BusinessLogo';
import { AiBusinessClassificationPanel } from './AiBusinessClassificationPanel';
import { GoogleBusinessConnectionPanel } from './GoogleBusinessConnectionPanel';
import {
  OnboardingIntelligenceReview,
  type EditableIntelligenceDraft,
} from './OnboardingIntelligenceReview';

interface OnboardingModalProps {
  ownerId: string;
  userEmail: string;
  isAdmin?: boolean;
  canClose: boolean;
  onClose: () => void;
  onCreated: (businessId: string) => void;
}

type OnboardingIntakeOption =
  | 'ai_description'
  | 'website_import'
  | 'document_upload'
  | 'manual';

export function OnboardingModal({
  ownerId,
  userEmail,
  isAdmin = false,
  canClose,
  onClose,
  onCreated,
}: OnboardingModalProps) {
  const { catalog } = useCategoryCatalog();
  const initialTemplate = useMemo(
    () => getResolvedSubcategoryTemplate('other_general_business', 'Other Businesses'),
    [],
  );

  // Screen navigation: 1 = Business Info, 2 = Intelligent Intake (Options A/B/C/D), 3 = Launched
  const [screen, setScreen] = useState<1 | 2 | 3>(1);
  const [intakeOption, setIntakeOption] = useState<OnboardingIntakeOption>('ai_description');

  const pendingGoogleDraft = useMemo(() => readPendingGoogleConnection(), []);

  // Screen 1 — Core Business Identity
  const [name, setName] = useState(() => pendingGoogleDraft?.connection.businessName || '');
  const [ownerName, setOwnerName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState(() => pendingGoogleDraft?.city || '');
  const [address, setAddress] = useState(() => pendingGoogleDraft?.connection.address || '');
  const [website, setWebsite] = useState('');
  const [googleReviewUrl, setGoogleReviewUrl] = useState(
    () => pendingGoogleDraft?.connection.reviewUrl || '',
  );
  const [googleConnection, setGoogleConnection] = useState<GoogleBusinessConnection | null>(
    () => pendingGoogleDraft?.connection || null,
  );
  const [qrMeta, setQrMeta] = useState<BusinessQrMetadata | undefined>(undefined);
  const [businessDescription, setBusinessDescription] = useState('');
  const [phone, setPhone] = useState('');
  const [contactEmail, setContactEmail] = useState(userEmail);
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#5146E5');
  const [formTemplate] = useState<FormTemplateId>('classic_cards');
  const [defaultStyle, setDefaultStyle] = useState<ReviewStyle>('short');

  // Taxonomy fallback & category config compatibility (defaults to Other Businesses so detailed info drives reviews)
  const [category, setCategory] = useState<BusinessCategory>('Other Businesses');
  const [categoryId, setCategoryId] = useState(initialTemplate.categoryId);
  const [typeId, setTypeId] = useState(initialTemplate.typeId);
  const [subcategoryId, setSubcategoryId] = useState(initialTemplate.subcategoryId);
  const [subcategoryName, setSubcategoryName] = useState(initialTemplate.subcategoryName);
  const [templateVersion, setTemplateVersion] = useState(initialTemplate.version || 1);
  const legacyFieldConfig = useMemo(() => getCategoryFieldConfig(category), [category]);

  // Admin & Plan Configuration
  const [clientEmail, setClientEmail] = useState(isAdmin ? '' : userEmail);
  const [clientAccessLevel, setClientAccessLevel] = useState<
    'read_only' | 'qr_and_questions' | 'full'
  >('full');
  const [packageTier, setPackageTier] = useState<PackageTier>('standard_plus');
  const [reviewFlowMode, setReviewFlowMode] = useState<ReviewFlowMode>('ai_drafted_instant');
  const [allowClientFlowModeSwitch, setAllowClientFlowModeSwitch] = useState<boolean>(true);
  const [enabledFeatures, setEnabledFeatures] = useState<EnabledFeatures>({
    ...DEFAULT_ENABLED_FEATURES,
    gbpAutoReply: false,
    formTemplates: true,
    qrStudio: true,
    brandingSettings: true,
  });
  const [showAdminPlanDrawer, setShowAdminPlanDrawer] = useState(isAdmin);

  // Screen 2 — Intelligence Extraction & Manual Draft State
  const [aiNarrativeInput, setAiNarrativeInput] = useState('');
  const [websiteImportUrl, setWebsiteImportUrl] = useState('');
  const [selectedDocs, setSelectedDocs] = useState<File[]>([]);
  const [extracting, setExtracting] = useState(false);

  const [intelligenceDraft, setIntelligenceDraft] = useState<EditableIntelligenceDraft>(() => ({
    customBusinessType: '',
    mainCategory: 'Other Businesses',
    secondaryActivities: [],
    businessDescription: '',
    products: [],
    services: [],
    staffMembers: [],
    specialties: [],
    amenities: [],
    informationSource: {
      id: 'src_initial',
      sourceType: 'manual',
      label: 'Manual Entry',
      extractedAt: new Date().toISOString(),
      itemCount: 0,
    },
  }));
  const [hasExtractedIntelligence, setHasExtractedIntelligence] = useState(false);

  // Option D — 7 Skippable Manual Sections
  const [openManualSection, setOpenManualSection] = useState<number>(1);
  const [manualProdName, setManualProdName] = useState('');
  const [manualProdCat, setManualProdCat] = useState('');
  const [manualProdPrice, setManualProdPrice] = useState('');
  const [manualSvcName, setManualSvcName] = useState('');
  const [manualSvcCat, setManualSvcCat] = useState('');
  const [manualSvcDuration, setManualSvcDuration] = useState('');
  const [manualSvcPrice, setManualSvcPrice] = useState('');
  const [manualStaffName, setManualStaffName] = useState('');
  const [manualStaffRole, setManualStaffRole] = useState('');
  const [manualStaffDept, setManualStaffDept] = useState('');
  const [manualStaffSpecs, setManualStaffSpecs] = useState('');
  const [manualStaffEmpId, setManualStaffEmpId] = useState('');
  const [manualStaffCustomerFacing, setManualStaffCustomerFacing] = useState(true);
  const [manualSpecInput, setManualSpecInput] = useState('');
  const [manualAmenInput, setManualAmenInput] = useState('');
  const [manualSecondaryInput, setManualSecondaryInput] = useState('');

  // Launch status
  const [submitting, setSubmitting] = useState(false);
  const [createdBusinessId, setCreatedBusinessId] = useState<string | null>(null);
  const [createdSlug, setCreatedSlug] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [error, setError] = useState('');
  useAutoDismiss(error, () => setError(''), 6500);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!slugTouched) {
      setSlug(sanitizeSlug(name || 'my-business'));
    }
  }, [name, slugTouched]);

  const applySamplePreset = (
    presetKey: 'shawarma' | 'salon' | 'computer' | 'dental' | 'custom3d',
  ) => {
    const nowIso = new Date().toISOString();
    setSlugTouched(false);
    if (presetKey === 'shawarma') {
      setName('Shawarma Hub');
      setLocality('Baner');
      setCity('Pune');
      setAddress('High Street Food Lane, Baner, Pune');
      setGoogleReviewUrl('https://www.google.com/maps');
      setLogoDataUrl(DEMO_BISTRO_LOGO);
      setPrimaryColor('#EA580C');
      setCategory('Fast Food & Street Food');
      const desc =
        'Authentic charcoal-grilled Lebanese & Arabian shawarma outlet in Baner, Pune serving Chicken Rumali Shawarma, Peri Peri Cheese Shawarma, Crispy Falafel Wraps, Loaded Fries, and Mint Mojito with dine-in, takeaway, and late-night delivery.';
      setBusinessDescription(desc);
      setAiNarrativeInput(desc);
      setIntelligenceDraft({
        customBusinessType: 'Shawarma Shop',
        mainCategory: 'Fast Food & Street Food',
        secondaryActivities: ['Takeaway Counter', 'Late-Night Delivery'],
        businessDescription: desc,
        products: [
          {
            id: 'prod_1',
            name: 'Chicken Rumali Shawarma',
            category: 'Signature Wraps',
            priceLabel: '₹140',
            active: true,
            source: 'manual',
            confidenceScore: 1,
            verificationStatus: 'owner_confirmed',
            updatedAt: nowIso,
          },
          {
            id: 'prod_2',
            name: 'Peri Peri Cheese Shawarma',
            category: 'Signature Wraps',
            priceLabel: '₹170',
            active: true,
            source: 'manual',
            confidenceScore: 1,
            verificationStatus: 'owner_confirmed',
            updatedAt: nowIso,
          },
          {
            id: 'prod_3',
            name: 'Crispy Falafel Platter',
            category: 'Platters & Sides',
            priceLabel: '₹190',
            active: true,
            source: 'manual',
            confidenceScore: 1,
            verificationStatus: 'owner_confirmed',
            updatedAt: nowIso,
          },
        ],
        services: [
          {
            id: 'svc_1',
            name: 'Quick Counter Takeaway',
            category: 'Ordering',
            assignedStaffIds: [],
            active: true,
            source: 'manual',
            confidenceScore: 1,
            verificationStatus: 'owner_confirmed',
            updatedAt: nowIso,
          },
          {
            id: 'svc_2',
            name: 'Dine-In Seating',
            category: 'Ordering',
            assignedStaffIds: [],
            active: true,
            source: 'manual',
            confidenceScore: 1,
            verificationStatus: 'owner_confirmed',
            updatedAt: nowIso,
          },
        ],
        staffMembers: [],
        specialties: [
          {
            id: 'sp_1',
            name: 'Fresh In-House Garlic Toum Sauce',
            kind: 'specialty',
            active: true,
            source: 'manual',
            confidenceScore: 1,
            verificationStatus: 'owner_confirmed',
            updatedAt: nowIso,
          },
          {
            id: 'sp_2',
            name: 'Live Charcoal Spit Grill',
            kind: 'specialty',
            active: true,
            source: 'manual',
            confidenceScore: 1,
            verificationStatus: 'owner_confirmed',
            updatedAt: nowIso,
          },
        ],
        amenities: [
          {
            id: 'am_1',
            name: 'Hygienic Open Kitchen',
            kind: 'amenity',
            active: true,
            source: 'manual',
            confidenceScore: 1,
            verificationStatus: 'owner_confirmed',
            updatedAt: nowIso,
          },
        ],
        informationSource: {
          id: 'src_preset_shawarma',
          sourceType: 'manual',
          label: 'Shawarma Hub Sample Preset',
          extractedAt: nowIso,
          itemCount: 8,
        },
      });
      setHasExtractedIntelligence(true);
    } else if (presetKey === 'salon') {
      setName('Velvet Crown Hair Studio');
      setLocality('Bandra West');
      setCity('Mumbai');
      setAddress('Linking Road, Bandra West, Mumbai');
      setGoogleReviewUrl('https://www.google.com/maps');
      setLogoDataUrl(DEMO_SALON_LOGO);
      setPrimaryColor('#7C3AED');
      setCategory('Hair Salons');
      const desc =
        'Unisex hair & skin studio in Bandra West offering Keratin Hair Spa, Balayage Coloring, Precision Haircuts, and Hydra Facials led by Senior Stylist Rahul Verma and Color Specialist Neha Kapoor.';
      setBusinessDescription(desc);
      setAiNarrativeInput(desc);
    } else if (presetKey === 'computer') {
      setName('TechForge Computers & Repair Lab');
      setLocality('Kothrud');
      setCity('Pune');
      setAddress('Paud Road, Kothrud, Pune');
      setGoogleReviewUrl('https://www.google.com/maps');
      setPrimaryColor('#2563EB');
      setCategory('Retail Stores');
      const desc =
        'Multi-activity Computer Shop in Kothrud selling Custom Gaming PCs, RTX Laptops, NVMe SSDs, and Mechanical Keyboards alongside Chip-Level Motherboard Repair, OS Tune-Up, and Thermal Paste Servicing.';
      setBusinessDescription(desc);
      setAiNarrativeInput(desc);
    } else if (presetKey === 'dental') {
      setName('PearlCare Dental & Implant Clinic');
      setLocality('Indiranagar');
      setCity('Bengaluru');
      setAddress('100 Feet Road, Indiranagar, Bengaluru');
      setGoogleReviewUrl('https://www.google.com/maps');
      setPrimaryColor('#0D9488');
      setCategory('Healthcare');
      const desc =
        'Modern dental clinic in Indiranagar offering Painless Root Canal Treatment, Dental Implants, Clear Aligners, and Ultrasonic Scaling with digital X-ray diagnostics and sterilized suites.';
      setBusinessDescription(desc);
      setAiNarrativeInput(desc);
    } else {
      setName('LayerCraft 3D Printing & Prototyping Lab');
      setLocality('HSR Layout');
      setCity('Bengaluru');
      setAddress('27th Main, HSR Layout, Bengaluru');
      setGoogleReviewUrl('https://www.google.com/maps');
      setPrimaryColor('#5146E5');
      setCategory('Other Businesses');
      const desc =
        'Custom uncategorized fabrication studio in HSR Layout offering Resin Miniatures, Carbon-Fiber FDM Functional Parts, Architectural Scale Models, CAD 3D Scanning, and Small-Batch Silicone Molding.';
      setBusinessDescription(desc);
      setAiNarrativeInput(desc);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressLogoFile(file);
      setLogoDataUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process logo image.');
    }
  };

  const handleContinueToScreen2 = () => {
    if (!name.trim()) {
      setError('Please enter your Business Name to continue.');
      return;
    }
    if (!locality.trim() && !city.trim() && !address.trim()) {
      setError('Please enter at least your Locality or City.');
      return;
    }
    const cleanClientEmail = clientEmail.trim().toLowerCase();
    if (cleanClientEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanClientEmail)) {
      setError('Please enter a valid Client Login Email (or leave it blank to assign later).');
      return;
    }
    if (!aiNarrativeInput.trim() && businessDescription.trim()) {
      setAiNarrativeInput(businessDescription.trim());
    }
    if (!websiteImportUrl.trim() && website.trim()) {
      setWebsiteImportUrl(website.trim());
    }
    setScreen(2);
  };

  const [manualClassifying, setManualClassifying] = useState(false);
  const [manualClassifyError, setManualClassifyError] = useState<string | null>(null);

  const applyExtractionPayloadToDraft = (
    intelligence: Awaited<ReturnType<typeof analyzeBusinessDescriptionApi>>,
  ) => {
    const mappedLegacy = mapToClosestLegacyCategory({
      mainCategory: intelligence.businessIdentity.mainCategory,
      customBusinessType: intelligence.businessIdentity.customBusinessType,
      businessDescription: intelligence.businessIdentity.businessDescription,
    });
    setCategory(mappedLegacy);
    if (!locality && intelligence.businessIdentity.locality) {
      setLocality(intelligence.businessIdentity.locality);
    }
    if (!city && intelligence.businessIdentity.city) {
      setCity(intelligence.businessIdentity.city);
    }
    if (intelligence.businessIdentity.businessDescription && !businessDescription.trim()) {
      setBusinessDescription(intelligence.businessIdentity.businessDescription);
    }
    setIntelligenceDraft({
      customBusinessType:
        intelligence.aiClassification?.primaryCategory ||
        intelligence.businessIdentity.customBusinessType ||
        intelligence.businessIdentity.mainCategory ||
        'Local Business',
      mainCategory: intelligence.businessIdentity.mainCategory || mappedLegacy,
      secondaryActivities:
        intelligence.aiClassification?.subcategories ||
        intelligence.businessIdentity.secondaryActivities ||
        [],
      businessDescription:
        intelligence.businessIdentity.businessDescription || businessDescription,
      aiClassification: intelligence.aiClassification,
      products: intelligence.products || [],
      services: intelligence.services || [],
      staffMembers: intelligence.staffMembers || [],
      specialties: intelligence.specialties || [],
      amenities: intelligence.amenities || [],
      informationSource: intelligence.informationSource,
    });
    setHasExtractedIntelligence(true);
  };

  const handleClassifyManualDescription = async () => {
    const narrative = businessDescription.trim() || aiNarrativeInput.trim();
    if (narrative.length < 10) {
      setManualClassifyError(
        'Please describe your business in at least a short sentence so Gemini can classify it.',
      );
      return;
    }
    setManualClassifying(true);
    setManualClassifyError(null);
    try {
      const result = await classifyBusinessApi({
        businessName: name.trim(),
        description: narrative,
        locality: locality.trim(),
        city: city.trim(),
        products: intelligenceDraft.products.map((p) => p.name),
        services: intelligenceDraft.services.map((s) => s.name),
        existingClassification: intelligenceDraft.customBusinessType
          ? {
              primaryCategory: intelligenceDraft.customBusinessType,
              subcategories: intelligenceDraft.secondaryActivities,
            }
          : undefined,
      });
      const mappedLegacy = mapToClosestLegacyCategory({
        mainCategory: result.intelligence.businessIdentity.mainCategory,
        customBusinessType: result.classification.primaryCategory,
        businessDescription: narrative,
      });
      setCategory(mappedLegacy);
      setSubcategoryName(result.classification.primaryCategory);
      setIntelligenceDraft((prev) => ({
        ...prev,
        mainCategory: result.intelligence.businessIdentity.mainCategory || mappedLegacy,
        customBusinessType: result.classification.primaryCategory,
        secondaryActivities: result.classification.subcategories,
        businessDescription: narrative,
        aiClassification: result.classification,
      }));
    } catch (err) {
      setManualClassifyError(
        err instanceof Error
          ? err.message
          : 'AI classification failed. Your previous categories were kept.',
      );
    } finally {
      setManualClassifying(false);
    }
  };

  const handleRunAiDescriptionAnalysis = async () => {
    const narrative = aiNarrativeInput.trim() || businessDescription.trim();
    if (narrative.length < 10) {
      setError(
        'Please write 1–3 sentences describing what your business sells, services offered, or specialties.',
      );
      return;
    }
    setExtracting(true);
    setError('');
    try {
      const intelligence = await analyzeBusinessDescriptionApi({
        businessName: name.trim(),
        description: narrative,
        locality: locality.trim(),
        city: city.trim(),
      });
      applyExtractionPayloadToDraft(intelligence);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not analyze description.');
    } finally {
      setExtracting(false);
    }
  };

  const handleRunWebsiteImport = async () => {
    const targetUrl = websiteImportUrl.trim() || website.trim();
    if (!targetUrl) {
      setError('Please enter a public website URL (e.g. https://yourbusiness.com).');
      return;
    }
    setExtracting(true);
    setError('');
    try {
      const intelligence = await importBusinessFromWebsiteApi({
        businessName: name.trim(),
        websiteUrl: targetUrl,
        locality: locality.trim(),
        city: city.trim(),
      });
      setWebsite(targetUrl);
      applyExtractionPayloadToDraft(intelligence);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Website extraction failed.');
    } finally {
      setExtracting(false);
    }
  };

  const handleRunDocumentExtraction = async () => {
    if (selectedDocs.length === 0) {
      setError('Please choose at least one PDF, menu photo, or catalogue file.');
      return;
    }
    setExtracting(true);
    setError('');
    try {
      const payloads = await readFilesForExtraction(selectedDocs);
      const intelligence = await extractBusinessDocumentsApi({
        businessName: name.trim(),
        locality: locality.trim(),
        city: city.trim(),
        description: businessDescription.trim(),
        documents: payloads,
      });
      applyExtractionPayloadToDraft(intelligence);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document extraction failed.');
    } finally {
      setExtracting(false);
    }
  };

  const handleLaunchBusiness = async () => {
    if (!name.trim()) {
      setError('Business Name is required.');
      return;
    }

    // Warn if AI suggested items were extracted in Option A/B/C and ZERO items were confirmed yet
    const totalPendingSuggestions =
      intelligenceDraft.products.filter((p) => p.verificationStatus === 'ai_suggested').length +
      intelligenceDraft.services.filter((s) => s.verificationStatus === 'ai_suggested').length +
      intelligenceDraft.staffMembers.filter((st) => st.verificationStatus === 'ai_suggested').length;
    const totalConfirmed =
      intelligenceDraft.products.filter((p) => p.verificationStatus === 'owner_confirmed').length +
      intelligenceDraft.services.filter((s) => s.verificationStatus === 'owner_confirmed').length +
      intelligenceDraft.staffMembers.filter((st) => st.verificationStatus === 'owner_confirmed').length;

    if (intakeOption !== 'manual' && totalPendingSuggestions > 0 && totalConfirmed === 0) {
      setError(
        'Please click "Confirm All" or confirm individual AI-suggested items before launching so unverified items are not ignored.',
      );
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const resolvedCustomType =
        intelligenceDraft.customBusinessType.trim() ||
        subcategoryName.trim() ||
        category ||
        'Local Business';
      const resolvedLegacyCategory = mapToClosestLegacyCategory({
        mainCategory: intelligenceDraft.mainCategory,
        customBusinessType: resolvedCustomType,
        businessDescription:
          intelligenceDraft.businessDescription || businessDescription,
      });
      const effectiveTier = sanitizePackageTier(packageTier);
      const effectiveFlowMode = sanitizeReviewFlowModeForTier(reviewFlowMode, effectiveTier);
      const finalSlugCandidate = sanitizeSlug(slug || name);
      const finalDescription =
        intelligenceDraft.businessDescription.trim() || businessDescription.trim();
      const finalAddress =
        address.trim() || [locality.trim(), city.trim()].filter(Boolean).join(', ') || 'India';

      const uiConfig = buildDynamicDashboardConfig({
        businessName: name.trim(),
        mainCategory: intelligenceDraft.mainCategory || resolvedLegacyCategory,
        customBusinessType: resolvedCustomType,
        secondaryActivities: intelligenceDraft.secondaryActivities,
        businessDescription: finalDescription,
        products: intelligenceDraft.products,
        services: intelligenceDraft.services,
        staffMembers: intelligenceDraft.staffMembers,
      });

      const resolvedClientEmail = (isAdmin ? clientEmail : clientEmail || userEmail || '')
        .trim()
        .toLowerCase();

      const provisionalProfile: BusinessKnowledgeProfile = {
        businessId: 'pending',
        ownerId,
        clientEmail: resolvedClientEmail,
        profileVersion: 1,
        businessIdentity: {
          businessName: name.trim(),
          mainCategory: intelligenceDraft.mainCategory || resolvedLegacyCategory,
          customBusinessType: resolvedCustomType,
          secondaryActivities: intelligenceDraft.secondaryActivities,
          locality: locality.trim(),
          city: city.trim(),
          address: finalAddress,
          websiteUrl: website.trim() || undefined,
          targetCustomers: [],
          gbpStatus: 'not_connected_coming_soon',
        },
        businessDescription: finalDescription,
        categories: Array.from(
          new Set([
            intelligenceDraft.mainCategory || resolvedLegacyCategory,
            resolvedCustomType,
            ...intelligenceDraft.secondaryActivities,
          ].filter(Boolean)),
        ).slice(0, 15),
        businessTypes: Array.from(
          new Set([resolvedCustomType, ...intelligenceDraft.secondaryActivities].filter(Boolean)),
        ).slice(0, 15),
        ...(resolvedCustomType
          ? {
              aiClassification: {
                ...(intelligenceDraft.aiClassification || {
                  industryTerminology: [],
                  reviewContextSummary: '',
                  source: intelligenceDraft.informationSource.sourceType,
                  status: 'classified' as const,
                  classifiedAt: new Date().toISOString(),
                }),
                primaryCategory: resolvedCustomType,
                subcategories: validateAndDedupeClassification({
                  primaryCategory: resolvedCustomType,
                  subcategories: intelligenceDraft.secondaryActivities,
                }).subcategories,
                description: finalDescription,
              },
            }
          : {}),
        products: intelligenceDraft.products,
        services: intelligenceDraft.services,
        staffMembers: intelligenceDraft.staffMembers,
        specialties: intelligenceDraft.specialties,
        amenities: intelligenceDraft.amenities,
        experienceAttributes: [],
        targetCustomers: [],
        uniqueSellingPoints: intelligenceDraft.specialties
          .filter((s) => s.verificationStatus === 'owner_confirmed')
          .map((s) => s.name)
          .slice(0, 5),
        uiConfiguration: uiConfig,
        seoConfiguration: {
          items: [],
        },
        feedbackConfiguration: {
          autoIncludeStaffQuestion: true,
          staffQuestionRequired: false,
          preferredQuestionIds: [],
        },
        aiConfiguration: {
          defaultLength: defaultStyle === 'detailed' ? 'detailed' : 'short',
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
          similarityThreshold: 0.64,
          maxRegenerationAttempts: 2,
        },
        informationSources: [
          {
            ...intelligenceDraft.informationSource,
            itemCount:
              intelligenceDraft.products.length +
              intelligenceDraft.services.length +
              intelligenceDraft.staffMembers.length +
              intelligenceDraft.specialties.length +
              intelligenceDraft.amenities.length,
          } satisfies InformationSourceRecord,
        ],
        verificationStatus: computeOverallVerificationStatus(intelligenceDraft),
      };

      // Generate 7-Bucket SEO Intelligence & Dynamic Feedback Questions strictly from confirmed items
      const seoResult = buildSevenBucketSeoIntelligence(provisionalProfile, effectiveTier);
      const syncedSeo = syncApprovedSeoItemsToLegacyFields(seoResult.items, effectiveTier);
      provisionalProfile.seoConfiguration = {
        items: seoResult.items,
        bucketsByLanguage: seoResult.bucketsByLanguage,
      };

      const dynamicQuestions = generateDynamicQuestionsFromProfile(provisionalProfile);
      const questionsToSave =
        dynamicQuestions.length > 0
          ? dynamicQuestions
          : createCategoryQuestions(resolvedLegacyCategory);

      const syncSummary = extractVerifiedSummariesForBusinessSync(provisionalProfile);

      const newBusinessId = await createBusiness(ownerId, {
        ownerName: ownerName.trim() || undefined,
        packageTier: effectiveTier,
        reviewFlowMode: effectiveFlowMode,
        allowClientFlowModeSwitch,
        clientEmail: resolvedClientEmail,
        clientAccessLevel,
        enabledFeatures,
        name: name.trim(),
        slug: finalSlugCandidate,
        category: resolvedLegacyCategory,
        categoryId,
        typeId,
        subcategoryId,
        subcategoryName: resolvedCustomType,
        customBusinessType: syncSummary.customBusinessType,
        secondaryActivities: syncSummary.secondaryActivities,
        knowledgeProfileVersion: 1,
        publicStaffOptions: syncSummary.publicStaffOptions,
        specialtiesSummary: syncSummary.specialtiesSummary,
        amenitiesSummary: syncSummary.amenitiesSummary,
        templateVersion,
        businessDescription: finalDescription,
        address: finalAddress,
        locality: locality.trim(),
        city: city.trim(),
        servicesOffered: syncSummary.servicesOffered,
        productsOffered: syncSummary.productsOffered,
        businessHighlights: syncSummary.specialtiesSummary.join(', '),
        phone: phone.trim(),
        contactEmail: (contactEmail || resolvedClientEmail || userEmail || '').trim(),
        website: website.trim() ? sanitizeExternalUrl(website.trim(), '') : '',
        googleReviewUrl: resolveConnectedGoogleReviewUrl({
          googleConnection: googleConnection || undefined,
          googleReviewUrl: googleReviewUrl.trim(),
        }),
        ...(googleConnection ? { googleConnection } : {}),
        qr: qrMeta || {
          landingUrl: buildBusinessReviewLandingUrl(getPublicAppUrl(), finalSlugCandidate),
          imageUrl: '',
          generatedAt: new Date().toISOString(),
        },
        logoDataUrl,
        branding: {
          primaryColor,
          secondaryColor: '#0F172A',
          welcomeMessage: `Thank you for visiting ${name.trim()}! Share your quick feedback below.`,
          thankYouMessage: 'Thank you for your feedback! Copy your review and post on Google.',
          defaultReviewStyle: defaultStyle,
        },
        qrConfig: {
          isActive: true,
          fgColor: '#171923',
          bgColor: '#FFFFFF',
          token: generateRandomToken(12),
          includeLogo: Boolean(logoDataUrl),
        },
        questions: questionsToSave,
        formTemplate,
        seoKeywords: syncedSeo.seoKeywords,
        seoKeywordsByLanguage: syncedSeo.seoKeywordsByLanguage,
        referenceReviews: getStarterReferenceReviewsForCategory(resolvedLegacyCategory),
      });

      await saveBusinessKnowledgeProfile(
        {
          id: newBusinessId,
          ownerId,
          clientEmail: resolvedClientEmail,
          slug: finalSlugCandidate,
        },
        {
          ...provisionalProfile,
          businessId: newBusinessId,
        },
        {
          changeSummary: `Initial Business Knowledge Profile created via ${intakeOption}`,
          syncBusinessSummary: true,
          incrementVersion: false,
        },
      );

      clearPendingGoogleConnection();
      setCreatedBusinessId(newBusinessId);
      setCreatedSlug(finalSlugCandidate);
      setScreen(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create business profile.');
    } finally {
      setSubmitting(false);
    }
  };

  const nowIso = () => new Date().toISOString();
  const publicReviewLink = createdSlug ? `${getPublicAppUrl()}/review/${createdSlug}` : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto">
      <div className="relative w-full max-w-4xl rounded-2xl border border-[#E9EBF0] bg-[#F8F9FB] shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#E9EBF0] bg-white px-5 py-4 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5146E5]/10 text-[#5146E5]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-base font-semibold text-[#171923]">
                  {screen === 1 && 'Step 1 of 2 · Business Information'}
                  {screen === 2 && 'Step 2 of 2 · Intelligent Business Setup'}
                  {screen === 3 && 'Business Knowledge Profile Ready'}
                </h2>
                <span className="rounded-full bg-[#5146E5]/10 px-2.5 py-0.5 text-[11px] font-medium text-[#5146E5]">
                  ReviewFlow 2.0
                </span>
              </div>
              <p className="text-xs text-[#737887]">
                {screen === 1 &&
                  'Enter your core business details. Works for any standard or completely custom business.'}
                {screen === 2 &&
                  'Choose how ReviewFlow should configure your Products, Services, Staff, SEO & Feedback Questions.'}
                {screen === 3 &&
                  'Your dynamic dashboard, 7-bucket SEO keywords, and tailored feedback flow are live.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {screen < 3 && (
              <div className="hidden sm:flex items-center gap-1.5 mr-2">
                <span
                  className={`h-2 w-7 rounded-full transition ${
                    screen >= 1 ? 'bg-[#5146E5]' : 'bg-slate-200'
                  }`}
                />
                <span
                  className={`h-2 w-7 rounded-full transition ${
                    screen >= 2 ? 'bg-[#5146E5]' : 'bg-slate-200'
                  }`}
                />
              </div>
            )}
            {canClose && (
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-[#737887] hover:bg-slate-100 hover:text-[#171923]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mx-5 mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700 shrink-0">
            {error}
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* ================================================================
              SCREEN 1: BUSINESS INFORMATION + OPTIONAL GBP COMING SOON
             ================================================================ */}
          {screen === 1 && (
            <>
              {/* Quick Sample Presets Bar */}
              <div className="rounded-xl border border-[#E9EBF0] bg-white p-3.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#737887]">
                  Quick-fill a sample business to explore:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => applySamplePreset('shawarma')}
                    className="rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs font-medium text-[#171923] hover:border-[#5146E5]"
                  >
                    Shawarma Hub
                  </button>
                  <button
                    type="button"
                    onClick={() => applySamplePreset('salon')}
                    className="rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs font-medium text-[#171923] hover:border-[#5146E5]"
                  >
                    Hair Salon
                  </button>
                  <button
                    type="button"
                    onClick={() => applySamplePreset('computer')}
                    className="rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs font-medium text-[#171923] hover:border-[#5146E5]"
                  >
                    Computer Shop
                  </button>
                  <button
                    type="button"
                    onClick={() => applySamplePreset('dental')}
                    className="rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs font-medium text-[#171923] hover:border-[#5146E5]"
                  >
                    Dental Clinic
                  </button>
                  <button
                    type="button"
                    onClick={() => applySamplePreset('custom3d')}
                    className="rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs font-medium text-[#171923] hover:border-[#5146E5]"
                  >
                    Custom 3D Studio
                  </button>
                </div>
              </div>

              {/* Primary Business Information Card */}
              <div className="rounded-xl border border-[#E9EBF0] bg-white p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#171923] mb-1.5">
                      Business Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={
                        legacyFieldConfig.nameLabel
                          ? `Enter ${legacyFieldConfig.nameLabel}`
                          : 'e.g. Shawarma Hub, LayerCraft Studio'
                      }
                      className="w-full rounded-xl border border-[#E9EBF0] px-3.5 py-2.5 text-sm text-[#171923] focus:border-[#5146E5] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171923] mb-1.5">
                      Public Review URL Slug
                    </label>
                    <div className="flex items-center rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] px-3 py-2 text-xs text-[#737887]">
                      <span className="truncate mr-1">/review/</span>
                      <input
                        type="text"
                        value={slug}
                        onChange={(e) => {
                          setSlugTouched(true);
                          setSlug(sanitizeSlug(e.target.value));
                        }}
                        className="flex-1 bg-transparent font-medium text-[#171923] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Location Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#171923] mb-1.5">
                      Locality / Area <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <MapPin className="w-3.5 h-3.5 text-[#737887] absolute left-3 top-3" />
                      <input
                        type="text"
                        value={locality}
                        onChange={(e) => setLocality(e.target.value)}
                        placeholder="e.g. Baner, Bandra West"
                        className="w-full rounded-xl border border-[#E9EBF0] pl-8 pr-3 py-2 text-sm text-[#171923] focus:border-[#5146E5] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171923] mb-1.5">
                      City <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g. Pune, Mumbai, Bengaluru"
                      className="w-full rounded-xl border border-[#E9EBF0] px-3.5 py-2 text-sm text-[#171923] focus:border-[#5146E5] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#171923] mb-1.5">
                      Street / Landmark Address
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Optional street or building"
                      className="w-full rounded-xl border border-[#E9EBF0] px-3.5 py-2 text-sm text-[#171923] focus:border-[#5146E5] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Website URL */}
                <div>
                  <label className="block text-xs font-semibold text-[#171923] mb-1.5">
                    Website URL <span className="text-[#737887] font-normal">(Optional)</span>
                  </label>
                  <div className="relative">
                    <Globe className="w-3.5 h-3.5 text-[#737887] absolute left-3 top-3" />
                    <input
                      type="url"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      placeholder="https://yourbusiness.com"
                      className="w-full rounded-xl border border-[#E9EBF0] pl-8 pr-3 py-2 text-sm text-[#171923] focus:border-[#5146E5] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Connect Your Google Business Profile */}
                <GoogleBusinessConnectionPanel
                  businessName={name}
                  city={city}
                  category={category}
                  slug={slug}
                  primaryColor={primaryColor}
                  logoDataUrl={logoDataUrl}
                  welcomeMessage={`Thank you for visiting ${name.trim() || 'our business'}! Share your quick feedback below.`}
                  value={googleConnection}
                  legacyReviewUrl={googleReviewUrl}
                  authenticated
                  showQrPreview={false}
                  onChange={(nextConn, nextQr) => {
                    setGoogleConnection(nextConn);
                    setGoogleReviewUrl(nextConn?.connected ? nextConn.reviewUrl : '');
                    if (nextQr) setQrMeta(nextQr);
                  }}
                  onListingSelected={(details) => {
                    if (!name.trim() && details.businessName) {
                      setName(details.businessName);
                    }
                    if (!address.trim() && details.address) {
                      setAddress(details.address);
                    }
                    if (!city.trim() && details.city) {
                      setCity(details.city);
                    }
                  }}
                />

                {/* Business Description */}
                <div>
                  <label className="block text-xs font-semibold text-[#171923] mb-1.5">
                    Business Description
                  </label>
                  <textarea
                    rows={3}
                    value={businessDescription}
                    onChange={(e) => setBusinessDescription(e.target.value)}
                    placeholder="Briefly describe what your business sells, services offered, signature items, or what customers love most..."
                    className="w-full rounded-xl border border-[#E9EBF0] px-3.5 py-2.5 text-sm text-[#171923] focus:border-[#5146E5] focus:outline-none"
                  />
                </div>

                {/* Compact Logo & Brand Accent Row */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#E9EBF0]">
                  <div className="flex items-center gap-3">
                    <BusinessLogo
                      src={logoDataUrl}
                      name={name || 'Business'}
                      primaryColor={primaryColor}
                      sizeClass="w-11 h-11"
                    />
                    <div>
                      <input
                        ref={logoInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => logoInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-3 py-1.5 text-xs font-medium text-[#171923] hover:bg-slate-100"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Upload Logo
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#737887]">Brand Accent:</span>
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="h-8 w-10 cursor-pointer rounded-lg border border-[#E9EBF0] bg-white p-0.5"
                    />
                  </div>
                </div>
              </div>

              {/* Optional Google Business Profile Card — Strictly Honest & Non-Blocking */}
              <div className="rounded-xl border border-dashed border-[#E9EBF0] bg-white p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-[#737887] shrink-0">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#171923]">
                        Connect Google Business Profile
                      </span>
                      <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                        Coming Soon · Optional
                      </span>
                    </div>
                    <p className="text-xs text-[#737887] mt-0.5">
                      Direct Google Business Profile API sync is optional and currently pending API access approval. ReviewFlow configures everything from your description, website, documents, or manual input.
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-medium text-[#737887] shrink-0">
                  Not Connected (Optional)
                </span>
              </div>

              {/* Admin-Only Client Account & Package Tier Drawer */}
              {isAdmin && (
                <div className="rounded-xl border border-[#E9EBF0] bg-white overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowAdminPlanDrawer((v) => !v)}
                    className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-[#171923] hover:bg-[#F8F9FB]"
                  >
                    <span className="flex items-center gap-2">
                      <Shield className="w-4 h-4 text-[#5146E5]" />
                      Admin Client Access, Plan Tier & Module Permissions
                    </span>
                    {showAdminPlanDrawer ? (
                      <ChevronUp className="w-4 h-4 text-[#737887]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#737887]" />
                    )}
                  </button>
                  {showAdminPlanDrawer && (
                    <div className="border-t border-[#E9EBF0] p-4 space-y-4">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-medium text-[#737887] mb-1">
                            Client Login Email (for /portal)
                          </label>
                          <input
                            type="email"
                            value={clientEmail}
                            onChange={(e) => setClientEmail(e.target.value)}
                            placeholder="client@gmail.com"
                            className="w-full rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                          />
                          <p className="mt-1 text-[10px] text-[#737887]">
                            When the client signs in with this email, /portal loads this business.
                          </p>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#737887] mb-1">
                            Package Tier
                          </label>
                          <select
                            value={packageTier}
                            onChange={(e) => {
                              const nextTier = e.target.value as PackageTier;
                              setPackageTier(nextTier);
                              if (nextTier === 'standard') {
                                setReviewFlowMode('ai_drafted_instant');
                              }
                            }}
                            className="w-full rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs bg-white"
                          >
                            <option value="standard_plus">
                              ₹4,000 Standard Plus (All 4 Languages + Voice)
                            </option>
                            <option value="standard">₹3,000 Standard (English Only)</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-[#737887] mb-1">
                            Portal Access Level
                          </label>
                          <select
                            value={clientAccessLevel}
                            onChange={(e) =>
                              setClientAccessLevel(
                                e.target.value as 'read_only' | 'qr_and_questions' | 'full',
                              )
                            }
                            className="w-full rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs bg-white"
                          >
                            <option value="full">Full Workspace Access</option>
                            <option value="qr_and_questions">QR & Questions Only</option>
                            <option value="read_only">Read Only</option>
                          </select>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {(
                          [
                            ['aiReviewDrafts', 'AI Review Drafts'],
                            ['customQuestions', 'Question Builder'],
                            ['inStoreQrStands', 'QR Stands'],
                            ['formTemplates', 'Form Templates'],
                            ['qrStudio', 'QR Studio'],
                            ['brandingSettings', 'Branding Settings'],
                            ['weeklyReports', 'Weekly Reports'],
                          ] as Array<[keyof EnabledFeatures, string]>
                        ).map(([flagKey, label]) => (
                          <label
                            key={flagKey}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1.5 text-xs text-[#171923] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(enabledFeatures[flagKey])}
                              onChange={(e) =>
                                setEnabledFeatures((prev) => ({
                                  ...prev,
                                  [flagKey]: e.target.checked,
                                }))
                              }
                            />
                            {label}
                          </label>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {/* ================================================================
              SCREEN 2: HOW WOULD YOU LIKE TO ADD BUSINESS INFORMATION?
             ================================================================ */}
          {screen === 2 && (
            <>
              {/* 4 Intake Mode Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {(
                  [
                    {
                      id: 'ai_description',
                      title: 'Option A · Let AI Understand',
                      desc: 'Describe your business in plain words — AI extracts offerings & roles.',
                      icon: Wand2,
                    },
                    {
                      id: 'website_import',
                      title: 'Option B · Import Website',
                      desc: 'Extract products, services, and specialties from your public site.',
                      icon: Globe,
                    },
                    {
                      id: 'document_upload',
                      title: 'Option C · Upload Documents',
                      desc: 'Upload PDF menus, service lists, price cards, or brochures.',
                      icon: FileText,
                    },
                    {
                      id: 'manual',
                      title: 'Option D · Add Manually',
                      desc: '7 structured, skippable sections with full item-by-item control.',
                      icon: Sliders,
                    },
                  ] as const
                ).map((card) => {
                  const Icon = card.icon;
                  const active = intakeOption === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setIntakeOption(card.id)}
                      className={`text-left rounded-xl border p-3.5 transition ${
                        active
                          ? 'border-[#5146E5] bg-[#5146E5]/[0.05] shadow-xs'
                          : 'border-[#E9EBF0] bg-white hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div
                          className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                            active
                              ? 'bg-[#5146E5] text-white'
                              : 'bg-[#F8F9FB] text-[#737887]'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </div>
                        {active && (
                          <span className="h-2 w-2 rounded-full bg-[#5146E5]" />
                        )}
                      </div>
                      <div className="text-xs font-semibold text-[#171923]">{card.title}</div>
                      <p className="text-[11px] text-[#737887] mt-0.5 leading-relaxed">
                        {card.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* OPTION A: AI Natural-Language Understanding */}
              {intakeOption === 'ai_description' && (
                <div className="rounded-xl border border-[#E9EBF0] bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-[#171923]">
                      Tell AI about {name || 'your business'} (products, services, team roles, specialties, facilities)
                    </label>
                  </div>
                  <textarea
                    rows={4}
                    value={aiNarrativeInput}
                    onChange={(e) => setAiNarrativeInput(e.target.value)}
                    placeholder="Example: We run a Computer Sales & Repair Shop in Kothrud, Pune. We sell custom gaming PCs, RTX laptops, SSDs, and mechanical keyboards, and we also do laptop motherboard repair, screen replacement, and thermal servicing. Technician Amit handles hardware repairs. Free parking available."
                    className="w-full rounded-xl border border-[#E9EBF0] px-3.5 py-2.5 text-xs sm:text-sm text-[#171923] focus:border-[#5146E5] focus:outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={extracting}
                      onClick={handleRunAiDescriptionAnalysis}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#5146E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50"
                    >
                      {extracting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {extracting ? 'Analyzing Business...' : 'Analyze & Extract Business Profile'}
                    </button>
                  </div>
                </div>
              )}

              {/* OPTION B: Website Import */}
              {intakeOption === 'website_import' && (
                <div className="rounded-xl border border-[#E9EBF0] bg-white p-4 space-y-3">
                  <label className="block text-xs font-semibold text-[#171923]">
                    Public Website URL (Homepage, Menu, Services, and About pages will be scanned safely)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="url"
                      value={websiteImportUrl}
                      onChange={(e) => setWebsiteImportUrl(e.target.value)}
                      placeholder="https://yourbusiness.com"
                      className="flex-1 rounded-xl border border-[#E9EBF0] px-3.5 py-2 text-sm text-[#171923] focus:border-[#5146E5] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={extracting}
                      onClick={handleRunWebsiteImport}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#5146E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50"
                    >
                      {extracting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Globe className="w-3.5 h-3.5" />
                      )}
                      {extracting ? 'Scanning Website...' : 'Import from Website'}
                    </button>
                  </div>
                </div>
              )}

              {/* OPTION C: Document Upload */}
              {intakeOption === 'document_upload' && (
                <div className="rounded-xl border border-[#E9EBF0] bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-[#171923]">
                        Upload Menu Images, PDF Catalogues, Service Lists, or Brochures
                      </div>
                      <p className="text-[11px] text-[#737887]">
                        Supports PDF, PNG, JPEG, WebP, CSV, TXT (up to 5 files, max 5 MB each).
                      </p>
                    </div>
                    <input
                      ref={docInputRef}
                      type="file"
                      multiple
                      accept=".pdf,image/png,image/jpeg,image/webp,.txt,.csv"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []).slice(0, 5);
                        setSelectedDocs(files);
                      }}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => docInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-3 py-2 text-xs font-medium text-[#171923] hover:bg-slate-100"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Select Files
                    </button>
                  </div>

                  {selectedDocs.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {selectedDocs.map((f, idx) => (
                        <span
                          key={`${f.name}_${idx}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs text-[#171923]"
                        >
                          <FileText className="w-3.5 h-3.5 text-[#5146E5]" />
                          {f.name}
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedDocs((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-[#737887] hover:text-rose-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={extracting || selectedDocs.length === 0}
                      onClick={handleRunDocumentExtraction}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#5146E5] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50"
                    >
                      {extracting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {extracting ? 'Extracting Offerings...' : 'Extract Offerings from Files'}
                    </button>
                  </div>
                </div>
              )}

              {/* Owner Verification UI for Options A, B, C */}
              {intakeOption !== 'manual' && hasExtractedIntelligence && (
                <OnboardingIntelligenceReview
                  draft={intelligenceDraft}
                  onChange={setIntelligenceDraft}
                />
              )}

              {/* OPTION D: 7 Structured Skippable Manual Sections */}
              {intakeOption === 'manual' && (
                <div className="space-y-2.5">
                  {/* Section 1: Business Information & Custom Type */}
                  <div className="rounded-xl border border-[#E9EBF0] bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenManualSection(openManualSection === 1 ? 0 : 1)}
                      className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-[#171923] hover:bg-[#F8F9FB]"
                    >
                      <span className="flex items-center gap-2">
                        <Briefcase className="w-4 h-4 text-[#5146E5]" />
                        1. Business Information & Type
                      </span>
                      <span className="text-[11px] font-normal text-[#737887]">
                        {intelligenceDraft.customBusinessType || subcategoryName || 'Configure'}
                      </span>
                    </button>
                    {openManualSection === 1 && (
                      <div className="border-t border-[#E9EBF0] p-4 space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-medium text-[#737887] mb-1">
                              Exact Business Type (Custom or Standard)
                            </label>
                            <input
                              type="text"
                              value={intelligenceDraft.customBusinessType}
                              onChange={(e) =>
                                setIntelligenceDraft((prev) => ({
                                  ...prev,
                                  customBusinessType: e.target.value,
                                }))
                              }
                              placeholder="e.g. Shawarma Shop, Computer Repair & Sales, Custom 3D Studio"
                              className="w-full rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-[#737887] mb-1">
                              Secondary Activities (Optional)
                            </label>
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                value={manualSecondaryInput}
                                onChange={(e) => setManualSecondaryInput(e.target.value)}
                                placeholder="e.g. Hardware Repair, Catering"
                                className="flex-1 rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  if (!manualSecondaryInput.trim()) return;
                                  setIntelligenceDraft((prev) => ({
                                    ...prev,
                                    secondaryActivities: Array.from(
                                      new Set([
                                        ...prev.secondaryActivities,
                                        manualSecondaryInput.trim(),
                                      ]),
                                    ),
                                  }));
                                  setManualSecondaryInput('');
                                }}
                                className="rounded-lg bg-[#171923] px-3 py-2 text-xs font-medium text-white"
                              >
                                Add
                              </button>
                            </div>
                          </div>
                        </div>

                        <AiBusinessClassificationPanel
                          compact
                          businessName={name}
                          description={businessDescription || aiNarrativeInput}
                          onChangeDescription={(val) => {
                            setBusinessDescription(val);
                            setIntelligenceDraft((prev) => ({
                              ...prev,
                              businessDescription: val,
                            }));
                          }}
                          primaryCategory={intelligenceDraft.customBusinessType}
                          onChangePrimaryCategory={(val) => {
                            setSubcategoryName(val);
                            setIntelligenceDraft((prev) => ({
                              ...prev,
                              customBusinessType: val,
                            }));
                          }}
                          subcategories={intelligenceDraft.secondaryActivities}
                          onChangeSubcategories={(acts) =>
                            setIntelligenceDraft((prev) => ({
                              ...prev,
                              secondaryActivities: acts,
                            }))
                          }
                          industryTerminology={intelligenceDraft.aiClassification?.industryTerminology}
                          reviewContextSummary={intelligenceDraft.aiClassification?.reviewContextSummary}
                          status={
                            manualClassifying
                              ? 'classifying'
                              : manualClassifyError
                                ? 'failed'
                                : intelligenceDraft.aiClassification?.status ||
                                  (intelligenceDraft.customBusinessType ? 'classified' : 'idle')
                          }
                          sourceDescriptionHash={intelligenceDraft.aiClassification?.sourceDescriptionHash}
                          modelLabel={intelligenceDraft.aiClassification?.model}
                          confidenceScore={intelligenceDraft.aiClassification?.confidenceScore}
                          classifiedAt={intelligenceDraft.aiClassification?.classifiedAt}
                          errorMessage={manualClassifyError}
                          onClassify={handleClassifyManualDescription}
                          onConfirm={() => {
                            setIntelligenceDraft((prev) => ({
                              ...prev,
                              aiClassification: prev.aiClassification
                                ? { ...prev.aiClassification, status: 'confirmed', confirmedByOwner: true }
                                : {
                                    primaryCategory: prev.customBusinessType,
                                    subcategories: prev.secondaryActivities,
                                    description: businessDescription.trim(),
                                    industryTerminology: [],
                                    reviewContextSummary: '',
                                    source: 'manual',
                                    status: 'confirmed',
                                    classifiedAt: new Date().toISOString(),
                                    confirmedByOwner: true,
                                  },
                            }));
                          }}
                        />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => setOpenManualSection(2)}
                            className="text-xs font-semibold text-[#5146E5]"
                          >
                            Next: Products Offered →
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section 2: Products Offered */}
                  <div className="rounded-xl border border-[#E9EBF0] bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenManualSection(openManualSection === 2 ? 0 : 2)}
                      className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-[#171923] hover:bg-[#F8F9FB]"
                    >
                      <span className="flex items-center gap-2">
                        <Package className="w-4 h-4 text-[#5146E5]" />
                        2. Products Offered ({intelligenceDraft.products.length})
                      </span>
                      <span className="text-[11px] font-normal text-[#737887]">Optional · Skippable</span>
                    </button>
                    {openManualSection === 2 && (
                      <div className="border-t border-[#E9EBF0] p-4 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                          <input
                            type="text"
                            value={manualProdName}
                            onChange={(e) => setManualProdName(e.target.value)}
                            placeholder="Product / Menu item name"
                            className="sm:col-span-2 rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                          />
                          <input
                            type="text"
                            value={manualProdCat}
                            onChange={(e) => setManualProdCat(e.target.value)}
                            placeholder="Category (e.g. Wraps, Laptops)"
                            className="rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                          />
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={manualProdPrice}
                              onChange={(e) => setManualProdPrice(e.target.value)}
                              placeholder="Price (Opt)"
                              className="w-full rounded-lg border border-[#E9EBF0] px-2.5 py-2 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!manualProdName.trim()) return;
                                const nextItem: KnowledgeProductItem = {
                                  id: `prod_${Date.now()}`,
                                  name: manualProdName.trim(),
                                  category: manualProdCat.trim() || 'Featured',
                                  priceLabel: manualProdPrice.trim() || undefined,
                                  active: true,
                                  source: 'manual',
                                  confidenceScore: 1,
                                  verificationStatus: 'owner_confirmed',
                                  updatedAt: nowIso(),
                                };
                                setIntelligenceDraft((prev) => ({
                                  ...prev,
                                  products: [...prev.products, nextItem],
                                }));
                                setManualProdName('');
                                setManualProdPrice('');
                              }}
                              className="rounded-lg bg-[#171923] px-3 py-2 text-xs font-medium text-white shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {intelligenceDraft.products.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {intelligenceDraft.products.map((p) => (
                              <span
                                key={p.id}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs"
                              >
                                <strong>{p.name}</strong>
                                <span className="text-[#737887]">({p.category})</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setIntelligenceDraft((prev) => ({
                                      ...prev,
                                      products: prev.products.filter((x) => x.id !== p.id),
                                    }))
                                  }
                                  className="text-[#737887] hover:text-rose-600"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => setOpenManualSection(3)}
                            className="text-xs font-semibold text-[#5146E5]"
                          >
                            Skip / Next: Services Offered →
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section 3: Services Offered */}
                  <div className="rounded-xl border border-[#E9EBF0] bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenManualSection(openManualSection === 3 ? 0 : 3)}
                      className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-[#171923] hover:bg-[#F8F9FB]"
                    >
                      <span className="flex items-center gap-2">
                        <Wrench className="w-4 h-4 text-[#5146E5]" />
                        3. Services Offered ({intelligenceDraft.services.length})
                      </span>
                      <span className="text-[11px] font-normal text-[#737887]">Optional · Skippable</span>
                    </button>
                    {openManualSection === 3 && (
                      <div className="border-t border-[#E9EBF0] p-4 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                          <input
                            type="text"
                            value={manualSvcName}
                            onChange={(e) => setManualSvcName(e.target.value)}
                            placeholder="Service / Treatment / Repair name"
                            className="sm:col-span-2 rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                          />
                          <input
                            type="text"
                            value={manualSvcCat}
                            onChange={(e) => setManualSvcCat(e.target.value)}
                            placeholder="Category"
                            className="rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                          />
                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              value={manualSvcDuration || manualSvcPrice}
                              onChange={(e) => setManualSvcPrice(e.target.value)}
                              placeholder="Price/Duration"
                              className="w-full rounded-lg border border-[#E9EBF0] px-2.5 py-2 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (!manualSvcName.trim()) return;
                                const nextSvc: KnowledgeServiceItem = {
                                  id: `svc_${Date.now()}`,
                                  name: manualSvcName.trim(),
                                  category: manualSvcCat.trim() || 'Services',
                                  priceLabel: manualSvcPrice.trim() || undefined,
                                  durationLabel: manualSvcDuration.trim() || undefined,
                                  assignedStaffIds: [],
                                  active: true,
                                  source: 'manual',
                                  confidenceScore: 1,
                                  verificationStatus: 'owner_confirmed',
                                  updatedAt: nowIso(),
                                };
                                setIntelligenceDraft((prev) => ({
                                  ...prev,
                                  services: [...prev.services, nextSvc],
                                }));
                                setManualSvcName('');
                                setManualSvcPrice('');
                                setManualSvcDuration('');
                              }}
                              className="rounded-lg bg-[#171923] px-3 py-2 text-xs font-medium text-white shrink-0"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {intelligenceDraft.services.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {intelligenceDraft.services.map((s) => (
                              <span
                                key={s.id}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs"
                              >
                                <strong>{s.name}</strong>
                                <span className="text-[#737887]">({s.category})</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setIntelligenceDraft((prev) => ({
                                      ...prev,
                                      services: prev.services.filter((x) => x.id !== s.id),
                                    }))
                                  }
                                  className="text-[#737887] hover:text-rose-600"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => setOpenManualSection(4)}
                            className="text-xs font-semibold text-[#5146E5]"
                          >
                            Skip / Next: Staff & Team Members →
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section 4: Staff & Team Members */}
                  <div className="rounded-xl border border-[#E9EBF0] bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenManualSection(openManualSection === 4 ? 0 : 4)}
                      className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-[#171923] hover:bg-[#F8F9FB]"
                    >
                      <span className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-[#5146E5]" />
                        4. Staff & Team Members ({intelligenceDraft.staffMembers.length})
                      </span>
                      <span className="text-[11px] font-normal text-[#737887]">Optional · Skippable</span>
                    </button>
                    {openManualSection === 4 && (
                      <div className="border-t border-[#E9EBF0] p-4 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={manualStaffName}
                            onChange={(e) => setManualStaffName(e.target.value)}
                            placeholder="Full Name *"
                            className="rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                          />
                          <input
                            type="text"
                            value={manualStaffRole}
                            onChange={(e) => setManualStaffRole(e.target.value)}
                            placeholder="Designation / Role (e.g. Senior Stylist)"
                            className="rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                          />
                          <input
                            type="text"
                            value={manualStaffDept}
                            onChange={(e) => setManualStaffDept(e.target.value)}
                            placeholder="Department (Optional)"
                            className="rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-center">
                          <input
                            type="text"
                            value={manualStaffSpecs}
                            onChange={(e) => setManualStaffSpecs(e.target.value)}
                            placeholder="Specializations (comma-separated)"
                            className="rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                          />
                          <input
                            type="text"
                            value={manualStaffEmpId}
                            onChange={(e) => setManualStaffEmpId(e.target.value)}
                            placeholder="Internal Employee ID (Private)"
                            className="rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-1.5 text-xs text-[#171923]">
                              <input
                                type="checkbox"
                                checked={manualStaffCustomerFacing}
                                onChange={(e) => setManualStaffCustomerFacing(e.target.checked)}
                              />
                              Customer-Facing
                            </label>
                            <button
                              type="button"
                              onClick={() => {
                                if (!manualStaffName.trim()) return;
                                const nextStaff: StaffMemberProfile = {
                                  id: `staff_${Date.now()}`,
                                  fullName: manualStaffName.trim(),
                                  designation: manualStaffRole.trim() || 'Team Member',
                                  department: manualStaffDept.trim() || undefined,
                                  specializations: manualStaffSpecs
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                  assignedServiceIds: [],
                                  active: true,
                                  customerFacing: manualStaffCustomerFacing,
                                  employeeId: manualStaffEmpId.trim() || undefined,
                                  source: 'manual',
                                  confidenceScore: 1,
                                  verificationStatus: 'owner_confirmed',
                                  updatedAt: nowIso(),
                                };
                                setIntelligenceDraft((prev) => ({
                                  ...prev,
                                  staffMembers: [...prev.staffMembers, nextStaff],
                                }));
                                setManualStaffName('');
                                setManualStaffRole('');
                                setManualStaffDept('');
                                setManualStaffSpecs('');
                                setManualStaffEmpId('');
                              }}
                              className="rounded-lg bg-[#171923] px-3 py-2 text-xs font-medium text-white"
                            >
                              Add Staff
                            </button>
                          </div>
                        </div>
                        {intelligenceDraft.staffMembers.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {intelligenceDraft.staffMembers.map((st) => (
                              <span
                                key={st.id}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs"
                              >
                                <strong>{st.fullName}</strong>
                                <span className="text-[#737887]">— {st.designation}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setIntelligenceDraft((prev) => ({
                                      ...prev,
                                      staffMembers: prev.staffMembers.filter((x) => x.id !== st.id),
                                    }))
                                  }
                                  className="text-[#737887] hover:text-rose-600"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => setOpenManualSection(5)}
                            className="text-xs font-semibold text-[#5146E5]"
                          >
                            Skip / Next: Specialties & Expertise →
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section 5: Specialties & Expertise */}
                  <div className="rounded-xl border border-[#E9EBF0] bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenManualSection(openManualSection === 5 ? 0 : 5)}
                      className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-[#171923] hover:bg-[#F8F9FB]"
                    >
                      <span className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-[#5146E5]" />
                        5. Specialties & Expertise ({intelligenceDraft.specialties.length})
                      </span>
                      <span className="text-[11px] font-normal text-[#737887]">Optional · Skippable</span>
                    </button>
                    {openManualSection === 5 && (
                      <div className="border-t border-[#E9EBF0] p-4 space-y-3">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={manualSpecInput}
                            onChange={(e) => setManualSpecInput(e.target.value)}
                            placeholder="Add specialty (e.g. Same-Day Motherboard Repair, Organic Ingredients)"
                            className="flex-1 rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!manualSpecInput.trim()) return;
                              const nextSpec: KnowledgeAttributeItem = {
                                id: `spec_${Date.now()}`,
                                name: manualSpecInput.trim(),
                                kind: 'specialty',
                                active: true,
                                source: 'manual',
                                confidenceScore: 1,
                                verificationStatus: 'owner_confirmed',
                                updatedAt: nowIso(),
                              };
                              setIntelligenceDraft((prev) => ({
                                ...prev,
                                specialties: [...prev.specialties, nextSpec],
                              }));
                              setManualSpecInput('');
                            }}
                            className="rounded-lg bg-[#171923] px-3.5 py-2 text-xs font-medium text-white"
                          >
                            Add
                          </button>
                        </div>
                        {intelligenceDraft.specialties.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {intelligenceDraft.specialties.map((sp) => (
                              <span
                                key={sp.id}
                                className="inline-flex items-center gap-1 rounded-md border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs"
                              >
                                {sp.name}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setIntelligenceDraft((prev) => ({
                                      ...prev,
                                      specialties: prev.specialties.filter((x) => x.id !== sp.id),
                                    }))
                                  }
                                >
                                  <X className="w-3 h-3 text-[#737887]" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => setOpenManualSection(6)}
                            className="text-xs font-semibold text-[#5146E5]"
                          >
                            Skip / Next: Amenities & Facilities →
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section 6: Amenities & Facilities */}
                  <div className="rounded-xl border border-[#E9EBF0] bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenManualSection(openManualSection === 6 ? 0 : 6)}
                      className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-[#171923] hover:bg-[#F8F9FB]"
                    >
                      <span className="flex items-center gap-2">
                        <Wifi className="w-4 h-4 text-[#5146E5]" />
                        6. Amenities & Facilities ({intelligenceDraft.amenities.length})
                      </span>
                      <span className="text-[11px] font-normal text-[#737887]">Optional · Skippable</span>
                    </button>
                    {openManualSection === 6 && (
                      <div className="border-t border-[#E9EBF0] p-4 space-y-3">
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={manualAmenInput}
                            onChange={(e) => setManualAmenInput(e.target.value)}
                            placeholder="Add facility (e.g. Free Wi-Fi, Valet Parking, AC Lounge, Wheelchair Access)"
                            className="flex-1 rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!manualAmenInput.trim()) return;
                              const nextAmen: KnowledgeAttributeItem = {
                                id: `amen_${Date.now()}`,
                                name: manualAmenInput.trim(),
                                kind: 'amenity',
                                active: true,
                                source: 'manual',
                                confidenceScore: 1,
                                verificationStatus: 'owner_confirmed',
                                updatedAt: nowIso(),
                              };
                              setIntelligenceDraft((prev) => ({
                                ...prev,
                                amenities: [...prev.amenities, nextAmen],
                              }));
                              setManualAmenInput('');
                            }}
                            className="rounded-lg bg-[#171923] px-3.5 py-2 text-xs font-medium text-white"
                          >
                            Add
                          </button>
                        </div>
                        {intelligenceDraft.amenities.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {intelligenceDraft.amenities.map((am) => (
                              <span
                                key={am.id}
                                className="inline-flex items-center gap-1 rounded-md border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1 text-xs"
                              >
                                {am.name}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setIntelligenceDraft((prev) => ({
                                      ...prev,
                                      amenities: prev.amenities.filter((x) => x.id !== am.id),
                                    }))
                                  }
                                >
                                  <X className="w-3 h-3 text-[#737887]" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => setOpenManualSection(7)}
                            className="text-xs font-semibold text-[#5146E5]"
                          >
                            Skip / Next: Description & Preferences →
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Section 7: Business Description & Review Preferences */}
                  <div className="rounded-xl border border-[#E9EBF0] bg-white overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenManualSection(openManualSection === 7 ? 0 : 7)}
                      className="w-full flex items-center justify-between px-4 py-3 text-xs font-semibold text-[#171923] hover:bg-[#F8F9FB]"
                    >
                      <span className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-[#5146E5]" />
                        7. Business Description & Review Preferences
                      </span>
                      <span className="text-[11px] font-normal text-[#737887]">Optional · Skippable</span>
                    </button>
                    {openManualSection === 7 && (
                      <div className="border-t border-[#E9EBF0] p-4 space-y-3">
                        <textarea
                          rows={3}
                          value={intelligenceDraft.businessDescription || businessDescription}
                          onChange={(e) => {
                            setBusinessDescription(e.target.value);
                            setIntelligenceDraft((prev) => ({
                              ...prev,
                              businessDescription: e.target.value,
                            }));
                          }}
                          placeholder="Any additional brand story, tone notes, or customer experience details..."
                          className="w-full rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs"
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-medium text-[#737887] mb-1">
                              Customer QR Flow Mode
                            </label>
                            <select
                              value={sanitizeReviewFlowModeForTier(reviewFlowMode, packageTier)}
                              onChange={(e) =>
                                setReviewFlowMode(
                                  sanitizeReviewFlowModeForTier(
                                    e.target.value as ReviewFlowMode,
                                    packageTier,
                                  ),
                                )
                              }
                              className="w-full rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs bg-white"
                            >
                              <option value="ai_drafted_instant">
                                Instant Ready AI Drafts + Inline Item Dropdowns
                              </option>
                              <option value="voice_review" disabled={packageTier === 'standard'}>
                                AI Voice-to-Review (₹4,000 Standard Plus Only)
                              </option>
                              <option value="guided_questions" disabled={packageTier === 'standard'}>
                                Dynamic Guided Feedback Questions (₹4,000 Plan Only)
                              </option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-[#737887] mb-1">
                              Default Review Length
                            </label>
                            <select
                              value={defaultStyle}
                              onChange={(e) => setDefaultStyle(e.target.value as ReviewStyle)}
                              className="w-full rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs bg-white"
                            >
                              <option value="short">Short & Natural</option>
                              <option value="professional">Medium Conversational</option>
                              <option value="detailed">Detailed Story</option>
                            </select>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {/* ================================================================
              SCREEN 3: READY LAUNCH CARD
             ================================================================ */}
          {screen === 3 && createdBusinessId && (
            <div className="rounded-2xl border border-[#E9EBF0] bg-white p-6 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-semibold text-[#171923]">
                  {name} is Live on ReviewFlow 2.0
                </h3>
                <p className="text-xs text-[#737887] max-w-lg mx-auto">
                  Your Business Knowledge Profile (v1), adaptive dashboard modules, 7-bucket SEO keywords, and tailored feedback questions have been configured.
                </p>
                {isAdmin && (
                  <p className="text-xs text-[#171923] pt-1">
                    Client Portal Login:{' '}
                    <span className="font-mono font-semibold text-[#5146E5]">
                      {clientEmail.trim().toLowerCase() || 'Unassigned (assign in Business Management → Client Access)'}
                    </span>
                  </p>
                )}
              </div>

              {publicReviewLink && (
                <div className="mx-auto max-w-lg flex items-center gap-2 rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] px-3.5 py-2.5 text-xs">
                  <QrCode className="w-4 h-4 text-[#5146E5] shrink-0" />
                  <span className="truncate flex-1 text-left font-medium text-[#171923]">
                    {publicReviewLink}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyToClipboard(publicReviewLink);
                      if (ok) {
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2000);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#E9EBF0] px-2.5 py-1 font-medium text-[#171923] hover:bg-slate-50"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedLink ? 'Copied' : 'Copy'}
                  </button>
                  <a
                    href={publicReviewLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-[#E9EBF0] px-2.5 py-1 font-medium text-[#5146E5]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onCreated(createdBusinessId)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#5146E5] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#4338CA]"
                >
                  Open Business Workspace
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {screen < 3 && (
          <div className="flex items-center justify-between border-t border-[#E9EBF0] bg-white px-5 py-3.5 shrink-0">
            <div>
              {screen === 2 ? (
                <button
                  type="button"
                  onClick={() => setScreen(1)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E9EBF0] bg-white px-3.5 py-2 text-xs font-medium text-[#171923] hover:bg-[#F8F9FB]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Business Info
                </button>
              ) : canClose ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-3.5 py-2 text-xs font-medium text-[#737887] hover:text-[#171923]"
                >
                  Cancel
                </button>
              ) : null}
            </div>

            <div>
              {screen === 1 && (
                <button
                  type="button"
                  onClick={handleContinueToScreen2}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5146E5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#4338CA]"
                >
                  Continue to Business Intelligence
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
              {screen === 2 && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleLaunchBusiness}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#5146E5] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Check className="w-3.5 h-3.5" />
                  )}
                  {submitting ? 'Creating Workspace...' : 'Create Business & Configure AI'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
