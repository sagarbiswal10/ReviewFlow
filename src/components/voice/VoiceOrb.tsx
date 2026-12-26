import { motion } from 'motion/react';

export type VoiceOrbState = 'ready' | 'listening' | 'paused' | 'processing';

interface VoiceOrbProps {
  state: VoiceOrbState;
  /** 0 to 100 live mic energy level for reactive pulse */
  energyLevel?: number;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  ariaLabel?: string;
  onClick?: () => void;
}

export function VoiceOrb({
  state,
  energyLevel = 0,
  size = 'lg',
  disabled = false,
  ariaLabel,
  onClick,
}: VoiceOrbProps) {
  const isListening = state === 'listening';
  const isProcessing = state === 'processing';
  const isPaused = state === 'paused';

  const dimsClass =
    size === 'sm'
      ? 'w-16 h-16'
      : size === 'md'
        ? 'w-28 h-28'
        : 'w-40 h-40 sm:w-44 sm:h-44';

  const clampedEnergy = Math.max(0, Math.min(100, energyLevel));
  const reactiveScale = isListening ? 1 + (clampedEnergy / 100) * 0.14 : 1;
  const haloOpacity = isListening
    ? 0.58 + (clampedEnergy / 100) * 0.36
    : isProcessing
      ? 0.72
      : isPaused
        ? 0.32
        : 0.48;

  const spinAClass = isListening || isProcessing ? 'rf-orb-spin-fast-a' : 'rf-orb-spin-a';
  const spinBClass = isListening || isProcessing ? 'rf-orb-spin-fast-b' : 'rf-orb-spin-b';

  const core = (
    <motion.div
      animate={{ scale: reactiveScale }}
      transition={{ type: 'spring', stiffness: 220, damping: 22, mass: 0.6 }}
      className={`relative flex items-center justify-center select-none ${dimsClass}`}
      style={{ willChange: 'transform' }}
    >
      {/* Silky outer ambient halo in ReviewFlow Pink + Cobalt */}
      <div
        aria-hidden="true"
        className="absolute -inset-6 rounded-full blur-3xl pointer-events-none transition-opacity duration-500 rf-orb-breathe"
        style={{
          opacity: haloOpacity,
          background:
            'radial-gradient(circle at 38% 32%, rgba(255, 61, 139, 0.34) 0%, rgba(36, 84, 255, 0.36) 52%, rgba(243, 241, 236, 0) 76%)',
        }}
      />

      {/* Frosted pearlescent liquid-glass sphere */}
      <div
        className="relative w-full h-full rounded-full overflow-hidden"
        style={{
          background:
            'radial-gradient(circle at 32% 26%, rgba(255, 255, 255, 0.94) 0%, rgba(245, 243, 238, 0.72) 42%, rgba(219, 230, 255, 0.55) 76%, rgba(255, 214, 234, 0.62) 100%)',
          boxShadow:
            'inset 0 2px 6px rgba(255, 255, 255, 0.98), inset 0 -14px 30px rgba(36, 84, 255, 0.24), inset 10px 8px 26px rgba(255, 61, 139, 0.18), 0 22px 48px -14px rgba(36, 84, 255, 0.32), 0 10px 28px -12px rgba(255, 61, 139, 0.22)',
          border: '1px solid rgba(255, 255, 255, 0.9)',
        }}
      >
        {/* Soft blurred swirling silk ribbons (no hard wireframe lines) */}
        <div
          aria-hidden="true"
          className={`absolute -inset-3 rounded-full pointer-events-none ${spinAClass}`}
          style={{
            background:
              'conic-gradient(from 20deg at 50% 50%, rgba(255, 61, 139, 0.52) 0deg, rgba(255, 255, 255, 0.0) 90deg, rgba(36, 84, 255, 0.58) 185deg, rgba(147, 197, 253, 0.45) 265deg, rgba(255, 61, 139, 0.52) 360deg)',
            filter: 'blur(14px)',
          }}
        />

        <div
          aria-hidden="true"
          className={`absolute inset-2 rounded-full pointer-events-none ${spinBClass}`}
          style={{
            background:
              'radial-gradient(ellipse 68% 42% at 62% 68%, rgba(36, 84, 255, 0.55) 0%, rgba(36, 84, 255, 0) 70%), radial-gradient(ellipse 56% 36% at 32% 34%, rgba(255, 61, 139, 0.48) 0%, rgba(255, 61, 139, 0) 70%)',
            filter: 'blur(10px)',
          }}
        />

        {/* Luminous pearl core sheen */}
        <div
          aria-hidden="true"
          className="absolute inset-[14%] rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 38% 32%, rgba(255, 255, 255, 0.85) 0%, rgba(255, 255, 255, 0.25) 48%, rgba(255, 255, 255, 0) 78%)',
            filter: 'blur(4px)',
          }}
        />

        {/* Soft bottom-right chromatic caustic rim */}
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at 76% 80%, rgba(36, 84, 255, 0.28) 0%, rgba(255, 61, 139, 0.14) 26%, transparent 56%)',
          }}
        />

        {/* Smooth top-left glass specular highlight */}
        <div
          aria-hidden="true"
          className="absolute top-[10%] left-[18%] w-[38%] h-[18%] rounded-full blur-[3px] pointer-events-none rotate-[-22deg]"
          style={{
            background:
              'linear-gradient(180deg, rgba(255, 255, 255, 0.92) 0%, rgba(255, 255, 255, 0) 100%)',
          }}
        />
      </div>
    </motion.div>
  );

  if (onClick) {
    return (
      <motion.button
        type="button"
        disabled={disabled}
        onClick={onClick}
        aria-label={ariaLabel}
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        className="relative rounded-full p-2 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF3D8B]/60 disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {core}
      </motion.button>
    );
  }

  return core;
}
