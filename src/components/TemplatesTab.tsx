import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  Eye,
  LayoutTemplate,
  ListChecks,
  Loader2,
  Lock,
  Mic,
  Sparkles,
  Star,
  Wand2,
} from 'lucide-react';
import type { Business } from '../types';
import {
  ALL_SECTION_THEMES,
  buildSectionThemeUpdate,
  resolveSectionTheme,
  SECTION_LABELS,
  type SectionTemplateKey,
  type SectionThemeDefinition,
} from '../data/sectionTemplates';
import { updateBusiness } from '../services/businessService';
import { useAutoDismiss } from '../hooks/useAutoDismiss';

interface TemplatesTabProps {
  business: Business;
  isAdmin?: boolean;
  canEdit: boolean;
  onOpenPreview: () => void;
}

const SECTION_ORDER: SectionTemplateKey[] = ['initial', 'voice', 'aiDrafted', 'questions'];

const SECTION_ICONS: Record<SectionTemplateKey, typeof Sparkles> = {
  initial: LayoutTemplate,
  voice: Mic,
  aiDrafted: Wand2,
  questions: ListChecks,
};

function SectionMiniMockup({
  section,
  theme,
  businessName,
}: {
  section: SectionTemplateKey;
  theme: SectionThemeDefinition;
  businessName: string;
}) {
  return (
    <div
      className="relative h-36 rounded-2xl p-3.5 overflow-hidden flex flex-col justify-between select-none"
      style={{
        backgroundColor: theme.bg,
        backgroundImage: theme.bgImage,
        border: `1px solid ${theme.surfaceBorder}`,
      }}
    >
      {/* Top micro header pill */}
      <div className="flex items-center justify-between gap-2">
        <span
          className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase tracking-[0.14em]"
          style={{
            backgroundColor: theme.accentSoft,
            border: `1px solid ${theme.accentBorder}`,
            color: theme.accentText,
          }}
        >
          {theme.isDark ? 'Dark' : 'Light'}
        </span>
        <span
          className="text-[9px] font-semibold truncate max-w-[110px]"
          style={{ color: theme.textSoft }}
        >
          {businessName}
        </span>
      </div>

      {/* Screen-specific miniature preview */}
      {section === 'initial' && (
        <div className="flex flex-col items-center gap-2 my-auto">
          <span
            className="font-glass-serif italic text-xs leading-none"
            style={{ color: theme.accentText }}
          >
            Thank you for visiting
          </span>
          <span
            className="text-sm font-bold tracking-tight truncate max-w-full"
            style={{ color: theme.text }}
          >
            {businessName}
          </span>
          <div className="w-full grid grid-cols-2 gap-1.5 mt-0.5">
            <div
              className="rounded-lg px-2 py-1.5 text-[8px] font-semibold text-center truncate"
              style={{
                background: theme.surface,
                border: `1px solid ${theme.surfaceBorder}`,
                color: theme.textMuted,
              }}
            >
              Voice
            </div>
            <div
              className="rounded-lg px-2 py-1.5 text-[8px] font-semibold text-center truncate"
              style={{
                background: theme.surface,
                border: `1px solid ${theme.surfaceBorder}`,
                color: theme.textMuted,
              }}
            >
              AI Drafted
            </div>
          </div>
        </div>
      )}

      {section === 'voice' && (
        <div className="flex flex-col items-center justify-center gap-2 my-auto">
          <div
            className="w-11 h-11 rounded-full flex items-center justify-center"
            style={{
              background: `radial-gradient(circle at 30% 25%, rgba(255,255,255,0.4) 0%, ${theme.accent} 62%, ${theme.bg} 100%)`,
              boxShadow: `0 6px 18px -4px ${theme.accent}80`,
            }}
          >
            <Mic className="w-4 h-4 text-white" />
          </div>
          <div className="flex items-center gap-1 h-4">
            {[0.45, 0.85, 0.65, 1, 0.7, 0.9, 0.5].map((r, i) => (
              <span
                key={i}
                className="w-1 rounded-full"
                style={{
                  height: `${Math.round(r * 14)}px`,
                  backgroundColor: theme.accent,
                  opacity: 0.88,
                }}
              />
            ))}
          </div>
          <span
            className="px-3 py-1 rounded-lg text-[8px] font-bold"
            style={{ background: theme.ctaBg, color: theme.ctaText }}
          >
            Tap to Speak
          </span>
        </div>
      )}

      {section === 'aiDrafted' && (
        <div className="space-y-1.5 my-auto">
          <div
            className="rounded-xl p-2.5 space-y-1.5"
            style={{
              background: theme.surface,
              border: `1px solid ${theme.surfaceBorder}`,
            }}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="h-1.5 w-14 rounded-full" style={{ backgroundColor: theme.accent }} />
              <span
                className="text-[7px] font-bold px-1.5 py-0.5 rounded-full"
                style={{
                  backgroundColor: theme.accentSoft,
                  color: theme.accentText,
                }}
              >
                Excellent
              </span>
            </div>
            <div className="space-y-1">
              <span
                className="block h-1.5 w-full rounded-full"
                style={{ backgroundColor: theme.text, opacity: 0.28 }}
              />
              <span
                className="block h-1.5 w-4/5 rounded-full"
                style={{ backgroundColor: theme.text, opacity: 0.2 }}
              />
            </div>
            <div
              className="mt-1 rounded-md py-1 text-center text-[8px] font-bold"
              style={{ background: theme.ctaBg, color: theme.ctaText }}
            >
              Copy &amp; Post
            </div>
          </div>
        </div>
      )}

      {section === 'questions' && (
        <div className="space-y-1.5 my-auto">
          <div className="flex items-center justify-center gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <span
                key={n}
                className="w-6 h-5 rounded-md flex items-center justify-center"
                style={{
                  backgroundColor: theme.subtleBg,
                  border: `1px solid ${n <= 4 ? theme.accentBorder : theme.subtleBorder}`,
                }}
              >
                <Star
                  className="w-2.5 h-2.5"
                  style={{
                    fill: n <= 4 ? '#FBBF24' : 'transparent',
                    color: n <= 4 ? '#F59E0B' : theme.textSoft,
                  }}
                />
              </span>
            ))}
          </div>
          <div
            className="rounded-lg px-2 py-1.5 flex items-center justify-between"
            style={{
              backgroundColor: theme.accentSoft,
              border: `1px solid ${theme.accentBorder}`,
            }}
          >
            <span className="h-1.5 w-16 rounded-full" style={{ backgroundColor: theme.text, opacity: 0.7 }} />
            <span
              className="w-3 h-3 rounded-full flex items-center justify-center"
              style={{
                backgroundColor: theme.accent,
                color: theme.isDark ? '#0B1220' : '#FFFFFF',
              }}
            >
              <Check className="w-2 h-2 stroke-[3]" />
            </span>
          </div>
          <div
            className="rounded-md py-1 text-center text-[8px] font-bold"
            style={{ background: theme.ctaBg, color: theme.ctaText }}
          >
            Generate Review
          </div>
        </div>
      )}
    </div>
  );
}

