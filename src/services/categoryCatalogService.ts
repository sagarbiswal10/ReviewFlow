import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  getDefaultCategoryCatalog,
  inferSubcategoryForLegacyBusiness,
  type CategoryCatalogSnapshot,
} from '../data/businessTaxonomy';
import type {
  Business,
  BusinessMainCategoryRecord,
  BusinessSubcategoryTemplate,
  BusinessTypeRecord,
  FeedbackTemplateRecord,
} from '../types';

function mergeById<T>(
  defaults: T[],
  overrides: T[],
  getId: (item: T) => string,
  sortFn: (a: T, b: T) => number,
): T[] {
  const map = new Map<string, T>();
  for (const item of defaults) {
    map.set(getId(item), item);
  }
  for (const item of overrides) {
    map.set(getId(item), item);
  }
  return Array.from(map.values()).sort(sortFn);
}

export function subscribeToCategoryCatalog(
  onData: (catalog: CategoryCatalogSnapshot, meta: { hasRemoteOverrides: boolean }) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const defaults = getDefaultCategoryCatalog();
  let remoteCategories: BusinessMainCategoryRecord[] = [];
  let remoteTypes: BusinessTypeRecord[] = [];
  let remoteTemplates: BusinessSubcategoryTemplate[] = [];
  let remoteFeedback: FeedbackTemplateRecord[] = [];

  const emitMerged = () => {
    const hasRemoteOverrides =
      remoteCategories.length > 0 ||
      remoteTypes.length > 0 ||
      remoteTemplates.length > 0 ||
      remoteFeedback.length > 0;

    const mergedFeedback = mergeById(
      defaults.feedbackTemplates,
      remoteFeedback,
      (f) => f.subcategoryId,
      (a, b) => a.subcategoryId.localeCompare(b.subcategoryId),
    );
    const feedbackBySubId = new Map(mergedFeedback.map((f) => [f.subcategoryId, f]));

    const mergedTemplates = mergeById(
      defaults.templates,
      remoteTemplates,
      (t) => t.subcategoryId,
      (a, b) => a.subcategoryName.localeCompare(b.subcategoryName),
    ).map((tpl) => {
      const fb = feedbackBySubId.get(tpl.subcategoryId);
      if (fb && Array.isArray(fb.questions) && fb.questions.length > 0) {
        return { ...tpl, questionBank: fb.questions };
      }
      return tpl;
    });

    onData(
      {
        categories: mergeById(
          defaults.categories,
          remoteCategories,
          (c) => c.categoryId,
          (a, b) => (a.order ?? 999) - (b.order ?? 999),
        ),
        types: mergeById(
          defaults.types,
          remoteTypes,
          (t) => t.typeId,
          (a, b) => (a.order ?? 999) - (b.order ?? 999),
        ),
        templates: mergedTemplates,
        feedbackTemplates: mergedFeedback,
      },
      { hasRemoteOverrides },
    );
  };

  emitMerged();

  const handleErr = (err: Error) => {
    if (onError) onError(err);
  };

  const unsubCats = onSnapshot(
    collection(db, 'businessCategories'),
    (snap) => {
      remoteCategories = snap.docs.map((d) => ({
        ...(d.data() as BusinessMainCategoryRecord),
        categoryId: d.id,
      }));
      emitMerged();
    },
    handleErr,
  );

  const unsubTypes = onSnapshot(
    collection(db, 'businessTypes'),
    (snap) => {
      remoteTypes = snap.docs.map((d) => ({
        ...(d.data() as BusinessTypeRecord),
        typeId: d.id,
      }));
      emitMerged();
    },
    handleErr,
  );

  const unsubTemplates = onSnapshot(
    collection(db, 'businessTemplates'),
    (snap) => {
      remoteTemplates = snap.docs.map((d) => ({
        ...(d.data() as BusinessSubcategoryTemplate),
        templateId: d.id,
      }));
      emitMerged();
    },
    handleErr,
  );

  const unsubFeedback = onSnapshot(
    collection(db, 'feedbackTemplates'),
    (snap) => {
      remoteFeedback = snap.docs.map((d) => ({
        ...(d.data() as FeedbackTemplateRecord),
        templateId: d.id,
      }));
      emitMerged();
    },
    handleErr,
  );

  return () => {
    unsubCats();
    unsubTypes();
    unsubTemplates();
    unsubFeedback();
  };
}

