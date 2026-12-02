export const BUSINESS_CATEGORIES = [
  'Restaurants',
  'Fast Food & Street Food',
  'Cafes & Bakeries',
  'Hair Salons',
  'Beauty Salons',
  'Hotels',
  'Spas',
  'Gyms',
  'Healthcare',
  'Retail Stores',
  'Clothing & Apparel',
  'Jewelry & Gold Shops',
  'Local Shops & Stores',
  'Automobile Services',
  'Other Businesses',
] as const;

export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number];

export type ReviewStyle = 'short' | 'detailed' | 'professional';

export type PackageTier = 'standard' | 'standard_plus';

export type ReviewLanguage = 'en' | 'hi' | 'mr' | 'hinglish';

export interface ReferenceReviewItem {
  id: string;
  language: ReviewLanguage;
  sentiment: 'positive' | 'neutral' | 'mixed' | 'negative';
  text: string;
  source?: string;
}

export type ReviewDraftStatus = 'Generated' | 'Edited' | 'Copied' | 'Deleted';

export interface FeedbackSubmissionResponse {
  question: string;
  answers: string[];
}

export interface FeedbackSubmission {
  id: string;
  submissionId: string;
  businessId: string;
  ownerId: string;
  clientUid?: string;
  slug: string;
  responses: FeedbackSubmissionResponse[];
  additionalComments: string;
  sentiment: string;
  selectedHighlights: string[];
  standId?: string;
  standCode?: string;
  standName?: string;
  sessionId: string;
  createdAt?: unknown;
}

