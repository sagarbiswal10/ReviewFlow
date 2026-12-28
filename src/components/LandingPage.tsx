import { CustomerJourney } from './landing/CustomerJourney';
import { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  CheckCircle2,
  Loader2,
  Mail,
  Menu,
  Mic,
  QrCode,
  ShieldCheck,
  Wand2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AuthActionableError } from '../utils/urlAndAuth';
import { useAutoDismiss } from '../hooks/useAutoDismiss';
import { ScribPreloader } from './landing/scrib/ScribPreloader';
import { ScribDemoVideoSection } from './landing/scrib/ScribDemoVideoSection';
import {
  ScribCornerBox,
  ScribMarqueeBanner,
  ScribPixelArrow,
  ScribPixelEmblem,
  ScribSectionRule,
  ScribTriDots,
  ScribYDivider,
} from './landing/scrib/ScribPrimitives';

interface LandingPageProps {
  user?: User | null;
  hasClientAccess?: boolean;
  isAdmin?: boolean;
  onGoogleSignIn: () => Promise<void> | void;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  onTryDemo: () => void;
  onOpenPortal?: () => void;
  onOpenAdmin?: () => void;
  onSignOut?: () => void;
  initialAuthModalOpen?: boolean;
  isSigningIn: boolean;
  authError: string | null;
  authActionError?: AuthActionableError | null;
}

type AuthTab = 'signin' | 'signup' | 'reset';

const NAV_ITEMS = [
  { id: 'demo', label: 'DEMO', href: '#demo' },
  { id: 'features', label: 'FEATURES', href: '#features' },
  { id: 'flows', label: 'FLOWS', href: '#flows' },
  { id: 'contact', label: 'CONTACT', href: '#contact' },
];

const WORK_WITH_CATEGORIES = [
  { num: '01', name: 'HAIR SALONS' },
  { num: '02', name: 'RESTAURANTS' },
  { num: '03', name: 'CAFES & BAKERIES' },
  { num: '04', name: 'BEAUTY STUDIOS' },
  { num: '05', name: 'DENTAL CLINICS' },
  { num: '06', name: 'FITNESS GYMS' },
  { num: '07', name: 'BOUTIQUE HOTELS' },
  { num: '08', name: 'AUTO DETAILING' },
  { num: '09', name: 'STREET FOOD' },
  { num: '10', name: 'RETAIL STORES' },
];

const SERVICE_SLIDES = [
  {
    num: '01',
    title: 'QR SCAN WELCOME',
    desc: 'CUSTOMERS SCAN YOUR TABLETOP STAND AND HIT A BRANDED THANK-YOU SCREEN IN UNDER 1 SECOND. NO APP INSTALL. NO LOGIN. PURE FRICTIONLESS FLOW.',
  },
  {
    num: '02',
    title: 'VOICE REVIEW AI',
    desc: 'GUESTS SPEAK NATURALLY FOR 10 SECONDS IN ENGLISH, HINDI, MARATHI OR HINGLISH. NOISE-HARDENED VAD TURNS SPEECH INTO A POLISHED GOOGLE REVIEW.',
  },
  {
    num: '03',
    title: 'AI DRAFTED DECK',
    desc: 'INSTANT, CATEGORY-AWARE READY REVIEWS ROTATE FRESH ON EVERY QR SCAN. CUSTOMERS EDIT FREELY, PICK A TONE, AND COPY TO GOOGLE IN ONE TAP.',
  },
  {
    num: '04',
    title: 'GUIDED QUESTIONS',
    desc: 'CLEAN QUICK-TAP CHECKLISTS CAPTURE SERVICES, STAFF SHOUT-OUTS, AND RATING DETAILS — CRAFTED TO READ LIKE REAL HUMAN STORIES.',
  },
];

const FEATURE_ROWS = [
  {
    id: 'voice',
    title: 'VOICE REVIEWS',
    summary: 'STUDIO GREETING + SMART SILENCE DETECTION + INSTANT MULTI-LANGUAGE TRANSCRIPTION.',
    tag: 'MODULE 01',
  },
  {
    id: 'drafts',
    title: 'AI DRAFTS',
    summary: 'FRESH FIRST-PERSON REVIEWS ROTATED PER SCAN. NEVER REPETITIVE OR ROBOTIC.',
    tag: 'MODULE 02',
  },
  {
    id: 'languages',
    title: '4 LANGUAGES',
    summary: 'ENGLISH, HINDI, MARATHI & HINGLISH BUILT IN FOR REAL INDIAN STOREFRONTS.',
    tag: 'MODULE 03',
  },
  {
    id: 'stands',
    title: 'QR STANDS',
    summary: 'MANAGE UP TO 4 TRACKED STANDS, EXPORT PRINT-READY A4 PDF POSTERS & ANALYTICS.',
    tag: 'MODULE 04',
  },
  {
    id: 'templates',
    title: 'THEME STUDIO',
    summary: 'PER-SECTION TEMPLATES FOR WELCOME, VOICE, AI DRAFTED & QUESTIONS FLOWS.',
    tag: 'MODULE 05',
  },
  {
    id: 'reports',
    title: 'WEEKLY PDF',
    summary: 'AUTOMATED SCAN, COPY & ENGAGEMENT REPORTS DELIVERED TO BUSINESS OWNERS.',
    tag: 'MODULE 06',
  },
  {
    id: 'policy',
    title: 'GOOGLE SAFE',
    summary: 'ZERO STAR GATING. ZERO INCENTIVES. EVERY GUEST GETS EQUAL DIRECT GOOGLE ACCESS.',
    tag: 'COMPLIANCE',
  },
];