export function useCategoryCatalog(): {
  catalog: CategoryCatalogSnapshot;
  loading: boolean;
  hasRemoteOverrides: boolean;
} {
  const [catalog, setCatalog] = useState<CategoryCatalogSnapshot>(() => getDefaultCategoryCatalog());
  const [loading, setLoading] = useState(true);
  const [hasRemoteOverrides, setHasRemoteOverrides] = useState(false);

  useEffect(() => {
    const unsub = subscribeToCategoryCatalog(
      (nextCatalog, meta) => {
        setCatalog(nextCatalog);
        setHasRemoteOverrides(meta.hasRemoteOverrides);
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
    );
    return () => unsub();
  }, []);

  return { catalog, loading, hasRemoteOverrides };
}

async function commitInChunks(
  ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }>,
): Promise<void> {
  const CHUNK_SIZE = 380;
  for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
    const chunk = ops.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const op of chunk) {
      batch.set(op.ref, op.data, { merge: true });
    }
    await batch.commit();
  }
}

export async function seedDefaultCategoryCatalog(): Promise<{ written: number }> {
  const defaults = getDefaultCategoryCatalog();
  const now = serverTimestamp();
  const ops: Array<{ ref: ReturnType<typeof doc>; data: Record<string, unknown> }> = [];

  for (const cat of defaults.categories) {
    ops.push({
      ref: doc(db, 'businessCategories', cat.categoryId),
      data: { ...cat, createdAt: now, updatedAt: now },
    });
  }
  for (const typeRec of defaults.types) {
    ops.push({
      ref: doc(db, 'businessTypes', typeRec.typeId),
      data: { ...typeRec, createdAt: now, updatedAt: now },
    });
  }
  for (const tpl of defaults.templates) {
    ops.push({
      ref: doc(db, 'businessTemplates', tpl.templateId),
      data: { ...tpl, createdAt: now, updatedAt: now },
    });
  }
  for (const fb of defaults.feedbackTemplates) {
    ops.push({
      ref: doc(db, 'feedbackTemplates', fb.templateId),
      data: { ...fb, createdAt: now, updatedAt: now },
    });
  }

  await commitInChunks(ops);
  return { written: ops.length };
}

export async function saveBusinessCategory(category: BusinessMainCategoryRecord): Promise<void> {
  const now = serverTimestamp();
  await setDoc(
    doc(db, 'businessCategories', category.categoryId),
    {
      ...category,
      updatedAt: now,
      createdAt: category.createdAt ?? now,
    },
    { merge: true },
  );
}

export async function deleteOrDeactivateCategory(
  category: BusinessMainCategoryRecord,
  hardDelete = false,
): Promise<void> {
  if (hardDelete) {
    await deleteDoc(doc(db, 'businessCategories', category.categoryId));
    return;
  }
  await saveBusinessCategory({ ...category, active: false });
}

export async function saveBusinessType(typeRecord: BusinessTypeRecord): Promise<void> {
  const now = serverTimestamp();
  await setDoc(
    doc(db, 'businessTypes', typeRecord.typeId),
    {
      ...typeRecord,
      updatedAt: now,
      createdAt: typeRecord.createdAt ?? now,
    },
    { merge: true },
  );
}

