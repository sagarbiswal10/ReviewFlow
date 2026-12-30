import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type {
  Business,
  BusinessKnowledgeProfile,
  BusinessKnowledgeProfileVersion,
} from '../types';
import { buildDynamicDashboardConfig } from '../utils/dynamicUiEngine';
import {
  computeOverallVerificationStatus,
  extractVerifiedSummariesForBusinessSync,
  mergeStaffOptionsIntoQuestions,
  sanitizePublicStaffOptions,
  setVerificationOnAllSuggestedItems,
  synthesizeFallbackKnowledgeProfile,
} from '../utils/knowledgeProfilePure';

export {
  computeOverallVerificationStatus,
  extractVerifiedSummariesForBusinessSync,
  mergeStaffOptionsIntoQuestions,
  sanitizePublicStaffOptions,
  setVerificationOnAllSuggestedItems,
  synthesizeFallbackKnowledgeProfile,
};

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto === Object.prototype || proto === null) {
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        if (v !== undefined) {
          out[k] = stripUndefinedDeep(v);
        }
      }
      return out as T;
    }
  }
  return value;
}

export function subscribeToBusinessKnowledgeProfile(
  business: Business,
  onData: (profile: BusinessKnowledgeProfile, meta: { existsInFirestore: boolean }) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const ref = doc(db, 'businessKnowledgeProfiles', business.id);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(synthesizeFallbackKnowledgeProfile(business), { existsInFirestore: false });
        return;
      }
      const raw = snap.data() as BusinessKnowledgeProfile;
      const fallback = synthesizeFallbackKnowledgeProfile(business);
      const merged: BusinessKnowledgeProfile = {
        ...fallback,
        ...raw,
        businessId: business.id,
        ownerId: raw.ownerId || business.ownerId,
        clientEmail: raw.clientEmail ?? business.clientEmail ?? '',
        products: Array.isArray(raw.products) ? raw.products : fallback.products,
        services: Array.isArray(raw.services) ? raw.services : fallback.services,
        staffMembers: Array.isArray(raw.staffMembers) ? raw.staffMembers : [],
        specialties: Array.isArray(raw.specialties) ? raw.specialties : fallback.specialties,
        amenities: Array.isArray(raw.amenities) ? raw.amenities : [],
        experienceAttributes: Array.isArray(raw.experienceAttributes) ? raw.experienceAttributes : [],
        uiConfiguration:
          raw.uiConfiguration ||
          buildDynamicDashboardConfig({
            businessName: raw.businessIdentity?.businessName || business.name,
            mainCategory: raw.businessIdentity?.mainCategory || business.category,
            customBusinessType: raw.businessIdentity?.customBusinessType,
            secondaryActivities: raw.businessIdentity?.secondaryActivities,
            businessDescription: raw.businessDescription,
            products: raw.products,
            services: raw.services,
            staffMembers: raw.staffMembers,
          }),
      };
      onData(merged, { existsInFirestore: true });
    },
    (err) => {
      onData(synthesizeFallbackKnowledgeProfile(business), { existsInFirestore: false });
      if (onError) onError(err);
    },
  );
}

export function useBusinessKnowledgeProfile(business: Business | null): {
  profile: BusinessKnowledgeProfile | null;
  loading: boolean;
  existsInFirestore: boolean;
} {
  const [profile, setProfile] = useState<BusinessKnowledgeProfile | null>(() =>
    business ? synthesizeFallbackKnowledgeProfile(business) : null,
  );
  const [loading, setLoading] = useState<boolean>(Boolean(business));
  const [existsInFirestore, setExistsInFirestore] = useState(false);

  useEffect(() => {
    if (!business) {
      setProfile(null);
      setLoading(false);
      setExistsInFirestore(false);
      return;
    }
    setLoading(true);
    const unsub = subscribeToBusinessKnowledgeProfile(
      business,
      (nextProfile, meta) => {
        setProfile(nextProfile);
        setExistsInFirestore(meta.existsInFirestore);
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
    );
    return () => unsub();
  }, [business?.id]);

  return { profile, loading, existsInFirestore };
}

export function subscribeToAllKnowledgeProfiles(
  onData: (profiles: BusinessKnowledgeProfile[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  return onSnapshot(
    query(collection(db, 'businessKnowledgeProfiles'), limit(500)),
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          ...(d.data() as BusinessKnowledgeProfile),
          businessId: d.id,
        })),
      );
    },
    (err) => {
      if (onError) onError(err);
    },
  );
}

export function subscribeToProfileVersions(
  businessId: string,
  onData: (versions: BusinessKnowledgeProfileVersion[]) => void,
): Unsubscribe {
  return onSnapshot(
    query(
      collection(db, 'businessKnowledgeProfileVersions'),
      where('businessId', '==', businessId),
      orderBy('profileVersion', 'desc'),
      limit(25),
    ),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as BusinessKnowledgeProfileVersion));
    },
    () => {
      onData([]);
    },
  );
}

