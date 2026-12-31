import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart3,
  Bot,
  Calendar,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileBarChart2,
  FileText,
  Home,
  KeyRound,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  LogOut,
  Menu,
  Monitor,
  Moon,
  Package,
  Palette,
  PauseCircle,
  Plus,
  QrCode,
  Search,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Store,
  Sun,
  Tag,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type {
  Business,
  BusinessStats,
  PublicProfile,
  ReviewDraft,
  ReviewEvent,
} from '../types';
import {
  claimBusinessClientUid,
  subscribeToBusinessEvents,
  subscribeToBusinessReviewDrafts,
  subscribeToBusinessStats,
} from '../services/businessService';
import { useBusinessKnowledgeProfile } from '../services/knowledgeProfileService';
import { copyToClipboard } from '../utils/clipboard';
import { getPublicAppUrl } from '../utils/apiClient';
import { downloadQrPdf, downloadQrPng, renderQrToCanvas } from '../utils/qrAndPdf';
import {
  doesBusinessMatchUserEmail,
  filterGuidedQuestions,
  getPortalTimeGreeting,
  sanitizePackageTier,
  sanitizeReviewFlowModeForTier,
  shouldUseAdminPrivilegesInClientPortal,
} from '../utils/domainHelpers';
import { hasPasswordProvider, sanitizeExternalUrl } from '../utils/urlAndAuth';
import { AnimatePresence, motion } from 'motion/react';
import { useAutoDismiss } from '../hooks/useAutoDismiss';
import { useLenisSmoothScroll } from '../hooks/useLenisSmoothScroll';
import { useIridescentButtonRipple } from '../hooks/useIridescentButtonRipple';
import { getFormTemplateById } from '../data/formTemplates';
import { AccountSecurityModal } from './AccountSecurityModal';
import { BusinessLogo } from './BusinessLogo';
import {
  BusinessIntelligenceWorkspace,
  type IntelligenceSubTab,
} from './BusinessIntelligenceWorkspace';
import { BusinessInsightsPanel } from './BusinessInsightsPanel';
import { QrStudioTab } from './QrStudioTab';
import { QuestionBuilderTab } from './QuestionBuilderTab';
import { BrandingTab } from './BrandingTab';
import { CustomerReviewFlow } from './CustomerReviewFlow';
import { QrStandsTab } from './QrStandsTab';
import { WeeklyReportsTab } from './WeeklyReportsTab';
import { TemplatesTab } from './TemplatesTab';
import { FullActivityPage } from './FullActivityPage';
import {
  getSaasSurfaceClasses,
  SaasButton,
  SaasCard,
  SaasKpiCard,
  SaasStatusDot,
} from './ui/saas-primitives';
import { WarmGlassBackdrop } from './ui/WarmGlassBackdrop';

type PortalTab =
  | 'qr_features'
  | 'analytics'
  | 'full_activity'
  | 'qr_stands'
  | 'bi_overview'
  | 'bi_products'
  | 'bi_services'
  | 'bi_staff'
  | 'bi_attributes'
  | 'bi_seo'
  | 'gbp_reply'
  | 'weekly_reports'
  | 'templates'
  | 'qr_editor'
  | 'questions'
  | 'branding'
  | 'preview';
type ReportPeriod = 'daily' | '7d' | '1m' | 'date' | 'all';
type PortalTheme = 'dark' | 'light';

interface ClientPortalViewProps {
  user: User;
  isAdmin: boolean;
  businesses: Business[];
  activeBusiness: Business | null;
  onSelectBusiness: (id: string) => void;
  onOpenNewBusiness: () => void;
  onViewLanding: () => void;
  onSwitchToAdmin?: () => void;
  onLinkEmailPassword?: (password: string) => Promise<void>;
  onSignOut: () => void;
}

const ACCESS_LABELS = {
  read_only: 'View & Download Only',
  qr_and_questions: 'QR Studio & Questions',
  full: 'Full Self-Service',
} as const;

function parseEventMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') {
    return Number.isFinite(ts) ? ts : 0;
  }
  if (ts instanceof Date) {
    const ms = ts.getTime();
    return Number.isFinite(ms) ? ms : 0;
  }
  if (typeof ts === 'object' && ts !== null) {
    const candidate = ts as {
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
        // Fallback to seconds fields below
      }
    }
    if (typeof candidate.toDate === 'function') {
      try {
        const ms = candidate.toDate().getTime();
        if (Number.isFinite(ms)) return ms;
      } catch {
        // Fallback to seconds fields below
      }
    }
    const rawSeconds = candidate.seconds ?? candidate._seconds;
    if (rawSeconds !== undefined && rawSeconds !== null) {
      const sec = Number(rawSeconds);
      if (Number.isFinite(sec)) return sec * 1000;
    }
  }
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

