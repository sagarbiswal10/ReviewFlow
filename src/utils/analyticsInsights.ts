import type { Business, PublicProfile, ReviewEvent, ReviewLanguage } from '../types';
import { getAllowedLanguagesForTier, getTimestampMs, sanitizePackageTier } from './domainHelpers';

export interface DishOrServiceStat {
  name: string;
  kind: 'product' | 'service' | 'item';
  reviewsGenerated: number;
  googleRedirects: number;
  avgRating: number | null;
  ratingCount: number;
  positiveCount: number;
  negativeCount: number;
}

export interface StaffScorecardItem {
  name: string;
  role: string;
  mentions: number;
  googleRedirects: number;
  avgRating: number | null;
  ratingCount: number;
  positiveCount: number;
  neutralCount: number;
  negativeCount: number;
}

export interface LanguageBreakdownStat {
  code: ReviewLanguage;
  label: string;
  count: number;
  redirects: number;
  pct: number;
}

export interface PeakHeatmapSummary {
  totalDatedEvents: number;
  peakLabel: string;
  byDay: Array<{ dayIndex: number; dayLabel: string; count: number; pct: number }>;
  bySlot: Array<{ id: string; label: string; rangeLabel: string; count: number; pct: number }>;
}

export interface MonthlyVelocityGoalStats {
  target: number;
  achievedThisMonth: number;
  remaining: number;
  progressPct: number;
}

export interface LoveAndFixSummary {
  lovedBullet: string;
  fixBullet: string;
  tipBullet: string;
  bullets: string[];
}

export interface VoiceAnalyticsMetrics {
  totalSessions: number;
  successfulRecordings: number;
  successfulTranscriptions: number;
  reviewsGenerated: number;
  reviewsCopiedAndLinksClicked: number;
  aiFailures: number;
  avgRecordingSec: number;
  avgGenerationMs: number;
  p95GenerationMs: number;
  languages: Array<{ code: ReviewLanguage; label: string; count: number }>;
  emotions: Array<{ key: string; label: string; count: number }>;
}

export interface BusinessAnalyticsInsights {
  monthlyGoal: MonthlyVelocityGoalStats;
  topItems: DishOrServiceStat[];
  staffScorecard: StaffScorecardItem[];
  languageBreakdown: LanguageBreakdownStat[];
  peakHeatmap: PeakHeatmapSummary;
  loveAndFix: LoveAndFixSummary;
  voiceMetrics: VoiceAnalyticsMetrics;
}

export interface OfferingTerminology {
  topSectionTitle: string;
  emptyMentionsTitle: string;
  pluralNoun: string;
  singularNoun: string;
  summaryScopeLabel: string;
  adminScorecardSubtitle: string;
}

export function getOfferingTerminology(
  category?: string,
  subcategoryName?: string,
): OfferingTerminology {
  const hay = `${category || ''} ${subcategoryName || ''}`.toLowerCase();
  if (/restaurant|fast food|street food|cafe|café|bakery|shawarma|pizza|burger|food|sweet|dhaba/.test(hay)) {
    return {
      topSectionTitle: 'Top Dishes & Drinks',
      emptyMentionsTitle: 'No dish or drink mentions yet',
      pluralNoun: 'dishes',
      singularNoun: 'dish',
      summaryScopeLabel: 'ratings, dishes, staff & scans',
      adminScorecardSubtitle: 'Full Dish, Staff, Language, Peak Hours & Monthly Goal Insights',
    };
  }
  if (/hair salon|beauty salon|salon|parlour|parlor|barber|spa|wellness/.test(hay)) {
    return {
      topSectionTitle: 'Top Treatments & Services',
      emptyMentionsTitle: 'No treatment or service mentions yet',
      pluralNoun: 'treatments',
      singularNoun: 'treatment',
      summaryScopeLabel: 'ratings, treatments, staff & scans',
      adminScorecardSubtitle: 'Full Treatment, Staff, Language, Peak Hours & Monthly Goal Insights',
    };
  }
  if (/gym|fitness|yoga|crossfit|pilates/.test(hay)) {
    return {
      topSectionTitle: 'Top Programs & Services',
      emptyMentionsTitle: 'No program or service mentions yet',
      pluralNoun: 'programs',
      singularNoun: 'program',
      summaryScopeLabel: 'ratings, programs, staff & scans',
      adminScorecardSubtitle: 'Full Program, Staff, Language, Peak Hours & Monthly Goal Insights',
    };
  }
  return {
    topSectionTitle: 'Top Products & Services',
    emptyMentionsTitle: 'No product or service mentions yet',
    pluralNoun: 'products',
    singularNoun: 'product',
    summaryScopeLabel: 'ratings, products, staff & scans',
    adminScorecardSubtitle: 'Full Product, Staff, Language, Peak Hours & Monthly Goal Insights',
  };
}

