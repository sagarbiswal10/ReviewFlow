import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileDown,
  Link2,
  Loader2,
  MapPin,
  QrCode,
  RefreshCw,
  Search,
  Star,
  Unlink,
} from 'lucide-react';
import type {
  BusinessQrMetadata,
  GoogleBusinessConnection,
  GoogleConnectionStatus,
} from '../types';
import {
  retrieveGooglePlaceReviewLink,
  searchGoogleBusinessProfiles,
  type GooglePlaceCandidate,
} from '../services/googleConnectionClient';
import {
  buildBusinessReviewLandingUrl,
  sanitizeGoogleConnection,
  validateGoogleReviewUrl,
} from '../utils/googleConnection';
import { getPublicAppUrl } from '../utils/apiClient';
import { downloadQrPdf, downloadQrPng, renderQrToCanvas } from '../utils/qrAndPdf';

interface GoogleBusinessConnectionPanelProps {
  businessId?: string;
  businessName: string;
  city?: string;
  category?: string;
  slug?: string;
  primaryColor?: string;
  logoDataUrl?: string;
  welcomeMessage?: string;
  value?: GoogleBusinessConnection | null;
  legacyReviewUrl?: string;
  showQrPreview?: boolean;
  readOnly?: boolean;
  onChange: (next: GoogleBusinessConnection | null, qrMeta?: BusinessQrMetadata) => void;
  onListingSelected?: (details: { businessName: string; address: string; city?: string }) => void;
}

const STATUS_CONFIG: Record<
  GoogleConnectionStatus,
  { label: string; className: string }
