import { Component, lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  linkWithCredential,
  onAuthStateChanged,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { AlertCircle, Loader2, PauseCircle, RefreshCw, SearchX } from 'lucide-react';
import { auth, googleProvider } from './firebase';
import type { Business, BusinessStats, PublicProfile, ReviewEvent } from './types';
import { BUILTIN_DEMO_PROFILE } from './data/categoryPresets';
import {
  checkIsAdmin,
  getPublicProfileBySlug,
  readCachedPublicProfile,
  subscribeToAllBusinesses,
  subscribeToAllBusinessStats,
  subscribeToAllEvents,
  subscribeToClientBusinesses,
} from './services/businessService';
import {
  classifyAuthError,
  getProviderSignature,
  type AuthActionableError,
} from './utils/urlAndAuth';
import { useAutoDismiss } from './hooks/useAutoDismiss';
import { resolveClientPortalScope } from './utils/domainHelpers';
import { readPendingGoogleConnection } from './utils/googleConnection';
import { ScribWorkspaceLoader } from './components/landing/scrib/ScribWorkspaceLoader';

class RouteErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Something went wrong loading this page.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-7 text-center space-y-4">
            <AlertCircle className="w-10 h-10 text-amber-600 mx-auto" />
            <h1 className="font-display text-lg font-bold text-slate-900">
              Unable to Load Review Page
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Your connection may have interrupted loading. Tap Retry to reload this page.
            </p>
            {this.state.message && (
              <p className="text-[11px] font-mono text-slate-400 break-words">
                {this.state.message.slice(0, 180)}
              </p>
            )}
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.location.reload();
                } else {
                  this.setState({ hasError: false, message: '' });
                }
              }}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry Loading</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function lazyWithChunkRetry<T extends ComponentType<any>>(
  importer: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    try {
      return await importer();
    } catch (firstErr) {
      const msg = firstErr instanceof Error ? firstErr.message.toLowerCase() : '';
      const isChunkError =
        msg.includes('dynamically imported module') ||
        msg.includes('loading chunk') ||
        msg.includes('failed to fetch') ||
        msg.includes('mime type');

      if (isChunkError && typeof window !== 'undefined') {
        try {
          const lastReload = Number(window.sessionStorage.getItem('rf_chunk_reload_at') || '0');
          if (!Number.isFinite(lastReload) || Date.now() - lastReload > 15_000) {
            window.sessionStorage.setItem('rf_chunk_reload_at', String(Date.now()));
            window.location.reload();
            return await new Promise<{ default: T }>(() => {});
          }
        } catch {
          // Ignore sessionStorage errors in restricted WebViews; fall back to direct retry
        }
      }

      await new Promise((r) => setTimeout(r, 350));
      return await importer();
    }
  });
}

const LandingPage = lazyWithChunkRetry(() =>
  import('./components/LandingPage').then((m) => ({ default: m.LandingPage })),
);
const ManagementConsoleView = lazyWithChunkRetry(() =>
  import('./components/ManagementConsoleView').then((m) => ({ default: m.ManagementConsoleView })),
);
const ClientPortalView = lazyWithChunkRetry(() =>
  import('./components/ClientPortalView').then((m) => ({ default: m.ClientPortalView })),
);
const OnboardingModal = lazyWithChunkRetry(() =>
  import('./components/OnboardingModal').then((m) => ({ default: m.OnboardingModal })),
);
const CustomerReviewFlow = lazyWithChunkRetry(() =>
  import('./components/CustomerReviewFlow').then((m) => ({ default: m.CustomerReviewFlow })),
);

type AppRoute =
  | { kind: 'home' }
  | { kind: 'admin' }
  | { kind: 'portal' }
  | { kind: 'review'; slug: string; tokenParam: string | null; isPortalPreview: boolean };

