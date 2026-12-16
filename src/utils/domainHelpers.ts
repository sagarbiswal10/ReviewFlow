import {
  FORM_TEMPLATE_IDS,
  type ClientAccessLevel,
  type EnabledFeatures,
  type FormTemplateId,
  type GbpReplySettings,
  type PackageTier,
  type ReviewEventType,
  type ReviewLanguage,
  type WeeklyReportConfig,
} from '../types';

export const VISITOR_QUOTA_MAX_GENERATIONS = 5;
export const VISITOR_QUOTA_WINDOW_MS = 5 * 60 * 1000;

export const DEFAULT_ENABLED_FEATURES_SAFE: EnabledFeatures = {
  aiReviewDrafts: true,
  customQuestions: true,
  pdfPosterExport: true,
  analyticsView: true,
  inStoreQrStands: true,
  gbpAutoReply: false,
  weeklyReports: true,
  formTemplates: true,
  qrStudio: true,
  brandingSettings: true,
};

export function clampString(val: unknown, max: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, max);
}

export function normalizeEmail(raw: string): string {
  return String(raw || '').trim().toLowerCase().slice(0, 120);
}

export function sanitizeSlug(raw: string): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 76);
  if (cleaned.length >= 2) {
    return cleaned;
  }
  return `biz-${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeFormTemplate(val?: unknown): FormTemplateId {
  if (typeof val === 'string' && (FORM_TEMPLATE_IDS as readonly string[]).includes(val)) {
    return val as FormTemplateId;
  }
  return 'classic_cards';
}

export function resolveVisitorQuotaState(
  rawCount: unknown,
  rawResetAt: unknown,
  nowMs = Date.now(),
  maxGenerations = VISITOR_QUOTA_MAX_GENERATIONS,
  windowMs = VISITOR_QUOTA_WINDOW_MS,
): { generationCount: number; quotaResetAt: number; expired: boolean } {
  const numericCount =
    typeof rawCount === 'number' && Number.isFinite(rawCount)
      ? Math.max(0, Math.min(maxGenerations, Math.floor(rawCount)))
      : 0;
  const numericResetAt =
    typeof rawResetAt === 'number' && Number.isFinite(rawResetAt) && rawResetAt > 0
      ? Math.floor(rawResetAt)
      : 0;

  if (numericCount === 0) {
    return { generationCount: 0, quotaResetAt: 0, expired: false };
  }

  // Legacy persisted state without reset timestamp should start a clean window or expire
  if (!numericResetAt) {
    return {
      generationCount: numericCount,
      quotaResetAt: nowMs + windowMs,
      expired: false,
    };
  }

  if (nowMs >= numericResetAt) {
    return { generationCount: 0, quotaResetAt: 0, expired: true };
  }

  return {
    generationCount: numericCount,
    quotaResetAt: Math.min(numericResetAt, nowMs + windowMs),
    expired: false,
  };
}

export function formatQuotaCountdown(resetAtMs: number, nowMs = Date.now()): string {
  const remainingMs = Math.max(0, resetAtMs - nowMs);
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function sanitizeEnabledFeatures(features?: Partial<EnabledFeatures>): EnabledFeatures {
  return {
    aiReviewDrafts: features?.aiReviewDrafts ?? DEFAULT_ENABLED_FEATURES_SAFE.aiReviewDrafts,
    customQuestions: features?.customQuestions ?? DEFAULT_ENABLED_FEATURES_SAFE.customQuestions,
    pdfPosterExport: features?.pdfPosterExport ?? DEFAULT_ENABLED_FEATURES_SAFE.pdfPosterExport,
    analyticsView: features?.analyticsView ?? DEFAULT_ENABLED_FEATURES_SAFE.analyticsView,
    inStoreQrStands: features?.inStoreQrStands ?? DEFAULT_ENABLED_FEATURES_SAFE.inStoreQrStands,
    gbpAutoReply: features?.gbpAutoReply ?? DEFAULT_ENABLED_FEATURES_SAFE.gbpAutoReply,
    weeklyReports: features?.weeklyReports ?? DEFAULT_ENABLED_FEATURES_SAFE.weeklyReports,
    formTemplates: features?.formTemplates ?? DEFAULT_ENABLED_FEATURES_SAFE.formTemplates,
    qrStudio: features?.qrStudio ?? DEFAULT_ENABLED_FEATURES_SAFE.qrStudio,
    brandingSettings: features?.brandingSettings ?? DEFAULT_ENABLED_FEATURES_SAFE.brandingSettings,
  };
}

export function sanitizeGbpSettings(settings?: Partial<GbpReplySettings>): GbpReplySettings {
  return {
    fiveStarMode:
      settings?.fiveStarMode === 'approval_required' ? 'approval_required' : 'auto_publish',
    midStarMode:
      settings?.midStarMode === 'auto_publish' ? 'auto_publish' : 'approval_required',
    // Security & reputation safeguard: 1–2 star reviews always require manual approval.
    lowStarMode: 'manual_approval_only',
    brandVoice: clampString(settings?.brandVoice ?? '', 400),
    autoSyncEnabled: settings?.autoSyncEnabled ?? true,
  };
}

export function sanitizeWeeklyReportConfig(
  config?: Partial<WeeklyReportConfig>,
  fallbackEmail = '',
): WeeklyReportConfig {
  const cleanFallback = normalizeEmail(fallbackEmail);
  const recipients = Array.isArray(config?.recipients)
    ? config.recipients
        .map((r) => normalizeEmail(String(r || '')))
        .filter((r) => Boolean(r) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r))
        .slice(0, 10)
    : cleanFallback && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanFallback)
      ? [cleanFallback]
      : [];
  return {
    enabled: config?.enabled ?? true,
    recipients,
    autoMondayEnabled: config?.autoMondayEnabled ?? true,
    ...(config?.lastGeneratedWeekKey
      ? { lastGeneratedWeekKey: clampString(config.lastGeneratedWeekKey, 24) }
      : {}),
  };
}

export function sanitizeAccessLevel(level?: unknown): ClientAccessLevel {
  if (level === 'read_only' || level === 'qr_and_questions' || level === 'full') {
    return level;
  }
  return 'full';
}

export function getTimestampMs(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof value === 'object' && value !== null) {
    const candidate = value as {
      toMillis?: () => number;
      toDate?: () => Date;
      seconds?: unknown;
      _seconds?: unknown;
    };
    if (typeof candidate.toMillis === 'function') {
      try {
        const ms = candidate.toMillis();
        if (Number.isFinite(ms)) return ms;
      } catch {
        // Fallback below
      }
    }
    if (typeof candidate.toDate === 'function') {
      try {
        const ms = candidate.toDate().getTime();
        if (Number.isFinite(ms)) return ms;
      } catch {
        // Fallback below
      }
    }
    const rawSec = candidate.seconds ?? candidate._seconds;
    if (rawSecondsOrUnknown(rawSec) !== null) {
      const sec = Number(rawSec);
      if (Number.isFinite(sec)) return sec * 1000;
    }
  }
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : 0;
  }
  return 0;
}

function rawSecondsOrUnknown(v: unknown): unknown {
  return v !== undefined && v !== null ? v : null;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getMondaySundayWindow(
  weekOffset = 0,
  referenceDate = new Date(),
): {
  weekStart: string;
  weekEnd: string;
  startMs: number;
  endMs: number;
} {
  const day = referenceDate.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + diffToMonday + weekOffset * 7,
  );
  const sunday = new Date(
    monday.getFullYear(),
    monday.getMonth(),
    monday.getDate() + 6,
    23,
    59,
    59,
    999,
  );
  return {
    weekStart: toIsoDate(monday),
    weekEnd: toIsoDate(sunday),
    startMs: monday.getTime(),
    endMs: sunday.getTime(),
  };
}

export function isMondayToday(referenceDate = new Date()): boolean {
  return referenceDate.getDay() === 1;
}

export function formatReviewEventActionLabel(eventType: ReviewEventType | string): string {
  if (eventType === 'scan') return 'QR Scan';
  if (eventType === 'form_start') return 'Started Form';
  if (eventType === 'generate') return 'AI Draft Created';
  return 'Opened Google Review';
}

export function getPortalTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'Good morning';
  if (hour >= 12 && hour < 17) return 'Good afternoon';
  if (hour >= 17 && hour < 21) return 'Good evening';
  return 'Hello';
}

export function sanitizePackageTier(tier?: unknown): PackageTier {
  if (tier === 'standard') return 'standard';
  return 'standard_plus';
}

export function filterGuidedQuestions<T extends { id?: string }>(
  questions: readonly T[] | null | undefined,
): T[] {
  if (!Array.isArray(questions)) return [];
  return questions.filter((q) => q && q.id !== '__dynamic_composer_config__');
}

export function sanitizeReviewFlowMode(
  mode?: unknown,
): 'ai_drafted_instant' | 'guided_questions' | 'voice_review' {
  if (mode === 'ai_drafted_instant') return 'ai_drafted_instant';
  if (mode === 'voice_review') return 'voice_review';
  return 'guided_questions';
}

export function sanitizeReviewFlowModeForTier(
  mode?: unknown,
  tier?: unknown,
): 'ai_drafted_instant' | 'guided_questions' | 'voice_review' {
  // ₹3,000 Standard Plan supports English Ready AI Drafts only; ₹4,000 Standard Plus unlocks Voice Review & Guided Questions
  if (sanitizePackageTier(tier) === 'standard') {
    return 'ai_drafted_instant';
  }
  return sanitizeReviewFlowMode(mode);
}

export function getAllowedLanguagesForTier(tier?: unknown): ReviewLanguage[] {
  return sanitizePackageTier(tier) === 'standard' ? ['en'] : ['en', 'hi', 'mr', 'hinglish'];
}

export function isLanguageAllowedForTier(language: unknown, tier?: unknown): boolean {
  const lang = typeof language === 'string' ? (language as ReviewLanguage) : 'en';
  return getAllowedLanguagesForTier(tier).includes(lang);
}

export function sanitizeShortTagList(val: unknown, maxItems = 15, maxLen = 60): string[] {
  if (!Array.isArray(val)) return [];
  const seen = new Set<string>();
  const clean: string[] = [];
  for (const item of val) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim().slice(0, maxLen);
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      clean.push(trimmed);
      if (clean.length >= maxItems) break;
    }
  }
  return clean;
}

export function resolvePersistedInstantSeed(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null | undefined,
  slug: string,
  maxBank = 55,
): number {
  const key = `reviewflow_instant_seed_${slug || 'default'}`;
  try {
    if (!storage) return 1;
    const prev = Number.parseInt(storage.getItem(key) || '', 10);
    if (Number.isFinite(prev) && prev >= 1 && prev <= maxBank) {
      return prev;
    }
    storage.setItem(key, '1');
    return 1;
  } catch {
    return 1;
  }
}

export function advancePersistedInstantSeed(
  storage: Pick<Storage, 'setItem'> | null | undefined,
  slug: string,
  currentSeed: number,
  maxBank = 55,
): number {
  const safeCurrent =
    Number.isFinite(currentSeed) && currentSeed >= 1 ? Math.floor(currentSeed) : 1;
  const next = (safeCurrent % maxBank) + 1;
  try {
    storage?.setItem(`reviewflow_instant_seed_${slug || 'default'}`, String(next));
  } catch {
    // Ignore storage quota failures
  }
  return next;
}

export const INSTANT_REFRESH_MAX_PER_SCAN = 1;

export type ScanNavigationKind = 'navigate' | 'reload' | 'back_forward';

export function detectScanNavigationKind(): ScanNavigationKind {
  if (typeof window === 'undefined' || typeof performance === 'undefined') {
    return 'navigate';
  }
  try {
    const entries = performance.getEntriesByType?.('navigation');
    const first = entries && (entries[0] as PerformanceNavigationTiming | undefined);
    if (first?.type === 'reload' || first?.type === 'back_forward' || first?.type === 'navigate') {
      return first.type;
    }
    const legacyNav = (performance as Performance & { navigation?: { type?: number } }).navigation;
    if (legacyNav?.type === 1) return 'reload';
    if (legacyNav?.type === 2) return 'back_forward';
  } catch {
    // Default cleanly to navigate when Navigation Timing is unavailable
  }
  return 'navigate';
}

export function resolveScanSessionAndRefreshState(
  sessionStore: Pick<Storage, 'getItem' | 'setItem'> | null | undefined,
  localStore: Pick<Storage, 'getItem' | 'setItem'> | null | undefined,
  businessId: string,
  slug: string,
  navKind: ScanNavigationKind,
  nowMs = Date.now(),
): { sessionId: string; refreshUsedCount: number } {
  const scope = businessId || slug || 'default';
  const sidKey = `reviewflow_sid_${scope}`;
  const refreshKey = `reviewflow_instant_refresh_${slug || businessId || 'default'}`;

  const createFreshSessionId = () =>
    `sess_${nowMs.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  if (navKind === 'navigate') {
    const sessionId = createFreshSessionId();
    try {
      sessionStore?.setItem(sidKey, sessionId);
      sessionStore?.setItem(refreshKey, '0');
    } catch {
      // Ignore storage quota failures
    }
    try {
      localStore?.setItem(refreshKey, '0');
    } catch {
      // Ignore storage quota failures
    }
    return { sessionId, refreshUsedCount: 0 };
  }

  let sessionId = '';
  try {
    sessionId = sessionStore?.getItem(sidKey) || '';
    if (!sessionId) {
      sessionId = createFreshSessionId();
      sessionStore?.setItem(sidKey, sessionId);
    }
  } catch {
    sessionId = createFreshSessionId();
  }

  let refreshUsedCount = 0;
  try {
    const rawSess = Number.parseInt(sessionStore?.getItem(refreshKey) || '', 10);
    const rawLocal = Number.parseInt(localStore?.getItem(refreshKey) || '', 10);
    const validSess = Number.isFinite(rawSess) && rawSess > 0 ? rawSess : 0;
    const validLocal = Number.isFinite(rawLocal) && rawLocal > 0 ? rawLocal : 0;
    refreshUsedCount = Math.max(validSess, validLocal);
  } catch {
    refreshUsedCount = 0;
  }

  return { sessionId, refreshUsedCount };
}

