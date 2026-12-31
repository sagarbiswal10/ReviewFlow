import { validateGoogleReviewUrl } from '../../src/utils/googleConnection.js';

export interface PlaceSearchResultItem {
  placeId: string;
  businessName: string;
  address: string;
  primaryType?: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
}

export interface PlaceDetailsResult {
  placeId: string;
  businessName: string;
  address: string;
  reviewUrl: string;
  googleMapsUri?: string;
  rating?: number;
  userRatingCount?: number;
  missingReviewUrl: boolean;
}

export interface GooglePlacesUsageSnapshot {
  dateKey: string;
  configured: boolean;
  textSearchCalls: number;
  textSearchCacheHits: number;
  textSearchDailyLimit: number;
  placeDetailsCalls: number;
  placeDetailsCacheHits: number;
  placeDetailsDailyLimit: number;
  errors: number;
}

const SEARCH_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const DETAILS_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_CACHE_ENTRIES = 500;

const searchCache = new Map<string, { items: PlaceSearchResultItem[]; expiresAt: number }>();
const detailsCache = new Map<string, { result: PlaceDetailsResult; expiresAt: number }>();

const usageState = {
  dateKey: new Date().toISOString().slice(0, 10),
  textSearchCalls: 0,
  textSearchCacheHits: 0,
  placeDetailsCalls: 0,
  placeDetailsCacheHits: 0,
  errors: 0,
};

function rollUsageDayIfNeeded() {
  const today = new Date().toISOString().slice(0, 10);
  if (usageState.dateKey !== today) {
    usageState.dateKey = today;
    usageState.textSearchCalls = 0;
    usageState.textSearchCacheHits = 0;
    usageState.placeDetailsCalls = 0;
    usageState.placeDetailsCacheHits = 0;
    usageState.errors = 0;
  }
}

function cleanEnvValue(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/^["']|["']$/g, '').trim();
}

export function getGoogleMapsApiKey(): string {
  return cleanEnvValue(process.env.GOOGLE_MAPS_API_KEY);
}

function getDailyLimit(envName: string, fallback: number): number {
  const n = Number(cleanEnvValue(process.env[envName]));
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : fallback;
}

export function getGooglePlacesUsageSnapshot(): GooglePlacesUsageSnapshot {
  rollUsageDayIfNeeded();
  return {
    dateKey: usageState.dateKey,
    configured: Boolean(getGoogleMapsApiKey()),
    textSearchCalls: usageState.textSearchCalls,
    textSearchCacheHits: usageState.textSearchCacheHits,
    textSearchDailyLimit: getDailyLimit('GOOGLE_PLACES_TEXT_SEARCH_DAILY_LIMIT', 500),
    placeDetailsCalls: usageState.placeDetailsCalls,
    placeDetailsCacheHits: usageState.placeDetailsCacheHits,
    placeDetailsDailyLimit: getDailyLimit('GOOGLE_PLACES_DETAILS_DAILY_LIMIT', 300),
    errors: usageState.errors,
  };
}

export function __resetGooglePlacesCacheForTests() {
  searchCache.clear();
  detailsCache.clear();
  usageState.dateKey = new Date().toISOString().slice(0, 10);
  usageState.textSearchCalls = 0;
  usageState.textSearchCacheHits = 0;
  usageState.placeDetailsCalls = 0;
  usageState.placeDetailsCacheHits = 0;
  usageState.errors = 0;
}

function pruneMapIfLarge<K, V>(map: Map<K, V>) {
  if (map.size <= MAX_CACHE_ENTRIES) return;
  const firstKey = map.keys().next().value;
  if (firstKey !== undefined) {
    map.delete(firstKey);
  }
}

function sanitizePlaceId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim().replace(/^places\//, '');
  if (!/^[A-Za-z0-9_-]{8,220}$/.test(clean)) return '';
  return clean;
}

function mapPlacesHttpError(status: number, bodyText: string): {
  httpStatus: number;
  code: string;
  error: string;
  fallbackToManual: true;
} {
  const lower = bodyText.toLowerCase();
  if (lower.includes('billing') || lower.includes('billing_disabled')) {
    return {
      httpStatus: 503,
      code: 'BILLING_DISABLED',
      error:
        'Google Places API billing is not active on this server. You can still connect your review link for free using the Manual option.',
      fallbackToManual: true,
    };
  }
  if (status === 401 || status === 403 || lower.includes('api_key') || lower.includes('permission_denied')) {
    return {
      httpStatus: 503,
      code: 'PLACES_API_FORBIDDEN',
      error:
        'Google Places API key is restricted or not enabled for Places API (New). Use the free Manual review link option instead.',
      fallbackToManual: true,
    };
  }
  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return {
      httpStatus: 429,
      code: 'PLACES_QUOTA_EXCEEDED',
      error:
        'Google Maps search quota is temporarily reached. Please retry shortly or use the free Manual review link option.',
      fallbackToManual: true,
    };
  }
  return {
    httpStatus: 502,
    code: 'PLACES_UPSTREAM_ERROR',
    error:
      'Could not reach Google Places right now. Please try again or paste your review link manually for free.',
    fallbackToManual: true,
  };
}

