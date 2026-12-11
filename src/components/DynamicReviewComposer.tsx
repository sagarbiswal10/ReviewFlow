import { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  Loader2,
  Pencil,
  RefreshCw,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  BusinessKnowledgeProfile,
  FormTemplateId,
  PackageTier,
  PublicProfile,
  ReviewLanguage,
} from '../types';
import { getAllowedLanguagesForTier, sanitizePackageTier } from '../utils/domainHelpers';
import { copyToClipboard } from '../utils/clipboard';
import { sanitizeExternalUrl } from '../utils/urlAndAuth';
import { BusinessCatalogService } from '../services/businessCatalogService';
import { PlaceholderResolver, type ComposerSelections } from '../services/placeholderResolver';
import { ReviewComposerService } from '../services/reviewComposerService';
import {
  ReviewTemplateService,
  type BlankSentiment,
  type ComposerFieldId,
} from '../services/reviewTemplateService';
import { ReviewValidationService } from '../services/reviewValidationService';
import { BusinessLogo } from './BusinessLogo';

export interface DynamicReviewComposerProps {
  profile: PublicProfile;
  knowledgeProfile?: BusinessKnowledgeProfile | null;
  language: ReviewLanguage;
  onLanguageChange?: (lang: ReviewLanguage) => void;
  activeTemplate?: FormTemplateId;
  isDarkTemplate?: boolean;
  isPreview?: boolean;
  visitorId?: string;
  showBusinessHeader?: boolean;
  onReviewGenerated?: (
    reviewText: string,
    source: 'template' | 'hybrid_ai',
    meta?: { selectedItem?: string; sentiment?: 'positive' | 'neutral' | 'negative'; starRating?: number },
  ) => void;
  onCopyAndOpenGoogle?: (
    reviewText: string,
    meta?: { selectedItem?: string; sentiment?: 'positive' | 'neutral' | 'negative'; starRating?: number },
  ) => void;
  onSwitchToPresetDrafts?: () => void;
}

const LANGUAGE_PILLS: Array<{ id: ReviewLanguage; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिंदी' },
  { id: 'mr', label: 'मराठी' },
  { id: 'hinglish', label: 'Hinglish' },
];

function getSentimentDotClass(sentiment: BlankSentiment): string {
  if (sentiment === 'positive') return 'bg-emerald-500';
  if (sentiment === 'negative') return 'bg-rose-500';
  return 'bg-amber-400';
}