export function TemplatesTab({
  business,
  isAdmin = false,
  canEdit,
  onOpenPreview,
}: TemplatesTabProps) {
  const shouldReduceMotion = useReducedMotion();
  const [activeSection, setActiveSection] = useState<SectionTemplateKey>('initial');
  const [localCustomAttrs, setLocalCustomAttrs] = useState<Record<string, string>>(
    () => business.customAttributes ?? {},
  );
  const [savingThemeId, setSavingThemeId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useAutoDismiss(notice, () => setNotice(null));
  useAutoDismiss(errorMsg, () => setErrorMsg(null));

  useEffect(() => {
    setLocalCustomAttrs(business.customAttributes ?? {});
  }, [business.id, business.customAttributes]);

  const canSaveTheme =
    canEdit && (isAdmin || business.clientAccessLevel !== 'qr_and_questions');

  const activeTheme = resolveSectionTheme(activeSection, localCustomAttrs);
  const sectionThemes = ALL_SECTION_THEMES[activeSection];
  const sectionMeta = SECTION_LABELS[activeSection];

  const handleSelectTheme = async (theme: SectionThemeDefinition) => {
    if (!canSaveTheme || savingThemeId) return;
    if (activeTheme.id === theme.id) return;

    const prevAttrs = localCustomAttrs;
    const nextAttrs = buildSectionThemeUpdate(prevAttrs, activeSection, theme.id);

    setErrorMsg(null);
    setLocalCustomAttrs(nextAttrs);
    setSavingThemeId(theme.id);

    try {
      await updateBusiness(
        { ...business, customAttributes: prevAttrs },
        { customAttributes: nextAttrs },
        { isAdmin: Boolean(isAdmin) },
      );
      setNotice(`${sectionMeta.shortLabel} updated to "${theme.name}" and synced live.`);
    } catch (err) {
      setLocalCustomAttrs(prevAttrs);
      const message =
        err instanceof Error
          ? err.message
          : 'Could not save template theme. Please try again.';
      setErrorMsg(message);
    } finally {
      setSavingThemeId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="rounded-3xl bg-white border border-slate-200/80 p-5 sm:p-7 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-semibold uppercase tracking-[0.14em]">
            <Sparkles className="w-3 h-3" />
            <span>Template Studio · 4 Sections</span>
          </span>
          <h2 className="text-lg sm:text-xl font-semibold text-slate-900 tracking-tight">
            Customize every QR screen for {business.name}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl leading-relaxed">
            Pick an independent dark or light look for each customer screen — Initial Welcome,
            Voice Review, AI Drafted, and Questions. Changes apply instantly to live QR scans.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setNotice('Opening live preview with your selected section themes.');
            onOpenPreview();
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-[#8C6E5D] text-white text-xs sm:text-sm font-semibold hover:opacity-95 transition-opacity cursor-pointer shrink-0 whitespace-nowrap"
        >
          <Eye className="w-4 h-4" />
          <span>Preview Live Flow</span>
        </button>
      </div>

      {/* Read-only lock note for restricted client tiers */}
      {!canSaveTheme && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900 flex items-center gap-2.5">
          <Lock className="w-4 h-4 shrink-0 text-amber-600" />
          <span>
            Viewing templates in read-only mode. Contact your ReviewFlow administrator or upgrade
            to full portal access to save custom screen themes.
          </span>
        </div>
      )}

      {/* Auto-dismiss toast notifications */}
      <AnimatePresence>
        {notice && (
          <motion.div
            key="templates-notice"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 flex items-center gap-2"
          >
            <Check className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{notice}</span>
          </motion.div>
        )}
        {errorMsg && (
          <motion.div
            key="templates-error"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-800"
          >
            {errorMsg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Active Themes Quick Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {SECTION_ORDER.map((sectionKey) => {
          const Icon = SECTION_ICONS[sectionKey];
          const chosen = resolveSectionTheme(sectionKey, localCustomAttrs);
          const isCurrent = activeSection === sectionKey;
          return (
            <button
              key={sectionKey}
              type="button"
              onClick={() => setActiveSection(sectionKey)}
              className={`rounded-2xl p-3 text-left transition-all cursor-pointer border flex items-center gap-2.5 ${
                isCurrent
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-white text-slate-800 border-slate-200/90 hover:border-slate-300'
              }`}
            >
              <span
                className="w-8 h-8 rounded-xl shrink-0 border border-black/10"
                style={{ background: chosen.swatch }}
              />
              <div className="min-w-0 flex-1">
                <span
                  className={`flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider ${
                    isCurrent ? 'text-slate-300' : 'text-slate-500'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span className="truncate">{SECTION_LABELS[sectionKey].shortLabel}</span>
                </span>
                <span className="block text-xs font-semibold truncate">{chosen.name}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Animated Section Tabs */}
      <div
        role="tablist"
        aria-label="Template sections"
        className="flex flex-wrap items-center gap-1.5 p-1.5 rounded-2xl bg-slate-100/90 border border-slate-200/80"
      >
        {SECTION_ORDER.map((sectionKey) => {
          const Icon = SECTION_ICONS[sectionKey];
          const selected = activeSection === sectionKey;
          return (
            <button
              key={sectionKey}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setActiveSection(sectionKey)}
              className={`relative flex-1 min-w-[125px] px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer flex items-center justify-center gap-2 ${
                selected ? 'text-slate-900' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {selected && (
                <motion.span
                  layoutId="templates-active-section-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-white shadow-xs border border-slate-200/80"
                />
              )}
              <Icon className="relative z-10 w-4 h-4 shrink-0" />
              <span className="relative z-10 whitespace-nowrap">
                {SECTION_LABELS[sectionKey].shortLabel}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Section Description & Theme Grid */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeSection}
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
            <div>
              <h3 className="text-base font-semibold text-slate-900">{sectionMeta.label}</h3>
              <p className="text-xs text-slate-500">{sectionMeta.description}</p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-semibold shrink-0 self-start sm:self-auto">
              <span>{sectionThemes.length} Curated Themes</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {sectionThemes.map((theme) => {
              const isSelected = activeTheme.id === theme.id;
              const isSavingThis = savingThemeId === theme.id;
              return (
                <motion.button
                  key={theme.id}
                  type="button"
                  disabled={!canSaveTheme || Boolean(savingThemeId)}
                  onClick={() => {
                    void handleSelectTheme(theme);
                  }}
                  whileHover={
                    shouldReduceMotion || !canSaveTheme ? undefined : { y: -3 }
                  }
                  whileTap={
                    shouldReduceMotion || !canSaveTheme ? undefined : { scale: 0.985 }
                  }
                  className={`group text-left rounded-3xl p-4 sm:p-5 bg-white border transition-all flex flex-col gap-3.5 ${
                    isSelected
                      ? 'border-slate-900 ring-2 ring-slate-900/12 shadow-md'
                      : 'border-slate-200/90 hover:border-slate-300 shadow-xs'
                  } ${canSaveTheme ? 'cursor-pointer' : 'cursor-default opacity-90'}`}
                >
                  <SectionMiniMockup
                    section={activeSection}
                    theme={theme}
                    businessName={business.name}
                  />

                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-0.5">
                      <h4 className="text-sm font-bold text-slate-900 truncate">
                        {theme.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 leading-relaxed">
                        {theme.tagline}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                        isSelected
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200 group-hover:bg-slate-900 group-hover:text-white group-hover:border-slate-900 transition-colors'
                      }`}
                    >
                      {isSavingThis ? (
                        <>
                          <Loader2 className="w-3 h-3 animate-spin" />
                          <span>Saving</span>
                        </>
                      ) : isSelected ? (
                        <>
                          <Check className="w-3 h-3 stroke-[2.5]" />
                          <span>Active</span>
                        </>
                      ) : (
                        <span>Apply</span>
                      )}
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