export async function saveSubcategoryAndTemplate(params: {
  typeRecord: BusinessTypeRecord;
  template: BusinessSubcategoryTemplate;
}): Promise<void> {
  const now = serverTimestamp();
  const nextTemplate: BusinessSubcategoryTemplate = {
    ...params.template,
    version: Math.max(1, (params.template.version || 0) + 1),
  };

  const existingIdx = params.typeRecord.subcategories.findIndex(
    (s) => s.subcategoryId === nextTemplate.subcategoryId,
  );
  const summary = {
    subcategoryId: nextTemplate.subcategoryId,
    name: nextTemplate.subcategoryName,
    slug: nextTemplate.subcategoryId.replace(/_/g, '-'),
    icon: nextTemplate.uiConfiguration.icon,
    legacyCategory: nextTemplate.legacyCategory,
    active: nextTemplate.active,
    order:
      existingIdx >= 0
        ? params.typeRecord.subcategories[existingIdx].order
        : params.typeRecord.subcategories.length + 1,
  };

  const updatedSubcategories =
    existingIdx >= 0
      ? params.typeRecord.subcategories.map((s, idx) => (idx === existingIdx ? summary : s))
      : [...params.typeRecord.subcategories, summary];

  const batch = writeBatch(db);
  batch.set(
    doc(db, 'businessTypes', params.typeRecord.typeId),
    {
      ...params.typeRecord,
      subcategories: updatedSubcategories,
      updatedAt: now,
      createdAt: params.typeRecord.createdAt ?? now,
    },
    { merge: true },
  );
  batch.set(
    doc(db, 'businessTemplates', nextTemplate.templateId),
    {
      ...nextTemplate,
      updatedAt: now,
      createdAt: now,
    },
    { merge: true },
  );
  batch.set(
    doc(db, 'feedbackTemplates', `fb_${nextTemplate.subcategoryId}`),
    {
      templateId: `fb_${nextTemplate.subcategoryId}`,
      subcategoryId: nextTemplate.subcategoryId,
      questions: nextTemplate.questionBank,
      version: nextTemplate.version,
      updatedAt: now,
      createdAt: now,
    },
    { merge: true },
  );
  await batch.commit();
}

export async function toggleSubcategoryVisibility(
  typeRecord: BusinessTypeRecord,
  template: BusinessSubcategoryTemplate,
  active: boolean,
): Promise<void> {
  await saveSubcategoryAndTemplate({
    typeRecord,
    template: { ...template, active },
  });
}

export async function migrateLegacyBusinesses(
  businesses: Business[],
  liveTemplates?: BusinessSubcategoryTemplate[],
): Promise<{
  updatedCount: number;
  skippedCount: number;
  results: Array<{ businessId: string; businessName: string; subcategoryName: string }>;
}> {
  const results: Array<{ businessId: string; businessName: string; subcategoryName: string }> = [];
  let skippedCount = 0;

  for (const biz of businesses) {
    if (biz.subcategoryId && biz.categoryId && biz.typeId && biz.subcategoryName) {
      skippedCount += 1;
      continue;
    }

    const inferred = inferSubcategoryForLegacyBusiness({
      category: biz.category,
      subcategoryId: biz.subcategoryId,
      name: biz.name,
      servicesOffered: biz.servicesOffered,
      productsOffered: biz.productsOffered,
    });

    const resolvedTpl =
      (liveTemplates || []).find((t) => t.subcategoryId === inferred.subcategoryId) ?? inferred;

    const now = serverTimestamp();
    const patch = {
      categoryId: resolvedTpl.categoryId,
      typeId: resolvedTpl.typeId,
      subcategoryId: resolvedTpl.subcategoryId,
      subcategoryName: resolvedTpl.subcategoryName,
      templateVersion: resolvedTpl.version || 1,
      updatedAt: now,
    };

    const batch = writeBatch(db);
    batch.update(doc(db, 'businesses', biz.id), patch);

    try {
      const pubSnap = await getDoc(doc(db, 'publicProfiles', biz.slug));
      if (pubSnap.exists()) {
        batch.update(doc(db, 'publicProfiles', biz.slug), patch);
      }
    } catch {
      // Proceed updating business doc cleanly if public profile read is unavailable
    }

    await batch.commit();
    results.push({
      businessId: biz.id,
      businessName: biz.name,
      subcategoryName: resolvedTpl.subcategoryName,
    });
  }

  return {
    updatedCount: results.length,
    skippedCount,
    results,
  };
}
