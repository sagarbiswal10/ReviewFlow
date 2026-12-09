import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  RotateCcw,
  Sparkles,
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
    () =>
      ReviewTemplateService.getTemplateForCategory(
        profile.category,
        profile.subcategoryName,
      ),
    [profile.category, profile.subcategoryName],
  );

  // All blanks MUST start unselected — never preselect positive answers.
  const [selections, setSelections] = useState<ComposerSelections>({});
  const [customItemText, setCustomItemText] = useState('');
  const [useCustomItem, setUseCustomItem] = useState(false);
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
    () => ReviewValidationService.validateSelections(effectiveSelections, effectiveLang),
    [effectiveSelections, effectiveLang],
  );

  const selectedCatalogItem = useMemo(() => {
    const chosen = (effectiveSelections.item || '').trim().toLowerCase();
    if (!chosen) return null;
    return catalog.allItems.find((i) => i.name.toLowerCase() === chosen) || null;
  }, [catalog.allItems, effectiveSelections.item]);

  const progressPct = Math.round(
    (validation.completedCount / validation.totalFields) * 100,
  );

  const handleFieldChange = (fieldId: ComposerFieldId, value: string) => {
    setErrorMsg(null);
    setCopied(false);
    if (fieldId === 'item') {
      if (value === '__other__') {
        setUseCustomItem(true);
        setSelections((prev) => ({ ...prev, item: '' }));
      } else {
        setUseCustomItem(false);
        setCustomItemText('');
        setSelections((prev) => ({ ...prev, item: value || undefined }));
      }
      return;
    }
    setSelections((prev) => ({ ...prev, [fieldId]: value || undefined }));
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
    // Cycle deterministic variants first; blend optional AI flow polish on alternating clicks
    const useAi = nextVariant % 2 === 1;
    void runCompose(nextVariant, useAi);
  };

  const handleReset = () => {
    setSelections({});
    setCustomItemText('');
    setUseCustomItem(false);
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
    ? 'rounded-2xl bg-white border-2 border-slate-900 shadow-[6px_6px_0px_#0F172A] p-4 sm:p-6 text-slate-950'
    : isDarkTemplate
      ? 'rounded-2xl bg-[#131C31] border border-slate-800 p-4 sm:p-6 text-slate-100'
      : 'rounded-2xl bg-white border border-slate-200 shadow-xs p-4 sm:p-6 text-slate-900';

  const renderInlineControl = (fieldId: ComposerFieldId) => {
    const field = template.fieldsById[fieldId];
    if (!field) return null;

    if (fieldId === 'item') {
      const selectedVal = useCustomItem ? '__other__' : selections.item || '';
      const isFilled = Boolean(useCustomItem ? customItemText.trim() : selections.item);
      return (
        <span className="inline-flex flex-wrap items-center gap-1.5 align-baseline mx-1 my-0.5">
          <select
            aria-label={field.ariaLabel[effectiveLang]}
            value={selectedVal}
            onChange={(e) => handleFieldChange('item', e.target.value)}
            style={
              isFilled
                ? { borderColor: primaryColor, backgroundColor: isDarkTemplate ? `${primaryColor}30` : `${primaryColor}14` }
                : undefined
            }
            className={`max-w-full rounded-lg px-2.5 py-1 text-xs sm:text-sm font-semibold border transition-colors cursor-pointer focus:outline-none ${
              isFilled
                ? isDarkTemplate
                  ? 'text-white'
                  : 'text-slate-900'
                : isDarkTemplate
                  ? 'border-dashed border-amber-400/60 bg-amber-950/30 text-amber-200'
                  : 'border-dashed border-amber-400 bg-amber-50/90 text-amber-900'
            }`}
          >
            <option value="">[{field.placeholder[effectiveLang]}]</option>
            {catalog.allItems.map((item) => (
              <option key={item.id} value={item.name} className="text-slate-900 bg-white">
                {item.name}
                {item.cataloguePriceLabel ? ` (${item.cataloguePriceLabel})` : ''}
              </option>
            ))}
            <option value="__other__" className="text-slate-900 bg-white">
              {effectiveLang === 'hi'
                ? 'अन्य (खुद लिखें)...'
                : effectiveLang === 'mr'
                  ? 'इतर (स्वतः लिहा)...'
                  : effectiveLang === 'hinglish'
                    ? 'Other (khud likhein)...'
                    : 'Other item (type your own)...'}
            </option>
          </select>
          {useCustomItem && (
            <input
              type="text"
              value={customItemText}
              onChange={(e) => {
                setCustomItemText(e.target.value);
                setErrorMsg(null);
              }}
              placeholder={field.placeholder[effectiveLang]}
              className={`w-40 sm:w-48 rounded-lg px-2.5 py-1 text-xs sm:text-sm border focus:outline-none ${
                isDarkTemplate
                  ? 'bg-[#0F172A] border-slate-600 text-white'
                  : 'bg-white border-slate-300 text-slate-900'
              }`}
            />
          )}
        </span>
      );
    }

    const val = selections[fieldId] || '';
    const isFilled = Boolean(val);
    return (
      <span className="inline-flex items-center align-baseline mx-1 my-0.5">
        <select
          aria-label={field.ariaLabel[effectiveLang]}
          value={val}
          onChange={(e) => handleFieldChange(fieldId, e.target.value)}
          style={
            isFilled
              ? { borderColor: primaryColor, backgroundColor: isDarkTemplate ? `${primaryColor}30` : `${primaryColor}14` }
              : undefined
          }
          className={`max-w-full rounded-lg px-2.5 py-1 text-xs sm:text-sm font-semibold border transition-colors cursor-pointer focus:outline-none ${
            isFilled
              ? isDarkTemplate
                ? 'text-white'
                : 'text-slate-900'
              : isDarkTemplate
                ? 'border-dashed border-slate-600 bg-slate-800/70 text-slate-300'
                : 'border-dashed border-slate-300 bg-slate-50 text-slate-600'
          }`}
        >
          <option value="">[{field.placeholder[effectiveLang]}]</option>
          {(field.options || []).map((opt) => (
            <option key={opt.id} value={opt.id} className="text-slate-900 bg-white">
              {opt.labels[effectiveLang]}
            </option>
          ))}
        </select>
      </span>
    );
  };

  const renderSentenceRow = (stepIdx: number) => {
    const step = template.steps[stepIdx];
    const tpl = step.sentenceTemplate[effectiveLang] || step.sentenceTemplate.en;
    const parts = tpl.split(/(\{\{[a-zA-Z]+\}\})/g);
    const stepCompleted = step.fields.some((f) => Boolean(effectiveSelections[f]));

    return (
      <div
        key={step.id}
        className={`rounded-xl px-3.5 py-3 border transition-colors leading-[1.9] text-sm sm:text-[15px] ${
          stepCompleted
            ? isDarkTemplate
              ? 'border-slate-700 bg-[#0F172A]/70'
              : 'border-slate-200 bg-slate-50/60'
            : isDarkTemplate
              ? 'border-slate-800 bg-[#0F172A]/40'
              : 'border-slate-100 bg-white'
        }`}
      >
        {parts.map((part, pIdx) => {
          const tokenMatch = part.match(/^\{\{([a-zA-Z]+)\}\}$/);
          if (!tokenMatch) {
            return <span key={`${step.id}-txt-${pIdx}`}>{part}</span>;
          }
          const token = tokenMatch[1];
          if (token === 'biz') {
            return (
              <strong key={`${step.id}-biz-${pIdx}`} className="font-semibold">
                {catalog.businessName}
              </strong>
            );
          }
          return (
            <span key={`${step.id}-fld-${token}-${pIdx}`}>
              {renderInlineControl(token as ComposerFieldId)}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className={cardSurface}>
        {showBusinessHeader && (
          <div className="flex items-center gap-3 pb-4 mb-4 border-b border-slate-200/70">
            <BusinessLogo
              src={profile.logoDataUrl}
              name={catalog.businessName}
              primaryColor={primaryColor}
              sizeClass="w-10 h-10"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{catalog.businessName}</p>
              <p className={`text-xs truncate ${isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}`}>
                {profile.subcategoryName || profile.category}
              </p>
            </div>
          </div>
        )}

        {/* Title + Optional Back to Ready Drafts */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-bold">
              {template.heading[effectiveLang]}
            </h2>
            <p className={`text-xs sm:text-sm mt-1 ${isDarkTemplate ? 'text-slate-300' : 'text-slate-600'}`}>
              {template.subtitle[effectiveLang]}
            </p>
          </div>
          {onSwitchToPresetDrafts && (
            <button
              type="button"
              onClick={onSwitchToPresetDrafts}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                isDarkTemplate
                  ? 'border-slate-700 bg-[#0F172A] text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
              }`}
            >
              View 5 Ready Drafts
            </button>
          )}
        </div>

        {/* Language Pills + Completion Progress */}
        <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          {allowedLanguages.length > 1 && onLanguageChange && (
            <div className="flex flex-wrap gap-1.5">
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
                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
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

          <div className="flex items-center gap-2.5 ml-auto w-full sm:w-auto sm:min-w-[190px]">
            <div className={`flex-1 h-2 rounded-full overflow-hidden ${isDarkTemplate ? 'bg-slate-800' : 'bg-slate-100'}`}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${progressPct}%`, backgroundColor: primaryColor }}
              />
            </div>
            <span className={`text-xs font-semibold tabular-nums whitespace-nowrap ${isDarkTemplate ? 'text-slate-300' : 'text-slate-600'}`}>
              {validation.completedCount} / {validation.totalFields} selected
            </span>
          </div>
        </div>

        {/* Interactive Sentence Composer */}
        <div className="mt-5 space-y-2.5">
          {template.steps.map((_, idx) => renderSentenceRow(idx))}
        </div>

        {selectedCatalogItem?.cataloguePriceLabel && (
          <p className={`mt-2.5 text-[11px] ${isDarkTemplate ? 'text-slate-400' : 'text-slate-500'}`}>
            Catalogue reference for {selectedCatalogItem.name}: {selectedCatalogItem.cataloguePriceLabel} (only mentioned if you select a pricing option above).
          </p>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700"
          >
            {errorMsg}
          </div>
        )}

        {/* Composer Action Row */}
        <div className="mt-4 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            disabled={!validation.valid || isGenerating}
            onClick={handleGenerate}
            style={{ backgroundColor: primaryColor }}
            className="w-full sm:w-auto sm:flex-1 sm:min-w-[200px] min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 disabled:opacity-45 disabled:cursor-not-allowed"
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
              className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                isDarkTemplate
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Generated Editable Review Output */}
      {generatedText && (
        <div className={`${cardSurface} space-y-3`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider">
                Your Review Draft
              </span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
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
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                isDarkTemplate
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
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
            className={`w-full rounded-xl p-3.5 text-sm sm:text-base leading-relaxed resize-y border focus:outline-none ${
              isDarkTemplate
                ? 'bg-[#0F172A] border-slate-700 text-white'
                : 'bg-white border-slate-300 text-slate-900'
            }`}
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isPreview || !generatedText.trim()}
              onClick={handleCopyAndPost}
              style={{ backgroundColor: copied ? '#0F766E' : primaryColor }}
              className="flex-1 min-w-[200px] min-h-[44px] px-5 py-2.5 rounded-xl text-white font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed"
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
                  <ExternalLink className="w-3.5 h-3.5 opacity-90" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setGeneratedText('');
                setCopied(false);
              }}
              className={`min-h-[44px] px-4 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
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
