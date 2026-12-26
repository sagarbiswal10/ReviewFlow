import { useMemo, useState } from 'react';
import {
  Award,
  Check,
  Clock,
  Globe,
  Mic,
  Pencil,
  Sparkles,
  Star,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { Business, ReviewEvent } from '../types';
import { updateBusiness } from '../services/businessService';
import {
  buildMonthlyGoalCustomAttributesPatch,
  computeBusinessAnalyticsInsights,
  getOfferingTerminology,
} from '../utils/analyticsInsights';
import { getSaasSurfaceClasses, SaasCard } from './ui/saas-primitives';

interface BusinessInsightsPanelProps {
  business: Business;
  allEvents: ReviewEvent[];
  periodEvents?: ReviewEvent[];
  isDark?: boolean;
  canEditGoal?: boolean;
  onGoalUpdated?: (nextGoal: number) => void;
}

export function BusinessInsightsPanel({
  business,
  allEvents,
  periodEvents,
  isDark = false,
  canEditGoal = false,
  onGoalUpdated,
}: BusinessInsightsPanelProps) {
  const ui = getSaasSurfaceClasses(isDark);
  const terminology = useMemo(
    () => getOfferingTerminology(business.category, business.subcategoryName),
    [business.category, business.subcategoryName],
  );
  const insights = useMemo(
    () =>
      computeBusinessAnalyticsInsights(
        allEvents,
        business,
        periodEvents ?? allEvents,
      ),
    [allEvents, business, periodEvents],
  );

  const [editingGoal, setEditingGoal] = useState(false);
  const [goalInput, setGoalInput] = useState(() => String(insights.monthlyGoal.target));
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalError, setGoalError] = useState<string | null>(null);

  const handleSaveGoal = async () => {
    const parsed = Number.parseInt(goalInput.trim(), 10);
    if (!Number.isFinite(parsed) || parsed < 5 || parsed > 10000) {
      setGoalError('Enter a monthly goal between 5 and 10,000.');
      return;
    }
    setSavingGoal(true);
    setGoalError(null);
    try {
      const nextAttributes = buildMonthlyGoalCustomAttributesPatch(business, parsed);
      await updateBusiness(business, { customAttributes: nextAttributes });
      setEditingGoal(false);
      onGoalUpdated?.(parsed);
    } catch (err) {
      setGoalError(err instanceof Error ? err.message : 'Unable to save goal.');
    } finally {
      setSavingGoal(false);
    }
  };

  const trackBg = isDark ? 'bg-slate-800' : 'bg-slate-100';

  return (
    <div className="space-y-5">
      {/* Row 1: Monthly Review Velocity Goal + 3-Bullet What Customers Love & What to Fix */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SaasCard isDark={isDark} padding="md" className="lg:col-span-5 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-[#5146E5]/10 text-[#5146E5] flex items-center justify-center shrink-0">
                <Target className="w-4 h-4" />
              </div>
              <div>
                <h3 className={`text-sm font-semibold ${ui.textPrimary}`}>
                  Monthly Google Review Goal
                </h3>
                <p className={`text-[11px] ${ui.textSecondary}`}>
                  Redirects to Google recorded this month
                </p>
              </div>
            </div>

            {canEditGoal && !editingGoal && (
              <button
                type="button"
                onClick={() => {
                  setGoalInput(String(insights.monthlyGoal.target));
                  setGoalError(null);
                  setEditingGoal(true);
                }}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium cursor-pointer ${ui.subtleSurface} ${ui.textPrimary}`}
              >
                <Pencil className="w-3 h-3" />
                <span>Set Goal</span>
              </button>
            )}
          </div>

          {editingGoal ? (
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={5}
                  max={10000}
                  value={goalInput}
                  onChange={(e) => setGoalInput(e.target.value)}
                  className={`w-28 rounded-lg border px-2.5 py-1.5 text-sm font-semibold tabular-nums ${ui.input}`}
                />
                <span className={`text-xs ${ui.textSecondary}`}>redirects / month</span>
                <button
                  type="button"
                  disabled={savingGoal}
                  onClick={handleSaveGoal}
                  className="ml-auto inline-flex items-center gap-1 rounded-lg bg-[#5146E5] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{savingGoal ? 'Saving...' : 'Save'}</span>
                </button>
              </div>
              {goalError && <p className="text-[11px] text-rose-500">{goalError}</p>}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <p className={`text-2xl font-bold tabular-nums ${ui.textPrimary}`}>
                  {insights.monthlyGoal.achievedThisMonth}{' '}
                  <span className={`text-sm font-normal ${ui.textSecondary}`}>
                    / {insights.monthlyGoal.target} Google redirects
                  </span>
                </p>
                <span className="text-xs font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {insights.monthlyGoal.progressPct}%
                </span>
              </div>
              <div className={`h-2.5 w-full rounded-full overflow-hidden ${trackBg}`}>
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#5146E5] to-emerald-500 transition-all duration-300"
                  style={{ width: `${insights.monthlyGoal.progressPct}%` }}
                />
              </div>
              <p className={`text-[11px] ${ui.textSecondary}`}>
                {insights.monthlyGoal.remaining === 0
                  ? 'Monthly target reached — great momentum!'
                  : `${insights.monthlyGoal.remaining} more redirect${insights.monthlyGoal.remaining === 1 ? '' : 's'} to hit your monthly target.`}
              </p>
            </div>
          )}
        </SaasCard>

        <SaasCard isDark={isDark} padding="md" className="lg:col-span-7 space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className={`text-sm font-semibold ${ui.textPrimary}`}>
                What Customers Love &amp; What to Fix
              </h3>
              <p className={`text-[11px] ${ui.textSecondary}`}>
                Instant 3-bullet summary from recent {terminology.summaryScopeLabel}
              </p>
            </div>
          </div>

          <ul className="space-y-2">
            <li className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${ui.subtleSurface} ${ui.textPrimary}`}>
              <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 mr-2 align-middle" />
              {insights.loveAndFix.lovedBullet}
            </li>
            <li className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${ui.subtleSurface} ${ui.textPrimary}`}>
              <span className="inline-block w-2 h-2 rounded-full bg-amber-500 mr-2 align-middle" />
              {insights.loveAndFix.fixBullet}
            </li>
            <li className={`rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed ${ui.subtleSurface} ${ui.textPrimary}`}>
              <span className="inline-block w-2 h-2 rounded-full bg-[#5146E5] mr-2 align-middle" />
              {insights.loveAndFix.tipBullet}
            </li>
          </ul>
        </SaasCard>
      </div>

      {/* Row 2: Top Products / Offerings & Services + Simple Staff Scorecard */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <SaasCard isDark={isDark} padding="none" className="overflow-hidden">
          <div className={`px-5 py-4 border-b ${ui.border} flex items-center justify-between gap-2`}>
            <div className="flex items-center gap-2">
              <Award className="w-4 h-4 text-[#5146E5]" />
              <div>
                <h3 className={`text-sm font-semibold ${ui.textPrimary}`}>
                  {terminology.topSectionTitle}
                </h3>
                <p className={`text-[11px] ${ui.textSecondary}`}>
                  Ranked by Google redirects &amp; customer ratings
                </p>
              </div>
            </div>
            <span className={`text-[11px] font-mono ${ui.textSecondary}`}>
              {insights.topItems.length} tracked
            </span>
          </div>

          {insights.topItems.length === 0 ? (
            <div className="p-6 text-center space-y-1">
              <p className={`text-xs font-medium ${ui.textPrimary}`}>{terminology.emptyMentionsTitle}</p>
              <p className={`text-[11px] ${ui.textSecondary}`}>
                When customers pick items in Ready Drafts or Question Builder, top items rank here automatically.
              </p>
            </div>
          ) : (
            <div className={`divide-y ${ui.divide}`}>
              {insights.topItems.map((item) => (
                <div
                  key={item.name}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className={`font-semibold truncate ${ui.textPrimary}`}>{item.name}</p>
                    <p className={`text-[11px] mt-0.5 ${ui.textSecondary}`}>
                      {item.reviewsGenerated} drafted ·{' '}
                      <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                        {item.googleRedirects} Google
                      </span>
                      {item.negativeCount > 0 && (
                        <span className="text-rose-500 ml-1.5">
                          · {item.negativeCount} flagged
                        </span>
                      )}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    {item.avgRating !== null ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 border border-amber-500/25 px-2.5 py-0.5 text-xs font-semibold text-amber-600 dark:text-amber-300 tabular-nums">
                        <Star className="w-3 h-3 fill-current" />
                        {item.avgRating.toFixed(1)}
                      </span>
                    ) : (
                      <span className={`text-[11px] ${ui.textSecondary}`}>—</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SaasCard>

        <SaasCard isDark={isDark} padding="none" className="overflow-hidden">
          <div className={`px-5 py-4 border-b ${ui.border} flex items-center justify-between gap-2`}>
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#5146E5]" />
              <div>
                <h3 className={`text-sm font-semibold ${ui.textPrimary}`}>
                  Staff Scorecard
                </h3>
                <p className={`text-[11px] ${ui.textSecondary}`}>
                  Average rating (1–5★) &amp; customer mentions from Question Builder
                </p>
              </div>
            </div>
            <span className={`text-[11px] font-mono ${ui.textSecondary}`}>
              {insights.staffScorecard.length} team
            </span>
          </div>

          {insights.staffScorecard.length === 0 ? (
            <div className="p-6 text-center space-y-1">
              <p className={`text-xs font-medium ${ui.textPrimary}`}>No staff members configured yet</p>
              <p className={`text-[11px] ${ui.textSecondary}`}>
                Add staff Name &amp; Role under Staff &amp; Team — they automatically appear in Question Builder and track scores here.
              </p>
            </div>
          ) : (
            <div className={`divide-y ${ui.divide}`}>
              {insights.staffScorecard.map((staff) => (
                <div
                  key={staff.name}
                  className="px-5 py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-[#5146E5]/10 text-[#5146E5] flex items-center justify-center font-bold text-xs shrink-0">
                      {staff.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className={`font-semibold truncate ${ui.textPrimary}`}>
                        {staff.name}
                        {staff.role && (
                          <span className={`font-normal ml-1 ${ui.textSecondary}`}>
                            · {staff.role}
                          </span>
                        )}
                      </p>
                      <p className={`text-[11px] mt-0.5 ${ui.textSecondary}`}>
                        {staff.mentions} mention{staff.mentions === 1 ? '' : 's'}
                        {staff.mentions > 0 && (
                          <>
                            {' · '}
                            <span className="text-emerald-600 dark:text-emerald-400">
                              +{staff.positiveCount} pos
                            </span>
                            {staff.negativeCount > 0 && (
                              <span className="text-rose-500 ml-1">
                                · -{staff.negativeCount} neg
                              </span>
                            )}
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    {staff.avgRating !== null ? (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                          staff.avgRating < 3.5
                            ? 'bg-rose-500/10 border-rose-500/25 text-rose-600 dark:text-rose-300'
                            : 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600 dark:text-emerald-300'
                        }`}
                      >
                        <Star className="w-3 h-3 fill-current" />
                        {staff.avgRating.toFixed(1)}
                      </span>
                    ) : (
                      <span className={`text-[11px] ${ui.textSecondary}`}>No ratings yet</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SaasCard>
      </div>

      {/* Row 3: Language Breakdown (%) + Peak Hours / Busy Day Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <SaasCard isDark={isDark} padding="md" className="lg:col-span-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#5146E5]" />
            <div>
              <h3 className={`text-sm font-semibold ${ui.textPrimary}`}>
                Language Breakdown
              </h3>
              <p className={`text-[11px] ${ui.textSecondary}`}>
                Share of customer reviews by selected language
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            {insights.languageBreakdown.map((lang) => (
              <div key={lang.code} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span lang={lang.code} className={`font-medium ${ui.textPrimary}`}>
                    {lang.label}
                  </span>
                  <span className={`font-mono text-[11px] tabular-nums ${ui.textSecondary}`}>
                    {lang.pct}% ({lang.count}d · {lang.redirects}g)
                  </span>
                </div>
                <div className={`h-2 rounded-full overflow-hidden ${trackBg}`}>
                  <div
                    className="h-full rounded-full bg-[#5146E5]"
                    style={{ width: `${lang.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </SaasCard>

        <SaasCard isDark={isDark} padding="md" className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#5146E5]" />
              <div>
                <h3 className={`text-sm font-semibold ${ui.textPrimary}`}>
                  Peak Hours &amp; Busy Days
                </h3>
                <p className={`text-[11px] ${ui.textSecondary}`}>
                  When customers scan your QR code most
                </p>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#5146E5]/10 px-2.5 py-1 text-[11px] font-semibold text-[#5146E5]">
              <TrendingUp className="w-3 h-3" />
              Peak: {insights.peakHeatmap.peakLabel}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center">
            {insights.peakHeatmap.byDay.map((d) => (
              <div
                key={d.dayLabel}
                className={`rounded-xl border p-2 flex flex-col items-center gap-1.5 ${ui.subtleSurface}`}
              >
                <span className={`text-[10px] font-semibold ${ui.textSecondary}`}>
                  {d.dayLabel}
                </span>
                <div className={`w-full h-10 rounded-md flex items-end overflow-hidden p-0.5 ${trackBg}`}>
                  <div
                    className="w-full rounded-sm bg-[#5146E5] transition-all"
                    style={{
                      height: `${Math.max(d.count > 0 ? 18 : 4, d.pct)}%`,
                      opacity: d.count > 0 ? Math.max(0.35, d.pct / 100) : 0.15,
                    }}
                  />
                </div>
                <span className={`text-[11px] font-mono tabular-nums font-semibold ${ui.textPrimary}`}>
                  {d.count}
                </span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {insights.peakHeatmap.bySlot.map((slot) => (
              <div
                key={slot.id}
                className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-xs ${ui.subtleSurface}`}
              >
                <div className="min-w-0">
                  <p className={`font-semibold truncate ${ui.textPrimary}`}>{slot.label}</p>
                  <p className={`text-[10px] ${ui.textSecondary}`}>{slot.rangeLabel}</p>
                </div>
                <span className={`font-mono text-xs font-bold tabular-nums ${ui.textPrimary}`}>
                  {slot.count}
                </span>
              </div>
            ))}
          </div>
        </SaasCard>
      </div>

      {/* Row 4: Voice-to-Review Performance & Latency Telemetry */}
      <SaasCard isDark={isDark} padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div>
              <h3 className={`text-sm font-semibold ${ui.textPrimary}`}>
                AI Voice-to-Review Performance
              </h3>
              <p className={`text-[11px] ${ui.textSecondary}`}>
                Voice sessions, recordings, speech transcriptions, generation speed &amp; Google clicks
              </p>
            </div>
          </div>
          {insights.voiceMetrics.aiFailures > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
              {insights.voiceMetrics.aiFailures} fallback{insights.voiceMetrics.aiFailures > 1 ? 's' : ''}
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {[
            { label: 'Voice Sessions', val: insights.voiceMetrics.totalSessions },
            { label: 'Recordings', val: insights.voiceMetrics.successfulRecordings },
            { label: 'Transcriptions', val: insights.voiceMetrics.successfulTranscriptions },
            { label: 'Reviews Ready', val: insights.voiceMetrics.reviewsGenerated },
            { label: 'Copied / Clicked', val: insights.voiceMetrics.reviewsCopiedAndLinksClicked },
            { label: 'Avg Rec Time', val: `${insights.voiceMetrics.avgRecordingSec}s` },
            {
              label: 'Avg Gen Speed',
              val:
                insights.voiceMetrics.avgGenerationMs > 0
                  ? `${(insights.voiceMetrics.avgGenerationMs / 1000).toFixed(1)}s`
                  : '—',
            },
            {
              label: 'P95 Gen Speed',
              val:
                insights.voiceMetrics.p95GenerationMs > 0
                  ? `${(insights.voiceMetrics.p95GenerationMs / 1000).toFixed(1)}s`
                  : '—',
            },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`rounded-xl border px-3 py-2.5 ${ui.subtleSurface}`}
            >
              <p className={`text-[10px] font-medium truncate ${ui.textSecondary}`}>{stat.label}</p>
              <p className={`font-mono text-sm font-bold tabular-nums mt-0.5 ${ui.textPrimary}`}>
                {stat.val}
              </p>
            </div>
          ))}
        </div>

        {insights.voiceMetrics.emotions.length > 0 && (
          <div className="space-y-2 pt-1">
            <p className={`text-[11px] font-semibold ${ui.textSecondary}`}>
              Detected Customer Voice Emotions
            </p>
            <div className="flex flex-wrap gap-2">
              {insights.voiceMetrics.emotions.map((emo) => (
                <span
                  key={emo.key}
                  className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${ui.subtleSurface} ${ui.textPrimary}`}
                >
                  <span>{emo.label}</span>
                  <span className="font-mono text-[11px] font-bold tabular-nums opacity-70">
                    {emo.count}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}

        <p className={`text-[11px] ${ui.textSecondary}`}>
          Note: Copied reviews and Google review link clicks indicate customer handoff only and do not confirm that a review was published on Google.
        </p>
      </SaasCard>
    </div>
  );
}
