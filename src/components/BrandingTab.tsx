import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Lock, Loader2, Plus, Sparkles, Trash2, Upload, X } from 'lucide-react';
import {
  BUSINESS_CATEGORIES,
  type AiBusinessClassification,
  type Business,
  type BusinessCategory,
  type BusinessQrMetadata,
  type GoogleBusinessConnection,
  type ReferenceReviewItem,
  type ReviewFlowMode,
  type ReviewLanguage,
  type ReviewStyle,
} from '../types';
import {
  DEFAULT_SEO_KEYWORDS_BY_CATEGORY,
  DEMO_BISTRO_LOGO,
  DEMO_SALON_LOGO,
} from '../data/categoryPresets';
import { getResolvedSubcategoryTemplate, inferSubcategoryForLegacyBusiness } from '../data/businessTaxonomy';
import {
  buildWritingStyleProfile,
  getStarterReferenceReviewsForCategory,
} from '../data/realReviewDatasets';
import { getCategoryFieldConfig } from '../data/categoryUiConfig';
import {
  deleteBusiness,
  fetchContextualSeoKeywords,
  sanitizeSlug,
  updateBusiness,
} from '../services/businessService';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { useCategoryCatalog } from '../services/categoryCatalogService';
import { classifyBusinessApi } from '../services/businessIntelligenceClient';
import { saveBusinessKnowledgeProfile } from '../services/knowledgeProfileService';
import { getPublicAppUrl } from '../utils/apiClient';
import {
  buildBusinessReviewLandingUrl,
  resolveConnectedGoogleReviewUrl,
} from '../utils/googleConnection';
import {
  applyClassificationToKnowledgeProfile,
  computeClassificationSourceHash,
  synthesizeFallbackKnowledgeProfile,
  validateAndDedupeClassification,
  type ClassificationReconciliationDiff,
} from '../utils/knowledgeProfilePure';
import {
  buildDynamicDashboardConfig,
  mapToClosestLegacyCategory,
} from '../utils/dynamicUiEngine';
import {
  getAllowedLanguagesForTier,
  sanitizePackageTier,
  sanitizeReviewFlowModeForTier,
} from '../utils/domainHelpers';
import { compressLogoFile } from '../utils/qrAndPdf';
import {
  buildCategorizedSeoSuggestions,
  buildContextualSeoSuggestions,
  sanitizeSeoKeywordPhrase,
} from '../utils/seoKeywordEngine';
import { useAutoDismiss } from '../hooks/useAutoDismiss';
import { BusinessLogo } from './BusinessLogo';
import { DynamicAttributesGrid } from './DynamicCategorySelector';
import { AiBusinessClassificationPanel } from './AiBusinessClassificationPanel';
import { GoogleBusinessConnectionPanel } from './GoogleBusinessConnectionPanel';
import { TypedConfirmModal } from './TypedConfirmModal';

interface BrandingTabProps {
  business: Business;
  isAdmin?: boolean;
  allowGoogleLinkEdit?: boolean;
  sectionMode?: 'all' | 'seo_library';
  onDeleted: () => void;
}

const LANGUAGE_TABS: { id: ReviewLanguage; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिंदी (Hindi)' },
  { id: 'mr', label: 'मराठी (Marathi)' },
  { id: 'hinglish', label: 'Hinglish' },
];

