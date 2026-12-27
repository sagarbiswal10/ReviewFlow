import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { VoiceOrb } from './VoiceOrb';

interface ReviewGenerationLoaderProps {
  primaryColor?: string;
  isDarkTemplate?: boolean;
  label?: string;
}

const GENERATION_STEPS = [
  'Understanding your experience...',
  'Finding the right words...',
  'Preparing your review...',
];

export function ReviewGenerationLoader({
  label,
}: ReviewGenerationLoaderProps) {
  const shouldReduceMotion = useReducedMotion();
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStepIndex((prev) => (prev < GENERATION_STEPS.length - 1 ? prev + 1 : prev));
    }, 1750);
    return () => window.clearInterval(timer);
  }, []);

  const activeMessage = GENERATION_STEPS[stepIndex] || label || GENERATION_STEPS[0];

  return (
    <div
      className="w-full max-w-md mx-auto rf-glass-card rounded-[32px] p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-6"
      role="status"
      aria-live="polite"
    >
      <VoiceOrb state="processing" size="lg" />

      <div className="min-h-[52px] flex flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.p
            key={activeMessage}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="font-manrope text-lg sm:text-xl font-semibold tracking-tight text-white"
          >
            {activeMessage}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* Subtle progress dots */}
      <div aria-hidden="true" className="flex items-center gap-2">
        {GENERATION_STEPS.map((msg, idx) => (
          <span
            key={msg}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              idx === stepIndex
                ? 'w-7 bg-sky-400 shadow-[0_0_10px_rgba(56,189,248,0.65)]'
                : idx < stepIndex
                  ? 'w-2.5 bg-sky-400/60'
                  : 'w-2 bg-white/15'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