/**
 * Google Places API Text Search (New).
 * Only fetches lightweight display fields — never fetches `googleMapsLinks` for search lists.
 */
export async function searchGooglePlaces(
  params: {
    businessName?: string;
    city?: string;
    query?: string;
  },
  deps: { fetchImpl?: typeof fetch; apiKey?: string } = {},
): Promise<{ status: number; data: Record<string, unknown> }> {
  rollUsageDayIfNeeded();

  const businessName = typeof params.businessName === 'string' ? params.businessName.replace(/\s+/g, ' ').trim().slice(0, 120) : '';
  const city = typeof params.city === 'string' ? params.city.replace(/\s+/g, ' ').trim().slice(0, 100) : '';
  const rawQuery = typeof params.query === 'string' ? params.query.replace(/\s+/g, ' ').trim().slice(0, 180) : '';
  const textQuery = rawQuery || [businessName, city].filter(Boolean).join(', ');

  if (textQuery.length < 2) {
    return {
      status: 400,
      data: { error: 'Please enter a business name (at least 2 characters) to search Google Maps.' },
    };
  }

  const cacheKey = textQuery.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    usageState.textSearchCacheHits += 1;
    return {
      status: 200,
      data: {
        places: cached.items,
        cached: true,
        query: textQuery,
        usage: getGooglePlacesUsageSnapshot(),
      },
    };
  }

  const apiKey = deps.apiKey ?? getGoogleMapsApiKey();
  if (!apiKey) {
    return {
      status: 503,
      data: {
        code: 'PLACES_API_NOT_CONFIGURED',
        fallbackToManual: true,
        error:
          'Google Places search is not configured on this server yet (missing GOOGLE_MAPS_API_KEY). Use the free Manual review link option to connect immediately.',
      },
    };
  }

  const dailyLimit = getDailyLimit('GOOGLE_PLACES_TEXT_SEARCH_DAILY_LIMIT', 500);
  if (usageState.textSearchCalls >= dailyLimit) {
    return {
      status: 429,
      data: {
        code: 'DAILY_SEARCH_LIMIT_REACHED',
        fallbackToManual: true,
        error:
          'Daily Google Maps search budget has been reached. Connect your review link for free using the Manual option.',
      },
    };
  }

  const fetchFn = deps.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetchFn('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'places.id,places.displayName,places.formattedAddress,places.primaryTypeDisplayName,places.rating,places.userRatingCount,places.googleMapsUri',
      },
      body: JSON.stringify({
        textQuery,
        maxResultCount: 8,
        languageCode: 'en',
      }),
    });

    usageState.textSearchCalls += 1;
    const rawText = await res.text();
    if (!res.ok) {
      usageState.errors += 1;
      const mapped = mapPlacesHttpError(res.status, rawText);
      return {
        status: mapped.httpStatus,
        data: {
          code: mapped.code,
          fallbackToManual: mapped.fallbackToManual,
          error: mapped.error,
        },
      };
    }

    const parsed = JSON.parse(rawText || '{}') as {
      places?: Array<{
        id?: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        primaryTypeDisplayName?: { text?: string };
        rating?: number;
        userRatingCount?: number;
        googleMapsUri?: string;
      }>;
    };

    const seenIds = new Set<string>();
    const items: PlaceSearchResultItem[] = [];
    for (const p of Array.isArray(parsed.places) ? parsed.places : []) {
      const placeId = sanitizePlaceId(p.id);
      if (!placeId || seenIds.has(placeId)) continue;
      seenIds.add(placeId);
      const name = typeof p.displayName?.text === 'string' ? p.displayName.text.trim().slice(0, 160) : '';
      if (!name) continue;
      items.push({
        placeId,
        businessName: name,
        address: typeof p.formattedAddress === 'string' ? p.formattedAddress.trim().slice(0, 320) : '',
        ...(typeof p.primaryTypeDisplayName?.text === 'string' && p.primaryTypeDisplayName.text.trim()
          ? { primaryType: p.primaryTypeDisplayName.text.trim().slice(0, 80) }
          : {}),
        ...(typeof p.rating === 'number' && Number.isFinite(p.rating) ? { rating: p.rating } : {}),
        ...(typeof p.userRatingCount === 'number' && Number.isFinite(p.userRatingCount)
          ? { userRatingCount: Math.round(p.userRatingCount) }
          : {}),
        ...(typeof p.googleMapsUri === 'string' && /^https:\/\//i.test(p.googleMapsUri)
          ? { googleMapsUri: p.googleMapsUri.trim().slice(0, 500) }
          : {}),
      });
    }

    pruneMapIfLarge(searchCache);
    searchCache.set(cacheKey, { items, expiresAt: Date.now() + SEARCH_CACHE_TTL_MS });

    return {
      status: 200,
      data: {
        places: items,
        cached: false,
        query: textQuery,
        usage: getGooglePlacesUsageSnapshot(),
      },
    };
  } catch {
    usageState.errors += 1;
    return {
      status: 502,
      data: {
        code: 'PLACES_NETWORK_ERROR',
        fallbackToManual: true,
        error: 'Unable to reach Google Maps right now. Try again or paste your review link manually.',
      },
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Google Place Details (New) — called ONLY after owner explicitly selects a listing.
 * Requests `googleMapsLinks` and extracts/validates `googleMapsLinks.writeAReviewUri`.
 */
export async function fetchGooglePlaceReviewLink(
  params: { placeId?: string },
  deps: { fetchImpl?: typeof fetch; apiKey?: string } = {},
): Promise<{ status: number; data: Record<string, unknown> }> {
  rollUsageDayIfNeeded();

  const placeId = sanitizePlaceId(params.placeId);
  if (!placeId) {
    return {
      status: 400,
      data: { error: 'A valid Google Place ID is required.' },
    };
  }

  const cached = detailsCache.get(placeId);
  if (cached && cached.expiresAt > Date.now()) {
    usageState.placeDetailsCacheHits += 1;
    return {
      status: 200,
      data: {
        details: cached.result,
        cached: true,
        fallbackToManual: cached.result.missingReviewUrl,
        usage: getGooglePlacesUsageSnapshot(),
      },
    };
  }

  const apiKey = deps.apiKey ?? getGoogleMapsApiKey();
  if (!apiKey) {
    return {
      status: 503,
      data: {
        code: 'PLACES_API_NOT_CONFIGURED',
        fallbackToManual: true,
        error:
          'Google Places API is not configured on this server (missing GOOGLE_MAPS_API_KEY). Paste your review link manually for free.',
      },
    };
  }

  const dailyLimit = getDailyLimit('GOOGLE_PLACES_DETAILS_DAILY_LIMIT', 300);
  if (usageState.placeDetailsCalls >= dailyLimit) {
    return {
      status: 429,
      data: {
        code: 'DAILY_DETAILS_LIMIT_REACHED',
        fallbackToManual: true,
        error:
          'Daily Place Details limit reached. You can connect your review link immediately using the free Manual option.',
      },
    };
  }

  const fetchFn = deps.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetchFn(
      `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`,
      {
        method: 'GET',
        signal: controller.signal,
        headers: {
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask':
            'id,displayName,formattedAddress,googleMapsLinks,googleMapsUri,rating,userRatingCount',
        },
      },
    );

    usageState.placeDetailsCalls += 1;
    const rawText = await res.text();
    if (!res.ok) {
      usageState.errors += 1;
      const mapped = mapPlacesHttpError(res.status, rawText);
      return {
        status: mapped.httpStatus,
        data: {
          code: mapped.code,
          fallbackToManual: mapped.fallbackToManual,
          error: mapped.error,
        },
      };
    }

    const parsed = JSON.parse(rawText || '{}') as {
      id?: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      googleMapsLinks?: {
        writeAReviewUri?: string;
        reviewsUri?: string;
        placeUri?: string;
      };
      googleMapsUri?: string;
      rating?: number;
      userRatingCount?: number;
    };

    const rawReviewUri = parsed.googleMapsLinks?.writeAReviewUri || '';
    const check = rawReviewUri ? validateGoogleReviewUrl(rawReviewUri) : { ok: false, url: '' };
    const missingReviewUrl = !check.ok;

    const result: PlaceDetailsResult = {
      placeId: sanitizePlaceId(parsed.id) || placeId,
      businessName: typeof parsed.displayName?.text === 'string' ? parsed.displayName.text.trim().slice(0, 160) : '',
      address: typeof parsed.formattedAddress === 'string' ? parsed.formattedAddress.trim().slice(0, 320) : '',
      reviewUrl: check.ok ? check.url : '',
      missingReviewUrl,
      ...(typeof parsed.googleMapsUri === 'string' && /^https:\/\//i.test(parsed.googleMapsUri)
        ? { googleMapsUri: parsed.googleMapsUri.trim().slice(0, 500) }
        : typeof parsed.googleMapsLinks?.placeUri === 'string' && /^https:\/\//i.test(parsed.googleMapsLinks.placeUri)
          ? { googleMapsUri: parsed.googleMapsLinks.placeUri.trim().slice(0, 500) }
          : {}),
      ...(typeof parsed.rating === 'number' && Number.isFinite(parsed.rating) ? { rating: parsed.rating } : {}),
      ...(typeof parsed.userRatingCount === 'number' && Number.isFinite(parsed.userRatingCount)
        ? { userRatingCount: Math.round(parsed.userRatingCount) }
        : {}),
    };

    pruneMapIfLarge(detailsCache);
    detailsCache.set(placeId, { result, expiresAt: Date.now() + DETAILS_CACHE_TTL_MS });

    return {
      status: 200,
      data: {
        details: result,
        cached: false,
        fallbackToManual: missingReviewUrl,
        ...(missingReviewUrl
          ? {
              message:
                'Google did not return a direct write-a-review link for this listing. Please copy your link manually from Google Business Profile ("Ask for reviews").',
            }
          : {}),
        usage: getGooglePlacesUsageSnapshot(),
      },
    };
  } catch {
    usageState.errors += 1;
    return {
      status: 502,
      data: {
        code: 'PLACES_NETWORK_ERROR',
        fallbackToManual: true,
        error: 'Unable to retrieve the review link right now. Please try again or paste it manually.',
      },
    };
  } finally {
    clearTimeout(timer);
  }
}
