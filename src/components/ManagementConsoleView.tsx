import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Bell,
  Bot,
  Building2,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileBarChart2,
  FlaskConical,
  FolderTree,
  KeyRound,
  Layers,
  LayoutGrid,
  ListFilter,
  Loader2,
  LogOut,
  Mail,
  Menu,
  Monitor,
  Moon,
  MoreVertical,
  Palette,
  PauseCircle,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Shield,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  AdminEmail,
  AdminUser,
  AiUsageLog,
  Business,
  BusinessStats,
  ClientAccessLevel,
  ConsentedExample,
  EnabledFeatures,
  PackageTier,
  PublicProfile,
  QrStandRequest,
  ReviewDraft,
  ReviewEvaluation,
  ReviewEvent,
  ReviewFlowMode,
  WeeklyReport,
} from '../types';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  grantAdminByEmail,
  grantAdminByUid,
  normalizeEmail,
  revokeAdmin,
  revokeAdminByEmail,
  setClientAccountPassword,
  subscribeToAdminEmails,
  subscribeToAdmins,
  subscribeToBusinessReviewDrafts,
  updateBusiness,
} from '../services/businessService';
import {
  fetchBusinessReportInputs,
  generateAndSaveWeeklyReport,
  getMondaySundayWindow,
  isMondayToday,
  reviewQrStandRequest,
  subscribeToAllAiUsage,
  subscribeToAllConsentedExamples,
  subscribeToAllQrStandRequests,
  subscribeToAllReviewEvaluations,
  subscribeToAllWeeklyReports,
} from '../services/platformFeaturesService';
import firestoreRulesRaw from '../../firestore.rules?raw';
import { copyToClipboard } from '../utils/clipboard';
import { sanitizeReviewFlowModeForTier } from '../utils/domainHelpers';
import { downloadWeeklyReportPdf } from '../utils/qrAndPdf';
import { hasPasswordProvider } from '../utils/urlAndAuth';
import { AnimatePresence, motion } from 'motion/react';
import { useAutoDismiss } from '../hooks/useAutoDismiss';
import { useLenisSmoothScroll } from '../hooks/useLenisSmoothScroll';
import { useIridescentButtonRipple } from '../hooks/useIridescentButtonRipple';
import { AccountSecurityModal } from './AccountSecurityModal';
import { AdminBusinessIntelligenceTab } from './AdminBusinessIntelligenceTab';
import { AiEvaluationDashboard } from './AiEvaluationDashboard';
import { BusinessLogo } from './BusinessLogo';
import { CategoryManagementTab } from './CategoryManagementTab';
import { OverviewTab } from './OverviewTab';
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

type AdminSection =
  | 'directory'
  | 'stand_requests'
  | 'categories'
  | 'business_intelligence'
  | 'ai_usage'
  | 'ai_eval'
  | 'weekly_reports'
  | 'clients'
  | 'activity'
  | 'team';
type BusinessDetailTab =
  | 'access'
  | 'seo_ai'
  | 'overview'
  | 'full_activity'
  | 'stands'
  | 'gbp_reply'
  | 'weekly'
  | 'templates'
  | 'qr'
  | 'questions'
  | 'branding'
  | 'preview';

interface ManagementConsoleViewProps {
  user: User;
  businesses: Business[];
  statsMap: Record<string, BusinessStats>;
  events: ReviewEvent[];
  hasClientBusinessForEmail?: boolean;
  onOpenNewBusiness: () => void;
  onSwitchToPortal: () => void;
  onLinkEmailPassword?: (password: string) => Promise<void>;
  onSignOut: () => void;
}

function formatTime(createdAt: unknown): string {
  if (!createdAt) return 'Just now';
  if (typeof createdAt === 'object' && createdAt !== null && 'toDate' in createdAt) {
    const dt = (createdAt as { toDate: () => Date }).toDate();
    return dt.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  }
  return 'Recent';
}

function getEventTimestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return Number.isFinite(ts) ? ts : 0;
  if (ts instanceof Date) return Number.isFinite(ts.getTime()) ? ts.getTime() : 0;
  if (typeof ts === 'object' && ts !== null) {
    const c = ts as { toMillis?: () => number; toDate?: () => Date; seconds?: unknown; _seconds?: unknown };
    if (typeof c.toMillis === 'function') {
      try {
        return c.toMillis();
      } catch {
        // ignore
      }
    }
    if (typeof c.toDate === 'function') {
      try {
        return c.toDate().getTime();
      } catch {
        // ignore
      }
    }
    const sec = c.seconds ?? c._seconds;
    if (sec !== undefined && sec !== null && Number.isFinite(Number(sec))) {
      return Number(sec) * 1000;
    }
  }
  if (typeof ts === 'string') {
    const ms = Date.parse(ts);
    return Number.isFinite(ms) ? ms : 0;
  }
  return 0;
}

