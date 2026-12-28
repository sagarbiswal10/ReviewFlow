import { useMemo, useState } from 'react';
import {
  Building2,
  Car,
  Check,
  ChevronRight,
  Dumbbell,
  GraduationCap,
  Plus,
  Search,
  Scissors,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Utensils,
  Wand2,
  Wrench,
  X,
} from 'lucide-react';
import type {
  BusinessCategory,
  BusinessCustomFieldSchema,
  BusinessSubcategoryTemplate,
} from '../types';
import {
  getResolvedSubcategoryTemplate,
  searchSubcategories,
  type CategoryCatalogSnapshot,
} from '../data/businessTaxonomy';
import { useCategoryCatalog } from '../services/categoryCatalogService';
import { suggestCategoriesFromBusinessInfo } from '../utils/categorySuggestionEngine';

export interface SubcategorySelectionPayload {
  categoryId: string;
  typeId: string;
  subcategoryId: string;
  subcategoryName: string;
  legacyCategory: BusinessCategory;
  template: BusinessSubcategoryTemplate;
}

interface DynamicCategorySelectorProps {
  categoryId?: string;
  typeId?: string;
  subcategoryId?: string;
  legacyCategory?: BusinessCategory;
  /** Additional category / subcategory display names (stored in `secondaryActivities`). */
  secondaryActivities?: string[];
  /** Live business info text (name, description, brands, products, services) for smart suggestions. */
  businessInfoText?: string;
  disabled?: boolean;
  catalogOverride?: CategoryCatalogSnapshot;
  onSelect: (payload: SubcategorySelectionPayload) => void;
  onChangeSecondaryActivities?: (activities: string[]) => void;
}

export function renderCategoryIcon(iconName?: string, className = 'w-4 h-4') {
  switch (iconName) {
    case 'Utensils':
    case 'Flame':
    case 'Coffee':
    case 'Cake':
      return <Utensils className={className} />;
    case 'Scissors':
      return <Scissors className={className} />;
    case 'ShoppingBag':
    case 'Shirt':
    case 'Gem':
    case 'Smartphone':
      return <ShoppingBag className={className} />;
    case 'Car':
      return <Car className={className} />;
    case 'Stethoscope':
      return <Stethoscope className={className} />;
    case 'Dumbbell':
      return <Dumbbell className={className} />;
    case 'Wrench':
      return <Wrench className={className} />;
    case 'GraduationCap':
      return <GraduationCap className={className} />;
    case 'Building2':
      return <Building2 className={className} />;
    default:
      return <Sparkles className={className} />;
  }
}

