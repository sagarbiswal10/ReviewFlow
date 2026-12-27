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
  'Crafting your review...',
];

export function ReviewGenerationLoader({
  label,
}: ReviewGenerationLoaderProps) {
  const shouldReduceMotion = useReducedMotion();
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setStepIndex(1);
    }, 650);
    return () => window.clearTimeout(timer);
  }, []);

  const activeMessage = GENERATION_STEPS[stepIndex] || label || GENERATION_STEPS[0];

  return (
    <div
      className="w-full max-w-md mx-auto rf-glass-card rounded-[32px] p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-6"
      role="status"
      aria-live="polite"
    >
      <VoiceOrb state="processing" size="lg" />

      <div className="min-h-[48px] flex flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.p
            key={activeMessage}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="font-glass-display text-lg sm:text-xl font-semibold tracking-tight text-white"
          >
            {activeMessage}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}
