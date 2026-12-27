import { useEffect, useMemo, useRef, useState } from 'react';
import Lenis from 'lenis';
import {
  AnimatePresence,
  motion,
  useInView,
  useScroll,
  useSpring,
  useTransform,
} from 'motion/react';
import {
  ArrowRight,
  Copy,
  FileBarChart2,
  Gift,
  Languages,
  LayoutTemplate,
  ListChecks,
  Loader2,
  Mail,
  MapPin,
  Menu,
  Pencil,
  Play,
  QrCode,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { BusinessCategory, ReviewLanguage } from '../types';
import { FORM_TEMPLATES } from '../data/formTemplates';
import type { AuthActionableError } from '../utils/urlAndAuth';
import { useAutoDismiss } from '../hooks/useAutoDismiss';
import { useIridescentButtonRipple } from '../hooks/useIridescentButtonRipple';
import { SpatialTilt } from './ui/spatial-tilt';
import { BrandedQrCard, ReviewFlowMark } from './landing/ReviewFlowMark';
import { InteractivePipelineSection } from './landing/InteractivePipelineSection';
import { InteractiveShowcaseSection } from './landing/InteractiveShowcaseSection';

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
type FeatureTone = 'short' | 'detailed' | 'pro';

interface CategoryShowcaseMeta {
  badge: string;
  title: string;
  desc: string;
  tags: string[];
}

const CATEGORY_SHOWCASE_DATA: Record<BusinessCategory, CategoryShowcaseMeta> = {
  'Hair Salons': {
    badge: 'HAIR SALONS & COLOR STUDIOS',
    title: 'Pre-Loaded with Stylist Tiers, Balayage, Cut, & Wash Prompts',
    desc: 'Eliminates setup time with out-of-the-box prompts for haircuts, hair styling, colour precision, keratin care, and studio atmosphere.',
    tags: ['HAIRCUT & STYLING', 'HAIR COLOUR', 'KERATIN TREATMENT', 'STUDIO ATMOSPHERE'],
  },
  Restaurants: {
    badge: 'FINE DINING & CASUAL RESTAURANTS',
    title: 'Pre-Loaded with Food Quality, Ambiance, & Table Service Prompts',
    desc: 'Captures dine-in or takeaway favorites, standout dishes, server shout-outs, and atmosphere in natural first-person drafts.',
    tags: ['SIGNATURE MAINS', 'CRAFT DRINKS', 'ATTENTIVE SERVICE', 'WARM AMBIANCE'],
  },
  'Fast Food & Street Food': {
    badge: 'FAST FOOD, SHAWARMA & STREET BITES',
    title: 'Pre-Loaded with Shawarma, Wraps, Quick Bites & Takeaway Prompts',
    desc: 'Highlights hot fresh grilling, signature menu items, generous portions, and speedy counter packing automatically.',
    tags: ['SHAWARMA & WRAPS', 'HOT & FRESH', 'MOST-SELLING ITEMS', 'QUICK COUNTER'],
  },
  'Cafes & Bakeries': {
    badge: 'CAFES, COFFEE & CAKE STUDIOS',
    title: 'Pre-Loaded with Custom Cakes, Coffee & Cozy Seating Prompts',
    desc: 'Captures freshly baked pastries, signature brews, neat cake boxing, and relaxing hangout atmosphere naturally.',
    tags: ['FRESH CAKES', 'CRAFT COFFEE', 'CUSTOM ORDERS', 'COZY HANGOUT'],
  },
  'Beauty Salons': {
    badge: 'BEAUTY & SKINCARE STUDIOS',
    title: 'Pre-Loaded with Facial, Nail, Brow & Lash Care Prompts',
    desc: 'Highlights sanitization standards, gentle technique, welcoming care, and appointment punctuality automatically.',
    tags: ['FACIAL & SKINCARE', 'MANICURE & PEDICURE', 'BROWS & LASHES', 'SPOTLESS STUDIO'],
  },
  Hotels: {
    badge: 'BOUTIQUE & RESORT HOTELS',
    title: 'Pre-Loaded with Check-In, Comfort, & Hospitality Prompts',
    desc: 'Guests tap through smooth check-in, spotless rooms, morning breakfast, and concierge support in seconds.',
    tags: ['SEAMLESS CHECK-IN', 'CLEAN ROOMS', 'BREAKFAST & DINING', 'WARM HOSPITALITY'],
  },
  Spas: {
    badge: 'DAY SPAS & WELLNESS STUDIOS',
    title: 'Pre-Loaded with Massage, Aromatherapy, & Relaxation Prompts',
    desc: 'Designed for serene wellness visits, turning quiet relaxation highlights into descriptive local reviews.',
    tags: ['DEEP TISSUE MASSAGE', 'AROMATHERAPY', 'HYDROTHERAPY', 'CALMING LOUNGE'],
  },
  Gyms: {
    badge: 'GYMS & BOUTIQUE FITNESS',
    title: 'Pre-Loaded with Coaching, Equipment, & Facility Prompts',
    desc: 'Members tap strength zones, group classes, coach energy, and locker cleanliness to strengthen local search rankings.',
    tags: ['STRENGTH EQUIPMENT', 'GROUP CLASSES', 'MOTIVATING COACHES', 'CLEAN FACILITIES'],
  },
  Healthcare: {
    badge: 'HEALTHCARE & DENTAL CLINICS',
    title: 'Pre-Loaded with Bedside Care, Clarity, & Clinic Prompts',
    desc: 'Thoughtful, compliant prompts tailored for clinics, dental practices, diagnostics, and patient follow-ups.',
    tags: ['CLEAR EXPLANATIONS', 'SHORT WAIT TIME', 'CARING TEAM', 'CLEAN CLINIC'],
  },
  'Retail Stores': {
    badge: 'SPECIALTY RETAIL STORES',
    title: 'Pre-Loaded with Merchandising, Staff Help, & Checkout Prompts',
    desc: 'Highlights curated product selection, attentive associates, and smooth in-store pickup or checkout.',
    tags: ['CURATED PRODUCTS', 'HELPFUL STAFF', 'EASY CHECKOUT', 'ORGANIZED STORE'],
  },
  'Clothing & Apparel': {
    badge: 'CLOTHING & FASHION SHOWROOMS',
    title: 'Pre-Loaded with Fitting, Fabric Quality, & Ethnic Wear Prompts',
    desc: 'Captures bridal, ethnic, casual, and bespoke tailoring feedback alongside trial room assistance and pricing clarity.',
    tags: ['FABRIC QUALITY', 'FITTING & TRIALS', 'FESTIVE COLLECTION', 'HELPFUL STAFF'],
  },
  'Jewelry & Gold Shops': {
    badge: 'GOLD, DIAMOND & JEWELLERY SHOWROOMS',
    title: 'Pre-Loaded with Hallmark Purity, Design Craft, & Transparency Prompts',
    desc: 'Helps jewellery shoppers highlight hallmark purity explanation, making charge clarity, and patient showroom guidance.',
    tags: ['HALLMARK PURITY', 'BRIDAL DESIGNS', 'TRANSPARENT BILLING', 'PATIENT STAFF'],
  },
  'Local Shops & Stores': {
    badge: 'NEIGHBOURHOOD SHOPS & GENERAL STORES',
    title: 'Pre-Loaded with Daily Essentials, Fair Pricing, & Quick Service Prompts',
    desc: 'Ready out-of-the-box for kirana, neighbourhood stores, hardware, sweet marts, and everyday local storefronts.',
    tags: ['FRESH STOCK', 'FAIR PRICING', 'FRIENDLY OWNER', 'QUICK BILLING'],
  },
  'Automobile Services': {
    badge: 'AUTOMOTIVE & DETAILING',
    title: 'Pre-Loaded with Honest Pricing, Turnaround, & Repair Prompts',
    desc: 'Turns routine maintenance, diagnostics, and detailing visits into high-trust reviews that reassure local drivers.',
    tags: ['TRANSPARENT PRICING', 'READY ON TIME', 'SKILLED TECHNICIANS', 'DETAILING & CARE'],
  },
  'Other Businesses': {
    badge: 'GENERAL & LOCAL SERVICE STUDIOS',
    title: 'Pre-Loaded with Universal Customer Experience Prompts',
    desc: 'Flexible starter questions ready for creative studios, pet care, home services, and local storefronts.',
    tags: ['FRIENDLY TEAM', 'HIGH QUALITY SERVICE', 'PROMPT & RELIABLE', 'GREAT VALUE'],
  },
};

const ONBOARDING_CATEGORY_ORDER: BusinessCategory[] = [
  'Hair Salons',
  'Restaurants',
  'Clothing & Apparel',
  'Jewelry & Gold Shops',
  'Local Shops & Stores',
  'Healthcare',
  'Spas',
  'Gyms',
  'Automobile Services',
  'Beauty Salons',
  'Hotels',
  'Retail Stores',
  'Other Businesses',
];

const NAV_LINKS = [
  { label: 'Pipeline', href: '#pipeline' },
  { label: 'Showcase', href: '#showcase' },
  { label: 'Features', href: '#features' },
  { label: 'Onboarding', href: '#onboarding' },
  { label: 'Policy', href: '#policy' },
];

const MARQUEE_ITEMS = [
  'NO STAR GATING',
  'UP TO 4 TRACKABLE QR STANDS',
  'MARATHI · HINDI · ENGLISH · HINGLISH',
  'WEEKLY A4 PDF REPORTS',
  '6 FORM TEMPLATES',
  'ZERO APP INSTALLS',
];

const FEATURE_STAND_PRESETS = [
  { label: 'Reception Desk', scans: 64 },
  { label: 'Cash Counter', scans: 48 },
  { label: 'Dining Table', scans: 24 },
  { label: 'Pickup Window', scans: 12 },
];

const HERO_SAMPLE_DRAFTS: Record<ReviewLanguage, { label: string; text: string }> = {
  en: {
    label: 'English',
    text: 'Warm, calm studio experience today. Loved the precision haircut and attentive service from start to finish.',
  },
  hi: {
    label: 'हिंदी',
    text: 'आज का अनुभव बहुत ही शांत और शानदार रहा। हेयरकट और टीम का व्यवहार बेहद पसंद आया।',
  },
  mr: {
    label: 'मराठी',
    text: 'आजचा अनुभव खूप छान आणि निवांत होता. हेअरकट आणि तत्पर सेवा विशेष आवडली.',
  },
  hinglish: {
    label: 'Hinglish',
    text: 'Aaj ka visit kaafi smooth aur relaxing raha. Haircut aur team ka attention dono awesome the.',
  },
};

function AnimatedKpiNumber({
  target,
  decimals = 0,
  suffix = '',
}: {
  target: number;
  decimals?: number;
  suffix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    let frame = 0;
    const start = performance.now();
    const duration = 1100;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(target * eased);
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, target]);

  return (
    <span ref={ref} className="tabular-nums">
      {decimals > 0 ? display.toFixed(decimals) : Math.round(display)}
      {suffix}
    </span>
  );
}