export async function saveBusinessKnowledgeProfile(
  business: Pick<Business, 'id' | 'ownerId' | 'clientEmail' | 'slug'>,
  nextProfile: BusinessKnowledgeProfile,
  options: {
    changeSummary?: string;
    syncBusinessSummary?: boolean;
    incrementVersion?: boolean;
    legacyCategory?: Business['category'];
  } = {},
): Promise<BusinessKnowledgeProfile> {
  const now = serverTimestamp();
  const nextVersion =
    options.incrementVersion === false
      ? Math.max(1, nextProfile.profileVersion || 1)
      : Math.max(1, (nextProfile.profileVersion || 0) + 1);

  const recomputedUi = buildDynamicDashboardConfig({
    businessName: nextProfile.businessIdentity.businessName,
    mainCategory: nextProfile.businessIdentity.mainCategory,
    customBusinessType: nextProfile.businessIdentity.customBusinessType,
    secondaryActivities: nextProfile.businessIdentity.secondaryActivities,
    businessDescription: nextProfile.businessDescription,
    products: nextProfile.products,
    services: nextProfile.services,
    staffMembers: nextProfile.staffMembers,
  });

  const verificationStatus = computeOverallVerificationStatus(nextProfile);

  const cleanSnapshot: Omit<BusinessKnowledgeProfile, 'createdAt' | 'updatedAt'> =
    stripUndefinedDeep({
      ...nextProfile,
      businessId: business.id,
      ownerId: business.ownerId,
      clientEmail: business.clientEmail || nextProfile.clientEmail || '',
      profileVersion: nextVersion,
      uiConfiguration: recomputedUi,
      verificationStatus,
    });

  const batch = writeBatch(db);
  const profileRef = doc(db, 'businessKnowledgeProfiles', business.id);
  const existingSnap = await getDoc(profileRef).catch(() => null);

  batch.set(
    profileRef,
    {
      ...cleanSnapshot,
      ...(existingSnap && existingSnap.exists() ? {} : { createdAt: now }),
      updatedAt: now,
    },
    { merge: true },
  );

  const versionId = `${business.id}_v${nextVersion}_${Date.now().toString(36)}`;
  const versionRecord: BusinessKnowledgeProfileVersion = stripUndefinedDeep({
    versionId,
    businessId: business.id,
    ownerId: business.ownerId,
    profileVersion: nextVersion,
    changeSummary: options.changeSummary || `Updated Business Knowledge Profile (v${nextVersion})`,
    changedByEmail: auth.currentUser?.email || undefined,
    snapshot: cleanSnapshot,
  });

  batch.set(doc(db, 'businessKnowledgeProfileVersions', versionId), {
    ...versionRecord,
    createdAt: now,
  });

  if (options.syncBusinessSummary !== false) {
    const summary = extractVerifiedSummariesForBusinessSync({
      ...cleanSnapshot,
    });
    const bizRef = doc(db, 'businesses', business.id);
    const bizSnap = await getDoc(bizRef).catch(() => null);
    const existingQuestions =
      bizSnap && bizSnap.exists()
        ? (bizSnap.data()?.questions as Business['questions'] | undefined)
        : undefined;
    const syncedQuestions = Array.isArray(existingQuestions)
      ? mergeStaffOptionsIntoQuestions(existingQuestions, summary.publicStaffOptions, {
          autoIncludeStaff: cleanSnapshot.feedbackConfiguration?.autoIncludeStaffQuestion !== false,
          staffPrompt: cleanSnapshot.uiConfiguration?.staffQuestionPrompt,
        })
      : undefined;

    const syncPatch = stripUndefinedDeep({
      productsOffered: summary.productsOffered,
      servicesOffered: summary.servicesOffered,
      publicStaffOptions: summary.publicStaffOptions,
      specialtiesSummary: summary.specialtiesSummary,
      amenitiesSummary: summary.amenitiesSummary,
      customBusinessType: summary.customBusinessType,
      ...(summary.customBusinessType ? { subcategoryName: summary.customBusinessType } : {}),
      ...(options.legacyCategory ? { category: options.legacyCategory } : {}),
      secondaryActivities: summary.secondaryActivities,
      businessDescription: summary.businessDescription,
      knowledgeProfileVersion: summary.knowledgeProfileVersion,
      ...(syncedQuestions ? { questions: syncedQuestions } : {}),
      updatedAt: now,
    });

    batch.update(bizRef, syncPatch);
    if (business.slug) {
      const pubSnap = await getDoc(doc(db, 'publicProfiles', business.slug)).catch(() => null);
      if (pubSnap && pubSnap.exists()) {
        batch.update(doc(db, 'publicProfiles', business.slug), syncPatch);
      }
    }
  }

  await batch.commit();
  return cleanSnapshot;
}

export async function migrateExistingBusinessesToKnowledgeProfiles(
  businesses: Business[],
): Promise<{
  migratedCount: number;
  skippedCount: number;
  migratedIds: string[];
}> {
  let migratedCount = 0;
  let skippedCount = 0;
  const migratedIds: string[] = [];

  for (const biz of businesses) {
    const existing = await getDoc(doc(db, 'businessKnowledgeProfiles', biz.id)).catch(() => null);
    if (existing && existing.exists()) {
      skippedCount += 1;
      continue;
    }

    const synthesized = synthesizeFallbackKnowledgeProfile(biz, 'legacy_migration');
    await saveBusinessKnowledgeProfile(
      biz,
      { ...synthesized, profileVersion: 0 },
      {
        changeSummary: 'Non-destructive v1 migration from existing business record',
        syncBusinessSummary: true,
      },
    );
    migratedCount += 1;
    migratedIds.push(biz.id);
  }

  return { migratedCount, skippedCount, migratedIds };
}
