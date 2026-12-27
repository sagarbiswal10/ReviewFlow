import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowRight, ListChecks, Mic, Wand2 } from 'lucide-react';
import { PublicProfile, ReviewLanguage } from '../../types';
import {
  INITIAL_SECTION_THEMES,
  type SectionThemeDefinition,
} from '../../data/sectionTemplates';
import { ScribMarquee } from './ScribMarquee';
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
  /** Primary second card after Voice: 'ai_drafted' (default) or 'questions'. */
  primaryMode?: 'ai_drafted' | 'questions';
  isPreview?: boolean;
  visitorId?: string;
  skipIntro?: boolean;
  theme?: SectionThemeDefinition;
  onSelectVoice: () => void;
  onSelectAiDrafted: () => void;
  onSelectGuidedQuestions?: () => void;
}

export function QrWelcomeExperience({
  profile,
  language,
  showVoiceOption,
  primaryMode = 'ai_drafted',
  isPreview = false,
  visitorId,
  skipIntro = false,
  theme,
  onSelectVoice,
  onSelectAiDrafted,
  onSelectGuidedQuestions,
}: QrWelcomeExperienceProps) {
  const shouldReduceMotion = useReducedMotion();
  const activeTheme = theme ?? INITIAL_SECTION_THEMES[0];
  const [phase, setPhase] = useState<'intro' | 'select'>(() =>
    skipIntro ? 'select' : 'intro'
  );

  // Smooth, unhurried Step 1 -> Step 2 transition (~1050ms, faster under reduced-motion)
  useEffect(() => {
    if (phase !== 'intro') return;
    const delayMs = shouldReduceMotion ? 320 : 1050;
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

  const isScrib = activeTheme.fontStyle === 'scrib';

  const voiceBadgeBg = isScrib
    ? activeTheme.accentSoft
    : activeTheme.isDark ? 'rgba(56,189,248,0.14)' : 'rgba(2,132,199,0.10)';
  const voiceBadgeBorder = isScrib
    ? activeTheme.accentBorder
    : activeTheme.isDark ? 'rgba(56,189,248,0.34)' : 'rgba(2,132,199,0.28)';
  const voiceIconColor = isScrib
    ? activeTheme.accentText
    : activeTheme.isDark ? '#BAE6FD' : '#0369A1';

  const draftBadgeBg = isScrib || activeTheme.isDark ? activeTheme.accentSoft : 'rgba(140,98,68,0.10)';
  const draftBadgeBorder = isScrib || activeTheme.isDark ? activeTheme.accentBorder : 'rgba(140,98,68,0.28)';
  const draftIconColor = activeTheme.accentText;

  const qBadgeBg = isScrib
    ? activeTheme.accentSoft
    : activeTheme.isDark ? 'rgba(52,211,153,0.13)' : 'rgba(15,118,110,0.10)';
  const qBadgeBorder = isScrib
    ? activeTheme.accentBorder
    : activeTheme.isDark ? 'rgba(52,211,153,0.32)' : 'rgba(15,118,110,0.26)';
  const qIconColor = isScrib
    ? activeTheme.accentText
    : activeTheme.isDark ? '#A7F3D0' : '#0F766E';

  return (
    <div className="w-full max-w-2xl mx-auto flex-1 flex flex-col justify-center px-1 sm:px-4 py-6">
      <AnimatePresence mode="wait">
        {phase === 'intro' ? (
          <motion.div
            key="qr-welcome-intro"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -12, scale: 0.985 }}
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            onClick={() => setPhase('select')}
            className="relative flex flex-col items-center justify-center text-center min-h-[58vh] cursor-pointer select-none px-4"
          >
            {/* Soft radial halo (zero heavy GPU blur on mobile) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full"
              style={{
                background: `radial-gradient(circle, ${activeTheme.orbA} 0%, ${activeTheme.orbB} 45%, transparent 72%)`,
              }}
            />

            <motion.div
              initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex flex-col items-center gap-3 max-w-xl"
            >
              <span
                className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-[0.22em]"
                style={{
                  backgroundColor: activeTheme.subtleBg,
                  border: `1px solid ${activeTheme.subtleBorder}`,
                  color: activeTheme.textMuted,
                }}
              >
                {profile.category}
              </span>

              <p
                className="font-glass-serif italic text-[28px] sm:text-[38px] leading-none tracking-wide"
                style={{ color: activeTheme.accentText }}
              >
                Thank you for visiting
              </p>

              <h1
                className="font-glass-display text-[38px] sm:text-[54px] font-extrabold tracking-[-0.038em] leading-[1.04]"
                style={{ color: activeTheme.text }}
              >
                {profile.name}
              </h1>

              <motion.span
                aria-hidden="true"
                initial={shouldReduceMotion ? { scaleX: 1 } : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.65, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                className="mt-2 h-[2px] w-20 rounded-full origin-center"
                style={{
                  background: `linear-gradient(90deg, transparent 0%, ${activeTheme.accent} 50%, transparent 100%)`,
                }}
              />

              <motion.p
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.4, delay: 0.28 }}
                className="text-xs tracking-wide mt-1"
                style={{ color: activeTheme.textSoft }}
              >
                Tap anywhere to continue
              </motion.p>
            </motion.div>

            {isScrib && (
              <ScribMarquee
                text="Thank you ( 01 ) "
                theme={activeTheme}
                className="absolute left-0 right-0 bottom-2"
              />
            )}
          </motion.div>
        ) : (
          <motion.div
            key="qr-welcome-select"
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
            transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
            className="w-full space-y-6 sm:space-y-7"
          >
            {isScrib && (
              <ScribMarquee
                text="Share your voice ( 02 ) "
                theme={activeTheme}
                sizeClass="text-[26px] sm:text-[40px]"
                className="-mx-3 sm:-mx-4"
              />
            )}

            {/* Refined editorial business identity header */}
            <div className="flex flex-col items-center text-center space-y-2">
              <span
                className="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-semibold uppercase tracking-[0.2em]"
                style={{
                  backgroundColor: activeTheme.accentSoft,
                  border: `1px solid ${activeTheme.accentBorder}`,
                  color: activeTheme.accentText,
                }}
              >
                {profile.category}
              </span>
              <h1
                className="font-glass-display text-[30px] sm:text-[40px] font-extrabold tracking-[-0.032em] leading-[1.08]"
                style={{ color: activeTheme.text }}
              >
                {profile.name}
              </h1>
              <p
                className="text-[13px] sm:text-sm max-w-sm leading-relaxed"
                style={{ color: activeTheme.textMuted }}
              >
                Choose how you&apos;d like to share your experience
              </p>
            </div>

            {/* Curated Mode Surfaces */}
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
                  transition={{ duration: 0.42, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
                  whileHover={shouldReduceMotion ? undefined : { y: -4, scale: 1.01 }}
                  whileTap={shouldReduceMotion ? undefined : { scale: 0.982 }}
                  aria-label="Voice — Share your experience"
                  className="group relative text-left rounded-[28px] p-6 sm:p-7 overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  style={{
                    background: activeTheme.surface,
                    border: `1px solid ${activeTheme.surfaceBorder}`,
                    boxShadow: activeTheme.surfaceShadow,
                  }}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-14 -right-14 w-44 h-44 rounded-full opacity-75 transition-opacity duration-500 group-hover:opacity-100"
                    style={{
                      background: `radial-gradient(circle, ${voiceBadgeBg} 0%, transparent 70%)`,
                    }}
                  />

                  <div className="relative flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div
                        className="relative w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: voiceBadgeBg,
                          border: `1px solid ${voiceBadgeBorder}`,
                        }}
                      >
                        <Mic
                          className="w-5 h-5 transition-transform duration-300 group-hover:scale-110"
                          style={{ color: voiceIconColor }}
                        />
                      </div>

                      <div
                        aria-hidden="true"
                        className="flex items-center gap-1 h-8 px-2.5 rounded-xl"
                        style={{
                          backgroundColor: activeTheme.subtleBg,
                          border: `1px solid ${activeTheme.subtleBorder}`,
                        }}
                      >
                        {[0.45, 0.85, 0.6, 1, 0.55].map((heightRatio, idx) => (
                          <motion.span
                            key={idx}
                            className="w-1 rounded-full"
                            style={{
                              height: `${Math.round(heightRatio * 18)}px`,
                              backgroundColor: voiceIconColor,
                              opacity: 0.85,
                            }}
                            animate={
                              shouldReduceMotion
                                ? undefined
                                : { scaleY: [0.5, 1.15, 0.65, 1, 0.5] }
                            }
                            transition={{
                              duration: 1.65,
                              repeat: Infinity,
                              delay: idx * 0.14,
                              ease: 'easeInOut',
                            }}
                          />
                        ))}
                      </div>
                    </div>

                    <span
                      className="shrink-0 whitespace-nowrap text-[10px] font-bold uppercase tracking-[0.18em]"
                      style={{ color: voiceIconColor }}
                    >
                      Voice
                    </span>
                  </div>

                  <div className="relative mt-6 flex items-end justify-between gap-3">
                    <div className="space-y-1">
                      <h2
                        className="font-manrope text-xl font-bold tracking-[-0.02em] leading-snug"
                        style={{ color: activeTheme.text }}
                      >
                        Share your experience.
                      </h2>
                      <p className="text-xs" style={{ color: activeTheme.textSoft }}>
                        Just speak — we&apos;ll write it for you
                      </p>
                    </div>
                    <span
                      className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:translate-x-1"
                      style={{
                        backgroundColor: activeTheme.subtleBg,
                        border: `1px solid ${activeTheme.subtleBorder}`,
                        color: voiceIconColor,
                      }}
                    >
                      <ArrowRight className="w-4 h-4" />
                    </span>
                  </div>
                </motion.button>
              )}

              <motion.button
                type="button"
                onClick={
                  primaryMode === 'questions'
                    ? (onSelectGuidedQuestions ?? onSelectAiDrafted)
                    : onSelectAiDrafted
                }
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
                whileHover={shouldReduceMotion ? undefined : { y: -4, scale: 1.01 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.982 }}
                aria-label={
                  primaryMode === 'questions'
                    ? 'Questions — Guided quick taps'
                    : 'AI Drafted — Create your review'
                }
                className="group relative text-left rounded-[28px] p-6 sm:p-7 overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                style={{
                  background: activeTheme.surface,
                  border: `1px solid ${activeTheme.surfaceBorder}`,
                  boxShadow: activeTheme.surfaceShadow,
                }}
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-14 -right-14 w-44 h-44 rounded-full opacity-75 transition-opacity duration-500 group-hover:opacity-100"
                  style={{
                    background: `radial-gradient(circle, ${draftBadgeBg} 0%, transparent 70%)`,
                  }}
                />

                <div className="relative flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div
                      className="relative w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: primaryMode === 'questions' ? qBadgeBg : draftBadgeBg,
                        border: `1px solid ${primaryMode === 'questions' ? qBadgeBorder : draftBadgeBorder}`,
                      }}
                    >
                      {primaryMode === 'questions' ? (
                        <ListChecks
                          className="w-5 h-5 transition-transform duration-300 group-hover:scale-110"
                          style={{ color: qIconColor }}
                        />
                      ) : (
                        <Wand2
                          className="w-5 h-5 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110"
                          style={{ color: draftIconColor }}
                        />
                      )}
                    </div>

                    <div
                      aria-hidden="true"
                      className="flex flex-col gap-1.5 px-2.5 py-2 rounded-xl"
                      style={{
                        backgroundColor: activeTheme.subtleBg,
                        border: `1px solid ${activeTheme.subtleBorder}`,
                      }}
                    >
                      <span
                        className="block w-10 h-1.5 rounded-full"
                        style={{ backgroundColor: activeTheme.accent, opacity: 0.85 }}
                      />
                      <span
                        className="block w-6 h-1.5 rounded-full"
                        style={{ backgroundColor: activeTheme.textSoft, opacity: 0.4 }}
                      />
                    </div>
                  </div>

                  <span
                    className="shrink-0 whitespace-nowrap text-[10px] font-bold uppercase tracking-[0.18em]"
                    style={{ color: primaryMode === 'questions' ? qIconColor : draftIconColor }}
                  >
                    {primaryMode === 'questions' ? 'Questions' : 'AI Drafted'}
                  </span>
                </div>

                <div className="relative mt-6 flex items-end justify-between gap-3">
                  <div className="space-y-1">
                    <h2
                      className="font-manrope text-xl font-bold tracking-[-0.02em] leading-snug"
                      style={{ color: activeTheme.text }}
                    >
                      {primaryMode === 'questions'
                        ? 'Answer quick taps.'
                        : 'Create your review.'}
                    </h2>
                    <p className="text-xs" style={{ color: activeTheme.textSoft }}>
                      {primaryMode === 'questions'
                        ? 'Guided questions turned into a review'
                        : 'Pick a ready-made draft in seconds'}
                    </p>
                  </div>
                  <span
                    className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:translate-x-1"
                    style={{
                      backgroundColor: activeTheme.subtleBg,
                      border: `1px solid ${activeTheme.subtleBorder}`,
                      color: draftIconColor,
                    }}
                  >
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </motion.button>
            </div>

            {primaryMode !== 'questions' && onSelectGuidedQuestions && (
              <motion.button
                type="button"
                onClick={onSelectGuidedQuestions}
                initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.42, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                whileHover={shouldReduceMotion ? undefined : { y: -3, scale: 1.008 }}
                whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
                aria-label="Questions — Guided quick taps"
                className="group relative w-full text-left rounded-[26px] p-5 sm:p-6 overflow-hidden cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                style={{
                  background: activeTheme.surface,
                  border: `1px solid ${activeTheme.surfaceBorder}`,
                  boxShadow: activeTheme.surfaceShadow,
                }}
              >
                <div className="relative flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: qBadgeBg,
                        border: `1px solid ${qBadgeBorder}`,
                      }}
                    >
                      <ListChecks className="w-5 h-5" style={{ color: qIconColor }} />
                    </div>
                    <div className="min-w-0">
                      <span
                        className="block text-[10px] font-bold uppercase tracking-[0.18em]"
                        style={{ color: qIconColor }}
                      >
                        Questions
                      </span>
                      <h2
                        className="font-manrope text-base sm:text-lg font-bold tracking-[-0.02em] leading-snug"
                        style={{ color: activeTheme.text }}
                      >
                        Guided quick-tap deck.
                      </h2>
                    </div>
                  </div>
                  <span
                    className="shrink-0 w-9 h-9 rounded-full flex items-center justify-center transition-transform duration-300 group-hover:translate-x-1"
                    style={{
                      backgroundColor: activeTheme.subtleBg,
                      border: `1px solid ${activeTheme.subtleBorder}`,
                      color: qIconColor,
                    }}
                  >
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