export interface ReviewDraft {
  id: string;
  draftId: string;
  businessId: string;
  ownerId: string;
  clientUid?: string;
  slug: string;
  feedbackSubmissionId: string;
  reviewText: string;
  language: ReviewLanguage;
  reviewStyle: ReviewStyle;
  variationSeed: number;
  sessionId: string;
  status: ReviewDraftStatus;
  generatedAt?: unknown;
  copiedAt?: unknown;
  deletedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type QuestionType = 'single' | 'multiple' | 'text' | 'rating' | 'boolean';

export type ClientAccessLevel = 'read_only' | 'qr_and_questions' | 'full';

export interface EnabledFeatures {
  aiReviewDrafts: boolean;
  customQuestions: boolean;
  pdfPosterExport: boolean;
  analyticsView: boolean;
  inStoreQrStands?: boolean;
  gbpAutoReply?: boolean;
  weeklyReports?: boolean;
  formTemplates?: boolean;
  qrStudio?: boolean;
  brandingSettings?: boolean;
}

export interface LocalizedQuestionContent {
  prompt: string;
  options: string[];
  placeholder?: string;
}

export interface FeedbackQuestion {
  id: string;
  prompt: string;
  type: QuestionType;
  options: string[];
  required: boolean;
  enabled?: boolean;
  placeholder?: string;
  translations?: Partial<Record<ReviewLanguage, LocalizedQuestionContent>>;
}

export interface BusinessCustomFieldSchema {
  key: string;
  label: string;
  placeholder: string;
  type?: 'text' | 'select';
  options?: string[];
  required?: boolean;
}

export interface BusinessCatalogItemSchema {
  label: string;
  hint: string;
  placeholder: string;
  emptyState: string;
  suggestions: string[];
  enabled?: boolean;
}

export interface BusinessSubcategoryUiConfig {
  icon: string;
  badgeText: string;
  nameLabel: string;
  typeLabel: string;
  showProductsFirst: boolean;
  highlightsLabel: string;
  highlightsPlaceholder: string;
}

export interface BusinessSubcategorySeoConfig {
  primaryPatterns: string[];
  secondaryKeywords: string[];
  locationPatterns: string[];
  hinglishPhrases: string[];
  hindiNouns?: string[];
  marathiNouns?: string[];
}

export interface BusinessMainCategoryRecord {
  categoryId: string;
  name: string;
  icon: string;
  description: string;
  legacyCategory: BusinessCategory;
  active: boolean;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessSubcategorySummary {
  subcategoryId: string;
  name: string;
  slug: string;
  icon?: string;
  legacyCategory?: BusinessCategory;
  active: boolean;
  order: number;
}

export interface BusinessTypeRecord {
  typeId: string;
  categoryId: string;
  name: string;
  description?: string;
  active: boolean;
  order: number;
  subcategories: BusinessSubcategorySummary[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessSubcategoryTemplate {
  templateId: string;
  categoryId: string;
  categoryName: string;
  typeId: string;
  typeName: string;
  subcategoryId: string;
  subcategoryName: string;
  legacyCategory: BusinessCategory;
  active: boolean;
  version: number;
  productsSchema: BusinessCatalogItemSchema;
  servicesSchema: BusinessCatalogItemSchema;
  customFields: BusinessCustomFieldSchema[];
  uiConfiguration: BusinessSubcategoryUiConfig;
  questionBank: FeedbackQuestion[];
  seoConfiguration: BusinessSubcategorySeoConfig;
  aiInstructions: string;
  supportedLanguages: ReviewLanguage[];
  sampleBusinessName?: string;
  sampleDescription?: string;
  updatedAt?: unknown;
}

export interface FeedbackTemplateRecord {
  templateId: string;
  subcategoryId: string;
  questions: FeedbackQuestion[];
  translations?: Record<string, Partial<Record<ReviewLanguage, LocalizedQuestionContent>>>;
  version?: number;
  updatedAt?: unknown;
}

export interface CategorizedSeoSuggestions {
  primary: string[];
  secondary: string[];
  locationBased: string[];
  all: string[];
}

export interface BusinessBranding {
  primaryColor: string;
  secondaryColor: string;
  questionColor?: string;
  backgroundColor?: string;
  welcomeMessage: string;
  thankYouMessage: string;
  defaultReviewStyle: ReviewStyle;
}

export interface QrConfig {
  isActive: boolean;
  fgColor: string;
  bgColor: string;
  token: string;
  includeLogo: boolean;
}

export type GbpFiveStarMode = 'auto_publish' | 'approval_required';
export type GbpMidStarMode = 'auto_publish' | 'approval_required';

export interface GbpReplySettings {
  fiveStarMode: GbpFiveStarMode;
  midStarMode: GbpMidStarMode;
  lowStarMode: 'manual_approval_only';
  brandVoice: string;
  autoSyncEnabled: boolean;
}

export interface WeeklyReportConfig {
  enabled: boolean;
  recipients: string[];
  autoMondayEnabled: boolean;
  lastGeneratedWeekKey?: string;
}

export const FORM_TEMPLATE_IDS = [
  'classic_cards',
  'emoji_checklist_light',
  'emoji_checklist_dark',
  'warm_editorial',
  'split_executive',
  'quick_tap_express',
  'spatial_glass_3d',
  'neo_brutal_3d',
  'obsidian_cyber_3d',
  'clay_soft_3d',
] as const;

export type FormTemplateId = (typeof FORM_TEMPLATE_IDS)[number];

export type ReviewFlowMode = 'ai_drafted_instant' | 'guided_questions';

export interface Business {
  id: string;
  ownerId: string;
  ownerName?: string;
  packageTier?: PackageTier;
  reviewFlowMode?: ReviewFlowMode;
  allowClientFlowModeSwitch?: boolean;
  clientEmail: string;
  clientUid?: string;
  clientAccessLevel: ClientAccessLevel;
  enabledFeatures: EnabledFeatures;
  slug: string;
  name: string;
  category: BusinessCategory;
  categoryId?: string;
  typeId?: string;
  subcategoryId?: string;
  subcategoryName?: string;
  templateVersion?: number;
  businessDescription?: string;
  operatingHours?: string;
  customAttributes?: Record<string, string>;
  address: string;
  locality?: string;
  city?: string;
  servicesOffered?: string[];
  productsOffered?: string[];
  businessHighlights?: string;
  phone: string;
  contactEmail: string;
  website?: string;
  googleReviewUrl: string;
  logoDataUrl: string;
  branding: BusinessBranding;
  qrConfig: QrConfig;
  questions: FeedbackQuestion[];
  formTemplate?: FormTemplateId;
  seoKeywords?: string[];
  seoKeywordsByLanguage?: Partial<Record<ReviewLanguage, string[]>>;
  referenceReviews?: ReferenceReviewItem[];
  qrStandLimit?: number;
  gbpSettings?: GbpReplySettings;
  weeklyReportConfig?: WeeklyReportConfig;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PublicProfile {
  businessId: string;
  ownerId: string;
  ownerName?: string;
  packageTier?: PackageTier;
  reviewFlowMode?: ReviewFlowMode;
  allowClientFlowModeSwitch?: boolean;
  clientUid?: string;
  slug: string;
  name: string;
  category: BusinessCategory;
  categoryId?: string;
  typeId?: string;
  subcategoryId?: string;
  subcategoryName?: string;
  templateVersion?: number;
  businessDescription?: string;
  operatingHours?: string;
  customAttributes?: Record<string, string>;
  address?: string;
  locality?: string;
  city?: string;
  servicesOffered?: string[];
  productsOffered?: string[];
  businessHighlights?: string;
  googleReviewUrl: string;
  logoDataUrl: string;
  enabledFeatures: EnabledFeatures;
  branding: BusinessBranding;
  qrConfig: QrConfig;
  pausedStandIds?: string[];
  questions: FeedbackQuestion[];
  formTemplate?: FormTemplateId;
  seoKeywords?: string[];
  seoKeywordsByLanguage?: Partial<Record<ReviewLanguage, string[]>>;
  referenceReviews?: ReferenceReviewItem[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessStats {
  businessId: string;
  ownerId: string;
  clientEmail: string;
  slug: string;
  scans: number;
  formsStarted?: number;
  generated: number;
  redirects: number;
  styleShort: number;
  styleDetailed: number;
  styleProfessional: number;
  updatedAt?: unknown;
}

export type ReviewEventType = 'scan' | 'form_start' | 'generate' | 'copy_redirect';

export interface ReviewEvent {
  id: string;
  businessId: string;
  ownerId: string;
  clientUid?: string;
  slug: string;
  eventType: ReviewEventType;
  reviewStyle: string;
  sentiment: string;
  language?: ReviewLanguage;
  selectedHighlights: string[];
  standId?: string;
  standCode?: string;
  standName?: string;
  sessionId?: string;
  createdAt?: unknown;
}

export interface QrStand {
  id: string;
  businessId: string;
  ownerId: string;
  clientUid?: string;
  clientEmail: string;
  slug: string;
  slotNumber: number;
  standCode: string;
  name: string;
  placement: string;
  isActive: boolean;
  fgColor: string;
  bgColor: string;
  includeLogo: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type QrStandRequestStatus = 'pending' | 'approved' | 'rejected';

export interface QrStandRequest {
  id: string;
  businessId: string;
  businessName: string;
  ownerId: string;
  clientUid?: string;
  clientEmail: string;
  requestedAdditionalStands: number;
  currentLimit: number;
  reason: string;
  status: QrStandRequestStatus;
  reviewedByUid?: string;
  reviewedByEmail?: string;
  adminNote?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type GbpConnectionStatus = 'disconnected' | 'connected' | 'pending_api_approval';

export interface GbpSelectedLocation {
  accountName: string;
  locationName: string;
  title: string;
  address?: string;
  storeCode?: string;
  placeId?: string;
}

export interface GbpConnection {
  businessId: string;
  ownerId: string;
  clientEmail: string;
  connectionStatus: GbpConnectionStatus;
  connectedEmail: string;
  accountName: string;
  locationName: string;
  locationTitle: string;
  placeId: string;
  selectedLocations?: GbpSelectedLocation[];
  notificationStatus?: 'enabled' | 'not_configured' | 'conflict' | 'error';
  notificationTopic?: string;
  notificationTypes?: string[];
  notificationError?: string;
  tokenStatus?: 'valid' | 'expired_or_revoked' | 'none';
  lastSyncedAt?: unknown;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type GbpReplyStatus =
  | 'pending_generation'
  | 'awaiting_approval'
  | 'auto_published'
  | 'manually_approved'
  | 'published'
  | 'failed'
  | 'ignored';

export interface GbpReview {
  id: string;
  businessId: string;
  ownerId: string;
  clientEmail: string;
  externalReviewId: string;
  reviewerName: string;
  starRating: number;
  comment: string;
  reviewDate: string;
  source: 'google_gbp_api' | 'pubsub_webhook' | 'manual_sync';
  aiReplyText: string;
  replyStatus: GbpReplyStatus;
  aiProvider: string;
  aiModelId: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  errorMessage?: string;
  publishedAt?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type AiOperationType = 'review_draft' | 'gbp_auto_reply' | 'seo_keywords';

export interface AiUsageLog {
  id?: string;
  requestId: string;
  businessId: string;
  ownerId: string;
  clientEmail?: string;
  provider?: string;
  operationType?: AiOperationType;
  modelName: string;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUsd?: number;
  status: 'success' | 'failed';
  errorCode: string;
  createdAt?: unknown;
}

export interface WeeklyModelUsageItem {
  provider: string;
  modelId: string;
  count: number;
  successCount: number;
  failedCount: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface WeeklyReport {
  id: string;
  businessId: string;
  businessName: string;
  ownerId: string;
  clientEmail: string;
  weekStart: string;
  weekEnd: string;
  reviewGenMetrics: {
    totalScans: number;
    uniqueSessions: number;
    formsStarted: number;
    draftsGenerated: number;
    googleRedirects: number;
    confirmedGoogleReviews: number;
    averageGoogleRating: number;
    bestStandName: string;
    bestStandScans: number;
    lowestStandName: string;
    lowestStandScans: number;
  };
  autoReplyMetrics: {
    totalNewReviews: number;
    aiRepliesGenerated: number;
    autoPublished: number;
    waitingApproval: number;
    manuallyApproved: number;
    failedReplies: number;
    ignoredReviews: number;
  };
  aiUsageMetrics: {
    totalRequests: number;
    successfulRequests: number;
    failedRequests: number;
    totalTokens: number;
    estimatedCostUsd: number;
    byModel: WeeklyModelUsageItem[];
  };
  dispatchedToEmails: string[];
  dispatchedAt?: string;
  generatedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AdminUser {
  uid: string;
  email: string;
  addedBy: string;
  createdAt?: unknown;
}

export interface AdminEmail {
  email: string;
  addedBy: string;
  createdAt?: unknown;
}

export type QualityIssueType =
  | 'invented_claim'
  | 'contradiction'
  | 'repetition'
  | 'script_mismatch'
  | 'ai_cliche'
  | 'formatting_violation'
  | 'empty_output';

export interface QualityIssue {
  type: QualityIssueType;
  severity: 'error' | 'warning';
  message: string;
  evidence?: string;
}

export interface ReviewQualityReport {
  score: number;
  passed: boolean;
  language: ReviewLanguage;
  inventedClaimCount: number;
  contradictionCount: number;
  repetitionCount: number;
  scriptCompliant: boolean;
  clicheCount: number;
  groundedFactCount: number;
  autoRepaired: boolean;
  copiedReferenceCount?: number;
  ownerHallucinationCount?: number;
  originalityPassed?: boolean;
  issues: QualityIssue[];
}

export interface ReviewEvaluation {
  id: string;
  evalId: string;
  businessId: string;
  businessName: string;
  ownerId: string;
  clientUid?: string;
  slug: string;
  category: BusinessCategory;
  language: ReviewLanguage;
  reviewStyle: ReviewStyle;
  draftId?: string;
  source: 'live_customer' | 'admin_benchmark';
  modelId: string;
  score: number;
  passed: boolean;
  inventedClaimCount: number;
  contradictionCount: number;
  repetitionCount: number;
  scriptCompliant: boolean;
  clicheCount: number;
  groundedFactCount: number;
  autoRepaired: boolean;
  issues: QualityIssue[];
  responsesSummary: string;
  generatedReview: string;
  createdAt?: unknown;
}

export type CurationStatus = 'pending' | 'approved' | 'archived';

export interface ConsentedExample {
  id: string;
  exampleId: string;
  businessId: string;
  ownerId: string;
  slug: string;
  category: BusinessCategory;
  language: ReviewLanguage;
  reviewStyle: ReviewStyle;
  responsesSummary: string;
  additionalComments: string;
  generatedReview: string;
  finalReview: string;
  qualityScore: number;
  consentGiven: boolean;
  curationStatus: CurationStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

