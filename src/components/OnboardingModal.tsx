import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Globe,
  Layers,
  Loader2,
  MapPin,
  Palette,
  Plus,
  QrCode,
  Shield,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import firestoreRulesRaw from '../../firestore.rules?raw';
import {
  BUSINESS_CATEGORIES,
  type BusinessCategory,
  type EnabledFeatures,
  type FormTemplateId,
  type PackageTier,
  type ReviewFlowMode,
  type ReviewLanguage,
  type ReviewStyle,
} from '../types';
import {
  createCategoryQuestions,
  DEFAULT_ENABLED_FEATURES,
  DEMO_BISTRO_LOGO,
  DEMO_SALON_LOGO,
} from '../data/categoryPresets';
import { getResolvedSubcategoryTemplate } from '../data/businessTaxonomy';
import { FORM_TEMPLATES, getFormTemplateById } from '../data/formTemplates';
import { getCategoryFieldConfig } from '../data/categoryUiConfig';
import {
  getLocalizedFormUiStrings,
  localizeQuestion,
  localizeWelcomeMessage,
} from '../data/localizedQuestions';
import { getStarterReferenceReviewsForCategory } from '../data/realReviewDatasets';
import { selectContextualReadyDrafts } from '../../api/_lib/reviewTemplateBank';
import {
  createBusiness,
  fetchContextualSeoKeywords,
  generateRandomToken,
  sanitizeSlug,
} from '../services/businessService';
import { useCategoryCatalog } from '../services/categoryCatalogService';
import { getAllowedLanguagesForTier, sanitizePackageTier } from '../utils/domainHelpers';
import { getPublicAppUrl } from '../utils/apiClient';
import { copyToClipboard } from '../utils/clipboard';
import { compressLogoFile } from '../utils/qrAndPdf';
import { buildCategorizedSeoSuggestions } from '../utils/seoKeywordEngine';
import { sanitizeExternalUrl } from '../utils/urlAndAuth';
import { useAutoDismiss } from '../hooks/useAutoDismiss';
import { BusinessLogo } from './BusinessLogo';
import {
  DynamicAttributesGrid,
  DynamicCategorySelector,
} from './DynamicCategorySelector';

interface OnboardingModalProps {
  ownerId: string;
  userEmail: string;
  isAdmin?: boolean;
  canClose: boolean;
  onClose: () => void;
  onCreated: (businessId: string) => void;
}

const LANGUAGE_BADGES: { id: ReviewLanguage; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिंदी' },
  { id: 'mr', label: 'मराठी' },
  { id: 'hinglish', label: 'Hinglish' },
];

const REVIEW_STYLE_OPTIONS: {
  id: ReviewStyle;
  label: string;
  desc: string;
}[] = [
  { id: 'short', label: 'Short & Snappy', desc: '1–2 concise sentences' },
  { id: 'detailed', label: 'Detailed Story', desc: 'Rich visit highlights' },
  { id: 'professional', label: 'Professional', desc: 'Polished executive tone' },
];