function parseRoute(pathname: string, search: string): AppRoute {
  const reviewMatch = pathname.match(/^\/review\/([a-z0-9-]+)\/?$/i);
  const params = new URLSearchParams(search);
  const isPortalPreview = params.get('source') === 'portal';
  if (reviewMatch) {
    return {
      kind: 'review',
      slug: reviewMatch[1].toLowerCase(),
      tokenParam: params.get('v'),
      isPortalPreview,
    };
  }
  const querySlug = params.get('review');
  if (querySlug) {
    return {
      kind: 'review',
      slug: querySlug.toLowerCase(),
      tokenParam: params.get('v'),
      isPortalPreview,
    };
  }
  if (/^\/admin\/?$/i.test(pathname)) {
    return { kind: 'admin' };
  }
  if (/^\/portal\/?$/i.test(pathname)) {
    return { kind: 'portal' };
  }
  return { kind: 'home' };
}

function routesEqual(a: AppRoute, b: AppRoute): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'review' && b.kind === 'review') {
    return (
      a.slug === b.slug &&
      a.tokenParam === b.tokenParam &&
      a.isPortalPreview === b.isPortalPreview
    );
  }
  return true;
}

function formatAuthError(err: unknown): string {
  return classifyAuthError(err).message;
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    parseRoute(window.location.pathname, window.location.search),
  );

  // Public customer route state — hydrate cached or demo profile synchronously for zero-wait QR startup
  const [reviewReloadSeq, setReviewReloadSeq] = useState(0);
  const [publicState, setPublicState] = useState<{
    loading: boolean;
    status: 'found' | 'paused' | 'not_found' | 'error';
    profile: PublicProfile | null;
    isBuiltinDemo: boolean;
    errorMessage?: string;
  }>(() => {
    if (route.kind === 'review') {
      if (route.slug === BUILTIN_DEMO_PROFILE.slug) {
        return {
          loading: false,
          status: 'found',
          profile: BUILTIN_DEMO_PROFILE,
          isBuiltinDemo: true,
        };
      }
      const cached = readCachedPublicProfile(route.slug);
      if (cached) {
        return {
          loading: false,
          status: 'found',
          profile: cached,
          isBuiltinDemo: false,
        };
      }
      return {
        loading: true,
        status: 'not_found',
        profile: null,
        isBuiltinDemo: false,
      };
    }
    return {
      loading: false,
      status: 'not_found',
      profile: null,
      isBuiltinDemo: false,
    };
  });

  // Auth & Role state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [roleReady, setRoleReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authActionError, setAuthActionError] = useState<AuthActionableError | null>(null);

  // Scoped Data State
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [businessesLoaded, setBusinessesLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  useAutoDismiss(authError, () => setAuthError(null));
  useAutoDismiss(loadError, () => setLoadError(null));
  const [reloadSeq, setReloadSeq] = useState(0);
  const [statsMap, setStatsMap] = useState<Record<string, BusinessStats>>({});
  const [events, setEvents] = useState<ReviewEvent[]>([]);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string | null>(() => {
    try {
      return localStorage.getItem('reviewflow_active_business_id');
    } catch {
      return null;
    }
  });
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [navigatedInternally, setNavigatedInternally] = useState(false);
  const [redirectAfterLogin, setRedirectAfterLogin] = useState(false);
  const [openAuthFromRoute, setOpenAuthFromRoute] = useState(() =>
    typeof window !== 'undefined' && /^\/(signin|login|auth)\/?$/i.test(window.location.pathname),
  );

  const authIdentityRef = useRef<{
    uid: string;
    email: string;
    displayName: string;
    providerSig: string;
  } | null>(null);
  const loadedStreamKeyRef = useRef<string | null>(null);

  const navigateTo = (path: string, replace = false) => {
    setNavigatedInternally(path.startsWith('/review/'));
    if (replace) {
      window.history.replaceState({}, '', path);
    } else {
      window.history.pushState({}, '', path);
    }
    const nextRoute = parseRoute(window.location.pathname, window.location.search);
    setRoute((prev) => (routesEqual(prev, nextRoute) ? prev : nextRoute));
  };

  useEffect(() => {
    const onPopState = () => {
      const state = window.history.state as { internalReviewNav?: boolean } | null;
      setNavigatedInternally(Boolean(state?.internalReviewNav));
      const nextRoute = parseRoute(window.location.pathname, window.location.search);
      setRoute((prev) => (routesEqual(prev, nextRoute) ? prev : nextRoute));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load public profile when on /review/:slug (preloading CustomerReviewFlow bundle in parallel)
  const reviewSlug = route.kind === 'review' ? route.slug : '';
  useEffect(() => {
    if (route.kind !== 'review' || !reviewSlug) return;
    let cancelled = false;
    void import('./components/CustomerReviewFlow');

    const loadProfile = async () => {
      if (reviewSlug === BUILTIN_DEMO_PROFILE.slug) {
        setPublicState({
          loading: false,
          status: 'found',
          profile: BUILTIN_DEMO_PROFILE,
          isBuiltinDemo: true,
        });
        return;
      }

      const cached = readCachedPublicProfile(reviewSlug);
      if (cached) {
        setPublicState({
          loading: false,
          status: 'found',
          profile: cached,
          isBuiltinDemo: false,
        });
      } else {
        setPublicState({
          loading: true,
          status: 'not_found',
          profile: null,
          isBuiltinDemo: false,
        });
      }

      try {
        const res = await getPublicProfileBySlug(reviewSlug);
        if (cancelled) return;

        if (res.status === 'found' && res.profile) {
          if (!cached || JSON.stringify(cached) !== JSON.stringify(res.profile)) {
            setPublicState({
              loading: false,
              status: 'found',
              profile: res.profile,
              isBuiltinDemo: false,
            });
          }
          return;
        }

        if (res.status === 'paused') {
          setPublicState({
            loading: false,
            status: 'paused',
            profile: null,
            isBuiltinDemo: false,
          });
          return;
        }

        if (reviewSlug === BUILTIN_DEMO_PROFILE.slug) {
          setPublicState({
            loading: false,
            status: 'found',
            profile: BUILTIN_DEMO_PROFILE,
            isBuiltinDemo: true,
          });
          return;
        }

        setPublicState({
          loading: false,
          status: 'not_found',
          profile: null,
          isBuiltinDemo: false,
        });
      } catch (err) {
        if (cancelled || cached) return;
        if (reviewSlug === BUILTIN_DEMO_PROFILE.slug) {
          setPublicState({
            loading: false,
            status: 'found',
            profile: BUILTIN_DEMO_PROFILE,
            isBuiltinDemo: true,
          });
          return;
        }
        setPublicState({
          loading: false,
          status: 'error',
          profile: null,
          isBuiltinDemo: false,
          errorMessage:
            err instanceof Error && err.message
              ? err.message
              : 'Could not connect to load this review page. Please check your internet connection.',
        });
      }
    };

    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, [route.kind, reviewSlug, reviewReloadSeq]);

  // Auth & Role Resolution
  useEffect(() => {
    let active = true;
    let initialAuthSettled = false;

    const authFallbackTimer = window.setTimeout(() => {
      if (!active || initialAuthSettled) return;
      initialAuthSettled = true;
      setAuthReady(true);
      setRoleReady(true);
    }, 4000);

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!active) return;
      initialAuthSettled = true;
      window.clearTimeout(authFallbackTimer);
      setIsSigningIn(false);

      if (!nextUser) {
        authIdentityRef.current = null;
        loadedStreamKeyRef.current = null;
        setUser(null);
        setAuthReady(true);
        setIsAdmin(false);
        setRoleReady(true);
        setBusinesses([]);
        setStatsMap({});
        setEvents([]);
        setBusinessesLoaded(false);
        return;
      }

      const normalizedEmail = (nextUser.email || '').trim().toLowerCase();
      const nextDisplayName = nextUser.displayName || '';
      const nextProviderSig = getProviderSignature(nextUser.providerData);
      const prev = authIdentityRef.current;
      const sameIdentity =
        Boolean(prev) &&
        prev?.uid === nextUser.uid &&
        prev?.email === normalizedEmail;
      const sameProfileMetadata =
        sameIdentity &&
        prev?.displayName === nextDisplayName &&
        prev?.providerSig === nextProviderSig;

      if (sameProfileMetadata) {
        // Avoid superfluous React tree re-renders when Firebase refreshes ID tokens or focus changes
        setAuthReady(true);
        return;
      }

      authIdentityRef.current = {
        uid: nextUser.uid,
        email: normalizedEmail,
        displayName: nextDisplayName,
        providerSig: nextProviderSig,
      };
      setBusinesses([]);
      setBusinessesLoaded(false);
      setLoadError(null);
      setUser(nextUser);
      setAuthReady(true);

      if (sameIdentity) {
        // Provider/profile updated on the same account without wiping listeners
        return;
      }

      setRoleReady(false);
      try {
        const adminStatus = await checkIsAdmin(nextUser);
        if (!active) return;
        setIsAdmin(adminStatus);
      } catch {
        if (!active) return;
        setIsAdmin(false);
      } finally {
        if (active) {
          setRoleReady(true);
        }
      }
    });
    return () => {
      active = false;
      window.clearTimeout(authFallbackTimer);
      unsub();
    };
  }, []);

  const userUid = user?.uid ?? '';
  const userEmail = user?.email ?? '';
  // Keep a consistent stream scope for admins across /admin and /portal so switching views never tears down listeners
  const streamScope: 'admin' | 'client' = isAdmin ? 'admin' : 'client';

  // Role-based routing:
  // - Business Management admins on '/' or after login -> '/admin'
  // - Non-admin on '/admin' -> '/portal' (if client access) or '/'
  // - Client Portal users on login from '/' -> '/portal', while still allowing '/' Landing Page
  useEffect(() => {
    if (!authReady || !roleReady || !userUid) return;
    if (route.kind === 'review') return;

    if (isAdmin) {
      if (redirectAfterLogin && route.kind === 'home') {
        setRedirectAfterLogin(false);
        const hasPendingGmb = Boolean(readPendingGoogleConnection()?.connection.connected);
        navigateTo('/admin', true);
        if (hasPendingGmb) setShowOnboarding(true);
      }
      return;
    }

    if (route.kind === 'admin') {
      if (!businessesLoaded) return;
      navigateTo(businesses.length > 0 ? '/portal' : '/', true);
      return;
    }

    if (redirectAfterLogin && businessesLoaded) {
      setRedirectAfterLogin(false);
      const hasPendingGmb = Boolean(readPendingGoogleConnection()?.connection.connected);
      if (hasPendingGmb) {
        setShowOnboarding(true);
      }
      if (businesses.length > 0) {
        navigateTo('/portal', true);
      }
    }
  }, [authReady, roleReady, userUid, isAdmin, route.kind, businessesLoaded, businesses.length, redirectAfterLogin]);

  // Subscribe to role-appropriate Firestore streams without wiping loaded UI on route switches
  useEffect(() => {
    if (!authReady || !roleReady || !userUid) return;

    let settled = false;
    const streamKey = `${userUid}:${streamScope}:${reloadSeq}`;
    const isInitialLoadForStream = loadedStreamKeyRef.current !== streamKey;
    if (isInitialLoadForStream && (businesses.length === 0 || reloadSeq > 0)) {
      setBusinessesLoaded(false);
    }
    setLoadError(null);

    const handleStreamError = (err: Error) => {
      settled = true;
      const msg = err?.message || 'Unable to load workspace data from Firestore.';
      const lower = msg.toLowerCase();
      if (lower.includes('permission') || lower.includes('insufficient')) {
        setLoadError(
          'Firestore denied read access. Open Firebase Console → Firestore Database → Rules and publish your firestore.rules file.',
        );
      } else if (lower.includes('not-found') || lower.includes('database')) {
        setLoadError(
          'Firestore database was not found. Make sure you created the (default) Firestore database in Firebase Console and set VITE_FIREBASE_DATABASE_ID cleanly.',
        );
      } else {
        setLoadError(msg);
      }
      setBusinessesLoaded(true);
    };

    const timeoutId = window.setTimeout(() => {
      if (!settled) {
        setLoadError(
          'Connecting to Firestore timed out. Check that your Firestore (default) database is created, firestore.rules are published, and browser privacy shields are not blocking firestore.googleapis.com.',
        );
        setBusinessesLoaded(true);
      }
    }, 12000);

    if (streamScope === 'admin') {
      const unsubBiz = subscribeToAllBusinesses(
        (items) => {
          settled = true;
          loadedStreamKeyRef.current = streamKey;
          window.clearTimeout(timeoutId);
          setBusinesses(items);
          setLoadError(null);
          setBusinessesLoaded(true);
        },
        handleStreamError,
      );
      const unsubStats = subscribeToAllBusinessStats((map) => {
        setStatsMap(map);
      });
      const unsubEvents = subscribeToAllEvents((items) => {
        setEvents(items);
      });
      return () => {
        window.clearTimeout(timeoutId);
        unsubBiz();
        unsubStats();
        unsubEvents();
      };
    }

    const unsubClientBiz = subscribeToClientBusinesses(
      userUid,
      userEmail,
      (items) => {
        settled = true;
        loadedStreamKeyRef.current = streamKey;
        window.clearTimeout(timeoutId);
        setBusinesses(items);
        setLoadError(null);
        setBusinessesLoaded(true);
      },
      handleStreamError,
    );

    return () => {
      window.clearTimeout(timeoutId);
      unsubClientBiz();
    };
  }, [authReady, roleReady, userUid, userEmail, streamScope, reloadSeq]);

  const {
    ownEmailBusinesses,
    hasClientBusinessForEmail,
    portalBusinesses,
  } = useMemo(
    () =>
      resolveClientPortalScope({
        isAdmin,
        businesses,
        userEmail,
      }),
    [isAdmin, businesses, userEmail],
  );

  const activeBusiness = useMemo(() => {
    if (businesses.length === 0) return null;
    if (selectedBusinessId) {
      const match = businesses.find((b) => b.id === selectedBusinessId);
      if (match) return match;
    }
    return businesses[0];
  }, [businesses, selectedBusinessId]);

  const activePortalBusiness = useMemo(() => {
    if (portalBusinesses.length === 0) return null;
    if (selectedBusinessId) {
      const match = portalBusinesses.find((b) => b.id === selectedBusinessId);
      if (match) return match;
    }
    return portalBusinesses[0];
  }, [portalBusinesses, selectedBusinessId]);

  const handleSelectBusiness = (businessId: string) => {
    setSelectedBusinessId(businessId);
    try {
      localStorage.setItem('reviewflow_active_business_id', businessId);
    } catch {
      // ignore
    }
  };

  const openClientPortal = () => {
    if (!selectedBusinessId && ownEmailBusinesses.length > 0) {
      handleSelectBusiness(ownEmailBusinesses[0].id);
    }
    navigateTo('/portal');
  };

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    setAuthActionError(null);
    setRedirectAfterLogin(true);
    const guardTimer = window.setTimeout(() => {
      setIsSigningIn(false);
    }, 45_000);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setRedirectAfterLogin(false);
      const classified = classifyAuthError(err, {
        mode: 'signin',
        provider: 'google',
        projectId: auth.app.options.projectId,
      });
      setAuthActionError(classified);
      setAuthError(classified.message);
    } finally {
      window.clearTimeout(guardTimer);
      setIsSigningIn(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    setIsSigningIn(true);
    setAuthError(null);
    setAuthActionError(null);
    setRedirectAfterLogin(true);
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    } catch (err) {
      setRedirectAfterLogin(false);
      const classified = classifyAuthError(err, {
        mode: 'signin',
        provider: 'password',
        email: cleanEmail,
      });
      setAuthActionError(classified);
      setAuthError(classified.message);
      throw new Error(classified.message);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleEmailSignUp = async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    setIsSigningIn(true);
    setAuthError(null);
    setAuthActionError(null);
    setRedirectAfterLogin(true);
    try {
      await createUserWithEmailAndPassword(auth, cleanEmail, password);
    } catch (err) {
      setRedirectAfterLogin(false);
      const classified = classifyAuthError(err, {
        mode: 'signup',
        provider: 'password',
        email: cleanEmail,
      });
      setAuthActionError(classified);
      setAuthError(classified.message);
      throw new Error(classified.message);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    setIsSigningIn(true);
    setAuthError(null);
    setAuthActionError(null);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
    } catch (err) {
      const classified = classifyAuthError(err, { mode: 'reset', email: cleanEmail });
      setAuthActionError(classified);
      throw new Error(classified.message);
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleLinkEmailPassword = async (newPassword: string) => {
    const currentUser = auth.currentUser;
    const email = (currentUser?.email || '').trim().toLowerCase();
    if (!currentUser || !email) {
      throw new Error('You must be signed in with an email address to set a password.');
    }
    const credential = EmailAuthProvider.credential(email, newPassword);
    try {
      await linkWithCredential(currentUser, credential);
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      if (raw.includes('auth/requires-recent-login')) {
        await reauthenticateWithPopup(currentUser, googleProvider);
        await linkWithCredential(currentUser, credential);
      } else {
        throw new Error(classifyAuthError(err, { mode: 'link', email }).message);
      }
    }
    await currentUser.reload();
    const updatedUser = auth.currentUser;
    if (updatedUser) {
      authIdentityRef.current = {
        uid: updatedUser.uid,
        email: (updatedUser.email || '').trim().toLowerCase(),
        displayName: updatedUser.displayName || '',
        providerSig: getProviderSignature(updatedUser.providerData),
      };
      setUser(updatedUser);
    }
  };

  const handleSignOut = async () => {
    setRedirectAfterLogin(false);
    setOpenAuthFromRoute(false);
    setAuthError(null);
    setAuthActionError(null);
    setShowOnboarding(false);
    setSelectedBusinessId(null);
    try {
      localStorage.removeItem('reviewflow_active_business_id');
    } catch {
      // ignore
    }
    try {
      await signOut(auth);
    } catch (err) {
      setAuthError(formatAuthError(err));
    } finally {
      loadedStreamKeyRef.current = null;
      authIdentityRef.current = null;
      setBusinesses([]);
      setStatsMap({});
      setEvents([]);
      setIsAdmin(false);
      navigateTo('/', true);
    }
  };

  // 1. Walk-in Guest Public Review Route (/review/:slug)
  if (route.kind === 'review') {
    if (publicState.loading) {
      return (
        <div className="rf-glass-shell flex flex-col items-center justify-center p-6 text-slate-200 gap-4">
          <div className="w-12 h-12 rounded-2xl rf-glass-pill flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-sky-300" />
          </div>
          <p className="font-manrope text-sm font-medium text-slate-300">
            Loading your experience...
          </p>
        </div>
      );
    }

    if (publicState.status === 'paused') {
      return (
        <div className="rf-glass-shell flex items-center justify-center p-6">
          <div className="rf-glass-card rounded-[28px] max-w-md w-full p-8 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/15 border border-amber-300/30 flex items-center justify-center">
              <PauseCircle className="w-7 h-7 text-amber-300" />
            </div>
            <h1 className="font-manrope text-xl font-bold text-white">
              QR Code Temporarily Paused
            </h1>
            <p className="text-sm text-slate-300/80 leading-relaxed">
              This business has temporarily paused feedback collection for this QR code. Please check with a staff member or try again later.
            </p>
            <button
              type="button"
              onClick={() => navigateTo('/')}
              className="px-4 py-2.5 rounded-xl rf-glass-pill text-xs font-semibold text-slate-200 hover:text-white cursor-pointer transition-colors"
            >
              Return to ReviewFlow
            </button>
          </div>
        </div>
      );
    }

    if (publicState.status === 'error') {
      return (
        <div className="rf-glass-shell flex items-center justify-center p-6">
          <div className="rf-glass-card rounded-[28px] max-w-md w-full p-8 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-400/15 border border-amber-300/30 flex items-center justify-center">
              <AlertCircle className="w-7 h-7 text-amber-300" />
            </div>
            <h1 className="font-manrope text-xl font-bold text-white">
              Connection Issue Loading Form
            </h1>
            <p className="text-sm text-slate-300/80 leading-relaxed">
              {publicState.errorMessage || 'Could not load the review page right now. Please tap Retry.'}
            </p>
            <button
              type="button"
              onClick={() => setReviewReloadSeq((n) => n + 1)}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-2xl rf-glass-cta text-sm font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      );
    }

    if (publicState.status === 'not_found' || !publicState.profile) {
      return (
        <div className="rf-glass-shell flex items-center justify-center p-6">
          <div className="rf-glass-card rounded-[28px] max-w-md w-full p-8 text-center space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-white/[0.06] border border-white/15 flex items-center justify-center">
              <SearchX className="w-7 h-7 text-slate-300" />
            </div>
            <h1 className="font-manrope text-xl font-bold text-white">
              Review Page Not Found
            </h1>
            <p className="text-sm text-slate-300/80 leading-relaxed">
              We could not find an active business profile at{' '}
              <span className="font-mono text-sky-300">/review/{route.slug}</span>.
            </p>
            <button
              type="button"
              onClick={() => navigateTo('/')}
              className="px-4 py-2.5 rounded-xl rf-glass-cta text-xs font-semibold cursor-pointer"
            >
              Go to ReviewFlow Home
            </button>
          </div>
        </div>
      );
    }

    const tokenMismatch =
      Boolean(route.tokenParam) &&
      !publicState.isBuiltinDemo &&
      route.tokenParam !== publicState.profile.qrConfig.token;

    const routeSuspenseFallback = (
      <div className="rf-glass-shell flex flex-col items-center justify-center p-6 text-slate-200 gap-4">
        <div className="w-12 h-12 rounded-2xl rf-glass-pill flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-sky-300" />
        </div>
        <p className="font-manrope text-sm font-medium text-slate-300">Loading...</p>
      </div>
    );

    return (
      <RouteErrorBoundary>
        <Suspense fallback={routeSuspenseFallback}>
          <CustomerReviewFlow
            profile={publicState.profile}
            isPreview={publicState.isBuiltinDemo}
            skipAnalytics={navigatedInternally || route.isPortalPreview}
            tokenMismatch={tokenMismatch}
            onExit={
              publicState.isBuiltinDemo || navigatedInternally
                ? () => {
                    if (navigatedInternally && window.history.length > 1) {
                      window.history.back();
                    } else {
                      navigateTo('/');
                    }
                  }
                : undefined
            }
          />
        </Suspense>
      </RouteErrorBoundary>
    );
  }

  // 2. Auth / Role Loading
  if (!authReady || !roleReady) {
    return (
      <ScribWorkspaceLoader
        subtitle="AUTHENTICATING SESSION"
        badge="( REVIEWFLOW // AUTH )"
      />
    );
  }

  // 3. Signed-out Landing Page (for /, /admin, /portal, /signin when unauthenticated)
  if (!user) {
    return (
      <Suspense
        fallback={
          <ScribWorkspaceLoader
            subtitle="LOADING REVIEWFLOW"
            badge="( REVIEWFLOW // INIT )"
          />
        }
      >
        <LandingPage
          onGoogleSignIn={handleGoogleSignIn}
          onEmailSignIn={handleEmailSignIn}
          onEmailSignUp={handleEmailSignUp}
          onResetPassword={handleResetPassword}
          onTryDemo={() => navigateTo(`/review/${BUILTIN_DEMO_PROFILE.slug}`)}
          initialAuthModalOpen={openAuthFromRoute}
          isSigningIn={isSigningIn}
          authError={authError}
          authActionError={authActionError}
        />
      </Suspense>
    );
  }

  // 4. Waiting for role-scoped data load
  if (!businessesLoaded) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-6 h-6 animate-spin text-teal-700" />
        <p className="text-sm font-medium">
          {isAdmin ? 'Loading management console...' : 'Loading your business portal...'}
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-6 py-12">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-700 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900">
            Unable to Connect to Database
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">{loadError}</p>
          <div className="pt-2 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setReloadSeq((n) => n + 1)}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold cursor-pointer"
            >
              Retry Connection
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full py-2 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 5. Landing Page ('/' for signed-in Client Portal or unassigned accounts), Business Management (/admin), vs Client Portal (/portal)
  const hasClientAccess = hasClientBusinessForEmail;
  const showingAdminConsole = isAdmin && route.kind === 'admin';
  const showingLandingPage = route.kind === 'home';

  const appViewFallback = (
    <ScribWorkspaceLoader
      subtitle="OPENING WORKSPACE"
      badge="( REVIEWFLOW // WORKSPACE )"
    />
  );

  return (
    <Suspense fallback={appViewFallback}>
      {showingAdminConsole ? (
        <ManagementConsoleView
          user={user}
          businesses={businesses}
          statsMap={statsMap}
          events={events}
          hasClientBusinessForEmail={hasClientBusinessForEmail}
          onOpenNewBusiness={() => setShowOnboarding(true)}
          onSwitchToPortal={openClientPortal}
          onLinkEmailPassword={handleLinkEmailPassword}
          onSignOut={handleSignOut}
        />
      ) : showingLandingPage ? (
        <LandingPage
          user={user}
          hasClientAccess={hasClientAccess}
          isAdmin={isAdmin}
          onGoogleSignIn={handleGoogleSignIn}
          onEmailSignIn={handleEmailSignIn}
          onEmailSignUp={handleEmailSignUp}
          onResetPassword={handleResetPassword}
          onTryDemo={() => navigateTo(`/review/${BUILTIN_DEMO_PROFILE.slug}`)}
          onOpenPortal={openClientPortal}
          onOpenAdmin={() => navigateTo('/admin')}
          onOpenNewBusiness={() => setShowOnboarding(true)}
          onSignOut={handleSignOut}
          isSigningIn={isSigningIn}
          authError={authError}
          authActionError={authActionError}
        />
      ) : (
        <ClientPortalView
          user={user}
          isAdmin={isAdmin}
          businesses={portalBusinesses}
          activeBusiness={activePortalBusiness}
          onSelectBusiness={handleSelectBusiness}
          onOpenNewBusiness={() => setShowOnboarding(true)}
          onViewLanding={() => navigateTo('/')}
          onSwitchToAdmin={isAdmin ? () => navigateTo('/admin') : undefined}
          onLinkEmailPassword={handleLinkEmailPassword}
          onSignOut={handleSignOut}
        />
      )}

      {showOnboarding && (
        <OnboardingModal
          ownerId={user.uid}
          userEmail={user.email || ''}
          isAdmin={isAdmin}
          canClose
          onClose={() => setShowOnboarding(false)}
          onCreated={(newId) => {
            handleSelectBusiness(newId);
            setShowOnboarding(false);
          }}
        />
      )}
    </Suspense>
  );
}
