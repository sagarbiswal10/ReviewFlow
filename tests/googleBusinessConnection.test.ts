import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  __resetGooglePlacesCacheForTests,
  fetchGooglePlaceReviewLink,
  getGooglePlacesUsageSnapshot,
  searchGooglePlaces,
  type PlaceDetailsResult,
  type PlaceSearchResultItem,
} from '../api/_lib/googlePlacesService';
import {
  buildBusinessReviewLandingUrl,
  hasValidGoogleReviewUrl,
  isPlaceholderGoogleReviewUrl,
  resolveConnectedGoogleReviewUrl,
  sanitizeBusinessQrMetadata,
  sanitizeGoogleConnection,
  validateGoogleReviewUrl,
} from '../src/utils/googleConnection';

const REPO_ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, relPath), 'utf8');
}

describe('Google Business Connection Module', () => {
  beforeEach(() => {
    __resetGooglePlacesCacheForTests();
  });

  it('returns multiple search results without requesting googleMapsLinks on searchText', async () => {
    let capturedUrl = '';
    let capturedFieldMask = '';
    let capturedKey = '';
    const mockFetch: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      const headers = new Headers(init?.headers);
      capturedFieldMask = headers.get('X-Goog-FieldMask') || '';
      capturedKey = headers.get('X-Goog-Api-Key') || '';
      return new Response(
        JSON.stringify({
          places: [
            {
              id: 'ChIJ_alpha_111',
              displayName: { text: 'Creme Cafe' },
              formattedAddress: 'FC Road, Pune, Maharashtra 411004',
              rating: 4.7,
              userRatingCount: 412,
              primaryTypeDisplayName: { text: 'Cafe' },
              googleMapsUri: 'https://maps.google.com/?cid=111',
            },
            {
              id: 'ChIJ_beta_222',
              displayName: { text: 'Creme Cafe Express' },
              formattedAddress: 'Baner, Pune, Maharashtra 411045',
              rating: 4.5,
              userRatingCount: 128,
              primaryTypeDisplayName: { text: 'Bakery' },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const res = await searchGooglePlaces(
      { businessName: 'Creme Cafe', city: 'Pune' },
      { fetchImpl: mockFetch, apiKey: 'test-server-key' },
    );

    assert.equal(res.status, 200);
    assert.equal(capturedUrl, 'https://places.googleapis.com/v1/places:searchText');
    assert.equal(capturedKey, 'test-server-key');
    assert.ok(
      !capturedFieldMask.toLowerCase().includes('googlemapslinks'),
      'Search request must NOT request googleMapsLinks',
    );
    const places = res.data.places as PlaceSearchResultItem[];
    assert.equal(places.length, 2);
    assert.equal(places[0].placeId, 'ChIJ_alpha_111');
    assert.equal(places[0].businessName, 'Creme Cafe');
    assert.equal(places[1].placeId, 'ChIJ_beta_222');
  });

  it('fetches Place Details only for the selected Place ID and extracts writeAReviewUri', async () => {
    let capturedUrl = '';
    let capturedFieldMask = '';
    const mockFetch: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      const headers = new Headers(init?.headers);
      capturedFieldMask = headers.get('X-Goog-FieldMask') || '';
      return new Response(
        JSON.stringify({
          id: 'ChIJ_alpha_111',
          displayName: { text: 'Creme Cafe' },
          formattedAddress: 'FC Road, Pune, Maharashtra 411004',
          rating: 4.7,
          userRatingCount: 412,
          googleMapsUri: 'https://maps.google.com/?cid=111',
          googleMapsLinks: {
            writeAReviewUri: 'https://search.google.com/local/writereview?placeid=ChIJ_alpha_111',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const res = await fetchGooglePlaceReviewLink(
      { placeId: 'ChIJ_alpha_111' },
      { fetchImpl: mockFetch, apiKey: 'test-server-key' },
    );

    assert.equal(res.status, 200);
    assert.equal(capturedUrl, 'https://places.googleapis.com/v1/places/ChIJ_alpha_111');
    assert.ok(capturedFieldMask.includes('googleMapsLinks'));
    const details = res.data.details as PlaceDetailsResult;
    assert.equal(
      details.reviewUrl,
      'https://search.google.com/local/writereview?placeid=ChIJ_alpha_111',
    );
    assert.equal(details.missingReviewUrl, false);
    assert.equal(res.data.fallbackToManual, false);
  });

  it('caches repeated searches and Place Details without duplicate API requests', async () => {
    let searchFetchCount = 0;
    let detailsFetchCount = 0;
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('searchText')) {
        searchFetchCount += 1;
        return new Response(
          JSON.stringify({
            places: [{ id: 'ChIJ_cache_1', displayName: { text: 'Martand Salon' }, formattedAddress: 'Pune' }],
          }),
          { status: 200 },
        );
      }
      detailsFetchCount += 1;
      return new Response(
        JSON.stringify({
          id: 'ChIJ_cache_1',
          displayName: { text: 'Martand Salon' },
          googleMapsLinks: {
            writeAReviewUri: 'https://g.page/r/MartandSalon/review',
          },
        }),
        { status: 200 },
      );
    };

    const s1 = await searchGooglePlaces({ businessName: 'Martand Salon', city: 'Pune' }, { fetchImpl: mockFetch, apiKey: 'k' });
    const s2 = await searchGooglePlaces({ businessName: 'martand salon', city: 'pune' }, { fetchImpl: mockFetch, apiKey: 'k' });
    assert.equal(s1.data.cached, false);
    assert.equal(s2.data.cached, true);
    assert.equal(searchFetchCount, 1);

    const d1 = await fetchGooglePlaceReviewLink({ placeId: 'ChIJ_cache_1' }, { fetchImpl: mockFetch, apiKey: 'k' });
    const d2 = await fetchGooglePlaceReviewLink({ placeId: 'ChIJ_cache_1' }, { fetchImpl: mockFetch, apiKey: 'k' });
    assert.equal(d1.data.cached, false);
    assert.equal(d2.data.cached, true);
    assert.equal(detailsFetchCount, 1);

    const usage = getGooglePlacesUsageSnapshot();
    assert.equal(usage.textSearchCalls, 1);
    assert.equal(usage.textSearchCacheHits, 1);
    assert.equal(usage.placeDetailsCalls, 1);
    assert.equal(usage.placeDetailsCacheHits, 1);
  });

  it('handles missing writeAReviewUri gracefully and offers manual fallback', async () => {
    const mockFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          id: 'ChIJ_no_review_url',
          displayName: { text: 'New Kiosk' },
          formattedAddress: 'Mumbai',
          googleMapsLinks: {},
        }),
        { status: 200 },
      );

    const res = await fetchGooglePlaceReviewLink(
      { placeId: 'ChIJ_no_review_url' },
      { fetchImpl: mockFetch, apiKey: 'k' },
    );

    assert.equal(res.status, 200);
    assert.equal(res.data.fallbackToManual, true);
    const details = res.data.details as PlaceDetailsResult;
    assert.equal(details.missingReviewUrl, true);
    assert.equal(details.reviewUrl, '');
  });

  it('falls back cleanly to manual connection when API key is missing or billing is disabled', async () => {
    const missingKeyRes = await searchGooglePlaces(
      { businessName: 'Nike Store', city: 'Pune' },
      { apiKey: '' },
    );
    assert.equal(missingKeyRes.status, 503);
    assert.equal(missingKeyRes.data.fallbackToManual, true);

    const billingDisabledFetch: typeof fetch = async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 403,
            message: 'You must enable Billing on the Google Cloud Project',
          },
        }),
        { status: 403 },
      );
    const billingRes = await searchGooglePlaces(
      { businessName: 'Nike Store', city: 'Pune' },
      { fetchImpl: billingDisabledFetch, apiKey: 'k' },
    );
    assert.equal(billingRes.status, 503);
    assert.equal(billingRes.data.code, 'BILLING_DISABLED');
    assert.equal(billingRes.data.fallbackToManual, true);
  });

  it('validates manual Google review URLs strictly and rejects unsafe or generic URLs', () => {
    const valid1 = validateGoogleReviewUrl('https://g.page/r/CU9ExampleID/review');
    assert.equal(valid1.ok, true);
    assert.equal(valid1.url, 'https://g.page/r/CU9ExampleID/review');

    const valid2 = validateGoogleReviewUrl('https://search.google.com/local/writereview?placeid=ChIJ123');
    assert.equal(valid2.ok, true);

    assert.equal(validateGoogleReviewUrl('https://www.google.com/maps').ok, false);
    assert.equal(isPlaceholderGoogleReviewUrl('https://www.google.com/maps'), true);
    assert.equal(validateGoogleReviewUrl('http://g.page/r/insecure/review').ok, false);
    assert.equal(validateGoogleReviewUrl('javascript:alert(1)').ok, false);
    assert.equal(validateGoogleReviewUrl('https://evil.example.com/review').ok, false);
  });

  it('resolves connected review URL without returning generic Maps placeholders', () => {
    assert.equal(
      resolveConnectedGoogleReviewUrl({ googleReviewUrl: 'https://www.google.com/maps' }),
      '',
    );
    assert.equal(
      hasValidGoogleReviewUrl({ googleReviewUrl: 'https://www.google.com/maps' }),
      false,
    );
    assert.equal(
      resolveConnectedGoogleReviewUrl({
        googleReviewUrl: 'https://g.page/r/OLD/review',
        googleConnection: {
          placeId: 'ChIJ_1',
          businessName: 'Cafe',
          address: 'Pune',
          reviewUrl: 'https://search.google.com/local/writereview?placeid=ChIJ_1',
          connectionMethod: 'places_api',
          connected: true,
          connectedAt: '2026-12-31T00:00:00.000Z',
        },
      }),
      'https://search.google.com/local/writereview?placeid=ChIJ_1',
    );
    assert.equal(
      resolveConnectedGoogleReviewUrl({
        googleReviewUrl: 'https://g.page/r/OLD/review',
        googleConnection: {
          placeId: 'ChIJ_1',
          businessName: 'Cafe',
          address: 'Pune',
          reviewUrl: '',
          connectionMethod: 'manual',
          connected: false,
          connectedAt: null,
        },
      }),
      '',
    );
  });

  it('sanitizes googleConnection and qr metadata cleanly and builds ReviewFlow landing URLs', () => {
    const conn = sanitizeGoogleConnection({
      placeId: 'ChIJ_abc',
      businessName: 'Apex Sports',
      address: 'Baner, Pune',
      reviewUrl: 'https://g.page/r/ApexSports/review',
      connectionMethod: 'places_api',
      connected: true,
      connectedAt: '2026-12-31T00:00:00.000Z',
    });
    assert.ok(conn);
    assert.equal(conn.connected, true);
    assert.equal(conn.connectionMethod, 'places_api');

    const landingUrl = buildBusinessReviewLandingUrl('https://reviewflowai.in', 'apex-sports');
    assert.equal(landingUrl, 'https://reviewflowai.in/review/apex-sports');
    assert.ok(!landingUrl.includes('g.page'));

    const qr = sanitizeBusinessQrMetadata({
      landingUrl,
      imageUrl: '',
      generatedAt: '2026-12-31T00:00:00.000Z',
    });
    assert.ok(qr);
    assert.equal(qr.landingUrl, landingUrl);
  });

  it('wires Landing Page, Onboarding, Branding, review-flow guards, Firestore rules, and respects 12-function cap', () => {
    const landing = readRepoFile('src/components/LandingPage.tsx');
    assert.doesNotMatch(landing, /ScribGoogleProfileFinder|GoogleBusinessConnectionPanel/);

    const onboarding = readRepoFile('src/components/OnboardingModal.tsx');
    assert.ok(onboarding.includes('GoogleBusinessConnectionPanel'), 'OnboardingModal must mount GoogleBusinessConnectionPanel');
    assert.ok(onboarding.indexOf('<GoogleBusinessConnectionPanel') < onboarding.indexOf('Quick-fill a sample business'));
    assert.doesNotMatch(onboarding, /readPendingGoogleConnection|Coming Soon · Optional/);
    const server = readRepoFile('server.ts');
    assert.doesNotMatch(server, /publicPlacesActions/);

    const branding = readRepoFile('src/components/BrandingTab.tsx');
    assert.ok(branding.includes('GoogleBusinessConnectionPanel'), 'BrandingTab must mount GoogleBusinessConnectionPanel');

    const clientPortal = readRepoFile('src/components/ClientPortalView.tsx');
    assert.ok(clientPortal.includes("clientAccessLevel === 'full'"), 'Full-access clients must be able to manage their Google link');

    const customerFlow = readRepoFile('src/components/CustomerReviewFlow.tsx');
    assert.ok(customerFlow.includes('resolveConnectedGoogleReviewUrl'), 'CustomerReviewFlow must resolve connected Google review URL');
    assert.ok(!customerFlow.includes("'https://www.google.com/maps'"), 'CustomerReviewFlow must not fall back to generic Google Maps');

    const voicePreview = readRepoFile('src/components/voice/GeneratedReviewPreview.tsx');
    assert.ok(voicePreview.includes('validateGoogleReviewUrl'), 'Voice preview must validate Google review URL');

    const pasteGuide = readRepoFile('src/components/GooglePasteGuideModal.tsx');
    assert.ok(pasteGuide.includes('validateGoogleReviewUrl'), 'Paste guide modal must validate Google review URL');

    const rules = readRepoFile('firestore.rules');
    assert.ok(rules.includes("'googleConnection'"), 'firestore.rules must allow googleConnection');
    assert.ok(rules.includes("'qr'"), 'firestore.rules must allow qr metadata');

    const serverSrc = readRepoFile('server.ts');
    assert.ok(serverSrc.includes("action === 'google_places_search'"), 'server.ts must route google_places_search');
    assert.ok(serverSrc.includes("action === 'google_place_details'"), 'server.ts must route google_place_details');
    assert.ok(serverSrc.includes("action === 'google_places_usage'"), 'server.ts must route google_places_usage');
    assert.equal(fs.existsSync(path.join(REPO_ROOT, 'vercel.json')), false, 'vercel.json should be removed');
  });
});