export function OnboardingModal({
  ownerId,
  userEmail,
  isAdmin = false,
  canClose,
  onClose,
  onCreated,
}: OnboardingModalProps) {
  const { catalog } = useCategoryCatalog();
  const initialTemplate = useMemo(() => getResolvedSubcategoryTemplate('small_hair_salon', 'Hair Salons'), []);
  const [name, setName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState<BusinessCategory>('Hair Salons');
  const [categoryId, setCategoryId] = useState(initialTemplate.categoryId);
  const [typeId, setTypeId] = useState(initialTemplate.typeId);
  const [subcategoryId, setSubcategoryId] = useState(initialTemplate.subcategoryId);
  const [subcategoryName, setSubcategoryName] = useState(initialTemplate.subcategoryName);
  const [templateVersion, setTemplateVersion] = useState(initialTemplate.version || 1);
  const [businessDescription, setBusinessDescription] = useState('');
  const [operatingHours, setOperatingHours] = useState('');
  const [customAttributes, setCustomAttributes] = useState<Record<string, string>>({});

  // Access & plan state
  const [clientEmail, setClientEmail] = useState(isAdmin ? '' : userEmail);
  const [clientAccessLevel, setClientAccessLevel] = useState<'read_only' | 'qr_and_questions' | 'full'>('full');
  const [packageTier, setPackageTier] = useState<PackageTier>('standard_plus');
  const [reviewFlowMode, setReviewFlowMode] = useState<ReviewFlowMode>('ai_drafted_instant');
  const [allowClientFlowModeSwitch, setAllowClientFlowModeSwitch] = useState<boolean>(true);
  const [enabledFeatures, setEnabledFeatures] = useState<EnabledFeatures>({
    ...DEFAULT_ENABLED_FEATURES,
    gbpAutoReply: false,
  });

  // Location & contact
  const [address, setAddress] = useState('');
  const [locality, setLocality] = useState('');
  const [city, setCity] = useState('');
  const [phone, setPhone] = useState('');
  const [contactEmail, setContactEmail] = useState(userEmail);
  const [website, setWebsite] = useState('');
  const [googleReviewUrl, setGoogleReviewUrl] = useState('');

  // Branding & Form Template
  const [logoDataUrl, setLogoDataUrl] = useState('');
  const [primaryColor, setPrimaryColor] = useState('#0F766E');
  const [secondaryColor, setSecondaryColor] = useState('#0F172A');
  const [questionColor, setQuestionColor] = useState('#0F172A');
  const [backgroundColor, setBackgroundColor] = useState('#FFFFFF');
  const [formTemplate, setFormTemplate] = useState<FormTemplateId>('classic_cards');
  const [defaultReviewStyle, setDefaultReviewStyle] = useState<ReviewStyle>('short');
  const [welcomeMessage, setWelcomeMessage] = useState('');
  const [thankYouMessage, setThankYouMessage] = useState('');

  // AI Draft context & SEO keywords
  const [servicesOffered, setServicesOffered] = useState<string[]>([]);
  const [serviceInput, setServiceInput] = useState('');
  const [productsOffered, setProductsOffered] = useState<string[]>([]);
  const [productInput, setProductInput] = useState('');
  const [businessHighlights, setBusinessHighlights] = useState('');
  const [seoKeywords, setSeoKeywords] = useState<string[]>([]);
  const [seoKeywordsByLanguage, setSeoKeywordsByLanguage] = useState<
    Partial<Record<ReviewLanguage, string[]>>
  >({});
  const [activeSeoLang, setActiveSeoLang] = useState<ReviewLanguage>('en');
  const [newKeyword, setNewKeyword] = useState('');
  const [isGeneratingKeywords, setIsGeneratingKeywords] = useState(false);
  const [keywordsTouched, setKeywordsTouched] = useState(false);

  // Live Preview controls
  const [previewLang, setPreviewLang] = useState<ReviewLanguage>('en');
  const [previewStyle, setPreviewStyle] = useState<ReviewStyle>('short');
  const [showAiBankPreview, setShowAiBankPreview] = useState(false);

  const lastAutoKeyRef = useRef('');
  const keywordRequestSeqRef = useRef(0);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permissionHelpText, setPermissionHelpText] = useState<string | null>(null);
  const [copiedRules, setCopiedRules] = useState(false);
  useAutoDismiss(error, () => setError(null));

  const effectiveTier: PackageTier = isAdmin ? packageTier : 'standard_plus';
  const effectiveFlowMode: ReviewFlowMode = isAdmin
    ? effectiveTier === 'standard'
      ? 'ai_drafted_instant'
      : reviewFlowMode
    : 'ai_drafted_instant';

  const allowedLanguages = useMemo(
    () => getAllowedLanguagesForTier(effectiveTier),
    [effectiveTier],
  );

  useEffect(() => {
    if (!allowedLanguages.includes(activeSeoLang)) {
      setActiveSeoLang('en');
    }
    if (!allowedLanguages.includes(previewLang)) {
      setPreviewLang('en');
    }
  }, [allowedLanguages, activeSeoLang, previewLang]);

  const resolvedTemplate = useMemo(
    () => getResolvedSubcategoryTemplate(subcategoryId, category, catalog.templates),
    [subcategoryId, category, catalog.templates],
  );
  const previewQuestions = useMemo(
    () =>
      resolvedTemplate.questionBank.length > 0
        ? resolvedTemplate.questionBank
        : createCategoryQuestions(category),
    [resolvedTemplate.questionBank, category],
  );
  const starterReferences = useMemo(
    () => getStarterReferenceReviewsForCategory(category, name),
    [category, name],
  );
  const previewSlug = useMemo(() => {
    const raw = slug.trim() || name.trim();
    return raw ? sanitizeSlug(raw) : 'your-business';
  }, [slug, name]);
  const publicBaseUrl = useMemo(() => getPublicAppUrl(), []);
  const selectedTemplateDef = useMemo(() => getFormTemplateById(formTemplate), [formTemplate]);

  useEffect(() => {
    if (!canClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canClose, onClose]);

  const runAutoKeywordGeneration = async (
    targetName: string,
    targetCategory: BusinessCategory,
    targetAddress: string,
    targetLocality: string = locality,
    targetCity: string = city,
    targetTier: PackageTier = effectiveTier,
    targetServices: string[] = servicesOffered,
    targetProducts: string[] = productsOffered,
    targetHighlights: string = businessHighlights,
  ) => {
    const cleanName = targetName.trim();
    if (cleanName.length < 2) return;
    const requestSeq = keywordRequestSeqRef.current + 1;
    keywordRequestSeqRef.current = requestSeq;
    setIsGeneratingKeywords(true);
    try {
      const result = await fetchContextualSeoKeywords({
        businessName: cleanName,
        category: targetCategory,
        address: targetAddress,
        locality: targetLocality,
        city: targetCity,
        servicesOffered: targetServices,
        productsOffered: targetProducts,
        businessHighlights: targetHighlights,
        packageTier: sanitizePackageTier(targetTier),
      });
      if (!mountedRef.current || requestSeq !== keywordRequestSeqRef.current) return;
      setSeoKeywords(result.keywords);
      setSeoKeywordsByLanguage(result.keywordsByLanguage);
      lastAutoKeyRef.current = `${cleanName.toLowerCase()}|${targetCategory}|${targetAddress.trim().toLowerCase()}|${targetLocality.trim().toLowerCase()}|${targetCity.trim().toLowerCase()}|${targetTier}|${targetServices.join(',')}|${targetProducts.join(',')}`;
    } finally {
      if (mountedRef.current && requestSeq === keywordRequestSeqRef.current) {
        setIsGeneratingKeywords(false);
      }
    }
  };

  useEffect(() => {
    const cleanName = name.trim();
    if (cleanName.length < 3 || keywordsTouched) return;
    const signature = `${cleanName.toLowerCase()}|${category}|${address.trim().toLowerCase()}|${locality.trim().toLowerCase()}|${city.trim().toLowerCase()}|${effectiveTier}|${servicesOffered.join(',')}|${productsOffered.join(',')}`;
    if (signature === lastAutoKeyRef.current) return;

    const timer = setTimeout(() => {
      runAutoKeywordGeneration(
        cleanName,
        category,
        address,
        locality,
        city,
        effectiveTier,
        servicesOffered,
        productsOffered,
        businessHighlights,
      );
    }, 650);
    return () => clearTimeout(timer);
  }, [name, category, address, locality, city, effectiveTier, servicesOffered, productsOffered, keywordsTouched]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slugTouched) {
      setSlug(val.trim() ? sanitizeSlug(val) : '');
    }
  };

  const fieldConfig = useMemo(
    () => getCategoryFieldConfig(category, subcategoryId, catalog.templates),
    [category, subcategoryId, catalog.templates],
  );

  const categorizedSeo = useMemo(
    () =>
      buildCategorizedSeoSuggestions({
        businessName: name.trim() || resolvedTemplate.sampleBusinessName || 'Local Business',
        category,
        subcategoryId,
        businessDescription,
        locality,
        city,
        address,
        servicesOffered,
        productsOffered,
        businessHighlights,
        packageTier: effectiveTier,
        liveTemplates: catalog.templates,
      }),
    [
      name,
      category,
      subcategoryId,
      businessDescription,
      locality,
      city,
      address,
      servicesOffered,
      productsOffered,
      businessHighlights,
      effectiveTier,
      catalog.templates,
      resolvedTemplate.sampleBusinessName,
    ],
  );

  const applySamplePreset = (preset: 'salon' | 'restaurant' | 'fast_food') => {
    setKeywordsTouched(false);
    setError(null);
    setPermissionHelpText(null);
    if (preset === 'salon') {
      const tpl = getResolvedSubcategoryTemplate('small_hair_salon', 'Hair Salons', catalog.templates);
      setName('Stylish Hair Studio');
      setOwnerName('Aarav Sharma');
      setSlug('stylish-hair-studio');
      setSlugTouched(true);
      setCategory('Hair Salons');
      setCategoryId(tpl.categoryId);
      setTypeId(tpl.typeId);
      setSubcategoryId(tpl.subcategoryId);
      setSubcategoryName(tpl.subcategoryName);
      setTemplateVersion(tpl.version || 1);
      setOperatingHours('10:00 AM – 9:30 PM');
      setBusinessDescription('Neighborhood hair & grooming studio offering precision haircuts, keratin therapy, and scalp spa.');
      setAddress('240 Mercer Street, Suite 2B');
      setLocality('Andheri West');
      setCity('Mumbai');
      setPhone('+91 98201 44510');
      setServicesOffered(['Haircut', 'Keratin Treatment', 'Hair Spa', 'Hair Colour']);
      setProductsOffered(['Sulfate-Free Serum', 'Keratin Mask']);
      setBusinessHighlights('Warm stylists, minimal wait time, clean hygienic stations');
      setGoogleReviewUrl('https://search.google.com/local/writereview');
      setLogoDataUrl(DEMO_SALON_LOGO);
      setPrimaryColor('#0F766E');
      setSecondaryColor('#0F172A');
      setQuestionColor('#0F172A');
      setBackgroundColor('#FFFFFF');
      setFormTemplate('spatial_glass_3d');
      setDefaultReviewStyle('detailed');
      setPreviewStyle('detailed');
    } else if (preset === 'fast_food') {
      const tpl = getResolvedSubcategoryTemplate('shawarma_shop', 'Fast Food & Street Food', catalog.templates);
      setName('Al-Bake Shawarma Hub');
      setOwnerName('Zaid Khan');
      setSlug('al-bake-shawarma-hub');
      setSlugTouched(true);
      setCategory('Fast Food & Street Food');
      setCategoryId(tpl.categoryId);
      setTypeId(tpl.typeId);
      setSubcategoryId(tpl.subcategoryId);
      setSubcategoryName(tpl.subcategoryName);
      setTemplateVersion(tpl.version || 1);
      setOperatingHours('12:00 PM – 1:00 AM');
      setBusinessDescription('Authentic charcoal-grilled chicken shawarmas, creamy garlic toum, and crispy peri-peri fries.');
      setAddress('Shop 4, FC Road Corner');
      setLocality('Shivajinagar');
      setCity('Pune');
      setPhone('+91 98220 51209');
      setServicesOffered(['Counter Takeaway', 'Quick Dine-In', 'Combo Meals']);
      setProductsOffered([
        'Classic Chicken Shawarma',
        'Cheese Burst Shawarma',
        'Peri-Peri Fries',
        'Mint Mojito',
      ]);
      setBusinessHighlights('Freshly grilled meat on order, generous garlic mayo filling, quick parcel packing');
      setGoogleReviewUrl('https://search.google.com/local/writereview');
      setLogoDataUrl(DEMO_BISTRO_LOGO);
      setPrimaryColor('#B45309');
      setSecondaryColor('#1C1917');
      setQuestionColor('#1C1917');
      setBackgroundColor('#FFFBEB');
      setFormTemplate('warm_editorial');
      setDefaultReviewStyle('detailed');
      setPreviewStyle('detailed');
    } else {
      const tpl = getResolvedSubcategoryTemplate('small_restaurant', 'Restaurants', catalog.templates);
      setName('Mashoor Bistro');
      setOwnerName('Priya Nair');
      setSlug('mashoor-restaurant');
      setSlugTouched(true);
      setCategory('Restaurants');
      setCategoryId(tpl.categoryId);
      setTypeId(tpl.typeId);
      setSubcategoryId(tpl.subcategoryId);
      setSubcategoryName(tpl.subcategoryName);
      setTemplateVersion(tpl.version || 1);
      setOperatingHours('11:30 AM – 11:30 PM');
      setBusinessDescription('Cosy neighborhood kitchen serving freshly plated wood-fired mains, artisan coffee, and family dinners.');
      setAddress('88 Oakwood Avenue');
      setLocality('Indiranagar');
      setCity('Bengaluru');
      setPhone('+91 98450 77812');
      setServicesOffered(['Dine-In', 'Quick Table Service', 'Craft Coffee']);
      setProductsOffered(['Wood-Fired Pizza', 'Truffle Pasta', 'Tiramisu']);
      setBusinessHighlights('Fresh hot food, cosy lighting, friendly servers');
      setGoogleReviewUrl('https://search.google.com/local/writereview');
      setLogoDataUrl(DEMO_BISTRO_LOGO);
      setPrimaryColor('#14532D');
      setSecondaryColor('#1E293B');
      setQuestionColor('#0F172A');
      setBackgroundColor('#FAF7F2');
      setFormTemplate('warm_editorial');
      setDefaultReviewStyle('short');
      setPreviewStyle('short');
    }
  };

  const currentLangKeywords = useMemo(() => {
    if (activeSeoLang === 'en') {
      const enList = seoKeywordsByLanguage.en;
      return enList && enList.length > 0 ? enList : seoKeywords;
    }
    return seoKeywordsByLanguage[activeSeoLang] || [];
  }, [activeSeoLang, seoKeywords, seoKeywordsByLanguage]);

  const handleAddKeyword = () => {
    const clean = newKeyword.trim().slice(0, 55);
    if (!clean) return;
    setKeywordsTouched(true);
    const existing = currentLangKeywords;
    if (!existing.some((k) => k.toLowerCase() === clean.toLowerCase())) {
      const updated = [...existing, clean].slice(0, 12);
      setSeoKeywordsByLanguage((prev) => ({ ...prev, [activeSeoLang]: updated }));
      if (activeSeoLang === 'en') {
        setSeoKeywords(updated.slice(0, 15));
      }
    }
    setNewKeyword('');
  };

  const handleRemoveKeyword = (kw: string) => {
    setKeywordsTouched(true);
    const updated = currentLangKeywords.filter((item) => item !== kw);
    setSeoKeywordsByLanguage((prev) => ({ ...prev, [activeSeoLang]: updated }));
    if (activeSeoLang === 'en') {
      setSeoKeywords(updated);
    }
  };

  const handleAddTag = (
    raw: string,
    list: string[],
    setList: (next: string[]) => void,
    clearInput: () => void,
  ) => {
    const clean = raw.trim().slice(0, 60);
    if (!clean) return;
    if (!list.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      setList([...list, clean].slice(0, 15));
    }
    clearInput();
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressLogoFile(file);
      setLogoDataUrl(compressed);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process uploaded logo.');
    }
  };

  const liveReadyDraftPreviews = useMemo(() => {
    const activeKw =
      (seoKeywordsByLanguage[previewLang] && seoKeywordsByLanguage[previewLang]!.length > 0
        ? seoKeywordsByLanguage[previewLang]
        : seoKeywords) || [];
    return selectContextualReadyDrafts({
      businessName: name.trim() || 'Your Business Name',
      category,
      ownerName: ownerName.trim(),
      locality: locality.trim(),
      city: city.trim(),
      address: address.trim(),
      servicesOffered,
      productsOffered,
      seoKeywords: activeKw,
      referenceReviews: starterReferences,
      language: previewLang,
      count: 5,
      seed: 1,
    }).slice(0, 3);
  }, [
    name,
    category,
    ownerName,
    locality,
    city,
    address,
    servicesOffered,
    productsOffered,
    seoKeywords,
    seoKeywordsByLanguage,
    starterReferences,
    previewLang,
  ]);

  const previewUiStrings = useMemo(() => getLocalizedFormUiStrings(previewLang), [previewLang]);
  const previewWelcomeText = useMemo(
    () => localizeWelcomeMessage(welcomeMessage.trim() || undefined, name.trim() || 'our business', previewLang),
    [welcomeMessage, name, previewLang],
  );

  const isDarkPreviewTemplate =
    formTemplate === 'emoji_checklist_dark' || formTemplate === 'obsidian_cyber_3d';
  const previewSurfaceBg = isDarkPreviewTemplate ? selectedTemplateDef.surfaceHex : backgroundColor || '#FFFFFF';
  const previewHeadingColor = isDarkPreviewTemplate ? '#F8FAFC' : questionColor || '#0F172A';
  const previewMutedColor = isDarkPreviewTemplate ? '#94A3B8' : '#64748B';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPermissionHelpText(null);

    if (!name.trim()) {
      setError('Business Name is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      let finalKeywords = seoKeywords;
      let finalKeywordsByLang = seoKeywordsByLanguage;
      if (finalKeywords.length === 0) {
        const contextual = await fetchContextualSeoKeywords({
          businessName: name.trim(),
          category,
          address: address.trim(),
          locality: locality.trim(),
          city: city.trim(),
          servicesOffered,
          productsOffered,
          businessHighlights: businessHighlights.trim(),
          packageTier: effectiveTier,
        });
        finalKeywords = contextual.keywords;
        finalKeywordsByLang =
          Object.keys(finalKeywordsByLang).length > 0
            ? { ...contextual.keywordsByLanguage, ...finalKeywordsByLang }
            : contextual.keywordsByLanguage;
      }

      const defaultWelcome = `Thanks for visiting ${name.trim()}! Tap a few quick options and we will draft a personalized review for you.`;
      const defaultThanks = `Thank you for supporting ${name.trim()}. We appreciate your time!`;
      const normalizedSlug = sanitizeSlug(slug || name);

      const businessId = await createBusiness(ownerId, {
        ownerName: ownerName.trim(),
        packageTier: effectiveTier,
        reviewFlowMode: effectiveFlowMode,
        allowClientFlowModeSwitch:
          isAdmin && effectiveTier === 'standard_plus' ? allowClientFlowModeSwitch : false,
        clientEmail: isAdmin ? clientEmail : userEmail,
        clientAccessLevel: isAdmin ? clientAccessLevel : 'full',
        enabledFeatures: isAdmin
          ? { ...enabledFeatures, gbpAutoReply: false }
          : { ...DEFAULT_ENABLED_FEATURES, gbpAutoReply: false },
        name: name.trim(),
        slug: normalizedSlug,
        category,
        categoryId,
        typeId,
        subcategoryId,
        subcategoryName,
        templateVersion,
        businessDescription: businessDescription.trim(),
        operatingHours: operatingHours.trim(),
        customAttributes,
        address: address.trim(),
        locality: locality.trim(),
        city: city.trim(),
        servicesOffered,
        productsOffered,
        businessHighlights: businessHighlights.trim(),
        phone: phone.trim(),
        contactEmail: (contactEmail || userEmail).trim(),
        website: website.trim() ? sanitizeExternalUrl(website, '') : '',
        googleReviewUrl: sanitizeExternalUrl(googleReviewUrl, 'https://www.google.com/maps'),
        logoDataUrl,
        branding: {
          primaryColor,
          secondaryColor,
          questionColor,
          backgroundColor,
          welcomeMessage: welcomeMessage.trim() || defaultWelcome,
          thankYouMessage: thankYouMessage.trim() || defaultThanks,
          defaultReviewStyle,
        },
        qrConfig: {
          isActive: true,
          fgColor: '#0F172A',
          bgColor: '#FFFFFF',
          token: generateRandomToken(),
          includeLogo: Boolean(logoDataUrl),
        },
        questions: previewQuestions,
        formTemplate,
        seoKeywords: finalKeywords,
        seoKeywordsByLanguage: finalKeywordsByLang,
        referenceReviews: starterReferences,
      });

      onCreated(businessId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save business registration.';
      setError(msg);
      if (msg.toLowerCase().includes('permission') || msg.includes('firestore.rules')) {
        setPermissionHelpText(msg);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeErrorBanner = permissionHelpText || error;

  return (
    <div className="fixed inset-0 z-50 bg-slate-50 text-slate-900 overflow-y-auto">
      {/* Sticky Executive Header */}
      <header className="sticky top-0 z-30 h-16 bg-white/90 backdrop-blur-md border-b border-slate-200/80 px-4 sm:px-8">
        <div className="max-w-7xl mx-auto h-full flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {canClose && (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            )}
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 truncate">
                  Create Business &amp; AI Review Studio
                </p>
                <p className="text-[11px] font-mono text-slate-500 truncate">
                  /review/{previewSlug}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden md:flex items-center gap-1.5 pr-2 border-r border-slate-200">
              <span className="text-[11px] font-medium text-slate-500 mr-1">Samples:</span>
              <button
                type="button"
                onClick={() => applySamplePreset('salon')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Hair Studio
              </button>
              <button
                type="button"
                onClick={() => applySamplePreset('restaurant')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Bistro
              </button>
            </div>

            <button
              type="submit"
              form="onboarding-business-form"
              disabled={isSubmitting}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 shadow-sm"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}
              <span>Create Business &amp; QR</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200/70 text-[11px] font-semibold text-teal-800 mb-2">
              <Wand2 className="w-3.5 h-3.5" />
              <span>AI Draft Engine · 4 Languages · 10 Form Themes</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Register New Business Profile
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Configure business identity, services &amp; SEO context, AI writing styles, and customer form design in one workflow.
            </p>
          </div>

          <div className="flex md:hidden items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Quick sample:</span>
            <button
              type="button"
              onClick={() => applySamplePreset('salon')}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Stylish Hair Studio
            </button>
            <button
              type="button"
              onClick={() => applySamplePreset('restaurant')}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
            >
              Mashoor Bistro
            </button>
          </div>
        </div>

        {/* Persistent Permission Diagnostic Alert (if Firestore rules fail) */}
        {activeErrorBanner && (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-xs sm:text-sm text-red-800 space-y-3 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium leading-relaxed">{activeErrorBanner}</p>
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setPermissionHelpText(null);
                }}
                aria-label="Dismiss error"
                className="text-red-500 hover:text-red-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {(activeErrorBanner.toLowerCase().includes('permission') ||
              activeErrorBanner.includes('firestore.rules')) && (
              <div className="space-y-2 pt-1 border-t border-red-200/70">
                <p className="text-xs text-red-700">
                  Make sure the latest rules are <strong>Published</strong> (not just saved as draft) in Firebase Console for project <span className="font-mono">review-generator-1a999</span>:
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await copyToClipboard(firestoreRulesRaw);
                      if (ok) {
                        setCopiedRules(true);
                        window.setTimeout(() => setCopiedRules(false), 3000);
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedRules ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedRules ? 'Copied latest firestore.rules!' : '1. Copy Latest firestore.rules'}</span>
                  </button>
                  <a
                    href="https://console.firebase.google.com/project/review-generator-1a999/firestore/rules"
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-white border border-red-300 hover:bg-red-100 text-red-800 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    <span>2. Open Firebase Console Rules (Paste &amp; Click Publish)</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            )}
          </div>
        )}

        {/* 12-Col Layout: 7 Cols Form + 5 Cols Sticky Live Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            id="onboarding-business-form"
            onSubmit={handleSubmit}
            className="lg:col-span-7 space-y-6"
          >
            {/* Card 1: Business Identity, Brand Palette & AI Context */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-7 space-y-6">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-mono text-[11px] font-bold">
                      01
                    </span>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      Business Identity &amp; Brand Studio
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Logo, brand palette, and services/highlights used to personalize AI review drafts.
                  </p>
                </div>
                <Palette className="w-5 h-5 text-teal-700 shrink-0" />
              </div>

              {/* Logo + 4-Color Palette */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center p-4 rounded-xl bg-slate-50/80 border border-slate-200/70">
                <div className="md:col-span-5 flex items-center gap-3.5 min-w-0">
                  <BusinessLogo
                    src={logoDataUrl}
                    name={name || 'Business'}
                    primaryColor={primaryColor}
                    sizeClass="w-14 h-14"
                  />
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <label className="min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer whitespace-nowrap">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Upload Logo</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                      </label>
                      {logoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setLogoDataUrl('')}
                          className="px-2 py-1 text-xs font-medium text-slate-500 hover:text-red-600 cursor-pointer"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500">PNG, JPG, WebP (max 5 MB)</p>
                  </div>
                </div>

                <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {[
                    { id: 'onboarding-primary-color', label: 'Primary', value: primaryColor, set: setPrimaryColor },
                    { id: 'onboarding-secondary-color', label: 'Accent', value: secondaryColor, set: setSecondaryColor },
                    { id: 'onboarding-question-color', label: 'Question Text', value: questionColor, set: setQuestionColor },
                    { id: 'onboarding-bg-color', label: 'Card Bg', value: backgroundColor, set: setBackgroundColor },
                  ].map((c) => (
                    <label
                      key={c.id}
                      htmlFor={c.id}
                      className="flex flex-col gap-1 p-2 rounded-lg bg-white border border-slate-200 cursor-pointer hover:border-slate-300"
                    >
                      <span className="text-[10px] font-medium text-slate-500 truncate">{c.label}</span>
                      <div className="flex items-center gap-1.5">
                        <input
                          id={c.id}
                          type="color"
                          value={c.value}
                          onChange={(e) => c.set(e.target.value)}
                          className="w-6 h-6 rounded border border-slate-200 p-0 bg-transparent cursor-pointer shrink-0"
                        />
                        <span className="font-mono text-[10px] text-slate-600 uppercase truncate">
                          {c.value}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Core Identity Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="min-w-0">
                  <label htmlFor="onboarding-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Business Name *
                  </label>
                  <input
                    id="onboarding-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g., Stylish Hair Studio"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>

                <div className="sm:col-span-2 min-w-0">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Business Category &amp; Subcategory *
                  </label>
                  <DynamicCategorySelector
                    categoryId={categoryId}
                    typeId={typeId}
                    subcategoryId={subcategoryId}
                    legacyCategory={category}
                    catalogOverride={catalog}
                    onSelect={(sel) => {
                      setCategoryId(sel.categoryId);
                      setTypeId(sel.typeId);
                      setSubcategoryId(sel.subcategoryId);
                      setSubcategoryName(sel.subcategoryName);
                      setTemplateVersion(sel.template.version || 1);
                      setCategory(sel.legacyCategory);
                    }}
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="onboarding-slug" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Public Review URL Slug *
                  </label>
                  <div className="flex items-center h-10 rounded-xl border border-slate-200 overflow-hidden bg-slate-50 focus-within:ring-2 focus-within:ring-teal-700/20 focus-within:border-teal-700">
                    <span className="px-2.5 text-xs font-mono text-slate-500 border-r border-slate-200 shrink-0">
                      /review/
                    </span>
                    <input
                      id="onboarding-slug"
                      type="text"
                      value={slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'));
                      }}
                      placeholder="stylish-hair-studio"
                      className="flex-1 min-w-0 h-full px-2.5 text-sm font-mono bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div className="min-w-0">
                  <label htmlFor="onboarding-owner" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Owner Name <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    id="onboarding-owner"
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g., Rohan Mehta"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>

              {/* Dynamic Subcategory Fields (Timings, Attributes & Description) */}
              <div className="pt-3 border-t border-slate-100">
                <DynamicAttributesGrid
                  customFields={resolvedTemplate.customFields}
                  customAttributes={customAttributes}
                  businessDescription={businessDescription}
                  operatingHours={operatingHours}
                  subcategoryName={subcategoryName || resolvedTemplate.subcategoryName}
                  onChangeCustomAttr={(key, val) =>
                    setCustomAttributes((prev) => ({ ...prev, [key]: val }))
                  }
                  onChangeDescription={setBusinessDescription}
                  onChangeOperatingHours={setOperatingHours}
                />
              </div>

              {/* Services, Products & Highlights for AI Context */}
              <div className="pt-3 border-t border-slate-100 space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-800">
                    {fieldConfig.categoryLabel} (Services, Products &amp; Highlights)
                  </p>
                  <span className="text-[11px] text-slate-500">Helps AI write specific, authentic drafts</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(() => {
                    const servicesBlock = (
                      <div key="services" className="space-y-2">
                        <div>
                          <label htmlFor="onboarding-service-input" className="block text-xs font-medium text-slate-700">
                            {fieldConfig.servicesLabel}
                          </label>
                          <p className="text-[11px] text-slate-500 mt-0.5">{fieldConfig.servicesHint}</p>
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            id="onboarding-service-input"
                            type="text"
                            value={serviceInput}
                            onChange={(e) => setServiceInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddTag(serviceInput, servicesOffered, setServicesOffered, () => setServiceInput(''));
                              }
                            }}
                            placeholder={fieldConfig.servicesPlaceholder}
                            className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddTag(serviceInput, servicesOffered, setServicesOffered, () => setServiceInput(''))}
                            className="h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {servicesOffered.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {servicesOffered.map((item) => (
                              <span
                                key={item}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200/80 text-[11px] font-medium text-teal-800"
                              >
                                <span>{item}</span>
                                <button
                                  type="button"
                                  onClick={() => setServicesOffered((prev) => prev.filter((x) => x !== item))}
                                  className="text-teal-600 hover:text-teal-900 cursor-pointer"
                                  aria-label={`Remove service ${item}`}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        {fieldConfig.servicesQuickAdd.filter(
                          (q) => !servicesOffered.some((s) => s.toLowerCase() === q.toLowerCase()),
                        ).length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            <span className="text-[10px] font-medium text-slate-400 mr-0.5">Quick add:</span>
                            {fieldConfig.servicesQuickAdd
                              .filter((q) => !servicesOffered.some((s) => s.toLowerCase() === q.toLowerCase()))
                              .slice(0, 4)
                              .map((suggestion) => (
                                <button
                                  key={suggestion}
                                  type="button"
                                  onClick={() =>
                                    handleAddTag(suggestion, servicesOffered, setServicesOffered, () => {})
                                  }
                                  className="px-2 py-0.5 rounded-md border border-dashed border-slate-300 bg-slate-50 hover:bg-teal-50 hover:border-teal-300 text-[10px] text-slate-600 hover:text-teal-800 cursor-pointer"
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
                          <label htmlFor="onboarding-product-input" className="block text-xs font-medium text-slate-700">
                            {fieldConfig.productsLabel}
                          </label>
                          <p className="text-[11px] text-slate-500 mt-0.5">{fieldConfig.productsHint}</p>
                        </div>
                        <div className="flex gap-1.5">
                          <input
                            id="onboarding-product-input"
                            type="text"
                            value={productInput}
                            onChange={(e) => setProductInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                handleAddTag(productInput, productsOffered, setProductsOffered, () => setProductInput(''));
                              }
                            }}
                            placeholder={fieldConfig.productsPlaceholder}
                            className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddTag(productInput, productsOffered, setProductsOffered, () => setProductInput(''))}
                            className="h-9 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {productsOffered.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {productsOffered.map((item) => (
                              <span
                                key={item}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-50 border border-teal-200/80 text-[11px] font-medium text-teal-800"
                              >
                                <span>{item}</span>
                                <button
                                  type="button"
                                  onClick={() => setProductsOffered((prev) => prev.filter((x) => x !== item))}
                                  className="text-teal-600 hover:text-teal-900 cursor-pointer"
                                  aria-label={`Remove product ${item}`}
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        {fieldConfig.productsQuickAdd.filter(
                          (q) => !productsOffered.some((p) => p.toLowerCase() === q.toLowerCase()),
                        ).length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            <span className="text-[10px] font-medium text-slate-400 mr-0.5">Quick add:</span>
                            {fieldConfig.productsQuickAdd
                              .filter((q) => !productsOffered.some((p) => p.toLowerCase() === q.toLowerCase()))
                              .slice(0, 4)
                              .map((suggestion) => (
                                <button
                                  key={suggestion}
                                  type="button"
                                  onClick={() =>
                                    handleAddTag(suggestion, productsOffered, setProductsOffered, () => {})
                                  }
                                  className="px-2 py-0.5 rounded-md border border-dashed border-teal-300 bg-teal-50/40 hover:bg-teal-50 text-[10px] text-teal-800 cursor-pointer"
                                >
                                  + {suggestion}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    );

                    return fieldConfig.showProductsFirst ? (
                      <>
                        {productsBlock}
                        {servicesBlock}
                      </>
                    ) : (
                      <>
                        {servicesBlock}
                        {productsBlock}
                      </>
                    );
                  })()}
                </div>

                <div>
                  <label htmlFor="onboarding-highlights" className="block text-xs font-medium text-slate-700 mb-1.5">
                    {fieldConfig.highlightsLabel} <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <textarea
                    id="onboarding-highlights"
                    rows={2}
                    maxLength={500}
                    value={businessHighlights}
                    onChange={(e) => setBusinessHighlights(e.target.value)}
                    placeholder={fieldConfig.highlightsPlaceholder}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 resize-none"
                  />
                </div>
              </div>
            </section>

            {/* Card 2: Google Destination & Storefront Contact */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-7 space-y-5">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-mono text-[11px] font-bold">
                      02
                    </span>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      Google Review Destination &amp; Contact
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Customers open this Google link automatically after copying their AI-drafted review.
                  </p>
                </div>
                <MapPin className="w-5 h-5 text-teal-700 shrink-0" />
              </div>

              <div>
                <label htmlFor="onboarding-google-url" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Google Business Profile Review Link
                </label>
                <input
                  id="onboarding-google-url"
                  type="url"
                  value={googleReviewUrl}
                  onChange={(e) => setGoogleReviewUrl(e.target.value)}
                  placeholder="https://g.page/r/YOUR_PLACE_ID/review"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  Leave blank to start with Google Maps; admins can update the direct place link anytime.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="min-w-0">
                  <label htmlFor="onboarding-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Business Contact Email
                  </label>
                  <input
                    id="onboarding-email"
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    placeholder="owner@business.com"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="onboarding-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Phone Number <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    id="onboarding-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="onboarding-locality" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Locality / Area
                  </label>
                  <input
                    id="onboarding-locality"
                    type="text"
                    value={locality}
                    onChange={(e) => setLocality(e.target.value)}
                    placeholder="e.g., Andheri West, Vashi"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="onboarding-city" className="block text-xs font-medium text-slate-700 mb-1.5">
                    City
                  </label>
                  <input
                    id="onboarding-city"
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g., Mumbai"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="onboarding-address" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Street Address
                  </label>
                  <input
                    id="onboarding-address"
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Shop no., street, landmark"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>

                <div className="min-w-0">
                  <label htmlFor="onboarding-website" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Website <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    id="onboarding-website"
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://mybusiness.com"
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>
            </section>

            {/* Card 3: AI Review Draft Studio, Templates & SEO Keywords */}
            <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-7 space-y-6">
              <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-mono text-[11px] font-bold">
                      03
                    </span>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      AI Review Draft Studio &amp; Form Experience
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Configure AI languages, writing styles, customer form template, and local SEO keywords.
                  </p>
                </div>
                <Sparkles className="w-5 h-5 text-teal-700 shrink-0" />
              </div>

              {/* Plan Tier & Languages (Admin picks tier; Client gets Standard Plus badge) */}
              {isAdmin ? (
                <div className="space-y-2.5">
                  <label className="block text-xs font-semibold text-slate-700">
                    Plan Permissions &amp; AI Draft Languages
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setPackageTier('standard');
                        setReviewFlowMode('ai_drafted_instant');
                        setAllowClientFlowModeSwitch(false);
                      }}
                      className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                        packageTier === 'standard'
                          ? 'border-teal-700 bg-teal-50/70 ring-1 ring-teal-700/20'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">₹3,000 · Standard</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          English Only
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1">
                        5+ Ready AI Reviews in English with instant Copy &amp; Post to Google.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPackageTier('standard_plus')}
                      className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                        packageTier === 'standard_plus'
                          ? 'border-teal-700 bg-teal-50/70 ring-1 ring-teal-700/20'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900">₹4,000 · Standard Plus</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-100 text-teal-800">
                          All 4 Languages
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-1">
                        English, हिंदी, मराठी &amp; Hinglish + Ready AI Drafts &amp; Guided Questions.
                      </p>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200/80 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Globe className="w-4 h-4 text-teal-700 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-teal-950">
                        4-Language AI Review Drafts Included
                      </p>
                      <p className="text-[11px] text-teal-800">
                        Customers can draft reviews in English, हिंदी, मराठी, or Hinglish.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* QR Experience Mode + Default Review Style */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label htmlFor="onboarding-flow-mode" className="block text-xs font-semibold text-slate-700">
                    QR Scan Experience Mode
                  </label>
                  <select
                    id="onboarding-flow-mode"
                    disabled={!isAdmin || effectiveTier === 'standard'}
                    value={effectiveFlowMode}
                    onChange={(e) => setReviewFlowMode(e.target.value as ReviewFlowMode)}
                    className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700 disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed"
                  >
                    <option value="ai_drafted_instant">5+ Ready AI Reviews → Direct Post to Google</option>
                    <option value="guided_questions">Guided Questions → Custom AI Draft</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <span className="block text-xs font-semibold text-slate-700">
                    Default AI Writing Style
                  </span>
                  <div className="grid grid-cols-3 gap-1.5">
                    {REVIEW_STYLE_OPTIONS.map((styleOpt) => {
                      const active = defaultReviewStyle === styleOpt.id;
                      return (
                        <button
                          key={styleOpt.id}
                          type="button"
                          onClick={() => {
                            setDefaultReviewStyle(styleOpt.id);
                            setPreviewStyle(styleOpt.id);
                          }}
                          className={`px-2 py-2 rounded-xl border text-center transition-colors cursor-pointer ${
                            active
                              ? 'border-teal-700 bg-teal-700 text-white'
                              : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <p className="text-[11px] font-bold leading-tight">{styleOpt.label.split(' ')[0]}</p>
                          <p className={`text-[9px] mt-0.5 leading-tight ${active ? 'text-teal-100' : 'text-slate-400'}`}>
                            {styleOpt.id === 'short' ? 'Quick' : styleOpt.id === 'detailed' ? 'Story' : 'Formal'}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Customer Form Template Picker */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-teal-700" />
                    <span>Customer Form Template ({FORM_TEMPLATES.length} Themes)</span>
                  </span>
                  <span className="text-[11px] text-slate-500 truncate max-w-[200px]">
                    {selectedTemplateDef.name}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                  {FORM_TEMPLATES.map((tpl) => {
                    const selected = formTemplate === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => setFormTemplate(tpl.id)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          selected
                            ? 'border-teal-700 bg-teal-50/70 ring-1 ring-teal-700/20'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5 mb-1">
                          <div className="flex items-center gap-1">
                            <span
                              className="w-3 h-3 rounded-full border border-slate-300 shrink-0"
                              style={{ backgroundColor: tpl.surfaceHex }}
                            />
                            <span
                              className="w-3 h-3 rounded-full shrink-0"
                              style={{ backgroundColor: tpl.accentHex }}
                            />
                          </div>
                          <span className="text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {tpl.toneTag}
                          </span>
                        </div>
                        <p className="text-[11px] font-semibold text-slate-900 truncate">
                          {tpl.name.split('·')[0].trim()}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Multi-Language Local SEO Keywords */}
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      Local SEO Keywords by AI Draft Language
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Woven naturally into AI-generated reviews without spammy hype words.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isGeneratingKeywords || name.trim().length < 2}
                    onClick={() => {
                      setKeywordsTouched(false);
                      runAutoKeywordGeneration(
                        name,
                        category,
                        address,
                        locality,
                        city,
                        effectiveTier,
                        servicesOffered,
                        productsOffered,
                        businessHighlights,
                      );
                    }}
                    className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-teal-700" />
                    <span>{isGeneratingKeywords ? 'Generating...' : 'Auto-Generate AI Keywords'}</span>
                  </button>
                </div>

                {/* Language tabs */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {LANGUAGE_BADGES.filter((l) => allowedLanguages.includes(l.id)).map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => setActiveSeoLang(lang.id)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        activeSeoLang === lang.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>

                {/* Categorized Primary / Secondary / Location-Based SEO Suggestions */}
                {(() => {
                  const buckets = categorizedSeo.bucketsByLanguage[activeSeoLang];
                  if (!buckets) return null;
                  const approveKeyword = (kw: string) => {
                    setKeywordsTouched(true);
                    if (activeSeoLang === 'en') {
                      if (!seoKeywords.some((item) => item.toLowerCase() === kw.toLowerCase())) {
                        setSeoKeywords((prev) => [...prev, kw].slice(0, 15));
                      }
                    } else {
                      const curr = seoKeywordsByLanguage[activeSeoLang] || [];
                      if (!curr.some((item) => item.toLowerCase() === kw.toLowerCase())) {
                        setSeoKeywordsByLanguage((prev) => ({
                          ...prev,
                          [activeSeoLang]: [...curr, kw].slice(0, 10),
                        }));
                      }
                    }
                  };
                  const groups = [
                    { label: 'Primary', items: buckets.primary },
                    { label: 'Secondary', items: buckets.secondary },
                    { label: 'Location', items: buckets.locationBased },
                  ].filter((g) => g.items.length > 0);
                  if (groups.length === 0) return null;
                  return (
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 space-y-1.5">
                      <p className="text-[11px] font-semibold text-slate-600">
                        {resolvedTemplate.subcategoryName} SEO Suggestions (tap to add)
                      </p>
                      {groups.map((g) => (
                        <div key={g.label} className="flex flex-wrap items-center gap-1">
                          <span className="text-[10px] font-bold uppercase text-slate-500 min-w-[66px]">
                            {g.label}:
                          </span>
                          {g.items.slice(0, 4).map((phrase) => {
                            const exists = currentLangKeywords.some(
                              (k) => k.toLowerCase() === phrase.toLowerCase(),
                            );
                            return (
                              <button
                                key={phrase}
                                type="button"
                                disabled={exists}
                                onClick={() => approveKeyword(phrase)}
                                className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                                  exists
                                    ? 'border-slate-200 bg-white text-slate-400'
                                    : 'border-teal-200 bg-white hover:bg-teal-50 text-teal-800 cursor-pointer'
                                }`}
                              >
                                {exists ? `✓ ${phrase}` : `+ ${phrase}`}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {currentLangKeywords.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {currentLangKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700"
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
                    ))}
                  </div>
                )}

                <div className="flex gap-2 max-w-md">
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
                    placeholder={`Add ${activeSeoLang.toUpperCase()} keyword...`}
                    className="flex-1 min-w-0 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                  <button
                    type="button"
                    onClick={handleAddKeyword}
                    className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                </div>
              </div>

              {/* Welcome & Thank-you copy */}
              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="onboarding-welcome" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Welcome Message <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    id="onboarding-welcome"
                    type="text"
                    maxLength={240}
                    value={welcomeMessage}
                    onChange={(e) => setWelcomeMessage(e.target.value)}
                    placeholder={`Thanks for visiting ${name.trim() || 'us'}!`}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
                <div>
                  <label htmlFor="onboarding-thankyou" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Thank-You Message <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    id="onboarding-thankyou"
                    type="text"
                    maxLength={240}
                    value={thankYouMessage}
                    onChange={(e) => setThankYouMessage(e.target.value)}
                    placeholder={`Thank you for supporting ${name.trim() || 'us'}!`}
                    className="w-full h-9 px-3 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                  />
                </div>
              </div>

              {/* Collapsible AI Reference & Questions Bank Preview */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowAiBankPreview((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between gap-2 text-left text-xs font-semibold text-slate-800 hover:bg-slate-100/70 cursor-pointer"
                >
                  <span>
                    Included Category Preset: {previewQuestions.length} Questions &amp; {starterReferences.length} Reference Reviews
                  </span>
                  {showAiBankPreview ? (
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                </button>
                {showAiBankPreview && (
                  <div className="px-4 pb-4 pt-1 border-t border-slate-200/70 space-y-3 text-xs">
                    <div className="space-y-1.5">
                      <p className="font-semibold text-slate-700">Tailored Guided Questions ({category}):</p>
                      <ul className="space-y-1 text-slate-600 list-disc pl-4">
                        {previewQuestions.map((q) => (
                          <li key={q.id}>{q.prompt}</li>
                        ))}
                      </ul>
                    </div>
                    {starterReferences.length > 0 && (
                      <div className="space-y-1.5">
                        <p className="font-semibold text-slate-700">
                          Sample Reference Tone Anchors (AI learns cadence without copying):
                        </p>
                        {starterReferences.slice(0, 2).map((refItem) => (
                          <p
                            key={refItem.id}
                            className="p-2.5 rounded-lg bg-white border border-slate-200 text-[11px] text-slate-600 italic"
                          >
                            &ldquo;{refItem.text}&rdquo;
                          </p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* Card 4 (Admin Only): Client Portal Access & Feature Permissions */}
            {isAdmin && (
              <section className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-6 sm:p-7 space-y-5">
                <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 font-mono text-[11px] font-bold">
                        04
                      </span>
                      <h2 className="font-display text-lg font-bold text-slate-900">
                        Customer Client Portal Access &amp; Features
                      </h2>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Assign the customer&apos;s Google account and control enabled portal capabilities.
                    </p>
                  </div>
                  <Shield className="w-5 h-5 text-teal-700 shrink-0" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <label htmlFor="onboarding-client-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Customer Gmail Address
                    </label>
                    <input
                      id="onboarding-client-email"
                      type="email"
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      placeholder="customer@gmail.com"
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    />
                  </div>
                  <div className="min-w-0">
                    <label htmlFor="onboarding-client-tier" className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Client Access Level
                    </label>
                    <select
                      id="onboarding-client-tier"
                      value={clientAccessLevel}
                      onChange={(e) =>
                        setClientAccessLevel(e.target.value as 'read_only' | 'qr_and_questions' | 'full')
                      }
                      className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
                    >
                      <option value="read_only">Read-Only (View QR &amp; Stats)</option>
                      <option value="qr_and_questions">QR &amp; Questions Editor</option>
                      <option value="full">Full Self-Service</option>
                    </select>
                  </div>
                </div>

                <label
                  className={`px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 text-xs font-medium text-slate-700 ${
                    packageTier === 'standard' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                  }`}
                >
                  <span>Allow client to switch between Ready AI Drafts &amp; Guided Questions later</span>
                  <input
                    type="checkbox"
                    disabled={packageTier === 'standard'}
                    checked={packageTier === 'standard' ? false : allowClientFlowModeSwitch}
                    onChange={(e) => setAllowClientFlowModeSwitch(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-teal-700"
                  />
                </label>

                <div className="pt-2 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-800">
                    Enabled Portal Features
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {(
                      [
                        { key: 'aiReviewDrafts', label: 'AI Review Drafts', disabled: false },
                        { key: 'formTemplates', label: 'Customer Form Templates', disabled: false },
                        { key: 'customQuestions', label: 'Custom Question Builder', disabled: false },
                        { key: 'qrStudio', label: 'QR Studio & Styling', disabled: false },
                        { key: 'brandingSettings', label: 'Branding & Profile', disabled: false },
                        { key: 'pdfPosterExport', label: 'Printable A4 PDF Posters', disabled: false },
                        { key: 'analyticsView', label: 'Client Analytics View', disabled: false },
                        { key: 'inStoreQrStands', label: 'In-Store QR Stands', disabled: false },
                        { key: 'weeklyReports', label: 'Weekly Reports', disabled: false },
                        { key: 'gbpAutoReply', label: 'GBP AI Auto Reply (Disabled)', disabled: true },
                      ] as const
                    ).map((feat) => (
                      <label
                        key={feat.key}
                        className={`px-3 py-2 rounded-xl border border-slate-200 flex items-center justify-between gap-2 text-xs font-medium ${
                          feat.disabled
                            ? 'bg-slate-50 text-slate-400 cursor-not-allowed'
                            : 'bg-white text-slate-700 cursor-pointer hover:bg-slate-50'
                        }`}
                      >
                        <span>{feat.label}</span>
                        <input
                          type="checkbox"
                          disabled={feat.disabled}
                          checked={feat.disabled ? false : Boolean(enabledFeatures[feat.key])}
                          onChange={(e) => {
                            if (feat.disabled) return;
                            setEnabledFeatures((prev) => ({
                              ...prev,
                              [feat.key]: e.target.checked,
                            }));
                          }}
                          className="w-4 h-4 rounded border-slate-300 text-teal-700"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Bottom Action Bar */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Publishes live customer QR form &amp; analytics dashboard immediately.
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {canClose && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[40px] px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-sm"
                >
                  {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>Register Business &amp; Launch AI Form</span>
                </button>
              </div>
            </div>
          </form>

          {/* Right Column: Sticky Live AI Draft & Customer Form Preview */}
          <aside className="lg:col-span-5 lg:sticky lg:top-24 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs overflow-hidden">
              {/* Preview Top Bar */}
              <div className="px-5 py-3.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
                <div className="min-w-0">
                  <span className="text-xs font-bold text-slate-900">
                    Live Customer Form &amp; AI Draft Preview
                  </span>
                  <p className="text-[11px] text-slate-500 truncate">
                    Theme: {selectedTemplateDef.name}
                  </p>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200/70">
                  {effectiveFlowMode === 'ai_drafted_instant' ? '5+ Ready AI Reviews' : 'Guided Questions'}
                </span>
              </div>

              {/* Preview Controls: Languages & Styles */}
              <div className="px-5 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-white">
                <div className="flex flex-wrap items-center gap-1">
                  {LANGUAGE_BADGES.filter((l) => allowedLanguages.includes(l.id)).map((lang) => (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => setPreviewLang(lang.id)}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                        previewLang === lang.id
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {lang.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  {(['short', 'detailed', 'professional'] as ReviewStyle[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setPreviewStyle(st)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold capitalize cursor-pointer ${
                        previewStyle === st
                          ? 'bg-teal-700 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* Simulated Phone / Card Surface */}
              <div
                className="p-5 space-y-4 transition-colors"
                style={{ backgroundColor: previewSurfaceBg }}
              >
                <div className="flex items-start gap-3">
                  <BusinessLogo
                    src={logoDataUrl}
                    name={name || 'Business'}
                    primaryColor={primaryColor}
                    sizeClass="w-11 h-11"
                  />
                  <div className="min-w-0">
                    <h3
                      className="font-display text-base font-bold truncate"
                      style={{ color: previewHeadingColor }}
                    >
                      {name.trim() || 'Your Business Name'}
                    </h3>
                    <p className="text-[11px] mt-0.5 truncate" style={{ color: previewMutedColor }}>
                      {category}
                      {locality.trim() || city.trim()
                        ? ` · ${[locality.trim(), city.trim()].filter(Boolean).join(', ')}`
                        : address.trim()
                          ? ` · ${address.trim()}`
                          : ''}
                    </p>
                  </div>
                </div>

                <p className="text-xs leading-relaxed" style={{ color: previewMutedColor }}>
                  {previewWelcomeText}
                </p>

                {effectiveFlowMode === 'ai_drafted_instant' ? (
                  <div className="space-y-2.5 pt-2 border-t border-slate-200/40">
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider" style={{ color: previewMutedColor }}>
                      <span>AI Ready Reviews ({previewLang.toUpperCase()})</span>
                      <span>Tap → Post to Google</span>
                    </div>
                    {liveReadyDraftPreviews.map((draft, idx) => (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border space-y-2 ${
                          isDarkPreviewTemplate
                            ? 'bg-white/5 border-white/10 text-slate-200'
                            : 'bg-slate-50/90 border-slate-200/80 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[10px] font-bold uppercase tracking-wider"
                            style={{ color: primaryColor }}
                          >
                            Review {idx + 1} · 5★
                          </span>
                          <span className="text-[10px] capitalize" style={{ color: previewMutedColor }}>
                            {previewStyle}
                          </span>
                        </div>
                        <p className="text-[11px] leading-relaxed line-clamp-3">
                          {draft}
                        </p>
                        <div
                          className="w-full py-1.5 rounded-lg text-white text-[11px] font-semibold flex items-center justify-center gap-1"
                          style={{ backgroundColor: primaryColor }}
                        >
                          <span>Copy &amp; Post to Google</span>
                          <ExternalLink className="w-3 h-3" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-3.5 pt-2 border-t border-slate-200/40">
                    {previewQuestions.slice(0, 2).map((q, idx) => {
                      const locQ = localizeQuestion(q, previewLang);
                      return (
                        <div key={q.id} className="space-y-1.5">
                          <p
                            className="text-xs font-semibold"
                            style={{ color: previewHeadingColor }}
                          >
                            {idx + 1}. {locQ.prompt}
                          </p>
                          {locQ.options.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {locQ.options.slice(0, 4).map((opt, optIdx) => {
                                const selected = optIdx === 0;
                                return (
                                  <span
                                    key={opt.canonicalValue}
                                    style={
                                      selected
                                        ? {
                                            backgroundColor: primaryColor,
                                            borderColor: primaryColor,
                                            color: '#FFFFFF',
                                          }
                                        : undefined
                                    }
                                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium inline-flex items-center gap-1 ${
                                      selected
                                        ? ''
                                        : isDarkPreviewTemplate
                                          ? 'border-white/15 bg-white/5 text-slate-200'
                                          : 'border-slate-200 bg-white text-slate-700'
                                    }`}
                                  >
                                    {selected && <Check className="w-3 h-3" />}
                                    <span>{opt.displayLabel}</span>
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                    <div
                      style={{ backgroundColor: primaryColor }}
                      className="w-full h-9 rounded-xl text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{previewUiStrings.generateReviewButton}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Provisioning Summary */}
            <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Ready Immediately on Save
                </h3>
                <QrCode className="w-4 h-4 text-teal-700 shrink-0" />
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-2 flex items-center justify-between gap-3">
                  <span className="text-slate-500">Customer URL</span>
                  <span className="font-mono text-slate-900 truncate max-w-[220px]">
                    {publicBaseUrl ? `${publicBaseUrl}/review/${previewSlug}` : `/review/${previewSlug}`}
                  </span>
                </div>
                <div className="py-2 flex items-center justify-between gap-3">
                  <span className="text-slate-500">AI Languages</span>
                  <span className="font-medium text-slate-900">
                    {allowedLanguages.length === 1 ? 'English' : 'EN · HI · MR · Hinglish'}
                  </span>
                </div>
                <div className="py-2 flex items-center justify-between gap-3">
                  <span className="text-slate-500">SEO Keywords</span>
                  <span className="font-medium text-slate-900 tabular-nums">
                    {currentLangKeywords.length > 0 ? `${currentLangKeywords.length} active` : 'Auto-generated'}
                  </span>
                </div>
                <div className="py-2 flex items-center justify-between gap-3">
                  <span className="text-slate-500">QR &amp; Posters</span>
                  <span className="font-medium text-slate-900">PNG &amp; A4 Printable PDF</span>
                </div>
                <div className="py-2 flex items-center justify-between gap-3">
                  <span className="text-slate-500">Google Link</span>
                  <span className="font-medium text-slate-900 truncate max-w-[180px]">
                    {googleReviewUrl.trim() ? 'Custom Link Set' : 'Google Maps Default'}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