export function DynamicCategorySelector({
  categoryId,
  typeId,
  subcategoryId,
  legacyCategory,
  secondaryActivities = [],
  businessInfoText = '',
  disabled = false,
  catalogOverride,
  onSelect,
  onChangeSecondaryActivities,
}: DynamicCategorySelectorProps) {
  const { catalog: subscribedCatalog } = useCategoryCatalog();
  const catalog = catalogOverride ?? subscribedCatalog;
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [customInfoPrompt, setCustomInfoPrompt] = useState('');
  const [showManualBrowse, setShowManualBrowse] = useState(false);

  const resolvedTemplate = useMemo(
    () => getResolvedSubcategoryTemplate(subcategoryId, legacyCategory, catalog.templates),
    [subcategoryId, legacyCategory, catalog.templates],
  );

  const activeCategoryId = categoryId || resolvedTemplate.categoryId;
  const activeTypeId = typeId || resolvedTemplate.typeId;
  const activeSubcategoryId = subcategoryId || resolvedTemplate.subcategoryId;

  const activeCategories = useMemo(
    () => catalog.categories.filter((c) => c.active !== false),
    [catalog.categories],
  );

  const availableTypes = useMemo(() => {
    const filtered = catalog.types.filter(
      (t) => t.active !== false && t.categoryId === activeCategoryId,
    );
    return filtered.length > 0 ? filtered : catalog.types.filter((t) => t.active !== false);
  }, [catalog.types, activeCategoryId]);

  const availableSubcategories = useMemo(() => {
    const typeMatch = catalog.templates.filter(
      (t) => t.active !== false && t.typeId === activeTypeId,
    );
    if (typeMatch.length > 0) return typeMatch;
    return catalog.templates.filter(
      (t) => t.active !== false && t.categoryId === activeCategoryId,
    );
  }, [catalog.templates, activeTypeId, activeCategoryId]);

  const effectiveInfoText = (customInfoPrompt.trim() || businessInfoText.trim());
  const suggestions = useMemo(() => {
    if (!effectiveInfoText) return [];
    return suggestCategoriesFromBusinessInfo(
      { freeText: effectiveInfoText },
      catalog,
      6,
    );
  }, [effectiveInfoText, catalog]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return searchSubcategories(searchQuery, catalog).slice(0, 12);
  }, [searchQuery, catalog]);

  const normalizedSecondary = useMemo(
    () =>
      secondaryActivities
        .map((s) => s.trim())
        .filter((s) => s && s.toLowerCase() !== resolvedTemplate.subcategoryName.toLowerCase()),
    [secondaryActivities, resolvedTemplate.subcategoryName],
  );

  const hasSecondary = (name: string) =>
    normalizedSecondary.some((s) => s.toLowerCase() === name.trim().toLowerCase());

  const emitSelection = (tpl: BusinessSubcategoryTemplate) => {
    onSelect({
      categoryId: tpl.categoryId,
      typeId: tpl.typeId,
      subcategoryId: tpl.subcategoryId,
      subcategoryName: tpl.subcategoryName,
      legacyCategory: tpl.legacyCategory,
      template: tpl,
    });
    // Avoid duplicating the new primary inside secondaryActivities
    if (onChangeSecondaryActivities && hasSecondary(tpl.subcategoryName)) {
      onChangeSecondaryActivities(
        normalizedSecondary.filter(
          (s) => s.toLowerCase() !== tpl.subcategoryName.toLowerCase(),
        ),
      );
    }
  };

  const toggleSecondary = (tpl: BusinessSubcategoryTemplate) => {
    if (!onChangeSecondaryActivities) return;
    if (tpl.subcategoryId === activeSubcategoryId) return;
    const label = tpl.subcategoryName.trim();
    if (hasSecondary(label)) {
      onChangeSecondaryActivities(
        normalizedSecondary.filter((s) => s.toLowerCase() !== label.toLowerCase()),
      );
    } else if (normalizedSecondary.length < 8) {
      onChangeSecondaryActivities([...normalizedSecondary, label]);
    }
  };

  const removeSecondary = (label: string) => {
    if (!onChangeSecondaryActivities) return;
    onChangeSecondaryActivities(
      normalizedSecondary.filter((s) => s.toLowerCase() !== label.toLowerCase()),
    );
  };

  const handleCategoryChange = (nextCatId: string) => {
    const nextType =
      catalog.types.find((t) => t.active !== false && t.categoryId === nextCatId) ||
      catalog.types[0];
    const nextTpl =
      catalog.templates.find(
        (tpl) =>
          tpl.active !== false &&
          (nextType ? tpl.typeId === nextType.typeId : tpl.categoryId === nextCatId),
      ) || catalog.templates[0];
    if (nextTpl) emitSelection(nextTpl);
  };

  const handleTypeChange = (nextTypeId: string) => {
    const nextTpl =
      catalog.templates.find((tpl) => tpl.active !== false && tpl.typeId === nextTypeId) ||
      catalog.templates.find((tpl) => tpl.categoryId === activeCategoryId) ||
      catalog.templates[0];
    if (nextTpl) emitSelection(nextTpl);
  };

  const handleSubcategoryChange = (nextSubId: string) => {
    const nextTpl = catalog.templates.find((tpl) => tpl.subcategoryId === nextSubId);
    if (nextTpl) emitSelection(nextTpl);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
      {/* Executive Header Bar */}
      <div className="px-4 py-3.5 bg-gradient-to-r from-slate-50 via-white to-indigo-50/40 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0 shadow-sm">
            {renderCategoryIcon(resolvedTemplate.uiConfiguration.icon, 'w-4 h-4')}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <p className="text-[13px] font-semibold text-slate-900 leading-tight truncate">
                {resolvedTemplate.subcategoryName}
              </p>
              {normalizedSecondary.map((extra) => (
                <span
                  key={extra}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-[10px] font-semibold text-indigo-700"
                >
                  + {extra}
                </span>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 flex items-center gap-1 flex-wrap mt-0.5">
              <span>{resolvedTemplate.categoryName}</span>
              <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{resolvedTemplate.typeName}</span>
              <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
              <span className="font-semibold text-indigo-700">{resolvedTemplate.subcategoryName}</span>
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200/80 text-[10px] font-semibold uppercase tracking-[0.06em] text-indigo-700 shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
          BI &amp; AI Synced
        </span>
      </div>

      <div className="p-4 space-y-4">
        {/* Step 1: Info-First Dynamic Category Matcher */}
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/35 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800">
              <Wand2 className="w-3.5 h-3.5 text-indigo-600" />
              Describe Business Info to Match Categories
            </label>
            <span className="text-[10px] text-slate-500">
              {onChangeSecondaryActivities
                ? 'Pick 1 Primary + add multiple if needed (e.g., Cake Shop + Bakery)'
                : 'Auto-ranked from your business info'}
            </span>
          </div>
          <input
            type="text"
            disabled={disabled}
            value={customInfoPrompt}
            onChange={(e) => setCustomInfoPrompt(e.target.value)}
            placeholder={
              businessInfoText.trim()
                ? 'Using your saved business info — or type brands/items here (e.g., Nike, Puma shoes, jerseys)...'
                : 'e.g., "Nike & Puma sports shoes, jerseys, cricket bats" or "Birthday cakes and fresh bakery bread"'
            }
            className="w-full h-9 px-3 rounded-lg border border-indigo-200/80 bg-white text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-500"
          />

          {suggestions.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-0.5">
              {suggestions.map((match) => {
                const isPrimary = match.template.subcategoryId === activeSubcategoryId;
                const isExtra = hasSecondary(match.template.subcategoryName);
                return (
                  <div
                    key={match.template.subcategoryId}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] transition-colors ${
                      isPrimary
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : isExtra
                          ? 'border-indigo-400 bg-indigo-100 text-indigo-900'
                          : 'border-slate-200 bg-white text-slate-800'
                    }`}
                    title={match.reason}
                  >
                    <button
                      type="button"
                      disabled={disabled || isPrimary}
                      onClick={() => emitSelection(match.template)}
                      className="font-semibold text-left cursor-pointer disabled:cursor-default"
                    >
                      {isPrimary ? '✓ ' : ''}
                      {match.template.subcategoryName}
                    </button>
                    {onChangeSecondaryActivities && !isPrimary && (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => toggleSecondary(match.template)}
                        title={isExtra ? 'Remove additional category' : 'Add as additional category'}
                        className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold cursor-pointer ${
                          isExtra
                            ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                            : 'bg-slate-100 text-slate-700 hover:bg-indigo-100 hover:text-indigo-800'
                        }`}
                      >
                        {isExtra ? (
                          <>
                            <Check className="w-2.5 h-2.5" /> Added
                          </>
                        ) : (
                          <>
                            <Plus className="w-2.5 h-2.5" /> Also
                          </>
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Additional Categories Row */}
        {onChangeSecondaryActivities && normalizedSecondary.length > 0 && (
          <div className="flex items-center flex-wrap gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-500 mr-1">
              Additional Categories:
            </span>
            {normalizedSecondary.map((label) => (
              <span
                key={label}
                className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800"
              >
                {label}
                {!disabled && (
                  <button
                    type="button"
                    onClick={() => removeSecondary(label)}
                    className="text-indigo-500 hover:text-indigo-900 cursor-pointer"
                    aria-label={`Remove ${label}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </span>
            ))}
          </div>
        )}

        {/* Quick Search Bar across all subcategories */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            disabled={disabled}
            value={searchQuery}
            onFocus={() => setShowSearchResults(true)}
            onBlur={() => setTimeout(() => setShowSearchResults(false), 200)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSearchResults(true);
            }}
            placeholder="Search exact category (e.g., Sports Shop, Sportswear, Cake Shop, Bakery, Dental, Salon...)"
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-500 transition-colors disabled:bg-slate-100"
          />
          {showSearchResults && searchResults.length > 0 && (
            <div className="absolute z-30 left-0 right-0 mt-1.5 rounded-xl border border-slate-200 bg-white shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-100">
              {searchResults.map((tpl) => {
                const isPrimary = tpl.subcategoryId === activeSubcategoryId;
                const isExtra = hasSecondary(tpl.subcategoryName);
                return (
                  <div
                    key={tpl.subcategoryId}
                    className="px-3.5 py-2.5 hover:bg-indigo-50/40 flex items-center justify-between gap-2 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {tpl.subcategoryName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {tpl.categoryName} · {tpl.typeName}
                        {tpl.legacyCategory ? ` → ${tpl.legacyCategory}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onChangeSecondaryActivities && !isPrimary && (
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            toggleSecondary(tpl);
                          }}
                          className={`text-[10px] font-semibold px-2 py-1 rounded-lg border cursor-pointer transition-colors ${
                            isExtra
                              ? 'border-indigo-300 bg-indigo-100 text-indigo-800'
                              : 'border-slate-200 bg-white text-slate-700 hover:bg-indigo-50 hover:text-indigo-700'
                          }`}
                        >
                          {isExtra ? '✓ Added' : '+ Also'}
                        </button>
                      )}
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          emitSelection(tpl);
                          setSearchQuery('');
                          setShowSearchResults(false);
                        }}
                        className={`text-[10px] font-semibold px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                          isPrimary
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-900 text-white hover:bg-slate-800'
                        }`}
                      >
                        {isPrimary ? 'Primary' : 'Set Primary'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Manual 3-Level Browse Toggle (cleanly separated categories) */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => setShowManualBrowse((v) => !v)}
            className="text-[11px] font-semibold text-slate-600 hover:text-indigo-700 cursor-pointer"
          >
            {showManualBrowse
              ? 'Hide manual category dropdowns'
              : 'Or browse manually (Main Category → Type → Subcategory)'}
          </button>

          {(showManualBrowse || !effectiveInfoText) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500 mb-1.5">
                  1. Main Category
                </label>
                <select
                  disabled={disabled}
                  value={activeCategoryId}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-500 transition-colors disabled:bg-slate-100"
                >
                  {activeCategories.map((cat) => (
                    <option key={cat.categoryId} value={cat.categoryId}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500 mb-1.5">
                  2. Business Type
                </label>
                <select
                  disabled={disabled}
                  value={activeTypeId}
                  onChange={(e) => handleTypeChange(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-500 transition-colors disabled:bg-slate-100"
                >
                  {availableTypes.map((t) => (
                    <option key={t.typeId} value={t.typeId}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-500 mb-1.5">
                  3. Subcategory
                </label>
                <select
                  disabled={disabled}
                  value={activeSubcategoryId}
                  onChange={(e) => handleSubcategoryChange(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-indigo-200 bg-indigo-50/40 text-xs font-semibold text-indigo-950 hover:border-indigo-300 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-500 transition-colors disabled:bg-slate-100"
                >
                  {availableSubcategories.map((sub) => (
                    <option key={sub.subcategoryId} value={sub.subcategoryId}>
                      {sub.subcategoryName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface DynamicAttributesGridProps {
  customFields: BusinessCustomFieldSchema[];
  customAttributes: Record<string, string>;
  businessDescription: string;
  operatingHours: string;
  subcategoryName: string;
  onChangeCustomAttr: (key: string, val: string) => void;
  onChangeDescription: (val: string) => void;
  onChangeOperatingHours: (val: string) => void;
}

export function DynamicAttributesGrid({
  customFields,
  customAttributes,
  businessDescription,
  operatingHours,
  subcategoryName,
  onChangeCustomAttr,
  onChangeDescription,
  onChangeOperatingHours,
}: DynamicAttributesGridProps) {
  const nonOperatingFields = customFields.filter((f) => f.key !== 'operatingHours');
  const opFieldSchema = customFields.find((f) => f.key === 'operatingHours');

  return (
    <div className="space-y-3 pt-1">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            {opFieldSchema?.label || 'Opening & Closing Hours'}{' '}
            <span className="font-normal text-slate-400">(Optional)</span>
          </label>
          <input
            type="text"
            maxLength={160}
            value={operatingHours}
            onChange={(e) => onChangeOperatingHours(e.target.value)}
            placeholder={opFieldSchema?.placeholder || 'e.g., 10:00 AM – 10:00 PM'}
            className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          />
        </div>

        {nonOperatingFields.map((field) => (
          <div key={field.key}>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {field.label}{' '}
              {!field.required && <span className="font-normal text-slate-400">(Optional)</span>}
            </label>
            {field.type === 'select' && field.options && field.options.length > 0 ? (
              <select
                value={customAttributes[field.key] || ''}
                onChange={(e) => onChangeCustomAttr(field.key, e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option value="">Select {field.label}...</option>
                {field.options.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                maxLength={200}
                value={customAttributes[field.key] || ''}
                onChange={(e) => onChangeCustomAttr(field.key, e.target.value)}
                placeholder={field.placeholder}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              />
            )}
          </div>
        ))}
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          About This {subcategoryName}{' '}
          <span className="font-normal text-slate-400">(Used for SEO &amp; AI personalization)</span>
        </label>
        <textarea
          rows={2}
          maxLength={600}
          value={businessDescription}
          onChange={(e) => onChangeDescription(e.target.value)}
          placeholder={`Briefly describe what makes this ${subcategoryName.toLowerCase()} special for local customers...`}
          className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 resize-none"
        />
      </div>
    </div>
  );
}
