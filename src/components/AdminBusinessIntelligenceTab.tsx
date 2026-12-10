import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  Eye,
  History,
  Layers,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  AiUsageLog,
  Business,
  BusinessKnowledgeProfile,
  BusinessKnowledgeProfileVersion,
  ReviewEvent,
  ReviewEvaluation,
} from '../types';
import {
  migrateExistingBusinessesToKnowledgeProfiles,
  subscribeToAllKnowledgeProfiles,
  subscribeToProfileVersions,
} from '../services/knowledgeProfileService';
import { useAutoDismiss } from '../hooks/useAutoDismiss';
import { getOfferingTerminology } from '../utils/analyticsInsights';
import { BusinessIntelligenceWorkspace } from './BusinessIntelligenceWorkspace';
import { BusinessInsightsPanel } from './BusinessInsightsPanel';

interface AdminBusinessIntelligenceTabProps {
  businesses: Business[];
  aiUsageLogs: AiUsageLog[];
  reviewEvaluations?: ReviewEvaluation[];
  events?: ReviewEvent[];
}

export function AdminBusinessIntelligenceTab({
  businesses,
  aiUsageLogs,
  reviewEvaluations = [],
  events = [],
}: AdminBusinessIntelligenceTabProps) {
  const [profiles, setProfiles] = useState<BusinessKnowledgeProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'verified' | 'partially_verified' | 'draft'>('all');
  const [migrating, setMigrating] = useState(false);
  const [toast, setToast] = useState('');
  const [error, setError] = useState('');
  useAutoDismiss(toast, () => setToast(''), 5000);
  useAutoDismiss(error, () => setError(''), 6000);

  const [inspectingBusinessId, setInspectingBusinessId] = useState<string | null>(null);
  const [versionHistoryBizId, setVersionHistoryBizId] = useState<string | null>(null);
  const [versions, setVersions] = useState<BusinessKnowledgeProfileVersion[]>([]);

  useEffect(() => {
    const unsub = subscribeToAllKnowledgeProfiles(
      (items) => {
        setProfiles(items);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!versionHistoryBizId) {
      setVersions([]);
      return;
    }
    const unsub = subscribeToProfileVersions(versionHistoryBizId, (v) => setVersions(v));
    return () => unsub();
  }, [versionHistoryBizId]);

  const profileByBizId = useMemo(
    () => new Map(profiles.map((p) => [p.businessId, p])),
    [profiles],
  );

  const unmigratedCount = useMemo(
    () => businesses.filter((b) => !profileByBizId.has(b.id)).length,
    [businesses, profileByBizId],
  );

  const totalConfirmedItems = useMemo(
    () =>
      profiles.reduce(
        (acc, p) =>
          acc +
          (p.products || []).filter((x) => x.verificationStatus === 'owner_confirmed').length +
          (p.services || []).filter((x) => x.verificationStatus === 'owner_confirmed').length +
          (p.staffMembers || []).filter((x) => x.verificationStatus === 'owner_confirmed').length,
        0,
      ),
    [profiles],
  );

  const originalityStats = useMemo(() => {
    if (reviewEvaluations.length === 0) {
      return { avgQuality: 96, repetitionIncidents: 0, totalEvaluated: 0 };
    }
    const sum = reviewEvaluations.reduce((s, r) => s + (r.score || 0), 0);
    const rep = reviewEvaluations.filter(
      (r) => (r.repetitionCount || 0) > 0 || !r.passed,
    ).length;
    return {
      avgQuality: Math.round(sum / reviewEvaluations.length),
      repetitionIncidents: rep,
      totalEvaluated: reviewEvaluations.length,
    };
  }, [reviewEvaluations]);

  const aiFailedCount = useMemo(
    () => aiUsageLogs.filter((l) => l.status === 'failed').length,
    [aiUsageLogs],
  );

  const handleRunNonDestructiveMigration = async () => {
    setMigrating(true);
    setError('');
    try {
      const res = await migrateExistingBusinessesToKnowledgeProfiles(businesses);
      setToast(
        `Non-destructive migration finished: ${res.migratedCount} created, ${res.skippedCount} existing customized profiles preserved.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Migration failed.');
    } finally {
      setMigrating(false);
    }
  };

  const rows = useMemo(() => {
    return businesses
      .map((biz) => ({
        business: biz,
        profile: profileByBizId.get(biz.id) || null,
      }))
      .filter(({ business, profile }) => {
        if (statusFilter !== 'all') {
          const st = profile?.verificationStatus || 'draft';
          if (st !== statusFilter) return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.trim().toLowerCase();
          const matchName = business.name.toLowerCase().includes(q);
          const matchType = (profile?.businessIdentity?.customBusinessType || business.category)
            .toLowerCase()
            .includes(q);
          const matchCity = (business.city || business.locality || '').toLowerCase().includes(q);
          return matchName || matchType || matchCity;
        }
        return true;
      });
  }, [businesses, profileByBizId, searchQuery, statusFilter]);

  const inspectingBusiness = useMemo(
    () => businesses.find((b) => b.id === inspectingBusinessId) || null,
    [businesses, inspectingBusinessId],
  );

  return (
    <div className="space-y-6">
      {/* Header & Non-Destructive Migration CTA */}
      <div className="rounded-2xl border border-[#E9EBF0] bg-white p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#5146E5]" />
            <h2 className="text-base font-semibold text-[#171923]">
              Business Intelligence & Knowledge Profile Console
            </h2>
          </div>
          <p className="text-xs text-[#737887]">
            Inspect extracted business intelligence, verification confidence, version history, and AI review diversity metrics across all tenants without overwriting customized profiles.
          </p>
        </div>

        <button
          type="button"
          disabled={migrating || unmigratedCount === 0}
          onClick={handleRunNonDestructiveMigration}
          className="inline-flex items-center gap-2 rounded-xl bg-[#5146E5] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#4338CA] disabled:opacity-50 shrink-0"
        >
          {migrating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Database className="w-3.5 h-3.5" />
          )}
          {unmigratedCount > 0
            ? `Sync ${unmigratedCount} Legacy Businesses to Knowledge Profiles`
            : 'All Businesses Synced'}
        </button>
      </div>

      {toast && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          {toast}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#E9EBF0] bg-white p-4">
          <div className="flex items-center justify-between text-xs text-[#737887]">
            <span>Knowledge Profiles</span>
            <Layers className="w-4 h-4 text-[#5146E5]" />
          </div>
          <div className="text-2xl font-semibold text-[#171923] mt-1.5">
            {profiles.length}{' '}
            <span className="text-xs font-normal text-[#737887]">/ {businesses.length}</span>
          </div>
          <p className="text-[11px] text-[#737887] mt-1">
            Structured multi-source profiles active
          </p>
        </div>

        <div className="rounded-2xl border border-[#E9EBF0] bg-white p-4">
          <div className="flex items-center justify-between text-xs text-[#737887]">
            <span>Owner-Verified Offerings</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-semibold text-[#171923] mt-1.5">{totalConfirmedItems}</div>
          <p className="text-[11px] text-[#737887] mt-1">
            Confirmed Products, Services & Staff
          </p>
        </div>

        <div className="rounded-2xl border border-[#E9EBF0] bg-white p-4">
          <div className="flex items-center justify-between text-xs text-[#737887]">
            <span>Review Diversity & Quality</span>
            <CheckCircle2 className="w-4 h-4 text-[#5146E5]" />
          </div>
          <div className="text-2xl font-semibold text-[#171923] mt-1.5">
            {originalityStats.avgQuality}%
          </div>
          <p className="text-[11px] text-[#737887] mt-1">
            {originalityStats.repetitionIncidents} repetition flags across{' '}
            {originalityStats.totalEvaluated} evaluations
          </p>
        </div>

        <div className="rounded-2xl border border-[#E9EBF0] bg-white p-4">
          <div className="flex items-center justify-between text-xs text-[#737887]">
            <span>AI Usage & Error Health</span>
            <Activity className="w-4 h-4 text-[#5146E5]" />
          </div>
          <div className="text-2xl font-semibold text-[#171923] mt-1.5">{aiUsageLogs.length}</div>
          <p className="text-[11px] text-[#737887] mt-1">
            {aiFailedCount === 0
              ? 'Zero failed AI calls in window'
              : `${aiFailedCount} failed requests logged`}
          </p>
        </div>
      </div>

      {/* Directory Table */}
      <div className="rounded-2xl border border-[#E9EBF0] bg-white overflow-hidden">
        <div className="p-4 border-b border-[#E9EBF0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-[#737887] absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search business, custom type, or city..."
              className="w-full rounded-xl border border-[#E9EBF0] pl-8 pr-3 py-2 text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            {(
              [
                ['all', 'All'],
                ['verified', 'Verified'],
                ['partially_verified', 'Partial'],
                ['draft', 'Draft / Unmigrated'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStatusFilter(id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium ${
                  statusFilter === id
                    ? 'bg-[#171923] text-white'
                    : 'bg-[#F8F9FB] text-[#737887] hover:text-[#171923]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-[#737887]">Loading profiles...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E9EBF0] bg-[#F8F9FB] text-[11px] font-semibold text-[#737887]">
                  <th className="py-3 px-4">Business</th>
                  <th className="py-3 px-4">Detected Type & Archetype</th>
                  <th className="py-3 px-4">Offerings & Team</th>
                  <th className="py-3 px-4">Sources</th>
                  <th className="py-3 px-4">Status & Version</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EBF0] text-xs">
                {rows.map(({ business, profile }) => {
                  const prods = profile?.products?.length ?? (business.productsOffered?.length || 0);
                  const svcs = profile?.services?.length ?? (business.servicesOffered?.length || 0);
                  const staff =
                    profile?.staffMembers?.length ?? (business.publicStaffOptions?.length || 0);
                  const sources = profile?.informationSources || [];

                  return (
                    <tr key={business.id} className="hover:bg-[#F8F9FB]/60">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#171923]">{business.name}</div>
                        <div className="text-[11px] text-[#737887]">
                          {[business.locality, business.city].filter(Boolean).join(', ') ||
                            business.slug}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#171923]">
                          {profile?.businessIdentity?.customBusinessType ||
                            business.customBusinessType ||
                            business.subcategoryName ||
                            business.category}
                        </div>
                        {profile?.uiConfiguration?.archetypeLabel && (
                          <div className="text-[11px] text-[#5146E5]">
                            {profile.uiConfiguration.archetypeLabel}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#171923]">
                        <span>{prods} Products</span> · <span>{svcs} Services</span> ·{' '}
                        <span className="inline-flex items-center gap-0.5">
                          <Users className="w-3 h-3 text-[#737887]" /> {staff} Staff
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {sources.length === 0 ? (
                          <span className="text-[11px] text-[#737887]">Legacy fields</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {sources.slice(-2).map((src) => (
                              <span
                                key={src.id}
                                className="rounded bg-[#F8F9FB] border border-[#E9EBF0] px-2 py-0.5 text-[10px] text-[#737887]"
                              >
                                {src.sourceType}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {profile ? (
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                profile.verificationStatus === 'verified'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-700'
                              }`}
                            >
                              {profile.verificationStatus}
                            </span>
                            <span className="text-[11px] text-[#737887]">
                              v{profile.profileVersion}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#737887]">Not synced yet</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {profile && (
                            <button
                              type="button"
                              onClick={() => setVersionHistoryBizId(business.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E9EBF0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#737887] hover:text-[#171923]"
                            >
                              <History className="w-3 h-3" />
                              History
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setInspectingBusinessId(business.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#5146E5]/10 px-2.5 py-1 text-[11px] font-semibold text-[#5146E5] hover:bg-[#5146E5]/20"
                          >
                            <Eye className="w-3 h-3" />
                            Manage Profile
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Version History Drawer Modal */}
      {versionHistoryBizId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-[#E9EBF0] bg-white p-5 space-y-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#171923]">
                Knowledge Profile Version Snapshots
              </h3>
              <button
                type="button"
                onClick={() => setVersionHistoryBizId(null)}
                className="p-1 text-[#737887] hover:text-[#171923]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {versions.length === 0 ? (
              <p className="text-xs text-[#737887]">No immutable snapshots recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {versions.map((ver) => (
                  <div
                    key={ver.versionId}
                    className="rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-semibold text-[#171923]">
                      <span>Version v{ver.profileVersion}</span>
                      {ver.changedByEmail && (
                        <span className="text-[11px] font-normal text-[#737887]">
                          by {ver.changedByEmail}
                        </span>
                      )}
                    </div>
                    <p className="text-[#737887]">{ver.changeSummary}</p>
                    <div className="text-[11px] text-[#5146E5]">
                      {ver.snapshot?.products?.length || 0} Products ·{' '}
                      {ver.snapshot?.services?.length || 0} Services ·{' '}
                      {ver.snapshot?.staffMembers?.length || 0} Staff
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full Business Intelligence Analytics Snapshot (All BI Metrics in Admin Portal) */}
      {businesses.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <h3 className="text-sm font-semibold text-[#171923]">
              Live Business Intelligence Scorecard ({(inspectingBusiness || businesses[0]).name})
            </h3>
            <span className="text-[11px] text-[#737887]">
              {
                getOfferingTerminology(
                  (inspectingBusiness || businesses[0]).category,
                  (inspectingBusiness || businesses[0]).subcategoryName,
                ).adminScorecardSubtitle
              }
            </span>
          </div>
          <BusinessInsightsPanel
            business={inspectingBusiness || businesses[0]}
            allEvents={events.filter((e) => e.businessId === (inspectingBusiness || businesses[0]).id)}
            canEditGoal
          />
        </div>
      )}

      {/* Full Business Intelligence Inspector Modal */}
      {inspectingBusiness && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 overflow-y-auto">
          <div className="w-full max-w-5xl rounded-2xl border border-[#E9EBF0] bg-[#F8F9FB] p-5 space-y-4 my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between bg-white rounded-xl border border-[#E9EBF0] px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold text-[#171923]">
                  Inspecting Knowledge Profile: {inspectingBusiness.name}
                </h3>
                <p className="text-xs text-[#737887]">
                  Changes saved here create a new version snapshot and preserve owner verification rules.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectingBusinessId(null)}
                className="rounded-lg border border-[#E9EBF0] px-3 py-1.5 text-xs font-medium text-[#171923]"
              >
                Close Inspector
              </button>
            </div>

            <BusinessIntelligenceWorkspace
              business={inspectingBusiness}
              events={events.filter((e) => e.businessId === inspectingBusiness.id)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
