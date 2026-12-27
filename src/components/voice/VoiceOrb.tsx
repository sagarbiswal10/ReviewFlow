import { motion, useReducedMotion } from 'motion/react';
import { Mic, Sparkles, Square } from 'lucide-react';

export type VoiceOrbState = 'ready' | 'listening' | 'paused' | 'processing';

interface VoiceOrbProps {
  state: VoiceOrbState;
  energyLevel?: number; // 0..1 normalized real-time mic input energy
  size?: 'md' | 'lg';
  onClick?: () => void;
  disabled?: boolean;
  ariaLabel?: string;
  isDarkTemplate?: boolean;
  accentColor?: string;
}

export function VoiceOrb({
  state,
  energyLevel = 0,
  size = 'lg',
  onClick,
  disabled = false,
  ariaLabel,
  accentColor = '#38BDF8',
}: VoiceOrbProps) {
  const shouldReduceMotion = useReducedMotion();
  const clampedEnergy = Math.max(0, Math.min(1, energyLevel));

  const isListening = state === 'listening';
  const isPaused = state === 'paused';
  const isProcessing = state === 'processing';

  const outerDim =
    size === 'lg' ? 'w-44 h-44 sm:w-52 sm:h-52' : 'w-32 h-32 sm:w-36 sm:h-36';
  const coreDim =
    size === 'lg' ? 'w-28 h-28 sm:w-32 sm:h-32' : 'w-22 h-22 sm:w-24 sm:h-24';

  const scaleFactor = isListening
    ? 1 + clampedEnergy * 0.14
    : isPaused
      ? 1.02
      : isProcessing
        ? 1.03
        : 1;

  const glowIntensity = isListening ? 0.36 + clampedEnergy * 0.42 : isProcessing ? 0.36 : 0.24;

  const ButtonOrDiv = onClick ? motion.button : motion.div;

  return (
    <div
      className={`relative flex items-center justify-center ${outerDim} select-none`}
    >
      {/* Ambient spatial glow backdrop (pure radial gradient for smooth mobile performance) */}
      <motion.div
        aria-hidden="true"
        animate={
          shouldReduceMotion
            ? undefined
            : {
                scale: isListening ? 1 + clampedEnergy * 0.24 : [0.96, 1.06, 0.96],
                opacity: glowIntensity,
              }
        }
        transition={
          isListening
            ? { duration: 0.1, ease: 'easeOut' }
            : { duration: 3.4, repeat: Infinity, ease: 'easeInOut' }
        }
        className="pointer-events-none absolute inset-0 rounded-full"
        style={{
          background: isProcessing
            ? `radial-gradient(circle, ${accentColor}80 0%, rgba(255,255,255,0.08) 52%, transparent 74%)`
            : isListening
              ? `radial-gradient(circle, ${accentColor}99 0%, ${accentColor}40 52%, transparent 74%)`
              : `radial-gradient(circle, ${accentColor}66 0%, ${accentColor}22 54%, transparent 74%)`,
        }}
      />

      {/* Audio-reactive concentric halo ring 1 */}
      <motion.div
        aria-hidden="true"
        animate={
          shouldReduceMotion
            ? undefined
            : isListening
              ? {
                  scale: 0.94 + clampedEnergy * 0.28,
                  opacity: 0.30 + clampedEnergy * 0.45,
                }
              : isProcessing
                ? { rotate: 360 }
                : { scale: [0.94, 1.04, 0.94], opacity: [0.24, 0.46, 0.24] }
        }
        transition={
          isListening
            ? { duration: 0.12, ease: 'easeOut' }
            : isProcessing
              ? { duration: 6, repeat: Infinity, ease: 'linear' }
              : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
        }
        className="pointer-events-none absolute inset-3 rounded-full border"
        style={{
          borderColor: `${accentColor}55`,
          boxShadow: `inset 0 0 22px ${accentColor}24`,
        }}
      />

      {/* Precision secondary orbit ring */}
      <motion.div
        aria-hidden="true"
        animate={
          shouldReduceMotion
            ? undefined
            : isListening
              ? {
                  scale: 0.86 + clampedEnergy * 0.22,
                  opacity: 0.48 + clampedEnergy * 0.42,
                }
              : isProcessing
                ? { rotate: -360 }
                : { scale: [1, 1.06, 1], opacity: [0.28, 0.52, 0.28] }
        }
        transition={
          isListening
            ? { duration: 0.12, ease: 'easeOut' }
            : isProcessing
              ? { duration: 4.5, repeat: Infinity, ease: 'linear' }
              : { duration: 2.8, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }
        }
        className="pointer-events-none absolute inset-7 rounded-full border border-dashed"
        style={{ borderColor: `${accentColor}66` }}
      />

      {/* Volumetric Glass Orb Core */}
      <ButtonOrDiv
        {...(onClick
          ? {
              type: 'button' as const,
              onClick,
              disabled,
              'aria-label': ariaLabel,
            }
          : {})}
        animate={
          shouldReduceMotion
            ? undefined
            : {
                scale: scaleFactor,
              }
        }
        transition={{ type: 'spring', stiffness: 260, damping: 20, mass: 0.6 }}
        whileTap={onClick && !disabled && !shouldReduceMotion ? { scale: 0.94 } : undefined}
        className={`relative ${coreDim} rounded-full flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${
          onClick && !disabled ? 'cursor-pointer' : 'cursor-default'
        }`}
        style={{
          background: isListening
            ? `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.45) 0%, ${accentColor} 48%, rgba(10,17,32,0.92) 100%)`
            : isProcessing
              ? `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.4) 0%, ${accentColor} 50%, rgba(12,18,32,0.94) 100%)`
              : isPaused
                ? 'radial-gradient(circle at 32% 28%, rgba(253,230,138,0.45) 0%, #D97706 54%, rgba(18,14,10,0.95) 100%)'
                : `radial-gradient(circle at 32% 28%, rgba(255,255,255,0.36) 0%, ${accentColor}CC 52%, rgba(10,16,28,0.94) 100%)`,
          border: '1px solid rgba(255, 255, 255, 0.36)',
          boxShadow: isListening
            ? `inset 0 2px 10px rgba(255,255,255,0.45), 0 0 ${Math.round(28 + clampedEnergy * 34)}px ${accentColor}99`
            : `inset 0 2px 10px rgba(255,255,255,0.34), 0 18px 38px -12px ${accentColor}88`,
        }}
      >
        {/* Top specular refraction highlight */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 w-12 h-5 rounded-full bg-white/30 blur-[3px]"
        />

        {isProcessing ? (
          <Sparkles className="w-8 h-8 sm:w-9 sm:h-9 text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)]" />
        ) : isListening ? (
          <Square className="w-7 h-7 sm:w-8 sm:h-8 text-white fill-white/90 drop-shadow-[0_2px_10px_rgba(255,255,255,0.4)]" />
        ) : (
          <Mic className="w-8 h-8 sm:w-9 sm:h-9 text-white drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)]" />
        )}
      </ButtonOrDiv>
    </div>
  );
}

