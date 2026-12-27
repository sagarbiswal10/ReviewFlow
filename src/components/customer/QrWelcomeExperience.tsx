import { motion, useReducedMotion } from 'motion/react';
import { ArrowRight, Globe2, Mic, Sparkles, Wand2 } from 'lucide-react';
import { PublicProfile, ReviewLanguage } from '../../types';
import { BusinessLogo } from '../BusinessLogo';
import { primeVoiceSpeechSynthesis } from '../../utils/voiceSpeechResponse';

interface QrWelcomeExperienceProps {
  profile: PublicProfile;
  language: ReviewLanguage;
  allowedLanguages: ReviewLanguage[];
  onLanguageChange: (lang: ReviewLanguage) => void;
  showVoiceOption: boolean;
  onSelectVoice: () => void;
  onSelectAiDrafted: () => void;
  onSelectGuidedQuestions?: () => void;
}

const LANGUAGE_LABELS: Array<{ id: ReviewLanguage; label: string }> = [
  { id: 'en', label: 'English' },
  { id: 'hi', label: 'हिन्दी' },
  { id: 'mr', label: 'मराठी' },
  { id: 'hinglish', label: 'Hinglish' },
];

export function QrWelcomeExperience({
  profile,
  language,
  allowedLanguages,
  onLanguageChange,
  showVoiceOption,
  onSelectVoice,
  onSelectAiDrafted,
  onSelectGuidedQuestions,
}: QrWelcomeExperienceProps) {
  const shouldReduceMotion = useReducedMotion();

  const availableLangs = LANGUAGE_LABELS.filter((item) =>
    allowedLanguages.includes(item.id)
  );

  const handleVoiceSelect = () => {
    // Synchronously unlock iOS/Android Safari audio playback inside user gesture
    primeVoiceSpeechSynthesis();
    onSelectVoice();
  };

  return (
    <div className="w-full max-w-2xl mx-auto px-2 sm:px-4 pt-2 pb-6 sm:pt-3 sm:pb-8">
      {/* Business-branded entry header */}
      <motion.div
        initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="flex flex-col items-center text-center"
      >
        <div className="rf-glass-pill inline-flex items-center gap-3 px-3.5 py-2 rounded-2xl mb-4">
          <BusinessLogo
            src={profile.logoDataUrl}
            name={profile.name}
            primaryColor={profile.branding?.primaryColor || '#38BDF8'}
            sizeClass="w-9 h-9"
          />
          <div className="text-left min-w-0">
            <p className="text-xs sm:text-sm font-semibold text-white tracking-tight truncate max-w-[210px] sm:max-w-[300px]">
              {profile.name}
            </p>
            {(profile.category || profile.city) && (
              <p className="text-[11px] text-slate-300/75 truncate max-w-[210px] sm:max-w-[300px]">
                {[profile.category, profile.city].filter(Boolean).join(' • ')}
              </p>
            )}
          </div>
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-sky-400/20 bg-sky-400/10 text-[11px] font-semibold uppercase tracking-[0.16em] text-sky-300 mb-2.5">
          <Sparkles className="w-3 h-3" />
          <span>ReviewFlow AI Studio</span>
        </div>

        <h1 className="font-manrope text-[26px] sm:text-[34px] font-bold tracking-[-0.03em] leading-[1.12] text-white max-w-lg">
          Your experience deserves to be heard.
        </h1>
        <p className="mt-2 text-sm text-slate-300/80 max-w-md leading-relaxed">
          Choose how you want to craft your review in seconds.
        </p>

        {/* Compact frosted language selector */}
        {availableLangs.length > 1 && (
          <div className="mt-5 inline-flex flex-wrap items-center justify-center gap-1.5 p-1 rounded-full rf-glass-pill">
            <span className="inline-flex items-center gap-1 pl-2.5 pr-1 text-[11px] font-medium text-slate-300/70">
              <Globe2 className="w-3.5 h-3.5 text-sky-300/80" />
            </span>
            {availableLangs.map((langOption) => {
              const active = language === langOption.id;
              return (
                <button
                  key={langOption.id}
                  type="button"
                  onClick={() => onLanguageChange(langOption.id)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all duration-200 ${
                    active
                      ? 'bg-sky-400/20 text-white border border-sky-300/40 shadow-[0_0_16px_rgba(56,189,248,0.22)]'
                      : 'text-slate-300/75 hover:text-white border border-transparent'
                  }`}
                >
                  {langOption.label}
                </button>
              );
            })}
          </div>
        )}
      </motion.div>

      {/* Two Floating Interactive 3D Glass Panels */}
      <div
        className={`mt-5 sm:mt-6 grid gap-4 sm:gap-5 ${
          showVoiceOption ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 max-w-md mx-auto'
        }`}
      >
        {showVoiceOption && (
          <motion.button
            type="button"
            onClick={handleVoiceSelect}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            whileHover={shouldReduceMotion ? undefined : { y: -4, scale: 1.01 }}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
            aria-label="Review Bolo — Speak your experience"
            className="group relative text-left rounded-[26px] p-5 sm:p-6 overflow-hidden rf-glass-panel rf-glass-panel-voice focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
          >
            {/* Subtle luminous rim sweep */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-16 -right-16 w-44 h-44 rounded-full bg-sky-400/20 blur-3xl transition-opacity duration-500 group-hover:opacity-90 opacity-60"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 -left-10 w-36 h-36 rounded-full bg-blue-600/20 blur-3xl"
            />

            <div className="relative flex items-center justify-between gap-2.5">
              {/* Animated Audio Waveform & Mic Core Visual */}
              <div className="relative flex items-center gap-2.5 shrink-0">
                <div className="relative w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-sky-400/25 via-blue-500/20 to-slate-900/60 border border-sky-300/35 shadow-[0_0_28px_rgba(56,189,248,0.28)]">
                  {!shouldReduceMotion && (
                    <span className="absolute inset-0 rounded-2xl border border-sky-300/40 animate-ping opacity-20" />
                  )}
                  <Mic className="w-5 h-5 text-sky-200 transition-transform duration-300 group-hover:scale-110" />
                </div>

                {/* Live-style Equalizer Bars */}
                <div
                  aria-hidden="true"
                  className="flex items-center gap-1 h-8 px-2 rounded-xl bg-white/[0.04] border border-white/[0.08]"
                >
                  {[0.45, 0.85, 0.6, 1, 0.55].map((heightRatio, idx) => (
                    <motion.span
                      key={idx}
                      className="w-1 rounded-full bg-gradient-to-t from-blue-400 to-sky-300"
                      style={{ height: `${Math.round(heightRatio * 20)}px` }}
                      animate={
                        shouldReduceMotion
                          ? undefined
                          : {
                              scaleY: [0.55, 1.15, 0.7, 1, 0.55],
                            }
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

              <span className="shrink-0 whitespace-nowrap inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-[0.12em] bg-sky-400/15 border border-sky-300/30 text-sky-200">
                Review Bolo
              </span>
            </div>

            <div className="relative mt-5">
              <h2 className="font-manrope text-xl font-bold tracking-[-0.02em] text-white">
                Speak your experience
              </h2>
              <p className="mt-1.5 text-sm text-slate-300/80 leading-relaxed">
                Just talk naturally. We&apos;ll turn your words into a review.
              </p>
            </div>

            <div className="relative mt-5 pt-3.5 border-t border-white/[0.08] flex items-center justify-between text-xs font-semibold text-sky-200">
              <span>Tap to start speaking</span>
              <span className="w-8 h-8 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center transition-transform duration-300 group-hover:translate-x-1 group-hover:bg-sky-400/20 group-hover:border-sky-300/40">
                <ArrowRight className="w-4 h-4" />
              </span>
            </div>
          </motion.button>
        )}

        {/* Option 2: AI Drafted */}
        <motion.button
          type="button"
          onClick={onSelectAiDrafted}
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
          whileHover={shouldReduceMotion ? undefined : { y: -4, scale: 1.01 }}
          whileTap={shouldReduceMotion ? undefined : { scale: 0.985 }}
          aria-label="AI Drafted — Create your review"
          className="group relative text-left rounded-[26px] p-5 sm:p-6 overflow-hidden rf-glass-panel rf-glass-panel-ai focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 w-44 h-44 rounded-full bg-rose-500/18 blur-3xl transition-opacity duration-500 group-hover:opacity-90 opacity-60"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -left-10 w-36 h-36 rounded-full bg-blue-500/18 blur-3xl"
          />

          <div className="relative flex items-center justify-between gap-2.5">
            {/* AI Prism / Smart Draft Visual */}
            <div className="relative flex items-center gap-2.5 shrink-0">
              <div className="relative w-12 h-12 rounded-2xl flex items-center justify-center bg-gradient-to-br from-rose-400/25 via-blue-500/20 to-slate-900/60 border border-rose-300/30 shadow-[0_0_28px_rgba(255,61,139,0.22)]">
                <Wand2 className="w-5 h-5 text-rose-200 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110" />
              </div>

              <div
                aria-hidden="true"
                className="flex flex-col gap-1.5 px-2.5 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08]"
              >
                <span className="block w-10 h-1.5 rounded-full bg-gradient-to-r from-rose-300/80 to-sky-300/80" />
                <span className="block w-7 h-1.5 rounded-full bg-white/30" />
                <span className="block w-9 h-1.5 rounded-full bg-white/20" />
              </div>
            </div>

            <span className="shrink-0 whitespace-nowrap inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-semibold uppercase tracking-[0.12em] bg-rose-400/15 border border-rose-300/30 text-rose-200">
              AI Drafted
            </span>
          </div>

          <div className="relative mt-5">
            <h2 className="font-manrope text-xl font-bold tracking-[-0.02em] text-white">
              Create your review
            </h2>
            <p className="mt-1.5 text-sm text-slate-300/80 leading-relaxed">
              A few quick selections. A review ready in seconds.
            </p>
          </div>

          <div className="relative mt-6 pt-4 border-t border-white/[0.08] flex items-center justify-between text-xs font-semibold text-rose-200">
            <span>Browse &amp; personalize</span>
            <span className="w-8 h-8 rounded-full bg-white/[0.07] border border-white/[0.12] flex items-center justify-center transition-transform duration-300 group-hover:translate-x-1 group-hover:bg-rose-400/20 group-hover:border-rose-300/40">
              <ArrowRight className="w-4 h-4" />
            </span>
          </div>
        </motion.button>
      </div>

      {onSelectGuidedQuestions && (
        <motion.div
          initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.25 }}
          className="mt-6 text-center"
        >
          <button
            type="button"
            onClick={onSelectGuidedQuestions}
            className="text-xs font-medium text-slate-400 hover:text-white underline underline-offset-4 decoration-white/20 hover:decoration-white/60 transition-colors"
          >
            Prefer step-by-step guided questions?
          </button>
        </motion.div>
      )}
    </div>
  );
}
