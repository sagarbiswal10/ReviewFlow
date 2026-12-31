import type {
  BusinessQrMetadata,
  GoogleBusinessConnection,
  GoogleConnectionMethod,
} from '../types';

const PENDING_CONNECTION_KEY = 'rf_pending_google_connection_v1';

const GOOGLE_REVIEW_HOST_REGEX =
  /^(?:g\.page|maps\.app\.goo\.gl|goo\.gl|search\.google\.com|(?:www\.|maps\.)?google\.(?:com|co\.[a-z]{2}|[a-z]{2,3}))$/i;

export function isPlaceholderGoogleReviewUrl(raw: string | undefined | null): boolean {
  const clean = (raw || '').trim().replace(/\/+$/, '').toLowerCase();
  if (!clean) return true;
  return (
    clean === 'https://www.google.com/maps' ||
    clean === 'https://google.com/maps' ||
    clean === 'https://maps.google.com'
  );
}

export interface GoogleReviewUrlValidation {
  ok: boolean;
  url: string;
  error?: string;
}

/**
 * Strictly validates a Google Business review URL (Places API `writeAReviewUri`
 * or owner-pasted direct `Ask for reviews` link).
 */
export function validateGoogleReviewUrl(raw: string | undefined | null): GoogleReviewUrlValidation {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { ok: false, url: '', error: 'Please paste a valid Google review link.' };
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https:\/\//i.test(trimmed)) {
    return {
      ok: false,
      url: '',
      error: 'Only secure https:// Google review links are supported.',
    };
  }
  const withScheme = /^https:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return { ok: false, url: '', error: 'That does not look like a valid URL.' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, url: '', error: 'Google review links must use https://.' };
  }
  if (!GOOGLE_REVIEW_HOST_REGEX.test(parsed.hostname)) {
    return {
      ok: false,
      url: '',
      error:
        'Please use an official Google review link (g.page, maps.app.goo.gl, search.google.com, or google.com/maps).',
    };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, url: '', error: 'URLs with embedded credentials are not allowed.' };
  }
  const normalized = parsed.toString();
  if (normalized.length > 500) {
    return { ok: false, url: '', error: 'Review link is too long (maximum 500 characters).' };
  }
  if (isPlaceholderGoogleReviewUrl(normalized)) {
    return {
      ok: false,
      url: '',
      error:
        'That is the generic Google Maps homepage, not a business review link. Use "Ask for reviews" to copy your direct review URL.',
    };
  }

  return { ok: true, url: normalized };
}

export function resolveConnectedGoogleReviewUrl(params: {
  googleConnection?: GoogleBusinessConnection | null;
  googleReviewUrl?: string | null;
}): string {
  if (params.googleConnection) {
    if (!params.googleConnection.connected) return '';
    const check = validateGoogleReviewUrl(params.googleConnection.reviewUrl);
    return check.ok ? check.url : '';
  }
  const fromLegacy = validateGoogleReviewUrl(params.googleReviewUrl);
  if (fromLegacy.ok) return fromLegacy.url;
  return '';
}

export function hasValidGoogleReviewUrl(params: {
  googleConnection?: GoogleBusinessConnection | null;
  googleReviewUrl?: string | null;
}): boolean {
  return Boolean(resolveConnectedGoogleReviewUrl(params));
}

export function sanitizeGoogleConnection(
  raw: Partial<GoogleBusinessConnection> | null | undefined,
): GoogleBusinessConnection | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const method: GoogleConnectionMethod =
    raw.connectionMethod === 'places_api' ? 'places_api' : 'manual';
  const urlCheck = raw.reviewUrl ? validateGoogleReviewUrl(raw.reviewUrl) : { ok: false, url: '' };
  const connected = Boolean(raw.connected && urlCheck.ok);

  return {
    placeId: typeof raw.placeId === 'string' ? raw.placeId.trim().slice(0, 160) : '',
    businessName: typeof raw.businessName === 'string' ? raw.businessName.trim().slice(0, 160) : '',
    address: typeof raw.address === 'string' ? raw.address.trim().slice(0, 320) : '',
    reviewUrl: urlCheck.ok ? urlCheck.url : '',
    connectionMethod: method,
    connected,
    connectedAt:
      connected && typeof raw.connectedAt === 'string' && raw.connectedAt.trim()
        ? raw.connectedAt.trim().slice(0, 64)
        : connected
          ? new Date().toISOString()
          : null,
    ...(typeof raw.rating === 'number' && Number.isFinite(raw.rating)
      ? { rating: Math.max(0, Math.min(5, Number(raw.rating.toFixed(1)))) }
      : {}),
    ...(typeof raw.userRatingCount === 'number' && Number.isFinite(raw.userRatingCount)
      ? { userRatingCount: Math.max(0, Math.round(raw.userRatingCount)) }
      : {}),
    ...(typeof raw.googleMapsUri === 'string' && /^https:\/\//i.test(raw.googleMapsUri.trim())
      ? { googleMapsUri: raw.googleMapsUri.trim().slice(0, 500) }
      : {}),
  };
}

export function sanitizeBusinessQrMetadata(
  raw: Partial<BusinessQrMetadata> | null | undefined,
): BusinessQrMetadata | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const landingUrl = typeof raw.landingUrl === 'string' ? raw.landingUrl.trim().slice(0, 500) : '';
  const imageUrl = typeof raw.imageUrl === 'string' ? raw.imageUrl.trim().slice(0, 500) : '';
  if (!landingUrl && !imageUrl) return undefined;
  return {
    landingUrl,
    imageUrl,
    generatedAt:
      typeof raw.generatedAt === 'string' && raw.generatedAt.trim()
        ? raw.generatedAt.trim().slice(0, 64)
        : null,
  };
}

/**
 * Generates the ReviewFlow business landing URL encoded inside QR codes.
 * Never encodes the direct Google review URL.
 */
export function buildBusinessReviewLandingUrl(baseUrl: string, slugOrId: string, token?: string): string {
  const cleanBase = (baseUrl || '').trim().replace(/\/+$/, '');
  const cleanKey = (slugOrId || '').trim().replace(/^\/+|\/+$/g, '');
  if (!cleanBase || !cleanKey) return '';
  const path = `/review/${encodeURIComponent(cleanKey)}`;
  return token && token.trim()
    ? `${cleanBase}${path}?v=${encodeURIComponent(token.trim())}`
    : `${cleanBase}${path}`;
}

export interface PendingGoogleConnectionDraft {
  connection: GoogleBusinessConnection;
  city?: string;
  primaryType?: string;
  savedAt: number;
}

export function savePendingGoogleConnection(draft: Omit<PendingGoogleConnectionDraft, 'savedAt'>): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: PendingGoogleConnectionDraft = {
      ...draft,
      savedAt: Date.now(),
    };
    window.sessionStorage.setItem(PENDING_CONNECTION_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage restrictions
  }
}

export function readPendingGoogleConnection(): PendingGoogleConnectionDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_CONNECTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PendingGoogleConnectionDraft;
    if (!parsed || typeof parsed !== 'object' || !parsed.connection) return null;
    // Expire after 2 hours
    if (Date.now() - (parsed.savedAt || 0) > 2 * 60 * 60 * 1000) {
      window.sessionStorage.removeItem(PENDING_CONNECTION_KEY);
      return null;
    }
    const cleanConn = sanitizeGoogleConnection(parsed.connection);
    if (!cleanConn) return null;
    return { ...parsed, connection: cleanConn };
  } catch {
    return null;
  }
}

export function clearPendingGoogleConnection(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(PENDING_CONNECTION_KEY);
  } catch {
    // Ignore storage restrictions
  }
}