export function DynamicReviewComposer({
  profile,
  knowledgeProfile,
  language,
  onLanguageChange,
  activeTemplate = 'classic_cards',
  isDarkTemplate = false,
  isPreview = false,
  visitorId,
  showBusinessHeader = false,
  onReviewGenerated,
  onCopyAndOpenGoogle,
  onSwitchToPresetDrafts,
}: DynamicReviewComposerProps) {
  const packageTier: PackageTier = sanitizePackageTier(profile.packageTier);
  const allowedLanguages = useMemo(
    () => getAllowedLanguagesForTier(packageTier),
    [packageTier],
  );
  const effectiveLang: ReviewLanguage = allowedLanguages.includes(language)
    ? language
    : 'en';

  const catalog = useMemo(
    () => BusinessCatalogService.fromProfile(profile, knowledgeProfile),
    [profile, knowledgeProfile],
  );
  const template = useMemo(
    () => ReviewTemplateService.getTemplateForBusiness(profile),
    [profile.category, profile.subcategoryName, profile.questions],
  );

  // All blanks MUST start unselected — never preselect positive answers.
  const [selections, setSelections] = useState<ComposerSelections>({});
  const [customItemText, setCustomItemText] = useState('');
  const [useCustomItem, setUseCustomItem] = useState(false);
  const [activeFieldId, setActiveFieldId] = useState<ComposerFieldId | null>(null);
  const [justSelectedField, setJustSelectedField] = useState<ComposerFieldId | null>(null);
  const [variantIdx, setVariantIdx] = useState(0);
  const [generatedText, setGeneratedText] = useState('');
  const [generationSource, setGenerationSource] = useState<'template' | 'hybrid_ai'>('template');
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const primaryColor = profile.branding?.primaryColor || '#0F766E';
  const googleUrl = sanitizeExternalUrl(
    profile.googleReviewUrl,
    'https://www.google.com/maps',
  );

  const effectiveSelections: ComposerSelections = useMemo(
    () => ({
      ...selections,
      item: useCustomItem ? customItemText.trim() : selections.item,
    }),
    [selections, useCustomItem, customItemText],
  );

  const validation = useMemo(
    () => ReviewValidationService.validateSelections(effectiveSelections, effectiveLang, template),
    [effectiveSelections, effectiveLang, template],
  );

  const orderedFields = useMemo(
    () =>
      Array.from(
        new Set(
          template.steps.flatMap((step) => step.fields).filter((f) => Boolean(template.fieldsById[f])),
        ),
      ),
    [template],
  );

  const selectedCatalogItem = useMemo(() => {
    const chosen = (effectiveSelections.item || '').trim().toLowerCase();
    if (!chosen) return null;
    return catalog.allItems.find((i) => i.name.toLowerCase() === chosen) || null;
  }, [catalog.allItems, effectiveSelections.item]);

  const progressPct = Math.round(
    (validation.completedCount / Math.max(1, validation.totalFields)) * 100,
  );

  const advanceToNextUnfilledField = (
    justCompletedField: ComposerFieldId,
    nextSelections: ComposerSelections,
  ) => {
    const currentIdx = orderedFields.indexOf(justCompletedField);
    const remaining = [
      ...orderedFields.slice(currentIdx + 1),
      ...orderedFields.slice(0, Math.max(0, currentIdx)),
    ];
    const nextUnfilled = remaining.find((f) => !(nextSelections[f] || '').trim()) || null;
    setActiveFieldId(nextUnfilled);
  };

  const triggerPopHighlight = (fieldId: ComposerFieldId) => {
    setJustSelectedField(fieldId);
    setTimeout(() => {
      setJustSelectedField((curr) => (curr === fieldId ? null : curr));
    }, 320);
  };

  const handleSelectItemOption = (value: string) => {
    setErrorMsg(null);
    setCopied(false);
    if (value === '__other__') {
      setUseCustomItem(true);
      setSelections((prev) => ({ ...prev, item: '' }));
      return;
    }
    setUseCustomItem(false);
    setCustomItemText('');
    const nextSel: ComposerSelections = { ...effectiveSelections, item: value || undefined };
    setSelections((prev) => ({ ...prev, item: value || undefined }));
    if (value) {
      triggerPopHighlight('item');
      advanceToNextUnfilledField('item', nextSel);
    } else {
      setActiveFieldId(null);
    }
  };

  const handleSelectChoiceOption = (fieldId: Exclude<ComposerFieldId, 'item'>, value: string) => {
    setErrorMsg(null);
    setCopied(false);
    const nextVal = selections[fieldId] === value ? undefined : value;
    const nextSel: ComposerSelections = { ...effectiveSelections, [fieldId]: nextVal };
    setSelections((prev) => ({ ...prev, [fieldId]: nextVal }));
    if (nextVal) {
      triggerPopHighlight(fieldId);
      advanceToNextUnfilledField(fieldId, nextSel);
    }
  };

  const runCompose = async (nextVariant: number, useAiPolish: boolean) => {
    setErrorMsg(null);
    setCopied(false);
    setIsGenerating(true);
    try {
      const res = await ReviewComposerService.composeReview({
        catalog,
        template,
        selections: effectiveSelections,
        language: effectiveLang,
        variantIndex: nextVariant,
        useAiPolish,
        packageTier,
        visitorId,
      });
      if (!res.ok) {
        setErrorMsg(res.errorMessage || 'Please pick at least one experience option.');
        return;
      }
      setGeneratedText(res.reviewText);
      setGenerationSource(res.source);
      setActiveFieldId(null);
      const selectedItem = (effectiveSelections.item || '').trim() || undefined;
      const sentiment = PlaceholderResolver.inferOverallSentiment(template, effectiveSelections);
      const starRating = sentiment === 'positive' ? 5 : sentiment === 'negative' ? 2 : 3;
      onReviewGenerated?.(res.reviewText, res.source, {
        selectedItem,
        sentiment,
        starRating,
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerate = () => {
    const nextVariant = variantIdx;
    void runCompose(nextVariant, false);
  };

  const handleRegenerateWording = () => {
    const nextVariant = variantIdx + 1;
    setVariantIdx(nextVariant);
    const useAi = nextVariant % 2 === 1;
    void runCompose(nextVariant, useAi);
  };

  const handleReset = () => {
    setSelections({});
    setCustomItemText('');
    setUseCustomItem(false);
    setActiveFieldId(null);
    setGeneratedText('');
    setErrorMsg(null);
    setCopied(false);
  };

  const handleCopyAndPost = async () => {
    if (isPreview || !generatedText.trim()) return;
    await copyToClipboard(generatedText.trim());
    setCopied(true);
    const selectedItem = (effectiveSelections.item || '').trim() || undefined;
    const sentiment = PlaceholderResolver.inferOverallSentiment(template, effectiveSelections);
    const starRating = sentiment === 'positive' ? 5 : sentiment === 'negative' ? 2 : 3;
    onCopyAndOpenGoogle?.(generatedText.trim(), {
      selectedItem,
      sentiment,
      starRating,
    });
    if (typeof window !== 'undefined' && !onCopyAndOpenGoogle) {
      window.open(googleUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const isBrutal = activeTemplate === 'neo_brutal_3d';
  const cardSurface = isBrutal
    ? 'rounded-2xl bg-white border-2 border-slate-900 shadow-[6px_6px_0px_#0F172A] p-5 sm:p-7 text-slate-950'
    : isDarkTemplate
      ? 'rounded-2xl bg-[#131C31] border border-slate-800 p-5 sm:p-7 text-slate-100'
      : 'rounded-2xl bg-white border border-slate-200 shadow-xs p-5 sm:p-7 text-slate-900';

  const getDisplayLabel = (fieldId: ComposerFieldId): { text: string; isFilled: boolean; sentiment?: BlankSentiment } => {
    const field = template.fieldsById[fieldId];
    if (!field) return { text: '', isFilled: false };

    if (fieldId === 'item') {
      const val = (useCustomItem ? customItemText.trim() : selections.item || '').trim();
      return {
        text: val || field.placeholder[effectiveLang],
        isFilled: Boolean(val),
      };
    }

    const optId = selections[fieldId];
    const matchedOpt = optId
      ? (field.options || []).find((o) => o.id === optId)
      : undefined;
    if (matchedOpt) {
      return {
        text: matchedOpt.labels[effectiveLang] || matchedOpt.labels.en,
        isFilled: true,
        sentiment: matchedOpt.sentiment,
      };
    }
    return {
      text: field.placeholder[effectiveLang],
      isFilled: false,
    };
  };

  const renderInlineBlankButton = (fieldId: ComposerFieldId) => {
    const field = template.fieldsById[fieldId];
    if (!field) return null;
    const { text, isFilled, sentiment } = getDisplayLabel(fieldId);
    const isActive = activeFieldId === fieldId;
    const isPopping = justSelectedField === fieldId;

    return (
      <button
        type="button"
        aria-label={field.ariaLabel[effectiveLang]}
        aria-expanded={isActive}
        onClick={() => setActiveFieldId((curr) => (curr === fieldId ? null : fieldId))}
        style={
          isActive
            ? {
                borderColor: primaryColor,
                backgroundColor: isDarkTemplate ? `${primaryColor}38` : `${primaryColor}1F`,
                boxShadow: `0 0 0 3px ${primaryColor}28`,
              }
            : isFilled
              ? {
                  borderColor: primaryColor,
                  backgroundColor: isDarkTemplate ? `${primaryColor}2E` : `${primaryColor}14`,
                }
              : undefined
        }
        className={`inline-flex items-center gap-1.5 align-baseline mx-1 my-1 px-3.5 py-1.5 min-h-[40px] rounded-xl border-2 text-[15px] sm:text-base font-semibold transition-all duration-150 cursor-pointer active:scale-[0.97] ${
          isPopping ? 'scale-[1.04]' : ''
        } ${
          isFilled
            ? isDarkTemplate
              ? 'text-white'
              : 'text-slate-900'
            : isActive
              ? isDarkTemplate
                ? 'border-solid text-white'
                : 'border-solid text-slate-900'
              : isDarkTemplate
                ? 'border-dashed border-amber-400/70 bg-amber-950/35 text-amber-200 hover:bg-amber-950/55'
                : 'border-dashed border-amber-400 bg-amber-50/95 text-amber-900 hover:bg-amber-100/80'
        }`}
      >
        {isFilled ? (
          sentiment ? (
            <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${getSentimentDotClass(sentiment)}`} />
          ) : (
            <Check className="w-4 h-4 shrink-0" style={{ color: primaryColor }} />
          )
        ) : (
          <Sparkles className="w-3.5 h-3.5 shrink-0 opacity-80" />
        )}
        <span className="text-left leading-snug">{text}</span>
        <ChevronDown
          className={`w-4 h-4 shrink-0 opacity-70 transition-transform duration-150 ${
            isActive ? 'rotate-180' : ''
          }`}
        />
      </button>
    );
  };

  const renderFieldPickerTray = (fieldId: ComposerFieldId) => {
    const field = template.fieldsById[fieldId];
    if (!field) return null;
    const currentValue = fieldId === 'item'
      ? (useCustomItem ? customItemText : selections.item || '')
      : selections[fieldId] || '';

    return (
      <div
        className={`mt-3 rounded-2xl p-3.5 sm:p-4 border transition-all space-y-3 ${
          isDarkTemplate
            ? 'bg-[#0B1221] border-slate-700'
            : 'bg-white border-slate-200 shadow-sm'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-xs sm:text-sm font-bold ${
              isDarkTemplate ? 'text-slate-200' : 'text-slate-700'
            }`}
          >
            {field.ariaLabel[effectiveLang]}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            {currentValue && (
              <button
                type="button"
                onClick={() => {
                  if (fieldId === 'item') {
                    handleSelectItemOption('');
                  } else {
                    setSelections((prev) => ({ ...prev, [fieldId]: undefined }));
                  }
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                  isDarkTemplate
                    ? 'text-slate-300 hover:bg-slate-800'
                    : 'text-slate-500 hover:bg-slate-100'
                }`}
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveFieldId(null)}
              aria-label="Close selector"
              className={`p-1.5 rounded-lg cursor-pointer ${
                isDarkTemplate
                  ? 'text-slate-400 hover:bg-slate-800 hover:text-white'
                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {fieldId === 'item' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {catalog.allItems.map((item) => {
                const selected = !useCustomItem && selections.item === item.name;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItemOption(item.name)}
                    style={
                      selected
                        ? {
                            borderColor: primaryColor,
                            backgroundColor: isDarkTemplate ? `${primaryColor}38` : `${primaryColor}1A`,
                          }
                        : undefined
                    }
                    className={`min-h-[42px] px-3.5 py-2 rounded-xl border text-sm sm:text-[15px] font-medium inline-flex items-center gap-2 cursor-pointer transition-all active:scale-95 ${
                      selected
                        ? isDarkTemplate
                          ? 'text-white font-semibold'
                          : 'text-slate-900 font-semibold'
                        : isDarkTemplate
                          ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                          : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400 hover:bg-slate-100'
                    }`}
                  >
                    {selected && <Check className="w-4 h-4 shrink-0" style={{ color: primaryColor }} />}
                    <span>{item.name}</span>
                    {item.cataloguePriceLabel && (
                      <span
                        className={`text-xs px-1.5 py-0.5 rounded-md ${
                          isDarkTemplate
                            ? 'bg-slate-800 text-slate-300'
                            : 'bg-white text-slate-500 border border-slate-200'
                        }`}
                      >
                        {item.cataloguePriceLabel}
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => handleSelectItemOption('__other__')}
                style={
                  useCustomItem
                    ? {
                        borderColor: primaryColor,
                        backgroundColor: isDarkTemplate ? `${primaryColor}38` : `${primaryColor}1A`,
                      }
                    : undefined
                }
                className={`min-h-[42px] px-3.5 py-2 rounded-xl border border-dashed text-sm sm:text-[15px] font-medium inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  useCustomItem
                    ? isDarkTemplate
                      ? 'text-white font-semibold'
                      : 'text-slate-900 font-semibold'
                    : isDarkTemplate
                      ? 'border-slate-600 text-slate-300 hover:bg-slate-800'
                      : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>
                  {effectiveLang === 'hi'
                    ? 'खुद लिखें...'
                    : effectiveLang === 'mr'
                      ? 'स्वतः लिहा...'
                      : effectiveLang === 'hinglish'
                        ? 'Khud type karein...'
                        : 'Type your own...'}
                </span>
              </button>
            </div>

            {useCustomItem && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                <input
                  type="text"
                  value={customItemText}
                  onChange={(e) => {
                    setCustomItemText(e.target.value);
                    setErrorMsg(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && customItemText.trim()) {
                      e.preventDefault();
                      triggerPopHighlight('item');
                      advanceToNextUnfilledField('item', {
                        ...effectiveSelections,
                        item: customItemText.trim(),
                      });
                    }
                  }}
                  placeholder={field.placeholder[effectiveLang]}
                  className={`flex-1 min-h-[42px] rounded-xl px-3.5 py-2 text-base border focus:outline-none ${
                    isDarkTemplate
                      ? 'bg-[#0F172A] border-slate-600 text-white'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
                <button
                  type="button"
                  disabled={!customItemText.trim()}
                  onClick={() => {
                    triggerPopHighlight('item');
                    advanceToNextUnfilledField('item', {
                      ...effectiveSelections,
                      item: customItemText.trim(),
                    });
                  }}
                  style={{ backgroundColor: primaryColor }}
                  className="min-h-[42px] px-4 py-2 rounded-xl text-white text-sm font-semibold cursor-pointer disabled:opacity-45"
                >
                  Apply
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            {(field.options || []).map((opt) => {
              const selected = selections[fieldId] === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleSelectChoiceOption(fieldId, opt.id)}
                  style={
                    selected
                      ? {
                          borderColor: primaryColor,
                          backgroundColor: isDarkTemplate ? `${primaryColor}38` : `${primaryColor}1A`,
                        }
                      : undefined
                  }
                  className={`min-h-[44px] px-4 py-2 rounded-xl border text-sm sm:text-[15px] font-medium inline-flex items-center gap-2 cursor-pointer transition-all active:scale-95 ${
                    selected
                      ? isDarkTemplate
                        ? 'text-white font-semibold shadow-xs'
                        : 'text-slate-900 font-semibold shadow-xs'
                      : isDarkTemplate
                        ? 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400 hover:bg-slate-100'
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${getSentimentDotClass(opt.sentiment)}`}
                  />
                  <span>{opt.labels[effectiveLang] || opt.labels.en}</span>
                  {selected && (
                    <Check className="w-4 h-4 shrink-0" style={{ color: primaryColor }} />
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const renderSentenceRow = (stepIdx: number) => {
    const step = template.steps[stepIdx];
    const tpl = step.sentenceTemplate[effectiveLang] || step.sentenceTemplate.en;
    const parts = tpl.split(/(\{\{[a-zA-Z]+\}\})/g);
    const stepCompleted = step.fields.some((f) => Boolean(effectiveSelections[f]));
    const activeFieldInThisRow =
      activeFieldId && step.fields.includes(activeFieldId) ? activeFieldId : null;

    return (
      <div
        key={step.id}
        className={`rounded-2xl px-4 py-4 sm:px-5 sm:py-4 border transition-all text-[17px] sm:text-[19px] leading-[2.25] font-medium ${
          activeFieldInThisRow
            ? isDarkTemplate
              ? 'border-slate-600 bg-[#0F172A]/95 shadow-sm'
              : 'border-slate-300 bg-slate-50/90 shadow-xs'
            : stepCompleted
              ? isDarkTemplate
                ? 'border-slate-700 bg-[#0F172A]/75'
                : 'border-slate-200 bg-slate-50/60'
              : isDarkTemplate
                ? 'border-slate-800 bg-[#0F172A]/45'
                : 'border-slate-200/75 bg-white'
        }`}
      >
        <div>
          {parts.map((part, pIdx) => {
            const tokenMatch = part.match(/^\{\{([a-zA-Z]+)\}\}$/);
            if (!tokenMatch) {
              return <span key={`${step.id}-txt-${pIdx}`}>{part}</span>;
            }
            const token = tokenMatch[1];
            if (token === 'biz') {
              return (
                <strong key={`${step.id}-biz-${pIdx}`} className="font-bold">
                  {catalog.businessName}
                </strong>
              );
            }
            return (
              <span key={`${step.id}-fld-${token}-${pIdx}`}>
                {renderInlineBlankButton(token as ComposerFieldId)}
              </span>
            );
          })}
        </div>

        {activeFieldInThisRow && renderFieldPickerTray(activeFieldInThisRow)}
      </div>
    );
  };

  const progressCue =
    validation.completedCount === 0
      ? effectiveLang === 'hi'
        ? 'किसी भी हाइलाइट विकल्प पर टैप करके शुरू करें ✨'
        : effectiveLang === 'mr'
          ? 'कोणत्याही पर्यायावर टॅप करून सुरुवात करा ✨'
          : effectiveLang === 'hinglish'
            ? 'Kisi bhi highlighted blank pe tap karke shuru karein ✨'
            : 'Tap any highlighted blank below to start ✨'
      : validation.valid
        ? effectiveLang === 'hi'
          ? 'बहुत बढ़िया — रिव्यू बनाने के लिए तैयार 🎉'
          : effectiveLang === 'mr'
            ? 'छान — रिव्ह्यू तयार करण्यासाठी सज्ज 🎉'
            : effectiveLang === 'hinglish'
              ? 'Badiya — review generate karne ke liye ready 🎉'
              : 'Looking great — ready to compose your review 🎉'
        : effectiveLang === 'hi'
          ? 'एक अनुभव विकल्प चुनें'
          : effectiveLang === 'mr'
            ? 'एक अनुभव पर्याय निवडा'
            : effectiveLang === 'hinglish'
              ? 'Ek experience option chunein'
              : 'Pick one experience blank to unlock review';

  return (
    <div className="space-y-4">
      <div className={cardSurface}>
        {showBusinessHeader && (
          <div className="flex items-center gap-3 pb-4 mb-4 border-b border-slate-200/70">
            <BusinessLogo
              src={profile.logoDataUrl}
              name={catalog.businessName}
              primaryColor={primaryColor}
              sizeClass="w-11 h-11"
            />
            <div className="min-w-0">
              <p className="text-base font-bold truncate">{catalog.businessName}</p>
              <p className={`text-xs sm:text-sm truncate ${isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}`}>
                {profile.subcategoryName || profile.category}
              </p>
            </div>
          </div>
        )}

        {/* Title + Optional Back to Ready Drafts */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight">
              {template.heading[effectiveLang]}
            </h2>
            <p className={`text-sm sm:text-base mt-1 ${isDarkTemplate ? 'text-slate-300' : 'text-slate-600'}`}>
              {template.subtitle[effectiveLang]}
            </p>
          </div>
          {onSwitchToPresetDrafts && (
            <button
              type="button"
              onClick={onSwitchToPresetDrafts}
              className={`px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer ${
                isDarkTemplate
                  ? 'border-slate-700 bg-[#0F172A] text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              View 5 Ready Drafts
            </button>
          )}
        </div>

        {/* Language Pills + Interactive Progress */}
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {allowedLanguages.length > 1 && onLanguageChange && (
            <div className="flex flex-wrap gap-2">
              {LANGUAGE_PILLS.filter((l) => allowedLanguages.includes(l.id)).map((l) => {
                const active = effectiveLang === l.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onLanguageChange(l.id)}
                    style={
                      active
                        ? {
                            borderColor: primaryColor,
                            backgroundColor: isDarkTemplate ? `${primaryColor}30` : `${primaryColor}14`,
                          }
                        : undefined
                    }
                    className={`px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold cursor-pointer transition-colors ${
                      active
                        ? isDarkTemplate
                          ? 'text-white'
                          : 'text-slate-900'
                        : isDarkTemplate
                          ? 'border-slate-700 bg-[#0F172A] text-slate-300'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {l.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex flex-col gap-1 sm:ml-auto w-full sm:w-auto sm:min-w-[220px]">
            <div className="flex items-center gap-2.5">
              <div className={`flex-1 h-2.5 rounded-full overflow-hidden ${isDarkTemplate ? 'bg-slate-800' : 'bg-slate-100'}`}>
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${progressPct}%`, backgroundColor: primaryColor }}
                />
              </div>
              <span className={`text-xs sm:text-sm font-semibold tabular-nums whitespace-nowrap ${isDarkTemplate ? 'text-slate-200' : 'text-slate-700'}`}>
                {validation.completedCount} / {validation.totalFields}
              </span>
            </div>
            <span className={`text-xs ${isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}`}>
              {progressCue}
            </span>
          </div>
        </div>

        {/* Interactive Sentence Composer */}
        <div className="mt-5 space-y-3">
          {template.steps.map((_, idx) => renderSentenceRow(idx))}
        </div>

        {selectedCatalogItem?.cataloguePriceLabel && (
          <p className={`mt-3 text-xs ${isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}`}>
            Catalogue reference for {selectedCatalogItem.name}: {selectedCatalogItem.cataloguePriceLabel} (only mentioned if you select a pricing option above).
          </p>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            {errorMsg}
          </div>
        )}

        {/* Composer Action Row */}
        <div className="mt-5 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
          <button
            type="button"
            disabled={!validation.valid || isGenerating}
            onClick={handleGenerate}
            style={{ backgroundColor: primaryColor }}
            className="w-full sm:w-auto sm:flex-1 sm:min-w-[220px] min-h-[48px] px-5 py-3 rounded-xl text-white font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-45 disabled:cursor-not-allowed"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Composing...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate My Review</span>
              </>
            )}
          </button>

          {validation.completedCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                isDarkTemplate
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <RotateCcw className="w-4 h-4" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Generated Editable Review Output */}
      {generatedText && (
        <div className={`${cardSurface} space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-bold uppercase tracking-wider">
                Your Review Draft
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  generationSource === 'hybrid_ai'
                    ? 'bg-indigo-100 text-indigo-800'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {generationSource === 'hybrid_ai' ? 'AI Refined' : 'From Your Selections'}
              </span>
            </div>
            <button
              type="button"
              disabled={isGenerating}
              onClick={handleRegenerateWording}
              className={`px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                isDarkTemplate
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <RefreshCw className={`w-4 h-4 ${isGenerating ? 'animate-spin' : ''}`} />
              <span>Regenerate Wording</span>
            </button>
          </div>

          <textarea
            rows={4}
            lang={effectiveLang}
            value={generatedText}
            onChange={(e) => {
              setGeneratedText(e.target.value);
              setCopied(false);
            }}
            className={`w-full rounded-xl p-4 text-base sm:text-[17px] leading-relaxed resize-y border focus:outline-none ${
              isDarkTemplate
                ? 'bg-[#0F172A] border-slate-700 text-white'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          />

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isPreview || !generatedText.trim()}
              onClick={handleCopyAndPost}
              style={{ backgroundColor: copied ? '#0F766E' : primaryColor }}
              className="flex-1 min-w-[200px] min-h-[48px] px-5 py-3 rounded-xl text-white font-semibold text-base inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Copied · Opening Google...</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy &amp; Post on Google</span>
                  <ExternalLink className="w-4 h-4 opacity-90" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setGeneratedText('');
                setCopied(false);
              }}
              className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-sm font-semibold cursor-pointer ${
                isDarkTemplate
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              Discard
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
