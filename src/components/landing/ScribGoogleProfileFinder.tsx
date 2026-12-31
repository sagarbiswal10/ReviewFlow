import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Download,
  ExternalLink,
  FileDown,
  Link2,
  Loader2,
  MapPin,
  Search,
  Star,
} from 'lucide-react';
import type { GoogleBusinessConnection, GoogleConnectionStatus } from '../../types';
import {
  retrieveGooglePlaceReviewLink,
  searchGoogleBusinessProfiles,
  type GooglePlaceCandidate,
} from '../../services/googleConnectionClient';
import {
  buildBusinessReviewLandingUrl,
  savePendingGoogleConnection,
  validateGoogleReviewUrl,
} from '../../utils/googleConnection';
import { getPublicAppUrl } from '../../utils/apiClient';
import { downloadQrPdf, downloadQrPng, renderQrToCanvas } from '../../utils/qrAndPdf';

interface ScribGoogleProfileFinderProps {
  onContinueWithBusiness: (connection: GoogleBusinessConnection) => void;
  isSignedIn?: boolean;
}

export function ScribGoogleProfileFinder({
  onContinueWithBusiness,
  isSignedIn = false,
}: ScribGoogleProfileFinderProps) {
  const shouldReduceMotion = useReducedMotion();
  const [mode, setMode] = useState<'search' | 'manual'>('search');
  const [businessName, setBusinessName] = useState('');
  const [city, setCity] = useState('');
  const [results, setResults] = useState<GooglePlaceCandidate[]>([]);
  const [selected, setSelected] = useState<GooglePlaceCandidate | null>(null);
  const [connection, setConnection] = useState<GoogleBusinessConnection | null>(null);
  const [manualUrl, setManualUrl] = useState('');
  const [status, setStatus] = useState<GoogleConnectionStatus>('not_connected');
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [exportingPdf, setExportingPdf] = useState(false);
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const previewSlug = (connection?.businessName || businessName || 'your-business')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'your-business';
  const previewLandingUrl = buildBusinessReviewLandingUrl(getPublicAppUrl(), previewSlug);

  useEffect(() => {
    if (!connection?.connected || !qrCanvasRef.current || !previewLandingUrl) return;
    void renderQrToCanvas({
      canvas: qrCanvasRef.current,
      url: previewLandingUrl,
      fgColor: '#000000',
      bgColor: '#FFFFFF',
      size: 220,
    });
  }, [connection?.connected, previewLandingUrl]);

  const handleSearch = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (businessName.trim().length < 2) {
      setStatus('connection_failed');
      setErrorMsg('Type at least 2 characters of your business name.');
      return;
    }
    setStatus('searching');
    setErrorMsg('');
    setInfoMsg('');
    setSelected(null);

    const res = await searchGoogleBusinessProfiles({
      businessName: businessName.trim(),
      city: city.trim(),
      authenticated: isSignedIn,
    });

    if (!res.ok) {
      setStatus('connection_failed');
      setErrorMsg(res.error || 'Could not search Google Maps. Try pasting your link free below.');
      if (res.fallbackToManual) setMode('manual');
      return;
    }

    setResults(res.places);
    setStatus('not_connected');
    setInfoMsg(
      res.places.length === 0
        ? 'No matches found. Add your city/locality or paste your Google review link manually.'
        : `FOUND ${res.places.length} MATCHING GOOGLE LISTING${res.places.length === 1 ? '' : 'S'}. SELECT YOURS BELOW.`,
    );
  };

  const handleSelectPlace = async (place: GooglePlaceCandidate) => {
    setSelected(place);
    setStatus('business_selected');
    setErrorMsg('');
    setInfoMsg(`Fetching Google review link for ${place.businessName}...`);

    const details = await retrieveGooglePlaceReviewLink({
      placeId: place.placeId,
      authenticated: isSignedIn,
    });

    if (!details.ok || details.missingReviewUrl || !details.reviewUrl) {
      setStatus('connection_failed');
      setErrorMsg(
        details.message ||
          details.error ||
          'Google did not return a direct review link. Paste it manually for free.',
      );
      setMode('manual');
      return;
    }

    const nextConn: GoogleBusinessConnection = {
      placeId: details.placeId || place.placeId,
      businessName: details.businessName || place.businessName,
      address: details.address || place.address,
      reviewUrl: details.reviewUrl,
      connectionMethod: 'places_api',
      connected: true,
      connectedAt: new Date().toISOString(),
      rating: details.rating ?? place.rating,
      userRatingCount: details.userRatingCount ?? place.userRatingCount,
      googleMapsUri: details.googleMapsUri || place.googleMapsUri,
    };

    setConnection(nextConn);
    setStatus('connected');
    setInfoMsg('REVIEW LINK RETRIEVED & READY TO CONNECT.');
    savePendingGoogleConnection({
      connection: nextConn,
      city: city.trim() || undefined,
      primaryType: place.primaryType,
    });
  };

  const handleConnectManual = () => {
    setErrorMsg('');
    const check = validateGoogleReviewUrl(manualUrl);
    if (!check.ok) {
      setStatus('connection_failed');
      setErrorMsg(check.error || 'Please paste a valid Google review link.');
      return;
    }
    const nextConn: GoogleBusinessConnection = {
      placeId: selected?.placeId || '',
      businessName: selected?.businessName || businessName.trim() || 'My Business',
      address: selected?.address || city.trim(),
      reviewUrl: check.url,
      connectionMethod: 'manual',
      connected: true,
      connectedAt: new Date().toISOString(),
      googleMapsUri: selected?.googleMapsUri,
    };
    setConnection(nextConn);
    setStatus('connected');
    setInfoMsg('GOOGLE REVIEW LINK READY (FREE MANUAL MODE).');
    savePendingGoogleConnection({
      connection: nextConn,
      city: city.trim() || undefined,
    });
  };

  const handleLaunchWorkspace = () => {
    if (!connection) return;
    savePendingGoogleConnection({
      connection,
      city: city.trim() || undefined,
      primaryType: selected?.primaryType,
    });
    onContinueWithBusiness(connection);
  };

  const handleExportPdf = async () => {
    if (!connection) return;
    setExportingPdf(true);
    try {
      await downloadQrPdf({
        businessName: connection.businessName,
        category: selected?.primaryType || 'Local Business',
        welcomeMessage: 'Scan to share your experience in seconds and post your review on Google.',
        reviewUrl: previewLandingUrl,
        fgColor: '#000000',
        bgColor: '#FFFFFF',
        primaryColor: '#DFB0CA',
        includeLogo: false,
        slug: previewSlug,
      });
    } finally {
      setExportingPdf(false);
    }
  };

  return (
    <section
      id="find-business"
      className="relative max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pb-12 sm:pb-16"
    >
      <motion.div
        initial={shouldReduceMotion ? undefined : { opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: '-40px' }}
        transition={{ duration: 0.6, ease: [0.19, 1, 0.22, 1] }}
        className="relative rounded-[20px] bg-[#0B0B0C] border border-[rgba(223,176,202,0.34)] p-5 sm:p-8 lg:p-10 overflow-hidden"
      >
        <div aria-hidden="true" className="sl-halftone pointer-events-none absolute inset-0 opacity-40" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left: Heading + Search / Manual */}
          <div className="lg:col-span-7 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5 sl-mono text-[10px] text-[#DFB0CA]">
                <span>( INSTANT GMB FINDER )</span>
                <span className="px-2 py-0.5 rounded-full border border-[#DFB0CA]/40 bg-[#DFB0CA]/10 uppercase">
                  {status === 'connected'
                    ? 'CONNECTED'
                    : status === 'searching'
                      ? 'SEARCHING...'
                      : status === 'business_selected'
                        ? 'RETRIEVING LINK...'
                        : 'LIVE LOOKUP'}
                </span>
              </div>
              <h2 className="sl-display text-[30px] sm:text-[46px] leading-[0.94] text-[#ECECEC]">
                FIND YOUR <span className="text-[#DFB0CA]">GOOGLE</span> PROFILE
              </h2>
              <p className="sl-mono text-[11px] sm:text-xs text-[#B8B8B8] leading-relaxed max-w-xl">
                SEARCH YOUR BUSINESS ON GOOGLE MAPS, GET YOUR DIRECT REVIEW LINK, AND PREVIEW YOUR REVIEWFLOW QR &amp; FLYER INSTANTLY.
              </p>
            </div>

            {/* Mode Toggle */}
            <div className="inline-flex rounded-full border border-[rgba(236,236,236,0.2)] bg-black p-1 sl-mono text-[10px]">
              <button
                type="button"
                onClick={() => setMode('search')}
                className={`px-4 py-1.5 rounded-full font-bold cursor-pointer transition ${
                  mode === 'search' ? 'bg-[#DFB0CA] text-black' : 'text-[#A3A3A3] hover:text-white'
                }`}
              >
                SEARCH GOOGLE MAPS
              </button>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className={`px-4 py-1.5 rounded-full font-bold cursor-pointer transition ${
                  mode === 'manual' ? 'bg-[#DFB0CA] text-black' : 'text-[#A3A3A3] hover:text-white'
                }`}
              >
                FREE MANUAL LINK
              </button>
            </div>

            {mode === 'search' ? (
              <form onSubmit={(e) => void handleSearch(e)} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="Business name (e.g. Cream Cafe)"
                    className="sm:col-span-6 h-12 rounded-xl bg-black border border-[rgba(236,236,236,0.28)] focus:border-[#DFB0CA] px-4 text-sm text-[#ECECEC] placeholder:text-[#666] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City / area"
                    className="sm:col-span-3 h-12 rounded-xl bg-black border border-[rgba(236,236,236,0.28)] focus:border-[#DFB0CA] px-3.5 text-sm text-[#ECECEC] placeholder:text-[#666] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={status === 'searching' || status === 'business_selected'}
                    className="sm:col-span-3 h-12 rounded-xl bg-[#DFB0CA] hover:bg-[#ECECEC] disabled:opacity-50 text-black sl-mono text-[11px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    {status === 'searching' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                    <span>{status === 'searching' ? 'SEARCHING' : 'FIND GMB'}</span>
                  </button>
                </div>

                {results.length > 0 && (
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {results.map((place) => {
                      const active = selected?.placeId === place.placeId;
                      return (
                        <button
                          key={place.placeId}
                          type="button"
                          disabled={status === 'business_selected'}
                          onClick={() => void handleSelectPlace(place)}
                          className={`w-full text-left rounded-xl border p-3.5 flex items-center justify-between gap-3 cursor-pointer transition ${
                            active
                              ? 'border-[#DFB0CA] bg-[#DFB0CA]/12'
                              : 'border-[rgba(236,236,236,0.18)] bg-black/80 hover:border-[#DFB0CA]/60'
                          }`}
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-[#ECECEC] truncate">
                                {place.businessName}
                              </span>
                              {typeof place.rating === 'number' && (
                                <span className="inline-flex items-center gap-1 text-[11px] text-[#DFB0CA]">
                                  <Star className="w-3 h-3 fill-[#DFB0CA]" />
                                  {place.rating.toFixed(1)}
                                  {typeof place.userRatingCount === 'number'
                                    ? ` (${place.userRatingCount})`
                                    : ''}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#9A9A9A] truncate">
                              {place.address || 'Address unavailable'}
                            </p>
                          </div>
                          <span className="shrink-0 sl-mono text-[10px] font-bold px-3 py-1.5 rounded-lg bg-[#ECECEC] text-black">
                            {active && status === 'business_selected' ? 'LOADING...' : 'SELECT'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </form>
            ) : (
              <div className="space-y-3 rounded-xl border border-[rgba(236,236,236,0.2)] bg-black/70 p-4">
                <p className="sl-mono text-[10px] text-[#CFCFCF] leading-relaxed flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-[#DFB0CA] shrink-0" />
                  OPEN GOOGLE MAPS → ASK FOR REVIEWS → PASTE YOUR LINK BELOW
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="url"
                    value={manualUrl}
                    onChange={(e) => setManualUrl(e.target.value)}
                    placeholder="https://g.page/r/YOUR_CODE/review"
                    className="flex-1 h-11 rounded-xl bg-black border border-[rgba(236,236,236,0.28)] focus:border-[#DFB0CA] px-3.5 text-sm text-[#ECECEC] placeholder:text-[#666] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleConnectManual}
                    className="h-11 px-5 rounded-xl bg-[#DFB0CA] hover:bg-[#ECECEC] text-black sl-mono text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    CONNECT LINK
                  </button>
                </div>
              </div>
            )}

            {infoMsg && !errorMsg && (
              <p className="sl-mono text-[10px] text-[#DFB0CA]">{infoMsg}</p>
            )}
            {errorMsg && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 px-3.5 py-2.5 flex items-start gap-2 text-xs text-rose-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-300" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* Right: Live Connected Preview + QR Flyer */}
          <div className="lg:col-span-5">
            <div className="rounded-[18px] bg-[#ECECEC] text-black p-5 sm:p-6 space-y-4">
              {connection?.connected ? (
                <>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Ready to connect
                      </span>
                      <h3 className="text-base font-bold text-black truncate mt-0.5">
                        {connection.businessName}
                      </h3>
                      {connection.address && (
                        <p className="text-[11px] text-[#555] line-clamp-2">{connection.address}</p>
                      )}
                    </div>
                    <a
                      href={connection.reviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-black text-[#ECECEC] hover:bg-[#333]"
                    >
                      TEST <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div className="rounded-2xl bg-white border border-black/10 p-4 flex items-center gap-4">
                    <canvas ref={qrCanvasRef} className="w-[96px] h-[96px] shrink-0" />
                    <div className="min-w-0 space-y-1.5">
                      <p className="text-xs font-bold text-black">Instant ReviewFlow QR</p>
                      <p className="text-[10px] font-mono text-[#666] break-all">
                        {previewLandingUrl}
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (qrCanvasRef.current) downloadQrPng(qrCanvasRef.current, previewSlug);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black text-white text-[10px] font-bold cursor-pointer"
                        >
                          <Download className="w-3 h-3" /> PNG
                        </button>
                        <button
                          type="button"
                          disabled={exportingPdf}
                          onClick={() => void handleExportPdf()}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-black/20 text-black text-[10px] font-bold cursor-pointer"
                        >
                          {exportingPdf ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <FileDown className="w-3 h-3" />
                          )}
                          PDF
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleLaunchWorkspace}
                    className="w-full h-12 rounded-xl bg-black hover:bg-[#222] text-[#DFB0CA] sl-mono text-[11px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition"
                  >
                    <span>
                      {isSignedIn
                        ? 'SAVE & OPEN SETUP FOR THIS BUSINESS'
                        : 'CREATE FREE WORKSPACE & CONNECT'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              ) : (
                <div className="py-6 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-black text-[#DFB0CA] flex items-center justify-center mx-auto">
                    <MapPin className="w-6 h-6" />
                  </div>
                  <h3 className="sl-wide text-sm text-black">
                    YOUR QR &amp; REVIEW LINK PREVIEW
                  </h3>
                  <p className="text-xs text-[#555] max-w-xs mx-auto leading-relaxed">
                    Search your Google Business Profile on the left — or paste your link manually — to generate a branded ReviewFlow QR code and printable flyer instantly.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