const DEFAULT_MONTHLY_REDIRECT_GOAL = 50;

export function getMonthlyRedirectGoal(
  business: Pick<Business, 'customAttributes'> | Pick<PublicProfile, 'customAttributes'> | null | undefined,
): number {
  const raw = business?.customAttributes?.monthlyRedirectGoal;
  const parsed = Number.parseInt(String(raw ?? '').trim(), 10);
  if (!Number.isFinite(parsed) || parsed < 5) return DEFAULT_MONTHLY_REDIRECT_GOAL;
  return Math.min(10000, Math.round(parsed));
}

export function buildMonthlyGoalCustomAttributesPatch(
  business: Pick<Business, 'customAttributes'>,
  nextGoal: number,
): Record<string, string> {
  const clamped = Math.max(5, Math.min(10000, Math.round(Number.isFinite(nextGoal) ? nextGoal : DEFAULT_MONTHLY_REDIRECT_GOAL)));
  return {
    ...(business.customAttributes || {}),
    monthlyRedirectGoal: String(clamped),
  };
}

const SYSTEM_HIGHLIGHT_PATTERNS = [
  /^instant-ai-draft$/i,
  /^dynamic-review-composer$/i,
  /^voice-/i,
  /^mode:\s*/i,
  /^draft option\s*#?\d*$/i,
  /^stand:\s*/i,
  /^rating:\s*/i,
  /^staff:\s*/i,
  /^source:\s*/i,
];

function isSystemHighlight(tag: string): boolean {
  const t = tag.trim();
  if (!t) return true;
  return SYSTEM_HIGHLIGHT_PATTERNS.some((re) => re.test(t));
}

function extractRatingFromEvent(ev: ReviewEvent): number | null {
  if (Array.isArray(ev.selectedHighlights)) {
    for (const h of ev.selectedHighlights) {
      const m = h.trim().match(/^rating:\s*([1-5](?:\.\d+)?)/i);
      if (m) {
        const val = Number.parseFloat(m[1]);
        if (Number.isFinite(val) && val >= 1 && val <= 5) return val;
      }
    }
  }
  const s = (ev.sentiment || '').toLowerCase();
  if (s === 'positive' || s === 'very_good' || s === 'excellent') return 5;
  if (s === 'good') return 4;
  if (s === 'neutral' || s === 'average' || s === 'mixed') return 3;
  if (s === 'negative' || s === 'poor') return 1.5;
  return null;
}

function classifySentimentBucket(ev: ReviewEvent, rating: number | null): 'positive' | 'neutral' | 'negative' {
  const s = (ev.sentiment || '').toLowerCase();
  if (s === 'negative' || s === 'poor') return 'negative';
  if (s === 'neutral' || s === 'average' || s === 'mixed') return 'neutral';
  if (s === 'positive' || s === 'excellent' || s === 'very_good' || s === 'good') return 'positive';
  if (rating !== null) {
    if (rating >= 4) return 'positive';
    if (rating >= 2.5) return 'neutral';
    return 'negative';
  }
  return 'positive';
}

function normalizeStaffDisplayName(raw: string): string {
  const stripped = raw.replace(/^staff:\s*/i, '').trim();
  const dashSplit = stripped.split(/\s+(?:—|·|-)\s+/);
  return dashSplit[0].trim();
}