export function markInstantRefreshUsed(
  sessionStore: Pick<Storage, 'setItem'> | null | undefined,
  localStore: Pick<Storage, 'setItem'> | null | undefined,
  businessId: string,
  slug: string,
  nextCount = 1,
): number {
  const safeCount = Math.max(1, Math.floor(nextCount));
  const refreshKey = `reviewflow_instant_refresh_${slug || businessId || 'default'}`;
  try {
    sessionStore?.setItem(refreshKey, String(safeCount));
  } catch {
    // Ignore storage quota failures
  }
  try {
    localStore?.setItem(refreshKey, String(safeCount));
  } catch {
    // Ignore storage quota failures
  }
  return safeCount;
}

const COMMON_EMAIL_DOMAIN_TYPOS: Record<string, string> = {
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'gmail.om': 'gmail.com',
  'gmail.cmo': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmial.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmaill.com': 'gmail.com',
  'yahoo.co': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'yaho.com': 'yahoo.com',
  'outlook.co': 'outlook.com',
  'outlook.con': 'outlook.com',
  'hotmail.co': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
  'icloud.co': 'icloud.com',
  'icloud.con': 'icloud.com',
};

export function validateRecipientEmail(
  rawEmail: string,
): { ok: true; email: string } | { ok: false; error: string; suggestion?: string } {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email) {
    return { ok: false, error: 'Email address cannot be empty.' };
  }
  if (email.length > 160 || /\s/.test(email) || email.includes('..')) {
    return { ok: false, error: `Invalid email address "${rawEmail.trim()}".` };
  }
  const atIdx = email.indexOf('@');
  if (atIdx <= 0 || atIdx !== email.lastIndexOf('@')) {
    return { ok: false, error: `Invalid email address "${rawEmail.trim()}".` };
  }
  const localPart = email.slice(0, atIdx);
  const domainPart = email.slice(atIdx + 1);
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(localPart) || localPart.startsWith('.') || localPart.endsWith('.')) {
    return { ok: false, error: `Invalid email address "${rawEmail.trim()}".` };
  }
  const domainLabels = domainPart.split('.');
  const tld = domainLabels[domainLabels.length - 1] || '';
  if (
    domainLabels.length < 2 ||
    domainLabels.some((lbl) => !/^[a-z0-9-]+$/i.test(lbl) || lbl.startsWith('-') || lbl.endsWith('-')) ||
    !/^[a-z]{2,24}$/i.test(tld)
  ) {
    return { ok: false, error: `Invalid email domain in "${rawEmail.trim()}".` };
  }
  const typoFixDomain = COMMON_EMAIL_DOMAIN_TYPOS[domainPart];
  if (typoFixDomain) {
    const suggested = `${localPart}@${typoFixDomain}`;
    return {
      ok: false,
      error: `Invalid email "${email}" — did you mean "${suggested}"?`,
      suggestion: suggested,
    };
  }
  if (/\.(con|cmo|cpm|vom)$/i.test(domainPart)) {
    const suggested = `${localPart}@${domainPart.replace(/\.(con|cmo|cpm|vom)$/i, '.com')}`;
    return {
      ok: false,
      error: `Invalid email domain "${email}" — did you mean "${suggested}"?`,
      suggestion: suggested,
    };
  }
  return { ok: true, email };
}

