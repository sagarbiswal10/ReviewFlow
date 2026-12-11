import { useMemo, useState } from 'react';
import { Plus, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import type {
  Business,
  DynamicComposerCustomization,
  DynamicComposerOptionOverride,
  ReviewLanguage,
} from '../types';
import { transliterateRomanToDevanagari } from '../data/localizedQuestions';
import {
  ReviewTemplateService,
  type BlankSentiment,
  type ComposerFieldId,
} from '../services/reviewTemplateService';

interface DynamicComposerEditorSectionProps {
  business: Business;
  canEdit: boolean;
  editingLanguage: ReviewLanguage;
  composerConfig: DynamicComposerCustomization | undefined;
  onChangeComposerConfig: (next: DynamicComposerCustomization | undefined) => void;
}

const SENTIMENT_META: Record<
  BlankSentiment,
  { label: string; badgeClass: string; dotClass: string }
> = {
  positive: {
    label: 'Positive',
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
    dotClass: 'bg-emerald-500',
  },
  neutral: {
    label: 'Neutral',
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
    dotClass: 'bg-amber-400',
  },
  negative: {
    label: 'Negative',
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
    dotClass: 'bg-rose-500',
  },
};

export function DynamicComposerEditorSection({
  business,
  canEdit,
  editingLanguage,
  composerConfig,
  onChangeComposerConfig,
}: DynamicComposerEditorSectionProps) {
  const baseTemplate = useMemo(
    () =>
      ReviewTemplateService.getTemplateForCategory(
        business.category,
        business.subcategoryName,
      ),
    [business.category, business.subcategoryName],
  );
  const effectiveTemplate = useMemo(
    () => ReviewTemplateService.applyCustomization(baseTemplate, composerConfig),
    [baseTemplate, composerConfig],
  );

  const [newOptionText, setNewOptionText] = useState<Record<string, string>>({});
  const [newOptionSentiment, setNewOptionSentiment] = useState<Record<string, BlankSentiment>>({});

  const ensureConfig = (): DynamicComposerCustomization => ({
    version: 1,
    ...(composerConfig ?? {}),
    heading: { ...(composerConfig?.heading ?? {}) },
    subtitle: { ...(composerConfig?.subtitle ?? {}) },
    steps: [...(composerConfig?.steps ?? [])],
    fields: { ...(composerConfig?.fields ?? {}) },
  });

  const updateHeading = (value: string) => {
    const next = ensureConfig();
    next.heading = { ...(next.heading ?? {}), [editingLanguage]: value };
    onChangeComposerConfig(next);
  };

  const updateSubtitle = (value: string) => {
    const next = ensureConfig();
    next.subtitle = { ...(next.subtitle ?? {}), [editingLanguage]: value };
    onChangeComposerConfig(next);
  };

  const getStepOverride = (stepId: string) =>
    composerConfig?.steps?.find((s) => s.id === stepId);

  const updateStepTemplate = (stepId: string, value: string) => {
    const next = ensureConfig();
    const existingList = [...(next.steps ?? [])];
    const idx = existingList.findIndex((s) => s.id === stepId);
    const curr = idx >= 0 ? existingList[idx] : { id: stepId };
    const updated = {
      ...curr,
      sentenceTemplate: {
        ...(curr.sentenceTemplate ?? {}),
        [editingLanguage]: value,
      },
    };
    if (idx >= 0) existingList[idx] = updated;
    else existingList.push(updated);
    next.steps = existingList;
    onChangeComposerConfig(next);
  };

  const toggleStepEnabled = (stepId: string) => {
    const next = ensureConfig();
    const existingList = [...(next.steps ?? [])];
    const idx = existingList.findIndex((s) => s.id === stepId);
    const curr = idx >= 0 ? existingList[idx] : { id: stepId, enabled: true };
    const nextEnabled = curr.enabled === false;
    const updated = { ...curr, enabled: nextEnabled };
    if (idx >= 0) existingList[idx] = updated;
    else existingList.push(updated);
    next.steps = existingList;
    onChangeComposerConfig(next);
  };

  const getEditableOptions = (fieldId: Exclude<ComposerFieldId, 'item'>): DynamicComposerOptionOverride[] => {
    const overrideOpts = composerConfig?.fields?.[fieldId]?.options;
    if (overrideOpts && overrideOpts.length > 0) return overrideOpts;
    const baseOpts = baseTemplate.fieldsById[fieldId]?.options ?? [];
    return baseOpts.map((opt) => ({
      id: opt.id,
      sentiment: opt.sentiment,
      labels: { ...opt.labels },
      clauses: { ...opt.clauses },
    }));
  };

  const updateFieldPlaceholder = (fieldId: ComposerFieldId, value: string) => {
    const next = ensureConfig();
    const currField = next.fields?.[fieldId] ?? {};
    next.fields = {
      ...(next.fields ?? {}),
      [fieldId]: {
        ...currField,
        placeholder: {
          ...(currField.placeholder ?? {}),
          [editingLanguage]: value,
        },
      },
    };
    onChangeComposerConfig(next);
  };

  const updateFieldOptions = (
    fieldId: Exclude<ComposerFieldId, 'item'>,
    nextOpts: DynamicComposerOptionOverride[],
  ) => {
    const next = ensureConfig();
    const currField = next.fields?.[fieldId] ?? {};
    next.fields = {
      ...(next.fields ?? {}),
      [fieldId]: {
        ...currField,
        options: nextOpts,
      },
    };
    onChangeComposerConfig(next);
  };

  const handleOptionLabelChange = (
    fieldId: Exclude<ComposerFieldId, 'item'>,
    optIdx: number,
    value: string,
  ) => {
    const opts = getEditableOptions(fieldId).map((o, idx) => {
      if (idx !== optIdx) return o;
      const nextClauses = o.clauses ? { ...o.clauses } : undefined;
      if (nextClauses) {
        delete nextClauses[editingLanguage];
      }
      return {
        ...o,
        labels: { ...o.labels, [editingLanguage]: value },
        ...(nextClauses && Object.keys(nextClauses).length > 0 ? { clauses: nextClauses } : {}),
      };
    });
    updateFieldOptions(fieldId, opts);
  };

  const handleOptionSentimentChange = (
    fieldId: Exclude<ComposerFieldId, 'item'>,
    optIdx: number,
    sentiment: BlankSentiment,
  ) => {
    const opts = getEditableOptions(fieldId).map((o, idx) =>
      idx === optIdx ? { ...o, sentiment } : o,
    );
    updateFieldOptions(fieldId, opts);
  };

  const handleRemoveOption = (fieldId: Exclude<ComposerFieldId, 'item'>, optIdx: number) => {
    const curr = getEditableOptions(fieldId);
    if (curr.length <= 1) return;
    updateFieldOptions(
      fieldId,
      curr.filter((_, idx) => idx !== optIdx),
    );
  };

  const handleAddOption = (fieldId: Exclude<ComposerFieldId, 'item'>) => {
    const text = (newOptionText[fieldId] ?? '').trim();
    if (!text) return;
    const sentiment = newOptionSentiment[fieldId] ?? 'positive';
    const curr = getEditableOptions(fieldId);
    if (curr.length >= 15) return;
    const id = `${fieldId}_custom_${Date.now().toString(36)}`;
    const nextOpt: DynamicComposerOptionOverride = {
      id,
      sentiment,
      labels: {
        en: editingLanguage === 'en' ? text : text,
        [editingLanguage]: text,
      },
    };
    updateFieldOptions(fieldId, [...curr, nextOpt]);
    setNewOptionText((prev) => ({ ...prev, [fieldId]: '' }));
  };

  const catalogueItemCount =
    (business.productsOffered?.length || 0) + (business.servicesOffered?.length || 0);

  return (
    <div className="space-y-4">
      {/* Header & Subtitle Editor Card */}
      <div className="liquid-glass spatial-card-3d rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-full px-2.5 py-0.5 mb-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Dynamic Fill-in-the-Blank Composer</span>
            </div>
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-900">
              Edit Sentences, Blank Prompts &amp; Dropdown Options
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Customize what customers see inside each sentence blank for{' '}
              <span className="font-semibold text-slate-800">{business.name}</span>. Click{' '}
              <span className="font-semibold text-slate-800">Save Form</span> above to publish changes.
            </p>
          </div>
          {canEdit && composerConfig && (
            <button
              type="button"
              onClick={() => onChangeComposerConfig(undefined)}
              className="px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer shrink-0 self-start sm:self-auto"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Composer Defaults</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600">
              Composer Heading ({editingLanguage.toUpperCase()})
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={
                composerConfig?.heading?.[editingLanguage] ??
                effectiveTemplate.heading[editingLanguage]
              }
              onChange={(e) => updateHeading(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm font-semibold text-slate-900 bg-white disabled:bg-slate-50"
            />
          </div>
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600">
              Composer Subtitle ({editingLanguage.toUpperCase()})
            </label>
            <input
              type="text"
              disabled={!canEdit}
              value={
                composerConfig?.subtitle?.[editingLanguage] ??
                effectiveTemplate.subtitle[editingLanguage]
              }
              onChange={(e) => updateSubtitle(e.target.value)}
              className="w-full h-10 px-3 rounded-xl border border-slate-200 text-sm text-slate-800 bg-white disabled:bg-slate-50"
            />
          </div>
        </div>
      </div>

      {/* Sentence Steps & Embedded Blank Editors */}
      {baseTemplate.steps.map((baseStep, stepIdx) => {
        const stepOverride = getStepOverride(baseStep.id);
        const stepEnabled = stepOverride?.enabled !== false;
        const currentSentence =
          stepOverride?.sentenceTemplate?.[editingLanguage] ??
          baseStep.sentenceTemplate[editingLanguage];

        return (
          <div
            key={baseStep.id}
            className={`liquid-glass spatial-card-3d rounded-2xl p-5 sm:p-6 space-y-4 ${
              !stepEnabled ? 'opacity-70' : ''
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-lg px-2 py-1">
                  Sentence {stepIdx + 1}
                </span>
                <span className="text-xs text-slate-500">
                  Blanks:{' '}
                  {baseStep.fields.map((f) => `{{${f}}}`).join(', ')}
                </span>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canEdit}
                  checked={stepEnabled}
                  onChange={() => toggleStepEnabled(baseStep.id)}
                  className="w-4 h-4 rounded border-slate-300 text-teal-700"
                />
                <span>{stepEnabled ? 'Shown in Composer' : 'Hidden in Composer'}</span>
              </label>
            </div>

            {/* Editable Sentence Text */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-600">
                  Interactive Sentence Text ({editingLanguage.toUpperCase()})
                </label>
                {canEdit && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-400">Tokens:</span>
                    {['biz', ...baseStep.fields].map((tok) => (
                      <button
                        key={`${baseStep.id}-tok-${tok}`}
                        type="button"
                        onClick={() => {
                          if (currentSentence.includes(`{{${tok}}}`)) return;
                          updateStepTemplate(
                            baseStep.id,
                            `${currentSentence.trim()} {{${tok}}}`.trim(),
                          );
                        }}
                        className="px-2 py-0.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 font-mono text-[11px] text-slate-700 cursor-pointer"
                        title={`Insert {{${tok}}}`}
                      >
                        {`{{${tok}}}`}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  disabled={!canEdit}
                  value={currentSentence}
                  onChange={(e) => updateStepTemplate(baseStep.id, e.target.value)}
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-900 bg-white review-text-multilingual disabled:bg-slate-50"
                />
                {(editingLanguage === 'mr' || editingLanguage === 'hi') && canEdit && (
                  <button
                    type="button"
                    onClick={() =>
                      updateStepTemplate(
                        baseStep.id,
                        transliterateRomanToDevanagari(currentSentence),
                      )
                    }
                    disabled={!currentSentence.trim()}
                    className="h-10 px-3 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-900 cursor-pointer shrink-0 disabled:opacity-40"
                  >
                    Aa → अ
                  </button>
                )}
              </div>
            </div>

            {/* Embedded Blank Field Editors */}
            <div className="space-y-4 pt-1">
              {baseStep.fields.map((fieldId) => {
                const baseField = baseTemplate.fieldsById[fieldId];
                const effectivePlaceholder =
                  composerConfig?.fields?.[fieldId]?.placeholder?.[editingLanguage] ??
                  effectiveTemplate.fieldsById[fieldId]?.placeholder[editingLanguage] ??
                  baseField.placeholder[editingLanguage];

                return (
                  <div
                    key={`${baseStep.id}-field-${fieldId}`}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/60 p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-800 uppercase tracking-wide">
                          Blank: {baseField.ariaLabel.en} ({`{{${fieldId}}}`})
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-[11px] font-semibold text-slate-500">
                        Placeholder Inside Blank ({editingLanguage.toUpperCase()})
                      </label>
                      <div className="flex items-center gap-2 max-w-md">
                        <input
                          type="text"
                          disabled={!canEdit}
                          value={effectivePlaceholder}
                          onChange={(e) => updateFieldPlaceholder(fieldId, e.target.value)}
                          className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 review-text-multilingual disabled:bg-slate-100"
                        />
                        {(editingLanguage === 'mr' || editingLanguage === 'hi') && canEdit && (
                          <button
                            type="button"
                            onClick={() =>
                              updateFieldPlaceholder(
                                fieldId,
                                transliterateRomanToDevanagari(effectivePlaceholder),
                              )
                            }
                            disabled={!effectivePlaceholder.trim()}
                            className="h-9 px-2.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[11px] font-bold text-amber-900 cursor-pointer shrink-0"
                          >
                            Aa→अ
                          </button>
                        )}
                      </div>
                    </div>

                    {fieldId === 'item' ? (
                      <div className="rounded-lg border border-dashed border-slate-300 bg-white px-3.5 py-2.5 text-xs text-slate-600">
                        Choices for <span className="font-semibold text-slate-800">{`{{item}}`}</span>{' '}
                        load automatically from your verified Products &amp; Services catalogue (
                        <span className="font-semibold text-slate-900">{catalogueItemCount}</span>{' '}
                        items configured), plus customers can type any custom item.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-[11px] font-semibold text-slate-500">
                          Dropdown / Quick-Tap Choices ({editingLanguage.toUpperCase()})
                        </p>

                        <div className="space-y-2">
                          {getEditableOptions(fieldId).map((opt, optIdx) => {
                            const labelVal =
                              opt.labels[editingLanguage] ??
                              opt.labels.en ??
                              '';
                            return (
                              <div
                                key={opt.id}
                                className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-xl border border-slate-200/80 bg-white p-2.5"
                              >
                                <div className="flex-1 flex items-center gap-2 min-w-0">
                                  <span
                                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${SENTIMENT_META[opt.sentiment].dotClass}`}
                                  />
                                  <input
                                    type="text"
                                    disabled={!canEdit}
                                    value={labelVal}
                                    placeholder={opt.labels.en || 'Option label...'}
                                    onChange={(e) =>
                                      handleOptionLabelChange(fieldId, optIdx, e.target.value)
                                    }
                                    className="flex-1 h-9 px-2.5 rounded-lg border border-slate-200 text-xs sm:text-sm text-slate-900 review-text-multilingual disabled:bg-slate-50"
                                  />
                                  {(editingLanguage === 'mr' || editingLanguage === 'hi') &&
                                    canEdit && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleOptionLabelChange(
                                            fieldId,
                                            optIdx,
                                            transliterateRomanToDevanagari(labelVal),
                                          )
                                        }
                                        disabled={!labelVal.trim()}
                                        className="h-9 px-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[10px] font-bold text-amber-900 cursor-pointer shrink-0"
                                      >
                                        Aa→अ
                                      </button>
                                    )}
                                </div>

                                <div className="flex items-center gap-2 shrink-0 justify-end">
                                  <select
                                    disabled={!canEdit}
                                    aria-label="Option sentiment"
                                    value={opt.sentiment}
                                    onChange={(e) =>
                                      handleOptionSentimentChange(
                                        fieldId,
                                        optIdx,
                                        e.target.value as BlankSentiment,
                                      )
                                    }
                                    className={`h-9 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer ${SENTIMENT_META[opt.sentiment].badgeClass}`}
                                  >
                                    <option value="positive">Positive</option>
                                    <option value="neutral">Neutral</option>
                                    <option value="negative">Negative</option>
                                  </select>

                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveOption(fieldId, optIdx)}
                                      disabled={getEditableOptions(fieldId).length <= 1}
                                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 disabled:opacity-30 cursor-pointer"
                                      aria-label="Remove option"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {canEdit && (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                            <input
                              type="text"
                              value={newOptionText[fieldId] ?? ''}
                              onChange={(e) =>
                                setNewOptionText((prev) => ({
                                  ...prev,
                                  [fieldId]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddOption(fieldId);
                                }
                              }}
                              placeholder={`Add new option (${editingLanguage.toUpperCase()})...`}
                              className="flex-1 h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm"
                            />
                            <div className="flex items-center gap-2">
                              <select
                                aria-label="New option sentiment"
                                value={newOptionSentiment[fieldId] ?? 'positive'}
                                onChange={(e) =>
                                  setNewOptionSentiment((prev) => ({
                                    ...prev,
                                    [fieldId]: e.target.value as BlankSentiment,
                                  }))
                                }
                                className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700"
                              >
                                <option value="positive">Positive</option>
                                <option value="neutral">Neutral</option>
                                <option value="negative">Negative</option>
                              </select>
                              <button
                                type="button"
                                onClick={() => handleAddOption(fieldId)}
                                className="h-9 px-3.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>Add Option</span>
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