export function BrandingTab({
  business,
  isAdmin = false,
  allowGoogleLinkEdit = isAdmin,
  sectionMode = 'all',
  onDeleted,
}: BrandingTabProps) {
  const { catalog } = useCategoryCatalog();
  const initialTemplate = useMemo(
    () =>
      inferSubcategoryForLegacyBusiness({
        category: business.category,
        subcategoryId: business.subcategoryId,
        name: business.name,
        servicesOffered: business.servicesOffered,
        productsOffered: business.productsOffered,
      }),
    [business.category, business.subcategoryId, business.name, business.servicesOffered, business.productsOffered],
  );
  const packageTier = sanitizePackageTier(business.packageTier);
  const canEditGoogleReviewUrl = Boolean(
    allowGoogleLinkEdit && (isAdmin || business.clientAccessLevel === 'full'),
  );
  const canSwitchFlowMode =
    isAdmin || (packageTier === 'standard_plus' && business.allowClientFlowModeSwitch !== false);
  const allowedLanguages = useMemo(
    () => getAllowedLanguagesForTier(packageTier),
    [packageTier],
  );

  const [reviewFlowMode, setReviewFlowMode] = useState<ReviewFlowMode>(
    sanitizeReviewFlowModeForTier(business.reviewFlowMode, packageTier),
  );
  const [name, setName] = useState(business.name);
  const [ownerName, setOwnerName] = useState(business.ownerName || '');
  const [category, setCategory] = useState<BusinessCategory>(business.category);
  const [categoryId, setCategoryId] = useState(business.categoryId || initialTemplate.categoryId);
  const [typeId, setTypeId] = useState(business.typeId || initialTemplate.typeId);
  const [subcategoryId, setSubcategoryId] = useState(
    business.subcategoryId || initialTemplate.subcategoryId,
  );
  const [subcategoryName, setSubcategoryName] = useState(
    business.customBusinessType || business.subcategoryName || initialTemplate.subcategoryName,
  );
  const [secondaryActivities, setSecondaryActivities] = useState<string[]>(
    business.secondaryActivities || [],
  );
  const [aiClassificationMeta, setAiClassificationMeta] = useState<AiBusinessClassification | null>(null);
  const [classificationStatus, setClassificationStatus] = useState<AiBusinessClassification['status']>(
    business.customBusinessType ? 'classified' : 'idle',
  );
  const [classificationDiff, setClassificationDiff] = useState<ClassificationReconciliationDiff | null>(null);
  const [classificationError, setClassificationError] = useState<string | null>(null);
  const [templateVersion, setTemplateVersion] = useState(
    business.templateVersion || initialTemplate.version || 1,
  );
  const [businessDescription, setBusinessDescription] = useState(
    business.businessDescription || '',
  );
  const [operatingHours, setOperatingHours] = useState(business.operatingHours || '');
  const [customAttributes, setCustomAttributes] = useState<Record<string, string>>(
    business.customAttributes || {},
  );
  const [slug, setSlug] = useState(business.slug);
  const [address, setAddress] = useState(business.address);
  const [locality, setLocality] = useState(business.locality || '');
  const [city, setCity] = useState(business.city || '');
  const [servicesOffered, setServicesOffered] = useState<string[]>(
    business.servicesOffered || [],
  );
  const [newService, setNewService] = useState('');
  const [productsOffered, setProductsOffered] = useState<string[]>(
    business.productsOffered || [],
  );
  const [newProduct, setNewProduct] = useState('');
  const [businessHighlights, setBusinessHighlights] = useState(
    business.businessHighlights || '',
  );
  const [phone, setPhone] = useState(business.phone);
  const [contactEmail, setContactEmail] = useState(business.contactEmail);
  const [googleReviewUrl, setGoogleReviewUrl] = useState(business.googleReviewUrl);
  const [googleConnection, setGoogleConnection] = useState<GoogleBusinessConnection | null>(
    business.googleConnection || null,
  );
  const [qrMeta, setQrMeta] = useState<BusinessQrMetadata | undefined>(business.qr);
  const [logoDataUrl, setLogoDataUrl] = useState(business.logoDataUrl);
  const [primaryColor, setPrimaryColor] = useState(business.branding.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(business.branding.secondaryColor);
  const [questionColor, setQuestionColor] = useState(business.branding.questionColor || '#0F172A');
  const [backgroundColor, setBackgroundColor] = useState(
    business.branding.backgroundColor || '#F8FAFC',
  );
  const [welcomeMessage, setWelcomeMessage] = useState(business.branding.welcomeMessage);
  const [thankYouMessage, setThankYouMessage] = useState(business.branding.thankYouMessage);
  const [defaultReviewStyle, setDefaultReviewStyle] = useState<ReviewStyle>(
    business.branding.defaultReviewStyle,
  );
  const [seoKeywords, setSeoKeywords] = useState<string[]>(
    business.seoKeywords && business.seoKeywords.length > 0
      ? business.seoKeywords
      : DEFAULT_SEO_KEYWORDS_BY_CATEGORY[business.category] ?? [],
  );
  const [seoKeywordsByLanguage, setSeoKeywordsByLanguage] = useState<
    Partial<Record<ReviewLanguage, string[]>>
  >(business.seoKeywordsByLanguage || {});
  const [activeSeoLang, setActiveSeoLang] = useState<ReviewLanguage>('en');
  const [newKeyword, setNewKeyword] = useState('');
  const [seoNotice, setSeoNotice] = useState<string | null>(null);
  const [isGeneratingKeywords, setIsGeneratingKeywords] = useState(false);

  // Isolated per-business genuine reference review learning library
  const [referenceReviews, setReferenceReviews] = useState<ReferenceReviewItem[]>(
    business.referenceReviews || [],
  );
  const [refLanguage, setRefLanguage] = useState<ReviewLanguage>('en');
  const [refSentiment, setRefSentiment] = useState<ReferenceReviewItem['sentiment']>('positive');
  const [refText, setRefText] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [refNotice, setRefNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  useAutoDismiss(seoNotice, () => setSeoNotice(null));
  useAutoDismiss(savedNotice, () => setSavedNotice(null));
  useAutoDismiss(refNotice, () => setRefNotice(null));
  useAutoDismiss(error, () => setError(null));
  const isDirtyRef = useRef(false);
  const lastBusinessIdRef = useRef(business.id);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!allowedLanguages.includes(activeSeoLang)) {
      setActiveSeoLang('en');
    }
    if (!allowedLanguages.includes(refLanguage)) {
      setRefLanguage('en');
    }
  }, [allowedLanguages, activeSeoLang, refLanguage]);

  useEffect(() => {
    const isBusinessChanged = lastBusinessIdRef.current !== business.id;
    if (!isBusinessChanged && isDirtyRef.current) {
      return;
    }
    lastBusinessIdRef.current = business.id;
    isDirtyRef.current = false;
    const syncedTpl = inferSubcategoryForLegacyBusiness({
      category: business.category,
      subcategoryId: business.subcategoryId,
      name: business.name,
      servicesOffered: business.servicesOffered,
      productsOffered: business.productsOffered,
    });
    setReviewFlowMode(
      sanitizeReviewFlowModeForTier(business.reviewFlowMode, business.packageTier),
    );
    setName(business.name);
    setOwnerName(business.ownerName || '');
    setCategory(business.category);
    setCategoryId(business.categoryId || syncedTpl.categoryId);
    setTypeId(business.typeId || syncedTpl.typeId);
    setSubcategoryId(business.subcategoryId || syncedTpl.subcategoryId);
    setSubcategoryName(business.subcategoryName || syncedTpl.subcategoryName);
    setSecondaryActivities(business.secondaryActivities || []);
    setTemplateVersion(business.templateVersion || syncedTpl.version || 1);
    setBusinessDescription(business.businessDescription || '');
    setOperatingHours(business.operatingHours || '');
    setCustomAttributes(business.customAttributes || {});
    setSlug(business.slug);
    setAddress(business.address);
    setLocality(business.locality || '');
    setCity(business.city || '');
    setServicesOffered(business.servicesOffered || []);
    setProductsOffered(business.productsOffered || []);
    setBusinessHighlights(business.businessHighlights || '');
    setPhone(business.phone);
    setContactEmail(business.contactEmail);
    setGoogleReviewUrl(business.googleReviewUrl);
    setGoogleConnection(business.googleConnection || null);
    setQrMeta(business.qr);
    setLogoDataUrl(business.logoDataUrl);
    setPrimaryColor(business.branding.primaryColor);
    setSecondaryColor(business.branding.secondaryColor);
    setQuestionColor(business.branding.questionColor || '#0F172A');
    setBackgroundColor(business.branding.backgroundColor || '#F8FAFC');
    setWelcomeMessage(business.branding.welcomeMessage);
    setThankYouMessage(business.branding.thankYouMessage);
    setDefaultReviewStyle(business.branding.defaultReviewStyle);
    setSeoKeywords(
      business.seoKeywords && business.seoKeywords.length > 0
        ? business.seoKeywords
        : DEFAULT_SEO_KEYWORDS_BY_CATEGORY[business.category] ?? [],
    );
    setSeoKeywordsByLanguage(business.seoKeywordsByLanguage || {});
    setReferenceReviews(business.referenceReviews || []);
    if (isBusinessChanged) {
      setNewKeyword('');
      setNewService('');
      setNewProduct('');
      setRefText('');
      setSeoNotice(null);
      setConfirmDelete(false);
      setError(null);
      setSavedNotice(null);
      setClassificationDiff(null);
      setClassificationError(null);
      setAiClassificationMeta(null);
      setClassificationStatus(business.customBusinessType ? 'classified' : 'idle');
    }
  }, [business]);

  // Hydrate full AI classification metadata from the Business Intelligence profile
  useEffect(() => {
    let active = true;
    void getDoc(doc(db, 'businessKnowledgeProfiles', business.id))
      .then((snap) => {
        if (!active || !snap.exists()) return;
        const data = snap.data() as { aiClassification?: AiBusinessClassification };
        if (data.aiClassification) {
          setAiClassificationMeta(data.aiClassification);
          setClassificationStatus(
            data.aiClassification.confirmedByOwner
              ? 'confirmed'
              : data.aiClassification.status || 'classified',
          );
          if (!isDirtyRef.current) {
            if (data.aiClassification.primaryCategory) {
              setSubcategoryName(data.aiClassification.primaryCategory);
            }
            if (Array.isArray(data.aiClassification.subcategories)) {
              setSecondaryActivities(data.aiClassification.subcategories);
            }
          }
        }
      })
      .catch(() => {
        // Keep current displayed categories safely if profile read fails
      });
    return () => {
      active = false;
    };
  }, [business.id]);

  const handleRunAiClassification = async () => {
    const cleanDesc = businessDescription.trim();
    if (cleanDesc.length < 10) {
      setClassificationError(
        'Please describe your business in at least a short sentence before running AI classification.',
      );
      return;
    }

    const prevStatus = classificationStatus;
    setClassificationStatus('classifying');
    setClassificationError(null);

    try {
      const result = await classifyBusinessApi({
        businessName: name.trim() || business.name,
        description: cleanDesc,
        locality: locality.trim(),
        city: city.trim(),
        products: productsOffered,
        services: servicesOffered,
        specialties: businessHighlights
          ? businessHighlights.split(',').map((s) => s.trim()).filter(Boolean)
          : [],
        existingClassification: subcategoryName.trim()
          ? {
              primaryCategory: subcategoryName.trim(),
              subcategories: secondaryActivities,
            }
          : undefined,
      });

      const nextClass = result.classification;
      const mappedLegacy = mapToClosestLegacyCategory({
        mainCategory: result.intelligence.businessIdentity.mainCategory,
        customBusinessType: nextClass.primaryCategory,
        businessDescription: cleanDesc,
      });

      isDirtyRef.current = true;
      setSubcategoryName(nextClass.primaryCategory);
      setSecondaryActivities(nextClass.subcategories);
      setCategory(mappedLegacy);
      setAiClassificationMeta(nextClass);
      setClassificationDiff(result.diff || null);
      setClassificationStatus('classified');
      setSavedNotice('AI classification updated! Review and click Save Changes (or Confirm) to sync with Business Intelligence.');
    } catch (err) {
      // Preserve previous saved classification strictly on failure
      setClassificationStatus(prevStatus === 'classifying' ? 'failed' : 'failed');
      setClassificationError(
        err instanceof Error
          ? err.message
          : 'AI classification failed. Your previous saved categories were preserved.',
      );
    }
  };

  const handleConfirmClassification = () => {
    if (!subcategoryName.trim()) return;
    isDirtyRef.current = true;
    const validated = validateAndDedupeClassification({
      primaryCategory: subcategoryName,
      subcategories: secondaryActivities,
      industryTerminology: aiClassificationMeta?.industryTerminology || [],
      reviewContextSummary: aiClassificationMeta?.reviewContextSummary || '',
      confidenceScore: aiClassificationMeta?.confidenceScore ?? 0.9,
    });
    const confirmed: AiBusinessClassification = {
      primaryCategory: validated.primaryCategory,
      subcategories: validated.subcategories,
      description: businessDescription.trim(),
      industryTerminology: validated.industryTerminology,
      reviewContextSummary: validated.reviewContextSummary,
      sourceDescriptionHash:
        aiClassificationMeta?.sourceDescriptionHash ||
        computeClassificationSourceHash({
          businessName: name.trim() || business.name,
          description: businessDescription.trim(),
        }),
      source: aiClassificationMeta?.source || 'manual',
      model: aiClassificationMeta?.model,
      confidenceScore: validated.confidenceScore,
      status: 'confirmed',
      classifiedAt: aiClassificationMeta?.classifiedAt || new Date().toISOString(),
      confirmedByOwner: true,
    };
    setSubcategoryName(validated.primaryCategory);
    setSecondaryActivities(validated.subcategories);
    setAiClassificationMeta(confirmed);
    setClassificationStatus('confirmed');
    setClassificationError(null);
  };

  const activeSeoList =
    activeSeoLang === 'en'
      ? seoKeywordsByLanguage.en && seoKeywordsByLanguage.en.length > 0
        ? seoKeywordsByLanguage.en
        : seoKeywords
      : seoKeywordsByLanguage[activeSeoLang] || [];

  const starterRefsAvailable = useMemo(
    () =>
      getStarterReferenceReviewsForCategory(category, name).filter((r) =>
        allowedLanguages.includes(r.language),
      ),
    [category, name, allowedLanguages],
  );

  const resolvedTemplate = useMemo(
    () => getResolvedSubcategoryTemplate(subcategoryId, category, catalog.templates),
    [subcategoryId, category, catalog.templates],
  );

  const categorizedSeo = useMemo(
    () =>
      buildCategorizedSeoSuggestions({
        businessName: name.trim() || business.name,
        category,
        subcategoryId,
        businessDescription,
        locality,
        city,
        address,
        servicesOffered,
        productsOffered,
        businessHighlights,
        packageTier,
        liveTemplates: catalog.templates,
      }),
    [
      name,
      business.name,
      category,
      subcategoryId,
      businessDescription,
      locality,
      city,
      address,
      servicesOffered,
      productsOffered,
      businessHighlights,
      packageTier,
      catalog.templates,
    ],
  );

  const styleSummary = useMemo(
    () =>
      buildWritingStyleProfile({
        language: refLanguage,
        referenceReviews,
      }),
    [refLanguage, referenceReviews],
  );

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressLogoFile(file);
      isDirtyRef.current = true;
      setLogoDataUrl(compressed);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);

    if (!name.trim()) {
      setError('Business name is required.');
      return;
    }

    setIsSaving(true);
    try {
      const nextSeoByLang: Partial<Record<ReviewLanguage, string[]>> = {
        ...seoKeywordsByLanguage,
        en: seoKeywords,
      };
      const cleanDesc = businessDescription.trim();
      let effectiveCategory = category;
      let effectivePrimary = subcategoryName.trim();
      let effectiveSubs = secondaryActivities;
      let effectiveMeta = aiClassificationMeta;
      let reclassNotice = '';

      // Automatically reclassify via Gemini when the owner submits a meaningfully changed description
      const descHash = cleanDesc.length >= 10
        ? computeClassificationSourceHash({
            businessName: name.trim() || business.name,
            description: cleanDesc,
          })
        : '';
      const prevDescChanged = cleanDesc !== (business.businessDescription || '').trim();
      const needsAutoReclassify =
        Boolean(descHash) &&
        prevDescChanged &&
        effectiveMeta?.sourceDescriptionHash !== descHash;

      if (needsAutoReclassify) {
        setClassificationStatus('classifying');
        setClassificationError(null);
        try {
          const result = await classifyBusinessApi({
            businessName: name.trim() || business.name,
            description: cleanDesc,
            locality: locality.trim(),
            city: city.trim(),
            products: productsOffered,
            services: servicesOffered,
            specialties: businessHighlights
              ? businessHighlights.split(',').map((s) => s.trim()).filter(Boolean)
              : [],
            existingClassification: effectivePrimary
              ? { primaryCategory: effectivePrimary, subcategories: effectiveSubs }
              : undefined,
          });
          effectiveMeta = result.classification;
          effectivePrimary = result.classification.primaryCategory;
          effectiveSubs = result.classification.subcategories;
          effectiveCategory = mapToClosestLegacyCategory({
            mainCategory: result.intelligence.businessIdentity.mainCategory,
            customBusinessType: effectivePrimary,
            businessDescription: cleanDesc,
          });
          setCategory(effectiveCategory);
          setSubcategoryName(effectivePrimary);
          setSecondaryActivities(effectiveSubs);
          setAiClassificationMeta(effectiveMeta);
          setClassificationDiff(result.diff || null);
          setClassificationStatus('classified');
          reclassNotice = ' & AI categories reclassified';
        } catch (classErr) {
          // Preserve previous successful classification safely
          setClassificationStatus(effectiveMeta?.confirmedByOwner ? 'confirmed' : 'failed');
          setClassificationError(
            classErr instanceof Error
              ? classErr.message
              : 'AI reclassification failed — previous saved categories were kept.',
          );
          reclassNotice = ' (previous categories kept; AI retry available)';
        }
      }

      const validatedSaveClass = effectivePrimary
        ? validateAndDedupeClassification({
            primaryCategory: effectivePrimary,
            subcategories: effectiveSubs,
            industryTerminology: effectiveMeta?.industryTerminology || [],
            reviewContextSummary: effectiveMeta?.reviewContextSummary || '',
            confidenceScore: effectiveMeta?.confidenceScore,
          })
        : null;

      if (validatedSaveClass) {
        effectivePrimary = validatedSaveClass.primaryCategory;
        effectiveSubs = validatedSaveClass.subcategories;
      }

      const prevSecondaryKey = (business.secondaryActivities || []).join('|');
      const nextSecondaryKey = effectiveSubs.join('|');
      const categoryChanged =
        effectiveCategory !== business.category ||
        effectivePrimary !== (business.customBusinessType || business.subcategoryName || '') ||
        nextSecondaryKey !== prevSecondaryKey ||
        Boolean(effectiveMeta && effectiveMeta !== aiClassificationMeta);

      const nextSlug = await updateBusiness(
        business,
        {
          name: name.trim(),
          ownerName: ownerName.trim(),
          ...(canSwitchFlowMode ? { reviewFlowMode } : {}),
          ...(effectivePrimary
            ? {
                category: effectiveCategory,
                subcategoryName: effectivePrimary,
                customBusinessType: effectivePrimary,
                secondaryActivities: effectiveSubs,
                ...(isAdmin ? { categoryId, typeId, subcategoryId, templateVersion } : {}),
              }
            : isAdmin
              ? {
                  category: effectiveCategory,
                  categoryId,
                  typeId,
                  subcategoryId,
                  subcategoryName,
                  customBusinessType: subcategoryName.trim() || effectiveCategory,
                  secondaryActivities: effectiveSubs,
                  templateVersion,
                }
              : {}),
          businessDescription: cleanDesc,
          operatingHours: operatingHours.trim(),
          customAttributes,
          ...(isAdmin ? { slug: sanitizeSlug(slug || name) } : {}),
          address: address.trim(),
          locality: locality.trim(),
          city: city.trim(),
          servicesOffered,
          productsOffered,
          businessHighlights: businessHighlights.trim(),
          phone: phone.trim(),
          contactEmail: contactEmail.trim(),
          ...(canEditGoogleReviewUrl
            ? {
                googleReviewUrl: resolveConnectedGoogleReviewUrl({
                  googleConnection: googleConnection || undefined,
                  googleReviewUrl: googleConnection?.connected ? googleConnection.reviewUrl : googleReviewUrl,
                }),
                googleConnection: googleConnection || {
                  placeId: '',
                  businessName: name.trim(),
                  address: address.trim(),
                  reviewUrl: '',
                  connectionMethod: 'manual',
                  connected: false,
                  connectedAt: null,
                },
                qr: qrMeta || {
                  landingUrl: buildBusinessReviewLandingUrl(
                    getPublicAppUrl(),
                    isAdmin ? sanitizeSlug(slug || name) : business.slug,
                  ),
                  imageUrl: business.qr?.imageUrl || '',
                  generatedAt: new Date().toISOString(),
                },
              }
            : {}),
          logoDataUrl,
          ...(isAdmin
            ? {
                seoKeywords,
                seoKeywordsByLanguage: nextSeoByLang,
                referenceReviews,
              }
            : {}),
          branding: {
            primaryColor,
            secondaryColor,
            questionColor,
            backgroundColor,
            welcomeMessage: welcomeMessage.trim(),
            thankYouMessage: thankYouMessage.trim(),
            defaultReviewStyle,
          },
        },
        { isAdmin },
      );

      // Keep Business Intelligence profile synchronized atomically when classification or description changes
      if (categoryChanged || prevDescChanged) {
        try {
          const profileRef = doc(db, 'businessKnowledgeProfiles', business.id);
          const snap = await getDoc(profileRef);
          const baseProfile = snap.exists()
            ? (snap.data() as ReturnType<typeof synthesizeFallbackKnowledgeProfile>)
            : synthesizeFallbackKnowledgeProfile({
                ...business,
                name: name.trim(),
                category: effectiveCategory,
                subcategoryName: effectivePrimary || subcategoryName,
                customBusinessType: effectivePrimary || effectiveCategory,
                secondaryActivities: effectiveSubs,
                businessDescription: cleanDesc,
              });

          const nextClassificationRecord: AiBusinessClassification = {
            primaryCategory: effectivePrimary || baseProfile.businessIdentity.customBusinessType || effectiveCategory,
            subcategories: effectiveSubs,
            description: cleanDesc || baseProfile.businessDescription || '',
            industryTerminology: validatedSaveClass?.industryTerminology || effectiveMeta?.industryTerminology || [],
            reviewContextSummary: validatedSaveClass?.reviewContextSummary || effectiveMeta?.reviewContextSummary || '',
            sourceDescriptionHash: effectiveMeta?.sourceDescriptionHash || descHash || undefined,
            source: effectiveMeta?.source || 'ai_description',
            model: effectiveMeta?.model,
            confidenceScore: validatedSaveClass?.confidenceScore ?? effectiveMeta?.confidenceScore ?? 0.85,
            status: effectiveMeta?.confirmedByOwner ? 'confirmed' : 'classified',
            classifiedAt: effectiveMeta?.classifiedAt || new Date().toISOString(),
            confirmedByOwner: effectiveMeta?.confirmedByOwner ?? false,
          };

          const { nextProfile } = applyClassificationToKnowledgeProfile(
            {
              ...baseProfile,
              businessIdentity: {
                ...baseProfile.businessIdentity,
                businessName: name.trim(),
                locality: locality.trim(),
                city: city.trim(),
                address: address.trim(),
              },
            },
            nextClassificationRecord,
            {
              legacyCategory: effectiveCategory,
              businessDescription: cleanDesc || baseProfile.businessDescription || '',
            },
          );

          await saveBusinessKnowledgeProfile(
            {
              ...business,
              slug: nextSlug,
            },
            nextProfile,
            {
              changeSummary: `Synced AI classification: ${[nextClassificationRecord.primaryCategory, ...nextClassificationRecord.subcategories.slice(0, 4)].join(' + ')}`,
              syncBusinessSummary: true,
              legacyCategory: effectiveCategory,
            },
          );
        } catch (biErr) {
          console.warn('BI sync after classification update failed:', biErr);
        }
      }

      isDirtyRef.current = false;
      setSlug(nextSlug);
      setSavedNotice(
        categoryChanged
          ? `Classification updated to ${[effectivePrimary, ...effectiveSubs.slice(0, 3)].filter(Boolean).join(' + ')}${reclassNotice || ' and synced with Business Intelligence'}.`
          : isAdmin
            ? `Business identity, contextual SEO keywords, and writing library saved${reclassNotice}.`
            : `Business profile and Customer Form Branding & Messaging saved${reclassNotice}.`,
      );
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveBrandingOnly = async () => {
    setError(null);
    setSavedNotice(null);
    setIsSaving(true);
    try {
      await updateBusiness(
        business,
        {
          branding: {
            primaryColor,
            secondaryColor,
            questionColor,
            backgroundColor,
            welcomeMessage: welcomeMessage.trim(),
            thankYouMessage: thankYouMessage.trim(),
            defaultReviewStyle,
          },
        },
        { isAdmin },
      );
      isDirtyRef.current = false;
      setSavedNotice('Customer Form Branding & Messaging saved!');
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save branding settings.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRegenerateKeywords = async () => {
    if (!name.trim()) return;
    setIsGeneratingKeywords(true);
    setError(null);
    setSeoNotice(null);
    try {
      const result = await fetchContextualSeoKeywords({
        businessName: name.trim(),
        category,
        address: address.trim(),
        locality: locality.trim(),
        city: city.trim(),
        servicesOffered,
        productsOffered,
        businessHighlights: businessHighlights.trim(),
        packageTier,
      });
      isDirtyRef.current = true;
      setSeoKeywords(result.keywords);
      setSeoKeywordsByLanguage(result.keywordsByLanguage);
      setSeoNotice(
        packageTier === 'standard'
          ? 'Generated English contextual SEO suggestions (Standard Plan).'
          : 'Generated natural local SEO suggestions across English, Hindi, Marathi & Hinglish.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate SEO keywords.');
    } finally {
      setIsGeneratingKeywords(false);
    }
  };

  const handleAddKeyword = () => {
    const clean = sanitizeSeoKeywordPhrase(newKeyword);
    if (!clean) {
      if (newKeyword.trim()) {
        setSeoNotice(
          'Superlative claims like "best", "top-rated", "#1", or "most popular" are blocked to keep keywords authentic.',
        );
      }
      return;
    }
    setSeoNotice(null);
    isDirtyRef.current = true;
    if (activeSeoLang === 'en') {
      if (!seoKeywords.some((k) => k.toLowerCase() === clean.toLowerCase())) {
        const updated = [...seoKeywords, clean].slice(0, 15);
        setSeoKeywords(updated);
        setSeoKeywordsByLanguage((prev) => ({ ...prev, en: updated }));
      }
    } else {
      const current = seoKeywordsByLanguage[activeSeoLang] || [];
      if (!current.some((k) => k.toLowerCase() === clean.toLowerCase())) {
        setSeoKeywordsByLanguage((prev) => ({
          ...prev,
          [activeSeoLang]: [...current, clean].slice(0, 10),
        }));
      }
    }
    setNewKeyword('');
  };

  const handleRemoveKeyword = (kw: string) => {
    isDirtyRef.current = true;
    if (activeSeoLang === 'en') {
      const updated = seoKeywords.filter((item) => item !== kw);
      setSeoKeywords(updated);
      setSeoKeywordsByLanguage((prev) => ({ ...prev, en: updated }));
    } else {
      setSeoKeywordsByLanguage((prev) => ({
        ...prev,
        [activeSeoLang]: (prev[activeSeoLang] || []).filter((item) => item !== kw),
      }));
    }
  };

  const syncSeoWithOfferings = (nextServices: string[], nextProducts: string[]) => {
    const generated = buildContextualSeoSuggestions({
      businessName: name.trim(),
      category,
      address: address.trim(),
      locality: locality.trim(),
      city: city.trim(),
      servicesOffered: nextServices,
      productsOffered: nextProducts,
      packageTier,
    });
    if (generated.en && generated.en.length > 0) {
      setSeoKeywords((prev) => {
        const merged = [...generated.en!.slice(0, 4), ...prev].filter(
          (kw, idx, arr) =>
            kw.trim().length >= 3 &&
            arr.findIndex((other) => other.toLowerCase() === kw.toLowerCase()) === idx,
        );
        return merged.slice(0, 15);
      });
    }
    setSeoKeywordsByLanguage((prev) => {
      const next = { ...prev };
      for (const [langKey, phrases] of Object.entries(generated) as Array<[ReviewLanguage, string[]]>) {
        if (!phrases || phrases.length === 0) continue;
        const existing = next[langKey] || [];
        const merged = [...phrases.slice(0, 3), ...existing].filter(
          (kw, idx, arr) =>
            kw.trim().length >= 3 &&
            arr.findIndex((other) => other.toLowerCase() === kw.toLowerCase()) === idx,
        );
        next[langKey] = merged.slice(0, 12);
      }
      return next;
    });
  };

  const handleAddServiceTag = () => {
    const clean = newService.trim().slice(0, 60);
    if (!clean) return;
    if (!servicesOffered.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      isDirtyRef.current = true;
      const nextServices = [...servicesOffered, clean].slice(0, 15);
      setServicesOffered(nextServices);
      syncSeoWithOfferings(nextServices, productsOffered);
    }
    setNewService('');
  };

  const handleAddProductTag = () => {
    const clean = newProduct.trim().slice(0, 60);
    if (!clean) return;
    if (!productsOffered.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      isDirtyRef.current = true;
      const nextProducts = [...productsOffered, clean].slice(0, 15);
      setProductsOffered(nextProducts);
      syncSeoWithOfferings(servicesOffered, nextProducts);
    }
    setNewProduct('');
  };

  const handleAddReferenceReview = () => {
    const clean = refText.trim().slice(0, 500);
    if (clean.length < 10) return;
    if (referenceReviews.some((r) => r.text.toLowerCase() === clean.toLowerCase())) {
      setRefText('');
      return;
    }
    isDirtyRef.current = true;
    const item: ReferenceReviewItem = {
      id: `ref-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      language: refLanguage,
      sentiment: refSentiment,
      text: clean,
      source: 'Business-provided genuine review',
    };
    setReferenceReviews((prev) => [item, ...prev].slice(0, 25));
    setRefText('');
  };

  const handleLoadStarterDataset = () => {
    if (starterRefsAvailable.length === 0) return;
    const existingKeys = new Set(referenceReviews.map((r) => r.text.trim().toLowerCase()));
    const merged = [...referenceReviews];
    let addedCount = 0;
    for (const item of starterRefsAvailable) {
      if (merged.length >= 25) break;
      if (!existingKeys.has(item.text.trim().toLowerCase())) {
        merged.push(item);
        existingKeys.add(item.text.trim().toLowerCase());
        addedCount += 1;
      }
    }
    if (addedCount > 0) {
      isDirtyRef.current = true;
      setReferenceReviews(merged);
      setRefNotice(
        `Added ${addedCount} curated ${category} sample(s) to the library. Click "Save Changes" above to save.`,
      );
    } else if (referenceReviews.length >= 25) {
      setRefNotice('Writing library is already at capacity (25/25). Remove a sample first to import more.');
    } else {
      setRefNotice(
        `All ${starterRefsAvailable.length} curated ${category} samples are already in your library. Paste custom reviews below to add more.`,
      );
    }
  };

  const handleDeleteBusiness = async () => {
    setIsDeleting(true);
    setError(null);
    try {
      await deleteBusiness(business);
      onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete business.');
      setIsDeleting(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="liquid-glass spatial-card-3d rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              {sectionMode === 'seo_library'
                ? 'Business Identity, SEO & Real Review Library'
                : 'Business Profile & Google Review Link'}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              {sectionMode === 'seo_library'
                ? `Configure owner details, locality, services, contextual SEO keywords, and isolated real customer review samples for ${business.name}.`
                : 'Update your public URL slug, contact details, and Google Business Profile link.'}
            </p>
          </div>
          <button
            type="submit"
            disabled={isSaving}
            className="px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{sectionMode === 'seo_library' ? 'Save SEO & Library' : 'Save Changes'}</span>
          </button>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {savedNotice && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {savedNotice}
          </div>
        )}

        {sectionMode === 'all' && (
          <>
            {/* Logo Section */}
        <div className="flex flex-wrap items-center gap-5">
          <BusinessLogo
            src={logoDataUrl}
            name={name || business.name}
            primaryColor={primaryColor}
            sizeClass="w-16 h-16"
          />
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload Logo</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  isDirtyRef.current = true;
                  setLogoDataUrl(DEMO_SALON_LOGO);
                }}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Use Studio Emblem
              </button>
              <button
                type="button"
                onClick={() => {
                  isDirtyRef.current = true;
                  setLogoDataUrl(DEMO_BISTRO_LOGO);
                }}
                className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Use Bistro Emblem
              </button>
              {logoDataUrl && (
                <button
                  type="button"
                  onClick={() => {
                    isDirtyRef.current = true;
                    setLogoDataUrl('');
                  }}
                  className="px-3 py-2 rounded-lg text-xs font-medium text-slate-500 hover:text-red-600 cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500">
              Shown in your customer review header, QR center badge, and printable PDF poster.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Business Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => {
                isDirtyRef.current = true;
                setName(e.target.value);
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>

          <div className="sm:col-span-2">
            <AiBusinessClassificationPanel
              businessName={name}
              description={businessDescription}
              onChangeDescription={(val) => {
                isDirtyRef.current = true;
                setBusinessDescription(val);
              }}
              primaryCategory={subcategoryName}
              onChangePrimaryCategory={(val) => {
                isDirtyRef.current = true;
                setSubcategoryName(val);
                if (classificationStatus === 'confirmed') {
                  setClassificationStatus('classified');
                }
              }}
              subcategories={secondaryActivities}
              onChangeSubcategories={(acts) => {
                isDirtyRef.current = true;
                setSecondaryActivities(acts);
                if (classificationStatus === 'confirmed') {
                  setClassificationStatus('classified');
                }
              }}
              industryTerminology={aiClassificationMeta?.industryTerminology}
              reviewContextSummary={aiClassificationMeta?.reviewContextSummary}
              status={classificationStatus}
              sourceDescriptionHash={aiClassificationMeta?.sourceDescriptionHash}
              modelLabel={aiClassificationMeta?.model}
              confidenceScore={aiClassificationMeta?.confidenceScore}
              classifiedAt={aiClassificationMeta?.classifiedAt}
              diff={classificationDiff}
              errorMessage={classificationError}
              onClassify={handleRunAiClassification}
              onConfirm={handleConfirmClassification}
            />
          </div>

          {isAdmin && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Customer Review Slug
              </label>
              <div className="flex items-center h-10 rounded-lg border border-slate-200 overflow-hidden bg-slate-50">
                <span className="px-2.5 text-xs font-mono text-slate-500 border-r border-slate-200">
                  /review/
                </span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    isDirtyRef.current = true;
                    setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'));
                  }}
                  className="flex-1 h-full px-2.5 text-sm font-mono bg-white focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="sm:col-span-2">
            <GoogleBusinessConnectionPanel
              businessId={business.id}
              businessName={name}
              city={city}
              category={category}
              slug={slug}
              primaryColor={primaryColor}
              logoDataUrl={logoDataUrl}
              welcomeMessage={welcomeMessage}
              value={googleConnection}
              legacyReviewUrl={googleReviewUrl}
              authenticated
              showQrPreview
              readOnly={!canEditGoogleReviewUrl}
              onChange={(nextConn, nextQr) => {
                if (!canEditGoogleReviewUrl) return;
                isDirtyRef.current = true;
                setGoogleConnection(nextConn);
                setGoogleReviewUrl(nextConn?.connected ? nextConn.reviewUrl : '');
                if (nextQr) setQrMeta(nextQr);
              }}
              onListingSelected={(details) => {
                if (!canEditGoogleReviewUrl) return;
                if (!address.trim() && details.address) {
                  isDirtyRef.current = true;
                  setAddress(details.address);
                }
                if (!city.trim() && details.city) {
                  isDirtyRef.current = true;
                  setCity(details.city);
                }
              }}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Phone
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => {
                isDirtyRef.current = true;
                setPhone(e.target.value);
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Contact Email
            </label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => {
                isDirtyRef.current = true;
                setContactEmail(e.target.value);
              }}
            className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>
        </div>
          </>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Owner Name (Optional)
            </label>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => {
                isDirtyRef.current = true;
                setOwnerName(e.target.value);
              }}
              placeholder="e.g., Rahul"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Used only if a customer explicitly says they interacted with them.
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Locality / Area
            </label>
            <input
              type="text"
              value={locality}
              onChange={(e) => {
                isDirtyRef.current = true;
                setLocality(e.target.value);
              }}
              placeholder="e.g., Andheri West, Vashi"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              City
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => {
                isDirtyRef.current = true;
                setCity(e.target.value);
              }}
              placeholder="e.g., Mumbai"
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Complete Business Address
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => {
              isDirtyRef.current = true;
              setAddress(e.target.value);
            }}
            placeholder="Full shop address for accurate local context"
            className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm"
          />
        </div>

        {/* Dynamic Subcategory Profile & Attributes */}
        <DynamicAttributesGrid
          customFields={resolvedTemplate.customFields}
          customAttributes={customAttributes}
          businessDescription={businessDescription}
          operatingHours={operatingHours}
          subcategoryName={subcategoryName || resolvedTemplate.subcategoryName}
          onChangeCustomAttr={(key, val) => {
            isDirtyRef.current = true;
            setCustomAttributes((prev) => ({ ...prev, [key]: val }));
          }}
          onChangeDescription={(val) => {
            isDirtyRef.current = true;
            setBusinessDescription(val);
          }}
          onChangeOperatingHours={(val) => {
            isDirtyRef.current = true;
            setOperatingHours(val);
          }}
        />

        {/* Category-Adaptive Services & Signature Menu/Product Offerings */}
        {(() => {
          const fieldConfig = getCategoryFieldConfig(category, subcategoryId, catalog.templates);
          const servicesBlock = (
            <div key="services" className="space-y-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {fieldConfig.servicesLabel} ({servicesOffered.length}/15)
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">{fieldConfig.servicesHint}</p>
              </div>
              <div className="flex flex-wrap gap-1.5 min-h-[28px]">
                {servicesOffered.length === 0 && fieldConfig.servicesEmptyState && (
                  <p className="text-[11px] italic text-slate-400">{fieldConfig.servicesEmptyState}</p>
                )}
                {servicesOffered.map((svc) => (
                  <span
                    key={svc}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-xs font-medium text-slate-800"
                  >
                    <span>{svc}</span>
                    <button
                      type="button"
                      onClick={() => {
                        isDirtyRef.current = true;
                        setServicesOffered((prev) => prev.filter((item) => item !== svc));
                      }}
                      className="text-slate-400 hover:text-slate-700 cursor-pointer"
                      aria-label={`Remove service ${svc}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newService}
                  onChange={(e) => setNewService(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddServiceTag();
                    }
                  }}
                  placeholder={fieldConfig.servicesPlaceholder}
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-200 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddServiceTag}
                  className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Add
                </button>
              </div>
              {fieldConfig.servicesQuickAdd.filter(
                (q) => !servicesOffered.some((s) => s.toLowerCase() === q.toLowerCase()),
              ).length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[10px] font-medium text-slate-400">Quick add:</span>
                  {fieldConfig.servicesQuickAdd
                    .filter((q) => !servicesOffered.some((s) => s.toLowerCase() === q.toLowerCase()))
                    .slice(0, 4)
                    .map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => {
                          if (servicesOffered.length >= 15) return;
                          isDirtyRef.current = true;
                          const nextServices = [...servicesOffered, suggestion].slice(0, 15);
                          setServicesOffered(nextServices);
                          syncSeoWithOfferings(nextServices, productsOffered);
                        }}
                        className="px-2 py-0.5 rounded-md border border-dashed border-slate-300 bg-slate-50 hover:bg-teal-50 hover:border-teal-300 text-[11px] text-slate-600 hover:text-teal-800 cursor-pointer"
                      >
                        + {suggestion}
                      </button>
                    ))}
                </div>
              )}
            </div>
          );

          const productsBlock = (
            <div key="products" className="space-y-2">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  {fieldConfig.productsLabel} ({productsOffered.length}/15)
                </label>
                <p className="text-[11px] text-slate-500 mt-0.5">{fieldConfig.productsHint}</p>
              </div>
              <div className="flex flex-wrap gap-1.5 min-h-[28px]">
                {productsOffered.map((prod) => (
                  <span
                    key={prod}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-50 border border-teal-200/70 text-xs font-medium text-teal-900"
                  >
                    <span>{prod}</span>
                    <button
                      type="button"
                      onClick={() => {
                        isDirtyRef.current = true;
                        setProductsOffered((prev) => prev.filter((item) => item !== prod));
                      }}
                      className="text-teal-500 hover:text-teal-900 cursor-pointer"
                      aria-label={`Remove product ${prod}`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newProduct}
                  onChange={(e) => setNewProduct(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddProductTag();
                    }
                  }}
                  placeholder={fieldConfig.productsPlaceholder}
                  className="flex-1 h-9 px-3 rounded-lg border border-slate-200 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddProductTag}
                  className="h-9 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Add
                </button>
              </div>
              {fieldConfig.productsQuickAdd.filter(
                (q) => !productsOffered.some((p) => p.toLowerCase() === q.toLowerCase()),
              ).length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[10px] font-medium text-slate-400">Quick add:</span>
                  {fieldConfig.productsQuickAdd
                    .filter((q) => !productsOffered.some((p) => p.toLowerCase() === q.toLowerCase()))
                    .slice(0, 4)
                    .map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => {
                          if (productsOffered.length >= 15) return;
                          isDirtyRef.current = true;
                          const nextProducts = [...productsOffered, suggestion].slice(0, 15);
                          setProductsOffered(nextProducts);
                          syncSeoWithOfferings(servicesOffered, nextProducts);
                        }}
                        className="px-2 py-0.5 rounded-md border border-dashed border-teal-300 bg-teal-50/40 hover:bg-teal-50 text-[11px] text-teal-800 cursor-pointer"
                      >
                        + {suggestion}
                      </button>
                    ))}
                </div>
              )}
            </div>
          );

          return (
            <>
              <div className="pt-4 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 gap-5">
                {fieldConfig.showProductsFirst ? (
                  <>
                    {productsBlock}
                    {servicesBlock}
                  </>
                ) : (
                  <>
                    {servicesBlock}
                    {productsBlock}
                  </>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  {fieldConfig.highlightsLabel} <span className="text-slate-400 font-normal">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  value={businessHighlights}
                  onChange={(e) => {
                    isDirtyRef.current = true;
                    setBusinessHighlights(e.target.value.slice(0, 500));
                  }}
                  placeholder={fieldConfig.highlightsPlaceholder}
                  className="w-full p-3 rounded-lg border border-slate-200 text-sm resize-y"
                />
              </div>
            </>
          );
        })()}
      </div>

      {/* Customer QR Experience Mode Switcher */}
      {sectionMode === 'all' && (
      <div className="liquid-glass spatial-card-3d rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Customer QR Review Experience
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              {canSwitchFlowMode
                ? 'Choose whether scanning your QR shows 5+ instant tailored AI drafts or guided feedback questions first.'
                : 'Your active customer QR experience mode is managed by Business Management.'}
            </p>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
              packageTier === 'standard'
                ? 'bg-indigo-100 text-indigo-800'
                : 'bg-teal-100 text-teal-800'
            }`}
          >
            {packageTier === 'standard'
              ? '₹3,000 Standard Plan · English Only'
              : '₹4,000 Standard Plus · EN / HI / MR / Hinglish'}
          </span>
        </div>

        {canSwitchFlowMode ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => {
                isDirtyRef.current = true;
                setReviewFlowMode('ai_drafted_instant');
              }}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                reviewFlowMode === 'ai_drafted_instant'
                  ? 'border-teal-700 bg-teal-50/70 ring-1 ring-teal-700'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <p className="text-sm font-bold text-slate-900">
                Instant AI-Drafted Reviews (5 Options → Google)
              </p>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                {packageTier === 'standard'
                  ? 'Guests see 5 English drafts with inline item dropdowns right away, edit if needed, and post on Google.'
                  : 'Guests see 5 drafts in EN/HI/MR/Hinglish with inline item dropdowns, or switch to Voice Review.'}
              </p>
            </button>

            <button
              type="button"
              disabled={packageTier === 'standard'}
              onClick={() => {
                isDirtyRef.current = true;
                setReviewFlowMode('voice_review');
              }}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                reviewFlowMode === 'voice_review'
                  ? 'border-rose-600 bg-rose-50/70 ring-1 ring-rose-600'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-bold text-slate-900">
                  AI Voice-to-Review (Speak → AI Review)
                </p>
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold shrink-0">
                  ₹4,000 Plan
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                {packageTier === 'standard'
                  ? 'Available exclusively on the ₹4,000 Standard Plus package.'
                  : 'Guests speak naturally and pause — emotional, SEO-aware reviews generate automatically without extra clicks.'}
              </p>
            </button>

            <button
              type="button"
              disabled={packageTier === 'standard'}
              onClick={() => {
                isDirtyRef.current = true;
                setReviewFlowMode('guided_questions');
              }}
              className={`p-4 rounded-xl border text-left transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                reviewFlowMode === 'guided_questions'
                  ? 'border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <p className="text-sm font-bold text-slate-900">
                Guided Questions Mode (Questions → AI Draft)
              </p>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                {packageTier === 'standard'
                  ? 'Available on the ₹4,000 Standard Plus package only.'
                  : 'Guests rate stars and answer quick feedback questions first, then AI generates a personalized review.'}
              </p>
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs sm:text-sm text-slate-700 flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-slate-500 shrink-0" />
            <span>
              Active mode:{' '}
              <strong className="text-slate-900">
                {reviewFlowMode === 'ai_drafted_instant'
                  ? 'Instant AI-Drafted Reviews (5 Options → Google)'
                  : reviewFlowMode === 'voice_review'
                    ? 'AI Voice-to-Review (Speak → AI Review)'
                    : 'Guided Questions Mode (Questions → AI Draft)'}
              </strong>{' '}
              — switching is locked for your plan/permissions.
            </span>
          </div>
        )}
      </div>
      )}

      {/* Contextual SEO Keyword Engine (Business Management Only) */}
      {isAdmin && (
      <div className="liquid-glass spatial-card-3d rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Contextual SEO Keyword Engine
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                  packageTier === 'standard'
                    ? 'bg-indigo-100 text-indigo-800'
                    : 'bg-teal-100 text-teal-800'
                }`}
              >
                {packageTier === 'standard'
                  ? '₹3,000 Plan · English SEO Only'
                  : '₹4,000 Plan · EN / HI / MR / Hinglish SEO'}
              </span>
            </div>
            <p className="text-sm text-slate-600">
              Built from {name || business.name}, {category}, {locality || city || 'your locality'}, and services. Kept authentic without forced hype words like &quot;best&quot;, &quot;top-rated&quot;, or &quot;#1&quot;.
            </p>
          </div>
          <button
            type="button"
            disabled={isGeneratingKeywords || !name.trim()}
            onClick={handleRegenerateKeywords}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {isGeneratingKeywords ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-teal-700" />
            )}
            <span>{isGeneratingKeywords ? 'Generating...' : 'Generate Contextual SEO'}</span>
          </button>
        </div>

        {/* Package-gated language tabs for SEO suggestions */}
        <div className="flex flex-wrap items-center gap-2">
          {LANGUAGE_TABS.filter((tab) => allowedLanguages.includes(tab.id)).map((tab) => {
            const active = activeSeoLang === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSeoLang(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
          {packageTier === 'standard' && (
            <span className="text-xs text-slate-500 ml-1">
              Upgrade to Standard Plus in Business Management for Hindi, Marathi &amp; Hinglish SEO suggestions.
            </span>
          )}
        </div>

        {seoNotice && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
            {seoNotice}
          </div>
        )}

        {(() => {
          const buckets = categorizedSeo.bucketsByLanguage[activeSeoLang];
          if (!buckets) return null;
          const approveSeoSuggestion = (kw: string) => {
            const clean = sanitizeSeoKeywordPhrase(kw);
            if (!clean) return;
            isDirtyRef.current = true;
            if (activeSeoLang === 'en') {
              if (!seoKeywords.some((item) => item.toLowerCase() === clean.toLowerCase())) {
                const next = [...seoKeywords, clean].slice(0, 15);
                setSeoKeywords(next);
                setSeoKeywordsByLanguage((prev) => ({ ...prev, en: next }));
              }
            } else {
              const curr = seoKeywordsByLanguage[activeSeoLang] || [];
              if (!curr.some((item) => item.toLowerCase() === clean.toLowerCase())) {
                setSeoKeywordsByLanguage((prev) => ({
                  ...prev,
                  [activeSeoLang]: [...curr, clean].slice(0, 10),
                }));
              }
            }
          };

          const groups: Array<{ label: string; items: string[]; chipClass: string }> = [
            { label: 'Primary', items: buckets.primary, chipClass: 'border-indigo-200 bg-indigo-50/70 text-indigo-900 hover:bg-indigo-100' },
            { label: 'Secondary', items: buckets.secondary, chipClass: 'border-teal-200 bg-teal-50/70 text-teal-900 hover:bg-teal-100' },
            { label: 'Location-Based', items: buckets.locationBased, chipClass: 'border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100' },
          ].filter((g) => g.items.length > 0);

          if (groups.length === 0) return null;
          return (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-2.5">
              <p className="text-[11px] font-semibold text-slate-600">
                Suggested {resolvedTemplate.subcategoryName} Keywords (click + to approve)
              </p>
              <div className="space-y-2">
                {groups.map((grp) => (
                  <div key={grp.label} className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 min-w-[92px]">
                      {grp.label}:
                    </span>
                    {grp.items.map((phrase) => {
                      const alreadyAdded = activeSeoList.some(
                        (a) => a.toLowerCase() === phrase.toLowerCase(),
                      );
                      return (
                        <button
                          key={phrase}
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => approveSeoSuggestion(phrase)}
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-medium transition-colors ${
                            alreadyAdded
                              ? 'border-slate-200 bg-white text-slate-400 cursor-default'
                              : `${grp.chipClass} cursor-pointer`
                          }`}
                        >
                          {alreadyAdded ? `✓ ${phrase}` : `+ ${phrase}`}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          );
        })()}

        <div className="flex flex-wrap gap-2">
          {activeSeoList.length === 0 ? (
            <p className="text-xs text-slate-500">
              No keywords set for {activeSeoLang.toUpperCase()} yet. Click &quot;Generate Contextual SEO&quot; or approve suggestions above.
            </p>
          ) : (
            activeSeoList.map((kw) => (
              <span
                key={kw}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-800"
              >
                <span>{kw}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveKeyword(kw)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={`Remove ${kw}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </span>
            ))
          )}
        </div>

        <div className="flex items-center gap-2 max-w-md">
          <input
            type="text"
            value={newKeyword}
            onChange={(e) => setNewKeyword(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddKeyword();
              }
            }}
            placeholder={`Add authentic ${activeSeoLang.toUpperCase()} search keyword...`}
            className="flex-1 h-10 px-3 rounded-lg border border-slate-200 text-sm"
          />
          <button
            type="button"
            onClick={handleAddKeyword}
            className="h-10 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>
        </div>
      </div>
      )}

      {/* Isolated Real Customer Review Learning Library (Business Management Only) */}
      {isAdmin && (
      <div className="liquid-glass spatial-card-3d rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-teal-700 shrink-0" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Real Customer Review Writing Library ({referenceReviews.length}/25)
              </h2>
            </div>
            <p className="text-sm text-slate-600">
              Isolated strictly to <span className="font-semibold text-slate-800">{name || business.name}</span>. AI studies natural sentence rhythm, everyday vocabulary, and conversational tone — never copying sentences verbatim.
            </p>
          </div>

          {starterRefsAvailable.length > 0 && (
            <button
              type="button"
              onClick={handleLoadStarterDataset}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-teal-700" />
              <span>Import Curated {category} Dataset</span>
            </button>
          )}
        </div>

        {refNotice && (
          <div className="rounded-xl border border-teal-200 bg-teal-50 px-3.5 py-2.5 text-xs text-teal-900 font-medium">
            {refNotice}
          </div>
        )}

        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800">
              Distilled {LANGUAGE_TABS.find((t) => t.id === refLanguage)?.label} Style Profile
            </span>
            <span className="text-slate-500">
              {styleSummary.sampleCount} reference sample(s) · Avg {styleSummary.avgWordsPerSentence} words/sentence
            </span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Style traits:{' '}
            <span className="font-medium text-slate-800">
              {styleSummary.toneTraits.join(' · ')}
            </span>
          </p>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Review Language
              </label>
              <select
                value={refLanguage}
                onChange={(e) => setRefLanguage(e.target.value as ReviewLanguage)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
              >
                {LANGUAGE_TABS.filter((t) => allowedLanguages.includes(t.id)).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Experience Sentiment
              </label>
              <select
                value={refSentiment}
                onChange={(e) =>
                  setRefSentiment(e.target.value as ReferenceReviewItem['sentiment'])
                }
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs"
              >
                <option value="positive">Positive</option>
                <option value="neutral">Neutral / Mixed</option>
                <option value="negative">Negative / Critical</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <textarea
              rows={2}
              value={refText}
              onChange={(e) => setRefText(e.target.value.slice(0, 500))}
              placeholder="Paste a real customer review in this language (min 10 characters) to teach conversational tone..."
              className="flex-1 p-3 rounded-lg border border-slate-200 text-xs resize-y"
            />
            <button
              type="button"
              onClick={handleAddReferenceReview}
              disabled={refText.trim().length < 10 || referenceReviews.length >= 25}
              className="sm:w-32 min-h-[40px] px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Sample</span>
            </button>
          </div>
        </div>

        {referenceReviews.length > 0 && (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {referenceReviews.map((ref) => (
              <div
                key={ref.id}
                className="rounded-xl border border-slate-200 bg-white p-3 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold text-slate-700 uppercase">
                      {ref.language}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-teal-50 font-semibold text-teal-800 capitalize">
                      {ref.sentiment}
                    </span>
                    {ref.source && (
                      <span className="text-slate-400 truncate">{ref.source}</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{ref.text}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    isDirtyRef.current = true;
                    setReferenceReviews((prev) => prev.filter((item) => item.id !== ref.id));
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                  aria-label="Remove reference review"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {/* Customer Experience Branding */}
      {sectionMode === 'all' && (
        <>
      <div className="liquid-glass spatial-card-3d rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900">
              Customer Form Branding &amp; Messaging
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Customize colors (buttons, headings, question text, page background), welcome prompt, thank-you message, and default AI review style.
            </p>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveBrandingOnly}
            className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
          >
            {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>Save Branding &amp; Messaging</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Primary Color (Buttons &amp; Accents)
            </label>
            <div className="flex items-center gap-2.5">
              <input
                type="color"
                aria-label="Primary Color Picker"
                value={/^#[0-9a-fA-F]{6}$/.test(primaryColor) ? primaryColor : '#0F766E'}
                onChange={(e) => {
                  isDirtyRef.current = true;
                  setPrimaryColor(e.target.value);
                }}
                className="w-10 h-10 rounded-lg border border-slate-200 p-1 bg-white cursor-pointer"
              />
              <input
                type="text"
                aria-label="Primary Color Hex"
                value={primaryColor}
                onChange={(e) => {
                  isDirtyRef.current = true;
                  setPrimaryColor(e.target.value);
                }}
                className="flex-1 h-10 px-3 rounded-lg border border-slate-200 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Heading Text Color
            </label>
            <div className="flex items-center gap-2.5">
              <input
                type="color"
                aria-label="Heading Color Picker"
                value={/^#[0-9a-fA-F]{6}$/.test(secondaryColor) ? secondaryColor : '#0F172A'}
                onChange={(e) => {
                  isDirtyRef.current = true;
                  setSecondaryColor(e.target.value);
                }}
                className="w-10 h-10 rounded-lg border border-slate-200 p-1 bg-white cursor-pointer"
              />
              <input
                type="text"
                aria-label="Heading Color Hex"
                value={secondaryColor}
                onChange={(e) => {
                  isDirtyRef.current = true;
                  setSecondaryColor(e.target.value);
                }}
                className="flex-1 h-10 px-3 rounded-lg border border-slate-200 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Question &amp; Prompt Text Color
            </label>
            <div className="flex items-center gap-2.5">
              <input
                type="color"
                aria-label="Question Text Color Picker"
                value={/^#[0-9a-fA-F]{6}$/.test(questionColor) ? questionColor : '#0F172A'}
                onChange={(e) => {
                  isDirtyRef.current = true;
                  setQuestionColor(e.target.value);
                }}
                className="w-10 h-10 rounded-lg border border-slate-200 p-1 bg-white cursor-pointer"
              />
              <input
                type="text"
                aria-label="Question Text Color Hex"
                value={questionColor}
                onChange={(e) => {
                  isDirtyRef.current = true;
                  setQuestionColor(e.target.value);
                }}
                className="flex-1 h-10 px-3 rounded-lg border border-slate-200 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Scanned Form Background Color
            </label>
            <div className="flex items-center gap-2.5">
              <input
                type="color"
                aria-label="Scanned Form Background Color Picker"
                value={/^#[0-9a-fA-F]{6}$/.test(backgroundColor) ? backgroundColor : '#F8FAFC'}
                onChange={(e) => {
                  isDirtyRef.current = true;
                  setBackgroundColor(e.target.value);
                }}
                className="w-10 h-10 rounded-lg border border-slate-200 p-1 bg-white cursor-pointer"
              />
              <input
                type="text"
                aria-label="Scanned Form Background Color Hex"
                value={backgroundColor}
                onChange={(e) => {
                  isDirtyRef.current = true;
                  setBackgroundColor(e.target.value);
                }}
                className="flex-1 h-10 px-3 rounded-lg border border-slate-200 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Default Review Style
            </label>
            <select
              value={defaultReviewStyle}
              onChange={(e) => {
                isDirtyRef.current = true;
                setDefaultReviewStyle(e.target.value as ReviewStyle);
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm bg-white"
            >
              <option value="short">Short &amp; Simple</option>
              <option value="detailed">Natural &amp; Detailed</option>
              <option value="professional">Professional</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Welcome Message
            </label>
            <textarea
              rows={3}
              maxLength={240}
              value={welcomeMessage}
              onChange={(e) => {
                isDirtyRef.current = true;
                setWelcomeMessage(e.target.value);
              }}
              className="w-full rounded-lg border border-slate-200 p-3 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Thank-You Message
            </label>
            <textarea
              rows={3}
              maxLength={240}
              value={thankYouMessage}
              onChange={(e) => {
                isDirtyRef.current = true;
                setThankYouMessage(e.target.value);
              }}
              className="w-full rounded-lg border border-slate-200 p-3 text-sm"
            />
          </div>
        </div>
      </div>

      {/* Delete Business (Business Management Console Only) */}
      {isAdmin && (
        <div className="liquid-glass spatial-card-3d rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-slate-900">Remove Business Profile</p>
            <p className="text-xs text-slate-500 mt-0.5">
              Permanently deletes {business.name} and deactivates /review/{business.slug}.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="px-4 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete Business</span>
          </button>
        </div>
      )}
        </>
      )}

      <TypedConfirmModal
        open={confirmDelete && isAdmin}
        title={`Delete ${business.name}?`}
        description={`This will permanently delete ${business.name}, remove its review stands, OAuth grants, and feedback history, and deactivate /review/${business.slug}.`}
        requiredKeyword="DELETE"
        confirmLabel="Delete Business"
        tone="danger"
        isBusy={isDeleting}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={handleDeleteBusiness}
      />
    </form>
  );
}
