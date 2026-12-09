import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUpRight,
  Award,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Loader2,
  Plus,
  QrCode,
  Send,
  Trash2,
} from 'lucide-react';
import type { Business, QrStand, QrStandRequest, ReviewEvent } from '../types';
import {
  STAND_PLACEMENT_PRESETS,
  createQrStand,
  deleteQrStand,
  submitQrStandRequest,
  subscribeToBusinessQrStandRequests,
  subscribeToBusinessQrStands,
  updateQrStand,
} from '../services/platformFeaturesService';
import { getPublicAppUrl } from '../utils/apiClient';
import { copyToClipboard } from '../utils/clipboard';
import { downloadQrPdf, downloadQrPng, renderQrToCanvas } from '../utils/qrAndPdf';
import { useAutoDismiss } from '../hooks/useAutoDismiss';
import { TypedConfirmModal } from './TypedConfirmModal';
import {
  SaasButton,
  SaasCard,
  SaasKpiCard,
  SaasStatusDot,
} from './ui/saas-primitives';

interface QrStandsTabProps {
  business: Business;
  userUid: string;
  userEmail: string;
  isAdmin?: boolean;
  allowAdminRead?: boolean;
  events: ReviewEvent[];
  canEdit: boolean;
}

interface StandCardCanvasProps {
  url: string;
  fgColor: string;
  bgColor: string;
  includeLogo: boolean;
  logoSrc?: string;
  onCanvasReady: (canvas: HTMLCanvasElement | null) => void;
}

function StandQrCanvas({
  url,
  fgColor,
  bgColor,
  includeLogo,
  logoSrc,
  onCanvasReady,
}: StandCardCanvasProps) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const onCanvasReadyRef = useRef(onCanvasReady);
  onCanvasReadyRef.current = onCanvasReady;

  useEffect(() => {
    const el = ref.current;
    onCanvasReadyRef.current(el);
    if (!el) return;
    renderQrToCanvas({
      canvas: el,
      url,
      fgColor,
      bgColor,
      size: 200,
      includeLogo,
      logoSrc,
    });
  }, [url, fgColor, bgColor, includeLogo, logoSrc]);

  return <canvas ref={ref} className="w-36 h-36 block" />;
}