function formatRelativeTime(ts: unknown): string {
  const ms = parseEventMs(ts);
  if (!ms) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay}d ago`;
  return new Date(ms).toLocaleDateString();
}

function toLocalDateStr(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDateLabel(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatEventDateTime(ts: unknown): string {
  const ms = parseEventMs(ts);
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function ClientPortalView({
  user,
  isAdmin,
  businesses,
  activeBusiness,
  onSelectBusiness,
  onOpenNewBusiness,
  onViewLanding,
  onSwitchToAdmin,
  onLinkEmailPassword,
  onSignOut,
}: ClientPortalViewProps) {
  const [theme, setTheme] = useState<PortalTheme>(() => {
    try {
      const saved = localStorage.getItem('reviewflow_portal_theme');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [activeTab, setActiveTab] = useState<PortalTab>('qr_features');
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const bizParam = params.get('businessId');
    if (bizParam && businesses.some((b) => b.id === bizParam)) {
      if (activeBusiness?.id !== bizParam) {
        onSelectBusiness(bizParam);
      }
      params.delete('businessId');
      const nextSearch = params.toString();
      const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`;
      window.history.replaceState({}, '', nextUrl);
    }
  }, [businesses, activeBusiness?.id, onSelectBusiness]);
  const [searchQuery, setSearchQuery] = useState('');
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [hoveredBucketIdx, setHoveredBucketIdx] = useState<number | null>(null);
  const [stats, setStats] = useState<BusinessStats | null>(null);
  const [events, setEvents] = useState<ReviewEvent[]>([]);
  const [reviewDrafts, setReviewDrafts] = useState<ReviewDraft[]>([]);
  const [eventsAccessError, setEventsAccessError] = useState<string | null>(null);
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('all');
  const [selectedDate, setSelectedDate] = useState<string>(() => toLocalDateStr(new Date()));
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfExportError, setPdfExportError] = useState<string | null>(null);
  useAutoDismiss(eventsAccessError, () => setEventsAccessError(null));
  useAutoDismiss(pdfExportError, () => setPdfExportError(null));
  const [accountSecurityOpen, setAccountSecurityOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useLenisSmoothScroll(mobileSidebarOpen || accountSecurityOpen || switcherOpen);
  useIridescentButtonRipple();

  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileSidebarOpen]);

  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const switcherRef = useRef<HTMLDivElement | null>(null);
  const claimedAttemptRef = useRef<Set<string>>(new Set());
  const claimingInFlightRef = useRef<Set<string>>(new Set());
  const hasPasswordAuth = hasPasswordProvider(user.providerData);

  const isDark = theme === 'dark';

  const handleThemeChange = (next: PortalTheme) => {
    setTheme(next);
    try {
      localStorage.setItem('reviewflow_portal_theme', next);
    } catch {
      // ignore storage failures
    }
  };

  useEffect(() => {
    if (!switcherOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [switcherOpen]);

  const activeBizId = activeBusiness?.id ?? '';
  const activeBizOwnerId = activeBusiness?.ownerId ?? '';
  const activeBizClientEmail = activeBusiness?.clientEmail ?? '';
  const activeBizClientUid = activeBusiness?.clientUid ?? '';
  const isClientUidLinked = activeBizClientUid === user.uid;

  useEffect(() => {
    if (
      !activeBusiness ||
      isAdmin ||
      activeBizOwnerId === user.uid ||
      isClientUidLinked
    ) {
      return;
    }
    const normalizedEmail = (user.email || '').trim().toLowerCase();
    const attemptKey = `${activeBizId}:${user.uid}`;
    if (
      normalizedEmail &&
      activeBizClientEmail === normalizedEmail &&
      !claimedAttemptRef.current.has(attemptKey) &&
      !claimingInFlightRef.current.has(attemptKey)
    ) {
      claimingInFlightRef.current.add(attemptKey);
      claimBusinessClientUid(activeBusiness, user.uid)
        .then((res) => {
          claimedAttemptRef.current.add(attemptKey);
          if (!res.ok && res.error) {
            setEventsAccessError(res.error);
          }
        })
        .catch((err) => {
          claimedAttemptRef.current.add(attemptKey);
          setEventsAccessError(
            err instanceof Error ? err.message : 'Unable to link client account.',
          );
        })
        .finally(() => {
          claimingInFlightRef.current.delete(attemptKey);
        });
    }
  }, [
    activeBizId,
    activeBizOwnerId,
    activeBizClientEmail,
    isClientUidLinked,
    user.uid,
    user.email,
    isAdmin,
  ]);

  useEffect(() => {
    if (!activeBizId) {
      setStats(null);
      setEvents([]);
      setReviewDrafts([]);
      setEventsAccessError(null);
      return;
    }
    setEventsAccessError(null);
    setPdfExportError(null);
    const unsubStats = subscribeToBusinessStats(
      activeBizId,
      (next) => {
        setStats(next);
      },
      (err) => {
        setStats(null);
        setEventsAccessError((prev) => prev || err?.message || 'Unable to load analytics stats.');
      },
    );
    const unsubEvents = subscribeToBusinessEvents(
      activeBizId,
      activeBizOwnerId,
      user.uid,
      isAdmin,
      (nextEvents) => {
        setEvents(nextEvents);
        setEventsAccessError(null);
      },
      (err) => {
        setEvents([]);
        setEventsAccessError(err?.message || 'Unable to load event history from Firestore.');
      },
      activeBizClientUid,
    );
    const unsubDrafts = subscribeToBusinessReviewDrafts(
      activeBizId,
      activeBizOwnerId,
      user.uid,
      isAdmin,
      (nextDrafts) => {
        setReviewDrafts(nextDrafts);
      },
      () => {
        setReviewDrafts([]);
      },
      activeBizClientUid,
    );
    return () => {
      unsubStats();
      unsubEvents();
      unsubDrafts();
    };
  }, [activeBizId, activeBizOwnerId, isClientUidLinked, user.uid, isAdmin]);

  const effectivePackageTier = sanitizePackageTier(activeBusiness?.packageTier);
  const effectiveFlowMode = sanitizeReviewFlowModeForTier(
    activeBusiness?.reviewFlowMode,
    effectivePackageTier,
  );
  const portalIsAdmin = shouldUseAdminPrivilegesInClientPortal({
    isAdmin,
    business: activeBusiness,
    userEmail: user.email,
  });
  const isStandardPlan = effectivePackageTier === 'standard';
  const isGuidedQuestionsAllowed =
    !isStandardPlan &&
    (effectiveFlowMode === 'guided_questions' ||
      activeBusiness?.allowClientFlowModeSwitch !== false ||
      portalIsAdmin);

  useEffect(() => {
    if (!activeBusiness) return;
    const f = activeBusiness.enabledFeatures;
    const isTabDisabledByFeature =
      ((activeTab === 'analytics' || activeTab === 'full_activity') && !f.analyticsView) ||
      (activeTab === 'templates' && f.formTemplates === false) ||
      (activeTab === 'qr_editor' && f.qrStudio === false) ||
      (activeTab === 'questions' && (!f.customQuestions || !isGuidedQuestionsAllowed)) ||
      (activeTab === 'branding' && f.brandingSettings === false) ||
      (activeTab === 'qr_stands' && f.inStoreQrStands === false) ||
      activeTab === 'gbp_reply' ||
      (activeTab === 'weekly_reports' && f.weeklyReports === false);

    if (isTabDisabledByFeature) {
      setActiveTab('qr_features');
      return;
    }

    if (portalIsAdmin) return;
    const allowedReadOnly: PortalTab[] = [
      'qr_features',
      'analytics',
      'full_activity',
      'qr_stands',
      'weekly_reports',
      'templates',
      'preview',
    ];
    if (
      activeBusiness.clientAccessLevel === 'read_only' &&
      !allowedReadOnly.includes(activeTab)
    ) {
      setActiveTab('qr_features');
    } else if (
      activeBusiness.clientAccessLevel === 'qr_and_questions' &&
      activeTab === 'branding'
    ) {
      setActiveTab('qr_features');
    }
  }, [
    activeBusiness?.id,
    activeBusiness?.clientAccessLevel,
    activeBusiness?.enabledFeatures,
    isGuidedQuestionsAllowed,
    activeTab,
    portalIsAdmin,
  ]);

  const publicBaseUrl = getPublicAppUrl();
  const reviewUrl = activeBusiness
    ? `${publicBaseUrl}/review/${activeBusiness.slug}?v=${activeBusiness.qrConfig.token}`
    : '';
  const displayReviewUrl = reviewUrl.replace(/^https?:\/\//, '');

  const qrFgColor = activeBusiness?.qrConfig.fgColor || '#0F172A';
  const qrBgColor = activeBusiness?.qrConfig.bgColor || '#FFFFFF';
  const qrIncludeLogo = Boolean(activeBusiness?.qrConfig.includeLogo);
  const qrLogoSrc = activeBusiness?.logoDataUrl || '';

  useEffect(() => {
    const canvas = qrCanvasRef.current;
    if (!canvas || !activeBusiness?.id || activeTab !== 'qr_features') return;
    renderQrToCanvas({
      canvas,
      url: reviewUrl,
      fgColor: qrFgColor,
      bgColor: qrBgColor,
      size: 200,
      includeLogo: qrIncludeLogo,
      logoSrc: qrLogoSrc,
    });
  }, [
    activeBusiness?.id,
    reviewUrl,
    qrFgColor,
    qrBgColor,
    qrIncludeLogo,
    qrLogoSrc,
    activeTab,
  ]);

  const accessLevel = activeBusiness?.clientAccessLevel ?? 'read_only';
  const canEditQrOrQuestions =
    portalIsAdmin || accessLevel === 'qr_and_questions' || accessLevel === 'full';
  const canEditBranding = portalIsAdmin || accessLevel === 'full';

  const handleCopyLink = async () => {
    if (!reviewUrl) return;
    setPdfExportError(null);
    const ok = await copyToClipboard(reviewUrl);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setPdfExportError('Unable to copy QR link automatically. Please copy it manually.');
    }
  };

  const handleDownloadPng = () => {
    if (!qrCanvasRef.current || !activeBusiness) return;
    downloadQrPng(qrCanvasRef.current, activeBusiness.slug);
  };

  const handleDownloadPdf = async () => {
    if (!activeBusiness) return;
    setIsExportingPdf(true);
    setPdfExportError(null);
    try {
      await downloadQrPdf({
        businessName: activeBusiness.name,
        category: activeBusiness.category,
        welcomeMessage: activeBusiness.branding.welcomeMessage,
        reviewUrl,
        fgColor: activeBusiness.qrConfig.fgColor,
        bgColor: activeBusiness.qrConfig.bgColor,
        primaryColor: activeBusiness.branding.primaryColor,
        includeLogo: activeBusiness.qrConfig.includeLogo,
        logoSrc: activeBusiness.logoDataUrl,
        slug: activeBusiness.slug,
      });
    } catch (err) {
      setPdfExportError(
        err instanceof Error ? err.message : 'Unable to generate PDF poster. Please try again.',
      );
    } finally {
      setIsExportingPdf(false);
    }
  };

  const { profile: knowledgeProfile } = useBusinessKnowledgeProfile(activeBusiness);

  const previewProfile: PublicProfile | null = activeBusiness
    ? {
        businessId: activeBusiness.id,
        ownerId: activeBusiness.ownerId,
        ownerName: activeBusiness.ownerName,
        packageTier: activeBusiness.packageTier,
        reviewFlowMode: activeBusiness.reviewFlowMode,
        allowClientFlowModeSwitch: activeBusiness.allowClientFlowModeSwitch,
        slug: activeBusiness.slug,
        name: activeBusiness.name,
        category: activeBusiness.category,
        customBusinessType: activeBusiness.customBusinessType,
        secondaryActivities: activeBusiness.secondaryActivities,
        publicStaffOptions: activeBusiness.publicStaffOptions,
        specialtiesSummary: activeBusiness.specialtiesSummary,
        amenitiesSummary: activeBusiness.amenitiesSummary,
        address: activeBusiness.address,
        locality: activeBusiness.locality,
        city: activeBusiness.city,
        servicesOffered: activeBusiness.servicesOffered,
        productsOffered: activeBusiness.productsOffered,
        businessHighlights: activeBusiness.businessHighlights,
        googleReviewUrl: activeBusiness.googleReviewUrl,
        logoDataUrl: activeBusiness.logoDataUrl,
        enabledFeatures: activeBusiness.enabledFeatures,
        branding: activeBusiness.branding,
        qrConfig: activeBusiness.qrConfig,
        questions: activeBusiness.questions,
        formTemplate: activeBusiness.formTemplate,
        seoKeywords: activeBusiness.seoKeywords,
        seoKeywordsByLanguage: activeBusiness.seoKeywordsByLanguage,
        referenceReviews: activeBusiness.referenceReviews,
      }
    : null;

  const canReadEventHistory =
    Boolean(activeBusiness) &&
    (isAdmin ||
      activeBusiness?.ownerId === user.uid ||
      activeBusiness?.clientUid === user.uid);

  const todayIso = useMemo(() => toLocalDateStr(new Date()), []);

  const reportWindowMeta = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    if (reportPeriod === 'daily') {
      return {
        label: `Daily Report · ${formatDateLabel(todayIso)}`,
        shortLabel: 'Today',
        startMs: startOfToday,
        endMs: startOfToday + 86400000 - 1,
      };
    }
    if (reportPeriod === '7d') {
      const start7 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
      return {
        label: '7-Day Report · Last 7 days',
        shortLabel: 'Last 7 days',
        startMs: start7,
        endMs: startOfToday + 86400000 - 1,
      };
    }
    if (reportPeriod === '1m') {
      const start30 = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29).getTime();
      return {
        label: '1-Month Report · Last 30 days',
        shortLabel: 'Last 30 days',
        startMs: start30,
        endMs: startOfToday + 86400000 - 1,
      };
    }
    if (reportPeriod === 'date') {
      const [y, m, d] = selectedDate.split('-').map(Number);
      const startDate =
        y && m && d ? new Date(y, m - 1, d).getTime() : startOfToday;
      return {
        label: `Date Report · ${formatDateLabel(selectedDate)}`,
        shortLabel: formatDateLabel(selectedDate),
        startMs: startDate,
        endMs: startDate + 86400000 - 1,
      };
    }
    return {
      label: 'All-Time Report · Lifetime totals',
      shortLabel: 'All time',
      startMs: 0,
      endMs: Number.MAX_SAFE_INTEGER,
    };
  }, [reportPeriod, selectedDate, todayIso]);

  const periodEvents = useMemo(() => {
    if (reportPeriod === 'all') return events;
    return events.filter((ev) => {
      const ms = parseEventMs(ev.createdAt);
      if (!ms) return false;
      if (reportPeriod === 'daily') {
        return toLocalDateStr(new Date(ms)) === todayIso;
      }
      if (reportPeriod === 'date') {
        return toLocalDateStr(new Date(ms)) === selectedDate;
      }
      return ms >= reportWindowMeta.startMs && ms <= reportWindowMeta.endMs;
    });
  }, [events, reportPeriod, selectedDate, todayIso, reportWindowMeta.startMs, reportWindowMeta.endMs]);

  const hasAnyStats = Boolean(
    stats && (stats.scans > 0 || stats.generated > 0 || stats.redirects > 0),
  );
  const useLifetimeStats =
    reportPeriod === 'all' ||
    !canReadEventHistory ||
    Boolean(eventsAccessError) ||
    (events.length === 0 && hasAnyStats);
  const scansCount = useLifetimeStats
    ? (stats?.scans ?? 0)
    : periodEvents.filter((e) => e.eventType === 'scan').length;
  const generatedCount = useLifetimeStats
    ? (stats?.generated ?? 0)
    : periodEvents.filter((e) => e.eventType === 'generate').length;
  const redirectsCount = useLifetimeStats
    ? (stats?.redirects ?? 0)
    : periodEvents.filter((e) => e.eventType === 'copy_redirect').length;
  const conversionRate = scansCount > 0 ? Math.round((redirectsCount / scansCount) * 100) : 0;
  const draftCompletionRate = scansCount > 0 ? Math.round((generatedCount / scansCount) * 100) : 0;

  const styleShort = useLifetimeStats
    ? (stats?.styleShort ?? 0)
    : periodEvents.filter((e) => e.eventType === 'generate' && e.reviewStyle === 'short').length;
  const styleDetailed = useLifetimeStats
    ? (stats?.styleDetailed ?? 0)
    : periodEvents.filter((e) => e.eventType === 'generate' && e.reviewStyle === 'detailed').length;
  const styleProfessional = useLifetimeStats
    ? (stats?.styleProfessional ?? 0)
    : periodEvents.filter((e) => e.eventType === 'generate' && e.reviewStyle === 'professional').length;
  const styleTotal = styleShort + styleDetailed + styleProfessional;
  const pctShort = styleTotal > 0 ? Math.round((styleShort / styleTotal) * 100) : 0;
  const pctDetailed = styleTotal > 0 ? Math.round((styleDetailed / styleTotal) * 100) : 0;
  const pctProfessional =
    styleTotal > 0 ? Math.max(0, 100 - pctShort - pctDetailed) : 0;

  // Stacked 7-column activity chart buckets (used on Overview segmented block chart)
  const chartSeries = useMemo(() => {
    const numDays = 7;
    const days: { label: string; key: string; scans: number; generated: number; redirects: number }[] = [];
    const now = new Date();
    for (let i = numDays - 1; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = toLocalDateStr(d);
      const label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      days.push({ label, key, scans: 0, generated: 0, redirects: 0 });
    }
    const dayMap = new Map(days.map((d) => [d.key, d]));
    for (const ev of events) {
      const ms = parseEventMs(ev.createdAt);
      if (!ms) continue;
      const key = toLocalDateStr(new Date(ms));
      const bucket = dayMap.get(key);
      if (!bucket) continue;
      if (ev.eventType === 'scan') bucket.scans += 1;
      else if (ev.eventType === 'generate') bucket.generated += 1;
      else if (ev.eventType === 'copy_redirect') bucket.redirects += 1;
    }
    return days;
  }, [events]);

  const maxStackedTotal = useMemo(() => {
    let m = 1;
    for (const d of chartSeries) {
      m = Math.max(m, d.scans + d.generated + d.redirects);
    }
    return m;
  }, [chartSeries]);

  const topHighlights = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ev of periodEvents) {
      if (!Array.isArray(ev.selectedHighlights)) continue;
      for (const h of ev.selectedHighlights) {
        const label = h.trim();
        if (!label) continue;
        counts.set(label, (counts.get(label) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
  }, [periodEvents]);

  const filteredPeriodEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return periodEvents;
    return periodEvents.filter((ev) => {
      const hay = [
        ev.eventType,
        ev.reviewStyle,
        ev.sentiment,
        ev.language,
        ev.standName,
        ev.standCode,
        ...(ev.selectedHighlights || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [periodEvents, searchQuery]);

  const destinationStats = useMemo(() => {
    const isInstantEvent = (highlights?: string[]) =>
      Array.isArray(highlights) &&
      (highlights.includes('instant-ai-draft') || highlights.includes('Mode: Ready AI Drafts'));

    let readyAiDrafted = 0;
    let readyAiRedirects = 0;
    let guidedDrafted = 0;
    let guidedRedirects = 0;

    const langBuckets: Record<'en' | 'hi' | 'mr' | 'hinglish', { label: string; drafted: number; redirects: number }> = {
      en: { label: 'English', drafted: 0, redirects: 0 },
      hi: { label: 'हिंदी (Hindi)', drafted: 0, redirects: 0 },
      mr: { label: 'मराठी (Marathi)', drafted: 0, redirects: 0 },
      hinglish: { label: 'Hinglish', drafted: 0, redirects: 0 },
    };

    const standMap = new Map<
      string,
      { label: string; scans: number; drafted: number; redirects: number }
    >();

    for (const ev of filteredPeriodEvents) {
      const instant = isInstantEvent(ev.selectedHighlights);
      if (ev.eventType === 'generate') {
        if (instant) readyAiDrafted += 1;
        else guidedDrafted += 1;
      } else if (ev.eventType === 'copy_redirect') {
        if (instant) readyAiRedirects += 1;
        else guidedRedirects += 1;
      }

      const rawLang = ev.language;
      if (rawLang === 'en' || rawLang === 'hi' || rawLang === 'mr' || rawLang === 'hinglish') {
        if (ev.eventType === 'generate') langBuckets[rawLang].drafted += 1;
        if (ev.eventType === 'copy_redirect') langBuckets[rawLang].redirects += 1;
      }

      const standLabel = ev.standName || ev.standCode || 'Direct / Main QR';
      const entry = standMap.get(standLabel) ?? {
        label: standLabel,
        scans: 0,
        drafted: 0,
        redirects: 0,
      };
      if (ev.eventType === 'scan') entry.scans += 1;
      if (ev.eventType === 'generate') entry.drafted += 1;
      if (ev.eventType === 'copy_redirect') entry.redirects += 1;
      standMap.set(standLabel, entry);
    }

    const stands = Array.from(standMap.values())
      .sort((a, b) => b.redirects + b.drafted + b.scans - (a.redirects + a.drafted + a.scans))
      .slice(0, 6);

    const visibleLanguageEntries = isStandardPlan
      ? Object.entries(langBuckets).filter(([k]) => k === 'en')
      : Object.entries(langBuckets);

    return {
      readyAiDrafted,
      readyAiRedirects,
      guidedDrafted,
      guidedRedirects,
      languages: visibleLanguageEntries,
      stands,
    };
  }, [filteredPeriodEvents, isStandardPlan]);

  const funnelColumns = useMemo(
    () => [
      {
        id: 'scan' as const,
        title: 'QR Scanned',
        badgeClass: isDark ? 'bg-[#818CF8]/20 text-[#A5B4FC]' : 'bg-indigo-50 text-indigo-700',
        items: filteredPeriodEvents.filter((e) => e.eventType === 'scan').slice(0, 25),
        total: filteredPeriodEvents.filter((e) => e.eventType === 'scan').length,
      },
      {
        id: 'form_start' as const,
        title: 'Form Started',
        badgeClass: isDark ? 'bg-[#FBBF24]/20 text-[#FDE68A]' : 'bg-amber-50 text-amber-700',
        items: filteredPeriodEvents.filter((e) => e.eventType === 'form_start').slice(0, 25),
        total: filteredPeriodEvents.filter((e) => e.eventType === 'form_start').length,
      },
      {
        id: 'generate' as const,
        title: 'AI Drafted',
        badgeClass: isDark ? 'bg-[#F472B6]/20 text-[#F9A8D4]' : 'bg-pink-50 text-pink-700',
        items: filteredPeriodEvents.filter((e) => e.eventType === 'generate').slice(0, 25),
        total: filteredPeriodEvents.filter((e) => e.eventType === 'generate').length,
      },
      {
        id: 'copy_redirect' as const,
        title: 'Google Redirect',
        badgeClass: isDark ? 'bg-[#34D399]/20 text-[#6EE7B7]' : 'bg-emerald-50 text-emerald-700',
        items: filteredPeriodEvents.filter((e) => e.eventType === 'copy_redirect').slice(0, 25),
        total: filteredPeriodEvents.filter((e) => e.eventType === 'copy_redirect').length,
      },
    ],
    [filteredPeriodEvents, isDark],
  );

  const handleExportReportCsv = () => {
    if (!activeBusiness) return;
    const escapeCsv = (val: string | number) => {
      const s = String(val ?? '');
      return `"${s.replace(/"/g, '""')}"`;
    };
    const rows: string[] = [];
    rows.push(['Report Period', reportWindowMeta.label].map(escapeCsv).join(','));
    rows.push(['Business', activeBusiness.name].map(escapeCsv).join(','));
    rows.push(['QR Scans', scansCount].map(escapeCsv).join(','));
    rows.push(['AI Drafts Generated', generatedCount].map(escapeCsv).join(','));
    rows.push(['Google Redirects', redirectsCount].map(escapeCsv).join(','));
    rows.push(['Scan-to-Google Rate (%)', conversionRate].map(escapeCsv).join(','));
    rows.push('');
    rows.push(['Timestamp', 'Event Type', 'Tone', 'Language', 'Stand', 'Selected Highlights'].map(escapeCsv).join(','));
    for (const ev of periodEvents) {
      rows.push(
        [
          formatEventDateTime(ev.createdAt),
          ev.eventType,
          ev.reviewStyle || '',
          ev.language || '',
          ev.standName || ev.standCode || '',
          (ev.selectedHighlights || []).join(' | '),
        ]
          .map(escapeCsv)
          .join(','),
      );
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBusiness.slug}-${reportPeriod}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selectTab = (tab: PortalTab) => {
    if (tab === 'gbp_reply') return;
    setActiveTab(tab);
    setMobileSidebarOpen(false);
  };

  const primarySidebarLinks: {
    id: PortalTab;
    label: string;
    icon: typeof LayoutDashboard;
    visible: boolean;
  }[] = [
    { id: 'qr_features', label: 'Overview', icon: LayoutDashboard, visible: true },
    {
      id: 'analytics',
      label: 'Analytics',
      icon: BarChart3,
      visible: activeBusiness?.enabledFeatures.analyticsView !== false,
    },
    {
      id: 'full_activity',
      label: 'Full Activity',
      icon: Activity,
      visible: activeBusiness?.enabledFeatures.analyticsView !== false,
    },
    {
      id: 'qr_stands',
      label: 'QR Stands',
      icon: Layers,
      visible: activeBusiness?.enabledFeatures.inStoreQrStands !== false,
    },
    {
      id: 'templates',
      label: 'Templates',
      icon: LayoutGrid,
      visible: activeBusiness?.enabledFeatures.formTemplates !== false,
    },
  ];

  const toolSidebarLinks: {
    id: PortalTab;
    label: string;
    icon: typeof QrCode;
    visible: boolean;
    lockedComingSoon?: boolean;
  }[] = [
    {
      id: 'qr_editor',
      label: 'QR Studio',
      icon: QrCode,
      visible: canEditQrOrQuestions && activeBusiness?.enabledFeatures.qrStudio !== false,
    },
    {
      id: 'questions',
      label: 'Question Builder',
      icon: FileText,
      visible:
        canEditQrOrQuestions &&
        (activeBusiness?.enabledFeatures.customQuestions ?? true) &&
        isGuidedQuestionsAllowed,
    },
    {
      id: 'gbp_reply',
      label: 'GBP Auto Reply',
      icon: Bot,
      visible: true,
      lockedComingSoon: true,
    },
    {
      id: 'weekly_reports',
      label: 'Weekly Reports',
      icon: FileBarChart2,
      visible: activeBusiness?.enabledFeatures.weeklyReports !== false,
    },
    {
      id: 'branding',
      label: 'Branding & Profile',
      icon: Palette,
      visible: canEditBranding && activeBusiness?.enabledFeatures.brandingSettings !== false,
    },
    {
      id: 'preview',
      label: 'Form Preview',
      icon: Eye,
      visible: true,
    },
  ];

  const sanitizeGoogleDest = activeBusiness
    ? sanitizeExternalUrl(activeBusiness.googleReviewUrl, 'https://www.google.com/maps')
    : 'https://www.google.com/maps';
  const activeTemplateDef = getFormTemplateById(activeBusiness?.formTemplate);

  // Theme-aware styling helpers
  const ui = getSaasSurfaceClasses(isDark);
  const borderHairline = ui.border;
  const surfaceCard = ui.card;
  const surfaceMuted = ui.textSecondary;
  const textPrimary = ui.textPrimary;
  const navActiveClass = ui.navActive;
  const navIdleClass = ui.navIdle;

  const sidebarBody = (
    <div className="flex flex-col h-full justify-between gap-6">
      <div className="space-y-5">
        {/* Top Wordmark */}
        <div className="flex items-center justify-between px-2 pt-0.5">
          <button
            type="button"
            onClick={onViewLanding}
            className="flex items-center gap-2.5 cursor-pointer text-left"
          >
            <img
              src="/reviewflow-logo.png"
              alt="ReviewFlow"
              className="w-7 h-7 rounded-lg object-cover shrink-0 bg-[#0E0A26]"
            />
            <span className={`text-[15px] font-semibold tracking-tight ${textPrimary}`}>
              ReviewFlow
            </span>
          </button>
          <button
            type="button"
            aria-label="Close navigation drawer"
            onClick={() => setMobileSidebarOpen(false)}
            className="p-1.5 rounded-xl rf-pearl-glass-btn-secondary cursor-pointer transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Active Business Switcher */}
        {activeBusiness && (
          <div className="relative z-[60]" ref={switcherRef}>
            <button
              type="button"
              onClick={() => businesses.length > 1 && setSwitcherOpen((p) => !p)}
              className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-2xl border transition-all text-left ${
                businesses.length > 1 ? 'cursor-pointer' : 'cursor-default'
              } ${
                isDark
                  ? 'rf-warm-glass-inset-dark hover:border-[#FFF0E6]/26'
                  : 'rf-warm-glass-inset-light hover:border-white'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <BusinessLogo
                  src={activeBusiness.logoDataUrl}
                  name={activeBusiness.name}
                  primaryColor={activeBusiness.branding.primaryColor}
                  sizeClass="w-7 h-7 rounded-lg"
                />
                <div className="min-w-0">
                  <p className={`text-xs font-semibold truncate ${textPrimary}`}>
                    {activeBusiness.name}
                  </p>
                  <p className={`text-[11px] truncate ${surfaceMuted}`}>
                    {activeBusiness.category}
                  </p>
                </div>
              </div>
              {businesses.length > 1 && (
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                    switcherOpen ? 'rotate-180' : ''
                  } ${surfaceMuted}`}
                />
              )}
            </button>

            {switcherOpen && businesses.length > 1 && (
              <div
                className={`absolute left-0 right-0 mt-1.5 rounded-2xl border p-1.5 space-y-1 z-[70] max-h-[min(360px,62vh)] overflow-y-auto overscroll-contain ${
                  isDark
                    ? 'bg-[#211C19] border-[#FFF6EE]/18 shadow-[0_24px_56px_-12px_rgba(0,0,0,0.78)]'
                    : 'bg-[#FFFDFB] border-[#E5DBD0] shadow-[0_20px_44px_-12px_rgba(68,54,42,0.28)]'
                }`}
              >
                {businesses.map((biz) => {
                  const isOwnEmailBiz = isAdmin && doesBusinessMatchUserEmail(biz, user.email);
                  return (
                    <button
                      key={biz.id}
                      type="button"
                      onClick={() => {
                        onSelectBusiness(biz.id);
                        setSwitcherOpen(false);
                      }}
                      className={`w-full px-2.5 py-2 rounded-xl flex items-center gap-2 text-left text-xs transition-colors cursor-pointer ${
                        biz.id === activeBusiness.id
                          ? isDark
                            ? 'bg-[#3A302A] text-[#FAF6F2] font-semibold border border-[#FFF6EE]/14'
                            : 'bg-[#F3EAE1] text-[#1F1A18] font-semibold border border-[#E5D7C8]'
                          : isDark
                            ? 'text-[#E7DED5] hover:bg-[#2F2722] border border-transparent'
                            : 'text-[#3F3731] hover:bg-[#F5EFE8] border border-transparent'
                      }`}
                    >
                      <BusinessLogo
                        src={biz.logoDataUrl}
                        name={biz.name}
                        primaryColor={biz.branding.primaryColor}
                        sizeClass="w-6 h-6 shrink-0"
                      />
                      <span className="truncate flex-1">{biz.name}</span>
                      {isOwnEmailBiz && (
                        <span
                          className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                            isDark
                              ? 'bg-[#DFBDA6]/22 text-[#F3D8C6]'
                              : 'bg-[#F4E8DF] text-[#5E4335]'
                          }`}
                        >
                          My Biz
                        </span>
                      )}
                      {biz.id === activeBusiness.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Primary Pages */}
        {activeBusiness && (
          <div className="space-y-1">
            <p className={`px-2.5 text-[11px] font-medium mb-1 ${surfaceMuted}`}>
              Overview
            </p>
            <nav className="space-y-0.5">
              {primarySidebarLinks
                .filter((i) => i.visible)
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-[13px] transition-colors cursor-pointer ${
                        active ? navActiveClass : navIdleClass
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
            </nav>
          </div>
        )}

        {/* Simplified Business Setup for Clients (Full BI resides in Business Management Portal) */}
        {activeBusiness && (
          <div className={`pt-4 border-t ${borderHairline} space-y-1`}>
            <p className={`px-2.5 text-[11px] font-medium mb-1 ${surfaceMuted}`}>
              {portalIsAdmin ? 'Business Intelligence' : 'Menu & Staff Setup'}
            </p>
            <nav className="space-y-0.5">
              {(
                [
                  { id: 'bi_overview' as PortalTab, label: 'Knowledge Profile', icon: Sparkles },
                  {
                    id: 'bi_products' as PortalTab,
                    label: portalIsAdmin
                      ? knowledgeProfile?.uiConfiguration.productsSectionTitle || 'Products Offered'
                      : 'Products & Services',
                    icon: Package,
                  },
                  {
                    id: 'bi_services' as PortalTab,
                    label: knowledgeProfile?.uiConfiguration.servicesSectionTitle || 'Services Offered',
                    icon: Wrench,
                  },
                  {
                    id: 'bi_staff' as PortalTab,
                    label: knowledgeProfile?.uiConfiguration.staffSectionTitle || 'Staff & Team',
                    icon: Users,
                  },
                  {
                    id: 'bi_attributes' as PortalTab,
                    label: 'Specialties & Amenities',
                    icon: Award,
                  },
                  {
                    id: 'bi_seo' as PortalTab,
                    label: '7-Bucket SEO',
                    icon: Tag,
                  },
                ] as const
              )
                .filter((item) => portalIsAdmin || item.id === 'bi_products' || item.id === 'bi_staff')
                .map((item) => {
                const Icon = item.icon;
                const active =
                  activeTab === item.id ||
                  (!portalIsAdmin && item.id === 'bi_products' && activeTab === 'bi_services');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectTab(item.id)}
                    className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-[13px] transition-colors cursor-pointer ${
                      active ? navActiveClass : navIdleClass
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        )}

        {/* Workspace Feature Pages */}
        {activeBusiness && (
          <div className={`pt-4 border-t ${borderHairline} space-y-1`}>
            <p className={`px-2.5 text-[11px] font-medium mb-1 ${surfaceMuted}`}>
              Workspace
            </p>
            <div className="space-y-0.5">
              {toolSidebarLinks
                .filter((i) => i.visible)
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  if (item.lockedComingSoon) {
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled
                        aria-disabled="true"
                        title="Coming Soon"
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-[10px] text-[13px] opacity-60 cursor-not-allowed select-none ${surfaceMuted}`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium whitespace-nowrap shrink-0 border ${
                            isDark
                              ? 'bg-[#FFF2EA]/[0.06] border-[#FFF6EE]/12 text-[#C2B8AE]'
                              : 'bg-white/65 border-white/82 text-[#5C554E]'
                          }`}
                        >
                          <Lock className="w-2.5 h-2.5 shrink-0" />
                          <span>Coming Soon</span>
                        </span>
                      </button>
                    );
                  }
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectTab(item.id)}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-[10px] text-[13px] transition-colors cursor-pointer ${
                        active ? navActiveClass : navIdleClass
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom User & Account Footer */}
      <div className={`pt-4 border-t ${borderHairline} space-y-2`}>
        <div className="flex items-center gap-2.5 px-2">
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 border ${
              isDark
                ? 'bg-[#DFBDA6]/22 border-[#FFF0E6]/28 text-[#FAF6F2]'
                : 'bg-[#F5E7DD]/85 border-white text-[#473329]'
            }`}
          >
            {(user.email || 'U').slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className={`text-xs font-medium truncate ${textPrimary}`}>
              {user.displayName || user.email?.split('@')[0] || 'Client'}
            </p>
            <p className={`text-[11px] truncate ${surfaceMuted}`}>
              {activeBusiness ? ACCESS_LABELS[accessLevel] : 'Client Account'}
            </p>
          </div>
        </div>

        <div className="space-y-0.5">
          {onLinkEmailPassword && (
            <button
              type="button"
              onClick={() => {
                setMobileSidebarOpen(false);
                setAccountSecurityOpen(true);
              }}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[10px] text-xs transition-colors cursor-pointer ${navIdleClass}`}
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>{hasPasswordAuth ? 'Account & Sign-In' : 'Set Email Password'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onViewLanding}
            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[10px] text-xs transition-colors cursor-pointer ${navIdleClass}`}
          >
            <Home className="w-3.5 h-3.5 shrink-0" />
            <span>Landing Page</span>
          </button>

          {isAdmin && onSwitchToAdmin && (
            <button
              type="button"
              onClick={onSwitchToAdmin}
              className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[10px] text-xs transition-colors cursor-pointer ${navIdleClass}`}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>Business Management</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSignOut}
            aria-label="Sign Out"
            className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-[10px] text-xs transition-colors cursor-pointer ${navIdleClass}`}
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Log out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div
      className={`relative min-h-screen w-full max-w-full overflow-x-clip flex transition-colors duration-200 ${
        isDark ? 'portal-dark' : 'portal-light'
      } ${ui.canvas}`}
    >
      <WarmGlassBackdrop isDark={isDark} />

      {/* Toggleable Left Sidebar Drawer (Desktop & Mobile) */}
      <AnimatePresence>
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Portal navigation">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="fixed inset-0 bg-[#1C1815]/36 backdrop-blur-sm"
              onClick={() => setMobileSidebarOpen(false)}
            />
            <motion.aside
              data-lenis-prevent
              initial={{ x: '-100%', opacity: 0.9 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '-100%', opacity: 0.9 }}
              transition={{ type: 'spring', stiffness: 380, damping: 38, mass: 0.85 }}
              className={`relative z-10 w-[280px] max-w-[86vw] h-full p-5 overflow-y-auto border-r ${
                isDark ? 'rf-warm-glass-sidebar-dark' : 'rf-warm-glass-sidebar-light'
              }`}
            >
              {sidebarBody}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area (Full Page Width) */}
      <div className="relative z-10 flex-1 min-w-0 w-full flex flex-col">
        {/* Top Search & Controls Header */}
        <header
          className={`sticky top-0 z-30 border-b px-3 sm:px-6 lg:px-10 xl:px-12 py-2.5 sm:py-0 sm:h-16 flex items-center justify-between gap-2 sm:gap-4 ${
            isDark ? 'rf-warm-glass-header-dark' : 'rf-warm-glass-header-light'
          }`}
        >
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-xl">
            <button
              type="button"
              aria-label="Open menu"
              aria-expanded={mobileSidebarOpen}
              onClick={() => setMobileSidebarOpen((prev) => !prev)}
              className="h-9 w-9 rounded-2xl inline-flex items-center justify-center rf-pearl-glass-btn-secondary cursor-pointer shrink-0 transition-all active:scale-[0.97]"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onViewLanding}
              className="flex items-center gap-2 shrink-0 cursor-pointer mr-1 min-w-0"
            >
              <img
                src="/reviewflow-logo.png"
                alt="ReviewFlow"
                className="w-7 h-7 rounded-lg object-cover shrink-0 bg-[#0E0A26]"
              />
              <span className={`text-[14px] font-semibold tracking-tight truncate ${textPrimary}`}>
                ReviewFlow
              </span>
            </button>

            <div className="hidden sm:block relative flex-1 min-w-0">
              <Search
                className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${surfaceMuted}`}
              />
              <input
                type="text"
                aria-label="Search customer activity, stands, or tone"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value.trim() && activeTab === 'qr_features') {
                    setActiveTab('analytics');
                  }
                }}
                placeholder="Search activity, stands, or tone..."
                className={`w-full h-9 pl-9 pr-3 rounded-2xl text-xs focus:outline-none border transition-colors ${ui.input}`}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {activeBusiness && (
              <div className="hidden sm:flex items-center">
                <SaasStatusDot
                  tone={activeBusiness.qrConfig.isActive ? 'active' : 'paused'}
                  label={activeBusiness.qrConfig.isActive ? 'QR Active' : 'QR Paused'}
                  isDark={isDark}
                />
              </div>
            )}

            {/* Dark / Light Mode Segmented Toggle */}
            <div
              role="group"
              aria-label="Theme mode"
              className={`inline-flex items-center p-0.5 rounded-2xl border shrink-0 ${
                isDark ? 'rf-warm-glass-inset-dark' : 'rf-warm-glass-inset-light'
              }`}
            >
              <button
                type="button"
                onClick={() => handleThemeChange('light')}
                title="Light mode"
                aria-label="Light mode"
                className={`p-1.5 rounded-xl transition-all cursor-pointer ${
                  !isDark
                    ? 'rf-pearl-glass-btn-primary shadow-sm'
                    : 'text-[#C2B8AE] hover:text-[#F7F3EE]'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleThemeChange('dark')}
                title="Dark mode"
                aria-label="Dark mode"
                className={`p-1.5 rounded-xl transition-all cursor-pointer ${
                  isDark
                    ? 'rf-pearl-glass-btn-primary shadow-sm'
                    : 'text-[#5C554E] hover:text-[#1B1917]'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
              </button>
            </div>

            {activeBusiness && (
              <SaasButton
                type="button"
                variant="primary"
                size="sm"
                isDark={isDark}
                onClick={() => {
                  window.history.pushState(
                    { internalReviewNav: true },
                    '',
                    `/review/${activeBusiness.slug}?v=${activeBusiness.qrConfig.token}&source=portal`,
                  );
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
                className="!px-3 sm:!px-3.5 h-9"
              >
                <span className="hidden sm:inline">Open Live Review Page</span>
                <span className="sm:hidden">Live Page</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </SaasButton>
            )}
          </div>
        </header>

        {/* Page Stage */}
        <main className="portal-embedded-stage flex-1 min-w-0 w-full px-3 sm:px-6 lg:px-10 xl:px-12 py-4 sm:py-8 pb-14">
          {/* Mobile Search Bar (clean full-width row below header on phones) */}
          {activeBusiness && (
            <div className="sm:hidden mb-4 flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search
                  className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${surfaceMuted}`}
                />
                <input
                  type="text"
                  aria-label="Search customer activity, stands, or tone"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (e.target.value.trim() && activeTab === 'qr_features') {
                      setActiveTab('analytics');
                    }
                  }}
                  placeholder="Search activity, stands, or tone..."
                  className={`w-full h-10 pl-9 pr-3 rounded-2xl text-[13px] focus:outline-none border transition-colors ${ui.input}`}
                />
              </div>
              <div
                className={`shrink-0 px-2.5 h-10 rounded-2xl border flex items-center ${
                  isDark ? 'rf-warm-glass-inset-dark' : 'rf-warm-glass-inset-light'
                }`}
              >
                <SaasStatusDot
                  tone={activeBusiness.qrConfig.isActive ? 'active' : 'paused'}
                  label={activeBusiness.qrConfig.isActive ? 'Live' : 'Paused'}
                  isDark={isDark}
                />
              </div>
            </div>
          )}
          {!activeBusiness ? (
            <SaasCard isDark={isDark} padding="lg" className="text-center space-y-5 max-w-xl mx-auto mt-8">
              <QrCode className={`w-9 h-9 mx-auto ${surfaceMuted}`} />
              <div className="space-y-2">
                <h1 className={`text-xl font-semibold tracking-tight ${textPrimary}`}>
                  {isAdmin ? 'No Business Selected Yet' : 'Client Portal Access Not Assigned'}
                </h1>
                <p className={`text-sm leading-relaxed ${surfaceMuted}`}>
                  {isAdmin ? (
                    <>
                      Signed in as <span className={`font-mono ${textPrimary}`}>{user.email}</span>.
                      Create a new business profile or switch back to Business Management.
                    </>
                  ) : (
                    <>
                      You are signed in as{' '}
                      <span className={`font-mono ${textPrimary}`}>{user.email}</span>, which is not
                      assigned to any business yet. Ask your business manager to grant access.
                    </>
                  )}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                {isAdmin ? (
                  <SaasButton
                    type="button"
                    variant="primary"
                    size="md"
                    isDark={isDark}
                    onClick={onOpenNewBusiness}
                  >
                    <Plus className="w-4 h-4" />
                    <span>Register Business</span>
                  </SaasButton>
                ) : (
                  <>
                    <SaasButton
                      type="button"
                      variant="primary"
                      size="md"
                      isDark={isDark}
                      onClick={onOpenNewBusiness}
                    >
                      <Plus className="w-4 h-4" />
                      <span>Register Business</span>
                    </SaasButton>
                    <SaasButton
                      type="button"
                      variant="secondary"
                      size="md"
                      isDark={isDark}
                      onClick={onSignOut}
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Switch Account</span>
                    </SaasButton>
                    <SaasButton
                      type="button"
                      variant="ghost"
                      size="md"
                      isDark={isDark}
                      onClick={onViewLanding}
                    >
                      <Home className="w-4 h-4" />
                      <span>Landing Page</span>
                    </SaasButton>
                  </>
                )}
              </div>
            </SaasCard>
          ) : (
            <>
              {/* ==========================================
                  PAGE 1: OVERVIEW (CONCISE, CLEAN EXECUTIVE HUB)
                 ========================================== */}
              {activeTab === 'qr_features' && (
                <div className="space-y-6">
                  {/* Executive Greeting + Prominent QR Stand Quick Actions */}
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <h1 className={`text-xl sm:text-2xl font-semibold tracking-tight ${textPrimary}`}>
                        {getPortalTimeGreeting()}, {user.displayName?.trim() || activeBusiness.name || user.email?.split('@')[0] || 'there'}
                      </h1>
                      <p className={`text-xs sm:text-sm mt-1 ${surfaceMuted}`}>
                        Here is the live review overview for {activeBusiness.name}.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {activeBusiness.enabledFeatures.inStoreQrStands !== false && (
                        <SaasButton
                          type="button"
                          variant="primary"
                          size="md"
                          isDark={isDark}
                          onClick={() => selectTab('qr_stands')}
                        >
                          <Layers className="w-4 h-4" />
                          <span>Manage QR Stands</span>
                        </SaasButton>
                      )}
                      <SaasButton
                        type="button"
                        variant="secondary"
                        size="md"
                        isDark={isDark}
                        onClick={handleCopyLink}
                      >
                        {copiedLink ? (
                          <Check className="w-4 h-4 text-emerald-500" />
                        ) : (
                          <Copy className="w-4 h-4" />
                        )}
                        <span>{copiedLink ? 'Copied Link' : 'Copy Review Link'}</span>
                      </SaasButton>
                      <SaasButton
                        type="button"
                        variant="secondary"
                        size="md"
                        isDark={isDark}
                        onClick={() => selectTab('preview')}
                      >
                        <Eye className="w-4 h-4" />
                        <span>Preview Form</span>
                      </SaasButton>
                    </div>
                  </div>

                  {pdfExportError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 font-medium">
                      {pdfExportError}
                    </div>
                  )}

                  {/* Row 1: 4-Column Executive KPI Strip */}
                  <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                    <SaasKpiCard
                      label="QR Scans"
                      value={scansCount}
                      meta="Total customer scans"
                      isDark={isDark}
                      onClick={
                        activeBusiness.enabledFeatures.analyticsView
                          ? () => selectTab('analytics')
                          : undefined
                      }
                    />
                    <SaasKpiCard
                      label="AI Drafts Generated"
                      value={generatedCount}
                      meta={`${draftCompletionRate}% draft completion`}
                      isDark={isDark}
                      onClick={
                        activeBusiness.enabledFeatures.analyticsView
                          ? () => selectTab('analytics')
                          : undefined
                      }
                    />
                    <SaasKpiCard
                      label="Google Redirects"
                      value={redirectsCount}
                      meta="Completed Google handoffs"
                      statusTone="positive"
                      isDark={isDark}
                      onClick={
                        activeBusiness.enabledFeatures.analyticsView
                          ? () => selectTab('full_activity')
                          : undefined
                      }
                    />
                    <SaasKpiCard
                      label="Scan-to-Google Rate"
                      value={`${conversionRate}%`}
                      meta="Conversion efficiency"
                      statusTone="accent"
                      isDark={isDark}
                      onClick={
                        activeBusiness.enabledFeatures.analyticsView
                          ? () => selectTab('analytics')
                          : undefined
                      }
                    />
                  </div>

                  {/* Row 2: 8-Col 7-Day Activity Chart + 4-Col Prominent Business QR Stand Card */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Left 8 cols: Clean 7-Day Stacked Activity Chart */}
                    <SaasCard isDark={isDark} padding="md" className="lg:col-span-8 flex flex-col justify-between">
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                        <div>
                          <h2 className={`text-[15px] font-semibold tracking-tight ${textPrimary}`}>
                            Scan &amp; Review Flow
                          </h2>
                          <p className={`text-xs mt-0.5 ${surfaceMuted}`}>
                            7-day QR scans, AI drafts, and Google redirects
                          </p>
                        </div>

                        <div className="flex items-center gap-4 text-xs">
                          <span className={`inline-flex items-center gap-1.5 ${surfaceMuted}`}>
                            <span className="w-2 h-2 rounded-full bg-[#C9A089]" />
                            <span>Scans</span>
                          </span>
                          <span className={`inline-flex items-center gap-1.5 ${surfaceMuted}`}>
                            <span className="w-2 h-2 rounded-full bg-[#D8A482]" />
                            <span>Drafts</span>
                          </span>
                          <span className={`inline-flex items-center gap-1.5 ${surfaceMuted}`}>
                            <span className="w-2 h-2 rounded-full bg-[#7BA9C8]" />
                            <span>Google</span>
                          </span>
                        </div>
                      </div>

                      <div className="relative grid grid-cols-7 gap-3 sm:gap-4 items-end h-48 pt-6">
                        {chartSeries.map((bucket, idx) => {
                          const total = bucket.scans + bucket.generated + bucket.redirects;
                          const scanH = Math.round((bucket.scans / maxStackedTotal) * 124);
                          const draftH = Math.round((bucket.generated / maxStackedTotal) * 124);
                          const redirH = Math.round((bucket.redirects / maxStackedTotal) * 124);
                          const isHovered = hoveredBucketIdx === idx;
                          return (
                            <div
                              key={bucket.key}
                              onMouseEnter={() => setHoveredBucketIdx(idx)}
                              onMouseLeave={() => setHoveredBucketIdx(null)}
                              className="relative flex flex-col items-center justify-end h-full group cursor-default"
                            >
                              {isHovered && (
                                <div
                                  className={`absolute -top-2 z-20 px-3 py-1.5 rounded-xl text-[11px] whitespace-nowrap border pointer-events-none ${
                                    isDark
                                      ? 'rf-warm-glass-panel-dark text-[#F7F3EE]'
                                      : 'bg-[#26201D]/90 backdrop-blur-md text-[#F7F3EE] border-white/20 shadow-lg'
                                  }`}
                                >
                                  <p className="font-semibold">{bucket.label}</p>
                                  <p className="tabular-nums opacity-85">
                                    {bucket.scans} scans · {bucket.generated} drafts · {bucket.redirects} Google
                                  </p>
                                </div>
                              )}

                              <div className="w-full max-w-[56px] flex flex-col-reverse gap-1 items-stretch">
                                {total === 0 ? (
                                  <div
                                    className={`h-2 rounded-full ${
                                      isDark ? 'bg-[#FFF2EA]/12' : 'bg-[#DDD2C7]/55'
                                    }`}
                                  />
                                ) : (
                                  <>
                                    {bucket.scans > 0 && (
                                      <div
                                        className="rounded-md bg-gradient-to-t from-[#B88E78] to-[#E8C5B0] shadow-[inset_0_1px_0_rgba(255,255,255,0.42)] transition-opacity group-hover:opacity-90"
                                        style={{ height: `${Math.max(8, scanH)}px` }}
                                      />
                                    )}
                                    {bucket.generated > 0 && (
                                      <div
                                        className="rounded-md bg-gradient-to-t from-[#C8916D] to-[#E5B89A] shadow-[inset_0_1px_0_rgba(255,255,255,0.42)] transition-opacity group-hover:opacity-90"
                                        style={{ height: `${Math.max(8, draftH)}px` }}
                                      />
                                    )}
                                    {bucket.redirects > 0 && (
                                      <div
                                        className="rounded-md bg-gradient-to-t from-[#6292B2] to-[#98C2DE] shadow-[inset_0_1px_0_rgba(255,255,255,0.42)] transition-opacity group-hover:opacity-90"
                                        style={{ height: `${Math.max(8, redirH)}px` }}
                                      />
                                    )}
                                  </>
                                )}
                              </div>

                              <span className={`mt-3 text-[11px] tabular-nums ${surfaceMuted}`}>
                                {bucket.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </SaasCard>

                    {/* Right 4 cols: Prominent Business QR Stand Card */}
                    <SaasCard isDark={isDark} padding="md" className="lg:col-span-4 flex flex-col justify-between gap-5">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <h2 className={`text-[15px] font-semibold tracking-tight ${textPrimary}`}>
                            Business QR Stand
                          </h2>
                          <p className={`text-xs mt-0.5 ${surfaceMuted}`}>
                            In-store scan point &amp; stand controls
                          </p>
                        </div>
                        <SaasStatusDot
                          tone={activeBusiness.qrConfig.isActive ? 'active' : 'paused'}
                          label={activeBusiness.qrConfig.isActive ? 'Live QR' : 'Paused'}
                          isDark={isDark}
                        />
                      </div>

                      <div className="flex flex-col items-center text-center gap-3 py-1">
                        <div
                          className={`w-28 h-28 p-2.5 rounded-xl border ${borderHairline} shrink-0 overflow-hidden flex items-center justify-center [&>canvas]:!w-full [&>canvas]:!h-full`}
                          style={{ backgroundColor: activeBusiness.qrConfig.bgColor }}
                        >
                          <canvas ref={qrCanvasRef} className="w-full h-full block" />
                        </div>
                        <p className={`text-xs leading-relaxed max-w-[260px] ${surfaceMuted}`}>
                          Active customer scan link (Rev {activeBusiness.qrConfig.token}). Track per-table and counter conversions in QR Stands.
                        </p>
                      </div>

                      <div className="space-y-2">
                        {activeBusiness.enabledFeatures.inStoreQrStands !== false ? (
                          <SaasButton
                            type="button"
                            variant="primary"
                            size="md"
                            isDark={isDark}
                            className="w-full"
                            onClick={() => selectTab('qr_stands')}
                          >
                            <Layers className="w-4 h-4" />
                            <span>Open QR Stands</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </SaasButton>
                        ) : (
                          <SaasButton
                            type="button"
                            variant="primary"
                            size="md"
                            isDark={isDark}
                            className="w-full"
                            onClick={() => selectTab('preview')}
                          >
                            <Eye className="w-4 h-4" />
                            <span>Preview Customer Flow</span>
                          </SaasButton>
                        )}

                        <div className="grid grid-cols-2 gap-2">
                          <SaasButton
                            type="button"
                            variant="secondary"
                            size="sm"
                            isDark={isDark}
                            onClick={handleCopyLink}
                          >
                            {copiedLink ? (
                              <Check className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
                          </SaasButton>

                          {canEditQrOrQuestions && activeBusiness.enabledFeatures.qrStudio !== false ? (
                            <SaasButton
                              type="button"
                              variant="secondary"
                              size="sm"
                              isDark={isDark}
                              onClick={() => selectTab('qr_editor')}
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span>QR Studio</span>
                            </SaasButton>
                          ) : (
                            <SaasButton
                              type="button"
                              variant="secondary"
                              size="sm"
                              isDark={isDark}
                              onClick={() => selectTab('preview')}
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Preview</span>
                            </SaasButton>
                          )}
                        </div>
                      </div>
                    </SaasCard>
                  </div>

                  {/* Row 3: Clean 3-Column Configuration Strip */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Column 1: Customer Review Link */}
                    <SaasCard isDark={isDark} padding="md" className="flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-medium ${surfaceMuted}`}>
                            Customer Review Link
                          </span>
                          <span className={`font-mono text-[11px] ${surfaceMuted}`}>
                            v={activeBusiness.qrConfig.token}
                          </span>
                        </div>
                        <p className={`font-mono text-xs break-all ${textPrimary}`}>
                          {displayReviewUrl}
                        </p>
                      </div>

                      <div className={`flex items-center justify-between gap-3 pt-2 border-t border-dashed ${isDark ? 'border-[#FFF6EE]/12' : 'border-[#DCCFC3]/80'}`}>
                        <button
                          type="button"
                          onClick={handleCopyLink}
                          className={`text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            isDark ? 'text-[#ECCAB4] hover:text-[#F9E6DA]' : 'text-[#6B4E3F] hover:text-[#4D372C]'
                          }`}
                        >
                          {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedLink ? 'Copied Link' : 'Copy Customer Link'}</span>
                        </button>
                        {canEditQrOrQuestions && activeBusiness.enabledFeatures.qrStudio !== false && (
                          <button
                            type="button"
                            onClick={() => selectTab('qr_editor')}
                            className={`text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${surfaceMuted} hover:${textPrimary}`}
                          >
                            <span>QR Studio</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </SaasCard>

                    {/* Column 2: Google Destination */}
                    <SaasCard isDark={isDark} padding="md" className="flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-medium ${surfaceMuted}`}>
                            Google Destination
                          </span>
                          <a
                            href={sanitizeGoogleDest}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`text-xs font-medium inline-flex items-center gap-1 transition-colors ${
                              isDark ? 'text-[#ECCAB4] hover:text-[#F9E6DA]' : 'text-[#6B4E3F] hover:text-[#4D372C]'
                            }`}
                          >
                            <span>Test Link</span>
                            <ArrowUpRight className="w-3 h-3" />
                          </a>
                        </div>
                        <p className={`font-mono text-xs truncate ${textPrimary}`}>
                          {sanitizeGoogleDest.replace(/^https?:\/\//, '')}
                        </p>
                      </div>

                      <div className={`flex items-center justify-between gap-3 pt-2 border-t border-dashed ${isDark ? 'border-[#FFF6EE]/12' : 'border-[#DCCFC3]/80'}`}>
                        <span className={`text-[11px] ${surfaceMuted}`}>Google Maps Handoff</span>
                        {canEditBranding && activeBusiness.enabledFeatures.brandingSettings !== false && (
                          <button
                            type="button"
                            onClick={() => selectTab('branding')}
                            className={`text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              isDark ? 'text-[#ECCAB4] hover:text-[#F9E6DA]' : 'text-[#6B4E3F] hover:text-[#4D372C]'
                            }`}
                          >
                            <span>Manage Branding</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </SaasCard>

                    {/* Column 3: Active Form Template & Languages */}
                    <SaasCard isDark={isDark} padding="md" className="flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-medium ${surfaceMuted}`}>
                            {activeTemplateDef.name.split('·')[0].trim()}
                          </span>
                          <span className={`font-mono text-[11px] ${surfaceMuted}`}>
                            {filterGuidedQuestions(activeBusiness.questions).length} prompts
                          </span>
                        </div>
                        <p className={`text-xs leading-relaxed ${surfaceMuted}`}>
                          {isStandardPlan
                            ? 'Supports English Ready AI Drafts across Short, Detailed, and Professional tones.'
                            : 'Supports English, हिंदी, मराठी & Hinglish across Short, Detailed, and Professional tones.'}
                        </p>
                      </div>

                      <div className={`flex flex-wrap items-center gap-4 pt-2 border-t border-dashed ${isDark ? 'border-[#FFF6EE]/12' : 'border-[#DCCFC3]/80'}`}>
                        {activeBusiness.enabledFeatures.formTemplates !== false && (
                          <button
                            type="button"
                            onClick={() => selectTab('templates')}
                            className={`text-xs font-medium inline-flex items-center gap-1 cursor-pointer transition-colors ${
                              isDark ? 'text-[#ECCAB4] hover:text-[#F9E6DA]' : 'text-[#6B4E3F] hover:text-[#4D372C]'
                            }`}
                          >
                            <span>Templates</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        )}
                        {canEditQrOrQuestions &&
                          activeBusiness.enabledFeatures.customQuestions &&
                          isGuidedQuestionsAllowed && (
                            <button
                              type="button"
                              onClick={() => selectTab('questions')}
                              className={`text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${surfaceMuted} hover:${textPrimary}`}
                            >
                              <span>Edit Questions</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                      </div>
                    </SaasCard>
                  </div>
                </div>
              )}

              {/* ==========================================
                  PAGE 2: ONE-PAGE ANALYTICS SUMMARY
                 ========================================== */}
              {activeTab === 'analytics' && activeBusiness.enabledFeatures.analyticsView && (
                <div className="space-y-6">
                  {/* Period Filter Bar + See Full Activity + CSV Export */}
                  <SaasCard isDark={isDark} padding="sm" className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0 px-1">
                      <Calendar className={`w-4 h-4 shrink-0 ${isDark ? 'text-[#E8C5B0]' : 'text-[#8C6E5D]'}`} />
                      <div className="min-w-0">
                        <h1 className={`text-sm font-semibold truncate ${textPrimary}`}>
                          {reportWindowMeta.label}
                        </h1>
                        <p className={`text-xs truncate ${surfaceMuted}`}>
                          Summary of scans, Ready AI drafts, tone mix, and Google redirects
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div
                        className={`inline-flex flex-wrap items-center gap-0.5 p-0.5 rounded-2xl border ${
                          isDark ? 'rf-warm-glass-inset-dark' : 'rf-warm-glass-inset-light'
                        }`}
                      >
                        {(
                          [
                            { id: 'daily', label: 'Daily' },
                            { id: '7d', label: '7 Days' },
                            { id: '1m', label: '1 Month' },
                            { id: 'date', label: 'Date' },
                            { id: 'all', label: 'All Time' },
                          ] as { id: ReportPeriod; label: string }[]
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setReportPeriod(opt.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                              reportPeriod === opt.id
                                ? 'rf-pearl-glass-btn-primary'
                                : `${surfaceMuted} hover:${textPrimary}`
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>

                      {reportPeriod === 'date' && (
                        <input
                          type="date"
                          value={selectedDate}
                          max={todayIso}
                          onChange={(e) => {
                            if (e.target.value) setSelectedDate(e.target.value);
                          }}
                          aria-label="Choose report date"
                          className={`h-8 px-2.5 rounded-[10px] border text-xs focus:outline-none ${ui.input}`}
                        />
                      )}

                      <SaasButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        isDark={isDark}
                        onClick={handleExportReportCsv}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export CSV</span>
                      </SaasButton>

                      <SaasButton
                        type="button"
                        variant="primary"
                        size="sm"
                        isDark={isDark}
                        onClick={() => selectTab('full_activity')}
                      >
                        <span>See Full Activity</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </SaasButton>
                    </div>
                  </SaasCard>

                  {/* 4 KPI Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <SaasKpiCard
                      label={`QR Scans · ${reportWindowMeta.shortLabel}`}
                      value={scansCount}
                      meta={`All-time: ${stats?.scans ?? scansCount}`}
                      isDark={isDark}
                    />
                    <SaasKpiCard
                      label="AI Drafts Generated"
                      value={generatedCount}
                      meta={`${draftCompletionRate}% started draft`}
                      isDark={isDark}
                    />
                    <SaasKpiCard
                      label="Draft Tone Mix"
                      value={styleTotal}
                      meta={`Short ${pctShort}% · Detail ${pctDetailed}% · Pro ${pctProfessional}%`}
                      isDark={isDark}
                    />
                    <SaasKpiCard
                      label="Google Redirects"
                      value={redirectsCount}
                      meta={`${conversionRate}% scan-to-Google`}
                      statusTone="positive"
                      isDark={isDark}
                    />
                  </div>

                  {/* AI Drafts & Redirect Destination Visibility + Top Highlights */}
                  {eventsAccessError ? (
                    <div className="p-5 rounded-[14px] bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-start gap-3">
                      <Shield className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                      <div>
                        <p className="font-semibold">
                          Customer Review Flow Activity is blocked by Firestore Rules
                        </p>
                        <p className="text-xs opacity-85 mt-1">
                          Publish the latest <span className="font-mono">firestore.rules</span> so
                          client accounts can read <span className="font-mono">reviewEvents</span>.
                        </p>
                      </div>
                    </div>
                  ) : !canReadEventHistory ? (
                    <SaasCard isDark={isDark} padding="md" className={`text-sm ${surfaceMuted} flex items-center gap-3`}>
                      <Store className="w-5 h-5 text-emerald-500 shrink-0" />
                      <span>
                        Linking detailed Customer Review Flow Activity for your client account.
                      </span>
                    </SaasCard>
                  ) : (
                    <>
                      <BusinessInsightsPanel
                        business={activeBusiness}
                        allEvents={events}
                        periodEvents={periodEvents}
                        isDark={isDark}
                        canEditGoal={canEditBranding}
                      />

                      <SaasCard isDark={isDark} padding="none" className="overflow-hidden">
                        <div className={`p-5 sm:p-6 border-b ${borderHairline} flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                          <div>
                            <h2 className={`text-[15px] font-semibold tracking-tight ${textPrimary}`}>
                              AI Drafts &amp; Google Redirect Breakdown ({reportWindowMeta.shortLabel})
                            </h2>
                            <p className={`text-xs mt-0.5 ${surfaceMuted}`}>
                              {isStandardPlan
                                ? 'Ready AI Drafts counts in English and by QR stand source.'
                                : 'Ready AI Drafts & Guided Form counts by language and QR stand source.'}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-4 text-xs">
                            <span className={surfaceMuted}>
                              Ready AI Drafts:{' '}
                              <strong className={`tabular-nums ${textPrimary}`}>
                                {destinationStats.readyAiDrafted}
                              </strong>{' '}
                              drafted →{' '}
                              <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                                {destinationStats.readyAiRedirects}
                              </strong>{' '}
                              Google
                            </span>
                            {!isStandardPlan && (
                              <span className={surfaceMuted}>
                                Guided Questions:{' '}
                                <strong className={`tabular-nums ${textPrimary}`}>
                                  {destinationStats.guidedDrafted}
                                </strong>{' '}
                                drafted →{' '}
                                <strong className="text-emerald-600 dark:text-emerald-400 tabular-nums">
                                  {destinationStats.guidedRedirects}
                                </strong>{' '}
                                Google
                              </span>
                            )}
                          </div>
                        </div>

                        <div className={`grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x ${ui.divide}`}>
                          <div className="p-5 sm:p-6 space-y-3">
                            <p className={`text-xs font-medium ${surfaceMuted}`}>
                              By Language (AI Drafted → Google Redirect)
                            </p>
                            <div
                              className={`grid gap-3 text-xs ${
                                destinationStats.languages.length === 1
                                  ? 'grid-cols-1 max-w-[240px]'
                                  : 'grid-cols-2 sm:grid-cols-4'
                              }`}
                            >
                              {destinationStats.languages.map(([langKey, bucket]) => (
                                <div
                                  key={langKey}
                                  className={`p-3 rounded-xl border ${ui.subtleSurface}`}
                                >
                                  <span lang={langKey} className={`block truncate text-[11px] ${surfaceMuted}`}>
                                    {bucket.label}
                                  </span>
                                  <p className={`text-base font-semibold tabular-nums mt-1 ${textPrimary}`}>
                                    {bucket.drafted}{' '}
                                    <span className="text-xs font-normal text-emerald-600 dark:text-emerald-400">
                                      → {bucket.redirects}
                                    </span>
                                  </p>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div className="p-5 sm:p-6 space-y-3">
                            <p className={`text-xs font-medium ${surfaceMuted}`}>
                              By QR Stand / Source (Scan · Draft · Google)
                            </p>
                            {destinationStats.stands.length === 0 ? (
                              <p className={`text-xs py-2 ${surfaceMuted}`}>
                                No stand or direct QR activity recorded in {reportWindowMeta.shortLabel}.
                              </p>
                            ) : (
                              <div className={`divide-y ${ui.divide}`}>
                                {destinationStats.stands.map((stand) => (
                                  <div
                                    key={stand.label}
                                    className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                                  >
                                    <span className={`font-medium truncate ${textPrimary}`}>
                                      {stand.label}
                                    </span>
                                    <span className="font-mono text-[11px] tabular-nums shrink-0 whitespace-nowrap">
                                      <span className={surfaceMuted}>{stand.scans}s · {stand.drafted}d · </span>
                                      <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                        {stand.redirects}g
                                      </span>
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        {topHighlights.length > 0 && (
                          <div className={`px-5 sm:px-6 py-3.5 border-t ${borderHairline} flex flex-wrap items-center gap-2`}>
                            <span className={`text-xs font-medium mr-1 ${surfaceMuted}`}>
                              Top Highlights:
                            </span>
                            {topHighlights.slice(0, 6).map(([label, count]) => (
                              <span
                                key={label}
                                className={`px-2.5 py-1 rounded-lg border text-xs ${ui.subtleSurface} ${textPrimary}`}
                              >
                                {label} <strong className={`font-mono ${surfaceMuted}`}>{count}×</strong>
                              </span>
                            ))}
                          </div>
                        )}
                      </SaasCard>

                      {/* Clean Funnel Step Bar + Direct Full Activity Link */}
                      <SaasCard isDark={isDark} padding="md" className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                          {funnelColumns.map((col, idx) => (
                            <div key={col.id} className="flex items-center gap-3">
                              {idx > 0 && (
                                <ArrowRight className={`w-3.5 h-3.5 hidden sm:block ${surfaceMuted}`} />
                              )}
                              <div className="flex items-baseline gap-2">
                                <span className={`text-xs ${surfaceMuted}`}>{col.title}</span>
                                <span className={`text-sm font-semibold tabular-nums ${textPrimary}`}>
                                  {col.total}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>

                        <SaasButton
                          type="button"
                          variant="primary"
                          size="md"
                          isDark={isDark}
                          onClick={() => selectTab('full_activity')}
                        >
                          <Activity className="w-4 h-4" />
                          <span>See Full Activity &amp; Generated Drafts</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </SaasButton>
                      </SaasCard>
                    </>
                  )}
                </div>
              )}

              {/* ==========================================
                  PAGE 2B: DEDICATED FULL ACTIVITY PAGE
                 ========================================== */}
              {activeTab === 'full_activity' && activeBusiness.enabledFeatures.analyticsView && (
                eventsAccessError ? (
                  <div className="p-5 rounded-[14px] bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-start gap-3">
                    <Shield className="w-5 h-5 shrink-0 mt-0.5 text-amber-600" />
                    <div>
                      <p className="font-semibold">
                        Customer Review Flow Activity is blocked by Firestore Rules
                      </p>
                      <p className="text-xs opacity-85 mt-1">
                        Publish the latest <span className="font-mono">firestore.rules</span> so
                        client accounts can read <span className="font-mono">reviewEvents</span>.
                      </p>
                    </div>
                  </div>
                ) : !canReadEventHistory ? (
                  <SaasCard isDark={isDark} padding="md" className={`text-sm ${surfaceMuted} flex items-center gap-3`}>
                    <Store className="w-5 h-5 text-emerald-500 shrink-0" />
                    <span>
                      Linking detailed Customer Review Flow Activity for your client account.
                    </span>
                  </SaasCard>
                ) : (
                  <FullActivityPage
                    title={`${activeBusiness.name} · Full Activity`}
                    subtitle="All AI drafted reviews, generated draft text, Google redirects, and QR scan events"
                    events={events}
                    reviewDrafts={reviewDrafts}
                    isDark={isDark}
                    initialPeriod={reportPeriod}
                    onBack={() => selectTab('analytics')}
                    backLabel="Back to Analytics"
                  />
                )
              )}

              {/* ==========================================
                  DEDICATED FEATURE PAGES (ONE PER SIDEBAR TAB)
                 ========================================== */}
              <div className="portal-embedded-stage">
                {(activeTab === 'bi_overview' ||
                  activeTab === 'bi_products' ||
                  activeTab === 'bi_services' ||
                  activeTab === 'bi_staff' ||
                  activeTab === 'bi_attributes' ||
                  activeTab === 'bi_seo') && (
                  <BusinessIntelligenceWorkspace
                    business={activeBusiness}
                    initialSubTab={
                      (activeTab.replace('bi_', '') as IntelligenceSubTab) || 'overview'
                    }
                    onSubTabChange={(nextSubTab) => selectTab(`bi_${nextSubTab}` as PortalTab)}
                    readOnly={!canEditBranding}
                    simpleMode={!portalIsAdmin}
                    events={events}
                  />
                )}

                {activeTab === 'qr_stands' &&
                  activeBusiness.enabledFeatures.inStoreQrStands !== false && (
                    <QrStandsTab
                      business={activeBusiness}
                      userUid={user.uid}
                      userEmail={user.email || ''}
                      isAdmin={portalIsAdmin}
                      allowAdminRead={isAdmin}
                      events={events}
                      canEdit={canEditQrOrQuestions}
                    />
                  )}

                {activeTab === 'weekly_reports' &&
                  activeBusiness.enabledFeatures.weeklyReports !== false && (
                    <WeeklyReportsTab
                      business={activeBusiness}
                      userUid={user.uid}
                      userEmail={user.email || ''}
                      isAdmin={portalIsAdmin}
                      allowAdminRead={isAdmin}
                      events={events}
                      canEdit={canEditBranding}
                    />
                  )}

                {activeTab === 'templates' &&
                  activeBusiness.enabledFeatures.formTemplates !== false && (
                    <TemplatesTab
                      business={activeBusiness}
                      isAdmin={portalIsAdmin}
                      canEdit={canEditQrOrQuestions}
                      onOpenPreview={() => selectTab('preview')}
                    />
                  )}

                {activeTab === 'qr_editor' &&
                  canEditQrOrQuestions &&
                  activeBusiness.enabledFeatures.qrStudio !== false && (
                    <QrStudioTab business={activeBusiness} isAdmin={portalIsAdmin} />
                  )}

                {activeTab === 'questions' &&
                  canEditQrOrQuestions &&
                  activeBusiness.enabledFeatures.customQuestions &&
                  isGuidedQuestionsAllowed && (
                    <QuestionBuilderTab
                      business={activeBusiness}
                      isAdmin={portalIsAdmin}
                      canEdit={canEditQrOrQuestions && activeBusiness.enabledFeatures.customQuestions}
                      onOpenPreview={() => selectTab('preview')}
                    />
                  )}

                {activeTab === 'branding' &&
                  canEditBranding &&
                  activeBusiness.enabledFeatures.brandingSettings !== false && (
                    <BrandingTab
                      business={activeBusiness}
                      isAdmin={portalIsAdmin}
                      allowGoogleLinkEdit={Boolean(
                        portalIsAdmin || activeBusiness.clientAccessLevel === 'full',
                      )}
                      onDeleted={() => selectTab('qr_features')}
                    />
                  )}
              </div>

              {activeTab === 'preview' && previewProfile && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => selectTab('qr_features')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold cursor-pointer transition-all rf-pearl-glass-btn-secondary"
                    >
                      <ArrowRight className="w-3.5 h-3.5 rotate-180" />
                      <span>Back to Portal</span>
                    </button>

                    <div className="flex items-center gap-2.5 flex-wrap">
                      <div
                        role="group"
                        aria-label="Preview viewport mode"
                        className={`inline-flex items-center p-0.5 rounded-2xl border ${
                          isDark ? 'rf-warm-glass-inset-dark' : 'rf-warm-glass-inset-light'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setPreviewViewport('desktop')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            previewViewport === 'desktop'
                              ? 'rf-pearl-glass-btn-primary'
                              : isDark
                                ? 'text-[#C2B8AE] hover:text-[#F7F3EE]'
                                : 'text-[#5C554E] hover:text-[#1B1917]'
                          }`}
                        >
                          <Monitor className="w-3.5 h-3.5" />
                          <span>Desktop</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewViewport('mobile')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            previewViewport === 'mobile'
                              ? 'rf-pearl-glass-btn-primary'
                              : isDark
                                ? 'text-[#C2B8AE] hover:text-[#F7F3EE]'
                                : 'text-[#5C554E] hover:text-[#1B1917]'
                          }`}
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>Mobile View</span>
                        </button>
                      </div>

                      <span className={`text-xs font-medium ${surfaceMuted}`}>
                        Live Customer Form Preview
                      </span>
                    </div>
                  </div>
                  {previewViewport === 'mobile' ? (
                    <div
                      className={`py-4 px-2 rounded-2xl border ${
                        isDark ? 'rf-warm-glass-inset-dark' : 'rf-warm-glass-inset-light'
                      } flex flex-col items-center`}
                    >
                      <div className="w-full max-w-[390px] rounded-[2.25rem] border-[6px] border-slate-900 bg-white shadow-2xl overflow-hidden">
                        <div className="bg-slate-900 text-slate-300 px-4 py-1.5 flex items-center justify-between text-[10px] font-mono">
                          <span>Mobile View · 390px</span>
                          <span className="w-12 h-1.5 rounded-full bg-slate-700" />
                          <span>QR Scan</span>
                        </div>
                        <div className="max-h-[78vh] overflow-y-auto bg-white">
                          <CustomerReviewFlow
                            profile={previewProfile}
                            isPreview
                            onExit={() => selectTab('qr_features')}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className={`rounded-2xl border ${borderHairline} overflow-hidden bg-white`}>
                      <CustomerReviewFlow
                        profile={previewProfile}
                        isPreview
                        onExit={() => selectTab('qr_features')}
                      />
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {accountSecurityOpen && onLinkEmailPassword && (
        <AccountSecurityModal
          user={user}
          onClose={() => setAccountSecurityOpen(false)}
          onLinkEmailPassword={onLinkEmailPassword}
        />
      )}
    </div>
  );
}
