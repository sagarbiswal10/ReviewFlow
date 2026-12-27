import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from 'motion/react';
import { ArrowDown, Pause, Play, Star, ThumbsUp, Zap } from 'lucide-react';
import { SpatialTilt } from '../ui/spatial-tilt';
import { BrandedQrCard, ReviewFlowMark } from './ReviewFlowMark';

interface PipelineStep {
  num: string;
  title: string;
  desc: string;
  statusText: string;
}

const PIPELINE_STEPS: PipelineStep[] = [
  {
    num: '01',
    title: 'Connect Google Link',
    desc: 'Register one or multiple storefronts, paste your Google Business Profile review URL, and upload your custom brand logo.',
    statusText: 'LINKING STOREFRONT',
  },
  {
    num: '02',
    title: 'Print Branded QR',
    desc: 'Generate up to 4 placement QR stands with your center logo mark, customize colors, and export PNG or printable A4 PDF stands.',
    statusText: 'PRINTING BRANDED QR',
  },
  {
    num: '03',
    title: 'Customer Taps & Drafts',
    desc: 'Guests pick a language (English, Hindi, Marathi, or Hinglish) and tap services. AI turns their exact taps into a natural draft.',
    statusText: 'VERIFIED · DRAFTING',
  },
  {
    num: '04',
    title: 'Edit & Post on Google',
    desc: 'Guests edit freely with full control, tap copy once, and land directly on your Google listing to post manually.',
    statusText: 'POSTING ON GOOGLE',
  },
];

interface InteractivePipelineSectionProps {
  activeStep: number;
  onStepChange: (step: number) => void;
  onJumpToStep: (step: number, trackEl: HTMLElement | null) => void;
  autoPlay: boolean;
  onToggleAutoPlay: () => void;
}

