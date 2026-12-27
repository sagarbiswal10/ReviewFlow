import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { VOICE_SECTION_THEMES, type SectionThemeDefinition } from '../../data/sectionTemplates';
import { VoiceOrb } from './VoiceOrb';

interface ReviewGenerationLoaderProps {
  primaryColor?: string;
  isDarkTemplate?: boolean;
  label?: string;
  theme?: SectionThemeDefinition;
}

const GENERATION_STEPS = [
  'Understanding your experience...',
  'Crafting your review...',
];

export function ReviewGenerationLoader({
  label,
  theme,
}: ReviewGenerationLoaderProps) {
  const shouldReduceMotion = useReducedMotion();
  const activeTheme = theme ?? VOICE_SECTION_THEMES[0];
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
      className="w-full max-w-md mx-auto rounded-[32px] p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-6"
      style={{
        background: activeTheme.surface,
        border: `1px solid ${activeTheme.surfaceBorder}`,
        boxShadow: activeTheme.surfaceShadow,
      }}
      role="status"
      aria-live="polite"
    >
      <VoiceOrb state="processing" size="lg" accentColor={activeTheme.accent} />

      <div className="min-h-[48px] flex flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.p
            key={activeMessage}
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, y: -6 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="font-glass-display text-lg sm:text-xl font-semibold tracking-tight"
            style={{ color: activeTheme.text }}
          >
            {activeMessage}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}

