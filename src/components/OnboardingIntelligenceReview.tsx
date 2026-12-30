import { useState } from 'react';
import {
  Award,
  Briefcase,
  Check,
  CheckCircle2,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import type {
  AiBusinessClassification,
  InformationSourceRecord,
  KnowledgeAttributeItem,
  KnowledgeProductItem,
  KnowledgeServiceItem,
  StaffMemberProfile,
  VerificationStatus,
} from '../types';

export interface EditableIntelligenceDraft {
  customBusinessType: string;
  mainCategory: string;
  secondaryActivities: string[];
  businessDescription: string;
  aiClassification?: AiBusinessClassification;
  products: KnowledgeProductItem[];
  services: KnowledgeServiceItem[];
  staffMembers: StaffMemberProfile[];
  specialties: KnowledgeAttributeItem[];
  amenities: KnowledgeAttributeItem[];
  informationSource: InformationSourceRecord;
}

interface OnboardingIntelligenceReviewProps {
  draft: EditableIntelligenceDraft;
  onChange: (next: EditableIntelligenceDraft) => void;
}

function StatusBadge({
  status,
  confidence,
}: {
  status: VerificationStatus;
  confidence: number;
}) {
  const pct = Math.round(Math.max(0, Math.min(1, confidence || 0.85)) * 100);
  if (status === 'owner_confirmed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
        <Check className="w-3 h-3" /> Confirmed
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[11px] font-medium text-rose-600">
        Rejected
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[11px] font-medium text-amber-700">
      <Sparkles className="w-3 h-3" /> AI Suggested · {pct}%
    </span>
  );
}

export function OnboardingIntelligenceReview({
  draft,
  onChange,
}: OnboardingIntelligenceReviewProps) {
  const [newProductName, setNewProductName] = useState('');
  const [newProductCat, setNewProductCat] = useState('Featured');
  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceCat, setNewServiceCat] = useState('Core Services');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState('');
  const [newSpecialty, setNewSpecialty] = useState('');
  const [newAmenity, setNewAmenity] = useState('');
  const [secondaryInput, setSecondaryInput] = useState('');

  const unconfirmedCount =
    draft.products.filter((i) => i.verificationStatus === 'ai_suggested' || i.verificationStatus === 'needs_review').length +
    draft.services.filter((i) => i.verificationStatus === 'ai_suggested' || i.verificationStatus === 'needs_review').length +
    draft.staffMembers.filter((i) => i.verificationStatus === 'ai_suggested' || i.verificationStatus === 'needs_review').length +
    draft.specialties.filter((i) => i.verificationStatus === 'ai_suggested' || i.verificationStatus === 'needs_review').length +
    draft.amenities.filter((i) => i.verificationStatus === 'ai_suggested' || i.verificationStatus === 'needs_review').length;

  const confirmAllSuggestions = () => {
    const nowIso = new Date().toISOString();
    const mark = <T extends { verificationStatus: VerificationStatus; updatedAt: string }>(
      items: T[],
    ): T[] =>
      items.map((it) =>
        it.verificationStatus === 'rejected'
          ? it
          : { ...it, verificationStatus: 'owner_confirmed', updatedAt: nowIso },
      );

    onChange({
      ...draft,
      products: mark(draft.products),
      services: mark(draft.services),
      staffMembers: mark(draft.staffMembers),
      specialties: mark(draft.specialties),
      amenities: mark(draft.amenities),
    });
  };

  const nowIso = () => new Date().toISOString();

  return (
    <div className="space-y-4">
      {/* Verification Guardrail Banner */}
      <div className="rounded-xl border border-[#5146E5]/20 bg-[#5146E5]/[0.04] p-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#171923]">
            <ShieldCheck className="w-4 h-4 text-[#5146E5]" />
            <span>Owner Verification Required Before Live Use</span>
            <span className="rounded-md bg-white border border-[#E9EBF0] px-2 py-0.5 text-[11px] font-medium text-[#737887]">
              {draft.informationSource.label}
            </span>
          </div>
          <p className="text-xs text-[#737887]">
            Only items marked <strong>Confirmed</strong> will be used in customer forms, SEO keywords, and AI review generation.
          </p>
        </div>
        {unconfirmedCount > 0 ? (
          <button
            type="button"
            onClick={confirmAllSuggestions}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#5146E5] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4338CA] transition shrink-0"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Confirm All ({unconfirmedCount})
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5" />
            All Active Items Verified
          </span>
        )}
      </div>

      {/* Extracted Business Identity */}
      <div className="rounded-xl border border-[#E9EBF0] bg-white p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#171923]">
          <Briefcase className="w-4 h-4 text-[#5146E5]" />
          <span>Detected Business Type & Multi-Activity Profile</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[#737887] mb-1">
              Specific Business Type (Any Custom Type Supported)
            </label>
            <input
              type="text"
              value={draft.customBusinessType}
              onChange={(e) => onChange({ ...draft, customBusinessType: e.target.value })}
              placeholder="e.g. Shawarma & Grill Outlet, Custom 3D Printing Studio, Computer Sales & Repair"
              className="w-full rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs text-[#171923] focus:border-[#5146E5] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#737887] mb-1">
              Secondary Activities (Hybrid Businesses)
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={secondaryInput}
                onChange={(e) => setSecondaryInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && secondaryInput.trim()) {
                    e.preventDefault();
                    onChange({
                      ...draft,
                      secondaryActivities: Array.from(
                        new Set([...draft.secondaryActivities, secondaryInput.trim()]),
                      ),
                    });
                    setSecondaryInput('');
                  }
                }}
                placeholder="Add activity (e.g. Laptop Repair, Custom Assembly)"
                className="flex-1 rounded-lg border border-[#E9EBF0] px-3 py-2 text-xs text-[#171923] focus:border-[#5146E5] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!secondaryInput.trim()) return;
                  onChange({
                    ...draft,
                    secondaryActivities: Array.from(
                      new Set([...draft.secondaryActivities, secondaryInput.trim()]),
                    ),
                  });
                  setSecondaryInput('');
                }}
                className="rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-2 text-xs font-medium text-[#171923] hover:bg-slate-100"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            {draft.secondaryActivities.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {draft.secondaryActivities.map((act) => (
                  <span
                    key={act}
                    className="inline-flex items-center gap-1 rounded-md bg-[#F8F9FB] border border-[#E9EBF0] px-2 py-0.5 text-[11px] text-[#171923]"
                  >
                    {act}
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...draft,
                          secondaryActivities: draft.secondaryActivities.filter((x) => x !== act),
                        })
                      }
                      className="text-[#737887] hover:text-rose-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Products & Services Two-Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Products Offered */}
        <div className="rounded-xl border border-[#E9EBF0] bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#171923]">
              <Package className="w-4 h-4 text-[#5146E5]" />
              <span>Products Offered ({draft.products.filter((p) => p.verificationStatus !== 'rejected').length})</span>
            </div>
          </div>
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {draft.products.length === 0 ? (
              <p className="text-xs text-[#737887] italic">No physical/menu products detected yet. Add below if applicable.</p>
            ) : (
              draft.products.map((prod) => (
                <div
                  key={prod.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                    prod.verificationStatus === 'rejected'
                      ? 'border-rose-100 bg-rose-50/40 opacity-60'
                      : 'border-[#E9EBF0] bg-[#F8F9FB]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <input
                      type="text"
                      value={prod.name}
                      onChange={(e) =>
                        onChange({
                          ...draft,
                          products: draft.products.map((p) =>
                            p.id === prod.id ? { ...p, name: e.target.value, updatedAt: nowIso() } : p,
                          ),
                        })
                      }
                      className="w-full bg-transparent font-medium text-[#171923] focus:outline-none"
                    />
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[11px] text-[#737887]">{prod.category}</span>
                      {prod.priceLabel && (
                        <span className="text-[11px] font-medium text-slate-600">· {prod.priceLabel}</span>
                      )}
                      <StatusBadge status={prod.verificationStatus} confidence={prod.confidenceScore} />
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {prod.verificationStatus !== 'owner_confirmed' && (
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...draft,
                            products: draft.products.map((p) =>
                              p.id === prod.id
                                ? { ...p, verificationStatus: 'owner_confirmed', updatedAt: nowIso() }
                                : p,
                            ),
                          })
                        }
                        title="Confirm item"
                        className="rounded-md bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...draft,
                          products: draft.products.filter((p) => p.id !== prod.id),
                        })
                      }
                      title="Remove item"
                      className="rounded-md border border-[#E9EBF0] bg-white p-1.5 text-[#737887] hover:text-rose-600"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="flex gap-1.5 pt-1">
            <input
              type="text"
              value={newProductName}
              onChange={(e) => setNewProductName(e.target.value)}
              placeholder="Add product / offering..."
              className="flex-1 rounded-lg border border-[#E9EBF0] px-2.5 py-1.5 text-xs focus:border-[#5146E5] focus:outline-none"
            />
            <input
              type="text"
              value={newProductCat}
              onChange={(e) => setNewProductCat(e.target.value)}
              placeholder="Category"
              className="w-28 rounded-lg border border-[#E9EBF0] px-2.5 py-1.5 text-xs focus:border-[#5146E5] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!newProductName.trim()) return;
                onChange({
                  ...draft,
                  products: [
                    ...draft.products,
                    {
                      id: `prod_manual_${Date.now()}`,
                      name: newProductName.trim(),
                      category: newProductCat.trim() || 'Featured',
                      active: true,
                      source: 'manual',
                      confidenceScore: 1,
                      verificationStatus: 'owner_confirmed',
                      updatedAt: nowIso(),
                    },
                  ],
                });
                setNewProductName('');
              }}
              className="rounded-lg bg-[#171923] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              Add
            </button>
          </div>
        </div>

        {/* Services Offered */}
        <div className="rounded-xl border border-[#E9EBF0] bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#171923]">
              <Wrench className="w-4 h-4 text-[#5146E5]" />
              <span>Services Offered ({draft.services.filter((s) => s.verificationStatus !== 'rejected').length})</span>
            </div>
          </div>
          <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
            {draft.services.length === 0 ? (
              <p className="text-xs text-[#737887] italic">No standalone services detected yet. Add below if applicable.</p>
            ) : (
              draft.services.map((svc) => (
                <div
                  key={svc.id}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                    svc.verificationStatus === 'rejected'
                      ? 'border-rose-100 bg-rose-50/40 opacity-60'
                      : 'border-[#E9EBF0] bg-[#F8F9FB]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <input
                      type="text"
                      value={svc.name}
                      onChange={(e) =>
                        onChange({
                          ...draft,
                          services: draft.services.map((s) =>
                            s.id === svc.id ? { ...s, name: e.target.value, updatedAt: nowIso() } : s,
                          ),
                        })
                      }
                      className="w-full bg-transparent font-medium text-[#171923] focus:outline-none"
                    />
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[11px] text-[#737887]">{svc.category}</span>
                      {svc.priceLabel && (
                        <span className="text-[11px] font-medium text-slate-600">· {svc.priceLabel}</span>
                      )}
                      <StatusBadge status={svc.verificationStatus} confidence={svc.confidenceScore} />
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {svc.verificationStatus !== 'owner_confirmed' && (
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...draft,
                            services: draft.services.map((s) =>
                              s.id === svc.id
                                ? { ...s, verificationStatus: 'owner_confirmed', updatedAt: nowIso() }
                                : s,
                            ),
                          })
                        }
                        title="Confirm service"
                        className="rounded-md bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                      >
                        <Check className="w-3 h-3" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...draft,
                          services: draft.services.filter((s) => s.id !== svc.id),
                        })
                      }
                      title="Remove service"
                      className="rounded-md border border-[#E9EBF0] bg-white p-1.5 text-[#737887] hover:text-rose-600"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="flex gap-1.5 pt-1">
            <input
              type="text"
              value={newServiceName}
              onChange={(e) => setNewServiceName(e.target.value)}
              placeholder="Add service / treatment / repair..."
              className="flex-1 rounded-lg border border-[#E9EBF0] px-2.5 py-1.5 text-xs focus:border-[#5146E5] focus:outline-none"
            />
            <input
              type="text"
              value={newServiceCat}
              onChange={(e) => setNewServiceCat(e.target.value)}
              placeholder="Category"
              className="w-28 rounded-lg border border-[#E9EBF0] px-2.5 py-1.5 text-xs focus:border-[#5146E5] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!newServiceName.trim()) return;
                onChange({
                  ...draft,
                  services: [
                    ...draft.services,
                    {
                      id: `svc_manual_${Date.now()}`,
                      name: newServiceName.trim(),
                      category: newServiceCat.trim() || 'Core Services',
                      assignedStaffIds: [],
                      active: true,
                      source: 'manual',
                      confidenceScore: 1,
                      verificationStatus: 'owner_confirmed',
                      updatedAt: nowIso(),
                    },
                  ],
                });
                setNewServiceName('');
              }}
              className="rounded-lg bg-[#171923] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              Add
            </button>
          </div>
        </div>
      </div>

      {/* Staff & Team Members + Specialties & Amenities */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Staff & Team Members */}
        <div className="rounded-xl border border-[#E9EBF0] bg-white p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#171923]">
              <Users className="w-4 h-4 text-[#5146E5]" />
              <span>Staff & Team Members ({draft.staffMembers.length}) — Optional</span>
            </div>
          </div>
          <p className="text-[11px] text-[#737887]">
            Verified customer-facing staff enable optional <em>"Who assisted you?"</em> questions. Staff personal names never auto-enter SEO keywords.
          </p>
          <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
            {draft.staffMembers.map((st) => (
              <div
                key={st.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-2 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-[#171923]">
                    {st.fullName}{' '}
                    <span className="font-normal text-[#737887]">— {st.designation}</span>
                  </div>
                  <div className="mt-0.5">
                    <StatusBadge status={st.verificationStatus} confidence={st.confidenceScore} />
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {st.verificationStatus !== 'owner_confirmed' && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...draft,
                          staffMembers: draft.staffMembers.map((m) =>
                            m.id === st.id
                              ? { ...m, verificationStatus: 'owner_confirmed', updatedAt: nowIso() }
                              : m,
                          ),
                        })
                      }
                      className="rounded-md bg-emerald-600 p-1.5 text-white hover:bg-emerald-700"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...draft,
                        staffMembers: draft.staffMembers.filter((m) => m.id !== st.id),
                      })
                    }
                    className="rounded-md border border-[#E9EBF0] bg-white p-1.5 text-[#737887] hover:text-rose-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
          <div className="flex gap-1.5 pt-1">
            <input
              type="text"
              value={newStaffName}
              onChange={(e) => setNewStaffName(e.target.value)}
              placeholder="Staff full name"
              className="flex-1 rounded-lg border border-[#E9EBF0] px-2.5 py-1.5 text-xs focus:border-[#5146E5] focus:outline-none"
            />
            <input
              type="text"
              value={newStaffRole}
              onChange={(e) => setNewStaffRole(e.target.value)}
              placeholder="Role (e.g. Stylist)"
              className="w-32 rounded-lg border border-[#E9EBF0] px-2.5 py-1.5 text-xs focus:border-[#5146E5] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!newStaffName.trim()) return;
                onChange({
                  ...draft,
                  staffMembers: [
                    ...draft.staffMembers,
                    {
                      id: `staff_manual_${Date.now()}`,
                      fullName: newStaffName.trim(),
                      designation: newStaffRole.trim() || 'Team Member',
                      specializations: [],
                      assignedServiceIds: [],
                      active: true,
                      customerFacing: true,
                      source: 'manual',
                      confidenceScore: 1,
                      verificationStatus: 'owner_confirmed',
                      updatedAt: nowIso(),
                    },
                  ],
                });
                setNewStaffName('');
                setNewStaffRole('');
              }}
              className="rounded-lg bg-[#171923] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              Add
            </button>
          </div>
        </div>

        {/* Specialties & Amenities (Strictly Separated) */}
        <div className="rounded-xl border border-[#E9EBF0] bg-white p-4 space-y-3">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#171923]">
              <Award className="w-3.5 h-3.5 text-[#5146E5]" />
              <span>Specialties & Expertise ({draft.specialties.length})</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {draft.specialties.map((sp) => (
                <span
                  key={sp.id}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] ${
                    sp.verificationStatus === 'owner_confirmed'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  {sp.name}
                  {sp.verificationStatus !== 'owner_confirmed' && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...draft,
                          specialties: draft.specialties.map((item) =>
                            item.id === sp.id
                              ? { ...item, verificationStatus: 'owner_confirmed', updatedAt: nowIso() }
                              : item,
                          ),
                        })
                      }
                      className="text-emerald-700 hover:text-emerald-900"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...draft,
                        specialties: draft.specialties.filter((item) => item.id !== sp.id),
                      })
                    }
                    className="opacity-60 hover:opacity-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newSpecialty}
                onChange={(e) => setNewSpecialty(e.target.value)}
                placeholder="Add specialty (e.g. Authentic Charcoal Grill, Painless RCT)"
                className="flex-1 rounded-lg border border-[#E9EBF0] px-2.5 py-1.5 text-xs focus:border-[#5146E5] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSpecialty.trim()) return;
                  onChange({
                    ...draft,
                    specialties: [
                      ...draft.specialties,
                      {
                        id: `spec_${Date.now()}`,
                        name: newSpecialty.trim(),
                        kind: 'specialty',
                        active: true,
                        source: 'manual',
                        confidenceScore: 1,
                        verificationStatus: 'owner_confirmed',
                        updatedAt: nowIso(),
                      },
                    ],
                  });
                  setNewSpecialty('');
                }}
                className="rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1.5 text-xs font-medium text-[#171923]"
              >
                Add
              </button>
            </div>
          </div>

          <div className="border-t border-[#E9EBF0] pt-2.5 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#171923]">
              <Wifi className="w-3.5 h-3.5 text-[#5146E5]" />
              <span>Amenities & Facilities ({draft.amenities.length})</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {draft.amenities.map((am) => (
                <span
                  key={am.id}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] ${
                    am.verificationStatus === 'owner_confirmed'
                      ? 'border-slate-200 bg-slate-50 text-slate-800'
                      : 'border-amber-200 bg-amber-50 text-amber-800'
                  }`}
                >
                  {am.name}
                  {am.verificationStatus !== 'owner_confirmed' && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...draft,
                          amenities: draft.amenities.map((item) =>
                            item.id === am.id
                              ? { ...item, verificationStatus: 'owner_confirmed', updatedAt: nowIso() }
                              : item,
                          ),
                        })
                      }
                      className="text-emerald-700 hover:text-emerald-900"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...draft,
                        amenities: draft.amenities.filter((item) => item.id !== am.id),
                      })
                    }
                    className="opacity-60 hover:opacity-100"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newAmenity}
                onChange={(e) => setNewAmenity(e.target.value)}
                placeholder="Add facility (e.g. Parking, AC Seating, Free Wi-Fi)"
                className="flex-1 rounded-lg border border-[#E9EBF0] px-2.5 py-1.5 text-xs focus:border-[#5146E5] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newAmenity.trim()) return;
                  onChange({
                    ...draft,
                    amenities: [
                      ...draft.amenities,
                      {
                        id: `amen_${Date.now()}`,
                        name: newAmenity.trim(),
                        kind: 'amenity',
                        active: true,
                        source: 'manual',
                        confidenceScore: 1,
                        verificationStatus: 'owner_confirmed',
                        updatedAt: nowIso(),
                      },
                    ],
                  });
                  setNewAmenity('');
                }}
                className="rounded-lg border border-[#E9EBF0] bg-[#F8F9FB] px-2.5 py-1.5 text-xs font-medium text-[#171923]"
              >
                Add
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