const LANG_DISPLAY_LABELS: Record<ReviewLanguage, string> = {
  en: 'English',
  hi: 'हिंदी (Hindi)',
  mr: 'मराठी (Marathi)',
  hinglish: 'Hinglish',
};

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const TIME_SLOTS = [
  { id: 'morning', label: 'Morning', rangeLabel: '6–11 AM', startHour: 6, endHour: 11 },
  { id: 'afternoon', label: 'Afternoon', rangeLabel: '12–4 PM', startHour: 12, endHour: 16 },
  { id: 'evening', label: 'Evening', rangeLabel: '5–8 PM', startHour: 17, endHour: 20 },
  { id: 'night', label: 'Night', rangeLabel: '9 PM–5 AM', startHour: 21, endHour: 5 },
] as const;

function matchesTimeSlot(hour: number, slotId: (typeof TIME_SLOTS)[number]['id']): boolean {
  if (slotId === 'morning') return hour >= 6 && hour <= 11;
  if (slotId === 'afternoon') return hour >= 12 && hour <= 16;
  if (slotId === 'evening') return hour >= 17 && hour <= 20;
  return hour >= 21 || hour <= 5;
}

/**
 * Computes simplified Business Intelligence & Analytics summaries from live events
 * and business configuration (Goal progress, Top Dishes/Services, Staff Scorecard,
 * Language Breakdown, Peak Hours Heatmap, and 3-Bullet Love/Fix Summary).
 */