export function ManagementConsoleView({
  user,
  businesses,
  statsMap,
  events,
  hasClientBusinessForEmail = false,
  onOpenNewBusiness,
  onSwitchToPortal,
  onLinkEmailPassword,
  onSignOut,
}: ManagementConsoleViewProps) {
  const [section, setSection] = useState<AdminSection>('directory');
  const [selectedBizId, setSelectedBizId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<BusinessDetailTab>('access');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [directoryView, setDirectoryView] = useState<'board' | 'table'>('table');
  const [sortBy, setSortBy] = useState<'scans' | 'name' | 'redirects'>('scans');
  const [featuredBizId, setFeaturedBizId] = useState<string | null>(null);
  const [velocityRangeDays, setVelocityRangeDays] = useState<5 | 7 | 14>(5);
  const [velocityBizId, setVelocityBizId] = useState<string>('all');
  const [showScansLine, setShowScansLine] = useState<boolean>(true);
  const [showRedirectsLine, setShowRedirectsLine] = useState<boolean>(true);
  const [activeVelocityIdx, setActiveVelocityIdx] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountSecurityOpen, setAccountSecurityOpen] = useState(false);

  useLenisSmoothScroll(mobileMenuOpen || accountSecurityOpen);
  useIridescentButtonRipple();

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);
  const [previewViewport, setPreviewViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('reviewflow_admin_theme') === 'dark';
  });
  const toggleAdminTheme = () => {
    setIsDark((prev) => {
      const next = !prev;
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('reviewflow_admin_theme', next ? 'dark' : 'light');
      }
      return next;
    });
  };
  const directoryTableRef = useRef<HTMLDivElement>(null);
  const hasPasswordAuth = hasPasswordProvider(user.providerData);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Client assignment & feature governance state for selected business
  const selectedBiz = useMemo(
    () => businesses.find((b) => b.id === selectedBizId) ?? null,
    [businesses, selectedBizId],
  );
  const [selectedBizDrafts, setSelectedBizDrafts] = useState<ReviewDraft[]>([]);

  useEffect(() => {
    if (!selectedBiz?.id || detailTab !== 'full_activity') {
      setSelectedBizDrafts([]);
      return;
    }
    return subscribeToBusinessReviewDrafts(
      selectedBiz.id,
      selectedBiz.ownerId,
      user.uid,
      true,
      (drafts) => {
        setSelectedBizDrafts(drafts);
      },
      undefined,
      selectedBiz.clientUid,
    );
  }, [selectedBiz?.id, selectedBiz?.ownerId, selectedBiz?.clientUid, detailTab, user.uid]);

  const [clientEmailInput, setClientEmailInput] = useState('');
  const [accessLevelInput, setAccessLevelInput] = useState<ClientAccessLevel>('full');
  const [packageTierInput, setPackageTierInput] = useState<PackageTier>('standard_plus');
  const [reviewFlowModeInput, setReviewFlowModeInput] =
    useState<ReviewFlowMode>('guided_questions');
  const [allowClientFlowModeSwitchInput, setAllowClientFlowModeSwitchInput] =
    useState<boolean>(true);
  const [qrStandLimitInput, setQrStandLimitInput] = useState<number>(4);
  const [featuresInput, setFeaturesInput] = useState<EnabledFeatures>({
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
  });
  const [isSavingGovernance, setIsSavingGovernance] = useState(false);
  const [governanceNotice, setGovernanceNotice] = useState<string | null>(null);
  const [governanceError, setGovernanceError] = useState<string | null>(null);
  const [copiedRules, setCopiedRules] = useState(false);

  const [standRequests, setStandRequests] = useState<QrStandRequest[]>([]);
  const [processingReqId, setProcessingReqId] = useState<string | null>(null);
  const [requestNoteMap, setRequestNoteMap] = useState<Record<string, string>>({});
  const [requestBanner, setRequestBanner] = useState<string | null>(null);

  const [globalAiLogs, setGlobalAiLogs] = useState<AiUsageLog[]>([]);
  const [globalEvaluations, setGlobalEvaluations] = useState<ReviewEvaluation[]>([]);
  const [globalConsentedExamples, setGlobalConsentedExamples] = useState<ConsentedExample[]>([]);
  const [globalReports, setGlobalReports] = useState<WeeklyReport[]>([]);
  const [isBatchGeneratingReports, setIsBatchGeneratingReports] = useState(false);
  const [batchReportNotice, setBatchReportNotice] = useState<string | null>(null);

  // Client Portal Access (Gmail) quick-assign state
  const [assignBizId, setAssignBizId] = useState<string>('');
  const [assignEmail, setAssignEmail] = useState('');
  const [assignTier, setAssignTier] = useState<ClientAccessLevel>('full');
  const [isSavingAssign, setIsSavingAssign] = useState(false);
  const [assignNotice, setAssignNotice] = useState<string | null>(null);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [clientSearchQuery, setClientSearchQuery] = useState('');
  const [passwordModalTarget, setPasswordModalTarget] = useState<{
    businessId?: string;
    businessName: string;
    email: string;
  } | null>(null);
  const [clientPasswordDraft, setClientPasswordDraft] = useState('');
  const [showClientPassword, setShowClientPassword] = useState(true);
  const [copiedClientPassword, setCopiedClientPassword] = useState(false);
  const [isSavingClientPassword, setIsSavingClientPassword] = useState(false);
  const [clientPasswordError, setClientPasswordError] = useState<string | null>(null);
  const [clientPasswordSuccess, setClientPasswordSuccess] = useState<string | null>(null);

  const openClientPasswordModal = (target: {
    businessId?: string;
    businessName: string;
    email: string;
  }) => {
    setPasswordModalTarget({
      businessId: target.businessId,
      businessName: target.businessName,
      email: normalizeEmail(target.email),
    });
    setClientPasswordDraft('');
    setShowClientPassword(true);
    setCopiedClientPassword(false);
    setClientPasswordError(null);
    setClientPasswordSuccess(null);
  };

  const generateClientPasswordDraft = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';
    const values = new Uint32Array(10);
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(values);
    } else {
      for (let i = 0; i < values.length; i += 1) {
        values[i] = Math.floor(Math.random() * alphabet.length);
      }
    }
    const generated = Array.from(values, (v) => alphabet[v % alphabet.length]).join('');
    setClientPasswordDraft(generated);
    setCopiedClientPassword(false);
  };

  const handleSaveClientPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordModalTarget) return;
    const cleanEmail = normalizeEmail(passwordModalTarget.email);
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setClientPasswordError('Enter a valid customer email address first.');
      return;
    }
    if (clientPasswordDraft.length < 6 || clientPasswordDraft.length > 128) {
      setClientPasswordError('Password must be between 6 and 128 characters long.');
      return;
    }
    setIsSavingClientPassword(true);
    setClientPasswordError(null);
    setClientPasswordSuccess(null);
    try {
      const res = await setClientAccountPassword({
        email: cleanEmail,
        password: clientPasswordDraft,
        businessId: passwordModalTarget.businessId,
      });
      setClientPasswordSuccess(
        res.created
          ? `Account created & password set for ${res.email}. Copy and share this password directly with your client.`
          : `Password updated for ${res.email}. Copy and share the new password directly with your client.`,
      );
    } catch (err) {
      setClientPasswordError(
        err instanceof Error ? err.message : 'Unable to set client password.',
      );
    } finally {
      setIsSavingClientPassword(false);
    }
  };

  // Team Admins state
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [adminEmails, setAdminEmails] = useState<AdminEmail[]>([]);
  const [newAdminGmail, setNewAdminGmail] = useState('');
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [adminStatus, setAdminStatus] = useState<string | null>(null);
  const [adminError, setAdminError] = useState<string | null>(null);
  useAutoDismiss(governanceNotice, () => setGovernanceNotice(null));
  useAutoDismiss(governanceError, () => setGovernanceError(null));
  useAutoDismiss(requestBanner, () => setRequestBanner(null));
  useAutoDismiss(batchReportNotice, () => setBatchReportNotice(null));
  useAutoDismiss(assignNotice, () => setAssignNotice(null));
  useAutoDismiss(assignError, () => setAssignError(null));
  useAutoDismiss(adminStatus, () => setAdminStatus(null));
  useAutoDismiss(adminError, () => setAdminError(null));

  useEffect(() => {
    const unsubUids = subscribeToAdmins(
      (items) => setAdmins(items),
      (err) => setAdminError(err?.message || 'Unable to load UID-based team admins.'),
    );
    const unsubEmails = subscribeToAdminEmails(
      (items) => setAdminEmails(items),
      (err) => setAdminError(err?.message || 'Unable to load admin email grants.'),
    );
    const unsubStandReqs = subscribeToAllQrStandRequests(
      (items) => setStandRequests(items),
      (err) => setRequestBanner(err?.message || 'Unable to load QR stand requests.'),
    );
    const unsubAiLogs = subscribeToAllAiUsage(
      (items) => setGlobalAiLogs(items),
      (err) => console.error('AI usage subscription error:', err),
    );
    const unsubEvaluations = subscribeToAllReviewEvaluations(
      (items) => setGlobalEvaluations(items),
      (err) => console.error('AI evaluation subscription error:', err),
    );
    const unsubConsented = subscribeToAllConsentedExamples(
      (items) => setGlobalConsentedExamples(items),
      (err) => console.error('Consented examples subscription error:', err),
    );
    const unsubWeekly = subscribeToAllWeeklyReports(
      (items) => setGlobalReports(items),
      (err) => setBatchReportNotice(err?.message || 'Unable to load weekly reports.'),
    );
    return () => {
      unsubUids();
      unsubEmails();
      unsubStandReqs();
      unsubAiLogs();
      unsubEvaluations();
      unsubConsented();
      unsubWeekly();
    };
  }, []);

  useEffect(() => {
    if (businesses.length === 0) {
      setAssignBizId('');
      return;
    }
    if (!assignBizId || !businesses.some((b) => b.id === assignBizId)) {
      const first = businesses[0];
      setAssignBizId(first.id);
      setAssignEmail(first.clientEmail || '');
      setAssignTier(first.clientAccessLevel || 'full');
    }
  }, [businesses, assignBizId]);

  const selectedBizFeaturesSig = selectedBiz ? JSON.stringify(selectedBiz.enabledFeatures) : '';
  useEffect(() => {
    if (!selectedBiz) return;
    setClientEmailInput(selectedBiz.clientEmail || '');
    setAccessLevelInput(selectedBiz.clientAccessLevel || 'full');
    const resolvedTier = selectedBiz.packageTier === 'standard' ? 'standard' : 'standard_plus';
    setPackageTierInput(resolvedTier);
    setReviewFlowModeInput(
      resolvedTier === 'standard'
        ? 'ai_drafted_instant'
        : selectedBiz.reviewFlowMode === 'ai_drafted_instant'
          ? 'ai_drafted_instant'
          : selectedBiz.reviewFlowMode === 'voice_review'
            ? 'voice_review'
            : 'guided_questions',
    );
    setAllowClientFlowModeSwitchInput(selectedBiz.allowClientFlowModeSwitch !== false);
    setQrStandLimitInput(selectedBiz.qrStandLimit ?? 4);
    setFeaturesInput({
      aiReviewDrafts: selectedBiz.enabledFeatures.aiReviewDrafts,
      customQuestions: selectedBiz.enabledFeatures.customQuestions,
      pdfPosterExport: selectedBiz.enabledFeatures.pdfPosterExport,
      analyticsView: selectedBiz.enabledFeatures.analyticsView,
      inStoreQrStands: selectedBiz.enabledFeatures.inStoreQrStands ?? true,
      gbpAutoReply: false,
      weeklyReports: selectedBiz.enabledFeatures.weeklyReports ?? true,
      formTemplates: selectedBiz.enabledFeatures.formTemplates ?? true,
      qrStudio: selectedBiz.enabledFeatures.qrStudio ?? true,
      brandingSettings: selectedBiz.enabledFeatures.brandingSettings ?? true,
    });
  }, [
    selectedBiz?.id,
    selectedBiz?.clientEmail,
    selectedBiz?.clientAccessLevel,
    selectedBiz?.packageTier,
    selectedBiz?.reviewFlowMode,
    selectedBiz?.allowClientFlowModeSwitch,
    selectedBiz?.qrStandLimit,
    selectedBizFeaturesSig,
  ]);

  useEffect(() => {
    setGovernanceNotice(null);
    setGovernanceError(null);
  }, [selectedBiz?.id]);

  const aggregateStats = useMemo(() => {
    let totalScans = 0;
    let totalDrafts = 0;
    let totalRedirects = 0;
    let activeQrCount = 0;

    for (const biz of businesses) {
      if (biz.qrConfig.isActive) activeQrCount += 1;
      const st = statsMap[biz.id];
      if (st) {
        totalScans += st.scans || 0;
        totalDrafts += st.generated || 0;
        totalRedirects += st.redirects || 0;
      }
    }

    return {
      totalBusinesses: businesses.length,
      activeQrCount,
      totalScans,
      totalDrafts,
      totalRedirects,
    };
  }, [businesses, statsMap]);

  const filteredBusinesses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = businesses.filter((biz) => {
      if (statusFilter === 'active' && !biz.qrConfig.isActive) return false;
      if (statusFilter === 'paused' && biz.qrConfig.isActive) return false;
      if (!q) return true;
      return (
        biz.name.toLowerCase().includes(q) ||
        biz.slug.toLowerCase().includes(q) ||
        biz.category.toLowerCase().includes(q) ||
        biz.clientEmail.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      const sa = statsMap[a.id];
      const sb = statsMap[b.id];
      if (sortBy === 'redirects') {
        return (sb?.redirects ?? 0) - (sa?.redirects ?? 0);
      }
      return (sb?.scans ?? 0) - (sa?.scans ?? 0);
    });
  }, [businesses, searchQuery, statusFilter, sortBy, statsMap]);

  const platformConversionRate = useMemo(() => {
    if (aggregateStats.totalScans <= 0) return 0;
    return Math.min(
      100,
      Math.round((aggregateStats.totalRedirects / aggregateStats.totalScans) * 100),
    );
  }, [aggregateStats.totalScans, aggregateStats.totalRedirects]);

  const velocitySeries = useMemo(() => {
    const days: {
      key: string;
      label: string;
      fullDate: string;
      scans: number;
      redirects: number;
      conversionPct: number;
    }[] = [];
    const now = new Date();
    for (let i = velocityRangeDays - 1; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const label =
        velocityRangeDays <= 7
          ? d.toLocaleDateString(undefined, { weekday: 'short' })
          : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      const fullDate = d.toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
      days.push({ key, label, fullDate, scans: 0, redirects: 0, conversionPct: 0 });
    }
    const map = new Map(days.map((d) => [d.key, d]));
    for (const ev of events) {
      if (velocityBizId !== 'all' && ev.businessId !== velocityBizId) continue;
      const ms = getEventTimestampMs(ev.createdAt);
      if (!ms) continue;
      const d = new Date(ms);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const bucket = map.get(key);
      if (!bucket) continue;
      if (ev.eventType === 'scan') bucket.scans += 1;
      else if (ev.eventType === 'copy_redirect') bucket.redirects += 1;
    }
    for (const day of days) {
      day.conversionPct =
        day.scans > 0 ? Math.min(100, Math.round((day.redirects / day.scans) * 100)) : 0;
    }
    return days;
  }, [events, velocityRangeDays, velocityBizId]);

  const maxVelocityVal = useMemo(() => {
    let m = 1;
    for (const d of velocitySeries) {
      if (showScansLine) m = Math.max(m, d.scans);
      if (showRedirectsLine) m = Math.max(m, d.redirects);
    }
    return m;
  }, [velocitySeries, showScansLine, showRedirectsLine]);

  const topBusinesses = useMemo(() => {
    return [...businesses]
      .sort((a, b) => (statsMap[b.id]?.scans ?? 0) - (statsMap[a.id]?.scans ?? 0))
      .slice(0, 5);
  }, [businesses, statsMap]);

  const toneMixStats = useMemo(() => {
    const counts = { short: 0, detailed: 0, professional: 0 };
    for (const ev of events) {
      if (ev.eventType !== 'generate' && ev.eventType !== 'copy_redirect') continue;
      if (ev.reviewStyle === 'detailed') counts.detailed += 1;
      else if (ev.reviewStyle === 'professional') counts.professional += 1;
      else counts.short += 1;
    }
    let total = counts.short + counts.detailed + counts.professional;
    if (total === 0) {
      for (const b of businesses) {
        const s = b.branding?.defaultReviewStyle || 'short';
        if (s === 'detailed') counts.detailed += 1;
        else if (s === 'professional') counts.professional += 1;
        else counts.short += 1;
      }
      total = counts.short + counts.detailed + counts.professional;
    }
    const safeTotal = Math.max(1, total);
    const items = [
      { key: 'short', label: 'Short & Punchy', count: counts.short, pct: Math.round((counts.short / safeTotal) * 100), color: '#8C6E5D' },
      { key: 'detailed', label: 'Detailed Story', count: counts.detailed, pct: Math.round((counts.detailed / safeTotal) * 100), color: '#818CF8' },
      { key: 'professional', label: 'Professional', count: counts.professional, pct: Math.round((counts.professional / safeTotal) * 100), color: '#10B981' },
    ];
    return { items, total };
  }, [events, businesses]);

  const boardColumns = useMemo(() => {
    const fullSelf: Business[] = [];
    const qrAndQuestions: Business[] = [];
    const readOnly: Business[] = [];
    const pausedOrUnassigned: Business[] = [];

    for (const biz of filteredBusinesses) {
      if (!biz.qrConfig.isActive || !biz.clientEmail) {
        pausedOrUnassigned.push(biz);
      } else if (biz.clientAccessLevel === 'full') {
        fullSelf.push(biz);
      } else if (biz.clientAccessLevel === 'qr_and_questions') {
        qrAndQuestions.push(biz);
      } else {
        readOnly.push(biz);
      }
    }

    return [
      { id: 'full', title: 'Full Self-Service', items: fullSelf },
      { id: 'qr_questions', title: 'QR & Questions', items: qrAndQuestions },
      { id: 'read_only', title: 'Read-Only', items: readOnly },
      { id: 'paused', title: 'Paused / Unassigned', items: pausedOrUnassigned },
    ];
  }, [filteredBusinesses]);

  const bizNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const b of businesses) map[b.id] = b.name;
    return map;
  }, [businesses]);

  const filteredClientBusinesses = useMemo(() => {
    const q = clientSearchQuery.trim().toLowerCase();
    if (!q) return businesses;
    return businesses.filter(
      (b) =>
        b.name.toLowerCase().includes(q) ||
        b.slug.toLowerCase().includes(q) ||
        b.clientEmail.toLowerCase().includes(q),
    );
  }, [businesses, clientSearchQuery]);

  const pendingStandRequestsCount = useMemo(
    () => standRequests.filter((r) => r.status === 'pending').length,
    [standRequests],
  );

  const aiGlobalSummary = useMemo(() => {
    let totalTokens = 0;
    let totalCostUsd = 0;
    let successCount = 0;
    let failedCount = 0;
    const byModel = new Map<
      string,
      {
        provider: string;
        modelName: string;
        count: number;
        success: number;
        failed: number;
        tokens: number;
        costUsd: number;
      }
    >();
    const byBusiness = new Map<
      string,
      { businessName: string; count: number; tokens: number; costUsd: number }
    >();

    for (const log of globalAiLogs) {
      const tokens = log.totalTokens || 0;
      const cost = log.estimatedCostUsd || 0;
      totalTokens += tokens;
      totalCostUsd += cost;
      if (log.status === 'failed') failedCount += 1;
      else successCount += 1;

      const provider = log.provider || 'gemini';
      const modelName = log.modelName || 'gemini-3.1-flash-lite';
      const mKey = `${provider}::${modelName}`;
      const mEntry = byModel.get(mKey) || {
        provider,
        modelName,
        count: 0,
        success: 0,
        failed: 0,
        tokens: 0,
        costUsd: 0,
      };
      mEntry.count += 1;
      if (log.status === 'failed') mEntry.failed += 1;
      else mEntry.success += 1;
      mEntry.tokens += tokens;
      mEntry.costUsd += cost;
      byModel.set(mKey, mEntry);

      const bEntry = byBusiness.get(log.businessId) || {
        businessName: bizNameMap[log.businessId] || log.businessId,
        count: 0,
        tokens: 0,
        costUsd: 0,
      };
      bEntry.count += 1;
      bEntry.tokens += tokens;
      bEntry.costUsd += cost;
      byBusiness.set(log.businessId, bEntry);
    }

    return {
      totalRequests: globalAiLogs.length,
      successCount,
      failedCount,
      totalTokens,
      totalCostUsd,
      models: Array.from(byModel.values()).sort((a, b) => b.count - a.count),
      businesses: Array.from(byBusiness.entries())
        .map(([businessId, val]) => ({ businessId, ...val }))
        .sort((a, b) => b.tokens - a.tokens),
    };
  }, [globalAiLogs, bizNameMap]);

  const handleReviewStandRequest = async (
    req: QrStandRequest,
    decision: 'approved' | 'rejected',
  ) => {
    setProcessingReqId(req.id);
    setRequestBanner(null);
    try {
      await reviewQrStandRequest({
        request: req,
        decision,
        adminUser: user,
        adminNote: requestNoteMap[req.id] || '',
      });
      setRequestBanner(
        decision === 'approved'
          ? `Approved +${req.requestedAdditionalStands} QR stands for ${req.businessName}. New quota: ${req.currentLimit + req.requestedAdditionalStands}.`
          : `Rejected expansion request for ${req.businessName}.`,
      );
    } catch (err) {
      setRequestBanner(err instanceof Error ? err.message : 'Unable to process stand request.');
    } finally {
      setProcessingReqId(null);
    }
  };

  const handleBatchGenerateWeeklyReports = async (choice: 'previous' | 'current') => {
    setIsBatchGeneratingReports(true);
    setBatchReportNotice(null);
    try {
      const win = getMondaySundayWindow(choice === 'previous' ? -1 : 0);
      let generated = 0;
      for (const biz of businesses) {
        if (biz.enabledFeatures.weeklyReports === false) continue;
        const existing = globalReports.find(
          (r) => r.businessId === biz.id && r.weekStart === win.weekStart,
        );
        const bizLogs = globalAiLogs.filter((l) => l.businessId === biz.id);
        const { qrStands, gbpReviews } = await fetchBusinessReportInputs(biz.id);
        await generateAndSaveWeeklyReport({
          business: biz,
          events,
          qrStands,
          gbpReviews,
          aiUsageLogs: bizLogs,
          generatedBy: user.email || user.uid,
          weekStart: win.weekStart,
          weekEnd: win.weekEnd,
          startMs: win.startMs,
          endMs: win.endMs,
          existingReport: existing,
        });
        generated += 1;
      }
      if (!mountedRef.current) return;
      setBatchReportNotice(
        `Compiled ${generated} Weekly Business Report(s) for ${win.weekStart} – ${win.weekEnd}.`,
      );
    } catch (err) {
      if (mountedRef.current) {
        setBatchReportNotice(
          err instanceof Error ? err.message : 'Unable to compile weekly reports.',
        );
      }
    } finally {
      if (mountedRef.current) {
        setIsBatchGeneratingReports(false);
      }
    }
  };

  const handleSaveGovernance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBiz) return;
    setIsSavingGovernance(true);
    setGovernanceError(null);
    setGovernanceNotice(null);
    const cleanedEmail = normalizeEmail(clientEmailInput);
    if (cleanedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanedEmail)) {
      setGovernanceError('Please enter a valid Client Gmail / email address (or leave it blank).');
      setIsSavingGovernance(false);
      return;
    }
    try {
      const sanitizedFlowMode = sanitizeReviewFlowModeForTier(reviewFlowModeInput, packageTierInput);
      await updateBusiness(
        selectedBiz,
        {
          clientEmail: cleanedEmail,
          clientAccessLevel: accessLevelInput,
          packageTier: packageTierInput,
          reviewFlowMode: sanitizedFlowMode,
          allowClientFlowModeSwitch: allowClientFlowModeSwitchInput,
          qrStandLimit: Math.min(100, Math.max(1, Math.round(qrStandLimitInput) || 4)),
          enabledFeatures: featuresInput,
        },
        { isAdmin: true },
      );
      setClientEmailInput(cleanedEmail);
      setReviewFlowModeInput(sanitizedFlowMode);
      setGovernanceNotice(
        `Saved! ${packageTierInput === 'standard' ? '₹3,000 Standard (English Only)' : '₹4,000 Standard Plus (All 4 Languages + Voice)'} & ${
          sanitizedFlowMode === 'ai_drafted_instant'
            ? '5 Ready AI Reviews'
            : sanitizedFlowMode === 'voice_review'
              ? 'AI Voice-to-Review'
              : 'Guided Questions'
        } permissions updated.`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update permissions.';
      if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
        setGovernanceError(
          `Blocked by Firebase Firestore Rules: copy the latest firestore.rules below, paste into Firebase Console → Firestore Database → Rules, and click Publish. Details: ${msg}`,
        );
      } else {
        setGovernanceError(msg);
      }
    } finally {
      setIsSavingGovernance(false);
    }
  };

  const handleSelectAssignBusiness = (bizId: string) => {
    setAssignBizId(bizId);
    const target = businesses.find((b) => b.id === bizId);
    if (target) {
      setAssignEmail(target.clientEmail || '');
      setAssignTier(target.clientAccessLevel || 'full');
    }
    setAssignError(null);
    setAssignNotice(null);
  };

  const handleSaveClientAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = businesses.find((b) => b.id === assignBizId);
    if (!target) {
      setAssignError('Please select a business first.');
      return;
    }
    const cleanEmail = normalizeEmail(assignEmail);
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAssignError('Please enter a valid customer Gmail or email address.');
      return;
    }

    setIsSavingAssign(true);
    setAssignError(null);
    setAssignNotice(null);
    try {
      await updateBusiness(
        target,
        {
          clientEmail: cleanEmail,
          clientAccessLevel: assignTier,
        },
        { isAdmin: true },
      );
      setAssignNotice(
        `${cleanEmail} now has Client Portal access for ${target.name} when they sign in.`,
      );
    } catch (err) {
      setAssignError(
        err instanceof Error ? err.message : 'Unable to save customer Gmail access.',
      );
    } finally {
      setIsSavingAssign(false);
    }
  };

  const handleRemoveClientAccess = async (biz: Business) => {
    setAssignError(null);
    setAssignNotice(null);
    try {
      await updateBusiness(biz, { clientEmail: '' }, { isAdmin: true });
      if (assignBizId === biz.id) {
        setAssignEmail('');
      }
      setAssignNotice(`Removed Client Portal Gmail assignment from ${biz.name}.`);
    } catch (err) {
      setAssignError(
        err instanceof Error ? err.message : 'Unable to remove customer Gmail access.',
      );
    }
  };

  const handleAddAdminByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminStatus(null);
    setAdminError(null);
    const cleanEmail = normalizeEmail(newAdminGmail);
    if (!cleanEmail) return;
    try {
      await grantAdminByEmail(cleanEmail, user.uid);
      setNewAdminGmail('');
      setAdminStatus(
        `${cleanEmail} will open Business Management automatically the next time they sign in.`,
      );
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Unable to add manager email.');
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminStatus(null);
    setAdminError(null);
    if (!newAdminUid.trim() || !newAdminEmail.trim()) return;
    try {
      await grantAdminByUid(newAdminUid.trim(), newAdminEmail.trim(), user.uid);
      setNewAdminUid('');
      setNewAdminEmail('');
      setAdminStatus('Manager granted Business Management access.');
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : 'Unable to add manager.');
    }
  };

  const previewProfile: PublicProfile | null = selectedBiz
    ? {
        businessId: selectedBiz.id,
        ownerId: selectedBiz.ownerId,
        ownerName: selectedBiz.ownerName,
        packageTier: selectedBiz.packageTier,
        reviewFlowMode: selectedBiz.reviewFlowMode,
        allowClientFlowModeSwitch: selectedBiz.allowClientFlowModeSwitch,
        slug: selectedBiz.slug,
        name: selectedBiz.name,
        category: selectedBiz.category,
        address: selectedBiz.address,
        locality: selectedBiz.locality,
        city: selectedBiz.city,
        servicesOffered: selectedBiz.servicesOffered,
        productsOffered: selectedBiz.productsOffered,
        businessHighlights: selectedBiz.businessHighlights,
        googleReviewUrl: selectedBiz.googleReviewUrl,
        logoDataUrl: selectedBiz.logoDataUrl,
        enabledFeatures: selectedBiz.enabledFeatures,
        branding: selectedBiz.branding,
        qrConfig: selectedBiz.qrConfig,
        questions: selectedBiz.questions,
        formTemplate: selectedBiz.formTemplate,
        seoKeywords: selectedBiz.seoKeywords,
        seoKeywordsByLanguage: selectedBiz.seoKeywordsByLanguage,
        referenceReviews: selectedBiz.referenceReviews,
      }
    : null;

  const ui = getSaasSurfaceClasses(isDark);
  const sidebarActiveClass = ui.navActive;
  const sidebarIdleClass = ui.navIdle;

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between transition-colors">
      <div>
        <div className={`h-14 px-4 border-b flex items-center justify-between ${ui.border}`}>
          <div className="flex items-center gap-2.5">
            <img
              src="/reviewflow-logo.png"
              alt="ReviewFlow"
              className="w-7 h-7 rounded-lg object-cover shrink-0 bg-[#0E0A26]"
            />
            <div className="flex items-baseline gap-1.5">
              <span className={`text-sm font-semibold tracking-tight ${ui.textPrimary}`}>
                ReviewFlow
              </span>
              <span className={`text-[11px] font-medium ${ui.textSecondary}`}>
                Admin
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 rounded-xl rf-pearl-glass-btn-secondary cursor-pointer transition-all"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="px-3 pt-4 space-y-0.5">
          <p className={`px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wider ${ui.textSecondary}`}>
            Workspace
          </p>

          <button
            type="button"
            onClick={() => {
              setSection('directory');
              setSelectedBizId(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-[10px] text-[13px] flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer transition-colors ${
              section === 'directory' && !selectedBiz ? sidebarActiveClass : sidebarIdleClass
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <Building2 className="w-4 h-4 shrink-0" />
              <span>Admin Dashboard</span>
            </span>
            <span className={`text-xs tabular-nums ${ui.textSecondary}`}>
              {businesses.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSection('stand_requests');
              setSelectedBizId(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-[10px] text-[13px] flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer transition-colors ${
              section === 'stand_requests' ? sidebarActiveClass : sidebarIdleClass
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <Layers className="w-4 h-4 shrink-0" />
              <span>QR Stand Requests</span>
            </span>
            {pendingStandRequestsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#8C6E5D] text-white tabular-nums">
                {pendingStandRequestsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setSection('activity');
              setSelectedBizId(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-[10px] text-[13px] flex items-center justify-between gap-2 whitespace-nowrap cursor-pointer transition-colors ${
              section === 'activity' ? sidebarActiveClass : sidebarIdleClass
            }`}
          >
            <span className="inline-flex items-center gap-2.5">
              <Activity className="w-4 h-4 shrink-0" />
              <span>Full Activity</span>
            </span>
            <span className={`text-xs tabular-nums ${ui.textSecondary}`}>
              {events.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSection('clients');
              setSelectedBizId(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-[10px] text-[13px] flex items-center gap-2.5 whitespace-nowrap cursor-pointer transition-colors ${
              section === 'clients' ? sidebarActiveClass : sidebarIdleClass
            }`}
          >
            <Mail className="w-4 h-4 shrink-0" />
            <span>Client Portal Access</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSection('categories');
              setSelectedBizId(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-[10px] text-[13px] flex items-center gap-2.5 whitespace-nowrap cursor-pointer transition-colors ${
              section === 'categories' ? sidebarActiveClass : sidebarIdleClass
            }`}
          >
            <FolderTree className="w-4 h-4 shrink-0" />
            <span>Business Categories</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSection('business_intelligence');
              setSelectedBizId(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-[10px] text-[13px] flex items-center gap-2.5 whitespace-nowrap cursor-pointer transition-colors ${
              section === 'business_intelligence' ? sidebarActiveClass : sidebarIdleClass
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Business Intelligence</span>
          </button>
        </nav>

        <div className={`px-3 pt-4 mt-4 border-t space-y-0.5 ${ui.border}`}>
          <p className={`px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wider ${ui.textSecondary}`}>
            Governance &amp; AI
          </p>

          <button
            type="button"
            onClick={() => {
              setSection('ai_usage');
              setSelectedBizId(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-[10px] text-[13px] flex items-center gap-2.5 whitespace-nowrap cursor-pointer transition-colors ${
              section === 'ai_usage' ? sidebarActiveClass : sidebarIdleClass
            }`}
          >
            <Coins className="w-4 h-4 shrink-0" />
            <span>AI Usage &amp; Costs</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSection('ai_eval');
              setSelectedBizId(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-[10px] text-[13px] flex items-center gap-2.5 whitespace-nowrap cursor-pointer transition-colors ${
              section === 'ai_eval' ? sidebarActiveClass : sidebarIdleClass
            }`}
          >
            <FlaskConical className="w-4 h-4 shrink-0" />
            <span>AI Quality &amp; Eval</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSection('weekly_reports');
              setSelectedBizId(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-[10px] text-[13px] flex items-center gap-2.5 whitespace-nowrap cursor-pointer transition-colors ${
              section === 'weekly_reports' ? sidebarActiveClass : sidebarIdleClass
            }`}
          >
            <FileBarChart2 className="w-4 h-4 shrink-0" />
            <span>Weekly Reports</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setSection('team');
              setSelectedBizId(null);
              setMobileMenuOpen(false);
            }}
            className={`w-full px-3 py-2 rounded-[10px] text-[13px] flex items-center gap-2.5 whitespace-nowrap cursor-pointer transition-colors ${
              section === 'team' ? sidebarActiveClass : sidebarIdleClass
            }`}
          >
            <Shield className="w-4 h-4 shrink-0" />
            <span>Team Admins</span>
          </button>
        </div>
      </div>

      {/* Bottom Workspace & Account Section */}
      <div className={`p-3 border-t space-y-2 ${ui.border}`}>
        <div className="space-y-0.5">
          <button
            type="button"
            onClick={onSwitchToPortal}
            className={`w-full px-3 py-2 rounded-[10px] text-xs font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${sidebarIdleClass}`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <Eye className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Open Client Portal</span>
            </span>
            {hasClientBusinessForEmail ? (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                  isDark
                    ? 'bg-[#DFBDA6]/20 text-[#F3D8C6]'
                    : 'bg-[#F4E8DF] text-[#5E4335]'
                }`}
              >
                My Biz
              </span>
            ) : (
              <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
            )}
          </button>

          {onLinkEmailPassword && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setAccountSecurityOpen(true);
              }}
              className={`w-full px-3 py-2 rounded-[10px] text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors ${sidebarIdleClass}`}
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>{hasPasswordAuth ? 'Sign-In Methods' : 'Set Password'}</span>
            </button>
          )}
        </div>

        <div className={`pt-2 border-t flex items-center justify-between gap-2 px-2 ${ui.border}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0 border ${
                isDark
                  ? 'bg-[#DFBDA6]/22 border-[#FFF0E6]/28 text-[#FAF6F2]'
                  : 'bg-[#F5E7DD]/85 border-white text-[#473329]'
              }`}
            >
              {(user.email || 'M').slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className={`text-xs font-medium truncate ${ui.textPrimary}`}>
                {user.displayName || 'Manager'}
              </p>
              <p className={`text-[11px] truncate ${ui.textSecondary}`}>{user.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onSignOut}
            title="Sign Out"
            aria-label="Sign Out"
            className={`p-1.5 rounded-lg cursor-pointer shrink-0 ${sidebarIdleClass}`}
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`relative min-h-screen w-full max-w-full overflow-x-clip flex transition-colors ${isDark ? 'admin-panel-dark' : 'admin-panel-light'}`}>
      <WarmGlassBackdrop isDark={isDark} />

      {/* Toggleable Left Sidebar Drawer (Desktop & Mobile) */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label="Admin navigation">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
              className="fixed inset-0 bg-[#1C1815]/36 backdrop-blur-sm"
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.aside
              data-lenis-prevent
              initial={{ x: '-100%', opacity: 0.9 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '-100%', opacity: 0.9 }}
              transition={{ type: 'spring', stiffness: 380, damping: 38, mass: 0.85 }}
              className={`relative w-[280px] max-w-[86vw] h-full z-10 overflow-y-auto border-r ${
                isDark ? 'rf-warm-glass-sidebar-dark' : 'rf-warm-glass-sidebar-light'
              }`}
            >
              {sidebarContent}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      <div className="relative z-10 flex-1 min-w-0 w-full flex flex-col">
        <header
          className={`sticky top-0 z-30 border-b px-3 sm:px-6 lg:px-10 xl:px-12 py-2.5 sm:py-0 sm:h-16 flex items-center justify-between gap-2 sm:gap-4 transition-colors ${
            isDark ? 'rf-warm-glass-header-dark' : 'rf-warm-glass-header-light'
          }`}
        >
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="h-9 w-9 rounded-2xl inline-flex items-center justify-center rf-pearl-glass-btn-secondary cursor-pointer shrink-0 transition-all active:scale-[0.97]"
              aria-label="Open menu"
              aria-expanded={mobileMenuOpen}
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="hidden sm:flex items-center gap-2 shrink-0 mr-1">
              <img
                src="/reviewflow-logo.png"
                alt="ReviewFlow"
                className="w-7 h-7 rounded-lg object-cover shrink-0 bg-[#0E0A26]"
              />
            </div>

            {selectedBiz || section !== 'directory' ? (
              <div className="flex items-center gap-1.5 sm:gap-2 text-xs sm:text-[13px] min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setSection('directory');
                    setSelectedBizId(null);
                  }}
                  className={`hidden sm:inline truncate cursor-pointer transition-colors ${ui.textSecondary} hover:${ui.textPrimary}`}
                >
                  Admin Dashboard
                </button>
                <span className={`hidden sm:inline ${ui.textSecondary}`} aria-hidden="true">/</span>
                <span className={`font-semibold truncate ${ui.textPrimary}`}>
                  {selectedBiz
                    ? selectedBiz.name
                    : section === 'stand_requests'
                      ? 'QR Stand Requests'
                      : section === 'categories'
                        ? 'Business Category & UI Manager'
                        : section === 'business_intelligence'
                          ? 'Business Intelligence & Knowledge Profiles'
                          : section === 'ai_usage'
                          ? 'AI Usage & Costs'
                          : section === 'ai_eval'
                            ? 'AI Quality & Eval'
                            : section === 'weekly_reports'
                              ? 'Weekly Reports'
                              : section === 'clients'
                                ? 'Client Portal Access'
                                : section === 'activity'
                                  ? 'Full Activity'
                                  : 'Team Admins'}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <h1 className={`text-[14px] sm:text-[15px] font-semibold tracking-tight truncate shrink-0 ${ui.textPrimary}`}>
                  <span className="sm:hidden">Admin</span>
                  <span className="hidden sm:inline">Admin Dashboard</span>
                </h1>
                <div className="hidden sm:block relative flex-1 max-w-sm min-w-0">
                  <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${ui.textSecondary}`} />
                  <input
                    type="text"
                    aria-label="Search business, slug, or client email"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search business, slug, or client email..."
                    className={`w-full h-9 pl-8 pr-3 rounded-2xl border text-xs focus:outline-none transition-colors ${ui.input}`}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {!selectedBiz && section === 'directory' && (
              <>
                <div className="hidden md:flex items-center">
                  <SaasButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    isDark={isDark}
                    onClick={() =>
                      setSortBy((prev) =>
                        prev === 'scans' ? 'name' : prev === 'name' ? 'redirects' : 'scans',
                      )
                    }
                  >
                    <ArrowUpDown className="w-3.5 h-3.5" />
                    <span>
                      Sort: {sortBy === 'scans' ? 'Scans' : sortBy === 'name' ? 'Name' : 'Redirects'}
                    </span>
                  </SaasButton>
                </div>

                <div className="hidden sm:flex items-center">
                  <SaasButton
                    type="button"
                    variant="ghost"
                    size="sm"
                    isDark={isDark}
                    onClick={() =>
                      setStatusFilter((prev) =>
                        prev === 'all' ? 'active' : prev === 'active' ? 'paused' : 'all',
                      )
                    }
                  >
                    <ListFilter className="w-3.5 h-3.5" />
                    <span className="capitalize">Filter: {statusFilter}</span>
                  </SaasButton>
                </div>
              </>
            )}

            <button
              type="button"
              onClick={toggleAdminTheme}
              title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="h-9 w-9 rounded-2xl inline-flex items-center justify-center rf-pearl-glass-btn-secondary cursor-pointer shrink-0 transition-all active:scale-[0.97]"
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                setSection('stand_requests');
                setSelectedBizId(null);
              }}
              title="QR Stand Requests"
              aria-label="View QR stand requests"
              className="relative h-9 w-9 rounded-2xl inline-flex items-center justify-center rf-pearl-glass-btn-secondary cursor-pointer shrink-0 transition-all active:scale-[0.97]"
            >
              <Bell className="w-3.5 h-3.5" />
              {pendingStandRequestsCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#8C6E5D] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums shadow-sm">
                  {pendingStandRequestsCount}
                </span>
              )}
            </button>

            {hasClientBusinessForEmail && (
              <SaasButton
                type="button"
                variant="secondary"
                size="sm"
                isDark={isDark}
                onClick={onSwitchToPortal}
                title="Open your Client Portal (matching email business)"
                aria-label="Client Portal"
                className="!px-2.5 sm:!px-3.5 h-9"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Client Portal</span>
              </SaasButton>
            )}

            <SaasButton
              type="button"
              variant="primary"
              size="sm"
              isDark={isDark}
              onClick={onOpenNewBusiness}
              className="!px-3 sm:!px-3.5 h-9"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Add</span>
              <span className="hidden sm:inline">Add Business</span>
            </SaasButton>
          </div>
        </header>

        <main className="admin-embedded-stage flex-1 min-w-0 w-full px-3 sm:px-6 lg:px-10 xl:px-12 py-4 sm:py-8 pb-14 space-y-5 sm:space-y-6">
          {/* Mobile Search & Quick Sort/Filter Row (visible <640px in directory view) */}
          {!selectedBiz && section === 'directory' && (
            <div className="sm:hidden space-y-2">
              <div className="relative w-full">
                <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${ui.textSecondary}`} />
                <input
                  type="text"
                  aria-label="Search business, slug, or client email"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search business, slug, or email..."
                  className={`w-full h-10 pl-9 pr-3 rounded-2xl border text-[13px] focus:outline-none transition-colors ${ui.input}`}
                />
              </div>
              <div className="flex items-center gap-2">
                <SaasButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  isDark={isDark}
                  onClick={() =>
                    setSortBy((prev) =>
                      prev === 'scans' ? 'name' : prev === 'name' ? 'redirects' : 'scans',
                    )
                  }
                  className="flex-1"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  <span>
                    Sort: {sortBy === 'scans' ? 'Scans' : sortBy === 'name' ? 'Name' : 'Redirects'}
                  </span>
                </SaasButton>
                <SaasButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  isDark={isDark}
                  onClick={() =>
                    setStatusFilter((prev) =>
                      prev === 'all' ? 'active' : prev === 'active' ? 'paused' : 'all',
                    )
                  }
                  className="flex-1"
                >
                  <ListFilter className="w-3.5 h-3.5" />
                  <span className="capitalize">Filter: {statusFilter}</span>
                </SaasButton>
              </div>
            </div>
          )}
          {/* Selected Business Management Workspace */}
          {selectedBiz ? (
            <div className="space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedBizId(null)}
                    className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${ui.textSecondary} hover:${ui.textPrimary}`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                    <span>Back to All Businesses</span>
                  </button>
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`text-xs hidden sm:inline truncate ${ui.textSecondary}`}>
                      Managing <strong className={ui.textPrimary}>{selectedBiz.name}</strong>
                    </span>
                    <SaasButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      isDark={isDark}
                      onClick={() => {
                        window.history.pushState(
                          { internalReviewNav: true },
                          '',
                          `/review/${selectedBiz.slug}?v=${selectedBiz.qrConfig.token}&source=portal`,
                        );
                        window.dispatchEvent(new PopStateEvent('popstate'));
                      }}
                    >
                      <span>Open Live Review Page</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </SaasButton>
                  </div>
                </div>

                <div className="w-full overflow-x-auto pb-1">
                  <div
                    className={`inline-flex items-center gap-1 p-1 rounded-2xl border min-w-max ${
                      isDark ? 'rf-warm-glass-inset-dark' : 'rf-warm-glass-inset-light'
                    }`}
                  >
                    {(
                      [
                        { id: 'access', label: 'Client Access & Features', icon: UserCheck, disabled: false },
                        { id: 'seo_ai', label: 'SEO & Writing Library', icon: Sparkles, disabled: false },
                        { id: 'overview', label: 'Analytics', icon: Activity, disabled: false },
                        { id: 'full_activity', label: 'Full Activity', icon: ListFilter, disabled: false },
                        { id: 'stands', label: 'QR Stands', icon: Layers, disabled: false },
                        { id: 'gbp_reply', label: 'GBP Auto Reply', icon: Bot, disabled: true },
                        { id: 'weekly', label: 'Weekly Reports', icon: FileBarChart2, disabled: false },
                        { id: 'templates', label: 'Templates', icon: LayoutGrid, disabled: false },
                        { id: 'qr', label: 'QR Studio', icon: QrCode, disabled: false },
                        { id: 'questions', label: 'Questions', icon: SlidersHorizontal, disabled: false },
                        { id: 'branding', label: 'Branding', icon: Palette, disabled: false },
                        { id: 'preview', label: 'Preview', icon: Eye, disabled: false },
                      ] as const
                    ).map((t) => {
                      const active = detailTab === t.id && !t.disabled;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          disabled={t.disabled}
                          onClick={() => {
                            if (!t.disabled) setDetailTab(t.id);
                          }}
                          className={`relative px-3.5 py-2 rounded-2xl border border-transparent text-xs font-medium whitespace-nowrap shrink-0 transition-colors inline-flex items-center gap-1.5 rf-glass-tab-btn ${
                            t.disabled
                              ? 'text-[#737887]/60 cursor-not-allowed'
                              : active
                                ? 'text-[#1F1A18] cursor-pointer'
                                : `${ui.textSecondary} hover:${ui.textPrimary} cursor-pointer`
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="admin-detail-tab-glass-pill"
                              transition={{ type: 'spring', stiffness: 420, damping: 32, mass: 0.85 }}
                              className="absolute inset-0 rounded-2xl rf-iridescent-active-pill pointer-events-none"
                            />
                          )}
                          <span className="relative z-10">{t.label}</span>
                          {t.disabled && (
                            <span className="relative z-10 text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-200/60 text-[#737887]">
                              Disabled
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {detailTab === 'access' && (
                <form
                  onSubmit={handleSaveGovernance}
                  noValidate
                  className="liquid-glass rounded-[14px] p-6 sm:p-8 space-y-6"
                >
                  <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b ${ui.border}`}>
                    <div>
                      <h2 className="text-lg font-semibold tracking-tight text-[#171923]">
                        Client Portal Assignment &amp; Feature Governance
                      </h2>
                      <p className="text-xs sm:text-sm text-[#737887] mt-1">
                        Assign {selectedBiz.name} to a client&apos;s Google email and control what they can see or edit in /portal.
                      </p>
                    </div>
                    <SaasButton
                      type="submit"
                      variant="primary"
                      size="md"
                      isDark={isDark}
                      disabled={isSavingGovernance}
                    >
                      {isSavingGovernance && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>Save Permissions</span>
                    </SaasButton>
                  </div>

                  {governanceError && (
                    <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 space-y-2.5">
                      <p>{governanceError}</p>
                      {(governanceError.includes('firestore.rules') ||
                        governanceError.toLowerCase().includes('permission')) && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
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
                            className="px-3 py-1.5 rounded-lg bg-white border border-red-300 hover:bg-red-100 text-red-800 text-xs font-semibold"
                          >
                            2. Open Firebase Console Rules (Paste &amp; Click Publish)
                          </a>
                        </div>
                      )}
                    </div>
                  )}
                  {governanceNotice && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                      {governanceNotice}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                    <div>
                      <label htmlFor="admin-client-email" className={`block text-xs font-medium mb-1.5 ${ui.textPrimary}`}>
                        Assigned Business Client Email
                      </label>
                      <input
                        id="admin-client-email"
                        type="email"
                        value={clientEmailInput}
                        onChange={(e) => setClientEmailInput(e.target.value)}
                        placeholder="owner@business.com"
                        className={`w-full h-10 px-3 rounded-[10px] border text-sm focus:outline-none ${ui.input}`}
                      />
                      <p className={`mt-1.5 text-xs ${ui.textSecondary}`}>
                        When this client signs in with Google or Email/Password, /portal loads only this business.
                      </p>
                      {clientEmailInput.trim() && (
                        <SaasButton
                          type="button"
                          variant="secondary"
                          size="sm"
                          isDark={isDark}
                          className="mt-2"
                          onClick={() =>
                            openClientPasswordModal({
                              businessId: selectedBiz.id,
                              businessName: selectedBiz.name,
                              email: clientEmailInput,
                            })
                          }
                        >
                          <KeyRound className="w-3.5 h-3.5 text-[#8C6E5D]" />
                          <span>Set / Reset Client Password</span>
                        </SaasButton>
                      )}
                    </div>

                    <div>
                      <label htmlFor="admin-client-access-level" className={`block text-xs font-medium mb-1.5 ${ui.textPrimary}`}>
                        Client Portal Access Level
                      </label>
                      <select
                        id="admin-client-access-level"
                        value={accessLevelInput}
                        onChange={(e) =>
                          setAccessLevelInput(e.target.value as ClientAccessLevel)
                        }
                        className={`w-full h-10 px-3 rounded-[10px] border text-sm focus:outline-none ${ui.input}`}
                      >
                        <option value="read_only">
                          Read-Only (View QR, Download PNG/PDF, View Features &amp; Stats)
                        </option>
                        <option value="qr_and_questions">
                          QR + Question Editor (Can customize QR &amp; edit form questions)
                        </option>
                        <option value="full">
                          Full Self-Service (QR, Questions, Branding &amp; Google Link)
                        </option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="admin-qr-stand-limit" className={`block text-xs font-medium mb-1.5 ${ui.textPrimary}`}>
                        Active QR Stand Limit (Default: 4)
                      </label>
                      <input
                        id="admin-qr-stand-limit"
                        type="number"
                        min={1}
                        max={100}
                        value={qrStandLimitInput}
                        onChange={(e) => setQrStandLimitInput(Number(e.target.value) || 4)}
                        className={`w-full h-10 px-3 rounded-[10px] border text-sm font-mono font-semibold focus:outline-none ${ui.input}`}
                      />
                      <p className={`mt-1.5 text-xs ${ui.textSecondary}`}>
                        Strictly enforced by backend API &amp; Firestore Security Rules.
                      </p>
                    </div>
                  </div>

                  <div className={`pt-5 border-t space-y-5 ${ui.border}`}>
                    <div>
                      <label className={`block text-xs font-medium mb-2 ${ui.textPrimary}`}>
                        Plan Permissions (In-Person Payment Activated — Zero Online Checkout)
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setPackageTierInput('standard');
                            setReviewFlowModeInput('ai_drafted_instant');
                            setAllowClientFlowModeSwitchInput(false);
                          }}
                          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                            packageTierInput === 'standard'
                              ? 'border-[#8C6E5D] bg-[#8C6E5D]/[0.06] ring-1 ring-[#8C6E5D]'
                              : `${ui.border} ${isDark ? 'bg-[#28221D]/55 hover:bg-[#332B24]/70' : 'bg-white/55 hover:bg-white/80'} backdrop-blur-md`
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-sm font-semibold ${ui.textPrimary}`}>
                              ₹3,000 Plan · Standard
                            </span>
                            <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${isDark ? 'bg-[#FFF6EE]/[0.07] border-[#FFF6EE]/12 text-[#E2D9D0]' : 'bg-white/65 border-white/80 text-[#5C554E]'}`}>
                              English Only
                            </span>
                          </div>
                          <p className={`mt-1.5 text-xs leading-relaxed ${ui.textSecondary}`}>
                            English AI-drafted reviews only (at least 5+ ready drafts tailored to business name, optional owner, address &amp; English SEO keywords) → Direct post to Google.
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setPackageTierInput('standard_plus');
                            setReviewFlowModeInput('ai_drafted_instant');
                          }}
                          className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                            packageTierInput === 'standard_plus'
                              ? 'border-[#8C6E5D] bg-[#8C6E5D]/[0.06] ring-1 ring-[#8C6E5D]'
                              : `${ui.border} ${isDark ? 'bg-[#28221D]/55 hover:bg-[#332B24]/70' : 'bg-white/55 hover:bg-white/80'} backdrop-blur-md`
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-sm font-semibold ${ui.textPrimary}`}>
                              ₹4,000 Plan · Standard Plus
                            </span>
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#8C6E5D]/10 text-[#8C6E5D]">
                              All 4 Languages
                            </span>
                          </div>
                          <p className={`mt-1.5 text-xs leading-relaxed ${ui.textSecondary}`}>
                            English, Hindi, Marathi &amp; Hinglish AI-drafted reviews + AI Voice-to-Review + Guided Questions → Direct post to Google.
                          </p>
                        </button>
                      </div>
                    </div>

                    <div className={`pt-4 border-t space-y-3 ${ui.border}`}>
                      <label className={`block text-xs font-medium ${ui.textPrimary}`}>
                        Active Customer QR Experience Mode
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <button
                          type="button"
                          onClick={() => setReviewFlowModeInput('ai_drafted_instant')}
                          className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                            reviewFlowModeInput === 'ai_drafted_instant'
                              ? 'border-[#8C6E5D] bg-[#8C6E5D]/[0.06] ring-1 ring-[#8C6E5D]'
                              : `${ui.border} ${isDark ? 'bg-[#28221D]/55 hover:bg-[#332B24]/70' : 'bg-white/55 hover:bg-white/80'} backdrop-blur-md`
                          }`}
                        >
                          <p className={`text-xs font-semibold ${ui.textPrimary}`}>
                            1. Ready AI-Drafted Reviews (5 Options → Google)
                          </p>
                          <p className={`mt-1 text-xs ${ui.textSecondary}`}>
                            {packageTierInput === 'standard'
                              ? 'Customers see 5 English drafts with inline item dropdowns → directly post to Google.'
                              : 'Customers see 5 EN/HI/MR/Hinglish drafts or can switch to Voice Review.'}
                          </p>
                        </button>

                        <button
                          type="button"
                          disabled={packageTierInput === 'standard'}
                          onClick={() => setReviewFlowModeInput('voice_review')}
                          className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            reviewFlowModeInput === 'voice_review'
                              ? 'border-[#8C6E5D] bg-[#8C6E5D]/[0.06] ring-1 ring-[#8C6E5D]'
                              : `${ui.border} ${isDark ? 'bg-[#28221D]/55 hover:bg-[#332B24]/70' : 'bg-white/55 hover:bg-white/80'} backdrop-blur-md`
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className={`text-xs font-semibold ${ui.textPrimary}`}>
                              2. AI Voice-to-Review (Speak → AI Review)
                            </p>
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 shrink-0">
                              ₹4,000 Plan
                            </span>
                          </div>
                          <p className={`mt-1 text-xs ${ui.textSecondary}`}>
                            {packageTierInput === 'standard'
                              ? 'Available on ₹4,000 Standard Plus plan only.'
                              : 'Customers speak naturally in EN/HI/MR/Hinglish and get one emotional, SEO-aware review automatically.'}
                          </p>
                        </button>

                        <button
                          type="button"
                          disabled={packageTierInput === 'standard'}
                          onClick={() => setReviewFlowModeInput('guided_questions')}
                          className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            reviewFlowModeInput === 'guided_questions'
                              ? 'border-[#8C6E5D] bg-[#8C6E5D]/[0.06] ring-1 ring-[#8C6E5D]'
                              : `${ui.border} ${isDark ? 'bg-[#28221D]/55 hover:bg-[#332B24]/70' : 'bg-white/55 hover:bg-white/80'} backdrop-blur-md`
                          }`}
                        >
                          <p className={`text-xs font-semibold ${ui.textPrimary}`}>
                            3. Guided Questions Mode (Questions → AI Draft)
                          </p>
                          <p className={`mt-1 text-xs ${ui.textSecondary}`}>
                            {packageTierInput === 'standard'
                              ? 'Available on ₹4,000 Standard Plus plan only.'
                              : 'Customers answer quick store feedback questions first, then generate a custom review.'}
                          </p>
                        </button>
                      </div>

                      <label
                        className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${ui.subtleSurface} ${
                          packageTierInput === 'standard' ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'
                        }`}
                      >
                        <div>
                          <p className={`text-xs font-semibold ${ui.textPrimary}`}>
                            Allow Business Client to Switch Mode (AI Drafts ↔ Questions)
                          </p>
                          <p className={`text-[11px] mt-0.5 ${ui.textSecondary}`}>
                            {packageTierInput === 'standard'
                              ? 'Disabled on ₹3,000 Standard Plan (locked to English Ready AI Drafts only).'
                              : 'When enabled, the client can switch their QR scan experience between 5+ Ready AI Drafts and Questions mode in their Client Portal.'}
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          disabled={packageTierInput === 'standard'}
                          checked={packageTierInput === 'standard' ? false : allowClientFlowModeSwitchInput}
                          onChange={(e) => setAllowClientFlowModeSwitchInput(e.target.checked)}
                          className="w-4 h-4 rounded border-[#D1D5DB] accent-[#8C6E5D] shrink-0 disabled:cursor-not-allowed"
                        />
                      </label>
                    </div>
                  </div>

                  <div className={`pt-5 border-t ${ui.border}`}>
                    <h3 className={`text-sm font-semibold mb-3 ${ui.textPrimary}`}>
                      Enabled Features for This Business
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        {
                          key: 'formTemplates' as const,
                          title: 'Customer Form Templates',
                          desc: 'Allow switching and previewing feedback form UI templates in the client portal.',
                        },
                        {
                          key: 'customQuestions' as const,
                          title: 'Custom Question Builder',
                          desc: 'Allow tailored question configuration in the client portal.',
                        },
                        {
                          key: 'qrStudio' as const,
                          title: 'QR Studio & Styling',
                          desc: 'Allow customizing QR colors, logo overlay, pause/resume status, and token rotation.',
                        },
                        {
                          key: 'brandingSettings' as const,
                          title: 'Branding, Profile & Google Link',
                          desc: 'Allow editing business details, brand colors, SEO keywords, and Google review URL.',
                        },
                        {
                          key: 'aiReviewDrafts' as const,
                          title: 'AI Review Drafts',
                          desc: 'Allow walk-in guests to generate Short, Detailed, and Professional drafts.',
                        },
                        {
                          key: 'pdfPosterExport' as const,
                          title: 'Printable A4 PDF Posters',
                          desc: 'Show one-click print-ready PDF tabletop poster export.',
                        },
                        {
                          key: 'analyticsView' as const,
                          title: 'Client Analytics View',
                          desc: 'Display live scan, draft, and Google redirect counts in /portal.',
                        },
                        {
                          key: 'inStoreQrStands' as const,
                          title: 'In-Store QR Stand Management',
                          desc: 'Enable multi-stand QR provisioning & per-stand conversion tracking.',
                        },
                        {
                          key: 'gbpAutoReply' as const,
                          title: 'Google Business Profile AI Auto Reply (Disabled)',
                          desc: 'Temporarily disabled across portals while focusing on QR review generation.',
                          disabled: true,
                        },
                        {
                          key: 'weeklyReports' as const,
                          title: 'Weekly Business Reports (Mon–Sun)',
                          desc: 'Enable automated weekly summaries, PDF downloads, and contact dispatch.',
                          disabled: false,
                        },
                      ].map((feat) => {
                        const isDisabled = 'disabled' in feat && Boolean(feat.disabled);
                        return (
                          <label
                            key={feat.key}
                            className={`p-4 rounded-xl border flex items-start justify-between gap-3 transition-colors ${ui.border} ${
                              isDisabled
                                ? `${isDark ? 'bg-[#28221D]/45' : 'bg-[#F6EEE5]/55'} opacity-65 cursor-not-allowed`
                                : `cursor-pointer ${isDark ? 'hover:bg-[#FFF6EE]/[0.05]' : 'hover:bg-white/55'}`
                            }`}
                          >
                            <div>
                              <p className={`text-sm font-medium ${ui.textPrimary}`}>{feat.title}</p>
                              <p className={`text-xs mt-0.5 ${ui.textSecondary}`}>{feat.desc}</p>
                            </div>
                            <input
                              type="checkbox"
                              disabled={isDisabled}
                              checked={isDisabled ? false : Boolean(featuresInput[feat.key])}
                              onChange={(e) => {
                                if (isDisabled) return;
                                setFeaturesInput((prev) => ({
                                  ...prev,
                                  [feat.key]: e.target.checked,
                                }));
                              }}
                              className="w-4 h-4 mt-1 rounded border-[#D1D5DB] accent-[#8C6E5D]"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </form>
              )}

              {detailTab === 'overview' && (
                <OverviewTab
                  business={selectedBiz}
                  events={events}
                  onNavigateTab={(t) => {
                    if (t === 'full_activity') setDetailTab('full_activity');
                    else if (t === 'qr') setDetailTab('qr');
                    else if (t === 'questions') setDetailTab('questions');
                    else if (t === 'branding') setDetailTab('branding');
                    else if (t === 'preview') setDetailTab('preview');
                  }}
                />
              )}
              {detailTab === 'full_activity' && (
                <FullActivityPage
                  title={`${selectedBiz.name} · Full Activity`}
                  subtitle="All AI drafted reviews, generated draft text, Google redirects, and QR scan events"
                  events={events.filter((ev) => ev.businessId === selectedBiz.id)}
                  reviewDrafts={selectedBizDrafts}
                  isDark={false}
                  initialPeriod="all"
                  onBack={() => setDetailTab('overview')}
                  backLabel="Back to Analytics"
                />
              )}
              {detailTab === 'stands' && (
                <QrStandsTab
                  business={selectedBiz}
                  userUid={user.uid}
                  userEmail={user.email || ''}
                  isAdmin
                  events={events}
                  canEdit
                />
              )}
              {detailTab === 'gbp_reply' && (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-900">
                    GBP Auto Reply is Temporarily Disabled
                  </p>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Google Business Profile OAuth sync and AI auto-reply features are paused for now.
                  </p>
                </div>
              )}
              {detailTab === 'weekly' && (
                <WeeklyReportsTab
                  business={selectedBiz}
                  userUid={user.uid}
                  userEmail={user.email || ''}
                  isAdmin
                  showTokenUsage
                  events={events}
                  canEdit
                />
              )}
              {detailTab === 'templates' && (
                <TemplatesTab
                  business={selectedBiz}
                  isAdmin
                  canEdit
                  onOpenPreview={() => setDetailTab('preview')}
                />
              )}
              {detailTab === 'qr' && <QrStudioTab business={selectedBiz} isAdmin />}
              {detailTab === 'questions' && (
                <QuestionBuilderTab
                  business={selectedBiz}
                  isAdmin
                  onOpenPreview={() => setDetailTab('preview')}
                />
              )}
              {detailTab === 'seo_ai' && (
                <BrandingTab
                  business={selectedBiz}
                  isAdmin
                  sectionMode="seo_library"
                  onDeleted={() => setSelectedBizId(null)}
                />
              )}
              {detailTab === 'branding' && (
                <BrandingTab
                  business={selectedBiz}
                  isAdmin
                  allowGoogleLinkEdit
                  onDeleted={() => setSelectedBizId(null)}
                />
              )}
              {detailTab === 'preview' && previewProfile && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setDetailTab('access')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold cursor-pointer transition-all rf-pearl-glass-btn-secondary"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Manage</span>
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

                      <span className={`text-xs font-medium ${ui.textSecondary}`}>
                        Customer Form Preview · {selectedBiz.name}
                      </span>
                    </div>
                  </div>
                  {previewViewport === 'mobile' ? (
                    <div
                      className={`py-4 px-2 rounded-2xl border flex flex-col items-center ${
                        isDark ? 'rf-warm-glass-inset-dark' : 'rf-warm-glass-inset-light'
                      }`}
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
                            onExit={() => setDetailTab('access')}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 overflow-hidden bg-slate-50">
                      <CustomerReviewFlow
                        profile={previewProfile}
                        isPreview
                        onExit={() => setDetailTab('access')}
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : section === 'directory' ? (
            <div className="space-y-6">
              {/* Row 1: Minimal SaaS KPI Strip */}
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
                <SaasKpiCard
                  label="Total Businesses"
                  value={aggregateStats.totalBusinesses}
                  meta={`${aggregateStats.activeQrCount} active QR stand${aggregateStats.activeQrCount === 1 ? '' : 's'}`}
                  isDark={isDark}
                  onClick={() => setSection('clients')}
                />
                <SaasKpiCard
                  label="Platform QR Scans"
                  value={aggregateStats.totalScans}
                  meta={`${platformConversionRate}% scan-to-Google conversion`}
                  isDark={isDark}
                  onClick={() => directoryTableRef.current?.scrollIntoView({ behavior: 'smooth' })}
                />
                <SaasKpiCard
                  label="AI Drafts Generated"
                  value={aggregateStats.totalDrafts}
                  meta={`${globalAiLogs.length} logged API generations`}
                  isDark={isDark}
                  onClick={() => setSection('ai_usage')}
                />
                <SaasKpiCard
                  label="Google Redirects"
                  value={aggregateStats.totalRedirects}
                  meta={
                    pendingStandRequestsCount > 0
                      ? `${pendingStandRequestsCount} stand request${pendingStandRequestsCount === 1 ? '' : 's'} pending`
                      : 'Completed customer handoffs'
                  }
                  statusTone={pendingStandRequestsCount > 0 ? 'warning' : undefined}
                  isDark={isDark}
                  onClick={() =>
                    pendingStandRequestsCount > 0
                      ? setSection('stand_requests')
                      : setSection('activity')
                  }
                />
              </div>

              {/* Row 2: 8-Col Scan Velocity Chart + 4-Col Top Businesses */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* 8-Col Live Interactive Scan Velocity Dual Curve Chart */}
                <SaasCard
                  isDark={isDark}
                  padding="md"
                  className="lg:col-span-8 flex flex-col justify-between"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4 mb-5 min-w-0">
                    <div className="min-w-0">
                      <h2 className={`text-[15px] font-semibold tracking-tight ${ui.textPrimary}`}>
                        Scan Velocity
                      </h2>
                      <p className={`text-xs mt-0.5 leading-relaxed ${ui.textSecondary}`}>
                        Daily QR scans and Google review redirects across locations
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
                      <select
                        aria-label="Filter Scan Velocity by business"
                        value={velocityBizId}
                        onChange={(e) => {
                          setVelocityBizId(e.target.value);
                          setActiveVelocityIdx(null);
                        }}
                        className={`h-8 text-xs font-medium rounded-[10px] px-2.5 border cursor-pointer max-w-full sm:max-w-[150px] flex-1 sm:flex-none min-w-[120px] truncate focus:outline-none ${ui.input}`}
                      >
                        <option value="all">All Locations</option>
                        {businesses.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name}
                          </option>
                        ))}
                      </select>

                      <div
                        className={`inline-flex items-center p-0.5 rounded-2xl border text-xs font-medium shrink-0 ${
                          isDark ? 'rf-warm-glass-inset-dark' : 'rf-warm-glass-inset-light'
                        }`}
                      >
                        {([5, 7, 14] as const).map((daysOpt) => (
                          <button
                            key={daysOpt}
                            type="button"
                            onClick={() => {
                              setVelocityRangeDays(daysOpt);
                              setActiveVelocityIdx(null);
                            }}
                            className={`px-2.5 sm:px-3 py-1 rounded-xl cursor-pointer transition-all ${
                              velocityRangeDays === daysOpt
                                ? 'rf-pearl-glass-btn-primary'
                                : `${ui.textSecondary} hover:${ui.textPrimary}`
                            }`}
                          >
                            {daysOpt}D
                          </button>
                        ))}
                      </div>

                      <SaasButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        isDark={isDark}
                        onClick={() => {
                          setSection('activity');
                          setSelectedBizId(null);
                        }}
                      >
                        <span>See Full Activity</span>
                        <ArrowRight className="w-3 h-3" />
                      </SaasButton>
                    </div>
                  </div>

                  {/* Minimal Legend Toggles + Window Conversion */}
                  <div className={`flex flex-wrap items-center justify-between gap-3 pb-4 mb-4 border-b text-xs ${ui.border}`}>
                    <div className="flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => {
                          if (showScansLine && !showRedirectsLine) {
                            setShowRedirectsLine(true);
                          } else {
                            setShowScansLine((prev) => !prev);
                          }
                        }}
                        className={`inline-flex items-center gap-2 cursor-pointer transition-opacity ${
                          showScansLine ? 'opacity-100' : 'opacity-45'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-[#8C6E5D]" />
                        <span className={ui.textSecondary}>QR Scans</span>
                        <span className={`font-semibold tabular-nums ${ui.textPrimary}`}>
                          {velocitySeries.reduce((s, d) => s + d.scans, 0)}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (showRedirectsLine && !showScansLine) {
                            setShowScansLine(true);
                          } else {
                            setShowRedirectsLine((prev) => !prev);
                          }
                        }}
                        className={`inline-flex items-center gap-2 cursor-pointer transition-opacity ${
                          showRedirectsLine ? 'opacity-100' : 'opacity-45'
                        }`}
                      >
                        <span className="w-2 h-2 rounded-full bg-[#10B981]" />
                        <span className={ui.textSecondary}>Google Redirects</span>
                        <span className={`font-semibold tabular-nums ${ui.textPrimary}`}>
                          {velocitySeries.reduce((s, d) => s + d.redirects, 0)}
                        </span>
                      </button>
                    </div>

                    {(() => {
                      const wScans = velocitySeries.reduce((s, d) => s + d.scans, 0);
                      const wRedirs = velocitySeries.reduce((s, d) => s + d.redirects, 0);
                      const wConv = wScans > 0 ? Math.min(100, Math.round((wRedirs / wScans) * 100)) : 0;
                      return (
                        <span className={`text-xs tabular-nums ${ui.textSecondary}`}>
                          {velocityRangeDays}D Conversion: <strong className={ui.textPrimary}>{wConv}%</strong>
                        </span>
                      );
                    })()}
                  </div>

                  {(() => {
                    const pts = velocitySeries;
                    const W = 600;
                    const H = 204;
                    const padLeft = 36;
                    const padRight = 18;
                    const padTop = 24;
                    const padBottom = 18;
                    const usableW = W - padLeft - padRight;
                    const usableH = H - padTop - padBottom;
                    const safeMax = Math.max(1, maxVelocityVal);

                    const toCoords = (vals: number[]) =>
                      vals.map((v, i) => ({
                        x: padLeft + (pts.length > 1 ? (i / (pts.length - 1)) * usableW : usableW / 2),
                        y: padTop + usableH - (v / safeMax) * usableH,
                        v,
                      }));

                    const buildSmoothPath = (coords: { x: number; y: number }[]) => {
                      if (coords.length === 0) return '';
                      if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
                      let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
                      for (let i = 0; i < coords.length - 1; i += 1) {
                        const p0 = coords[i];
                        const p1 = coords[i + 1];
                        const cx = ((p0.x + p1.x) / 2).toFixed(1);
                        d += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
                      }
                      return d;
                    };

                    const scanCoords = toCoords(pts.map((p) => p.scans));
                    const redirCoords = toCoords(pts.map((p) => p.redirects));
                    const scanPath = buildSmoothPath(scanCoords);
                    const scanAreaPath = `${scanPath} L ${scanCoords[scanCoords.length - 1].x.toFixed(1)} ${(H - padBottom).toFixed(1)} L ${scanCoords[0].x.toFixed(1)} ${(H - padBottom).toFixed(1)} Z`;
                    const redirPath = buildSmoothPath(redirCoords);
                    const redirAreaPath = `${redirPath} L ${redirCoords[redirCoords.length - 1].x.toFixed(1)} ${(H - padBottom).toFixed(1)} L ${redirCoords[0].x.toFixed(1)} ${(H - padBottom).toFixed(1)} Z`;

                    const peakIdx = pts.reduce((best, cur, idx) => {
                      const curScore = showScansLine ? cur.scans : cur.redirects;
                      const bestScore = showScansLine ? pts[best].scans : pts[best].redirects;
                      return curScore > bestScore ? idx : best;
                    }, 0);
                    const inspectedIdx =
                      activeVelocityIdx !== null && activeVelocityIdx >= 0 && activeVelocityIdx < pts.length
                        ? activeVelocityIdx
                        : peakIdx;
                    const inspectedPoint = pts[inspectedIdx];
                    const inspectedX = scanCoords[inspectedIdx]?.x ?? padLeft;
                    const tooltipLeftPct = Math.min(82, Math.max(18, (inspectedX / W) * 100));

                    return (
                      <div className="space-y-3" onMouseLeave={() => setActiveVelocityIdx(null)}>
                        <div className="relative w-full overflow-hidden">
                          {inspectedPoint && (
                            <div
                              style={{ left: `${Math.min(72, Math.max(28, tooltipLeftPct)).toFixed(1)}%` }}
                              className={`pointer-events-none absolute top-0 -translate-x-1/2 z-10 max-w-[96%] rounded-[10px] px-2.5 sm:px-3 py-1.5 shadow-sm border text-[10.5px] sm:text-[11px] transition-all duration-150 ${
                                isDark
                                  ? 'bg-[#26201D]/95 border-[#FFF6EE]/18 text-[#F7F3EE] shadow-lg'
                                  : 'bg-[#171923] border-[#171923] text-[#FFFFFF]'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5">
                                <span className="font-medium opacity-80 whitespace-nowrap">
                                  {inspectedPoint.fullDate}
                                </span>
                                {showScansLine && (
                                  <span className="inline-flex items-center gap-1 tabular-nums font-semibold whitespace-nowrap">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#818CF8]" />
                                    {inspectedPoint.scans} scans
                                  </span>
                                )}
                                {showRedirectsLine && (
                                  <span className="inline-flex items-center gap-1 tabular-nums font-semibold whitespace-nowrap">
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />
                                    {inspectedPoint.redirects} redirects
                                  </span>
                                )}
                                <span className="tabular-nums opacity-75 whitespace-nowrap">
                                  {inspectedPoint.conversionPct}%
                                </span>
                              </div>
                            </div>
                          )}

                          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-44 sm:h-52 select-none">
                            <defs>
                              <linearGradient id="rfAdminScanFill" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#8C6E5D" stopOpacity={isDark ? '0.24' : '0.10'} />
                                <stop offset="100%" stopColor="#8C6E5D" stopOpacity="0" />
                              </linearGradient>
                              <linearGradient id="rfAdminRedirFill" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#10B981" stopOpacity={isDark ? '0.18' : '0.08'} />
                                <stop offset="100%" stopColor="#10B981" stopOpacity="0" />
                              </linearGradient>
                            </defs>

                            {[0, 0.5, 1].map((frac) => {
                              const gy = padTop + usableH * (1 - frac);
                              const tickVal = Math.round(safeMax * frac);
                              return (
                                <g key={frac}>
                                  <line
                                    x1={padLeft}
                                    y1={gy}
                                    x2={W - padRight}
                                    y2={gy}
                                    stroke={isDark ? '#232735' : '#E9EBF0'}
                                    strokeDasharray={frac === 0 ? undefined : '4 4'}
                                    strokeWidth="1"
                                  />
                                  <text
                                    x={padLeft - 8}
                                    y={gy + 3}
                                    textAnchor="end"
                                    fontSize="10"
                                    fill={isDark ? '#8B92A5' : '#737887'}
                                  >
                                    {tickVal}
                                  </text>
                                </g>
                              );
                            })}

                            <line
                              x1={inspectedX}
                              y1={padTop}
                              x2={inspectedX}
                              y2={H - padBottom}
                              stroke={isDark ? '#32384D' : '#D8DCE5'}
                              strokeDasharray="3 3"
                              strokeWidth="1"
                            />

                            {showScansLine && (
                              <>
                                <path d={scanAreaPath} fill="url(#rfAdminScanFill)" />
                                <path
                                  d={scanPath}
                                  fill="none"
                                  stroke="#8C6E5D"
                                  strokeWidth="2.25"
                                  strokeLinecap="round"
                                />
                              </>
                            )}

                            {showRedirectsLine && (
                              <>
                                <path d={redirAreaPath} fill="url(#rfAdminRedirFill)" />
                                <path
                                  d={redirPath}
                                  fill="none"
                                  stroke="#10B981"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                />
                              </>
                            )}

                            {showScansLine &&
                              scanCoords.map((c, idx) => {
                                const isActive = idx === inspectedIdx;
                                return (
                                  <circle
                                    key={`s-${pts[idx].key}`}
                                    cx={c.x}
                                    cy={c.y}
                                    r={isActive ? 4.5 : 2.75}
                                    fill={isActive ? '#FFFFFF' : '#8C6E5D'}
                                    stroke="#8C6E5D"
                                    strokeWidth={isActive ? 2.5 : 0}
                                  />
                                );
                              })}

                            {showRedirectsLine &&
                              redirCoords.map((c, idx) => {
                                const isActive = idx === inspectedIdx;
                                return (
                                  <circle
                                    key={`r-${pts[idx].key}`}
                                    cx={c.x}
                                    cy={c.y}
                                    r={isActive ? 4.5 : 2.75}
                                    fill={isActive ? '#FFFFFF' : '#10B981'}
                                    stroke="#10B981"
                                    strokeWidth={isActive ? 2.5 : 0}
                                  />
                                );
                              })}

                            {pts.map((pt, idx) => {
                              const colW = pts.length > 1 ? usableW / (pts.length - 1) : usableW;
                              const cx = scanCoords[idx]?.x ?? padLeft;
                              return (
                                <rect
                                  key={`hit-${pt.key}`}
                                  x={Math.max(padLeft - 10, cx - colW / 2)}
                                  y={padTop - 8}
                                  width={colW}
                                  height={usableH + 16}
                                  fill="transparent"
                                  className="cursor-crosshair"
                                  onMouseEnter={() => setActiveVelocityIdx(idx)}
                                  onClick={() => setActiveVelocityIdx(idx)}
                                />
                              );
                            })}
                          </svg>
                        </div>

                        <div className="flex items-center justify-between pl-7 pr-2 gap-1 overflow-x-auto">
                          {pts.map((d, idx) => {
                            const isActive = idx === inspectedIdx;
                            return (
                              <button
                                key={d.key}
                                type="button"
                                onMouseEnter={() => setActiveVelocityIdx(idx)}
                                onClick={() => setActiveVelocityIdx(idx)}
                                className={`text-center px-2 py-1 rounded-md text-[11px] transition-colors cursor-pointer shrink-0 ${
                                  isActive
                                    ? isDark
                                      ? 'text-[#F7F3EE] font-semibold bg-[#FFF6EE]/10'
                                      : 'text-[#8C6E5D] font-semibold bg-[#8C6E5D]/[0.08]'
                                    : `${ui.textSecondary} hover:${ui.textPrimary}`
                                }`}
                              >
                                {d.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </SaasCard>

                {/* 4-Col Top Businesses List */}
                <div
                  className={`lg:col-span-4 rounded-[14px] p-5 sm:p-6 flex flex-col ${ui.card}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className={`text-[15px] font-semibold tracking-tight ${ui.textPrimary}`}>
                        Top Businesses
                      </h2>
                      <p className={`text-xs mt-0.5 ${ui.textSecondary}`}>
                        Ranked by total QR scans
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDirectoryView('table');
                        directoryTableRef.current?.scrollIntoView({ behavior: 'smooth' });
                      }}
                      className={`text-xs font-medium cursor-pointer ${
                        isDark ? 'text-[#F0D4C2] hover:text-white' : 'text-[#8C6E5D] hover:underline'
                      }`}
                    >
                      View all
                    </button>
                  </div>

                  {topBusinesses.length === 0 ? (
                    <div className={`py-10 text-center text-xs ${ui.textSecondary}`}>
                      No businesses yet
                    </div>
                  ) : (
                    <div className={`divide-y ${ui.divide}`}>
                      {topBusinesses.map((biz, idx) => {
                        const st = statsMap[biz.id];
                        return (
                          <button
                            key={biz.id}
                            type="button"
                            onClick={() => {
                              setSelectedBizId(biz.id);
                              setDetailTab('access');
                            }}
                            className={`w-full flex items-center justify-between gap-3 py-2.5 px-2 -mx-2 rounded-lg transition-colors text-left cursor-pointer ${ui.tableRowHover}`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className={`w-4 text-xs font-medium tabular-nums shrink-0 ${ui.textSecondary}`}>
                                {idx + 1}
                              </span>
                              <BusinessLogo
                                src={biz.logoDataUrl}
                                name={biz.name}
                                primaryColor={biz.branding.primaryColor}
                                sizeClass="w-8 h-8 rounded-lg"
                              />
                              <div className="min-w-0">
                                <p className={`text-[13px] font-medium truncate ${ui.textPrimary}`}>
                                  {biz.name}
                                </p>
                                <p className={`text-xs truncate ${ui.textSecondary}`}>
                                  {biz.category}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className={`text-[13px] font-semibold tabular-nums ${ui.textPrimary}`}>
                                {st?.scans ?? 0}
                              </p>
                              <p className={`text-[11px] tabular-nums ${ui.textSecondary}`}>
                                {st?.redirects ?? 0} Google
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {topBusinesses.length > 0 && (
                    <div className={`mt-auto pt-4 border-t flex items-center justify-between text-xs ${ui.border} ${ui.textSecondary}`}>
                      <span>Active locations</span>
                      <span className="tabular-nums">
                        {topBusinesses.length} of {businesses.length}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Row 3: 8-Col Businesses Directory + 4-Col Draft Tone Mix */}
              <div ref={directoryTableRef} className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                {/* 8-Col Businesses Directory */}
                <SaasCard isDark={isDark} padding="none" className="xl:col-span-8 overflow-hidden">
                  <div className={`px-6 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${ui.border}`}>
                    <div>
                      <h2 className={`text-[15px] font-semibold tracking-tight ${ui.textPrimary}`}>
                        Businesses Directory
                      </h2>
                      <p className={`text-xs mt-0.5 ${ui.textSecondary}`}>
                        {filteredBusinesses.length} of {businesses.length} locations
                      </p>
                    </div>

                    <div
                      className={`inline-flex items-center p-0.5 rounded-2xl border text-xs font-medium ${
                        isDark ? 'rf-warm-glass-inset-dark' : 'rf-warm-glass-inset-light'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setDirectoryView('table')}
                        className={`px-3 py-1 rounded-xl cursor-pointer transition-all ${
                          directoryView === 'table'
                            ? 'rf-pearl-glass-btn-primary'
                            : `${ui.textSecondary} hover:${ui.textPrimary}`
                        }`}
                      >
                        Table
                      </button>
                      <button
                        type="button"
                        onClick={() => setDirectoryView('board')}
                        className={`px-3 py-1 rounded-xl cursor-pointer transition-all ${
                          directoryView === 'board'
                            ? 'rf-pearl-glass-btn-primary'
                            : `${ui.textSecondary} hover:${ui.textPrimary}`
                        }`}
                      >
                        Board
                      </button>
                    </div>
                  </div>

                  {filteredBusinesses.length === 0 ? (
                    <div className="p-10 text-center space-y-3">
                      <p className={`text-sm font-medium ${ui.textPrimary}`}>
                        {businesses.length === 0
                          ? 'No businesses registered yet'
                          : 'No businesses match your search filter'}
                      </p>
                      {businesses.length === 0 && (
                        <SaasButton
                          type="button"
                          variant="primary"
                          size="md"
                          isDark={isDark}
                          onClick={onOpenNewBusiness}
                        >
                          Create First Business
                        </SaasButton>
                      )}
                    </div>
                  ) : directoryView === 'board' ? (
                    <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                      {boardColumns.map((col) => (
                        <div key={col.id} className="space-y-2.5">
                          <div className="flex items-center justify-between px-1">
                            <h3 className={`text-xs font-medium ${ui.textSecondary}`}>
                              {col.title}
                            </h3>
                            <span className={`text-xs tabular-nums ${ui.textSecondary}`}>
                              {col.items.length}
                            </span>
                          </div>
                          {col.items.length === 0 ? (
                            <div className={`rounded-xl border border-dashed p-4 text-center text-xs ${ui.border} ${ui.textSecondary}`}>
                              No businesses in this tier
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {col.items.map((biz) => {
                                const st = statsMap[biz.id];
                                return (
                                  <button
                                    key={biz.id}
                                    type="button"
                                    onClick={() => {
                                      setSelectedBizId(biz.id);
                                      setDetailTab('access');
                                    }}
                                    className={`w-full text-left rounded-xl p-3.5 transition-colors cursor-pointer ${ui.subtleSurface} hover:border-[#8C6E5D]/40`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        <BusinessLogo
                                          src={biz.logoDataUrl}
                                          name={biz.name}
                                          primaryColor={biz.branding.primaryColor}
                                          sizeClass="w-8 h-8 rounded-lg"
                                        />
                                        <div className="min-w-0">
                                          <p className={`text-[13px] font-medium truncate ${ui.textPrimary}`}>
                                            {biz.name}
                                          </p>
                                          <p className={`text-xs truncate ${ui.textSecondary}`}>
                                            {biz.clientEmail || 'Unassigned'}
                                          </p>
                                        </div>
                                      </div>
                                      <span className={`text-xs font-medium tabular-nums shrink-0 ${ui.textSecondary}`}>
                                        {st?.scans ?? 0} scans
                                      </span>
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className={`border-b text-[11px] font-medium uppercase tracking-wider ${ui.tableHeader}`}>
                            <th className="py-3 pl-6 pr-3 whitespace-nowrap">Business</th>
                            <th className="py-3 px-3 whitespace-nowrap">Client Access</th>
                            <th className="py-3 px-3 whitespace-nowrap">Status</th>
                            <th className="py-3 px-3 text-right whitespace-nowrap">Scans / Posts</th>
                            <th className="py-3 pl-3 pr-6 text-right whitespace-nowrap">Actions</th>
                          </tr>
                        </thead>
                        <tbody className={`divide-y text-xs ${ui.divide}`}>
                          {filteredBusinesses.map((biz) => {
                            const st = statsMap[biz.id];
                            return (
                              <tr key={biz.id} className={`transition-colors ${ui.tableRowHover}`}>
                                <td className="py-3.5 pl-6 pr-3 max-w-[210px]">
                                  <div className="flex items-center gap-3 min-w-0">
                                    <BusinessLogo
                                      src={biz.logoDataUrl}
                                      name={biz.name}
                                      primaryColor={biz.branding.primaryColor}
                                      sizeClass="w-8 h-8 rounded-lg shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <p className={`text-[13px] font-medium truncate ${ui.textPrimary}`}>
                                        {biz.name}
                                      </p>
                                      <p className={`text-xs truncate ${ui.textSecondary}`}>
                                        {biz.category} · <span className="font-mono">/review/{biz.slug}</span>
                                      </p>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-3.5 px-3 max-w-[180px]">
                                  <p
                                    title={biz.clientEmail || 'Unassigned'}
                                    className={`font-mono text-xs truncate ${ui.textPrimary}`}
                                  >
                                    {biz.clientEmail || 'Unassigned'}
                                  </p>
                                  <p className={`text-[11px] truncate mt-0.5 ${ui.textSecondary}`}>
                                    {biz.clientAccessLevel === 'read_only'
                                      ? 'Read-Only'
                                      : biz.clientAccessLevel === 'qr_and_questions'
                                        ? 'QR & Questions'
                                        : 'Full Self-Service'}
                                  </p>
                                </td>
                                <td className="py-3.5 px-3 whitespace-nowrap">
                                  <SaasStatusDot
                                    tone={biz.qrConfig.isActive ? 'active' : 'paused'}
                                    label={biz.qrConfig.isActive ? 'Active' : 'Paused'}
                                    isDark={isDark}
                                  />
                                </td>
                                <td className={`py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap ${ui.textPrimary}`}>
                                  {st?.scans ?? 0} <span className={ui.textSecondary}>/</span> {st?.redirects ?? 0}
                                </td>
                                <td className="py-3.5 pl-3 pr-6 text-right whitespace-nowrap">
                                  <SaasButton
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    isDark={isDark}
                                    onClick={() => {
                                      setSelectedBizId(biz.id);
                                      setDetailTab('access');
                                    }}
                                  >
                                    Manage
                                  </SaasButton>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </SaasCard>

                {/* 4-Col Draft Tone Mix Donut */}
                <SaasCard isDark={isDark} padding="md" className="xl:col-span-4 space-y-6">
                  <div>
                    <h2 className={`text-[15px] font-semibold tracking-tight ${ui.textPrimary}`}>
                      Draft Tone Mix
                    </h2>
                    <p className={`text-xs mt-0.5 ${ui.textSecondary}`}>
                      Distribution of AI output styles
                    </p>
                  </div>

                  <div className="flex items-center justify-center py-2">
                    <div className="relative w-40 h-40 flex items-center justify-center">
                      <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
                        <circle
                          cx="60"
                          cy="60"
                          r="45"
                          fill="none"
                          stroke={isDark ? '#232735' : '#E9EBF0'}
                          strokeWidth="11"
                        />
                        {(() => {
                          const C = 2 * Math.PI * 45;
                          let offset = 0;
                          const safeTotal = Math.max(1, toneMixStats.total);
                          return toneMixStats.items.map((item) => {
                            const frac = item.count / safeTotal;
                            const len = frac * C;
                            const dashArray = `${Math.max(0, len - 2)} ${C}`;
                            const dashOffset = -offset;
                            offset += len;
                            return (
                              <circle
                                key={item.key}
                                cx="60"
                                cy="60"
                                r="45"
                                fill="none"
                                stroke={item.color}
                                strokeWidth="11"
                                strokeDasharray={dashArray}
                                strokeDashoffset={dashOffset}
                                strokeLinecap="round"
                              />
                            );
                          });
                        })()}
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                        <span className={`text-2xl font-semibold tabular-nums tracking-tight ${ui.textPrimary}`}>
                          {aggregateStats.totalDrafts}
                        </span>
                        <span className={`text-[11px] ${ui.textSecondary}`}>
                          Drafts
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className={`pt-4 border-t space-y-2.5 ${ui.border}`}>
                    {toneMixStats.items.map((item) => (
                      <div key={item.key} className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-2 font-medium">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className={ui.textSecondary}>{item.label}</span>
                        </span>
                        <span className={`font-medium tabular-nums ${ui.textPrimary}`}>
                          {item.count} <span className={ui.textSecondary}>({item.pct}%)</span>
                        </span>
                      </div>
                    ))}
                  </div>
                </SaasCard>
              </div>
            </div>
          ) : section === 'stand_requests' ? (
            <div className="space-y-6">
              <SaasCard isDark={isDark} padding="md" className="space-y-4">
                <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b ${ui.border}`}>
                  <div>
                    <h2 className={`text-base font-semibold tracking-tight ${ui.textPrimary}`}>
                      Additional QR Stand Approval Queue
                    </h2>
                    <p className={`text-xs mt-1 ${ui.textSecondary}`}>
                      Approving a request atomically raises the business&apos;s maximum active QR stand limit in Firestore &amp; backend checks.
                    </p>
                  </div>
                  <SaasStatusDot
                    tone={pendingStandRequestsCount > 0 ? 'warning' : 'neutral'}
                    label={`${pendingStandRequestsCount} Pending`}
                    isDark={isDark}
                  />
                </div>

                {requestBanner && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                    {requestBanner}
                  </div>
                )}

                {standRequests.length === 0 ? (
                  <p className={`text-sm py-8 text-center ${ui.textSecondary}`}>
                    No QR stand expansion requests have been submitted yet.
                  </p>
                ) : (
                  <div className={`divide-y ${ui.divide}`}>
                    {standRequests.map((req) => (
                      <div
                        key={req.id}
                        className="py-4 first:pt-1 last:pb-1 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className={`font-semibold text-sm ${ui.textPrimary}`}>
                              {req.businessName}
                            </span>
                            <span className={`text-xs font-mono ${ui.textSecondary}`}>
                              +{req.requestedAdditionalStands} stands (max {req.currentLimit})
                            </span>
                            <SaasStatusDot
                              tone={
                                req.status === 'approved'
                                  ? 'active'
                                  : req.status === 'rejected'
                                    ? 'warning'
                                    : 'paused'
                              }
                              label={
                                req.status === 'approved'
                                  ? 'Approved'
                                  : req.status === 'rejected'
                                    ? 'Rejected'
                                    : 'Pending'
                              }
                              isDark={isDark}
                            />
                          </div>
                          <p className={`text-xs ${ui.textSecondary}`}>{req.reason}</p>
                          <p className={`text-[11px] font-mono ${ui.textSecondary}`}>
                            Client: {req.clientEmail || 'Unassigned'} · Submitted{' '}
                            {formatTime(req.createdAt)}
                          </p>
                        </div>

                        {req.status === 'pending' ? (
                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <input
                              type="text"
                              value={requestNoteMap[req.id] || ''}
                              onChange={(e) =>
                                setRequestNoteMap((prev) => ({ ...prev, [req.id]: e.target.value }))
                              }
                              placeholder="Optional admin note..."
                              className={`h-8 px-3 rounded-[10px] border text-xs w-48 focus:outline-none ${ui.input}`}
                            />
                            <SaasButton
                              type="button"
                              variant="primary"
                              size="sm"
                              isDark={isDark}
                              disabled={processingReqId === req.id}
                              onClick={() => handleReviewStandRequest(req, 'approved')}
                            >
                              Approve (+{req.requestedAdditionalStands})
                            </SaasButton>
                            <SaasButton
                              type="button"
                              variant="danger"
                              size="sm"
                              isDark={isDark}
                              disabled={processingReqId === req.id}
                              onClick={() => handleReviewStandRequest(req, 'rejected')}
                            >
                              Reject
                            </SaasButton>
                          </div>
                        ) : (
                          <div className={`text-xs text-right shrink-0 ${ui.textSecondary}`}>
                            Reviewed by <span className="font-mono">{req.reviewedByEmail || 'Admin'}</span>
                            {req.adminNote && <p className="text-[11px]">Note: {req.adminNote}</p>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </SaasCard>
            </div>
          ) : section === 'ai_usage' ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <SaasKpiCard
                  label="Total AI Requests"
                  value={aiGlobalSummary.totalRequests}
                  meta={`${aiGlobalSummary.successCount} succeeded · ${aiGlobalSummary.failedCount} failed`}
                  isDark={isDark}
                />
                <SaasKpiCard
                  label="Total Tokens Processed"
                  value={aiGlobalSummary.totalTokens.toLocaleString()}
                  meta="Drafts + GBP auto replies"
                  isDark={isDark}
                />
                <SaasKpiCard
                  label="Estimated Platform AI Cost"
                  value={`$${aiGlobalSummary.totalCostUsd.toFixed(4)}`}
                  meta="Recorded per Gemini generation"
                  statusTone="accent"
                  isDark={isDark}
                />
                <SaasKpiCard
                  label="Active AI Models"
                  value={aiGlobalSummary.models.length}
                  meta="Tracked providers & model IDs"
                  isDark={isDark}
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <SaasCard isDark={isDark} padding="none" className="overflow-hidden">
                  <div className={`px-6 py-4 border-b ${ui.border}`}>
                    <h3 className={`text-[15px] font-semibold tracking-tight ${ui.textPrimary}`}>
                      Model Breakdown (Provider &amp; Model ID)
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className={`border-b font-medium ${ui.tableHeader}`}>
                          <th className="py-2.5 px-4">Provider / Model</th>
                          <th className="py-2.5 px-4 text-right">Requests</th>
                          <th className="py-2.5 px-4 text-right">Tokens</th>
                          <th className="py-2.5 px-4 text-right">Est. Cost</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${ui.divide}`}>
                        {aiGlobalSummary.models.length === 0 ? (
                          <tr>
                            <td colSpan={4} className={`py-6 text-center ${ui.textSecondary}`}>
                              No AI generation telemetry recorded yet.
                            </td>
                          </tr>
                        ) : (
                          aiGlobalSummary.models.map((m) => (
                            <tr key={`${m.provider}-${m.modelName}`} className={ui.tableRowHover}>
                              <td className="py-2.5 px-4">
                                <span className={`font-semibold uppercase mr-1.5 ${ui.textSecondary}`}>
                                  {m.provider}
                                </span>
                                <span className={`font-mono ${ui.textPrimary}`}>{m.modelName}</span>
                              </td>
                              <td className={`py-2.5 px-4 text-right font-mono tabular-nums ${ui.textPrimary}`}>
                                {m.success}/{m.count}
                              </td>
                              <td className={`py-2.5 px-4 text-right font-mono tabular-nums ${ui.textPrimary}`}>
                                {m.tokens.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#8C6E5D] tabular-nums">
                                ${m.costUsd.toFixed(5)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </SaasCard>

                <SaasCard isDark={isDark} padding="none" className="overflow-hidden">
                  <div className={`px-6 py-4 border-b ${ui.border}`}>
                    <h3 className={`text-[15px] font-semibold tracking-tight ${ui.textPrimary}`}>
                      Usage by Business Account
                    </h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className={`border-b font-medium ${ui.tableHeader}`}>
                          <th className="py-2.5 px-4">Business</th>
                          <th className="py-2.5 px-4 text-right">AI Calls</th>
                          <th className="py-2.5 px-4 text-right">Tokens</th>
                          <th className="py-2.5 px-4 text-right">Est. Cost</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${ui.divide}`}>
                        {aiGlobalSummary.businesses.length === 0 ? (
                          <tr>
                            <td colSpan={4} className={`py-6 text-center ${ui.textSecondary}`}>
                              No per-business AI usage logged yet.
                            </td>
                          </tr>
                        ) : (
                          aiGlobalSummary.businesses.map((b) => (
                            <tr key={b.businessId} className={ui.tableRowHover}>
                              <td className={`py-2.5 px-4 font-medium ${ui.textPrimary}`}>
                                {b.businessName}
                              </td>
                              <td className={`py-2.5 px-4 text-right font-mono tabular-nums ${ui.textPrimary}`}>
                                {b.count}
                              </td>
                              <td className={`py-2.5 px-4 text-right font-mono tabular-nums ${ui.textPrimary}`}>
                                {b.tokens.toLocaleString()}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono font-semibold text-[#8C6E5D] tabular-nums">
                                ${b.costUsd.toFixed(5)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </SaasCard>
              </div>
            </div>
          ) : section === 'ai_eval' ? (
            <AiEvaluationDashboard
              evaluations={globalEvaluations}
              consentedExamples={globalConsentedExamples}
              businesses={businesses}
              adminUid={user.uid}
            />
          ) : section === 'weekly_reports' ? (
            <div className="space-y-6">
              <SaasCard isDark={isDark} padding="md" className="space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className={`text-base font-semibold tracking-tight ${ui.textPrimary}`}>
                        Weekly Business Reports (Monday–Sunday)
                      </h2>
                      {isMondayToday() && (
                        <SaasStatusDot tone="primary" label="Monday Weekly Cycle Ready" isDark={isDark} />
                      )}
                    </div>
                    <p className={`text-xs mt-1 ${ui.textSecondary}`}>
                      Generate and download automated Monday–Sunday executive PDF reports across all client businesses.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <SaasButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      isDark={isDark}
                      disabled={isBatchGeneratingReports || businesses.length === 0}
                      onClick={() => handleBatchGenerateWeeklyReports('current')}
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#8C6E5D]" />
                      <span>Compile Current Week</span>
                    </SaasButton>
                    <SaasButton
                      type="button"
                      variant="primary"
                      size="sm"
                      isDark={isDark}
                      disabled={isBatchGeneratingReports || businesses.length === 0}
                      onClick={() => handleBatchGenerateWeeklyReports('previous')}
                    >
                      {isBatchGeneratingReports ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <FileBarChart2 className="w-3.5 h-3.5" />
                      )}
                      <span>Run Monday Mon–Sun Batch</span>
                    </SaasButton>
                  </div>
                </div>

                {batchReportNotice && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
                    {batchReportNotice}
                  </div>
                )}
              </SaasCard>

              <SaasCard isDark={isDark} padding="none" className="overflow-hidden">
                <div className={`px-6 py-4 border-b flex items-center justify-between ${ui.border}`}>
                  <h3 className={`text-[15px] font-semibold tracking-tight ${ui.textPrimary}`}>
                    Stored Business Weekly Snapshots ({globalReports.length})
                  </h3>
                </div>
                {globalReports.length === 0 ? (
                  <p className={`p-8 text-center text-sm ${ui.textSecondary}`}>
                    No weekly reports generated yet. Use the batch actions above or open a business to generate its weekly snapshot.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className={`border-b font-medium ${ui.tableHeader}`}>
                          <th className="py-3 px-6">Business</th>
                          <th className="py-3 px-4">Week Window</th>
                          <th className="py-3 px-4 text-right">Scans / Google</th>
                          <th className="py-3 px-4 text-right">GBP AI Replies</th>
                          <th className="py-3 px-4 text-right">Tokens / Cost</th>
                          <th className="py-3 px-6 text-right">Export</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y ${ui.divide}`}>
                        {globalReports.map((rep) => (
                          <tr key={rep.id} className={ui.tableRowHover}>
                            <td className={`py-3 px-6 font-medium whitespace-nowrap ${ui.textPrimary}`}>
                              {rep.businessName}
                            </td>
                            <td className={`py-3 px-4 font-mono whitespace-nowrap ${ui.textSecondary}`}>
                              {rep.weekStart} – {rep.weekEnd}
                            </td>
                            <td className={`py-3 px-4 text-right font-mono tabular-nums ${ui.textPrimary}`}>
                              {rep.reviewGenMetrics.totalScans} / {rep.reviewGenMetrics.googleRedirects}
                            </td>
                            <td className={`py-3 px-4 text-right font-mono tabular-nums ${ui.textPrimary}`}>
                              {rep.autoReplyMetrics.aiRepliesGenerated} ({rep.autoReplyMetrics.autoPublished} auto)
                            </td>
                            <td className={`py-3 px-4 text-right font-mono tabular-nums ${ui.textPrimary}`}>
                              {rep.aiUsageMetrics.totalTokens.toLocaleString()} · $
                              {rep.aiUsageMetrics.estimatedCostUsd.toFixed(4)}
                            </td>
                            <td className="py-3 px-6 text-right">
                              <SaasButton
                                type="button"
                                variant="secondary"
                                size="sm"
                                isDark={isDark}
                                onClick={() => downloadWeeklyReportPdf(rep)}
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>PDF</span>
                              </SaasButton>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </SaasCard>
            </div>
          ) : section === 'clients' ? (
            <div className="space-y-6">
              <form
                onSubmit={handleSaveClientAccess}
                className={`rounded-[14px] p-6 sm:p-7 space-y-5 ${ui.card}`}
              >
                <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b ${ui.border}`}>
                  <div>
                    <h2 className={`text-base font-semibold tracking-tight ${ui.textPrimary}`}>
                      Assign Customer Gmail for Client Portal
                    </h2>
                    <p className={`text-xs mt-1 ${ui.textSecondary}`}>
                      Add a customer&apos;s Gmail address to any business so signing in with that account shows both the Landing Page and their scoped Client Portal.
                    </p>
                  </div>
                  <SaasButton
                    type="submit"
                    variant="primary"
                    size="md"
                    isDark={isDark}
                    disabled={isSavingAssign || businesses.length === 0}
                  >
                    {isSavingAssign ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <UserPlus className="w-4 h-4" />
                    )}
                    <span>Save Client Gmail Access</span>
                  </SaasButton>
                </div>

                {assignError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {assignError}
                  </div>
                )}
                {assignNotice && (
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
                    <Check className="w-4 h-4 shrink-0" />
                    <span>{assignNotice}</span>
                  </div>
                )}

                {businesses.length === 0 ? (
                  <div className="py-6 text-center space-y-3">
                    <p className={`text-sm ${ui.textSecondary}`}>
                      Add a business first before assigning a customer Gmail address.
                    </p>
                    <SaasButton
                      type="button"
                      variant="primary"
                      size="sm"
                      isDark={isDark}
                      onClick={onOpenNewBusiness}
                    >
                      Add First Business
                    </SaasButton>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="assign-business-select" className={`block text-xs font-medium mb-1.5 ${ui.textPrimary}`}>
                        Select Business
                      </label>
                      <select
                        id="assign-business-select"
                        value={assignBizId}
                        onChange={(e) => handleSelectAssignBusiness(e.target.value)}
                        className={`w-full h-10 px-3 rounded-[10px] border text-sm focus:outline-none ${ui.input}`}
                      >
                        {businesses.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.name} (/review/{b.slug})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="assign-customer-email" className={`block text-xs font-medium mb-1.5 ${ui.textPrimary}`}>
                        Customer Gmail ID
                      </label>
                      <input
                        id="assign-customer-email"
                        type="email"
                        required
                        value={assignEmail}
                        onChange={(e) => setAssignEmail(e.target.value)}
                        placeholder="customer@gmail.com"
                        className={`w-full h-10 px-3 rounded-[10px] border text-sm focus:outline-none ${ui.input}`}
                      />
                    </div>

                    <div>
                      <label htmlFor="assign-access-tier" className={`block text-xs font-medium mb-1.5 ${ui.textPrimary}`}>
                        Portal Access Tier
                      </label>
                      <select
                        id="assign-access-tier"
                        value={assignTier}
                        onChange={(e) => setAssignTier(e.target.value as ClientAccessLevel)}
                        className={`w-full h-10 px-3 rounded-[10px] border text-sm focus:outline-none ${ui.input}`}
                      >
                        <option value="full">Full Self-Service</option>
                        <option value="qr_and_questions">QR + Question Editor</option>
                        <option value="read_only">Read-Only (QR &amp; Stats)</option>
                      </select>
                    </div>
                  </div>
                )}
              </form>

              <SaasCard isDark={isDark} padding="none" className="overflow-hidden">
                <div className={`p-5 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${ui.border}`}>
                  <div>
                    <h3 className={`text-[15px] font-semibold tracking-tight ${ui.textPrimary}`}>
                      Customer Gmail Access Directory
                    </h3>
                    <p className={`text-xs mt-0.5 tabular-nums ${ui.textSecondary}`}>
                      {businesses.filter((b) => Boolean(b.clientEmail)).length} of {businesses.length} businesses linked to a customer Gmail
                    </p>
                  </div>
                  <div className="relative w-full sm:w-72">
                    <Search className={`w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 ${ui.textSecondary}`} />
                    <input
                      type="text"
                      aria-label="Filter customer directory by business or Gmail"
                      value={clientSearchQuery}
                      onChange={(e) => setClientSearchQuery(e.target.value)}
                      placeholder="Filter by business or Gmail..."
                      className={`w-full h-9 pl-9 pr-3 rounded-[10px] border text-xs focus:outline-none ${ui.input}`}
                    />
                  </div>
                </div>

                {filteredClientBusinesses.length === 0 ? (
                  <div className={`p-8 text-center text-sm ${ui.textSecondary}`}>
                    No matching businesses found.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className={`border-b text-xs font-medium ${ui.tableHeader}`}>
                          <th className="py-3 px-6">Business</th>
                          <th className="py-3 px-4">Customer Gmail</th>
                          <th className="py-3 px-4">Portal Tier</th>
                          <th className="py-3 px-4">QR Status</th>
                          <th className="py-3 px-6 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className={`divide-y text-xs ${ui.divide}`}>
                        {filteredClientBusinesses.map((biz) => (
                          <tr key={biz.id} className={ui.tableRowHover}>
                            <td className="py-3.5 px-6">
                              <div className="flex items-center gap-3">
                                <BusinessLogo
                                  src={biz.logoDataUrl}
                                  name={biz.name}
                                  primaryColor={biz.branding.primaryColor}
                                  sizeClass="w-8 h-8"
                                />
                                <div>
                                  <p className={`font-medium ${ui.textPrimary}`}>{biz.name}</p>
                                  <p className={`font-mono ${ui.textSecondary}`}>/review/{biz.slug}</p>
                                </div>
                              </div>
                            </td>
                            <td className={`py-3.5 px-4 font-mono ${ui.textPrimary}`}>
                              {biz.clientEmail ? (
                                biz.clientEmail
                              ) : (
                                <span className={`font-sans ${ui.textSecondary}`}>Unassigned</span>
                              )}
                            </td>
                            <td className={`py-3.5 px-4 whitespace-nowrap ${ui.textSecondary}`}>
                              {biz.clientAccessLevel === 'read_only'
                                ? 'Read-Only'
                                : biz.clientAccessLevel === 'qr_and_questions'
                                  ? 'QR & Questions'
                                  : 'Full Self-Service'}
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <SaasStatusDot
                                tone={biz.qrConfig.isActive ? 'active' : 'paused'}
                                label={biz.qrConfig.isActive ? 'Active' : 'Paused'}
                                isDark={isDark}
                              />
                            </td>
                            <td className="py-3.5 px-6 text-right">
                              <div className="inline-flex items-center justify-end gap-2">
                                <SaasButton
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  isDark={isDark}
                                  onClick={() => handleSelectAssignBusiness(biz.id)}
                                >
                                  Edit Gmail
                                </SaasButton>
                                {biz.clientEmail && (
                                  <SaasButton
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    isDark={isDark}
                                    onClick={() =>
                                      openClientPasswordModal({
                                        businessId: biz.id,
                                        businessName: biz.name,
                                        email: biz.clientEmail,
                                      })
                                    }
                                  >
                                    <KeyRound className="w-3 h-3 text-[#8C6E5D]" />
                                    <span>Set Password</span>
                                  </SaasButton>
                                )}
                                {biz.clientEmail && (
                                  <SaasButton
                                    type="button"
                                    variant="danger"
                                    size="sm"
                                    isDark={isDark}
                                    onClick={() => handleRemoveClientAccess(biz)}
                                  >
                                    Remove Access
                                  </SaasButton>
                                )}
                                <SaasButton
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  isDark={isDark}
                                  onClick={() => {
                                    setSelectedBizId(biz.id);
                                    setDetailTab('access');
                                  }}
                                >
                                  Features
                                </SaasButton>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </SaasCard>
            </div>
          ) : section === 'categories' ? (
            <CategoryManagementTab businesses={businesses} isDark={isDark} />
          ) : section === 'business_intelligence' ? (
            <AdminBusinessIntelligenceTab
              businesses={businesses}
              aiUsageLogs={globalAiLogs}
              events={events}
            />
          ) : section === 'activity' ? (
            <FullActivityPage
              title="Cross-Business Full Activity & AI Drafts"
              subtitle="All AI drafted reviews, Ready AI drafts, Google redirects, and QR scan activity across businesses"
              events={events}
              businessMap={bizNameMap}
              businessOptions={businesses.map((b) => ({ id: b.id, name: b.name }))}
              isDark={isDark}
              initialPeriod="7d"
              onBack={() => setSection('directory')}
              backLabel="Back to Admin Dashboard"
            />
          ) : (
            <div className="space-y-6 max-w-3xl">
              <SaasCard isDark={isDark} padding="lg" className="space-y-5">
                <div>
                  <h2 className={`text-base font-semibold tracking-tight ${ui.textPrimary}`}>
                    Business Management Access (By Gmail)
                  </h2>
                  <p className={`text-xs mt-1 ${ui.textSecondary}`}>
                    {BOOTSTRAPPED_ADMIN_EMAIL ? (
                      <>
                        Primary owner account:{' '}
                        <span className="font-mono">{BOOTSTRAPPED_ADMIN_EMAIL}</span>.{' '}
                      </>
                    ) : null}
                    Add team Gmail addresses below so they automatically see Business Management when they sign in.
                  </p>
                </div>

                <form
                  onSubmit={handleAddAdminByEmail}
                  className="flex flex-col sm:flex-row gap-3"
                >
                  <input
                    type="email"
                    required
                    value={newAdminGmail}
                    onChange={(e) => setNewAdminGmail(e.target.value)}
                    placeholder="manager@gmail.com"
                    className={`flex-1 h-10 px-3 rounded-[10px] border text-sm focus:outline-none ${ui.input}`}
                  />
                  <SaasButton type="submit" variant="primary" size="md" isDark={isDark}>
                    Grant Business Management Access
                  </SaasButton>
                </form>

                {adminError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 font-medium">
                    {adminError}
                  </p>
                )}
                {adminStatus && (
                  <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 font-medium">
                    {adminStatus}
                  </p>
                )}

                <div className={`divide-y border-t ${ui.divide} ${ui.border}`}>
                  {adminEmails.length === 0 ? (
                    <p className={`py-4 text-xs ${ui.textSecondary}`}>
                      No additional Business Management Gmail accounts configured yet.
                    </p>
                  ) : (
                    adminEmails.map((adm) => {
                      const isSelf =
                        normalizeEmail(user.email || '') === normalizeEmail(adm.email);
                      return (
                        <div
                          key={adm.email}
                          className="py-3 flex items-center justify-between gap-4 text-xs"
                        >
                          <div>
                            <p className={`font-medium font-mono ${ui.textPrimary}`}>{adm.email}</p>
                            <p className={ui.textSecondary}>
                              Opens Business Management on sign-in
                            </p>
                          </div>
                          {!isSelf && (
                            <button
                              type="button"
                              onClick={() => revokeAdminByEmail(adm.email)}
                              className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                              aria-label="Revoke Gmail admin access"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </SaasCard>

              <SaasCard isDark={isDark} padding="lg" className="space-y-5">
                <div>
                  <h3 className={`text-[15px] font-semibold tracking-tight ${ui.textPrimary}`}>
                    UID-Based Manager Grants (Legacy)
                  </h3>
                  <p className={`text-xs mt-1 ${ui.textSecondary}`}>
                    Optionally grant Business Management access directly by Firebase Auth UID.
                  </p>
                </div>

                <form onSubmit={handleAddAdmin} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="Firebase Auth UID"
                    className={`h-10 px-3 rounded-[10px] border font-mono text-xs focus:outline-none ${ui.input}`}
                  />
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="manager@company.com"
                    className={`h-10 px-3 rounded-[10px] border text-xs focus:outline-none ${ui.input}`}
                  />
                  <SaasButton type="submit" variant="secondary" size="md" isDark={isDark}>
                    Grant by UID
                  </SaasButton>
                </form>

                <div className={`divide-y border-t ${ui.divide} ${ui.border}`}>
                  {admins.length === 0 ? (
                    <p className={`py-4 text-xs ${ui.textSecondary}`}>
                      No UID-based team admins configured beyond the primary owner account.
                    </p>
                  ) : (
                    admins.map((adm) => (
                      <div
                        key={adm.uid}
                        className="py-3 flex items-center justify-between gap-4 text-xs"
                      >
                        <div>
                          <p className={`font-medium ${ui.textPrimary}`}>{adm.email}</p>
                          <p className={`font-mono ${ui.textSecondary}`}>{adm.uid}</p>
                        </div>
                        {adm.uid !== user.uid && (
                          <button
                            type="button"
                            onClick={() => revokeAdmin(adm.uid)}
                            className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                            aria-label="Revoke access"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </SaasCard>
            </div>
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
      {passwordModalTarget && (
        <div className="fixed inset-0 z-50 bg-[#171923]/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className={`rounded-2xl w-full max-w-md p-6 sm:p-7 space-y-5 shadow-xl ${ui.card}`}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#8C6E5D]/10 border border-[#8C6E5D]/20 text-[#8C6E5D] flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h2 className={`text-base font-semibold tracking-tight ${ui.textPrimary}`}>
                    Set / Reset Client Password
                  </h2>
                  <p className={`text-xs truncate max-w-[260px] ${ui.textSecondary}`}>
                    {passwordModalTarget.businessName} ·{' '}
                    <span className={`font-mono ${ui.textPrimary}`}>{passwordModalTarget.email}</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPasswordModalTarget(null);
                  setClientPasswordDraft('');
                }}
                className={`p-1.5 rounded-lg cursor-pointer ${ui.navIdle}`}
                aria-label="Close set client password dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className={`text-xs leading-relaxed rounded-xl px-3.5 py-2.5 ${ui.subtleSurface} ${ui.textSecondary}`}>
              Updates the client&apos;s password directly in Firebase Authentication without storing any plain-text password in Firestore. Copy the password below and share it with your client directly (clients can also use &quot;Forgot password?&quot; on the sign-in form).
            </p>

            <form onSubmit={handleSaveClientPassword} className="space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="admin-set-client-password-input"
                    className={`block text-xs font-medium ${ui.textPrimary}`}
                  >
                    Client Password (min 6 characters)
                  </label>
                  <button
                    type="button"
                    onClick={generateClientPasswordDraft}
                    className="text-xs font-medium text-[#8C6E5D] hover:text-[#6E5243] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Generate</span>
                  </button>
                </div>
                <div className="relative flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      id="admin-set-client-password-input"
                      type={showClientPassword ? 'text' : 'password'}
                      required
                      minLength={6}
                      maxLength={128}
                      value={clientPasswordDraft}
                      onChange={(e) => {
                        setClientPasswordDraft(e.target.value);
                        setCopiedClientPassword(false);
                      }}
                      placeholder="Enter or generate a password"
                      className={`w-full h-10 pl-3 pr-9 rounded-[10px] border text-sm font-mono focus:outline-none ${ui.input}`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowClientPassword((prev) => !prev)}
                      className={`absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer ${ui.textSecondary}`}
                      aria-label={showClientPassword ? 'Hide password' : 'Show password'}
                    >
                      {showClientPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  <SaasButton
                    type="button"
                    variant="secondary"
                    size="md"
                    isDark={isDark}
                    disabled={!clientPasswordDraft}
                    onClick={async () => {
                      if (!clientPasswordDraft) return;
                      await copyToClipboard(clientPasswordDraft);
                      setCopiedClientPassword(true);
                    }}
                  >
                    {copiedClientPassword ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedClientPassword ? 'Copied' : 'Copy'}</span>
                  </SaasButton>
                </div>
              </div>

              {clientPasswordError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {clientPasswordError}
                </div>
              )}

              {clientPasswordSuccess && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 space-y-1.5">
                  <p className="font-medium">{clientPasswordSuccess}</p>
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <SaasButton
                  type="button"
                  variant="secondary"
                  size="sm"
                  isDark={isDark}
                  onClick={() => {
                    setPasswordModalTarget(null);
                    setClientPasswordDraft('');
                  }}
                >
                  Close
                </SaasButton>
                <SaasButton
                  type="submit"
                  variant="primary"
                  size="sm"
                  isDark={isDark}
                  disabled={isSavingClientPassword || clientPasswordDraft.length < 6}
                >
                  {isSavingClientPassword ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="w-3.5 h-3.5" />
                  )}
                  <span>{isSavingClientPassword ? 'Updating...' : 'Save Client Password'}</span>
                </SaasButton>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
