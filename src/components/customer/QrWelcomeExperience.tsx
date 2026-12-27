import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, ListChecks, Mic, Wand2 } from 'lucide-react';
import { PublicProfile, ReviewLanguage } from '../../types';
import {
  buildVoiceWelcomeGreeting,
  prefetchVoiceResponse,
  primeVoiceSpeechSynthesis,
} from '../../utils/voiceSpeechResponse';

interface QrWelcomeExperienceProps {
  profile: PublicProfile;
  language: ReviewLanguage;
  allowedLanguages: ReviewLanguage[];
  onLanguageChange: (lang: ReviewLanguage) => void;
  showVoiceOption: boolean;
  isPreview?: boolean;
  visitorId?: string;
  skipIntro?: boolean;
  onSelectVoice: () => void;
  onSelectAiDrafted: () => void;
  onSelectGuidedQuestions?: () => void;
}

export function QrWelcomeExperience({
  profile,
  language,
  showVoiceOption,
  isPreview = false,
  visitorId,
  skipIntro = false,
  onSelectVoice,
  onSelectAiDrafted,
  onSelectGuidedQuestions,
}: QrWelcomeExperienceProps) {
  const shouldReduceMotion = useReducedMotion();
  const [phase, setPhase] = useState<'intro' | 'select'>(() =>
    skipIntro ? 'select' : 'intro'
  );

  // Fast, crisp Step 1 -> Step 2 transition (~880ms, faster under reduced-motion)
  useEffect(() => {
    if (phase !== 'intro') return;
    const delayMs = shouldReduceMotion ? 320 : 880;
    const timer = window.setTimeout(() => {
      setPhase('select');
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [phase, shouldReduceMotion]);

  // Preload studio female TTS greeting in background so tapping Voice plays in 0ms
  useEffect(() => {
    if (!showVoiceOption || isPreview) return;
    const greeting = buildVoiceWelcomeGreeting(language, profile.name);
    void prefetchVoiceResponse(greeting, language, {
      businessId: profile.businessId,
      businessName: profile.name,
      visitorId,
    });
  }, [isPreview, language, profile.businessId, profile.name, showVoiceOption, visitorId]);

  const handleVoiceSelect = () => {
    // Synchronously unlock iOS/Android Safari audio playback inside user gesture
    primeVoiceSpeechSynthesis();
    onSelectVoice();
  };

  return (
    <div className="w-full max-w-2xl mx-auto flex-1 flex flex-col justify-center px-2 sm:px-4 py-4">
      <AnimatePresence mode="wait">
        {phase === 'intro' ? (
          <motion.div
            key="qr-welcome-intro"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setPhase('select')}
            className="relative flex flex-col items-center justify-center text-center min-h-[54vh] cursor-pointer select-none px-4"
          >
            {/* Soft ambient halo behind unboxed greeting */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-sky-400/12 blur-3xl"
            />

            <motion.div
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex flex-col items-center gap-2 max-w-xl"
            >
              <p className="font-glass-serif italic text-[26px] sm:text-[34px] leading-none text-sky-200/95 tracking-wide">
                Thank you for visiting
              </p>
              <h1 className="font-glass-display text-[34px] sm:text-[48px] font-extrabold tracking-[-0.035em] leading-[1.08] bg-gradient-to-b from-white via-white to-sky-200 bg-clip-text text-transparent">
                {profile.name}
              </h1>
              <motion.span
                aria-hidden="true"
                initial={shouldReduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                className="mt-2.5 h-[2px] w-16 rounded-full bg-gradient-to-r from-transparent via-sky-300/80 to-transparent"
              />
            </motion.div>
          </motion.div>
        ) : (
          <motion.div
            key="qr-welcome-select"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="w-full space-y-6"
          >
            {/* Unboxed minimal business header (language tabs live inside each mode) */}
            <div className="flex flex-col items-center text-center space-y-1.5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-sky-300/80">
                {profile.category}
              </p>
              <h1 className="font-glass-display text-[28px] sm:text-[38px] font-bold tracking-[-0.03em] leading-tight text-white">
                {profile.name}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300/70">
                Choose how you&apos;d like to share your experience
              </p>
            </div>

            {/* Two Futuristic Glass Interactive Surfaces */}
            <div
              className={`grid gap-4 sm:gap-5 ${
                showVoiceOption ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 max-w-md mx-auto'
              }`}
            >
              {showVoiceOption && (
                <motion.button
                  type="button"
                  onClick={handleVoiceSelect}
                  initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.42, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
                  whileHover={shouldReduceMotion ? undefined : { y: -4, scale: 1.01 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                  aria-label="Voice — Share your experience"
                  className="group relative text-left rounded-[28px] p-6 sm:p-7 overflow-hidden rf-glass-panel rf-glass-panel-voice focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 cursor-pointer"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-16 -right-16 w-44 h-44 rounded-full bg-sky-400/20 blur-3xl transition-opacity duration-500 group-hover:opacity-90 opacity-60"
                  />

                  <div className="relative flex items-center justify-between gap-3">
                    <div className="relative flex items-center gap-3">
                      <div className="relative w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-sky-400/25 via-blue-500/20 to-slate-900/60 border border-sky-300/35 shadow-[0_0_24px_rgba(56,189,248,0.28)]">
                        {!shouldReduceMotion && (
                          <span className="absolute inset-0 rounded-2xl border border-sky-300/40 animate-ping opacity-20" />
                        )}
                        <Mic className="w-5 h-5 text-sky-200 transition-transform duration-300 group-hover:scale-110" />
                      </div>

                      <div
                        aria-hidden="true"
                        className="flex items-center gap-1 h-8 px-2.5 rounded-xl bg-white/[0.04] border border-white/[0.08]"
                      >
                        {[0.45, 0.85, 0.6, 1, 0.55].map((heightRatio, idx) => (
                          <motion.span
                            key={idx}
                            className="w-1 rounded-full bg-gradient-to-t from-blue-400 to-sky-300"
                            style={{ height: `${Math.round(heightRatio * 18)}px` }}
                            animate={
                              shouldReduceMotion
                                ? undefined
                                : { scaleY: [0.55, 1.15, 0.7, 1, 0.55] }
                            }
                            transition={{
                              duration: 1.6,
                              repeat: Infinity,
                              delay: idx * 0.14,
                              ease: 'easeInOut',
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-300">
                      Voice
                    </span>
                  </div>

                  <div className="relative mt-5 flex items-end justify-between gap-3">
                    <div>
                      <h2 className="font-manrope text-xl font-bold tracking-[-0.02em] text-white">
                        Share your experience.
                      </h2>
                    </div>
                    <span className="shrink-0 w-9 h-9 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center text-sky-200 transition-transform duration-300 group-hover:translate-x-1 group-hover:bg-sky-400/20 group-hover:border-sky-300/40">
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </motion.button>
              )}

              <motion.button
                type="button"
                onClick={onSelectAiDrafted}
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                whileHover={shouldReduceMotion ? undefined : { y: -4, scale: 1.01 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                aria-label="AI Drafted — Create your review"
                className="group relative text-left rounded-[28px] p-6 sm:p-7 overflow-hidden rf-glass-panel rf-glass-panel-ai focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 cursor-pointer"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-16 -right-16 w-44 h-44 rounded-full bg-rose-500/18 blur-3xl transition-opacity duration-500 group-hover:opacity-90 opacity-60"
                />

                <div className="relative flex items-center justify-between gap-3">
                  <div className="relative flex items-center gap-3">
                    <div className="relative w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-rose-400/25 via-amber-500/18 to-slate-900/60 border border-rose-300/30 shadow-[0_0_24px_rgba(255,61,139,0.22)]">
                      <Wand2 className="w-5 h-5 text-rose-200 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110" />
                    </div>

                    <div
                      aria-hidden="true"
                      className="flex flex-col gap-1.5 px-2.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08]"
                    >
                      <span className="block w-10 h-1.5 rounded-full bg-gradient-to-r from-rose-300/80 to-amber-300/80" />
                      <span className="block w-7 h-1.5 rounded-full bg-white/30" />
                    </div>
                  </div>

                  <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.16em] text-rose-300">
                    AI Drafted
                  </span>
                </div>

                <div className="relative mt-5 flex items-end justify-between gap-3">
                  <div>
                    <h2 className="font-manrope text-xl font-bold tracking-[-0.02em] text-white">
                      Create your review.
                    </h2>
                  </div>
                  <span className="shrink-0 w-9 h-9 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center text-rose-200 transition-transform duration-300 group-hover:translate-x-1 group-hover:bg-rose-400/20 group-hover:border-rose-300/40">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </motion.button>
            </div>

            {onSelectGuidedQuestions && (
              <motion.button
                type="button"
                onClick={onSelectGuidedQuestions}
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
                whileHover={shouldReduceMotion ? undefined : { y: -3, scale: 1.008 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                aria-label="Questions — Guided quick taps"
                className="group relative w-full text-left rounded-[26px] p-5 sm:p-6 overflow-hidden rf-glass-panel hover:border-emerald-300/45 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 cursor-pointer transition-all"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-12 -right-12 w-40 h-40 rounded-full bg-emerald-400/16 blur-3xl opacity-60 group-hover:opacity-95 transition-opacity"
                />
                <div className="relative flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="w-11 h-11 rounded-2xl flex items-center justify-center bg-gradient-to-br from-violet-500/28 via-indigo-500/22 to-emerald-400/22 border border-emerald-300/35 shadow-[0_0_20px_rgba(52,211,153,0.22)] shrink-0">
                      <ListChecks className="w-5 h-5 text-emerald-200" />
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
                        Questions
                      </span>
                      <h2 className="font-manrope text-base sm:text-lg font-bold tracking-[-0.02em] text-white truncate">
                        Guided quick-tap deck.
                      </h2>
                    </div>
                  </div>
                  <span className="shrink-0 w-9 h-9 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center text-emerald-200 transition-transform duration-300 group-hover:translate-x-1 group-hover:bg-emerald-400/20 group-hover:border-emerald-300/40">
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </motion.button>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
