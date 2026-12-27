import { useMemo, useState } from 'react';
import { ArrowRight, Check, Copy, ExternalLink, QrCode } from 'lucide-react';
import type { Business, ReviewEvent } from '../types';
import { getPublicAppUrl } from '../utils/apiClient';
import { copyToClipboard } from '../utils/clipboard';
import { formatReviewEventActionLabel, getTimestampMs, filterGuidedQuestions } from '../utils/domainHelpers';
import { useAutoDismiss } from '../hooks/useAutoDismiss';
import { BusinessInsightsPanel } from './BusinessInsightsPanel';
import {
  getSaasSurfaceClasses,
  SaasButton,
  SaasCard,
  SaasKpiCard,
  SaasStatusDot,
} from './ui/saas-primitives';

interface OverviewTabProps {
  business: Business;
  events: ReviewEvent[];
  onNavigateTab: (tab: 'overview' | 'full_activity' | 'qr' | 'questions' | 'branding' | 'preview') => void;
}

function formatEventTime(createdAt: unknown): string {
  const ms = getTimestampMs(createdAt);
  if (!ms) return 'Just now';
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function OverviewTab({ business, events, onNavigateTab }: OverviewTabProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  useAutoDismiss(copyError, () => setCopyError(null));
  const ui = getSaasSurfaceClasses(false);

  const businessEvents = useMemo(
    () => events.filter((ev) => ev.businessId === business.id),
    [events, business.id],
  );

  const stats = useMemo(() => {
    const scans = businessEvents.filter((e) => e.eventType === 'scan').length;
    const generated = businessEvents.filter((e) => e.eventType === 'generate').length;
    const redirects = businessEvents.filter((e) => e.eventType === 'copy_redirect').length;
    const conversion = scans > 0 ? Math.round((redirects / scans) * 100) : 0;

    const styleCounts = {
      short: 0,
      detailed: 0,
      professional: 0,
    };
    const sentimentCounts: Record<string, number> = {};

    for (const ev of businessEvents) {
      if (ev.eventType === 'generate') {
        if (ev.reviewStyle === 'short' || ev.reviewStyle === 'detailed' || ev.reviewStyle === 'professional') {
          styleCounts[ev.reviewStyle] += 1;
        }
        if (ev.sentiment) {
          sentimentCounts[ev.sentiment] = (sentimentCounts[ev.sentiment] || 0) + 1;
        }
      }
    }

    return {
      scans,
      generated,
      redirects,
      conversion,
      styleCounts,
      sentimentCounts,
    };
  }, [businessEvents]);

  const liveUrl = `${getPublicAppUrl()}/review/${business.slug}?v=${business.qrConfig.token}`;

  const handleCopyUrl = async () => {
    setCopyError(null);
    const ok = await copyToClipboard(liveUrl);
    if (ok) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopyError('Copy failed — please copy the link manually.');
    }
  };

  return (
    <div className="space-y-6">
      {copyError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
          {copyError}
        </div>
      )}
      {/* Top Quick Share Bar */}
      <SaasCard padding="md" className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <div className={`flex flex-wrap items-center gap-3 text-xs ${ui.textSecondary}`}>
            <SaasStatusDot
              tone={business.qrConfig.isActive ? 'active' : 'paused'}
              label={business.qrConfig.isActive ? 'QR Active' : 'QR Paused'}
            />
            <span aria-hidden="true">·</span>
            <span>{business.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{filterGuidedQuestions(business.questions).length} questions</span>
          </div>
          <p className={`font-mono text-xs sm:text-sm truncate ${ui.textPrimary}`}>{liveUrl}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <SaasButton type="button" variant="secondary" size="sm" onClick={handleCopyUrl}>
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Copied URL' : 'Copy Review Link'}</span>
          </SaasButton>
          <SaasButton
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              window.history.pushState(
                { internalReviewNav: true },
                '',
                `/review/${business.slug}?v=${business.qrConfig.token}&source=portal`,
              );
              window.dispatchEvent(new PopStateEvent('popstate'));
            }}
          >
            <span>Open Customer Page</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </SaasButton>
        </div>
      </SaasCard>

      {/* 4-Column Tabular KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SaasKpiCard
          label="Total QR Scans"
          value={stats.scans}
          meta="Live customer form visits"
        />
        <SaasKpiCard
          label="AI Drafts Generated"
          value={stats.generated}
          meta="Personalized review drafts"
        />
        <SaasKpiCard
          label="Google Redirects"
          value={stats.redirects}
          meta="Copied & opened Google"
          statusTone="positive"
        />
        <SaasKpiCard
          label="Scan-to-Google Rate"
          value={`${stats.conversion}%`}
          meta="Completed redirect funnel"
          statusTone="accent"
        />
      </div>

      {/* Breakdown & Recent Activity */}
      {businessEvents.length === 0 ? (
        <SaasCard padding="lg" className="text-center space-y-4">
          <QrCode className={`w-9 h-9 mx-auto ${ui.textSecondary}`} />
          <div className="max-w-md mx-auto space-y-1.5">
            <h3 className={`text-base font-semibold ${ui.textPrimary}`}>No QR scans recorded yet</h3>
            <p className={`text-xs sm:text-sm ${ui.textSecondary}`}>
              Download your printable PDF poster from the QR Studio or open your live customer page to test the complete review flow.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <SaasButton
              type="button"
              variant="primary"
              size="md"
              onClick={() => onNavigateTab('qr')}
            >
              Open QR Studio
            </SaasButton>
            <SaasButton
              type="button"
              variant="secondary"
              size="md"
              onClick={() => onNavigateTab('preview')}
            >
              Preview Customer Form
            </SaasButton>
          </div>
        </SaasCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <SaasCard padding="md" className="lg:col-span-4 space-y-6">
            <div>
              <h3 className={`text-[15px] font-semibold tracking-tight ${ui.textPrimary}`}>
                Preferred Review Styles
              </h3>
              <div className="mt-4 space-y-3.5">
                {[
                  { label: 'Short & Simple', count: stats.styleCounts.short },
                  { label: 'Natural & Detailed', count: stats.styleCounts.detailed },
                  { label: 'Professional', count: stats.styleCounts.professional },
                ].map((row) => {
                  const total = Math.max(1, stats.generated);
                  const pct = Math.round((row.count / total) * 100);
                  return (
                    <div key={row.label} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className={`font-medium ${ui.textPrimary}`}>{row.label}</span>
                        <span className={`font-mono tabular-nums ${ui.textSecondary}`}>
                          {row.count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[#E6DBCE]/65 overflow-hidden shadow-[inset_0_1px_2px_rgba(72,54,36,0.08)]">
                        <div
                          className="h-full bg-gradient-to-r from-[#5B50EC] to-[#847AF7] rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {Object.keys(stats.sentimentCounts).length > 0 && (
              <div className={`pt-5 border-t ${ui.border}`}>
                <h3 className={`text-[15px] font-semibold tracking-tight ${ui.textPrimary}`}>
                  Experience Ratings
                </h3>
                <div className="mt-3 space-y-2">
                  {Object.entries(stats.sentimentCounts).map(([label, count]) => (
                    <div key={label} className="flex items-center justify-between text-xs">
                      <span className={ui.textSecondary}>{label}</span>
                      <span className={`font-mono font-semibold tabular-nums ${ui.textPrimary}`}>
                        {count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </SaasCard>

          <SaasCard padding="none" className="lg:col-span-8 overflow-hidden">
            <div className={`px-6 py-4 border-b flex items-center justify-between gap-3 ${ui.border}`}>
              <div>
                <h3 className={`text-[15px] font-semibold tracking-tight ${ui.textPrimary}`}>
                  Recent Customer Activity
                </h3>
                <p className={`text-xs mt-0.5 ${ui.textSecondary}`}>
                  Latest {Math.min(5, businessEvents.length)} of {businessEvents.length} events
                </p>
              </div>
              <SaasButton
                type="button"
                variant="primary"
                size="sm"
                onClick={() => onNavigateTab('full_activity')}
              >
                <span>See Full Activity</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </SaasButton>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className={`border-b text-xs font-medium ${ui.tableHeader}`}>
                    <th className="py-2.5 px-6">Action</th>
                    <th className="py-2.5 px-4">Style</th>
                    <th className="py-2.5 px-4">Highlights</th>
                    <th className="py-2.5 px-6 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className={`divide-y text-xs ${ui.divide}`}>
                  {businessEvents.slice(0, 5).map((ev) => {
                    const actionLabel = formatReviewEventActionLabel(ev.eventType);
                    return (
                      <tr key={ev.id} className={ui.tableRowHover}>
                        <td className={`py-3 px-6 font-medium whitespace-nowrap ${ui.textPrimary}`}>
                          {actionLabel}
                        </td>
                        <td className={`py-3 px-4 capitalize whitespace-nowrap ${ui.textSecondary}`}>
                          {ev.reviewStyle || '—'}
                          {ev.language && (
                            <span lang={ev.language} className="ml-1.5 text-[11px] text-[#5146E5] font-medium">
                              ({ev.language === 'hi' ? 'हिंदी' : ev.language === 'mr' ? 'मराठी' : ev.language === 'hinglish' ? 'Hinglish' : 'EN'})
                            </span>
                          )}
                        </td>
                        <td className={`py-3 px-4 max-w-xs truncate ${ui.textSecondary}`}>
                          {ev.selectedHighlights?.length
                            ? ev.selectedHighlights.join(', ')
                            : ev.sentiment || '—'}
                        </td>
                        <td className={`py-3 px-6 text-right font-mono tabular-nums whitespace-nowrap ${ui.textSecondary}`}>
                          {formatEventTime(ev.createdAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </SaasCard>
        </div>
      )}

      <BusinessInsightsPanel
        business={business}
        allEvents={businessEvents}
        canEditGoal
      />
    </div>
  );
}
