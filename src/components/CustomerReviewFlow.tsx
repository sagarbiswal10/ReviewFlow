import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Loader2,
  Mic,
  Pencil,
  RefreshCw,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  FeedbackQuestion,
  FeedbackSubmissionResponse,
  FormTemplateId,
  PublicProfile,
  ReviewDraftStatus,
  ReviewLanguage,
  ReviewQualityReport,
  ReviewStyle,
  StarRatingValue,
} from '../types';
import {
  createReviewDraftRecord,
  logAiUsage,
  recordReviewEvent,
  saveFeedbackSubmission,
  updateReviewDraftLifecycle,
} from '../services/businessService';
import {
  fetchApprovedExamplesForPrompt,
  saveConsentedExample,
  saveReviewEvaluation,
} from '../services/platformFeaturesService';
import { apiFetch, formatApiError } from '../utils/apiClient';
import { extractGuidedQuestions } from '../utils/dynamicComposerConfig';
import { composeGroundedFallbackReview, validateReviewQuality } from '../utils/reviewQuality';
import { selectContextualReadyDrafts } from '../../api/_lib/reviewTemplateBank';
import {
  applyHumanTouches,
  applyInstantDraftEmojis,
  hashString,
} from '../../api/_lib/reviewHumanizer';
import { BusinessCatalogService } from '../services/businessCatalogService';
import { PlaceholderResolver } from '../services/placeholderResolver';
import { ReviewTemplateService } from '../services/reviewTemplateService';
import { mergeStaffOptionsIntoQuestions } from '../utils/knowledgeProfilePure';
import { DynamicReviewComposer } from './DynamicReviewComposer';
import { VoiceReviewPage } from './VoiceReviewPage';
import { GeneratingOverlay } from './GeneratingOverlay';
import { StarRatingSelector } from './StarRatingSelector';
import { getDraftSkin } from '../utils/draftSkin';
import {
  getStarRatingOption,
  mapStarRatingToQuestionAnswer,
  personalizeQuestionsForStarRating,
  starRatingToSentimentKey,
} from '../utils/starRatingPersonalizer';
import { getResolvedSubcategoryTemplate } from '../data/businessTaxonomy';
import { sanitizeExternalUrl } from '../utils/urlAndAuth';
import {
  detectScanNavigationKind,
  formatQuotaCountdown,
  getAllowedLanguagesForTier,
  INSTANT_REFRESH_MAX_PER_SCAN,
  isLanguageAllowedForTier,
  markInstantRefreshUsed,
  resolveScanSessionAndRefreshState,
  resolveVisitorQuotaState,
  sanitizeFormTemplate,
  sanitizePackageTier,
  sanitizeReviewFlowModeForTier,
  VISITOR_QUOTA_WINDOW_MS,
} from '../utils/domainHelpers';
import {
  classifyQuestionsForTemplate,
  mapOptionsToFiveFaces,
} from '../data/formTemplates';
import {
  getLocalizedFormUiStrings,
  localizeQuestion,
  localizeWelcomeMessage,
} from '../data/localizedQuestions';
import { useAutoDismiss } from '../hooks/useAutoDismiss';
import { BusinessLogo } from './BusinessLogo';
import { SpatialTilt } from './ui/spatial-tilt';

interface CustomerReviewFlowProps {
  profile: PublicProfile;
  isPreview?: boolean;
  skipAnalytics?: boolean;
  tokenMismatch?: boolean;
  onExit?: () => void;
}

type FlowStep = 'feedback' | 'draft';

const MAX_USER_REVIEW_GENERATIONS = 5;

const LANGUAGE_OPTIONS: {
  id: ReviewLanguage;
  nativeLabel: string;
  englishLabel: string;
}[] = [
  { id: 'en', nativeLabel: 'English', englishLabel: 'English' },
  { id: 'hi', nativeLabel: 'हिंदी', englishLabel: 'Hindi' },
  { id: 'mr', nativeLabel: 'मराठी', englishLabel: 'Marathi' },
  { id: 'hinglish', nativeLabel: 'Hinglish', englishLabel: '' },
];

function getLanguageDisplayName(lang: ReviewLanguage): string {
  if (lang === 'hi') return 'हिंदी (Hindi)';
  if (lang === 'mr') return 'मराठी (Marathi)';
  if (lang === 'hinglish') return 'Hinglish';
  return 'English';
}

interface PersistedCustomerFlowState {
  step: FlowStep;
  generationCount: number;
  quotaResetAt: number;
  draftText: string;
  currentDraftId: string;
  feedbackSubmissionId: string;
  selectedLanguage: ReviewLanguage;
  selectedStarRating?: StarRatingValue | null;
  draftDeleted: boolean;
  copied: boolean;
  openedGoogle: boolean;
  variationSeed: number;
  previousDrafts: string[];
  initialGeneratedText: string;
  savedResponses: FeedbackSubmissionResponse[];
  savedAdditionalComments: string;
}

function getFlowStorageKey(businessId: string): string {
  return `reviewflow_user_flow_v1_${businessId}`;
}

