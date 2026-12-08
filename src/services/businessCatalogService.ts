import type {
  Business,
  BusinessCategory,
  BusinessKnowledgeProfile,
  PublicProfile,
} from '../types';

export interface CatalogItem {
  id: string;
  name: string;
  kind: 'product' | 'service';
  category?: string;
  cataloguePriceLabel?: string;
  durationLabel?: string;
  available: boolean;
}

export interface CatalogStaffMember {
  id: string;
  name: string;
  role?: string;
}

export interface BusinessCatalog {
  businessId: string;
  businessName: string;
  category: BusinessCategory;
  subcategoryName?: string;
  locality?: string;
  city?: string;
  products: CatalogItem[];
  services: CatalogItem[];
  allItems: CatalogItem[];
  staffMembers: CatalogStaffMember[];
  specialties: string[];
  amenities: string[];
}

function normalizeToken(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function dedupeByName<T extends { name: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    const clean = item.name.trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...item, name: clean });
  }
  return out;
}

export const BusinessCatalogService = {
  /**
   * Builds a live, deduplicated business catalogue from PublicProfile or Business
   * plus an optional BusinessKnowledgeProfile. Never hardcodes product or service names.
   */
  fromProfile(
    profile: PublicProfile | Business,
    knowledgeProfile?: BusinessKnowledgeProfile | null,
  ): BusinessCatalog {
    const businessId =
      ('businessId' in profile ? profile.businessId : undefined) ||
      ('id' in profile ? profile.id : '') ||
      '';
    const businessName = normalizeToken(profile.name) || 'this business';
    const kpProducts = Array.isArray(knowledgeProfile?.products)
      ? knowledgeProfile.products
      : [];
    const kpServices = Array.isArray(knowledgeProfile?.services)
      ? knowledgeProfile.services
      : [];
    const kpStaff = Array.isArray(knowledgeProfile?.staffMembers)
      ? knowledgeProfile.staffMembers
      : [];

    const products: CatalogItem[] = [];
    for (const p of kpProducts) {
      if (p.verificationStatus === 'rejected') continue;
      if (p.active === false) continue;
      const name = normalizeToken(p.name);
      if (!name) continue;
      products.push({
        id: p.id || `prod_${products.length + 1}`,
        name,
        kind: 'product',
        category: normalizeToken(p.category) || undefined,
        cataloguePriceLabel: normalizeToken(p.priceLabel) || undefined,
        available: true,
      });
    }

    if (Array.isArray(profile.productsOffered)) {
      for (const raw of profile.productsOffered) {
        const name = normalizeToken(raw);
        if (!name) continue;
        products.push({
          id: `prod_offer_${products.length + 1}`,
          name,
          kind: 'product',
          available: true,
        });
      }
    }

    const services: CatalogItem[] = [];
    for (const s of kpServices) {
      if (s.verificationStatus === 'rejected') continue;
      if (s.active === false) continue;
      const name = normalizeToken(s.name);
      if (!name) continue;
      services.push({
        id: s.id || `svc_${services.length + 1}`,
        name,
        kind: 'service',
        category: normalizeToken(s.category) || undefined,
        cataloguePriceLabel: normalizeToken(s.priceLabel) || undefined,
        durationLabel: normalizeToken(s.durationLabel) || undefined,
        available: true,
      });
    }

    if (Array.isArray(profile.servicesOffered)) {
      for (const raw of profile.servicesOffered) {
        const name = normalizeToken(raw);
        if (!name) continue;
        services.push({
          id: `svc_offer_${services.length + 1}`,
          name,
          kind: 'service',
          available: true,
        });
      }
    }

    const dedupedProducts = dedupeByName(products);
    const dedupedServices = dedupeByName(services);
    const allItems = dedupeByName<CatalogItem>([...dedupedProducts, ...dedupedServices]);

    const staffMembers: CatalogStaffMember[] = [];
    for (const st of kpStaff) {
      if (st.verificationStatus === 'rejected') continue;
      if (st.active === false || st.customerFacing === false) continue;
      const name = normalizeToken(st.fullName);
      if (!name) continue;
      staffMembers.push({
        id: st.id || `staff_${staffMembers.length + 1}`,
        name,
        role: normalizeToken(st.designation) || undefined,
      });
    }
    if (Array.isArray(profile.publicStaffOptions)) {
      for (const raw of profile.publicStaffOptions) {
        const name = normalizeToken(raw);
        if (!name) continue;
        staffMembers.push({
          id: `pub_staff_${staffMembers.length + 1}`,
          name,
        });
      }
    }
    const cleanOwner = normalizeToken(profile.ownerName);
    if (cleanOwner) {
      staffMembers.push({ id: 'owner_staff', name: cleanOwner, role: 'Owner' });
    }

    const specialties = Array.from(
      new Set([
        ...(knowledgeProfile?.specialties || [])
          .filter((x) => x.verificationStatus !== 'rejected')
          .map((x) => normalizeToken(x.name)),
        ...(profile.specialtiesSummary || []).map(normalizeToken),
      ].filter(Boolean)),
    );

    const amenities = Array.from(
      new Set([
        ...(knowledgeProfile?.amenities || [])
          .filter((x) => x.verificationStatus !== 'rejected')
          .map((x) => normalizeToken(x.name)),
        ...(profile.amenitiesSummary || []).map(normalizeToken),
      ].filter(Boolean)),
    );

    return {
      businessId,
      businessName,
      category: profile.category,
      subcategoryName: normalizeToken(profile.subcategoryName) || undefined,
      locality: normalizeToken(profile.locality) || undefined,
      city: normalizeToken(profile.city) || undefined,
      products: dedupedProducts,
      services: dedupedServices,
      allItems,
      staffMembers: dedupeByName(staffMembers),
      specialties,
      amenities,
    };
  },

  /** Returns selectable names for inline dropdown replacements, preferring matching kind first. */
  getSwitchableItemNames(catalog: BusinessCatalog, preferredKind?: 'product' | 'service'): string[] {
    if (preferredKind === 'product' && catalog.products.length > 0) {
      const rest = catalog.services.map((s) => s.name);
      return Array.from(new Set([...catalog.products.map((p) => p.name), ...rest]));
    }
    if (preferredKind === 'service' && catalog.services.length > 0) {
      const rest = catalog.products.map((p) => p.name);
      return Array.from(new Set([...catalog.services.map((s) => s.name), ...rest]));
    }
    return catalog.allItems.map((i) => i.name);
  },
};
