import { useMemo, useState } from 'react';
import {
  Building2,
  Car,
  ChevronRight,
  Dumbbell,
  GraduationCap,
  Search,
  Scissors,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Utensils,
  Wrench,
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
  disabled?: boolean;
  catalogOverride?: CategoryCatalogSnapshot;
  onSelect: (payload: SubcategorySelectionPayload) => void;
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
  disabled = false,
  catalogOverride,
  onSelect,
}: DynamicCategorySelectorProps) {
  const { catalog: subscribedCatalog } = useCategoryCatalog();
  const catalog = catalogOverride ?? subscribedCatalog;
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchResults, setShowSearchResults] = useState(false);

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

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return searchSubcategories(searchQuery, catalog).slice(0, 12);
  }, [searchQuery, catalog]);

  const emitSelection = (tpl: BusinessSubcategoryTemplate) => {
    onSelect({
      categoryId: tpl.categoryId,
      typeId: tpl.typeId,
      subcategoryId: tpl.subcategoryId,
      subcategoryName: tpl.subcategoryName,
      legacyCategory: tpl.legacyCategory,
      template: tpl,
    });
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
            <p className="text-[13px] font-semibold text-slate-900 leading-tight truncate">
              {resolvedTemplate.uiConfiguration.badgeText || resolvedTemplate.subcategoryName}
            </p>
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
        {/* Quick Search Bar across all subcategories */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            disabled={disabled}
            value={searchQuery}
            onFocus={() => setShowSearchResults(true)}
            onBlur={() => setTimeout(() => setShowSearchResults(false), 180)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowSearchResults(true);
            }}
            placeholder="Search business type (e.g., Sports Shop, Restaurant, Dental, Gym, Salon, Other...)"
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:ring-2 focus:ring-indigo-600/15 focus:border-indigo-500 transition-colors disabled:bg-slate-100"
          />
          {showSearchResults && searchResults.length > 0 && (
            <div className="absolute z-30 left-0 right-0 mt-1.5 rounded-xl border border-slate-200 bg-white shadow-xl max-h-64 overflow-y-auto divide-y divide-slate-100">
              {searchResults.map((tpl) => (
                <button
                  key={tpl.subcategoryId}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    emitSelection(tpl);
                    setSearchQuery('');
                    setShowSearchResults(false);
                  }}
                  className="w-full px-3.5 py-2.5 text-left hover:bg-indigo-50/60 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{tpl.subcategoryName}</p>
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {tpl.categoryName} · {tpl.typeName}
                      {tpl.legacyCategory ? ` → ${tpl.legacyCategory}` : ''}
                    </p>
                  </div>
                  <span className="text-[10px] font-semibold px-2.5 py-1 rounded-lg bg-slate-900 text-white shrink-0">
                    Select
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 3-Level Cascading Selectors */}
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