> = {
  not_connected: {
    label: 'Not connected',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
  searching: {
    label: 'Searching',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  business_selected: {
    label: 'Business selected',
    className: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  review_link_retrieved: {
    label: 'Review link retrieved',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  connected: {
    label: 'Connected',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  connection_failed: {
    label: 'Connection failed',
    className: 'bg-rose-50 text-rose-700 border-rose-200',
  },
};

export function GoogleBusinessConnectionPanel({
  businessId,
  businessName,
  city = '',
  category = 'Local Business',
  slug = '',
  primaryColor = '#0F766E',
  logoDataUrl = '',
  welcomeMessage = '',
  value,
  legacyReviewUrl = '',
  showQrPreview = true,
  readOnly = false,
  onChange,
  onListingSelected,
}: GoogleBusinessConnectionPanelProps) {
  const initialConn: GoogleBusinessConnection | null =
    sanitizeGoogleConnection(value) ||
    (() => {
      const check = validateGoogleReviewUrl(legacyReviewUrl);
      if (!check.ok) return null;
      return {
        placeId: '',
        businessName,
        address: '',
        reviewUrl: check.url,
        connectionMethod: 'manual' as const,
        connected: true,
        connectedAt: null,
      };
    })();

  const [mode, setMode] = useState<'search' | 'manual'>('search');
  const [searchName, setSearchName] = useState(businessName || '');
  const [searchCity, setSearchCity] = useState(city || '');
  const [results, setResults] = useState<GooglePlaceCandidate[]>([]);
  const [selectedCandidate, setSelectedCandidate] = useState<GooglePlaceCandidate | null>(null);
  const [manualUrl, setManualUrl] = useState(initialConn?.reviewUrl || '');
  const [status, setStatus] = useState<GoogleConnectionStatus>(
    initialConn?.connected ? 'connected' : 'not_connected',
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [isFetchingDetails, setIsFetchingDetails] = useState(false);
  const [replacing, setReplacing] = useState(false);
  const [flyerModalOpen, setFlyerModalOpen] = useState(false);
  const [qrRegenSeq, setQrRegenSeq] = useState(0);
  const [exportingPdf, setExportingPdf] = useState(false);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const activeConnection = sanitizeGoogleConnection(value) || (initialConn?.connected ? initialConn : null);
  const isConnected = Boolean(activeConnection?.connected && activeConnection.reviewUrl);

  // Sync search defaults when user types business name/city in onboarding before searching
  useEffect(() => {
    if (!searchName && businessName) setSearchName(businessName);
  }, [businessName]);
  useEffect(() => {
    if (!searchCity && city) setSearchCity(city);
  }, [city]);

  useEffect(() => {
    if (isConnected && !replacing && status !== 'review_link_retrieved') {
      setStatus('connected');
    } else if (!isConnected && status === 'connected') {
      setStatus('not_connected');
    }
  }, [isConnected, replacing]);

  const landingKey = slug || businessId || 'your-business';
  const landingUrl = buildBusinessReviewLandingUrl(getPublicAppUrl(), landingKey);

  useEffect(() => {
    if (!showQrPreview || !isConnected || !qrCanvasRef.current || !landingUrl) return;
    void renderQrToCanvas({
      canvas: qrCanvasRef.current,
      url: landingUrl,
      fgColor: '#0F172A',
      bgColor: '#FFFFFF',
      size: 240,
      includeLogo: Boolean(logoDataUrl),
      logoSrc: logoDataUrl || undefined,
    });
  }, [showQrPreview, isConnected, landingUrl, logoDataUrl, qrRegenSeq, flyerModalOpen]);

  const handleSearch = async () => {
    if (isSearching || isFetchingDetails) return;
    const qName = searchName.trim();
    if (qName.length < 2) {
      setErrorMsg('Enter at least 2 characters of your business name to search.');
      setStatus('connection_failed');
      return;
    }
    setResults([]);
    setIsSearching(true);
    setStatus('searching');
    setErrorMsg('');
    setInfoMsg('');
    setSelectedCandidate(null);

    const res = await searchGoogleBusinessProfiles({
      businessName: qName,
      city: searchCity.trim(),
      businessId,
    });

    setIsSearching(false);
    if (!res.ok) {
      setStatus('connection_failed');
      setErrorMsg(res.error || 'Google Maps search failed. Switch to the free Manual link option.');
      if (res.fallbackToManual) {
        setMode('manual');
      }
      return;
    }

    setResults(res.places);
    if (res.places.length === 0) {
      setStatus('not_connected');
      setInfoMsg('No exact matches found. Try adding your locality/city or use the free Manual link option.');
    } else {
      setStatus('not_connected');
      setInfoMsg(
        res.cached
          ? `Showing ${res.places.length} cached result(s). Select your business to fetch its review link.`
          : `Found ${res.places.length} matching listing(s). Select yours to continue.`,
      );
    }
  };

  const handleSelectCandidate = async (candidate: GooglePlaceCandidate) => {
    setSelectedCandidate(candidate);
    setStatus('business_selected');
    setErrorMsg('');
    setInfoMsg(`Retrieving Google review link for "${candidate.businessName}"...`);
    setIsFetchingDetails(true);

    const details = await retrieveGooglePlaceReviewLink({
      placeId: candidate.placeId,
      businessId,
    });

    setIsFetchingDetails(false);

    if (!details.ok || details.missingReviewUrl || !details.reviewUrl) {
      setStatus('connection_failed');
      setErrorMsg(
        details.message ||
          details.error ||
          'Google did not return a direct review link for this listing. Paste it manually below for free.',
      );
      setMode('manual');
      onListingSelected?.({
        businessName: candidate.businessName,
        address: candidate.address,
        city: searchCity.trim() || undefined,
      });
      return;
    }

    const nextConn: GoogleBusinessConnection = {
      placeId: details.placeId || candidate.placeId,
      businessName: details.businessName || candidate.businessName,
      address: details.address || candidate.address,
      reviewUrl: details.reviewUrl,
      connectionMethod: 'places_api',
      connected: true,
      connectedAt: new Date().toISOString(),
      ...(typeof (details.rating ?? candidate.rating) === 'number'
        ? { rating: details.rating ?? candidate.rating }
        : {}),
      ...(typeof (details.userRatingCount ?? candidate.userRatingCount) === 'number'
        ? { userRatingCount: details.userRatingCount ?? candidate.userRatingCount }
        : {}),
      ...(details.googleMapsUri || candidate.googleMapsUri
        ? { googleMapsUri: details.googleMapsUri || candidate.googleMapsUri }
        : {}),
    };

    const qrMeta: BusinessQrMetadata = {
      landingUrl,
      imageUrl: '',
      generatedAt: new Date().toISOString(),
    };

    setStatus('review_link_retrieved');
    setManualUrl(nextConn.reviewUrl);
    setInfoMsg('Google review link added. Check the business details before continuing.');
    setReplacing(false);
    onListingSelected?.({
      businessName: nextConn.businessName,
      address: nextConn.address,
      city: searchCity.trim() || undefined,
    });
    onChange(nextConn, qrMeta);
    setTimeout(() => setStatus('connected'), 450);
  };

  const handleSaveManualLink = () => {
    setErrorMsg('');
    setInfoMsg('');
    const check = validateGoogleReviewUrl(manualUrl);
    if (!check.ok) {
      setStatus('connection_failed');
      setErrorMsg(check.error || 'Please paste a valid Google review URL.');
      return;
    }

    const nextConn: GoogleBusinessConnection = {
      placeId: selectedCandidate?.placeId || activeConnection?.placeId || '',
      businessName:
        selectedCandidate?.businessName || activeConnection?.businessName || businessName || 'My Business',
      address: selectedCandidate?.address || activeConnection?.address || '',
      reviewUrl: check.url,
      connectionMethod: 'manual',
      connected: true,
      connectedAt: new Date().toISOString(),
      ...(selectedCandidate?.googleMapsUri ? { googleMapsUri: selectedCandidate.googleMapsUri } : {}),
    };

    const qrMeta: BusinessQrMetadata = {
      landingUrl,
      imageUrl: '',
      generatedAt: new Date().toISOString(),
    };

    setReplacing(false);
    setStatus('connected');
    setInfoMsg('Google review link connected successfully (Free Manual Mode).');
    onChange(nextConn, qrMeta);
  };

  const handleDisconnect = () => {
    setSelectedCandidate(null);
    setResults([]);
    setReplacing(false);
    setManualUrl('');
    setErrorMsg('');
    setInfoMsg('Google review link disconnected. Customers will see a connection notice until reconnected.');
    setStatus('not_connected');
    onChange(
      {
        placeId: '',
        businessName: '',
        address: '',
        reviewUrl: '',
        connectionMethod: 'manual',
        connected: false,
        connectedAt: null,
      },
      undefined,
    );
  };

  const handleDownloadPdf = async () => {
    setExportingPdf(true);
    setErrorMsg('');
    try {
      await downloadQrPdf({
        businessName: activeConnection?.businessName || businessName || 'My Business',
        category,
        welcomeMessage:
          welcomeMessage ||
          'Scan to share your experience in seconds and post your review on Google.',
        reviewUrl: landingUrl,
        fgColor: '#0F172A',
        bgColor: '#FFFFFF',
        primaryColor,
        includeLogo: Boolean(logoDataUrl),
        logoSrc: logoDataUrl || undefined,
        slug: landingKey,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not export PDF flyer.');
    } finally {
      setExportingPdf(false);
    }
  };

  const badge = STATUS_CONFIG[status];

  return (
    <div className="rounded-2xl border border-[#E9EBF0] bg-white p-4 sm:p-5 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <MapPin className="w-4 h-4 text-[#0F766E] shrink-0" />
            <h3 className="text-sm font-semibold text-[#171923]">
              Connect Your Google Business Profile
            </h3>
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.className}`}
            >
              {status === 'searching' && <Loader2 className="w-3 h-3 animate-spin" />}
              {status === 'connected' && <CheckCircle2 className="w-3 h-3" />}
              {status === 'connection_failed' && <AlertCircle className="w-3 h-3" />}
              {badge.label}
            </span>
          </div>
          <p className="text-xs text-[#737887]">
            Choose your public listing to add its Google review link, or paste the link manually. This only connects the review link and gives ReviewFlow no access to manage your Google profile.
          </p>
        </div>

        {!readOnly && (!isConnected || replacing) && (
          <div className="inline-flex rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] p-0.5 shrink-0">
            <button
              type="button"
              onClick={() => setMode('search')}
              className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
                mode === 'search' ? 'bg-white text-[#171923] shadow-xs' : 'text-[#737887]'
              }`}
            >
              Search Google Maps
            </button>
            <button
              type="button"
              onClick={() => setMode('manual')}
              className={`px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
                mode === 'manual' ? 'bg-white text-[#171923] shadow-xs' : 'text-[#737887]'
              }`}
            >
              Paste review link
            </button>
          </div>
        )}
      </div>

      {/* Connected Summary Card */}
      {isConnected && activeConnection && !replacing && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-emerald-950 truncate">
                  {activeConnection.businessName || businessName || 'Connected Business'}
                </span>
                <span className="rounded-full bg-white border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                  {activeConnection.connectionMethod === 'places_api'
                    ? 'Google Places (New)'
                    : 'Manual Link (Free)'}
                </span>
              </div>
              {activeConnection.address && (
                <p className="text-xs text-emerald-900/80">{activeConnection.address}</p>
              )}
              <p className="text-[11px] font-mono text-emerald-800 break-all">
                {activeConnection.reviewUrl}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <a
                href={activeConnection.reviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <ExternalLink className="w-3 h-3" />
                Test Link
              </a>
              {activeConnection.googleMapsUri && (
                <a
                  href={activeConnection.googleMapsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-white/80 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-white"
                >
                  View Listing
                </a>
              )}
              {!readOnly && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setReplacing(true);
                      setMode('search');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={handleDisconnect}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 cursor-pointer"
                  >
                    <Unlink className="w-3 h-3" />
                    Disconnect
                  </button>
                </>
              )}
            </div>
          </div>

          {showQrPreview && (
            <div className="pt-3 border-t border-emerald-200/70 flex flex-col sm:flex-row items-center gap-4">
              <div className="p-2 rounded-xl bg-white border border-emerald-200 shadow-xs shrink-0">
                <canvas ref={qrCanvasRef} className="w-[104px] h-[104px]" />
              </div>
              <div className="flex-1 space-y-2 text-center sm:text-left min-w-0">
                <div className="text-xs font-semibold text-emerald-950 flex items-center justify-center sm:justify-start gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-emerald-700" />
                  <span>ReviewFlow Business QR Ready</span>
                </div>
                <p className="text-[11px] text-emerald-900/80 break-all font-mono">
                  {landingUrl}
                </p>
                <div className="flex flex-wrap justify-center sm:justify-start gap-2">
                  <button
                    type="button"
                    onClick={() => setFlyerModalOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                  >
                    Preview Flyer
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (qrCanvasRef.current) downloadQrPng(qrCanvasRef.current, landingKey);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    PNG
                  </button>
                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={() => void handleDownloadPdf()}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#0F766E] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0D655E] disabled:opacity-50 cursor-pointer"
                  >
                    {exportingPdf ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <FileDown className="w-3 h-3" />
                    )}
                    PDF Flyer
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQrRegenSeq((n) => n + 1);
                      if (activeConnection) {
                        onChange(activeConnection, {
                          landingUrl,
                          imageUrl: '',
                          generatedAt: new Date().toISOString(),
                        });
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Regenerate QR
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Search Mode */}
      {!readOnly && (!isConnected || replacing) && mode === 'search' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <input
              type="text"
              aria-label="Search Google by business name"
              value={searchName}
              onChange={(e) => setSearchName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSearch();
                }
              }}
              placeholder="Business name (e.g. Cream Cafe)"
              className="sm:col-span-3 h-10 rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] focus:bg-white px-3.5 text-sm text-[#171923] focus:border-[#0F766E] focus:outline-none"
            />
            <input
              type="text"
              aria-label="Search city or area"
              value={searchCity}
              onChange={(e) => setSearchCity(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSearch();
                }
              }}
              placeholder="City / area"
              className="sm:col-span-1 h-10 rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] focus:bg-white px-3 text-sm text-[#171923] focus:border-[#0F766E] focus:outline-none"
            />
            <button
              type="button"
              disabled={isSearching || isFetchingDetails}
              onClick={() => void handleSearch()}
              className="sm:col-span-1 h-10 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] disabled:opacity-50 px-4 text-xs font-semibold text-white cursor-pointer"
            >
              {isSearching ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>{isSearching ? 'Searching...' : 'Search'}</span>
            </button>
          </div>

          {results.length > 0 && (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
              {results.map((place) => {
                const isSelected = selectedCandidate?.placeId === place.placeId;
                return (
                  <button
                    key={place.placeId}
                    type="button"
                    disabled={isFetchingDetails}
                    onClick={() => void handleSelectCandidate(place)}
                    className={`w-full text-left rounded-xl border p-3 transition flex items-start justify-between gap-3 cursor-pointer ${
                      isSelected
                        ? 'border-[#0F766E] bg-[#0F766E]/[0.05]'
                        : 'border-[#E9EBF0] bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs sm:text-sm font-semibold text-[#171923]">
                          {place.businessName}
                        </span>
                        {place.primaryType && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                            {place.primaryType}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#737887] leading-relaxed">
                        {place.address || 'Address not listed'}
                      </p>
                      {typeof place.rating === 'number' && (
                        <div className="inline-flex items-center gap-1 text-[11px] text-amber-700 font-medium">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          <span>{place.rating.toFixed(1)}</span>
                          {typeof place.userRatingCount === 'number' && (
                            <span className="text-slate-400">({place.userRatingCount})</span>
                          )}
                        </div>
                      )}
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white">
                      {isSelected && isFetchingDetails ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : null}
                      <span>{isSelected && isFetchingDetails ? 'Fetching...' : 'Select'}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {replacing && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setReplacing(false)}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Cancel replace
              </button>
            </div>
          )}
        </div>
      )}

      {/* Free Manual Connection Mode */}
      {!readOnly && (!isConnected || replacing) && mode === 'manual' && (
        <div className="rounded-xl border border-[#E9EBF0] bg-[#F8F9FB] p-4 space-y-3">
          <div className="text-xs font-semibold text-[#171923] flex items-center gap-1.5">
            <Link2 className="w-3.5 h-3.5 text-[#0F766E]" />
            Free Manual Review Link Connection (No Places API Required)
          </div>
          <ol className="list-decimal list-inside text-[11px] text-[#5C554E] space-y-1 leading-relaxed">
            <li>
              <a
                href="https://www.google.com/maps"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#0F766E] font-semibold underline"
              >
                Open Google Maps
              </a>{' '}
              and find your business.
            </li>
            <li>Open your Google Business Profile and click <strong>Ask for reviews</strong>.</li>
            <li>Copy the direct review link (usually starts with <code>https://g.page/r/...</code>).</li>
            <li>Paste the link below and click <strong>Save &amp; Connect</strong>.</li>
          </ol>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              value={manualUrl}
              onChange={(e) => setManualUrl(e.target.value)}
              placeholder="https://g.page/r/YOUR_CODE/review"
              className="flex-1 h-10 rounded-xl border border-[#E9EBF0] bg-white px-3.5 text-sm text-[#171923] focus:border-[#0F766E] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSaveManualLink}
              className="h-10 px-4 rounded-xl bg-[#0F766E] hover:bg-[#0D655E] text-xs font-semibold text-white cursor-pointer shrink-0"
            >
              Save &amp; Connect
            </button>
          </div>
        </div>
      )}

      {infoMsg && !errorMsg && (
        <p className="text-[11px] text-[#0F766E] font-medium">{infoMsg}</p>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 flex items-start gap-2 text-xs text-rose-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Printable Flyer Preview Modal */}
      {flyerModalOpen && isConnected && (
        <div
          className="fixed inset-0 z-[80] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setFlyerModalOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-white border border-slate-200 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-2.5 w-full" style={{ backgroundColor: primaryColor }} />
            <div className="p-6 text-center space-y-4">
              {logoDataUrl && (
                <img
                  src={logoDataUrl}
                  alt={businessName}
                  className="w-14 h-14 mx-auto rounded-2xl object-cover border border-slate-200"
                />
              )}
              <div>
                <h4 className="text-lg font-bold text-slate-900">
                  {activeConnection?.businessName || businessName}
                </h4>
                <p className="text-xs text-slate-500">{category}</p>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {welcomeMessage ||
                  'Scan to share your experience in seconds and post your review on Google.'}
              </p>
              <div className="inline-block p-3 rounded-2xl border border-slate-200 bg-white shadow-sm">
                <canvas
                  ref={(el) => {
                    if (!el || !landingUrl) return;
                    void renderQrToCanvas({
                      canvas: el,
                      url: landingUrl,
                      fgColor: '#0F172A',
                      bgColor: '#FFFFFF',
                      size: 200,
                      includeLogo: Boolean(logoDataUrl),
                      logoSrc: logoDataUrl || undefined,
                    });
                  }}
                  className="w-[180px] h-[180px]"
                />
              </div>
              <p className="text-[11px] font-semibold text-slate-800">
                1. Scan QR · 2. Tap Feedback · 3. Post on Google
              </p>
              <p className="text-[10px] text-slate-400">Powered by ReviewFlow</p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  className="flex-1 h-10 rounded-xl bg-[#0F766E] text-white text-xs font-semibold cursor-pointer"
                >
                  Download PDF
                </button>
                <button
                  type="button"
                  onClick={() => setFlyerModalOpen(false)}
                  className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
