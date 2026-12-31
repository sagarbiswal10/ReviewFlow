import { apiFetch, formatApiError, parseApiJson } from '../utils/apiClient';
import { validateGoogleReviewUrl } from '../utils/googleConnection';

export interface GooglePlaceCandidate {
  placeId: string;
  businessName: string;
  address: string;
  primaryType?: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
}

export interface GooglePlaceReviewLinkResponse {
  ok: boolean;
  placeId: string;
  businessName: string;
  address: string;
  reviewUrl: string;
  googleMapsUri?: string;
  rating?: number;
  userRatingCount?: number;
  missingReviewUrl: boolean;
  fallbackToManual: boolean;
  cached?: boolean;
  error?: string;
  message?: string;
}

export interface GooglePlaceSearchResponse {
  ok: boolean;
  places: GooglePlaceCandidate[];
  cached?: boolean;
  fallbackToManual: boolean;
  error?: string;
}

/**
 * Calls server-side Places API Text Search (New) via `/api/business-intelligence`.
 * Works both authenticated (onboarding/portal) and unauthenticated (landing page finder).
 * Never exposes Google Maps API keys to the browser.
 */
export async function searchGoogleBusinessProfiles(params: {
  businessName: string;
  city?: string;
  businessId?: string;
  authenticated?: boolean;
}): Promise<GooglePlaceSearchResponse> {
  try {
    const res = await apiFetch('/api/business-intelligence', {
      method: 'POST',
      requireAuth: Boolean(params.authenticated),
      body: JSON.stringify({
        action: 'google_places_search',
        businessName: params.businessName.trim(),
        city: (params.city || '').trim(),
        ...(params.businessId ? { businessId: params.businessId } : {}),
      }),
    });
    const parsed = await parseApiJson<{
      places?: GooglePlaceCandidate[];
      cached?: boolean;
      fallbackToManual?: boolean;
      error?: string;
    }>(res);
    if (!parsed.ok) {
      return {
        ok: false,
        places: [],
        fallbackToManual: Boolean(parsed.data?.fallbackToManual ?? true),
        error: parsed.data?.error || 'Could not search Google Maps right now.',
      };
    }
    return {
      ok: true,
      places: Array.isArray(parsed.data?.places) ? parsed.data.places : [],
      cached: parsed.data?.cached,
      fallbackToManual: false,
    };
  } catch (err) {
    return {
      ok: false,
      places: [],
      fallbackToManual: true,
      error: formatApiError(err, 'Unable to reach Google Maps search. Try Manual link instead.'),
    };
  }
}

/**
 * Fetches `googleMapsLinks.writeAReviewUri` for ONE explicitly selected Place ID.
 * Never called in a loop over search results.
 */
export async function retrieveGooglePlaceReviewLink(params: {
  placeId: string;
  businessId?: string;
  authenticated?: boolean;
}): Promise<GooglePlaceReviewLinkResponse> {
  try {
    const res = await apiFetch('/api/business-intelligence', {
      method: 'POST',
      requireAuth: Boolean(params.authenticated),
      body: JSON.stringify({
        action: 'google_place_details',
        placeId: params.placeId,
        ...(params.businessId ? { businessId: params.businessId } : {}),
      }),
    });
    const parsed = await parseApiJson<{
      details?: {
        placeId: string;
        businessName: string;
        address: string;
        reviewUrl: string;
        googleMapsUri?: string;
        rating?: number;
        userRatingCount?: number;
        missingReviewUrl: boolean;
      };
      cached?: boolean;
      fallbackToManual?: boolean;
      error?: string;
      message?: string;
    }>(res);

    if (!parsed.ok || !parsed.data?.details) {
      return {
        ok: false,
        placeId: params.placeId,
        businessName: '',
        address: '',
        reviewUrl: '',
        missingReviewUrl: true,
        fallbackToManual: true,
        error:
          parsed.data?.error ||
          'Could not retrieve review link from Google. You can paste it manually for free.',
      };
    }

    const d = parsed.data.details;
    const urlCheck = d.reviewUrl ? validateGoogleReviewUrl(d.reviewUrl) : { ok: false, url: '' };
    return {
      ok: true,
      placeId: d.placeId,
      businessName: d.businessName,
      address: d.address,
      reviewUrl: urlCheck.ok ? urlCheck.url : '',
      googleMapsUri: d.googleMapsUri,
      rating: d.rating,
      userRatingCount: d.userRatingCount,
      missingReviewUrl: !urlCheck.ok,
      fallbackToManual: !urlCheck.ok,
      cached: parsed.data.cached,
      message: parsed.data.message,
    };
  } catch (err) {
    return {
      ok: false,
      placeId: params.placeId,
      businessName: '',
      address: '',
      reviewUrl: '',
      missingReviewUrl: true,
      fallbackToManual: true,
      error: formatApiError(err, 'Unable to retrieve the Google review URL right now.'),
    };
  }
}