export function LandingPage({
  user = null,
  hasClientAccess = false,
  isAdmin = false,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onResetPassword,
  onTryDemo,
  onOpenPortal,
  onOpenAdmin,
  onSignOut,
  initialAuthModalOpen = false,
  isSigningIn,
  authError,
  authActionError = null,
}: LandingPageProps) {
  useIridescentButtonRipple();

  const lenisRef = useRef<Lenis | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const spotlightRafRef = useRef<number>(0);

  // Auth modal state
  const [authModalOpen, setAuthModalOpen] = useState(() => Boolean(initialAuthModalOpen && !user));
  const [authTab, setAuthTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  useAutoDismiss(localError, () => setLocalError(null));
  useAutoDismiss(infoMessage, () => setInfoMessage(null));
  const [sendingPasswordSetup, setSendingPasswordSetup] = useState(false);
  const [dismissedAuthErrorSig, setDismissedAuthErrorSig] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Navigation active section indicator
  const [activeNavHref, setActiveNavHref] = useState<string>('');
  const [navScrolled, setNavScrolled] = useState(false);

  // Interactive Hero preview state
  const [heroLang, setHeroLang] = useState<ReviewLanguage>('en');
  const [heroTilt, setHeroTilt] = useState({ rx: 0, ry: 0 });

  // Interactive Pipeline state
  const [pipelineStep, setPipelineStep] = useState(0);
  const [pipelineAutoPlay, setPipelineAutoPlay] = useState(false);

  // Interactive Features card state
  const [simulatedScans, setSimulatedScans] = useState(148);
  const [scanPulse, setScanPulse] = useState(false);
  const [activeBuilderChips, setActiveBuilderChips] = useState<string[]>(['FAST TURNAROUND']);
  const [featureTone, setFeatureTone] = useState<FeatureTone>('short');
  const [featureLang, setFeatureLang] = useState<ReviewLanguage>('mr');
  const [selectedFeatureStandIdx, setSelectedFeatureStandIdx] = useState(0);
  const [selectedFeatureTemplateId, setSelectedFeatureTemplateId] = useState(
    FORM_TEMPLATES[0].id,
  );
  const [pdfPreviewToast, setPdfPreviewToast] = useState(false);

  // Interactive Onboarding Category state
  const [selectedCategory, setSelectedCategory] = useState<BusinessCategory>('Hair Salons');

  // Scroll progress bar & subtle hero depth parallax
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 150, damping: 26, restDelta: 0.001 });
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });
  const heroCardY = useTransform(heroScroll, [0, 1], [0, -34]);
  const heroFloatY = useTransform(heroScroll, [0, 1], [0, -56]);

  useEffect(() => {
    if (user) {
      setAuthModalOpen(false);
    } else if (initialAuthModalOpen) {
      setAuthModalOpen(true);
    }
  }, [user, initialAuthModalOpen]);

  // Initialize Lenis silky smooth scroll
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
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
  }, []);

  // Pause Lenis scroll when auth modal is open
  useEffect(() => {
    if (!lenisRef.current) return;
    if (authModalOpen) {
      lenisRef.current.stop();
    } else {
      lenisRef.current.start();
    }
  }, [authModalOpen]);

  // Active nav spy & glass header condense on scroll
  useEffect(() => {
    const onScroll = () => {
      setNavScrolled(window.scrollY > 24);
      const viewportMark = 200;
      let current = '';
      for (const link of NAV_LINKS) {
        const el = document.querySelector(link.href);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= viewportMark && rect.bottom > viewportMark) {
          current = link.href;
          break;
        }
      }
      setActiveNavHref(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Cleanup spotlight animation frame on unmount
  useEffect(() => {
    return () => {
      if (spotlightRafRef.current) cancelAnimationFrame(spotlightRafRef.current);
    };
  }, []);

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !rootRef.current) return;
    const xPct = (e.clientX / window.innerWidth) * 100;
    const yPct = (e.clientY / window.innerHeight) * 100;
    if (spotlightRafRef.current) cancelAnimationFrame(spotlightRafRef.current);
    spotlightRafRef.current = requestAnimationFrame(() => {
      rootRef.current?.style.setProperty('--spot-x', `${xPct.toFixed(1)}%`);
      rootRef.current?.style.setProperty('--spot-y', `${yPct.toFixed(1)}%`);
    });
  };

  const scrollToY = (y: number, duration = 1.05) => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(y, { duration });
    } else {
      window.scrollTo({ top: y, behavior: 'smooth' });
    }
  };

  const scrollToSection = (selector: string) => {
    setMobileMenuOpen(false);
    const target = document.querySelector(selector) as HTMLElement | null;
    if (!target) return;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: -72, duration: 1.2 });
    } else {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleJumpToPipelineStep = (step: number, trackEl: HTMLElement | null) => {
    setPipelineAutoPlay(false);
    setPipelineStep(step);
    if (typeof window !== 'undefined' && window.innerWidth >= 1024 && trackEl) {
      const trackTop = trackEl.getBoundingClientRect().top + window.scrollY;
      const scrollable = Math.max(0, trackEl.offsetHeight - window.innerHeight);
      const stepProgress = step === 0 ? 0.04 : step === 1 ? 0.34 : step === 2 ? 0.62 : 0.88;
      scrollToY(trackTop + scrollable * stepProgress, 0.9);
    }
  };

  useEffect(() => {
    if (!pipelineAutoPlay) return;
    const timer = window.setInterval(() => {
      setPipelineStep((prev) => {
        const next = (prev + 1) % 4;
        if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
          const trackEl = document.getElementById('pipeline');
          if (trackEl) {
            const trackTop = trackEl.getBoundingClientRect().top + window.scrollY;
            const scrollable = Math.max(0, trackEl.offsetHeight - window.innerHeight);
            const stepProgress = next === 0 ? 0.04 : next === 1 ? 0.34 : next === 2 ? 0.62 : 0.88;
            scrollToY(trackTop + scrollable * stepProgress, 0.95);
          }
        }
        return next;
      });
    }, 2800);
    return () => window.clearInterval(timer);
  }, [pipelineAutoPlay]);

  const handleWatchFlow = () => {
    setPipelineStep(0);
    setPipelineAutoPlay(true);
    scrollToSection('#pipeline');
  };

  const handleHeroPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setHeroTilt({ rx: -ny * 4.5, ry: nx * 6 });
  };

  const handleHeroPointerLeave = () => {
    setHeroTilt({ rx: 0, ry: 0 });
  };

  const openAuthModal = (initialTab: AuthTab = 'signin') => {
    setAuthTab(initialTab);
    setLocalError(null);
    setInfoMessage(null);
    setDismissedAuthErrorSig(authActionError?.message || authError || null);
    setAuthModalOpen(true);
  };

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

  const triggerSimulatedScan = () => {
    setSimulatedScans((n) => n + 1);
    setScanPulse(true);
    window.setTimeout(() => setScanPulse(false), 900);
  };

  const toggleBuilderChip = (chip: string) => {
    setActiveBuilderChips((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip],
    );
  };

  const activeCategoryMeta = CATEGORY_SHOWCASE_DATA[selectedCategory];
  const activeFeatureTemplate =
    FORM_TEMPLATES.find((t) => t.id === selectedFeatureTemplateId) ?? FORM_TEMPLATES[0];
  const activeHeroDraft = useMemo(() => HERO_SAMPLE_DRAFTS[heroLang], [heroLang]);
  const parentErrorText = authActionError?.message || authError;
  const visibleParentError =
    parentErrorText && parentErrorText !== dismissedAuthErrorSig ? parentErrorText : null;
  const combinedError = localError || visibleParentError;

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
      ? 'Business Management'
      : user && onOpenPortal
      ? hasClientAccess
        ? 'Client Portal'
        : 'Open Portal'
      : 'Get started';

  return (
    <div
      ref={rootRef}
      onPointerMove={handleCanvasPointerMove}
      className="rf-mono-landing selection:bg-[#161618] selection:text-[#F8F7F4]"
    >
      {/* Interactive Soft Cursor Spotlight */}
      <div aria-hidden="true" className="rf-mono-spotlight" />

      {/* Minimal Top Hairline Scroll Progress */}
      <motion.div
        style={{ scaleX }}
        aria-hidden="true"
        className="fixed top-0 left-0 right-0 h-[2px] bg-[#161618]/75 origin-left z-50 pointer-events-none"
      />

      {/* Ambient Soft Lighting Orbs for Depth Behind Frosted Glass */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
        <div
          className="rf-mono-ambient-orb -top-32 -left-24 w-[520px] h-[520px]"
          style={{ background: 'rgba(255, 255, 255, 0.78)' }}
        />
        <div
          className="rf-mono-ambient-orb top-[14%] -right-28 w-[460px] h-[460px]"
          style={{ background: 'rgba(212, 204, 194, 0.42)' }}
        />
        <div
          className="rf-mono-ambient-orb bottom-[18%] left-[18%] w-[440px] h-[440px]"
          style={{ background: 'rgba(208, 214, 222, 0.30)' }}
        />
      </div>

      {/* ==========================================
          FLOATING FROSTED GLASS NAVBAR
         ========================================== */}
      <header className="sticky top-0 z-40 w-full px-3 sm:px-6 pt-3 pb-2 pointer-events-none">
        <div
          className={`pointer-events-auto max-w-[1220px] mx-auto rounded-full px-4 sm:px-5 flex items-center justify-between gap-4 transition-all duration-300 rf-mono-glass-nav ${
            navScrolled ? 'h-14 shadow-[0_18px_40px_-20px_rgba(22,22,24,0.18)]' : 'h-16'
          }`}
        >
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('#top');
            }}
            className="flex items-center gap-2.5 shrink-0"
          >
            <ReviewFlowMark size="md" />
            <span className="text-[15px] font-semibold tracking-tight text-[#161618]">
              ReviewFlow
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-1 p-1 rounded-full bg-black/[0.03] border border-white/60">
            {NAV_LINKS.map((link) => {
              const active = activeNavHref === link.href;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(link.href);
                  }}
                  className={`relative px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                    active ? 'text-[#161618]' : 'text-[#525257] hover:text-[#161618]'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="landing-nav-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="absolute inset-0 rounded-full rf-mono-active-pill -z-10"
                    />
                  )}
                  <span className="relative z-10">{link.label}</span>
                </a>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {user && onSignOut && (
              <button
                type="button"
                onClick={onSignOut}
                className="rf-mono-btn-secondary hidden sm:inline-flex items-center px-3.5 py-2 rounded-full text-xs font-medium cursor-pointer"
              >
                <span>Sign out</span>
              </button>
            )}

            {user && isAdmin && hasClientAccess && onOpenPortal && (
              <button
                type="button"
                onClick={onOpenPortal}
                disabled={isSigningIn}
                className="rf-mono-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <span>Client Portal</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePrimaryAction}
              disabled={isSigningIn}
              className="rf-mono-btn-primary inline-flex items-center gap-1.5 px-4 sm:px-5 py-2 rounded-full text-xs sm:text-[13px] font-medium cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <span>{primaryCtaText}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden rf-mono-glass-tab p-2 rounded-full bg-white/75 border border-white text-[#161618] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.22 }}
              className="pointer-events-auto md:hidden mt-2 mx-auto max-w-[1220px] rounded-3xl rf-mono-glass-strong p-4 space-y-1.5"
            >
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(link.href);
                  }}
                  className="block px-4 py-2.5 rounded-2xl text-sm font-medium text-[#161618]/85 hover:bg-white/70 transition-colors"
                >
                  {link.label}
                </a>
              ))}
              <button
                type="button"
                disabled
                aria-disabled="true"
                title="Public live demo disabled to protect AI tokens"
                className="w-full mt-2 py-2.5 rounded-2xl rf-mono-glass-inset text-xs font-medium text-[#6E6E74] cursor-not-allowed"
              >
                Open Live Customer Demo
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main id="top" className="relative z-10 w-full overflow-x-clip">
        {/* ==========================================
            HERO: BALANCED 16:9 LAYERED GLASS COMPOSITION
           ========================================== */}
        <section
          ref={heroRef}
          onPointerMove={handleHeroPointerMove}
          onPointerLeave={handleHeroPointerLeave}
          className="relative w-full pt-10 sm:pt-14 lg:pt-20 pb-16 lg:pb-24 overflow-hidden"
        >
          {/* Ultra-subtle architectural grid */}
          <div aria-hidden="true" className="rf-mono-grid-bg pointer-events-none absolute inset-0" />

          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8 relative">
            {authError && !authModalOpen && (
              <div
                role="alert"
                className="max-w-xl mx-auto mb-8 rounded-2xl border border-red-200 bg-white/85 backdrop-blur-md px-4 py-3 text-sm text-red-700 text-center"
              >
                {authError}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
              {/* Left: Clean Editorial Copy & Actions */}
              <div className="lg:col-span-6 text-center lg:text-left">
                <motion.div
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full rf-mono-glass mb-7"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3F7D5E]" />
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#525257]">
                    Multi-Business Google Review Platform
                  </span>
                </motion.div>

                <motion.h1
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                  className="text-[3rem] sm:text-[4.25rem] lg:text-[4.9rem] font-semibold tracking-[-0.04em] text-[#161618] leading-[1.0]"
                >
                  <span className="block">Reviews made</span>
                  <span className="block text-[#6E6E74] font-normal mt-1">effortless.</span>
                </motion.h1>

                <motion.p
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-6 max-w-lg mx-auto lg:mx-0 text-[15px] sm:text-base text-[#525257] leading-relaxed"
                >
                  Customers skip blank review boxes because writing feels like work. With
                  ReviewFlow, they scan a branded QR stand, tap highlights in English, Hindi,
                  Marathi, or Hinglish, and post an authentic draft in seconds.
                </motion.p>

                <motion.div
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-3"
                >
                  <button
                    type="button"
                    onClick={() => scrollToSection('#showcase')}
                    className="rf-mono-btn-primary inline-flex items-center gap-2.5 px-7 py-3.5 rounded-full text-sm font-medium cursor-pointer"
                  >
                    <span>Explore Interactive Preview</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={handleWatchFlow}
                    className="rf-mono-btn-secondary inline-flex items-center gap-2.5 px-6 py-3.5 rounded-full text-sm font-medium cursor-pointer"
                  >
                    <span className="w-5 h-5 rounded-full bg-[#161618] text-white flex items-center justify-center">
                      <Play className="w-2.5 h-2.5 fill-white ml-0.5" />
                    </span>
                    <span>Watch the flow</span>
                  </button>
                </motion.div>

                {user && (
                  <div className="mt-6 flex flex-col items-center lg:items-start gap-2.5">
                    {isAdmin && (onOpenAdmin || (hasClientAccess && onOpenPortal)) && (
                      <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5">
                        {onOpenAdmin && (
                          <button
                            type="button"
                            onClick={onOpenAdmin}
                            className="rf-mono-btn-primary inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium cursor-pointer"
                          >
                            <span>Open Business Management</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {hasClientAccess && onOpenPortal && (
                          <button
                            type="button"
                            onClick={onOpenPortal}
                            className="rf-mono-btn-secondary inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium cursor-pointer"
                          >
                            <span>Open Client Portal</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                    <p className="text-xs text-[#6E6E74]">
                      Signed in as <span className="font-mono text-[#161618]">{user.email}</span>
                      {isAdmin
                        ? hasClientAccess
                          ? ' · Business Management & Client Portal active.'
                          : ' · Business Management active.'
                        : hasClientAccess
                        ? ' · Client Portal active.'
                        : ' · No Client Portal business assigned yet.'}
                    </p>
                  </div>
                )}

                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.6, delay: 0.28 }}
                  className="mt-9 font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E74] flex flex-wrap items-center justify-center lg:justify-start gap-x-4 gap-y-2"
                >
                  <span>Zero App Installs</span>
                  <span aria-hidden="true">·</span>
                  <span>No Review Gating</span>
                  <span aria-hidden="true">·</span>
                  <span>Weekly A4 PDF Reports</span>
                </motion.p>
              </div>

              {/* Right: Interactive Layered Frosted Glass Composition */}
              <div
                className="lg:col-span-6 relative flex items-center justify-center min-h-[400px] sm:min-h-[480px] sm:pb-10"
                style={{ perspective: 1400 }}
              >
                <motion.div
                  style={{
                    y: heroCardY,
                    transformStyle: 'preserve-3d',
                    transform: `rotateX(${heroTilt.rx.toFixed(2)}deg) rotateY(${heroTilt.ry.toFixed(2)}deg)`,
                  }}
                  initial={{ opacity: 0, y: 24, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                  className="relative w-full max-w-[490px] transition-transform duration-300 ease-out"
                >
                  {/* Soft back glass plate for layered depth */}
                  <div
                    aria-hidden="true"
                    className="hidden sm:block absolute -inset-3 rounded-[36px] bg-white/30 border border-white/60 -rotate-2 backdrop-blur-md"
                  />

                  {/* Main Interactive Glass Card */}
                  <div className="relative rounded-[32px] rf-mono-glass-strong p-5 sm:p-7 space-y-5">
                    <div className="flex items-center justify-between gap-2 pb-4 border-b border-black/[0.06]">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <ReviewFlowMark size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#161618] leading-tight truncate">
                            Live Draft Preview
                          </p>
                          <p className="font-mono text-[9px] text-[#6E6E74] uppercase tracking-[0.12em] whitespace-nowrap">
                            18–24 sec flow
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#3F7D5E]/10 text-[#2E6248] font-mono text-[9px] font-medium uppercase tracking-wider whitespace-nowrap shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#3F7D5E] shrink-0" />
                        <span>Equal Access</span>
                      </span>
                    </div>

                    {/* Interactive Hero Language Switcher */}
                    <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl rf-mono-glass-inset">
                      {(Object.keys(HERO_SAMPLE_DRAFTS) as ReviewLanguage[]).map((code) => {
                        const active = heroLang === code;
                        return (
                          <button
                            key={code}
                            type="button"
                            onClick={() => setHeroLang(code)}
                            className={`rf-mono-glass-tab relative py-1.5 rounded-xl text-[11px] font-medium transition-colors cursor-pointer ${
                              active ? 'text-[#161618]' : 'text-[#6E6E74] hover:text-[#161618]'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="hero-lang-glass-pill"
                                transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                                className="absolute inset-0 rounded-xl rf-mono-active-pill"
                              />
                            )}
                            <span className="relative z-10">{HERO_SAMPLE_DRAFTS[code].label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Live Animated Draft */}
                    <div className="rounded-2xl bg-white/80 border border-white p-4 sm:p-5 min-h-[104px] shadow-[0_8px_22px_-16px_rgba(22,22,24,0.12)]">
                      <div className="flex items-center gap-1 mb-2.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} className="w-3.5 h-3.5 text-[#7C6A5C] fill-[#7C6A5C]" />
                        ))}
                        <span className="ml-2 font-mono text-[9px] text-[#6E6E74] uppercase tracking-wider">
                          Guest Draft
                        </span>
                      </div>
                      <AnimatePresence mode="wait">
                        <motion.p
                          key={heroLang}
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -5 }}
                          transition={{ duration: 0.22 }}
                          className="review-text-multilingual text-xs sm:text-[13.5px] text-[#161618] leading-relaxed"
                        >
                          &ldquo;{activeHeroDraft.text}&rdquo;
                        </motion.p>
                      </AnimatePresence>
                    </div>

                    {/* Mini Interactive Footer Row */}
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-[#525257]">
                        <span className="px-2.5 py-1 rounded-full bg-white/80 border border-white whitespace-nowrap">
                          Haircut
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-white/80 border border-white whitespace-nowrap">
                          Warm studio
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => scrollToSection('#showcase')}
                        className="rf-mono-glass-tab inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#161618] text-white text-[11px] font-medium cursor-pointer hover:bg-[#27272B] transition-colors shrink-0 whitespace-nowrap"
                      >
                        <span>Try form</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  {/* Floating Mini QR Glass Pill (positioned cleanly below the card edge so chips stay unobstructed) */}
                  <motion.div
                    style={{ y: heroFloatY }}
                    className="hidden sm:block absolute -left-6 -bottom-16 z-20"
                  >
                    <div className="rf-mono-float-a rounded-2xl rf-mono-glass-strong px-4 py-3 flex items-center gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#161618] text-white flex items-center justify-center">
                        <QrCode className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-[#161618] leading-tight whitespace-nowrap">
                          4 QR Stands
                        </p>
                        <p className="font-mono text-[9px] text-[#6E6E74] uppercase tracking-wider whitespace-nowrap">
                          Tracked placements
                        </p>
                      </div>
                    </div>
                  </motion.div>

                  {/* Floating Compliance Badge (Top-Right) */}
                  <motion.div
                    style={{ y: heroFloatY }}
                    className="hidden sm:block absolute -right-5 -top-8 z-20"
                  >
                    <div className="rf-mono-float-b rounded-full rf-mono-glass-strong px-4 py-2 flex items-center gap-2 whitespace-nowrap">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#3F7D5E] shrink-0" />
                      <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#161618]">
                        FTC &amp; Google Safe
                      </span>
                    </div>
                  </motion.div>
                </motion.div>
              </div>
            </div>
          </div>
        </section>

        {/* ==========================================
            MINIMALIST GLASS KPI STRIP + SUBTLE MARQUEE
           ========================================== */}
        <section className="relative z-10 w-full pb-6">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-[28px] rf-mono-glass overflow-hidden"
            >
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-black/[0.06]">
                <div className="p-6 sm:p-8">
                  <p className="text-3xl sm:text-4xl font-semibold text-[#161618] tracking-[-0.03em]">
                    <AnimatedKpiNumber target={2.4} decimals={1} suffix="k" />
                    <span className="text-[#7C6A5C] font-normal">+</span>
                  </p>
                  <p className="mt-1.5 text-xs text-[#6E6E74]">Tabletop Displays Deployed</p>
                </div>

                <div className="p-6 sm:p-8">
                  <p className="text-3xl sm:text-4xl font-semibold text-[#161618] tracking-[-0.03em]">
                    <AnimatedKpiNumber target={4} />{' '}
                    <span className="text-[#6E6E74] text-lg sm:text-xl font-normal">Stands</span>
                  </p>
                  <p className="mt-1.5 text-xs text-[#6E6E74]">Placement QR Attribution</p>
                </div>

                <div className="p-6 sm:p-8">
                  <p className="text-3xl sm:text-4xl font-semibold text-[#161618] tracking-[-0.03em]">
                    <AnimatedKpiNumber target={4} />{' '}
                    <span className="text-[#6E6E74] text-lg sm:text-xl font-normal">Langs</span>
                  </p>
                  <p className="mt-1.5 text-xs text-[#6E6E74]">EN · हिंदी · मराठी · Hinglish</p>
                </div>

                <div className="p-6 sm:p-8">
                  <p className="text-3xl sm:text-4xl font-semibold text-[#161618] tracking-[-0.03em] inline-flex items-center gap-2">
                    <AnimatedKpiNumber target={4.9} decimals={1} />
                    <Star className="w-5 h-5 text-[#7C6A5C] fill-[#7C6A5C]" />
                  </p>
                  <p className="mt-1.5 text-xs text-[#6E6E74]">Aggregate Storefront Rating</p>
                </div>
              </div>
            </motion.div>
          </div>

          {/* Subtle Frosted Monochromatic Marquee */}
          <div className="mt-12 w-full bg-white/40 backdrop-blur-md border-y border-black/[0.06] py-3.5 overflow-hidden select-none">
            <div className="rf-marquee-track font-mono text-[11px] font-medium uppercase tracking-[0.2em] text-[#525257]">
              {[0, 1, 2, 3].map((copyIdx) => (
                <div key={copyIdx} className="flex items-center gap-10 pr-10 shrink-0">
                  {MARQUEE_ITEMS.map((item) => (
                    <span key={`${copyIdx}-${item}`} className="inline-flex items-center gap-10">
                      <span className="w-1 h-1 rounded-full bg-[#7C6A5C]" aria-hidden="true" />
                      <span>{item}</span>
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ==========================================
            SECTION 01: SCROLL-PINNED 4-STEP PIPELINE
           ========================================== */}
        <InteractivePipelineSection
          activeStep={pipelineStep}
          onStepChange={setPipelineStep}
          onJumpToStep={handleJumpToPipelineStep}
          autoPlay={pipelineAutoPlay}
          onToggleAutoPlay={() => setPipelineAutoPlay((v) => !v)}
        />

        {/* ==========================================
            SECTION 02: INTERACTIVE SHOWCASE WINDOW
           ========================================== */}
        <InteractiveShowcaseSection onTryDemo={onTryDemo} />

        {/* ==========================================
            SECTION 03: 6-CARD FROSTED GLASS FEATURE MATRIX
           ========================================== */}
        <section
          id="features"
          className="relative z-10 w-full py-20 lg:py-28 border-t border-black/[0.06]"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-2xl mb-14"
            >
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full rf-mono-glass font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#525257] mb-4">
                <span>CAPABILITIES</span>
              </span>
              <h2 className="text-4xl sm:text-5xl font-semibold tracking-[-0.035em] text-[#161618] leading-[1.06] mb-4">
                Built for multi-location operators and{' '}
                <span className="text-[#6E6E74] font-normal">independent studios.</span>
              </h2>
              <p className="text-sm sm:text-base text-[#525257] leading-relaxed max-w-xl">
                Pinpoint top-converting QR placements across 4 stands, generate reviews in 4
                languages, switch between 6 form templates, and receive weekly A4 PDF updates.
              </p>
            </motion.div>

            {/* 6 Interactive Frosted Glass Bento Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {/* Card 1 */}
              <SpatialTilt maxTilt={3.2} scale={1.01} glare={false} className="rounded-[26px]">
                <div className="h-full rounded-[26px] rf-mono-glass rf-mono-glass-card-hover p-7 flex flex-col justify-between gap-7">
                  <div>
                    <div className="w-10 h-10 rounded-2xl bg-white/85 border border-white text-[#161618] flex items-center justify-center mb-5 shadow-[0_6px_14px_-8px_rgba(22,22,24,0.16)]">
                      <MapPin className="w-4 h-4" />
                    </div>
                    <h3 className="text-lg font-semibold text-[#161618] mb-2">
                      Up to 4 Trackable QR Stands
                    </h3>
                    <p className="text-xs sm:text-sm text-[#525257] leading-relaxed">
                      Place unique QR codes at the desk, counter, tables, or exit to see where your
                      most reviews actually originate.
                    </p>
                  </div>

                  <div className="space-y-1.5 rounded-2xl rf-mono-glass-inset p-3">
                    {FEATURE_STAND_PRESETS.map((stand, idx) => {
                      const active = selectedFeatureStandIdx === idx;
                      return (
                        <button
                          key={stand.label}
                          type="button"
                          onClick={() => setSelectedFeatureStandIdx(idx)}
                          className={`rf-mono-glass-tab w-full flex items-center justify-between px-3 py-2 rounded-xl text-[11px] font-medium transition-all cursor-pointer ${
                            active
                              ? 'bg-white text-[#161618] shadow-[0_4px_12px_-6px_rgba(22,22,24,0.16)]'
                              : 'text-[#525257] hover:text-[#161618]'
                          }`}
                        >
                          <span className="truncate">{stand.label}</span>
                          <span
                            className={`font-mono font-medium tabular-nums ${
                              idx === 0 ? 'text-[#3F7D5E]' : 'text-[#6E6E74]'
                            }`}
                          >
                            {stand.scans} scans
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </SpatialTilt>

              {/* Card 2 */}
              <SpatialTilt maxTilt={3.2} scale={1.01} glare={false} className="rounded-[26px]">
                <div className="h-full rounded-[26px] rf-mono-glass rf-mono-glass-card-hover p-7 flex flex-col justify-between gap-7">
                  <div>
                    <div className="w-10 h-10 rounded-2xl bg-white/85 border border-white text-[#161618] flex items-center justify-center mb-5 shadow-[0_6px_14px_-8px_rgba(22,22,24,0.16)]">
                      <Languages className="w-4 h-4" />
                    </div>
                    <h3 className="text-lg font-semibold text-[#161618] mb-2">
                      Multilingual AI Review Drafts
                    </h3>
                    <p className="text-xs sm:text-sm text-[#525257] leading-relaxed">
                      Guests switch between Marathi, Hindi, English, and Hinglish in Short,
                      Detailed, or Pro tones without inventing fake experiences.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl rf-mono-glass-inset">
                      {(
                        [
                          { id: 'mr', label: 'मराठी' },
                          { id: 'hi', label: 'हिंदी' },
                          { id: 'en', label: 'English' },
                          { id: 'hinglish', label: 'Hinglish' },
                        ] as { id: ReviewLanguage; label: string }[]
                      ).map((l) => (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => setFeatureLang(l.id)}
                          className={`rf-mono-glass-tab py-1.5 rounded-xl text-[10px] font-medium transition-all cursor-pointer ${
                            featureLang === l.id
                              ? 'bg-[#161618] text-white'
                              : 'text-[#525257] hover:text-[#161618]'
                          }`}
                        >
                          {l.label}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl rf-mono-glass-inset">
                      {(
                        [
                          { id: 'short', label: 'SHORT' },
                          { id: 'detailed', label: 'DETAILED' },
                          { id: 'pro', label: 'PRO' },
                        ] as const
                      ).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setFeatureTone(item.id)}
                          className={`rf-mono-glass-tab py-1.5 rounded-xl font-mono text-[9px] font-medium tracking-wider transition-all cursor-pointer ${
                            featureTone === item.id
                              ? 'bg-white text-[#161618] shadow-xs'
                              : 'text-[#6E6E74] hover:text-[#161618]'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </SpatialTilt>

              {/* Card 3 */}
              <SpatialTilt maxTilt={3.2} scale={1.01} glare={false} className="rounded-[26px]">
                <div className="h-full rounded-[26px] rf-mono-glass rf-mono-glass-card-hover p-7 flex flex-col justify-between gap-7">
                  <div>
                    <div className="w-10 h-10 rounded-2xl bg-white/85 border border-white text-[#161618] flex items-center justify-center mb-5 shadow-[0_6px_14px_-8px_rgba(22,22,24,0.16)]">
                      <FileBarChart2 className="w-4 h-4" />
                    </div>
                    <h3 className="text-lg font-semibold text-[#161618] mb-2">
                      Weekly PDF Updates
                    </h3>
                    <p className="text-xs sm:text-sm text-[#525257] leading-relaxed">
                      Structured Monday-to-Sunday reports in clean A4 PDF format covering top &amp;
                      lowest QR stands, scans, drafts, and redirects.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setPdfPreviewToast(true);
                      window.setTimeout(() => setPdfPreviewToast(false), 2000);
                    }}
                    className="rf-mono-glass-tab w-full text-left rounded-2xl rf-mono-glass-inset hover:bg-white/75 p-4 flex items-center justify-between gap-3 transition-colors cursor-pointer"
                  >
                    <div>
                      <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#7C6A5C]">
                        Mon–Sun Brief
                      </p>
                      <p className="text-xs font-medium text-[#161618] mt-0.5">
                        {pdfPreviewToast
                          ? 'A4 PDF included in workspace'
                          : 'ReviewFlow-Weekly-Report.pdf'}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#161618] text-white font-mono text-[9px] font-medium shrink-0">
                      A4 PDF
                    </span>
                  </button>
                </div>
              </SpatialTilt>

              {/* Card 4 */}
              <SpatialTilt maxTilt={3.2} scale={1.01} glare={false} className="rounded-[26px]">
                <div className="h-full rounded-[26px] rf-mono-glass rf-mono-glass-card-hover p-7 flex flex-col justify-between gap-7">
                  <div>
                    <div className="w-10 h-10 rounded-2xl bg-white/85 border border-white text-[#161618] flex items-center justify-center mb-5 shadow-[0_6px_14px_-8px_rgba(22,22,24,0.16)]">
                      <LayoutTemplate className="w-4 h-4" />
                    </div>
                    <h3 className="text-lg font-semibold text-[#161618] mb-2">
                      6 Customer Form Templates
                    </h3>
                    <p className="text-xs sm:text-sm text-[#525257] leading-relaxed">
                      Switch your live QR form theme anytime across Pulse Light, Midnight Studio,
                      Warm Editorial, Executive Grid, Express, and Classic.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {FORM_TEMPLATES.map((tpl) => {
                        const active = tpl.id === selectedFeatureTemplateId;
                        return (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => setSelectedFeatureTemplateId(tpl.id)}
                            className={`rf-mono-glass-tab px-2.5 py-1 rounded-full font-mono text-[9px] font-medium uppercase tracking-wider transition-all cursor-pointer border ${
                              active
                                ? 'bg-[#161618] text-white border-[#161618]'
                                : 'bg-white/65 text-[#525257] border-white hover:bg-white hover:text-[#161618]'
                            }`}
                          >
                            {tpl.name.split('·')[0].trim()}
                          </button>
                        );
                      })}
                    </div>
                    <p className="font-mono text-[10px] text-[#6E6E74] truncate">
                      Best for: <span className="text-[#161618]">{activeFeatureTemplate.bestFor}</span>
                    </p>
                  </div>
                </div>
              </SpatialTilt>

              {/* Card 5 */}
              <SpatialTilt maxTilt={3.2} scale={1.01} glare={false} className="rounded-[26px]">
                <div className="h-full rounded-[26px] rf-mono-glass rf-mono-glass-card-hover p-7 flex flex-col justify-between gap-7">
                  <div>
                    <div className="w-10 h-10 rounded-2xl bg-white/85 border border-white text-[#161618] flex items-center justify-center mb-5 shadow-[0_6px_14px_-8px_rgba(22,22,24,0.16)]">
                      <ListChecks className="w-4 h-4" />
                    </div>
                    <h3 className="text-lg font-semibold text-[#161618] mb-2">
                      Dynamic Question Builder
                    </h3>
                    <p className="text-xs sm:text-sm text-[#525257] leading-relaxed">
                      Start from industry templates or customize single-select, multi-select, and
                      optional comment prompts with effortless ordering.
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {['FAST TURNAROUND', 'COURTEOUS STAFF', 'CLEAN STUDIO'].map((chip) => {
                      const active = activeBuilderChips.includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => toggleBuilderChip(chip)}
                          className={`rf-mono-glass-tab px-3 py-1.5 rounded-full font-mono text-[9px] font-medium tracking-wider uppercase transition-all cursor-pointer border ${
                            active
                              ? 'bg-[#161618] text-white border-[#161618]'
                              : 'bg-white/65 text-[#525257] border-white hover:bg-white hover:text-[#161618]'
                          }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      onClick={() => openAuthModal('signup')}
                      className="rf-mono-glass-tab px-3 py-1.5 rounded-full font-mono text-[9px] font-medium tracking-wider uppercase border border-dashed border-black/20 text-[#525257] hover:text-[#161618] hover:border-black/40 transition-colors cursor-pointer"
                    >
                      + Custom Prompt
                    </button>
                  </div>
                </div>
              </SpatialTilt>

              {/* Card 6 */}
              <SpatialTilt maxTilt={3.2} scale={1.01} glare={false} className="rounded-[26px]">
                <div className="h-full rounded-[26px] rf-mono-glass rf-mono-glass-card-hover p-7 flex flex-col justify-between gap-7">
                  <div>
                    <div className="w-10 h-10 rounded-2xl bg-white/85 border border-white text-[#161618] flex items-center justify-center mb-5 shadow-[0_6px_14px_-8px_rgba(22,22,24,0.16)]">
                      <QrCode className="w-4 h-4" />
                    </div>
                    <h3 className="text-lg font-semibold text-[#161618] mb-2">
                      QR Studio &amp; Token Control
                    </h3>
                    <p className="text-xs sm:text-sm text-[#525257] leading-relaxed">
                      Track real-time scans, rotate revision tokens on damaged stands, pause links
                      instantly, and export print-ready tabletop PDF posters.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={triggerSimulatedScan}
                    className="rf-mono-glass-tab w-full text-left rounded-2xl rf-mono-glass-inset hover:bg-white/75 px-4 py-3.5 flex items-center gap-4 transition-colors cursor-pointer group"
                  >
                    <span
                      className={`text-2xl font-semibold tabular-nums transition-colors ${
                        scanPulse ? 'text-[#3F7D5E]' : 'text-[#161618]'
                      }`}
                    >
                      {simulatedScans}
                    </span>
                    <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#6E6E74] leading-relaxed flex-1">
                      <p>Live QR Counter</p>
                      <p className="group-hover:text-[#161618] transition-colors">
                        {scanPulse ? 'Scan logged' : 'Verified scans · Tap to test'}
                      </p>
                    </div>
                  </button>
                </div>
              </SpatialTilt>
            </div>
          </div>
        </section>

        {/* ==========================================
            SECTION 04: PLUG-AND-PLAY ONBOARDING (13 CATEGORIES)
           ========================================== */}
        <section
          id="onboarding"
          className="relative z-10 w-full py-20 lg:py-28 border-t border-black/[0.06]"
        >
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className="lg:col-span-5"
              >
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full rf-mono-glass font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#525257] mb-4">
                  <span>Plug-and-Play Onboarding</span>
                </span>
                <h2 className="text-4xl sm:text-5xl font-semibold tracking-[-0.035em] text-[#161618] leading-[1.06] mb-4">
                  Pre-configured forms across{' '}
                  <span className="text-[#6E6E74] font-normal">13 service categories.</span>
                </h2>
                <p className="text-sm sm:text-base text-[#525257] leading-relaxed mb-6">
                  Select any category to inspect its tailored prompts, service chips, and natural
                  review tags.
                </p>

                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="Public live demo disabled to protect AI tokens"
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#6E6E74] cursor-not-allowed"
                >
                  <span>Preview Interactive {selectedCategory} Demo</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </motion.div>

              <div className="lg:col-span-7">
                <SpatialTilt maxTilt={2.2} scale={1.006} glare={false} className="rounded-[30px]">
                  <div className="rounded-[30px] rf-mono-glass-strong p-6 sm:p-8">
                    <div className="flex flex-wrap gap-2 mb-7">
                      {ONBOARDING_CATEGORY_ORDER.map((category) => {
                        const active = selectedCategory === category;
                        return (
                          <button
                            key={category}
                            type="button"
                            onClick={() => setSelectedCategory(category)}
                            className={`rf-mono-glass-tab px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer border ${
                              active
                                ? 'bg-[#161618] text-white border-[#161618] shadow-[0_8px_18px_-10px_rgba(22,22,24,0.4)]'
                                : 'bg-white/65 text-[#525257] border-white hover:bg-white hover:text-[#161618]'
                            }`}
                          >
                            {category}
                          </button>
                        );
                      })}
                    </div>

                    <div className="rounded-2xl bg-white/70 border border-white p-5 sm:p-6">
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={selectedCategory}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.24 }}
                        >
                          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#7C6A5C] mb-2">
                            {activeCategoryMeta.badge}
                          </p>
                          <h3 className="text-xl sm:text-2xl font-semibold text-[#161618] leading-snug mb-2.5 tracking-tight">
                            {activeCategoryMeta.title}
                          </h3>
                          <p className="text-xs sm:text-sm text-[#525257] leading-relaxed mb-5">
                            {activeCategoryMeta.desc}
                          </p>

                          <div className="flex flex-wrap items-center gap-2">
                            {activeCategoryMeta.tags.map((tag, idx) => (
                              <span
                                key={tag}
                                className={`px-3 py-1 rounded-full font-mono text-[10px] font-medium tracking-wider uppercase ${
                                  idx === 0
                                    ? 'bg-[#161618] text-white'
                                    : idx === 1
                                    ? 'bg-[#7C6A5C]/15 text-[#4E4137] border border-[#7C6A5C]/20'
                                    : 'bg-[#F4F3F0] text-[#525257] border border-black/[0.06]'
                                }`}
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        </motion.div>
                      </AnimatePresence>
                    </div>
                  </div>
                </SpatialTilt>
              </div>
            </div>
          </div>
        </section>

        {/* ==========================================
            SECTION 05: POLICY & FTC COMPLIANCE (REFINED GRAPHITE GLASS)
           ========================================== */}
        <section id="policy" className="relative z-10 w-full px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="max-w-[1280px] mx-auto rounded-[36px] bg-gradient-to-br from-[#202024] via-[#19191C] to-[#141416] text-[#F8F7F4] border border-white/10 p-8 sm:p-12 lg:p-16 shadow-[0_30px_70px_-28px_rgba(22,22,24,0.38)] overflow-hidden relative">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white/[0.06] blur-3xl"
            />
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                className="lg:col-span-6"
              >
                <p className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-white/55 mb-3">
                  Policy &amp; Compliance
                </p>
                <h2 className="text-3xl sm:text-5xl font-semibold tracking-[-0.035em] text-white leading-[1.06] mb-5">
                  Strict adherence to{' '}
                  <span className="text-white/55 font-normal">
                    Google review policies &amp; FTC guidelines.
                  </span>
                </h2>
                <p className="text-sm sm:text-base text-white/70 leading-relaxed max-w-lg mb-7">
                  ReviewFlow never uses &ldquo;review gating&rdquo; (hiding negative ratings while
                  forwarding positive ones). Every customer receives equal, direct access to post
                  their honest thoughts on Google.
                </p>

                <div className="flex flex-wrap gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/[0.08] border border-white/14 text-xs font-medium text-white/90">
                    <Star className="w-3.5 h-3.5 text-[#C8B9AC] fill-[#C8B9AC]" />
                    <span>No star gating</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/[0.08] border border-white/14 text-xs font-medium text-white/90">
                    <Gift className="w-3.5 h-3.5 text-white/75" />
                    <span>No incentives for ratings</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/[0.08] border border-white/14 text-xs font-medium text-white/90">
                    <Pencil className="w-3.5 h-3.5 text-white/75" />
                    <span>Full customer editorial control</span>
                  </span>
                </div>
              </motion.div>

              <div className="lg:col-span-6">
                <SpatialTilt maxTilt={2.6} scale={1.008} glare={false} className="rounded-[28px]">
                  <motion.div
                    initial={{ opacity: 0, y: 22 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: '-60px' }}
                    transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                    className="rounded-[28px] bg-white/[0.06] backdrop-blur-xl border border-white/12 p-6 sm:p-8"
                  >
                    <div className="flex flex-col sm:flex-row items-center justify-between gap-5 mb-6">
                      <div className="w-full sm:w-[192px] rounded-2xl bg-[#F4F3F0] text-[#161618] p-4 border border-white/90 shrink-0">
                        <p className="font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-[#6E6E74] mb-2.5">
                          Every Guest
                        </p>
                        <div className="space-y-1.5 mb-2.5">
                          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white text-xs font-medium">
                            <Star className="w-3.5 h-3.5 text-[#7C6A5C] fill-[#7C6A5C]" />
                            <span>Any rating</span>
                          </div>
                          <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-white text-xs font-medium">
                            <Pencil className="w-3.5 h-3.5 text-[#525257]" />
                            <span>Edit freely</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 px-2.5 py-2 rounded-xl bg-[#161618] text-white text-xs font-medium">
                          <Copy className="w-3.5 h-3.5" />
                          <span>Tap copy once</span>
                        </div>
                      </div>

                      <div className="flex sm:flex-col items-center justify-center gap-1.5 shrink-0">
                        <div className="relative flex items-center justify-center">
                          <svg
                            width="64"
                            height="20"
                            viewBox="0 0 64 20"
                            className="hidden sm:block"
                            aria-hidden="true"
                          >
                            <line
                              x1="0"
                              y1="10"
                              x2="64"
                              y2="10"
                              stroke="rgba(255,255,255,0.4)"
                              strokeWidth="1.5"
                              className="rf-dash-animated"
                            />
                          </svg>
                          <div className="sm:absolute w-7 h-7 rounded-full bg-white text-[#161618] flex items-center justify-center shadow-sm">
                            <ArrowRight className="w-3.5 h-3.5 stroke-[2.2]" />
                          </div>
                        </div>
                        <span className="font-mono text-[9px] font-medium uppercase tracking-[0.2em] text-white/60">
                          Direct
                        </span>
                      </div>

                      <div className="w-full sm:w-[192px] rounded-2xl border border-dashed border-white/28 bg-white/[0.04] p-5 text-center shrink-0">
                        <span className="text-2xl font-semibold text-white block mb-1.5">G</span>
                        <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-white/85">
                          Google Listing
                        </p>
                        <p className="text-xs text-white/55 mt-0.5">Post manually.</p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-white/[0.06] border border-white/10 px-4 py-2.5 flex items-center justify-between text-xs font-mono">
                      <span className="inline-flex items-center gap-2 text-white/80">
                        <ShieldCheck className="w-4 h-4 text-[#9CC4AE]" />
                        <span>Review gating</span>
                      </span>
                      <span className="font-medium text-[#9CC4AE]">never</span>
                    </div>
                  </motion.div>
                </SpatialTilt>
              </div>
            </div>
          </div>
        </section>

        {/* ==========================================
            SECTION 06: FINAL FROSTED GLASS CONVERSION BANNER
           ========================================== */}
        <section className="relative z-10 w-full py-12 lg:py-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-[1220px] mx-auto">
            <SpatialTilt maxTilt={1.8} scale={1.005} glare={false} className="rounded-[34px]">
              <motion.div
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-[34px] rf-mono-glass-strong overflow-hidden grid grid-cols-1 lg:grid-cols-12"
              >
                <div className="lg:col-span-6 p-8 sm:p-12 lg:p-14 flex flex-col justify-between gap-8">
                  <div>
                    <p className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-[#7C6A5C] mb-3">
                      Instant Storefront Deployment
                    </p>
                    <h2 className="text-4xl sm:text-5xl font-semibold tracking-[-0.035em] text-[#161618] leading-[1.04] mb-4">
                      Your storefront,{' '}
                      <span className="text-[#6E6E74] font-normal block sm:inline">
                        live in minutes.
                      </span>
                    </h2>
                    <p className="text-sm sm:text-base text-[#525257] leading-relaxed max-w-md">
                      Create up to 4 QR stands, enable Marathi, Hindi, English, and Hinglish
                      drafts, pick a form template, and receive weekly A4 PDF updates.
                    </p>
                  </div>

                  <div className="flex flex-col gap-4">
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={handlePrimaryAction}
                        disabled={isSigningIn}
                        className="rf-mono-btn-primary inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-full text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap disabled:opacity-60"
                      >
                        <span>
                          {user && isAdmin && onOpenAdmin
                            ? 'Open Business Management'
                            : user && hasClientAccess && onOpenPortal
                            ? 'Open Client Portal'
                            : 'Create your workspace'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>

                      {user && isAdmin && hasClientAccess && onOpenPortal && (
                        <button
                          type="button"
                          onClick={onOpenPortal}
                          disabled={isSigningIn}
                          className="rf-mono-btn-secondary inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full text-xs sm:text-sm font-medium cursor-pointer whitespace-nowrap disabled:opacity-60"
                        >
                          <span>Open Client Portal</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <p className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#6E6E74]">
                      4 QR Stands · Weekly A4 PDF Reports · 6 Form Templates
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-6 bg-gradient-to-br from-[#EFECE7]/75 to-[#E6E2DC]/65 border-t lg:border-t-0 lg:border-l border-black/[0.06] p-10 sm:p-14 flex items-center justify-center relative min-h-[300px]">
                  <motion.div
                    whileHover={{ rotate: 0, scale: 1.03, y: -4 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 22 }}
                    className="-rotate-2"
                  >
                    <BrandedQrCard label="ReviewFlow" tone="tilt" verified />
                  </motion.div>
                </div>
              </motion.div>
            </SpatialTilt>
          </div>
        </section>
      </main>

      {/* ==========================================
          CLEAN MINIMALIST FOOTER
         ========================================== */}
      <footer className="relative z-10 w-full pt-10 pb-12 px-4 sm:px-6 lg:px-8 border-t border-black/[0.06]">
        <div className="max-w-[1220px] mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-black/[0.06]">
            <div className="md:col-span-6 space-y-3">
              <div className="flex items-center gap-2.5">
                <ReviewFlowMark size="md" />
                <span className="text-[15px] font-semibold tracking-tight text-[#161618]">
                  ReviewFlow
                </span>
              </div>
              <p className="text-xs sm:text-sm text-[#6E6E74]">
                Multi-Business Google Review Platform.
              </p>
            </div>

            <div className="md:col-span-3 flex flex-col gap-2.5 text-xs sm:text-sm">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#6E6E74] mb-1">
                Product
              </span>
              {NAV_LINKS.slice(0, 3).map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(link.href);
                  }}
                  className="text-[#525257] hover:text-[#161618] transition-colors"
                >
                  {link.label}
                </a>
              ))}
            </div>

            <div className="md:col-span-3 flex flex-col gap-2.5 text-xs sm:text-sm">
              <span className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#6E6E74] mb-1">
                Company
              </span>
              {NAV_LINKS.slice(3).map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(link.href);
                  }}
                  className="text-[#525257] hover:text-[#161618] transition-colors"
                >
                  {link.label}
                </a>
              ))}
              <button
                type="button"
                onClick={handlePrimaryAction}
                className="text-left text-[#525257] hover:text-[#161618] transition-colors cursor-pointer"
              >
                {user ? 'Open workspace' : 'Get started'}
              </button>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-[10px] uppercase tracking-[0.18em] text-[#6E6E74]">
            <p>© 2025 REVIEWFLOW</p>
            <p>EQUAL-ACCESS REVIEW DRAFTS · MANUAL GOOGLE SUBMISSION</p>
          </div>
        </div>
      </footer>

      {/* ==========================================
          FROSTED GLASS AUTHENTICATION MODAL
         ========================================== */}
      <AnimatePresence>
        {authModalOpen && (
          <motion.div
            data-lenis-prevent
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-[#161618]/28 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 16, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.98 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="auth-modal-title"
              className="rf-mono-glass-strong rounded-[28px] w-full max-w-md p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2
                    id="auth-modal-title"
                    className="text-xl font-semibold text-[#161618] tracking-tight"
                  >
                    {authTab === 'signin'
                      ? 'Sign in to ReviewFlow'
                      : authTab === 'signup'
                      ? 'Create your workspace'
                      : 'Reset your password'}
                  </h2>
                  <p className="mt-1 text-xs text-[#6E6E74]">
                    Access your business portal, QR stands, templates, and weekly PDF reports.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(false)}
                  className="rf-mono-glass-tab p-1.5 rounded-full text-[#6E6E74] hover:text-[#161618] hover:bg-white/70 cursor-pointer transition-colors"
                  aria-label="Close sign in dialog"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={isSigningIn}
                onClick={onGoogleSignIn}
                className="rf-mono-btn-secondary w-full min-h-[44px] px-4 py-2.5 rounded-full text-sm font-medium flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {isSigningIn ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#161618]" />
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
                <div className="flex-1 border-t border-black/[0.08]" />
                <span className="px-3 text-[11px] text-[#6E6E74]">or use email</span>
                <div className="flex-1 border-t border-black/[0.08]" />
              </div>

              <div className="flex items-center gap-1 p-1 rf-mono-glass-inset rounded-full">
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('signin');
                    setLocalError(null);
                    setInfoMessage(null);
                    setDismissedAuthErrorSig(authActionError?.message || authError || null);
                  }}
                  className={`rf-mono-glass-tab relative flex-1 py-2 text-xs font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                    authTab === 'signin'
                      ? 'text-[#161618]'
                      : 'text-[#6E6E74] hover:text-[#161618]'
                  }`}
                >
                  {authTab === 'signin' && (
                    <motion.span
                      layoutId="auth-tab-glass-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="absolute inset-0 rounded-full rf-mono-active-pill"
                    />
                  )}
                  <span className="relative z-10">Email Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthTab('signup');
                    setLocalError(null);
                    setInfoMessage(null);
                    setDismissedAuthErrorSig(authActionError?.message || authError || null);
                  }}
                  className={`rf-mono-glass-tab relative flex-1 py-2 text-xs font-medium rounded-full transition-colors cursor-pointer whitespace-nowrap ${
                    authTab === 'signup'
                      ? 'text-[#161618]'
                      : 'text-[#6E6E74] hover:text-[#161618]'
                  }`}
                >
                  {authTab === 'signup' && (
                    <motion.span
                      layoutId="auth-tab-glass-pill"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                      className="absolute inset-0 rounded-full rf-mono-active-pill"
                    />
                  )}
                  <span className="relative z-10">Create Account</span>
                </button>
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="auth-email"
                    className="block text-xs font-medium text-[#525257] mb-1.5"
                  >
                    Work or Business Email
                  </label>
                  <input
                    id="auth-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@business.com"
                    className="w-full h-11 px-3.5 rounded-2xl bg-white/80 border border-white text-sm text-[#161618] placeholder:text-[#6E6E74]/60 shadow-[inset_0_1px_2px_rgba(22,22,24,0.04)] focus:outline-none focus:ring-2 focus:ring-[#161618]/15 focus:bg-white transition-all"
                  />
                </div>

                {authTab !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="auth-password"
                        className="text-xs font-medium text-[#525257]"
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
                          className="text-xs font-medium text-[#525257] hover:text-[#161618] hover:underline cursor-pointer"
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
                      className="w-full h-11 px-3.5 rounded-2xl bg-white/80 border border-white text-sm text-[#161618] placeholder:text-[#6E6E74]/60 shadow-[inset_0_1px_2px_rgba(22,22,24,0.04)] focus:outline-none focus:ring-2 focus:ring-[#161618]/15 focus:bg-white transition-all"
                    />
                  </div>
                )}

                {combinedError && (
                  <div
                    role="alert"
                    className="rounded-2xl border border-red-200/80 bg-red-50/90 px-3.5 py-2.5 text-xs text-red-700 space-y-2.5"
                  >
                    <p className="leading-relaxed">{combinedError}</p>
                    {(authActionError?.suggestGoogleSignIn || authActionError?.suggestPasswordReset) && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        {authActionError.suggestGoogleSignIn && (
                          <button
                            type="button"
                            disabled={isSigningIn}
                            onClick={onGoogleSignIn}
                            className="px-3 py-1.5 rounded-full bg-white border border-red-200 hover:bg-red-50 text-[#161618] font-medium cursor-pointer whitespace-nowrap"
                          >
                            Continue with Google
                          </button>
                        )}
                        {authActionError.suggestPasswordReset && (
                          <button
                            type="button"
                            disabled={sendingPasswordSetup || isSigningIn}
                            onClick={handleQuickPasswordSetupLink}
                            className="px-3 py-1.5 rounded-full bg-[#161618] hover:bg-[#27272B] text-white font-medium cursor-pointer whitespace-nowrap disabled:opacity-60"
                          >
                            {sendingPasswordSetup ? 'Sending link...' : 'Send Password Setup Link'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {infoMessage && (
                  <div className="rounded-2xl border border-[#3F7D5E]/25 bg-[#3F7D5E]/10 px-3.5 py-2.5 text-xs text-[#2E6248]">
                    {infoMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSigningIn}
                  className="rf-mono-btn-primary w-full min-h-[44px] px-4 py-2.5 rounded-full text-sm font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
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
                    className="w-full text-xs font-medium text-[#6E6E74] hover:text-[#161618] cursor-pointer"
                  >
                    Back to sign in
                  </button>
                )}
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