const FLOW_CASES = [
  {
    num: '01',
    id: 'voice',
    title: 'VOICE REVIEW',
    overview:
      'FASTEST PATH FOR BUSY COUNTERS AND RESTAURANTS. GUESTS TAP ALLOW, SPEAK NATURALLY, AND GET AN EDITABLE REVIEW DRAFT READY FOR GOOGLE.',
    highlights: ['AUTO-SILENCE STOP', '4-LANGUAGE VOICE', 'STUDIO GREETING', 'EDITABLE DRAFT'],
    metric: '10 SEC',
    metricLabel: 'AVG. COMPLETION',
    icon: Mic,
  },
  {
    num: '02',
    id: 'drafted',
    title: 'AI DRAFTED',
    overview:
      'CURATED READY-TO-COPY REVIEWS PERSONALIZED TO YOUR BUSINESS CATEGORY, MENU, OR SERVICES. ROTATES UNIQUE DRAFTS ON EVERY SINGLE QR SCAN.',
    highlights: ['FRESH PER SCAN', 'TONE PICKER', 'ONE-TAP COPY', 'CATEGORY TUNED'],
    metric: '5 SEC',
    metricLabel: 'TAP TO COPY',
    icon: Wand2,
  },
  {
    num: '03',
    id: 'questions',
    title: 'QUESTIONS FLOW',
    overview:
      'QUICK-TAP STAR RATING AND SERVICE CARDS THAT BUILD AUTHENTIC REVIEWS FROM REAL DETAILS — PLUS OPTIONAL VOICE SWITCH RIGHT AFTER THANK YOU.',
    highlights: ['STAR SELECTOR', 'MULTI-SELECT DECK', 'VOICE OPTION', 'MOBILE FIRST'],
    metric: '100%',
    metricLabel: 'POLICY COMPLIANT',
    icon: QrCode,
  },
];