export function QrStandsTab({
  business,
  userUid,
  userEmail,
  isAdmin = false,
  allowAdminRead = isAdmin,
  events,
  canEdit,
}: QrStandsTabProps) {
  const canReadAllStands = Boolean(allowAdminRead || isAdmin);
  const [stands, setStands] = useState<QrStand[]>([]);
  const [requests, setRequests] = useState<QrStandRequest[]>([]);
  const [newName, setNewName] = useState('');
  const [newPlacement, setNewPlacement] = useState<string>(STAND_PLACEMENT_PRESETS[0]);
  const [customPlacement, setCustomPlacement] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [standError, setStandError] = useState<string | null>(null);
  const [standNotice, setStandNotice] = useState<string | null>(null);
  const [copiedStandId, setCopiedStandId] = useState<string | null>(null);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);
  const [pendingStandToggle, setPendingStandToggle] = useState<QrStand | null>(null);
  const [isTogglingStand, setIsTogglingStand] = useState(false);

  const [reqCount, setReqCount] = useState(2);
  const [reqReason, setReqReason] = useState('');
  const [isSubmittingReq, setIsSubmittingReq] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);
  const [reqNotice, setReqNotice] = useState<string | null>(null);
  useAutoDismiss(standError, () => setStandError(null));
  useAutoDismiss(standNotice, () => setStandNotice(null));
  useAutoDismiss(reqError, () => setReqError(null));
  useAutoDismiss(reqNotice, () => setReqNotice(null));

  const canvasMapRef = useRef<Record<string, HTMLCanvasElement | null>>({});
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const unsubStands = subscribeToBusinessQrStands(
      business.id,
      userUid,
      userEmail,
      canReadAllStands,
      (list) => setStands(list),
      (err) => setStandError(err?.message || 'Unable to load QR stands.'),
    );
    const unsubReqs = subscribeToBusinessQrStandRequests(
      business.id,
      userUid,
      userEmail,
      canReadAllStands,
      (list) => setRequests(list),
      (err) => setReqError(err?.message || 'Unable to load stand expansion requests.'),
    );
    return () => {
      unsubStands();
      unsubReqs();
    };
  }, [business.id, userUid, userEmail, canReadAllStands]);

  const standLimit = Math.max(1, business.qrStandLimit ?? 4);
  const remainingSlots = Math.max(0, standLimit - stands.length);
  const publicBaseUrl = getPublicAppUrl();

  const buildStandUrl = (stand: QrStand) => {
    const params = new URLSearchParams({
      v: business.qrConfig.token,
      stand: stand.standCode,
      sid: stand.id,
      sname: stand.name,
    });
    return `${publicBaseUrl}/review/${business.slug}?${params.toString()}`;
  };

  const standMetrics = useMemo(() => {
    const bizEvents = events.filter((e) => e.businessId === business.id);
    const perStand: Record<
      string,
      {
        scans: number;
        sessions: Set<string>;
        formsStarted: number;
        drafts: number;
        redirects: number;
      }
    > = {};

    for (const st of stands) {
      perStand[st.id] = {
        scans: 0,
        sessions: new Set<string>(),
        formsStarted: 0,
        drafts: 0,
        redirects: 0,
      };
    }

    const totalSessions = new Set<string>();
    let totalScans = 0;
    let totalFormsStarted = 0;
    let totalDrafts = 0;
    let totalRedirects = 0;

    for (const ev of bizEvents) {
      const sid = ev.sessionId || ev.id;
      totalSessions.add(sid);
      if (ev.eventType === 'scan') totalScans += 1;
      else if (ev.eventType === 'form_start') totalFormsStarted += 1;
      else if (ev.eventType === 'generate') totalDrafts += 1;
      else if (ev.eventType === 'copy_redirect') totalRedirects += 1;

      const matchedStand = stands.find(
        (st) => st.id === ev.standId || (ev.standCode && st.standCode === ev.standCode),
      );
      if (!matchedStand) continue;
      const bucket = perStand[matchedStand.id];
      bucket.sessions.add(sid);
      if (ev.eventType === 'scan') bucket.scans += 1;
      else if (ev.eventType === 'form_start') bucket.formsStarted += 1;
      else if (ev.eventType === 'generate') bucket.drafts += 1;
      else if (ev.eventType === 'copy_redirect') bucket.redirects += 1;
    }

    const ranked = stands
      .map((st) => ({
        stand: st,
        scans: perStand[st.id]?.scans || 0,
        uniqueSessions: perStand[st.id]?.sessions.size || 0,
        formsStarted: perStand[st.id]?.formsStarted || 0,
        drafts: perStand[st.id]?.drafts || 0,
        redirects: perStand[st.id]?.redirects || 0,
      }))
      .sort((a, b) => b.scans - a.scans);

    return {
      totalScans,
      uniqueSessions: totalSessions.size,
      totalFormsStarted,
      totalDrafts,
      totalRedirects,
      ranked,
      best: ranked[0] || null,
      lowest: ranked.length > 1 ? ranked[ranked.length - 1] : null,
    };
  }, [events, business.id, stands]);

  const handleCreateStand = async (e: React.FormEvent) => {
    e.preventDefault();
    setStandError(null);
    setStandNotice(null);
    const placementVal =
      newPlacement === 'Custom' ? customPlacement.trim() : newPlacement.trim();
    const labelVal = newName.trim() || placementVal || `QR Stand #${stands.length + 1}`;
    if (!placementVal) {
      setStandError('Please choose or type a stand placement location.');
      return;
    }

    setIsCreating(true);
    try {
      const created = await createQrStand({
        business,
        name: labelVal,
        placement: placementVal,
        existingStands: stands,
      });
      setNewName('');
      setCustomPlacement('');
      setStandNotice(`Created "${created.name}" in Slot ${created.slotNumber} of ${standLimit}.`);
      setTimeout(() => {
        if (mountedRef.current) setStandNotice(null);
      }, 3500);
    } catch (err) {
      setStandError(err instanceof Error ? err.message : 'Unable to create QR stand.');
    } finally {
      setIsCreating(false);
    }
  };

  const handleToggleStandActive = (stand: QrStand) => {
    if (!isAdmin) return;
    setStandError(null);
    setPendingStandToggle(stand);
  };

  const handleConfirmToggleStand = async () => {
    if (!pendingStandToggle || !isAdmin) return;
    setStandError(null);
    setIsTogglingStand(true);
    try {
      await updateQrStand(pendingStandToggle, { isActive: !pendingStandToggle.isActive });
      if (mountedRef.current) setPendingStandToggle(null);
    } catch (err) {
      setStandError(err instanceof Error ? err.message : 'Failed to update stand status.');
    } finally {
      if (mountedRef.current) setIsTogglingStand(false);
    }
  };

  const handleDeleteStand = async (stand: QrStand) => {
    setStandError(null);
    try {
      await deleteQrStand(stand.id, stand.slug);
      setStandNotice(`Removed "${stand.name}". Slot ${stand.slotNumber} is now available.`);
      setTimeout(() => {
        if (mountedRef.current) setStandNotice(null);
      }, 3000);
    } catch (err) {
      setStandError(err instanceof Error ? err.message : 'Failed to remove stand.');
    }
  };

  const handleCopyStandUrl = async (stand: QrStand) => {
    setStandError(null);
    const ok = await copyToClipboard(buildStandUrl(stand));
    if (ok) {
      setCopiedStandId(stand.id);
      setTimeout(() => {
        if (mountedRef.current) setCopiedStandId(null);
      }, 2000);
    } else {
      setStandError('Unable to copy stand URL. Please copy it manually from the card.');
    }
  };

  const handleDownloadStandPdf = async (stand: QrStand) => {
    setExportingPdfId(stand.id);
    setStandError(null);
    try {
      await downloadQrPdf({
        businessName: business.name,
        category: business.category,
        welcomeMessage: business.branding.welcomeMessage,
        reviewUrl: buildStandUrl(stand),
        fgColor: stand.fgColor,
        bgColor: stand.bgColor,
        primaryColor: business.branding.primaryColor,
        includeLogo: stand.includeLogo,
        logoSrc: business.logoDataUrl,
        slug: business.slug,
        standLabel: `${stand.name} (${stand.placement})`,
      });
    } catch (err) {
      setStandError(
        err instanceof Error ? err.message : 'Unable to generate PDF poster for this stand.',
      );
    } finally {
      setExportingPdfId(null);
    }
  };

  const handleSubmitExtraRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError(null);
    setReqNotice(null);
    setIsSubmittingReq(true);
    try {
      await submitQrStandRequest({
        business,
        requestedAdditionalStands: reqCount,
        reason: reqReason,
      });
      setReqReason('');
      setReqNotice(
        'Additional QR stand request submitted. Business Management will review and expand your slot quota upon approval.',
      );
      setTimeout(() => {
        if (mountedRef.current) setReqNotice(null);
      }, 5000);
    } catch (err) {
      setReqError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setIsSubmittingReq(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Top Limit & Funnel Performance Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SaasCard padding="md" className="flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[#737887]">Active Stand Quota</span>
            <span className="text-xs font-mono text-[#737887] tabular-nums">
              {remainingSlots} left
            </span>
          </div>
          <div className="mt-2 text-[28px] leading-8 font-semibold tracking-tight text-[#171923] tabular-nums">
            {stands.length} / {standLimit}
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-[#E9EBF0] overflow-hidden">
            <div
              className="h-full bg-[#5146E5] rounded-full transition-all"
              style={{ width: `${Math.min(100, Math.round((stands.length / standLimit) * 100))}%` }}
            />
          </div>
        </SaasCard>

        <SaasKpiCard
          label="Unique Sessions"
          value={standMetrics.uniqueSessions}
          meta={`${standMetrics.totalScans} total QR scans`}
        />

        <SaasKpiCard
          label="Forms Started"
          value={standMetrics.totalFormsStarted}
          meta={`${standMetrics.totalDrafts} AI drafts · ${standMetrics.totalRedirects} Google clicks`}
        />

        <SaasKpiCard
          label="Top Performing Stand"
          value={standMetrics.best ? standMetrics.best.stand.name : 'No stands yet'}
          meta={
            standMetrics.best
              ? `${standMetrics.best.scans} scans · ${standMetrics.best.redirects} Google${
                  standMetrics.lowest
                    ? ` · Lowest: ${standMetrics.lowest.stand.name} (${standMetrics.lowest.scans})`
                    : ''
                }`
              : 'Create a stand below'
          }
          statusTone={standMetrics.best ? 'positive' : undefined}
        />
      </div>

      {/* Create New QR Stand Card */}
      {canEdit && (
        <form
          onSubmit={handleCreateStand}
          className="bg-[#FFFFFF] border border-[#E9EBF0] shadow-[0_1px_2px_rgba(23,25,35,0.03)] rounded-[14px] p-5 sm:p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E9EBF0]">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[#171923]">
                In-Store QR Stand Provisioning
              </h2>
              <p className="text-xs text-[#737887] mt-1">
                Every business starts with 4 tracked stand slots (Entrance, Cash Counter, Dining Table, Reception). Each stand encodes a unique identifier for conversion tracking.
              </p>
            </div>
            <SaasButton
              type="submit"
              variant="primary"
              size="md"
              disabled={isCreating || remainingSlots === 0}
            >
              {isCreating ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>
                {remainingSlots === 0
                  ? `Limit Reached (${standLimit}/${standLimit})`
                  : 'Create Tracked QR Stand'}
              </span>
            </SaasButton>
          </div>

          {standError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{standError}</span>
            </div>
          )}
          {standNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{standNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#171923] mb-1.5">
                Stand Placement Preset
              </label>
              <select
                value={newPlacement}
                onChange={(e) => setNewPlacement(e.target.value)}
                disabled={remainingSlots === 0}
                className="w-full h-10 px-3 rounded-[10px] border border-[#E9EBF0] bg-[#FFFFFF] text-xs font-medium text-[#171923] focus:outline-none focus:border-[#5146E5]"
              >
                {STAND_PLACEMENT_PRESETS.map((preset) => (
                  <option key={preset} value={preset}>
                    {preset}
                  </option>
                ))}
                <option value="Custom">Custom Placement...</option>
              </select>
            </div>

            {newPlacement === 'Custom' ? (
              <div>
                <label className="block text-xs font-medium text-[#171923] mb-1.5">
                  Custom Placement Location
                </label>
                <input
                  type="text"
                  value={customPlacement}
                  onChange={(e) => setCustomPlacement(e.target.value)}
                  placeholder="e.g., Patio Bar Stand"
                  disabled={remainingSlots === 0}
                  className="w-full h-10 px-3 rounded-[10px] border border-[#E9EBF0] bg-[#FFFFFF] text-xs text-[#171923] focus:outline-none focus:border-[#5146E5]"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-[#171923] mb-1.5">
                  Display Label (Optional)
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder={`e.g., ${newPlacement} #${stands.length + 1}`}
                  disabled={remainingSlots === 0}
                  className="w-full h-10 px-3 rounded-[10px] border border-[#E9EBF0] bg-[#FFFFFF] text-xs text-[#171923] focus:outline-none focus:border-[#5146E5]"
                />
              </div>
            )}

            <div className="flex items-end">
              <div className="w-full h-10 px-3.5 rounded-[10px] bg-[#F8F9FB] border border-[#E9EBF0] flex items-center text-xs text-[#737887]">
                <span className="font-medium text-[#171923] mr-1.5">Quota:</span>
                Slot {Math.min(standLimit, stands.length + 1)} of {standLimit} max active stands
              </div>
            </div>
          </div>
        </form>
      )}

      {/* Active QR Stands Grid */}
      {stands.length === 0 ? (
        <SaasCard padding="lg" className="text-center space-y-3">
          <QrCode className="w-9 h-9 text-[#737887] mx-auto" />
          <h3 className="text-base font-semibold text-[#171923]">
            No Dedicated QR Stands Created Yet
          </h3>
          <p className="text-xs sm:text-sm text-[#737887] max-w-md mx-auto">
            Create up to {standLimit} individual stand QR codes above (such as Entrance, Cash Counter, Dining Table, and Reception) to track which physical spot generates the most reviews.
          </p>
        </SaasCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {stands.map((stand) => {
            const url = buildStandUrl(stand);
            const rowStat = standMetrics.ranked.find((r) => r.stand.id === stand.id);
            const isBest = standMetrics.best?.stand.id === stand.id && (rowStat?.scans || 0) > 0;
            return (
              <SaasCard key={stand.id} padding="md" className="flex flex-col justify-between gap-5">
                <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start">
                  <div
                    className="p-2.5 rounded-xl border border-[#E9EBF0] shrink-0"
                    style={{ backgroundColor: stand.bgColor }}
                  >
                    <StandQrCanvas
                      url={url}
                      fgColor={stand.fgColor}
                      bgColor={stand.bgColor}
                      includeLogo={stand.includeLogo}
                      logoSrc={business.logoDataUrl}
                      onCanvasReady={(el) => {
                        canvasMapRef.current[stand.id] = el;
                      }}
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-3 text-center sm:text-left w-full">
                    <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                      <span className="text-[11px] font-mono font-medium text-[#5146E5] bg-[#5146E5]/[0.08] px-2 py-0.5 rounded-md">
                        Slot #{stand.slotNumber}
                      </span>
                      {isBest && (
                        <span className="text-[11px] font-medium text-emerald-700 inline-flex items-center gap-1">
                          <Award className="w-3.5 h-3.5" />
                          <span>Top Stand</span>
                        </span>
                      )}
                      {isAdmin ? (
                        <button
                          type="button"
                          onClick={() => handleToggleStandActive(stand)}
                          className="inline-flex items-center gap-1 cursor-pointer hover:opacity-80"
                        >
                          <SaasStatusDot
                            tone={stand.isActive ? 'active' : 'paused'}
                            label={stand.isActive ? 'Active' : 'Paused'}
                          />
                        </button>
                      ) : (
                        <SaasStatusDot
                          tone={stand.isActive ? 'active' : 'paused'}
                          label={stand.isActive ? 'Active' : 'Paused'}
                        />
                      )}
                    </div>

                    <div>
                      <h3 className="text-base font-semibold tracking-tight text-[#171923] truncate">
                        {stand.name}
                      </h3>
                      <p className="text-xs text-[#737887] mt-0.5">
                        Placement: <span className="font-medium text-[#171923]">{stand.placement}</span> · Code:{' '}
                        <span className="font-mono">{stand.standCode}</span>
                      </p>
                    </div>

                    <div className="grid grid-cols-4 divide-x divide-[#E9EBF0] rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] py-2 text-center">
                      <div className="px-1.5">
                        <p className="text-[10px] text-[#737887]">Scans</p>
                        <p className="text-xs font-semibold text-[#171923] tabular-nums mt-0.5">
                          {rowStat?.scans ?? 0}
                        </p>
                      </div>
                      <div className="px-1.5">
                        <p className="text-[10px] text-[#737887]">Sessions</p>
                        <p className="text-xs font-semibold text-[#171923] tabular-nums mt-0.5">
                          {rowStat?.uniqueSessions ?? 0}
                        </p>
                      </div>
                      <div className="px-1.5">
                        <p className="text-[10px] text-[#737887]">Drafts</p>
                        <p className="text-xs font-semibold text-[#171923] tabular-nums mt-0.5">
                          {rowStat?.drafts ?? 0}
                        </p>
                      </div>
                      <div className="px-1.5">
                        <p className="text-[10px] text-[#737887]">Google</p>
                        <p className="text-xs font-semibold text-emerald-600 tabular-nums mt-0.5">
                          {rowStat?.redirects ?? 0}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-3.5 border-t border-[#E9EBF0] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <SaasButton
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => handleCopyStandUrl(stand)}
                    >
                      {copiedStandId === stand.id ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied Link</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy Stand Link</span>
                        </>
                      )}
                    </SaasButton>

                    <SaasButton
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        window.history.pushState(
                          { internalReviewNav: true },
                          '',
                          `/review/${business.slug}?v=${business.qrConfig.token}&stand=${encodeURIComponent(stand.standCode)}&sid=${encodeURIComponent(stand.id)}&sname=${encodeURIComponent(stand.name)}&source=portal`,
                        );
                        window.dispatchEvent(new PopStateEvent('popstate'));
                      }}
                    >
                      <span>Test Scan</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </SaasButton>

                    {isAdmin && (
                      <SaasButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          const canvas = canvasMapRef.current[stand.id];
                          if (canvas) downloadQrPng(canvas, `${business.slug}-${stand.standCode}`);
                        }}
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>PNG</span>
                      </SaasButton>
                    )}

                    {isAdmin && business.enabledFeatures.pdfPosterExport && (
                      <SaasButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={exportingPdfId === stand.id}
                        onClick={() => handleDownloadStandPdf(stand)}
                      >
                        <FileText className="w-3.5 h-3.5 text-[#5146E5]" />
                        <span>{exportingPdfId === stand.id ? 'PDF...' : 'Poster PDF'}</span>
                      </SaasButton>
                    )}
                  </div>

                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => handleDeleteStand(stand)}
                      className="p-2 rounded-lg text-red-600 hover:bg-red-50 cursor-pointer"
                      aria-label={`Delete stand ${stand.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </SaasCard>
            );
          })}
        </div>
      )}

      {/* Per-Stand Comparison Table */}
      {stands.length > 0 && (
        <SaasCard padding="none" className="overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E9EBF0] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-semibold tracking-tight text-[#171923]">
                Per-Stand Conversion Funnel
              </h3>
              <p className="text-xs text-[#737887] mt-0.5">
                Scans, unique sessions, forms started, AI drafts, and Google review handoffs per physical location
              </p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E9EBF0] bg-[#F8F9FB] text-xs font-medium text-[#737887]">
                  <th className="py-3 px-6">Stand Name</th>
                  <th className="py-3 px-4">Placement</th>
                  <th className="py-3 px-4 text-right">Scans</th>
                  <th className="py-3 px-4 text-right">Unique Sessions</th>
                  <th className="py-3 px-4 text-right">Forms Started</th>
                  <th className="py-3 px-4 text-right">AI Drafts</th>
                  <th className="py-3 px-6 text-right">Google Clicks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EBF0] text-xs">
                {standMetrics.ranked.map((row) => (
                  <tr key={row.stand.id} className="hover:bg-[#F8F9FB]">
                    <td className="py-3 px-6 font-medium text-[#171923] whitespace-nowrap">
                      {row.stand.name}
                    </td>
                    <td className="py-3 px-4 text-[#737887] whitespace-nowrap">
                      {row.stand.placement}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#171923]">
                      {row.scans}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#737887]">
                      {row.uniqueSessions}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#737887]">
                      {row.formsStarted}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[#737887]">
                      {row.drafts}
                    </td>
                    <td className="py-3 px-6 text-right font-mono font-semibold tabular-nums text-emerald-600">
                      {row.redirects}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SaasCard>
      )}

      {/* Request Additional QR Stands Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleSubmitExtraRequest}
          className="lg:col-span-6 bg-[#FFFFFF] border border-[#E9EBF0] shadow-[0_1px_2px_rgba(23,25,35,0.03)] rounded-[14px] p-5 sm:p-6 space-y-4"
        >
          <div>
            <h3 className="text-[15px] font-semibold tracking-tight text-[#171923]">
              Request Additional QR Stands
            </h3>
            <p className="text-xs text-[#737887] mt-0.5">
              Need more than {standLimit} stands? Submit a request to Platform Management to unlock extra QR stand slots.
            </p>
          </div>

          {reqError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {reqError}
            </div>
          )}
          {reqNotice && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              {reqNotice}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#171923] mb-1">
                Additional Stands
              </label>
              <input
                type="number"
                min={1}
                max={25}
                value={reqCount}
                onChange={(e) => setReqCount(Math.max(1, Number(e.target.value) || 1))}
                className="w-full h-10 px-3 rounded-[10px] border border-[#E9EBF0] bg-[#FFFFFF] text-xs font-semibold text-[#171923] focus:outline-none focus:border-[#5146E5]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#171923] mb-1">
                Placement Reason
              </label>
              <input
                type="text"
                required
                value={reqReason}
                onChange={(e) => setReqReason(e.target.value)}
                placeholder="e.g., Expanding patio seating with 4 new tables"
                className="w-full h-10 px-3 rounded-[10px] border border-[#E9EBF0] bg-[#FFFFFF] text-xs text-[#171923] focus:outline-none focus:border-[#5146E5]"
              />
            </div>
          </div>

          <SaasButton
            type="submit"
            variant="primary"
            size="md"
            disabled={isSubmittingReq}
          >
            {isSubmittingReq ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Send className="w-3.5 h-3.5" />
            )}
            <span>Submit Stand Limit Request</span>
          </SaasButton>
        </form>

        <SaasCard padding="md" className="lg:col-span-6 space-y-3">
          <h3 className="text-[15px] font-semibold tracking-tight text-[#171923]">
            Stand Expansion Requests ({requests.length})
          </h3>
          {requests.length === 0 ? (
            <p className="text-xs text-[#737887] py-4">
              No additional stand requests submitted yet. Current limit is {standLimit} stands.
            </p>
          ) : (
            <div className="divide-y divide-[#E9EBF0] max-h-60 overflow-y-auto">
              {requests.map((req) => (
                <div key={req.id} className="py-3 flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[#171923]">
                      +{req.requestedAdditionalStands} Stand{req.requestedAdditionalStands === 1 ? '' : 's'} requested
                    </p>
                    <p className="text-[#737887] mt-0.5">{req.reason}</p>
                    {req.adminNote && (
                      <p className="text-[11px] text-[#737887] mt-1">
                        Admin Note: {req.adminNote}
                      </p>
                    )}
                  </div>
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
                  />
                </div>
              ))}
            </div>
          )}
        </SaasCard>
      </div>

      <TypedConfirmModal
        open={Boolean(pendingStandToggle && isAdmin)}
        title={pendingStandToggle?.isActive ? 'Pause QR Stand?' : 'Activate QR Stand?'}
        description={
          pendingStandToggle?.isActive
            ? `Pausing "${pendingStandToggle.name}" (${pendingStandToggle.standCode}) will block new scans on that stand until reactivated.`
            : `Activating "${pendingStandToggle?.name || ''}" will re-enable customer scans on this stand.`
        }
        requiredKeyword={pendingStandToggle?.isActive ? 'PAUSE' : 'ACTIVATE'}
        confirmLabel={pendingStandToggle?.isActive ? 'Pause Stand' : 'Activate Stand'}
        tone="warning"
        isBusy={isTogglingStand}
        onCancel={() => setPendingStandToggle(null)}
        onConfirm={handleConfirmToggleStand}
      />
    </div>
  );
}