export function computeBusinessAnalyticsInsights(
  allBusinessEvents: ReviewEvent[],
  business: Pick<
    Business,
    'id' | 'packageTier' | 'productsOffered' | 'servicesOffered' | 'publicStaffOptions' | 'customAttributes'
  > & Partial<Pick<Business, 'category' | 'subcategoryName'>>,
  periodEvents: ReviewEvent[] = allBusinessEvents,
  options: { nowMs?: number } = {},
): BusinessAnalyticsInsights {
  const now = new Date(options.nowMs ?? Date.now());
  const monthStartMs = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const monthEndMs = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999).getTime();

  // 1. Monthly Review Velocity Goal
  const goalTarget = getMonthlyRedirectGoal(business);
  let achievedThisMonth = 0;
  for (const ev of allBusinessEvents) {
    if (ev.eventType !== 'copy_redirect') continue;
    const ms = getTimestampMs(ev.createdAt);
    if (ms >= monthStartMs && ms <= monthEndMs) {
      achievedThisMonth += 1;
    }
  }
  const monthlyGoal: MonthlyVelocityGoalStats = {
    target: goalTarget,
    achievedThisMonth,
    remaining: Math.max(0, goalTarget - achievedThisMonth),
    progressPct: Math.min(100, Math.round((achievedThisMonth / Math.max(1, goalTarget)) * 100)),
  };

  // Build known catalogue lookups for accurate Dish/Service vs Staff classification
  const productLookup = new Map<string, string>();
  for (const p of business.productsOffered || []) {
    const clean = p.trim();
    if (clean) productLookup.set(clean.toLowerCase(), clean);
  }
  const serviceLookup = new Map<string, string>();
  for (const s of business.servicesOffered || []) {
    const clean = s.trim();
    if (clean) serviceLookup.set(clean.toLowerCase(), clean);
  }

  const staffMap = new Map<
    string,
    {
      name: string;
      role: string;
      mentions: number;
      googleRedirects: number;
      ratingSum: number;
      ratingCount: number;
      positiveCount: number;
      neutralCount: number;
      negativeCount: number;
    }
  >();

  for (const st of business.publicStaffOptions || []) {
    const cleanName = (st.fullName || '').trim();
    if (!cleanName) continue;
    staffMap.set(cleanName.toLowerCase(), {
      name: cleanName,
      role: (st.designation || '').trim(),
      mentions: 0,
      googleRedirects: 0,
      ratingSum: 0,
      ratingCount: 0,
      positiveCount: 0,
      neutralCount: 0,
      negativeCount: 0,
    });
  }

  const itemMap = new Map<
    string,
    {
      name: string;
      kind: 'product' | 'service' | 'item';
      reviewsGenerated: number;
      googleRedirects: number;
      ratingSum: number;
      ratingCount: number;
      positiveCount: number;
      negativeCount: number;
    }
  >();

  // Pre-seed known products/services cleanly? No — only show items that actually have mentions,
  // or keep ranked active items first so owners immediately see what's getting reviews!
  const nonItemAspectMap = new Map<string, { label: string; positive: number; negative: number }>();

  // Avoid double-counting rating/mentions for same session across generate + copy_redirect where possible,
  // while tracking distinct reviewsGenerated and googleRedirects accurately.
  const reviewedSessionKeys = new Set<string>();

  for (const ev of periodEvents) {
    if (ev.eventType !== 'generate' && ev.eventType !== 'copy_redirect') continue;
    const rating = extractRatingFromEvent(ev);
    const sentimentBucket = classifySentimentBucket(ev, rating);
    const highlights = Array.isArray(ev.selectedHighlights) ? ev.selectedHighlights : [];
    const sessionKey = ev.sessionId ? `${ev.sessionId}` : ev.id;
    const isFirstReviewMetricsForSession =
      ev.eventType === 'generate' || !reviewedSessionKeys.has(sessionKey);
    if (ev.eventType === 'generate') {
      reviewedSessionKeys.add(sessionKey);
    }

    const seenStaffThisEvent = new Set<string>();
    const seenItemsThisEvent = new Set<string>();

    for (const rawHighlight of highlights) {
      const tag = rawHighlight.trim();
      if (!tag) continue;

      // Staff attribution (`Staff: Rahul` or matching known staff option like `Rahul — Barista`)
      const lowerTag = tag.toLowerCase();
      if (lowerTag.startsWith('staff:')) {
        const cleanStaff = normalizeStaffDisplayName(tag);
        if (cleanStaff && !/whole team|not sure/i.test(cleanStaff)) {
          const staffKey = cleanStaff.toLowerCase();
          if (!seenStaffThisEvent.has(staffKey)) {
            seenStaffThisEvent.add(staffKey);
            const cur = staffMap.get(staffKey) ?? {
              name: cleanStaff,
              role: '',
              mentions: 0,
              googleRedirects: 0,
              ratingSum: 0,
              ratingCount: 0,
              positiveCount: 0,
              neutralCount: 0,
              negativeCount: 0,
            };
            if (isFirstReviewMetricsForSession) {
              cur.mentions += 1;
              if (rating !== null) {
                cur.ratingSum += rating;
                cur.ratingCount += 1;
              }
              if (sentimentBucket === 'positive') cur.positiveCount += 1;
              else if (sentimentBucket === 'neutral') cur.neutralCount += 1;
              else cur.negativeCount += 1;
            }
            if (ev.eventType === 'copy_redirect') {
              cur.googleRedirects += 1;
            }
            staffMap.set(staffKey, cur);
          }
        }
        continue;
      }

      const candidateName = normalizeStaffDisplayName(tag);
      const staffMatchKey = candidateName.toLowerCase();
      if (staffMap.has(staffMatchKey) && !/whole team|not sure/i.test(candidateName)) {
        if (!seenStaffThisEvent.has(staffMatchKey)) {
          seenStaffThisEvent.add(staffMatchKey);
          const cur = staffMap.get(staffMatchKey)!;
          if (isFirstReviewMetricsForSession) {
            cur.mentions += 1;
            if (rating !== null) {
              cur.ratingSum += rating;
              cur.ratingCount += 1;
            }
            if (sentimentBucket === 'positive') cur.positiveCount += 1;
            else if (sentimentBucket === 'neutral') cur.neutralCount += 1;
            else cur.negativeCount += 1;
          }
          if (ev.eventType === 'copy_redirect') {
            cur.googleRedirects += 1;
          }
        }
        continue;
      }

      if (isSystemHighlight(tag)) continue;

      const prodName = productLookup.get(lowerTag);
      const svcName = serviceLookup.get(lowerTag);
      if (prodName || svcName || productLookup.size + serviceLookup.size === 0) {
        const displayName = prodName || svcName || tag;
        const kind: 'product' | 'service' | 'item' = prodName
          ? 'product'
          : svcName
            ? 'service'
            : 'item';
        const itemKey = displayName.toLowerCase();
        if (!seenItemsThisEvent.has(itemKey)) {
          seenItemsThisEvent.add(itemKey);
          const cur = itemMap.get(itemKey) ?? {
            name: displayName,
            kind,
            reviewsGenerated: 0,
            googleRedirects: 0,
            ratingSum: 0,
            ratingCount: 0,
            positiveCount: 0,
            negativeCount: 0,
          };
          if (ev.eventType === 'generate') cur.reviewsGenerated += 1;
          if (ev.eventType === 'copy_redirect') cur.googleRedirects += 1;
          if (isFirstReviewMetricsForSession) {
            if (rating !== null) {
              cur.ratingSum += rating;
              cur.ratingCount += 1;
            }
            if (sentimentBucket === 'positive') cur.positiveCount += 1;
            else if (sentimentBucket === 'negative') cur.negativeCount += 1;
          }
          itemMap.set(itemKey, cur);
        }
      } else if (!/^[1-5]\s*★/.test(tag)) {
        // Experience / quality aspect tag (e.g. "Quick service", "Weekend wait time")
        const curAspect = nonItemAspectMap.get(lowerTag) ?? {
          label: tag,
          positive: 0,
          negative: 0,
        };
        if (isFirstReviewMetricsForSession) {
          if (sentimentBucket === 'negative') curAspect.negative += 1;
          else if (sentimentBucket === 'positive') curAspect.positive += 1;
        }
        nonItemAspectMap.set(lowerTag, curAspect);
      }
    }
  }

  const topItems: DishOrServiceStat[] = Array.from(itemMap.values())
    .map((row) => ({
      name: row.name,
      kind: row.kind,
      reviewsGenerated: row.reviewsGenerated,
      googleRedirects: row.googleRedirects,
      avgRating:
        row.ratingCount > 0 ? Math.round((row.ratingSum / row.ratingCount) * 10) / 10 : null,
      ratingCount: row.ratingCount,
      positiveCount: row.positiveCount,
      negativeCount: row.negativeCount,
    }))
    .sort(
      (a, b) =>
        b.googleRedirects - a.googleRedirects ||
        b.reviewsGenerated - a.reviewsGenerated ||
        (b.avgRating ?? 0) - (a.avgRating ?? 0),
    )
    .slice(0, 8);

  const staffScorecard: StaffScorecardItem[] = Array.from(staffMap.values())
    .map((st) => ({
      name: st.name,
      role: st.role,
      mentions: st.mentions,
      googleRedirects: st.googleRedirects,
      avgRating: st.ratingCount > 0 ? Math.round((st.ratingSum / st.ratingCount) * 10) / 10 : null,
      ratingCount: st.ratingCount,
      positiveCount: st.positiveCount,
      neutralCount: st.neutralCount,
      negativeCount: st.negativeCount,
    }))
    .sort((a, b) => b.mentions - a.mentions || (b.avgRating ?? 0) - (a.avgRating ?? 0));

  // 4. Language Breakdown (%)
  const pkgTier = sanitizePackageTier(business.packageTier);
  const allowedLangs = getAllowedLanguagesForTier(pkgTier);
  const langCounts: Record<ReviewLanguage, { count: number; redirects: number }> = {
    en: { count: 0, redirects: 0 },
    hi: { count: 0, redirects: 0 },
    mr: { count: 0, redirects: 0 },
    hinglish: { count: 0, redirects: 0 },
  };
  let totalLangSamples = 0;
  for (const ev of periodEvents) {
    if (ev.eventType !== 'generate' && ev.eventType !== 'copy_redirect') continue;
    const code = ev.language;
    if (code === 'en' || code === 'hi' || code === 'mr' || code === 'hinglish') {
      if (ev.eventType === 'generate') {
        langCounts[code].count += 1;
        totalLangSamples += 1;
      } else {
        langCounts[code].redirects += 1;
        if (totalLangSamples === 0) totalLangSamples += 1;
      }
    }
  }
  const effectiveLangTotal = Math.max(
    1,
    allowedLangs.reduce((sum, code) => sum + langCounts[code].count + langCounts[code].redirects, 0),
  );
  const hasAnyLangData = allowedLangs.some(
    (c) => langCounts[c].count > 0 || langCounts[c].redirects > 0,
  );
  const languageBreakdown: LanguageBreakdownStat[] = allowedLangs.map((code) => {
    const count = langCounts[code].count;
    const redirects = langCounts[code].redirects;
    const combined = count + redirects;
    return {
      code,
      label: LANG_DISPLAY_LABELS[code],
      count,
      redirects,
      pct: hasAnyLangData ? Math.round((combined / effectiveLangTotal) * 100) : 0,
    };
  });

  // 5. Peak Hours / Busy Day Heatmap (using scan events first, falling back to all dated events)
  const scanDatedEvents = periodEvents.filter(
    (ev) => ev.eventType === 'scan' && getTimestampMs(ev.createdAt) > 0,
  );
  const heatmapSource =
    scanDatedEvents.length > 0
      ? scanDatedEvents
      : periodEvents.filter((ev) => getTimestampMs(ev.createdAt) > 0);

  const dayTotals = Array.from({ length: 7 }, () => 0);
  const slotTotals: Record<string, number> = {
    morning: 0,
    afternoon: 0,
    evening: 0,
    night: 0,
  };

  for (const ev of heatmapSource) {
    const ms = getTimestampMs(ev.createdAt);
    if (!ms) continue;
    const d = new Date(ms);
    dayTotals[d.getDay()] += 1;
    const hr = d.getHours();
    for (const slot of TIME_SLOTS) {
      if (matchesTimeSlot(hr, slot.id)) {
        slotTotals[slot.id] += 1;
        break;
      }
    }
  }

  const maxDayCount = Math.max(1, ...dayTotals);
  // Display Mon..Sun order for crisp week readability
  const monToSunIndices = [1, 2, 3, 4, 5, 6, 0];
  const byDay = monToSunIndices.map((dayIdx) => ({
    dayIndex: dayIdx,
    dayLabel: DAY_LABELS[dayIdx],
    count: dayTotals[dayIdx],
    pct: heatmapSource.length > 0 ? Math.round((dayTotals[dayIdx] / maxDayCount) * 100) : 0,
  }));

  const maxSlotCount = Math.max(1, ...Object.values(slotTotals));
  const bySlot = TIME_SLOTS.map((slot) => ({
    id: slot.id,
    label: slot.label,
    rangeLabel: slot.rangeLabel,
    count: slotTotals[slot.id] || 0,
    pct:
      heatmapSource.length > 0
        ? Math.round(((slotTotals[slot.id] || 0) / maxSlotCount) * 100)
        : 0,
  }));

  let peakLabel = 'Not enough scan timing data yet';
  if (heatmapSource.length > 0) {
    const topDay = [...byDay].sort((a, b) => b.count - a.count)[0];
    const topSlot = [...bySlot].sort((a, b) => b.count - a.count)[0];
    if (topDay && topSlot && topDay.count > 0) {
      peakLabel = `${topDay.dayLabel} · ${topSlot.rangeLabel}`;
    }
  }

  // 6. 3-Bullet "What Customers Love & What to Fix" Takeaway Summary
  const topLovedItem = topItems.find((i) => i.positiveCount > 0 || i.googleRedirects > 0);
  const topLovedStaff = staffScorecard.find(
    (s) => s.mentions > 0 && (s.avgRating === null || s.avgRating >= 4),
  );
  const topLovedAspect = Array.from(nonItemAspectMap.values()).sort(
    (a, b) => b.positive - a.positive,
  )[0];

  const loveParts: string[] = [];
  if (topLovedItem) {
    loveParts.push(
      `${topLovedItem.name} (${topLovedItem.googleRedirects > 0 ? `${topLovedItem.googleRedirects} Google redirects` : `${topLovedItem.reviewsGenerated} reviews`}${topLovedItem.avgRating ? `, ${topLovedItem.avgRating}★` : ''})`,
    );
  }
  if (topLovedStaff) {
    loveParts.push(
      `${topLovedStaff.name}${topLovedStaff.role ? ` (${topLovedStaff.role})` : ''} at ${topLovedStaff.avgRating ?? '5'}★`,
    );
  }
  if (loveParts.length === 0 && topLovedAspect && topLovedAspect.positive > 0) {
    loveParts.push(`${topLovedAspect.label} (${topLovedAspect.positive} positive mentions)`);
  }

  const terminology = getOfferingTerminology(business.category, business.subcategoryName);
  const lovedBullet =
    loveParts.length > 0
      ? `Loved: Customers highlight ${loveParts.join(' and ')}.`
      : `Loved: Share your QR stand with customers to start surfacing top-loved ${terminology.pluralNoun} and staff.`;

  const flaggedItem = topItems.find((i) => i.negativeCount > 0);
  const flaggedStaff = staffScorecard.find(
    (s) => s.negativeCount > 0 || (s.avgRating !== null && s.avgRating < 3.5),
  );
  const flaggedAspect = Array.from(nonItemAspectMap.values())
    .filter((a) => a.negative > 0)
    .sort((a, b) => b.negative - a.negative)[0];

  const fixParts: string[] = [];
  if (flaggedItem) {
    fixParts.push(`${flaggedItem.name} (${flaggedItem.negativeCount} low-rating mention${flaggedItem.negativeCount > 1 ? 's' : ''})`);
  }
  if (flaggedStaff) {
    fixParts.push(
      `${flaggedStaff.name} (${flaggedStaff.avgRating ?? 'low'}★ · ${flaggedStaff.negativeCount} flagged)`,
    );
  }
  if (flaggedAspect && fixParts.length === 0) {
    fixParts.push(`${flaggedAspect.label} (${flaggedAspect.negative}× flagged)`);
  }

  const fixBullet =
    fixParts.length > 0
      ? `Watch out: Review feedback flagged ${fixParts.join(', ')} — check operations or training.`
      : periodEvents.length > 0
        ? 'Watch out: Zero recurring negative flags detected in this period.'
        : 'Watch out: Negative/average feedback flags will appear here automatically to help catch issues early.';

  const topLang = [...languageBreakdown].sort((a, b) => b.pct - a.pct)[0];
  const tipParts: string[] = [];
  if (heatmapSource.length > 0) {
    tipParts.push(`Peak QR traffic is ${peakLabel}`);
  }
  if (hasAnyLangData && topLang && topLang.pct > 0) {
    tipParts.push(`${topLang.pct}% of reviewers prefer ${topLang.label}`);
  }
  const tipBullet =
    tipParts.length > 0
      ? `Timing & Language: ${tipParts.join('; ')} — keep QR stands visible during this window.`
      : `Goal Focus: Aiming for ${monthlyGoal.target} Google redirects this month (${monthlyGoal.achievedThisMonth} completed so far).`;

  // 7. Voice-to-Review Analytics & Performance Telemetry
  let voiceSessions = 0;
  let successfulRecordings = 0;
  let successfulTranscriptions = 0;
  let voiceReviewsGenerated = 0;
  let voiceCopiedAndClicks = 0;
  let voiceAiFailures = 0;
  const recordingMsSamples: number[] = [];
  const generationMsSamples: number[] = [];
  const voiceLangCounts = new Map<ReviewLanguage, number>([
    ['en', 0],
    ['hi', 0],
    ['mr', 0],
    ['hinglish', 0],
  ]);
  const VOICE_EMOTION_LABELS: Record<string, string> = {
    excited_delighted: 'Excited & Happy',
    warm_grateful: 'Warm & Grateful',
    calm_satisfied: 'Calm & Satisfied',
    mixed_honest: 'Mixed & Honest',
    disappointed_frustrated: 'Frustrated / Disappointed',
    neutral_factual: 'Neutral & Direct',
  };
  const voiceEmotionCounts = new Map<string, number>();

  for (const ev of periodEvents) {
    const highlights = Array.isArray(ev.selectedHighlights) ? ev.selectedHighlights : [];
    const isVoiceEv =
      ev.reviewStyle === 'voice_review' ||
      highlights.some((h) => /^voice-/i.test(h));
    if (!isVoiceEv) continue;

    const sentimentLower = (ev.sentiment || '').toLowerCase();
    if (ev.eventType === 'form_start') {
      if (sentimentLower === 'voice_recorded' || highlights.includes('voice-recorded')) {
        successfulRecordings += 1;
      } else if (sentimentLower === 'voice_transcribed' || highlights.includes('voice-transcribed')) {
        successfulTranscriptions += 1;
      } else {
        voiceSessions += 1;
      }
    } else if (ev.eventType === 'generate') {
      voiceReviewsGenerated += 1;
      const evLang: ReviewLanguage =
        ev.language === 'hi' || ev.language === 'mr' || ev.language === 'hinglish'
          ? ev.language
          : 'en';
      voiceLangCounts.set(evLang, (voiceLangCounts.get(evLang) || 0) + 1);
      if (highlights.includes('voice-ai-fallback')) {
        voiceAiFailures += 1;
      }
      for (const h of highlights) {
        const emoMatch = h.match(/^voice-emotion:([a-z0-9_]+)$/i);
        if (emoMatch) {
          const emoKey = emoMatch[1].toLowerCase();
          voiceEmotionCounts.set(emoKey, (voiceEmotionCounts.get(emoKey) || 0) + 1);
        }
      }
    } else if (ev.eventType === 'copy_redirect') {
      voiceCopiedAndClicks += 1;
    }

    for (const h of highlights) {
      const recMatch = h.match(/^voice-rec-ms:(\d+)$/);
      if (recMatch) {
        const ms = Number.parseInt(recMatch[1], 10);
        if (Number.isFinite(ms) && ms > 0) recordingMsSamples.push(ms);
      }
      const genMatch = h.match(/^voice-gen-ms:(\d+)$/);
      if (genMatch) {
        const ms = Number.parseInt(genMatch[1], 10);
        if (Number.isFinite(ms) && ms >= 0) generationMsSamples.push(ms);
      }
    }
  }

  const avgRecordingSec =
    recordingMsSamples.length > 0
      ? Math.round(
          recordingMsSamples.reduce((sum, v) => sum + v, 0) /
            recordingMsSamples.length /
            1000,
        )
      : 0;
  const avgGenerationMs =
    generationMsSamples.length > 0
      ? Math.round(
          generationMsSamples.reduce((sum, v) => sum + v, 0) /
            generationMsSamples.length,
        )
      : 0;
  const sortedGenMs = [...generationMsSamples].sort((a, b) => a - b);
  const p95GenerationMs =
    sortedGenMs.length > 0
      ? sortedGenMs[Math.min(sortedGenMs.length - 1, Math.floor(0.95 * (sortedGenMs.length - 1)))]
      : 0;

  const voiceMetrics: VoiceAnalyticsMetrics = {
    totalSessions: voiceSessions,
    successfulRecordings,
    successfulTranscriptions,
    reviewsGenerated: voiceReviewsGenerated,
    reviewsCopiedAndLinksClicked: voiceCopiedAndClicks,
    aiFailures: voiceAiFailures,
    avgRecordingSec,
    avgGenerationMs,
    p95GenerationMs,
    languages: (['en', 'hi', 'mr', 'hinglish'] as ReviewLanguage[]).map((code) => ({
      code,
      label: LANG_DISPLAY_LABELS[code],
      count: voiceLangCounts.get(code) || 0,
    })),
    emotions: Array.from(voiceEmotionCounts.entries())
      .map(([key, count]) => ({
        key,
        label: VOICE_EMOTION_LABELS[key] || key,
        count,
      }))
      .sort((a, b) => b.count - a.count),
  };

  return {
    monthlyGoal,
    topItems,
    staffScorecard,
    languageBreakdown,
    peakHeatmap: {
      totalDatedEvents: heatmapSource.length,
      peakLabel,
      byDay,
      bySlot,
    },
    loveAndFix: {
      lovedBullet,
      fixBullet,
      tipBullet,
      bullets: [lovedBullet, fixBullet, tipBullet],
    },
    voiceMetrics,
  };
}