export function parseAndValidateRecipientEmails(
  rawInput: string | string[],
): { ok: true; emails: string[] } | { ok: false; error: string; suggestion?: { badEmail: string; fixedEmail: string } } {
  const tokens = Array.isArray(rawInput)
    ? rawInput.map((item) => String(item || '').trim()).filter(Boolean)
    : String(rawInput || '')
        .split(/[,;\n]+/)
        .map((item) => item.trim())
        .filter(Boolean);

  if (tokens.length === 0) {
    return { ok: false, error: 'Enter at least one valid contact email separated by commas.' };
  }

  const cleanList: string[] = [];
  const seen = new Set<string>();
  for (const token of tokens) {
    const check = validateRecipientEmail(token);
    if (!check.ok) {
      return {
        ok: false,
        error: check.error,
        ...(check.suggestion ? { suggestion: { badEmail: token.trim().toLowerCase(), fixedEmail: check.suggestion } } : {}),
      };
    }
    if (!seen.has(check.email)) {
      seen.add(check.email);
      cleanList.push(check.email);
    }
  }

  return { ok: true, emails: cleanList.slice(0, 15) };
}

export interface EmailScopedBusinessLike {
  id: string;
  clientEmail?: string | null;
}

export function doesBusinessMatchUserEmail(
  business: EmailScopedBusinessLike | null | undefined,
  userEmail?: string | null,
): boolean {
  const normalizedUser = normalizeEmail(userEmail || '');
  if (!normalizedUser || !business) return false;
  return normalizeEmail(business.clientEmail || '') === normalizedUser;
}

export function getOwnEmailClientBusinesses<T extends EmailScopedBusinessLike>(
  businesses: T[],
  userEmail?: string | null,
): T[] {
  return businesses.filter((b) => doesBusinessMatchUserEmail(b, userEmail));
}

export function resolveClientPortalScope<T extends EmailScopedBusinessLike>(params: {
  isAdmin: boolean;
  businesses: T[];
  userEmail?: string | null;
}): {
  ownEmailBusinesses: T[];
  hasClientBusinessForEmail: boolean;
  portalBusinesses: T[];
} {
  const ownEmailBusinesses = getOwnEmailClientBusinesses(params.businesses, params.userEmail);
  return {
    ownEmailBusinesses,
    hasClientBusinessForEmail: params.isAdmin
      ? ownEmailBusinesses.length > 0
      : params.businesses.length > 0,
    portalBusinesses: params.businesses,
  };
}

export function shouldUseAdminPrivilegesInClientPortal(params: {
  isAdmin: boolean;
  business: EmailScopedBusinessLike | null | undefined;
  userEmail?: string | null;
}): boolean {
  if (!params.isAdmin) return false;
  return !doesBusinessMatchUserEmail(params.business, params.userEmail);
}


