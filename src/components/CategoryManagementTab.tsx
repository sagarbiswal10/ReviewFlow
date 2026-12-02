import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Database,
  Eye,
  EyeOff,
  FolderTree,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  BUSINESS_CATEGORIES,
  type Business,
  type BusinessCategory,
  type BusinessCustomFieldSchema,
  type BusinessMainCategoryRecord,
  type BusinessSubcategoryTemplate,
  type BusinessTypeRecord,
  type QuestionType,
} from '../types';
import {
  migrateLegacyBusinesses,
  saveBusinessCategory,
  saveBusinessType,
  saveSubcategoryAndTemplate,
  seedDefaultCategoryCatalog,
  toggleSubcategoryVisibility,
  useCategoryCatalog,
} from '../services/categoryCatalogService';
import { buildCategorizedSeoSuggestions } from '../utils/seoKeywordEngine';
import { DynamicAttributesGrid, renderCategoryIcon } from './DynamicCategorySelector';
import { SaasCard } from './ui/saas-primitives';

interface CategoryManagementTabProps {
  businesses: Business[];
  isDark?: boolean;
}

type EditorSubTab = 'schema' | 'seo_ai' | 'questions' | 'preview';

export function CategoryManagementTab({
  businesses,
  isDark = false,
}: CategoryManagementTabProps) {
  const { catalog, loading, hasRemoteOverrides } = useCategoryCatalog();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubId, setSelectedSubId] = useState<string>('shawarma_shop');
  const [editorTab, setEditorTab] = useState<EditorSubTab>('schema');

  const [draftTemplate, setDraftTemplate] = useState<BusinessSubcategoryTemplate | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isMigrating, setIsMigrating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Quick Add modals/forms
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatLegacy, setNewCatLegacy] = useState<BusinessCategory>('Other Businesses');

  const [showAddType, setShowAddType] = useState(false);
  const [newTypeCategoryId, setNewTypeCategoryId] = useState('cat_food_restaurants');
  const [newTypeName, setNewTypeName] = useState('');

  const [showAddSub, setShowAddSub] = useState(false);
  const [newSubTypeId, setNewSubTypeId] = useState('type_fast_food_qsr');
  const [newSubName, setNewSubName] = useState('');

  const selectedTemplate = useMemo(
    () =>
      catalog.templates.find((t) => t.subcategoryId === selectedSubId) || catalog.templates[0],
    [catalog.templates, selectedSubId],
  );

  const selectedTypeRecord = useMemo(
    () =>
      catalog.types.find((t) => t.typeId === (draftTemplate?.typeId || selectedTemplate?.typeId)) ||
      catalog.types[0],
    [catalog.types, draftTemplate?.typeId, selectedTemplate?.typeId],
  );

  useEffect(() => {
    if (selectedTemplate) {
      setDraftTemplate(JSON.parse(JSON.stringify(selectedTemplate)) as BusinessSubcategoryTemplate);
    }
  }, [selectedTemplate]);

  const legacyNeedingMigration = useMemo(
    () =>
      businesses.filter(
        (b) => !b.subcategoryId || !b.categoryId || !b.typeId || !b.subcategoryName,
      ),
    [businesses],
  );

  const filteredTree = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.categories.map((cat) => {
      const catTypes = catalog.types.filter((t) => t.categoryId === cat.categoryId);
      const typesWithSubs = catTypes
        .map((typeRec) => {
          const subs = catalog.templates.filter((tpl) => {
            if (tpl.typeId !== typeRec.typeId) return false;
            if (!q) return true;
            return (
              tpl.subcategoryName.toLowerCase().includes(q) ||
              tpl.typeName.toLowerCase().includes(q) ||
              tpl.categoryName.toLowerCase().includes(q)
            );
          });
          return { typeRec, subs };
        })
        .filter((entry) => {
          if (!q) return true;
          return entry.subs.length > 0 || entry.typeRec.name.toLowerCase().includes(q);
        });
      return { category: cat, types: typesWithSubs };
    }).filter((block) => {
      if (!q) return true;
      return block.types.length > 0 || block.category.name.toLowerCase().includes(q);
    });
  }, [catalog, searchQuery]);

  const previewSeo = useMemo(() => {
    if (!draftTemplate) return null;
    return buildCategorizedSeoSuggestions({
      businessName: draftTemplate.sampleBusinessName || `Sample ${draftTemplate.subcategoryName}`,
      category: draftTemplate.legacyCategory,
      subcategoryId: draftTemplate.subcategoryId,
      businessDescription: draftTemplate.sampleDescription || '',
      locality: 'Andheri West',
      city: 'Mumbai',
      servicesOffered: draftTemplate.servicesSchema.suggestions.slice(0, 3),
      productsOffered: draftTemplate.productsSchema.suggestions.slice(0, 3),
      liveTemplates: [draftTemplate],
    });
  }, [draftTemplate]);

  const handleSeedCatalog = async () => {
    setIsSeeding(true);
    setError(null);
    setNotice(null);
    try {
      const res = await seedDefaultCategoryCatalog();
      setNotice(`Synced ${res.written} category hierarchy, template, and question records to Firebase.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync catalog to Firebase.');
    } finally {
      setIsSeeding(false);
    }
  };

  const handleMigrateLegacy = async () => {
    setIsMigrating(true);
    setError(null);
    setNotice(null);
    try {
      const res = await migrateLegacyBusinesses(businesses, catalog.templates);
      setNotice(
        `Legacy migration complete: updated ${res.updatedCount} businesses, skipped ${res.skippedCount} already classified.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Legacy business migration failed.');
    } finally {
      setIsMigrating(false);
    }
  };

  const handleSaveTemplate = async () => {
    if (!draftTemplate || !selectedTypeRecord) return;
    setIsSaving(true);
    setError(null);
    setNotice(null);
    try {
      await saveSubcategoryAndTemplate({
        typeRecord: selectedTypeRecord,
        template: draftTemplate,
      });
      setNotice(`Saved "${draftTemplate.subcategoryName}" UI schema, SEO templates, questions & AI rules.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save subcategory template.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleSubActive = async (tpl: BusinessSubcategoryTemplate) => {
    const typeRec = catalog.types.find((t) => t.typeId === tpl.typeId);
    if (!typeRec) return;
    try {
      await toggleSubcategoryVisibility(typeRec, tpl, tpl.active === false);
      setNotice(`${tpl.subcategoryName} is now ${tpl.active === false ? 'visible' : 'hidden'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update visibility.');
    }
  };

  const handleCreateCategory = async () => {
    const clean = newCatName.trim();
    if (!clean) return;
    const catId = `cat_${clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`;
    const record: BusinessMainCategoryRecord = {
      categoryId: catId,
      name: clean,
      icon: 'Sparkles',
      description: `${clean} local businesses and service providers.`,
      legacyCategory: newCatLegacy,
      active: true,
      order: catalog.categories.length + 1,
    };
    try {
      await saveBusinessCategory(record);
      setNewCatName('');
      setShowAddCategory(false);
      setNotice(`Created Main Category "${clean}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create main category.');
    }
  };

  const handleCreateType = async () => {
    const clean = newTypeName.trim();
    if (!clean) return;
    const typeId = `type_${clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')}`;
    const record: BusinessTypeRecord = {
      typeId,
      categoryId: newTypeCategoryId,
      name: clean,
      description: clean,
      active: true,
      order: catalog.types.length + 1,
      subcategories: [],
    };
    try {
      await saveBusinessType(record);
      setNewTypeName('');
      setShowAddType(false);
      setNotice(`Created Business Type "${clean}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create business type.');
    }
  };

  const handleCreateSubcategory = async () => {
    const clean = newSubName.trim();
    if (!clean || !selectedTemplate) return;
    const typeRec = catalog.types.find((t) => t.typeId === newSubTypeId) || selectedTypeRecord;
    const catRec = catalog.categories.find((c) => c.categoryId === typeRec.categoryId);
    const subId = clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

    const nextTemplate: BusinessSubcategoryTemplate = {
      ...selectedTemplate,
      templateId: `tpl_${subId}`,
      categoryId: typeRec.categoryId,
      categoryName: catRec?.name || selectedTemplate.categoryName,
      typeId: typeRec.typeId,
      typeName: typeRec.name,
      subcategoryId: subId,
      subcategoryName: clean,
      legacyCategory: catRec?.legacyCategory || selectedTemplate.legacyCategory,
      active: true,
      version: 1,
      uiConfiguration: {
        ...selectedTemplate.uiConfiguration,
        badgeText: `${clean} Profile`,
      },
      sampleBusinessName: `Sample ${clean}`,
    };

    try {
      await saveSubcategoryAndTemplate({ typeRecord: typeRec, template: nextTemplate });
      setNewSubName('');
      setShowAddSub(false);
      setSelectedSubId(subId);
      setNotice(`Created Subcategory "${clean}" under ${typeRec.name}. Customize fields & save!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create subcategory.');
    }
  };

  const borderCls = isDark ? 'border-slate-800' : 'border-[#E9EBF0]';
  const textPrimary = isDark ? 'text-slate-100' : 'text-[#171923]';
  const textSecondary = isDark ? 'text-slate-400' : 'text-[#737887]';
  const inputCls = isDark
    ? 'bg-slate-900 border-slate-700 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900';

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <SaasCard isDark={isDark} padding="md" className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <FolderTree className="w-5 h-5 text-[#5146E5]" />
              <h2 className={`text-base font-bold tracking-tight ${textPrimary}`}>
                Dynamic Business Category &amp; UI Manager
              </h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700">
                {catalog.categories.length} Categories · {catalog.types.length} Types · {catalog.templates.length} Subcategories
              </span>
            </div>
            <p className={`text-xs mt-1 ${textSecondary}`}>
              Add or customize business categories, fields, SEO keyword templates, feedback questions &amp; AI guidance without code deployment.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSeedCatalog}
              disabled={isSeeding}
              className="px-3.5 py-2 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-xs font-semibold text-indigo-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {isSeeding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
              <span>{hasRemoteOverrides ? 'Sync Defaults to Firebase' : 'Seed Catalog to Firebase'}</span>
            </button>

            <button
              type="button"
              onClick={handleMigrateLegacy}
              disabled={isMigrating || legacyNeedingMigration.length === 0}
              className="px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-xs font-semibold text-amber-900 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isMigrating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>Migrate Legacy Businesses ({legacyNeedingMigration.length})</span>
            </button>
          </div>
        </div>

        {(notice || error) && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs font-medium border ${
              error
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-800'
            }`}
          >
            {error || notice}
          </div>
        )}
      </SaasCard>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: 3-Level Category Explorer */}
        <SaasCard isDark={isDark} padding="md" className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className={`text-xs font-bold uppercase tracking-wider ${textSecondary}`}>
              3-Level Taxonomy Tree
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowAddCategory((v) => !v)}
                className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
              >
                + Cat
              </button>
              <button
                type="button"
                onClick={() => setShowAddType((v) => !v)}
                className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold hover:bg-slate-50 cursor-pointer"
              >
                + Type
              </button>
              <button
                type="button"
                onClick={() => setShowAddSub((v) => !v)}
                className="px-2 py-1 rounded-lg bg-[#5146E5] text-white text-[11px] font-semibold hover:bg-[#4338CA] cursor-pointer"
              >
                + Subcategory
              </button>
            </div>
          </div>

          {showAddCategory && (
            <div className={`p-3 rounded-xl border ${borderCls} space-y-2 bg-slate-50/70`}>
              <p className="text-[11px] font-semibold text-slate-700">New Level-1 Category</p>
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category name (e.g., Pet Care & Services)"
                className={`w-full h-8 px-2.5 rounded-lg border text-xs ${inputCls}`}
              />
              <select
                value={newCatLegacy}
                onChange={(e) => setNewCatLegacy(e.target.value as BusinessCategory)}
                className={`w-full h-8 px-2 rounded-lg border text-xs ${inputCls}`}
              >
                {BUSINESS_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleCreateCategory}
                className="w-full h-8 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Add Main Category
              </button>
            </div>
          )}

          {showAddType && (
            <div className={`p-3 rounded-xl border ${borderCls} space-y-2 bg-slate-50/70`}>
              <p className="text-[11px] font-semibold text-slate-700">New Level-2 Business Type</p>
              <select
                value={newTypeCategoryId}
                onChange={(e) => setNewTypeCategoryId(e.target.value)}
                className={`w-full h-8 px-2 rounded-lg border text-xs ${inputCls}`}
              >
                {catalog.categories.map((c) => (
                  <option key={c.categoryId} value={c.categoryId}>{c.name}</option>
                ))}
              </select>
              <input
                type="text"
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
                placeholder="Business Type name..."
                className={`w-full h-8 px-2.5 rounded-lg border text-xs ${inputCls}`}
              />
              <button
                type="button"
                onClick={handleCreateType}
                className="w-full h-8 rounded-lg bg-slate-900 text-white text-xs font-semibold cursor-pointer"
              >
                Add Business Type
              </button>
            </div>
          )}

          {showAddSub && (
            <div className={`p-3 rounded-xl border ${borderCls} space-y-2 bg-indigo-50/50`}>
              <p className="text-[11px] font-semibold text-indigo-900">New Level-3 Subcategory</p>
              <select
                value={newSubTypeId}
                onChange={(e) => setNewSubTypeId(e.target.value)}
                className={`w-full h-8 px-2 rounded-lg border text-xs ${inputCls}`}
              >
                {catalog.types.map((t) => (
                  <option key={t.typeId} value={t.typeId}>{t.name}</option>
                ))}
              </select>
              <input
                type="text"
                value={newSubName}
                onChange={(e) => setNewSubName(e.target.value)}
                placeholder="Subcategory (e.g., Boba & Waffle Cafe)"
                className={`w-full h-8 px-2.5 rounded-lg border text-xs ${inputCls}`}
              />
              <button
                type="button"
                onClick={handleCreateSubcategory}
                className="w-full h-8 rounded-lg bg-[#5146E5] text-white text-xs font-semibold cursor-pointer"
              >
                Create Subcategory
              </button>
            </div>
          )}

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter subcategories..."
              className={`w-full h-9 pl-8 pr-3 rounded-lg border text-xs ${inputCls}`}
            />
          </div>

          {loading ? (
            <div className="py-8 flex items-center justify-center text-xs text-slate-500 gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading catalog...
            </div>
          ) : (
            <div className="max-h-[620px] overflow-y-auto space-y-3 pr-1">
              {filteredTree.map(({ category, types }) => (
                <div key={category.categoryId} className={`rounded-xl border ${borderCls} p-2.5 space-y-2`}>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[#5146E5] shrink-0">
                        {renderCategoryIcon(category.icon, 'w-3.5 h-3.5')}
                      </span>
                      <span className={`text-xs font-bold truncate ${textPrimary}`}>{category.name}</span>
                    </div>
                    <span className="text-[10px] text-slate-400 shrink-0">{types.length} types</span>
                  </div>

                  <div className="space-y-2 pl-2 border-l border-slate-200">
                    {types.map(({ typeRec, subs }) => (
                      <div key={typeRec.typeId} className="space-y-1">
                        <p className={`text-[11px] font-semibold ${textSecondary}`}>{typeRec.name}</p>
                        <div className="space-y-1">
                          {subs.map((tpl) => {
                            const isSelected = tpl.subcategoryId === draftTemplate?.subcategoryId;
                            return (
                              <div key={tpl.subcategoryId} className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setSelectedSubId(tpl.subcategoryId)}
                                  className={`flex-1 px-2.5 py-1.5 rounded-lg text-left text-xs font-medium transition-colors cursor-pointer flex items-center justify-between gap-1 ${
                                    isSelected
                                      ? 'bg-[#5146E5] text-white'
                                      : isDark
                                        ? 'hover:bg-slate-800 text-slate-300'
                                        : 'hover:bg-slate-100 text-slate-700'
                                  }`}
                                >
                                  <span className="truncate">{tpl.subcategoryName}</span>
                                  {tpl.active === false && (
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-200">
                                      Hidden
                                    </span>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleSubActive(tpl)}
                                  title={tpl.active === false ? 'Show Subcategory' : 'Hide Subcategory'}
                                  className="p-1.5 rounded-lg border border-slate-200/70 hover:bg-slate-100 text-slate-500 cursor-pointer shrink-0"
                                >
                                  {tpl.active === false ? (
                                    <EyeOff className="w-3 h-3" />
                                  ) : (
                                    <Eye className="w-3 h-3" />
                                  )}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </SaasCard>

        {/* Right: Subcategory Template Editor & Live Preview */}
        {draftTemplate && (
          <SaasCard isDark={isDark} padding="lg" className="lg:col-span-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
              <div>
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-indigo-50 text-[#5146E5] flex items-center justify-center">
                    {renderCategoryIcon(draftTemplate.uiConfiguration.icon, 'w-4 h-4')}
                  </span>
                  <div>
                    <h3 className={`text-base font-bold ${textPrimary}`}>{draftTemplate.subcategoryName}</h3>
                    <p className={`text-xs ${textSecondary}`}>
                      {draftTemplate.categoryName} → {draftTemplate.typeName} · v{draftTemplate.version}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveTemplate}
                disabled={isSaving}
                className="px-4 py-2 rounded-xl bg-[#5146E5] hover:bg-[#4338CA] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                <span>Save Subcategory Template</span>
              </button>
            </div>

            {/* Editor Sub-tabs */}
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'schema' as EditorSubTab, label: 'UI Schema & Custom Fields' },
                { id: 'seo_ai' as EditorSubTab, label: 'SEO Templates & AI Prompt' },
                { id: 'questions' as EditorSubTab, label: `Feedback Questions (${draftTemplate.questionBank.length})` },
                { id: 'preview' as EditorSubTab, label: 'Live Subcategory UI Preview' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setEditorTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    editorTab === t.id
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Tab 1: UI Schema & Custom Fields */}
            {editorTab === 'schema' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Subcategory Name</label>
                    <input
                      type="text"
                      value={draftTemplate.subcategoryName}
                      onChange={(e) =>
                        setDraftTemplate({ ...draftTemplate, subcategoryName: e.target.value })
                      }
                      className={`w-full h-9 px-3 rounded-lg border text-xs ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">UI Profile Badge</label>
                    <input
                      type="text"
                      value={draftTemplate.uiConfiguration.badgeText}
                      onChange={(e) =>
                        setDraftTemplate({
                          ...draftTemplate,
                          uiConfiguration: { ...draftTemplate.uiConfiguration, badgeText: e.target.value },
                        })
                      }
                      className={`w-full h-9 px-3 rounded-lg border text-xs ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Legacy Compatibility Group</label>
                    <select
                      value={draftTemplate.legacyCategory}
                      onChange={(e) =>
                        setDraftTemplate({
                          ...draftTemplate,
                          legacyCategory: e.target.value as BusinessCategory,
                        })
                      }
                      className={`w-full h-9 px-2.5 rounded-lg border text-xs ${inputCls}`}
                    >
                      {BUSINESS_CATEGORIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Products & Services Schemas */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className={`p-4 rounded-xl border ${borderCls} space-y-2.5`}>
                    <p className="text-xs font-bold text-slate-800">Products / Items Schema</p>
                    <input
                      type="text"
                      value={draftTemplate.productsSchema.label}
                      onChange={(e) =>
                        setDraftTemplate({
                          ...draftTemplate,
                          productsSchema: { ...draftTemplate.productsSchema, label: e.target.value },
                        })
                      }
                      placeholder="Label"
                      className={`w-full h-8 px-2.5 rounded-lg border text-xs ${inputCls}`}
                    />
                    <input
                      type="text"
                      value={draftTemplate.productsSchema.emptyState}
                      onChange={(e) =>
                        setDraftTemplate({
                          ...draftTemplate,
                          productsSchema: { ...draftTemplate.productsSchema, emptyState: e.target.value },
                        })
                      }
                      placeholder="Empty state prompt"
                      className={`w-full h-8 px-2.5 rounded-lg border text-xs ${inputCls}`}
                    />
                    <textarea
                      rows={2}
                      value={draftTemplate.productsSchema.suggestions.join(', ')}
                      onChange={(e) =>
                        setDraftTemplate({
                          ...draftTemplate,
                          productsSchema: {
                            ...draftTemplate.productsSchema,
                            suggestions: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                          },
                        })
                      }
                      placeholder="Comma-separated suggested items..."
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs ${inputCls}`}
                    />
                  </div>

                  <div className={`p-4 rounded-xl border ${borderCls} space-y-2.5`}>
                    <p className="text-xs font-bold text-slate-800">Services Schema</p>
                    <input
                      type="text"
                      value={draftTemplate.servicesSchema.label}
                      onChange={(e) =>
                        setDraftTemplate({
                          ...draftTemplate,
                          servicesSchema: { ...draftTemplate.servicesSchema, label: e.target.value },
                        })
                      }
                      placeholder="Label"
                      className={`w-full h-8 px-2.5 rounded-lg border text-xs ${inputCls}`}
                    />
                    <input
                      type="text"
                      value={draftTemplate.servicesSchema.emptyState}
                      onChange={(e) =>
                        setDraftTemplate({
                          ...draftTemplate,
                          servicesSchema: { ...draftTemplate.servicesSchema, emptyState: e.target.value },
                        })
                      }
                      placeholder="Empty state prompt"
                      className={`w-full h-8 px-2.5 rounded-lg border text-xs ${inputCls}`}
                    />
                    <textarea
                      rows={2}
                      value={draftTemplate.servicesSchema.suggestions.join(', ')}
                      onChange={(e) =>
                        setDraftTemplate({
                          ...draftTemplate,
                          servicesSchema: {
                            ...draftTemplate.servicesSchema,
                            suggestions: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                          },
                        })
                      }
                      placeholder="Comma-separated suggested services..."
                      className={`w-full px-2.5 py-1.5 rounded-lg border text-xs ${inputCls}`}
                    />
                  </div>
                </div>

                {/* Dynamic Custom Attributes Editor */}
                <div className={`p-4 rounded-xl border ${borderCls} space-y-3`}>
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-800">
                      Subcategory Custom Attributes ({draftTemplate.customFields.length})
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const nextField: BusinessCustomFieldSchema = {
                          key: `attr_${draftTemplate.customFields.length + 1}`,
                          label: 'Custom Attribute',
                          placeholder: 'e.g., Specialty detail',
                          type: 'text',
                        };
                        setDraftTemplate({
                          ...draftTemplate,
                          customFields: [...draftTemplate.customFields, nextField],
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" /> Add Field
                    </button>
                  </div>

                  <div className="space-y-2">
                    {draftTemplate.customFields.map((field, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                        <input
                          type="text"
                          value={field.key}
                          onChange={(e) => {
                            const copy = [...draftTemplate.customFields];
                            copy[idx] = { ...field, key: e.target.value };
                            setDraftTemplate({ ...draftTemplate, customFields: copy });
                          }}
                          placeholder="Key"
                          className={`col-span-3 h-8 px-2 rounded-lg border text-xs font-mono ${inputCls}`}
                        />
                        <input
                          type="text"
                          value={field.label}
                          onChange={(e) => {
                            const copy = [...draftTemplate.customFields];
                            copy[idx] = { ...field, label: e.target.value };
                            setDraftTemplate({ ...draftTemplate, customFields: copy });
                          }}
                          placeholder="Field Label"
                          className={`col-span-4 h-8 px-2 rounded-lg border text-xs ${inputCls}`}
                        />
                        <input
                          type="text"
                          value={field.placeholder}
                          onChange={(e) => {
                            const copy = [...draftTemplate.customFields];
                            copy[idx] = { ...field, placeholder: e.target.value };
                            setDraftTemplate({ ...draftTemplate, customFields: copy });
                          }}
                          placeholder="Placeholder"
                          className={`col-span-4 h-8 px-2 rounded-lg border text-xs ${inputCls}`}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraftTemplate({
                              ...draftTemplate,
                              customFields: draftTemplate.customFields.filter((_, i) => i !== idx),
                            })
                          }
                          className="col-span-1 h-8 flex items-center justify-center text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: SEO & AI Instructions */}
            {editorTab === 'seo_ai' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Primary SEO Keyword Patterns (comma-separated, supports {'{locality}'}, {'{city}'})
                  </label>
                  <textarea
                    rows={2}
                    value={draftTemplate.seoConfiguration.primaryPatterns.join(', ')}
                    onChange={(e) =>
                      setDraftTemplate({
                        ...draftTemplate,
                        seoConfiguration: {
                          ...draftTemplate.seoConfiguration,
                          primaryPatterns: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        },
                      })
                    }
                    className={`w-full px-3 py-2 rounded-lg border text-xs ${inputCls}`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Secondary / Long-Tail SEO Keywords (comma-separated)
                  </label>
                  <textarea
                    rows={2}
                    value={draftTemplate.seoConfiguration.secondaryKeywords.join(', ')}
                    onChange={(e) =>
                      setDraftTemplate({
                        ...draftTemplate,
                        seoConfiguration: {
                          ...draftTemplate.seoConfiguration,
                          secondaryKeywords: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                        },
                      })
                    }
                    className={`w-full px-3 py-2 rounded-lg border text-xs ${inputCls}`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subcategory AI Writing Instructions
                  </label>
                  <textarea
                    rows={3}
                    value={draftTemplate.aiInstructions}
                    onChange={(e) =>
                      setDraftTemplate({ ...draftTemplate, aiInstructions: e.target.value })
                    }
                    className={`w-full px-3 py-2 rounded-lg border text-xs ${inputCls}`}
                  />
                </div>
              </div>
            )}

            {/* Tab 3: Feedback Questions & Translations */}
            {editorTab === 'questions' && (
              <div className="space-y-3">
                {draftTemplate.questionBank.map((q, qIdx) => (
                  <div key={q.id} className={`p-3.5 rounded-xl border ${borderCls} space-y-2.5`}>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-slate-400">Q{qIdx + 1}</span>
                      <input
                        type="text"
                        value={q.prompt}
                        onChange={(e) => {
                          const next = [...draftTemplate.questionBank];
                          next[qIdx] = { ...q, prompt: e.target.value };
                          setDraftTemplate({ ...draftTemplate, questionBank: next });
                        }}
                        className={`flex-1 h-8 px-2.5 rounded-lg border text-xs font-semibold ${inputCls}`}
                      />
                      <select
                        value={q.type}
                        onChange={(e) => {
                          const next = [...draftTemplate.questionBank];
                          next[qIdx] = { ...q, type: e.target.value as QuestionType };
                          setDraftTemplate({ ...draftTemplate, questionBank: next });
                        }}
                        className={`h-8 px-2 rounded-lg border text-xs ${inputCls}`}
                      >
                        <option value="multiple">Multiple</option>
                        <option value="single">Single</option>
                        <option value="rating">Star Rating</option>
                        <option value="boolean">Yes/No</option>
                        <option value="text">Text</option>
                      </select>
                    </div>

                    {q.type !== 'text' && (
                      <input
                        type="text"
                        value={q.options.join(', ')}
                        onChange={(e) => {
                          const next = [...draftTemplate.questionBank];
                          next[qIdx] = {
                            ...q,
                            options: e.target.value.split(',').map((o) => o.trim()).filter(Boolean),
                          };
                          setDraftTemplate({ ...draftTemplate, questionBank: next });
                        }}
                        placeholder="Comma-separated options"
                        className={`w-full h-8 px-2.5 rounded-lg border text-xs ${inputCls}`}
                      />
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(['hi', 'mr', 'hinglish'] as const).map((lang) => (
                        <input
                          key={lang}
                          type="text"
                          value={q.translations?.[lang]?.prompt || ''}
                          onChange={(e) => {
                            const next = [...draftTemplate.questionBank];
                            const prevTrans = q.translations || {};
                            next[qIdx] = {
                              ...q,
                              translations: {
                                ...prevTrans,
                                [lang]: {
                                  prompt: e.target.value,
                                  options: prevTrans[lang]?.options || [...q.options],
                                },
                              },
                            };
                            setDraftTemplate({ ...draftTemplate, questionBank: next });
                          }}
                          placeholder={`${lang.toUpperCase()} prompt translation`}
                          className={`h-8 px-2 rounded-lg border text-[11px] ${inputCls}`}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Tab 4: Live UI Preview */}
            {editorTab === 'preview' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl border border-indigo-200/70 bg-indigo-50/40 space-y-3">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#5146E5]" />
                    <p className="text-xs font-bold text-slate-900">
                      Live Setup Form Preview — {draftTemplate.subcategoryName}
                    </p>
                  </div>
                  <DynamicAttributesGrid
                    customFields={draftTemplate.customFields}
                    customAttributes={{}}
                    businessDescription={draftTemplate.sampleDescription || ''}
                    operatingHours="10:00 AM – 10:00 PM"
                    subcategoryName={draftTemplate.subcategoryName}
                    onChangeCustomAttr={() => {}}
                    onChangeDescription={() => {}}
                    onChangeOperatingHours={() => {}}
                  />
                </div>

                {previewSeo?.bucketsByLanguage.en && (
                  <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                    <p className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-teal-700" />
                      <span>Auto-Generated Categorized SEO Keywords Preview (Mumbai)</span>
                    </p>
                    <p className="text-[11px] text-slate-600">
                      <strong>Primary:</strong> {previewSeo.bucketsByLanguage.en.primary.join(' · ')}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      <strong>Secondary:</strong> {previewSeo.bucketsByLanguage.en.secondary.join(' · ')}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      <strong>Location:</strong> {previewSeo.bucketsByLanguage.en.locationBased.join(' · ')}
                    </p>
                  </div>
                )}

                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2">
                  <p className="text-xs font-bold text-slate-900">Customer Feedback Questions Preview</p>
                  <div className="space-y-2">
                    {draftTemplate.questionBank.map((q, idx) => (
                      <div key={q.id} className="p-2.5 rounded-lg bg-slate-50 border border-slate-200/70">
                        <p className="text-xs font-semibold text-slate-800">
                          {idx + 1}. {q.prompt} <span className="text-[10px] text-slate-500">({q.type})</span>
                        </p>
                        {q.options.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1.5">
                            {q.options.map((o) => (
                              <span key={o} className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] text-slate-700 inline-flex items-center gap-1">
                                <Check className="w-2.5 h-2.5 text-teal-600" />
                                {o}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </SaasCard>
        )}
      </div>
    </div>
  );
}