export function LandingPage({
  user = null,
  hasClientAccess = false,
  isAdmin = false,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onResetPassword,
  onOpenPortal,
  onOpenAdmin,
  onSignOut,
  initialAuthModalOpen = false,
  isSigningIn,
  authError,
  authActionError = null,
}: LandingPageProps) {
  const shouldReduceMotion = useReducedMotion();
  const lenisRef = useRef<Lenis | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);

  // Navigation & scroll state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNav, setActiveNav] = useState<string>('demo');
  const [compactLogo, setCompactLogo] = useState(false);
  const [showFloatingNav, setShowFloatingNav] = useState(false);

  // Interactive sections state
  const [serviceSlideIdx, setServiceSlideIdx] = useState(0);
  const [activeFeatureId, setActiveFeatureId] = useState<string | null>('voice');
  const [activeFlowIdx, setActiveFlowIdx] = useState(0);

  // Contact / demo request form
  const [inquiryName, setInquiryName] = useState('');
  const [inquiryContact, setInquiryContact] = useState('');
  const [inquiryNotes, setInquiryNotes] = useState('');
  const [inquirySent, setInquirySent] = useState(false);

  // Auth modal state
  const [journeyOpen, setJourneyOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(() => Boolean(initialAuthModalOpen && !user));
  const [authTab, setAuthTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [sendingPasswordSetup, setSendingPasswordSetup] = useState(false);
  const [dismissedAuthErrorSig, setDismissedAuthErrorSig] = useState<string | null>(null);

  useAutoDismiss(localError, () => setLocalError(null));
  useAutoDismiss(infoMessage, () => setInfoMessage(null));
  useAutoDismiss(inquirySent ? 'sent' : null, () => setInquirySent(false), 6000);

  // Scroll progress rail & hero parallax
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });
  const { scrollYProgress: heroProgress } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroLineOneX = useTransform(heroProgress, [0, 1], ['0%', '-6%']);
  const heroLineTwoX = useTransform(heroProgress, [0, 1], ['0%', '5%']);
  const heroLineThreeX = useTransform(heroProgress, [0, 1], ['0%', '-4%']);
  const heroQuillY = useTransform(heroProgress, [0, 1], [0, 90]);
  const heroQuillRotate = useTransform(heroProgress, [0, 1], [-8, 10]);

  // Lenis smooth scrolling (disabled under reduced-motion or when auth modal opens)
  useEffect(() => {
    if (typeof window === 'undefined' || shouldReduceMotion) return;
    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      touchMultiplier: 1.5,
    });
    lenisRef.current = lenis;
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [shouldReduceMotion]);

  useEffect(() => {
    if (authModalOpen || mobileMenuOpen || journeyOpen) {
      lenisRef.current?.stop();
    } else {
      lenisRef.current?.start();
    }
  }, [authModalOpen, mobileMenuOpen, journeyOpen]);

  // Compact mobile header logo + active bottom pill nav observer
  useEffect(() => {
    const onScroll = () => {
      setCompactLogo(window.scrollY > 120);
      setShowFloatingNav(window.scrollY > 360);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const sections = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => Boolean(el),
    );
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveNav(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -45% 0px', threshold: [0.1, 0.35, 0.6] },
    );
    sections.forEach((sec) => observer.observe(sec));
    return () => {
      window.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (user && authModalOpen) {
      setAuthModalOpen(false);
    }
  }, [user, authModalOpen]);

  const scrollToSection = (selector: string) => {
    setMobileMenuOpen(false);
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(el, { duration: 1.05, offset: -16 });
    } else {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const openAuthModal = (initialTab: AuthTab = 'signin') => {
    setMobileMenuOpen(false);
    setAuthTab(initialTab);
    setLocalError(null);
    setInfoMessage(null);
    setDismissedAuthErrorSig(authActionError?.message || authError || null);
    setAuthModalOpen(true);
  };

  const handlePrimaryAction = () => {
    if (user && isAdmin && onOpenAdmin) {
      onOpenAdmin();
      return;
    }
    if (user && onOpenPortal) {
      onOpenPortal();
      return;
    }
    openAuthModal('signup');
  };

  const primaryCtaText =
    user && isAdmin && onOpenAdmin
      ? 'CONSOLE'
      : user && onOpenPortal
      ? hasClientAccess
        ? 'PORTAL'
        : 'OPEN PORTAL'
      : 'GET STARTED';

  const parentErrorText = authActionError?.message || authError;
  const visibleParentError =
    parentErrorText && parentErrorText !== dismissedAuthErrorSig ? parentErrorText : null;
  const combinedError = localError || visibleParentError;

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setInfoMessage(null);
    setDismissedAuthErrorSig(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setLocalError('Please enter your email address.');
      return;
    }

    if (authTab === 'reset') {
      try {
        await onResetPassword(cleanEmail);
        setInfoMessage(
          `Password setup & reset link sent to ${cleanEmail}. Check your inbox and spam folder — once you set a password via that link, you can sign in with email & password too.`,
        );
      } catch (err) {
        setLocalError(err instanceof Error ? err.message : 'Unable to send password reset email.');
      }
      return;
    }

    if (password.length < 6) {
      setLocalError('Password must be at least 6 characters.');
      return;
    }

    try {
      if (authTab === 'signup') {
        await onEmailSignUp(cleanEmail, password);
      } else {
        await onEmailSignIn(cleanEmail, password);
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  };

  const handleQuickPasswordSetupLink = async () => {
    const targetEmail = (authActionError?.email || email).trim().toLowerCase();
    if (!targetEmail) {
      setAuthTab('reset');
      setLocalError(null);
      return;
    }
    setSendingPasswordSetup(true);
    setLocalError(null);
    setInfoMessage(null);
    try {
      await onResetPassword(targetEmail);
      setDismissedAuthErrorSig(authActionError?.message || authError || null);
      setInfoMessage(
        `Password setup link sent to ${targetEmail}. Open the link in your inbox to set a password on your existing Google-linked account, then sign in with Email & Password anytime.`,
      );
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to send password setup link.');
    } finally {
      setSendingPasswordSetup(false);
    }
  };

  const handleInquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inquiryName.trim() || !inquiryContact.trim()) return;
    setInquirySent(true);
    setInquiryName('');
    setInquiryContact('');
    setInquiryNotes('');
  };

  const activeSlide = SERVICE_SLIDES[serviceSlideIdx];
  const activeFlow = FLOW_CASES[activeFlowIdx];
  const ActiveFlowIcon = activeFlow.icon;

  return (
    <div className="rf-scrib-landing rf-landing min-h-screen bg-black text-[#ECECEC] relative selection:bg-[#DFB0CA] selection:text-black">
      {journeyOpen && <CustomerJourney onClose={() => setJourneyOpen(false)} />}
      {/* Intro preloader: counter % + ReviewFlow logo reveal */}
      <ScribPreloader />

      {/* Right-edge pink vertical scroll progress rail (scrib3 signature) */}
      <div
        aria-hidden="true"
        className="hidden sm:block fixed top-0 right-0 bottom-0 w-[6px] z-40 pointer-events-none bg-transparent"
      >
        <motion.div
          style={{ scaleY: smoothProgress }}
          className="w-full h-full bg-[#DFB0CA] origin-top"
        />
      </div>

      {/* ==========================================
          TOP HEADER (SCRIB3 ARCHITECTURE)
         ========================================== */}
      <header className="sticky top-0 z-40 w-full bg-black/90 backdrop-blur-md border-b border-[rgba(236,236,236,0.12)] px-3 sm:px-6 lg:px-8 py-3 sm:py-3.5">
        <div className="max-w-[1440px] mx-auto grid grid-cols-12 items-center gap-2">
          {/* Brand wordmark */}
          <div className="col-span-5 md:col-span-3 flex items-center gap-2">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('#top');
              }}
              className="sl-display text-[20px] sm:text-[26px] text-[#ECECEC] hover:text-[#DFB0CA] transition-colors tracking-tight whitespace-nowrap"
            >
              <span className="sm:hidden">{compactLogo ? 'RF' : 'REVIEWFLOW'}</span>
              <span className="hidden sm:inline">REVIEWFLOW</span>
            </a>
          </div>

          {/* Desktop tagline */}
          <div className="hidden md:flex md:col-span-3 sl-mono text-[10px] text-[#A3A3A3] leading-tight">
            THE GOOGLE REVIEW
            <br />
            GROWTH PLATFORM
          </div>

          {/* Center pixel mascot */}
          <div className="hidden md:flex md:col-span-1 justify-center">
            <div className="sl-mascot-hop">
              <ScribPixelEmblem size={24} color="#DFB0CA" />
            </div>
          </div>

          {/* Desktop stacked mono nav */}
          <nav className="hidden md:flex md:col-span-2 flex-col gap-[3px] sl-mono text-[10px]">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.href);
                }}
                className={`inline-flex items-center gap-1.5 transition-colors ${
                  activeNav === item.id ? 'text-[#DFB0CA]' : 'text-[#ECECEC] hover:text-[#DFB0CA]'
                }`}
              >
                <span
                  className={`inline-block w-[6px] h-[6px] border ${
                    activeNav === item.id
                      ? 'bg-[#DFB0CA] border-[#DFB0CA]'
                      : 'border-[rgba(236,236,236,0.65)]'
                  }`}
                />
                <span>{item.label}</span>
              </a>
            ))}
          </nav>

          {/* Right actions */}
          <div className="col-span-7 md:col-span-3 flex items-center justify-end gap-2">
            {user && isAdmin && hasClientAccess && onOpenPortal && (
              <button
                type="button"
                onClick={onOpenPortal}
                disabled={isSigningIn}
                className="hidden sm:inline-flex items-center px-3 py-2 rounded-full border border-[rgba(236,236,236,0.4)] hover:border-[#DFB0CA] hover:text-[#DFB0CA] sl-mono text-[10px] text-[#ECECEC] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                Open Client Portal
              </button>
            )}

            {user && onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="hidden lg:inline-flex items-center px-3 py-2 rounded-full border border-[rgba(236,236,236,0.28)] hover:border-[#ECECEC] sl-mono text-[10px] text-[#A3A3A3] hover:text-[#ECECEC] transition-colors cursor-pointer whitespace-nowrap"
              >
                Sign out
              </button>
            )}

            <button
              type="button"
              onClick={handlePrimaryAction}
              disabled={isSigningIn}
              className="inline-flex items-center justify-center px-4 sm:px-5 py-2 sm:py-2.5 rounded-full bg-[#ECECEC] hover:bg-[#DFB0CA] text-black sl-mono text-[10px] sm:text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {primaryCtaText}
            </button>

            <ScribCornerBox stroke="#DFB0CA" className="shrink-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle menu"
                className="w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center text-[#ECECEC] hover:text-[#DFB0CA] transition-colors cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-4 h-4 text-[#DFB0CA]" /> : <Menu className="w-4 h-4" />}
              </button>
            </ScribCornerBox>
          </div>
        </div>
      </header>

      {/* Fullscreen mobile/quick menu overlay */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            key="sl-mobile-menu"
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3, ease: [0.19, 1, 0.22, 1] }}
            className="fixed inset-0 z-50 bg-black text-[#ECECEC] flex flex-col justify-between p-5 sm:p-8"
          >
            <div className="flex items-center justify-between">
              <span className="sl-display text-[22px] text-[#ECECEC]">REVIEWFLOW</span>
              <ScribCornerBox stroke="#DFB0CA">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="w-10 h-10 flex items-center justify-center text-[#DFB0CA] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </ScribCornerBox>
            </div>

            <nav className="flex flex-col border-t border-[rgba(236,236,236,0.22)]">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(item.href);
                  }}
                  className="flex items-center justify-between py-5 border-b border-[rgba(236,236,236,0.22)] sl-display text-[34px] sm:text-[56px] text-[#ECECEC] hover:text-[#DFB0CA] transition-colors"
                >
                  <span>{item.label}</span>
                  <ScribPixelArrow direction="right" size={28} color="#DFB0CA" />
                </a>
              ))}
            </nav>

            <div className="flex flex-col gap-3">
              {user && isAdmin && hasClientAccess && onOpenPortal && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenPortal();
                  }}
                  className="w-full py-3.5 rounded-full border border-[#DFB0CA] text-[#DFB0CA] sl-mono text-[11px] font-bold cursor-pointer"
                >
                  Open Client Portal
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handlePrimaryAction();
                }}
                className="w-full py-3.5 rounded-full bg-[#DFB0CA] text-black sl-mono text-[11px] font-bold cursor-pointer"
              >
                {primaryCtaText}
              </button>
              {user && onSignOut ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onSignOut();
                  }}
                  className="w-full py-2 sl-mono text-[10px] text-[#A3A3A3] cursor-pointer"
                >
                  Sign out
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="w-full py-2 sl-mono text-[10px] text-[#A3A3A3] hover:text-[#DFB0CA] cursor-pointer"
                >
                  Already have a workspace? Sign in
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main id="top" className="w-full">
        {/* Auth error banner when modal is closed */}
        {authError && !authModalOpen && (
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-3">
            <div className="rounded-xl border border-[#DFB0CA] bg-[#DFB0CA]/12 px-4 py-2.5 sl-mono text-[11px] text-[#DFB0CA]">
              {authError}
            </div>
          </div>
        )}

        {/* ==========================================
            SECTION 01: GIANT SCRIB3 HERO
           ========================================== */}
        <section
          ref={heroRef}
          className="relative max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-6 sm:pb-10 overflow-x-clip"
        >
          <div aria-hidden="true" className="sl-halftone pointer-events-none absolute inset-0 opacity-85" />

          <div className="relative z-10">
            <ScribSectionRule
              title={
                <>
                  WE TURN VISITS +
                  <br />
                  INTO REVIEWS
                </>
              }
              subtitle="ONE QR SCAN. VOICE, AI DRAFTS & QUICK QUESTIONS IN 4 LANGUAGES. BUILT FOR REAL LOCAL BUSINESSES."
              onArrowClick={() => scrollToSection('#demo')}
            />

            {/* Giant alternating hollow-outline & solid-pink blocky hero headline */}
            <div className="relative pt-10 sm:pt-14 pb-8 sm:pb-12 flex flex-col items-center text-center select-none overflow-hidden">
              <motion.div
                initial={shouldReduceMotion ? undefined : { opacity: 0, y: 26 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, ease: [0.19, 1, 0.22, 1] }}
                style={shouldReduceMotion ? undefined : { x: heroLineOneX }}
                className="sl-display sl-outline-pink text-[clamp(2.9rem,13vw,11.2rem)] leading-[0.88] tracking-[-0.02em]"
              >
                LOCAL
              </motion.div>

              <motion.div
                initial={shouldReduceMotion ? undefined : { opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.72, delay: 0.08, ease: [0.19, 1, 0.22, 1] }}
                style={shouldReduceMotion ? undefined : { x: heroLineTwoX }}
                className="sl-display text-[#DFB0CA] text-[clamp(2.7rem,12.4vw,10.8rem)] leading-[0.88] tracking-[-0.02em]"
              >
                REVIEWS FOR
              </motion.div>

              <motion.div
                initial={shouldReduceMotion ? undefined : { opacity: 0, y: 34 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.78, delay: 0.16, ease: [0.19, 1, 0.22, 1] }}
                style={shouldReduceMotion ? undefined : { x: heroLineThreeX }}
                className="sl-display text-[clamp(2.45rem,11.5vw,10.2rem)] leading-[0.88] tracking-[-0.02em] flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-6"
              >
                <span className="sl-outline-pink">REAL</span>
                <span className="text-[#DFB0CA]">BRANDS</span>
              </motion.div>

              {/* Floating wireframe QR emblem accent (desktop only, parallax scroll) */}
              <motion.div
                aria-hidden="true"
                style={shouldReduceMotion ? undefined : { y: heroQuillY, rotate: heroQuillRotate }}
                className="hidden lg:flex absolute right-[6%] top-[6%] pointer-events-none"
              >
                <div className="w-28 h-28 rounded-2xl bg-black/75 border border-[#DFB0CA]/75 flex items-center justify-center shadow-[0_0_48px_rgba(223,176,202,0.18)]">
                  <ScribPixelEmblem size={54} color="#DFB0CA" />
                </div>
              </motion.div>
            </div>

            {/* Subtle inline hero action bar */}
            <motion.div
              initial={shouldReduceMotion ? undefined : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.26, ease: [0.19, 1, 0.22, 1] }}
              className="flex flex-wrap items-center justify-center gap-3 pb-4"
            >
              <button
                type="button"
                onClick={() => setJourneyOpen(true)}
                className="inline-flex items-center gap-2.5 px-6 py-3 rounded-full bg-[#DFB0CA] hover:bg-[#ECECEC] text-black sl-mono text-[11px] font-bold transition-colors cursor-pointer"
              >
                <span>Discover the experience</span>
                <ScribPixelArrow direction="right" size={16} color="#000000" />
              </button>
              <button
                type="button"
                onClick={handlePrimaryAction}
                disabled={isSigningIn}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full border border-[rgba(236,236,236,0.45)] hover:border-[#DFB0CA] hover:text-[#DFB0CA] text-[#ECECEC] sl-mono text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                <span>{user ? primaryCtaText : 'CREATE WORKSPACE'}</span>
              </button>
            </motion.div>
          </div>
        </section>

        {/* ==========================================
            SECTION 02: OFF-WHITE "WE WORK WITH" MARQUEE CARD
           ========================================== */}
        <section className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pb-8 sm:pb-12">
          <motion.div
            initial={shouldReduceMotion ? undefined : { opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 0.65, ease: [0.19, 1, 0.22, 1] }}
            className="w-full rounded-[16px] bg-[#ECECEC] text-black overflow-hidden py-5 sm:py-7"
          >
            <div className="text-center sl-mono text-[10px] sm:text-[11px] font-bold tracking-[0.18em] text-[#111] pb-4 sm:pb-6">
              BUILT FOR EVERY STOREFRONT
            </div>

            <div className="sl-marquee">
              <div
                className="sl-marquee-track"
                style={{ ['--sl-marquee-dur' as string]: '30s' }}
              >
                {[...WORK_WITH_CATEGORIES, ...WORK_WITH_CATEGORIES].map((cat, idx) => (
                  <div key={`${cat.num}-${idx}`} className="flex items-center shrink-0">
                    <div className="flex flex-col items-center justify-center px-4 sm:px-8 min-w-[160px] sm:min-w-[210px] gap-4">
                      <span className="sl-mono text-[10px] text-[#444]">( {cat.num} )</span>
                      <span className="sl-wide text-[14px] sm:text-[18px] text-black tracking-tight text-center">
                        {cat.name}
                      </span>
                    </div>
                    <ScribYDivider />
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </section>

        {/* ==========================================
            SECTION 03: DEMO VIDEO + INTERACTIVE WORKFLOW CARD
           ========================================== */}
        <section id="demo" className="relative pt-4 pb-16 sm:pb-24 overflow-x-clip">
          <ScribMarqueeBanner text="LIVE DEMO" durationSeconds={24} />

          <div className="relative max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div aria-hidden="true" className="sl-halftone pointer-events-none absolute inset-0 opacity-65" />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch">
              {/* Left: Off-white Scrib3 Services Carousel Card */}
              <motion.div
                initial={shouldReduceMotion ? undefined : { opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.6, ease: [0.19, 1, 0.22, 1] }}
                className="lg:col-span-5 rounded-[16px] bg-[#ECECEC] text-black p-5 sm:p-7 flex flex-col justify-between min-h-[380px] sm:min-h-[440px]"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeSlide.num}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.28, ease: [0.19, 1, 0.22, 1] }}
                    className="space-y-5"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <span className="sl-display text-[64px] sm:text-[86px] leading-[0.82] text-black">
                        {activeSlide.num}
                      </span>
                      <h3 className="sl-wide text-[16px] sm:text-[21px] text-right leading-[1.08] pt-1 max-w-[200px]">
                        {activeSlide.title}
                      </h3>
                    </div>

                    <div className="border-t border-black pt-4 flex items-start justify-between gap-4">
                      <p className="sl-mono text-[10px] sm:text-[11px] text-[#1A1A1A] leading-[1.55]">
                        {activeSlide.desc}
                      </p>
                      <ScribTriDots color="#000000" className="mt-0.5" />
                    </div>
                  </motion.div>
                </AnimatePresence>

                {/* Bracketed arrow pagination (exact scrib3 look) */}
                <div className="pt-8 flex items-center justify-between gap-3">
                  <ScribCornerBox stroke="#000000" chamfer={false}>
                    <button
                      type="button"
                      onClick={() =>
                        setServiceSlideIdx(
                          (prev) => (prev - 1 + SERVICE_SLIDES.length) % SERVICE_SLIDES.length,
                        )
                      }
                      aria-label="Previous slide"
                      className="w-20 h-16 sm:w-24 sm:h-20 flex items-center justify-center hover:bg-black/5 transition-colors cursor-pointer"
                    >
                      <ScribPixelArrow direction="left" size={30} color="#000000" />
                    </button>
                  </ScribCornerBox>

                  <span className="sl-mono text-[11px] sm:text-[12px] font-bold text-black tabular-nums">
                    {activeSlide.num}/0{SERVICE_SLIDES.length}
                  </span>

                  <ScribCornerBox stroke="#000000" chamfer={false}>
                    <button
                      type="button"
                      onClick={() =>
                        setServiceSlideIdx((prev) => (prev + 1) % SERVICE_SLIDES.length)
                      }
                      aria-label="Next slide"
                      className="w-20 h-16 sm:w-24 sm:h-20 flex items-center justify-center hover:bg-black/5 transition-colors cursor-pointer"
                    >
                      <ScribPixelArrow direction="right" size={30} color="#000000" />
                    </button>
                  </ScribCornerBox>
                </div>
              </motion.div>

              {/* Right: Dedicated Demo Video Player slot */}
              <motion.div
                initial={shouldReduceMotion ? undefined : { opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.65, delay: 0.08, ease: [0.19, 1, 0.22, 1] }}
                className="lg:col-span-7 flex items-center"
              >
                <ScribDemoVideoSection
                  activeStep={serviceSlideIdx}
                  onStepChange={setServiceSlideIdx}
                />
              </motion.div>
            </div>
          </div>
        </section>

        {/* ==========================================
            SECTION 04: PRESS-STYLE GIANT FEATURE ROWS
           ========================================== */}
        <section id="features" className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pb-16 sm:pb-24">
          <ScribSectionRule
            title={
              <>
                BUILT TO CONVERT
                <br />
                EVERY HAPPY GUEST
              </>
            }
            tag="FEATURES"
            onArrowClick={() => scrollToSection('#flows')}
          />

          <div className="border-t border-[rgba(236,236,236,0.3)]">
            {FEATURE_ROWS.map((row) => {
              const isOpen = activeFeatureId === row.id;
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => setActiveFeatureId(isOpen ? null : row.id)}
                  onMouseEnter={() => setActiveFeatureId(row.id)}
                  className="group w-full text-left border-b border-[rgba(236,236,236,0.3)] py-5 sm:py-7 transition-colors cursor-pointer"
                >
                  <div className="grid grid-cols-12 items-center gap-3">
                    <div className="col-span-10 lg:col-span-6">
                      <span
                        className={`sl-display text-[32px] sm:text-[54px] lg:text-[66px] leading-[0.9] transition-colors ${
                          isOpen ? 'text-[#DFB0CA]' : 'text-[#ECECEC] group-hover:text-[#DFB0CA]'
                        }`}
                      >
                        {row.title}
                      </span>
                    </div>

                    <div className="hidden lg:block lg:col-span-5">
                      <AnimatePresence>
                        {isOpen && (
                          <motion.div
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -6 }}
                            transition={{ duration: 0.22 }}
                            className="space-y-1.5"
                          >
                            <span className="sl-mono text-[10px] text-[#DFB0CA] tracking-[0.14em] block">
                              {row.tag}
                            </span>
                            <p className="sl-mono text-[11px] text-[#C9C9C9] leading-[1.45] max-w-md">
                              {row.summary}
                            </p>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    <div className="col-span-2 lg:col-span-1 flex justify-end">
                      <ScribPixelArrow
                        direction="up-right"
                        size={30}
                        color={isOpen ? '#DFB0CA' : '#ECECEC'}
                        className="transition-transform duration-300 group-hover:translate-x-1 group-hover:-translate-y-1"
                      />
                    </div>
                  </div>

                  {/* Mobile accordion summary */}
                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="lg:hidden overflow-hidden"
                      >
                        <p className="sl-mono text-[10px] text-[#C9C9C9] leading-[1.5] pt-3 pr-8">
                          <span className="text-[#DFB0CA] mr-2">{row.tag} //</span>
                          {row.summary}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </button>
              );
            })}
          </div>
        </section>

        {/* ==========================================
            SECTION 05: CASES-STYLE REVIEW FLOWS
           ========================================== */}
        <section id="flows" className="relative pb-16 sm:pb-24 overflow-x-clip">
          <ScribMarqueeBanner text="REVIEW FLOWS" reverse durationSeconds={28} />

          <div className="relative max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <div aria-hidden="true" className="sl-halftone-left pointer-events-none absolute inset-0 opacity-65" />

            <div className="relative z-10">
              <ScribSectionRule
                title={
                  <>
                    THREE FLOWS THAT
                    <br />
                    MAKE AN IMPACT
                  </>
                }
                tag="FLOWS"
                onArrowClick={() => scrollToSection('#contact')}
              />

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                {/* Desktop sticky preview emblem panel (exact scrib3 Cases interaction) */}
                <div className="hidden lg:block lg:col-span-5 sticky top-24">
                  <ScribCornerBox
                    stroke="#DFB0CA"
                    className="rounded-[16px] p-10 min-h-[380px] flex flex-col justify-between bg-[#070707]"
                  >
                    <div className="flex items-center justify-between sl-mono text-[10px] text-[#DFB0CA]">
                      <span>( {activeFlow.num} / 03 )</span>
                      <span>ACTIVE PREVIEW</span>
                    </div>

                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeFlow.id}
                        initial={{ opacity: 0, scale: 0.92 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.92 }}
                        transition={{ duration: 0.3, ease: [0.19, 1, 0.22, 1] }}
                        className="my-auto flex flex-col items-center text-center gap-5 py-8"
                      >
                        <div className="w-24 h-24 rounded-3xl border border-[#DFB0CA] bg-[#DFB0CA]/10 flex items-center justify-center text-[#DFB0CA]">
                          <ActiveFlowIcon className="w-11 h-11" />
                        </div>
                        <span className="sl-display text-[48px] text-[#DFB0CA] leading-none">
                          {activeFlow.metric}
                        </span>
                        <span className="sl-mono text-[11px] text-[#A3A3A3] tracking-[0.16em]">
                          {activeFlow.metricLabel}
                        </span>
                      </motion.div>
                    </AnimatePresence>

                    <div className="flex items-center justify-between sl-mono text-[10px] text-[#A3A3A3]">
                      <span>{activeFlow.title}</span>
                      <span className="text-[#DFB0CA]">+ READY</span>
                    </div>
                  </ScribCornerBox>
                </div>

                {/* Stacked chamfered corner-bracket flow cards */}
                <div className="lg:col-span-7 space-y-6">
                  {FLOW_CASES.map((flow, idx) => {
                    const isSelected = idx === activeFlowIdx;
                    return (
                      <motion.div
                        key={flow.id}
                        initial={shouldReduceMotion ? undefined : { opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: '-40px' }}
                        transition={{ duration: 0.5, delay: idx * 0.06, ease: [0.19, 1, 0.22, 1] }}
                        onMouseEnter={() => setActiveFlowIdx(idx)}
                        onClick={() => setActiveFlowIdx(idx)}
                        className="relative pl-0 sm:pl-10 cursor-pointer"
                      >
                        <span
                          className={`hidden sm:block absolute left-0 top-1 sl-mono text-[11px] ${
                            isSelected ? 'text-[#DFB0CA]' : 'text-[#A3A3A3]'
                          }`}
                        >
                          {flow.num}
                        </span>
                        <ScribCornerBox
                          stroke={isSelected ? '#DFB0CA' : 'rgba(236,236,236,0.42)'}
                          className="p-5 sm:p-7 bg-[#060606]/90 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <span className="sm:hidden sl-mono text-[10px] text-[#DFB0CA] block mb-1">
                                ( {flow.num} ) // {flow.metric} {flow.metricLabel}
                              </span>
                              <h3
                                className={`sl-display text-[32px] sm:text-[50px] leading-[0.9] transition-colors ${
                                  isSelected ? 'text-[#DFB0CA]' : 'text-[#ECECEC]'
                                }`}
                              >
                                {flow.title}
                              </h3>
                            </div>
                            <ScribTriDots color={isSelected ? '#DFB0CA' : '#ECECEC'} className="mt-1" />
                          </div>

                          <div className="border-t border-[rgba(236,236,236,0.28)] mt-5 pt-4 grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
                            <div className="sm:col-span-6 space-y-1">
                              <span className="sl-mono text-[9px] text-[#A3A3A3]">OVERVIEW:</span>
                              <p className="sl-mono text-[10px] text-[#D8D8D8] leading-[1.5]">
                                {flow.overview}
                              </p>
                            </div>
                            <div className="sm:col-span-4 space-y-1">
                              <span className="sl-mono text-[9px] text-[#A3A3A3]">HIGHLIGHTS:</span>
                              <ul className="sl-mono text-[10px] text-[#ECECEC] space-y-0.5">
                                {flow.highlights.map((h) => (
                                  <li key={h}>{h}</li>
                                ))}
                              </ul>
                            </div>
                            <div className="sm:col-span-2 flex sm:justify-end">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  scrollToSection('#demo');
                                }}
                                className="inline-flex items-center gap-1.5 sl-mono text-[10px] text-[#DFB0CA] hover:text-[#ECECEC] transition-colors whitespace-nowrap cursor-pointer"
                              >
                                <span>SEE</span>
                                <ScribPixelArrow direction="right" size={14} color="#DFB0CA" />
                              </button>
                            </div>
                          </div>

                          <div className="pt-4 sl-mono text-[11px] text-[#A3A3A3]">+</div>
                        </ScribCornerBox>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Policy compliance strip */}
        <section className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pb-16 sm:pb-24">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { title: 'NO STAR GATING', desc: 'Every rating gets equal direct access to Google.' },
              { title: 'NO INCENTIVES', desc: '100% compliant with Google & FTC review policies.' },
              { title: 'FULL EDIT CONTROL', desc: 'Customers review, tweak & post manually.' },
              { title: 'ZERO APP INSTALL', desc: 'Opens instantly in Safari & Chrome on any phone.' },
            ].map((item) => (
              <ScribCornerBox
                key={item.title}
                stroke="rgba(236,236,236,0.34)"
                className="p-5 bg-[#070707] space-y-2"
              >
                <ShieldCheck className="w-4 h-4 text-[#DFB0CA]" />
                <h3 className="sl-wide text-[13px] text-[#ECECEC]">{item.title}</h3>
                <p className="sl-mono text-[10px] text-[#A3A3A3] leading-[1.45]">{item.desc}</p>
              </ScribCornerBox>
            ))}
          </div>
        </section>

        {/* ==========================================
            SECTION 06: CONTACT / ONBOARDING FORM (SCRIB3 FOOTER)
           ========================================== */}
        <section id="contact" className="relative pb-6 overflow-x-clip">
          <ScribMarqueeBanner text="READY TO GROW" durationSeconds={24} />

          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-10 sm:pt-14">
            <ScribSectionRule
              title={
                <>
                  LAUNCH YOUR QR
                  <br />
                  REVIEW SYSTEM
                </>
              }
              tag="GET STARTED"
            />

            <form onSubmit={handleInquirySubmit} className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-6 space-y-4">
                  <ScribCornerBox stroke="rgba(236,236,236,0.45)" className="p-4 sm:p-5 bg-black">
                    <div className="flex items-center justify-between mb-2">
                      <label htmlFor="rf-inq-name" className="sl-mono text-[10px] text-[#A3A3A3]">
                        NAME &amp; BUSINESS
                      </label>
                      <ScribTriDots color="#ECECEC" />
                    </div>
                    <input
                      id="rf-inq-name"
                      type="text"
                      value={inquiryName}
                      onChange={(e) => setInquiryName(e.target.value)}
                      placeholder="ROHAN K, MARTAND SALON"
                      className="w-full bg-transparent sl-wide text-[16px] sm:text-[22px] text-[#ECECEC] placeholder:text-[#555] focus:outline-none"
                    />
                  </ScribCornerBox>

                  <ScribCornerBox stroke="rgba(236,236,236,0.45)" className="p-4 sm:p-5 bg-black">
                    <div className="flex items-center justify-between mb-2">
                      <label htmlFor="rf-inq-contact" className="sl-mono text-[10px] text-[#A3A3A3]">
                        EMAIL (OR WHATSAPP NUMBER)
                      </label>
                      <ScribTriDots color="#ECECEC" />
                    </div>
                    <input
                      id="rf-inq-contact"
                      type="text"
                      value={inquiryContact}
                      onChange={(e) => setInquiryContact(e.target.value)}
                      placeholder="YOU@BUSINESS.COM"
                      className="w-full bg-transparent sl-wide text-[16px] sm:text-[22px] text-[#ECECEC] placeholder:text-[#555] focus:outline-none"
                    />
                  </ScribCornerBox>
                </div>

                <div className="lg:col-span-6 flex">
                  <ScribCornerBox
                    stroke="rgba(236,236,236,0.45)"
                    className="p-4 sm:p-5 bg-black w-full flex flex-col"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <label htmlFor="rf-inq-notes" className="sl-mono text-[10px] text-[#A3A3A3]">
                        WHAT CAN REVIEWFLOW HELP YOU WITH?
                      </label>
                      <ScribTriDots color="#ECECEC" />
                    </div>
                    <textarea
                      id="rf-inq-notes"
                      rows={4}
                      value={inquiryNotes}
                      onChange={(e) => setInquiryNotes(e.target.value)}
                      placeholder="QR STANDS, VOICE REVIEWS, MULTI-LANGUAGE DRAFTS..."
                      className="w-full flex-1 bg-transparent sl-wide text-[15px] sm:text-[20px] text-[#ECECEC] placeholder:text-[#555] focus:outline-none resize-none"
                    />
                  </ScribCornerBox>
                </div>
              </div>

              <ScribCornerBox
                stroke={inquiryName.trim() && inquiryContact.trim() ? '#DFB0CA' : 'rgba(236,236,236,0.45)'}
                className="bg-black"
              >
                <button
                  type="submit"
                  className="w-full py-6 sm:py-8 px-5 flex items-center justify-between gap-4 hover:bg-[#DFB0CA]/10 transition-colors cursor-pointer"
                >
                  <span className="sl-mono text-[12px] text-[#A3A3A3]">+</span>
                  <span className="sl-wide text-[18px] sm:text-[26px] text-[#ECECEC] inline-flex items-center gap-2.5">
                    {inquirySent ? (
                      <>
                        <CheckCircle2 className="w-5 h-5 text-[#DFB0CA]" />
                        <span className="text-[#DFB0CA]">REQUEST RECEIVED</span>
                      </>
                    ) : (
                      'SUBMIT'
                    )}
                  </span>
                  <ScribTriDots color="#DFB0CA" />
                </button>
              </ScribCornerBox>
            </form>

            {/* Quick direct workspace auth buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-8 pb-4">
              <button
                type="button"
                onClick={handlePrimaryAction}
                disabled={isSigningIn}
                className="px-7 py-3.5 rounded-full bg-[#ECECEC] hover:bg-[#DFB0CA] text-black sl-mono text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                {user && isAdmin && onOpenAdmin
                  ? 'Open Business Management'
                  : user && hasClientAccess && onOpenPortal
                  ? 'Open Client Portal'
                  : 'Create your workspace'}
              </button>
              {user && isAdmin && hasClientAccess && onOpenPortal && (
                <button
                  type="button"
                  onClick={onOpenPortal}
                  disabled={isSigningIn}
                  className="px-6 py-3.5 rounded-full border border-[#DFB0CA] text-[#DFB0CA] hover:bg-[#DFB0CA] hover:text-black sl-mono text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60"
                >
                  Open Client Portal
                </button>
              )}
              {!user && (
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="px-6 py-3.5 rounded-full border border-[rgba(236,236,236,0.4)] hover:border-[#DFB0CA] hover:text-[#DFB0CA] text-[#ECECEC] sl-mono text-[11px] font-bold transition-colors cursor-pointer"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* ==========================================
          FOOTER: METADATA + GIANT PINK WORDMARK
         ========================================== */}
      <footer className="max-w-[1440px] mx-auto px-3 sm:px-6 lg:px-8 pt-6 pb-20 sm:pb-24 space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sl-mono text-[10px] text-[#A3A3A3] pt-4 border-t border-[rgba(236,236,236,0.22)]">
          <span>2026 REVIEWFLOW • ALL RIGHTS RESERVED</span>
          <span className="hidden md:inline">MULTI-BUSINESS GOOGLE REVIEW PLATFORM</span>
          <div className="flex items-center gap-4">
            <a
              href="#demo"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('#demo');
              }}
              className="hover:text-[#DFB0CA] transition-colors"
            >
              □ DEMO
            </a>
            <button
              type="button"
              onClick={() => (user ? handlePrimaryAction() : openAuthModal('signin'))}
              className="hover:text-[#DFB0CA] transition-colors cursor-pointer"
            >
              □ {user ? 'PORTAL' : 'SIGN IN'}
            </button>
          </div>
        </div>

        <motion.div
          initial={shouldReduceMotion ? undefined : { opacity: 0.92, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.1 }}
          transition={{ duration: 0.4, ease: [0.19, 1, 0.22, 1] }}
          className="w-full rounded-[16px] bg-[#DFB0CA] text-black py-5 sm:py-8 px-3 sm:px-6 flex items-center justify-center overflow-hidden"
        >
          <span className="sl-display text-[clamp(2.3rem,11.6vw,10.6rem)] leading-[0.84] tracking-[-0.025em] text-black text-center whitespace-nowrap">
            REVIEWFLOW
          </span>
        </motion.div>
      </footer>

      {/* Desktop floating bottom-center scroll pill navbar (scrib3 signature) */}
      <motion.div
        initial={false}
        animate={showFloatingNav ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
        transition={{ duration: 0.25, ease: [0.19, 1, 0.22, 1] }}
        className={`hidden md:flex fixed bottom-5 left-1/2 -translate-x-1/2 z-30 ${
          showFloatingNav ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <nav
          aria-label="Section shortcuts"
          className="inline-flex items-center gap-5 px-6 py-3 rounded-full bg-black/92 border border-[rgba(236,236,236,0.38)] sl-mono text-[10px]"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection(item.href);
                }}
                className={`inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  isActive ? 'text-[#ECECEC]' : 'text-[#A3A3A3] hover:text-[#DFB0CA]'
                }`}
              >
                <span
                  className={`inline-block w-[6px] h-[6px] border ${
                    isActive
                      ? 'bg-[#DFB0CA] border-[#DFB0CA]'
                      : 'border-[rgba(236,236,236,0.55)]'
                  }`}
                />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>
      </motion.div>

      {/* ==========================================
          AUTHENTICATION MODAL: GOOGLE + EMAIL/PASSWORD
         ========================================== */}
      {authModalOpen && (
        <div
          data-lenis-prevent
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4"
        >
          <div className="bg-white text-[#111114] rounded-2xl border border-black/15 w-full max-w-md p-6 sm:p-8 space-y-6 shadow-[0_28px_70px_-15px_rgba(0,0,0,0.65)] font-sans">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="sl-wide text-[17px] text-[#111114]">
                  {authTab === 'signin'
                    ? 'Sign in'
                    : authTab === 'signup'
                    ? 'Create workspace'
                    : 'Reset password'}
                </h2>
                <p className="mt-1.5 text-xs text-slate-500">
                  Access your business portal, QR stands, templates, and weekly PDF reports.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close sign in dialog"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <button
              type="button"
              disabled={isSigningIn}
              onClick={onGoogleSignIn}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-full border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-800 flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {isSigningIn ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#B04F8B]" />
              ) : (
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
              )}
              <span>Continue with Google</span>
            </button>

            <div className="relative flex items-center">
              <div className="flex-grow border-t border-slate-200" />
              <span className="shrink mx-3 text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                or email
              </span>
              <div className="flex-grow border-t border-slate-200" />
            </div>

            {authTab !== 'reset' && (
              <div className="grid grid-cols-2 rounded-full bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('signin');
                    setLocalError(null);
                    setInfoMessage(null);
                  }}
                  className={`py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    authTab === 'signin'
                      ? 'bg-black text-[#DFB0CA]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('signup');
                    setLocalError(null);
                    setInfoMessage(null);
                  }}
                  className={`py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    authTab === 'signup'
                      ? 'bg-black text-[#DFB0CA]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Sign Up
                </button>
              </div>
            )}

            <form onSubmit={handleEmailSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-700">
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@yourbusiness.com"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#DFB0CA]/40 focus:border-black"
                />
              </div>

              {authTab !== 'reset' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="auth-password"
                      className="block text-xs font-semibold text-slate-700"
                    >
                      Password
                    </label>
                    {authTab === 'signin' && (
                      <button
                        type="button"
                        onClick={() => {
                          setAuthTab('reset');
                          setLocalError(null);
                          setInfoMessage(null);
                          setDismissedAuthErrorSig(authActionError?.message || authError || null);
                        }}
                        className="text-xs font-medium text-[#7A2F5F] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#DFB0CA]/40 focus:border-black"
                  />
                </div>
              )}

              {combinedError && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 space-y-2.5"
                >
                  <p className="leading-relaxed">{combinedError}</p>
                  {(authActionError?.suggestGoogleSignIn || authActionError?.suggestPasswordReset) && (
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      {authActionError.suggestGoogleSignIn && (
                        <button
                          type="button"
                          disabled={isSigningIn}
                          onClick={onGoogleSignIn}
                          className="px-3 py-1.5 rounded-full bg-white border border-red-200 text-red-800 text-[11px] font-semibold hover:bg-red-100 cursor-pointer"
                        >
                          Use Google Sign-In
                        </button>
                      )}
                      {authActionError.suggestPasswordReset && (
                        <button
                          type="button"
                          disabled={sendingPasswordSetup}
                          onClick={handleQuickPasswordSetupLink}
                          className="px-3 py-1.5 rounded-full bg-black text-[#DFB0CA] text-[11px] font-semibold hover:opacity-90 cursor-pointer disabled:opacity-60"
                        >
                          {sendingPasswordSetup ? 'Sending link...' : 'Email password setup link'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {infoMessage && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
                  {infoMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={isSigningIn}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-full bg-black hover:bg-[#1a1a1a] text-[#DFB0CA] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isSigningIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Mail className="w-4 h-4" />
                )}
                <span>
                  {authTab === 'signin'
                    ? 'Sign In with Email'
                    : authTab === 'signup'
                    ? 'Create Verified Account'
                    : 'Send Reset Link'}
                </span>
              </button>

              {authTab === 'reset' && (
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('signin');
                    setLocalError(null);
                  }}
                  className="w-full text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  Back to sign in
                </button>
              )}
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