export function InteractivePipelineSection({
  activeStep,
  onStepChange,
  onJumpToStep,
  autoPlay,
  onToggleAutoPlay,
}: InteractivePipelineSectionProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [typedChars, setTypedChars] = useState(0);
  const fullDraft =
    '"Had a great balayage color session at ReviewFlow today! My stylist listened closely and the warm studio vibe made it easy. Attentive care."';

  // Scroll-driven progress across the pinned track (steps 01 -> 04 before releasing to next section)
  const { scrollYProgress } = useScroll({
    target: trackRef,
    offset: ['start start', 'end end'],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (typeof window === 'undefined') return;
    if (window.innerWidth < 1024) return;
    if (latest <= 0.005 || latest >= 0.995) {
      const boundaryStep = latest >= 0.995 ? 3 : 0;
      if (boundaryStep !== activeStep) {
        onStepChange(boundaryStep);
      }
      return;
    }
    const nextStep = Math.min(3, Math.max(0, Math.floor(latest * 4)));
    if (nextStep !== activeStep) {
      onStepChange(nextStep);
    }
  });

  useEffect(() => {
    if (activeStep !== 3) {
      setTypedChars(0);
      return;
    }
    setTypedChars(0);
    const interval = window.setInterval(() => {
      setTypedChars((prev) => {
        if (prev >= fullDraft.length) {
          window.clearInterval(interval);
          return prev;
        }
        return prev + 4;
      });
    }, 22);
    return () => window.clearInterval(interval);
  }, [activeStep, fullDraft.length]);

  const currentMeta = PIPELINE_STEPS[activeStep] ?? PIPELINE_STEPS[0];
  const mobileProgressPercent = ((activeStep + 1) / PIPELINE_STEPS.length) * 100;

  return (
    <section
      id="pipeline"
      ref={trackRef}
      className="relative z-10 w-full border-t border-black/[0.06] lg:h-[340vh]"
    >
      {/* Sticky Pinned Viewport Stage on Desktop */}
      <div className="lg:sticky lg:top-20 lg:min-h-[calc(100vh-5rem)] flex items-center py-14 lg:py-6 overflow-hidden">
        <div className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          {/* Top Minimal Header */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-7 lg:mb-8">
            <div className="max-w-xl">
              <div className="flex items-center gap-3 mb-3">
                <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full rf-mono-glass font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-[#525257]">
                  {activeStep === 3 ? (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#3F7D5E]" />
                      <span>FLOW COMPLETE · SCROLL DOWN</span>
                      <ArrowDown className="w-3 h-3 text-[#3F7D5E]" />
                    </>
                  ) : (
                    <>
                      <span className="w-1.5 h-1.5 rounded-full bg-[#7C6A5C] animate-pulse" />
                      <span>HOW IT WORKS · {activeStep + 1} / 4</span>
                    </>
                  )}
                </span>
              </div>

              <h2 className="text-4xl sm:text-5xl lg:text-[3.1rem] font-semibold tracking-[-0.035em] text-[#161618] leading-[1.04]">
                Scan. Tap. <span className="text-[#6E6E74] font-normal">Post.</span>
              </h2>
            </div>

            <div className="max-w-md flex flex-col items-start lg:items-end gap-3">
              <p className="text-sm text-[#525257] leading-relaxed lg:text-right">
                Four quiet steps turn casual in-store visits into authentic Google reviews without
                writer&apos;s block.
              </p>
              <button
                type="button"
                onClick={onToggleAutoPlay}
                className="rf-mono-btn-secondary inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium cursor-pointer"
              >
                {autoPlay ? (
                  <>
                    <Pause className="w-3.5 h-3.5 text-[#161618]" />
                    <span>Pause flow</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-[#161618] fill-[#161618]" />
                    <span>Auto-play flow</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 2-Column Frosted Glass Stage */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-stretch">
            {/* Left: 4 Frosted Step Cards */}
            <div className="lg:col-span-4 flex flex-col gap-3">
              <div className="flex-1 flex flex-col gap-2.5">
                {PIPELINE_STEPS.map((step, idx) => {
                  const isActive = idx === activeStep;
                  const isCompleted = idx < activeStep;
                  return (
                    <button
                      key={step.num}
                      type="button"
                      onClick={() => onJumpToStep(idx, trackRef.current)}
                      className={`rf-mono-glass-tab group relative flex-1 flex flex-col justify-center text-left w-full rounded-[22px] p-4 sm:p-5 transition-all duration-300 cursor-pointer ${
                        isActive
                          ? 'text-[#161618]'
                          : 'bg-white/30 hover:bg-white/50 border border-white/60 text-[#525257]'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="pipeline-active-glass-card"
                          transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                          className="absolute inset-0 rounded-[22px] rf-mono-glass-strong -z-10"
                        />
                      )}
                      <div className="relative z-10 flex items-start gap-3 mb-1.5">
                        <span
                          className={`font-mono text-[11px] font-semibold tabular-nums mt-0.5 transition-colors ${
                            isActive
                              ? 'text-[#161618]'
                              : isCompleted
                              ? 'text-[#3F7D5E]'
                              : 'text-[#6E6E74]/70'
                          }`}
                        >
                          {step.num}
                        </span>
                        <h3
                          className={`text-[15px] font-semibold tracking-tight transition-colors ${
                            isActive
                              ? 'text-[#161618]'
                              : 'text-[#525257] group-hover:text-[#161618]'
                          }`}
                        >
                          {step.title}
                        </h3>
                      </div>
                      <p
                        className={`relative z-10 text-xs leading-relaxed pl-7 transition-colors ${
                          isActive
                            ? 'text-[#525257]'
                            : 'text-[#6E6E74]/85 group-hover:text-[#525257]'
                        }`}
                      >
                        {step.desc}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Minimal Hairline Progress Track */}
              <div className="pt-2">
                <div className="h-[2px] w-full rounded-full bg-black/[0.08] overflow-hidden hidden lg:block">
                  <motion.div
                    className="h-full bg-[#161618] rounded-full origin-left"
                    style={{ scaleX: smoothProgress }}
                  />
                </div>
                <div className="h-[2px] w-full rounded-full bg-black/[0.08] overflow-hidden lg:hidden">
                  <motion.div
                    className="h-full bg-[#161618] rounded-full"
                    initial={false}
                    animate={{ width: `${mobileProgressPercent}%` }}
                    transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>
            </div>

            {/* Right: Luminous Frosted Glass Stage Canvas */}
            <div className="lg:col-span-8">
              <SpatialTilt
                maxTilt={2.5}
                scale={1.006}
                glare={false}
                className="h-full rounded-[30px]"
              >
                <div className="relative h-full min-h-[560px] sm:min-h-[610px] lg:min-h-[620px] rounded-[30px] rf-mono-glass-strong p-5 sm:p-7 flex flex-col justify-between overflow-hidden">
                  {/* Soft diffuse ambient lighting inside glass stage */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-24 left-1/4 w-96 h-96 rounded-full opacity-70 blur-3xl transition-all duration-700"
                    style={{
                      background:
                        activeStep === 3
                          ? 'radial-gradient(circle, rgba(206, 194, 184, 0.55) 0%, transparent 70%)'
                          : 'radial-gradient(circle, rgba(212, 218, 226, 0.55) 0%, transparent 70%)',
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-24 right-12 w-80 h-80 rounded-full opacity-60 blur-3xl"
                    style={{
                      background: 'radial-gradient(circle, rgba(255, 255, 255, 0.9) 0%, transparent 70%)',
                    }}
                  />

                  {/* Top Chrome Bar */}
                  <div className="relative z-10 flex items-center justify-between gap-4 pb-3 border-b border-black/[0.06]">
                    <span className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-[#6E6E74]">
                      REVIEWFLOW / LIVE PIPELINE
                    </span>
                    <div className="inline-flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#3F7D5E]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#3F7D5E] animate-pulse" />
                      <span>{currentMeta.statusText}</span>
                    </div>
                  </div>

                  {/* Animated Stage Body */}
                  <div className="relative z-10 flex-1 flex items-center justify-center py-5">
                    <AnimatePresence mode="wait">
                      {/* STEP 01 */}
                      {activeStep === 0 && (
                        <motion.div
                          key="step-0"
                          initial={{ opacity: 0, y: 20, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -16, scale: 0.97 }}
                          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                          className="w-full flex flex-col justify-center items-start sm:px-4 gap-7"
                        >
                          <motion.div
                            initial={{ opacity: 0, x: -16 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: 0.08, duration: 0.38 }}
                            className="inline-flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-white/85 border border-white shadow-[0_8px_22px_-12px_rgba(22,22,24,0.16)]"
                          >
                            <span className="w-6 h-6 rounded-full bg-[#161618] text-[#F8F7F4] flex items-center justify-center text-xs font-semibold">
                              G
                            </span>
                            <span className="font-mono text-xs sm:text-sm text-[#161618]">
                              g.page/reviewflow/review
                            </span>
                          </motion.div>

                          <div className="flex flex-col sm:flex-row items-center gap-8 w-full">
                            <motion.div
                              initial={{ opacity: 0, y: 22 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: 0.14, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                            >
                              <BrandedQrCard label="ReviewFlow" tone="bright" verified />
                            </motion.div>

                            <motion.div
                              initial={{ opacity: 0, x: 14 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: 0.2, duration: 0.4 }}
                              className="max-w-xs space-y-3 text-left"
                            >
                              <span className="inline-block px-3 py-1 rounded-full rf-mono-glass-inset font-mono text-[10px] uppercase tracking-[0.16em] text-[#525257]">
                                Storefront Linked
                              </span>
                              <p className="text-sm text-[#525257] leading-relaxed">
                                Your Google Business Profile link binds instantly to trackable QR
                                stands with your brand emblem centered inside.
                              </p>
                            </motion.div>
                          </div>
                        </motion.div>
                      )}

                      {/* STEP 02 */}
                      {activeStep === 1 && (
                        <motion.div
                          key="step-1"
                          initial={{ opacity: 0, y: 18, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -16, scale: 0.97 }}
                          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                          className="w-full flex flex-col sm:flex-row items-center justify-center sm:justify-between gap-6 sm:px-3"
                        >
                          <div className="flex flex-wrap items-center justify-center gap-6">
                            <motion.div
                              animate={{ y: [0, -6, 0] }}
                              transition={{ duration: 4.6, repeat: Infinity, ease: 'easeInOut' }}
                              className="hidden sm:block"
                            >
                              <BrandedQrCard label="ReviewFlow" tone="bright" />
                            </motion.div>

                            {/* Minimalist Brushed Silver Phone Scanner */}
                            <motion.div
                              initial={{ rotate: -3, y: 12, scale: 0.96 }}
                              animate={{ rotate: -1, y: 0, scale: 1 }}
                              transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
                              className="relative w-[232px] sm:w-[248px] rounded-[44px] bg-gradient-to-b from-[#DFDDD8] via-[#C6C3BC] to-[#ABA8A1] p-[3px] shadow-[0_28px_60px_-20px_rgba(22,22,24,0.28),inset_0_1px_1px_rgba(255,255,255,0.9)] shrink-0"
                            >
                              <div className="rounded-[41px] bg-[#161618] p-[6px]">
                                <div className="rounded-[35px] bg-gradient-to-b from-[#232327] via-[#1B1B1E] to-[#141416] px-4 pt-3 pb-3 flex flex-col justify-between min-h-[455px] sm:min-h-[470px] border border-white/10 overflow-hidden relative">
                                  {/* Status bar */}
                                  <div className="grid grid-cols-3 items-center px-1">
                                    <span className="text-[11px] font-medium text-white/85 tabular-nums text-left">
                                      9:41
                                    </span>
                                    <div className="mx-auto w-[72px] h-[18px] rounded-full bg-black border border-white/10" />
                                    <div className="flex items-center justify-end gap-1.5">
                                      <span className="text-[9px] font-medium text-white/75">5G</span>
                                      <div className="w-4 h-2.5 rounded-[3px] border border-white/45 p-[1px]">
                                        <div className="w-full h-full bg-[#9CC4AE] rounded-[1px]" />
                                      </div>
                                    </div>
                                  </div>

                                  {/* Scanner Viewfinder */}
                                  <div className="my-4 flex flex-col items-center">
                                    <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-white/50 mb-4">
                                      Camera · Auto-Detect
                                    </p>
                                    <div className="relative w-36 h-36 rounded-2xl bg-white/[0.04] border border-white/12 flex items-center justify-center p-4">
                                      <span className="absolute top-2 left-2 w-4 h-4 border-t-[1.5px] border-l-[1.5px] border-white/70 rounded-tl" />
                                      <span className="absolute top-2 right-2 w-4 h-4 border-t-[1.5px] border-r-[1.5px] border-white/70 rounded-tr" />
                                      <span className="absolute bottom-2 left-2 w-4 h-4 border-b-[1.5px] border-l-[1.5px] border-white/70 rounded-bl" />
                                      <span className="absolute bottom-2 right-2 w-4 h-4 border-b-[1.5px] border-r-[1.5px] border-white/70 rounded-br" />

                                      <motion.div
                                        animate={{ y: [-38, 38, -38] }}
                                        transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                                        className="absolute left-3 right-3 h-[1.5px] bg-white/85 shadow-[0_0_12px_rgba(255,255,255,0.6)]"
                                      />

                                      <div className="w-12 h-12 rounded-2xl bg-white/12 backdrop-blur-md border border-white/25 flex items-center justify-center text-white font-semibold text-sm">
                                        RF
                                      </div>
                                    </div>

                                    <div className="mt-5 px-3.5 py-1.5 rounded-full bg-white text-[#161618] font-mono text-[9px] font-semibold tracking-wider uppercase shadow-sm">
                                      reviewflow.app ↗
                                    </div>
                                    <p className="text-[10px] text-white/55 mt-2">
                                      Tap banner to begin
                                    </p>
                                  </div>

                                  <div className="w-20 h-1 rounded-full bg-white/30 mx-auto" />
                                </div>
                              </div>
                            </motion.div>
                          </div>

                          {/* 4 Placement Stand Attribution Preview */}
                          <div className="w-full sm:w-[210px] rounded-2xl rf-mono-glass p-4 space-y-3">
                            <p className="font-mono text-[9px] font-medium uppercase tracking-[0.18em] text-[#6E6E74]">
                              4 Placement Stands
                            </p>
                            {[
                              { name: 'Reception Desk', pct: '44%' },
                              { name: 'Cash Counter', pct: '31%' },
                              { name: 'Dining Table', pct: '16%' },
                              { name: 'Pickup Window', pct: '9%' },
                            ].map((stand) => (
                              <div key={stand.name} className="space-y-1.5">
                                <div className="flex justify-between text-[11px] text-[#161618] font-medium">
                                  <span>{stand.name}</span>
                                  <span className="font-mono text-[#6E6E74] tabular-nums">{stand.pct}</span>
                                </div>
                                <div className="h-1 rounded-full bg-black/[0.08] overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#161618]"
                                    style={{ width: stand.pct }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </motion.div>
                      )}

                      {/* STEP 03 & 04 */}
                      {(activeStep === 2 || activeStep === 3) && (
                        <motion.div
                          key={`step-${activeStep}`}
                          initial={{ opacity: 0, y: 18, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -16, scale: 0.97 }}
                          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
                          className="relative w-full flex flex-col md:flex-row items-center justify-center gap-6 sm:gap-8 lg:px-4"
                        >
                          {/* Silver Titanium Phone Mockup */}
                          <div className="relative w-full max-w-[318px] sm:max-w-[332px] rounded-[46px] bg-gradient-to-b from-[#DFDDD8] via-[#C6C3BC] to-[#ABA8A1] p-[3px] shadow-[0_32px_70px_-22px_rgba(22,22,24,0.28),inset_0_1px_1.5px_rgba(255,255,255,0.9)] shrink-0">
                            <div className="rounded-[43px] bg-[#161618] p-[6px]">
                              <div className="relative rounded-[37px] bg-[#F5F4F1] px-4 pt-3 pb-3 text-[#161618] min-h-[520px] sm:min-h-[536px] flex flex-col justify-between overflow-hidden">
                                <div className="flex-1 flex flex-col">
                                  {/* Status Bar */}
                                  <div className="grid grid-cols-3 items-center px-0.5 pb-3">
                                    <span className="text-[11px] font-semibold text-[#161618] tabular-nums text-left">
                                      9:41
                                    </span>
                                    <div className="mx-auto w-[86px] h-[20px] rounded-full bg-[#161618]" />
                                    <div className="flex items-center justify-end gap-1.5">
                                      <span className="text-[9px] font-semibold text-[#161618]">5G</span>
                                      <div className="w-4 h-2.5 rounded-[3px] border border-[#161618]/60 p-[1px]">
                                        <div className="w-full h-full rounded-[1px] bg-[#3F7D5E]" />
                                      </div>
                                    </div>
                                  </div>

                                  {/* App Header */}
                                  <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-black/[0.07]">
                                    <div className="flex items-center gap-2 min-w-0">
                                      <div className="w-7 h-7 rounded-xl bg-[#161618] text-[#F8F7F4] flex items-center justify-center font-semibold text-xs shrink-0">
                                        RF
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-xs font-semibold text-[#161618] leading-tight truncate">
                                          ReviewFlow
                                        </p>
                                        <p className="text-[10px] text-[#6E6E74] truncate">
                                          Verified Storefront
                                        </p>
                                      </div>
                                    </div>
                                    <span className="px-2.5 py-0.5 rounded-full bg-[#3F7D5E]/12 text-[#2E6248] text-[10px] font-medium shrink-0">
                                      Verified QR
                                    </span>
                                  </div>

                                  {/* Languages */}
                                  <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-black/[0.04] mb-3">
                                    {['EN', 'हिंदी', 'मराठी', 'Hinglish'].map((lang, lIdx) => (
                                      <span
                                        key={lang}
                                        className={`py-1 rounded-lg text-[9.5px] font-medium text-center ${
                                          lIdx === 0
                                            ? 'bg-white text-[#161618] shadow-xs'
                                            : 'text-[#6E6E74]'
                                        }`}
                                      >
                                        {lang}
                                      </span>
                                    ))}
                                  </div>

                                  {/* Rating */}
                                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/85 border border-black/[0.06] mb-3">
                                    <span className="text-[10.5px] font-medium text-[#525257]">
                                      Visit Rating
                                    </span>
                                    <div className="flex items-center gap-1">
                                      {[1, 2, 3, 4, 5].map((s) => (
                                        <Star
                                          key={s}
                                          className="w-3 h-3 text-[#7C6A5C] fill-[#7C6A5C]"
                                        />
                                      ))}
                                      <span className="text-[10px] font-semibold text-[#161618] ml-1">
                                        Great
                                      </span>
                                    </div>
                                  </div>

                                  <p className="text-[13px] font-semibold text-[#161618] mb-2">
                                    How was your visit today?
                                  </p>

                                  <div className="grid grid-cols-2 gap-1.5 mb-3">
                                    <span className="px-2.5 py-1.5 rounded-xl bg-[#161618] text-white text-[10px] font-medium text-center">
                                      Balayage
                                    </span>
                                    <span className="px-2.5 py-1.5 rounded-xl bg-white text-[#525257] border border-black/[0.07] text-[10px] font-medium text-center">
                                      Haircut
                                    </span>
                                    <span className="px-2.5 py-1.5 rounded-xl bg-[#161618] text-white text-[10px] font-medium text-center">
                                      Warm vibe
                                    </span>
                                    <span
                                      className={`px-2.5 py-1.5 rounded-xl text-[10px] font-medium text-center transition-colors duration-300 ${
                                        activeStep === 3
                                          ? 'bg-[#161618] text-white'
                                          : 'bg-white text-[#525257] border border-black/[0.07]'
                                      }`}
                                    >
                                      Attentive care
                                    </span>
                                  </div>

                                  {/* Draft Card */}
                                  <div className="rounded-2xl bg-white p-3.5 border border-black/[0.07] shadow-[0_6px_18px_-12px_rgba(22,22,24,0.12)]">
                                    <div className="flex items-center justify-between font-mono text-[8.5px] font-medium uppercase tracking-wider mb-1.5">
                                      <span className="text-[#7C6A5C]">PERSONALIZED DRAFT</span>
                                      <span className="text-[#6E6E74]">EDITABLE</span>
                                    </div>
                                    {activeStep === 3 ? (
                                      <p className="text-[11.5px] text-[#161618]/85 leading-[1.55]">
                                        {fullDraft.slice(0, typedChars)}
                                        {typedChars < fullDraft.length && (
                                          <span className="inline-block w-1 h-3.5 bg-[#161618] ml-0.5 animate-pulse align-middle" />
                                        )}
                                      </p>
                                    ) : (
                                      <p className="text-[11.5px] text-[#6E6E74] leading-[1.55]">
                                        Generating a natural review directly from your tapped selections...
                                      </p>
                                    )}
                                    <div className="flex items-center justify-between pt-2 mt-2.5 border-t border-black/[0.06] font-mono text-[9px] text-[#6E6E74] tabular-nums">
                                      <span>
                                        {activeStep === 3
                                          ? `${Math.min(185, typedChars)} chars`
                                          : '0 chars'}
                                      </span>
                                      <span>Ready for Google</span>
                                    </div>
                                  </div>
                                </div>

                                <div className="space-y-2 pt-3">
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <div className="py-1.5 rounded-xl border border-black/[0.08] bg-white text-center text-[10px] font-medium text-[#525257]">
                                      Edit Review
                                    </div>
                                    <div className="py-1.5 rounded-xl border border-black/[0.08] bg-white text-center text-[10px] font-medium text-[#525257]">
                                      Regenerate
                                    </div>
                                  </div>

                                  <div
                                    className={`w-full py-2.5 rounded-full text-center text-[11px] font-medium transition-all duration-300 ${
                                      activeStep === 3
                                        ? 'bg-[#161618] text-white shadow-[0_8px_18px_-8px_rgba(22,22,24,0.45)]'
                                        : 'bg-[#161618]/85 text-white'
                                    }`}
                                  >
                                    Copy &amp; Post on Google
                                  </div>

                                  <div className="w-24 h-1 rounded-full bg-black/20 mx-auto mt-1.5" />
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Right Floating Glass Cards */}
                          <div className="flex flex-col gap-3 w-full md:w-[232px] shrink-0">
                            <motion.div
                              initial={{ opacity: 0, x: 14 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: 0.08, duration: 0.34 }}
                              className="rounded-2xl rf-mono-glass p-4"
                            >
                              <div className="flex items-center gap-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-[#6E6E74] mb-2.5">
                                <ThumbsUp className="w-3 h-3 text-[#161618]" />
                                <span>Guest Taps</span>
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                <span className="px-2.5 py-1 rounded-full bg-[#161618] text-white text-[10px] font-medium">
                                  Balayage
                                </span>
                                <span className="px-2.5 py-1 rounded-full bg-white/80 border border-white text-[#525257] text-[10px]">
                                  Warm vibe
                                </span>
                                <span className="px-2.5 py-1 rounded-full bg-white/80 border border-white text-[#525257] text-[10px]">
                                  Attentive care
                                </span>
                              </div>
                            </motion.div>

                            {activeStep === 3 && (
                              <motion.div
                                initial={{ opacity: 0, x: 14, y: 6 }}
                                animate={{ opacity: 1, x: 0, y: 0 }}
                                transition={{ delay: 0.16, duration: 0.36 }}
                                className="rounded-2xl rf-mono-glass p-4"
                              >
                                <div className="flex items-center gap-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.16em] text-[#7C6A5C] mb-1.5">
                                  <Zap className="w-3 h-3" />
                                  <span>Multilingual · Short</span>
                                </div>
                                <p className="text-[11px] text-[#525257] leading-relaxed">
                                  English, Hindi, Marathi &amp; Hinglish drafts built strictly from
                                  guest selections.
                                </p>
                              </motion.div>
                            )}

                            {activeStep === 3 && (
                              <motion.div
                                initial={{ opacity: 0, x: 16, scale: 0.96 }}
                                animate={{ opacity: 1, x: 0, scale: 1 }}
                                transition={{ delay: 0.28, duration: 0.38 }}
                                className="rounded-2xl bg-white/90 border border-white p-3.5 shadow-[0_14px_30px_-14px_rgba(22,22,24,0.18)]"
                              >
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <div className="flex items-center gap-1.5">
                                    <span className="w-4 h-4 rounded-full bg-[#161618] text-white text-[9px] font-semibold flex items-center justify-center">
                                      G
                                    </span>
                                    <span className="text-xs font-semibold text-[#161618]">
                                      ReviewFlow
                                    </span>
                                  </div>
                                  <span className="font-mono text-[9px] text-[#6E6E74]">
                                    just now
                                  </span>
                                </div>
                                <div className="flex items-center gap-0.5 mb-1">
                                  {[1, 2, 3, 4, 5].map((s) => (
                                    <Star
                                      key={s}
                                      className="w-2.5 h-2.5 text-[#7C6A5C] fill-[#7C6A5C]"
                                    />
                                  ))}
                                </div>
                                <p className="text-[9.5px] font-mono text-[#6E6E74]">
                                  Posted manually on Google
                                </p>
                              </motion.div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Bottom Step Dots */}
                  <div className="relative z-10 flex items-center justify-between pt-3 border-t border-black/[0.06]">
                    <div className="flex items-center gap-2">
                      <ReviewFlowMark size="sm" />
                      <span className="font-mono text-[10px] text-[#6E6E74] uppercase tracking-[0.16em]">
                        Step {currentMeta.num} of 04
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {PIPELINE_STEPS.map((s, idx) => (
                        <button
                          key={s.num}
                          type="button"
                          aria-label={`Jump to step ${s.num}`}
                          onClick={() => onJumpToStep(idx, trackRef.current)}
                          className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                            idx === activeStep
                              ? 'w-7 bg-[#161618]'
                              : 'w-1.5 bg-black/15 hover:bg-black/35'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </SpatialTilt>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