function getOrCreateVisitorId(isPreview: boolean): string {
  if (typeof window === 'undefined' || isPreview) {
    return `preview_${Math.random().toString(36).slice(2, 10)}`;
  }
  const key = 'reviewflow_visitor_id_v1';
  try {
    let existing = window.localStorage.getItem(key) || '';
    if (!existing) {
      existing = `vis_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(key, existing);
    }
    return existing;
  } catch {
    return `vis_${Date.now().toString(36)}`;
  }
}

function readPersistedFlowState(businessId: string): PersistedCustomerFlowState | null {
  if (typeof window === 'undefined' || !businessId) return null;
  try {
    const raw = window.localStorage.getItem(getFlowStorageKey(businessId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedCustomerFlowState>;
    const resolvedQuota = resolveVisitorQuotaState(
      parsed.generationCount,
      parsed.quotaResetAt,
      Date.now(),
      MAX_USER_REVIEW_GENERATIONS,
      VISITOR_QUOTA_WINDOW_MS,
    );
    const lang: ReviewLanguage =
      parsed.selectedLanguage === 'hi' ||
      parsed.selectedLanguage === 'mr' ||
      parsed.selectedLanguage === 'hinglish'
        ? parsed.selectedLanguage
        : 'en';
    return {
      step: parsed.step === 'draft' ? 'draft' : 'feedback',
      generationCount: resolvedQuota.generationCount,
      quotaResetAt: resolvedQuota.quotaResetAt,
      draftText: typeof parsed.draftText === 'string' ? parsed.draftText : '',
      currentDraftId: typeof parsed.currentDraftId === 'string' ? parsed.currentDraftId : '',
      feedbackSubmissionId:
        typeof parsed.feedbackSubmissionId === 'string' ? parsed.feedbackSubmissionId : '',
      selectedLanguage: lang,
      draftDeleted: Boolean(parsed.draftDeleted),
      copied: Boolean(parsed.copied),
      openedGoogle: Boolean(parsed.openedGoogle),
      variationSeed:
        typeof parsed.variationSeed === 'number' && Number.isFinite(parsed.variationSeed)
          ? Math.max(1, Math.round(parsed.variationSeed))
          : 1,
      previousDrafts: Array.isArray(parsed.previousDrafts)
        ? parsed.previousDrafts.filter((d): d is string => typeof d === 'string').slice(-5)
        : [],
      initialGeneratedText:
        typeof parsed.initialGeneratedText === 'string' ? parsed.initialGeneratedText : '',
      savedResponses: Array.isArray(parsed.savedResponses) ? parsed.savedResponses : [],
      savedAdditionalComments:
        typeof parsed.savedAdditionalComments === 'string' ? parsed.savedAdditionalComments : '',
    };
  } catch {
    return null;
  }
}

const INITIALIZED_SCAN_PAGE_SCOPES = new Set<string>();

export function CustomerReviewFlow({
  profile,
  isPreview = false,
  skipAnalytics = false,
  tokenMismatch = false,
  onExit,
}: CustomerReviewFlowProps) {
  const hasPortalSourceParam =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('source') === 'portal';
  const hasPortalReferrer =
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    Boolean(document.referrer) &&
    (() => {
      try {
        const refUrl = new URL(document.referrer);
        return (
          refUrl.origin === window.location.origin &&
          /^\/(?:admin|portal)\b/i.test(refUrl.pathname)
        );
      } catch {
        return false;
      }
    })();
  const shouldSkipAnalytics = Boolean(
    isPreview || skipAnalytics || hasPortalSourceParam || hasPortalReferrer,
  );

  const persistedInitial = useMemo(
    () => (isPreview ? null : readPersistedFlowState(profile.businessId)),
    [isPreview, profile.businessId],
  );
  const scanSessionState = useMemo(() => {
    if (typeof window === 'undefined' || isPreview) {
      return { sessionId: 'preview-session', refreshUsedCount: 0 };
    }
    const scopeKey = `${profile.businessId || profile.slug || 'default'}`;
    const alreadyMountedInPageLoad = INITIALIZED_SCAN_PAGE_SCOPES.has(scopeKey);
    INITIALIZED_SCAN_PAGE_SCOPES.add(scopeKey);
    const navKind = alreadyMountedInPageLoad ? 'reload' : detectScanNavigationKind();
    return resolveScanSessionAndRefreshState(
      window.sessionStorage,
      window.localStorage,
      profile.businessId,
      profile.slug,
      navKind,
    );
  }, [isPreview, profile.businessId, profile.slug]);
  const visitorId = useMemo(() => getOrCreateVisitorId(isPreview), [isPreview]);

  const activeTemplate: FormTemplateId = sanitizeFormTemplate(profile.formTemplate);
  const isDarkTemplate =
    activeTemplate === 'emoji_checklist_dark' || activeTemplate === 'obsidian_cyber_3d';
  const isEmojiChecklist =
    activeTemplate === 'emoji_checklist_light' || activeTemplate === 'emoji_checklist_dark';
  const skin = getDraftSkin(activeTemplate);

  const isDemoPreviewProfile = profile.businessId === 'demo-stylish-hair-studio';
  const packageTier = sanitizePackageTier(profile.packageTier);
  const reviewFlowMode = sanitizeReviewFlowModeForTier(profile.reviewFlowMode, packageTier);
  const allowedLanguages = useMemo(
    () => getAllowedLanguagesForTier(packageTier),
    [packageTier],
  );
  const visibleLanguageOptions = useMemo(
    () => LANGUAGE_OPTIONS.filter((opt) => allowedLanguages.includes(opt.id)),
    [allowedLanguages],
  );
  const initialLang: ReviewLanguage = isLanguageAllowedForTier(
    persistedInitial?.selectedLanguage || 'en',
    packageTier,
  )
    ? persistedInitial?.selectedLanguage || 'en'
    : 'en';

  const [step, setStep] = useState<FlowStep>('feedback');
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [textInputs, setTextInputs] = useState<Record<string, string>>({});
  const [savedResponses, setSavedResponses] = useState<FeedbackSubmissionResponse[]>(
    persistedInitial?.savedResponses || [],
  );
  const [savedAdditionalComments, setSavedAdditionalComments] = useState<string>(
    persistedInitial?.savedAdditionalComments || '',
  );
  const [generationCount, setGenerationCount] = useState<number>(
    persistedInitial?.generationCount || 0,
  );
  const [quotaResetAt, setQuotaResetAt] = useState<number>(
    persistedInitial?.quotaResetAt || 0,
  );
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [selectedStarRating, setSelectedStarRating] = useState<StarRatingValue | null>(
    persistedInitial?.selectedStarRating ?? null,
  );
  const [selectedLanguage, setSelectedLanguage] = useState<ReviewLanguage>(initialLang);
  const [includeBusinessName, setIncludeBusinessName] = useState<boolean>(true);
  const [selectedStyle, setSelectedStyle] = useState<ReviewStyle>(() => {
    const rotatingStyles: ReviewStyle[] = ['detailed', 'professional', 'short'];
    try {
      if (typeof window !== 'undefined' && window.localStorage && !isPreview) {
        const key = `reviewflow_style_idx_${profile.businessId || 'default'}`;
        const prev = Number.parseInt(window.localStorage.getItem(key) || '', 10);
        const nextIdx = Number.isFinite(prev) ? (prev + 1) % rotatingStyles.length : 0;
        window.localStorage.setItem(key, String(nextIdx));
        return rotatingStyles[nextIdx];
      }
    } catch {
      // Ignore storage quota errors
    }
    return rotatingStyles[Math.floor(Math.random() * rotatingStyles.length)] || 'detailed';
  });
  const hasGeneratedOnceRef = useRef(false);
  const [showComposerOverlay, setShowComposerOverlay] = useState(false);
  const [showVoiceOverlay, setShowVoiceOverlay] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return new URLSearchParams(window.location.search).get('mode') === 'voice';
    } catch {
      return false;
    }
  });
  const [selectedInstantItems, setSelectedInstantItems] = useState<string[]>([]);
  const [customInstantItemInput, setCustomInstantItemInput] = useState<string>('');
  const [selectedInstantExperienceFilter, setSelectedInstantExperienceFilter] = useState<
    'all' | 'excellent' | 'very_good' | 'good' | 'average' | 'poor'
  >('all');
  const [editedInstantOverrides, setEditedInstantOverrides] = useState<Record<number, string>>({});
  const businessCatalog = useMemo(() => BusinessCatalogService.fromProfile(profile), [profile]);

  const hasUserInteractedInstantRef = useRef(false);
  const poolBatchCacheRef = useRef<Record<string, string[]>>({});
  const fetchedPoolKeysRef = useRef<Set<string>>(new Set());

  // Derive a distinct seed per QR scan session so every scan sees different reviews (never stuck at 1)
  const deriveScanSeed = (sessionId: string): number => {
    let hash = 0;
    for (let i = 0; i < sessionId.length; i += 1) {
      hash = (hash * 31 + sessionId.charCodeAt(i)) >>> 0;
    }
    return (hash % 55) + 1;
  };

  // Instant Ready AI Drafts Mode state (rotates uniquely per new QR scan session and on Refresh)
  const [instantSeed, setInstantSeed] = useState<number>(() => {
    if (isPreview) return 1;
    return deriveScanSeed(scanSessionState.sessionId);
  });
  const shouldFetchRemoteInstantPool =
    reviewFlowMode === 'ai_drafted_instant' &&
    !isPreview &&
    !isDemoPreviewProfile &&
    Boolean(profile.businessId);
  const [isLoadingInstantPool, setIsLoadingInstantPool] = useState<boolean>(
    shouldFetchRemoteInstantPool,
  );
  const [instantDrafts, setInstantDrafts] = useState<string[]>(() =>
    shouldFetchRemoteInstantPool
      ? []
      : applyInstantDraftEmojis(
          selectContextualReadyDrafts({
            businessName: profile.name,
            category: profile.category,
            ownerName: profile.ownerName,
            locality: profile.locality,
            city: profile.city,
            address: profile.address,
            servicesOffered: profile.servicesOffered,
            productsOffered: profile.productsOffered,
            seoKeywords:
              profile.seoKeywordsByLanguage?.[initialLang]?.length
                ? profile.seoKeywordsByLanguage[initialLang]
                : profile.seoKeywords,
            referenceReviews: profile.referenceReviews,
            language: initialLang,
            count: 5,
            seed: instantSeed,
          }),
          profile.businessId || 'default',
          instantSeed,
          profile.category,
        ),
  );
  const [editingInstantIdx, setEditingInstantIdx] = useState<number | null>(null);
  const [copiedInstantIdx, setCopiedInstantIdx] = useState<number | null>(null);
  const [isRefreshingInstantAi, setIsRefreshingInstantAi] = useState<boolean>(false);
  const [instantRefreshCount, setInstantRefreshCount] = useState<number>(() =>
    isPreview ? 0 : scanSessionState.refreshUsedCount,
  );
  const hasUsedInstantRefresh = !isPreview && instantRefreshCount >= INSTANT_REFRESH_MAX_PER_SCAN;

  useEffect(() => {
    if (!isLanguageAllowedForTier(selectedLanguage, packageTier)) {
      setSelectedLanguage('en');
    }
  }, [packageTier, selectedLanguage]);

  const effectiveInstantLanguage: ReviewLanguage = isLanguageAllowedForTier(
    selectedLanguage,
    packageTier,
  )
    ? selectedLanguage
    : 'en';

  const [draftText, setDraftText] = useState(persistedInitial?.draftText || '');
  const [currentDraftId, setCurrentDraftId] = useState(persistedInitial?.currentDraftId || '');
  const [feedbackSubmissionId, setFeedbackSubmissionId] = useState(
    persistedInitial?.feedbackSubmissionId || '',
  );
  const [draftStatus, setDraftStatus] = useState<ReviewDraftStatus>(
    persistedInitial?.draftDeleted ? 'Deleted' : persistedInitial?.copied ? 'Copied' : 'Generated',
  );
  const [isEditing, setIsEditing] = useState(false);
  const [draftDeleted, setDraftDeleted] = useState(Boolean(persistedInitial?.draftDeleted));
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  // Keeps the friendly loading page visible for a minimum time so it never just flashes.
  const [loaderHold, setLoaderHold] = useState(false);
  // Up to two review versions for the customer to choose between.
  const [draftOptions, setDraftOptions] = useState<string[]>([]);
  const [draftOptionLabels, setDraftOptionLabels] = useState<string[]>([]);
  const [activeOptionIdx, setActiveOptionIdx] = useState(0);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  useAutoDismiss(generateError, () => setGenerateError(null));
  useAutoDismiss(validationError, () => setValidationError(null));
  const [copied, setCopied] = useState(Boolean(persistedInitial?.copied));
  const [openedGoogle, setOpenedGoogle] = useState(Boolean(persistedInitial?.openedGoogle));
  const [variationSeed, setVariationSeed] = useState(
    persistedInitial?.variationSeed ||
      (isPreview ? 1 : deriveScanSeed(scanSessionState.sessionId)),
  );
  const [previousDrafts, setPreviousDrafts] = useState<string[]>(
    persistedInitial?.previousDrafts || [],
  );
  const [initialGeneratedText, setInitialGeneratedText] = useState(
    persistedInitial?.initialGeneratedText || '',
  );
  const [lastQualityReport, setLastQualityReport] = useState<ReviewQualityReport | null>(null);
  const [consentOptIn, setConsentOptIn] = useState(false);
  const [consentSaved, setConsentSaved] = useState(false);

  const scanLoggedRef = useRef(false);
  const formStartedLoggedRef = useRef(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const editPersistTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const consentedDraftIdsRef = useRef<Set<string>>(new Set());
  const fewShotCacheRef = useRef<Record<string, Array<{ responsesSummary: string; finalReview: string }>>>({});
  const queuedAlternatesRef = useRef<Record<string, string[]>>({});
  const generatedDraftByLangRef = useRef<
    Partial<
      Record<
        ReviewLanguage,
        {
          draftText: string;
          draftOptions: string[];
          draftOptionLabels: string[];
          activeOptionIdx: number;
          initialGeneratedText: string;
          currentDraftId: string;
          draftStatus: ReviewDraftStatus;
          includeBusinessName: boolean;
          qualityReport: ReviewQualityReport | null;
        }
      >
    >
  >({});

  useEffect(() => {
    if (isPreview) return;
    const cacheKey = `${selectedLanguage}:${profile.category}`;
    if (fewShotCacheRef.current[cacheKey]) return;
    let active = true;
    fetchApprovedExamplesForPrompt(selectedLanguage, profile.category)
      .then((examples) => {
        if (active) {
          fewShotCacheRef.current[cacheKey] = examples;
        }
      })
      .catch(() => {
        // Non-blocking prefetch
      });
    return () => {
      active = false;
    };
  }, [isPreview, selectedLanguage, profile.category]);

  const remainingGenerations = Math.max(0, MAX_USER_REVIEW_GENERATIONS - generationCount);
  const hasReachedGenerationLimit = generationCount >= MAX_USER_REVIEW_GENERATIONS;
  const countdownText =
    quotaResetAt > nowMs ? formatQuotaCountdown(quotaResetAt, nowMs) : '0:00';

  const primaryColor = profile.branding?.primaryColor || '#0F766E';
  const secondaryColor = profile.branding?.secondaryColor || '#0F172A';
  const questionTextColor = profile.branding?.questionColor || undefined;
  const formBackgroundColor = profile.branding?.backgroundColor || undefined;
  const questionTextStyle = questionTextColor ? { color: questionTextColor } : undefined;
  const formUi = useMemo(
    () => getLocalizedFormUiStrings(selectedLanguage),
    [selectedLanguage],
  );
  const getLocQ = (question: FeedbackQuestion) => localizeQuestion(question, selectedLanguage);
  const templateAccentColor = isEmojiChecklist
    ? primaryColor === '#0F766E' && isPreview === false
      ? primaryColor
      : primaryColor || '#2563EB'
    : primaryColor;

  const activeQuestions = useMemo(() => {
    const guidedOnly = extractGuidedQuestions(profile.questions);
    const staffExplicitlyDisabled = guidedOnly.some(
      (q) => q.id === 'q-staff-assisted' && q.enabled === false,
    );
    const synced =
      !staffExplicitlyDisabled &&
      Array.isArray(profile.publicStaffOptions) &&
      profile.publicStaffOptions.length > 0
        ? mergeStaffOptionsIntoQuestions(guidedOnly, profile.publicStaffOptions, {
            autoIncludeStaff: true,
          })
        : guidedOnly;
    return synced.filter((q) => q.enabled !== false);
  }, [profile.questions, profile.publicStaffOptions]);

  const personalizedQuestions = useMemo(
    () => personalizeQuestionsForStarRating(activeQuestions, selectedStarRating, selectedLanguage),
    [activeQuestions, selectedStarRating, selectedLanguage],
  );

  const canShowFeedbackQuestions = isPreview || selectedStarRating !== null;

  const classifiedQuestions = useMemo(
    () => classifyQuestionsForTemplate(personalizedQuestions),
    [personalizedQuestions],
  );

  // Live 1-second timer to auto-refresh the 5-generation quota after 5 minutes
  useEffect(() => {
    if (isPreview || !quotaResetAt || generationCount === 0) return;

    const tick = () => {
      const current = Date.now();
      setNowMs(current);
      if (current >= quotaResetAt) {
        setGenerationCount(0);
        setQuotaResetAt(0);
        setGenerateError(null);
      }
    };

    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [isPreview, quotaResetAt, generationCount]);

  const standContext = useMemo(() => {
    if (typeof window === 'undefined' || isPreview) {
      return { standId: '', standCode: '', standName: '', sessionId: 'preview-session' };
    }
    const params = new URLSearchParams(window.location.search);
    const standCode = (params.get('stand') || '').trim().slice(0, 64);
    const standId = (params.get('sid') || '').trim().slice(0, 128);
    const standName = (params.get('sname') || '').trim().slice(0, 120);
    return { standId, standCode, standName, sessionId: scanSessionState.sessionId };
  }, [isPreview, scanSessionState.sessionId]);

  const isStandPaused = Boolean(
    !isPreview &&
      standContext.standId &&
      Array.isArray(profile.pausedStandIds) &&
      profile.pausedStandIds.includes(standContext.standId),
  );

  useEffect(() => {
    if (!shouldSkipAnalytics && !scanLoggedRef.current && profile.qrConfig?.isActive && !isStandPaused) {
      scanLoggedRef.current = true;
      recordReviewEvent(profile, 'scan', {
        standId: standContext.standId,
        standCode: standContext.standCode,
        standName: standContext.standName,
        sessionId: standContext.sessionId,
      });
    }
  }, [shouldSkipAnalytics, profile, standContext, isStandPaused]);

  useEffect(() => {
    if (reviewFlowMode !== 'ai_drafted_instant') return;

    const seoForLang =
      profile.seoKeywordsByLanguage?.[effectiveInstantLanguage]?.length
        ? profile.seoKeywordsByLanguage[effectiveInstantLanguage]
        : profile.seoKeywords;

    const buildLocalBatch = () =>
      applyInstantDraftEmojis(
        selectContextualReadyDrafts({
          businessName: profile.name,
          category: profile.category,
          ownerName: profile.ownerName,
          locality: profile.locality,
          city: profile.city,
          address: profile.address,
          servicesOffered: profile.servicesOffered,
          productsOffered: profile.productsOffered,
          seoKeywords: seoForLang,
          referenceReviews: profile.referenceReviews,
          language: effectiveInstantLanguage,
          count: 5,
          seed: instantSeed,
        }),
        profile.businessId || 'default',
        instantSeed,
        profile.category,
      );

    if (isPreview || isDemoPreviewProfile || !profile.businessId || isStandPaused) {
      setInstantDrafts(buildLocalBatch());
      setEditingInstantIdx(null);
      setCopiedInstantIdx(null);
      setIsLoadingInstantPool(false);
      return;
    }

    const poolKey = `${profile.businessId}:${scanSessionState.sessionId}:${effectiveInstantLanguage}`;
    const cached = poolBatchCacheRef.current[poolKey];
    if (cached && cached.length === 5) {
      setInstantDrafts(cached);
      setEditingInstantIdx(null);
      setCopiedInstantIdx(null);
      setIsLoadingInstantPool(false);
      return;
    }

    if (fetchedPoolKeysRef.current.has(poolKey)) {
      return;
    }
    fetchedPoolKeysRef.current.add(poolKey);

    setIsLoadingInstantPool(true);
    setEditingInstantIdx(null);
    setCopiedInstantIdx(null);

    const resolvedPoolTpl = getResolvedSubcategoryTemplate(profile.subcategoryId, profile.category);
    let active = true;
    void apiFetch('/api/generate-review', {
      method: 'POST',
      body: JSON.stringify({
        businessId: profile.businessId,
        standId: standContext.standId,
        visitorId,
        sessionId: scanSessionState.sessionId,
        businessName: profile.name,
        ownerName: profile.ownerName,
        category: profile.category,
        subcategoryId: profile.subcategoryId || resolvedPoolTpl.subcategoryId,
        subcategoryName: profile.subcategoryName || resolvedPoolTpl.subcategoryName,
        businessDescription: profile.businessDescription,
        customAttributes: profile.customAttributes,
        aiInstructions: resolvedPoolTpl.aiInstructions,
        address: profile.address,
        locality: profile.locality,
        city: profile.city,
        servicesOffered: profile.servicesOffered,
        productsOffered: profile.productsOffered,
        businessHighlights: profile.businessHighlights,
        packageTier,
        mode: 'instant_pool_fetch',
        count: 5,
        seoKeywords: (seoForLang || []).slice(0, 15),
        referenceReviews: (profile.referenceReviews || []).slice(0, 25),
        responses: [],
        style: selectedStyle,
        language: effectiveInstantLanguage,
        variationSeed: instantSeed,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { drafts?: unknown } | null) => {
        if (!active) return;
        const cleanBatch =
          data && Array.isArray(data.drafts)
            ? data.drafts
                .filter((item): item is string => typeof item === 'string' && item.trim().length > 10)
                .map((item) => item.trim())
                .slice(0, 5)
            : [];
        const finalBatch = cleanBatch.length === 5 ? cleanBatch : buildLocalBatch();
        poolBatchCacheRef.current[poolKey] = finalBatch;
        setInstantDrafts(finalBatch);
      })
      .catch(() => {
        if (!active) return;
        const fallbackBatch = buildLocalBatch();
        poolBatchCacheRef.current[poolKey] = fallbackBatch;
        setInstantDrafts(fallbackBatch);
      })
      .finally(() => {
        if (active) {
          setIsLoadingInstantPool(false);
        }
      });

    return () => {
      active = false;
    };
    // Intentionally scoped to scan session, business, and language so drafts remain 100% static once loaded
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    reviewFlowMode,
    effectiveInstantLanguage,
    isPreview,
    isDemoPreviewProfile,
    isStandPaused,
    profile.businessId,
    scanSessionState.sessionId,
  ]);

  useEffect(() => {
    if (isPreview || typeof window === 'undefined') return;
    try {
      const payload: PersistedCustomerFlowState = {
        step,
        generationCount,
        quotaResetAt,
        draftText,
        currentDraftId,
        feedbackSubmissionId,
        selectedLanguage,
        selectedStarRating,
        draftDeleted,
        copied,
        openedGoogle,
        variationSeed,
        previousDrafts,
        initialGeneratedText,
        savedResponses,
        savedAdditionalComments,
      };
      window.localStorage.setItem(getFlowStorageKey(profile.businessId), JSON.stringify(payload));
    } catch {
      // Ignore storage quota errors
    }
  }, [
    copied,
    currentDraftId,
    draftDeleted,
    draftText,
    feedbackSubmissionId,
    generationCount,
    initialGeneratedText,
    isPreview,
    openedGoogle,
    previousDrafts,
    profile.businessId,
    quotaResetAt,
    savedAdditionalComments,
    savedResponses,
    selectedLanguage,
    selectedStarRating,
    step,
    variationSeed,
  ]);

  useEffect(() => {
    if (isPreview || typeof window === 'undefined') return;
    const handleStorageSync = (e: StorageEvent) => {
      if (e.key !== getFlowStorageKey(profile.businessId) || !e.newValue) return;
      const updated = readPersistedFlowState(profile.businessId);
      if (!updated) return;
      setGenerationCount(updated.generationCount);
      setQuotaResetAt(updated.quotaResetAt);
    };
    window.addEventListener('storage', handleStorageSync);
    return () => window.removeEventListener('storage', handleStorageSync);
  }, [isPreview, profile.businessId]);

  useEffect(() => {
    if (!isEditing) return;
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  }, [isEditing, draftText, activeOptionIdx, selectedLanguage]);

  useEffect(() => {
    return () => {
      if (editPersistTimeoutRef.current) {
        clearTimeout(editPersistTimeoutRef.current);
      }
    };
  }, []);

  const markFormStarted = () => {
    if (shouldSkipAnalytics || formStartedLoggedRef.current || !profile.qrConfig?.isActive) return;
    formStartedLoggedRef.current = true;
    recordReviewEvent(profile, 'form_start', {
      standId: standContext.standId,
      standCode: standContext.standCode,
      standName: standContext.standName,
      sessionId: standContext.sessionId,
    });
  };

  const handleSelectStarRating = (stars: StarRatingValue) => {
    markFormStarted();
    setValidationError(null);
    setSelectedStarRating(stars);
    // Keep any legacy rating/overall question synced cleanly for analytics
    const ratingQ = activeQuestions.find(
      (q) =>
        q.type === 'rating' ||
        q.id === 'q-experience',
    );
    if (ratingQ && Array.isArray(ratingQ.options) && ratingQ.options.length > 0) {
      const mapped = mapStarRatingToQuestionAnswer(stars, ratingQ.options);
      setAnswers((prev) => ({ ...prev, [ratingQ.id]: [mapped] }));
    }
  };

  const sentimentValue = useMemo(() => {
    if (selectedStarRating !== null) {
      return starRatingToSentimentKey(selectedStarRating);
    }
    const expQuestion = activeQuestions.find(
      (q) =>
        q.id === 'q-experience' ||
        q.prompt.toLowerCase().includes('experience') ||
        q.prompt.toLowerCase().includes('stay') ||
        q.prompt.toLowerCase().includes('care') ||
        q.prompt.toLowerCase().includes('session'),
    );
    if (!expQuestion) return '';
    return answers[expQuestion.id]?.[0] ?? '';
  }, [answers, activeQuestions, selectedStarRating]);

  const selectedHighlights = useMemo(() => {
    const list: string[] = [];
    for (const q of activeQuestions) {
      if (q.type !== 'text' && answers[q.id]?.length) {
        list.push(...answers[q.id]);
      }
    }
    return list.slice(0, 15);
  }, [answers, activeQuestions]);

  const analyticsHighlights = useMemo(() => {
    const out: string[] = [];
    if (selectedStarRating !== null) {
      out.push(`Rating: ${selectedStarRating}★`);
    }
    const staffQ = activeQuestions.find(
      (q) =>
        q.id === 'q-staff-assisted' ||
        (q.type === 'single' && /\b(?:who helped|who assisted|staff member|team member)\b/i.test(q.prompt)),
    );
    const staffPick = staffQ ? answers[staffQ.id]?.[0]?.trim() : '';
    if (staffPick && !/whole team|not sure|पूरी टीम|संपूर्ण टीम|poori team/i.test(staffPick)) {
      const cleanStaff = staffPick.split(/\s+(?:—|·|-)\s+/)[0].trim();
      if (cleanStaff) out.push(`Staff: ${cleanStaff}`);
    }
    for (const h of selectedHighlights) {
      if (!out.includes(h)) out.push(h);
    }
    return out.slice(0, 15);
  }, [activeQuestions, answers, selectedHighlights, selectedStarRating]);

  const buildStructuredPayload = (): {
    responses: FeedbackSubmissionResponse[];
    additionalComments: string;
  } => {
    const structuredResponses = personalizedQuestions
      .filter((q) => q.type !== 'text')
      .map((q) => ({
        question: q.prompt,
        answers: answers[q.id] ?? [],
      }))
      .filter((item) => item.answers.length > 0);

    if (selectedStarRating !== null) {
      structuredResponses.unshift({
        question: 'Selected Star Rating',
        answers: [getStarRatingOption(selectedStarRating).canonicalValue],
      });
    }

    const additionalComments = personalizedQuestions
      .filter((q) => q.type === 'text')
      .map((q) => (textInputs[q.id] ?? '').trim())
      .filter(Boolean)
      .join(' ');

    if (
      structuredResponses.length === 0 &&
      !additionalComments &&
      (savedResponses.length > 0 || savedAdditionalComments)
    ) {
      return { responses: savedResponses, additionalComments: savedAdditionalComments };
    }
    return { responses: structuredResponses, additionalComments };
  };

  const toggleOption = (questionId: string, option: string, mode: 'single' | 'multiple') => {
    markFormStarted();
    setValidationError(null);
    setAnswers((prev) => {
      const existing = prev[questionId] ?? [];
      if (mode === 'single') {
        return { ...prev, [questionId]: existing.includes(option) ? [] : [option] };
      }
      const next = existing.includes(option)
        ? existing.filter((item) => item !== option)
        : [...existing, option];
      return { ...prev, [questionId]: next };
    });
  };

  const ensureFeedbackSubmission = async (): Promise<string> => {
    if (feedbackSubmissionId) return feedbackSubmissionId;
    const { responses, additionalComments } = buildStructuredPayload();
    if (shouldSkipAnalytics) {
      const previewSubId = `preview_fb_${Date.now()}`;
      setFeedbackSubmissionId(previewSubId);
      return previewSubId;
    }
    try {
      const createdSubId = await saveFeedbackSubmission({
        profile,
        responses,
        additionalComments,
        sentiment: sentimentValue,
        selectedHighlights,
        standId: standContext.standId,
        standCode: standContext.standCode,
        standName: standContext.standName,
        sessionId: standContext.sessionId,
      });
      setFeedbackSubmissionId(createdSubId);
      return createdSubId;
    } catch {
      const localSubId = `local_fb_${Date.now()}`;
      setFeedbackSubmissionId(localSubId);
      return localSubId;
    }
  };

  const applyGenerationQuotaUpdate = (serverResetAt?: number, serverRemaining?: number) => {
    const now = Date.now();
    if (typeof serverResetAt === 'number' && Number.isFinite(serverResetAt) && serverResetAt > now) {
      setQuotaResetAt(serverResetAt);
    } else if (!quotaResetAt || quotaResetAt <= now) {
      setQuotaResetAt(now + VISITOR_QUOTA_WINDOW_MS);
    }
    if (typeof serverRemaining === 'number' && Number.isFinite(serverRemaining)) {
      const nextUsed = Math.max(
        0,
        Math.min(MAX_USER_REVIEW_GENERATIONS, MAX_USER_REVIEW_GENERATIONS - Math.floor(serverRemaining)),
      );
      setGenerationCount(nextUsed);
    } else {
      setGenerationCount((prev) => Math.min(MAX_USER_REVIEW_GENERATIONS, prev + 1));
    }
  };

  const STYLE_ROTATION: ReviewStyle[] = ['short', 'detailed', 'professional'];
  const getNextReviewStyle = (current: ReviewStyle, offset = 1): ReviewStyle => {
    const idx = STYLE_ROTATION.indexOf(current);
    const base = idx >= 0 ? idx : 0;
    return STYLE_ROTATION[(base + offset) % STYLE_ROTATION.length];
  };

  const requestAiDraft = async (
    languageToUse: ReviewLanguage,
    seed: number,
    submissionIdOrPromise?: string | Promise<string>,
    styleOverride?: ReviewStyle,
  ) => {
    const activeStyle = styleOverride || selectedStyle;
    const currentNow = Date.now();
    const isWindowActive = !quotaResetAt || currentNow < quotaResetAt;
    if (generationCount >= MAX_USER_REVIEW_GENERATIONS && isWindowActive) {
      const countdown = quotaResetAt > currentNow ? formatQuotaCountdown(quotaResetAt, currentNow) : '5:00';
      setGenerateError(
        `You have reached the limit of ${MAX_USER_REVIEW_GENERATIONS} review generations. Your limit will refresh automatically in ${countdown}.`,
      );
      return;
    }

    if (quotaResetAt > 0 && currentNow >= quotaResetAt) {
      setGenerationCount(0);
      setQuotaResetAt(0);
    }

    setIsGenerating(true);
    setGenerateError(null);
    setCopied(false);
    setOpenedGoogle(false);
    setIsEditing(false);

    try {
      const { responses, additionalComments } = buildStructuredPayload();
      setSavedResponses(responses);
      setSavedAdditionalComments(additionalComments);
      const submissionPromise: Promise<string> = submissionIdOrPromise
        ? Promise.resolve(submissionIdOrPromise)
        : ensureFeedbackSubmission().catch(() => `local_fb_${Date.now()}`);

      const langSeoKeywordsForFallback =
        (Array.isArray(profile.seoKeywordsByLanguage?.[languageToUse]) &&
        profile.seoKeywordsByLanguage?.[languageToUse]!.length > 0
          ? profile.seoKeywordsByLanguage?.[languageToUse]
          : profile.seoKeywords) || [];
      const selectedOptionCountForFallback = responses.reduce(
        (sum, r) => sum + (Array.isArray(r.answers) ? r.answers.length : 0),
        0,
      );

      const buildLocalFallback = () =>
        composeGroundedFallbackReview({
          businessName: profile.name,
          category: profile.category,
          subcategoryName: profile.subcategoryName,
          businessDescription: profile.businessDescription,
          responses,
          additionalComments,
          style: activeStyle,
          language: languageToUse,
          variationSeed: seed,
          servicesOffered: profile.servicesOffered,
          productsOffered: profile.productsOffered,
          seoKeywords: langSeoKeywordsForFallback,
          selectedOptionCount: selectedOptionCountForFallback,
        });

      // Local (offline) pair: main + an alternate in a different style, both with human touches.
      const buildLocalFallbackPair = () => {
        const main = buildLocalFallback();
        const altStyle = getNextReviewStyle(activeStyle, 1);
        const alt = composeGroundedFallbackReview({
          businessName: profile.name,
          category: profile.category,
          subcategoryName: profile.subcategoryName,
          businessDescription: profile.businessDescription,
          responses,
          additionalComments,
          style: altStyle,
          language: languageToUse,
          variationSeed: seed + 1,
          servicesOffered: profile.servicesOffered,
          productsOffered: profile.productsOffered,
          seoKeywords: langSeoKeywordsForFallback,
          selectedOptionCount: selectedOptionCountForFallback,
        });
        const tSeed = hashString(`${profile.businessId}:${seed}:${languageToUse}`);
        return {
          composed: main,
          mainText: applyHumanTouches(main.reviewText, {
            seed: tSeed,
            sentiment: main.sentiment,
            category: profile.category,
            disableEmoji: activeStyle === 'professional',
            disableCommaQuirk: activeStyle === 'professional',
          }),
          altText: applyHumanTouches(alt.reviewText, {
            seed: hashString(`${tSeed}:alt`),
            sentiment: alt.sentiment,
            category: profile.category,
            disableEmoji: altStyle === 'professional',
            disableCommaQuirk: altStyle === 'professional',
          }),
        };
      };

      const persistDraftSafely = async (
        textToSave: string,
        computedQuality: ReviewQualityReport,
        telemetry?: {
          provider?: string;
          modelId?: string;
          inputTokens?: number;
          outputTokens?: number;
          totalTokens?: number;
          estimatedCostUsd?: number;
        },
      ) => {
        if (shouldSkipAnalytics) {
          setCurrentDraftId(`preview_dr_${Date.now()}`);
          return;
        }
        try {
          const activeSubmissionId = await submissionPromise;
          const canPersistRemoteSub = Boolean(activeSubmissionId) && !activeSubmissionId.startsWith('local_fb_');
          let newDraftId = `local_dr_${Date.now()}`;
          if (canPersistRemoteSub) {
            newDraftId = await createReviewDraftRecord({
              profile,
              feedbackSubmissionId: activeSubmissionId,
              reviewText: textToSave,
              language: languageToUse,
              reviewStyle: activeStyle,
              variationSeed: seed,
              sessionId: standContext.sessionId,
            });
          }
          setCurrentDraftId(newDraftId);
          const existingCached = generatedDraftByLangRef.current[languageToUse];
          if (existingCached) {
            generatedDraftByLangRef.current[languageToUse] = {
              ...existingCached,
              currentDraftId: newDraftId,
            };
          }

          recordReviewEvent(profile, 'generate', {
            reviewStyle: activeStyle,
            sentiment: sentimentValue,
            language: languageToUse,
            selectedHighlights: analyticsHighlights,
            standId: standContext.standId,
            standCode: standContext.standCode,
            standName: standContext.standName,
            sessionId: standContext.sessionId,
          });

          const responsesSummary = responses
            .map((r) => `${r.question}: ${r.answers.join(', ')}`)
            .join(' | ');

          saveReviewEvaluation({
            businessId: profile.businessId,
            businessName: profile.name,
            ownerId: profile.ownerId,
            clientUid: profile.clientUid,
            slug: profile.slug,
            category: profile.category,
            language: languageToUse,
            reviewStyle: activeStyle,
            draftId: newDraftId,
            source: 'live_customer',
            modelId: telemetry?.modelId || 'grounded-composer-v1',
            qualityReport: computedQuality,
            responsesSummary,
            generatedReview: textToSave,
          });

          if (telemetry) {
            logAiUsage({
              businessId: profile.businessId,
              ownerId: profile.ownerId,
              provider: telemetry.provider || 'gemini',
              operationType: 'review_draft',
              modelName: telemetry.modelId || 'gemini-3.1-flash-lite',
              inputTokens: telemetry.inputTokens || 0,
              outputTokens: telemetry.outputTokens || 0,
              totalTokens: telemetry.totalTokens || 0,
              estimatedCostUsd: telemetry.estimatedCostUsd || 0,
              status: 'success',
            });
          }
        } catch {
          // Non-fatal: keep generated review usable even if remote analytics/draft persistence fails
          setCurrentDraftId(`local_dr_${Date.now()}`);
        }
      };

      const langSeoKeywords =
        (Array.isArray(profile.seoKeywordsByLanguage?.[languageToUse]) &&
        profile.seoKeywordsByLanguage?.[languageToUse]!.length > 0
          ? profile.seoKeywordsByLanguage?.[languageToUse]
          : profile.seoKeywords) || [];
      const isolatedRefTexts = (profile.referenceReviews || [])
        .map((item) => item.text)
        .filter(Boolean)
        .slice(0, 20);

      const applyFinalDraft = async (
        generatedText: string,
        qualityReportOverride?: ReviewQualityReport,
        quotaResetOverride?: number,
        quotaRemainingOverride?: number,
        telemetry?: {
          provider?: string;
          modelId?: string;
          inputTokens?: number;
          outputTokens?: number;
          totalTokens?: number;
          estimatedCostUsd?: number;
        },
        altText?: string,
        optionLabels?: string[],
      ) => {
        const computedQuality =
          qualityReportOverride ||
          validateReviewQuality({
            reviewText: generatedText,
            language: languageToUse,
            businessName: profile.name,
            ownerName: profile.ownerName,
            category: profile.category,
            servicesOffered: profile.servicesOffered,
            productsOffered: profile.productsOffered,
            seoKeywords: langSeoKeywords,
            responses,
            additionalComments,
            previousDrafts: previousDrafts.slice(-4),
            referenceReviews: isolatedRefTexts,
          });

        const cleanAlt = (altText || '').trim();
        const nextOpts =
          cleanAlt && cleanAlt.toLowerCase() !== generatedText.trim().toLowerCase()
            ? [generatedText, cleanAlt]
            : [generatedText];
        const nextLabels =
          Array.isArray(optionLabels) && optionLabels.length === nextOpts.length ? optionLabels : [];
        setDraftOptions(nextOpts);
        setDraftOptionLabels(nextLabels);
        setActiveOptionIdx(0);
        const bizTrim = profile.name.trim().toLowerCase();
        const nextIncludeBiz = Boolean(bizTrim) && generatedText.toLowerCase().includes(bizTrim);
        setIncludeBusinessName(nextIncludeBiz);
        setDraftText(generatedText);
        setInitialGeneratedText(generatedText);
        setLastQualityReport(computedQuality);
        setConsentSaved(false);
        setPreviousDrafts((prev) => [...prev, generatedText].slice(-5));
        applyGenerationQuotaUpdate(quotaResetOverride, quotaRemainingOverride);
        setDraftStatus('Generated');
        setDraftDeleted(false);
        setStep('draft');
        generatedDraftByLangRef.current[languageToUse] = {
          draftText: generatedText,
          draftOptions: nextOpts,
          draftOptionLabels: nextLabels,
          activeOptionIdx: 0,
          initialGeneratedText: generatedText,
          currentDraftId: currentDraftId || `local_dr_${Date.now()}`,
          draftStatus: 'Generated',
          includeBusinessName: nextIncludeBiz,
          qualityReport: computedQuality,
        };
        void persistDraftSafely(generatedText, computedQuality, telemetry);
      };

      if ((profile.enabledFeatures && !profile.enabledFeatures.aiReviewDrafts) || isDemoPreviewProfile) {
        const pair = buildLocalFallbackPair();
        await applyFinalDraft(
          pair.mainText,
          undefined,
          undefined,
          undefined,
          {
            provider: 'grounded-fallback',
            modelId: 'grounded-composer-v1',
            inputTokens: 0,
            outputTokens: 0,
            totalTokens: 0,
            estimatedCostUsd: 0,
          },
          pair.altText,
        );
        return;
      }

      const cacheKey = `${languageToUse}:${profile.category}`;
      const fewShotExamples = fewShotCacheRef.current[cacheKey] || [];
      if (!isPreview && !fewShotCacheRef.current[cacheKey]) {
        void fetchApprovedExamplesForPrompt(languageToUse, profile.category)
          .then((items) => {
            fewShotCacheRef.current[cacheKey] = items;
          })
          .catch(() => undefined);
      }

      const resolvedTpl = getResolvedSubcategoryTemplate(profile.subcategoryId, profile.category);
      const res = await apiFetch('/api/generate-review', {
        method: 'POST',
        body: JSON.stringify({
          businessId: profile.businessId,
          standId: standContext.standId,
          visitorId,
          businessName: profile.name,
          ownerName: profile.ownerName,
          category: profile.category,
          subcategoryId: profile.subcategoryId || resolvedTpl.subcategoryId,
          subcategoryName: profile.subcategoryName || resolvedTpl.subcategoryName,
          customBusinessType: profile.customBusinessType,
          secondaryActivities: profile.secondaryActivities,
          businessDescription: profile.businessDescription,
          customAttributes: profile.customAttributes,
          aiInstructions: resolvedTpl.aiInstructions,
          locality: profile.locality,
          city: profile.city,
          address: profile.address,
          servicesOffered: profile.servicesOffered,
          productsOffered: profile.productsOffered,
          specialtiesSummary: profile.specialtiesSummary,
          amenitiesSummary: profile.amenitiesSummary,
          publicStaffOptions: profile.publicStaffOptions,
          businessHighlights: profile.businessHighlights,
          packageTier,
          includeBusinessName,
          seoKeywords: langSeoKeywords.slice(0, 15),
          referenceReviews: (profile.referenceReviews || []).slice(0, 20),
          responses,
          additionalComments,
          style: activeStyle,
          language: languageToUse,
          variationSeed: seed,
          selectedStarRating: selectedStarRating ?? undefined,
          previousDrafts: previousDrafts.slice(-4),
          fewShotExamples,
          rotateStyle: true,
        }),
      });

      const rawBody = await res.text();
      let data: {
        review?: string;
        alternates?: string[];
        draftOptions?: Array<{ text: string; style?: string; length?: string }>;
        language?: ReviewLanguage;
        qualityReport?: ReviewQualityReport;
        quotaRemaining?: number;
        quotaResetAt?: number;
        aiTelemetry?: {
          provider?: string;
          modelId?: string;
          inputTokens?: number;
          outputTokens?: number;
          totalTokens?: number;
          estimatedCostUsd?: number;
        };
        error?: string;
      } = {};
      try {
        data = rawBody ? (JSON.parse(rawBody) as typeof data) : {};
      } catch {
        data = {};
      }

      if (res.status === 429) {
        setGenerationCount(MAX_USER_REVIEW_GENERATIONS);
        setQuotaResetAt(
          typeof data.quotaResetAt === 'number' && data.quotaResetAt > Date.now()
            ? data.quotaResetAt
            : Date.now() + VISITOR_QUOTA_WINDOW_MS,
        );
        throw new Error(
          data.error ||
            `You have reached the limit of ${MAX_USER_REVIEW_GENERATIONS} review generations. Your limit will refresh in 5 minutes.`,
        );
      }

      if (!res.ok || !data.review) {
        const pair = buildLocalFallbackPair();
        await applyFinalDraft(
          pair.mainText,
          undefined,
          data.quotaResetAt,
          data.quotaRemaining,
          {
            provider: 'grounded-fallback',
            modelId: 'grounded-composer-v1',
            inputTokens: 0,
            outputTokens: 0,
            totalTokens: 0,
            estimatedCostUsd: 0,
          },
          pair.altText,
        );
        return;
      }

      const serverAlternates = Array.isArray(data.alternates)
        ? data.alternates
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            .map((item) => item.trim())
        : [];
      // First alternate is shown right away as "Option 2"; any extras stay queued for Regenerate.
      queuedAlternatesRef.current[languageToUse] = serverAlternates.slice(1);
      const localAltForApi = serverAlternates[0] ? '' : buildLocalFallbackPair().altText;

      const serverLabels = Array.isArray(data.draftOptions)
        ? data.draftOptions
            .map((d) => (d && typeof d.style === 'string' ? d.style : ''))
            .filter(Boolean)
        : [];
      await applyFinalDraft(
        data.review.trim(),
        data.qualityReport,
        data.quotaResetAt,
        data.quotaRemaining,
        data.aiTelemetry,
        serverAlternates[0] || localAltForApi,
        serverLabels,
      );
    } catch (err) {
      const msg = formatApiError(err, 'Unable to generate review draft.');
      if (msg.toLowerCase().includes('limit of')) {
        setGenerateError(msg);
      } else {
        const { responses, additionalComments } = buildStructuredPayload();
        const networkFallbackSeo =
          (Array.isArray(profile.seoKeywordsByLanguage?.[languageToUse]) &&
          profile.seoKeywordsByLanguage?.[languageToUse]!.length > 0
            ? profile.seoKeywordsByLanguage?.[languageToUse]
            : profile.seoKeywords) || [];
        const networkSelectedCount = responses.reduce(
          (sum, r) => sum + (Array.isArray(r.answers) ? r.answers.length : 0),
          0,
        );
        const composed = composeGroundedFallbackReview({
          businessName: profile.name,
          category: profile.category,
          subcategoryName: profile.subcategoryName,
          businessDescription: profile.businessDescription,
          responses,
          additionalComments,
          style: activeStyle,
          language: languageToUse,
          variationSeed: seed,
          servicesOffered: profile.servicesOffered,
          productsOffered: profile.productsOffered,
          seoKeywords: networkFallbackSeo,
          selectedOptionCount: networkSelectedCount,
        });
        const isolatedRefTexts = (profile.referenceReviews || [])
          .map((item) => item.text)
          .filter(Boolean)
          .slice(0, 20);
        const fallbackQuality = validateReviewQuality({
          reviewText: composed.reviewText,
          language: languageToUse,
          businessName: profile.name,
          ownerName: profile.ownerName,
          category: profile.category,
          servicesOffered: profile.servicesOffered,
          productsOffered: profile.productsOffered,
          seoKeywords: networkFallbackSeo,
          responses,
          additionalComments,
          previousDrafts: previousDrafts.slice(-4),
          referenceReviews: isolatedRefTexts,
        });
        const netSeed = hashString(`${profile.businessId}:${seed}:${languageToUse}:net`);
        const netAltStyle = getNextReviewStyle(activeStyle, 1);
        const networkMain = applyHumanTouches(composed.reviewText, {
          seed: netSeed,
          sentiment: composed.sentiment,
          category: profile.category,
          disableEmoji: activeStyle === 'professional',
          disableCommaQuirk: activeStyle === 'professional',
        });
        const networkAltComposed = composeGroundedFallbackReview({
          businessName: profile.name,
          category: profile.category,
          subcategoryName: profile.subcategoryName,
          businessDescription: profile.businessDescription,
          responses,
          additionalComments,
          style: netAltStyle,
          language: languageToUse,
          variationSeed: seed + 1,
          servicesOffered: profile.servicesOffered,
          productsOffered: profile.productsOffered,
          seoKeywords: networkFallbackSeo,
          selectedOptionCount: networkSelectedCount,
        });
        const networkAlt = applyHumanTouches(networkAltComposed.reviewText, {
          seed: hashString(`${netSeed}:alt`),
          sentiment: networkAltComposed.sentiment,
          category: profile.category,
          disableEmoji: netAltStyle === 'professional',
          disableCommaQuirk: netAltStyle === 'professional',
        });
        setDraftOptions(
          networkAlt.trim() && networkAlt.trim() !== networkMain.trim() ? [networkMain, networkAlt] : [networkMain],
        );
        setActiveOptionIdx(0);
        setDraftText(networkMain);
        setInitialGeneratedText(networkMain);
        setLastQualityReport(fallbackQuality);
        setConsentSaved(false);
        setPreviousDrafts((prev) => [...prev, networkMain].slice(-5));
        applyGenerationQuotaUpdate();
        setDraftStatus('Generated');
        setDraftDeleted(false);
        setStep('draft');
        setCurrentDraftId(isPreview ? `preview_dr_${Date.now()}` : `local_dr_${Date.now()}`);
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPreview) return;
    if (isGenerating) return;
    if (hasReachedGenerationLimit && quotaResetAt > Date.now()) {
      setGenerateError(
        `You have reached the limit of ${MAX_USER_REVIEW_GENERATIONS} review generations. Your limit refreshes automatically in ${countdownText}.`,
      );
      return;
    }
    setValidationError(null);
    setGenerateError(null);

    if (selectedStarRating === null) {
      setValidationError('Please select your star rating (1 to 5 stars) first.');
      return;
    }

    for (const q of personalizedQuestions) {
      if (!q.required) continue;
      const localizedPrompt = getLocQ(q).prompt;
      if (q.type === 'text') {
        if (!(textInputs[q.id] ?? '').trim()) {
          setValidationError(`Please fill in "${localizedPrompt}" before continuing.`);
          return;
        }
      } else if (!(answers[q.id] && answers[q.id].length > 0)) {
        setValidationError(`Please answer "${localizedPrompt}" before continuing.`);
        return;
      }
    }

    const hasNonRatingAnswer =
      personalizedQuestions.some((q) => q.type !== 'text' && (answers[q.id]?.length ?? 0) > 0) ||
      personalizedQuestions.some((q) => q.type === 'text' && (textInputs[q.id] ?? '').trim().length > 0);

    if (!hasNonRatingAnswer) {
      setValidationError(
        'Please share at least one feedback answer or comment in addition to your star rating.',
      );
      return;
    }

    setIsGenerating(true);
    try {
      const { responses, additionalComments } = buildStructuredPayload();
      setSavedResponses(responses);
      setSavedAdditionalComments(additionalComments);
      const submissionPromise: Promise<string> = !shouldSkipAnalytics
        ? saveFeedbackSubmission({
            profile,
            responses,
            additionalComments,
            sentiment: sentimentValue,
            selectedHighlights,
            standId: standContext.standId,
            standCode: standContext.standCode,
            standName: standContext.standName,
            sessionId: standContext.sessionId,
          })
            .then((id) => {
              setFeedbackSubmissionId(id);
              return id;
            })
            .catch(() => {
              const localId = `local_fb_${Date.now()}`;
              setFeedbackSubmissionId(localId);
              return localId;
            })
        : Promise.resolve(`preview_fb_${Date.now()}`).then((id) => {
            setFeedbackSubmissionId(id);
            return id;
          });

      queuedAlternatesRef.current = {};
      generatedDraftByLangRef.current = {};
      const shouldRotateOnSubmit = hasGeneratedOnceRef.current;
      hasGeneratedOnceRef.current = true;
      const nextSeed = shouldRotateOnSubmit ? variationSeed + 1 : variationSeed;
      const nextStyle = shouldRotateOnSubmit ? getNextReviewStyle(selectedStyle, 1) : selectedStyle;
      if (shouldRotateOnSubmit) {
        setVariationSeed(nextSeed);
        setSelectedStyle(nextStyle);
      }
      await withMinLoader(() => requestAiDraft(selectedLanguage, nextSeed, submissionPromise, nextStyle));
    } catch (err) {
      setGenerateError(formatApiError(err, 'Unable to save feedback or generate review draft.'));
      setIsGenerating(false);
    }
  };

  const handleLanguageChangeOnPreview = async (nextLang: ReviewLanguage) => {
    if (isPreview) return;
    if (isGenerating || hasReachedGenerationLimit) return;
    if (nextLang === selectedLanguage && !draftDeleted && draftText) return;

    if (!draftDeleted && draftText.trim()) {
      generatedDraftByLangRef.current[selectedLanguage] = {
        draftText,
        draftOptions: draftOptions.length > 0 ? draftOptions : [draftText],
        draftOptionLabels,
        activeOptionIdx,
        initialGeneratedText,
        currentDraftId,
        draftStatus,
        includeBusinessName,
        qualityReport: lastQualityReport,
      };
    }

    const cachedForLang = !draftDeleted ? generatedDraftByLangRef.current[nextLang] : undefined;
    if (cachedForLang && cachedForLang.draftText.trim()) {
      setSelectedLanguage(nextLang);
      setDraftOptions(cachedForLang.draftOptions);
      setDraftOptionLabels(cachedForLang.draftOptionLabels);
      setActiveOptionIdx(cachedForLang.activeOptionIdx);
      setDraftText(cachedForLang.draftText);
      setInitialGeneratedText(cachedForLang.initialGeneratedText);
      setCurrentDraftId(cachedForLang.currentDraftId);
      setDraftStatus(cachedForLang.draftStatus);
      setIncludeBusinessName(cachedForLang.includeBusinessName);
      setLastQualityReport(cachedForLang.qualityReport);
      setIsEditing(false);
      setCopied(false);
      setOpenedGoogle(false);
      setGenerateError(null);
      return;
    }

    setSelectedLanguage(nextLang);
    const nextSeed = variationSeed + 1;
    setVariationSeed(nextSeed);
    await withMinLoader(() => requestAiDraft(nextLang, nextSeed, feedbackSubmissionId));
  };

  const handleRegenerate = async () => {
    if (isPreview) return;
    if (isGenerating || hasReachedGenerationLimit) return;
    const nextSeed = variationSeed + 1;
    const nextStyle = getNextReviewStyle(selectedStyle, 1);
    setVariationSeed(nextSeed);
    setSelectedStyle(nextStyle);

    const queued = queuedAlternatesRef.current[selectedLanguage] || [];
    if (queued.length > 0) {
      const [nextDraftText, ...restAlts] = queued;
      queuedAlternatesRef.current[selectedLanguage] = restAlts;
      const { responses, additionalComments } = buildStructuredPayload();
      const isolatedRefTexts = (profile.referenceReviews || [])
        .map((item) => item.text)
        .filter(Boolean)
        .slice(0, 20);
      const computedQuality = validateReviewQuality({
        reviewText: nextDraftText,
        language: selectedLanguage,
        businessName: profile.name,
        ownerName: profile.ownerName,
        category: profile.category,
        responses,
        additionalComments,
        previousDrafts: previousDrafts.slice(-4),
        referenceReviews: isolatedRefTexts,
      });
      const bizTrim = profile.name.trim().toLowerCase();
      const nextIncludeBiz = Boolean(bizTrim) && nextDraftText.toLowerCase().includes(bizTrim);
      setGenerateError(null);
      setCopied(false);
      setOpenedGoogle(false);
      setIsEditing(false);
      setDraftOptions([nextDraftText]);
      setDraftOptionLabels([]);
      setActiveOptionIdx(0);
      setIncludeBusinessName(nextIncludeBiz);
      setDraftText(nextDraftText);
      setInitialGeneratedText(nextDraftText);
      setLastQualityReport(computedQuality);
      setConsentSaved(false);
      setPreviousDrafts((prev) => [...prev, nextDraftText].slice(-5));
      applyGenerationQuotaUpdate();
      setDraftStatus('Generated');
      setDraftDeleted(false);
      setStep('draft');
      generatedDraftByLangRef.current[selectedLanguage] = {
        draftText: nextDraftText,
        draftOptions: [nextDraftText],
        draftOptionLabels: [],
        activeOptionIdx: 0,
        initialGeneratedText: nextDraftText,
        currentDraftId: currentDraftId || `local_dr_${Date.now()}`,
        draftStatus: 'Generated',
        includeBusinessName: nextIncludeBiz,
        qualityReport: computedQuality,
      };

      if (!shouldSkipAnalytics) {
        const subId = feedbackSubmissionId;
        void (async () => {
          try {
            let newDraftId = `local_dr_${Date.now()}`;
            if (subId && !subId.startsWith('local_fb_')) {
              newDraftId = await createReviewDraftRecord({
                profile,
                feedbackSubmissionId: subId,
                reviewText: nextDraftText,
                language: selectedLanguage,
                reviewStyle: nextStyle,
                variationSeed: nextSeed,
                sessionId: standContext.sessionId,
              });
            }
            setCurrentDraftId(newDraftId);
            recordReviewEvent(profile, 'generate', {
              reviewStyle: nextStyle,
              sentiment: sentimentValue,
              language: selectedLanguage,
              selectedHighlights: analyticsHighlights,
              standId: standContext.standId,
              standCode: standContext.standCode,
              standName: standContext.standName,
              sessionId: standContext.sessionId,
            });
            saveReviewEvaluation({
              businessId: profile.businessId,
              businessName: profile.name,
              ownerId: profile.ownerId,
              clientUid: profile.clientUid,
              slug: profile.slug,
              category: profile.category,
              language: selectedLanguage,
              reviewStyle: nextStyle,
              draftId: newDraftId,
              source: 'live_customer',
              modelId: 'gemini-3.1-flash-lite',
              qualityReport: computedQuality,
              responsesSummary: responses.map((r) => `${r.question}: ${r.answers.join(', ')}`).join(' | '),
              generatedReview: nextDraftText,
            });
          } catch {
            // Non-blocking background persistence
          }
        })();
      }
      return;
    }

    await withMinLoader(() => requestAiDraft(selectedLanguage, nextSeed, feedbackSubmissionId, nextStyle));
  };

  const MIN_LOADER_MS = 650;
  const withMinLoader = async (work: () => Promise<void>) => {
    const startedAt = Date.now();
    setLoaderHold(true);
    try {
      await work();
    } finally {
      const remaining = MIN_LOADER_MS - (Date.now() - startedAt);
      if (remaining > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, remaining));
      }
      setLoaderHold(false);
    }
  };

  const hasMultipleOptions = draftOptions.length > 1;
  const optionTexts = hasMultipleOptions
    ? draftOptions.map((text, idx) => (idx === activeOptionIdx ? draftText : text))
    : [draftText];

  const selectDraftOption = (nextIdx: number) => {
    if (isGenerating || nextIdx === activeOptionIdx || !draftOptions[nextIdx]) return;
    const nextOptions = draftOptions.map((text, idx) => (idx === activeOptionIdx ? draftText : text));
    setDraftOptions(nextOptions);
    const nextText = draftOptions[nextIdx];
    setActiveOptionIdx(nextIdx);
    const bizTrim = profile.name.trim().toLowerCase();
    const nextInclude = Boolean(bizTrim) && nextText.toLowerCase().includes(bizTrim);
    setIncludeBusinessName(nextInclude);
    setDraftText(nextText);
    setInitialGeneratedText(nextText);
    setIsEditing(false);
    setCopied(false);
    setOpenedGoogle(false);
    if (nextText.trim()) {
      generatedDraftByLangRef.current[selectedLanguage] = {
        draftText: nextText,
        draftOptions: nextOptions.length > 0 ? nextOptions : [nextText],
        draftOptionLabels,
        activeOptionIdx: nextIdx,
        initialGeneratedText: nextText,
        currentDraftId,
        draftStatus,
        includeBusinessName: nextInclude,
        qualityReport: lastQualityReport,
      };
    }
  };

  const handleToggleIncludeBusinessName = () => {
    const nextInclude = !includeBusinessName;
    setIncludeBusinessName(nextInclude);
    const bizName = profile.name.trim();
    if (!bizName || !draftText.trim()) return;
    const escaped = bizName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    let nextDraftText = draftText;
    if (!nextInclude) {
      const stripped = draftText
        .replace(new RegExp(`\\s*(?:at|with|by|from|about)?\\s*${escaped}\\b`, 'gi'), '')
        .replace(/\s{2,}/g, ' ')
        .replace(/\s+([.,!?])/g, '$1')
        .replace(/^[.,!?\s]+/, '')
        .trim();
      if (stripped) {
        nextDraftText = stripped;
        setDraftText(stripped);
      }
    } else if (!draftText.toLowerCase().includes(bizName.toLowerCase())) {
      if (initialGeneratedText && initialGeneratedText.toLowerCase().includes(bizName.toLowerCase())) {
        nextDraftText = initialGeneratedText;
        setDraftText(initialGeneratedText);
      } else {
        nextDraftText = draftText.replace(/([.!?])(\s|$)/, ` at ${bizName}$1$2`);
        setDraftText(nextDraftText);
      }
    }
    if (nextDraftText.trim()) {
      const nextOptions =
        draftOptions.length > 0
          ? draftOptions.map((text, idx) => (idx === activeOptionIdx ? nextDraftText : text))
          : [nextDraftText];
      generatedDraftByLangRef.current[selectedLanguage] = {
        draftText: nextDraftText,
        draftOptions: nextOptions,
        draftOptionLabels,
        activeOptionIdx,
        initialGeneratedText,
        currentDraftId,
        draftStatus,
        includeBusinessName: nextInclude,
        qualityReport: lastQualityReport,
      };
    }
  };

  const handleToggleEdit = () => {
    if (isEditing) {
      setIsEditing(false);
      if (editPersistTimeoutRef.current) {
        clearTimeout(editPersistTimeoutRef.current);
      }
      const isRemoteDraftId =
        Boolean(currentDraftId) &&
        !currentDraftId.startsWith('local_dr_') &&
        !currentDraftId.startsWith('preview_dr_');
      if (!isPreview && isRemoteDraftId && draftText.trim() && draftStatus === 'Edited') {
        updateReviewDraftLifecycle({
          profile,
          draftId: currentDraftId,
          status: 'Edited',
          reviewText: draftText,
        });
      }
    } else {
      setIsEditing(true);
      setTimeout(() => {
        const el = textareaRef.current;
        if (el) {
          el.focus();
          const len = el.value.length;
          el.setSelectionRange(len, len);
        }
      }, 20);
    }
  };

  const handleDraftTextChange = (nextVal: string) => {
    setDraftText(nextVal);
    setDraftStatus('Edited');
    setCopied(false);

    if (nextVal.trim()) {
      const nextOptions =
        draftOptions.length > 0
          ? draftOptions.map((text, idx) => (idx === activeOptionIdx ? nextVal : text))
          : [nextVal];
      generatedDraftByLangRef.current[selectedLanguage] = {
        draftText: nextVal,
        draftOptions: nextOptions,
        draftOptionLabels,
        activeOptionIdx,
        initialGeneratedText,
        currentDraftId,
        draftStatus: 'Edited',
        includeBusinessName,
        qualityReport: lastQualityReport,
      };
    }

    if (editPersistTimeoutRef.current) {
      clearTimeout(editPersistTimeoutRef.current);
    }
    const isRemoteDraftId =
      Boolean(currentDraftId) &&
      !currentDraftId.startsWith('local_dr_') &&
      !currentDraftId.startsWith('preview_dr_');
    if (!isPreview && isRemoteDraftId && nextVal.trim()) {
      editPersistTimeoutRef.current = setTimeout(() => {
        updateReviewDraftLifecycle({
          profile,
          draftId: currentDraftId,
          status: 'Edited',
          reviewText: nextVal,
        });
      }, 650);
    }
  };

  const persistConsentedExampleIfOptedIn = async (finalReviewText: string) => {
    if (isPreview || !consentOptIn || !currentDraftId || !finalReviewText.trim()) return;
    if (consentedDraftIdsRef.current.has(currentDraftId)) return;
    consentedDraftIdsRef.current.add(currentDraftId);
    const { responses, additionalComments } = buildStructuredPayload();
    const responsesSummary = responses
      .map((r) => `${r.question}: ${r.answers.join(', ')}`)
      .join(' | ');
    await saveConsentedExample({
      businessId: profile.businessId,
      ownerId: profile.ownerId,
      slug: profile.slug,
      category: profile.category,
      language: selectedLanguage,
      reviewStyle: selectedStyle,
      responsesSummary,
      additionalComments,
      generatedReview: initialGeneratedText || finalReviewText,
      finalReview: finalReviewText.trim(),
      qualityScore: lastQualityReport?.score ?? 90,
    });
    setConsentSaved(true);
  };

  const handleCopyReview = async () => {
    if (isPreview) return;
    if (!draftText.trim()) return;
    if (editPersistTimeoutRef.current) {
      clearTimeout(editPersistTimeoutRef.current);
    }
    setIsEditing(false);

    try {
      await navigator.clipboard.writeText(draftText);
    } catch {
      const el = textareaRef.current;
      if (el) {
        el.select();
        document.execCommand('copy');
      }
    }

    setCopied(true);
    setDraftStatus('Copied');

    if (!isPreview && !isDemoPreviewProfile && profile.businessId && draftText.trim().length >= 10) {
      void apiFetch('/api/generate-review', {
        method: 'POST',
        keepalive: true,
        body: JSON.stringify({
          businessId: profile.businessId,
          standId: standContext.standId,
          sessionId: scanSessionState.sessionId,
          businessName: profile.name,
          category: profile.category,
          packageTier,
          mode: 'instant_pool_mark_used',
          language: selectedLanguage,
          usedReviewText: draftText.trim(),
          responses: [],
          style: selectedStyle,
        }),
      }).catch(() => {});
    }

    const isRemoteDraftId =
      Boolean(currentDraftId) &&
      !currentDraftId.startsWith('local_dr_') &&
      !currentDraftId.startsWith('preview_dr_');
    if (!isPreview && isRemoteDraftId) {
      updateReviewDraftLifecycle({
        profile,
        draftId: currentDraftId,
        status: 'Copied',
        reviewText: draftText,
      });
      await persistConsentedExampleIfOptedIn(draftText);
    }
  };

  const handleOpenGoogleReview = () => {
    if (isPreview) return;
    setOpenedGoogle(true);
    if (!shouldSkipAnalytics) {
      recordReviewEvent(profile, 'copy_redirect', {
        reviewStyle: selectedStyle,
        sentiment: sentimentValue,
        language: selectedLanguage,
        selectedHighlights: [...analyticsHighlights, 'Mode: Guided Questions'].slice(0, 15),
        standId: standContext.standId,
        standCode: standContext.standCode,
        standName: standContext.standName,
        sessionId: standContext.sessionId,
      });
    }
  };

  const handleConfirmDeleteDraft = async () => {
    setIsDeleting(true);
    if (editPersistTimeoutRef.current) {
      clearTimeout(editPersistTimeoutRef.current);
    }
    try {
      const isRemoteDraftId =
        Boolean(currentDraftId) &&
        !currentDraftId.startsWith('local_dr_') &&
        !currentDraftId.startsWith('preview_dr_');
      if (!isPreview && isRemoteDraftId) {
        await updateReviewDraftLifecycle({
          profile,
          draftId: currentDraftId,
          status: 'Deleted',
        });
      }
      setDraftText('');
      setDraftOptions([]);
      setActiveOptionIdx(0);
      setCurrentDraftId('');
      setDraftStatus('Deleted');
      setCopied(false);
      setOpenedGoogle(false);
      setIsEditing(false);
      setDraftDeleted(true);
      setShowDeleteModal(false);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleGenerateAfterDelete = async () => {
    if (isPreview) return;
    if (isGenerating || hasReachedGenerationLimit) return;
    const nextSeed = variationSeed + 1;
    const nextStyle = getNextReviewStyle(selectedStyle, 1);
    setVariationSeed(nextSeed);
    setSelectedStyle(nextStyle);
    await withMinLoader(() => requestAiDraft(selectedLanguage, nextSeed, feedbackSubmissionId, nextStyle));
  };

  const googleUrl = sanitizeExternalUrl(profile.googleReviewUrl, 'https://www.google.com/maps');

  const handleRefreshInstantAiDrafts = async () => {
    if (isPreview) return;
    if (isLoadingInstantPool || hasUsedInstantRefresh || isRefreshingInstantAi) return;

    hasUserInteractedInstantRef.current = true;
    const currentShown = instantDrafts.slice(0, 5);
    const nextSeed = (instantSeed % 55) + 1;
    setInstantSeed(nextSeed);
    setEditingInstantIdx(null);
    setEditedInstantOverrides({});
    setCopiedInstantIdx(null);

    const nextRefreshCount = markInstantRefreshUsed(
      typeof window !== 'undefined' ? window.sessionStorage : null,
      typeof window !== 'undefined' ? window.localStorage : null,
      profile.businessId,
      profile.slug,
      instantRefreshCount + 1,
    );
    setInstantRefreshCount(nextRefreshCount);

    const seoForLang =
      profile.seoKeywordsByLanguage?.[effectiveInstantLanguage]?.length
        ? profile.seoKeywordsByLanguage[effectiveInstantLanguage]
        : profile.seoKeywords;

    const applyRefreshedBatch = (batch: string[]) => {
      if (profile.businessId) {
        const poolKey = `${profile.businessId}:${scanSessionState.sessionId}:${effectiveInstantLanguage}`;
        poolBatchCacheRef.current[poolKey] = batch;
      }
      setInstantDrafts(batch);
    };

    const buildFallbackRefresh = () =>
      applyInstantDraftEmojis(
        selectContextualReadyDrafts({
          businessName: profile.name,
          category: profile.category,
          ownerName: profile.ownerName,
          locality: profile.locality,
          city: profile.city,
          address: profile.address,
          servicesOffered: profile.servicesOffered,
          productsOffered: profile.productsOffered,
          seoKeywords: seoForLang,
          referenceReviews: profile.referenceReviews,
          language: effectiveInstantLanguage,
          count: 5,
          seed: nextSeed,
        }),
        profile.businessId || 'default',
        nextSeed,
        profile.category,
      );

    if (isDemoPreviewProfile) {
      applyRefreshedBatch(buildFallbackRefresh());
      return;
    }

    setIsRefreshingInstantAi(true);
    try {
      const res = await apiFetch('/api/generate-review', {
        method: 'POST',
        body: JSON.stringify({
          businessId: profile.businessId,
          standId: standContext.standId,
          visitorId,
          sessionId: standContext.sessionId,
          businessName: profile.name,
          ownerName: profile.ownerName,
          category: profile.category,
          address: profile.address,
          locality: profile.locality,
          city: profile.city,
          servicesOffered: profile.servicesOffered,
          productsOffered: profile.productsOffered,
          businessHighlights: profile.businessHighlights,
          packageTier,
          mode: 'instant_batch',
          refreshWithAi: true,
          count: 5,
          seoKeywords: (seoForLang || []).slice(0, 15),
          referenceReviews: (profile.referenceReviews || []).slice(0, 25),
          responses: [],
          style: selectedStyle,
          language: effectiveInstantLanguage,
          variationSeed: nextSeed,
          previousDrafts: currentShown,
          excludeDrafts: currentShown,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        drafts?: unknown;
        refreshBlocked?: boolean;
      };
      if (res.status === 429 && data.refreshBlocked) {
        setInstantRefreshCount(INSTANT_REFRESH_MAX_PER_SCAN);
        return;
      }
      if (res.ok && Array.isArray(data.drafts) && data.drafts.length >= 5) {
        const cleanBatch = data.drafts
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 10)
          .map((item) => item.trim())
          .slice(0, 5);
        if (cleanBatch.length === 5) {
          applyRefreshedBatch(cleanBatch);
          return;
        }
      }
      applyRefreshedBatch(buildFallbackRefresh());
    } catch {
      applyRefreshedBatch(buildFallbackRefresh());
    } finally {
      setIsRefreshingInstantAi(false);
    }
  };

  const handleCopyAndOpenInstantReview = async (idx: number, textToCopy: string) => {
    if (isPreview) return;
    const cleanText = textToCopy.trim();
    if (!cleanText) return;
    const originalDraftText = (instantDrafts[idx] || '').trim();
    hasUserInteractedInstantRef.current = true;
    setEditingInstantIdx(null);
    try {
      await navigator.clipboard.writeText(cleanText);
    } catch {
      // Fallback textarea selection copy if clipboard API unavailable
      const el = document.createElement('textarea');
      el.value = cleanText;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(el);
      }
    }
    setCopiedInstantIdx(idx);

    if (!shouldSkipAnalytics && !isDemoPreviewProfile && profile.businessId) {
      void apiFetch('/api/generate-review', {
        method: 'POST',
        keepalive: true,
        body: JSON.stringify({
          businessId: profile.businessId,
          standId: standContext.standId,
          sessionId: scanSessionState.sessionId,
          businessName: profile.name,
          category: profile.category,
          packageTier,
          mode: 'instant_pool_mark_used',
          language: effectiveInstantLanguage,
          usedReviewText: cleanText,
          ...(originalDraftText && originalDraftText !== cleanText
            ? { originalDraftText }
            : {}),
          responses: [],
          style: selectedStyle,
        }),
      }).catch(() => {});
    }

    if (!shouldSkipAnalytics) {
      const slotStars = idx <= 1 ? 5 : idx === 2 ? 4 : idx === 3 ? 3 : 1;
      const slotSentiment = idx <= 2 ? 'positive' : idx === 3 ? 'neutral' : 'negative';
      const chosenItems = [
        ...selectedInstantItems,
        ...(customInstantItemInput.trim() ? [customInstantItemInput.trim()] : []),
      ]
        .map((s) => s.trim())
        .filter(Boolean);
      const instantHighlights = [
        'instant-ai-draft',
        'Mode: Ready AI Drafts',
        `Draft Option #${idx + 1}`,
        `Rating: ${slotStars}★`,
        ...chosenItems,
        ...(standContext.standName ? [`Stand: ${standContext.standName}`] : []),
      ].slice(0, 15);
      recordReviewEvent(profile, 'generate', {
        reviewStyle: selectedStyle,
        sentiment: slotSentiment,
        language: effectiveInstantLanguage,
        selectedHighlights: instantHighlights,
        standId: standContext.standId,
        standCode: standContext.standCode,
        standName: standContext.standName,
        sessionId: standContext.sessionId,
      });
      recordReviewEvent(profile, 'copy_redirect', {
        reviewStyle: selectedStyle,
        sentiment: slotSentiment,
        language: effectiveInstantLanguage,
        selectedHighlights: instantHighlights,
        standId: standContext.standId,
        standCode: standContext.standCode,
        standName: standContext.standName,
        sessionId: standContext.sessionId,
      });
    }

    if (typeof window !== 'undefined') {
      window.open(googleUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const renderInstantReadyReviewsView = () => {
    const instantUi = getLocalizedFormUiStrings(effectiveInstantLanguage);

    const isGlass3d = activeTemplate === 'spatial_glass_3d';
    const isBrutal3d = activeTemplate === 'neo_brutal_3d';
    const isCyber3d = activeTemplate === 'obsidian_cyber_3d';
    const isClay3d = activeTemplate === 'clay_soft_3d';
    const isWarmEditorial = activeTemplate === 'warm_editorial';
    const isSplitExec = activeTemplate === 'split_executive';
    const isExpress = activeTemplate === 'quick_tap_express';
    const isPulseLight = activeTemplate === 'emoji_checklist_light';

    const clayBoxShadow =
      '14px 14px 28px rgba(244, 63, 94, 0.11), -8px -8px 18px rgba(255, 255, 255, 0.96), inset 0 -4px 8px rgba(244, 63, 94, 0.06)';

    const headerCardClass = isCyber3d
      ? 'relative rounded-3xl bg-[#0B1120]/90 border border-cyan-400/35 shadow-[0_24px_48px_-16px_rgba(34,211,238,0.28)] p-5 sm:p-7 space-y-4 text-white overflow-hidden'
      : isDarkTemplate
        ? 'rounded-2xl p-5 sm:p-6 space-y-4 bg-[#131C31] border border-slate-800 text-white'
        : isGlass3d
          ? 'relative rounded-3xl bg-white/75 backdrop-blur-xl border border-white/90 shadow-[0_24px_48px_-18px_rgba(79,70,229,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] p-5 sm:p-7 space-y-4 text-slate-900 overflow-hidden'
          : isBrutal3d
            ? 'rounded-2xl bg-white border-2 border-slate-900 shadow-[6px_6px_0px_#0F172A] p-5 sm:p-7 space-y-4 text-slate-950'
            : isClay3d
              ? 'rounded-[28px] bg-white border border-rose-100 p-5 sm:p-7 space-y-4 text-slate-900'
              : isWarmEditorial
                ? 'rounded-2xl bg-[#FFFDF9] border border-stone-200/90 shadow-xs p-5 sm:p-7 space-y-4 text-stone-900'
                : isSplitExec
                  ? 'rounded-2xl bg-slate-900 text-white p-5 sm:p-7 space-y-4 shadow-sm'
                  : isExpress
                    ? 'pb-4 border-b border-slate-100 space-y-4 text-slate-900'
                    : isPulseLight
                      ? 'rounded-2xl bg-white border border-blue-100/90 shadow-sm p-5 sm:p-6 space-y-4 text-slate-900'
                      : 'rounded-2xl bg-white border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4 text-slate-900';

    const draftCardClass = isCyber3d
      ? 'rounded-3xl bg-[#0B1120]/90 border border-cyan-500/25 shadow-[0_18px_36px_-18px_rgba(34,211,238,0.22)] p-4 sm:p-6 space-y-3 text-slate-100 transition-all'
      : isDarkTemplate
        ? 'rounded-2xl p-4 sm:p-5 space-y-3 transition-all bg-[#131C31] border border-slate-800 text-slate-100'
        : isGlass3d
          ? 'rounded-3xl bg-white/75 backdrop-blur-xl border border-white/90 shadow-[0_18px_38px_-16px_rgba(79,70,229,0.2),inset_0_1px_0_rgba(255,255,255,0.95)] p-4 sm:p-6 space-y-3 text-slate-900 transition-all'
          : isBrutal3d
            ? 'rounded-2xl bg-white border-2 border-slate-900 shadow-[6px_6px_0px_#0F172A] p-4 sm:p-6 space-y-3 text-slate-950 transition-all'
            : isClay3d
              ? 'rounded-[28px] bg-white border border-rose-100 p-4 sm:p-6 space-y-3 text-slate-900 transition-all'
              : isWarmEditorial
                ? 'rounded-2xl bg-[#FFFDF9] border border-stone-200/90 shadow-xs p-4 sm:p-6 space-y-3 text-stone-900 transition-all'
                : isSplitExec
                  ? 'rounded-2xl bg-white border border-slate-200 shadow-xs p-4 sm:p-6 space-y-3 text-slate-900 transition-all'
                  : isExpress
                    ? 'rounded-2xl bg-teal-50/35 border border-teal-100/90 p-4 space-y-2.5 text-slate-900 transition-all'
                    : isPulseLight
                      ? 'rounded-2xl bg-white border border-blue-100/90 shadow-xs p-4 sm:p-5 space-y-3 text-slate-900 transition-all'
                      : 'rounded-2xl bg-white border border-slate-200 shadow-xs p-4 sm:p-5 space-y-3 text-slate-900 transition-all';

    const headerSubtextClass =
      isDarkTemplate || isSplitExec
        ? 'text-slate-300'
        : isWarmEditorial
          ? 'text-stone-600'
          : 'text-slate-600';

    const refreshBtnClass = isCyber3d
      ? 'px-3.5 py-2 rounded-xl border border-cyan-400/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed'
      : isDarkTemplate
        ? 'px-3.5 py-2 rounded-xl border border-slate-700 bg-[#0F172A] text-slate-200 hover:bg-slate-800 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed'
        : isSplitExec
          ? 'px-3.5 py-2 rounded-xl border border-slate-600 bg-slate-800 text-white hover:bg-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed'
          : isBrutal3d
            ? 'px-3.5 py-2 rounded-xl border-2 border-slate-900 bg-[#FDE047] text-slate-950 font-extrabold shadow-[3px_3px_0px_#0F172A] hover:translate-x-[1px] hover:translate-y-[1px] text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed'
            : isGlass3d
              ? 'px-3.5 py-2 rounded-xl border border-indigo-200/80 bg-white/80 text-indigo-900 hover:bg-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed'
              : isClay3d
                ? 'px-3.5 py-2 rounded-2xl border border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed'
                : 'px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60 disabled:cursor-not-allowed';

    const headerInner = (
      <div
        className={headerCardClass}
        style={isClay3d ? { boxShadow: clayBoxShadow } : undefined}
      >
        {isGlass3d && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full blur-3xl opacity-30"
            style={{ backgroundColor: primaryColor }}
          />
        )}
        {isCyber3d && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-20 right-0 w-56 h-56 rounded-full bg-cyan-500/15 blur-3xl"
          />
        )}

        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className={`min-w-0 flex-1 ${isSplitExec || isWarmEditorial || isGlass3d || isBrutal3d || isCyber3d || isClay3d ? 'space-y-1.5' : ''}`}>
            {isGlass3d && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-200/80 text-[11px] font-semibold text-indigo-700">
                Interactive 3D Drafts
              </span>
            )}
            {isBrutal3d && (
              <span className="inline-block px-2 py-0.5 bg-[#FDE047] border-2 border-slate-900 text-[10px] font-black uppercase tracking-wider text-slate-900 shadow-[2px_2px_0px_#0F172A]">
                {formUi.quickFeedbackBadge}
              </span>
            )}
            {isCyber3d && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 text-[10px] font-mono uppercase tracking-wider">
                <Sparkles className="w-3 h-3" /> {formUi.holo3dBadge}
              </span>
            )}
            {isClay3d && (
              <span className="inline-block px-3 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold">
                {formUi.softTouchBadge}
              </span>
            )}
            {(isWarmEditorial || isSplitExec) && (
              <p
                className={`text-[11px] font-mono uppercase tracking-wider ${
                  isSplitExec ? 'text-slate-400' : 'text-amber-800/80'
                }`}
              >
                {profile.category} · {profile.name}
              </p>
            )}
            <h1
              className={`font-display text-xl sm:text-2xl ${isBrutal3d ? 'font-black tracking-tight' : 'font-bold'}`}
              style={!isCyber3d && !isDarkTemplate && !isSplitExec ? questionTextStyle : undefined}
            >
              {instantUi.instantHeaderTitle}
            </h1>
            <p className={`text-xs sm:text-sm mt-1 ${headerSubtextClass}`}>
              {instantUi.instantReadySubtitle}
            </p>
          </div>
          <button
            type="button"
            disabled={isPreview || isLoadingInstantPool || isRefreshingInstantAi || hasUsedInstantRefresh}
            title={
              isPreview
                ? 'Refresh is disabled in Preview Mode'
                : hasUsedInstantRefresh
                  ? '1 refresh used for this scan. Scan the QR code again for fresh reviews.'
                  : 'Refresh AI drafts (1 per scan)'
            }
            onClick={handleRefreshInstantAiDrafts}
            className={`${refreshBtnClass} justify-center w-full sm:w-auto shrink-0`}
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isRefreshingInstantAi ? 'animate-spin' : ''}`}
            />
            <span className="truncate">
              {isRefreshingInstantAi
                ? '...'
                : hasUsedInstantRefresh
                  ? 'Refresh Used'
                  : instantUi.instantRefreshButton}
            </span>
          </button>
        </div>

        {hasUsedInstantRefresh && !isPreview && (
          <div
            className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
              isDarkTemplate || isSplitExec
                ? 'border border-amber-500/30 bg-amber-950/40 text-amber-200'
                : isBrutal3d
                  ? 'border-2 border-slate-900 bg-amber-100 text-slate-950'
                  : 'border border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            Refresh limit reached (1/1 used for this scan). Scan the QR code again to get new drafts, or edit and copy any review below.
          </div>
        )}

        {/* Plan-enforced Language Selector (Standard = English only; Standard Plus = All 4 languages) */}
        <div className="space-y-1.5 relative">
          <span
            className={`text-xs font-medium block ${
              isDarkTemplate || isSplitExec ? 'text-slate-300' : 'text-slate-500'
            }`}
          >
            {packageTier === 'standard'
              ? 'Available Language (Standard Plan · English)'
              : 'Select Review Language'}
          </span>
          <div
            role="radiogroup"
            aria-label="Select Instant Review Language"
            className={`grid gap-2 ${
              visibleLanguageOptions.length === 1
                ? 'grid-cols-1 max-w-[200px]'
                : 'grid-cols-2 sm:grid-cols-4'
            }`}
          >
            {visibleLanguageOptions.map((lang) => {
              const active = effectiveInstantLanguage === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setSelectedLanguage(lang.id);
                    setEditedInstantOverrides({});
                  }}
                  style={
                    active
                      ? isBrutal3d
                        ? {
                            borderColor: '#0F172A',
                            backgroundColor: '#FDE047',
                            color: '#0F172A',
                            boxShadow: '3px 3px 0px #0F172A',
                          }
                        : isSplitExec
                          ? {
                              borderColor: '#FFFFFF',
                              backgroundColor: templateAccentColor,
                              color: '#FFFFFF',
                            }
                          : {
                              borderColor: isCyber3d ? '#22D3EE' : templateAccentColor,
                              backgroundColor: isDarkTemplate
                                ? isCyber3d
                                  ? 'rgba(34, 211, 238, 0.16)'
                                  : `${templateAccentColor}26`
                                : `${templateAccentColor}14`,
                              color: isDarkTemplate ? '#FFFFFF' : secondaryColor,
                            }
                      : undefined
                  }
                  className={`min-h-[42px] px-3 py-2 text-center text-sm transition-all cursor-pointer ${
                    isClay3d ? 'rounded-2xl' : 'rounded-xl'
                  } ${
                    isBrutal3d
                      ? active
                        ? 'border-2 font-extrabold'
                        : 'border-2 border-slate-900 bg-white text-slate-900 font-semibold hover:bg-slate-50'
                      : isSplitExec
                        ? active
                          ? 'border font-semibold'
                          : 'border border-slate-700 bg-slate-800 text-slate-200 hover:border-slate-500'
                        : active
                          ? 'border font-semibold'
                          : isDarkTemplate
                            ? 'border bg-[#0F172A] border-slate-700 text-slate-300 hover:border-slate-500'
                            : 'border bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span lang={lang.id}>{lang.nativeLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mobile-friendly Starter Questions: 1) Items tried / shopped  2) Overall Experience */}
        {(() => {
          const domainKey = ReviewTemplateService.getTemplateForCategory(
            profile.category,
            profile.subcategoryName,
          ).domain;
          const isClothingBrand = /clothing|apparel|fashion|boutique|ethnic|menswear|womenswear|kidswear|tailor|garment/i.test(
            `${profile.category || ''} ${profile.subcategoryName || ''}`,
          );
          const catalogItemNames = BusinessCatalogService.getSwitchableItemNames(businessCatalog).slice(0, 12);
          const itemPromptByDomain = {
            food: {
              en: '1. What dishes or drinks did you have?',
              hi: '1. आपने क्या ऑर्डर किया था?',
              mr: '1. तुम्ही कोणते पदार्थ घेतले?',
              hinglish: '1. Aapne kya order kiya tha?',
            },
            retail: isClothingBrand
              ? {
                  en: '1. Which outfits or clothing items did you shop for?',
                  hi: '1. आज आपने कौन-से कपड़े या आउटफिट लिए?',
                  mr: '1. आज तुम्ही कोणते कपडे किंवा आउटफिट्स घेतले?',
                  hinglish: '1. Aaj aapne kaunse kapde ya outfits liye?',
                }
              : {
                  en: '1. Which products or items did you shop for?',
                  hi: '1. आज आपने कौन-से प्रोडक्ट्स या आइटम लिए?',
                  mr: '1. आज तुम्ही कोणत्या वस्तू किंवा प्रोडक्ट्स घेतल्या?',
                  hinglish: '1. Aaj aapne kaunse products ya items liye?',
                },
            service: {
              en: '1. Which service did you visit for?',
              hi: '1. आप किस सेवा के लिए आए थे?',
              mr: '1. तुम्ही कोणत्या सेवेसाठी आला होतात?',
              hinglish: '1. Aap kis service ke liye aaye the?',
            },
            general: {
              en: '1. What did you visit or pick up for?',
              hi: '1. आपने क्या लिया या अनुभव किया?',
              mr: '1. तुम्ही काय घेतले किंवा अनुभवले?',
              hinglish: '1. Aaj aapne kya liya ya experience kiya?',
            },
          };
          const itemPromptText =
            domainKey === 'food'
              ? itemPromptByDomain.food[effectiveInstantLanguage]
              : domainKey === 'retail'
                ? itemPromptByDomain.retail[effectiveInstantLanguage]
                : domainKey === 'salon' || domainKey === 'fitness' || domainKey === 'healthcare'
                  ? itemPromptByDomain.service[effectiveInstantLanguage]
                  : itemPromptByDomain.general[effectiveInstantLanguage];

          const expPromptText =
            effectiveInstantLanguage === 'hi'
              ? '2. आपका अनुभव कैसा रहा?'
              : effectiveInstantLanguage === 'mr'
                ? '2. तुमचा अनुभव कसा होता?'
                : effectiveInstantLanguage === 'hinglish'
                  ? '2. Aapka experience kaisa raha?'
                  : '2. How was your experience?';

          const expPills: Array<{
            id: 'all' | 'excellent' | 'very_good' | 'good' | 'average' | 'poor';
            label: string;
          }> = [
            { id: 'all', label: 'All (5)' },
            { id: 'excellent', label: 'Excellent' },
            { id: 'very_good', label: 'Very Good' },
            { id: 'good', label: 'Good' },
            { id: 'average', label: 'Average' },
            { id: 'poor', label: 'Poor' },
          ];

          const boxClass = isDarkTemplate || isSplitExec
            ? 'rounded-xl border border-slate-700/80 bg-slate-900/50 p-3 sm:p-3.5 space-y-3'
            : isBrutal3d
              ? 'rounded-xl border-2 border-slate-900 bg-amber-50/70 p-3 sm:p-3.5 space-y-3'
              : 'rounded-xl border border-slate-200/90 bg-slate-50/80 p-3 sm:p-3.5 space-y-3';

          return (
            <div className={boxClass}>
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      isDarkTemplate || isSplitExec ? 'text-slate-200' : 'text-slate-700'
                    }`}
                  >
                    {itemPromptText}{' '}
                    <span className="font-normal opacity-75">(updates drafts automatically)</span>
                  </span>
                  {(selectedInstantItems.length > 0 || customInstantItemInput.trim()) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedInstantItems([]);
                        setCustomInstantItemInput('');
                        setEditedInstantOverrides({});
                      }}
                      className={`text-[11px] font-semibold underline cursor-pointer shrink-0 ${
                        isDarkTemplate || isSplitExec ? 'text-cyan-300' : 'text-indigo-600'
                      }`}
                    >
                      Clear
                    </button>
                  )}
                </div>

                {catalogItemNames.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {catalogItemNames.map((itemName) => {
                      const active = selectedInstantItems.includes(itemName);
                      return (
                        <button
                          key={itemName}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            hasUserInteractedInstantRef.current = true;
                            setSelectedInstantItems((prev) =>
                              prev.includes(itemName)
                                ? prev.filter((x) => x !== itemName)
                                : [...prev, itemName],
                            );
                            setEditedInstantOverrides({});
                          }}
                          style={
                            active
                              ? {
                                  backgroundColor: isBrutal3d ? '#0F172A' : templateAccentColor,
                                  borderColor: isBrutal3d ? '#0F172A' : templateAccentColor,
                                  color: '#FFFFFF',
                                }
                              : undefined
                          }
                          className={`px-2.5 py-1.5 rounded-full border text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'shadow-xs'
                              : isDarkTemplate || isSplitExec
                                ? 'border-slate-700 bg-slate-800/90 text-slate-200 hover:border-slate-500'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {active ? `✓ ${itemName}` : itemName}
                        </button>
                      );
                    })}
                  </div>
                )}

                <input
                  type="text"
                  value={customInstantItemInput}
                  onChange={(e) => {
                    hasUserInteractedInstantRef.current = true;
                    setCustomInstantItemInput(e.target.value);
                    setEditedInstantOverrides({});
                  }}
                  placeholder={
                    domainKey === 'food'
                      ? 'Or type another dish / drink (optional)...'
                      : domainKey === 'retail'
                        ? isClothingBrand
                          ? 'Or type another outfit / clothing item (optional)...'
                          : 'Or type another product / item (optional)...'
                        : 'Or type another item / service (optional)...'
                  }
                  className={`w-full rounded-lg border px-3 py-1.5 text-xs focus:outline-none ${
                    isDarkTemplate || isSplitExec
                      ? 'border-slate-700 bg-[#0F172A] text-white placeholder:text-slate-400'
                      : 'border-slate-200 bg-white text-slate-800 placeholder:text-slate-400'
                  }`}
                />
              </div>

              <div className="space-y-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                <span
                  className={`text-xs font-semibold block ${
                    isDarkTemplate || isSplitExec ? 'text-slate-200' : 'text-slate-700'
                  }`}
                >
                  {expPromptText}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {expPills.map((pill) => {
                    const active = selectedInstantExperienceFilter === pill.id;
                    return (
                      <button
                        key={pill.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSelectedInstantExperienceFilter(pill.id)}
                        style={
                          active
                            ? {
                                backgroundColor: isBrutal3d ? '#FF3D8B' : templateAccentColor,
                                borderColor: isBrutal3d ? '#0F172A' : templateAccentColor,
                                color: '#FFFFFF',
                              }
                            : undefined
                        }
                        className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? ''
                            : isDarkTemplate || isSplitExec
                              ? 'border-slate-700 bg-slate-800/90 text-slate-200 hover:border-slate-500'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        {pill.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    );

    const cardsBlock = (
      <div className="space-y-3.5">
        {isLoadingInstantPool ? (
          Array.from({ length: 5 }).map((_, idx) => (
            <div
              key={`loading-instant-${idx}`}
              className={`${draftCardClass} animate-pulse`}
              style={isClay3d ? { boxShadow: clayBoxShadow } : undefined}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`h-3 w-20 rounded ${
                    isDarkTemplate ? 'bg-slate-700' : 'bg-slate-200'
                  }`}
                />
                <div
                  className={`h-6 w-14 rounded-lg ${
                    isDarkTemplate ? 'bg-slate-800' : 'bg-slate-100'
                  }`}
                />
              </div>
              <div className="space-y-2">
                <div
                  className={`h-3.5 w-full rounded ${
                    isDarkTemplate ? 'bg-slate-700/80' : 'bg-slate-200/80'
                  }`}
                />
                <div
                  className={`h-3.5 w-5/6 rounded ${
                    isDarkTemplate ? 'bg-slate-700/80' : 'bg-slate-200/80'
                  }`}
                />
              </div>
              <div
                className={`h-11 w-full rounded-xl ${
                  isDarkTemplate ? 'bg-slate-800' : 'bg-slate-100'
                }`}
              />
            </div>
          ))
        ) : (
          (() => {
            const effectiveSelectedItems = [
              ...selectedInstantItems,
              ...(customInstantItemInput.trim() ? [customInstantItemInput.trim()] : []),
            ];
            const SLOT_TIERS: Array<{
              key: 'excellent' | 'very_good' | 'good' | 'average' | 'poor';
              badge: string;
            }> = [
              { key: 'excellent', badge: 'Excellent' },
              { key: 'very_good', badge: 'Very Good' },
              { key: 'good', badge: 'Good' },
              { key: 'average', badge: 'Average' },
              { key: 'poor', badge: 'Poor' },
            ];
            const visibleIndices = instantDrafts
              .map((_, idx) => idx)
              .filter((idx) => {
                if (selectedInstantExperienceFilter === 'all') return true;
                const slotTier = SLOT_TIERS[idx]?.key || 'excellent';
                return slotTier === selectedInstantExperienceFilter;
              });

            return (
              <>
                {selectedInstantExperienceFilter !== 'all' && (
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span
                      className={`text-xs font-medium ${
                        isDarkTemplate || isSplitExec ? 'text-slate-300' : 'text-slate-600'
                      }`}
                    >
                      Showing{' '}
                      <strong>
                        {SLOT_TIERS.find((t) => t.key === selectedInstantExperienceFilter)?.badge}
                      </strong>{' '}
                      draft
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedInstantExperienceFilter('all')}
                      className={`text-xs font-semibold underline cursor-pointer ${
                        isDarkTemplate || isSplitExec ? 'text-cyan-300' : 'text-indigo-600'
                      }`}
                    >
                      Show all 5 drafts
                    </button>
                  </div>
                )}

                {visibleIndices.map((idx) => {
                  const rawDraft = instantDrafts[idx] || '';
                  const personalizedDraft =
                    effectiveSelectedItems.length > 0
                      ? PlaceholderResolver.applySelectedItemsToDraft(
                          rawDraft,
                          businessCatalog,
                          effectiveSelectedItems,
                          effectiveInstantLanguage,
                        )
                      : rawDraft;
                  const draft =
                    editedInstantOverrides[idx] !== undefined
                      ? editedInstantOverrides[idx]
                      : personalizedDraft;
                  const tierBadge = SLOT_TIERS[idx]?.badge || 'Experience';
                  const isEditingThis = editingInstantIdx === idx;
                  const isCopiedThis = copiedInstantIdx === idx;

                  return (
                    <div
                      key={`${effectiveInstantLanguage}-${instantSeed}-${idx}`}
                      className={draftCardClass}
                      style={isClay3d ? { boxShadow: clayBoxShadow } : undefined}
                    >
                      <div
                        className={`flex flex-wrap items-center justify-between gap-2 ${
                          isSplitExec ? 'pb-2 border-b border-slate-100' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          {isBrutal3d && (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[#FB923C] border-2 border-slate-900 text-xs font-black text-slate-950 shrink-0">
                              {idx + 1}
                            </span>
                          )}
                          {isPulseLight && (
                            <span
                              className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold text-white shrink-0"
                              style={{ backgroundColor: templateAccentColor }}
                            >
                              {idx + 1}
                            </span>
                          )}
                          {isWarmEditorial && (
                            <span className="font-mono text-xs text-amber-700 font-bold shrink-0">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                          )}
                          {isCyber3d && (
                            <span className="font-mono text-xs text-cyan-400 shrink-0">
                              [{String(idx + 1).padStart(2, '0')}]
                            </span>
                          )}
                          <span
                            lang={effectiveInstantLanguage}
                            className={`text-[11px] font-semibold uppercase tracking-wider truncate ${
                              isBrutal3d
                                ? 'text-slate-900 font-black'
                                : isCyber3d
                                  ? 'text-cyan-200'
                                  : isDarkTemplate
                                    ? 'text-slate-400'
                                    : isWarmEditorial
                                      ? 'text-stone-600'
                                      : 'text-slate-500'
                            }`}
                          >
                            {instantUi.instantReviewCardLabel(idx + 1)}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${
                              isDarkTemplate
                                ? 'bg-slate-800 text-slate-300 border border-slate-700'
                                : isBrutal3d
                                  ? 'bg-[#FDE047] text-slate-900 border border-slate-900'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {tierBadge}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingInstantIdx(isEditingThis ? null : idx)}
                          className={`px-2.5 py-1 text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 ${
                            isClay3d ? 'rounded-xl' : 'rounded-lg'
                          } ${
                            isBrutal3d
                              ? isEditingThis
                                ? 'border-2 border-slate-900 bg-slate-900 text-white'
                                : 'border-2 border-slate-900 bg-white text-slate-900 font-bold hover:bg-slate-50'
                              : isEditingThis
                                ? 'border bg-slate-900 text-white border-slate-900'
                                : isDarkTemplate
                                  ? 'border border-slate-700 text-slate-300 hover:bg-slate-800'
                                  : 'border border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <Pencil className="w-3 h-3" />
                          <span>{isEditingThis ? 'Done' : 'Edit'}</span>
                        </button>
                      </div>

                      {isEditingThis ? (
                        <textarea
                          rows={4}
                          lang={effectiveInstantLanguage}
                          value={draft}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setEditedInstantOverrides((prev) => ({ ...prev, [idx]: nextVal }));
                            if (copiedInstantIdx === idx) setCopiedInstantIdx(null);
                          }}
                          className={`w-full rounded-xl p-3 text-sm sm:text-base review-text-multilingual resize-y ${
                            isDarkTemplate
                              ? 'bg-[#0F172A] text-white border border-blue-400'
                              : 'bg-white text-slate-900 border-2 border-slate-900'
                          }`}
                        />
                      ) : (
                        <p
                          lang={effectiveInstantLanguage}
                          className={`text-sm sm:text-[15px] leading-relaxed review-text-multilingual break-words ${
                            isDarkTemplate
                              ? 'text-slate-100'
                              : isWarmEditorial
                                ? 'text-stone-800'
                                : 'text-slate-800'
                          }`}
                        >
                          {draft}
                        </p>
                      )}

                      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isPreview || !draft.trim()}
                          title={
                            isPreview
                              ? 'Copy & Post on Google is disabled in Preview Mode'
                              : 'Copy review and open Google Review'
                          }
                          onClick={() => handleCopyAndOpenInstantReview(idx, draft)}
                          style={{
                            backgroundColor: isCopiedThis
                              ? '#0F766E'
                              : isBrutal3d
                                ? '#FF3D8B'
                                : templateAccentColor,
                            boxShadow: isBrutal3d ? '4px 4px 0px #0F172A' : undefined,
                          }}
                          className={`w-full sm:w-auto sm:flex-1 sm:min-w-[180px] min-h-[44px] px-4 py-2.5 text-white font-semibold text-sm hover:opacity-95 transition-all inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                            isClay3d
                              ? 'rounded-2xl'
                              : isBrutal3d
                                ? 'rounded-xl border-2 border-slate-900 font-extrabold active:translate-x-[1px] active:translate-y-[1px]'
                                : 'rounded-xl'
                          }`}
                        >
                          {isCopiedThis ? (
                            <>
                              <Check className="w-4 h-4" />
                              <span>{instantUi.copiedButton}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-4 h-4" />
                              <span>{instantUi.instantCopyAndOpenButton}</span>
                              <ExternalLink className="w-3.5 h-3.5 opacity-90" />
                            </>
                          )}
                        </button>

                        {isCopiedThis && !isPreview && (
                          <a
                            href={googleUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`w-full sm:w-auto min-h-[44px] px-4 py-2.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                              isDarkTemplate
                                ? 'border-emerald-500/40 bg-emerald-950/50 text-emerald-300'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            }`}
                          >
                            <span>{instantUi.instantOpenGoogleAgainButton}</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </>
            );
          })()
        )}
      </div>
    );

    if (isExpress) {
      return (
        <div className="bg-white rounded-3xl border border-teal-100 shadow-sm p-5 sm:p-7 space-y-5">
          {headerInner}
          {cardsBlock}
        </div>
      );
    }

    return (
      <div className="space-y-5">
        {isGlass3d || isCyber3d ? (
          <SpatialTilt maxTilt={4} scale={1.008} glare>
            {headerInner}
          </SpatialTilt>
        ) : (
          headerInner
        )}
        {cardsBlock}
      </div>
    );
  };

  const outerShellClass =
    activeTemplate === 'emoji_checklist_dark'
      ? 'min-h-screen bg-[#0B1221] text-slate-100 flex flex-col relative overflow-x-hidden'
      : activeTemplate === 'obsidian_cyber_3d'
        ? 'min-h-screen bg-[#060812] text-slate-100 flex flex-col relative overflow-x-hidden cyber-3d-grid'
        : activeTemplate === 'spatial_glass_3d'
          ? 'min-h-screen bg-gradient-to-br from-[#EEF2FF] via-[#F8FAFC] to-[#ECFEFF] text-slate-900 flex flex-col relative overflow-x-hidden'
          : activeTemplate === 'neo_brutal_3d'
            ? 'min-h-screen bg-[#FFFBEB] text-slate-950 flex flex-col relative overflow-x-hidden neo-brutal-dots'
            : activeTemplate === 'clay_soft_3d'
              ? 'min-h-screen bg-[#FFF1EE] text-slate-900 flex flex-col relative overflow-x-hidden'
              : activeTemplate === 'warm_editorial'
                ? 'min-h-screen bg-[#FAF7F2] text-stone-900 flex flex-col relative overflow-x-hidden'
                : activeTemplate === 'quick_tap_express'
                  ? 'min-h-screen bg-[#F0FDFA] text-slate-900 flex flex-col relative overflow-x-hidden'
                  : 'min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col relative overflow-x-hidden';

  const headerClass =
    activeTemplate === 'obsidian_cyber_3d'
      ? 'sticky top-0 z-30 bg-[#060812]/90 backdrop-blur-xl border-b border-cyan-500/25'
      : isDarkTemplate
        ? 'sticky top-0 z-30 bg-[#0B1221]/95 backdrop-blur-md border-b border-slate-800/80'
        : activeTemplate === 'neo_brutal_3d'
          ? 'sticky top-0 z-30 bg-[#FEF08A] border-b-2 border-slate-900'
          : activeTemplate === 'spatial_glass_3d'
            ? 'sticky top-0 z-30 bg-white/70 backdrop-blur-xl border-b border-white/80 shadow-xs'
            : activeTemplate === 'clay_soft_3d'
              ? 'sticky top-0 z-30 bg-[#FFF1EE]/90 backdrop-blur-md border-b border-rose-200/70'
              : activeTemplate === 'warm_editorial'
                ? 'sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-stone-200/80'
                : 'sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80';

  const renderLanguageSelectorBlock = (compact = false) => {
    if (isDarkTemplate) {
      return (
        <section
          className={
            compact
              ? 'pt-3'
              : activeTemplate === 'obsidian_cyber_3d'
                ? 'bg-[#0B1120]/90 rounded-2xl border border-cyan-500/30 shadow-[0_12px_32px_-12px_rgba(34,211,238,0.28)] p-5 sm:p-6'
                : 'bg-[#131C31] rounded-2xl border border-slate-800 p-5 sm:p-6'
          }
        >
          <div className="mb-3">
            <h2 className="text-sm sm:text-base font-semibold text-white review-text-multilingual">
              {formUi.languageSelectorLabel}
            </h2>
            {!compact && (
              <p className="text-xs text-slate-400 mt-0.5 review-text-multilingual">
                {formUi.languageSelectorHint}
              </p>
            )}
          </div>
          <div
            role="radiogroup"
            aria-label="Review Language"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2"
          >
            {visibleLanguageOptions.map((lang) => {
              const active = selectedLanguage === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelectedLanguage(lang.id)}
                  style={
                    active
                      ? {
                          borderColor:
                            activeTemplate === 'obsidian_cyber_3d' ? '#22D3EE' : templateAccentColor,
                          backgroundColor:
                            activeTemplate === 'obsidian_cyber_3d'
                              ? 'rgba(34, 211, 238, 0.16)'
                              : `${templateAccentColor}26`,
                        }
                      : undefined
                  }
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                    active
                      ? 'text-white font-semibold ring-1 ring-cyan-400/50'
                      : 'bg-[#0F172A] border-slate-700/80 text-slate-300 hover:border-slate-500 hover:text-white'
                  }`}
                >
                  <span lang={lang.id} className="text-sm font-semibold leading-snug">
                    {lang.nativeLabel}
                  </span>
                  {!compact && lang.id !== 'en' && lang.id !== 'hinglish' && lang.englishLabel && (
                    <span className="text-[11px] text-slate-400 font-normal mt-0.5">
                      {lang.englishLabel}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      );
    }

    return (
      <section
        className={
          compact
            ? 'pt-2'
            : activeTemplate === 'warm_editorial'
              ? 'bg-[#FFFDF9] rounded-2xl border border-stone-200/90 shadow-xs p-5 sm:p-6'
              : activeTemplate === 'neo_brutal_3d'
                ? 'bg-white rounded-2xl border-2 border-slate-900 shadow-[5px_5px_0px_#0F172A] p-5 sm:p-6'
                : activeTemplate === 'spatial_glass_3d'
                  ? 'bg-white/75 backdrop-blur-xl rounded-3xl border border-white/90 shadow-[0_18px_40px_-16px_rgba(79,70,229,0.2),inset_0_1px_0_rgba(255,255,255,0.95)] p-5 sm:p-6'
                  : activeTemplate === 'clay_soft_3d'
                    ? 'bg-white rounded-[26px] border border-rose-100 shadow-[12px_12px_24px_rgba(244,63,94,0.1),-6px_-6px_16px_rgba(255,255,255,0.95),inset_0_-3px_8px_rgba(244,63,94,0.06)] p-5 sm:p-6'
                    : 'bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6'
        }
      >
        <div className="mb-3">
          <h2 className="text-sm sm:text-base font-semibold text-slate-900 review-text-multilingual">
            {formUi.languageSelectorLabel}
          </h2>
          {!compact && (
            <p className="text-xs text-slate-500 mt-0.5 review-text-multilingual">
              {formUi.languageSelectorHint}
            </p>
          )}
        </div>

        <div
          role="radiogroup"
          aria-label="Review Language"
          className="grid grid-cols-2 sm:grid-cols-4 gap-2"
        >
          {visibleLanguageOptions.map((lang) => {
            const active = selectedLanguage === lang.id;
            return (
              <button
                key={lang.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setSelectedLanguage(lang.id)}
                style={
                  active
                    ? {
                        borderColor: templateAccentColor,
                        backgroundColor: `${templateAccentColor}12`,
                        color: secondaryColor,
                      }
                    : undefined
                }
                className={`min-h-[48px] px-3 py-2 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                  active
                    ? 'font-semibold ring-1'
                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span lang={lang.id} className="text-sm font-semibold leading-snug">
                  {lang.nativeLabel}
                </span>
                {!compact && lang.id !== 'en' && lang.id !== 'hinglish' && lang.englishLabel && (
                  <span className="text-[11px] text-slate-500 font-normal mt-0.5">
                    {lang.englishLabel}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>
    );
  };

  const renderEmojiRatingSection = (question: FeedbackQuestion) => {
    const loc = getLocQ(question);
    const faces = mapOptionsToFiveFaces(question.options);
    const currentSelection = answers[question.id]?.[0] || '';
    const activeFace = faces.find((f) => f.optionValue === currentSelection) ?? null;

    return (
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2
            style={questionTextStyle}
            lang={selectedLanguage}
            className={`text-base sm:text-lg font-semibold review-text-multilingual ${
              isDarkTemplate ? 'text-white' : 'text-slate-900'
            }`}
          >
            {loc.prompt}
          </h2>
          {question.required && (
            <span
              className={`text-[11px] font-medium shrink-0 ${
                isDarkTemplate ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {formUi.requiredLabel}
            </span>
          )}
        </div>

        <div className="grid grid-cols-5 gap-2 sm:gap-3 pt-1">
          {faces.map((face, faceIdx) => {
            const isSelected = currentSelection === face.optionValue;
            const localizedOptLabel =
              loc.options.find((opt) => opt.canonicalValue === face.optionValue)?.displayLabel ||
              formUi.ratingLabels[faceIdx] ||
              face.shortLabel;
            return (
              <div key={`${face.sentimentRank}-${face.optionValue}`} className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => toggleOption(question.id, face.optionValue, 'single')}
                  aria-label={`${localizedOptLabel}`}
                  aria-pressed={isSelected}
                  style={
                    isSelected
                      ? {
                          backgroundColor: templateAccentColor,
                          boxShadow: `0 8px 20px -6px ${templateAccentColor}80`,
                        }
                      : undefined
                  }
                  className={`relative w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center text-2xl sm:text-[28px] transition-all cursor-pointer select-none ${
                    isSelected
                      ? 'scale-105 text-white'
                      : isDarkTemplate
                        ? 'bg-[#1B2742] hover:bg-[#233254] border border-slate-700/70'
                        : 'bg-slate-100/90 hover:bg-slate-200/80 border border-slate-200/70'
                  }`}
                >
                  <span role="img" aria-hidden="true" className="leading-none">
                    {face.emoji}
                  </span>
                  {isSelected && (
                    <span
                      className={`absolute -top-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center shadow-xs ${
                        isDarkTemplate
                          ? 'bg-white text-blue-600'
                          : 'bg-white text-blue-600 border border-blue-100'
                      }`}
                    >
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </button>
                <span
                  lang={selectedLanguage}
                  className={`text-[11px] sm:text-xs font-semibold text-center leading-tight min-h-[16px] transition-opacity review-text-multilingual ${
                    isSelected ? 'opacity-100' : 'opacity-0'
                  }`}
                  style={isSelected ? { color: isDarkTemplate ? '#60A5FA' : templateAccentColor } : undefined}
                >
                  {localizedOptLabel}
                </span>
              </div>
            );
          })}
        </div>
        {!activeFace && (
          <p className={`text-xs review-text-multilingual ${isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}`}>
            {formUi.tapExpressionLabel}
          </p>
        )}
      </div>
    );
  };

  const renderRatingOrBooleanControl = (
    question: FeedbackQuestion,
    loc: { options: Array<{ canonicalValue: string; displayLabel: string }> },
    dark = false,
  ) => {
    const selectedValues = answers[question.id] ?? [];

    if (question.type === 'rating') {
      const baseOptions =
        loc.options.length > 0
          ? loc.options
          : ['Excellent', 'Very Good', 'Good', 'Average', 'Okay'].map((v) => ({
              canonicalValue: v,
              displayLabel: v,
            }));
      const isDescending = /excellent|amazing|outstanding|wonderful/i.test(
        baseOptions[0]?.canonicalValue || '',
      );
      const starOptions = isDescending ? [...baseOptions].reverse() : baseOptions;
      const activeIdx = starOptions.findIndex((o) => selectedValues.includes(o.canonicalValue));

      return (
        <div className="space-y-2.5">
          <div className="grid grid-cols-5 gap-2">
            {starOptions.map((optItem, idx) => {
              const starNumber = idx + 1;
              const isSelected = selectedValues.includes(optItem.canonicalValue);
              const isLit = activeIdx >= 0 && idx <= activeIdx;
              return (
                <button
                  key={optItem.canonicalValue}
                  type="button"
                  onClick={() => toggleOption(question.id, optItem.canonicalValue, 'single')}
                  aria-pressed={isSelected}
                  className={`min-h-[54px] px-1.5 py-2 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer review-text-multilingual ${
                    isSelected
                      ? dark
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-amber-50 border-amber-400 text-amber-900 shadow-xs'
                      : dark
                        ? 'bg-slate-900/60 border-slate-700 text-slate-400 hover:border-amber-400/50'
                        : 'bg-slate-50/70 border-slate-200 text-slate-600 hover:bg-amber-50/40 hover:border-amber-300'
                  }`}
                >
                  <div className="flex items-center gap-0.5">
                    <Star
                      className={`w-5 h-5 ${
                        isLit ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                      }`}
                    />
                    <span className="text-[11px] font-bold">{starNumber}</span>
                  </div>
                  <span
                    lang={selectedLanguage}
                    className="text-[10px] sm:text-[11px] font-medium leading-tight text-center line-clamp-1"
                  >
                    {optItem.displayLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    const booleanOptions =
      loc.options.length > 0
        ? loc.options.slice(0, 2)
        : [
            { canonicalValue: 'Yes', displayLabel: 'Yes' },
            { canonicalValue: 'No', displayLabel: 'No' },
          ];

    return (
      <div className="grid grid-cols-2 gap-2.5">
        {booleanOptions.map((optItem, idx) => {
          const isSelected = selectedValues.includes(optItem.canonicalValue);
          const isPositive = idx === 0;
          return (
            <button
              key={optItem.canonicalValue}
              type="button"
              onClick={() => toggleOption(question.id, optItem.canonicalValue, 'single')}
              aria-pressed={isSelected}
              style={
                isSelected
                  ? {
                      backgroundColor: isPositive ? primaryColor : '#334155',
                      borderColor: isPositive ? primaryColor : '#334155',
                      color: '#FFFFFF',
                    }
                  : undefined
              }
              className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer review-text-multilingual ${
                isSelected
                  ? 'shadow-xs'
                  : dark
                    ? 'bg-slate-900/60 border-slate-700 text-slate-300 hover:border-slate-500'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {isSelected && <Check className="w-4 h-4 shrink-0" />}
              <span lang={selectedLanguage}>{optItem.displayLabel}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const renderChecklistQuestionSection = (question: FeedbackQuestion) => {
    const loc = getLocQ(question);
    const selectedValues = answers[question.id] ?? [];
    const mode = (question.type === 'single' || question.type === 'rating' || question.type === 'boolean') ? 'single' : 'multiple';

    return (
      <div key={question.id} className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <h2
            style={questionTextStyle}
            lang={selectedLanguage}
            className={`text-base font-semibold review-text-multilingual ${
              isDarkTemplate ? 'text-white' : 'text-slate-900'
            }`}
          >
            {loc.prompt}
          </h2>
          <span
            className={`text-[11px] whitespace-nowrap shrink-0 ${
              isDarkTemplate ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {question.required ? formUi.requiredLabel : formUi.optionalLabel}
            {question.type === 'multiple' ? ` · ${formUi.selectMultipleLabel}` : ''}
          </span>
        </div>

        {question.type === 'rating' || question.type === 'boolean' ? (
          renderRatingOrBooleanControl(question, loc, isDarkTemplate)
        ) : (
        <div
          className={`divide-y ${
            isDarkTemplate ? 'divide-slate-800/90 border-t border-b border-slate-800/90' : 'divide-slate-200/80 border-t border-b border-slate-200/80'
          }`}
        >
          {loc.options.map((optItem) => {
            const isSelected = selectedValues.includes(optItem.canonicalValue);
            return (
              <button
                key={optItem.canonicalValue}
                type="button"
                onClick={() => toggleOption(question.id, optItem.canonicalValue, mode)}
                aria-pressed={isSelected}
                className={`w-full min-h-[48px] py-3 px-1 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                  isDarkTemplate
                    ? 'hover:bg-white/[0.03]'
                    : 'hover:bg-slate-50/80'
                }`}
              >
                <span
                  lang={selectedLanguage}
                  className={`text-sm sm:text-[15px] leading-snug review-text-multilingual ${
                    isSelected
                      ? isDarkTemplate
                        ? 'text-white font-medium'
                        : 'text-slate-950 font-medium'
                      : isDarkTemplate
                        ? 'text-slate-300'
                        : 'text-slate-600'
                  }`}
                >
                  {optItem.displayLabel}
                </span>

                <span
                  className={`w-6 h-6 rounded-full shrink-0 flex items-center justify-center transition-all ${
                    isSelected
                      ? 'bg-[#22C55E] text-white shadow-xs'
                      : isDarkTemplate
                        ? 'border-2 border-slate-600 bg-transparent'
                        : 'border-2 border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
              </button>
            );
          })}
        </div>
        )}
      </div>
    );
  };

  const renderFeedbackFormBody = () => {
    // 1. Pulse Light OR Midnight Dark (Emoji + Checklist template modeled faithfully on user design)
    if (isEmojiChecklist) {
      const { ratingQuestion, checklistQuestions, textQuestions } = classifiedQuestions;
      return (
        <form onSubmit={handleGenerateSubmit} className="space-y-5">
          <div
            className={`rounded-3xl p-5 sm:p-8 space-y-6 ${
              isDarkTemplate
                ? 'bg-[#131C31] border border-slate-800/90 shadow-2xl'
                : 'bg-white border border-slate-200/90 shadow-sm'
            }`}
          >
            {/* Top card headline */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-medium">
                <span className={isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}>
                  {profile.name}
                </span>
                <span aria-hidden="true" className={isDarkTemplate ? 'text-slate-600' : 'text-slate-300'}>
                  ·
                </span>
                <span className={isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}>
                  {profile.category}
                </span>
              </div>
              <h1
                className={`text-2xl sm:text-[28px] font-display font-bold tracking-tight ${
                  isDarkTemplate ? 'text-white' : 'text-slate-950'
                }`}
              >
                {formUi.shareFeedbackHeading}
              </h1>
              {(profile.branding?.welcomeMessage || selectedLanguage !== 'en') && (
                <p
                  className={`text-xs sm:text-sm leading-relaxed ${
                    isDarkTemplate ? 'text-slate-300' : 'text-slate-600'
                  }`}
                >
                  {localizeWelcomeMessage(
                    profile.branding?.welcomeMessage,
                    profile.name,
                    selectedLanguage,
                  )}
                </p>
              )}
            </div>

            {/* Compact Language Selector */}
            {renderLanguageSelectorBlock(true)}

            <StarRatingSelector
            value={selectedStarRating}
            onChange={handleSelectStarRating}
            language={selectedLanguage}
            activeTemplate={activeTemplate}
            accentColor={templateAccentColor}
          />

            {canShowFeedbackQuestions && (
              <>
            {/* Secondary emoji rating hidden once 5-Star Rating is selected */}
            {ratingQuestion && selectedStarRating === null && renderEmojiRatingSection(ratingQuestion)}

            {/* All remaining selection / highlight questions rendered as clean checklist rows */}
            {checklistQuestions.map((question) => renderChecklistQuestionSection(question))}

            {/* All text questions rendered as bordered optional comment box */}
            {textQuestions.map((question) => {
              const loc = getLocQ(question);
              return (
                <div key={question.id} className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <label
                      htmlFor={`comment-${question.id}`}
                      style={questionTextStyle}
                      lang={selectedLanguage}
                      className={`text-base font-semibold review-text-multilingual ${
                        isDarkTemplate ? 'text-white' : 'text-slate-900'
                      }`}
                    >
                      {loc.prompt}
                    </label>
                    {question.required && (
                      <span
                        className={`text-[11px] ${
                          isDarkTemplate ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {formUi.requiredLabel}
                      </span>
                    )}
                  </div>
                  <textarea
                    id={`comment-${question.id}`}
                    rows={3}
                    lang={selectedLanguage}
                    value={textInputs[question.id] ?? ''}
                    onChange={(e) => {
                      markFormStarted();
                      setValidationError(null);
                      setTextInputs((prev) => ({ ...prev, [question.id]: e.target.value }));
                    }}
                    placeholder={loc.placeholder || formUi.textAreaPlaceholderDefault}
                    className={`w-full rounded-xl px-4 py-3 text-sm sm:text-base focus:outline-none focus:ring-2 review-text-multilingual ${
                      isDarkTemplate
                        ? 'bg-[#0F172A] border border-slate-700/80 text-white placeholder:text-slate-500 focus:ring-blue-500/40'
                        : 'bg-white border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:ring-blue-500/20'
                    }`}
                  />
                </div>
              );
            })}

            {(validationError || generateError) && (
              <div
                role="alert"
                className={`rounded-xl px-4 py-3 text-sm ${
                  isDarkTemplate
                    ? 'border border-red-500/40 bg-red-950/50 text-red-200'
                    : 'border border-red-200 bg-red-50 text-red-700'
                }`}
              >
                {validationError || generateError}
              </div>
            )}

            {/* Primary CTA + Refresh Countdown */}
            <div className="pt-1 space-y-2.5">
              {hasReachedGenerationLimit && quotaResetAt > nowMs && (
                <div
                  className={`rounded-xl px-4 py-3 text-xs sm:text-sm flex items-center justify-between gap-2 ${
                    isDarkTemplate
                      ? 'bg-amber-950/40 border border-amber-500/30 text-amber-200'
                      : 'bg-amber-50 border border-amber-200 text-amber-900'
                  }`}
                >
                  <span>5/5 review drafts generated</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
                    <Clock className="w-3.5 h-3.5" />
                    Refreshes in {countdownText}
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={isPreview || isGenerating || (hasReachedGenerationLimit && quotaResetAt > nowMs)}
                title={isPreview ? 'Review generation is disabled in Preview Mode' : undefined}
                style={{ backgroundColor: templateAccentColor }}
                className="w-full min-h-[52px] px-6 py-3.5 rounded-2xl text-white font-semibold text-base shadow-sm hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span className="review-text-multilingual">{formUi.generatingReviewButton}</span>
                  </>
                ) : hasReachedGenerationLimit && quotaResetAt > nowMs ? (
                  <span>Limit Reached · Refreshes in {countdownText}</span>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span className="review-text-multilingual">{formUi.generateReviewButton}</span>
                  </>
                )}
              </button>
            </div>
              </>
            )}
          </div>
        </form>
      );
    }

    // 2. Warm Hospitality · Editorial
    if (activeTemplate === 'warm_editorial') {
      return (
        <form onSubmit={handleGenerateSubmit} className="space-y-6">
          <div className="bg-[#FFFDF9] rounded-2xl border border-stone-200/90 shadow-xs p-6 sm:p-8 text-center space-y-3">
            <div className="flex justify-center">
              <BusinessLogo
                src={profile.logoDataUrl}
                name={profile.name}
                primaryColor={primaryColor}
                sizeClass="w-14 h-14"
              />
            </div>
            <p className="text-xs font-medium tracking-wide uppercase text-stone-500">
              {profile.category}
            </p>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-stone-900 tracking-tight">
              {profile.name}
            </h1>
            <p className="text-sm text-stone-600 max-w-lg mx-auto leading-relaxed">
              {profile.branding?.welcomeMessage || selectedLanguage !== 'en'
                ? localizeWelcomeMessage(
                    profile.branding?.welcomeMessage,
                    profile.name,
                    selectedLanguage,
                  )
                : 'Tell us how your visit felt in a few thoughtful taps.'}
            </p>
          </div>

          {renderLanguageSelectorBlock(false)}

          <StarRatingSelector
            value={selectedStarRating}
            onChange={handleSelectStarRating}
            language={selectedLanguage}
            activeTemplate={activeTemplate}
            accentColor={templateAccentColor}
          />

          {canShowFeedbackQuestions && (
            <>
          {personalizedQuestions.map((question, qIndex) => {
            const loc = getLocQ(question);
            return (
              <section
                key={question.id}
                className="bg-[#FFFDF9] rounded-2xl border border-stone-200/90 shadow-xs p-5 sm:p-7"
              >
                <div className="flex items-baseline justify-between gap-3 mb-4">
                  <h2 style={questionTextStyle} lang={selectedLanguage} className="text-base sm:text-lg font-semibold text-stone-900 flex items-baseline gap-2.5 review-text-multilingual">
                    <span className="font-mono text-xs text-amber-700 font-bold">
                      {String(qIndex + 1).padStart(2, '0')}
                    </span>
                    <span>{loc.prompt}</span>
                  </h2>
                  <span className="text-xs text-stone-500 whitespace-nowrap shrink-0">
                    {question.required ? formUi.requiredLabel : formUi.optionalLabel}
                  </span>
                </div>

                {question.type === 'text' ? (
                  <textarea
                    rows={3}
                    lang={selectedLanguage}
                    value={textInputs[question.id] ?? ''}
                    onChange={(e) => {
                      markFormStarted();
                      setValidationError(null);
                      setTextInputs((prev) => ({ ...prev, [question.id]: e.target.value }));
                    }}
                    placeholder={loc.placeholder || formUi.textAreaPlaceholderDefault}
                    className="w-full rounded-xl border border-stone-200 bg-stone-50/60 px-4 py-3 text-sm sm:text-base text-stone-900 placeholder:text-stone-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-700/20 review-text-multilingual"
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {loc.options.map((optItem) => {
                      const isSelected = (answers[question.id] ?? []).includes(optItem.canonicalValue);
                      return (
                        <button
                          key={optItem.canonicalValue}
                          type="button"
                          onClick={() =>
                            toggleOption(
                              question.id,
                              optItem.canonicalValue,
                              (question.type === 'single' || question.type === 'rating' || question.type === 'boolean') ? 'single' : 'multiple',
                            )
                          }
                          style={
                            isSelected
                              ? {
                                  backgroundColor: primaryColor,
                                  borderColor: primaryColor,
                                  color: '#FFFFFF',
                                }
                              : undefined
                          }
                          className={`min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium border text-left transition-all cursor-pointer flex items-center justify-between gap-2 review-text-multilingual ${
                            isSelected
                              ? 'shadow-xs'
                              : 'bg-white border-stone-200 text-stone-700 hover:border-stone-300 hover:bg-stone-50'
                          }`}
                        >
                          <span lang={selectedLanguage}>{optItem.displayLabel}</span>
                          {isSelected && <Check className="w-4 h-4 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}

          {(validationError || generateError) && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {validationError || generateError}
            </div>
          )}

          <div>
            <button
              type="submit"
              disabled={isPreview || isGenerating || (hasReachedGenerationLimit && quotaResetAt > nowMs)}
              title={isPreview ? 'Review generation is disabled in Preview Mode' : undefined}
              style={{ backgroundColor: primaryColor }}
              className="w-full min-h-[52px] px-6 py-3.5 rounded-xl text-white font-semibold text-base shadow-sm hover:opacity-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="review-text-multilingual">{formUi.generatingReviewButton}</span>
                </>
              ) : hasReachedGenerationLimit && quotaResetAt > nowMs ? (
                <span>Limit Reached · Refreshes in {countdownText}</span>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span className="review-text-multilingual">{formUi.generateReviewButton}</span>
                </>
              )}
            </button>
          </div>
            </>
          )}
        </form>
      );
    }

    // 3. Split Executive · Structured Grid
    if (activeTemplate === 'split_executive') {
      return (
        <form onSubmit={handleGenerateSubmit} className="space-y-4">
          <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-7 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-mono uppercase tracking-wider text-slate-400">
                {profile.category}
              </p>
              <h1 className="text-xl sm:text-2xl font-display font-bold mt-1 truncate">
                {profile.name}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5 leading-relaxed">
                {profile.branding?.welcomeMessage || selectedLanguage !== 'en'
                  ? localizeWelcomeMessage(
                      profile.branding?.welcomeMessage,
                      profile.name,
                      selectedLanguage,
                    )
                  : 'Select your responses below to generate a concise review.'}
              </p>
            </div>
            <BusinessLogo
              src={profile.logoDataUrl}
              name={profile.name}
              primaryColor={primaryColor}
              sizeClass="w-14 h-14 shrink-0"
            />
          </div>

          {renderLanguageSelectorBlock(false)}

          <StarRatingSelector
            value={selectedStarRating}
            onChange={handleSelectStarRating}
            language={selectedLanguage}
            activeTemplate={activeTemplate}
            accentColor={templateAccentColor}
          />

          {canShowFeedbackQuestions && (
            <>
          {personalizedQuestions.map((question, qIndex) => {
            const loc = getLocQ(question);
            return (
              <section
                key={question.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6"
              >
                <div className="flex items-baseline justify-between gap-2 mb-3.5 pb-2.5 border-b border-slate-100">
                  <h2 style={questionTextStyle} lang={selectedLanguage} className="text-sm sm:text-base font-bold text-slate-900 review-text-multilingual">
                    {qIndex + 1}. {loc.prompt}
                  </h2>
                  <span className="text-[11px] font-medium text-slate-500 shrink-0">
                    {question.required ? formUi.requiredLabel : formUi.optionalLabel}
                  </span>
                </div>

                {question.type === 'text' ? (
                  <textarea
                    rows={3}
                    lang={selectedLanguage}
                    value={textInputs[question.id] ?? ''}
                    onChange={(e) => {
                      markFormStarted();
                      setValidationError(null);
                      setTextInputs((prev) => ({ ...prev, [question.id]: e.target.value }));
                    }}
                    placeholder={loc.placeholder || formUi.textAreaPlaceholderDefault}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 review-text-multilingual"
                  />
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {loc.options.map((optItem) => {
                      const isSelected = (answers[question.id] ?? []).includes(optItem.canonicalValue);
                      return (
                        <button
                          key={optItem.canonicalValue}
                          type="button"
                          onClick={() =>
                            toggleOption(
                              question.id,
                              optItem.canonicalValue,
                              (question.type === 'single' || question.type === 'rating' || question.type === 'boolean') ? 'single' : 'multiple',
                            )
                          }
                          style={
                            isSelected
                              ? {
                                  backgroundColor: '#0F172A',
                                  borderColor: '#0F172A',
                                  color: '#FFFFFF',
                                }
                              : undefined
                          }
                          className={`min-h-[44px] px-3.5 py-2 rounded-lg text-sm font-medium border text-left transition-colors cursor-pointer flex items-center gap-2.5 review-text-multilingual ${
                            isSelected
                              ? ''
                              : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-white hover:border-slate-300'
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
                              isSelected ? 'bg-teal-500 border-teal-500 text-white' : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                          </span>
                          <span lang={selectedLanguage} className="truncate">{optItem.displayLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}

          {(validationError || generateError) && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {validationError || generateError}
            </div>
          )}

          <button
            type="submit"
            disabled={isPreview || isGenerating || (hasReachedGenerationLimit && quotaResetAt > nowMs)}
            title={isPreview ? 'Review generation is disabled in Preview Mode' : undefined}
            style={{ backgroundColor: primaryColor }}
            className="w-full min-h-[50px] px-6 py-3.5 rounded-xl text-white font-semibold text-base shadow-sm hover:opacity-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="review-text-multilingual">{formUi.generatingReviewButton}</span>
              </>
            ) : hasReachedGenerationLimit && quotaResetAt > nowMs ? (
              <span>Limit Reached · Refreshes in {countdownText}</span>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span className="review-text-multilingual">{formUi.generateReviewButton}</span>
              </>
            )}
          </button>
            </>
          )}
        </form>
      );
    }

    // 4. Express Check-In · 15-Sec Tap
    if (activeTemplate === 'quick_tap_express') {
      return (
        <form onSubmit={handleGenerateSubmit} className="bg-white rounded-3xl border border-teal-100 shadow-sm p-5 sm:p-7 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <BusinessLogo
              src={profile.logoDataUrl}
              name={profile.name}
              primaryColor={primaryColor}
              sizeClass="w-11 h-11"
            />
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-display font-bold text-slate-900 truncate">
                {profile.name}
              </h1>
              <p className="text-xs text-slate-500">
                {formUi.quickCheckinBadge} · {profile.category}
              </p>
            </div>
          </div>

          {renderLanguageSelectorBlock(true)}

          <StarRatingSelector
            value={selectedStarRating}
            onChange={handleSelectStarRating}
            language={selectedLanguage}
            activeTemplate={activeTemplate}
            accentColor={templateAccentColor}
          />

          {canShowFeedbackQuestions && (
            <>
          {personalizedQuestions.map((question) => {
            const loc = getLocQ(question);
            return (
              <div key={question.id} className="space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 style={questionTextStyle} lang={selectedLanguage} className="text-sm sm:text-base font-semibold text-slate-900 review-text-multilingual">
                    {loc.prompt}
                  </h2>
                  {question.required && (
                    <span className="text-[11px] font-medium text-teal-700 shrink-0">{formUi.requiredLabel}</span>
                  )}
                </div>

                {question.type === 'text' ? (
                  <textarea
                    rows={2}
                    lang={selectedLanguage}
                    value={textInputs[question.id] ?? ''}
                    onChange={(e) => {
                      markFormStarted();
                      setValidationError(null);
                      setTextInputs((prev) => ({ ...prev, [question.id]: e.target.value }));
                    }}
                    placeholder={loc.placeholder || formUi.textAreaPlaceholderDefault}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-700/15 review-text-multilingual"
                  />
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {loc.options.map((optItem) => {
                      const isSelected = (answers[question.id] ?? []).includes(optItem.canonicalValue);
                      return (
                        <button
                          key={optItem.canonicalValue}
                          type="button"
                          onClick={() =>
                            toggleOption(
                              question.id,
                              optItem.canonicalValue,
                              (question.type === 'single' || question.type === 'rating' || question.type === 'boolean') ? 'single' : 'multiple',
                            )
                          }
                          style={
                            isSelected
                              ? {
                                  backgroundColor: primaryColor,
                                  borderColor: primaryColor,
                                  color: '#FFFFFF',
                                }
                              : undefined
                          }
                          className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium border transition-colors cursor-pointer flex items-center gap-1.5 review-text-multilingual ${
                            isSelected
                              ? 'shadow-xs'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                          }`}
                        >
                          {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span lang={selectedLanguage}>{optItem.displayLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {(validationError || generateError) && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {validationError || generateError}
            </div>
          )}

          <button
            type="submit"
            disabled={isPreview || isGenerating || (hasReachedGenerationLimit && quotaResetAt > nowMs)}
            title={isPreview ? 'Review generation is disabled in Preview Mode' : undefined}
            style={{ backgroundColor: primaryColor }}
            className="w-full min-h-[50px] px-6 py-3.5 rounded-2xl text-white font-semibold text-base shadow-sm hover:opacity-95 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="review-text-multilingual">{formUi.generatingReviewButton}</span>
              </>
            ) : hasReachedGenerationLimit && quotaResetAt > nowMs ? (
              <span>Limit Reached · Refreshes in {countdownText}</span>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span className="review-text-multilingual">{formUi.generateReviewButton}</span>
              </>
            )}
          </button>
            </>
          )}
        </form>
      );
    }

    // 5. 3D Spatial Glass Prism (interactive tilt + translucent liquid layers)
    if (activeTemplate === 'spatial_glass_3d') {
      return (
        <form onSubmit={handleGenerateSubmit} className="space-y-6 relative">
          <SpatialTilt maxTilt={5} scale={1.01} glare>
            <div className="relative rounded-3xl bg-white/75 backdrop-blur-xl border border-white/90 shadow-[0_24px_48px_-18px_rgba(79,70,229,0.22),inset_0_1px_0_rgba(255,255,255,0.95)] p-5 sm:p-7 overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full blur-3xl opacity-30"
                style={{ backgroundColor: primaryColor }}
              />
              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-start gap-4 min-w-0">
                  <BusinessLogo
                    src={profile.logoDataUrl}
                    name={profile.name}
                    primaryColor={primaryColor}
                    sizeClass="w-12 h-12 sm:w-14 sm:h-14"
                  />
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-indigo-500/10 border border-indigo-200/80 text-[11px] font-semibold text-indigo-700 mb-1.5">
                      Interactive 3D Feedback
                    </span>
                    <h1
                      className="text-xl sm:text-2xl font-display font-bold tracking-tight"
                      style={{ color: secondaryColor }}
                    >
                      {profile.name}
                    </h1>
                    <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                      {profile.branding?.welcomeMessage || selectedLanguage !== 'en'
                        ? localizeWelcomeMessage(
                            profile.branding?.welcomeMessage,
                            profile.name,
                            selectedLanguage,
                          )
                        : 'Tap the floating cards below to compose your personalised review draft.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </SpatialTilt>

          {renderLanguageSelectorBlock(false)}

          <StarRatingSelector
            value={selectedStarRating}
            onChange={handleSelectStarRating}
            language={selectedLanguage}
            activeTemplate={activeTemplate}
            accentColor={templateAccentColor}
          />

          {canShowFeedbackQuestions && (
            <>
          {personalizedQuestions.map((question, qIndex) => {
            const loc = getLocQ(question);
            return (
              <SpatialTilt key={question.id} maxTilt={3.5} scale={1.006} glare>
                <section className="rounded-3xl bg-white/75 backdrop-blur-xl border border-white/90 shadow-[0_20px_40px_-18px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.95)] p-5 sm:p-6">
                  <div className="flex items-baseline justify-between gap-3 mb-4">
                    <h2 style={questionTextStyle} lang={selectedLanguage} className="text-base font-semibold text-slate-900 review-text-multilingual">
                      <span className="text-indigo-500 mr-2 font-mono text-xs">{String(qIndex + 1).padStart(2, '0')}</span>
                      {loc.prompt}
                    </h2>
                    {question.required && (
                      <span className="text-xs font-medium text-indigo-600 shrink-0">{formUi.requiredLabel}</span>
                    )}
                  </div>

                  {question.type === 'text' ? (
                    <textarea
                      rows={3}
                      lang={selectedLanguage}
                      value={textInputs[question.id] ?? ''}
                      onChange={(e) => {
                        markFormStarted();
                        setValidationError(null);
                        setTextInputs((prev) => ({ ...prev, [question.id]: e.target.value }));
                      }}
                      placeholder={loc.placeholder || formUi.textAreaPlaceholderDefault}
                      className="w-full rounded-2xl border border-indigo-100 bg-white/80 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 review-text-multilingual"
                    />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {loc.options.map((optItem) => {
                        const isSelected = (answers[question.id] ?? []).includes(optItem.canonicalValue);
                        return (
                          <button
                            key={optItem.canonicalValue}
                            type="button"
                            onClick={() =>
                              toggleOption(
                                question.id,
                                optItem.canonicalValue,
                                (question.type === 'single' || question.type === 'rating' || question.type === 'boolean') ? 'single' : 'multiple',
                              )
                            }
                            style={
                              isSelected
                                ? {
                                    background: `linear-gradient(135deg, ${primaryColor}, #6366F1)`,
                                    borderColor: 'transparent',
                                    boxShadow: '0 10px 20px -8px rgba(79, 70, 229, 0.45)',
                                  }
                                : undefined
                            }
                            className={`min-h-[46px] px-4 py-2.5 rounded-2xl text-left text-sm font-medium border transition-all duration-200 flex items-center justify-between gap-2 cursor-pointer review-text-multilingual ${
                              isSelected
                                ? 'text-white -translate-y-0.5'
                                : 'bg-white/85 border-indigo-100/90 text-slate-700 hover:bg-white hover:-translate-y-0.5 shadow-xs'
                            }`}
                          >
                            <span lang={selectedLanguage}>{optItem.displayLabel}</span>
                            {isSelected && <Check className="w-4 h-4 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              </SpatialTilt>
            );
          })}

          {(validationError || generateError) && (
            <div role="alert" className="rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-sm text-red-700">
              {validationError || generateError}
            </div>
          )}

          <button
            type="submit"
            disabled={isPreview || isGenerating || (hasReachedGenerationLimit && quotaResetAt > nowMs)}
            title={isPreview ? 'Review generation is disabled in Preview Mode' : undefined}
            style={{
              background: `linear-gradient(135deg, ${primaryColor}, #4F46E5)`,
              boxShadow: '0 18px 34px -10px rgba(79, 70, 229, 0.45), inset 0 1px 0 rgba(255,255,255,0.35)',
            }}
            className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl text-white font-semibold text-base hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="review-text-multilingual">{formUi.generatingReviewButton}</span>
              </>
            ) : hasReachedGenerationLimit && quotaResetAt > nowMs ? (
              <span>Limit Reached · Refreshes in {countdownText}</span>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span className="review-text-multilingual">{formUi.generateReviewButton}</span>
              </>
            )}
          </button>
            </>
          )}
        </form>
      );
    }

    // 6. Neo-Brutalism 3D Pop (bold hard-shadow blocks with physical press-down depth)
    if (activeTemplate === 'neo_brutal_3d') {
      return (
        <form onSubmit={handleGenerateSubmit} className="space-y-6">
          <div className="bg-white rounded-2xl border-2 border-slate-900 shadow-[6px_6px_0px_#0F172A] p-5 sm:p-7">
            <div className="flex items-start gap-4">
              <BusinessLogo
                src={profile.logoDataUrl}
                name={profile.name}
                primaryColor={primaryColor}
                sizeClass="w-12 h-12 sm:w-14 sm:h-14"
              />
              <div className="min-w-0">
                <span className="inline-block px-2 py-0.5 bg-[#FDE047] border-2 border-slate-900 text-[10px] font-black uppercase tracking-wider text-slate-900 mb-2 shadow-[2px_2px_0px_#0F172A]">
                  {formUi.quickFeedbackBadge}
                </span>
                <h1 className="text-xl sm:text-2xl font-display font-black tracking-tight text-slate-950">
                  {profile.name}
                </h1>
                <p className="mt-1 text-sm text-slate-700 font-medium leading-relaxed">
                  {profile.branding?.welcomeMessage || selectedLanguage !== 'en'
                    ? localizeWelcomeMessage(
                        profile.branding?.welcomeMessage,
                        profile.name,
                        selectedLanguage,
                      )
                    : 'Tap your highlights below and stamp out a genuine review draft.'}
                </p>
              </div>
            </div>
          </div>

          {renderLanguageSelectorBlock(false)}

          <StarRatingSelector
            value={selectedStarRating}
            onChange={handleSelectStarRating}
            language={selectedLanguage}
            activeTemplate={activeTemplate}
            accentColor={templateAccentColor}
          />

          {canShowFeedbackQuestions && (
            <>
          {personalizedQuestions.map((question, qIndex) => {
            const loc = getLocQ(question);
            return (
              <section
                key={question.id}
                className="bg-white rounded-2xl border-2 border-slate-900 shadow-[6px_6px_0px_#0F172A] p-5 sm:p-6"
              >
                <div className="flex items-baseline justify-between gap-3 mb-4">
                  <h2 style={questionTextStyle} lang={selectedLanguage} className="text-base font-extrabold text-slate-950 review-text-multilingual">
                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-[#FB923C] border-2 border-slate-900 text-xs font-black mr-2">
                      {qIndex + 1}
                    </span>
                    {loc.prompt}
                  </h2>
                  {question.required && (
                    <span className="text-[11px] font-black uppercase px-2 py-0.5 rounded bg-rose-100 border border-slate-900 text-slate-900 shrink-0">
                      {formUi.requiredLabel}
                    </span>
                  )}
                </div>

                {question.type === 'text' ? (
                  <textarea
                    rows={3}
                    lang={selectedLanguage}
                    value={textInputs[question.id] ?? ''}
                    onChange={(e) => {
                      markFormStarted();
                      setValidationError(null);
                      setTextInputs((prev) => ({ ...prev, [question.id]: e.target.value }));
                    }}
                    placeholder={loc.placeholder || formUi.textAreaPlaceholderDefault}
                    className="w-full rounded-xl border-2 border-slate-900 bg-[#FFFDF7] px-4 py-3 text-sm font-medium text-slate-950 placeholder:text-slate-400 focus:outline-none focus:bg-white shadow-[3px_3px_0px_#0F172A] review-text-multilingual"
                  />
                ) : (
                  <div className="flex flex-wrap gap-2.5">
                    {loc.options.map((optItem) => {
                      const isSelected = (answers[question.id] ?? []).includes(optItem.canonicalValue);
                      return (
                        <button
                          key={optItem.canonicalValue}
                          type="button"
                          onClick={() =>
                            toggleOption(
                              question.id,
                              optItem.canonicalValue,
                              (question.type === 'single' || question.type === 'rating' || question.type === 'boolean') ? 'single' : 'multiple',
                            )
                          }
                          className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold border-2 border-slate-900 transition-all flex items-center gap-2 cursor-pointer review-text-multilingual ${
                            isSelected
                              ? 'bg-[#FB923C] text-slate-950 translate-x-[2px] translate-y-[2px] shadow-[1px_1px_0px_#0F172A]'
                              : 'bg-white text-slate-900 shadow-[4px_4px_0px_#0F172A] hover:-translate-x-[1px] hover:-translate-y-[1px] hover:shadow-[5px_5px_0px_#0F172A]'
                          }`}
                        >
                          {isSelected && <Check className="w-4 h-4 stroke-[3] shrink-0" />}
                          <span lang={selectedLanguage}>{optItem.displayLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}

          {(validationError || generateError) && (
            <div role="alert" className="rounded-xl border-2 border-slate-900 bg-rose-200 px-4 py-3 text-sm font-bold text-slate-950 shadow-[4px_4px_0px_#0F172A]">
              {validationError || generateError}
            </div>
          )}

          <button
            type="submit"
            disabled={isPreview || isGenerating || (hasReachedGenerationLimit && quotaResetAt > nowMs)}
            title={isPreview ? 'Review generation is disabled in Preview Mode' : undefined}
            className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl bg-[#FACC15] hover:bg-[#FDE047] text-slate-950 font-black text-base border-2 border-slate-900 shadow-[6px_6px_0px_#0F172A] active:translate-x-[3px] active:translate-y-[3px] active:shadow-[2px_2px_0px_#0F172A] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="review-text-multilingual">{formUi.generatingReviewButton}</span>
              </>
            ) : hasReachedGenerationLimit && quotaResetAt > nowMs ? (
              <span>Limit Reached · Refreshes in {countdownText}</span>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span className="review-text-multilingual">{formUi.generateReviewButton}</span>
              </>
            )}
          </button>
            </>
          )}
        </form>
      );
    }

    // 7. Obsidian Cyber 3D Grid (dark futuristic holographic glow cards + tilt)
    if (activeTemplate === 'obsidian_cyber_3d') {
      return (
        <form onSubmit={handleGenerateSubmit} className="space-y-6">
          <SpatialTilt maxTilt={5} scale={1.01} glare>
            <div className="relative rounded-3xl bg-[#0B1120]/90 border border-cyan-400/35 shadow-[0_24px_48px_-16px_rgba(34,211,238,0.28)] p-5 sm:p-7 overflow-hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 right-0 w-56 h-56 rounded-full bg-cyan-500/15 blur-3xl"
              />
              <div className="relative flex items-start gap-4">
                <BusinessLogo
                  src={profile.logoDataUrl}
                  name={profile.name}
                  primaryColor="#06B6D4"
                  sizeClass="w-12 h-12 sm:w-14 sm:h-14"
                />
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-400/40 text-cyan-300 text-[10px] font-mono uppercase tracking-wider mb-2">
                    <Sparkles className="w-3 h-3" /> {formUi.holo3dBadge}
                  </span>
                  <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-white">
                    {profile.name}
                  </h1>
                  <p className="mt-1 text-sm text-slate-300 leading-relaxed">
                    {profile.branding?.welcomeMessage || selectedLanguage !== 'en'
                      ? localizeWelcomeMessage(
                          profile.branding?.welcomeMessage,
                          profile.name,
                          selectedLanguage,
                        )
                      : 'Select your highlights below to generate a crisp Google review draft.'}
                  </p>
                </div>
              </div>
            </div>
          </SpatialTilt>

          {renderLanguageSelectorBlock(false)}

          <StarRatingSelector
            value={selectedStarRating}
            onChange={handleSelectStarRating}
            language={selectedLanguage}
            activeTemplate={activeTemplate}
            accentColor={templateAccentColor}
          />

          {canShowFeedbackQuestions && (
            <>
          {personalizedQuestions.map((question, qIndex) => {
            const loc = getLocQ(question);
            return (
              <SpatialTilt key={question.id} maxTilt={3} scale={1.005} glare>
                <section className="rounded-3xl bg-[#0B1120]/90 border border-cyan-500/25 shadow-[0_18px_36px_-18px_rgba(34,211,238,0.2)] p-5 sm:p-6">
                  <div className="flex items-baseline justify-between gap-3 mb-4">
                    <h2 style={questionTextStyle} lang={selectedLanguage} className="text-base font-semibold text-white review-text-multilingual">
                      <span className="font-mono text-xs text-cyan-400 mr-2">
                        [{String(qIndex + 1).padStart(2, '0')}]
                      </span>
                      {loc.prompt}
                    </h2>
                    {question.required && (
                      <span className="text-[11px] font-mono text-cyan-300 shrink-0">{formUi.requiredLabel}</span>
                    )}
                  </div>

                  {question.type === 'text' ? (
                    <textarea
                      rows={3}
                      lang={selectedLanguage}
                      value={textInputs[question.id] ?? ''}
                      onChange={(e) => {
                        markFormStarted();
                        setValidationError(null);
                        setTextInputs((prev) => ({ ...prev, [question.id]: e.target.value }));
                      }}
                      placeholder={loc.placeholder || formUi.textAreaPlaceholderDefault}
                      className="w-full rounded-2xl border border-cyan-500/30 bg-[#060913] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 review-text-multilingual"
                    />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {loc.options.map((optItem) => {
                        const isSelected = (answers[question.id] ?? []).includes(optItem.canonicalValue);
                        return (
                          <button
                            key={optItem.canonicalValue}
                            type="button"
                            onClick={() =>
                              toggleOption(
                                question.id,
                                optItem.canonicalValue,
                                (question.type === 'single' || question.type === 'rating' || question.type === 'boolean') ? 'single' : 'multiple',
                              )
                            }
                            className={`min-h-[46px] px-4 py-2.5 rounded-xl text-left text-sm font-medium border transition-all flex items-center justify-between gap-2 cursor-pointer review-text-multilingual ${
                              isSelected
                                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100 shadow-[0_0_20px_rgba(34,211,238,0.28)]'
                                : 'bg-[#0F172A]/80 border-slate-700/80 text-slate-300 hover:border-cyan-500/50 hover:text-white'
                            }`}
                          >
                            <span lang={selectedLanguage}>{optItem.displayLabel}</span>
                            {isSelected && <Check className="w-4 h-4 text-cyan-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              </SpatialTilt>
            );
          })}

          {(validationError || generateError) && (
            <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-950/60 px-4 py-3 text-sm text-rose-200">
              {validationError || generateError}
            </div>
          )}

          <button
            type="submit"
            disabled={isPreview || isGenerating || (hasReachedGenerationLimit && quotaResetAt > nowMs)}
            title={isPreview ? 'Review generation is disabled in Preview Mode' : undefined}
            className="w-full min-h-[54px] px-6 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-indigo-600 text-white font-bold text-base shadow-[0_14px_32px_-8px_rgba(34,211,238,0.5)] hover:brightness-110 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="review-text-multilingual">{formUi.generatingReviewButton}</span>
              </>
            ) : hasReachedGenerationLimit && quotaResetAt > nowMs ? (
              <span>Limit Reached · Refreshes in {countdownText}</span>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span className="review-text-multilingual">{formUi.generateReviewButton}</span>
              </>
            )}
          </button>
            </>
          )}
        </form>
      );
    }

    // 8. Soft Clay 3D Cushions (squishy claymorphism cards & bouncy tactile pills)
    if (activeTemplate === 'clay_soft_3d') {
      return (
        <form onSubmit={handleGenerateSubmit} className="space-y-6">
          <div
            className="rounded-[28px] bg-white border border-rose-100 p-5 sm:p-7"
            style={{
              boxShadow:
                '16px 16px 32px rgba(244, 63, 94, 0.12), -8px -8px 20px rgba(255, 255, 255, 0.95), inset 0 -5px 10px rgba(244, 63, 94, 0.08)',
            }}
          >
            <div className="flex items-start gap-4">
              <BusinessLogo
                src={profile.logoDataUrl}
                name={profile.name}
                primaryColor={primaryColor}
                sizeClass="w-12 h-12 sm:w-14 sm:h-14"
              />
              <div className="min-w-0">
                <span className="inline-block px-3 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold mb-1.5">
                  {formUi.softTouchBadge}
                </span>
                <h1 className="text-xl sm:text-2xl font-display font-bold tracking-tight text-rose-950">
                  {profile.name}
                </h1>
                <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                  {profile.branding?.welcomeMessage || selectedLanguage !== 'en'
                    ? localizeWelcomeMessage(
                        profile.branding?.welcomeMessage,
                        profile.name,
                        selectedLanguage,
                      )
                    : 'Share a few quick impressions below and generate a warm review draft.'}
                </p>
              </div>
            </div>
          </div>

          {renderLanguageSelectorBlock(false)}

          <StarRatingSelector
            value={selectedStarRating}
            onChange={handleSelectStarRating}
            language={selectedLanguage}
            activeTemplate={activeTemplate}
            accentColor={templateAccentColor}
          />

          {canShowFeedbackQuestions && (
            <>
          {personalizedQuestions.map((question, qIndex) => {
            const loc = getLocQ(question);
            return (
              <section
                key={question.id}
                className="rounded-[28px] bg-white border border-rose-100 p-5 sm:p-6"
                style={{
                  boxShadow:
                    '14px 14px 28px rgba(244, 63, 94, 0.10), -8px -8px 18px rgba(255, 255, 255, 0.95), inset 0 -4px 8px rgba(244, 63, 94, 0.06)',
                }}
              >
                <div className="flex items-baseline justify-between gap-3 mb-4">
                  <h2 style={questionTextStyle} lang={selectedLanguage} className="text-base font-bold text-slate-900 review-text-multilingual">
                    <span className="text-rose-500 mr-1.5">{qIndex + 1}.</span>
                    {loc.prompt}
                  </h2>
                  {question.required && (
                    <span className="text-xs font-semibold text-rose-500 shrink-0">{formUi.requiredLabel}</span>
                  )}
                </div>

                {question.type === 'text' ? (
                  <textarea
                    rows={3}
                    lang={selectedLanguage}
                    value={textInputs[question.id] ?? ''}
                    onChange={(e) => {
                      markFormStarted();
                      setValidationError(null);
                      setTextInputs((prev) => ({ ...prev, [question.id]: e.target.value }));
                    }}
                    placeholder={loc.placeholder || formUi.textAreaPlaceholderDefault}
                    className="w-full rounded-2xl border border-rose-100 bg-[#FFF8F6] px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-rose-300 review-text-multilingual"
                    style={{
                      boxShadow: 'inset 4px 4px 10px rgba(244, 63, 94, 0.07), inset -4px -4px 10px rgba(255,255,255,0.9)',
                    }}
                  />
                ) : (
                  <div className="flex flex-wrap gap-2.5">
                    {loc.options.map((optItem) => {
                      const isSelected = (answers[question.id] ?? []).includes(optItem.canonicalValue);
                      return (
                        <button
                          key={optItem.canonicalValue}
                          type="button"
                          onClick={() =>
                            toggleOption(
                              question.id,
                              optItem.canonicalValue,
                              (question.type === 'single' || question.type === 'rating' || question.type === 'boolean') ? 'single' : 'multiple',
                            )
                          }
                          style={
                            isSelected
                              ? {
                                  backgroundColor: '#F43F5E',
                                  boxShadow:
                                    '0 10px 18px -4px rgba(244, 63, 94, 0.42), inset 0 -3px 6px rgba(0, 0, 0, 0.16)',
                                }
                              : {
                                  boxShadow:
                                    '6px 6px 12px rgba(15, 23, 42, 0.06), -4px -4px 10px rgba(255, 255, 255, 0.95), inset 0 -2px 5px rgba(244, 63, 94, 0.06)',
                                }
                          }
                          className={`min-h-[44px] px-4 py-2 rounded-2xl text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer review-text-multilingual ${
                            isSelected
                              ? 'text-white scale-[1.02]'
                              : 'bg-[#FFF8F6] text-slate-700 hover:bg-white'
                          }`}
                        >
                          {isSelected && <Check className="w-4 h-4 shrink-0" />}
                          <span lang={selectedLanguage}>{optItem.displayLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}

          {(validationError || generateError) && (
            <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {validationError || generateError}
            </div>
          )}

          <button
            type="submit"
            disabled={isPreview || isGenerating || (hasReachedGenerationLimit && quotaResetAt > nowMs)}
            title={isPreview ? 'Review generation is disabled in Preview Mode' : undefined}
            style={{
              backgroundColor: '#F43F5E',
              boxShadow:
                '0 16px 28px -8px rgba(244, 63, 94, 0.45), inset 0 -4px 8px rgba(0, 0, 0, 0.18), inset 0 2px 4px rgba(255, 255, 255, 0.35)',
            }}
            className="w-full min-h-[54px] px-6 py-3.5 rounded-[22px] text-white font-bold text-base hover:-translate-y-0.5 active:translate-y-0 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="review-text-multilingual">{formUi.generatingReviewButton}</span>
              </>
            ) : hasReachedGenerationLimit && quotaResetAt > nowMs ? (
              <span>Limit Reached · Refreshes in {countdownText}</span>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span className="review-text-multilingual">{formUi.generateReviewButton}</span>
              </>
            )}
          </button>
            </>
          )}
        </form>
      );
    }

    // 9. Classic Clean Cards (default backward-compatible template)
    return (
      <form onSubmit={handleGenerateSubmit} className="space-y-6">
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-7">
          <div className="flex items-start gap-4">
            <BusinessLogo
              src={profile.logoDataUrl}
              name={profile.name}
              primaryColor={primaryColor}
              sizeClass="w-12 h-12 sm:w-14 sm:h-14"
            />
            <div className="min-w-0">
              <h1
                className="text-xl sm:text-2xl font-display font-bold tracking-tight"
                style={{ color: secondaryColor }}
              >
                {profile.name}
              </h1>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                {profile.branding?.welcomeMessage || selectedLanguage !== 'en'
                  ? localizeWelcomeMessage(
                      profile.branding?.welcomeMessage,
                      profile.name,
                      selectedLanguage,
                    )
                  : 'Share quick feedback below and generate a natural review draft in your preferred language.'}
              </p>
            </div>
          </div>
        </div>

        {renderLanguageSelectorBlock(false)}

        <StarRatingSelector
            value={selectedStarRating}
            onChange={handleSelectStarRating}
            language={selectedLanguage}
            activeTemplate={activeTemplate}
            accentColor={templateAccentColor}
          />

        {canShowFeedbackQuestions && (
          <>
        {personalizedQuestions.map((question, qIndex) => {
          const loc = getLocQ(question);
          return (
            <section
              key={question.id}
              className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6"
            >
              <div className="flex items-baseline justify-between gap-3 mb-4">
                <h2 lang={selectedLanguage} className="text-base font-semibold text-slate-900 review-text-multilingual" style={questionTextStyle}>
                  {qIndex + 1}. {loc.prompt}
                </h2>
                <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                  {question.required ? formUi.requiredLabel : formUi.optionalLabel}
                  {question.type === 'multiple' ? ` · ${formUi.selectMultipleLabel}` : ''}
                </span>
              </div>

              {question.type === 'text' ? (
                <textarea
                  rows={3}
                  lang={selectedLanguage}
                  value={textInputs[question.id] ?? ''}
                  onChange={(e) => {
                    markFormStarted();
                    setValidationError(null);
                    setTextInputs((prev) => ({ ...prev, [question.id]: e.target.value }));
                  }}
                  placeholder={
                    loc.placeholder ||
                    formUi.textAreaPlaceholderDefault
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm sm:text-base text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 review-text-multilingual"
                />
              ) : (
                <div className="flex flex-wrap gap-2.5">
                  {loc.options.map((optItem) => {
                    const isSelected = (answers[question.id] ?? []).includes(optItem.canonicalValue);
                    return (
                      <button
                        key={optItem.canonicalValue}
                        type="button"
                        onClick={() =>
                          toggleOption(
                            question.id,
                            optItem.canonicalValue,
                            (question.type === 'single' || question.type === 'rating' || question.type === 'boolean') ? 'single' : 'multiple',
                          )
                        }
                        style={
                          isSelected
                            ? {
                                backgroundColor: primaryColor,
                                borderColor: primaryColor,
                                color: '#FFFFFF',
                              }
                            : undefined
                        }
                        className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-medium border transition-colors cursor-pointer flex items-center gap-2 review-text-multilingual ${
                          isSelected
                            ? 'shadow-xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        {isSelected && <Check className="w-4 h-4 shrink-0" />}
                        <span lang={selectedLanguage}>{optItem.displayLabel}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}

        {(validationError || generateError) && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {validationError || generateError}
          </div>
        )}

        <div className="pt-1 space-y-2.5">
          {hasReachedGenerationLimit && quotaResetAt > nowMs && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs sm:text-sm text-amber-900 flex items-center justify-between gap-2">
              <span>5/5 review generations used.</span>
              <span className="inline-flex items-center gap-1.5 font-semibold tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                Refreshes in {countdownText}
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={isPreview || isGenerating || (hasReachedGenerationLimit && quotaResetAt > nowMs)}
            title={isPreview ? 'Review generation is disabled in Preview Mode' : undefined}
            style={{ backgroundColor: primaryColor }}
            className="w-full min-h-[50px] px-6 py-3.5 rounded-xl text-white font-semibold text-base shadow-sm hover:opacity-95 active:scale-[0.99] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="review-text-multilingual">{formUi.generatingReviewButton}</span>
              </>
            ) : hasReachedGenerationLimit && quotaResetAt > nowMs ? (
              <span>Limit Reached · Refreshes in {countdownText}</span>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span className="review-text-multilingual">{formUi.generateReviewButton}</span>
              </>
            )}
          </button>
          <p className="text-center text-xs text-slate-500 mt-3">
            You can edit, switch languages, or discard your draft before posting manually on Google.
          </p>
        </div>
          </>
        )}
      </form>
    );
  };

  return (
    <div
      className={outerShellClass}
      style={
        formBackgroundColor
          ? { backgroundColor: formBackgroundColor, backgroundImage: 'none' }
          : undefined
      }
    >
      {/* Minimal Header */}
      <header className={headerClass}>
        <div className="max-w-2xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {(step === 'draft' || onExit) && (
              <button
                type="button"
                onClick={() => {
                  if (step === 'draft') {
                    setStep('feedback');
                  } else if (onExit) {
                    onExit();
                  }
                }}
                className={`min-h-[40px] min-w-[40px] -ml-2 flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                  isDarkTemplate
                    ? 'text-slate-300 hover:text-white hover:bg-slate-800'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
                aria-label={step === 'draft' ? 'Back to Step 1 Questions' : 'Back'}
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <BusinessLogo
              src={profile.logoDataUrl}
              name={profile.name}
              primaryColor={primaryColor}
              sizeClass="w-8 h-8"
            />
            <div className="min-w-0">
              <p
                className={`text-sm font-semibold truncate ${
                  isDarkTemplate ? 'text-white' : 'text-slate-900'
                }`}
              >
                {profile.name}
              </p>
              <p
                className={`text-xs truncate ${
                  isDarkTemplate ? 'text-slate-400' : 'text-slate-500'
                }`}
              >
                {profile.category}
              </p>
            </div>
          </div>

          <div
            className={`flex items-center gap-2.5 shrink-0 text-xs ${
              isDarkTemplate ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {isPreview && (
              <span
                className={`font-medium whitespace-nowrap ${
                  isDarkTemplate ? 'text-amber-400' : 'text-amber-700'
                }`}
              >
                Preview
              </span>
            )}
            <span className="tabular-nums whitespace-nowrap font-medium">
              {reviewFlowMode === 'dynamic_composer' || showComposerOverlay
                ? 'Quick Composer'
                : reviewFlowMode === 'ai_drafted_instant'
                  ? effectiveInstantLanguage === 'mr'
                    ? 'झटपट पोस्ट'
                    : effectiveInstantLanguage === 'hi'
                      ? 'झटपट पोस्ट'
                      : effectiveInstantLanguage === 'hinglish'
                        ? 'Jhatpat Post'
                        : 'Quick Post'
                  : step === 'feedback'
                    ? selectedLanguage === 'mr'
                      ? 'पायरी १ / २'
                      : selectedLanguage === 'hi'
                        ? 'चरण 1 / 2'
                        : selectedLanguage === 'hinglish'
                          ? 'Step 1 / 2'
                          : 'Step 1 of 2'
                    : selectedLanguage === 'mr'
                      ? 'पायरी २ / २'
                      : selectedLanguage === 'hi'
                        ? 'चरण 2 / 2'
                        : selectedLanguage === 'hinglish'
                          ? 'Step 2 / 2'
                          : 'Step 2 of 2'}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-2xl mx-auto px-4 sm:px-6 py-6 sm:py-10 pb-20">
        {isPreview && (
          <div className="mb-4 rounded-xl border border-amber-300/70 bg-amber-50/95 px-4 py-2.5 text-xs font-medium text-amber-900 flex items-center justify-between gap-2 shadow-xs">
            <span>
              <strong>Preview Mode:</strong> Review generation, refresh, and Google redirect buttons stay visible for layout testing and are disabled here.
            </span>
          </div>
        )}
        {!isPreview && shouldSkipAnalytics && (
          <div className="mb-4 rounded-xl border border-teal-300/60 bg-teal-50/95 px-4 py-2.5 text-xs font-medium text-teal-900 flex items-center justify-between gap-2 shadow-xs">
            <span>
              <strong>Dashboard View:</strong> QR Scan &amp; analytics counters are paused for portal clicks so your own visits never affect business metrics.
            </span>
          </div>
        )}
        {tokenMismatch && (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Notice: This printed QR code revision has been updated, though you can still share your feedback below.
          </div>
        )}

        {isStandPaused ? (
          <div
            className={`rounded-3xl p-8 text-center space-y-3 ${
              isDarkTemplate
                ? 'bg-[#131C31] border border-slate-800 text-white'
                : 'bg-white border border-slate-200 text-slate-900 shadow-sm'
            }`}
          >
            <h1 className="font-display text-xl font-bold">QR Stand Temporarily Paused</h1>
            <p className={`text-sm leading-relaxed ${isDarkTemplate ? 'text-slate-300' : 'text-slate-600'}`}>
              This in-store QR stand has been paused by {profile.name}. Please ask a staff member or try another stand in the store.
            </p>
          </div>
        ) : reviewFlowMode === 'voice_review' || (showVoiceOverlay && reviewFlowMode !== 'ai_drafted_instant') ? (
          <div className="space-y-4">
            {showVoiceOverlay && reviewFlowMode !== 'voice_review' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowVoiceOverlay(false)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                    isDarkTemplate
                      ? 'border-slate-700 bg-[#131C31] text-slate-200 hover:bg-slate-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Standard Form</span>
                </button>
              </div>
            )}
            <VoiceReviewPage
              profile={profile}
              language={selectedLanguage}
              onLanguageChange={(nextLang) => setSelectedLanguage(nextLang)}
              activeTemplate={activeTemplate}
              isDarkTemplate={isDarkTemplate}
              isPreview={isPreview}
              showBusinessHeader={false}
              visitorId={visitorId}
              standId={standContext.standId}
              sessionId={standContext.sessionId}
              onAnalyticsEvent={(payload) => {
                if (shouldSkipAnalytics) return;
                recordReviewEvent(profile, payload.eventType, {
                  reviewStyle: 'voice_review',
                  sentiment: payload.sentiment,
                  language: payload.language,
                  selectedHighlights: payload.selectedHighlights,
                  standId: standContext.standId,
                  standCode: standContext.standCode,
                  standName: standContext.standName,
                  sessionId: standContext.sessionId,
                });
              }}
            />
          </div>
        ) : reviewFlowMode === 'dynamic_composer' ? (
          <DynamicReviewComposer
            profile={profile}
            language={selectedLanguage}
            onLanguageChange={(nextLang) => setSelectedLanguage(nextLang)}
            activeTemplate={activeTemplate}
            isDarkTemplate={isDarkTemplate}
            isPreview={isPreview}
            visitorId={visitorId}
            onReviewGenerated={(_txt, _src, meta) => {
              if (!shouldSkipAnalytics) {
                const composerHighlights = [
                  'dynamic-review-composer',
                  ...(meta?.starRating ? [`Rating: ${meta.starRating}★`] : []),
                  ...(meta?.selectedItem ? [meta.selectedItem] : []),
                ].slice(0, 15);
                recordReviewEvent(profile, 'generate', {
                  reviewStyle: selectedStyle,
                  sentiment: meta?.sentiment || 'positive',
                  language: selectedLanguage,
                  selectedHighlights: composerHighlights,
                  standId: standContext.standId,
                  standCode: standContext.standCode,
                  standName: standContext.standName,
                  sessionId: standContext.sessionId,
                });
              }
            }}
            onCopyAndOpenGoogle={(_txt, meta) => {
              if (!shouldSkipAnalytics) {
                const composerHighlights = [
                  'dynamic-review-composer',
                  ...(meta?.starRating ? [`Rating: ${meta.starRating}★`] : []),
                  ...(meta?.selectedItem ? [meta.selectedItem] : []),
                ].slice(0, 15);
                recordReviewEvent(profile, 'copy_redirect', {
                  reviewStyle: selectedStyle,
                  sentiment: meta?.sentiment || 'positive',
                  language: selectedLanguage,
                  selectedHighlights: composerHighlights,
                  standId: standContext.standId,
                  standCode: standContext.standCode,
                  standName: standContext.standName,
                  sessionId: standContext.sessionId,
                });
              }
              if (typeof window !== 'undefined') {
                window.open(googleUrl, '_blank', 'noopener,noreferrer');
              }
            }}
          />
        ) : reviewFlowMode === 'ai_drafted_instant' ? (
          <div className="space-y-4">
            <div
              role="tablist"
              aria-label="Instant Review Mode Switcher"
              className={`grid grid-cols-3 gap-1.5 sm:gap-2 p-1.5 rounded-2xl border ${
                isDarkTemplate
                  ? 'bg-[#131C31]/90 border-slate-800'
                  : activeTemplate === 'neo_brutal_3d'
                    ? 'bg-white border-2 border-slate-900 shadow-[4px_4px_0px_#0F172A]'
                    : 'bg-white border-slate-200/90 shadow-sm'
              }`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={!showComposerOverlay && !showVoiceOverlay}
                onClick={() => {
                  setShowComposerOverlay(false);
                  setShowVoiceOverlay(false);
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-2.5 rounded-xl text-[11px] sm:text-sm font-semibold transition-all cursor-pointer ${
                  !showComposerOverlay && !showVoiceOverlay
                    ? isDarkTemplate
                      ? 'bg-blue-600 text-white shadow-sm'
                      : activeTemplate === 'neo_brutal_3d'
                        ? 'bg-slate-900 text-yellow-300 border-2 border-slate-900'
                        : 'text-white shadow-sm'
                    : isDarkTemplate
                      ? 'text-slate-300 hover:bg-slate-800/70'
                      : 'text-slate-600 hover:bg-slate-100'
                }`}
                style={
                  !showComposerOverlay && !showVoiceOverlay && !isDarkTemplate && activeTemplate !== 'neo_brutal_3d'
                    ? { backgroundColor: templateAccentColor }
                    : undefined
                }
              >
                <Star className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">5 Ready AI Drafts</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={showComposerOverlay && !showVoiceOverlay}
                onClick={() => {
                  setShowComposerOverlay(true);
                  setShowVoiceOverlay(false);
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-2.5 rounded-xl text-[11px] sm:text-sm font-semibold transition-all cursor-pointer ${
                  showComposerOverlay && !showVoiceOverlay
                    ? isDarkTemplate
                      ? 'bg-blue-600 text-white shadow-sm'
                      : activeTemplate === 'neo_brutal_3d'
                        ? 'bg-slate-900 text-yellow-300 border-2 border-slate-900'
                        : 'text-white shadow-sm'
                    : isDarkTemplate
                      ? 'text-slate-300 hover:bg-slate-800/70'
                      : 'text-slate-600 hover:bg-slate-100'
                }`}
                style={
                  showComposerOverlay && !showVoiceOverlay && !isDarkTemplate && activeTemplate !== 'neo_brutal_3d'
                    ? { backgroundColor: templateAccentColor }
                    : undefined
                }
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Dynamic Composer</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={showVoiceOverlay}
                onClick={() => {
                  setShowVoiceOverlay(true);
                  setShowComposerOverlay(false);
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-2 sm:px-3 py-2.5 rounded-xl text-[11px] sm:text-sm font-semibold transition-all cursor-pointer ${
                  showVoiceOverlay
                    ? isDarkTemplate
                      ? 'bg-blue-600 text-white shadow-sm'
                      : activeTemplate === 'neo_brutal_3d'
                        ? 'bg-slate-900 text-yellow-300 border-2 border-slate-900'
                        : 'text-white shadow-sm'
                    : isDarkTemplate
                      ? 'text-slate-300 hover:bg-slate-800/70'
                      : 'text-slate-600 hover:bg-slate-100'
                }`}
                style={
                  showVoiceOverlay && !isDarkTemplate && activeTemplate !== 'neo_brutal_3d'
                    ? { backgroundColor: templateAccentColor }
                    : undefined
                }
              >
                <Mic className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Voice Review</span>
              </button>
            </div>
            {showVoiceOverlay ? (
              <VoiceReviewPage
                profile={profile}
                language={selectedLanguage}
                onLanguageChange={(nextLang) => setSelectedLanguage(nextLang)}
                activeTemplate={activeTemplate}
                isDarkTemplate={isDarkTemplate}
                isPreview={isPreview}
                showBusinessHeader={false}
                visitorId={visitorId}
                standId={standContext.standId}
                sessionId={standContext.sessionId}
                onAnalyticsEvent={(payload) => {
                  if (shouldSkipAnalytics) return;
                  recordReviewEvent(profile, payload.eventType, {
                    reviewStyle: 'voice_review',
                    sentiment: payload.sentiment,
                    language: payload.language,
                    selectedHighlights: payload.selectedHighlights,
                    standId: standContext.standId,
                    standCode: standContext.standCode,
                    standName: standContext.standName,
                    sessionId: standContext.sessionId,
                  });
                }}
              />
            ) : showComposerOverlay ? (
              <DynamicReviewComposer
                profile={profile}
                language={selectedLanguage}
                onLanguageChange={(nextLang) => setSelectedLanguage(nextLang)}
                activeTemplate={activeTemplate}
                isDarkTemplate={isDarkTemplate}
                isPreview={isPreview}
                visitorId={visitorId}
                onReviewGenerated={(_txt, _src, meta) => {
                  if (!shouldSkipAnalytics) {
                    const composerHighlights = [
                      'dynamic-review-composer',
                      ...(meta?.starRating ? [`Rating: ${meta.starRating}★`] : []),
                      ...(meta?.selectedItem ? [meta.selectedItem] : []),
                    ].slice(0, 15);
                    recordReviewEvent(profile, 'generate', {
                      reviewStyle: selectedStyle,
                      sentiment: meta?.sentiment || 'positive',
                      language: selectedLanguage,
                      selectedHighlights: composerHighlights,
                      standId: standContext.standId,
                      standCode: standContext.standCode,
                      standName: standContext.standName,
                      sessionId: standContext.sessionId,
                    });
                  }
                }}
                onCopyAndOpenGoogle={(_txt, meta) => {
                  if (!shouldSkipAnalytics) {
                    const composerHighlights = [
                      'dynamic-review-composer',
                      ...(meta?.starRating ? [`Rating: ${meta.starRating}★`] : []),
                      ...(meta?.selectedItem ? [meta.selectedItem] : []),
                    ].slice(0, 15);
                    recordReviewEvent(profile, 'copy_redirect', {
                      reviewStyle: selectedStyle,
                      sentiment: meta?.sentiment || 'positive',
                      language: selectedLanguage,
                      selectedHighlights: composerHighlights,
                      standId: standContext.standId,
                      standCode: standContext.standCode,
                      standName: standContext.standName,
                      sessionId: standContext.sessionId,
                    });
                  }
                  if (typeof window !== 'undefined') {
                    window.open(googleUrl, '_blank', 'noopener,noreferrer');
                  }
                }}
              />
            ) : (
              renderInstantReadyReviewsView()
            )}
          </div>
        ) : (
          <>
            {step === 'feedback' && (
              <div className="space-y-4">
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowVoiceOverlay(true)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                      isDarkTemplate
                        ? 'border-slate-700 bg-[#131C31] text-slate-200 hover:bg-slate-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 shadow-xs'
                    }`}
                  >
                    <Mic className="w-3.5 h-3.5" style={{ color: templateAccentColor }} />
                    <span>Prefer speaking? Try Voice Review</span>
                  </button>
                </div>
                {renderFeedbackFormBody()}
              </div>
            )}

            {step === 'draft' && (
          <div className="space-y-5">
            <div className="px-1">
              <button
                type="button"
                onClick={() => setStep('feedback')}
                className={`inline-flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs ${skin.secondary}`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Questions</span>
              </button>
            </div>

            {/* Top context bar */}
            <div className="flex items-center justify-between gap-3 px-1">
              <div>
                <h1
                  className={`text-xl sm:text-2xl font-display font-bold ${skin.heading}`}
                >
                  {draftDeleted ? 'Review Draft Deleted' : 'Your Review Draft'}
                </h1>
                <p
                  className={`text-xs sm:text-sm mt-0.5 ${skin.sub}`}
                >
                  {draftDeleted
                    ? 'Your feedback answers are saved for regenerating within your refresh window.'
                    : 'Review, edit, or switch language before copying.'}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span
                  className={`text-xs font-medium tabular-nums whitespace-nowrap block ${
                    isDarkTemplate ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  {generationCount} / {MAX_USER_REVIEW_GENERATIONS} used
                </span>
                {quotaResetAt > nowMs && (
                  <span
                    className={`text-[11px] tabular-nums whitespace-nowrap inline-flex items-center gap-1 mt-0.5 ${
                      isDarkTemplate ? 'text-blue-400' : 'text-slate-500'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                    Resets in {countdownText}
                  </span>
                )}
              </div>
            </div>

            {draftDeleted ? (
              <div
                className={`${skin.card} p-5 sm:p-8 space-y-6`}
              >
                <div className="space-y-1.5">
                  <p
                    className={`text-sm leading-relaxed ${
                      isDarkTemplate ? 'text-slate-300' : 'text-slate-700'
                    }`}
                  >
                    {hasReachedGenerationLimit && quotaResetAt > nowMs
                      ? `You have reached ${MAX_USER_REVIEW_GENERATIONS} generations. Your limit will automatically refresh in ${countdownText}.`
                      : 'You deleted that draft. Pick a language below to generate a fresh review using your submitted feedback.'}
                  </p>
                </div>

                <div>
                  <p
                    className={`text-xs font-medium mb-2.5 ${
                      isDarkTemplate ? 'text-slate-400' : 'text-slate-500'
                    }`}
                  >
                    Select Language
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {visibleLanguageOptions.map((lang) => {
                      const active = selectedLanguage === lang.id;
                      return (
                        <button
                          key={lang.id}
                          type="button"
                          disabled={isGenerating || hasReachedGenerationLimit}
                          onClick={() => setSelectedLanguage(lang.id)}
                          style={
                            active
                              ? {
                                  borderColor: templateAccentColor,
                                  backgroundColor: isDarkTemplate
                                    ? `${templateAccentColor}26`
                                    : `${templateAccentColor}12`,
                                  color: isDarkTemplate ? '#FFFFFF' : secondaryColor,
                                }
                              : undefined
                          }
                          className={`min-h-[46px] px-3 py-2 rounded-xl border text-center transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                            active
                              ? 'font-semibold'
                              : isDarkTemplate
                                ? 'bg-[#0F172A] border-slate-700 text-slate-300 hover:border-slate-500'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span lang={lang.id} className="text-sm font-semibold">
                            {lang.nativeLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {generateError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {generateError}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    disabled={isGenerating || (hasReachedGenerationLimit && quotaResetAt > nowMs)}
                    onClick={handleGenerateAfterDelete}
                    style={{ backgroundColor: templateAccentColor }}
                    className="flex-1 min-h-[48px] px-5 py-3 rounded-xl text-white font-semibold text-sm sm:text-base hover:opacity-95 transition-opacity flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Generating new review...</span>
                      </>
                    ) : hasReachedGenerationLimit && quotaResetAt > nowMs ? (
                      <span>Limit Reached · Refreshes in {countdownText}</span>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Generate New Review ({remainingGenerations} left)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className={`${skin.card} p-4 sm:p-7 space-y-5`}>
                {/* Language Switcher */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-xs font-medium ${skin.label}`}>Change Language</span>
                    <span className={`text-xs font-medium ${skin.sub}`}>
                      Selected:{' '}
                      <span lang={selectedLanguage} className={`font-semibold ${skin.heading}`}>
                        {getLanguageDisplayName(selectedLanguage)}
                      </span>
                    </span>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Change Review Language"
                    className={`grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 ${skin.segmentWrap}`}
                  >
                    {visibleLanguageOptions.map((lang) => {
                      const active = selectedLanguage === lang.id;
                      const disabledBtn =
                        isGenerating || (hasReachedGenerationLimit && quotaResetAt > nowMs && !active);
                      return (
                        <button
                          key={lang.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          disabled={disabledBtn}
                          onClick={() => handleLanguageChangeOnPreview(lang.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-lg text-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            active ? skin.segmentActive : skin.segmentIdle
                          }`}
                        >
                          <span lang={lang.id}>{lang.nativeLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Review options (two versions to choose from) */}
                <div className="space-y-3">
                  {hasMultipleOptions && (
                    <p className={`text-xs font-medium ${skin.label}`}>
                      We wrote {optionTexts.length} versions. Pick the one that sounds most like you.
                    </p>
                  )}
                  {optionTexts.map((optionText, optionIdx) => {
                    const isActiveOption = !hasMultipleOptions || optionIdx === activeOptionIdx;
                    const optionKey = `review-option-${optionIdx}`;
                    return (
                      <div
                        key={optionKey}
                        className={`p-3.5 sm:p-4 space-y-3 ${isActiveOption ? skin.optionActive : skin.option}`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {hasMultipleOptions ? (
                            <span
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${skin.badge}`}
                            >
                              Option {optionIdx + 1}
                            </span>
                          ) : (
                            <label
                              htmlFor="review-draft-textarea"
                              className={`text-xs font-medium ${skin.label}`}
                            >
                              {isEditing ? 'Editing Review' : 'Review Preview'}
                            </label>
                          )}
                          {isActiveOption && (
                            <div className={`flex flex-wrap items-center gap-2 text-xs tabular-nums ${skin.sub}`}>
                              <button
                                type="button"
                                disabled={isGenerating}
                                onClick={handleToggleIncludeBusinessName}
                                aria-pressed={includeBusinessName}
                                className={`px-2.5 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                                  includeBusinessName ? skin.chipActive : skin.chip
                                }`}
                              >
                                {includeBusinessName ? 'Business name included' : 'Include business name'}
                              </button>
                              <span>{draftText.length} characters</span>
                            </div>
                          )}
                        </div>

                        {isActiveOption ? (
                          isEditing ? (
                            <textarea
                              ref={textareaRef}
                              id="review-draft-textarea"
                              lang={selectedLanguage}
                              rows={4}
                              disabled={isGenerating}
                              value={draftText}
                              onChange={(e) => {
                                e.currentTarget.style.height = 'auto';
                                e.currentTarget.style.height = `${e.currentTarget.scrollHeight}px`;
                                handleDraftTextChange(e.target.value);
                              }}
                              aria-label={hasMultipleOptions ? `Review option ${optionIdx + 1}` : 'Review text'}
                              className={`w-full p-3.5 sm:p-5 text-[15px] sm:text-[17px] leading-relaxed review-text-multilingual transition-all overflow-hidden resize-none focus:outline-none ${skin.textareaEditing}`}
                            />
                          ) : (
                            <div
                              id="review-draft-textarea"
                              role="region"
                              aria-label={hasMultipleOptions ? `Review option ${optionIdx + 1}` : 'Review text'}
                              lang={selectedLanguage}
                              className={`w-full p-3.5 sm:p-5 text-[15px] sm:text-[17px] leading-relaxed whitespace-pre-wrap break-words review-text-multilingual ${skin.textarea}`}
                            >
                              {draftText}
                            </div>
                          )
                        ) : (
                          <>
                            <p
                              lang={selectedLanguage}
                              className={`text-[15px] leading-relaxed whitespace-pre-wrap break-words review-text-multilingual ${skin.heading} font-normal`}
                            >
                              {optionText}
                            </p>
                            <button
                              type="button"
                              disabled={isGenerating}
                              onClick={() => selectDraftOption(optionIdx)}
                              className={`w-full min-h-[44px] px-4 py-2 text-sm ${skin.secondary}`}
                            >
                              Use this version
                            </button>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>

                {generateError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                  >
                    {generateError}
                  </div>
                )}

                {copied && (
                  <div
                    role="status"
                    className="rounded-xl border border-emerald-200 bg-emerald-50/95 p-4 space-y-3"
                  >
                    <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                      <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Review copied successfully!</span>
                    </div>
                    <p className="text-xs text-emerald-800 leading-relaxed">
                      {openedGoogle
                        ? `Paste your copied text into ${profile.name}'s Google review box, review it, and submit when you are ready.`
                        : `Open ${profile.name}'s Google page below, then paste, review, and submit it manually.`}
                    </p>
                    {isPreview ? (
                      <button
                        type="button"
                        disabled
                        title="Google redirect is disabled in Preview Mode"
                        style={{ backgroundColor: primaryColor }}
                        className="w-full min-h-[48px] px-5 py-2.5 rounded-xl text-white font-semibold text-sm sm:text-base opacity-55 cursor-not-allowed flex items-center justify-center gap-2"
                      >
                        <span className="review-text-multilingual">{formUi.postOnGoogleButton}</span>
                        <ExternalLink className="w-4 h-4 shrink-0" />
                      </button>
                    ) : (
                      <a
                        href={googleUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={handleOpenGoogleReview}
                        style={{ backgroundColor: primaryColor }}
                        className="w-full min-h-[48px] px-5 py-2.5 rounded-xl text-white font-semibold text-sm sm:text-base hover:opacity-95 transition-opacity flex items-center justify-center gap-2"
                      >
                        <span className="review-text-multilingual">{formUi.postOnGoogleButton}</span>
                        <ExternalLink className="w-4 h-4 shrink-0" />
                      </a>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  disabled={isPreview || isGenerating || !draftText.trim()}
                  title={isPreview ? 'Copy Review is disabled in Preview Mode' : undefined}
                  onClick={handleCopyReview}
                  style={
                    skin.primaryUsesAccent
                      ? { backgroundColor: copied ? '#0F172A' : templateAccentColor }
                      : copied
                        ? { backgroundColor: '#4ADE80' }
                        : undefined
                  }
                  className={`w-full min-h-[52px] px-6 py-3 text-base flex items-center justify-center gap-2 ${skin.primary}`}
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span className="review-text-multilingual">{formUi.copiedButton}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span className="review-text-multilingual">{formUi.copyReviewButton}</span>
                    </>
                  )}
                </button>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={handleToggleEdit}
                    className={`min-h-[46px] px-3 py-2 text-sm flex items-center justify-center gap-1.5 ${
                      isEditing ? skin.secondaryActive : skin.secondary
                    }`}
                  >
                    {isEditing ? (
                      <>
                        <Check className="w-4 h-4 shrink-0" />
                        <span className="review-text-multilingual">{formUi.doneEditingButton}</span>
                      </>
                    ) : (
                      <>
                        <Pencil className="w-4 h-4 shrink-0" />
                        <span className="review-text-multilingual">{formUi.editReviewButton}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={isPreview || isGenerating || (hasReachedGenerationLimit && quotaResetAt > nowMs)}
                    title={
                      isPreview
                        ? 'Regenerate is disabled in Preview Mode'
                        : hasReachedGenerationLimit && quotaResetAt > nowMs
                          ? `Refreshes in ${countdownText}`
                          : `${remainingGenerations} generation(s) remaining`
                    }
                    onClick={handleRegenerate}
                    className={`min-h-[46px] px-3 py-2 text-sm flex items-center justify-center gap-1.5 ${skin.secondary}`}
                  >
                    <RefreshCw className={`w-4 h-4 shrink-0 ${isGenerating ? 'animate-spin' : ''}`} />
                    <span className="tabular-nums review-text-multilingual">
                      {hasReachedGenerationLimit && quotaResetAt > nowMs ? countdownText : formUi.regenerateButton}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isGenerating}
                    onClick={() => setShowDeleteModal(true)}
                    className={`col-span-2 sm:col-span-1 min-h-[46px] px-3 py-2 text-sm flex items-center justify-center gap-1.5 ${skin.danger}`}
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Delete</span>
                  </button>
                </div>

                {hasReachedGenerationLimit && quotaResetAt > nowMs && (
                  <div
                    className={`rounded-xl px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
                      isDarkTemplate
                        ? 'border border-amber-500/30 bg-amber-950/40 text-amber-200'
                        : 'border border-amber-200 bg-amber-50 text-amber-900'
                    }`}
                  >
                    <span>5/5 review drafts reached. You can still edit, copy, and post on Google.</span>
                    <span className="font-semibold tabular-nums whitespace-nowrap">
                      Refreshes in {countdownText}
                    </span>
                  </div>
                )}

                <label
                  className={`pt-3 border-t flex items-start gap-2.5 text-xs cursor-pointer select-none ${
                    isDarkTemplate ? 'border-slate-800 text-slate-400' : 'border-slate-100 text-slate-600'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={consentOptIn}
                    onChange={async (e) => {
                      const next = e.target.checked;
                      setConsentOptIn(next);
                      if (next && copied && draftText.trim()) {
                        await persistConsentedExampleIfOptedIn(draftText);
                      }
                    }}
                    className="mt-0.5 w-4 h-4 rounded border-slate-300 text-teal-700 shrink-0"
                  />
                  <span>
                    Allow anonymized feedback &amp; this final phrasing to help improve review quality
                    {consentSaved ? ' — Saved, thank you!' : ' (optional, no personal info stored).'}
                  </span>
                </label>
              </div>
            )}
          </div>
        )}
          </>
        )}
      </main>

      {(isGenerating || loaderHold) && reviewFlowMode !== 'ai_drafted_instant' && (
        <GeneratingOverlay
          language={selectedLanguage}
          dark={isDarkTemplate}
          accentColor={activeTemplate === 'neo_brutal_3d' ? '#F97316' : templateAccentColor}
        />
      )}

      {/* Delete Confirmation Dialog */}
      {showDeleteModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-draft-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-5">
            <div className="space-y-2">
              <h2 id="delete-draft-title" className="text-base font-semibold text-slate-900">
                Are you sure you want to delete this generated review?
              </h2>
              <p className="text-xs text-slate-500 leading-relaxed">
                {hasReachedGenerationLimit && quotaResetAt > nowMs
                  ? `You have used all ${MAX_USER_REVIEW_GENERATIONS} review generations. Your limit refreshes automatically in ${countdownText}.`
                  : 'This only removes the draft. Your feedback answers remain saved so you can regenerate within your visit limit.'}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setShowDeleteModal(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDeleteDraft}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-semibold hover:bg-red-700 cursor-pointer disabled:opacity-60"
              >
                {isDeleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
